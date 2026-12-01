/**
 * core/expression-derivation.ts —— **表达六维的派生出口**（管道 11：上游 → 六维）
 *
 * 出处（原样句 · 位点逐字）：`变量定义.md` L545「表达层是**出口**:前四层算出来的东西,最后都要经过它变成一句话。」；
 * L594「表达层的「向输出要求什么」属于**第一类(给模型的指导)**」（⇒ 句子的执行者是模型，不是本文件）；
 * 驱动方向：L615–621（句长）/L649–654（动作密度）/L680–686（比喻温度）/L714–722（自我暴露）/L761–766（主动）；
 * 称呼三路：L774–782「1. aff_attach_anx 超阈值 → 防御式 / 2. aff_attach_avo 低于阈值 且 情绪强度高 → 直呼 / 3. 否则 → 默认」；
 * 合成式：`app/reports/spec-expression-derivation.md` §3「raw_D = base_D + Σ_k s_{D,k}·w_{D,k}·drive_k；D = clip(raw_D, lo, hi)」。
 * §2 第 3 条「下压类优先于上抬类」：本文件**按分项加减叠加**（§3 总口径「各驱动项同向叠加」），不另立优先序。
 *
 * ⚠️ **w_{D,k}（幅度）＝B 类未载**（同件 §3.2）⇒ 本文件**不填一个实值系数**：
 *   调用方给就用调用方的；`weights` 缺省（`null`）⇒ 用**等分权重** `1/|驱动集|`（**团队构造·可调**，非批准值；见
 *   `EXPRESSION_EQUAL_SHARE_WEIGHTS` 的构造式），并把这件事登记进 `gaps`。等分不是新数：分母是结构量（驱动个数），
 *   构造式与 `app/data/eval-emo-coefficients.json` `_meta.derivation.weights`「W[d,f]=1/|G_d|」同一把尺子。
 * ⚠️ 条件项未落（形状未载）：自我暴露的「悲伤×回避」「落点E」、主动的「落点E／风暴」（同件 §4 第 4 行）。
 */

import { EMOTION_DIMENSIONS } from './numeric/approved-config.js';
import type { AddressFormChoice, ExpressionProfile } from '../types/expression.js';

/** 五标量的驱动**方向**（`变量定义` 驱动表；只有方向，无幅度）：`[维名, [[上游键, ±1], …]]`。 */
export const EXPRESSION_DRIVE_SIGNS: readonly (readonly [string, readonly (readonly [string, 1 | -1])[]])[] = [
  ['句长', [['emo_arousal', -1], ['emo_joy', 1], ['emo_sadness', -1], ['emo_anger', -1], ['aff_attach_avo', -1], ['exp_self_disclosure', 1], ['perception_landing_e', -1]]],
  ['动作密度', [['emo_arousal', 1], ['emo_ambivalence', 1], ['appr_importance', 1], ['perception_landing_e', -1]]],
  ['比喻温度', [['emo_valence', 1], ['aff_intimacy', 1], ['emo_sadness', -1], ['emo_disgust', -1]]],
  ['自我暴露', [['aff_attach_avo', -1], ['aff_attach_anx', 1], ['emo_acceptance', 1], ['aff_intimacy', 1]]],
  ['主动', [['emo_joy', 1], ['aff_attach_anx', 1], ['aff_intimacy', 1], ['aff_attach_avo', -1], ['emo_sadness', -1]]],
];

/**
 * **等分权重**（团队构造·可调，非批准值）：每维把 `1` 平摊给该维全部驱动，`w_{D,k} = 1/|驱动集_D|`。
 * - 构造式：分母是该维**驱动个数**（结构量），本文件**没有写任何实值系数**；
 * - 先例：`app/data/eval-emo-coefficients.json` `_meta.derivation.weights`「W[d,f] = 1/|G_d|」；
 * - 可达性：`drive_k ∈ [0,1]`（情绪/感情/重要度皆 0–1）⇒ `|Σ s·w·drive| ≤ 1`，`clip` 界即 §3.1 的幅度上限；
 * - 换值纪律：所有者/参数表给出 `w_{D,k}` 实值后由调用方覆盖，不改本文件、不改调用式。
 */
export const EXPRESSION_EQUAL_SHARE_WEIGHTS: Readonly<Record<string, Readonly<Record<string, number>>>> =
  Object.fromEntries(
    EXPRESSION_DRIVE_SIGNS.map(([dimension, drivers]) => [
      dimension,
      Object.fromEntries(drivers.map(([key]) => [key, 1 / drivers.length])),
    ]),
  );

/**
 * 称呼三阈值（`I` 类人格参数）——**已废止**（〔R54·G9 作废〕`team/DECISIONS-xinyun.md` #39：
 * 「该怎么叫不是软件决定的，是模型根据实际情况决定的（综合语义）」）。
 *
 * 本类型与字段**保留只是为了不改调用点形状**（`pipeline`／`turn`／`steps` 的入参装配一处都不动）；
 * `deriveExpressionProfile` 收下后**不参与任何判定**，也不再拿它跟感情值比大小。
 */
export interface AddressThresholds { readonly anx: number; readonly avo: number; readonly emo: number }

export interface ExpressionDerivationInput {
  /** 五标量基线＋句长区间（`D` 类，编译期算一次、冻结于基线块）；**由调用方给**。 */
  readonly baseline: ExpressionProfile;
  /** `w_{D,k}`：键＝维名，子键＝驱动键。`null` ⇒ 用等分权重（团队构造·可调，见 `EXPRESSION_EQUAL_SHARE_WEIGHTS`）。 */
  readonly weights: Readonly<Record<string, Readonly<Record<string, number>>>> | null;
  /** 上游取值（键名逐字：情绪十维／感情六维／派生量 `emo_valence|emo_ambivalence|emo_arousal`／`exp_self_disclosure`）。 */
  readonly upstream: Readonly<Record<string, number>>;
  /** `appr_importance`（评价 → 动作密度）。 */
  readonly apprImportance?: number;
  /** 感知层**落点 E** 是否命中（雪／凌晨／深夜 ⇒ 真）；偏移幅度未载 ⇒ 本件只给 0/1 是否命中。 */
  readonly perceptionLandingE?: boolean;
  /**
   * 称呼三阈值 —— **@deprecated 已废止**（DECISIONS #39）。收下即忽略（只记一条 gap），
   * **不再参与判定**；称呼交给模型（候选清单见 `expression-phrasebook.ts:addressCandidatesLineOf`）。
   */
  readonly addressThresholds?: AddressThresholds;
  /** 情绪强度（原 `exp_address_thr_emo` 的刻度）。称呼判定废止后**本件不再用它**；保留字段只为调用点形状不变。 */
  readonly emotionStrength: number;
}


export interface ExpressionDerivationResult {
  readonly profile: ExpressionProfile;
  /** 称呼命中的是哪一路（1 防御式／2 直呼／3 默认）＋原样理由。 */
  readonly addressRoute: { readonly hit: 1 | 2 | 3; readonly reason: string };
  /** 缺依据项（未载系数／缺取值）；**不是**错误，但不许被当 0 用。 */
  readonly gaps: readonly string[];
}

/**
 * **基线驱动源（键级）**：`变量关系表` L446–450「表达基线 ← 驱动源」＋ §1 单调性定符号。
 * ★ 与 `EXPRESSION_DRIVE_SIGNS`（**当前值**的驱动）不是同一张表：本表只回答「基线怎么从上游落」。
 */
export const EXPRESSION_BASELINE_DRIVERS: readonly (readonly [string, readonly (readonly [string, 1 | -1])[]])[] = [
  ['句长', [['emo_arousal', -1]]],
  ['动作密度', [['emo_arousal', 1]]],
  ['比喻温度', [['emo_valence', 1]]],
  ['自我暴露', [['aff_attach_avo', -1]]],
  ['主动', [['aff_attach_avo', -1], ['aff_intimacy', 1]]],
];

/**
 * **中性基线**（团队构造·可调，非批准值）：五标量取**界的值域中点**、句长两端同值、称呼 默认。
 * - 依据：式子是加性 `base_D + Σ s·w·drive`，驱动有正有负（§1）；`base_D` 取界的**端点**会让同号驱动
 *   恒撞底（如句长 5 项负号 ⇒ 任何取值都落到下界）、反向项无路可走 ⇒ 取界的**中点**，两侧都可达；
 * - 数不是新数：中点＝`(lo + hi) / 2`，`lo/hi` 是**已载界**（`变量定义.md:L666` 值域 0–1 ＝ §3.1 界表）；
 * - 与 `app/data/eval-emo-coefficients.json` 的 `b_d = 0`（区间下界）**不是同一情形**：那里静息情绪本身即 0；
 * - ⚠️ 句长区间**宽度未载** ⇒ 两端同值（不发明宽度）；要宽度就由调用方给 `baseline`。
 */
export const EXPRESSION_SCALAR_BOUNDS: readonly [number, number] = [0, 1];
const SCALAR_MID = (EXPRESSION_SCALAR_BOUNDS[0] + EXPRESSION_SCALAR_BOUNDS[1]) / 2;
export const NEUTRAL_EXPRESSION_BASELINE: ExpressionProfile = {
  sentenceLength: { min: SCALAR_MID, max: SCALAR_MID },
  actionDensity: SCALAR_MID,
  metaphorTemperature: SCALAR_MID,
  selfDisclosure: SCALAR_MID,
  initiative: SCALAR_MID,
  addressForm: '默认',
};

/** 表达基线**可算**：`raw_D = (lo+hi)/2 + Σ_k s_{D,k}·(1/|驱动集_D|)·drive_k`，再 `clip(·,lo,hi)`（式与界已载；中点与系数＝团队构造·可调）。 */
export function deriveExpressionBaseline(input: Omit<ExpressionDerivationInput, 'baseline'>): ExpressionDerivationResult {
  const result = deriveExpressionProfile({ ...input, baseline: NEUTRAL_EXPRESSION_BASELINE });
  return { ...result, gaps: [...new Set([...result.gaps, '表达基线取界的值域中点（(lo+hi)/2＝由已载界算出，团队构造·可调）；句长区间宽度未载 ⇒ 两端同值（不发明宽度）'])] };
}

/**
 * **驱动源缺键即抛**（不默认、不按 0 顶）：只查 `EXPRESSION_BASELINE_DRIVERS`（基线那张表）要的键。
 * 报错点名「哪一维缺哪个键」；`appr_importance`／`perception_landing_e` 不在基线表里 ⇒ 不必给。
 */
export function assertBaselineDrivers(upstream: Readonly<Record<string, number>>): void {
  const lack: string[] = [];
  for (const [dimension, drivers] of EXPRESSION_BASELINE_DRIVERS) {
    for (const [key] of drivers) {
      const value = upstream[key];
      if (typeof value !== 'number' || !Number.isFinite(value)) lack.push(`${dimension}←${key}`);
    }
  }
  if (lack.length > 0) throw new Error(`[expression-derivation] 表达基线的驱动源缺失：${lack.join('、')}（缺项报错，不默认、不按 0 顶）`);
}

/** 句长区间**宽度未载**：基线两端同值 ⇒ 该维只如实标名字，不发明宽度。 */
export const SENTENCE_LENGTH_WIDTH_PENDING = '句长：区间宽度未载（基线两端同值＝不发明宽度）';

/** 表达基线**真算**的结果：在 `deriveExpressionBaseline` 之上，把「宽度未载」单列成 `pending`（不与 gaps 混读）。 */
export interface ExpressionBaselineResult extends ExpressionDerivationResult { readonly pending: readonly string[] }

/**
 * **表达基线真算**（G4 的出口）：`deriveExpressionBaseline` ＋ 驱动源缺键即抛 ＋ 句长宽度未载如实标 `pending`。
 * 纯函数、确定性（同输入必得同输出）；宽度＝`max − min`（由产出算出，不是新数）。
 */
export function expressionBaselineOf(input: Omit<ExpressionDerivationInput, 'baseline'>): ExpressionBaselineResult {
  assertBaselineDrivers(input.upstream);
  const result = deriveExpressionBaseline(input);
  const { min, max } = result.profile.sentenceLength;
  const widthMissing = !(max > min);
  return { ...result, pending: widthMissing ? [SENTENCE_LENGTH_WIDTH_PENDING] : [] };
}

/** 情绪强度＝十维最大值（`参数清单` #9「取情绪十维强度刻度」的口径之一；调用方可另给）。 */
export function emotionStrengthOf(values: Readonly<Record<string, number>>): number {
  const ten = EMOTION_DIMENSIONS.map((id) => values[id]).filter((v): v is number => typeof v === 'number');
  return ten.length === 0 ? Number.NaN : Math.max(...ten);
}

/** 上游 → 六维：raw＝基线＋Σ(±w·驱动)，再 clip 到硬界 0–1（`变量定义` §3.1–3.6）。 */
export function deriveExpressionProfile(input: ExpressionDerivationInput): ExpressionDerivationResult {
  const gaps: string[] = [];
  if (input.weights === null) {
    gaps.push('w_{D,k}（幅度）未载（spec-expression-derivation §3.2 标 B 类）⇒ 用等分权重 1/|驱动集|（团队构造·可调，非批准值；可由调用方覆盖）');
  }
  const weights = input.weights ?? EXPRESSION_EQUAL_SHARE_WEIGHTS;
  const upstream = input.upstream;
  const drive = (key: string): number | undefined => {
    if (key === 'appr_importance') return input.apprImportance;
    if (key === 'perception_landing_e') return input.perceptionLandingE === undefined ? undefined : Number(input.perceptionLandingE);
    return upstream[key];
  };
  const deltaOf = (name: string): number => {
    const row = EXPRESSION_DRIVE_SIGNS.find(([dimension]) => dimension === name);
    if (row === undefined) return 0;
    let sum = 0;
    for (const [key, sign] of row[1]) {
      const w = weights?.[name]?.[key];
      if (w === undefined) continue; // 系数未给 ⇒ 该项不进（不按 0 造数据）
      const value = drive(key);
      if (value === undefined) { gaps.push(`${name} 的驱动 ${key} 取值缺失（该项未计入）`); continue; }
      sum += sign * w * value;
    }
    return sum;
  };
  const clip = (value: number): number => Math.min(1, Math.max(0, value));
  const base = input.baseline;
  const length = clip(base.sentenceLength.min + deltaOf('句长'));
  const lengthMax = clip(base.sentenceLength.max + deltaOf('句长'));
  // 〔R54·G9 作废〕**三路阈值判定整条停用**（`team/DECISIONS-xinyun.md` #39 逐字：
  // 「该怎么叫不是软件决定的，是模型根据实际情况决定的（综合语义）」）。
  // 改前这里是 `hits > anx ⇒ 防御式` ／ `avoids < avo && emotionStrength > emo ⇒ 直呼` ／ 否则默认，
  // 且「阈值未给 ⇒ 沿用基线」会把称呼**锁死成默认**（数据件 `exp_address_threshold` 整项无值 ⇒ 恒走这一支）。
  // 改后：软件不判档、不比较、不落锁；`addressForm` 只是**基线值的透传**，送模型的只有候选清单。
  const addressForm: AddressFormChoice = base.addressForm;
  const route: ExpressionDerivationResult['addressRoute'] = { hit: 3, reason: '称呼交模型（DECISIONS #39）⇒ 软件不判档、不给判定结果' };
  if (input.addressThresholds !== undefined) {
    gaps.push('称呼三阈值（I 类人格参数）已废止（DECISIONS #39）⇒ 本件收下即忽略，不参与任何判定');
  }
  return {
    profile: {
      sentenceLength: { min: length, max: lengthMax },
      actionDensity: clip(base.actionDensity + deltaOf('动作密度')),
      metaphorTemperature: clip(base.metaphorTemperature + deltaOf('比喻温度')),
      selfDisclosure: clip(base.selfDisclosure + deltaOf('自我暴露')),
      initiative: clip(base.initiative + deltaOf('主动')),
      addressForm,
    },
    addressRoute: route,
    gaps: [...new Set(gaps)],
  };
}
