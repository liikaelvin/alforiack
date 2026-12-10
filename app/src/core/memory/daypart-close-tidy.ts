/**
 * core/memory/daypart-close-tidy.ts —— 时段收尾整理件的**汇总出口**（外部仍从本文件取同名）。
 *
 * 拆前 1184 行；实现按职责搬进下面这些件，本文件只做转发：
 * - `daypart-close-tidy-judge.ts`：**判断**（跨时段 ＋ 该段有内容；纯函数）
 * - `daypart-close-tidy-queue.ts`：**排队**（pending 在前、同 id 去重；两个入口共用）
 * - `daypart-close-tidy-dedupe.ts`：**去重**（一次落库的去重读数：空读数／相加）
 * - `daypart-close-tidy-exec.ts`：**整理执行·主流程**（`tidyDaypartSegments` 编排：DDL → 逐段 → 合计 → 读数）
 * - `daypart-close-tidy-land.ts`：**整理执行·落库件**（跑 N 次／落桩／太泛池／pending 交接）
 * - `daypart-close-tidy-segments-types.ts`：v19 段链的类型面（入参／读数／类型别名）
 * - `daypart-close-tidy-guards.ts`：入参小校验（fail／isRecord／时间与文本校验）
 * - `daypart-close-tidy-peg.ts`：整理之后那两步的纯函数（挂桩索引写单／段点材料）
 */
export {
  DAYPART_CLOSE_PARAMS_PATH,
  DAYPART_CLOSE_MIN_TURNS,
  DAYPART_CLOSE_IDLE_MS,
  TIDY_PROMPT_VERSION,
  TIDY_MAX_TOKENS,
  TIDY_TEMPERATURE,
  TIDY_THINKING,
  TIDY_THEME_MAX_CHARS,
  shouldTidyAtDaypartEnd,
} from './daypart-close-tidy-judge.js';
export type { ShouldTidyRequest, ShouldTidyReading } from './daypart-close-tidy-judge.js';
export { tidySentenceOf, buildTidyQueue } from './daypart-close-tidy-queue.js';
export type {
  TidyEvent,
  PendingFragment,
  TidyTopic,
  AskModelRequest,
  AskModel,
  TidyDaypartRequest,
  TidyEventReading,
  RejectedFragment,
  TidyDaypartResult,
  TidyQueueItem,
  TidyQueue,
} from './daypart-close-tidy-queue.js';
export { tidyDaypartSegments } from './daypart-close-tidy-exec.js';
export type {
  TidySegmentReadingV19,
  TidyStoreV19,
  TidyPegTableV19,
  TidyAskModelV19,
  TidySegmentVoteV19,
  TidyPendingItemV19,
  TidyGenericItemV19,
  TidyCoverageV19,
  RawRecordsExpiryReadingV19,
  TidyDedupeReadingV19,
  TidySegmentVoteReading,
  TidyDaypartSegmentsRequest,
  TidyDaypartSegmentsResult,
} from './daypart-close-tidy-segments-types.js';
export { pegIndexWritesOf, segmentLineFactsOf } from './daypart-close-tidy-peg.js';
export type {
  PegEntryProjection,
  PegNodeProjection,
  BlockEntryProjection,
  PegIndexWrite,
  PegIndexWriteReading,
} from './daypart-close-tidy-peg.js';
