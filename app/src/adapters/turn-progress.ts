/**
 * adapters/turn-progress.ts —— **这一轮她现在做到哪一步**（只读、进程内、不落盘）
 *
 * 为什么要有这一件：一轮对话要 8–11 秒，页面上却只有一个「正在输入…」，用户不知道她在干嘛。
 * 真·流式（逐 token）要先改模型端口与服务层的流式响应，那是另一件事；这里先做**能立刻看到的那一层**：
 * 后端在处理这一轮时把「阶段」写在进程内存里，页面用 `GET /turn/state` 每 400ms 问一次，
 * 就能显示「她在想 / 她在写 / 她在记」。
 *
 * 三条纪律：
 * 1. **只读**：本件不写盘、不落任何文件；进程一停，阶段自然归零。
 * 2. **不新增写入口**：`POST /turn` 是既有写入口，这里只是它内部的一行状态标注。
 * 3. **多档案无冲突**：同一进程同时只服务一个档案（切档案会重启后端），所以状态不需要按档案分键。
 */

import type { ServiceRoute } from './local-service.js';

/** 阶段（事实级）：`idle` 不在处理；`thinking` 在推理；`recalling` 在查记忆；`diarizing` 在写日记；`tidying` 在整理记忆；`working` 在干活（等 B-02 接入 worker）；`saving` 落盘。 */
import { endBlock, phaseBlock, toolBlock, type TurnEventFrame } from '../core/turn-events-blocks.js';

export const TURN_PHASES = ['idle', 'thinking', 'recalling', 'diarizing', 'tidying', 'working', 'saving'] as const;
export type TurnPhase = (typeof TURN_PHASES)[number];

/**
 * 〔双泵〕**阶段是谁标的**：`turn`＝前台那一轮（用户正在等）；`post`＝后台整理（用户没在等）。
 *
 * 为什么要这一格：`turn-progress` 是**进程内单例**，双泵之后有两个来源都往这里标
 * （`docs/plan-call-chain.md` v2 §2.3「阶段反馈」）。没有来源标记时，后台整理会把前台那一轮的
 * 阶段顶掉、或在前台跑着时把 `idle` 标上。页面按 `phase` 显示（`tidying` ⇒「她在整理记忆」，逻辑不变），
 * 来源只用来判断「这一格现在归谁」。
 */
export type PhaseSource = 'turn' | 'post';

interface TurnState {
  phase: TurnPhase;
  /** 这一轮开始的时刻（epoch 秒）；`idle` 时为 `null`。 */
  since: number | null;
  /** 标这一格的是谁（`idle` 时为 `null`）。 */
  source: PhaseSource | null;
}

const state: TurnState = { phase: 'idle', since: null, source: null };

/** 阶段快照（对外的形状）。 */
export interface TurnStateSnapshot {
  readonly phase: TurnPhase;
  readonly since: number | null;
  readonly source: PhaseSource | null;
}

/** 阶段变化的订阅者（`GET /turn/events` 用它把变化推给页面）。 */
type PhaseListener = (snapshot: TurnStateSnapshot) => void;
const listeners = new Set<PhaseListener>();
/** 〔② 内容块〕块级订阅者（与阶段订阅并存；页面按块渲染）。 */
const blockListeners = new Set<(frame: TurnEventFrame) => void>();

/** 发一个工具块（谁真调了工具谁发；没人订阅就什么都不做）。 */
/** 〔流式〕把一段增量交给页面（块 kind=text；`delta:true` 表示这是增量，不是整段）。 */
export function emitTextDelta(delta: string, atEpochSeconds: number): void {
  if (delta === '') return;
  const frame: TurnEventFrame = { type: 'block', block: { kind: 'text', text: delta, at: atEpochSeconds * 1000, citations: [] } };
  for (const listener of [...blockListeners]) { try { listener(frame); } catch { /* 订阅者坏了不影响这一轮 */ } }
}

export function emitToolBlock(input: { readonly tool: string; readonly status: 'started' | 'done' | 'failed'; readonly result?: string; readonly atEpochSeconds: number }): void {
  const frame = toolBlock({ tool: input.tool, status: input.status, at: input.atEpochSeconds * 1000, ...(input.result === undefined ? {} : { result: input.result }) });
  for (const listener of [...blockListeners]) { try { listener(frame); } catch { /* 订阅者坏了不影响这一轮 */ } }
}

/**
 * 标一个阶段（`/turn` 内部调用；`since` 只在离开 idle 时重记）。
 * `source` 缺省 `'turn'`（前台）——既有调用点一处不改；后台整理那一拍显式传 `'post'`。
 */
export function markTurnPhase(phase: TurnPhase, nowEpochSeconds: number, source: PhaseSource = 'turn'): void {
  if (phase === 'idle') { state.phase = 'idle'; state.since = null; state.source = null; }
  else {
    if (state.phase === 'idle') state.since = nowEpochSeconds;
    state.phase = phase;
    state.source = source;
  }
  const snapshot: TurnStateSnapshot = { phase: state.phase, since: state.since, source: state.source };
  for (const listener of [...listeners]) {
    try { listener(snapshot); } catch { /* 订阅者自己坏了不能影响这一轮 */ }
  }
}

/** 当前阶段（读数用）。 */
export function currentTurnPhase(): TurnStateSnapshot {
  return { phase: state.phase, since: state.since, source: state.source };
}

/** 路由名（页面就用这一条）。 */
export const TURN_STATE_PATH = '/turn/state';
/** 阶段流的路由名（SSE；只读）。 */
export const TURN_EVENTS_PATH = '/turn/events';

/**
 * **`GET /turn/events`**（只读 SSE）：阶段一变就推一帧 `data: {"phase","since","source"}`。
 *
 * 什么时候结束：
 * - 已经看到过 `thinking`／`saving`，然后再回到 `idle` ⇒ 这一轮完了，收尾；
 * - 打开时本来就是 `idle`，且 1.5 秒内没有新一轮 ⇒ 直接收尾（**不让探活的脚本挂 3 分钟**）；
 * - 兜底 180 秒。
 * 它**不触发任何一轮**，只是把 `/turn` 内部已经标好的阶段转发出去（不新增写入口）。
 */
export function buildTurnEventRoutes(): readonly ServiceRoute[] {
  const frame = (snapshot: TurnStateSnapshot): string =>
    `data: ${JSON.stringify(snapshot)}\n\n`;
  return [
    {
      method: 'GET',
      path: TURN_EVENTS_PATH,
      contentType: 'text/event-stream; charset=utf-8',
      handler: () => '',
      stream: async (_request, send) => {
        await new Promise<void>((resolve) => {
          let sawBusy = false;
          let extraIdle: unknown = null;
          let done = false;
          const finish = (): void => {
            if (done) return;
            done = true;
            const clear = (globalThis as unknown as { clearTimeout: (id: unknown) => void }).clearTimeout;
            clear(hardTimer);
            clear(idleGrace);
            if (extraIdle !== null) (globalThis as unknown as { clearTimeout: (id: unknown) => void }).clearTimeout(extraIdle);
            listeners.delete(listener);
            blockListeners.delete(blockListener);
            resolve();
          };
          const listener: PhaseListener = (snapshot) => {
            if (done) return;
            if (snapshot.phase !== 'idle') sawBusy = true;
            send(frame(snapshot));
            if (snapshot.phase !== 'idle') {
              const atMs = (snapshot.since ?? 0) * 1000;
              blockListeners.forEach((listener) => { try { listener(phaseBlock(snapshot.phase, atMs)); } catch { /* 忽略 */ } });
            }
            // 〔② 内容块〕前台 idle 之后**再等一会儿**：后台整理（turn.post）的块帧常在 idle 之后才到，
            // 立刻收流会把工具块吞掉（实测：tidy 跑了、块没送出去）。
            if (snapshot.phase === 'idle' && sawBusy && extraIdle === null) {
              const g = (globalThis as unknown as { setTimeout: (fn: () => void, ms: number) => unknown }).setTimeout;
              extraIdle = g(() => finish(), 3000);
            }
          };
          const hardTimer = setTimeout(finish, 180000);
          // 打开时就是空闲：给 1.5 秒等新一轮开跑，等不到就结束（探活友好）
          const idleGrace = setTimeout(() => { if (!sawBusy) finish(); }, 1500);
          listeners.add(listener);
          const blockListener = (frameObj: TurnEventFrame): void => { if (!done) send(`data: ${JSON.stringify(frameObj)}\n\n`); };
          blockListeners.add(blockListener);
          send(frame({ phase: state.phase, since: state.since, source: state.source }));
          if (state.phase === 'idle' && !sawBusy) {
            // 保持空闲宽限；一旦有新阶段，listener 会把它标成 busy
          }
        });
      },
    },
  ];
}

/**
 * **`GET /turn/state`**（只读）：`{ phase, sinceEpochSeconds, elapsedMs }`。
 * `phase='idle'` ⇒ 这一轮结束了（页面据此把阶段行收掉）。
 */
export function buildTurnStateRoutes(config: { readonly now: () => number } = { now: () => Date.now() }): readonly ServiceRoute[] {
  return [
    {
      method: 'GET',
      path: TURN_STATE_PATH,
      // 非 raw 路由：只交读数，信封（`{code:'ok', result}`）由服务层统一包
      handler: () => {
        const current = currentTurnPhase();
        const nowMs = config.now();
        const elapsedMs = current.since === null ? null : Math.max(0, Math.round(nowMs - current.since * 1000));
        // 〔双泵〕`source` 一起回交：页面据此区分「她在想」（前台）与「她在整理记忆」（后台）。
        return { phase: current.phase, sinceEpochSeconds: current.since, elapsedMs, source: current.source };
      },
    },
  ];
}
