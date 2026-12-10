/**
 * core/subconscious/event-segmenter.ts —— 〔H274·dp〕**时段内流式事件切分器**（取代 H176 v3 的「情景内启承转合」）
 *
 * ## 所有者口径（H274 简报逐字）
 * 「一天分成几个时段。每个时段的对话内容就挂在时段里面。连情景都不要了。很合理：他上午说的，下午说的，
 *  睡前说的。熬夜说的。」
 * 「事件（时段内：提事开 · 兑现关）」⇒ 切分只剩两个判断：
 * 1. **边界**：命中「提事」（`TOPIC_OPEN_TABLE`：还有一件／有件事／先说／补上／我还想过／另外）⇒ 开新事件；
 *    其余一律 append 到当前事件。**承／转不再是标记**（`headBuffer` 的 H170 残留路径已删）。
 * 2. **关闭**：命中「兑现」（`EVENT_EDGE_TABLES.DONE`）⇒ 事件状态置 `closed`（不再产生期待）。
 *    `AGREE`／`SAME`／`NEG` 这类「合」**不再参与边界**，也不再是状态标记——这是 H272 里
 *    「A 句 14／句 24 早切」那条冲突被消掉的原因。
 *
 * ## 与 H176/H273 的差别（本单只做这一层简化）
 * - **所属＝时段键**（`daypartKey = dayKey#daypart`）：`push` 只吃时间戳派生的键；时段断（键变化）⇒ 先关旧事件，
 *   事件**不跨时段**。
 * - 每个时段的**第一句**开该时段第一个事件（时段是容器；容器里总要装东西）。
 * - 删掉：`sceneId`／`belongs()`／`ANAPHORA_RE` 判据／`THOUGHT_MARKS` 否决启／`PROMISE` 同承诺／
 *   `topicOpen` 优先级分支——「提事」自身就是边界，不再与「本事件是否已合」纠缠。
 * - 保留（不属于本次简化面）：单句事件并回（H170）、独白解散／头挂／尾挂（H196）、期待生成（H176）。
 *
 * ## 纪律
 * 不读时钟／不读文件／不取随机（`t` 由调用方给）；已关闭事件不被后续 `push` 改动；
 * 时段判断只吃时间戳（本件不自算时段，`daypartKey` 由调用方用 `daypart.ts` 算好）。
 */

import type { Event, EventState, Expectation } from './model.js';
import { assertExpectation, makeEvent, makeExpectation } from './model.js';
import { EVENT_EDGE_TABLES, TOPIC_OPEN_TABLE } from './event-points.js';

/* ───────── 标记表：集中一处（H274 起只剩两张） ───────── */

/**
 * 切分用的**两张表**：
 * - `raise`（提事）＝`TOPIC_OPEN_TABLE`（表串与逐词依据在 `event-points.ts`）；命中即开新事件；
 * - `fulfill`（兑现）＝`EVENT_EDGE_TABLES.DONE`；命中即把当前事件置为 `closed`。
 *
 * `legacyKai`／`legacyHe` 只作**读数与旧调用方兼容**，不参与本件判据（`Q`／`PROMISE`／`AGREE`／`SAME`／
 * `NEG` 已退出切分链，见文件头）。
 */
export const EVENT_MARK_TABLES = Object.freeze({
  raise: Object.freeze(['TOPIC_OPEN'] as const),
  fulfill: Object.freeze(['DONE'] as const),
  legacyKai: Object.freeze(['Q', 'PROMISE'] as const),
  legacyHe: Object.freeze(['AGREE', 'SAME', 'NEG', 'DONE'] as const),
});

/** 「晚安」保底：含「晚安」的句子不作提事（收束语，沿用 H176 保底）。 */
export const GOODNIGHT_MARK = '晚安';

/** 〔H197·回指〕已退出切分链（H274 删 `belongs()` 时一并摘除）；保留导出只为旧调用方不炸。 */
export const ANAPHORA_RE = /(那条|那件|那个|那家|那句|那次|那天|这事|这句|这个|这家|这次|这些|那些|刚才|上次|上面|前面|它)/;

/** 〔H196·seg〕思考类标记：**已不参与切分**（H274「事件只留提事／兑现」）；保留导出作旧调用方兼容。 */
export const THOUGHT_MARKS = Object.freeze(['我想', '我觉得', '会不会', '要是', '不知道', '怕', '猜', '也许'] as const);

const THOUGHT_RE = new RegExp(THOUGHT_MARKS.join('|'));

/** 〔H196·seg〕强动作标记：**已不参与切分**；保留导出作旧调用方兼容。 */
export const ARRANGEMENT_MARKS = Object.freeze(['答应', '说好', '保证', '约好', '明天', '回头', '等下', '等我', '一定'] as const);

/** 提事表（`TOPIC_OPEN_TABLE`，表串与逐词依据在 `event-points.ts`）。 */
const RAISE_RE = new RegExp(TOPIC_OPEN_TABLE);
/** 兑现表（H163 冻结表 `DONE`）。 */
const FULFILL_RE = new RegExp(EVENT_EDGE_TABLES.DONE);

/** 一句输入（切分器只认这四个字段；**时段键由调用方用 `daypart.ts` 算**，本件不自算）。 */
export interface SegmenterSentence {
  readonly id: string;
  /** 时段键（`dayKey#daypart`）。 */
  readonly daypartKey: string;
  /** epoch 秒（只用来落 `startAt`／`endAt`；本件不取时钟）。 */
  readonly t: number;
  readonly text: string;
  /**
   * 〔H196·seg〕说话人（**可选**：旧调用方不给 ⇒ 不判独白）。
   * 只用于「独白」判据（整条事件是否只有一方发言）；本件不解释它的取值域。
   */
  readonly speaker?: string;
}

/** 注入项：内容名词取法（词性表在调用方，本件不读文件）。 */
export interface SegmenterDeps {
  readonly nounsOf: (text: string) => readonly string[];
}

/** 一步推进的动作（供 trace 与仪器读数）。`none`＝此句不进任何事件（只可能是独白解散后悬空）。 */
export type PushAction = 'open' | 'append' | 'close-open' | 'none';

/** 一步推进的读数。 */
export interface PushTrace {
  readonly sentenceId: string;
  readonly action: PushAction;
  /** 本句的归属事件 id（`open`／`close-open` ⇒ 新事件；`none` ⇒ `null`）。 */
  readonly eventId: string | null;
  /** 本步关掉的事件 id（没有 ⇒ `null`）。 */
  readonly closedEventId: string | null;
  readonly closedReason: CloseReason | null;
  readonly isRaise: boolean;
  readonly isFulfill: boolean;
  readonly stateAfter: EventState;
}

/** 关闭原因：时段断／下一个提事／收口。 */
export type CloseReason = 'daypart-break' | 'next-raise' | 'final';

/** 收口结果。 */
export interface SegmenterResult {
  readonly events: readonly Event[];
  readonly expectations: readonly Expectation[];
  /** 〔H196·seg〕独白挂接读数（只报事实，不改事件表）。 */
  readonly stats: SegmenterStats;
}

/** 一条独白挂接记录（供读数与逐例举证：独白句 → 并到了哪个事件、在第几位）。 */
export interface MonologueAttachment {
  readonly sentenceIds: readonly string[];
  readonly eventId: string;
  /** 在目标事件 `sentenceIds` 里的起始下标（头挂 ⇒ `0`；尾挂 ⇒ 原长度）。 */
  readonly index: number;
  /** 挂接方式：`head`＝并到下一个开口事件的头部；`tail`＝并到时段末尾事件的尾部。 */
  readonly where: 'head' | 'tail';
}

/** 〔H196·seg〕独白读数。 */
export interface SegmenterStats {
  /** 被判为独白、进过 pending 的句子数。 */
  readonly monologueSentenceCount: number;
  /** 以「并到下一事件头部」收场的挂接次数／句数。 */
  readonly headAttachedEventCount: number;
  readonly headAttachedSentenceCount: number;
  /** 以「并到时段末尾事件尾部」收场的挂接次数／句数。 */
  readonly tailAttachedEventCount: number;
  readonly tailAttachedSentenceCount: number;
  /** 时段结束仍 pending、且该时段一个事件都没有 ⇒ 只计数（不造事件；`orphanSentenceIds` 是那几句的 id）。 */
  readonly orphanMonologues: number;
  readonly orphanSentenceIds: readonly string[];
  /** **只列有效记录**：目标事件随后也被解散（连挂）的记录不计入 `attachments`，只计数到 `supersededAttachments`。 */
  readonly attachments: readonly MonologueAttachment[];
  readonly supersededAttachments: number;
}

/** 进行中的事件（内部可变；关的时候才造冻结的 `Event`）。 */
interface OpenEvent {
  readonly id: string;
  readonly daypartKey: string;
  readonly sentenceIds: string[];
  seenFulfill: boolean;
  startAt: number;
  endAt: number;
  topicKey: string | null;
}

/**
 * 判「提事」：命中 `TOPIC_OPEN`，且不含「晚安」。
 * （H274 起这是**唯一**的事件边界；`Q`／`PROMISE` 不再参与。）
 */
export function isRaiseSentence(text: string): boolean {
  if (text.includes(GOODNIGHT_MARK)) return false;
  return RAISE_RE.test(text);
}

/**
 * 判「兑现」：命中 `DONE`（H163 冻结表：给了／到了／发了／做了／好了／办完／搞定／送来／解决／成了／结束／完事）。
 * 只把事件状态置 `closed`、不再生成期待；**不作边界**。
 */
export function isFulfillSentence(text: string): boolean {
  return FULFILL_RE.test(text);
}

/**
 * 〔兼容别名〕H176／H191 自检与旧调用方仍 import 这两个名字。
 * 语义已按 H274 收窄：`isKaiSentence` ≡ {@link isRaiseSentence}，`isHeSentence` ≡ {@link isFulfillSentence}；
 * **不再出现在切分器判据里**（本文件只调用新名字）。
 */
export function isKaiSentence(text: string): boolean {
  return isRaiseSentence(text);
}

/** 〔兼容别名〕见 {@link isKaiSentence}。 */
export function isHeSentence(text: string): boolean {
  return isFulfillSentence(text);
}

/** 〔兼容别名〕`isRaiseSentence` 的旧名。 */
export function isTopicOpenSentence(text: string): boolean {
  return isRaiseSentence(text);
}

/** 判「思考句」（只作读数／旧调用方兼容；H274 起不参与切分）。 */
export function isThoughtSentence(text: string): boolean {
  return THOUGHT_RE.test(text);
}

/**
 * 事件主旨（一句：这里发生了什么）：取事件内**第一条提事句**的第一个分句（没有提事句 ⇒ 首句第一个分句），
 * 去首尾空白、最多 40 字。纯规则、不调模型、不改写内容（只截取原句片段）。
 */
export function gistOfTexts(texts: readonly string[]): string {
  if (texts.length === 0) throw new Error('[subconscious] 事件主旨.文本 不能为空');
  const anchor = texts.find((text) => isRaiseSentence(text)) ?? texts[0];
  const clause = anchor.split(/[。！？；\n]/u)[0].trim();
  const gist = clause.length > 0 ? clause : anchor.trim();
  return gist.length > 40 ? gist.slice(0, 40) : gist;
}

/** 流式事件切分器：逐句 `push`，末了 `close`。 */
export class EventSegmenter {
  private readonly nounsOf: (text: string) => readonly string[];
  private readonly events: Event[] = [];
  private readonly expectations: Expectation[] = [];
  private readonly daypartOfSentence = new Map<string, string>();
  private cur: OpenEvent | null = null;
  /** 已定状态、但只有 1 句、等本时段下一个事件承接的暂存事件（见 `closeEvent`）。 */
  private pending: Event | null = null;
  /** 本时段里还没挂出去、等下一个事件开口的**独白**句（H196；H274 起不再收承／转残留）。 */
  private headBuffer: SegmenterSentence[] = [];
  private readonly attachments: MonologueAttachment[] = [];
  private readonly orphanSentenceIds: string[] = [];
  private monologueSentenceCount = 0;
  private headAttachedEventCount = 0;
  private headAttachedSentenceCount = 0;
  private tailAttachedEventCount = 0;
  private tailAttachedSentenceCount = 0;
  private lastDaypart: string | null = null;
  private seq = 0;

  constructor(deps: SegmenterDeps) {
    this.nounsOf = deps.nounsOf;
  }

  /** 喂一句。返回这一步的读数（动作／归属／状态）。 */
  push(sentence: SegmenterSentence): PushTrace {
    if (typeof sentence.id !== 'string' || sentence.id.length === 0) throw new Error('[subconscious] 切分.句子.id 须为非空串');
    // 〔兼容〕H176 旧自检仍传 `sceneId`；产品链只用 `daypartKey`。旧字段只作「作用域键」被原样使用。
    const legacyKey = (sentence as unknown as { sceneId?: string }).sceneId;
    const daypartKey = typeof sentence.daypartKey === 'string' && sentence.daypartKey.length > 0
      ? sentence.daypartKey
      : typeof legacyKey === 'string' && legacyKey.length > 0 ? legacyKey : '';
    if (daypartKey.length === 0) {
      throw new Error('[subconscious] 切分.句子.daypartKey 须为非空串（时段键由调用方用 daypart.ts 算）');
    }
    if (!Number.isFinite(sentence.t)) throw new Error('[subconscious] 切分.句子.t 须为有限数（epoch 秒）');
    const scoped: SegmenterSentence = { ...sentence, daypartKey };
    this.daypartOfSentence.set(sentence.id, daypartKey);
    this.sentenceOf.set(sentence.id, scoped);
    this.speakerOf.set(sentence.id, sentence.speaker);

    // ① 时段断：先关旧（reason=daypart-break）；再收旧时段仍 pending 的独白（尾挂／orphan）。
    let closedEventId: string | null = null;
    let closedReason: CloseReason | null = null;
    if (this.cur !== null && this.cur.daypartKey !== daypartKey) {
      closedEventId = this.closeEvent('daypart-break');
      closedReason = 'daypart-break';
    }
    if (this.lastDaypart !== daypartKey) {
      if (this.lastDaypart !== null) this.flushHeadBuffer(this.lastDaypart);
      this.lastDaypart = daypartKey;
    }

    // ② 本时段还没有事件：第一句就开（时段是容器，容器里总要装东西）。
    if (this.cur === null) {
      this.openEvent(scoped);
      return this.trace(scoped, 'open', closedEventId, closedReason);
    }

    const raise = isRaiseSentence(sentence.text);
    // ③ 命中「提事」⇒ 先关当前事件，再开新事件（**唯一的边界**）。
    if (raise) {
      const closed = this.closeEvent('next-raise');
      this.openEvent(scoped);
      return this.trace(scoped, 'close-open', closed, 'next-raise');
    }
    // ④ 其余一律 append；命中「兑现」只把状态置 closed。
    this.append(this.cur, scoped);
    return this.trace(scoped, 'append', closedEventId, closedReason);
  }

  /** 收口（必调一次；幂等，第二次返回同一份结果）。 */
  close(): SegmenterResult {
    if (this.cur !== null) this.closeEvent('final');
    if (this.lastDaypart !== null) this.flushHeadBuffer(this.lastDaypart);
    if (this.pending !== null) {
      // 收口时仍没有承接者的单句事件 ⇒ 保留为独立事件（H170「保留 1 个」）。
      const event = this.pending;
      this.pending = null;
      this.events.push(event);
      if (event.state === 'open') this.addExpectation(event);
    }
    return {
      events: Object.freeze([...this.events]),
      expectations: Object.freeze([...this.expectations]),
      stats: this.stats(),
    };
  }

  /* ───────── 内部 ───────── */

  private trace(
    sentence: SegmenterSentence,
    action: PushAction,
    closedEventId: string | null,
    closedReason: CloseReason | null,
  ): PushTrace {
    const cur = this.cur;
    return Object.freeze({
      sentenceId: sentence.id,
      action,
      eventId: cur === null ? null : cur.id,
      closedEventId,
      closedReason,
      isRaise: isRaiseSentence(sentence.text),
      isFulfill: isFulfillSentence(sentence.text),
      stateAfter: cur === null ? 'open' : cur.seenFulfill ? 'closed' : 'open',
    });
  }

  private openEvent(sentence: SegmenterSentence): void {
    this.seq += 1;
    const id = `ev-${sentence.daypartKey}-${this.seq}`;
    // 〔H196·seg〕pending 独白并到本事件**头部**（`sentenceIds` 前插，顺序＝入库序）。
    const buffered = this.headBuffer.splice(0);
    const head = buffered.length > 0 ? [...buffered, sentence] : [sentence];
    if (buffered.length > 0) {
      this.headAttachedEventCount += 1;
      this.headAttachedSentenceCount += buffered.length;
      this.attachments.push({ sentenceIds: buffered.map((s) => s.id), eventId: id, index: 0, where: 'head' });
    }
    const first = head[0];
    const nouns = this.nounsOf(first.text);
    this.cur = {
      id,
      daypartKey: sentence.daypartKey,
      sentenceIds: head.map((s) => s.id),
      // 状态只由「兑现」置位；开场句自己命中也算。
      seenFulfill: isFulfillSentence(sentence.text),
      startAt: first.t,
      endAt: sentence.t,
      topicKey: nouns.length > 0 ? nouns[0] : null,
    };
  }

  private append(cur: OpenEvent, sentence: SegmenterSentence): void {
    cur.sentenceIds.push(sentence.id);
    cur.endAt = sentence.t;
    if (isFulfillSentence(sentence.text)) cur.seenFulfill = true;
  }

  /**
   * 关掉当前事件：定状态、按「单句不建事件」处置；**未见兑现 ⇒ 生成期待**（H274 口径）。
   */
  private closeEvent(_reason: CloseReason): string {
    const cur = this.cur as OpenEvent;
    this.cur = null;
    const made = this.buildEvent(cur);
    // 〔H196·seg〕**独白（对话结构判据）**：整条事件只有一个说话人、没有对方回应 ⇒ 不成事件，
    // 其句子进 pending 等下一个事件开口（或时段收口时并到表尾／记 orphan）。
    if (isMonologueEvent(made, this.speakerOf)) {
      this.pushMonologue(cur.sentenceIds);
      return made.id;
    }
    const lastIndex = this.events.length - 1;
    const hasPrevious = lastIndex >= 0 && this.events[lastIndex].daypartKey === cur.daypartKey;

    if (cur.sentenceIds.length > 1) {
      // 多句事件：先承接暂存的单句事件（作为前缀），再入表。
      const event = this.pending !== null && this.pending.daypartKey === cur.daypartKey ? this.absorb(this.pending, made) : this.flushPending(made);
      this.events.push(event);
      if (event.state === 'open') this.addExpectation(event);
      return event.id;
    }
    if (hasPrevious) {
      this.mergeIntoLast(made, lastIndex);
      return this.events[lastIndex].id;
    }
    // 表头单句：同时段的另一个暂存单句 ⇒ 先合并；否则先把旧暂存落成事件，再自己顶上暂存位。
    if (this.pending !== null && this.pending.daypartKey === cur.daypartKey) {
      this.pending = this.absorb(this.pending, made);
    } else {
      const event = this.flushPending(made);
      this.pending = event;
    }
    return made.id;
  }

  /** 造冻结事件（逐句核对「不跨时段」；主旨在这里提炼）。 */
  private buildEvent(cur: OpenEvent): Event {
    const texts = cur.sentenceIds.map((id) => this.sentenceOf.get(id)?.text ?? '');
    return makeEvent(
      {
        id: cur.id,
        daypartKey: cur.daypartKey,
        sentenceIds: cur.sentenceIds,
        state: cur.seenFulfill ? 'closed' : 'open',
        startAt: cur.startAt,
        endAt: cur.endAt,
        topicKey: cur.topicKey,
        gist: gistOfTexts(texts),
      },
      (sentenceId) => this.daypartOfSentence.get(sentenceId) as string,
    );
  }

  /** 把单句事件并进表尾（后接），状态取「或」。 */
  private mergeIntoLast(made: Event, lastIndex: number): void {
    const prev = this.events[lastIndex];
    const mergedState: EventState = prev.state === 'closed' || made.state === 'closed' ? 'closed' : 'open';
    const merged = this.rebuild({
      ...prev,
      sentenceIds: [...prev.sentenceIds, ...made.sentenceIds],
      state: mergedState,
      endAt: Math.max(prev.endAt, made.endAt),
      topicKey: prev.topicKey ?? made.topicKey,
    });
    this.events[lastIndex] = merged;
    this.dropExpectationOf(prev.id);
    if (mergedState === 'open') this.addExpectation(merged);
  }

  /** 多句事件先承接暂存的单句事件（作前缀）；两个暂存单句合成一个也走这里（同一操作）。 */
  private absorb(head: Event, tail: Event): Event {
    this.pending = null;
    return this.rebuild({
      ...tail,
      sentenceIds: [...head.sentenceIds, ...tail.sentenceIds],
      state: head.state === 'closed' || tail.state === 'closed' ? 'closed' : 'open',
      startAt: Math.min(head.startAt, tail.startAt),
      topicKey: tail.topicKey ?? head.topicKey,
    });
  }

  /** 把暂存的单句事件落成独立事件（没有承接者时的最后一手），再把 `made` 顶上暂存位。 */
  private flushPending(made: Event): Event {
    if (this.pending !== null && this.pending.daypartKey !== made.daypartKey) {
      this.events.push(this.pending);
      if (this.pending.state === 'open') this.addExpectation(this.pending);
      this.pending = null;
    }
    return made;
  }

  /** 按给定字段重造事件（并回／承接都走这一处，保证逐句时段核对不丢；主旨按新句集重取）。 */
  private rebuild(event: Event): Event {
    const texts = event.sentenceIds.map((id) => this.sentenceOf.get(id)?.text ?? '');
    return makeEvent(
      { ...event, gist: gistOfTexts(texts) },
      (sentenceId) => this.daypartOfSentence.get(sentenceId) as string,
    );
  }

  private dropExpectationOf(eventId: string): void {
    const index = this.expectations.findIndex((x) => x.eventId === eventId);
    if (index >= 0) this.expectations.splice(index, 1);
  }

  /** 生成一条期待：内容取该事件里**最后一条「提事」句**的原文（取不到 ⇒ 首句原文）。 */
  private addExpectation(event: Event): void {
    const text = this.lastRaiseOf(event);
    const expectation = makeExpectation({
      id: `ex-${event.id}`,
      eventId: event.id,
      topicId: null,
      text,
      sentenceIds: event.sentenceIds,
      at: event.endAt,
    });
    assertExpectation(expectation);
    this.expectations.push(expectation);
  }

  /** 事件里最后一条「提事」句的原文（取不到 ⇒ 首句原文）。原文来自 `push` 时登记的句子。 */
  private lastRaiseOf(event: Event): string {
    let found: string | null = null;
    for (const sentenceId of event.sentenceIds) {
      const text = this.sentenceOf.get(sentenceId)?.text;
      if (text !== undefined && isRaiseSentence(text)) found = text;
    }
    if (found !== null) return found;
    return this.sentenceOf.get(event.sentenceIds[0])?.text ?? event.sentenceIds[0];
  }

  /** 〔H196·seg〕把解散掉的独白事件句子塞进 pending（顺序＝入库序）。 */
  private pushMonologue(sentenceIds: readonly string[]): void {
    for (const sentenceId of sentenceIds) {
      const sentence = this.sentenceOf.get(sentenceId);
      if (sentence === undefined) continue;
      this.headBuffer.push(sentence);
      this.monologueSentenceCount += 1;
    }
  }

  /**
   * 〔H196·seg〕时段收口：仍 pending 的独白并到**该时段最后一个事件的尾部**；该时段一个事件都没有
   * ⇒ 记 `orphanMonologues`（不造事件）。
   */
  private flushHeadBuffer(daypartKey: string): void {
    const monologue = this.headBuffer.splice(0);
    if (monologue.length === 0) return;
    const lastIndex = this.events.length - 1;
    if (lastIndex < 0 || this.events[lastIndex].daypartKey !== daypartKey) {
      for (const sentence of monologue) this.orphanSentenceIds.push(sentence.id);
      return;
    }
    const prev = this.events[lastIndex];
    const index = prev.sentenceIds.length;
    const merged = this.rebuild({
      ...prev,
      sentenceIds: [...prev.sentenceIds, ...monologue.map((s) => s.id)],
      endAt: Math.max(prev.endAt, monologue[monologue.length - 1].t),
    });
    this.events[lastIndex] = merged;
    // 表尾事件被拉长 ⇒ 它的期待跟着重建（`sentenceIds`／`at` 不许指向旧形状）。
    this.dropExpectationOf(prev.id);
    if (merged.state === 'open') this.addExpectation(merged);
    this.tailAttachedEventCount += 1;
    this.tailAttachedSentenceCount += monologue.length;
    this.attachments.push({ sentenceIds: monologue.map((s) => s.id), eventId: merged.id, index, where: 'tail' });
  }

  /** 独白读数（`close()` 里汇总；只报事实）。 */
  private stats(): SegmenterStats {
    const alive = new Set(this.events.map((event) => event.id));
    const attachments = this.attachments.filter((a) => alive.has(a.eventId));
    return Object.freeze({
      monologueSentenceCount: this.monologueSentenceCount,
      headAttachedEventCount: this.headAttachedEventCount,
      headAttachedSentenceCount: this.headAttachedSentenceCount,
      tailAttachedEventCount: this.tailAttachedEventCount,
      tailAttachedSentenceCount: this.tailAttachedSentenceCount,
      orphanMonologues: this.orphanSentenceIds.length,
      orphanSentenceIds: Object.freeze([...this.orphanSentenceIds]),
      attachments: Object.freeze(attachments),
      supersededAttachments: this.attachments.length - attachments.length,
    });
  }

  private readonly sentenceOf = new Map<string, SegmenterSentence>();
  private readonly speakerOf = new Map<string, string | undefined>();
}

/**
 * 〔H196·seg〕**独白事件判据**（对话结构，不看提事表）：整条事件的说话人只有一个、且都已知。
 * 取不到说话人（旧调用方不给 `speaker`）⇒ 一律不算独白。
 */
function isMonologueEvent(event: Event, speakerOf: ReadonlyMap<string, string | undefined>): boolean {
  const speakers = new Set<string>();
  for (const sentenceId of event.sentenceIds) {
    const speaker = speakerOf.get(sentenceId);
    if (speaker === undefined) return false;
    speakers.add(speaker);
  }
  return speakers.size === 1;
}
