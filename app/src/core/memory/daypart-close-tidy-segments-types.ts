/**
 * core/memory/daypart-close-tidy-segments-types.ts —— **v19 段链的类型面**：整理链取用的类型别名、逐段投票读数、
 * 时段收尾整理的入参与读数（只含类型与文档注，逐字搬出）。
 */

import type { DaypartName } from '../subconscious/daypart.js';
import type { PosTable } from './fact-check.js';
import type { PendingFragment, TidyEvent } from './daypart-close-tidy-queue.js';
import type { TidyParams } from './tidy-params.js';

// 类型取用走 `import('…')` 类型语法（不产生 import 语句；见文件头「接线取用方式」）。

/** v19 一个段的**单跑**整理读数（＝`tidySegment` 的结果；H308 起 N 跑各自留一份）。 */
export type TidySegmentReadingV19 = import('./topic-agent.js').TidySegmentResult;

/** v19 落库形状（桩结点 ＋ 未成条池 ＋ 太泛池〔H312 起；H308–H311 是待定池〕）。 */
export type TidyStoreV19 = import('./topic-agent.js').TidyStore;

/** v19 桩表（12 面 × 36 桩）。 */
export type TidyPegTableV19 = import('./topic-agent.js').TidyPegTable;

/** v19 模型口（调用方注入；本件不自造规则版顶替）。 */
export type TidyAskModelV19 = import('./topic-agent.js').TidyAskModel;

/** 〔H308〕投票读数（`tidy-vote.ts:voteTidy` 的结果；逐群含票数分布与来源跑）。 */
export type TidySegmentVoteV19 = import('./tidy-run.js').SingleRunResult;

/**
 * @deprecated〔H312〕待定池条目 → 太泛池条目：改用 `import('./tidy-vote.js').TidyVoteGenericItem`
 * （见 `TidyGenericItemV19`）。本别名只为旧读数脚本不断链。
 */
export type TidyPendingItemV19 = import('./tidy-run.js').SingleRunGenericItem;

/** 〔H312〕太泛池条目（现由 `tidy-run.ts:tooGenericItemsOfSingle` 产出；单跑直采下恒空）。 */
export type TidyGenericItemV19 = import('./tidy-run.js').SingleRunGenericItem;

/** 〔H330〕引用覆盖读数（本段几句被引用／几句没人引用；不判对错）。 */
export type TidyCoverageV19 = import('./topic-agent.js').TidyCoverage;

/** 〔H330〕原始记录 DDL 的读数（未被引用的句子到期真删；被引用的句子一律留）。 */
export type RawRecordsExpiryReadingV19 = import('./unpegged-expiry.js').RawRecordsExpiryReadingLight;

/** 〔H325〕一次落库的去重读数（追加即定稿：只会追加或跳过；漂移只计数）。 */
export type TidyDedupeReadingV19 = import('./topic-agent.js').TidyDedupeReading;

/**
 * 〔H308〕**一个段的投票读数**：同一段跑 N 次 → 〔H330〕按「引用句子有交集」对齐成处 → 取多数。
 * 同一处没有被全部跑出现／面打平／桩打平 ⇒ 该处 `needsReview`，不落桩、进**太泛池**（H312）。
 */
export interface TidySegmentVoteReading {
  readonly segmentId: string;
  readonly daypartKey: string;
  /** 这一跑几次（N）。 */
  readonly runs: number;
  /** 〔H330〕每跑的**摘要条数**（不再要求等于任何「群数」：模型自己决定写几条）。 */
  readonly runCounts: readonly number[];
  /** 〔H330〕每跑被 ②⑤⑦⑧ 拦下后重下了几次（attempts−1；没被拦＝0）。 */
  readonly countRetries: readonly number[];
  /** 〔H330〕每跑的引用覆盖读数（本段几句被引用／几句没人引用）。 */
  readonly runCoverage: readonly TidyCoverageV19[];
  /** 有票的跑数（解析失败／全被拦的那跑没有票）。 */
  readonly validRuns: number;
  /** 〔H330〕对齐后的「处」数（不是机械句群数）。 */
  readonly groups: number;
  readonly resolved: number;
  readonly needsReview: number;
  readonly faceTies: number;
  readonly pegTies: number;
  readonly insufficient: number;
  /** 定下来且落在桩上的处数。 */
  readonly pegged: number;
  /** 定下来且按「不成条」落进未成条池的处数。 */
  readonly unpeggedLanded: number;
  /** 投票总读数（逐处见 `vote.perGroup`）。 */
  readonly vote: TidySegmentVoteV19;
  /** 〔H324〕这一段**落桩**的去重读数（同段重跑：跳过／替换／追加各几条）。 */
  /** 〔H325〕这一段**落桩**的去重读数（同段重跑：追加几条／跳过几条／漂移各几次）。 */
  readonly dedupe: TidyDedupeReadingV19;
  /** 〔H325〕这一段**太泛池**的去重读数。 */
  readonly tooGenericDedupe: TidyDedupeReadingV19;
  /** 每跑原始读数（失败的那跑也在，`tidyPending:true`；审计用）。 */
  readonly runReadings: readonly TidySegmentReadingV19[];
}

/** v19 段链入参。 */
export interface TidyDaypartSegmentsRequest {
  readonly dayKey: string;
  readonly daypart: DaypartName;
  /** 本次收尾的时刻（epoch 毫秒；落库 `at` 用它，本件不读时钟）。 */
  readonly now: number;
  /** 上次没整理成的片段（跨时段累积；本件只吃 `tidiedAt === null` 的）。 */
  readonly pendingFragments?: readonly PendingFragment[];
  readonly events: readonly TidyEvent[];
  readonly askModel: TidyAskModelV19;
  /** 词性表（事实校验用，调用方注入）。 */
  readonly posOf: PosTable;
  /** v19 规则正文（`prompts/topic-merge.v19.md` 逐字；调用方取料，本件不读文件）。 */
  readonly promptBody: string;
  /** 桩表（`app/data/motifs.json`，调用方取料）。 */
  readonly pegs: TidyPegTableV19;
  /** 现有库（缺省空库）。 */
  readonly store?: TidyStoreV19;
  /**
   * 〔H308〕每段跑几次（N；缺省从 `app/data/tidy-vote.json:params.runs` 读＝3；须 ≥2——1 跑取不了多数）。
   * 每跑自己的重试次数由 `retriesPerRun` 给（缺省同数据件＝3；H309 硬上限 3）。
   * 两个缺省值都不在代码里写死〔H310〕：不传就 `loadTidyVoteParams()` 读数据件。
   */
  readonly runs?: number;
  /** 〔H309／H310〕每一跑被 ②⑤⑦⑧⑨ 拦下后的重试次数（缺省＝数据件的 `retriesPerRun`；硬上限 3，逐跑累计）。 */
  readonly retriesPerRun?: number;
  /**
   * 〔H310〕整份整理链参数（现读 `app/data/tidy-params.json`）。缺 ⇒ 本件自己 `loadTidyParams()` 读数据件。
   * 调用方已读过可传入，免得重复读盘（读后按进程缓存）。
   */
  readonly params?: TidyParams;
  /**
   * @deprecated〔H330〕机械句群不再是闸门：本件**不再读**它（也不再调用 `splitClauses`）。
   * 字段只为旧调用点编译不断链。
   */
  readonly clauseParams?: import('./segment-clauses.js').ClauseSplitParams;
}

/** v19 段链读数。 */
export interface TidyDaypartSegmentsResult {
  readonly dayKey: string;
  readonly daypart: DaypartName;
  readonly closedAt: number;
  /** 逐段的投票读数（与 `buildTidyQueue` 的顺序一致；每段 N 跑见 `runReadings`）。 */
  readonly readings: readonly TidySegmentVoteReading[];
  /** 一整段都没拿到任何可用结果的段（带进下一个时段；`tidiedAt` 全为 `null`，原文保留）。 */
  readonly pending: readonly PendingFragment[];
  /** 落库结果（桩结点 ＋ 未成条池 ＋ 待定池）。 */
  readonly store: TidyStoreV19;
  /** 落到 ≥1 个群的段数。 */
  readonly tidied: number;
  /** 一整段都没拿到可用结果的段数。 */
  readonly tidyPending: number;
  /** 落在桩上的群数（全部段的 resolved 且 peg 非空）。 */
  readonly pegged: number;
  /** 按「不成条」落进未成条池的群数。 */
  readonly unpegged: number;
  /** 被九条拦下的条目数（N 跑合计，只作读数）。 */
  readonly blocked: number;
  /** 投票未定、进待定池的群数。 */
  readonly needsReview: number;
  readonly alreadyTidied: number;
  readonly pendingMerged: readonly string[];
  readonly promptVersion: string;
  /** 本次实际模型调用次数（＝各跑 attempts 之和）。 */
  readonly calls: number;
  /**
   * 〔H310·ddl〕整理开始前跑的那一次未成条池 DDL 的读数（真删：删掉的条目已不在 `store.unpegged` 里）。
   * `droppedIds` 形如 `A#1@1783864740000`（`segmentId@at`）。
   */
  readonly unpeggedExpiry: {
    readonly ttlMs: number;
    readonly kept: number;
    readonly dropped: number;
    readonly droppedIds: readonly string[];
    readonly keptIds: readonly string[];
    readonly expireAt: number;
  };
  /**
   * 〔H312·ddl〕同一次 DDL 里**太泛池**的读数（真删：删掉的条目已不在 `store.tooGenericPool` 里）。
   * `droppedIds` 形如 `A#1@1783864740000`（`segmentId@at`）；`expireAt` 是剩余各条 `expireAt` 的最大值。
   */
  readonly tooGenericExpiry: {
    readonly ttlMs: number;
    readonly kept: number;
    readonly dropped: number;
    readonly droppedIds: readonly string[];
    readonly keptIds: readonly string[];
    readonly expireAt: number;
  };
  /**
   * 〔H330·ddl〕同一次 DDL 里**原始记录**的读数（真删：删掉的句子已不在 `store.rawRecords` 里）。
   * 判据＝`referencedBy` 为空 **且** `at + rawTtlMs <= now`；被引用的句子一律不删（`keptReferenced`）。
   * `droppedIds` 形如 `A#1#7`（`segmentId#句号`）。
   */
  readonly rawExpiry: RawRecordsExpiryReadingV19 & { readonly ttlMs: number };
  /**
   * 〔H330〕本次整理之后的**原始记录读数**（真实库状态）：几段、几句入库、几句被摘要引用、几句没人引用。
   * 「没人引用」的句子按 `at + 1h` 到期真删（下一次整理的 DDL 里见 `rawExpiry.dropped`）。
   */
  readonly rawRecords: {
    readonly segments: number;
    readonly sentences: number;
    readonly referenced: number;
    readonly unreferenced: number;
  };
  /**
   * 〔H325〕**整批落库的去重合计**（追加即定稿）：`appended`＝新落条数、
   * `skippedExisting`＝同身份已存在而跳过的条数、`skippedIdentical`＝其中逐字相同的条数、
   * `drift`＝跳过时观察到的漂移分项计数（摘要／桩／ties，**只观察，不落库**）；
   * `events` 逐条带身份键与漂移原因（**没有静默去重**）。`appended + skippedExisting` ＝本次判定的群数。
   */
  readonly dedupe: TidyDedupeReadingV19;
  /**
   * 〔H325·段级定稿〕**整段跳过**的段数：`alreadyTidied` 有记录（`tidiedAt` 非空），
   * 或该段每个机械句群的身份都已在库里 ⇒ 整段不跑模型、不读旧结果做替换、不落盘。
   */
  readonly skippedTidiedSegment: number;
  /** 〔H325／H330〕逐段的跳过理由（只剩 `alreadyTidied`＝pending 里记着已整理）。 */
  readonly skippedTidiedSegments: readonly {
    readonly segmentId: string;
    readonly reason: 'alreadyTidied';
    readonly identities: number;
  }[];
}
