/**
 * core/compile —— **档案编译链**(阶段 2)
 *
 * ## 第一轮(task-26)做了什么
 * - **两次编译的一致性判据 A–D**(spec §2):逐位一致 + 产出级指纹一致 + 顺序稳定 + 逐项差异;
 * - **抽取器稳定性规约 E**(spec §2 判定 E):不稳定项只登记 `conflict` / `abstain`,**无计票**;
 * - **计数口径 32 / 29 改写**(spec §3);**T1/T2 的缺口标记**(G-008)。
 *
 * ## 第二轮(task-29)补了什么
 * - **真实编译链**:档案(区块校验)→ 证据(字段表校验)→ 参数(29 项)+ 三块文本 ＋ 指纹
 *   —— `./chain.js`;
 * - **T3 / T4 / T6 / T7** 判定式落地(依据 `team/spec-stage2-appendix.md` §1);
 * - 差异处置改按**文档载有的失败矩阵**映射(附录 §6),撤销临时口径。
 *
 * ## 仍然未做(原因见 `./scope.js` 的 `UNIMPLEMENTED_THIS_ROUND`)
 * - **T1 / T2**:缺口 G-008(原型预设值与距离函数文档未载)—— 本次未执行;
 * - **29 项参数的数值**:**数值合成规则文档未载** ⇒ `value` 恒为 `null`,不自造;
 * - **S-4 抽取一致率**:G-010(取样次数 N 与阈值文档未载)⇒ 不判。
 *
 * ## 一致性判定的边界(所有者原则 · Lead 澄清)
 * **逐位一致只适用于 AI 之后的本地程序部分**;AI 产出(SM 抽取结果)**一次留档**,
 * 两次编译喂入**同一份已记录结果**。⇒ 已证的是**本地程序部分的确定性**;
 * AI 段的稳定性属**另一条判据**(抽取一致率),其阈值文档未载(G-010)。
 *
 * 导入禁令(A1/R2):本目录只导入相对路径(含 `../` 与 `../../`),**0 裸包、0 适配层引用**。
 */
export { canonicalize, canonicalNumber, fingerprintOf, fnv1a64 } from './fingerprint.js';
export { compareCompilations, dispositionFor, fingerprintItems, renderComparison, renderValue, sameValue, UNATTRIBUTED, } from './compare.js';
export { STABILITY_RULE_NOTE, adjudicateStability, collectParameters, hasAbstain, hasConflict, } from './stability.js';
export { PROTOTYPE_LIBRARY_GAP } from './prototypes.js';
export type { PrototypeGapId, PrototypeGapMarker } from './prototypes.js';
export { ATTACHMENT_COORDINATE_IDS, ATTACHMENT_COORDINATE_PROPERTY, ATTACHMENT_COORDINATE_RANGE_SOURCE, ATTACHMENT_COORDINATE_RANGE_TEXT, ATTACHMENT_COORDINATE_SOURCE, ATTACHMENT_GAPS, ATTACHMENT_NOT_DONE, ATTACHMENT_TYPE_NAMES, ATTACHMENT_TYPE_SOURCE, ATTACHMENT_VALUE_REASON, attachmentCoordinateRows, attachmentDefaultTable, } from './attachment.js';
export type { AttachmentCoordinateId, AttachmentCoordinateRow, AttachmentDefaultRow, AttachmentGap, AttachmentTypeName, AttachmentUnfilledValue, } from './attachment.js';
export { PARAM_RANGE_BANDS, PARAM_RANGE_BASIS_KINDS, PARAM_RANGE_GAPS, PARAM_RANGE_NOT_DONE, } from './param-ranges.js';
export type { ParamRangeBand, ParamRangeBasisKind, ParamRangeGap } from './param-ranges.js';
export { DERIVED_FROM_ARCHIVE_COUNT, EXTRACTOR_STABILITY_GAP, FRAMEWORK_CONSTANTS, FRAMEWORK_CONSTANT_COUNT, INITIAL_PARAM_COUNT, NUMBERED_PARAM_COUNT, RULE_PARAM_IDS, PRODUCTION_COUNT, TEXT_BLOCK_COUNT, TEXT_BLOCK_TO_STATE, UNIMPLEMENTED_THIS_ROUND, countsAreConsistent, } from './scope.js';
export type { UnimplementedEntry } from './scope.js';
export { FREE_TEXT_BLOCKS, FREE_TEXT_NUMERIC_PROXY_LEGACY, INJECTION_UNIT_NOTE, PARAM_VALUE_PATTERN, PARAM_VALUE_RULE, T5_COUNTERFACTUAL_SCOPE, T5_RULE, OPTIONAL_BLOCKS, REQUIRED_BLOCKS, STRUCTURED_BLOCKS, TEXT_BLOCK_ORDER, VALUE_UNDETERMINED_REASON, BLOCK_TERMS, blockTerm, blockText, buildUndeterminedList, checkT5, compileChain, computeCoverage, degenerationMetrics, injectionItems, normalizeEvidence, paragraphsOf, sourceLocation, validateArchive, validateSupport, } from './chain.js';
export type { CompileInputs, NormalizedEntry, T5Hit } from './chain.js';
