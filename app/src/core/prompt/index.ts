/**
 * core/prompt/index.ts —— **U1 统一提示词与调用层出口**（四件：`budget`／`render`／`call`／`kinds`）
 *
 * 口径：《提示词口径（原规格文件已删，以此处与 kinds.ts 为准）》 §3.5（渲染器）／§3.6（统一调用层）。
 * ⚠️ 与 `core/model/` 同理：**不进 `core/index.js` 那口桶**（会话编排侧才碰模型）；
 * 调用点只经本出口拿 `renderPrompt`／`callModel`，**不许自己拼材料、不许自己拼记录**。
 */
export { MODEL_LIMITS_FILE, MODEL_TIERS, loadModelLimits, resolveLimits } from './budget.js';
export type { ModelLimitsTable, ModelTier, ResolvedLimits, TierLimits } from './budget.js';
export { EMPATHY_NOT_FEELING_LINE, EMPTY_SECTION, NO_BODY_NO_WEATHER_LINE, SECTION_ORDER, SPEECH_HEAD_LINES, fixedMaterials, renderPrompt, speechPromptOf, speechSystemOf } from './render.js';
export type {
  MaterialItem, PromptContext, PromptMaterials, PromptMaterialsSource, PromptMemory,
  RenderedPrompt, SectionChars, SectionId, TrimKind,
} from './render.js';
export { PROMPTS_PARTITION, PromptCallError, callModel, promptPartitionWriter, readPromptRecords, recordCompletedCall } from './call.js';
export type { CallOptions, CallResult, PromptRecord, PromptRecordWriter } from './call.js';
export { APPRAISAL_SCHEMA_FILE, KIND_PURPOSE, PROMPT_KINDS, PromptOutputError, WAKE_ASLEEP_KEYS, WAKE_DREAM_KEYS, appraisalDimensions, kindParts, validateOutput } from './kinds.js';
export type { AppraisalDimSpec, KindParts, PromptKind, ValidateContext, WakeForm } from './kinds.js';
