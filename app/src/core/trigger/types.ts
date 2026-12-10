/**
 * core/trigger/types.ts —— **触发器与支持库的公共形状**（纯类型＋两张字面表；零 IO、零读钟）
 *
 * ## 这一件是什么（所有者定稿，逐字）
 * 「只有触发器能写入时间戳。触发器发出带时间戳的请求，进入 main 之后，时间就没有意义了，只是一串编号。」
 * ⇒ 这里定义的就是那个**请求**：`{ task, at, payload }`（＋去重键，供支持库判「同一到期点只发一次」）。
 *
 * ## 为什么 `at` 只有一个来源
 * `TriggerRequest.at` **只能**是 `createTrigger(...).tick()` 那一次读钟的结果（见 `../trigger.ts`）。
 * 各任务的 `request(state, now)` 只产 `payload`，**产不出 `at`** —— 结构上就不给第二条时间源。
 *
 * ## 五类任务（简报逐字：心跳／自主开口／睡眠整理／时段整理／用户信息）
 * 名字表在**这里**（类型层），到期判定／请求体／去重键在 `./support/registry.ts` 一处声明，
 * 数值与顺序在 `app/data/trigger-config.json`（团队构造·待确认）。
 */

/**
 * 五类任务 id（简报顺序；**发出顺序不取这张表**，取数据件的 `order`，见 `support/order.ts`）。
 *
 * ## 改名留档〔B-33〕
 * 第二格原为 `'self-initiate'`（自主开口），按 `team/DECISIONS-xinyun.md` #70② 改名为 `'self-act'`（自主行动）。
 * 旧名只在本注留档：代码／数据件／信号名／片区名里已无它（判据：`app/scripts/b33-self-act-check.mjs` ①）。
 */
export const TRIGGER_TASK_IDS = [
  'heartbeat',
  'self-act',
  'sleep-consolidate',
  'period-consolidate',
  'user-info',
] as const;

export type TriggerTaskId = (typeof TRIGGER_TASK_IDS)[number];

/** 是不是五类任务之一（收窄；未知串一律 false，不猜、不自动登记）。 */
export function isTriggerTaskId(value: unknown): value is TriggerTaskId {
  return typeof value === 'string' && (TRIGGER_TASK_IDS as readonly string[]).includes(value);
}

/**
 * 一类任务的自持状态（**由触发器持有**，不经 main、不经缓存片区）：
 * - `lastAt`：上次为它发出请求的时刻（epoch 秒；`null`＝还没发过）；
 * - `seen`：最近发过的**去重键**（尾截断到数据件的 `seenLimit`）——状态丢了也还能挡同一到期点。
 */
export interface TaskState {
  readonly lastAt: number | null;
  readonly seen: readonly string[];
}

/** 全体的状态：五类任务各一格（缺格按「没发过」读，不猜别的）。 */
export type TriggerState = Readonly<Record<TriggerTaskId, TaskState>>;

/** 空状态（第一次运行／状态丢失）：每格 `{lastAt:null, seen:[]}`。 */
export const EMPTY_TRIGGER_STATE: TriggerState = {
  heartbeat: { lastAt: null, seen: [] },
  'self-act': { lastAt: null, seen: [] },
  'sleep-consolidate': { lastAt: null, seen: [] },
  'period-consolidate': { lastAt: null, seen: [] },
  'user-info': { lastAt: null, seen: [] },
};

/**
 * **一条带时间戳的请求**——触发器唯一的产出物。
 * `at` 是触发器读到的墙钟；`payload` 归任务自己（不装业务数值以外的东西）；
 * `dedupeKey` 标出这条请求属于哪个到期点（支持库按 `task + 到期点` 去重）。
 */
export interface TriggerRequest {
  readonly task: TriggerTaskId;
  /** 触发器那一次读钟的结果（epoch 秒）。**进 main 之后只是元数据**，不参与调度。 */
  readonly at: number;
  readonly payload: Readonly<Record<string, unknown>>;
  readonly dedupeKey: string;
}

/**
 * 一类任务的登记形状（简报：「任务登记器：{ id, 到期判定, 请求体, 去重键 } 一处声明」）。
 *
 * - `isDue(state, now)`：到期判定（**两参**，与简报逐字同名同形）；阈值由 `params` 闭包持有；
 * - `request(state, now)`：**请求体**（只产 `payload`——`at` 由触发器读钟后统一给，任务产不出第二份时间）；
 * - `dedupeKey(state, now)`：去重键（`task@到期点`）。
 *
 * 纯函数：不读钟、不写盘、不调模型、不 import 任何模块实现。
 */
export interface TriggerTaskSpec {
  readonly id: TriggerTaskId;
  /** 数据件里这一类任务的 `params`（原样留档；判定件自己校验自己那几个键）。 */
  readonly params: Readonly<Record<string, number>>;
  isDue(state: TaskState, now: number): boolean;
  request(state: TaskState, now: number): Readonly<Record<string, unknown>>;
  dedupeKey(state: TaskState, now: number): string;
}

/** 一次 tick 的读数：读了几点、发了哪些请求、哪些被判过又被挡下。 */
export interface TriggerTick {
  /** 本次 tick 读到的墙钟（**一次 tick 只读一次**）。 */
  readonly at: number;
  readonly requests: readonly TriggerRequest[];
  /** 到期但被去重键挡下的（同一到期点重复拨钟／状态丢失后的重放）。 */
  readonly deduped: readonly { readonly task: TriggerTaskId; readonly dedupeKey: string }[];
}
