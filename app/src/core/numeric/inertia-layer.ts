/**
 * core/numeric/inertia-layer.ts —— `g(d)` **全层通用**：分层的是 β，不是机制
 * 出处：`派生量与动力学` **L586–L597**（§7.2 位移刚度系统级、情绪层也用）：**L591**「所以:**`g(d)` 是全层通用的。**」、
 *       **L595**「| 情绪 | **用** | "小事推得动,大情绪很难再推高"——这是对的 |」；**L607**「## 7.3 分层的是参数 `β`,不是机制」、
 *       **L610** 式 `g(d) = 1 / (1 + β·d)`、**L614–L617** 表（情绪 β 小／感情 β 大）。
 * 改前实测（`_tmp/partial-5/pre-measure.txt`）：机制 1 份、`dynamics.ts` 外调用点 0、无「层」入口；第 2 步（情绪层）给入参仍 `undetermined`。
 * ⚠️ **不新增任何数值**：β／k／速率一律由调用方给，缺 ⇒ `undetermined`（不补 1、不补默认值）。
 */
import { softConstraint } from './dynamics.js';
import { undetermined, undeterminedBecause, resolved } from './undetermined.js';
import type { Resolved } from '../../types/numeric.js';

export type InertiaLayer = 'emotion' | 'affection';
export const INERTIA_LAYERS: readonly InertiaLayer[] = ['emotion', 'affection'];
/** 层 → 该层**既有**的 β／速率未定 id（分层的是参数，机制只有一份；L607/L614–L617）。 */
export const LAYER_BETA_ID: Readonly<Record<InertiaLayer, string>> = { emotion: 'inertia.beta_emo', affection: 'inertia.beta_aff' };
export const LAYER_RATE_ID: Readonly<Record<InertiaLayer, string>> = { emotion: 'emo.decay_rate', affection: 'aff.regression_coefficient' };

/** 一层一步：`s·k·g(d) − d·r`（L723–L725）；五项全由调用方给。 */
export interface LayerStepInputs {
  readonly s: number; readonly d: number;
  readonly beta: number | null | undefined; readonly gain: number | null | undefined; readonly rate: number | null | undefined;
}

const num = (v: number | null | undefined): v is number => typeof v === 'number' && Number.isFinite(v);
/** 层名守卫：不认识的层必须**真报错**（不静默当成某一层）。 */
export const isInertiaLayer = (v: unknown): v is InertiaLayer => INERTIA_LAYERS.includes(v as InertiaLayer);

/** 一步的**中间量**（写回合对象用；与 `delta` 出自同一份算式，不另算一份）。 */
export interface LayerStepDetail {
  /** 原始推动量 `s×k`（未乘 `g`）。 */ readonly rawPush: number;
  /** `g(d) = 1/(1+β·d)`。 */ readonly g: number;
  /** **惯性推动量** `s×k×g(d)`（`dynamics.ts:inertiaPush` 同式的那个量）。 */ readonly push: number;
  /** 回归/衰减扣减 `d×r`。 */ readonly decay: number;
  /** 一步增量 `s×k×g(d) − d×r`（＝旧 `layerContinuousStep` 的返回值）。 */ readonly delta: number;
}

/** **同一机制、按层取 β**：两层共用 `softConstraint` 这一份实现，只有 β／速率的 id 分层。
 *  中间量只在这里算一次；`layerContinuousStep` 取其中 `delta`。 */
export function layerContinuousStepDetail(layer: InertiaLayer, inputs: LayerStepInputs): Resolved<LayerStepDetail> {
  if (!isInertiaLayer(layer)) {
    throw new Error(`未知层「${String(layer)}」：g(d) 只在 ${INERTIA_LAYERS.join('／')} 两层通用（派生量与动力学 L586–L597）`);
  }
  if (!num(inputs.beta)) return undetermined<LayerStepDetail>(LAYER_BETA_ID[layer]);
  if (!num(inputs.rate)) return undetermined<LayerStepDetail>(LAYER_RATE_ID[layer]);
  // 推动增益 k（`inertia.push_gain_k`）是**在册值**、不在未定输入登记表 ⇒ 用 `undeterminedBecause` 带原因返回（不补 1）。
  if (!num(inputs.gain)) return undeterminedBecause<LayerStepDetail>('推动增益 k 未提供(inertia.push_gain_k；取值由调用方给，本函数不补 1)');
  const g = softConstraint(inputs.d, inputs.beta);
  const rawPush = inputs.s * inputs.gain;
  const push = rawPush * g;
  const decay = inputs.d * inputs.rate;
  return resolved({ rawPush, g, push, decay, delta: push - decay });
}

/** 旧入口：一行增量（取自 `layerContinuousStepDetail`，算式与改前逐字相同）。 */
export function layerContinuousStep(layer: InertiaLayer, inputs: LayerStepInputs): Resolved<number> {
  const detail = layerContinuousStepDetail(layer, inputs);
  return detail.status === 'resolved' ? resolved(detail.value.delta) : detail;
}

/**
 * 一层**多维**：逐维一次 `layerContinuousStep`，步状态取「任一无定 ⇒ 整步无定」
 * （与第 5 步同一语义：`eight-steps.ts` 第 5 步是 `findings` 非空就 `undeterminedBecause`）。
 * ⚠️ 缺项的维**不照算**、也不补数：整步返回 `undetermined`，原因里逐维具名。
 */
export function layerContinuousBatch(
  layer: InertiaLayer,
  perDimension: Readonly<Record<string, LayerStepInputs>>,
): Resolved<{ readonly continuous: Record<string, Resolved<number>> }> {
  const continuous: Record<string, Resolved<number>> = {};
  const findings: string[] = [];
  for (const [dimension, input] of Object.entries(perDimension)) {
    const outcome = layerContinuousStep(layer, input);
    continuous[dimension] = outcome;
    if (outcome.status !== 'resolved') findings.push(`${dimension}:${String(outcome.reason ?? '未定')}`);
  }
  if (Object.keys(perDimension).length === 0) return undeterminedBecause('一个维度都没有给(不按空集充当已算)');
  if (findings.length > 0) return undeterminedBecause(`${layer} 层有维度未定 ⇒ 整步不照算:${findings.join('; ')}`);
  return resolved({ continuous });
}

/** 一份「层接线」声明：哪些层真有 `g(d)` 调用点 ＋ 机制几份。 */
export interface InertiaLayerDecl { readonly layers: readonly string[]; readonly mechanisms: number; }

/** 判据：两层都要有 ＋ 机制只有一份（L586–L597／L607/L614–L617）；违例逐条具名。 */
export function inertiaLayerViolations(decl: InertiaLayerDecl): readonly string[] {
  const violations: string[] = [];
  for (const layer of INERTIA_LAYERS) {
    if (!decl.layers.includes(layer)) violations.push(`层「${layer}」未见 g(d) 调用点（L593–L595 两层都用）`);
  }
  if (decl.mechanisms !== 1) {
    violations.push(`g(d) 机制必须只有一份，实得 ${String(decl.mechanisms)} 份（L607／L614–L617：分层的是 β，不是机制）`);
  }
  return violations;
}

/** 不合 ⇒ 抛（首条违例作消息）。 */
export function assertInertiaLayers(decl: InertiaLayerDecl): void {
  const [first] = inertiaLayerViolations(decl);
  if (first !== undefined) throw new Error(`层接线不合：${first}`);
}
