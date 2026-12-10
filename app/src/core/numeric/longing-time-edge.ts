/**
 * core/numeric/longing-time-edge.ts —— **「渴望 → 时间感知系数 → 主观时长」这条边的结构**
 *
 * 出处(`感情更新机制.md`,原样句为摘引):
 * - **L742** 正反馈式「渴望高 → 系数放大 → 主观时长变长 → 渴望更高 → ……」;
 * - **L748–751** 建议「渴望 → 时间感知 这条边**加一个上限或饱和**,否则"越等越难熬、越难熬越觉得等得久"会自我强化」;
 * - **L753** 裁定框「✅ **本轮裁:这条边必须有饱和(或上限)**」,
 *   L757「它是唯一一条输入与输出同为 `aff_longing` 的边」,L764「**具体上界待定**」;
 * - **L704–705**(§10.3 表)「`aff_longing` 的输入｜原来 客观空闲时长｜现在 **主观时长**」、
 *   「`aff_attach_anx` 的输入｜原来 客观空闲时长｜现在 **主观时长**」。
 *
 * ## 本文件只做两件事(结构,不含取值)
 * 1. **边的形状**:两端必须同时报「输入是不是主观时长」(L704–705)与「有没有上界」(L753);
 * 2. **上界是否必需的判定**:满足 L757 那一类条件的边 ⇒ `capRequired === true`;
 *    只检查「报了没有、与条件是否自洽」——**上界的值仍是调用方的**。
 */

import type { TimePerceptionBounds } from './time-perception.js';
import { timePerceptionBound } from './time-perception.js';
import type { Resolved } from '../../types/numeric.js';

/** 边的两端(都是感情维;L704–705 只点了渴望与焦虑,本表按结构登记)。 */
export interface AffectionTimeEdge {
  /** 边 id(便于机检与留档引用)。 */
  readonly edgeId: string;
  /** 写入侧维度(如 `aff_longing`)。 */
  readonly target: string;
  /** 被自己影响的输入侧维度(L739「它的输入里,**有一项是被它自己影响的**」)——无则 `null`。 */
  readonly selfInfluencedInput: string | null;
  /** 输入是不是**主观时长**(L704–705:是 ⇒ `true`,客观时长 ⇒ `false`)。 */
  readonly inputIsSubjectiveDuration: boolean;
  /** 调用方是否声明了一个上界／饱和(L753「必须有饱和(或上限)」)。 */
  readonly declaresCap: boolean;
  /** 该边的按维上界(值未载 ⇒ `TimePerceptionBounds`;**本文件无默认值**)。 */
  readonly bounds: TimePerceptionBounds | null | undefined;
}

/** 边结构被改坏时真报错(不是 `undetermined`)。 */
export class AffectionTimeEdgeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AffectionTimeEdgeError';
  }
}

/**
 * **上界是否必需**(L757 的结构条件):输入与输出**同为**该维 ⇒ 正反馈里最危险的那一类 ⇒ 必须有上界。
 * 这不是手感判据,是 L753 裁定框理由 1 的逐字条件。
 */
export function capRequired(edge: AffectionTimeEdge): boolean {
  return edge.selfInfluencedInput !== null && edge.selfInfluencedInput === edge.target;
}

/** 结构校验:输入必须是主观时长(L704–705);`capRequired` 的边必须声明上界,**否则真报错**。 */
export function validateAffectionTimeEdge(edge: AffectionTimeEdge): true {
  if (edge === null || typeof edge !== 'object') throw new AffectionTimeEdgeError('边不是对象');
  if (edge.inputIsSubjectiveDuration !== true) {
    throw new AffectionTimeEdgeError(
      `边 ${edge.edgeId} 的输入不是主观时长(L704–705:「原来 客观空闲时长｜现在 **主观时长**」)`,
    );
  }
  if (capRequired(edge) && edge.declaresCap !== true) {
    throw new AffectionTimeEdgeError(
      `边 ${edge.edgeId} 输入与输出同为 ${edge.target}(L757)⇒ L753 裁定「必须有饱和(或上限)」`,
    );
  }
  return true;
}

/**
 * 取该边的**生效倍率上界**:先过结构校验,再走 `timePerceptionBound`(未给 ⇒ `undetermined`)。
 * **本文件不产生任何数值**;上界的值只能由调用方经 `bounds` 传入。
 */
export function edgeMultiplierBound(edge: AffectionTimeEdge, dimension: string): Resolved<number> {
  validateAffectionTimeEdge(edge);
  return timePerceptionBound(dimension, edge.bounds);
}
