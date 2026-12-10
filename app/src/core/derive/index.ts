/**
 * core/derive/index.ts —— **断面派生视图出口**（B1）
 *
 * 分件：`snapshot-view.ts`（现算 53 条：入参形状／gaps／pending）／`expression-baseline.ts`（表达基线的现算）／
 * `slim.ts`（派生块与输入-状态路径的同一份清单、瘦身投影、补回视图、叶子拍平）／
 * `derived-read.ts`（**派生读口**：盘上断面＋现算派生块 ⇒ 读侧断面；读取口一律经它，不再从文件直取派生块）。
 * 本件只做转出，不含逻辑、不含数值。
 */
export {
  deriveSnapshotView,
  type SnapshotView,
  type SnapshotViewDeps,
  type SnapshotViewInputs,
} from './snapshot-view.js';
export { expressionBaselineFrom, type ExpressionBaselineDeps } from './expression-baseline.js';
export { PERSONA_SIX_FIELD_KEYS, personaOfArchive, type LivePersona } from './live-persona.js';
export {
  archiveViewOf,
  type ArchiveView,
  type ArchiveViewField,
  type ArchiveViewMissing,
} from './archive-view.js';
export {
  derivedRowsLive,
  type LiveDerivedDeps,
  type LiveDerivedInput,
  type LiveDerivedResult,
} from './live-derived.js';
export {
  DERIVED_SNAPSHOT_BLOCKS,
  INPUT_STATE_PATHS,
  VIEW_RECOMPUTED_BLOCKS,
  applySnapshotView,
  blockAt,
  derivedLeafPaths,
  inputsOfSnapshot,
  slimSnapshotOf,
} from './slim.js';
export {
  readDerivedSnapshot,
  type DerivedCharacter,
  type DerivedReadRun,
} from './derived-read.js';
