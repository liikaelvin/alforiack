/**
 * core/resting-drift.ts —— **静息成长染色**（H258）：静息从「初值」变成「可被感情成长染色的状态」
 *
 * ## 一句话
 * 静息不再是一个常量：`rest_dim = clamp(initRest_dim + drift_dim, 该维值域)`，
 * 其中 `drift_dim = Σ_i (aff_i − aff_base_i) · w[dim][i]`（`w` 全在数据件 `app/data/resting-drift.json`）。
 *
 * ## 三条硬口径（照任务简报逐字）
 * 1. **以初值为底 ＋ 当前漂移**，不是「在上一轮结果上继续叠」：
 *    本件入参里的 `initRest` **永远是初值**（初始化／装配侧产出的那一份，不是上一轮的 `rest`）。
 *    ⇒ 漂移量只由**当前感情**与**感情基础值**决定 ⇒ 不会无界累积（同一份感情状态永远算出同一个静息）。
 * 2. **缺项 ⇒ `gaps` 点名，不按 0 顶**：缺感情当前值／缺感情基础值／缺静息初值，三种缺法都逐条写进 `gaps`。
 *    其中「缺的这格 w≠0」⇒ 该维**不出值**（既不进 `rest` 也不进 `drift`：算不出来就说算不出来）；
 *    「缺的这格 w=0」⇒ 该维照算（缺的那一项对和式无贡献，数学上不影响结果），但缺失仍被点名、不掩盖。
 * 3. **越界逐格登记**：结果按该维值域夹住，夹住的每一格都进 `clamped`（含原始值／夹后值／上下界），
 *    **不改 `w` 去凑**。
 *
 * ## 纯度（本件是纯函数模块）
 * - **零 I/O**：不读文件、不读环境变量、不读时钟。
 * - **零依赖**：不 import 任何东西（连 `node:` 与同仓其他 core 件都不 import）。读盘在
 *   `core/init/resting-drift-table.ts:loadRestingDriftTable`（一次性装载），本件只吃**传进来的**表。
 * - 表结构校验 `assertDriftTable` 也在本件（对**对象**做校验，不做 I/O），供装载器与判据脚本共用同一份口径。
 *
 * ## 本件**不做**什么（如实登记）
 * - 不定义 `w` 的数值与方向（那是数据件 ＋ 团队构造的出处，见数据件 `_basis`）；
 * - 不决定值域（`bounds` 逐维写在数据件里，本件只读）；
 * - 不写回任何状态（持久化在装配侧：`core/snapshot.ts` 的 `character.restingDrift` 位 ＋ `adapters/snapshot-entry.ts`）；
 * - 不碰 `emotion10.ts` 十维定义、不碰 `act-weights.json`／`resting-persona.json`。
 */

/** 数据件版本（与 `app/data/resting-drift.json:version` 逐字一致）。 */
export const RESTING_DRIFT_VERSION = 'resting-drift/v1';
/** `w` 的允许区间（闭区间；`w=0` **合法**——它是「这一维不被这个感情维染色」的正式答案，须写 `basis`）。 */
export const W_RANGE: readonly [number, number] = [-0.5, 0.5];

/** 一格：某情绪维被某感情维染色的权重 ＋ 一句人话理由。 */
export interface DriftCell {
  readonly w: number;
  readonly basis: string;
}

/** 一行：一个静息维的**值域**（夹住所用的上下界）＋ 六格（键＝感情维 id）。 */
export interface DriftDim {
  readonly bounds: readonly [number, number];
  readonly cells: Readonly<Record<string, DriftCell>>;
}

/** **漂移表**（＝数据件 `dims` 的形状；本件只认这个形状，不认文件路径）。 */
export interface DriftTable {
  readonly version: string;
  /** 顺序即数据件顺序（`driftOf` 的产出顺序跟它走）。 */
  readonly dims: Readonly<Record<string, DriftDim>>;
}

/** 一格被夹住的登记（逐格；原始值／夹后值／该维上下界，三样都留）。 */
export interface DriftClamp {
  readonly dim: string;
  /** 夹之前的值（`initRest + drift`）。 */
  readonly raw: number;
  /** 夹之后的值（＝`rest[dim]`）。 */
  readonly value: number;
  readonly low: number;
  readonly high: number;
}

/** `driftOf` 的产出。`rest`／`drift` 只含**算得出来**的维（缺项维在 `gaps` 里点名，不在这里按 0 顶）。 */
export interface DriftResult {
  /** 本轮静息：`clamp(initRest + drift, bounds)`。 */
  readonly rest: Readonly<Record<string, number>>;
  /** 漂移量 `Σ (aff − aff_base)·w`（未夹；0 也是有效读数）。 */
  readonly drift: Readonly<Record<string, number>>;
  /** 逐条缺项（缺感情当前值／感情基础值／静息初值；含 w=0 但仍被点名的格）。 */
  readonly gaps: readonly string[];
  /** 逐格夹住登记（不夹 ⇒ 空数组）。 */
  readonly clamped: readonly DriftClamp[];
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

function finiteOf(source: Readonly<Record<string, number>>, key: string): number | undefined {
  const value = source[key];
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

/**
 * **表结构校验**（纯函数；对传进来的对象判，不读盘）。
 * 判据：`version` 非空串；`dims` 非空；每维 `bounds` 为 `[low, high]` 且 `high ≥ low`（有限数）；
 * 每维 `cells` 非空；每格 `w` 为有限数且在 `W_RANGE` 内、`basis` 为非空串。
 * 任一不满足 ⇒ **抛并点名**（缺 `basis` 的格不许静默通过：`w=0` 也要有理由）。
 */
export function assertDriftTable(table: unknown): DriftTable {
  if (!isObject(table)) throw new Error('[resting-drift] 漂移表应为对象');
  const version = table['version'];
  if (typeof version !== 'string' || version === '') throw new Error('[resting-drift] 漂移表缺 version（非空串）');
  if (version !== RESTING_DRIFT_VERSION) throw new Error(`[resting-drift] 漂移表 version「${version}」≠ ${RESTING_DRIFT_VERSION}`);
  const dims = table['dims'];
  if (!isObject(dims)) throw new Error('[resting-drift] 漂移表缺 dims（对象）');
  const dimIds = Object.keys(dims);
  if (dimIds.length === 0) throw new Error('[resting-drift] 漂移表 dims 为空');
  for (const dim of dimIds) {
    const row = dims[dim];
    if (!isObject(row)) throw new Error(`[resting-drift] dims.${dim} 应为对象`);
    const bounds = row['bounds'];
    if (!Array.isArray(bounds) || bounds.length !== 2) throw new Error(`[resting-drift] dims.${dim}.bounds 应为 [low, high]`);
    const [low, high] = bounds as readonly unknown[];
    if (typeof low !== 'number' || !Number.isFinite(low) || typeof high !== 'number' || !Number.isFinite(high)) throw new Error(`[resting-drift] dims.${dim}.bounds 两端应为有限数`);
    if (high < low) throw new Error(`[resting-drift] dims.${dim}.bounds 须 high ≥ low（读到 [${String(low)}, ${String(high)}]）`);
    const cells = row['cells'];
    if (!isObject(cells)) throw new Error(`[resting-drift] dims.${dim}.cells 应为对象（键＝感情维 id）`);
    const keys = Object.keys(cells);
    if (keys.length === 0) throw new Error(`[resting-drift] dims.${dim}.cells 为空（每维须给出六格或明确的 0 格）`);
    for (const key of keys) {
      const cell = cells[key];
      if (!isObject(cell)) throw new Error(`[resting-drift] dims.${dim}.cells.${key} 应为对象`);
      const w = cell['w'];
      if (typeof w !== 'number' || !Number.isFinite(w)) throw new Error(`[resting-drift] dims.${dim}.cells.${key}.w 应为有限数（读到 ${JSON.stringify(w) ?? 'undefined'}）`);
      if (w < W_RANGE[0] || w > W_RANGE[1]) throw new Error(`[resting-drift] dims.${dim}.cells.${key}.w=${String(w)} 越出 [${String(W_RANGE[0])}, ${String(W_RANGE[1])}]`);
      const basis = cell['basis'];
      if (typeof basis !== 'string' || basis.trim() === '') throw new Error(`[resting-drift] dims.${dim}.cells.${key} 缺 basis（w=0 也要写理由）`);
    }
  }
  return table as unknown as DriftTable;
}

/**
 * **本轮静息 ＝ 初值 ＋ 当前漂移**（纯函数；入参全部由调用方给，本件不读任何东西）。
 *
 * @param table            漂移表（`app/data/resting-drift.json` 的形状；由装载器一次读好传进来）
 * @param affectionCurrent 感情**当前值**（六维 `aff_*`；来自断面 `character.affection`）
 * @param affectionBase    感情**基础值**（六维 `aff_*`；来自初始化／装配侧）
 * @param initRest        **静息初值**（键＝本表各维；来自初始化／装配侧产出的那一条腿）
 * @returns `{ rest, drift, gaps, clamped }`——算不出来的维只在 `gaps` 里，不按 0 顶。
 */
export function driftOf(
  table: DriftTable,
  affectionCurrent: Readonly<Record<string, number>>,
  affectionBase: Readonly<Record<string, number>>,
  initRest: Readonly<Record<string, number>>,
): DriftResult {
  const checked = assertDriftTable(table);
  const rest: Record<string, number> = {};
  const drift: Record<string, number> = {};
  const gaps: string[] = [];
  const clamped: DriftClamp[] = [];
  for (const [dim, row] of Object.entries(checked.dims)) {
    const init = finiteOf(initRest, dim);
    if (init === undefined) {
      gaps.push(`静息维「${dim}」缺初值：initRest 里没有它或不是有限数（读到 ${JSON.stringify(initRest[dim]) ?? 'undefined'}） ⇒ 该维不漂移、不出值（不按 0 顶）`);
      continue;
    }
    let sum = 0;
    let undetermined = false;
    for (const [key, cell] of Object.entries(row.cells)) {
      const current = finiteOf(affectionCurrent, key);
      const base = finiteOf(affectionBase, key);
      if (current === undefined || base === undefined) {
        const lack = [current === undefined ? '当前值' : '', base === undefined ? '基础值' : ''].filter((part) => part !== '').join('／');
        gaps.push(cell.w === 0
          ? `静息维「${dim}」：感情维「${key}」缺${lack}（该格 w=0 ⇒ 对漂移无贡献，结果照算；仍点名，不静默当「没有这项」）`
          : `静息维「${dim}」：感情维「${key}」缺${lack}（该格 w=${String(cell.w)} ⇒ 和式缺一项，该维不出值；不按 0 顶）`);
        if (cell.w !== 0) undetermined = true;
        continue;
      }
      sum += (current - base) * cell.w;
    }
    if (undetermined) continue; // 该维算不出来：既不进 rest 也不进 drift（上面已逐条点名）
    const raw = init + sum;
    const [low, high] = row.bounds;
    const value = Math.min(high, Math.max(low, raw));
    drift[dim] = sum;
    rest[dim] = value;
    if (value !== raw) clamped.push({ dim, raw, value, low, high });
  }
  return Object.freeze({
    rest: Object.freeze(rest),
    drift: Object.freeze(drift),
    gaps: Object.freeze(gaps),
    clamped: Object.freeze(clamped),
  });
}
