/**
 * core/memory/daypart-close-tidy-queue.ts —— **排队**：待整理事件／推迟片段／时段收尾入参与读数字型，
 * 以及两个整理入口共用的 `buildTidyQueue`（pending 在前、同 id 去重、跨池合并）。
 */

import type { DaypartName } from '../subconscious/daypart.js';
import type { EventSentence } from './theme-of-event.js';
import type { FactFaithfulness, FactFinding, PosTable } from './fact-check.js';
import { fail, isRecord, requireText, requireTime, requireSentences } from './daypart-close-tidy-guards.js';

// ─────────────────────────────────────────────────────────────────────────────
// ② 执行：整理一个时段（注入 askModel，一次只处理 1 个事件）
// ─────────────────────────────────────────────────────────────────────────────

/** 待整理的一个事件（原文不截断：截断只影响喂给模型的上下文）。 */
export interface TidyEvent {
  readonly eventId: string;
  /** 归属时段键（H274 `dayKey#daypart`）。 */
  readonly daypartKey: string;
  readonly sentences: readonly EventSentence[];
}

/** 推迟累积的片段（跨时段带着走；`tidiedAt` 非空＝已整理，不再重复处理）。 */
export interface PendingFragment {
  readonly eventId: string;
  readonly daypartKey: string;
  readonly sentences: readonly EventSentence[];
  /** 进入 pending 的时刻（epoch 毫秒）。 */
  readonly since: number;
  /** 整理完成的时刻；`null`＝未整理。 */
  readonly tidiedAt: number | null;
  /** 上次失败的原因（`null`＝还没试过）。 */
  readonly lastError: string | null;
}

/** 一个话题（新话题以首条主旨命名；`dc:` 前缀与 `ts:`／`tp:`／`gt:` 分表共存）。 */
export interface TidyTopic {
  readonly id: string;
  readonly name: string;
  readonly themes: readonly string[];
  readonly hits: number;
  readonly firstAt: number;
  readonly lastAt: number;
}

/** 模型调用请求（**本件造请求、调用方执行**：网络与密钥都在调用方，本件不碰）。 */
export interface AskModelRequest {
  readonly eventId: string;
  readonly prompt: string;
  readonly promptVersion: string;
  readonly thinking: { readonly type: 'disabled' };
  readonly maxTokens: number;
  readonly temperature: number;
}

/** 模型调用注入（一次一个事件；返回模型原文，本件负责解析与校验）。 */
export type AskModel = (request: AskModelRequest) => Promise<string> | string;

/** 执行入参。 */
export interface TidyDaypartRequest {
  readonly dayKey: string;
  readonly daypart: DaypartName;
  /** 本次收尾的时刻（epoch 毫秒；`tidiedAt` 与话题时间都用它，本件不读时钟）。 */
  readonly now: number;
  /** 上次没整理成的片段（跨时段累积；本件只吃 `tidiedAt === null` 的）。 */
  readonly pendingFragments?: readonly PendingFragment[];
  /** 本时段的事件（与 pending 同 id 的去重，保留本条）。 */
  readonly events: readonly TidyEvent[];
  readonly topics?: readonly TidyTopic[];
  readonly askModel: AskModel;
  /** 词性表（`topicPosOf`；事实校验按它判专名与宾语，本件不新造词表）。 */
  readonly posOf: PosTable;
}

/** 单个事件的整理读数。 */
export interface TidyEventReading {
  readonly eventId: string;
  readonly fromPending: boolean;
  readonly status: 'tidied' | 'rejected' | 'themePending';
  readonly theme: string | null;
  readonly topic: string | null;
  readonly topicCreated: boolean;
  readonly faithfulness: FactFaithfulness | null;
  /** 不成功时的原因（`rejected`／`themePending`）。 */
  readonly reason: string | null;
  readonly error: string | null;
  readonly truncated: boolean;
  readonly sentenceCount: number;
  readonly textChars: number;
  readonly prompt: string;
  readonly rawReply: string | null;
}

/** 被编造校验拦下、保留原文的片段（不静默丢）。 */
export interface RejectedFragment {
  readonly eventId: string;
  readonly daypartKey: string;
  readonly theme: string;
  readonly offenders: readonly FactFinding[];
  readonly texts: readonly string[];
}

/** 一次时段收尾的执行读数。 */
export interface TidyDaypartResult {
  readonly dayKey: string;
  readonly daypart: DaypartName;
  readonly closedAt: number;
  readonly readings: readonly TidyEventReading[];
  readonly tidied: number;
  readonly rejected: number;
  readonly themePending: number;
  readonly alreadyTidied: number;
  /** 上次 pending 里**这次被一起整理**的 eventId（合并的读数额）。 */
  readonly pendingMerged: readonly string[];
  /** 仍未整理的片段（带进下一个时段；`tidiedAt` 全为 `null`）。 */
  readonly pending: readonly PendingFragment[];
  readonly rejectedFragments: readonly RejectedFragment[];
  readonly topics: readonly TidyTopic[];
}

/**
 * 〔H323〕事件句子 → 切群／整理用的句子：**原样透传 `t`**（epoch 秒），缺省时不写这个键。
 *
 * 只挑 `text`／`speaker`／`t` 三格（与 `theme-of-event.ts:EventSentence`、`topic-agent.ts:TidySentence`
 * 同形；`id` 等事件抽取侧的字段不进这一层）。改前这里只拼 `speaker`／`text`，把上游带下来的 `t`
 * 丢在事件→整理的这一步，`splitClauses` 规则②（同人时间差 > 阈值才断）因此在产品链永不触发。
 */
export function tidySentenceOf(sentence: EventSentence): EventSentence {
  return Object.freeze({
    ...(sentence.speaker === undefined ? {} : { speaker: sentence.speaker }),
    ...(sentence.t === undefined ? {} : { t: sentence.t }),
    text: sentence.text,
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// 〔v19 段链仍在用〕排队（`buildTidyQueue`）：pending 在前、同 id 去重、跨池合并。
//   —— 这段**没有**随 H277 旧链归档：`tidyDaypartSegments` 与 `daypart-close-topic-line` 都还在用它。
// ─────────────────────────────────────────────────────────────────────────────

export interface TidyQueueItem {
  readonly eventId: string;
  readonly daypartKey: string;
  readonly sentences: readonly EventSentence[];
  readonly fromPending: boolean;
  readonly since: number;
}

/** 排队读数：待整理顺序 ＋ 已整理（tidiedAt 非空）的 eventId。 */
export interface TidyQueue {
  readonly queue: readonly TidyQueueItem[];
  readonly alreadyTidied: readonly string[];
}

/**
 * **排队**（时段收尾整理的两个入口共用）：pending 里未整理的在前、本时段事件在后，同 id 只留一份。
 * 纯函数：只读入参、不调模型、不读时钟。
 */
export function buildTidyQueue(request: Pick<TidyDaypartRequest, 'now' | 'events' | 'pendingFragments'>): TidyQueue {
  if (!isRecord(request)) fail(`buildTidyQueue 入参须为对象：${JSON.stringify(request)}`);
  const now = requireTime(request.now, 'buildTidyQueue.now');
  if (!Array.isArray(request.events)) fail(`buildTidyQueue.events 须为数组：${JSON.stringify(request.events)}`);

  // pending：只吃未整理的；已整理（tidiedAt 非空）直接落走，不重复处理。
  const pendingIn: readonly unknown[] = request.pendingFragments === undefined ? [] : request.pendingFragments;
  if (!Array.isArray(pendingIn)) fail(`buildTidyQueue.pendingFragments 须为数组：${JSON.stringify(pendingIn)}`);
  const alreadyTidied: string[] = [];
  const pendingOpen: PendingFragment[] = [];
  for (const fragment of pendingIn) {
    if (!isRecord(fragment)) fail(`pendingFragments[] 须为对象：${JSON.stringify(fragment)}`);
    const eventId = requireText(fragment.eventId, 'pendingFragments[].eventId');
    const daypartKey = requireText(fragment.daypartKey, 'pendingFragments[].daypartKey');
    const sentences = requireSentences(fragment.sentences, 'pendingFragments[].sentences');
    const tidiedAt = fragment.tidiedAt === undefined ? null : fragment.tidiedAt;
    if (tidiedAt !== null && (typeof tidiedAt !== 'number' || !Number.isFinite(tidiedAt))) {
      fail(`pendingFragments[].tidiedAt 须为有限数或 null：${JSON.stringify(tidiedAt)}`);
    }
    const since = typeof fragment.since === 'number' && Number.isFinite(fragment.since) ? fragment.since : null;
    const lastError = typeof fragment.lastError === 'string' ? fragment.lastError : null;
    const normalized: PendingFragment = Object.freeze({
      eventId,
      daypartKey,
      sentences,
      since: since === null ? now : since,
      tidiedAt: tidiedAt as number | null,
      lastError,
    });
    if (normalized.tidiedAt === null) pendingOpen.push(normalized);
    else alreadyTidied.push(normalized.eventId);
  }

  const eventsById = new Map<string, TidyEvent>();
  for (const event of request.events as readonly unknown[]) {
    if (!isRecord(event)) fail(`events[] 须为对象：${JSON.stringify(event)}`);
    const eventId = requireText(event.eventId, 'events[].eventId');
    const daypartKey = requireText(event.daypartKey, 'events[].daypartKey');
    const sentences = requireSentences(event.sentences, 'events[].sentences');
    if (eventsById.has(eventId)) fail(`events[] 里 eventId 重复：${JSON.stringify(eventId)}`);
    eventsById.set(eventId, Object.freeze({ eventId, daypartKey, sentences }));
  }
  const pendingIds = new Set(pendingOpen.map((fragment) => fragment.eventId));

  const queue: TidyQueueItem[] = [];
  for (const fragment of pendingOpen) {
    const fresh = eventsById.get(fragment.eventId);
    queue.push(Object.freeze({
      eventId: fragment.eventId,
      daypartKey: fresh === undefined ? fragment.daypartKey : fresh.daypartKey,
      sentences: fresh === undefined ? fragment.sentences : fresh.sentences,
      fromPending: true,
      since: typeof fragment.since === 'number' && Number.isFinite(fragment.since) ? fragment.since : now,
    }));
  }
  for (const event of eventsById.values()) {
    if (pendingIds.has(event.eventId)) continue; // 已在 queue 里（去重；不重复整理）
    queue.push(Object.freeze({ eventId: event.eventId, daypartKey: event.daypartKey, sentences: event.sentences, fromPending: false, since: now }));
  }
  return Object.freeze({ queue: Object.freeze(queue), alreadyTidied: Object.freeze(alreadyTidied) });
}
