/**
 * core/world/weather-markov.ts —— **不同步时的天气：seed ＋ 一阶马尔可夫链**（纯函数；零 `Math.random`）
 *
 * ## 出处（口径不在本件）
 * - `team/DECISIONS-xinyun.md` §41（所有者裁定逐字）：
 *   「世界简化到：存在性剥离。我们不虚构身体，不创造存在。她能知道自己当前的位置和天气还有时间段就足够了。」
 *   「如果用户选择不，就直接种子加马尔可夫链随机天气就好。」
 * - 数据件 `app/data/weather-markov.json`：状态集＝`./weather.ts:WEATHER_NAMES`（**不许新造名字**）、
 *   一阶转移表 7×7、`_meta.status:'团队构造·待所有者确认'`、每行一句理由。
 * - 时间步：**一时段一步**（与 `./daypart.ts` 的八段边界对齐）；时段本身**永远＝现实时段**，本件不产时段。
 *
 * ## 三条纪律
 * 1. **态名只认七名**：装载期先跑 `assertWeatherVocabulary` 那一套同义检查（本件自带，因为要按 7×7 逐格核）。
 * 2. **装载期真抛、点名**：缺行／多行／格缺／格为负／行和不归一（≠100）／`_meta.status` 丢了 ⇒ **抛并点名到行**
 *    （**不许默认均分**、不许「容错跳过坏行」）。
 * 3. **确定性**：同一 `(seed, 时段序号)` ⇒ 逐位相同（`createPrngForStep(seed, step, 'wx-markov-daypart')`）。
 *    冷启动按**平稳分布**抽样（power iteration 现算，见 `_meta.coldStartNote`）。
 *
 * ## 与 `adapters/weather-inertia.ts` 的关系（别读成两个真相）
 * H75 那份 7×7（断网回退惯性＋矩阵可达性）是**同一组数值**的硬编码版本；本件把它落成**数据件**并按「时段」推进。
 * 两者必须逐格相同——判据：`app/scripts/r77-world-strip.mjs` ⑦（对不上就红，不靠注释对齐）。
 */

import { readFileSync } from 'node:fs';
import { createPrngForStep } from '../shared/prng.js';
import { DAYPART_NAMES, DAYPART_START_HOURS, DEFAULT_UTC_OFFSET_HOURS, daypartOf } from '../shared/daypart.js';
import { WEATHER_NAMES, WEATHER_PERCENT_SUM, WEATHER_SET_SIZE, type WeatherName } from '../shared/weather.js';

/** 数据件路径（相对仓根；与 `core/prompt/budget.ts:MODEL_LIMITS_FILE` 同一写法）。 */
export const WEATHER_MARKOV_FILE = 'app/data/weather-markov.json';

/** `_meta.status` 的**唯一合法值**：丢了这一格 ⇒ 装载期抛（表是团队构造的，不许冒充已确认）。 */
export const MARKOV_STATUS = '团队构造·待所有者确认';

/** 本件用的 PRNG 域（与 `w₀` 的 `'wx'`、H75 的 `'wx-markov'` **都不同域**，见 `prng.ts:76` 的键合成）。 */
export const DAYPART_MARKOV_DOMAIN = 'wx-markov-daypart' as const;

/** 一格转移（百分比刻度，与数据件同刻度）。 */
export interface MarkovTable {
  /** 行＝当前天气；列＝下一时段天气。 */
  readonly rows: Readonly<Record<WeatherName, Readonly<Record<WeatherName, number>>>>;
  /** 每行理由（数据件原文；装载期核「七行都有非空理由」）。 */
  readonly why: Readonly<Record<WeatherName, string>>;
  /** 数据件原文的 `_meta.status`（恒＝{@link MARKOV_STATUS}）。 */
  readonly status: string;
  /** 数据件路径（读数用）。 */
  readonly file: string;
}

/** 行和允许的浮点误差（数据件是整数百分比，正常情况恰 0）。 */
const SUM_EPSILON = 1e-9;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isWeatherName(value: unknown): value is WeatherName {
  return typeof value === 'string' && (WEATHER_NAMES as readonly string[]).includes(value);
}

const CANON = WEATHER_NAMES.join('|');

/**
 * **装载并校验**转移表（缺行／行不归一／态名不在七名内／状态标记丢失 ⇒ **真抛并点名**）。
 * `file` 缺省＝{@link WEATHER_MARKOV_FILE}（判据可注入别的路径做负控）。
 */
export function loadWeatherMarkov(file: string = WEATHER_MARKOV_FILE): MarkovTable {
  const raw = JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/u, '')) as unknown;
  if (!isRecord(raw)) throw new Error(`天气转移表不是 JSON 对象：${file}`);
  const meta = raw['_meta'];
  if (!isRecord(meta)) throw new Error(`天气转移表缺 _meta（要 status='${MARKOV_STATUS}'）：${file}`);
  const status = meta['status'];
  if (status !== MARKOV_STATUS) {
    throw new Error(`天气转移表 _meta.status 必须是「${MARKOV_STATUS}」（团队构造／待确认的标记不许丢或改写），收到 ${String(status)}：${file}`);
  }
  const rawRows = raw['rows'];
  if (!Array.isArray(rawRows)) throw new Error(`天气转移表缺 rows 数组：${file}`);
  if (rawRows.length !== WEATHER_SET_SIZE) {
    // 点名「缺哪几行」：只报条数不足以定位（判据要能核「缺行 ⇒ 抛且点名那行」）。
    const present = rawRows.map((entry) => (isRecord(entry) ? entry['from'] : undefined));
    const missing = WEATHER_NAMES.filter((name) => !present.includes(name));
    const extra = present.filter((name) => !(WEATHER_NAMES as readonly unknown[]).includes(name));
    throw new Error(
      `天气转移表必须是 ${String(WEATHER_SET_SIZE)} 行，收到 ${String(rawRows.length)} 行（缺行／多行都不许默认均分）：`
      + `缺 ${missing.length === 0 ? '（无）' : missing.join('／')}`
      + `${extra.length === 0 ? '' : `；多出 ${extra.map((name) => String(name)).join('／')}`}：${file}`,
    );
  }
  const rows: Record<string, Record<string, number>> = {};
  const why: Record<string, string> = {};
  const seen: string[] = [];
  for (const entry of rawRows) {
    if (!isRecord(entry)) throw new Error(`天气转移表有一行不是对象：${JSON.stringify(entry)}：${file}`);
    const from = entry['from'];
    if (!isWeatherName(from)) {
      throw new Error(`天气转移表的行名不在七名之内（不许新造名字）：${String(from)}；七名逐字为 ${CANON}：${file}`);
    }
    if (Object.prototype.hasOwnProperty.call(rows, from)) {
      throw new Error(`天气转移表行「${from}」重复：${file}`);
    }
    seen.push(from);
    const whyText = entry['why'];
    if (typeof whyText !== 'string' || whyText.trim() === '') {
      throw new Error(`天气转移表行「${from}」缺一句理由（why）：${file}`);
    }
    why[from] = whyText;
    const to = entry['to'];
    if (!isRecord(to)) throw new Error(`天气转移表行「${from}」缺 to 对象：${file}`);
    const cell: Record<string, number> = {};
    let sum = 0;
    for (const name of WEATHER_NAMES) {
      const weight = to[name];
      if (weight === undefined) {
        throw new Error(`天气转移表缺格「${from}→${name}」（7×7 不许缺格，缺格不补默认值）：${file}`);
      }
      if (typeof weight !== 'number' || !Number.isFinite(weight) || weight < 0) {
        throw new Error(`天气转移表「${from}→${name}」不是非负有限数：${String(weight)}：${file}`);
      }
      cell[name] = weight;
      sum += weight;
    }
    const extra = Object.keys(to).filter((key) => !(WEATHER_NAMES as readonly string[]).includes(key));
    if (extra.length > 0) {
      throw new Error(`天气转移表行「${from}」有七名之外的列：${extra.join('／')}（不许新造名字）：${file}`);
    }
    if (Math.abs(sum - WEATHER_PERCENT_SUM) > SUM_EPSILON) {
      throw new Error(`天气转移表行「${from}」行和不归一：收到 ${String(sum)}，应为 ${String(WEATHER_PERCENT_SUM)}（**不许默认均分**、不许静默归一化）：${file}`);
    }
    rows[from] = cell;
  }
  if (seen.join('|') !== CANON) {
    throw new Error(`天气转移表的行名/顺序必须逐字为 ${CANON}，收到 ${seen.join('|')}：${file}`);
  }
  return {
    rows: rows as unknown as MarkovTable['rows'],
    why: why as unknown as MarkovTable['why'],
    status,
    file,
  };
}

/** 一次「按累计权重选一格」（`uniform` 越界／行缺失 ⇒ 真抛）。 */
export function pickNextWeather(table: MarkovTable, current: WeatherName, uniform: number): WeatherName {
  if (!Number.isFinite(uniform) || uniform < 0 || uniform >= 1) {
    throw new Error(`uniform 必须在 [0,1) 内，收到 ${String(uniform)}`);
  }
  const row = table.rows[current];
  if (row === undefined) throw new Error(`当前天气不在七名之内：${String(current)}`);
  let threshold = uniform * WEATHER_PERCENT_SUM;
  for (const name of WEATHER_NAMES) {
    threshold -= row[name];
    if (threshold < 0) return name;
  }
  return WEATHER_NAMES[WEATHER_NAMES.length - 1] as WeatherName;
}

/**
 * **平稳分布**（power iteration；初值＝均匀分布）。
 * 判据：两次迭代的 L1 差 < `1e-13` 或到 `10000` 次为止（七格链，收敛极快；到上限仍不收敛 ⇒ 真抛，不悄悄给个近似）。
 * 返回**归一化后的概率**（和为 1，误差 < 1e-12）。
 */
export function stationaryDistribution(table: MarkovTable): Readonly<Record<WeatherName, number>> {
  let dist: number[] = WEATHER_NAMES.map(() => 1 / WEATHER_SET_SIZE);
  for (let iter = 0; iter < 10000; iter += 1) {
    const next: number[] = WEATHER_NAMES.map((_, column) => {
      let acc = 0;
      for (let row = 0; row < WEATHER_SET_SIZE; row += 1) {
        const from = WEATHER_NAMES[row] as WeatherName;
        const to = WEATHER_NAMES[column] as WeatherName;
        acc += (dist[row] as number) * (table.rows[from][to] / WEATHER_PERCENT_SUM);
      }
      return acc;
    });
    const delta = next.reduce((acc, value, index) => acc + Math.abs(value - (dist[index] as number)), 0);
    dist = next;
    if (delta < 1e-13) break;
    if (iter === 9999) throw new Error(`平稳分布不收敛（10000 次 power iteration 后 L1 差仍 ≥ 1e-13）：${table.file}`);
  }
  const total = dist.reduce((acc, value) => acc + value, 0);
  const out: Record<string, number> = {};
  for (const [index, name] of WEATHER_NAMES.entries()) out[name] = (dist[index] as number) / total;
  return out as Readonly<Record<WeatherName, number>>;
}

/**
 * **时段序号**（绝对、单调、一时段一步）：本地日序号 × 8 ＋ 该时刻落在八段里的第几段。
 *
 * 依据：`./daypart.ts` 的八段边界（`DAYPART_START_HOURS`）；跨过任一边界 ⇒ 序号恰 +1
 * （一天末段 7 → 次晨凌晨 8×日+0＝+1）。**时段本身**仍由 `daypartOf` 给，本函数只给链的步号。
 */
export function daypartStepOf(epochSeconds: number, utcOffsetHours: number = DEFAULT_UTC_OFFSET_HOURS): number {
  if (!Number.isFinite(epochSeconds)) throw new Error(`时刻必须是有限数，收到 ${String(epochSeconds)}`);
  const daypart = daypartOf(epochSeconds, utcOffsetHours);
  const index = DAYPART_NAMES.indexOf(daypart);
  if (index < 0) throw new Error(`时段名不在八段之内：${String(daypart)}`);
  const localSeconds = Math.floor(epochSeconds) + utcOffsetHours * 3600;
  const localDay = Math.floor(localSeconds / 86400);
  return localDay * DAYPART_NAMES.length + index;
}

/** 冷启动首格：按平稳分布抽样（同一 `seed` ⇒ 同一格）。 */
export function coldStartWeather(table: MarkovTable, seed: string): WeatherName {
  const dist = stationaryDistribution(table);
  const uniform = createPrngForStep(seed, 0, DAYPART_MARKOV_DOMAIN).nextFloat();
  let threshold = uniform;
  for (const name of WEATHER_NAMES) {
    threshold -= dist[name];
    if (threshold < 0) return name;
  }
  return WEATHER_NAMES[WEATHER_NAMES.length - 1] as WeatherName;
}

/** 已算出的前缀（键＝`seed ＋ file ＋ status ＋ 表内容指纹`；只作缓存，不是事实源）。 */
const CACHE = new Map<string, readonly WeatherName[]>();

function cacheKeyOf(table: MarkovTable, seed: string): string {
  return JSON.stringify([seed, table.file, table.status, WEATHER_NAMES.map((from) => WEATHER_NAMES.map((to) => table.rows[from][to]))]);
}

/** 第 `step` 步的天气（步号＝{@link daypartStepOf} 的产出；`step<0` ⇒ 真抛）。 */
export function weatherAtStep(table: MarkovTable, seed: string, step: number): WeatherName {
  if (typeof seed !== 'string' || seed === '') {
    throw new Error(`缺种子（seed）：不同步时的天气＝seed ＋ 马尔可夫链（DECISIONS #41），收到 ${String(seed)}`);
  }
  if (!Number.isInteger(step) || step < 0) {
    throw new Error(`时段序号必须是 ≥0 的整数（每时段一步），收到 ${String(step)}`);
  }
  const key = cacheKeyOf(table, seed);
  const cached = CACHE.get(key) ?? [];
  const seq: WeatherName[] = cached.slice();
  if (seq.length === 0) seq.push(coldStartWeather(table, seed));
  for (let k = seq.length; k <= step; k += 1) {
    const previous = seq[k - 1] as WeatherName;
    const uniform = createPrngForStep(seed, k, DAYPART_MARKOV_DOMAIN).nextFloat();
    seq.push(pickNextWeather(table, previous, uniform));
  }
  const frozen = Object.freeze(seq);
  if (frozen.length > cached.length) CACHE.set(key, frozen);
  return seq[step] as WeatherName;
}

/** 一段连续时段的天气序列 `[fromStep … fromStep+count-1]`（判据用；确定性）。 */
export function weatherSequenceAt(table: MarkovTable, seed: string, fromStep: number, count: number): readonly WeatherName[] {
  if (!Number.isInteger(count) || count < 1) throw new Error(`count 必须是 ≥1 的整数，收到 ${String(count)}`);
  const out: WeatherName[] = [];
  for (let index = 0; index < count; index += 1) out.push(weatherAtStep(table, seed, fromStep + index));
  return out;
}

/** 读数的形状（`/turn`／判据共用；只报事实，不报结论）。 */
export interface MarkovWeatherReading {
  readonly weather: WeatherName;
  readonly step: number;
  readonly seed: string;
  readonly file: string;
  readonly status: string;
}

/** 现实的时刻 ＋ 种子 ⇒ 这一时段的天气（`/turn` 的不同步分支用这一个出口）。 */
export function markovWeatherAt(
  table: MarkovTable,
  seed: string,
  epochSeconds: number,
  utcOffsetHours: number = DEFAULT_UTC_OFFSET_HOURS,
): MarkovWeatherReading {
  const step = daypartStepOf(epochSeconds, utcOffsetHours);
  return { weather: weatherAtStep(table, seed, step), step, seed, file: table.file, status: table.status };
}
