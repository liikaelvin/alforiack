/**
 * core/memory/initial-activation.ts —— **初始激活值算子（PO-20）**
 *
 * ## 所有者口径（2026-10-16，逐字照抄派单）
 * 「上游冲突取「**三者取最小**」；`τ`／`s`／`A_min`／`span` **团队区间**」。
 *
 * ## 上游冲突的取法
 * - `记忆系统.md:508`「Step 3  写入记忆库（**初始激活值由情感强度决定**）」＝**单驱动**（甲说）；
 * - `参数清单.md:285`（#61）「**编码权重** ｜ **三者取最小值**——是\"都要满足\",不是可互补的分数 ｜ 框架 ｜ ✅」＝**取最小**（乙说）。
 * ⇒ 所有者裁**取乙说**：`编码权重 = min( 情感强度/10 , 重要性 , cache_attention )`；甲说的「由情感强度决定」由**第一项**承载，
 *   但**不得**写成只有情感强度（会在下面的判据里被 NC 打成红）。
 *
 * ## 参数映射（团队区间，出处 `app/data/approved-values-memory.json`）
 * `A₀ = A_min + span · 编码权重`（式子出处 `app/reports/spec-a1-rest.md` §1.6）；`A_min`／`span` 的**区间与点**由批准文件给。
 * - `A_min ∈ [0, 2]`（点 0.5）：下界 0 ＝「非负下沿」，上界 2 ＝**团队构造（无文档依据）**；
 * - `span ∈ [4, 12]`（点 8）：**团队构造（无文档依据）**；
 * - 联合锚点：对**区间内任一**组合，`A₀(情感强度=8, 重要性=1, cache_attention=1) = A_min + span×0.8 ≥ 0 + 4×0.8 = 3.2 > τ_high = 3`
 *   ⇒ 挂起项「`A₀(8) ≥ τ`」（`app/reports/impl-a1-rest.md` §6 第 2 条）在本区间上**成立**（判据见自检件）。
 *
 * ⚠️ 三个团队区间的**上界无文档依据**（资产只有机制/方向）⇒ 已逐条登记，**由所有者/核验方裁**；本文件不称有据。
 */

import { inTeamRange } from '../numeric/mem-approved.js';
import type { RangedNumber, TeamRange } from '../numeric/mem-approved.js';

/** `记忆系统.md:210`「**情感强度** ｜ 0–10」⇒ 归一到 [0,1] 的除数。 */
export const EMOTION_STRENGTH_SCALE = 10;

/** 团队区间（`app/data/approved-values-memory.json` 的同名项；本文件只作**检查**用，不另立数值）。 */
export const A_MIN_TEAM_RANGE: TeamRange = { low: 0, high: 2 };
export const SPAN_TEAM_RANGE: TeamRange = { low: 4, high: 12 };
export const TAU_TEAM_RANGE: TeamRange = { low: 1, high: 3 };
export const NOISE_S_TEAM_RANGE: TeamRange = { low: 0.5, high: 2 };

/** 三输入（`记忆系统.md:508–510` 的「情感强度／重要性／cache_attention」三行）。 */
export interface EncodingInputs {
  /** 情感强度（`记忆系统.md:210`：0–10）。 */
  readonly emotionStrength: number;
  /** 重要性 `appr_importance`（`记忆系统.md:211`「对关系有多重」；归一化后 ∈ [0,1]）。 */
  readonly importance: number;
  /** `cache_attention`（`记忆系统.md:507`「她此刻在意什么」；归一化后 ∈ [0,1]）。 */
  readonly cacheAttention: number;
}

/**
 * **编码权重**＝三者取最小（`参数清单.md:285` #61）。
 * 三输入各自**先归一到 [0,1]**（情感强度 /10；重要性、cache_attention 需已在 [0,1]）。
 * 越界（情感强度 ∉ [0,10]、另两项 ∉ [0,1]、非有限数）⇒ **抛错**（不夹、不默认）。
 */
export function encodingWeight(inputs: EncodingInputs): number {
  const { emotionStrength, importance, cacheAttention } = inputs;
  if (!inTeamRange(emotionStrength, { low: 0, high: EMOTION_STRENGTH_SCALE })) {
    throw new Error(`情感强度必须在 0–10（记忆系统.md:210），收到 ${String(emotionStrength)}`);
  }
  if (!inTeamRange(importance, { low: 0, high: 1 })) {
    throw new Error(`重要性必须已在 [0,1]（记忆系统.md:211 的 appr_importance），收到 ${String(importance)}`);
  }
  if (!inTeamRange(cacheAttention, { low: 0, high: 1 })) {
    throw new Error(`cache_attention 必须已在 [0,1]（记忆系统.md:507），收到 ${String(cacheAttention)}`);
  }
  return Math.min(emotionStrength / EMOTION_STRENGTH_SCALE, importance, cacheAttention);
}

/** 归一化后的**三者**（供留档／独立复算；**不是**编码权重本身）。 */
export interface NormalizedTriple {
  readonly emotionStrengthNormalized: number;
  readonly importance: number;
  readonly cacheAttention: number;
}

/** 三输入的归一化（`编码权重 = min(三者)` 的输入侧；与 `encodingWeight` 同口径、分开可查）。 */
export function normalizedTriple(inputs: EncodingInputs): NormalizedTriple {
  encodingWeight(inputs); // 复用同一套越界拒收（不重复写第二份校验）
  return {
    emotionStrengthNormalized: inputs.emotionStrength / EMOTION_STRENGTH_SCALE,
    importance: inputs.importance,
    cacheAttention: inputs.cacheAttention,
  };
}

/** 初始激活值的读数（含 `A_min`／`span` 的用量与出处 id，便于留档）。 */
export interface InitialActivationReading {
  readonly aMin: number;
  readonly span: number;
  readonly encodingWeight: number;
  readonly activation: number;
  readonly source: string;
}

/** 初始激活值算子的出处（`app/data/approved-values-memory.json`）。 */
export const INITIAL_ACTIVATION_SOURCE = 'mem.initial_activation.A_min / mem.initial_activation.span（PO-20，所有者 2026-10-16）';

/**
 * `A₀ = A_min + span · 编码权重`。
 * `A_min`／`span` **由调用方传入**（缺省点值见批准文件；本函数不自己取批准文件、不填硬编码默认值）；
 * 越出**团队区间** ⇒ **抛错**（区间＝所有者批的团队区间，越界即越权）。
 */
export function initialActivation(
  inputs: EncodingInputs,
  params: { readonly aMin: number | null | undefined; readonly span: number | null | undefined },
): InitialActivationReading {
  const { aMin, span } = params;
  if (typeof aMin !== 'number' || !Number.isFinite(aMin)) {
    throw new Error(`A_min 必须显式传入（团队区间见批准文件 mem.initial_activation.A_min），收到 ${String(aMin)}`);
  }
  if (!inTeamRange(aMin, A_MIN_TEAM_RANGE)) {
    throw new Error(`A_min 越出团队区间 [${String(A_MIN_TEAM_RANGE.low)}, ${String(A_MIN_TEAM_RANGE.high)}]，收到 ${String(aMin)}`);
  }
  if (typeof span !== 'number' || !Number.isFinite(span)) {
    throw new Error(`span 必须显式传入（团队区间见批准文件 mem.initial_activation.span），收到 ${String(span)}`);
  }
  if (!inTeamRange(span, SPAN_TEAM_RANGE)) {
    throw new Error(`span 越出团队区间 [${String(SPAN_TEAM_RANGE.low)}, ${String(SPAN_TEAM_RANGE.high)}]，收到 ${String(span)}`);
  }
  const weight = encodingWeight(inputs);
  return { aMin, span, encodingWeight: weight, activation: aMin + span * weight, source: INITIAL_ACTIVATION_SOURCE };
}

/** 一条团队区间的越界读数（`ok=false` ⇒ 越界；`message` 为抛错将用的说明）。 */
export interface RangeViolation {
  readonly id: string;
  readonly value: number;
  readonly range: TeamRange;
  readonly ok: boolean;
  readonly message: string;
}

/** `τ`／`s` 的团队区间检查（**只拒收**，不改写；`retrievalProbability` 的接线由调用方按需调）。 */
export function checkRetrievalRanges(tau: number, noiseS: number): readonly RangeViolation[] {
  const rows: RangeViolation[] = [
    {
      id: 'mem.retrieval_threshold_tau',
      value: tau,
      range: TAU_TEAM_RANGE,
      ok: inTeamRange(tau, TAU_TEAM_RANGE),
      message: `τ 越出团队区间 [${String(TAU_TEAM_RANGE.low)}, ${String(TAU_TEAM_RANGE.high)}]`,
    },
    {
      id: 'mem.retrieval_noise_s',
      value: noiseS,
      range: NOISE_S_TEAM_RANGE,
      ok: inTeamRange(noiseS, NOISE_S_TEAM_RANGE),
      message: `s 越出团队区间 [${String(NOISE_S_TEAM_RANGE.low)}, ${String(NOISE_S_TEAM_RANGE.high)}]`,
    },
  ];
  return rows;
}

/** 把 `checkRetrievalRanges` 的越界项变成**抛错**（`τ`／`s` 都要在团队区间内）。 */
export function requireRetrievalRanges(tau: number, noiseS: number): void {
  const bad = checkRetrievalRanges(tau, noiseS).filter((row) => !row.ok);
  if (bad.length > 0) {
    throw new Error(`检索参数越出团队区间：${bad.map((row) => `${row.message}，收到 ${String(row.value)}`).join('；')}`);
  }
}

/** 团队区间的可读文本（供报告与自检打印，**不参与计算**）。 */
export function describeTeamRange(id: string, range: TeamRange): string {
  return `${id} ∈ [${String(range.low)}, ${String(range.high)}]`;
}

/** 一条已定项的读法（`RangedNumber` 的区间与点）——用于把批准文件的值传进本模块（**不做默认兜底**）。 */
export function pointOf(ranged: RangedNumber): number {
  return ranged.point;
}
