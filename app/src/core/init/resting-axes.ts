/**
 * core/init/resting-axes.ts —— **静息值＝关系轴（S）与性格轴（P）一起算**（`resting-axes.json`）
 *
 * ## 为什么换到这张表（所有者 2026-12-05）
 * 「权重是两组：一组算情绪静息值，另一组算情感波动的推动值。」
 * 旧的 `resting-weights.json` 只认 8 根关系轴（S1–S8）；性格轴（P1–P5）拖了等于白拖。
 * `resting-axes.json` 是 H259 之后的正确表：**S 轴与 P 轴进同一组权重**（它自己的注释：
 * 「不会有两条路各算一遍」），每维给 L／H 两端与 `w` 权重，公式：
 *
 * ```
 * rest_dim = L_dim + (H_dim − L_dim) · σ
 * σ        = (Σ_j w_j · t_j) / (Σ_j |w_j|)
 * ```
 *
 * - `t_j`：轴位 0–1（0＝该轴左端那个人，1＝右端，0.5＝中间）；
 * - 缺轴 ⇒ **按 0.5（中间）**算，并在读数里点名（不静默当成 0 或 1）。
 *
 * 纪律：纯函数；不读时钟；表只读一次；缺维／缺表即抛（不补默认值、不猜）。
 */
import { existsSync, readFileSync } from 'node:fs';

import { PULL_MAP } from '../emotion10.js';

/** 表文件（只读一次）。 */
export const RESTING_AXES_FILE = 'app/data/resting-axes.json';

/** 一维的静息素材。 */
export interface RestingAxesDim {
  readonly id: string;
  /** 低端那个人（轴位 0 时）的值。 */
  readonly L: number;
  /** 高端那个人（轴位 1 时）的值。 */
  readonly H: number;
  /** 各轴的权重（可为负：负号表示「这轴越高、该维越低」）。 */
  readonly w: Readonly<Record<string, number>>;
  /** 为什么这么配（人读）。 */
  readonly why?: string;
}

/** 表本体。 */
export interface RestingAxesTable {
  readonly version: string;
  readonly dims: readonly RestingAxesDim[];
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

function loadTable(file: string): RestingAxesTable {
  if (!existsSync(file)) throw new Error(`[resting-axes] 表不在：${file}`);
  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/u, ''));
  } catch (error) {
    throw new Error(`[resting-axes] ${file} 不是合法 JSON：${error instanceof Error ? error.message : String(error)}`);
  }
  if (!isRecord(raw)) throw new Error(`[resting-axes] ${file} 根必须是对象`);
  if (typeof raw['version'] !== 'string') throw new Error(`[resting-axes] ${file} 缺 version`);
  const dimsRaw = raw['dims'];
  if (!Array.isArray(dimsRaw)) throw new Error(`[resting-axes] ${file} 缺 dims 数组`);
  const dims: RestingAxesDim[] = dimsRaw.map((row, index) => {
    if (!isRecord(row)) throw new Error(`[resting-axes] dims[${String(index)}] 必须是对象`);
    const id = row['id'];
    const L = row['L'];
    const H = row['H'];
    const w = row['w'];
    if (typeof id !== 'string' || id === '') throw new Error(`[resting-axes] dims[${String(index)}].id 必须是非空字符串`);
    if (typeof L !== 'number' || !Number.isFinite(L)) throw new Error(`[resting-axes] ${id}.L 必须是有限数`);
    if (typeof H !== 'number' || !Number.isFinite(H)) throw new Error(`[resting-axes] ${id}.H 必须是有限数`);
    if (!isRecord(w)) throw new Error(`[resting-axes] ${id}.w 必须是对象`);
    const weights: Record<string, number> = {};
    for (const [axis, value] of Object.entries(w)) {
      if (typeof value !== 'number' || !Number.isFinite(value)) throw new Error(`[resting-axes] ${id}.w.${axis} 必须是有限数`);
      weights[axis] = value;
    }
    return { id, L, H, w: Object.freeze(weights), ...(typeof row['why'] === 'string' ? { why: row['why'] } : {}) };
  });
  return { version: raw['version'], dims };
}

/** 静息表（装载一次）。 */
export const RESTING_AXES: RestingAxesTable = loadTable(RESTING_AXES_FILE);

/** 一次产出的读数（缺口逐条点名，不静默）。 */
export interface RestingAxesReading {
  readonly resting: Readonly<Record<string, number>>;
  /** 表里出现了、但调用方没给轴位的轴（按 0.5 算，逐条点名）。 */
  readonly missingAxes: readonly string[];
  /** 表里的维（顺序同表）。 */
  readonly dims: readonly string[];
}

/**
 * **按轴位算十维静息**（纯函数）。
 *
 * @param axisPosition 轴 id → 轴位（0–1）。缺的轴按 0.5（中间）算，并记进 `missingAxes`。
 */
export function restingFromAxes(axisPosition: Readonly<Record<string, number>>): RestingAxesReading {
  const missingAxes = new Set<string>();
  const resting: Record<string, number> = {};
  for (const dim of RESTING_AXES.dims) {
    let weighted = 0;
    let total = 0;
    for (const [axis, weight] of Object.entries(dim.w)) {
      const raw = axisPosition[axis];
      if (typeof raw !== 'number' || !Number.isFinite(raw)) {
        missingAxes.add(axis);
        /* 缺轴按中间（0.5）算：不静默当成 0 或 1，并点名。 */
        weighted += weight * 0.5;
        total += Math.abs(weight);
        continue;
      }
      const t = Math.min(1, Math.max(0, raw));
      weighted += weight * t;
      total += Math.abs(weight);
    }
    const sigma = total === 0 ? 0.5 : weighted / total;
    resting[dim.id] = Math.min(1, Math.max(0, dim.L + (dim.H - dim.L) * sigma));
  }
  return { resting, missingAxes: Object.freeze([...missingAxes]), dims: Object.freeze(RESTING_AXES.dims.map((dim) => dim.id)) };
}

/** 关系轴（S）的轴位：建档的极性串按 `preset-axis.axes` 顺序给 `L→0／R→1`。 */
export function axisPositionsOfBasis(
  classId: string,
  axisIds: readonly string[],
  personaAxes?: Readonly<Record<string, number>>,
): Readonly<Record<string, number>> {
  if (classId.length !== axisIds.length) {
    throw new Error(`[resting-axes] 极性串长度 ${String(classId.length)} ≠ 轴数 ${String(axisIds.length)}`);
  }
  const out: Record<string, number> = {};
  axisIds.forEach((axis, index) => {
    const bit = classId[index];
    if (bit !== 'L' && bit !== 'R') throw new Error(`[resting-axes] 极性串第 ${String(index + 1)} 位非法：「${String(bit)}」`);
    out[axis] = bit === 'R' ? 1 : 0;
  });
  if (personaAxes !== undefined) {
    for (const [axis, value] of Object.entries(personaAxes)) {
      if (typeof value === 'number' && Number.isFinite(value)) out[axis] = value;
    }
  }
  return out;
}

/** 关系轴（S1–S8）的 id，顺序＝建档极性串的位序（`preset-axis.axes`）。 */
export function presetAxisIdsOf(file = 'app/data/preset-axis.json'): readonly string[] {
  if (!existsSync(file)) throw new Error(`[resting-axes] 轴表不在：${file}`);
  const raw: unknown = JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/u, ''));
  if (!isRecord(raw) || !Array.isArray(raw['axes'])) throw new Error(`[resting-axes] ${file} 缺 axes 数组`);
  return Object.freeze((raw['axes'] as unknown[]).map((row, index) => {
    if (!isRecord(row) || typeof row['id'] !== 'string') throw new Error(`[resting-axes] ${file}:axes[${String(index)}].id 必须是非空字符串`);
    return row['id'];
  }));
}

/** 静息维全集（十维，顺序同表）。 */
export const RESTING_AXES_DIMS: readonly string[] = Object.freeze(RESTING_AXES.dims.map((dim) => dim.id));

/** 该维是否在表里（调用方据它决定要不要走别的路）。 */
export const hasRestingDim = (dim: string): boolean => RESTING_AXES_DIMS.includes(dim);

/** 十维与情绪维度表对齐检查（表里的 id 必须都是 `emo_*`；PULL_MAP 的键只作引用，不参与计算）。 */
export const RESTING_AXES_SUPPORTED = Object.freeze(Object.keys(PULL_MAP));
