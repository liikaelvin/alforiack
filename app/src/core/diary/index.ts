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

export type { DiaryReadableRow } from './library.js';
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

// F2：**触发与登记**（日切欠账＋空闲≥3 分钟才补写；每次 `app.open` 都落一条 `kind=diary`）。
// D1：多听 `user.said`（刷新活动时刻）与 `s14.time`（页面开着时每拍复查空闲）；欠账锚点默认读记忆库文件。
export {
  DIARY_ACTIVITY_SIGNAL,
  DIARY_ENTRY_KIND,
  DIARY_IDLE_LIMIT_SECONDS,
  DIARY_IDLE_SIGNAL,
  DIARY_MEMORY_FILE,
  DIARY_TRIGGER_MODULE_ID,
  DIARY_TRIGGER_SIGNALS,
  createDiaryTriggerModule,
  datesBetween,
  dayKeyMillis,
  diaryDecision,
  diaryEventOf,
  diaryRecordOf,
  earlierGapsOf,
  loadDayCut,
  nextDay,
  previousDay,
  readDiaryLedger,
  readDiarySlice,
  scanMemoryFile,
  scanMemoryRows,
  writtenDatesOf,
} from './trigger.js';
export type {
  DiaryDayCut,
  DiaryDecision,
  DiaryEventKind,
  DiaryLedger,
  DiaryMemoryDates,
  DiaryRecord,
  DiarySlice,
  DiaryTriggerOptions,
  DiaryWritePort,
} from './trigger.js';

// U2（§3.6）：日记这一处模型调用的统一层入口（`kind='diary'`）；本目录不 import `../memory/**`，材料形状本地声明。
// D2：正文形状判据（标题／列表／围栏）随入口一并导出，写入链两路共用一份。
export {
  DIARY_HEADING_LINE,
  DIARY_LIST_LINE,
  assertDiaryShape,
  composeDiaryWithPrompt,
  diaryPromptMaterials,
  diaryShapeGaps,
} from './prompt-call.js';
export type { DiaryPromptEnv, DiaryPromptInput, DiaryPromptResult, DiarySourceText } from './prompt-call.js';
