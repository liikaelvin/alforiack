/**
 * core/catchup/schedule.ts —— **时间轴上的两类边界**：作息边界（#59）＋ 时段边界（八段）
 *
 * ## 出处
 * - #59「作息：她的清醒区间＝用户的使用时段（统计得出），不是昼夜表。区间内她醒着（哪怕你没说话）；
 *   区间外才是睡。醒来/睡的时刻是**按作息反推**的，不是『打开/关闭那一刻』。」
 * - #59「时段边界（八段：00/05/08/11/14/17/19/22）」——八段名与起点逐字取 `core/world/daypart.ts`
 *   （`世界系统.md` L526–533），本件**不另写一张表**。
 *
 * ## 作息区间怎么得到（**团队构造·待确认**，就一条）
 * 「清醒区间」＝用户在场分布里有样本的那**一段连续槽**（包含占比最高的那一槽；可跨午夜环绕）。
 * 依据：`team/spec-clarity.md` L31–36「主体是一张『用户在场时段的分布』」，而**「分布 ⇒ 区间」的映射式未载**
 * ⇒ 本件取最简读法（有样本＝那段醒着），并把这条写在 `wakeWindowOf` 的返回理由里，供核验方裁。
 * 样本不足（`minSamples` 门槛）⇒ **抛**（`presenceDistributionOf` 的既有口径），不匀一匀、不猜。
 *
 * ## 不做什么
 * 不读钟、不读盘、不设定时器；输入只有 `(t1, t2]` 与作息／时区，输出只是**时刻清单**。
 */

import { DAYPART_NAMES, DAYPART_START_HOURS, daypartOf } from '../shared/daypart.js';
import { presenceDistributionOf } from '../numeric/presence-distribution.js';
import type { CatchUpMoment, WakeWindow } from './types.js';

/** 一天的秒数（日历结构量，不是可调参数）。 */
const SECONDS_PER_DAY = 86_400;
/** 一小时的秒数（同上）。 */
const SECONDS_PER_HOUR = 3_600;
/** 日内小时数（同上）。 */
const HOURS_PER_DAY = 24;

function fail(message: string): never {
  throw new Error(`[catchup/schedule] ${message}`);
}

const isFinite = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);

/** 作息区间的读数：`window=null` 时 `reason` 必须写清**为什么排不出边界**（不猜）。 */
export interface WakeWindowReading {
  readonly window: WakeWindow | null;
  readonly peakHour: number | null;
  readonly coveredSlots: number;
  readonly reason: string;
}

/**
 * **用户在場分布 ⇒ 清醒区间**（团队构造·待确认；见文件头）。
 * @throws 样本不足／非整数时刻（`presenceDistributionOf` 的既有口径，本件不另立）
 */
export function wakeWindowOf(input: {
  readonly presenceSamples: readonly number[];
  readonly minSamples: number;
}): WakeWindowReading {
  const distribution = presenceDistributionOf({ samples: input.presenceSamples, minSamples: input.minSamples });
  const covered = distribution.counts.map((count) => count > 0);
  const coveredSlots = covered.filter(Boolean).length;
  if (coveredSlots === 0) fail('在场分布一个槽都没有（不可能：样本数 ≥ 门槛 ≥ 1）——读数自相矛盾，不猜');
  let peakHour = 0;
  for (let hour = 1; hour < HOURS_PER_DAY; hour += 1) {
    if ((distribution.counts[hour] as number) > (distribution.counts[peakHour] as number)) peakHour = hour;
  }
  if (coveredSlots === HOURS_PER_DAY) {
    return {
      window: null,
      peakHour,
      coveredSlots,
      reason: '在场分布覆盖 24 槽（每一小时都有样本）⇒ 没有「睡」的时刻，清醒区间无边界可反推（不猜一张 24 小时清醒表）',
    };
  }
  let first = peakHour;
  let last = peakHour;
  let length = 1;
  while (length < HOURS_PER_DAY && covered[((first - 1) + HOURS_PER_DAY) % HOURS_PER_DAY] === true) {
    first = ((first - 1) + HOURS_PER_DAY) % HOURS_PER_DAY;
    length += 1;
  }
  while (length < HOURS_PER_DAY && covered[(last + 1) % HOURS_PER_DAY] === true) {
    last = (last + 1) % HOURS_PER_DAY;
    length += 1;
  }
  return {
    window: { wakeHour: first, sleepHour: (last + 1) % HOURS_PER_DAY },
    peakHour,
    coveredSlots,
    reason: `清醒区间＝有在场样本的那一段连续槽 [${String(first)}:00, ${String((last + 1) % HOURS_PER_DAY)}:00)（含占比最高槽 ${String(peakHour)}:00；团队构造·待确认：规格只给『分布』，没给『分布 ⇒ 区间』的映射式）`,
  };
}

/** 本地日序号（`floor(本地秒 / 86400)`）。 */
const localDayIndexOf = (epochSeconds: number, utcOffsetHours: number): number =>
  Math.floor((epochSeconds + utcOffsetHours * SECONDS_PER_HOUR) / SECONDS_PER_DAY);

/** 本地某日某整点 → epoch 秒（`世界系统.md` L517「默认 UTC+8」由调用方给）。 */
const instantOf = (localDayIndex: number, hour: number, utcOffsetHours: number): number =>
  localDayIndex * SECONDS_PER_DAY + hour * SECONDS_PER_HOUR - utcOffsetHours * SECONDS_PER_HOUR;

/** 枚举区间（时刻左开右闭 `(from, to]`；两端都必须有限数，`to < from` ⇒ 抛）。 */
function assertSpan(from: number, to: number): void {
  if (!isFinite(from) || !isFinite(to)) fail(`补演跨度两端必须是有限数：from=${String(from)} to=${String(to)}`);
  if (!(to >= from)) fail(`补演跨度必须非负：t2=${String(to)} 早于 t1=${String(from)}（时间单调前进，倒流不补演）`);
  if (!Number.isInteger(from) || !Number.isInteger(to)) fail(`补演时刻必须是整数秒（epoch 秒）：from=${String(from)} to=${String(to)}`);
}

/**
 * **作息边界**：区间内每一天的「醒来」（`wakeHour`）与「入睡」（`sleepHour`），只取落在 `(from, to]` 的。
 * `window === null` ⇒ 返回空数组（不排、不猜）；调用方在读数 `gaps` 里如实记账。
 */
export function wakeSleepMomentsIn(input: {
  readonly from: number;
  readonly to: number;
  readonly window: WakeWindow | null;
  readonly utcOffsetHours: number;
}): readonly CatchUpMoment[] {
  const { from, to, window, utcOffsetHours } = input;
  assertSpan(from, to);
  if (!Number.isInteger(utcOffsetHours)) fail(`时区偏移必须是整数小时：${String(utcOffsetHours)}`);
  if (window === null) return [];
  for (const [name, hour] of [['wakeHour', window.wakeHour], ['sleepHour', window.sleepHour]] as const) {
    if (!Number.isInteger(hour) || hour < 0 || hour >= HOURS_PER_DAY) fail(`作息区间的 ${name} 必须是 0–23 的整数：${String(hour)}`);
  }
  const out: CatchUpMoment[] = [];
  const firstDay = localDayIndexOf(from, utcOffsetHours) - 1;
  const lastDay = localDayIndexOf(to, utcOffsetHours) + 1;
  for (let day = firstDay; day <= lastDay; day += 1) {
    const wakeAt = instantOf(day, window.wakeHour, utcOffsetHours);
    if (wakeAt > from && wakeAt <= to) {
      out.push({ at: wakeAt, kind: '作息醒来', ref: null, detail: `作息醒来（清醒区间起点 ${String(window.wakeHour)}:00；按作息反推，不是打开那一刻）` });
    }
    const sleepAt = instantOf(day, window.sleepHour, utcOffsetHours);
    if (sleepAt > from && sleepAt <= to) {
      out.push({ at: sleepAt, kind: '作息入睡', ref: null, detail: `作息入睡（清醒区间终点 ${String(window.sleepHour)}:00；区间外才是睡）` });
    }
  }
  return out;
}

/**
 * **时段边界**（八段：00／05／08／11／14／17／19／22）：区间内每一个段边界时刻。
 * 段名与起点逐字取 `core/world/daypart.ts`（`世界系统.md` L526–533），本件不写第二张表。
 */
export function daypartBoundaryMomentsIn(input: {
  readonly from: number;
  readonly to: number;
  readonly utcOffsetHours: number;
}): readonly CatchUpMoment[] {
  const { from, to, utcOffsetHours } = input;
  assertSpan(from, to);
  if (!Number.isInteger(utcOffsetHours)) fail(`时区偏移必须是整数小时：${String(utcOffsetHours)}`);
  if (DAYPART_START_HOURS.length !== DAYPART_NAMES.length) {
    fail(`八段的「起点数」${String(DAYPART_START_HOURS.length)} 与「段名数」${String(DAYPART_NAMES.length)} 不等（` +
      'world/daypart.ts 的表被改坏了？本件不猜哪张对）');
  }
  const out: CatchUpMoment[] = [];
  const firstDay = localDayIndexOf(from, utcOffsetHours) - 1;
  const lastDay = localDayIndexOf(to, utcOffsetHours) + 1;
  for (let day = firstDay; day <= lastDay; day += 1) {
    for (const startHour of DAYPART_START_HOURS) {
      const at = instantOf(day, startHour, utcOffsetHours);
      if (!(at > from && at <= to)) continue;
      const name = daypartOf(at, utcOffsetHours);
      out.push({ at, kind: '时段边界', ref: name, detail: `时段边界 ${String(startHour).padStart(2, '0')}:00 ⇒ 进入「${name}」` });
    }
  }
  return out;
}
