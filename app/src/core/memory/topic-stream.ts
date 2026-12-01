/**
 * core/memory/topic-stream.ts —— **话题流式归并**（只比主旨；不聚类、不回改）｜H275
 *
 * ## 口径（H275 简报逐字）
 * 「话题形状：`{ id, 主旨集合[], 首次/最近, 命中次数, 状态 }`。归并规则（**只比主旨，不比名词**）：
 *  ① 新主旨与某话题的**任一**已有主旨：字二元组重叠 ≥ θ 或 云端判"同一件事"（离线演示用）；
 *  ② 命中就挂上去；否则新建话题（该主旨为首条）。
 *  **严格流式**：只与**已存在**话题比较；**不许回改历史、不许全局聚类**。
 *  计数与时间：挂上去时更新 `最近` 与 `命中次数`。」
 *
 * ## 实现要点
 * - **只比主旨**：本件不读词性表、不取名词、不看事件触点——比较面只有 `theme` 字符串；
 * - **严格流式**：主循环里 `topics` 是从空数组逐条长出来的，比较只扫**当前已存在**的话题；
 *   挂载是「追加主旨 + 加命中 + 推最近」，新建是「以该主旨为首条」；已入表的主旨不重写、不迁移；
 * - **θ 必填**：不设隐藏默认值（数值与依据在 `app/data/topic-merge.json`；h275 自检 T1 比对）；
 * - **云端判同一件事**是**可选注入**（`sameEventJudge`）：运行时**不传**（零云端），
 *   只在离线 demo 里传一个由云端判定的回调，用来演示「字面不像、云端判同」这一路；
 * - **不取时钟**：`at` 由调用方给；同一输入序 ⇒ 逐字相同的输出（无随机、无文件、无环境）。
 */

/** 统一抛法（同仓 `core/memory` 风格：`[memory] ` 前缀）。 */
function fail(message: string): never {
  throw new Error(`[memory] ${message}`);
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** 话题 id 前缀（与 `tp:` 事件点话题、`gt:` H274 主旨话题分表共存）。 */
export const TOPIC_STREAM_ID_PREFIX = 'ts:';

/** 一条进入流式归并的主旨。 */
export interface StreamThemeInput {
  readonly eventId: string;
  readonly theme: string;
  /** 事件开始时刻（epoch ms）；本件不取钟。 */
  readonly at: number;
  /** 生成方式（只作读数；运行时应为 `'rule'`）。 */
  readonly source?: 'rule' | 'cloud';
}

/** 一个流式话题：形状逐字照简报。 */
export interface StreamTopic {
  readonly id: string;
  /** 本话题收集到的主旨集合（按挂载序；只追加、不回改）。 */
  readonly themes: readonly string[];
  /** 首次命中时刻（第一条主旨的时刻）。 */
  readonly firstAt: number;
  /** 最近命中时刻（最后一次挂载的时刻）。 */
  readonly lastAt: number;
  /** 命中次数（新建＝1；每次挂上 +1）。 */
  readonly hits: number;
  /** 状态：流式侧只写 `open`（`closed` 归睡眠侧，本件不做）。 */
  readonly state: 'open' | 'closed';
}

/** 一条归并决策（逐条举证用）。 */
export interface StreamDecision {
  readonly eventId: string;
  readonly theme: string;
  readonly outcome: 'attached' | 'created';
  readonly topicId: string;
  /** 最高字二元组相似度（未命中时也记，便于看离 θ 多远）。 */
  readonly bestScore: number;
  /** 取得最高分的那条已存在主旨（新建时为 null）。 */
  readonly bestTheme: string | null;
  /** 命中所依据的路。 */
  readonly by: 'bigram' | 'same-event-judge' | 'none';
}

/** 归并选项。 */
export interface TopicStreamOptions {
  /** θ（字二元组 Jaccard 下限）；**必填**，不设默认值。 */
  readonly theta: number;
  /**
   * 「云端判同一件事」（**离线演示用**）：`(a, b) => boolean`。
   * 运行时**不传**；传了也只在该话题字面未过 θ 时才问，命中即挂（`by:'same-event-judge'`）。
   */
  readonly sameEventJudge?: ((left: string, right: string) => boolean) | null;
  /** id 前缀（默认 `ts:`；主要给自检用）。 */
  readonly idPrefix?: string;
}

/** 归并结果。 */
export interface TopicStreamResult {
  readonly topics: readonly StreamTopic[];
  readonly decisions: readonly StreamDecision[];
  /** 本批事件用了多少条主旨（被拒／空主旨不进来，由调用方另登记）。 */
  readonly themeCount: number;
}

/** 归一化：去空白与标点（只作比较面）。 */
function normalize(text: string): string {
  return text.replace(/[\s。，、！？；：,.!?;:「」“”"'（）()《》【】\-—…·]/gu, '');
}

/** 字二元组集合（归一化后；单字 ⇒ 单元素集合）。 */
function bigramSet(text: string): ReadonlySet<string> {
  const normalized = normalize(text);
  if (normalized.length === 0) return new Set();
  if (normalized.length === 1) return new Set([normalized]);
  const grams = new Set<string>();
  for (let i = 0; i + 1 < normalized.length; i += 1) grams.add(normalized.slice(i, i + 2));
  return grams;
}

/**
 * 两条主旨的**字二元组 Jaccard 相似度**（交/并；任一为空 ⇒ 0）。
 * 与 `theme-of-event.ts` 的 `bigramsOf` 同一归一化口径（两份实现，h275 自检 T6 对齐）。
 */
export function themeSimilarity(left: string, right: string): number {
  if (typeof left !== 'string' || typeof right !== 'string') {
    fail(`themeSimilarity 须为两个字符串：${JSON.stringify([left, right])}`);
  }
  const a = bigramSet(left);
  const b = bigramSet(right);
  if (a.size === 0 || b.size === 0) return 0;
  let shared = 0;
  for (const gram of a) if (b.has(gram)) shared += 1;
  return shared / (a.size + b.size - shared);
}

function assertOptions(options: TopicStreamOptions): void {
  if (!isRecord(options)) fail(`mergeThemeStream.options 须为对象：${JSON.stringify(options)}`);
  const { theta } = options;
  if (typeof theta !== 'number' || !Number.isFinite(theta) || theta < 0 || theta > 1) {
    fail(`theta 须为 0..1 的有限数（数值与依据在 app/data/topic-merge.json）：${JSON.stringify(theta)}`);
  }
  if (options.sameEventJudge !== undefined && options.sameEventJudge !== null && typeof options.sameEventJudge !== 'function') {
    fail(`sameEventJudge 须为函数或省略：${JSON.stringify(options.sameEventJudge)}`);
  }
}

/** 冻结一个话题（返回新对象，不改入参）。 */
function freezeTopic(topic: StreamTopic): StreamTopic {
  return Object.freeze({ ...topic, themes: Object.freeze([...topic.themes]) });
}

/**
 * **流式归并**：主旨按时间序进，话题表出。
 *
 * 每条新主旨：
 * 1. 扫**已存在**话题的**每一条**已有主旨，取最高字二元组相似度；
 * 2. 最高分 ≥ θ ⇒ 挂到该话题（追加主旨、`hits+1`、`lastAt` 更新，`firstAt` 取更早）；
 * 3. 未过 θ 且注入了 `sameEventJudge` ⇒ 按话题创建序问「同一件事」，第一个判是 ⇒ 挂；
 * 4. 都不中 ⇒ 新建话题（该主旨为首条，`hits:1`，`state:'open'`）。
 *
 * **不做的**：不重排、不重算、不合并已有话题、不看未来主旨、不做全局聚类。
 */
export function mergeThemeStream(
  inputs: readonly StreamThemeInput[],
  options: TopicStreamOptions,
): TopicStreamResult {
  if (!Array.isArray(inputs)) fail(`mergeThemeStream.inputs 须为数组：${JSON.stringify(inputs)}`);
  assertOptions(options);
  const theta = options.theta as number;
  const judge = options.sameEventJudge ?? null;
  const prefix = options.idPrefix ?? TOPIC_STREAM_ID_PREFIX;
  if (typeof prefix !== 'string' || prefix.length === 0) fail(`idPrefix 须为非空串：${JSON.stringify(prefix)}`);
  const topics: StreamTopic[] = [];
  const decisions: StreamDecision[] = [];
  let seq = 0;
  for (const [index, input] of inputs.entries()) {
    if (!isRecord(input)) fail(`inputs[${String(index)}] 须为对象：${JSON.stringify(input)}`);
    if (typeof input.eventId !== 'string' || input.eventId.length === 0) {
      fail(`inputs[${String(index)}].eventId 须为非空串：${JSON.stringify(input.eventId)}`);
    }
    if (typeof input.theme !== 'string' || input.theme.length === 0) {
      fail(`inputs[${String(index)}].theme 须为非空串：${JSON.stringify(input.theme)}`);
    }
    if (typeof input.at !== 'number' || !Number.isFinite(input.at)) {
      fail(`inputs[${String(index)}].at 须为有限数：${JSON.stringify(input.at)}`);
    }
    const theme = input.theme.trim();
    if (theme.length === 0) fail(`inputs[${String(index)}].theme 去空白后为空`);
    // ① 只与「已存在」话题比较（循环面上限＝当前 topics.length，不含未来）
    let bestScore = 0;
    let bestTopicIndex = -1;
    let bestTheme: string | null = null;
    for (const [topicIndex, topic] of topics.entries()) {
      for (const existing of topic.themes) {
        const score = themeSimilarity(theme, existing);
        if (score > bestScore) {
          bestScore = score;
          bestTopicIndex = topicIndex;
          bestTheme = existing;
        }
      }
    }
    let by: StreamDecision['by'] = 'none';
    if (bestTopicIndex >= 0 && bestScore >= theta) {
      by = 'bigram';
    } else if (judge !== null) {
      // ② 「云端判同一件事」：只在字面未过 θ 时问，按话题创建序取第一个
      for (const [topicIndex, topic] of topics.entries()) {
        let same = false;
        for (const existing of topic.themes) {
          if (judge(theme, existing)) {
            same = true;
            bestTheme = existing;
            break;
          }
        }
        if (same) {
          bestTopicIndex = topicIndex;
          by = 'same-event-judge';
          break;
        }
      }
    }
    if (by !== 'none' && bestTopicIndex >= 0) {
      const prev = topics[bestTopicIndex];
      // 只追加：主旨集合 +1、命中 +1、最近更新、首次取更早；已有主旨一条不改
      const next = freezeTopic({
        id: prev.id,
        themes: [...prev.themes, theme],
        firstAt: Math.min(prev.firstAt, input.at),
        lastAt: Math.max(prev.lastAt, input.at),
        hits: prev.hits + 1,
        state: prev.state,
      });
      topics[bestTopicIndex] = next;
      decisions.push(Object.freeze({
        eventId: input.eventId,
        theme,
        outcome: 'attached' as const,
        topicId: prev.id,
        bestScore,
        bestTheme,
        by,
      }));
      continue;
    }
    seq += 1;
    const id = `${prefix}${String(seq).padStart(4, '0')}`;
    topics.push(freezeTopic({
      id,
      themes: [theme],
      firstAt: input.at,
      lastAt: input.at,
      hits: 1,
      state: 'open',
    }));
    decisions.push(Object.freeze({
      eventId: input.eventId,
      theme,
      outcome: 'created' as const,
      topicId: id,
      bestScore,
      bestTheme,
      by: 'none' as const,
    }));
  }
  return Object.freeze({
    topics: Object.freeze([...topics]),
    decisions: Object.freeze(decisions),
    themeCount: inputs.length,
  });
}

/** 读数汇总：话题数、挂载／新建计数、单条话题最大命中数（抽查用）。 */
export interface TopicStreamReading {
  readonly topicCount: number;
  readonly attached: number;
  readonly created: number;
  readonly maxHits: number;
  /** 只含 1 条主旨的话题数（「散成碎片」的读数）。 */
  readonly singletonCount: number;
}

export function readingOf(result: TopicStreamResult): TopicStreamReading {
  if (!isRecord(result) || !Array.isArray(result.topics) || !Array.isArray(result.decisions)) {
    fail(`readingOf 需要 mergeThemeStream 的结果：${JSON.stringify(result)}`);
  }
  let attached = 0;
  let created = 0;
  let maxHits = 0;
  let singletonCount = 0;
  for (const topic of result.topics) {
    if (topic.hits === 1) singletonCount += 1;
    if (topic.hits > maxHits) maxHits = topic.hits;
  }
  for (const decision of result.decisions) {
    if (decision.outcome === 'attached') attached += 1;
    else created += 1;
  }
  return Object.freeze({ topicCount: result.topics.length, attached, created, maxHits, singletonCount });
}
