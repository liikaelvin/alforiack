/**
 * core/numeric/sediment.ts —— **沉淀层**：5 天窗口的情绪占用 ⇒ 感情六维的「回归落点偏移」（R110）
 *
 * ## 所有者裁定（逐字，本件的唯一依据）
 * 「这个时效，我不想用一个数字写死。我想这样：占领式。一个时间窗口看她的情绪时间和强度的综合评价，
 *   然后对情感进行加成。具体：情绪所有维度等时间等强度，那么所有情感都加成等于都不加。」
 * 「未整理段不行：太短。50 轮次不行，容易被耗尽。我觉得按照用5天会比较好。」
 *
 * ## 算法（一个字都不许加自由参数）
 * ```
 * ① 窗口：最近 `windowDays` 天（滑动，按自家钟；天数只来自数据件 `app/data/settle-map.json`，本件不写死）
 * ② 占用：对窗口内每一轮取该轮结束时十维情绪，占用_i ＝ Σ ( 情绪_i(t) × Δt(t) )
 *    Δt ＝ 该轮与**窗口内下一轮**的时间间隔；窗口内末轮用「现在 − 该轮时刻」——**以秒为单位的真实时间**
 * ③ 占比：share_i ＝ 占用_i ÷ Σ占用（十维一起归一，Σshare ＝ 1，N ＝ 10）
 * ④ 偏离：dev_i ＝ share_i − 1/N      ⇒ **均衡即 0**（十维等时间等强度 ⇒ 全 0）
 * ⑤ 映射：`app/data/settle-map.json` 每对（情绪维 i → 感情维 d）一个 w（可正可负），没写的就是不相关（0）
 * ⑥ 偏移：settle_d ＝ 端点_d × ( Σ_i w[d][i] × dev_i ) × N/(N−1)
 *    端点_d ＝ #39 幅度表（`affection-impulse.json`）该维「最重格」的绝对值（量纲统一，不新造刻度）
 *    归一因子 N/(N−1)：单维全占 ⇒ dev ＝ 1−1/N ⇒ 乘后正好 ＝ 端点（上限自洽）
 * ⑦ 落地：回归腿的目标值由 `base` 改为 `base ＋ settle_d`（见 `affection-impact.ts`）——
 *    ⇒ 不需要任何「时效」参数：情绪自己衰减 ⇒ 占用占比回落 ⇒ settle 自然退。
 * ```
 *
 * ## 为什么 ④ 不做成 `share − 1/N` 的字面写法（不是改式子，是为了「均衡逐位为 0」）
 * `dev_i = (N·占用_i − Σ占用) / (N·Σ占用)` 与 `share_i − 1/N` **代数上同一条式子**（通分即得）。
 * 但落成浮点时两者的末位不同：`share = 占用/Σ` 与常数 `1/10` 各自舍入，均衡时会留下 ~1e-17 的残渣，
 * 而本设计的灵魂是「均衡必须**恰好**为 0」（验收①，容差 0）。
 * 用通分形后，十维占用逐位相等时 `N·占用_i` 与 `Σ占用` 是**同一个舍入结果**（`Σ占用` 由 `exactSum`
 * 正确舍入给出，见下）⇒ 分子**恰好 0** ⇒ dev 全 0 ⇒ settle 全 0。这不是新参数，是同一式的写法选择。
 *
 * `exactSum`（Shewchuk／`math.fsum` 口径）也只为这一件事而存在：把十个 double 的和按**真值正确舍入**，
 * 否则连加的顺序会让「十维相等」在末位上不相等。它没有可调旋钮。
 *
 * ## 本件**不做**什么
 * - 不写基线（`base`）、不写 13 轴：settle 是**交给回归腿的目标偏移**，不是写回盘上的值（R62／R109 的两道闸照旧）；
 * - 不自己算端点、不写死窗口天数：两者一头取自 #39 幅度表、一头取自数据件；
 * - 不引入任何阈值／衰减／强度系数：数据件的键集是白名单，多一个键就抛（见 `ALLOWED_KEYS`）。
 */

import { readFileSync } from 'node:fs';
import { AFFECTION_DIMENSIONS } from './affection-impact.js';
import { EMOTION10, LEVEL_RANGE } from '../emotion10.js';
import type { ImpulseTable } from './affection-impulse.js';
import type { WindowSample } from '../../types/emotion.js';

/** 数据件路径（`windowDays` ＋ 映射权重 ＋ 逐条依据；**没有别的数**）。 */
export const SETTLE_MAP_FILE = 'app/data/settle-map.json';
/** 十维的情绪维数（N）。 */
export const EMOTION_COUNT = EMOTION10.length;
/** 归一因子 N/(N−1)（⑥ 的上限自洽：单维全占 ⇒ 乘后正好 ＝ 端点）。 */
export const NORMALIZER = EMOTION_COUNT / (EMOTION_COUNT - 1);
/** 一秒的秒数（Δt 换算用；同仓口径见 `1 天 ＝ 86400 秒`）。 */
const SECONDS_PER_DAY = 86400;

/** 一格映射：`w`（可正可负，单位＝该感情维端点的比例）＋ 一句心理依据。 */
export interface SettleCell { readonly w: number; readonly basis: string }
/** 一张映射表：窗口天数（所有者裁定 5）＋ 六维 × 十维的权重（没写的对＝0）＋ 状态标签。 */
export interface SettleMap {
  /** 窗口长度（天）；来自数据件，本件不写死。 */
  readonly windowDays: number;
  /** 六维 → 十维的权重；缺席的对＝不相关（0）。 */
  readonly weights: Readonly<Record<string, Readonly<Record<string, SettleCell>>>>;
  /** 数据件自报的状态（本件要求非空串；现为「团队构造·待确认」）。 */
  readonly status: string;
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const isFiniteNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);

/** 数据件**允许的顶层键**（白名单：多一个键就抛——这就是「不许有旋钮」的结构性落法，不是靠人眼 grep）。 */
export const ALLOWED_KEYS = ['_meta', 'windowDays', 'weights'] as const;
/** 一格**允许的键**（同上）。 */
export const ALLOWED_CELL_KEYS = ['w', 'basis'] as const;

/**
 * **校验并读回**一张映射表（形状不对 ⇒ 抛并点名；**不补格、不按 0 顶、不认白名单外的键**）。
 * @param where 报错时点名用的来源（数据件路径）
 */
export function validateSettleMap(raw: unknown, where = SETTLE_MAP_FILE): SettleMap {
  if (!isRecord(raw)) throw new Error(`${where}：顶层不是对象`);
  const extra = Object.keys(raw).filter((key) => !(ALLOWED_KEYS as readonly string[]).includes(key));
  if (extra.length > 0) {
    throw new Error(`${where}：出现白名单外的顶层键：${extra.join('／')}——本层只有窗口天数、映射权重与依据，不许有阈值／衰减／强度这类旋钮（所有者裁定「不想用一个数字写死」）`);
  }
  const windowDays = raw['windowDays'];
  if (!isFiniteNumber(windowDays) || windowDays <= 0) throw new Error(`${where}：windowDays 不是正有限数：${String(windowDays)}（窗口长度不代拟）`);
  const meta = raw['_meta'];
  if (!isRecord(meta)) throw new Error(`${where}：缺 _meta 块（状态与依据要写在件里，不口头约定）`);
  const status = meta['status'];
  if (typeof status !== 'string' || status.trim() === '') throw new Error(`${where}：_meta.status 不是非空串（团队构造的表必须自报待确认状态）`);
  const weightsRaw = raw['weights'];
  if (!isRecord(weightsRaw)) throw new Error(`${where}：缺 weights 块（六维→十维的权重；不代拟）`);
  const weights: Record<string, Record<string, SettleCell>> = {};
  for (const [dim, rowRaw] of Object.entries(weightsRaw)) {
    if (!(AFFECTION_DIMENSIONS as readonly string[]).includes(dim)) {
      throw new Error(`${where}：weights 出现感情六维以外的键「${dim}」（不认识的维不猜）`);
    }
    if (!isRecord(rowRaw)) throw new Error(`${where}：weights.${dim} 不是对象`);
    if (Object.keys(rowRaw).length === 0) throw new Error(`${where}：weights.${dim} 是空对象（整维不动就**不写这一行**，不要写空行）`);
    const row: Record<string, SettleCell> = {};
    for (const [emoDim, cellRaw] of Object.entries(rowRaw)) {
      if (!(EMOTION10 as readonly string[]).includes(emoDim)) {
        throw new Error(`${where}：weights.${dim} 出现情绪十维以外的键「${emoDim}」（不认识的维不猜）`);
      }
      if (!isRecord(cellRaw)) throw new Error(`${where}：weights.${dim}.${emoDim} 不是对象`);
      const cellExtra = Object.keys(cellRaw).filter((key) => !(ALLOWED_CELL_KEYS as readonly string[]).includes(key));
      if (cellExtra.length > 0) throw new Error(`${where}：weights.${dim}.${emoDim} 出现白名单外的键：${cellExtra.join('／')}（一格只有 w 与 basis）`);
      const w = cellRaw['w'];
      const basis = cellRaw['basis'];
      if (!isFiniteNumber(w) || Math.abs(w) > 1) throw new Error(`${where}：weights.${dim}.${emoDim}.w 不是 [−1, 1] 内的有限数：${String(w)}（w＝该维端点的比例，超过 1 就没有上限）`);
      if (typeof basis !== 'string' || basis.trim() === '') throw new Error(`${where}：weights.${dim}.${emoDim}.basis 为空（每格都要写一句心理依据）`);
      row[emoDim] = { w, basis };
    }
    weights[dim] = row;
  }
  return { windowDays, weights, status };
}

/** 读盘并校验（缺件／坏件 ⇒ 抛并点名；不回车到默认窗口或默认权重）。 */
export function loadSettleMap(file = SETTLE_MAP_FILE): SettleMap {
  let text: string;
  try {
    text = readFileSync(file, 'utf8');
  } catch (error) {
    throw new Error(`[sediment] 读不到数据件 ${file}（窗口天数与映射权重的唯一来源；缺即抛，不回车到默认值）：${error instanceof Error ? error.message : String(error)}`);
  }
  let raw: unknown;
  try {
    raw = JSON.parse(text.replace(/^\uFEFF/u, ''));
  } catch (error) {
    throw new Error(`[sediment] ${file} 不是合法 JSON：${error instanceof Error ? error.message : String(error)}`);
  }
  return validateSettleMap(raw, file);
}

/**
 * **正确舍入的求和**（Shewchuk 展开／`math.fsum` 口径；无旋钮）。
 * 只为一件事存在：让「十维占用逐位相等」真的逐位相等（连加会因顺序在末位分叉）。
 */
export function exactSum(values: readonly number[]): number {
  const partials: number[] = [];
  for (const value of values) {
    let x = value;
    let i = 0;
    for (let j = 0; j < partials.length; j += 1) {
      let y = partials[j] as number;
      if (Math.abs(x) < Math.abs(y)) { const swap = x; x = y; y = swap; }
      const hi = x + y;
      const lo = y - (hi - x);
      if (lo !== 0) { partials[i] = lo; i += 1; }
      x = hi;
    }
    partials.length = i;
    partials.push(x);
  }
  let n = partials.length;
  if (n === 0) return 0;
  let hi = partials[n - 1] as number;
  let lo = 0;
  n -= 1;
  while (n > 0) {
    const x = hi;
    const y = partials[n - 1] as number;
    hi = x + y;
    lo = y - (hi - x);
    if (lo !== 0) break;
    n -= 1;
  }
  if (n > 0 && ((lo < 0 && (partials[n - 1] as number) < 0) || (lo > 0 && (partials[n - 1] as number) > 0))) {
    const y = lo * 2;
    const x = hi + y;
    if (y === x - hi) hi = x;
  }
  return hi;
}

/** 窗口里的一轮：时刻（自家钟的毫秒）＋ 该轮结束时的十维情绪。 */
export interface SedimentSample {
  readonly atMs: number;
  readonly emotion: Readonly<Record<string, number>>;
}

/**
 * **接线口**：把既有的窗口样本 `types/emotion.ts:WindowSample`（`roundIndex`＋`atEpochSeconds`＋`values`）转成
 * 本件要的形状（`atMs ＝ atEpochSeconds×1000`，`emotion ＝ values`）。
 * 不新造历史源：情绪窗口本来就有这一份；本件只按自己的口径（**真实时间**）取用。
 * @throws 时刻不是有限数 ⇒ 抛（不猜）
 */
export function samplesFromWindow(samples: readonly WindowSample[]): SedimentSample[] {
  return samples.map((sample) => {
    if (typeof sample.atEpochSeconds !== 'number' || !Number.isFinite(sample.atEpochSeconds)) {
      throw new Error(`[sediment] 窗口样本（轮 ${String(sample.roundIndex)}）的 atEpochSeconds 不是有限数：${String(sample.atEpochSeconds)}`);
    }
    return { atMs: sample.atEpochSeconds * 1000, emotion: sample.values };
  });
}

/** 窗口读数里的一轮（含算出来的 Δt，便于逐条核对）。 */
export interface WindowSampleReading {
  readonly atMs: number;
  readonly ageDays: number;
  readonly dtSeconds: number;
  /** Δt 的下一端：窗口内下一轮的 atMs，或「现在」（末轮）。 */
  readonly dtToMs: number;
}

/** ② 的产出：窗口内每一轮的 Δt ＋ 十维占用。 */
export interface OccupancyReading {
  readonly windowDays: number;
  readonly windowSeconds: number;
  readonly included: readonly WindowSampleReading[];
  readonly excluded: readonly { readonly atMs: number; readonly ageDays: number; readonly why: string }[];
  /** 十维占用（情绪单位 × 秒）。 */
  readonly occupancy: Readonly<Record<string, number>>;
}

/** ③④ 的产出：占比、总占用、偏离（均衡即 0）。 */
export interface ShareReading {
  readonly total: number;
  readonly shares: Readonly<Record<string, number>>;
  readonly dev: Readonly<Record<string, number>>;
  /** 窗口里一格占用都没有（Σ占用 ＝ 0）⇒ 没有可归一的东西：dev 全 0、settle 全 0（不是「偷偷当成均衡」）。 */
  readonly empty: boolean;
}

/** ⑥ 的端点读数（端点_d ＝ #39 表该维「最重格」的绝对值）。 */
export interface EndpointReading {
  readonly value: number;
  readonly act: string | null;
  readonly cell: number | null;
  readonly why: string;
}

/**
 * **端点_d（⑥ 的唯一定义）**：#39 幅度表（`affection-impulse.json`）该感情维**最重一格**的绝对值。
 * 逐维给出来源行（哪个行为、原值多少）；该维七格全是 `null` ⇒ 端点 0 并写清为什么（**不新造刻度**）。
 */
export function endpointsOfImpulse(table: ImpulseTable): Record<string, EndpointReading> {
  const out: Record<string, EndpointReading> = {};
  for (const dim of AFFECTION_DIMENSIONS) {
    let best: { act: string; value: number } | null = null;
    for (const [act, row] of Object.entries(table.rows)) {
      const cell = row.dims[dim];
      if (cell === undefined || cell.value === null) continue;
      if (best === null || Math.abs(cell.value) > Math.abs(best.value)) best = { act, value: cell.value };
    }
    out[dim] = best === null
      ? { value: 0, act: null, cell: null, why: `#39 表该维七格全是 null（没有一格有依据：驱动维，不由幅度表给）⇒ 端点 0` }
      : { value: Math.abs(best.value), act: best.act, cell: best.value, why: `#39 表最重格＝「${best.act}」${String(best.value)} ⇒ 端点取绝对值 ${String(Math.abs(best.value))}` };
  }
  return out;
}

/**
 * **② 占用**：窗口筛选 ＋ 每轮 Δt（秒）＋ 十维占用的加权和。
 *
 * 窗口判据：`现在 − 该轮时刻 ≤ windowDays 天`（含等号）⇒ 计入；否则整轮不计入（并逐条记年龄与理由）。
 * Δt：窗口内该轮与**窗口内下一轮**的间隔；窗口内末轮用「现在 − 该轮时刻」。
 *
 * @throws 时刻非有限数／情绪缺维或越出 [0,1]／某轮时刻晚于「现在」⇒ 抛（坏数据不静默收下）
 */
export function occupancyOf(samples: readonly SedimentSample[], nowMs: number, windowDays: number): OccupancyReading {
  if (!isFiniteNumber(nowMs)) throw new Error(`[sediment] 现在时刻不是有限数：${String(nowMs)}`);
  if (!isFiniteNumber(windowDays) || windowDays <= 0) throw new Error(`[sediment] 窗口天数不是正有限数：${String(windowDays)}`);
  const windowSeconds = windowDays * SECONDS_PER_DAY;
  const sorted = [...samples].sort((a, b) => a.atMs - b.atMs);
  for (const sample of sorted) {
    if (!isFiniteNumber(sample.atMs)) throw new Error(`[sediment] 样本时刻不是有限数：${String(sample.atMs)}`);
    if (sample.atMs > nowMs) throw new Error(`[sediment] 样本时刻 ${new Date(sample.atMs).toISOString()} 晚于「现在」${new Date(nowMs).toISOString()}（钟不一致，不猜）`);
    for (const dim of EMOTION10) {
      const value = sample.emotion[dim];
      if (!isFiniteNumber(value)) throw new Error(`[sediment] ${new Date(sample.atMs).toISOString()} 这一轮缺情绪维「${dim}」或不是有限数：${String(value)}（十维必须齐，不按 0 顶）`);
      if (value < LEVEL_RANGE[0] || value > LEVEL_RANGE[1]) {
        throw new Error(`[sediment] ${new Date(sample.atMs).toISOString()} 的情绪维「${dim}」＝${String(value)} 越出 [${String(LEVEL_RANGE[0])}, ${String(LEVEL_RANGE[1])}]（不 clamp）`);
      }
    }
  }
  const includedRaw = sorted.filter((sample) => (nowMs - sample.atMs) / 1000 <= windowSeconds);
  const excluded = sorted
    .filter((sample) => (nowMs - sample.atMs) / 1000 > windowSeconds)
    .map((sample) => ({ atMs: sample.atMs, ageDays: (nowMs - sample.atMs) / 1000 / SECONDS_PER_DAY, why: `年龄 ${String(Number((((nowMs - sample.atMs) / 1000 / SECONDS_PER_DAY)).toFixed(4)))} 天 > 窗口 ${String(windowDays)} 天 ⇒ 整轮不计入占用` }));
  const occupancy: Record<string, number> = Object.fromEntries(EMOTION10.map((dim) => [dim, 0]));
  const included: WindowSampleReading[] = [];
  for (let index = 0; index < includedRaw.length; index += 1) {
    const sample = includedRaw[index] as SedimentSample;
    const next = includedRaw[index + 1];
    const dtToMs = next === undefined ? nowMs : next.atMs;
    const dtSeconds = (dtToMs - sample.atMs) / 1000;
    for (const dim of EMOTION10) {
      occupancy[dim] = (occupancy[dim] as number) + (sample.emotion[dim] as number) * dtSeconds;
    }
    included.push({ atMs: sample.atMs, ageDays: (nowMs - sample.atMs) / 1000 / SECONDS_PER_DAY, dtSeconds, dtToMs });
  }
  return { windowDays, windowSeconds, included, excluded, occupancy };
}

/**
 * **③ 占比 ＋ ④ 偏离**：`share_i = 占用_i / Σ占用`；`dev_i = (N·占用_i − Σ占用) / (N·Σ占用)`
 * （＝`share_i − 1/N` 的通分形，逐位：均衡时分子恰好 0 ⇒ dev 恰好 0）。
 *
 * Σ占用 ＝ 0（窗口里一格都没有／全是 0 占用）⇒ `empty: true`：没有可占比的东西，
 * dev 全 0、settle 全 0（不是把它偷偷当成「均衡」，读数里 `empty` 会说实话）。
 */
export function sharesOf(occupancy: Readonly<Record<string, number>>): ShareReading {
  const values = EMOTION10.map((dim) => {
    const value = occupancy[dim];
    if (!isFiniteNumber(value)) throw new Error(`[sediment] 占用「${dim}」不是有限数：${String(value)}`);
    if (value < 0) throw new Error(`[sediment] 占用「${dim}」为负：${String(value)}（情绪强度与 Δt 都非负）`);
    return value;
  });
  const total = exactSum(values);
  const denom = EMOTION_COUNT * total;
  const shares: Record<string, number> = {};
  const dev: Record<string, number> = {};
  for (let index = 0; index < EMOTION10.length; index += 1) {
    const dim = EMOTION10[index] as string;
    const value = values[index] as number;
    if (total === 0) { shares[dim] = 0; dev[dim] = 0; continue; }
    shares[dim] = value / total;
    dev[dim] = ((EMOTION_COUNT * value) - total) / denom;
  }
  return { total, shares, dev, empty: total === 0 };
}

/** ⑥ 的产出：逐感情维的 settle（有符号，维单位）＋ 逐维的 Σ_i w[d][i]·dev_i（便于逐条核对；**不是**可调系数）。 */
export interface SettleReading {
  readonly settle: Readonly<Record<string, number>>;
  readonly weightedDev: Readonly<Record<string, number>>;
  readonly endpoints: Readonly<Record<string, EndpointReading>>;
  readonly empty: boolean;
}

/**
 * **⑥ 偏移**：`settle_d = 端点_d × (Σ_i w[d][i]·dev_i) × N/(N−1)`。
 *
 * 缺席的（d, i）对＝不相关（0），不补键；端点缺该维 ⇒ 抛（不按 0 顶：除了 #39 表明说七格全空的那种，
 * 那种在 {@link endpointsOfImpulse} 里已经落成 0 并写了理由）。
 */
export function settleOf(
  dev: Readonly<Record<string, number>>,
  map: SettleMap,
  endpoints: Readonly<Record<string, EndpointReading>>,
): SettleReading {
  const settle: Record<string, number> = {};
  const weightedDev: Record<string, number> = {};
  for (const dim of AFFECTION_DIMENSIONS) {
    const endpoint = endpoints[dim];
    if (endpoint === undefined) throw new Error(`[sediment] 感情维「${dim}」缺端点（#39 幅度表读不出最重格 ⇒ 端点不代拟）`);
    const row = map.weights[dim] ?? {};
    let acc = 0;
    for (const emoDim of EMOTION10) {
      const cell = row[emoDim];
      if (cell === undefined) continue; // 没写的对＝不相关（0）
      const value = dev[emoDim];
      if (value === undefined) throw new Error(`[sediment] 偏离缺情绪维「${emoDim}」（十维必须齐）`);
      acc += cell.w * value;
    }
    weightedDev[dim] = acc;
    const raw = endpoint.value * acc * NORMALIZER;
    // 逐位清零：`0 × 负` 会给出 −0，读数是 `-0` 就别扭了（−0 也是 0，但不写出来更干净）。
    settle[dim] = raw === 0 ? 0 : raw;
  }
  return { settle, weightedDev, endpoints, empty: false };
}

/** 一次完整读数：② 占用 → ③ 占比 → ④ 偏离 → ⑥ 偏移（一条链，便于在报告里逐格对上）。 */
export interface SedimentReading {
  readonly occupancy: OccupancyReading;
  readonly share: ShareReading;
  readonly settled: SettleReading;
}

/**
 * 一次算完 ②③④⑥（`nowMs`＝「现在」；窗口天数取数据件）。
 * 均衡（十维等时间等强度）⇒ dev 全 0 ⇒ settle 全 0（逐位，容差 0）。
 */
export function sedimentOf(
  samples: readonly SedimentSample[],
  nowMs: number,
  map: SettleMap,
  endpoints: Readonly<Record<string, EndpointReading>>,
): SedimentReading {
  const occupancy = occupancyOf(samples, nowMs, map.windowDays);
  const share = sharesOf(occupancy.occupancy);
  const settled = settleOf(share.dev, map, endpoints);
  return { occupancy, share, settled };
}
