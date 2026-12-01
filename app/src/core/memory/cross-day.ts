/**
 * core/memory/cross-day.ts —— **L6 跨天**：真实 Δt 的遗忘度读数 ＋「隔天记得」的昨日选取（只拼件，不发明形状）
 *
 * 出处：`team/CLOSED-LOOP.md` L6 行「①遗忘度随真实时间上升 ②日记有条目 ③隔天回来能提到昨天的事」。
 * 拼件：遗忘读数＝`numeric/consolidation-curve.ts` 的 `forgettingReading`（三参 `mem.forgetting_curve`，PO-18）；
 * 值域闸／方向判据＝`./natural-forgetting.ts` 的 `requireForgettingRange`／`forgettingMonotonicity`
 * （**不在本文件另写「上升」的判断**）；日切＝`../diary/library.ts` 的 `dayKey`（墙上切点，资产未载 ⇒ 由调用方声明）。
 *
 * 数值纪律：不写任何遗忘参数；日切偏移／切点由调用方声明；`ONE_DAY_SECONDS` 是**时间单位换算**（非遗忘参数）；
 * 时间基＝**真实 epoch 秒**（`记忆系统.md:705`），本文件**不接收时钟回调**（产品路径不拨钟）；
 * 行首标签「昨天:」＝**团队构造**（注入断面标记），条目正文**逐字**取自记忆条目，不另造措辞。
 */

import { forgettingReading } from '../numeric/consolidation-curve.js';
import { forgettingMonotonicity, requireForgettingRange } from './natural-forgetting.js';
import { fuzzyState } from './oblivion.js';
import { undeterminedBecause } from '../numeric/undetermined.js';
import { dayKey } from '../diary/library.js';
import type { ForgettingCurve } from '../numeric/mem-approved.js';
import type { FuzzyState } from './oblivion.js';
import type { ForgettingMonotonicity, ForgettingSample } from './natural-forgetting.js';
import type { Resolved } from '../../types/numeric.js';
import type { MemoryEntry } from '../../types/memory.js';

/** 「1 天」的秒数（单位换算，非遗忘参数）。 */
export const ONE_DAY_SECONDS = 86_400;

/** 注入断面里「昨天」那一行的行首标签（团队构造的标记，不是资产原话）。 */
export const YESTERDAY_SECTION_HEAD = '昨天:';

/** 日切口径（偏移小时＋墙切点小时；两者都**必须由调用方声明**，本文件不设默认值）。 */
export interface DayCut {
  readonly offsetHours: number;
  readonly splitHour: number;
}

/** 带上保留率的遗忘读数（保留率＝100−遗忘度，与 `consolidation-curve.ts` 同口径）。 */
export interface ForgettingSampleWithRetention extends ForgettingSample {
  readonly retention: number;
}

/** 单条在 `atEpochSeconds` 的遗忘度读数（`at < since` 由 `forgettingReading` 抛错；越 0–100 由值域闸抛错）。 */
export function forgettingSampleOf(
  entryId: string,
  sinceEpochSeconds: number,
  atEpochSeconds: number,
  curve: ForgettingCurve,
): ForgettingSampleWithRetention {
  const reading = forgettingReading(curve, atEpochSeconds, sinceEpochSeconds);
  const sample = requireForgettingRange({ entryId, atEpochSeconds, forgetting: reading.forgetting });
  return { ...sample, retention: reading.retention };
}

/**
 * **真实 Δt → 遗忘度 → 模糊态**（本单补：此前这两跳各有件、产品里**没有一处**把它们接起来
 * —— `oblivion.fuzzyState` 的调用点＝0，模糊态出口为空）。
 *
 * 纪律（不新裁任何数）：
 * - 遗忘度**只**来自 `forgettingSampleOf`（曲线三参由调用方给，`mem.forgetting_curve`）；本函数**不接受**调用方
 *   直传的遗忘度 ⇒ 不能拿「上轮顶替值」冒充本刻读数；
 * - 阈值**必须由调用方给**（`参数清单.md:295` #55「遗忘度超 70 → 模糊」✅ 是其点值来源，本文件不写 70）；
 *   阈值缺席 ⇒ `undetermined` 原样上抛（`fuzzyState` 的口径）；
 * - 判定用 `fuzzyState`（严格大于，L321「超过阈值」）；本文件不另写比较式。
 * - `at < since` ⇒ `forgettingReading` 抛错（时间单调，L705）；越 0–100 ⇒ `requireForgettingRange` 抛错。
 */
export function forgettingFuzzyOf(
  entryId: string,
  sinceEpochSeconds: number,
  atEpochSeconds: number,
  curve: ForgettingCurve,
  threshold: number | undefined,
): Resolved<{ readonly sample: ForgettingSampleWithRetention; readonly fuzzy: FuzzyState }> {
  const sample = forgettingSampleOf(entryId, sinceEpochSeconds, atEpochSeconds, curve);
  const fuzzy = fuzzyState(sample.forgetting, threshold);
  if (fuzzy.status !== 'resolved') return undeterminedBecause(`模糊态未定:${fuzzy.reason}`);
  return { status: 'resolved', value: { sample, fuzzy: fuzzy.value } };
}

/** 方向：两读必非降（判据在 `natural-forgetting.ts`）；`next` 缺席 ⇒ `undetermined` 原样上抛。 */
export function forgettingDirection(
  previous: ForgettingSample,
  next: ForgettingSample | undefined,
): Resolved<ForgettingMonotonicity> {
  return forgettingMonotonicity(previous, next);
}

/** 「昨天」的日键＝**真实 now** 减一个单位日（切点/偏移由 `cut` 声明）。 */
export function yesterdayKeyOf(nowEpochSeconds: number, cut: DayCut): string {
  return dayKey(nowEpochSeconds - ONE_DAY_SECONDS, cut.offsetHours, cut.splitHour);
}

/** 昨日条目：按条目**写入时刻**的日键选（不按最后使用时刻）；返回日键与条目，便于留档。 */
export function crossDayMemories(
  library: readonly MemoryEntry[],
  nowEpochSeconds: number,
  cut: DayCut,
): { readonly yesterdayKey: string; readonly entries: readonly MemoryEntry[] } {
  const yesterdayKey = yesterdayKeyOf(nowEpochSeconds, cut);
  const keyOf = (entry: MemoryEntry): string => dayKey(entry.createdAtEpochSeconds, cut.offsetHours, cut.splitHour);
  return { yesterdayKey, entries: library.filter((entry) => keyOf(entry) === yesterdayKey) };
}

/** 「昨天」那段注入正文：每条一行 `- 昨天:<条目正文>`；无条目 ⇒ 空串（**不编**）。 */
export function crossDaySection(entries: readonly MemoryEntry[]): string {
  return entries.map((entry) => `- ${YESTERDAY_SECTION_HEAD}${entry.text}`).join('\n');
}
