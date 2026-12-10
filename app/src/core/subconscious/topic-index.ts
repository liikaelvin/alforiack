/**
 * core/subconscious/topic-index.ts —— **话题层（实时侧）**：取名、指向三步、按主键查询（H172·tp）
 *
 * ## 口径（逐条带出处；本件不自定算法）
 * - 所有者口径：**话题＝一条记录＋指向**，不搞归并算法；归并放到睡眠整理（本件不做归并、不改事件层判据）。
 * - 话题名：从事件的**触点**里取 **1–3 个名词性成分**（H172 简报；词性表复用既有
 *   `token-dictionary.ts` 的 `pos` 标签，`pos` 以 `n` 开头＝名词性）。**取不到就跳过，不硬造。**
 * - 指向判定**只三步，不做语义**（H172 简报原文）：
 *   ① 名字精确命中 ⇒ 指向已有（名字或别名逐字相等）；
 *   ② 否则触点（此处＝从触点取出的名词成分）与候选话题的 `name/aliases` 求重叠，**≥2 个相同** ⇒ 指向；
 *   ③ 都不中 ⇒ 新建。
 * - 查询 `topicsOfEvent`／`eventsOfTopic` **按主键取列表**：索引从冻结的 `topics` 数组身份建一次
 *   （`WeakMap`，同 `model.ts:validatedCollections` 手法），查询不再扫 `points`／`scenes`／`topics`。
 *
 * ## 结构性说明（团队构造，可调；均在报告里申报）
 * 1. **话题 id ＝ `tp:<name>`**：名字在话题内唯一（第①步保证同名不再新建）⇒ id 确定性、可复算；
 *    改名后 id 不变属下一单（H173）范围，本件不做别名表。
 * 2. **别名不追加**：指向既有话题时只追加 `eventPointIds`／`hits`／`firstAt`／`lastAt`，**不改** `name/aliases`
 *    ——「话题就是一条记录」，多出来的名词成分不并进去（避免第二套归并算法）。
 * 3. **`state` 实时侧只写 `open`**：新建是 `open`；指向既有话题也置 `open`（它又活跃了）。`closed` 归睡眠侧。
 * 4. **重叠候选的择一**：候选按「重叠数最多 → 话题 id 码位序」择一（确定性；不是语义判断）。
 * 5. **幂等**：某事件 id 已被任何话题指向 ⇒ 跳过（不加 `hits`、不动时刻）——重复调用不产生重复指向。
 * 6. 本件**不取时钟**（`now` 由调用方给）、不读文件／环境、不调模型；入参 `Store` 一个字段都不改，
 *    返回的新 `Store` 只换 `topics`（其余四个集合身份不变，`model.ts:storeWithTopics`）。
 *
 * ## 未决（如实申报，见 `app/reports/h172-topic-layer.md`）
 * - 单字名词（`饭`／`鱼`）**未过滤**：简报没有给「多长才算名词性成分」的下限，本件不自定阈值；
 *   是否需要跳过单字，属所有者口径（计划 R4 建议跳过，但那会引入本件没有依据的常数）。
 * - 「触点与 name/aliases 重叠」本件按「从触点取出的名词成分 ∩ name/aliases」实现（简报同句的「触点」指那 1–3 个成分）；
 *   若所有者原意是「触点原串与别名逐字相同」，索引键换成触点原串即可，三步不变。
 * - 睡眠侧的**归并**（同义话题合并／closed 收口）不在本件。
 */

import {
  assertMemoryPoint,
  assertStore,
  makeTopic,
  storeTopics,
  storeWithTopics,
  type MemoryPoint,
  type Store,
  type Topic,
} from './model.js';

/** 统一抛法（同仓风格：前缀标模块，不兜底）。 */
function fail(message: string): never {
  throw new Error(`[subconscious] ${message}`);
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const codeSort = (left: string, right: string): number => (left < right ? -1 : left > right ? 1 : 0);

/** 话题 id 前缀（团队构造第 1 条：`tp:<name>`）。 */
export const TOPIC_ID_PREFIX = 'tp';

/** 一个事件最多取几个名词性成分作话题名（H172 简报「1–3 个」）。 */
export const TOPIC_NOUN_MAX = 3;

/** 指向判定第②步的重叠下限（H172 简报「≥2 个触点相同」）。 */
export const TOPIC_OVERLAP_MIN = 2;

function assertText(value: unknown, where: string): string {
  if (typeof value !== 'string' || value.length === 0) fail(`${where} 须为非空串：${JSON.stringify(value)}`);
  return value;
}

/**
 * 词性表的**最长词形长度**（窗口上界＝表里最长那个词形，不是拍的常数）。
 * 按表对象身份缓存：同一份 `posOf` 只扫一次键（30 186 形）。
 */
const longestFormCache = new WeakMap<object, number>();

function longestFormOf(posOf: ReadonlyMap<string, string>): number {
  const key = posOf as unknown as object;
  const cached = longestFormCache.get(key);
  if (cached !== undefined) return cached;
  let longest = 1;
  for (const form of posOf.keys()) if (form.length > longest) longest = form.length;
  longestFormCache.set(key, longest);
  return longest;
}

/**
 * 从触点里取**名词性成分**：对每个触点串做「窗口最长匹配」（窗口上界＝词性表最长词形），
 * 命中 `pos` 以 `n` 开头的词形 ⇒ 留；同一触点内按词形码位序、跨触点按原序去重；最多 `TOPIC_NOUN_MAX` 个。
 *
 * 不复用 `sense-group.ts:segmentWords`：它每次调用都重排整张词表（30 186 形），逐事件调用是 O(N log N)；
 * 本件只做 Map 查词（窗口 ≤ 表内最长词形）。
 */
export function nounFormsOf(touchpoints: readonly string[], posOf: ReadonlyMap<string, string>): readonly string[] {
  if (!Array.isArray(touchpoints)) fail(`nounFormsOf.touchpoints 须为字符串数组：${JSON.stringify(touchpoints)}`);
  if (posOf === null || typeof posOf !== 'object' || typeof posOf.get !== 'function' || typeof posOf.keys !== 'function') {
    fail('nounFormsOf.posOf 须为词性表（ReadonlyMap<string,string>）');
  }
  const longest = longestFormOf(posOf);
  const out: string[] = [];
  const seen = new Set<string>();
  for (const [index, touchpoint] of touchpoints.entries()) {
    const text = assertText(touchpoint, `nounFormsOf.touchpoints[${index}]`);
    const forms: string[] = [];
    let at = 0;
    while (at < text.length) {
      let matched: string | null = null;
      const longestHere = Math.min(longest, text.length - at);
      for (let length = longestHere; length >= 1; length -= 1) {
        const form = text.slice(at, at + length);
        const pos = posOf.get(form);
        if (pos !== undefined && pos.length > 0 && pos.startsWith('n')) {
          matched = form;
          break;
        }
      }
      if (matched === null) {
        at += 1;
        continue;
      }
      forms.push(matched);
      at += matched.length;
    }
    forms.sort(codeSort);
    for (const form of forms) {
      if (seen.has(form)) continue;
      seen.add(form);
      out.push(form);
      if (out.length >= TOPIC_NOUN_MAX) return Object.freeze(out);
    }
  }
  return Object.freeze(out);
}

/** 一次登记请求（`now` 与词性表都由调用方给；本件不读时钟／文件）。 */
export interface TopicIndexRequest {
  /** 本次登记时刻（绝对时刻，单位由调用方统一）。 */
  readonly now: number;
  /** 词性表（`token-dictionary.ts:posByForm` 的结果；键＝词形，值＝jieba 词性标签）。 */
  readonly posOf: ReadonlyMap<string, string>;
  /** 要登记的事件点（＝`growSceneEvents` 的 `created`；本件只认这些 id，不扫全库）。 */
  readonly eventPoints: readonly MemoryPoint[];
}

/** 一个事件的处置结果（外部仪器可复算：候选、重叠、指向都留名）。 */
export type TopicOutcome =
  | 'created'
  | 'pointed-existing'
  | 'pointed-by-overlap'
  | 'skipped-already-indexed'
  | 'skipped-no-noun';

export interface TopicDecision {
  readonly eventPointId: string;
  readonly outcome: TopicOutcome;
  readonly topicId: string | null;
  readonly name: string | null;
  readonly aliases: readonly string[];
  /** 第②步命中的重叠名词（空数组＝不是靠重叠指向）。 */
  readonly evidence: readonly string[];
}

/** 一次登记的结果（新 `Store` ＋ 新话题表 ＋ 逐事件读数；原 `Store` 不动）。 */
export interface TopicIndexResult {
  readonly store: Store;
  readonly topics: readonly Topic[];
  readonly decisions: readonly TopicDecision[];
}

/**
 * **登记话题**（只处理 `request.eventPoints` 这几个事件；幂等）。
 *
 * 三步判定的输入只有：事件触点的名词成分、既有话题的 `name/aliases`、既有指向。
 * 不扫 `store.points`／`store.scenes`（事件点由调用方直接给）；既有话题的候选集来自
 * 「名词 → 话题 id」倒排表（从 `topics` 建，O(话题数)），不是全表比对。
 */
export function indexTopics(store: Store, request: TopicIndexRequest): TopicIndexResult {
  assertStore(store);
  if (!isRecord(request)) fail(`indexTopics.request 须为对象：${JSON.stringify(request)}`);
  if (typeof request.now !== 'number' || !Number.isFinite(request.now)) {
    fail(`indexTopics.now 须为有限数：${JSON.stringify(request.now)}`);
  }
  if (request.posOf === null || typeof request.posOf !== 'object' || typeof request.posOf.get !== 'function') {
    fail('indexTopics.posOf 须为词性表（ReadonlyMap<string,string>）');
  }
  if (!Array.isArray(request.eventPoints)) fail('indexTopics.eventPoints 须为数组');

  const base = storeTopics(store);
  const working = new Map<string, Topic>();
  const order: string[] = [];
  /** 名词（name／aliases）→ 话题 id 的倒排表（候选集只从这里来）。 */
  const byForm = new Map<string, string[]>();
  /** 话题 id → 它的名词集（name＋aliases；指向时不追加，故建一次即终态）。 */
  const nounsById = new Map<string, Set<string>>();
  /** 事件点 id → 指向它的话题 id（幂等判据＋查询索引）。 */
  const eventToTopicIds = new Map<string, string[]>();
  const pushTo = (map: Map<string, string[]>, key: string, id: string): void => {
    const list = map.get(key);
    if (list === undefined) map.set(key, [id]);
    else if (!list.includes(id)) list.push(id);
  };
  for (const topic of base) {
    working.set(topic.id, topic);
    order.push(topic.id);
    const forms = [topic.name, ...topic.aliases];
    for (const form of forms) pushTo(byForm, form, topic.id);
    nounsById.set(topic.id, new Set(forms));
    for (const eventId of topic.eventPointIds) pushTo(eventToTopicIds, eventId, topic.id);
  }

  const decisions: TopicDecision[] = [];
  for (const [index, point] of request.eventPoints.entries()) {
    if (typeof point !== 'object' || point === null) fail(`indexTopics.eventPoints[${index}] 须为事件点对象`);
    assertMemoryPoint(point);
    if (point.level !== 'sentence') {
      fail(`indexTopics.eventPoints[${index}] 不是事件点（level 须为 sentence）：${point.id}/${point.level}`);
    }
    const eventPointId = point.id;
    if ((eventToTopicIds.get(eventPointId) ?? []).length > 0) {
      decisions.push(Object.freeze({
        eventPointId,
        outcome: 'skipped-already-indexed' as const,
        topicId: null,
        name: null,
        aliases: Object.freeze([]),
        evidence: Object.freeze([]),
      }));
      continue;
    }
    const nouns = nounFormsOf(point.touchpoints, request.posOf);
    if (nouns.length === 0) {
      decisions.push(Object.freeze({
        eventPointId,
        outcome: 'skipped-no-noun' as const,
        topicId: null,
        name: null,
        aliases: Object.freeze([]),
        evidence: Object.freeze([]),
      }));
      continue;
    }
    const name = nouns[0] as string;
    const aliases = Object.freeze(nouns.slice(1));

    // ① 名字精确命中（名字或别名逐字相等）⇒ 指向已有。
    let targetId: string | null = null;
    let outcome: TopicOutcome = 'pointed-existing';
    let evidence: readonly string[] = Object.freeze([]);
    const exact = byForm.get(name) ?? [];
    if (exact.length > 0) {
      // 名字与别名交叉时可能有多条命中：取 id 码位序最小那条（确定性；不是语义判断）。
      targetId = [...exact].sort(codeSort)[0] as string;
    } else {
      // ② 触点名词与候选话题 name/aliases 重叠 ≥2 ⇒ 指向（候选只从倒排表来）。
      const candidates = new Set<string>();
      for (const noun of nouns) for (const id of byForm.get(noun) ?? []) candidates.add(id);
      let best: { readonly id: string; readonly overlap: number } | null = null;
      for (const id of candidates) {
        const topicNouns = nounsById.get(id);
        if (topicNouns === undefined) continue;
        const shared = nouns.filter((noun) => topicNouns.has(noun));
        if (shared.length < TOPIC_OVERLAP_MIN) continue;
        const better = best === null
          || shared.length > best.overlap
          || (shared.length === best.overlap && codeSort(id, best.id) < 0);
        if (!better) continue;
        best = { id, overlap: shared.length };
        evidence = Object.freeze(shared);
      }
      if (best !== null) {
        targetId = best.id;
        outcome = 'pointed-by-overlap';
      }
    }

    if (targetId !== null) {
      const topic = working.get(targetId);
      if (topic === undefined) fail(`indexTopics：指向的话题不在表里：${targetId}`);
      working.set(targetId, makeTopic({
        ...topic,
        eventPointIds: [...topic.eventPointIds, eventPointId],
        firstAt: Math.min(topic.firstAt, request.now),
        lastAt: Math.max(topic.lastAt, request.now),
        hits: topic.hits + 1,
        state: 'open',
      }));
      pushTo(eventToTopicIds, eventPointId, targetId);
      decisions.push(Object.freeze({
        eventPointId,
        outcome,
        topicId: targetId,
        name,
        aliases,
        evidence,
      }));
      continue;
    }

    // ③ 都不中 ⇒ 新建。
    const id = `${TOPIC_ID_PREFIX}:${name}`;
    if (working.has(id)) fail(`indexTopics：话题 id 已存在但名字/别名/重叠都没命中（不应发生）：${id}`);
    const created = makeTopic({
      id,
      name,
      aliases,
      eventPointIds: [eventPointId],
      firstAt: request.now,
      lastAt: request.now,
      hits: 1,
      state: 'open',
    });
    working.set(id, created);
    order.push(id);
    for (const form of [name, ...aliases]) pushTo(byForm, form, id);
    nounsById.set(id, new Set([name, ...aliases]));
    pushTo(eventToTopicIds, eventPointId, id);
    decisions.push(Object.freeze({
      eventPointId,
      outcome: 'created' as const,
      topicId: id,
      name,
      aliases,
      evidence: Object.freeze([]),
    }));
  }

  const topics = Object.freeze(order.map((id) => {
    const topic = working.get(id);
    if (topic === undefined) fail(`indexTopics：话题表里缺 ${id}`);
    return topic;
  }));
  return Object.freeze({
    store: storeWithTopics(store, topics),
    topics,
    decisions: Object.freeze(decisions),
  });
}

/** 查询用的只读索引（按冻结的 `topics` 数组身份缓存一次；内容不可变 ⇒ 索引不会失效）。 */
interface TopicLookup {
  readonly byId: Map<string, Topic>;
  readonly eventToTopicIds: Map<string, readonly string[]>;
}

const lookupCache = new WeakMap<readonly Topic[], TopicLookup>();

/** 取（或建）查询索引：只读 `store.topics`，不碰 `points`／`scenes`／`details`。 */
function lookupOf(store: Store): TopicLookup {
  const topics = storeTopics(store);
  const cached = lookupCache.get(topics);
  if (cached !== undefined) return cached;
  const byId = new Map<string, Topic>();
  const eventToTopicIds = new Map<string, string[]>();
  for (const topic of topics) {
    byId.set(topic.id, topic);
    for (const eventId of topic.eventPointIds) {
      const list = eventToTopicIds.get(eventId);
      if (list === undefined) eventToTopicIds.set(eventId, [topic.id]);
      else list.push(topic.id);
    }
  }
  const lookup: TopicLookup = Object.freeze({ byId, eventToTopicIds });
  lookupCache.set(topics, lookup);
  return lookup;
}

/**
 * **指向某个事件点的话题**（入参是**事件点 id**；计划 D4 订正了提案的签名笔误）。
 * O(1) 查主键 + O(k) 拷贝；未知 id ⇒ 空数组（不抛）。
 */
export function topicsOfEvent(store: Store, eventPointId: string): readonly Topic[] {
  const id = assertText(eventPointId, 'topicsOfEvent.eventPointId');
  const lookup = lookupOf(store);
  const topicIds = lookup.eventToTopicIds.get(id);
  if (topicIds === undefined) return Object.freeze([]);
  return Object.freeze(topicIds.map((topicId) => {
    const topic = lookup.byId.get(topicId);
    if (topic === undefined) fail(`topicsOfEvent：索引指向的话题不在表里：${topicId}`);
    return topic;
  }));
}

/**
 * **某个话题指向的事件点 id 列表**（O(1) 查主键 + O(k) 拷贝；未知话题 ⇒ 空数组，不抛）。
 */
export function eventsOfTopic(store: Store, topicId: string): readonly string[] {
  const id = assertText(topicId, 'eventsOfTopic.topicId');
  const topic = lookupOf(store).byId.get(id);
  return topic === undefined ? Object.freeze([]) : Object.freeze([...topic.eventPointIds]);
}
