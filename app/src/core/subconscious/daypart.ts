/**
 * core/subconscious/daypart.ts —— 〔H274·dp〕**时段键**（纯函数：墙上时刻 → 「天 + 时段」）
 *
 * ## 口径（所有者裁定，H274 简报逐字）
 * 「一天分成几个时段。每个时段的对话内容就挂在时段里面。连情景都不要了。很合理：他上午说的，
 *  下午说的，睡前说的。熬夜说的。」
 *
 * 时段表（数据件＝`app/data/dayparts.json`，本件是它的运行时常量副本；`app/scripts/h274-daypart-check.mjs`
 * 逐项比对两边，防止两份走样）：
 * ```
 * 05–09 清晨 ｜ 09–12 上午 ｜ 12–14 中午 ｜ 14–18 下午 ｜ 18–22 晚上 ｜ 22–02 睡前 ｜ 02–05 熬夜
 * ```
 * - **边界左闭右开**：`startHour ≤ h < endHour`；
 * - **避免「猜间隔」**：判定只吃时间戳，不看文本、不看说话人、不看前后间隔；
 * - **时区**：`Asia/Shanghai`＝UTC+8，与 `world/daypart.ts` 的 `DEFAULT_UTC_OFFSET_HOURS` 同一份
 *   （`世界系统.md` L517「默认 UTC+8」；`tick` 已删，睡眠结算的日界由调用方按同一本地日历给）。
 * - **零点跨日归属**：`22–02`（睡前）与 `02–05`（熬夜）跨零点，按**同一个逻辑日**处理；
 *   逻辑日以 `05:00` 起算 ⇒ 00:00–05:00 归**前一日**的睡前／熬夜。`dayKey` 因此不是自然日，
 *   而是「从清晨开始的一天」；`daypartKey = dayKey + '#' + daypart`。
 *
 * ## 纪律
 * 纯函数：不读时钟／环境／随机／文件；同一时刻逐字同一结果。空串／非有限数一律抛（不兜底）。
 */

import { DEFAULT_UTC_OFFSET_HOURS } from '../world/daypart.js';

/** 时段名（逐字、按表序；数据件 `app/data/dayparts.json` 的 `dayparts[].name`）。 */
export const DAYPART_NAMES = ['清晨', '上午', '中午', '下午', '晚上', '睡前', '熬夜'] as const;

/** 时段名联合（防 `string` 宽化）。 */
export type DaypartName = (typeof DAYPART_NAMES)[number];

/** 一条时段：`[startHour, endHour)`；`crossMidnight` 只作读数（跨零点归属见文件头）。 */
export interface DaypartWindow {
  readonly name: DaypartName;
  readonly startHour: number;
  readonly endHour: number;
  readonly crossMidnight: boolean;
}

/**
 * 时段表运行时常量（与 `app/data/dayparts.json` 逐项相同；数据件是交付件，本表是运行入口）。
 * 表序＝`DAYPART_NAMES`；`22–02`／`02–05` 的 `endHour < startHour` 表示跨零点。
 */
export const DAYPART_WINDOWS: readonly DaypartWindow[] = Object.freeze([
  Object.freeze({ name: '清晨', startHour: 5, endHour: 9, crossMidnight: false }),
  Object.freeze({ name: '上午', startHour: 9, endHour: 12, crossMidnight: false }),
  Object.freeze({ name: '中午', startHour: 12, endHour: 14, crossMidnight: false }),
  Object.freeze({ name: '下午', startHour: 14, endHour: 18, crossMidnight: false }),
  Object.freeze({ name: '晚上', startHour: 18, endHour: 22, crossMidnight: false }),
  Object.freeze({ name: '睡前', startHour: 22, endHour: 2, crossMidnight: true }),
  Object.freeze({ name: '熬夜', startHour: 2, endHour: 5, crossMidnight: true }),
]);

/** 逻辑日切点（清晨起点；跨零点窗口都归这一天）。 */
export const DAY_START_HOUR = 5;

/** 数据件路径（只作指针；本件不读文件）。 */
export const DAYPART_TABLE_PATH = 'app/data/dayparts.json';

const SECONDS_PER_HOUR = 3600;
const HOURS_PER_DAY = 24;

/** 统一抛法（同仓风格：前缀标模块）。 */
function fail(message: string): never {
  throw new Error(`[subconscious] ${message}`);
}

function assertFiniteTime(t: number): void {
  if (typeof t !== 'number' || !Number.isFinite(t)) {
    fail(`时段.t 须为有限数（epoch 秒）：${JSON.stringify(t)}`);
  }
}

/** 墙上小时（0–23；UTC+8，与 `world/daypart.ts` 同一偏移）。 */
export function wallHourOf(t: number, utcOffsetHours: number = DEFAULT_UTC_OFFSET_HOURS): number {
  assertFiniteTime(t);
  if (!Number.isInteger(utcOffsetHours)) fail(`时段.utcOffsetHours 须为整数小时：${JSON.stringify(utcOffsetHours)}`);
  const shifted = Math.floor(t / SECONDS_PER_HOUR) + utcOffsetHours;
  return ((shifted % HOURS_PER_DAY) + HOURS_PER_DAY) % HOURS_PER_DAY;
}

/** 时刻 → 时段名（左闭右开；跨零点窗口按 `h ≥ start || h < end`）。 */
export function daypartOf(t: number, utcOffsetHours: number = DEFAULT_UTC_OFFSET_HOURS): DaypartName {
  const hour = wallHourOf(t, utcOffsetHours);
  for (const window of DAYPART_WINDOWS) {
    const hit = window.crossMidnight
      ? hour >= window.startHour || hour < window.endHour
      : hour >= window.startHour && hour < window.endHour;
    if (hit) return window.name;
  }
  fail(`时段.小时 ${String(hour)} 不在时段表任何一段（表有空洞，不许兜底）`);
}

/**
 * 逻辑日键（`YYYY-MM-DD`）：以本地 `05:00` 为一天之始（UTC+8）；
 * 00:00–05:00 归前一日 ⇒ 22–02／02–05 不会被零点切成两个「天」。
 */
export function dayKeyOf(t: number, utcOffsetHours: number = DEFAULT_UTC_OFFSET_HOURS): string {
  assertFiniteTime(t);
  if (!Number.isInteger(utcOffsetHours)) fail(`时段.utcOffsetHours 须为整数小时：${JSON.stringify(utcOffsetHours)}`);
  const shifted = new Date((t + utcOffsetHours * SECONDS_PER_HOUR - DAY_START_HOUR * SECONDS_PER_HOUR) * 1000);
  const year = shifted.getUTCFullYear();
  const month = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const day = String(shifted.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** 时段键读数：`dayKey`／`daypart`／`key`（`key = dayKey#daypart`）。 */
export interface DaypartKey {
  readonly dayKey: string;
  readonly daypart: DaypartName;
  readonly key: string;
}

/** 时刻 → 时段键（`dayKey#daypart`；事件切分器只认这个键，不再有情景 id）。 */
export function daypartKeyOf(t: number, utcOffsetHours: number = DEFAULT_UTC_OFFSET_HOURS): DaypartKey {
  const dayKey = dayKeyOf(t, utcOffsetHours);
  const daypart = daypartOf(t, utcOffsetHours);
  return Object.freeze({ dayKey, daypart, key: `${dayKey}#${daypart}` });
}
