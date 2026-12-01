/**
 * core/proactive-refresh.ts —— **事件驱动的刷新**（纯函数 · 无定时器 · 不调模型）
 *
 * 口径：所有者 2026-10-16「我们改成动态刷新。刷新次数跟时间流逝没关系，非用户触发应该不用调用模型吧？」
 * ⇒ ① **取消定时扫描**：本文件没有定时器、没有轮询、没有 `Date.now`，只在**事件到达**时算一次；
 *   ② **三个事件**：打开软件（`app-open`）／用户发言前（`before-turn`）／页面重新聚焦（`refocus`）；
 *   ③ 每次用**当时传入的 `now`** 算一次 `proactiveRate`，结果写回断面 `character.proactive`
 *   `{ rate, timeLeg, emoLeg, at, reason }`；
 *   ④ **不调模型**：本文件**不 import 任何 Llm 端口**（`ports/llm` 等）。
 *
 * 数值纪律（R9）：率与两腿全部来自 `core/proactive-rate.ts`（配置读 `app/data/proactive-config.json`），
 * 本文件**不含任何数值**、不补默认值、派生量仍由调用方给。
 */
import { proactiveRate, type ProactiveAxes, type ProactiveRateConfig, type RateMemory } from './proactive-rate.js';
import type { Snapshot } from './snapshot.js';

/** 三个事件（**只这三个**；刷新次数与时间流逝无关）。 */
export const PROACTIVE_EVENTS = ['app-open', 'before-turn', 'refocus'] as const;

/** 一次刷新由哪个事件引起。 */
export type ProactiveEvent = (typeof PROACTIVE_EVENTS)[number];

/** 事件的中文名（只作 `reason` 的**留痕**，不参与计算）。 */
export const PROACTIVE_EVENT_LABELS: Readonly<Record<ProactiveEvent, string>> = {
  'app-open': '打开软件',
  'before-turn': '用户发言前',
  refocus: '页面重新聚焦',
};

/** 写回断面的那个字段（**不算写入口**：它只是断面里的一段读数，落盘仍走既有 `writeSnapshot`）。 */
export interface ProactiveStamp {
  readonly rate: number;
  readonly timeLeg: number;
  readonly emoLeg: number;
  /** 本次事件**当时**的 `now`（epoch 秒；由调用方读一次钟后传入，本文件不读钟）。 */
  readonly at: number;
  readonly reason: string;
}

/** 刷新入参：断面、记忆、**注入的 `now`**、配置、事件。 */
export interface ProactiveRefreshInput {
  readonly snapshot: Pick<Snapshot, 'character'>;
  readonly memory: readonly RateMemory[];
  readonly now: number;
  readonly config: ProactiveRateConfig;
  readonly event: ProactiveEvent;
  /** 〔B-39〕四根人格轴（缺 ⇒ `proactiveRate` 抛；本件不补默认值）。 */
  readonly axes: ProactiveAxes;
}

/** **算一次**：`proactiveRate` 的两腿 max ＋ 事件留痕（纯函数，同一入参两次调用逐字相等）。 */
export function proactiveStamp(input: ProactiveRefreshInput): ProactiveStamp {
  const { rate, timeLeg, emoLeg, reason } = proactiveRate({
    snapshot: input.snapshot,
    memory: input.memory,
    now: input.now,
    config: input.config,
    axes: input.axes,
  });
  return { rate, timeLeg, emoLeg, at: input.now, reason: `${PROACTIVE_EVENT_LABELS[input.event]}｜${reason}` };
}

/** **写回断面**（返回新对象，不改入参）：`character.proactive` 只此一份，别的段一字不动。 */
export function withProactive(snapshot: Snapshot, stamp: ProactiveStamp): Snapshot {
  return { ...snapshot, character: { ...snapshot.character, proactive: { ...stamp } } };
}
