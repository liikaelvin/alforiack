/**
 * core/memory/daypart-close-tidy-land.ts —— **整理执行·落库件**：逐段跑模型（单跑直采）、按投票结果落桩／进太泛池、
 * pending 交接。判定与顺序照拆前逐字不变（模型口／桩表／词性表都由调用方注入，本件不自己发请求）。
 */

import type { EventSentence } from './theme-of-event.js';
import type { PosTable } from './fact-check.js';
import type { PendingFragment, TidyQueueItem } from './daypart-close-tidy-queue.js';
import type { TidyAskModelV19, TidyDedupeReadingV19, TidyPegTableV19, TidySegmentReadingV19, TidySegmentVoteV19, TidyStoreV19 } from './daypart-close-tidy-segments-types.js';
import { emptyDedupeReading } from './daypart-close-tidy-dedupe.js';


/** 落定的一条摘要（与 `topic-agent.ts:TidySummaryOut` 同形；结构相同即可赋）。 */
export interface LandedSummary {
  readonly summary: string;
  readonly sentences: readonly number[];
  readonly face: string;
  readonly peg: string;
  readonly ties: number;
  readonly also: string;
  readonly why: string;
}

type TopicAgentModule = typeof import('./topic-agent.js');
type TidyRunModule = typeof import('./tidy-run.js');

export interface RunSegmentAttemptsInput {
  readonly mod: TopicAgentModule;
  readonly singleRun: TidyRunModule;
  readonly item: TidyQueueItem;
  readonly sentences: readonly EventSentence[];
  readonly askModel: TidyAskModelV19;
  readonly promptBody: string;
  readonly pegs: TidyPegTableV19;
  readonly posOf: PosTable;
  readonly now: number;
  readonly runsPerSegment: number;
  readonly attemptsPerRun: number;
  readonly segmentParams: { readonly summaryMaxChars: number; readonly maxTokens: number; readonly reasoningEffort: string; readonly temperature: number };
}

/** 逐段跑模型（单跑直采）并把结果折成投票读数；返回本段读数与调用次数（订单的累加在调用方）。 */
export async function runSegmentAttempts(input: RunSegmentAttemptsInput): Promise<{
  readonly runReadings: TidySegmentReadingV19[];
  readonly singleObservations: import('./tidy-run.js').SingleRunObservation[];
  readonly voted: TidySegmentVoteV19;
  readonly calls: number;
}> {
  const { mod, singleRun, item, sentences, askModel, promptBody, pegs, posOf, now, runsPerSegment, attemptsPerRun, segmentParams } = input;
  let calls = 0;
  const runReadings: TidySegmentReadingV19[] = [];
  /** 〔memory-v2·R4〕单跑直采的观测（投票机已删；这里直接按 `tidy-run.ts` 的口径折结果）。 */
  const singleObservations: import('./tidy-run.js').SingleRunObservation[] = [];
  for (let run = 1; run <= runsPerSegment; run += 1) {
    // 〔H330〕不再注入 clauseGroups：模型自己决定写几条摘要、各引哪几句（可漏、可重叠）。
    const result = await mod.tidySegment(
      { segmentId: item.eventId, daypartKey: item.daypartKey, at: now, sentences },
      { askModel, promptBody, pegs, posOf, at: now, maxAttempts: attemptsPerRun, params: segmentParams },
    );
    calls += result.attempts.length;
    runReadings.push(result);
    if (runsPerSegment === 1) {
      /**
       * 〔memory-v2·R4×R3 的冲突修法〕**单跑不再经过投票机**。
       *
       * `tidy-vote.ts:tidyRunOf` 的 `requireSummaryLike` 要求 `summary 须为非空串`；
       * 而提示词 v22 起摘要**一律空串** ⇒ 走投票机那条路会**直接抛**（整段整理失败，真机必踩）。
       * 单跑（`runs=1`，所有者 2026-11-29「单跑直采」）本来也不需要投票：
       * 直接按 `tidy-run.ts:singleRunOf` 的口径折成结果（与 `voteTidy([run])` 逐字段等价，已对拍）。
       */
      for (const summary of result.summaries as readonly {
        readonly summary?: unknown; readonly sentences?: readonly number[];
        readonly face?: unknown; readonly peg?: unknown; readonly ties?: unknown;
      }[]) {
        const sentencesOfRow = Array.isArray(summary.sentences) ? summary.sentences : [];
        singleObservations.push(Object.freeze({
          runId: 'run-1',
          groupKey: sentencesOfRow.join(','),
          face: typeof summary.face === 'string' ? summary.face : '',
          peg: typeof summary.peg === 'string' ? summary.peg : '',
          ties: typeof summary.ties === 'number' && Number.isFinite(summary.ties) ? summary.ties : 0,
          summary: typeof summary.summary === 'string' ? summary.summary : '',
          sentences: Object.freeze([...sentencesOfRow]) as readonly number[],
        }));
      }
      if (result.tidyPending) singleObservations.length = 0;
    }
  }
  const voted = singleRun.singleRunOf({
    runId: 'run-1',
    observations: Object.freeze([...singleObservations]) as readonly import('./tidy-run.js').SingleRunObservation[],
    failure: null,
  });
  return { runReadings, singleObservations, voted, calls };
}

export interface LandSegmentSummariesInput {
  readonly mod: TopicAgentModule;
  readonly pegs: TidyPegTableV19;
  readonly now: number;
  readonly item: TidyQueueItem;
  readonly sentences: readonly EventSentence[];
  readonly voted: TidySegmentVoteV19;
  readonly store: TidyStoreV19;
}

/** 投票定下来的群 ⇒ 打引用标记（未成条池的原始记录）⇒ 按身份键落桩（追加即定稿：只追加或跳过）。 */
export function landSegmentSummaries(input: LandSegmentSummariesInput): {
  readonly store: TidyStoreV19;
  readonly landedSummaries: readonly LandedSummary[];
  readonly dedupe: TidyDedupeReadingV19;
} {
  const { mod, item, sentences, voted, now, pegs } = input;
  let store = input.store;
    const resolved = voted.perGroup.filter((group) => group.resolved);
    const landedSummaries = resolved.map((group) => Object.freeze({
      summary: group.summary,
      sentences: group.sentences,
      face: group.face,
      peg: group.peg,
      ties: group.ties,
      also: '',
      why: '',
    }));
    // 〔H330〕摘要写入时**打引用标记**：落定的每条摘要把它引用的句号记进原始记录的 `referencedBy`
    // （身份键与落库同一支 `tidyEntryIdentityOf`，所以「哪条摘要引了这句」在库里对得上）。
    if (landedSummaries.length > 0) {
      const marked = mod.markRawReferenced(store, {
        segmentId: item.eventId,
        references: landedSummaries.map((summary) => Object.freeze({
          summaryId: mod.tidyEntryIdentityOf({ segmentId: item.eventId, sentences: summary.sentences }),
          sentences: summary.sentences,
        })),
      });
      store = marked.store;
    }
    // 〔H324〕落桩走带读数的版本：同段重跑按身份键（`tidyEntryIdentityOf`）三态处置，计数进读数。
    let dedupe = emptyDedupeReading();
    if (landedSummaries.length > 0) {
      const applied = mod.applyTidySegmentDetailed(store, {
        segmentId: item.eventId,
        daypartKey: item.daypartKey,
        at: now,
        status: 'tidied',
        tidyPending: false,
        summaries: Object.freeze(landedSummaries),
        items: Object.freeze([]),
        checks: Object.freeze([]),
        parseMode: 'raw',
        repairs: Object.freeze([]),
        attempts: Object.freeze([]),
        errors: Object.freeze([]),
        lastError: null,
        rawReply: null,
        pegged: 0,
        unpegged: 0,
        blocked: 0,
        // 〔H330〕这里是「投票已定」的合成读数（不是某一跑的原始回复）：摘要条数就是落定的处数，
        // 覆盖只如实记「这些摘要引到了几句」——不判够不够（可漏是合法的）。
        coverage: Object.freeze({
          sentences: sentences.length,
          summaries: landedSummaries.length,
          referenced: new Set(landedSummaries.flatMap((summary) => [...summary.sentences])).size,
          unreferenced: sentences.length - new Set(landedSummaries.flatMap((summary) => [...summary.sentences])).size,
        }),
      }, pegs);
      store = applied.store;
      dedupe = applied.reading;
    }
  return { store, landedSummaries, dedupe };
}

export interface LandTooGenericInput {
  readonly mod: TopicAgentModule;
  readonly singleRun: TidyRunModule;
  readonly item: TidyQueueItem;
  readonly voted: TidySegmentVoteV19;
  readonly now: number;
  readonly store: TidyStoreV19;
  readonly ttl: { readonly tooGenericTtlMs: number };
}

/** 判不了的处 ⇒ 太泛（不兜底落桩、不设复投）：进太泛池（按身份键去重，到期真删）。 */
export function landTooGeneric(input: LandTooGenericInput): { readonly store: TidyStoreV19; readonly reading: TidyDedupeReadingV19 } {
  const { mod, singleRun, item, voted, now, ttl } = input;
  let store = input.store;
    // 〔memory-v2·R4〕太泛池条目：单跑直采口径（与旧 `tooGenericItemsOf` 同形；单跑下恒空）。
    const genericItems = singleRun.tooGenericItemsOfSingle(voted, item.eventId, now, ttl.tooGenericTtlMs);
    const genericApplied = mod.appendTooGenericDetailed(store, genericItems);
    store = genericApplied.store;
  return { store, reading: genericApplied.reading };
}

/** pending 交接：一整段没拿到可用结果 ⇒ 原文进 pending；否则若是 pending 合并来的 ⇒ 记合并读数。 */
export function segmentPendingOf(input: {
  readonly item: TidyQueueItem;
  readonly voted: TidySegmentVoteV19;
  readonly runReadings: readonly TidySegmentReadingV19[];
  readonly landedSummaries: readonly LandedSummary[];
}): { readonly pending?: PendingFragment; readonly pendingMergedId?: string } {
  const { item, voted, runReadings, landedSummaries } = input;
  const out: { pending?: PendingFragment; pendingMergedId?: string } = {};
  if (voted.stats.groups === 0) {
    // 一整段都没拿到任何可用结果（N 跑全失败）：原文保留，进 pending 等下次。
    const lastError = runReadings.map((reading) => reading.lastError).filter((error) => error !== null).join('；');
    out.pending = (Object.freeze({
      eventId: item.eventId,
      daypartKey: item.daypartKey,
      sentences: Object.freeze([...item.sentences]),
      since: item.since,
      tidiedAt: null,
      lastError: lastError === '' ? '未拿到可用回复（N 跑全失败）' : lastError,
    }));
  } else if (item.fromPending && landedSummaries.length > 0) {
    out.pendingMergedId = item.eventId;
  }
  return out;
}

