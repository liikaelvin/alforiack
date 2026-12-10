/**
 * core/subconscious/gist-topic.ts —— 〔H274·dp〕**主旨归并话题**（流式；不全局聚类、不回改历史）
 *
 * ## 口径（H274 简报逐字）
 * 「事件成型后提炼**主旨**（一句），用主旨归并话题：**流式**，新主旨只与**已存在话题的主旨集合**比较，
 *  像则挂、不像则新建。**不许做全局聚类、不许回改历史。**」
 *
 * 实现：
 * - 输入＝**按时间序**的事件（`Event.gist` 已由切分器提炼好：提事句首个分句原文片段，不调模型）；
 * - 逐事件推进：把新主旨与该话题**已存在**的 `gists` 逐一比，`similarity = 字面二元组 Jaccard`；
 *   最高分 ≥ `GIST_SIMILARITY_MIN` ⇒ 挂到该话题（追加 `gist`／`eventIds`，`hits+1`，`lastAt` 更新）；
 *   否则新建话题；
 * - **只追加、不回改**：已入话题的主旨不被重写、不被迁移；比较面只含「当时已经存在」的话题；
 * - 不调模型、不读文件、不取随机；相同事件序 ⇒ 逐字相同的话题表。
 *
 * ## 话题命名空间
 * 本件产出的话题 id 前缀 `gt:`（gist-topic），与既有「事件点话题」（`tp:`，`topic-index.ts`）**分表共存**：
 * 调用方只替换 `gt:` 这一段，`tp:` 话题原样保留。`eventPointIds` 为空数组（本件不绑事件点），
 * 指向事件走 `eventIds`（H274 新增可选键）。
 */

import { makeTopic, storeTopics, type Event, type Store, type Topic } from './model.js';

/** 本件产出的话题 id 前缀。 */
export const GIST_TOPIC_PREFIX = 'gt:';

/** 字面相似度阈值（二元组 Jaccard；团队构造·可调，见报告「本单没做的事」）。 */
export const GIST_SIMILARITY_MIN = 0.5;

/** 一条归并决策（供读数与逐例举证）。 */
export interface GistTopicDecision {
  readonly eventId: string;
  readonly gist: string;
  readonly outcome: 'attached' | 'created';
  readonly topicId: string;
}

/** 归并结果：`gt:` 话题全表 ＋ 逐事件决策。 */
export interface GistTopicResult {
  readonly topics: readonly Topic[];
  readonly decisions: readonly GistTopicDecision[];
}

/** 归一化：去空白与标点（只作比较面，不改写落盘的主旨原文）。 */
function normalizeGist(text: string): string {
  return text.replace(/[\s。，、！？；：,.!?;:「」“”"'（）()《》【】\-—…·]/gu, '');
}

/** 字面二元组集合（归一化后；单字 ⇒ 单元素集合）。 */
function bigramsOf(text: string): ReadonlySet<string> {
  const normalized = normalizeGist(text);
  if (normalized.length === 0) return new Set();
  if (normalized.length === 1) return new Set([normalized]);
  const grams = new Set<string>();
  for (let i = 0; i + 1 < normalized.length; i += 1) grams.add(normalized.slice(i, i + 2));
  return grams;
}

/** Jaccard 相似度（两集合都空 ⇒ 0；都不为空时取交并比）。 */
export function gistSimilarity(a: string, b: string): number {
  const left = bigramsOf(a);
  const right = bigramsOf(b);
  if (left.size === 0 || right.size === 0) return 0;
  let shared = 0;
  for (const gram of left) if (right.has(gram)) shared += 1;
  return shared / (left.size + right.size - shared);
}

/**
 * 流式归并：事件序进、话题表出。**新主旨只与已存在话题的主旨集合比较**（`existingTopics` 的原样比较面）；
 * 不做全局聚类、不回改已入表的主旨。
 */
export function mergeTopicsByGist(events: readonly Event[]): GistTopicResult {
  const topics: Topic[] = [];
  const gistSets = new Map<string, readonly string[]>();
  const decisions: GistTopicDecision[] = [];
  let seq = 0;
  for (const event of events) {
    const gist = typeof event.gist === 'string' ? event.gist.trim() : '';
    if (gist.length === 0) continue; // 旧形状事件没有主旨 ⇒ 不进话题层（不硬造）
    let bestId: string | null = null;
    let best = 0;
    for (const topic of topics) {
      const gists = gistSets.get(topic.id) ?? [];
      for (const existing of gists) {
        const score = gistSimilarity(gist, existing);
        if (score > best) {
          best = score;
          bestId = topic.id;
        }
      }
    }
    if (bestId !== null && best >= GIST_SIMILARITY_MIN) {
      const index = topics.findIndex((topic) => topic.id === bestId);
      const prev = topics[index];
      const known = gistSets.get(prev.id) ?? [];
      // `gists` 是集合语义（`assertTextList` 去重）⇒ 同一主旨重复命中只加 `hits`，不重复落项。
      const gists = known.includes(gist) ? known : [...known, gist];
      const next = makeTopic({
        ...prev,
        eventIds: [...(prev.eventIds ?? []), event.id],
        gists,
        firstAt: Math.min(prev.firstAt, event.startAt),
        lastAt: Math.max(prev.lastAt, event.endAt),
        hits: prev.hits + 1,
      });
      topics[index] = next;
      gistSets.set(prev.id, gists);
      decisions.push({ eventId: event.id, gist, outcome: 'attached', topicId: prev.id });
    } else {
      seq += 1;
      const id = `${GIST_TOPIC_PREFIX}${String(seq).padStart(4, '0')}`;
      const created = makeTopic({
        id,
        name: gist,
        aliases: [],
        eventPointIds: [],
        eventIds: [event.id],
        gists: [gist],
        firstAt: event.startAt,
        lastAt: event.endAt,
        hits: 1,
        state: 'open',
      });
      topics.push(created);
      gistSets.set(id, [gist]);
      decisions.push({ eventId: event.id, gist, outcome: 'created', topicId: id });
    }
  }
  return Object.freeze({
    topics: Object.freeze(topics),
    decisions: Object.freeze(decisions),
  });
}

/** 从 `Store` 里摘掉 `gt:` 话题（其余话题原样；供重放时替换本段，不碰 `tp:`）。 */
export function withoutGistTopics(store: Store): readonly Topic[] {
  return storeTopics(store).filter((topic) => !topic.id.startsWith(GIST_TOPIC_PREFIX));
}
