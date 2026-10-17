/**
 * core/diary —— **日记系统**(阶段 5;纯代码)
 *
 * ⚠️ **本目录不得导入 `../memory/**`**(阶段 5 §4:日记不得成为记忆的一条写入边;
 *    重读只刷新激活值,不产生新记忆条目)。这条边由 `app/selfcheck/import-graph.mjs` 机检。
 *
 * 出处:`team/spec-stage5.md` §1／§2.2／§2.3／§4。
 */

export {
  BACKUP_APPEND_ONLY,
  BACKUP_READ_ONLY,
  BACKUP_SOURCE,
  GAP_TRACE,
  TIMEZONE_SPLIT_STUB,
  annotateEntry,
  appendBackupEntry,
  assertSelfConceptStatements,
  backupReadVerdict,
  backupWriteVerdict,
  backfill,
  dayKey,
  dayKeyAtWallCut,
  daysBetween,
  destroyEntry,
  diarySummary,
  inferGaps,
  reopenEntry,
  searchableEntries,
  sealVerdict,
  selfConceptWriteVerdict,
  strikeEntry,
  trigger24h,
  writePresentDay,
} from './library.js';

export { WRITING_TONE_NAMES, assertBackdropTable, backdropFor } from './emotion-backdrop.js';
export { consolidateGapBackfill } from './long-sleep.js';
export {
  DIALOGUE_DISPLAY_REASONS, DIALOGUE_INFLUENCE_PATHS, assertDisplayReason, assertInfluencePaths, repeatDensitySignals, rereadPathVerdict,
} from './dialogue-signals.js';
export {
  assertCiphertextAtRest, assertKeySeparated, assertSafeDeathRecord, decryptPathVerdict, keyAppearanceVerdict,
} from './backup-vault.js';
export type { DiaryBackupAtRest, DiaryKeyPlacement, SafeDeathRecord } from './backup-vault.js';
export type { BackdropRule } from './emotion-backdrop.js';
export type { LongSleepConsolidation } from './long-sleep.js';
export {
  assertHiddenBackupRow, assertNoPushPath, assertSeparateStorageDomain,
} from './backup-invisibility.js';
