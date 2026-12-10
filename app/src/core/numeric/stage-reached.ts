/**
 * core/numeric/stage-reached.ts —— 关系阶段的**两份量**：「当前分区」与「到达过」。出处（逐字）：`派生量与动力学.md` **L282–L283**
 * 「⚠️ **而"到达过的最高分区"仍然要单独存** —— 它是**唯一不可从当前值重算**的那一份」／「**注入的是当前分区 + 到达过,两者都注入。**」；
 * 同件 **L366–L369**「**要不要让当前分区也变成棘轮?不要。**」「**当前分区仍然按 aff 实时计算**,"到达过"另存。」「两者**可以不一致**——而不一致本身就是内容」。
 * 只落**结构**：阶段号由调用方给（每轴边界未载 ⇒ 不取数）⇒ 本件**不含数值常量**；区间取自既有 `STAGE_NAMES`；棘轮律复用既有 `ratchetStage`。
 */
import { STAGE_NAMES, ratchetStage } from './structure.js';
import type { StateRecord } from '../state.js';
import type { Timestamp } from '../../types/time.js';
/** 一行阶段对（L369：两者可以不一致）。 */
export interface StagePair {
  /** 当前分区：每轮按 aff 实时重算，**可以退回**。 */
  readonly current: number;
  /** 到达过的最高分区：只增不减，**单独持久化**（不可从 current 重算）。 */
  readonly reached: number;
}
/** 合法区间＝`[1, STAGE_NAMES.length]`（与 `stageFromAxes` 的 `1 + 已越过的轴数` 同源，非新数值）。 */
export const STAGE_RANGE: readonly [number, number] = [1, STAGE_NAMES.length];
const inRange = (v: number): boolean => Number.isInteger(v) && v >= STAGE_RANGE[0] && v <= STAGE_RANGE[1];
/** 逐条判据（返空＝合法）。`history` 给了才判「不可重算」与「当前分区不棘轮」两条。 */
export function stagePairViolations(pair: StagePair, history?: readonly number[] | null): readonly string[] {
  const out: string[] = [];
  const [lo, hi] = STAGE_RANGE;
  if (!inRange(pair.current)) out.push(`当前分区不在 ${String(lo)}–${String(hi)}：${String(pair.current)}`);
  if (!inRange(pair.reached)) out.push(`到达过不在 ${String(lo)}–${String(hi)}：${String(pair.reached)}`);
  if (pair.reached < pair.current) out.push(`到达过(${String(pair.reached)})不得低于当前分区(${String(pair.current)})（L366–L369）`);
  if (history !== undefined && history !== null && history.length > 0) {
    const best = Math.max(...history);
    const last = history[history.length - 1];
    if (pair.reached !== best) out.push(`到达过必须单独持久化、不可从当前值重算：历史最高 ${String(best)}，收到 ${String(pair.reached)}（L282–L283）`);
    if (pair.current !== last) out.push(`当前分区必须每轮重算、不得棘轮化：历史末项 ${String(last)}，收到 ${String(pair.current)}（L366–L369）`);
  }
  return out;
}
/** 有违例 ⇒ 抛错（逐条具名）。 */
export function assertStagePair(pair: StagePair, history?: readonly number[] | null): void {
  const bad = stagePairViolations(pair, history);
  if (bad.length > 0) throw new Error(`阶段两份量被违反 ${String(bad.length)} 处：\n${bad.join('\n')}`);
}
/** 每轮推进：`current` ← 本轮重算值（可退回）；`reached` ← 既有 `ratchetStage`（只增不减）。 */
export function advanceStagePair(previous: StagePair, recomputed: number): StagePair {
  return { current: recomputed, reached: ratchetStage(previous.reached, recomputed) };
}
/** 「到达过」只能由历史求得：取**历史最高**（不是最后一项）。历史为空／有非法号 ⇒ 抛。 */
export function reachedFromHistory(history: readonly number[]): number {
  if (history.length === 0) throw new Error('到达过需要历史（L282–L283：唯一不可从当前值重算的那一份）');
  const bad = history.filter((v) => !inRange(v));
  if (bad.length > 0) throw new Error(`历史里有非法阶段号：${JSON.stringify(bad)}`);
  return Math.max(...history);
}
/** 注入载荷：**两者都注入**（L283）；合成一个数 ⇒ 抛。 */
export function assertInjectionPair(payload: Readonly<Record<string, unknown>>): void {
  if (!('current' in payload) || !('reached' in payload)) {
    throw new Error(`注入必须两者都在（L283「当前分区 + 到达过,两者都注入」）：收到 ${JSON.stringify(Object.keys(payload))}`);
  }
}

/* ─────────── 持久化落点（L282–L283「到达过仍然要单独存」） ───────────
 * 落点即 `core/state.ts` 的既有持久化骨架 `StateRecord<TState>`（带 `at`，B7：跨停机可还原 Δt）。
 * 本件**不碰文件、不碰 store**：只给「这条记录长什么样、槽名是什么、怎么双向编解码、坏记录怎么抛」——
 * 落盘由宿主的持久化层做，本条只负责形状与判据（同 D2：新件内零写 API）。
 */

/** 状态里「到达过」占的**单独**一格（不与当前分区同格）。 */
export const STAGE_REACHED_SLOT = 'stageReached';

/** 持久化记录：`at` ＋ 一行阶段对（两份量都在，`state.ts` 形状）。 */
export type StageReachedRecord = StateRecord<StagePair>;

/** 写出：把一份合法的阶段对包成可落盘的记录（非法对 ⇒ 抛）。 */
export function toStageReachedRecord(pair: StagePair, at: Timestamp): StageReachedRecord {
  assertStagePair(pair);
  return { at: at, state: { current: pair.current, reached: pair.reached } };
}

/** 读回：没有记录／记录结构坏 ⇒ 抛（不得默认填 1 —— 那是把未定读成有值）。 */
export function fromStageReachedRecord(record: StageReachedRecord | null | undefined): StagePair {
  const raw = record as unknown as { readonly at?: unknown; readonly state?: unknown } | null | undefined;
  if (raw === null || raw === undefined) {
    throw new Error('到达过必须单独持久化：没有这条记录 ⇒ 不填数（L282–L283）');
  }
  const at = raw.at as { readonly __kind?: unknown; readonly epochSeconds?: unknown } | undefined;
  if (at === null || at === undefined || at.__kind !== 'timestamp' || typeof at.epochSeconds !== 'number') {
    throw new Error('持久化记录必须带时刻（B7：跨停机要能还原 Δt；不得只记轮数/次数）');
  }
  const pair = raw.state as StagePair | undefined;
  if (pair === null || pair === undefined) throw new Error('持久化记录里没有阶段两份量');
  assertStagePair(pair);
  return { current: pair.current, reached: pair.reached };
}
