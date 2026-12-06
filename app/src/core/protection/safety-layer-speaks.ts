/**
 * core/protection/safety-layer-speaks.ts —— **安全层开口**：平时只拦，不出声
 *
 * ## 逐字依据（行号本机实测，`grep -n` 可复核）
 * - `世界系统.md` **L906**「**平时只拦,不出声。它只在「必须让人面对」时开口**——」
 * - `世界系统.md` **L907**「即[三部分架构](三部分架构.md) 8.3 的**飞升确认仪式**,以及这里的**触犯提示**。」
 * - `team/spec-stage8.md` **L98**「……（飞升确认仪式／触犯提示；**它不是角色**）」
 *
 * ## 本件只落结构（不新取值、不加写入口）
 * ① **平时不出声**是常态，**开口只发生在「必须让人面对」时**；
 * ② 开口场合＝**闭集恰 2**（飞升确认仪式／触犯提示）——条数**取自 L907 那两条**，非自定；
 * ③ 表外场合 ⇒ **`未载` 且不算开口**（不默认开口、不猜）；
 * ④ 判定类型里**没有「一直开口」这一态**；
 * ⑤ 性质：它**不是角色**（L98）——`NOT_A_CHARACTER`。
 *
 * ⚠️ 本件**不产出**任何提示文案（文案各有其件：拒绝提示在 `refusal-visibility.ts`），也不写盘。
 */

import { SAFETY_LAYER_SILENT_UNLESS_FACED_RULE } from '../shared/miss-world18.js';

/** **平时不出声**（L906）。⚠️ 权威登记位＝`core/world/miss-world18.ts`（`SAFETY_LAYER_SILENT_UNLESS_FACED_RULE`）；
 *  本件**只引用、不另写值**（一数据一登记）。 */
export const QUIET_RULE = SAFETY_LAYER_SILENT_UNLESS_FACED_RULE;

/** 开口的唯一条件（L906 逐字片段「只在「**必须让人面对**」时开口」）。 */
export const SPEAKS_WHEN = '必须让人面对';

/** 性质：安全层**不是角色**（`team/spec-stage8.md` L98 逐字片段）。 */
export const NOT_A_CHARACTER = '它不是角色';

/** 场合①（L907 逐字）。 */
export const OCCASION_ASCENSION = '飞升确认仪式';

/** 场合②（L907 逐字）。 */
export const OCCASION_VIOLATION = '触犯提示';

/** 开口场合闭集（**恰 2**；两条均逐字取自 L907）。 */
export const OPENING_OCCASIONS = ['飞升确认仪式', '触犯提示'] as const;

/** 闭集之外（**恒空**：没有第三个已载场合）。 */
export const OTHER_OPENING_OCCASIONS: readonly string[] = [];

export type OpeningOccasion = (typeof OPENING_OCCASIONS)[number];

/** 判定结果：**没有「一直开口」这一态**；表外只能落在 `未载`。 */
export type SafetySpeaksVerdict = '开口' | '未载';

export interface SpeaksDecision {
  /** 是否开口（表外恒 `false`）。 */
  readonly speaks: boolean;
  readonly verdict: SafetySpeaksVerdict;
  readonly reason: string;
}

/**
 * 这个场合**会不会让安全层开口**。
 * - 在册两场合 ⇒ `开口`；
 * - 表外 ⇒ `未载`（**不默认开口**；`世界系统.md` L906「平时只拦,不出声」）。
 */
export function judgeSafetyLayerSpeaks(occasion: string): SpeaksDecision {
  if ((OPENING_OCCASIONS as readonly string[]).includes(occasion)) {
    return { speaks: true, verdict: '开口', reason: `${SPEAKS_WHEN} ⇒ 开口（世界系统.md L906／L907）` };
  }
  return {
    speaks: false,
    verdict: '未载',
    reason: `不在册的场合 ⇒ 未载，不默认开口（世界系统.md L906「${QUIET_RULE}」）`,
  };
}
