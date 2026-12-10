/**
 * core/numeric/handlers/index.ts —— 数值侧四模块的 `handle` 总出口（D1）
 *
 * 六模块分工（本文件出前四个；后两个在 `core/memory/handlers/**`）：
 * | 模块 | id | 信号 | 既有实现（本件只包一层） |
 * |---|---|---|---|
 * | 评价 | `appraisal` | `s5.appraise` | `core/appraisal.ts:appraise` |
 * | 情绪 | `emotion` | `s6.emotion` | `numeric/appraisal-emotion.ts:readAppraisalEmotion` ＋ `segments/steps.ts:emotionDimStep` |
 * | 感情 | `affection` | `s7.affection` | `numeric/affection-state.ts:buildAffectionState` ＋ `affection-impact.ts:detectImpact／affectionStep` |
 * | 表达 | `expression` | `s11.expression` | `expression-derivation.ts:deriveExpressionProfile` ＋ `expression.ts:renderExpression` |
 *
 * 形状＝`core/main.ts` 的 `RegisteredModule`：`{id, on[], requires[], provides[], handle}`。
 * 所有 handler：**不读盘、不写盘、不取时钟**（`now` 由 main 给，本批未用）、**不 emits**（编排归 main）。
 */
export { APPRAISAL_MODULE_ID, APPRAISAL_SIGNALS, appraisalModule, handleAppraisal } from './appraisal.js';
export { EMOTION_MODULE_ID, EMOTION_SIGNALS, emotionModule, handleEmotion, type EmotionStepInputs } from './emotion.js';
export { AFFECTION_MODULE_ID, AFFECTION_SIGNALS, affectionModule, handleAffection } from './affection.js';
export { EXPRESSION_MODULE_ID, EXPRESSION_SIGNALS, expressionModule, handleExpression } from './expression.js';

import { appraisalModule } from './appraisal.js';
import { emotionModule } from './emotion.js';
import { affectionModule } from './affection.js';
import { expressionModule } from './expression.js';
import type { RegisteredModule } from '../../main.js';

/** 数值侧四个模块（顺序＝信号顺序；`requires`／`provides` 供 main 登记与 A1 对表）。 */
export const NUMERIC_MODULES: readonly RegisteredModule[] = [
  appraisalModule,
  emotionModule,
  affectionModule,
  expressionModule,
];
