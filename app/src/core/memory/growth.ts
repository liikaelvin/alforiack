/**
 * core/memory/growth.ts —— B9 成长滤镜：10 轴偏移 → 29 参数（有效基线）三层不越界。
 * 依据：B9 派单（■ `team/spec-creed.md` §8.4 三层表；■ `app/reports/spec-growth-filter.md` §1 依据句：`参数清单.md:300`「基础值 经 成长值 变换(滤镜,不是加法)」）。
 * 数值纪律（RULES §0.1）：本文件**不含数值常量**——档位映射／整体封顶／每信条轴数上限一律读
 *   `app/data/growth-params.json`（逐键 `value`＋`source`／`gap`，出处见该件 `_meta`）。
 * 三层（§8.4，谁也不许越界）：基础值＝出厂（轴→参数）；实际底色＝基础值 ⊕ 成长滤镜（`growthBase`，派生不落盘）；
 *   有效基线＝实际底色 ⊕ 状态滤镜（`effectiveBaseline` 叠 B8 `creedFilter`，纯派生、只读、不改前两层）。
 * 参数**一律由既有 preset 公式算出**（`core/init/preset-gen.ts` 的 `presetOf`／`applyGain`）——本件不自算任何参数。
 * 纯函数：不写盘、不改入参、无全局状态；缺数即抛错点名，不补默认值。
 */
import { readFileSync } from 'node:fs';
import { creedFilter } from './creed-conflict.js';
import { applyGain, presetOf, type Pole, type PresetValue } from '../init/preset-gen.js';
export const GROWTH_PARAMS_FILE = 'app/data/growth-params.json';
export const PRESET_AXIS_FILE = 'app/data/preset-axis.json';
export type GrowthTier = 'strong' | 'mid' | 'weak';
/** 参数件形状（出处写在 JSON 里，代码只读不解释）。 */
export interface GrowthParams {
  readonly tierOffset: Readonly<Record<GrowthTier, number>>;
  readonly cap: number;
  readonly maxAxesPerCreed: number;
}
function nodeOf(root: Record<string, unknown>, path: string): unknown {
  let cur: unknown = root;
  for (const key of path.split('.')) {
    if (typeof cur !== 'object' || cur === null || Array.isArray(cur)) throw new Error(`成长参数件缺节点:${path}`);
    cur = (cur as Record<string, unknown>)[key];
    if (cur === undefined) throw new Error(`成长参数件缺键:${path}`);
  }
  return cur;
}
function numOf(root: Record<string, unknown>, path: string): number {
  const raw = (nodeOf(root, path) as Record<string, unknown> | null)?.['value'];
  if (typeof raw !== 'number' || !Number.isFinite(raw)) throw new Error(`成长参数件 ${path}.value 必须是有限数`);
  return raw;
}
/** 读参数件（形状不符即抛；不补键、不补默认）。 */
export function loadGrowthParams(file: string = GROWTH_PARAMS_FILE): GrowthParams {
  const root = JSON.parse(readFileSync(file, 'utf8')) as Record<string, unknown>;
  return {
    tierOffset: { strong: numOf(root, 'tierOffset.strong'), mid: numOf(root, 'tierOffset.mid'), weak: numOf(root, 'tierOffset.weak') },
    cap: numOf(root, 'cap'),
    maxAxesPerCreed: numOf(root, 'maxAxesPerCreed'),
  };
}
/** 10 轴 id／顺序的唯一来源＝预设轴件（B9 不自拟轴表、不复制轴名）。 */
export const GROWTH_AXIS_IDS: readonly string[] = (JSON.parse(readFileSync(PRESET_AXIS_FILE, 'utf8')) as { axes: ReadonlyArray<{ id: string }> }).axes.map((axis) => axis.id);
/** 一条信条对某轴的一次改动：方向（`sign`）＋档位（`tier` ⇒ 数值从参数件取）。 */
export interface AxisMove { readonly axis: string; readonly tier: GrowthTier; readonly sign: 1 | -1 }
/** 一条信条（`id` 只用于去重与报错点名）。 */
export interface CreedGrowth { readonly id: string; readonly moves: readonly AxisMove[] }
const clamp = (x: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, x));
/** ① 各信条轴偏移之和（**等权**，不取平均）⇒ 逐维封顶后返回 10 维偏移。无信条 ⇒ 全零（断言 D）。 */
export function growthOffsetOf(creeds: readonly CreedGrowth[], params: GrowthParams = loadGrowthParams()): readonly number[] {
  if (!Array.isArray(creeds as unknown)) throw new Error('growthOffsetOf: 信条表必须是数组');
  const list: readonly CreedGrowth[] = creeds; // 防 `Array.isArray` 把入参窄化成 `any[]`
  const seen = new Set<string>(), offset: number[] = GROWTH_AXIS_IDS.map(() => 0);
  for (const creed of list) {
    if (typeof creed.id !== 'string' || creed.id === '') throw new Error('growthOffsetOf: 每条信条须有非空 id');
    if (seen.has(creed.id)) throw new Error(`growthOffsetOf: 信条 id 重复：${creed.id}`);
    seen.add(creed.id);
    if (creed.moves === undefined || creed.moves.length === 0) throw new Error(`growthOffsetOf: 信条 ${creed.id} 未给任何轴改动`);
    if (creed.moves.length > params.maxAxesPerCreed) throw new Error(`growthOffsetOf: 信条 ${creed.id} 动了 ${creed.moves.length} 条轴，越出上限 ${params.maxAxesPerCreed}`);
    for (const move of creed.moves) {
      const index = GROWTH_AXIS_IDS.indexOf(move.axis);
      if (index < 0) throw new Error(`growthOffsetOf: 信条 ${creed.id} 的轴「${String(move.axis)}」不在 ${GROWTH_AXIS_IDS.length} 轴内`);
      if (move.sign !== 1 && move.sign !== -1) throw new Error(`growthOffsetOf: 信条 ${creed.id} 轴 ${move.axis} 方向必须是 ±1，实得 ${String(move.sign)}`);
      const step = params.tierOffset[move.tier];
      if (typeof step !== 'number' || !Number.isFinite(step)) throw new Error(`growthOffsetOf: 信条 ${creed.id} 轴 ${move.axis} 的档位「${String(move.tier)}」不在参数件内`);
      offset[index] = (offset[index] ?? 0) + move.sign * step;
    }
  }
  return offset.map((value) => clamp(value, -params.cap, params.cap));
}
/** ② 出厂轴位 ⊕ 偏移，夹回轴位域 [0,1]。 */
export function growthAxes(factoryAxes: readonly number[], creeds: readonly CreedGrowth[], params: GrowthParams = loadGrowthParams()): readonly number[] {
  if (!Array.isArray(factoryAxes) || factoryAxes.length !== GROWTH_AXIS_IDS.length) throw new Error(`growthAxes: 出厂轴位须为 ${GROWTH_AXIS_IDS.length} 维，实得 ${Array.isArray(factoryAxes) ? factoryAxes.length : String(factoryAxes)}`);
  if (factoryAxes.some((x) => !Number.isFinite(x))) throw new Error('growthAxes: 出厂轴位必须是有限数');
  const offset = growthOffsetOf(creeds, params);
  return factoryAxes.map((x, index) => clamp(x + (offset[index] ?? 0), 0, 1));
}
/** 注入点：10 轴位 → 29 参数。**只允许接到既有 preset 公式**，本件不代算参数。 */
export type PresetFn = (axes: readonly number[]) => Readonly<Record<string, PresetValue>>;
/** 默认 preset 调用＝既有 `presetOf`＋`applyGain`：轴位 `.5` 分侧，增益＝`2t−1`＝朝该极的“无极”量（参数全由 preset-gen 算）。 */
export function presetFromAxes(axes: readonly number[]): Readonly<Record<string, PresetValue>> {
  if (!Array.isArray(axes) || axes.length !== GROWTH_AXIS_IDS.length) throw new Error(`presetFromAxes: 轴位须为 ${GROWTH_AXIS_IDS.length} 维`);
  const bits = axes.map((t): Pole => (t >= 0.5 ? 'R' : 'L'));
  const gains: Record<string, number> = {};
  GROWTH_AXIS_IDS.forEach((axis, index) => { gains[axis] = 2 * (axes[index] ?? 0.5) - 1; });
  return applyGain(presetOf(bits).values, gains, bits);
}
/** ③ 实际底色：调既有 preset 公式得整套参数（派生、不落盘、不改基础值）。 */
export function growthBase(factoryAxes: readonly number[], creeds: readonly CreedGrowth[], presetFn: PresetFn = presetFromAxes, params: GrowthParams = loadGrowthParams()): Readonly<Record<string, PresetValue>> {
  if (typeof presetFn !== 'function') throw new Error('growthBase: 缺 preset 公式（参数不代拟）');
  const values = presetFn(growthAxes(factoryAxes, creeds, params));
  if (typeof values !== 'object' || values === null || Array.isArray(values)) throw new Error('growthBase: preset 公式必须返回参数表');
  const keys = Object.keys(values);
  if (keys.length === 0) throw new Error('growthBase: preset 公式返回空参数表');
  for (const key of keys) {
    const value = values[key];
    if (typeof value === 'number' ? !Number.isFinite(value) : !(typeof value === 'string' && value !== '')) throw new Error(`growthBase: 参数「${key}」不是有限数或档名：${String(value)}`);
  }
  return { ...values };
}
/** 有效基线（§8.4 第三层）：实际底色 ⊕ 状态滤镜偏移。**纯派生**：不改入参、不改前两层、只报账。 */
export interface EffectiveBaseline {
  readonly baseline: Readonly<Record<string, PresetValue>>;
  readonly applied: readonly string[]; readonly unaddressed: readonly string[];
  readonly derived: true; readonly notStored: true;
}
export function effectiveBaseline(growthParams: Readonly<Record<string, PresetValue>>, tension: number): EffectiveBaseline {
  if (typeof growthParams !== 'object' || growthParams === null || Array.isArray(growthParams)) throw new Error('effectiveBaseline: 实际底色必须是参数表');
  const offset = creedFilter(tension); // B8：张力 ∈ [0,1] 由它校验（本件不重写阈值）
  const baseline: Record<string, PresetValue> = { ...growthParams }, applied: string[] = [], unaddressed: string[] = [];
  for (const key of Object.keys(offset) as Array<keyof typeof offset>) {
    const current = growthParams[key];
    if (typeof current !== 'number' || !Number.isFinite(current)) { unaddressed.push(key); continue; } // 无此维 ⇒ 报到、不造 id
    baseline[key] = current + offset[key]; applied.push(key);
  }
  return { baseline, applied, unaddressed, derived: true, notStored: true };
}
