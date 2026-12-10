/**
 * core/emotion9.ts —— **情绪九维**（八个持续维 ＋ 一个瞬时惊讶）
 *
 * 出处（所有者定稿，run「H177 · 评价层改七数·情绪九维」）：
 * - 「惊讶改成瞬间状态：存在一轮，不拉动，瞬时变化。」
 * - 「改成 9 维。」
 *
 * ## 九维从哪来（与十维的差别，逐条可核）
 * 九维＝`core/numeric/approved-config.ts:EMOTION_DIMENSIONS`（v4 已去「期待」维）；本件九个 id **逐字照用**
 * （`emo_surprise` 保留为**瞬时维**）。
 * 〔H179 v4〕`approved-config.ts`／`parameters.json` 的「期待」维已随所有者定稿摘除；迁移说明见
 * `team/spec-emotion-v4.md` §6。
 *
 * ## 两条硬口径
 * 1. **拉动**：五个推动维按 `state += d × coeff` 更新并 clamp 0–1（〔H192〕接纳不再拉动，改由 `acceptanceOf` 算）；`coeff` **由调用方给**（本件不自定系数）。
 * 2. **瞬时**：`surprise` 只写当轮字段 `instantSurprise`，**不进累积状态、不进 `pushes`、不进价性分组**；
 *    轮末 `clearInstant` 清空 ⇒ 「存在一轮」。
 */

import type { AppraisalDelta, AppraisalDeltaDim } from './appraisal-delta.js';

/** 九维 id（顺序即所有者口径的顺序；`emo_surprise` 是瞬时维）。 */
export const EMOTION9 = [
  'emo_joy',
  'emo_sadness',
  'emo_acceptance',
  'emo_disgust',
  'emo_fear',
  'emo_anger',
  'emo_surprise',
  'emo_approach',
  'emo_distance',
] as const;
export type Emotion9Dim = (typeof EMOTION9)[number];

/** 瞬时维（只存在一轮；不累积）。 */
export const INSTANT_DIM = 'emo_surprise' satisfies Emotion9Dim;
/** 持续维（八个；累积、可衰减回基线）。 */
export type Emotion9Persistent = Exclude<Emotion9Dim, typeof INSTANT_DIM>;
export const EMOTION9_PERSISTENT: readonly Emotion9Persistent[] = EMOTION9.filter(
  (dim): dim is Emotion9Persistent => dim !== INSTANT_DIM,
);

/** 情绪维的闭区间（`app/data/parameters.json` 各 `emo_*` 的文档范围 0–1）。 */
export const LEVEL_RANGE: readonly [number, number] = [0, 1];

/**
 * 评价推动维 → 情绪维的配对表（一一对应；`surprise` **不在此表**：它不拉动）。
 * 〔H192〕`d_acceptance → emo_acceptance` **已摘除**：接纳不是句子拉动维，是**关系向度**
 * （设计 `变量定义.md:463` 第五对「感情状态＋当前情绪→关系冲动」）⇒ 改由 `acceptanceOf` 算，
 * `emo_acceptance` 仍是九维之一，但**不再由句子推动**。
 */
export const PULL_PAIRS: readonly (readonly [AppraisalDeltaDim, Emotion9Persistent])[] = [
  ['d_joy', 'emo_joy'],
  ['d_sadness', 'emo_sadness'],
  ['d_disgust', 'emo_disgust'],
  ['d_fear', 'emo_fear'],
  ['d_anger', 'emo_anger'],
];
/** 评价推动维 → 情绪维。 */
export const PULL_MAP: Readonly<Record<AppraisalDeltaDim, Emotion9Persistent>> = Object.freeze(
  Object.fromEntries(PULL_PAIRS) as Record<AppraisalDeltaDim, Emotion9Persistent>,
);
export type PulledDim = (typeof PULL_PAIRS)[number][1];
/** 五个拉动维 id（顺序照 `PULL_PAIRS`）。〔H192〕原六维去掉 `emo_acceptance`（改关系向度）。 */
export const PULLED: readonly PulledDim[] = PULL_PAIRS.map(([, dim]) => dim);

/** 八个持续维的水平（0–1）。 */
export type Emotion9Levels = Readonly<Record<Emotion9Persistent, number>>;

/** 一轮的情绪状态：累积水平 ＋ **当轮**瞬时惊讶。 */
export interface Emotion9State {
  readonly levels: Emotion9Levels;
  /** 瞬时惊讶 0…1；`null` ＝ 判不了或已清理（**不按 0 顶**）。 */
  readonly instantSurprise: number | null;
}

/** 每维拉动系数（**由调用方给**：本件不设默认值、不设门槛）。〔H192〕只覆盖五个拉动维。 */
export type Emotion9Coeffs = Readonly<Record<PulledDim, number>>;

// ── 〔H192〕**接纳＝关系向度**（不是句子拉动维）──────────────────────────────────────
/**
 * 接纳系数（**团队保底·待所有者裁**）：`acceptance = 0.5·aff_intimacy + 0.3·aff_trust + 0.2·(emo_joy − emo_anger)`
 * 依据设计 `变量定义.md:463`「第五对：感情状态＋当前情绪→关系冲动」——"此刻愿不愿不设防"取决于感情，
 * 不取决于他刚说哪句。系数是团队保底值：**要改就只改这一处**（所有者裁定前不外散）。
 */
export const ACCEPTANCE_COEFFS = Object.freeze({
  /** 感情·亲密感（`aff_intimacy`，−1…1）权重。 */
  intimacy: 0.5,
  /** 感情·信任（`aff_trust`，−1…1）权重。 */
  trust: 0.3,
  /** 当前情绪·喜悦（`emo_joy`，0…1）权重（与愤怒成对：喜悦加分、愤怒减分）。 */
  joy: 0.2,
  /** 当前情绪·愤怒（`emo_anger`，0…1）扣分权重（取负）。 */
  anger: -0.2,
});

/** `acceptanceOf` 的取值面：感情层既有键＋当前情绪两键（**缺键 ⇒ 抛错点名，不按 0 顶**）。 */
export interface AcceptanceInputs {
  readonly affection: Readonly<Record<string, number>>;
  readonly levels: Readonly<Record<string, number>>;
}

function needFinite(source: Readonly<Record<string, number>>, where: string, key: string): number {
  const value = source[key];
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(`${where}缺键或值非有限数：「${key}」=${JSON.stringify(value) ?? 'undefined'}（不按 0 顶）`);
  }
  return value;
}

/**
 * **接纳（关系向度）**＝`clamp01(0.5·aff_intimacy + 0.3·aff_trust + 0.2·(emo_joy − emo_anger))`。
 *
 * - `affection` **取感情层既有键**（`aff_intimacy`／`aff_trust`；区间 −1…1）；
 * - `levels` **取当前情绪**（`emo_joy`／`emo_anger`；0…1）；
 * - **缺键 ⇒ 抛错点名**（不按 0 顶：缺一份感情就等于没判，不是「零接纳」）；
 * - 值域：两个 clamp 端 ⇒ 结果必在 [0,1]；给定情绪时对 `aff_intimacy`／`aff_trust` **单调不减**，
 *   对 `emo_anger` **单调不增**（clamp01 保序）。
 */
export function acceptanceOf({ affection, levels }: AcceptanceInputs): number {
  const intimacy = needFinite(affection, '接纳·感情层', 'aff_intimacy');
  const trust = needFinite(affection, '接纳·感情层', 'aff_trust');
  const joy = needFinite(levels, '接纳·当前情绪', 'emo_joy');
  const anger = needFinite(levels, '接纳·当前情绪', 'emo_anger');
  const c = ACCEPTANCE_COEFFS;
  return clamp(c.intimacy * intimacy + c.trust * trust + c.joy * joy + c.anger * anger, LEVEL_RANGE);
}

/**
 * 趋近／疏离系数（**团队保底·待所有者裁**）——与 `ACCEPTANCE_COEFFS` 同族：
 * 依据设计 `变量定义.md:454–472`「第五对：感情状态＋当前情绪→关系冲动」，
 * 且 `:343` 明确「`emo_approach = 0.8` 且 `emo_distance = 0.6` ← 合法，对应"想靠近又不敢"」
 * ⇒ **两者各自独立，不是互补（不做 1 − x）**。
 *
 * 趋近＝想靠近的冲动：亲近感驱动，喜悦加分，依恋焦虑高时也想靠近（求安抚）。
 * 疏离＝想退开的倾向：愤怒与厌恶驱动，恐惧（回避向）加分，亲近感低时自然更高。
 */
export const APPROACH_COEFFS = Object.freeze({
  intimacy: 0.5,
  joy: 0.3,
  attachAnx: 0.2,
});
export const DISTANCE_COEFFS = Object.freeze({
  anger: 0.4,
  disgust: 0.35,
  fear: 0.15,
  intimacy: -0.1,
});

/** `approachOf`／`distanceOf` 的取值面（缺键 ⇒ 抛错点名，不按 0 顶）。 */
export interface RelationImpulseInputs {
  readonly affection: Readonly<Record<string, number>>;
  readonly levels: Readonly<Record<string, number>>;
}

/** **趋近** `emo_approach`——此刻想靠近的冲动（0…1）。 */
export function approachOf({ affection, levels }: RelationImpulseInputs): number {
  const intimacy = needFinite(affection, '趋近·感情层', 'aff_intimacy');
  const anxiety = needFinite(affection, '趋近·感情层', 'aff_attach_anx');
  const joy = needFinite(levels, '趋近·当前情绪', 'emo_joy');
  const c = APPROACH_COEFFS;
  return clamp(c.intimacy * intimacy + c.joy * joy + c.attachAnx * anxiety, LEVEL_RANGE);
}

/** **疏离** `emo_distance`——此刻想退开的倾向（0…1）。与趋近**独立**，可同时高。 */
export function distanceOf({ affection, levels }: RelationImpulseInputs): number {
  const intimacy = needFinite(affection, '疏离·感情层', 'aff_intimacy');
  const anger = needFinite(levels, '疏离·当前情绪', 'emo_anger');
  const disgust = needFinite(levels, '疏离·当前情绪', 'emo_disgust');
  const fear = needFinite(levels, '疏离·当前情绪', 'emo_fear');
  const c = DISTANCE_COEFFS;
  return clamp(c.anger * anger + c.disgust * disgust + c.fear * fear + c.intimacy * intimacy, LEVEL_RANGE);
}

/** 形状对齐 `core/turn-context.ts` 的 `pushes`／`headrooms`（`Record<string, number>`）。 */
export type Emotion9Vector = Readonly<Record<string, number>>;

function clamp(value: number, [low, high]: readonly [number, number]): number {
  return Math.min(high, Math.max(low, value));
}

/** 建一份水平（只交给定值，不补默认：缺维由类型挡在编译期）。 */
export function levelsOf(values: Record<Emotion9Persistent, number>): Emotion9Levels {
  for (const dim of EMOTION9_PERSISTENT) {
    const value = values[dim];
    if (typeof value !== 'number' || !Number.isFinite(value)) throw new Error(`情绪维「${dim}」不是有限数：${JSON.stringify(value) ?? 'undefined'}`);
    const [low, high] = LEVEL_RANGE;
    if (value < low || value > high) throw new Error(`情绪维「${dim}」越界：${value}（允许 ${low}–${high}）`);
  }
  return Object.freeze({ ...values });
}

/**
 * **一步拉动**：五个推动维 `levels += d × coeff` 并 clamp 0–1；
 * 惊讶**只写当轮字段**（`null` ⇒ 当轮记为判不了），**累积水平里没有它**。
 */
export function applyDelta(state: Emotion9State, delta: AppraisalDelta, coeffs: Emotion9Coeffs): Emotion9State {
  const next: Record<string, number> = { ...state.levels };
  for (const [key, dim] of PULL_PAIRS) {
    const coeff = coeffs[dim];
    if (typeof coeff !== 'number' || !Number.isFinite(coeff)) throw new Error(`拉动系数「${dim}」不是有限数：${JSON.stringify(coeff) ?? 'undefined'}（本件不自定系数）`);
    next[dim] = clamp((next[dim] as number) + (delta[key] as number) * coeff, LEVEL_RANGE);
  }
  const surprise = delta.surprise === null ? null : clamp(delta.surprise, SURPRISE_RANGE);
  return Object.freeze({ levels: Object.freeze(next) as Emotion9Levels, instantSurprise: surprise });
}

/** 瞬时惊讶闭区间 0…1（**不带好坏**：只有量）。 */
const SURPRISE_RANGE: readonly [number, number] = [0, 1];

/** **轮末**：清空瞬时惊讶（「存在一轮」——下一轮不残留）。累积水平一字不动。 */
export function clearInstant(state: Emotion9State): Emotion9State {
  return Object.freeze({ levels: state.levels, instantSurprise: null });
}

/**
 * **唤醒 `emo_arousal = max(恐惧, 怒, 惊讶)`**（2026-11-10 所有者修正原「max(九维)」）：
 * - **只取高激活子集**：恐惧／愤怒／当轮惊讶。理由：`接纳`／`趋近`／`疏离` 高**不代表被激活**
 *   （安静地接纳一件事 ⇒ 不该判成高唤醒 ⇒ 不该让句子变短、心跳加快、抢注意力）；
 * - 与设计文件给的负载次序一致：`恐惧 ＞ 愤怒/惊讶 ＞ 期待 ＞ 喜悦/厌恶 ＞ 悲伤 ＞ 接纳` ——
 *   取该次序的前三名做 max，其余各维不参与；
 * - 惊讶用**当轮**值（`instantSurprise !== null` 时计入；`null`＝判不了，**不按 0 顶**）；
 * - 各维已 clamp 0–1 ⇒ 结果自动落在 [0,1]；退休的 `vad.arousal_loads` 算式不再被调用。
 */
export const AROUSAL_DIMENSIONS: readonly string[] = ['emo_fear', 'emo_anger'];

export function arousalOf(state: Emotion9State): number {
  const values = AROUSAL_DIMENSIONS.map((dim) => state.levels[dim as keyof typeof state.levels] as number);
  if (state.instantSurprise !== null) values.push(state.instantSurprise);
  return Math.max(...values);
}

/** 本轮**推动量**（`d × coeff`）：形状对齐 `turn-context.ts` 的 `pushes`。
 *  **惊讶不在此列**（瞬时维不拉动 ⇒ 不进 pushes），这一点由本函数的结构与本件单测的负控制共同守住。 */
export function pushesOf(delta: AppraisalDelta, coeffs: Emotion9Coeffs): Emotion9Vector {
  const out: Record<string, number> = {};
  for (const [key, dim] of PULL_PAIRS) {
    const coeff = coeffs[dim];
    if (typeof coeff !== 'number' || !Number.isFinite(coeff)) throw new Error(`拉动系数「${dim}」不是有限数：${JSON.stringify(coeff) ?? 'undefined'}（本件不自定系数）`);
    out[dim] = (delta[key] as number) * coeff;
  }
  return Object.freeze(out);
}

/**
 * 本轮**剩余余量**（形状对齐 `turn-context.ts` 的 `headrooms`；**只给八持续维，不给瞬时维**）。
 *
 * ⚠️ **口径未定（如实登记）**：`headroom_d` 的定义在仓内**无出处**
 * （`core/numeric/push-capture.ts:7,21-22,45-46` 与 `core/numeric/emotion-round.ts:14` 都写「由调用方给」）。
 * 本件只提供一种**自洽的**口径供冲击判据试用 —— **朝背离基线那一侧到边界的余量**：
 * `v ≥ baseline ⇒ 1 − v`（到上界余量）；`v < baseline ⇒ v`（到下界余量）。
 * 该口径**不是**已批准口径，调用方若要别的口径，应替换本函数而不是在此叠加默认值。
 */
export function headroomsOf(state: Emotion9State, baseline: Emotion9Levels): Emotion9Vector {
  const out: Record<string, number> = {};
  for (const dim of EMOTION9_PERSISTENT) {
    const value = state.levels[dim];
    out[dim] = value >= baseline[dim] ? clamp(1 - value, LEVEL_RANGE) : clamp(value, LEVEL_RANGE);
  }
  return Object.freeze(out);
}
