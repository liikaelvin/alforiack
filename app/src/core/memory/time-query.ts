/**
 * core/memory/time-query.ts —— **按时间翻记忆**（时间索引的查询口；所有者 2026-11-25 定）
 *
 * ## 口径（所有者逐字）
 * 「输入粒度要全支持。搜日期，搜某个日期的下午都可以。最大搜一个周，最小精确到时段。」
 * 「时间，文字都可以用来翻找记忆。」
 *
 * ## 支持写法（全归一成 `{from, to}` epoch 秒，左闭右开）
 * | 写法 | 例 | 归一化 |
 * |---|---|---|
 * | 逻辑日 | `11月26日` / `2025-11-26` | 05:00 → 次日 05:00 |
 * | 日＋时段 | `11月26日·下午` / `11月26号下午` | 14:00–18:00 |
 * | 区间 | `11月24日到11月26日` / `11月24日~11月26日` | 两端逻辑日边界 |
 * | 更细 | `下午三点` | 归到所在时段（14:00–18:00） |
 *
 * 硬边界：最大 **7 天**；比时段更细的一律归到时段；超界**明说**，不静默截断。
 *
 * 纯函数：不读时钟／文件／环境（`now` 与时段表都由调用方给）。
 */

/** 时段表的一条（与 `app/data/dayparts.json:h274-v1` 同形；本件只消费，不另立口径）。 */
export interface DaypartWindow {
  readonly name: string;
  readonly startHour: number;
  readonly endHour: number;
  readonly crossMidnight: boolean;
}

/** 八段（`app/data/dayparts.json` h274-v2 的镜像；与世界氛围 `core/world/daypart.ts` 同名同界）。 */
export const DAYPART_WINDOWS: readonly DaypartWindow[] = [
  { name: '凌晨', startHour: 0, endHour: 5, crossMidnight: false },
  { name: '清晨', startHour: 5, endHour: 8, crossMidnight: false },
  { name: '上午', startHour: 8, endHour: 11, crossMidnight: false },
  { name: '中午', startHour: 11, endHour: 14, crossMidnight: false },
  { name: '下午', startHour: 14, endHour: 17, crossMidnight: false },
  { name: '傍晚', startHour: 17, endHour: 19, crossMidnight: false },
  { name: '夜晚', startHour: 19, endHour: 22, crossMidnight: false },
  { name: '深夜', startHour: 22, endHour: 24, crossMidnight: false },
];

/** 逻辑日从几点起算（`dayparts.json:dayStartHour`）。 */
export const LOGICAL_DAY_START_HOUR = 0;
/** 一次最多翻多久（秒）：一周。 */
export const TIME_QUERY_MAX_SECONDS = 7 * 86400;

/** 一条时间区间。 */
export interface TimeRange {
  readonly from: number;
  readonly to: number;
  /** 给人看的说明（回执与读数用，例：`11月26日·下午（14:00–18:00）`）。 */
  readonly label: string;
  /** 命中的时段名（`null`＝整天）。 */
  readonly daypart: string | null;
}

/** 解析结果：要么一个区间，要么一句**明说的拒绝**（不静默截断）。 */
export type TimeQueryResult =
  | { readonly ok: true; readonly range: TimeRange }
  | { readonly ok: false; readonly reason: string; readonly code: 'unparsed' | 'too-wide' | 'empty' };

const pad = (n: number): string => (n < 10 ? `0${String(n)}` : String(n));
const DAYPARTS_BY_NAME = new Map(DAYPART_WINDOWS.map((window) => [window.name, window]));

/** 把「某逻辑日的某钟点」换成 epoch 秒（钟点 < 逻辑日起点 ⇒ 算作前一天）。 */
function epochOfLocalDay(dayStartEpoch: number, hour: number): number {
  return dayStartEpoch + (hour - LOGICAL_DAY_START_HOUR) * 3600;
}

/** 逻辑日的起点（`YYYY-MM-DD` 的那天 05:00，按本地时）。 */
function logicalDayStart(year: number, month: number, day: number): number {
  return Math.floor(new Date(year, month - 1, day, LOGICAL_DAY_START_HOUR, 0, 0, 0).getTime() / 1000);
}

/** 一位／两位数字（`26`／`6`）。 */
const num = (text: string): number => Number(text);

const DATE_PATTERNS: readonly RegExp[] = [
  /(?:(\d{4})[-/年])?(\d{1,2})[-/月](\d{1,2})[日号]?/u,
  /(\d{1,2})[-/月](\d{1,2})[日号]/u,
];

/** 从一段人话里取出日期 `{year?, month, day}`（取第一个能认的形状；认不出 ⇒ `null`）。 */
function dateIn(text: string, now: number): { year: number; month: number; day: number } | null {
  const nowDate = new Date(now * 1000);
  for (const pattern of DATE_PATTERNS) {
    const match = pattern.exec(text);
    if (match === null) continue;
    if (match.length === 4) {
      const year = match[1] === undefined ? nowDate.getFullYear() : num(match[1]);
      return { year, month: num(match[2] as string), day: num(match[3] as string) };
    }
    return { year: nowDate.getFullYear(), month: num(match[1] as string), day: num(match[2] as string) };
  }
  return null;
}

/** 从一段人话里取时段名（`下午`／`上午`…；没有 ⇒ `null`）。 */
function daypartIn(text: string): DaypartWindow | null {
  for (const window of DAYPART_WINDOWS) if (text.includes(window.name)) return window;
  return null;
}

/** 中文钟点（「三点」「十一点」）里的数字 → 阿拉伯（只处理 0–23）。 */
function chineseHour(text: string): number | null {
  const table: Readonly<Record<string, number>> = {
    零: 0, 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10,
  };
  const match = /([零一二两三四五六七八九十]{1,3})\s*[点时]/u.exec(text);
  if (match === null) return null;
  const raw = match[1] as string;
  const twelve = /^十([一二三四五六七八九])$/u.exec(raw);
  if (twelve !== null) return 10 + (table[twelve[1] as string] as number);
  const twenty = /^二十([一二三四])?$/u.exec(raw);
  if (twenty !== null) return 20 + (twenty[1] === undefined ? 0 : (table[twenty[1] as string] as number));
  if (raw.length === 1) return table[raw] ?? null;
  return null;
}

/** 「下午三点」这类钟点：只用于**归到时段**，不产生更细的区间。 */
function hourHintIn(text: string): number | null {
  const match = /(\d{1,2})\s*[点时]/u.exec(text);
  const hour = match !== null ? num(match[1] as string) : chineseHour(text);
  if (hour === null) return null;
  const afternoon = /下午|傍晚|晚上|夜/u.test(text) && hour < 12;
  return afternoon ? hour + 12 : hour;
}

/** 给某个逻辑日 + 时段 ⇒ 区间。 */
function rangeOfDaypart(dayStart: number, window: DaypartWindow, labelDay: string): TimeRange {
  const from = epochOfLocalDay(dayStart, window.startHour);
  const toRaw = epochOfLocalDay(dayStart, window.endHour);
  const to = toRaw > from ? toRaw : toRaw + 86400;
  return { from, to, label: `${labelDay}·${window.name}`, daypart: window.name };
}

/** 给某个逻辑日 ⇒ 整天区间（05:00 → 次日 05:00）。 */
function rangeOfDay(dayStart: number, labelDay: string): TimeRange {
  return { from: dayStart, to: dayStart + 86400, label: labelDay, daypart: null };
}

/** 区间跨度校验（超过一周 ⇒ 明确拒绝）。 */
function checkSpan(range: TimeRange): TimeQueryResult {
  if (range.to <= range.from) return { ok: false, code: 'empty', reason: '这段时间是空的（起点不早于终点）⇒ 没法翻' };
  if (range.to - range.from > TIME_QUERY_MAX_SECONDS) {
    return { ok: false, code: 'too-wide', reason: '一次最多翻一周，请分段查' };
  }
  return { ok: true, range };
}

/**
 * **解析一句时间查询**（人话 → 区间）。
 * 认不出日期 ⇒ `unparsed`；超一周 ⇒ `too-wide`（回执原话「一次最多翻一周，请分段查」）。
 */
export function parseTimeQuery(input: string, now: number): TimeQueryResult {
  const text = input.trim();
  if (text === '') return { ok: false, code: 'unparsed', reason: '没有给出时间（日期／日期＋时段／区间都行）' };
  // 区间：两个日期用 到／~／- 连起来（复制一份、只取前半段之外的部分找第二个日期）。
  const rangeSplit = text.split(/到|至|~|～/u);
  const window = daypartIn(text);
  const hourHint = hourHintIn(text);
  // 「下午三点」这类只给钟点：归到包含该钟点的时段。
  if (window === null && hourHint !== null) {
    const nowDate = new Date(now * 1000);
    const dayStart = logicalDayStart(nowDate.getFullYear(), nowDate.getMonth() + 1, nowDate.getDate());
    const found = DAYPART_WINDOWS.find((candidate) => {
      const from = candidate.startHour;
      const to = candidate.endHour;
      return candidate.crossMidnight ? (hourHint >= from || hourHint < to) : (hourHint >= from && hourHint < to);
    });
    if (found !== undefined) return checkSpan(rangeOfDaypart(dayStart, found, '今天'));
  }
  if (rangeSplit.length >= 2) {
    const first = dateIn(rangeSplit[0] as string, now);
    const second = dateIn(rangeSplit.slice(1).join(''), now);
    if (first === null || second === null) {
      return { ok: false, code: 'unparsed', reason: '区间里有一端没认出日期（写「11月24日到11月26日」这种）' };
    }
    const fromDay = logicalDayStart(first.year, first.month, first.day);
    const toDay = logicalDayStart(second.year, second.month, second.day);
    const label = `${String(first.month)}月${String(first.day)}日～${String(second.month)}月${String(second.day)}日`;
    return checkSpan({ from: fromDay, to: toDay + 86400, label, daypart: window === null ? null : window.name });
  }
  const day = dateIn(text, now);
  if (day === null) {
    // 只给了时段（「下午」／「下午三点」）没说日期 ⇒ 就是今天这个时段。
    if (window !== null) {
      const nowDate = new Date(now * 1000);
      const dayStart = logicalDayStart(nowDate.getFullYear(), nowDate.getMonth() + 1, nowDate.getDate());
      return checkSpan(rangeOfDaypart(dayStart, window, '今天'));
    }
    return { ok: false, code: 'unparsed', reason: '没认出日期（写「11月26日」或「11月26日·下午」）' };
  }
  const dayStart = logicalDayStart(day.year, day.month, day.day);
  const labelDay = `${String(day.month)}月${String(day.day)}日`;
  if (window === null) return checkSpan(rangeOfDay(dayStart, labelDay));
  return checkSpan(rangeOfDaypart(dayStart, window, labelDay));
}

/** 一条记忆的时间格（`RecallInput` 的 `at`／`lastAt` 两格；本件只读）。 */
export interface TimedEntry {
  readonly at?: number;
  readonly lastAt?: number;
}

/**
 * **按区间筛条目**（左闭右开，按时刻升序；`at` 与 `lastAt` 都落在外面才算不相干）。
 * 只筛不排序语义：同一时刻的原序保留（稳定）。
 */
export function entriesInRange<T extends TimedEntry>(entries: readonly T[], range: TimeRange): readonly { readonly entry: T; readonly at: number }[] {
  const out: { entry: T; at: number }[] = [];
  for (const entry of entries) {
    const at = typeof entry.at === 'number' ? entry.at : (typeof entry.lastAt === 'number' ? entry.lastAt : null);
    if (at === null) continue;
    if (at < range.from || at >= range.to) continue;
    out.push({ entry, at });
  }
  out.sort((a, b) => a.at - b.at);
  return out;
}

/** 读数的字面（回执用）：`11月26日·下午（14:00–18:00）`。 */
export function rangeLabelWithHours(range: TimeRange): string {
  const from = new Date(range.from * 1000);
  const to = new Date(range.to * 1000);
  return `${range.label}（${pad(from.getHours())}:${pad(from.getMinutes())}–${pad(to.getHours())}:${pad(to.getMinutes())}）`;
}
