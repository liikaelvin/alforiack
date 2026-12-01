/**
 * core/refresh.ts —— **结算核心：区间内事件回放**（纯函数 · 不调模型 · 不读钟）
 *
 * 口径 `team/spec-refresh.md`：结算面＝`[lastRefreshAt, now]`；动作＝在区间内**求出每个事件的触发时刻**再按时间序回放，
 * 事件带**真实时间戳**；跳过面＝Δt < 阈值且区间内无事件 ⇒ `prepared:false` 且 `lastRefreshAt` 不推进；
 * 幂等＝`now <= lastRefreshAt` ⇒ no-op；任何阈值／周期**全部来自 `config`**（`app/data/refresh-config.json`），
 * 本文件无默认数值、不 import 任何 Llm 端口；未载数值的判据为 `null` ⇒ 不产该类事件并写进 `reason`（不代填）。
 * 「求触发时刻」＝**数值二分（1s 分辨率）**：`firstAt` 在 `[last, now]` 上取 `hit(t)` 的第一个真点。
 */
import { halfLifeHoursOf, proactiveRate, recallThresholdOf, type ProactiveAxes, type ProactiveRateConfig, type RateMemory } from './proactive-rate.js';
import type { Snapshot } from './snapshot.js';

/** 五类事件（v1，照 spec §2 表）。 */
export const REFRESH_EVENT_KINDS = ['day_rollover', 'memory_recall_drop', 'consolidation', 'proactive_cross', 'emotion_settle'] as const;
export type RefreshEventKind = (typeof REFRESH_EVENT_KINDS)[number];
/** 一条回放出来的事件：`at`＝**真实时刻**（epoch 秒），`deliver`＝是否需送达（spec §3 甲案）。 */
export interface RefreshEvent { readonly kind: RefreshEventKind; readonly at: number; readonly deliver: boolean; readonly detail: string }
/** 断面内的结算状态（落 `character.refresh`；`snapshot.ts` 的 `ordered()` 尚未搬该键＝写域外，见报告）。 */
export interface RefreshState {
  readonly lastRefreshAt: number; readonly pendingEvents: readonly RefreshEvent[];
  readonly dayRollovers: readonly string[]; readonly consolidations: number;
}
export interface RefreshSnapshot extends Snapshot { readonly refresh?: RefreshState }
/** 配置：全部由调用方注入（本文件不读文件、不读钟）。 */
export interface RefreshConfig {
  readonly rate: ProactiveRateConfig; readonly memory: readonly RateMemory[];
  readonly dayCut: { readonly offsetHours: number; readonly splitHour: number };
  readonly skip: { readonly minElapsedSeconds: number };
  readonly consolidation: { readonly periodSeconds: number };
  /** 主动表达率的穿越阈值；未载 ⇒ `null`（不产 `proactive_cross`）。 */
  readonly proactiveCrossThreshold: number | null;
}
/** 结算结果：新断面、是否真的结算了、回放出的全部事件（时间序）、依据说明。 */
export interface SettleResult { readonly snapshot: RefreshSnapshot; readonly prepared: boolean; readonly events: readonly RefreshEvent[]; readonly reason: string }

const DAY = 86_400;

/** 日键（口径同 `core/diary/library.ts` 的 `dayKey`：墙切点由 `cut` 声明）。 */
function dayKeyOf(at: number, cut: RefreshConfig['dayCut']): string {
  const d = new Date((at + cut.offsetHours * 3600 - cut.splitHour * 3600) * 1000);
  return `${String(d.getUTCFullYear())}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}
/** 区间内跨过的每个本地日切时刻（升序）。 */
function dayRollovers(last: number, now: number, cut: RefreshConfig['dayCut']): number[] {
  const shift = cut.offsetHours * 3600 - cut.splitHour * 3600;
  const out: number[] = [];
  for (let at = (Math.floor((last + shift) / DAY) + 1) * DAY - shift; at <= now; at += DAY) out.push(at);
  return out;
}
/* ── 日键／日切点：写侧（W1）判「跨日」要用同一份墙切口径，故把 `dayKeyOf` 的两种导出形放出来（纯函数） ───────── */
/** 时刻 → 日键（与 `dayKeyOf` 同式；导出给写侧用同一份口径，不另写一套）。 */
export function dayKeyAt(at: number, cut: RefreshConfig['dayCut']): string { return dayKeyOf(at, cut); }
/** 日键 → **该日的切点**（epoch 秒）＝`dayKeyOf` 的逆运算：`at` 满足 `dayKeyOf(at)===dayKey ∧ at` 是切点本身。
 *  形不符 ⇒ **抛**（不猜、不拿 0 顶）。 */
export function dayStartOf(dayKey: string, cut: RefreshConfig['dayCut']): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/u.exec(dayKey);
  if (match === null) throw new Error(`日键只认 'YYYY-MM-DD'，实得 ${JSON.stringify(dayKey)}`);
  const shift = cut.offsetHours * 3600 - cut.splitHour * 3600;
  const utcMidnight = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])) / 1000;
  return utcMidnight - shift;
}
/** 一次「跨日」判定：`prevAt` 与 `now` 的日键是否不同（`prevAt` 缺 ⇒ 判不出，`rolled:false`＝不据此巩固）。 */
export interface DayRoll {
  readonly rolled: boolean; readonly prevDayKey: string | null; readonly dayKey: string;
  /** 本日切点／次日切点（epoch 秒，闭开区间 `[dayStart, dayEnd)`）。 */
  readonly dayStart: number; readonly dayEnd: number;
  /** **上一日**（`prevDayKey`）的切点；`prevAt` 缺 ⇒ `null`（M-06「当天被取过的」＝上一日窗口，写侧据此取条目）。 */
  readonly prevDayStart: number | null;
}
/** 跨日判定（纯函数 · 不读钟）：写侧「日切巩固」的**唯一**判据入口。 */
export function dayRolledOver(prevAt: number | null, now: number, cut: RefreshConfig['dayCut']): DayRoll {
  const dayKey = dayKeyOf(now, cut), dayStart = dayStartOf(dayKey, cut);
  const prevDayKey = prevAt === null ? null : dayKeyOf(prevAt, cut);
  return { rolled: prevDayKey !== null && prevDayKey !== dayKey, prevDayKey, dayKey, dayStart, dayEnd: dayStart + DAY,
    prevDayStart: prevDayKey === null ? null : dayStartOf(prevDayKey, cut) };
}
/** **数值二分（1s）**：前置 `hit(lo)===false`、`hit(hi)===true`；返回第一个满足 `hit` 的整秒时刻。 */
function firstAt(lo: number, hi: number, hit: (at: number) => boolean): number {
  let a = lo; let b = hi;
  while (b - a > 1) { const mid = Math.floor((a + b) / 2); if (hit(mid)) b = mid; else a = mid; }
  return b;
}
/** 记忆激活值跌破 τ 的时刻（A(t)=A₀·exp(−ln2·Δt/T½_i)，**每条自己的半衰期**〔B-39〕；τ 现算）。 */
function memoryDrops(memory: readonly RateMemory[], last: number, now: number, rate: ProactiveRateConfig, axes: ProactiveAxes): RefreshEvent[] {
  const threshold = recallThresholdOf(rate, axes);
  const out: RefreshEvent[] = [];
  for (const entry of memory) {
    const lambda = Math.log(2) / halfLifeHoursOf(entry, rate);
    const activation = (at: number): number => entry.initialActivation * Math.exp(-lambda * ((at - entry.lastMentionedAt) / 3600));
    if (!(activation(last) > threshold) || activation(now) > threshold) continue;
    out.push({ kind: 'memory_recall_drop', at: firstAt(last, now, (at) => activation(at) <= threshold), deliver: true,
      detail: `记忆 ${entry.id} 激活值跌破 recallThreshold（${String(threshold)}）` });
  }
  return out;
}
/** 主动表达率穿越阈值的时刻（1s 二分）；阈值未载 ⇒ 不产事件。 */
function proactiveCross(snapshot: Pick<Snapshot, 'character'>, memory: readonly RateMemory[], last: number, now: number, cfg: RefreshConfig, axes: ProactiveAxes): RefreshEvent[] {
  const threshold = cfg.proactiveCrossThreshold;
  if (threshold === null) return [];
  const rate = (at: number): number => proactiveRate({ snapshot, memory, now: at, config: cfg.rate, axes }).rate;
  if (!(rate(last) < threshold) || !(rate(now) >= threshold)) return [];
  return [{ kind: 'proactive_cross', at: firstAt(last, now, (at) => rate(at) >= threshold), deliver: true, detail: `主动表达率穿越阈值（${String(threshold)}）` }];
}
/** 巩固周期到点（每 `periodSeconds` 一次，锚在 `lastRefreshAt`）。 */
function consolidations(last: number, now: number, periodSeconds: number): RefreshEvent[] {
  const out: RefreshEvent[] = [];
  for (let at = last + periodSeconds; at <= now; at += periodSeconds) out.push({ kind: 'consolidation', at, deliver: false, detail: '巩固周期到（改写上限／合并）' });
  return out;
}

/** **结算**：`settle(断面, now, config, axes) → { snapshot', prepared, events, reason }`（纯函数：同一入参同一输出，不调模型）。 */
export function settle(snapshot: RefreshSnapshot, now: number, config: RefreshConfig, axes: ProactiveAxes): SettleResult {
  const last = snapshot.refresh?.lastRefreshAt;
  if (last === undefined) return { snapshot, prepared: false, events: [], reason: '无 lastRefreshAt（首次结算无区间，断面不动）' };
  if (!(now > last)) return { snapshot, prepared: false, events: [], reason: `now ≤ lastRefreshAt（${String(now)} ≤ ${String(last)}）⇒ 幂等 no-op` };

  const found = [
    ...dayRollovers(last, now, config.dayCut).map((at): RefreshEvent => ({ kind: 'day_rollover', at, deliver: false, detail: `跨本地日切 → ${dayKeyOf(at - 1, config.dayCut)} → ${dayKeyOf(at, config.dayCut)}` })),
    ...memoryDrops(config.memory, last, now, config.rate, axes),
    ...consolidations(last, now, config.consolidation.periodSeconds),
    ...proactiveCross(snapshot, config.memory, last, now, config, axes),
  ].sort((a, b) => a.at - b.at || REFRESH_EVENT_KINDS.indexOf(a.kind) - REFRESH_EVENT_KINDS.indexOf(b.kind));

  const delta = now - last;
  if (delta < config.skip.minElapsedSeconds && found.length === 0) {
    return { snapshot, prepared: false, events: [], reason: `Δt=${String(delta)}s < ${String(config.skip.minElapsedSeconds)}s 且区间内无事件 ⇒ 跳过结算（lastRefreshAt 不推进）` };
  }

  const previous = snapshot.refresh;
  const delivered = found.filter((event) => event.deliver);
  const next: RefreshSnapshot = { ...snapshot, refresh: {
    lastRefreshAt: now,
    pendingEvents: [...(previous?.pendingEvents ?? []), ...delivered],
    dayRollovers: [...(previous?.dayRollovers ?? []), ...found.filter((e) => e.kind === 'day_rollover').map((e) => dayKeyOf(e.at, config.dayCut))],
    consolidations: (previous?.consolidations ?? 0) + found.filter((e) => e.kind === 'consolidation').length,
  } };
  const count = (kind: RefreshEventKind): number => found.filter((e) => e.kind === kind).length;
  const notes = [`日切 ${String(count('day_rollover'))}`, `记忆跌破 ${String(count('memory_recall_drop'))}`, `巩固 ${String(count('consolidation'))}`,
    `主动穿越 ${config.proactiveCrossThreshold === null ? '未产（阈值未载）' : String(count('proactive_cross'))}`, '情绪收敛 未产（情绪动力学不在本件）'];
  return { snapshot: next, prepared: true, events: found,
    reason: `回放区间 [${String(last)}, ${String(now)}] Δt=${String(delta)}s：${notes.join('／')}；待送达 ${String(delivered.length)} 条` };
}

/* ── 打开顺序：**先补结算、再读缓存**（硬口径 4；顺序写进 `log`，可核查） ────────── */
/** 上一轮缓存（读侧解析后的产物）：`turn`＝轮号；`at`＝该轮时刻，缺 ⇒ `null`（不当 0）。 */
export interface LastTurnRef { readonly turn: number; readonly at: number | null }
/** 打开时的两步：`settle`＝补结算，`read-cache`＝读上一轮缓存。 */
export type OpenStep = 'settle' | 'read-cache';
export interface OpenOrder { readonly steps: readonly OpenStep[]; readonly settleFirst: boolean; readonly condition: string; readonly log: readonly string[] }
/** 一轮缓存里的时刻：出生基线看顶层 `at`，普通回合看 `input.atEpochSeconds`；都没有 ⇒ `null`。 */
export function turnAtOf(raw: unknown): number | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const record = raw as Record<string, unknown>;
  const top = record['at'];
  if (typeof top === 'number' && Number.isFinite(top)) return top;
  const input = record['input'];
  if (typeof input !== 'object' || input === null) return null;
  const at = (input as Record<string, unknown>)['atEpochSeconds'];
  return typeof at === 'number' && Number.isFinite(at) ? at : null;
}
/** 目录里**最新的一轮**（按 turn 取最大；无文件 ⇒ `null`＝无上一轮）。 */
export function latestTurnRef(entries: readonly { readonly turn: number; readonly raw: unknown }[]): LastTurnRef | null {
  let newest: LastTurnRef | null = null;
  for (const entry of entries) if (newest === null || entry.turn > newest.turn) newest = { turn: entry.turn, at: turnAtOf(entry.raw) };
  return newest;
}
/**
 * **打开顺序判定**（纯函数 · 不读文件不读钟）：`lastRefreshAt` **早于**最后一轮缓存时刻 ⇒ 先补结算、再读缓存；否则先读缓存、再结算。
 * 任一侧时刻缺 ⇒ 走 `settle` 先行（本件只定「早于」这一条；缺值时不声称缓存已新），`condition` 写明缺什么。
 */
export function planOpenOrder(lastRefreshAt: number | null, lastTurn: LastTurnRef | null, now: number): OpenOrder {
  const cacheAt = lastTurn?.at ?? null;
  const lag = lastRefreshAt === null || cacheAt === null ? null : lastRefreshAt < cacheAt;
  const steps: readonly OpenStep[] = lag === false ? ['read-cache', 'settle'] : ['settle', 'read-cache'];
  const condition = lastTurn === null ? '无上一轮缓存 ⇒ 无「早于」可比'
    : lastRefreshAt === null ? '无 lastRefreshAt（首次：settle 无区间，只立锚）⇒ 仍先结算'
    : cacheAt === null ? `第 ${String(lastTurn.turn)} 轮缓存无 at ⇒ 先后比不出 ⇒ 先结算（不声称缓存已新）`
    : `lastRefreshAt=${String(lastRefreshAt)} ${lag === true ? '<' : '≥'} 上一轮缓存 at=${String(cacheAt)} ⇒ ${lag === true ? '先补结算、再读缓存' : '先读缓存、再结算'}`;
  const cacheLine = lastTurn === null ? '缓存：无上一轮' : `缓存：第 ${String(lastTurn.turn)} 轮 at=${cacheAt === null ? '未载' : String(cacheAt)}`;
  return { steps, settleFirst: lag !== false, condition, log: [`打开顺序 now=${String(now)}｜${cacheLine}`, `判据：${condition}`,
    ...steps.map((step, index) => `${String(index + 1)}. ${step === 'settle' ? '补结算 settle([lastRefreshAt, now])' : '读缓存（上一轮）'}`)] };
}
