/**
 * adapters/ui-api-wired-model-gate.ts —— 进程级模型并发闸（全局 2 位、前台优先、后台自带上限 1）。
 *
 * 从 `ui-api-wired.ts` 按职责拆出：本件只有计数与排队（不改 `Llm.complete` 语义）。
 */

import type { Llm } from '../ports/llm.js';
/* ══════════════════════════════════════════════════════════════════════════════════
 * 〔双泵·模型并发闸〕**全局同时最多 2 个模型调用，前台优先**
 *
 * ## 这两个数是怎么定的（不是拍脑袋）
 * - **前台一轮**：模型调用是 **2 段**（`core/pipeline.ts` 的请求段 ＋ 出话段），同一轮里是**串行**的
 *   ⇒ 前台一轮在任一时刻只占 **1** 个并发位；
 * - **后台整理**：**单跑直采**（`runs=1`，所有者 2026-11-29；投票机已退役），且 `tidyDaypartSegments` 是
 *   「逐段 × 3 跑投票」、**单段内串行**（一个段跑完 3 次才换下一个段）
 *   ⇒ 后台在任一时刻也只占 **1** 个并发位，但它一跑就是几分钟；
 * - 取 **2**：一「前台轮」＋一「后台整理段」正好各占一位 ⇒ 双泵要的并发成立，且
 *   第三个调用（例如前台第二轮、或整理的第 4 次跑）会**排队**，不出现 3 个以上同时在跑。
 * - **后台另有一条自己的上限 1**（`MODEL_POST_CONCURRENCY_LIMIT`）：「后台同一时刻只处理一个整理段」
 *   这条要求**由本闸自己兜底**，不依赖调用方是否套了 `ui-api.ts:withTidySlot`——
 *   两道闸都在：`withTidySlot` 串整段（避免两段各自「读盘→合并→原子写」话题库丢更新），
 *   本闸串**调用**（避免两个段哪怕越过 withTidySlot 也同时打模型）。两道都是纯计数，不互相等待。
 *
 * ## 前台优先怎么落实
 * 后台**不排队抢位**：只有在「没有任何前台调用在跑、也没有前台在等、且没有别的整理段在跑」时才拿位；
 * 前台要么立刻拿位（有空闲），要么**插到所有后台等待者前面**。⇒ 后台不会把前台饿死，
 * 前台最多等一个**已经在跑**的后台调用（在跑的不能抢占，这是硬边界）。
 * 后台每次拿不到位都会打一行 `[model-gate] wait …（原因）`：让路这件事在日志里可见，不用猜。
 *
 * ## 只包产品模型口**外面**一层
 * 不改 `ports/llm.ts` 的 `complete` 语义（拒绝仍只有一种表示：Promise reject），
 * 只在装配侧把同一个 `Llm` 包一层闸再交给调用方（`gatedLlm(llm, 'turn'|'post')`）。
 * ══════════════════════════════════════════════════════════════════════════════════ */

/** 全局并发上限（条）：前台一轮 1 位＋后台整理段 1 位（见上面「这两个数是怎么定的」）。 */
export const MODEL_CONCURRENCY_LIMIT = 2;
/** 后台并发上限（条）：**同一时刻只有一个整理段**（逐段投票本身串行；这条防的是两个段并跑）。 */
export const MODEL_POST_CONCURRENCY_LIMIT = 1;
/** 模型调用的来源（前台一轮＝`turn`；后台整理＝`post`）。 */
export type ModelCallSource = 'turn' | 'post';

/** 闸的读数（日志／自验读它，不靠猜）。 */
export interface ModelGateReadout {
  readonly limit: number;
  /** 后台上限（＝{@link MODEL_POST_CONCURRENCY_LIMIT}）。 */
  readonly postLimit: number;
  readonly running: number;
  readonly turn: number;
  readonly post: number;
  readonly waitingTurn: number;
  readonly waitingPost: number;
}

interface ModelGateState {
  turnRunning: number;
  postRunning: number;
  readonly turnWaiters: (() => void)[];
  readonly postWaiters: (() => void)[];
}

/** 进程级单例（跨请求／跨 main 生效：产品每次请求各建一套 main，闸必须只有一份）。 */
const MODEL_GATE: ModelGateState = { turnRunning: 0, postRunning: 0, turnWaiters: [], postWaiters: [] };

/** 闸的当前读数（`running` 是**真的在跑**的调用数；超上限只可能来自没走闸的调用方）。 */
export function modelGateReadout(): ModelGateReadout {
  return {
    limit: MODEL_CONCURRENCY_LIMIT,
    postLimit: MODEL_POST_CONCURRENCY_LIMIT,
    running: MODEL_GATE.turnRunning + MODEL_GATE.postRunning,
    turn: MODEL_GATE.turnRunning,
    post: MODEL_GATE.postRunning,
    waitingTurn: MODEL_GATE.turnWaiters.length,
    waitingPost: MODEL_GATE.postWaiters.length,
  };
}

/** 后台拿不到位的原因（只用于日志；顺序＝先看前台，再看后台自己）。 */
function postWaitReason(): string {
  if (MODEL_GATE.turnRunning > 0) return `前台在跑 ${String(MODEL_GATE.turnRunning)} 个调用`;
  if (MODEL_GATE.turnWaiters.length > 0) return `前台在等 ${String(MODEL_GATE.turnWaiters.length)} 个调用`;
  if (MODEL_GATE.postRunning > 0) return '已有一个整理段在跑（后台同一时刻只跑一个段）';
  return '上限已满';
}

/** 让位：先放前台（所有等着的、直到上限），再在「没有前台在跑／在等、也没有别的整理段在跑」时放后台。 */
function releaseModelSlot(source: ModelCallSource): void {
  if (source === 'turn') MODEL_GATE.turnRunning -= 1;
  else MODEL_GATE.postRunning -= 1;
  while (MODEL_GATE.turnWaiters.length > 0 && MODEL_GATE.turnRunning + MODEL_GATE.postRunning < MODEL_CONCURRENCY_LIMIT) {
    const next = MODEL_GATE.turnWaiters.shift()!;
    MODEL_GATE.turnRunning += 1;
    next();
  }
  while (
    MODEL_GATE.postWaiters.length > 0
    && MODEL_GATE.turnRunning + MODEL_GATE.postRunning < MODEL_CONCURRENCY_LIMIT
    && MODEL_GATE.turnRunning === 0
    && MODEL_GATE.turnWaiters.length === 0
    && MODEL_GATE.postRunning < MODEL_POST_CONCURRENCY_LIMIT
  ) {
    const next = MODEL_GATE.postWaiters.shift()!;
    MODEL_GATE.postRunning += 1;
    next();
  }
}

/**
 * 拿一个并发位（`source` 决定优先级）。
 * - `turn`：有槽就当场拿；没槽就排进前台队（同队 FIFO）；
 * - `post`：**只有**「没有前台在跑、没有前台在等、没有别的整理段在跑、且有槽」才拿；
 *   否则排进后台队。拿不到就打一行 `wait`（后台让路在日志里可见）。
 */
function acquireModelSlot(source: ModelCallSource, log?: (line: string) => void): Promise<void> {
  const running = MODEL_GATE.turnRunning + MODEL_GATE.postRunning;
  if (source === 'turn') {
    if (running < MODEL_CONCURRENCY_LIMIT) {
      MODEL_GATE.turnRunning += 1;
      return Promise.resolve();
    }
    log?.(`[model-gate] wait source=turn running=${String(running)}/${String(MODEL_CONCURRENCY_LIMIT)}`
      + `（上限已满 ⇒ 排队；位一空先放前台）`);
    return new Promise<void>((resolve) => { MODEL_GATE.turnWaiters.push(resolve); });
  }
  if (
    running < MODEL_CONCURRENCY_LIMIT
    && MODEL_GATE.turnRunning === 0
    && MODEL_GATE.turnWaiters.length === 0
    && MODEL_GATE.postRunning < MODEL_POST_CONCURRENCY_LIMIT
  ) {
    MODEL_GATE.postRunning += 1;
    return Promise.resolve();
  }
  log?.(`[model-gate] wait source=post running=${String(running)}/${String(MODEL_CONCURRENCY_LIMIT)}`
    + `（${postWaitReason()} ⇒ 让路，不抢前台）`);
  return new Promise<void>((resolve) => { MODEL_GATE.postWaiters.push(resolve); });
}

/**
 * **把产品模型口包一层闸**（不改 `complete` 的语义：入参原样、结果原样、失败原样 reject）。
 * 每次调用（前台一段、后台一跑）各拿一次位，退出时无论成／败都归还。
 */
export function gatedLlm(llm: Llm, source: ModelCallSource, log?: (line: string) => void): Llm & { takeUsage?(): { readonly inputTokens: number; readonly outputTokens: number; readonly cacheReadInputTokens?: number } | null } {
  const model: Llm & { takeUsage?(): { readonly inputTokens: number; readonly outputTokens: number; readonly cacheReadInputTokens?: number } | null } = {
    complete: async (request) => {
      await acquireModelSlot(source, log);
      const readout = modelGateReadout();
      log?.(`[model-gate] acquire source=${source} running=${String(readout.running)}/${String(readout.limit)}`
        + `（turn=${String(readout.turn)} post=${String(readout.post)}/${String(readout.postLimit)}`
        + ` 等=${String(readout.waitingTurn)}/${String(readout.waitingPost)}）`);
      try {
        return await llm.complete(request);
      } finally {
        releaseModelSlot(source);
        const after = modelGateReadout();
        log?.(`[model-gate] release source=${source} running=${String(after.running)}/${String(after.limit)}`
          + `（turn=${String(after.turn)} post=${String(after.post)}）`);
      }
    },
  };
  // 〔用量〕保留内层的 takeUsage（门禁包装不吞掉 token 读数）。
  model.takeUsage = () => {
    const reporter = llm as unknown as { takeUsage?: () => { readonly inputTokens: number; readonly outputTokens: number; readonly cacheReadInputTokens?: number } | null };
    return reporter.takeUsage?.() ?? null;
  };
  // 〔流式〕有流式实现就**透传**（同样过闸、同样算一次调用）；没有就不加这格，调用方自动退回整段。
  if (typeof llm.stream === 'function') {
    const inner = llm.stream.bind(llm);
    model.stream = async (request, onDelta) => {
      await acquireModelSlot(source, log);
      try {
        return await inner(request, onDelta);
      } finally {
        releaseModelSlot(source);
      }
    };
  }
  return model;
}
