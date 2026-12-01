/**
 * core/init/persona-endpoints.ts —— **人格端点表 v2：逐格独立系数 ＋ 公式导出端点**（H256）
 *
 * 形状（run 简报逐字；`app/data/*-persona.json` 的 `version` 为 `…/v2`）：
 *   每格一个系数 `a ∈ [−1, 1]`（外加一句 `basis`），端点不是手写数，而是**由公式导出**：
 *   `rest_dim(t) = base_dim · (1 + Σ_axis a[dim][axis] · (2·t_axis − 1))`
 *   `low = base·(1 − a)`（该轴 t=0 端）、`high = base·(1 + a)`（t=1 端）。
 *   `low`／`high` 是**端点的名字（沿用 v1：low＝t=0、high＝t=1）**，不保证 low < high：a<0 时 t=0 端反而更高。
 *
 * 为什么改形状（H256 要重做的原因）：v1 每格都写「固定半跨」（0.25·r／0.5·r／0.125·r 这类档）⇒
 * 同一根轴对不同维的影响幅度被迫相同（神经质对「怒」和对「喜」都是 ±0.0875），且大量格子写不出数留 `null`
 * （70 格里 30 空、42 格里 20 空）。v2 照既有算法（`resting-weights.json` ＋ `preset-gen:restingOf` 的
 * 「主项主导 ＋ 每根轴一个逐维独立的乘性修正系数 ＋ 归一化 ＋ 下限」）把 a **逐格独立**：
 * 一格都不空（`a=0` 是正式答案，理由写在 `basis` 里）。
 *
 * 值域（导出端点必须落进去；越界**夹住并逐格登记**，绝不为凑数改 a —— 见 `_tmp/h256/out-of-range.jsonl`）：
 *   - 情绪维由 `restingOf` 产出 ⇒ 值域＝**产出带** `[RESTING_FLOOR, RESTING_BAND]`（`resting-weights.json` 的
 *     `rMin`／`r`；v7 口径：无符号维必落在带内）；
 *   - `emo_relief` 不在 `restingOf` 的产出里（无矩阵行、无区间桶）⇒ 值域取参数区间 [0,1]；
 *   - 感情维 ⇒ 该维**参数区间**（`PARAM_RANGE_BANDS`：三个有符号维 [−1,1]，依恋两维各自的外部参照带）。
 *
 * base_dim 从哪来（本件不自己造基座）：
 *   - 情绪维：`preset-gen:restingOf(bits)` 的同名维；`emo_relief` 无矩阵基座 ⇒ 取该维在表里登记的 `baseFallback`
 *     （出处写在 `baseFallbackWhy`，逐字引自 `parameters.json` 的既有登记）；
 *   - 感情维：`preset-gen:affectionBaseOf(bits)` 的同名维；`aff_longing` 无基座（权重行无 `role=main`）⇒
 *     该维**导不出端点**（写 `low=high=0` 的零差占位、`a=0`，`basis` 逐格声明「不主张基座为 0」），
 *     运行时不出值并逐条点名（不是「给不出依据」的第三种空态）。
 *
 * 装载期硬闸（fail loud，不静默修）：
 *   ① `version` 必须是 `…/v2`（v1 形状已退役，读不到 `a` 即抛，不回车到旧口径）；
 *   ② 每维 × 每轴**必须有一格**（一格都不许空）；`a` 有限且 ∈ [−1,1]；`basis` 非空；
 *   ③ 文件里写的 `low`/`high` 必须**逐格等于**由 `a` 与 `_reference` 基座导出的值（容差 `ENDPOINT_TOL`）——
 *      表不许把手写数混进来（H254 v1 的「半跨」就是那么混进来的）。
 *
 * 本件**不做**什么：不写断面、不落盘；不钳制时静默吞（越界一律记进 `clamped`）；不改 `preset-gen` 的算式与断言。
 */
import { readFileSync } from 'node:fs';
import { PARAM_RANGE_BANDS } from '../compile/param-ranges.js';
import { RESTING_BAND, RESTING_FLOOR, RESTING_WEIGHTS } from './preset-gen.js';

export const PERSONA_ENDPOINTS_VERSION = 'persona-endpoints/v2';
export const RESTING_PERSONA_FILE = 'app/data/resting-persona.json';
export const AFFECTION_PERSONA_FILE = 'app/data/affection-persona.json';
/** 〔H259〕轴清单的事实源：`preset-axis.json:personalityAxes[]`（性格层 P1–P5）。两张端点表的 `axes` 必须与它逐位相等。 */
export const PRESET_AXIS_FILE = 'app/data/preset-axis.json';
/** 端点自检容差：只吸收 JS 乘法的浮点末位误差（不是「差不多就行」的放水）。 */
export const ENDPOINT_TOL = 1e-9;

/** 一格：`a`＝该轴对这一维的**独立系数**（[−1,1]）；`low`/`high`＝由公式导出的两端。
 *  无基座的维（现只有 `aff_longing`）端点导不出 ⇒ 写 `0`／`0` 的**零差占位**（`basis` 里逐格声明，不主张基座为 0）。 */
export interface PersonaCell { readonly a: number; readonly basis: string; readonly low: number | null; readonly high: number | null }
/** 一维：**性格层每根轴**各一格（H259 起 P1–P5 五格；旧 7 格的形状不变）；`baseFallback` 只在该维没有矩阵基座时给（出处见 `baseFallbackWhy`）。 */
export interface PersonaDimRow {
  readonly cells: Readonly<Record<string, PersonaCell>>;
  readonly baseFallback?: number;
  readonly baseFallbackWhy?: string;
  readonly noBaseWhy?: string;
}
export interface PersonaTable {
  readonly version: string;
  /** 文件里登记的参考基座（`_reference`）：用来在装载期核「导出的端点是否等于表里写的端点」。 */
  readonly reference: Readonly<Record<string, number>>;
  readonly axes: readonly string[];
  readonly dims: Readonly<Record<string, PersonaDimRow>>;
}

const isFiniteNumber = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

function readJson(file: string): Record<string, unknown> {
  let text: string;
  try {
    text = readFileSync(file, 'utf8');
  } catch (error) {
    throw new Error(`[persona-endpoints] 读不到数据件 ${file}（端点表是静息／感情基座的唯一来源之一，缺即抛、不回车到默认值）：${error instanceof Error ? error.message : String(error)}`);
  }
  let raw: unknown;
  try {
    raw = JSON.parse(text.replace(/^\uFEFF/u, ''));
  } catch (error) {
    throw new Error(`[persona-endpoints] ${file} 不是合法 JSON：${error instanceof Error ? error.message : String(error)}`);
  }
  if (!isObj(raw)) throw new Error(`[persona-endpoints] ${file} 顶层应为对象`);
  return raw;
}

/** 该维的值域（导出端点与运行时都必须落进去）：情绪维＝`restingOf` 的产出带，感情维＝该维参数区间。 */
export function dimRangeOf(dim: string): { readonly low: number; readonly high: number } {
  // 情绪维由 restingOf 的矩阵产出 ⇒ 值域就是那套落点的带 [rMin, r]（v7：无符号维必在带内）。
  if (RESTING_WEIGHTS.some((row) => row.d === dim)) return { low: RESTING_FLOOR, high: RESTING_BAND };
  const band = PARAM_RANGE_BANDS.find((entry) => entry.id === dim);
  return band === undefined ? { low: 0, high: 1 } : { low: band.low, high: band.high };
}

/** 由 `a` 与基座导出两端，并按该维值域夹住（返回夹住说明；`a` 一格不动）。 */
function deriveEndpoints(a: number, base: number, dim: string): { low: number; high: number; clamped: readonly string[] } {
  const range = dimRangeOf(dim);
  const rawLow = base * (1 - a);
  const rawHigh = base * (1 + a);
  const clampOne = (x: number, name: 'low' | 'high'): { value: number; why: string | null } => {
    if (x < range.low) return { value: range.low, why: `${name} ${String(x)} → ${String(range.low)}（下端越出值域 [${String(range.low)}, ${String(range.high)}]）` };
    if (x > range.high) return { value: range.high, why: `${name} ${String(x)} → ${String(range.high)}（上端越出值域 [${String(range.low)}, ${String(range.high)}]）` };
    return { value: x, why: null };
  };
  const l = clampOne(rawLow, 'low'), h = clampOne(rawHigh, 'high');
  return { low: l.value, high: h.value, clamped: [l.why, h.why].filter((x): x is string => x !== null) };
}

/** 严格装载：v2 形状 ＋ 一格不空 ＋ 端点必须等于公式导出值（表不许混手写数）。
 *  **导出**是为了反控制能拿真件之外的副本走**同一条闸**（`_tmp/h256/negcontrol.mjs`），不是给人换数据源用的。 */
export function loadPersonaTable(file: string): PersonaTable {
  const raw = readJson(file);
  const version = raw['version'];
  if (typeof version !== 'string' || version === '') throw new Error(`[persona-endpoints] ${file} 缺 version`);
  if (!version.endsWith('/v2')) {
    throw new Error(`[persona-endpoints] ${file} 的 version 是「${version}」：本件只认 …/v2（逐格独立系数 a）。v1 的固定半跨形状已退役（H256），不回车到旧口径`);
  }
  const axesRaw = raw['axes'];
  if (!Array.isArray(axesRaw) || axesRaw.length === 0) throw new Error(`[persona-endpoints] ${file} 的 axes 应为非空数组`);
  const axes = axesRaw.map((a, i) => {
    if (typeof a !== 'string' || a === '') throw new Error(`[persona-endpoints] ${file}:axes[${String(i)}] 应为非空字符串`);
    return a;
  });
  const dupAxis = axes.filter((a, i) => axes.indexOf(a) !== i);
  if (dupAxis.length > 0) throw new Error(`[persona-endpoints] ${file} 的轴 id 重复：${[...new Set(dupAxis)].join('、')}`);
  const refRaw = raw['_reference'];
  if (!isObj(refRaw)) throw new Error(`[persona-endpoints] ${file} 缺 \`_reference\`（参考基座：装载期要用它核「表里写的端点是否等于公式导出值」）`);
  const refBaseRaw = refRaw['base'];
  if (!isObj(refBaseRaw)) throw new Error(`[persona-endpoints] ${file}:_reference.base 应为对象（维 → 参考基座；本件只把这一层当基座，classId／r／band 是登记字段）`);
  const reference: Record<string, number> = {};
  for (const [dim, value] of Object.entries(refBaseRaw)) {
    if (!isFiniteNumber(value)) throw new Error(`[persona-endpoints] ${file}:_reference.base.${dim} 应为有限数（读到 ${JSON.stringify(value)}）`);
    reference[dim] = value;
  }
  const dimsRaw = raw['dims'];
  if (!isObj(dimsRaw) || Object.keys(dimsRaw).length === 0) throw new Error(`[persona-endpoints] ${file} 的 dims 应为非空对象`);
  const dims: Record<string, PersonaDimRow> = {};
  for (const [dim, rowRaw] of Object.entries(dimsRaw)) {
    const where = `${file}:dims.${dim}`;
    if (!isObj(rowRaw)) throw new Error(`[persona-endpoints] ${where} 应为对象`);
    const fallbackRaw = rowRaw['baseFallback'];
    if (fallbackRaw !== undefined && !(isFiniteNumber(fallbackRaw) && fallbackRaw >= 0 && fallbackRaw <= 1)) {
      throw new Error(`[persona-endpoints] ${where}.baseFallback 应为 [0,1] 有限数（读到 ${JSON.stringify(fallbackRaw)}）`);
    }
    if (fallbackRaw !== undefined && (typeof rowRaw['baseFallbackWhy'] !== 'string' || rowRaw['baseFallbackWhy'] === '')) {
      throw new Error(`[persona-endpoints] ${where} 给了 baseFallback 却没写 baseFallbackWhy（基座出处不许留空）`);
    }
    const cellsRaw = rowRaw['cells'];
    if (!isObj(cellsRaw)) throw new Error(`[persona-endpoints] ${where}.cells 应为对象`);
    // 该维的参考基座：优先 `_reference.base`；矩阵不产的维（如 `emo_relief`）用该行登记的 baseFallback。
    const base = reference[dim] !== undefined ? reference[dim] : fallbackRaw as number | undefined;
    const noBaseWhy = rowRaw['noBaseWhy'];
    if (base === undefined && (typeof noBaseWhy !== 'string' || noBaseWhy === '')) {
      throw new Error(`[persona-endpoints] ${where} 没有参考基座（_reference 缺该维、也没 baseFallback）却没写 noBaseWhy（无基座必须登记原因）`);
    }
    const cells: Record<string, PersonaCell> = {};
    for (const axis of axes) {
      const at = `${where}.cells.${axis}`;
      const cellRaw = cellsRaw[axis];
      if (cellRaw === undefined) throw new Error(`[persona-endpoints] ${at} 缺格：v2 一格都不许空（a=0 是正式答案，也要写一格）`);
      if (!isObj(cellRaw)) throw new Error(`[persona-endpoints] ${at} 应为对象`);
      const a = cellRaw['a'], basis = cellRaw['basis'], low = cellRaw['low'], high = cellRaw['high'];
      if (!isFiniteNumber(a) || a < -1 || a > 1) throw new Error(`[persona-endpoints] ${at} 的 a 应为 [−1,1] 有限数（读到 ${JSON.stringify(a)}）`);
      if (typeof basis !== 'string' || basis === '') throw new Error(`[persona-endpoints] ${at} 没写 basis（每格必须给一句人话依据）`);
      const bothNull = low === null && high === null;
      const bothNum = isFiniteNumber(low) && isFiniteNumber(high);
      if (!bothNull && !bothNum) throw new Error(`[persona-endpoints] ${at} 的 low／high 必须同为有限数或同为 null（读到 ${JSON.stringify({ low, high })})`);
      if (base === undefined) {
        // 无基座的维（现只有 `aff_longing`）：乘法式无 base 可乘 ⇒ 端点导不出。表里写 `low=high=0` 只作
        // **零差占位**（H255 同一手法：basis 逐格声明「不主张基座为 0」），运行时该维不出值并点名。
        if (a !== 0 || low !== 0 || high !== 0) {
          throw new Error(`[persona-endpoints] ${at} 该维无基座：端点导不出 ⇒ 只许 a=0 且 low/high=0 的零差占位（读到 a=${String(a)}、low=${JSON.stringify(low)}、high=${JSON.stringify(high)}）`);
        }
        cells[axis] = { a: 0, basis, low: 0, high: 0 };
        continue;
      }
      if (bothNull) throw new Error(`[persona-endpoints] ${at} 该维有基座 ${String(base)} ⇒ 端点可由公式导出，不许写 null`);
      const derived = deriveEndpoints(a, base, dim);
      if (Math.abs((low as number) - derived.low) > ENDPOINT_TOL + 1e-9 * Math.abs(derived.low)
        || Math.abs((high as number) - derived.high) > ENDPOINT_TOL + 1e-9 * Math.abs(derived.high)) {
        throw new Error(`[persona-endpoints] ${at} 表里写的端点与公式对不上：写的是 low=${String(low)}／high=${String(high)}，由 a=${String(a)} 与基座 ${String(base)} 导出的是 low=${String(derived.low)}／high=${String(derived.high)}（表不许混手写数）`);
      }
      cells[axis] = { a, basis, low, high };
    }
    for (const axis of Object.keys(cellsRaw)) {
      if (!axes.includes(axis)) throw new Error(`[persona-endpoints] ${where}.cells.${axis} 的轴不在 ${file} 的 axes（${axes.join('／')}）内`);
    }
    dims[dim] = {
      cells,
      ...(fallbackRaw === undefined ? {} : { baseFallback: fallbackRaw as number }),
      ...(fallbackRaw === undefined ? {} : { baseFallbackWhy: rowRaw['baseFallbackWhy'] as string }),
      ...(noBaseWhy === undefined ? {} : { noBaseWhy: noBaseWhy as string }),
    };
  }
  return { version, reference, axes, dims };
}

/**
 * 〔R68〕**轴 id → 参数 id**（`preset-axis.json:personalityAxes[]` 的同一个来源：`P1 → per_volatility`…）。
 *
 * 为什么加这一处：增益链（`core/act-modulate.ts:modulationOfAct`）吃的 `deps.personaParams` 是
 * **`per_*` 参数值**（按 `parameters.json` 区间归一成轴位），而落盘的初始化参数（`initParams.personaAxes`）
 * 是按**轴 id**（`P1`…`P5`）存的轴位。两者只差这一张对照表，**数值不换算**（`per_*` 区间就是 [0,1]，轴位 t 即值）。
 * 对照表只有这一处产出（不另抄一份；缺 `paramId` ⇒ 抛并点名，不猜）。
 */
export function personalityAxisParamsOfPreset(file: string = PRESET_AXIS_FILE): readonly { readonly axis: string; readonly param: string }[] {
  const raw = readJson(file);
  const axesRaw = raw['personalityAxes'];
  if (!Array.isArray(axesRaw) || axesRaw.length === 0) {
    throw new Error(`[persona-endpoints] ${file} 的 personalityAxes 应为非空数组（轴→参数对照从它来，缺即抛）`);
  }
  return Object.freeze(axesRaw.map((entry, i) => {
    if (!isObj(entry) || typeof entry['id'] !== 'string' || entry['id'] === '') {
      throw new Error(`[persona-endpoints] ${file}:personalityAxes[${String(i)}].id 应为非空字符串`);
    }
    if (typeof entry['paramId'] !== 'string' || entry['paramId'] === '') {
      throw new Error(`[persona-endpoints] ${file}:personalityAxes[${String(i)}]（${entry['id'] as string}）缺 paramId ⇒ 增益链的 per_* 无从对上（不猜）`);
    }
    return Object.freeze({ axis: entry['id'] as string, param: entry['paramId'] as string });
  }));
}

/** 读 `preset-axis.json:personalityAxes[].id`（**轴清单的唯一事实源**）。缺文件／坏 JSON／空清单 ⇒ 抛错点名。 */
export function personalityAxisIdsOfPreset(file: string = PRESET_AXIS_FILE): readonly string[] {
  const raw = readJson(file);
  const axesRaw = raw['personalityAxes'];
  if (!Array.isArray(axesRaw) || axesRaw.length === 0) {
    throw new Error(`[persona-endpoints] ${file} 的 personalityAxes 应为非空数组（端点表的轴清单从它来，缺即抛）`);
  }
  const ids = axesRaw.map((entry, i) => {
    if (!isObj(entry) || typeof entry['id'] !== 'string' || entry['id'] === '') {
      throw new Error(`[persona-endpoints] ${file}:personalityAxes[${String(i)}].id 应为非空字符串`);
    }
    return entry['id'] as string;
  });
  const dup = ids.filter((id, i) => ids.indexOf(id) !== i);
  if (dup.length > 0) throw new Error(`[persona-endpoints] ${file}:personalityAxes[].id 重复：${[...new Set(dup)].join('、')}`);
  return ids;
}

/**
 * 〔H259〕**轴清单跟随的硬闸**：两张端点表的 `axes` 必须与 `preset-axis.personalityAxes[].id` **逐位相等**
 * （缺一根／多一根／顺序不同都抛）。理由：`runtime-params` 按表轴集装配 `per_*`，按 `personalityAxes` 取端点极性；
 * 两处一旦漂移，就会「表里有格、参数没值」或「参数有值、表里没格」，且 `h253-column-align` 的 D1 要到自检时才发现。
 * ⇒ 在**装载期**先抛、点名差异（fail loud，不静默对齐）。
 */
export function assertAxisListAligned(resting: PersonaTable, affection: PersonaTable, expected: readonly string[]): void {
  const check = (label: string, table: PersonaTable): void => {
    const got = table.axes;
    const missing = expected.filter((id) => !got.includes(id));
    const extra = got.filter((id) => !expected.includes(id));
    if (missing.length > 0 || extra.length > 0) {
      throw new Error(`[persona-endpoints] ${label} 的 axes 与 preset-axis.personalityAxes 不一致：缺「${missing.join('、') || '—'}」、多「${extra.join('、') || '—'}」（期望 ${expected.join('／')}，读到 ${got.join('／')}）`);
    }
    if (got.length === expected.length && got.some((id, i) => id !== expected[i])) {
      throw new Error(`[persona-endpoints] ${label} 的 axes 顺序与 preset-axis.personalityAxes 不一致：读到 ${got.join('／')}，期望 ${expected.join('／')}`);
    }
  };
  check(RESTING_PERSONA_FILE, resting);
  check(AFFECTION_PERSONA_FILE, affection);
}

/** 静息端点表（装载一次；库＝读一次、函数体内无 I/O）。 */
export const RESTING_PERSONA: PersonaTable = loadPersonaTable(RESTING_PERSONA_FILE);
/** 感情基础端点表（同上）。 */
export const AFFECTION_PERSONA: PersonaTable = loadPersonaTable(AFFECTION_PERSONA_FILE);
/** 〔H259〕轴清单（`preset-axis.json:personalityAxes[].id`，逐位＝端点的轴序）。 */
export const PERSONALITY_AXIS_IDS: readonly string[] = personalityAxisIdsOfPreset();
// 〔H259〕装载即核：表轴集与 `personalityAxes` 逐位相等（漂移就在 import 时抛，不等自检）。
assertAxisListAligned(RESTING_PERSONA, AFFECTION_PERSONA, PERSONALITY_AXIS_IDS);

/** 该表覆盖的轴 id（＝跨件判据 C2 的比对项：须等于 `preset-axis.personalityAxes[].id`）。 */
export const personaAxisIds = (table: PersonaTable): readonly string[] => table.axes;
/** 该表覆盖的维 id（顺序＝数据件顺序）。 */
export const personaDimIds = (table: PersonaTable): readonly string[] => Object.keys(table.dims);

/** 逐格「缺格」清单（`维·轴`）。v2 一格都不许空 ⇒ 正常恒为空；此函数留着给 demo／判据脚本点名用：
 *  v1 时代它列的是「写不出依据的 null 格」，v2 起 null 已被禁到装载期（缺格即抛），所以这里只兜「表结构缺格」。 */
export function personaTableGaps(table: PersonaTable, label: string): readonly string[] {
  const gaps: string[] = [];
  for (const [dim, row] of Object.entries(table.dims)) {
    const missing = table.axes.filter((axis) => row.cells[axis] === undefined);
    if (missing.length > 0) gaps.push(`${label}「${dim}」：${String(missing.length)} 格缺格——${missing.join('／')}`);
  }
  return gaps;
}

/** 该表里 a 全为 0 的维（形状退化／无基座；报告与 demo 用它点名，不静默）。 */
export function personaZeroDims(table: PersonaTable): readonly string[] {
  return Object.entries(table.dims)
    .filter(([, row]) => table.axes.every((axis) => row.cells[axis]?.a === 0))
    .map(([dim]) => dim);
}

/** 插值结果：值、逐维增量、被值域夹住的维、逐条缺口（缺轴位／缺基座／系数全零的维）。 */
export interface PersonaAdjusted {
  readonly values: Readonly<Record<string, number>>;
  readonly deltas: Readonly<Record<string, number>>;
  readonly clamped: readonly string[];
  readonly gaps: readonly string[];
}

/**
 * 按端点表把 `base` 逐维修正：`value = base · (1 + Σ_axis a·(2·t − 1))`，再按该维值域夹住（夹了逐维点名）。
 *
 * 与 v1 的差别（H256）：v1 是 `base + Σ(t−0.5)(high−low)` —— 端点是被**写死**的绝对数，换一个角色基座不同、
 * 位移却相同；v2 的 `a` 是相对系数，位移随该角色的基座一起缩放（这就是「逐格独立系数」的意思）。
 *
 * @param table  端点表（`RESTING_PERSONA` / `AFFECTION_PERSONA`）
 * @param base   该角色该维的基础值（`restingOf` / `affectionBaseOf` 的同名维）
 * @param tAxes  轴 id → 归一化位 `t`（与 `restingOf` 同一把尺）；缺项**不按 0.5 顶**，只记缺口
 * @param label  读数前缀（`静息`／`感情基础`），只用于缺口文字
 */
export function applyPersonaEndpoints(
  table: PersonaTable,
  base: Readonly<Record<string, number>>,
  tAxes: Readonly<Record<string, number>>,
  label: string,
): PersonaAdjusted {
  const gaps: string[] = [];
  const clamped: string[] = [];
  const missingAxis = table.axes.filter((axis) => !(isFiniteNumber(tAxes[axis]) && tAxes[axis] >= 0 && tAxes[axis] <= 1));
  if (missingAxis.length > 0) gaps.push(`${label}：轴位缺 ${missingAxis.join('／')}（缺项不按 0.5 顶 ⇒ 这些轴本轮不贡献系数位移）`);
  const values: Record<string, number> = {};
  const deltas: Record<string, number> = {};
  for (const [dim, row] of Object.entries(table.dims)) {
    const baseValue = isFiniteNumber(base[dim]) ? base[dim] : row.baseFallback;
    if (baseValue === undefined) {
      gaps.push(`${label}「${dim}」无基础值（矩阵产出里没有该维、表里也没登记 baseFallback）⇒ 不出值、不猜${row.noBaseWhy === undefined ? '' : `（${row.noBaseWhy}）`}`);
      continue;
    }
    if (!isFiniteNumber(base[dim]) && row.baseFallback !== undefined) {
      gaps.push(`${label}「${dim}」矩阵无基座 ⇒ 取表登记 baseFallback ${String(row.baseFallback)}（出处：${String(row.baseFallbackWhy)}）`);
    }
    let shift = 0;
    let used = 0;
    let zeroCells = 0;
    for (const axis of table.axes) {
      const cell = row.cells[axis];
      if (cell === undefined) continue;
      if (cell.a === 0) zeroCells += 1;
      const t = tAxes[axis];
      if (!(isFiniteNumber(t) && t >= 0 && t <= 1)) continue; // 轴位缺 ⇒ 已记缺口，本轴不贡献
      shift += cell.a * (2 * t - 1);
      used += 1;
    }
    if (used === 0) { gaps.push(`${label}「${dim}」没有任何可用轴位 ⇒ 该维保持基础值不变`); deltas[dim] = 0; values[dim] = baseValue; continue; }
    if (zeroCells === table.axes.length) {
      gaps.push(`${label}「${dim}」：7 格 a 全为 0（形状退化／无基座，见数据件该行）⇒ 该维恒等于基座 ${String(baseValue)}`);
    }
    const range = dimRangeOf(dim);
    const raw = baseValue * (1 + shift);
    const value = Math.min(range.high, Math.max(range.low, raw));
    if (value !== raw) {
      clamped.push(`${label}「${dim}」base ${String(baseValue)} × (1 + Σ(t−0.5)·2a = ${String(shift)}) = ${String(raw)} → 夹到值域 [${String(range.low)}, ${String(range.high)}] 的 ${String(value)}（a 未改）`);
    }
    deltas[dim] = value - baseValue;
    values[dim] = value;
  }
  return { values, deltas, clamped, gaps };
}
