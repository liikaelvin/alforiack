/**
 * core/main-request-types.ts —— 请求队列的**类型面**（一条请求／一条信号／跑完的收据／装配注入）。
 */
import type { PumpReport } from './main-types.js';
import type { FullReading, LateRequestReading, RequestQueueReceipt } from './request-queue.js';

/**
 * 〔B-31〕**一条请求里的信号**（`{id, trigger, at?, payload?, seq?}`）：形状与 `EnqueueRequest` 同义，
 * 只少了 `roundAt`——请求的 `roundAt` 是**整条请求**的（这一轮何时发起），不是每条信号的缺省。
 */
export interface MainRequestSignal {
  readonly id: string;
  readonly trigger: string;
  readonly payload?: Readonly<Record<string, unknown>>;
  /** 显式序号（仅重放用）。 */
  readonly seq?: number;
  /** 这条信号自己发生的时刻（可早于请求的 `roundAt`；不给 ⇒ 取请求的 `roundAt`）。 */
  readonly at?: number;
}

/**
 * 〔B-31〕**一个请求**＝`{ roundAt, signals }`（`DECISIONS #69`：「实际上的时序是由请求发起的时间排队保证的。」）。
 *
 * - `roundAt`：**发起时刻**（触发器这一拍读到的钟）——队列的排序键，也是本轮 `pump({roundAt})` 的处理时刻；
 * - `signals`：这一轮要跑的若干条信号（顺序＝入队顺序；`emits` 追加在其后，仍是既有的 `pump` 规则）；
 * - **不是**「按 `signal.at` 排序」：那是「这条信号发生在何时」，与「这一轮何时发起」是两个值（〔B-30〕）。
 */
export interface MainRequest {
  readonly roundAt: number;
  readonly signals: readonly MainRequestSignal[];
}

/** 〔B-31〕一条请求跑完之后回交的信号读数（真正发下去的号在这里，入队时还没有）。 */
export interface MainRequestSignalReceipt {
  readonly id: string;
  readonly seq: number;
  readonly at: number;
}

/** 〔B-31〕一条请求的**收据**（＝队列收据 ＋ 本件跑出来的东西）。 */
export interface MainRequestReceipt {
  /** 第几条入队请求（1 起）。 */
  readonly index: number;
  /** 到达序（同 `index`）。 */
  readonly arrival: number;
  /** 发起时刻（排序键）。 */
  readonly roundAt: number;
  /** 开始跑的观测时刻（装配注入了 `stamp` 才有；否则 `null`——main 不为它读钟）。 */
  readonly startedAt: number | null;
  /** 跑完的观测时刻（同上）。 */
  readonly finishedAt: number | null;
  /** 提交时是否迟到（`roundAt < 提交时已见最大 roundAt`）。 */
  readonly late: boolean;
  /** 提交时已见的最大发起时刻。 */
  readonly watermarkAtSubmit: number | null;
  /** 本条请求真发出去的信号（`id`／`seq`／`at`）。 */
  readonly signals: readonly MainRequestSignalReceipt[];
  /** 本条的泵读数（一次请求＝一次 `pump`）。 */
  readonly report: PumpReport | null;
  /** 本条是否跑成（`false` ⇒ `error` 有原文；队列不因此停，下一条照跑）。 */
  readonly ok: boolean;
  readonly error: string | null;
}

/** 〔B-31〕一次 `pumpRequests()` 的整包读数。 */
export interface RequestPumpReport {
  /** 本轮抽干跑过的请求收据（**按跑的顺序**）。 */
  readonly receipts: readonly MainRequestReceipt[];
  /** 迟到读数（red 级报警；`roundAt` 早于已见水位 ⇒ 仍补跑）。 */
  readonly late: readonly LateRequestReading[];
  /** 队列满的拒收读数（负控制读它；拒收＝没入队，不是丢）。 */
  readonly full: readonly FullReading[];
  /** 队列上限与它的出处（数据件 `app/data/request-queue.json`）。 */
  readonly capacity: number;
  readonly capacitySource: string;
  /** 抽干之后的队里还剩几条、已见／已跑完的最大发起时刻。 */
  readonly pending: number;
  readonly watermark: number | null;
  readonly processedWatermark: number | null;
  /** 恒 `0`：本件不丢请求。 */
  readonly dropped: number;
  /** 本次抽干里跑失败的条数（`ok=false`）。 */
  readonly failed: number;
}

/** 〔B-31〕装配可注入的请求队列设置（上限／出处／观测时钟；都不给 ⇒ 兜底容量、收据时刻为 `null`）。 */
export interface RequestQueueInjection {
  /** 上限（条）：产品侧由装配读数据件 `app/data/request-queue.json` 后注入。 */
  readonly capacity?: number;
  /** 上限的出处（读数原样带出）。 */
  readonly capacitySource?: string;
  /** 观测时钟（只写收据的 `startedAt`／`finishedAt`，不参与排序／判定）。 */
  readonly stamp?: () => number;
}
