/**
 * core/memory/daypart-close-tidy-exec.ts —— **整理执行·主流程**：时段收尾整理（排队 → 逐段跑 N 次 → 落桩／太泛池 → 读数）。
 *
 * 拆前 `tidyDaypartSegments` 297 行；现在它只按**原顺序**调用具名子函数（校验／DDL／逐段落库／合计／读数），
 * 分支、判据、错误文案、落库顺序与读数形状一字未改（落库子函数见 `daypart-close-tidy-land.ts`）。
 */

import type { DaypartName } from '../subconscious/daypart.js';
import type { PosTable } from './fact-check.js';
import { loadForgetTtlParams } from './forget-ttl.js';
import { loadTidyParams, type TidyParams } from './tidy-params.js';
import { fail, isRecord, requireTime, requireText, requirePosTable } from './daypart-close-tidy-guards.js';
import { buildTidyQueue, tidySentenceOf, type PendingFragment, type TidyQueueItem } from './daypart-close-tidy-queue.js';
import { addDedupe, emptyDedupeReading } from './daypart-close-tidy-dedupe.js';
import { runSegmentAttempts, landSegmentSummaries, landTooGeneric, segmentPendingOf } from './daypart-close-tidy-land.js';
import type { LandedSummary } from './daypart-close-tidy-land.js';
import type { TidyAskModelV19, TidyDedupeReadingV19, TidyDaypartSegmentsRequest, TidyDaypartSegmentsResult, TidyPegTableV19, TidySegmentReadingV19, TidySegmentVoteReading, TidySegmentVoteV19, TidyStoreV19 } from './daypart-close-tidy-segments-types.js';


type TopicAgentModule = typeof import('./topic-agent.js');
type TidyRunModule = typeof import('./tidy-run.js');
type ExpiryModule = typeof import('./unpegged-expiry.js');
type ExpiredPools = ReturnType<ExpiryModule['expireGenericPools']>;

/** 一次整理的已校验入参（校验顺序＝拆前的 775–820 行）。 */
export interface TidyRunInit {
  readonly dayKey: string;
  readonly daypart: DaypartName;
  readonly now: number;
  readonly askModel: TidyAskModelV19;
  readonly posOf: PosTable;
  readonly promptBody: string;
  readonly pegs: TidyPegTableV19;
  readonly mod: TopicAgentModule;
  readonly singleRun: TidyRunModule;
  readonly expiryMod: ExpiryModule;
  readonly params: TidyParams;
  readonly runsPerSegment: number;
  readonly retriesPerRun: number;
  readonly attemptsPerRun: number;
  readonly segmentParams: { readonly summaryMaxChars: number; readonly maxTokens: number; readonly reasoningEffort: string; readonly temperature: number };
}

/** 入参校验（缺注入／形状不对一律抛，文案照拆前）；顺带取用 `import()` 的三个模块与参数。 */
export async function prepareTidyRun(request: TidyDaypartSegmentsRequest): Promise<TidyRunInit> {
  if (!isRecord(request)) fail(`tidyDaypartSegments 入参须为对象：${JSON.stringify(request)}`);
  const dayKey = requireText(request.dayKey, 'tidyDaypartSegments.dayKey');
  const daypart = requireText(request.daypart, 'tidyDaypartSegments.daypart') as DaypartName;
  const now = requireTime(request.now, 'tidyDaypartSegments.now');
  if (typeof request.askModel !== 'function') {
    fail(`缺注入 askModel（模型调用由调用方注入；本件不自造规则版顶替）：${JSON.stringify(request.askModel)}`);
  }
  const askModel = request.askModel;
  const posOf = requirePosTable(request.posOf);
  if (typeof request.promptBody !== 'string' || request.promptBody.trim() === '') {
    fail(`缺注入 promptBody（v19 规则正文，由调用方从 prompts/topic-merge.v19.md 取）：${JSON.stringify(request.promptBody)}`);
  }
  const promptBody = request.promptBody;
  const pegs = request.pegs;
  if (pegs === null || typeof pegs !== 'object' || !Array.isArray(pegs.faces) || pegs.faces.length !== 12) {
    fail(`缺注入 pegs（桩表，由调用方从 app/data/motifs.json 取）：${JSON.stringify(pegs)}`);
  }
  if (!Array.isArray(request.events)) fail(`tidyDaypartSegments.events 须为数组：${JSON.stringify(request.events)}`);

  const mod = await import('./topic-agent.js');
  /** 〔memory-v2·R4〕单跑直采：不经过投票机（`tidy-vote` 已删；它拒绝空摘要，与提示词 v22 冲突）。 */
  const singleRun = await import('./tidy-run.js');
  const expiryMod = await import('./unpegged-expiry.js');
  // 〔memory-v2·R4〕模型调用参数从 `app/data/tidy-params.json` 读（原来在 tidy-vote 里，值没变）。
  const params = request.params === undefined ? loadTidyParams() : request.params;
  if (!isRecord(params)) fail(`tidyDaypartSegments.params 须为参数对象：${JSON.stringify(params)}`);
  /**
   * 〔memory-v2·R4〕**单跑直采**：所有者 2026-11-29 裁定，且投票机已删 ⇒ 这里恒为 1 跑。
   * `runs` 参数保留只作**明确拒绝**：想跑多跑就得同时恢复投票机，那是一次设计变更，不能靠传一个数偷偷启动。
   */
  const runsPerSegment = request.runs === undefined ? 1 : request.runs;
  if (runsPerSegment !== 1) {
    fail(`tidyDaypartSegments.runs 只允许 1（单跑直采；投票机已退役，多跑＝设计变更）：${JSON.stringify(runsPerSegment)}`);
  }
  const paramsTyped = params as unknown as TidyParams;
  const retriesPerRun = request.retriesPerRun === undefined ? paramsTyped.retriesPerRun : request.retriesPerRun;
  if (!Number.isInteger(retriesPerRun) || retriesPerRun < 0 || retriesPerRun > 3) {
    fail(`tidyDaypartSegments.retriesPerRun 须为 0..3 的整数（H309 硬上限 3）：${JSON.stringify(retriesPerRun)}`);
  }
  const attemptsPerRun = retriesPerRun + 1;
  const segmentParams = Object.freeze({
    summaryMaxChars: paramsTyped.summaryMaxChars,
    maxTokens: paramsTyped.maxTokens,
    reasoningEffort: paramsTyped.reasoningEffort,
    temperature: paramsTyped.temperature,
  });
  return { dayKey, daypart, now, askModel, posOf, promptBody, pegs, mod, singleRun, expiryMod, params, runsPerSegment, retriesPerRun, attemptsPerRun, segmentParams };
}

/**
 * **v19 时段收尾整理（H308 起＝多跑取多数；H312 起判不了＝太泛）**：排队（`buildTidyQueue`）→
 * 逐段跑 N 次 `tidySegment` → 按句群区间 `voteTidy` → 落桩／未成条池／**太泛池**。
 *
 * 拆前本函数 297 行；现在只按原顺序串：校验 → 排队 → 库／DDL → 逐段落库 → 合计 → 读数。
 * 各段的判据与落库顺序见 `runSegmentAttempts`／`landSegmentSummaries`／`landTooGeneric`（`-land.ts`）。
 */
export async function tidyDaypartSegments(request: TidyDaypartSegmentsRequest): Promise<TidyDaypartSegmentsResult> {
  const init = await prepareTidyRun(request);
  const { queue, alreadyTidied } = buildTidyQueue({ now: init.now, events: request.events, pendingFragments: request.pendingFragments });
  let store = request.store === undefined ? init.mod.emptyTidyStore() : request.store;
  if (!isRecord(store) || !Array.isArray(store.pegs)) fail(`tidyDaypartSegments.store 须为库：${JSON.stringify(store)}`);
  // 〔H310／H312／H330·ddl〕时段收尾整理**开始时先跑一次**DDL：
  //   未成条池 `at + unpeggedTtlMs <= now` ⇒ 真删；太泛池 `expireAt <= now` ⇒ 真删（H312）；
  //   原始记录里**没被任何摘要引用**的句子 `at + rawTtlMs <= now` ⇒ 真删（H330，被引用的一律留）。
  //   〔memory-v2·R4 前置〕三档 TTL 的取料口从 `tidy-vote.json:params` 搬到 `app/data/forget-ttl.json`
  //   （`forget-ttl.ts:loadForgetTtlParams`，值一个没改）——这样将来删 tidy-vote 不会把遗忘 DDL 一起弄断。
  const ttl = loadForgetTtlParams();
  const expired = init.expiryMod.expireGenericPools(
    store, init.now, ttl.unpeggedTtlMs, ttl.tooGenericTtlMs, ttl.rawTtlMs,
  );
  store = expired.store as TidyStoreV19;

  const readings: TidySegmentVoteReading[] = [];
  const pendingOut: PendingFragment[] = [];
  const pendingMerged: string[] = [];
  let calls = 0;
  // 〔H325·段级定稿〕整段跳过计数与逐段理由（段已整理过 ⇒ 不重算、不替换、不落盘）。
  // 〔H330〕只剩 `alreadyTidied` 一条（「段内身份全在库里」随机械句群退役）。
  const skippedTidiedSegments: { segmentId: string; reason: 'alreadyTidied'; identities: number }[] = [];
  // 〔H325〕整批的去重合计（同一段重跑：追加／跳过各几条、漂移各几次，全在读数里）。
  let dedupeTotals: TidyDedupeReadingV19 = emptyDedupeReading();
  const alreadyTidiedIds = new Set(alreadyTidied);

  for (const item of queue) {
    // 〔H323〕`t`（epoch 秒）**原样透传**（`tidySentenceOf`）：只进原始记录，不再驱动切群。
    const sentences = item.sentences.map(tidySentenceOf);
    // 〔H325·段级定稿〕**整段跳过**：只剩一条判据——`alreadyTidied` 里记着这段已整理（`tidiedAt` 非空）。
    // 〔H330〕原来的第二条判据（「段内每个机械句群的身份都已在库里」）随机械句群一起退役：
    // 「群」不再是闸门，摘要边界由模型自定，无处算「这个群的身份」。落库侧的同身份 skip 不受影响。
    const alreadyTidiedSegment = alreadyTidiedIds.has(item.eventId);
    if (alreadyTidiedSegment) {
      skippedTidiedSegments.push({ segmentId: item.eventId, reason: 'alreadyTidied', identities: 0 });
      continue;
    }
    // 〔H330〕**原始记录入库**：这一段全部原句一条不丢地进库（同段重跑按句号 upsert，已在库的原样保留）。
    const ingested = init.mod.ingestRawRecords(store, { segmentId: item.eventId, sentences, at: init.now });
    store = ingested.store;
    const attempt = await runSegmentAttempts({
      mod: init.mod, singleRun: init.singleRun, item, sentences, askModel: init.askModel, promptBody: init.promptBody,
      pegs: init.pegs, posOf: init.posOf, now: init.now, runsPerSegment: init.runsPerSegment,
      attemptsPerRun: init.attemptsPerRun, segmentParams: init.segmentParams,
    });
    calls += attempt.calls;
    const landed = landSegmentSummaries({ mod: init.mod, pegs: init.pegs, now: init.now, item, sentences, voted: attempt.voted, store });
    store = landed.store;
    const generic = landTooGeneric({ mod: init.mod, singleRun: init.singleRun, item, voted: attempt.voted, now: init.now, store, ttl });
    store = generic.store;
    dedupeTotals = addDedupe(dedupeTotals, landed.dedupe);
    dedupeTotals = addDedupe(dedupeTotals, generic.reading);
    readings.push(segmentReadingOf({
      item, runsPerSegment: init.runsPerSegment, runReadings: attempt.runReadings, voted: attempt.voted,
      landedSummaries: landed.landedSummaries, dedupe: landed.dedupe, genericReading: generic.reading,
    }));
    const pending = segmentPendingOf({ item, voted: attempt.voted, runReadings: attempt.runReadings, landedSummaries: landed.landedSummaries });
    if (pending.pending !== undefined) pendingOut.push(pending.pending);
    if (pending.pendingMergedId !== undefined) pendingMerged.push(pending.pendingMergedId);
  }

  return segmentsResultOf({
    mod: init.mod, dayKey: init.dayKey, daypart: init.daypart, now: init.now, readings, pendingOut, store,
    alreadyTidied: alreadyTidied.length, pendingMerged, calls, dedupeTotals, skippedTidiedSegments, expired,
  });
}

/** 逐段读数（拆前 968–988 行；`pegged`／`unpeggedLanded` 由落定摘要的 `peg` 非空判，与拆前同义）。 */
function segmentReadingOf(input: {
  readonly item: TidyQueueItem;
  readonly runsPerSegment: number;
  readonly runReadings: readonly TidySegmentReadingV19[];
  readonly voted: TidySegmentVoteV19;
  readonly landedSummaries: readonly LandedSummary[];
  readonly dedupe: TidyDedupeReadingV19;
  readonly genericReading: TidyDedupeReadingV19;
}): TidySegmentVoteReading {
  const { item, runsPerSegment, runReadings, voted, landedSummaries, dedupe, genericReading } = input;
    return Object.freeze({
      segmentId: item.eventId,
      daypartKey: item.daypartKey,
      runs: runsPerSegment,
      runCounts: Object.freeze(runReadings.map((reading) => reading.coverage.summaries)),
      countRetries: Object.freeze(runReadings.map((reading) => Math.max(0, reading.attempts.length - 1))),
      runCoverage: Object.freeze(runReadings.map((reading) => reading.coverage)),
      validRuns: voted.stats.validRuns,
      groups: voted.stats.groups,
      resolved: voted.stats.resolved,
      needsReview: voted.stats.needsReview,
      faceTies: voted.stats.faceTies,
      pegTies: voted.stats.pegTies,
      insufficient: voted.stats.insufficient,
      pegged: landedSummaries.filter((summary) => summary.peg !== '').length,
      unpeggedLanded: landedSummaries.filter((summary) => summary.peg === '').length,
      vote: voted,
      dedupe,
      tooGenericDedupe: genericReading,
      runReadings: Object.freeze(runReadings),
    });
}

/** 合计读数（拆前 1006–1019 行）：被九条拦下的条目数 ＋ 整理之后的原始记录真实状态。 */
function aggregateCountsOf(mod: TopicAgentModule, store: TidyStoreV19, readings: readonly TidySegmentVoteReading[]): {
  readonly blocked: number;
  readonly rawRecordsReading: { readonly segments: number; readonly sentences: number; readonly referenced: number; readonly unreferenced: number };
} {
  const blocked = readings.reduce(
    (sum, reading) => sum + reading.runReadings.reduce((inner, run) => inner + run.blocked, 0),
    0,
  );
  // 〔H330〕原始记录读数（整理之后的真实库状态）：几段／几句／几句被引用／几句没人引用。
  const rawSentences = mod.rawRecordsOf(store).flatMap((record) => record.sentences);
  const rawReferenced = rawSentences.filter((sentence) => sentence.referencedBy.length > 0).length;
  const rawRecordsReading = Object.freeze({
    segments: mod.rawRecordsOf(store).length,
    sentences: rawSentences.length,
    referenced: rawReferenced,
    unreferenced: rawSentences.length - rawReferenced,
  });

  return { blocked, rawRecordsReading };
}

/** 结果装配（拆前 1020–1069 行）：读数原样交出（不重算、不补默）。 */
function segmentsResultOf(input: {
  readonly mod: TopicAgentModule;
  readonly dayKey: string;
  readonly daypart: DaypartName;
  readonly now: number;
  readonly readings: readonly TidySegmentVoteReading[];
  readonly pendingOut: readonly PendingFragment[];
  readonly store: TidyStoreV19;
  readonly alreadyTidied: number;
  readonly pendingMerged: readonly string[];
  readonly calls: number;
  readonly dedupeTotals: TidyDedupeReadingV19;
  readonly skippedTidiedSegments: readonly { segmentId: string; reason: 'alreadyTidied'; identities: number }[];
  readonly expired: ExpiredPools;
}): TidyDaypartSegmentsResult {
  const { mod, dayKey, daypart, now, readings, pendingOut, store, alreadyTidied, pendingMerged, calls, dedupeTotals, skippedTidiedSegments, expired } = input;
  const { blocked, rawRecordsReading } = aggregateCountsOf(mod, store, readings);
  return Object.freeze({
    dayKey,
    daypart,
    closedAt: now,
    readings: Object.freeze(readings),
    pending: Object.freeze(pendingOut),
    store,
    tidied: readings.filter((reading) => reading.resolved > 0).length,
    tidyPending: readings.filter((reading) => reading.groups === 0).length,
    pegged: readings.reduce((sum, reading) => sum + reading.pegged, 0),
    unpegged: readings.reduce((sum, reading) => sum + reading.unpeggedLanded, 0),
    blocked,
    needsReview: readings.reduce((sum, reading) => sum + reading.needsReview, 0),
    alreadyTidied,
    pendingMerged: Object.freeze(pendingMerged),
    promptVersion: mod.TIDY_V19_PROMPT_VERSION,
    calls,
    /** 〔H325〕整批落库的去重合计（追加即定稿：追加／跳过＋漂移计数）。 */
    dedupe: dedupeTotals,
    /** 〔H325·段级定稿〕整段跳过的段数（已定稿的段不重算、不替换、不落盘）。 */
    skippedTidiedSegment: skippedTidiedSegments.length,
    skippedTidiedSegments: Object.freeze(skippedTidiedSegments.map((item) => Object.freeze({ ...item }))),
    unpeggedExpiry: Object.freeze({
      ttlMs: expired.unpeggedTtlMs,
      kept: expired.unpegged.kept,
      dropped: expired.unpegged.dropped,
      droppedIds: expired.unpegged.droppedIds,
      keptIds: expired.unpegged.keptIds,
      expireAt: expired.unpegged.expireAt,
    }),
    tooGenericExpiry: Object.freeze({
      ttlMs: expired.tooGenericTtlMs,
      kept: expired.tooGeneric.kept,
      dropped: expired.tooGeneric.dropped,
      droppedIds: expired.tooGeneric.droppedIds,
      keptIds: expired.tooGeneric.keptIds,
      expireAt: expired.tooGeneric.expireAt,
    }),
    /** 〔H330·ddl〕原始记录：未被引用的句子到期真删；被引用的句子一律留（`keptReferenced`）。 */
    rawExpiry: Object.freeze({
      ttlMs: expired.rawTtlMs,
      kept: expired.raw.kept,
      dropped: expired.raw.dropped,
      keptReferenced: expired.raw.keptReferenced,
      droppedIds: expired.raw.droppedIds,
      keptIds: expired.raw.keptIds,
      droppedSegments: expired.raw.droppedSegments,
    }),
    rawRecords: rawRecordsReading,
  });
}

