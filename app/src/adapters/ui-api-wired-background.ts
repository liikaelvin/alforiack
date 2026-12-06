/**
 * adapters/ui-api-wired-background.ts —— `/turn` 返回之后的后台会话：
 * `turn.post` 整理那一拍 ＋ `creed.post` 信念链逐拍 ＋ `scribe.post` 抄写轮（同一 tick 并发）。
 *
 * 从 `ui-api-wired.ts` 按职责拆出：`setImmediate` 声明、后台泵读数、逐拍循环与「不 await」的入口。
 */

import { buildScribeMaterials } from './scribe-wire.js';
import { runScribeInProduct } from './scribe-inproduct.js';
import { createProductModel } from '../cli/product-model.js';
import type { Signal } from '../core/events.js';
import type { WiredMain } from '../core/main.js';
import { gatedLlm } from './ui-api-wired-model-gate.js';
import { CREED_POST_PARTITION, TURN_POST_PARTITION, creedPendingCountOf } from './ui-api-wired-turn-post.js';
/**
 * **把一份排期好的整理交给后台泵**（`/turn` 出话＋落盘＋聊天记录之后调，**不 await**）。
 *
 * ## 与 v1 的差别（本单要修的正是这一点）
 * v1 把它存进进程内待办，由**下一次 `/turn` 开跑前**那一拍 `await pump()` 处理
 * ⇒ 用户第二轮替上一轮买单（实测第 2 轮 `total=184331ms`，其中 `tidy=157719ms`）。
 * 现在：**入后台队列** ⇒ `setImmediate` 起后台泵 ⇒ 立刻返回；`/turn` 的 `total` 里不再有整理。
 *
 * ## 三件事各归各（`docs/plan-call-chain.md` v2 §2.2）
 * - 后台信号进 `main.enqueueBackground`（**第二条队列**），`main.pumpBackground` 抽干；
 * - 后台**不推游标**、不参与重放判定（`main.pumpBackground` 内保证）；
 * - 后台只写自己的文件（话题库／池／`state/tidy-boundary.json`），**不写断面**；
 *   断面由前台下一轮读边界件后并进**那一轮唯一一次** snapshot 写。
 *
 * 失败**不抛给调用方**（这一轮用户对话已经返回了）：错误原文进日志，后台泵自己记这笔账。
 */
/**
 * `setImmediate` 的**声明**（只用它的语义：把这一拍排到本轮的微任务之后，不 await）。
 *
 * 为什么在这里声明：`app/` 没有 `@types/node`（`app/tsconfig.json` 的 `types: []`），
 * Node 内置只用 `adapters/node-builtins.d.ts` 里**逐个声明的那几个**；该件不在本单写域，
 * 所以在这里就地声明要用的这一个（运行期它就是 Node 的全局，不需要 import）。
 */
declare const setImmediate: (task: () => void) => unknown;

/**
 * 〔creed.post〕**一次后台会话最多跑几拍**（成本闸：每拍 ≤1 个桩；这条上界只防「标记里堆了几十个桩」
 * 把一次后台会话拖成没完没了 —— 剩下的原样留给下一次整理之后的会话）。
 */
export const CREED_POST_TICKS_PER_SESSION = 5;

/** 后台会话里的一条读数（整理那一拍 ＋ 每一拍信念链各一行）。 */
function logBackgroundPump(request: { readonly log: (line: string) => void }, tag: string, report: {
  readonly processed: readonly { readonly seq: number; readonly id: string; readonly modules: readonly string[]; readonly wrote: number }[];
  readonly stopped: string;
  readonly error: string | null;
  readonly remaining: number;
}): void {
  for (const step of report.processed) {
    request.log(`${tag} 后台泵：seq=${String(step.seq)} 信号=${step.id}`
      + ` 模块=${step.modules.length === 0 ? '（无监听）' : step.modules.join('→')} 写片区=${String(step.wrote)}`);
  }
  if (report.stopped === 'error') request.log(`${tag} 后台泵出错（不拖累已返回的那一轮）：${String(report.error)}`);
  else request.log(`${tag} 后台泵结束：处理 ${String(report.processed.length)} 条，队列余 ${String(report.remaining)} 条`);
}

/**
 * **后台会话**（`setImmediate` 起跑，`/turn` 不 await）：
 *
 * ① **整理那一拍**（`turn.post`：时段收尾整理，逻辑行一个字没动）；
 * ② **信念链的后台拍**（`creed.post`，〔拆链〕）：整理只把「哪些桩待跑」写进 `state/creed-pending.json`，
 *    本会话在整理之后**逐拍**读标记：每拍入一条 `creed.post`、由它取**最多 1 个桩**跑完整链
 *    （①②③④⑤⑥）、跑完把该桩从 `pending` 挪进 `done`。
 *
 * ## 为什么至少跑一拍、最后一拍是「空拍」
 * - 待处理为空 ⇒ 那一拍**什么都不做**（`creedTick` 只读标记、不发模型请求、写一条「无待处理」读数）；
 * - 处理完最后一个桩之后再跑一拍空拍：这就是「连续两拍只处理 1 个桩」的当场证据（幂等／可控）。
 * - 上限 {@link CREED_POST_TICKS_PER_SESSION} 拍：成本闸（每拍 ≤1 桩；桩多了留给下一次会话）。
 *
 * ## 不阻塞前台
 * 整段都在后台泵里（`pumpBackground`），`/turn` 早已返回；模型调用走 `gatedLlm(..., 'post')`
 * （全局并发仍 2、前台优先、后台自带上限 1：见 `MODEL_POST_CONCURRENCY_LIMIT`）。
 */
async function runBackgroundSession(request: {
  readonly main: WiredMain;
  readonly roundAt: number;
  readonly log: (line: string) => void;
  /** 〔cutover〕true ⇒ 旧 `creed.post` 信念链停写（charter 模式由 `charter.memory-belief` 负责）。 */
  readonly skipCreed?: boolean;
}): Promise<void> {
  // ── ① 整理那一拍 ────────────────────────────────────────────────────────────────
  try {
    const report = await request.main.pumpBackground({ roundAt: request.roundAt });
    logBackgroundPump(request, '[turn.post]', report);
  } catch (error) {
    request.log(`[turn.post] 后台泵抛出（不拖累已返回的那一轮）：${error instanceof Error ? error.message : String(error)}`);
    return;
  }
  if (request.skipCreed === true) {
    request.log('[creed.post] charter 模式：旧信念链停写（信念由 charter.memory-belief 负责）');
    return;
  }
  // ── ② 信念链的后台拍（整理之后；每拍最多 1 个桩） ────────────────────────────────
  let pending = creedPendingCountOf(request.log);
  if (pending === null) return;
  request.log(`[creed.post] 信念链后拍起：待处理 ${String(pending)} 个桩（每拍最多跑 1 个；上限 ${String(CREED_POST_TICKS_PER_SESSION)} 拍）`);
  let tick = 0;
  while (tick < CREED_POST_TICKS_PER_SESSION) {
    const hadPending = pending > 0;
    tick += 1;
    const queued = request.main.enqueueBackground({
      id: CREED_POST_PARTITION,
      trigger: 'creed.post:background',
      roundAt: request.roundAt,
      at: request.roundAt,
      payload: { kind: 'creed-tick', tick },
    });
    request.log(`[creed.post] 第 ${String(tick)} 拍：已入后台队列 seq=${String(queued.trace.seq)}`
      + `（${hadPending ? `待处理 ${String(pending)} 个桩，这一拍最多跑 1 个` : '待处理为空 ⇒ 这一拍什么都不做，不发模型请求'}）`);
    try {
      const report = await request.main.pumpBackground({ roundAt: request.roundAt });
      logBackgroundPump(request, '[creed.post]', report);
    } catch (error) {
      request.log(`[creed.post] 后台泵抛出（不拖累已返回的那一轮）：${error instanceof Error ? error.message : String(error)}`);
      return;
    }
    pending = creedPendingCountOf(request.log);
    if (pending === null) return;
    request.log(`[creed.post] 第 ${String(tick)} 拍收：待处理剩 ${String(pending)} 个桩`);
    if (!hadPending) break;          // 已经是一拍空拍 ⇒ 读数够了，收场
    if (pending === 0) continue;     // 再跑一拍空拍（「连续两拍只处理 1 个桩」的当场证据）
  }
  if (pending > 0) {
    request.log(`[creed.post] 还剩 ${String(pending)} 个桩没跑（本次后台会话到上限 ${String(CREED_POST_TICKS_PER_SESSION)} 拍）`
      + ' ⇒ 原样留在标记里，留给下一次整理之后的后台会话');
  }
}

/**
 * 〔scribe.post〕**起一轮抄写**（所有者 2026-11-28 口径：与时段整理**同一时间跑、并发**）：
 *
 * - **同一 tick**：本函数在 `startBackgroundPostTurn` 的 `setImmediate` 里、整理**起跑之前**调用，
 *   它**同步返回**（内部自己起 Promise）⇒ 整理那一拍一个字都不用等它（抄写慢不慢与整理无关）；
 * - **独立**：第二个插件实例（`dsh-xinyun-scribe`，19389，preset `scribe`）＝独立会话／独立闸位，
 *   不占前台那条排队、也不占前台的模型位；
 * - **失败只留一行读数**：`.catch` 全部收进日志，**不冒泡**到后台会话（整理结果不受影响）。
 *
 * 环境变量（与 worker 同风格，缺省指向 19389）：`PRODUCT_SCRIBE_URL`／`PRODUCT_SCRIBE_TOKEN`。
 */
export function startScribePostTick(request: {
  readonly plan: Readonly<Record<string, unknown>> | null;
  readonly roundAt: number;
  readonly log: (line: string) => void;
}): void {
  try {
    const materials = buildScribeMaterials({ plan: request.plan });
    // 〔2026-11-28 订正〕抄写**产品内驱动**：不派 HTTP、不碰 DSH、不需要重启（所有者原话：抄写跟 DSH 没有丝毫关系）。
    const llm = gatedLlm(createProductModel({ nowMilliseconds: () => request.roundAt * 1000 }), 'post', request.log);
    request.log(`[scribe.post] 已起跑（产品内驱动；材料：对话 ${String(materials.dialogue.length)} 行、`
      + `摘要 ${materials.summary === null ? '无' : '有'}）`);
    void runScribeInProduct(
      {
        llm,
        tableFile: 'app/runtime/cognition-lexicon.json',
        nowMilliseconds: () => request.roundAt * 1000,
        log: request.log,
      },
      { dialogue: materials.dialogue.map((line) => `${line.who === 'user' ? '用户' : '她'}：${line.text}`), summary: materials.summary },
    ).then((reading) => {
      request.log(`[scribe.post] 读数：rounds=${String(reading.rounds)} 写入=${String(reading.written)} `
        + `拒=${String(reading.rejected.length)}${reading.gap === null ? '' : ` 原因=${reading.gap}`}`);
    }).catch((error: unknown) => {
      request.log(`[scribe.post] 抄写轮异常（不影响整理）：${error instanceof Error ? error.message : String(error)}`);
    });
  } catch (error) {
    request.log(`[scribe.post] 抄写轮没起来（不影响整理）：${error instanceof Error ? error.message : String(error)}`);
  }
}

export function startBackgroundPostTurn(request: {
  readonly main: WiredMain;
  readonly plan: Readonly<Record<string, unknown>>;
  /** 这一拍的时刻（epoch 秒；由入口的钟给，本层不读钟）。 */
  readonly roundAt: number;
  readonly log: (line: string) => void;
  /** 〔cutover〕true ⇒ 旧 `creed.post` 信念链停写（charter 模式由 `charter.memory-belief` 负责）。 */
  readonly skipCreed?: boolean;
}): Signal {
  const signal = request.main.enqueueBackground({
    id: TURN_POST_PARTITION,
    trigger: 'turn.post:background',
    roundAt: request.roundAt,
    at: request.roundAt,
    payload: request.plan,
  });
  request.log(`[turn.post] 已入后台队列 seq=${String(signal.trace.seq)}（roundAt=${String(request.roundAt)}）`
    + ' ⇒ `/turn` 本轮回完立刻返回，后台泵 setImmediate 起跑（**不 await**；整理不占本轮等待路径）');
  setImmediate(() => {
    // 〔scribe.post〕抄写轮：**同一 tick、并发**起跑（同步返回 ⇒ 下面的整理不用等它；失败只留读数）。
    startScribePostTick({ plan: request.plan, roundAt: request.roundAt, log: request.log });
    void runBackgroundSession({ main: request.main, roundAt: request.roundAt, log: request.log, ...(request.skipCreed === undefined ? {} : { skipCreed: request.skipCreed }) }).catch((error: unknown) => {
      request.log(`[turn.post] 后台会话抛出（不拖累已返回的那一轮）：${error instanceof Error ? error.message : String(error)}`);
    });
  });
  return signal;
}
