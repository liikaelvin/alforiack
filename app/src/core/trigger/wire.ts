/**
 * core/trigger/wire.ts —— **接线（最小闭环）**：带时间戳的请求 → 既有信号 → main
 *
 * ## 一句话
 * 触发器只产 `{ task, at, payload }`；本件把它们**翻成既有信号**（`config.carrier` 是 `SIGNAL_IDS` 里已有的 id，
 * 不新造），并按 `enqueue({ id, trigger, roundAt, at, payload })` 交给 main —— `at` **由触发器给**，
 * `roundAt` 也是（＝这一拍 `tick()` 读到的那一次钟）：**进 main 之后时间只剩元数据**，main 不读钟（#67）。
 *
 * ## 为什么 sink 是注入的端口而不是 import main
 * 触发器批不绕过装配层（`core/main.ts` 的登记归它）；本件只要一个「入队一条」的结构口
 * （`main.enqueue` 正好满足），装不装得上由装配点决定，本件不 import 装配层（也避免成环）。
 *
 * ## 不做什么
 * 不读钟（`at` 只用请求里那一个）、不排信号之外的东西、不判开关。
 */
import type { EnqueueRequest, Signal, SignalId } from '../events.js';
import type { TriggerRegistry } from './support/registry.js';
import type { TriggerRequest, TriggerTaskId, TriggerTick } from './types.js';

/** 入队口（`main.enqueue` 满足这个结构）。 */
export interface TriggerSink {
  readonly enqueue: (request: EnqueueRequest) => Signal;
}

/** 一条落进 main 的轨迹行：`task`（谁敲的）／`at`（触发器给的时间戳）／`seq`（main 发的号）。 */
export interface WiredTriggerRow {
  readonly task: TriggerTaskId;
  readonly at: number;
  readonly seq: number;
  readonly carrier: SignalId;
  readonly dedupeKey: string;
}

/**
 * 把这次 tick 的请求逐条翻成信号并交给 main。
 *
 * - 顺序＝`requests` 的顺序（触发器已按数据件的 `order` 排好，本件不再排）；
 * - 载荷：任务自己那份 ＋ `event`（任务名，供下游按名字认）＋ `triggerDedupeKey`（同一到期点的留痕）；
 * - `trace.trigger` 记任务名（main 只要求非空串），`trace.at` 就是触发器给的时间；
 * - 〔B-30〕`roundAt` ＝**这一拍的时刻**（`TriggerTick.at`，由调用方原样传进来）——它不是某条请求的时刻，
 *   而是「这一轮跑在什么时候」。缺 ⇒ `main.enqueue` 抛并点名（本件不补、不读钟）。
 */
export function wireRequests(
  requests: readonly TriggerRequest[],
  registry: TriggerRegistry,
  sink: TriggerSink,
  roundAt: number,
): readonly WiredTriggerRow[] {
  const rows: WiredTriggerRow[] = [];
  for (const request of requests) {
    const carrier = registry.configOf(request.task).carrier;
    const signal = sink.enqueue({
      id: carrier,
      trigger: request.task,
      roundAt,
      at: request.at,
      payload: { ...request.payload, event: request.task, triggerDedupeKey: request.dedupeKey },
    });
    rows.push({ task: request.task, at: request.at, seq: signal.trace.seq, carrier, dedupeKey: request.dedupeKey });
  }
  return rows;
}

export interface TriggerRunner {
  /** 一次闭环：tick（读钟、判到期）→ 翻信号 → 交 main；回交轨迹行（task／at／seq）。 */
  readonly run: () => { readonly tick: TriggerTick; readonly rows: readonly WiredTriggerRow[] };
}

/** 造一只「触发器 → main」的跑手（最小闭环；装配点调 `run()` 即可）。 */
export function createTriggerRunner(options: {
  readonly trigger: { readonly tick: () => TriggerTick };
  readonly registry: TriggerRegistry;
  readonly sink: TriggerSink;
}): TriggerRunner {
  return {
    run: () => {
      const tick = options.trigger.tick();
      // 〔B-30〕这一拍唯一的时间（`tick.at`）原样交给 main：既是 `roundAt`，也是缺省 `at` 的来源。
      const rows = wireRequests(tick.requests, options.registry, options.sink, tick.at);
      return { tick, rows };
    },
  };
}
