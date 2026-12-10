/**
 * core/subconscious/model.ts —— 记忆 v2「心云」数据模型（第一批／S1；口径＝批任务 S1 简报）
 *
 * ## 出处（不新造口径）
 * - `team/memory-v2-structure.md` §一：保存单位＝原文，计量单位＝意群；§四：情景＝一次相处，成云＝共享情境标记＋无中断；
 *   §五：记忆点＝最小单位是一个意群，分 `sense`／`sentence`／`concept` 三层，带触点集／绑定／强度（＝比例）／最近点亮时刻；
 *   §三：绝对时间只用于算遗忘；§七：侵蚀按每条细节自己的 Δt（`f` 为 0–1 比例）。
 * - 批任务 S1 简报：五个类型（`SenseGroup`／`Detail`／`MemoryPoint`／`Scene`／`Store`）＋构造函数；
 *   **本阶段不落盘**；纯函数、零副作用。
 *
 * ## 本件只做形状与构造（不实现逻辑）
 * 本件**不含**：切分（S2 的 `sense-group.ts`）、入库与成云（S3 的 `ingest.ts`）、落盘、读盘、
 * 读系统时钟、读环境变量、调模型。构造与校验以外的运算一律在本件之外。
 *
 * ## 数值纪律（RULES §0.1「单一事实源」／§1「自陈不算」）
 * - 本件**不出现任何拍的常数**：`f` 的取值域 `0–1`、`hitCount ÷ seenCount` 的「比例」口径均来自上引设计件；
 *   校验里出现的 `0`／`1` 是**区间端点**，不是阈值。
 * - 时刻 `t`／`opensAt`／`lastLitAt` 一律**由调用方给**（绝对时刻，单位由调用方统一），本件不取 `Date.now()`。
 * - 「强度」不在此计算（它是派生比例，不存成字段；字段只有 `hitCount`／`seenCount` 两个计数）。
 *
 * ## 校验口径
 * 构造 = **先校验再冻结**：键必须**逐字齐全且不多键**（同仓 `core/cache/types.ts` 风格），
 * 不合法则抛 `[subconscious] …`，**不兜底、不补默认值、不静默去重**（重复项视同错误，交由调用方说清）。
 *
 * ## 〔H107·tm〕新增可选键：`Detail.source`（第三条可选键）
 * `team/spec-context-retrieval.md:93`「一条链：**思考 → 一句结论 → 进记忆（来源＝thinking）**」⇒ 细节需要一个
 * **来源**格。原提案「记忆细节来源字段加一个 `thinking` 值」在本仓**没有现成字段可加**（`DETAIL_KEYS` 里没有来源格）
 * ⇒ 按 W1 加 `emotionTags` 的同一手法**新增可选键**：旧库没有这个键**必须仍读得进**（进 `DETAIL_OPTIONAL_KEYS`）。
 * - **取值域本件不封闭**：`team/spec-cognition-todo.md:18` 明写「来源有哪几种……**未获确认**」⇒ 本件只校验
 *   「非空串」，并把**已登记的那一个值**放在常量 `DETAIL_SOURCE_THINKING`；其余取值待所有者裁定（不改判据）。
 * - 缺这个键 ＝ 这条细节**没有来源记录**（旧库／写入侧没给）⇒ **不带、不补默认值**（不拿 `'user'` 之类顶上）。
 *
 * ## 〔H91·fw〕第二个可选键：`Detail.forgetting`
 * `team/spec-forgetting.md:12`「算在每个细节上，不写在每个意群上」⇒ 遗忘载荷挂在 `Detail` 上，
 * 与 W1 的 `emotionTags` **同一手法**（可选键、旧库照读、`assertKeysWithOptional`）：
 * - 三个字段：`weight`／`shock`／`consolidationLevel`（**没有数值口径**：巩固级别走既有
 *   `core/memory/consolidation-level.ts` 的三值校验，`weight` 只判有限数，**不设上下界**）；
 * - 情绪标签**不在这里**（在 `emotionTags`，由写入侧的 H19 路径写；本件不代拟「无情绪」）；
 * - 缺这个键 ＝ 这条细节还没有载荷（旧库／写入侧没注入）⇒ **不带、不补默认值**。
 *
 * ## 〔H172·tp〕第五个集合：`Store.topics`（派生结构，不占 schema 版本）
 * 话题＝**一条记录＋指向**（所有者口径）；旧库（四键）没有这个键 ⇒ `assertStore` 走 `assertKeysWithOptional`
 * 放行、`storeTopics` 归一到空表；写入一律走 `storeWithTopics`（校验＋冻结）。事件登记与指向判定在
 * `./topic-index.ts`，本件只提供形状、构造与两个 Store 级操作。
 */

import { requireConsolidationLevel } from '../memory/consolidation-level.js';
import type { ConsolidationLevel } from './detail-forgetting-payload.js';

/** 统一抛法（同仓风格：前缀标模块，不兜底）。 */
function fail(message: string): never {
  throw new Error(`[subconscious] ${message}`);
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * 〔H151〕校验通过后**原地深度冻结**一个值（数组／对象逐层）。
 *
 * 为什么在这里冻：`assert*` 的判据是「形状合法且不再变」，但读盘得到的 `Store` 是普通 JSON 对象；
 * 不冻结就不能用 WeakSet 记「已校验」（对象随时可能被改写，跳过校验会降安全性）。
 * 逐字段校验**通过之后**才冻 ⇒ 判据不降，只是把「已校验」这个事实变成不可反驳的（冻结不可逆）。
 */
/**
 * 〔H154·刀2〕本件**整棵冻过**的对象（只在「子节点已全部处理完、自己也已冻结」之后登记）。
 * 冻结不可逆 ⇒ 登记过的节点连子节点都不会再变 ⇒ 再遇到它可 O(1) 返回，不必重走整棵。
 * 注意：只登记**本函数亲自走完**的节点；外面手工 `Object.freeze` 的壳（子节点未必冻）不在本集里，照旧逐层走。
 */
const deeplyFrozen = new WeakSet<object>();

function deepFreeze<T>(value: T, seen: Set<object> = new Set<object>()): T {
  if (value === null || typeof value !== 'object') return value;
  const object = value as unknown as object;
  if (deeplyFrozen.has(object)) return value;
  if (seen.has(object)) return value;
  seen.add(object);
  for (const key of Object.keys(value as Record<string, unknown>)) {
    deepFreeze((value as Record<string, unknown>)[key], seen);
  }
  if (!Object.isFrozen(object)) Object.freeze(object);
  deeplyFrozen.add(object);
  return value;
}

/**
 * 键集合必须**逐字等于** `expected`（多键/缺键都算错）。
 * 〔H151〕不再每次 `Object.keys().sort().join()` 现算 `want`：键数先比、再逐键查存在性（O(k)，k＝字段数）。
 * 判据与修前**逐字相同**：键集相等（对象不可能有重复键）；错误串在失败时才拼。
 */
function assertKeys(value: Record<string, unknown>, expected: readonly string[], where: string): void {
  const actual = Object.keys(value);
  let ok = actual.length === expected.length;
  if (ok) {
    for (const key of expected) {
      if (!Object.prototype.hasOwnProperty.call(value, key)) {
        ok = false;
        break;
      }
    }
  }
  if (!ok) {
    fail(`${where} 键不符（应为 ${[...expected].sort().join(',')}）：${actual.sort().join(',')}`);
  }
}

/** 〔H151〕已校验对象（只记**冻结**对象；未冻结的每次都全量校验）。 */
const validatedStores = new WeakSet<object>();
const validatedDetails = new WeakSet<object>();
const validatedPoints = new WeakSet<object>();
const validatedGroups = new WeakSet<object>();
const validatedScenes = new WeakSet<object>();

/**
 * 键集合＝`required` **全在**，且**只许多出** `optional` 里的键（多别的键／缺必需的键都算错）。
 *
 * 〔W1 订正（2026-10-28）〕引入本函数只为一件事：给 `Detail`／`MemoryPoint` 加一个**可选**字段
 * `emotionTags`（情绪标签，见 `./emotion-tag.ts`）。旧状态文件里没有这个键 ⇒ **必须仍然读得进来**
 * （老库不许因为加了一个可选字段就整库读不出）；新写入的条目按有／无两种情况都合法。
 * 本函数**不放宽**任何必需键，也不接受「optional 里出现、但值不合法」——值另走 `assertTagListOf`。
 */
function assertKeysWithOptional(
  value: Record<string, unknown>,
  required: readonly string[],
  optional: readonly string[],
  where: string,
): void {
  const actual = Object.keys(value);
  const allowed = new Set([...required, ...optional]);
  const extra = actual.filter((key) => !allowed.has(key));
  if (extra.length > 0) fail(`${where} 含不允许的键（可为 ${[...required, ...optional].sort().join(',')}）：${extra.sort().join(',')}`);
  const missing = required.filter((key) => !actual.includes(key));
  if (missing.length > 0) fail(`${where} 缺必需键：${missing.join(',')}`);
}

/**
 * `emotionTags` 的形状（W1）：**非空**字符串数组、项非空、**不许重复**。
 * 「几项」是写入侧的口径（`emotion-tag.ts` 的 1–2），本件只判形状（不在这里管 1–2，避免两处口径分叉）。
 */
function assertEmotionTagsOf(value: unknown, where: string): readonly string[] {
  if (!Array.isArray(value) || value.length === 0) {
    fail(`${where} 须为非空字符串数组（无标签就不写这个键）：${JSON.stringify(value)}`);
  }
  const seen = new Set<string>();
  for (const tag of value) {
    if (typeof tag !== 'string' || tag.length === 0) fail(`${where} 项须为非空串：${JSON.stringify(tag)}`);
    if (seen.has(tag)) fail(`${where} 含重复项：${JSON.stringify(tag)}`);
    seen.add(tag);
  }
  return value as readonly string[];
}

function assertText(value: unknown, where: string): string {
  if (typeof value !== 'string' || value.length === 0) fail(`${where} 须为非空串：${JSON.stringify(value)}`);
  return value;
}

function assertFiniteNumber(value: unknown, where: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) fail(`${where} 须为有限数：${JSON.stringify(value)}`);
  return value;
}

function assertInteger(value: unknown, where: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value)) fail(`${where} 须为整数：${JSON.stringify(value)}`);
  return value;
}

function assertCount(value: unknown, where: string): number {
  const n = assertInteger(value, where);
  if (n < 0) fail(`${where} 须为非负整数（计数）：${n}`);
  return n;
}

/** 非空串数组，**不允许重复**（集合语义由调用方保证顺序唯一）。 */
function assertTextList(value: unknown, where: string): readonly string[] {
  if (!Array.isArray(value)) fail(`${where} 须为字符串数组：${JSON.stringify(value)}`);
  const seen = new Set<string>();
  for (const item of value) {
    const text = assertText(item, `${where}[]`);
    if (seen.has(text)) fail(`${where} 含重复项：${JSON.stringify(text)}`);
    seen.add(text);
  }
  return value as readonly string[];
}

function freezeList<T>(items: readonly T[]): readonly T[] {
  // 〔H154〕已冻结的数组**原样返回**（冻结不可逆 ⇒ 内容不会再变，复制没有意义）：
  // 新建 Store 壳时未改动的三个集合因此保持**同一个数组身份**，`assertStore` 的「整组已核」缓存才命中。
  if (Object.isFrozen(items)) return items;
  return Object.freeze([...items]);
}

// ─────────────────────────────────────────────────────────────────────────────
// 意群（SenseGroup）—— 计量单位，**不是**保存单位
// ─────────────────────────────────────────────────────────────────────────────

/**
 * 一个意群。**只用来量**（烂度／注意力份额），不承担存储与检索（设计件 §一）。
 * - `text`：意群原文（**不得改写**；见下 `start/end` 不变式）；
 * - `start`／`end`：它在所属 `Detail.text` 里的**字符偏移**，左闭右开；
 * - `sentenceId`：所属句子（＝`Detail.id`）；
 * - `t`：绝对时刻（调用方给，单位由调用方统一）；
 * - `f`：烂度，`0–1` 比例（设计件 §七「侵蚀」，端点来自设计件，本件不设阈值）；
 * - `scopes`：该意群自带的情景标记集（谁在场／在哪儿／在做什么／天光如何；设计件 §四）。
 */
export interface SenseGroup {
  readonly text: string;
  readonly start: number;
  readonly end: number;
  readonly sentenceId: string;
  readonly t: number;
  readonly f: number;
  readonly scopes: readonly string[];
}

const SENSE_GROUP_KEYS: readonly string[] = ['text', 'start', 'end', 'sentenceId', 't', 'f', 'scopes'];

/**
 * 断言一个值**确实是**意群，并检查两条硬不变式：
 * ① `0 ≤ start ≤ end` 且均为整数；② `end - start === text.length`（**原文即细节，不许重写、不许补字**）。
 */
export function assertSenseGroup(value: unknown): asserts value is SenseGroup {
  if (!isRecord(value)) fail(`意群不是对象：${JSON.stringify(value)}`);
  if (validatedGroups.has(value)) return;
  assertKeys(value, SENSE_GROUP_KEYS, '意群');
  const text = assertText(value.text, '意群.text');
  const start = assertInteger(value.start, '意群.start');
  const end = assertInteger(value.end, '意群.end');
  if (start < 0 || end < start) fail(`意群偏移非法（须 0 ≤ start ≤ end）：start=${start} end=${end}`);
  if (end - start !== text.length) {
    fail(`意群偏移与原文不符（end-start 须等于 text.length）：end-start=${end - start} text.length=${text.length}`);
  }
  assertText(value.sentenceId, '意群.sentenceId');
  assertFiniteNumber(value.t, '意群.t');
  const f = assertFiniteNumber(value.f, '意群.f');
  if (f < 0 || f > 1) fail(`意群.f 须在 0–1（比例）：${f}`);
  assertTextList(value.scopes, '意群.scopes');
  deepFreeze(value);
  validatedGroups.add(value);
}

/**
 * 构造意群：校验通过后返回**冻结副本**（数组另拷贝，避免外部改到内部）。
 * 不合 ⇒ 抛；不补 `f`、不截断 `text`、不去重 `scopes`。
 */
export function makeSenseGroup(input: SenseGroup): SenseGroup {
  assertSenseGroup(input);
  return Object.freeze({
    text: input.text,
    start: input.start,
    end: input.end,
    sentenceId: input.sentenceId,
    t: input.t,
    f: input.f,
    scopes: freezeList(input.scopes),
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// 细节（Detail）—— 保存单位＝原文
// ─────────────────────────────────────────────────────────────────────────────

/**
 * 一条细节＝**一句话的原文**（设计件 §〇-1「所有细节都收进空间」：不丢弃、不摘要）。
 * - `id`：句子 id（同时是意群的 `sentenceId`）；
 * - `text`：整句原文；
 * - `t`：绝对时刻（调用方给）；
 * - `speaker`：谁说的（「她」／「世界」／具体人）；标签取值由调用方给，本件不造枚举；
 * - `senseGroupIds`：这句切出的意群 id 集（顺序＝切分顺序）；
 * - `emotionTags`：**这一句写下时的情绪标签**（W1；1–2 个中文维名，无情绪时是标记串 `无情绪标签`）。
 *   **可选**：没有这个键＝这条细节还没有情绪记录（老库、或写入侧没给当时情绪）；**只存标签、不存数值**。
 */
export interface Detail {
  readonly id: string;
  readonly text: string;
  readonly t: number;
  readonly speaker: string;
  readonly senseGroupIds: readonly string[];
  readonly emotionTags?: readonly string[];
  /**
   * 〔H107·tm〕**来源**（可选；取值域未载，见文件头该段）。
   * 已登记的值：`DETAIL_SOURCE_THINKING`（＝`'thinking'`，思考结论，`team/spec-context-retrieval.md:92-93`）。
   */
  readonly source?: string;
  readonly forgetting?: DetailForgettingFields;
}

/**
 * 〔H107·tm〕**已登记的唯一来源取值**：`thinking`（`team/spec-context-retrieval.md:93` 原样句
 * 「进记忆（来源＝thinking）」）。**不是**完整枚举——其余取值待所有者裁定（`spec-cognition-todo.md:18`）。
 */
export const DETAIL_SOURCE_THINKING = 'thinking';

/**
 * 〔H91·fw〕一条细节的**遗忘载荷**（算 `m` 的输入，不是 `m` 的存储）：
 * - `weight`：权重（有限数即可；**不设上下界**——`memory-schema.json` 的 `weight` 是 `range: null`）；
 * - `shock`：冲击布尔（`τ` 是否乘冲击倍率）；
 * - `consolidationLevel`：巩固级别（决定曲线下界 `L`；三值口径在 `core/memory/consolidation-level.ts`）。
 *
 * 数值纪律：本件**不含任何取值**——三个字段一律由**入库调用方注入**（`IngestRequest.forgetting`），
 * 缺则不带（不造值、不留占位）。
 */
export interface DetailForgettingFields {
  readonly weight: number;
  readonly shock: boolean;
  readonly consolidationLevel: ConsolidationLevel;
}

const DETAIL_KEYS: readonly string[] = ['id', 'text', 't', 'speaker', 'senseGroupIds'];

/** `Detail` 的可选键（见 `assertKeysWithOptional`；旧库没有它）。〔H107·tm〕`source` 列在这里＝旧库无此键仍读得进。 */
const DETAIL_OPTIONAL_KEYS: readonly string[] = ['emotionTags', 'source', 'forgetting'];

/** 遗忘载荷的严格键集（多一键／缺一键即抛）。 */
const FORGETTING_KEYS: readonly string[] = ['weight', 'shock', 'consolidationLevel'];

/**
 * 〔H91·fw〕`Detail.forgetting` 的形状：严格键集、`weight` 有限、`shock` 布尔、级别走既有三值校验。
 * 不合法 ⇒ 抛并**点名哪一项**（不补默认值：缺 `consolidationLevel` 不许顶成「普通」）。
 */
function assertForgettingFieldsOf(value: unknown, where: string): asserts value is DetailForgettingFields {
  if (!isRecord(value)) fail(`${where} 须为对象（weight／shock／consolidationLevel）：${JSON.stringify(value)}`);
  assertKeys(value, FORGETTING_KEYS, where);
  assertFiniteNumber(value['weight'], `${where}.weight`);
  if (typeof value['shock'] !== 'boolean') fail(`${where}.shock 须为布尔：${JSON.stringify(value['shock'])}`);
  if (typeof value['consolidationLevel'] !== 'string' || requireConsolidationLevel(value['consolidationLevel']) === undefined) {
    fail(`${where}.consolidationLevel 缺字段或非法（巩固级别只有 普通／重要／核心，资产 L216）：${JSON.stringify(value['consolidationLevel'])}`);
  }
}

/** 冻结一份遗忘载荷（校验后；字段顺序＝键集顺序，便于落盘逐字对账）。 */
function freezeForgettingFields(value: DetailForgettingFields): DetailForgettingFields {
  return Object.freeze({
    weight: value.weight,
    shock: value.shock,
    consolidationLevel: value.consolidationLevel,
  });
}

/** 断言一个值确实是细节（键齐、`text` 非空、`senseGroupIds` 无重复）。 */
export function assertDetail(value: unknown): asserts value is Detail {
  if (!isRecord(value)) fail(`细节不是对象：${JSON.stringify(value)}`);
  if (validatedDetails.has(value)) return;
  assertKeysWithOptional(value, DETAIL_KEYS, DETAIL_OPTIONAL_KEYS, '细节');
  assertText(value.id, '细节.id');
  assertText(value.text, '细节.text');
  assertFiniteNumber(value.t, '细节.t');
  assertText(value.speaker, '细节.speaker');
  assertTextList(value.senseGroupIds, '细节.senseGroupIds');
  if ('emotionTags' in value) assertEmotionTagsOf(value['emotionTags'], '细节.emotionTags');
  // 〔H107·tm〕来源格：只判「非空串」（取值域未载，不封闭枚举——见文件头该段）。
  if ('source' in value) assertText(value['source'], '细节.source');
  if ('forgetting' in value) assertForgettingFieldsOf(value['forgetting'], '细节.forgetting');
  deepFreeze(value);
  validatedDetails.add(value);
}

/** 构造细节：校验后冻结；不摘要、不切碎、不改写原文。 */
export function makeDetail(input: Detail): Detail {
  assertDetail(input);
  return Object.freeze({
    id: input.id,
    text: input.text,
    t: input.t,
    speaker: input.speaker,
    senseGroupIds: freezeList(input.senseGroupIds),
    ...(input.emotionTags === undefined ? {} : { emotionTags: freezeList(input.emotionTags) }),
    ...(input.source === undefined ? {} : { source: input.source }),
    ...(input.forgetting === undefined ? {} : { forgetting: freezeForgettingFields(input.forgetting) }),
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// 记忆点（MemoryPoint）—— 钩子
// ─────────────────────────────────────────────────────────────────────────────

/** 记忆点层级（设计件 §五「分层独立维护」；**层内不跨层合并**）。 */
export type MemoryLevel = 'sense' | 'sentence' | 'concept';

/**
 * 绑定目标：**只往下绑**（概念层→整句层→意群层→原文里的意群；设计件 §五「每层只向下一层负责」）。
 * - `{ detailId }`：绑到一条原文细节；
 * - `{ pointId }`：绑到下一层的记忆点。
 * 形状不同即种类不同（不另加 `kind` 字段，保证与简报逐字同形）。
 */
export type MemoryBinding = { readonly detailId: string } | { readonly pointId: string };

/**
 * 一个记忆点。
 * - `text`：它自己的文本（意群原文／合并后的多个意群原文拼接／概念认定；**拼接不重写**，设计件 §十二-2）；
 * - `level`：`sense`｜`sentence`｜`concept`；
 * - `touchpoints`：**字面**触点集（靠命中积累，不做同义词扩充；设计件 §五）；
 * - `bindings`：它绑着的那批细节／下层点；
 * - `hitCount`／`seenCount`：被点亮次数／被碰到次数——**强度＝hitCount ÷ seenCount**（派生，不存字段，不设衰减常数）；
 * - `lastLitAt`：最近点亮时刻（序）；**从未点亮**＝`null`（不发明哨兵数）；
 * - `emotionTags`：**这个点长出／被强化那一轮的情绪标签**（W1；1–2 个中文维名，无情绪时是 `无情绪标签`）。
 *   **可选**：没有这个键＝这个点还没有情绪记录（老库、或补标签那一步没跑到）；**只存标签、不存数值**。
 */
export interface MemoryPoint {
  readonly id: string;
  readonly text: string;
  readonly level: MemoryLevel;
  readonly touchpoints: readonly string[];
  readonly bindings: readonly MemoryBinding[];
  readonly hitCount: number;
  readonly seenCount: number;
  readonly lastLitAt: number | null;
  readonly emotionTags?: readonly string[];
}

const POINT_KEYS: readonly string[] = [
  'id',
  'text',
  'level',
  'touchpoints',
  'bindings',
  'hitCount',
  'seenCount',
  'lastLitAt',
];

/** `MemoryPoint` 的可选键（见 `assertKeysWithOptional`；旧库没有它）。 */
const POINT_OPTIONAL_KEYS: readonly string[] = ['emotionTags'];

const LEVELS: readonly MemoryLevel[] = ['sense', 'sentence', 'concept'];

/** 绑定的去重键（同类同 id 视为同一条绑定）。 */
function bindingKey(binding: MemoryBinding): string {
  return 'detailId' in binding ? `detail:${binding.detailId}` : `point:${binding.pointId}`;
}

function assertBinding(value: unknown, where: string): MemoryBinding {
  if (!isRecord(value)) fail(`${where} 须为对象：${JSON.stringify(value)}`);
  const keys = Object.keys(value).sort().join(',');
  if (keys === 'detailId') {
    assertText(value.detailId, `${where}.detailId`);
    return value as MemoryBinding;
  }
  if (keys === 'pointId') {
    assertText(value.pointId, `${where}.pointId`);
    return value as MemoryBinding;
  }
  fail(`${where} 须恰好是 {detailId} 或 {pointId}：${keys}`);
}

/**
 * 断言一个值确实是记忆点，并检查不变式：
 * `0 ≤ hitCount ≤ seenCount`（因为强度＝`hitCount ÷ seenCount`，是比例，必落在 0–1）。
 */
export function assertMemoryPoint(value: unknown): asserts value is MemoryPoint {
  if (!isRecord(value)) fail(`记忆点不是对象：${JSON.stringify(value)}`);
  if (validatedPoints.has(value)) return;
  assertKeysWithOptional(value, POINT_KEYS, POINT_OPTIONAL_KEYS, '记忆点');
  assertText(value.id, '记忆点.id');
  assertText(value.text, '记忆点.text');
  if (typeof value.level !== 'string' || !LEVELS.includes(value.level as MemoryLevel)) {
    fail(`记忆点.level 须为 sense/sentence/concept：${JSON.stringify(value.level)}`);
  }
  assertTextList(value.touchpoints, '记忆点.touchpoints');
  if (!Array.isArray(value.bindings)) fail(`记忆点.bindings 须为数组：${JSON.stringify(value.bindings)}`);
  const seen = new Set<string>();
  for (const binding of value.bindings) {
    const key = bindingKey(assertBinding(binding, '记忆点.bindings[]'));
    if (seen.has(key)) fail(`记忆点.bindings 含重复绑定：${key}`);
    seen.add(key);
  }
  const hitCount = assertCount(value.hitCount, '记忆点.hitCount');
  const seenCount = assertCount(value.seenCount, '记忆点.seenCount');
  if (hitCount > seenCount) fail(`记忆点 hitCount 不得大于 seenCount：${hitCount} > ${seenCount}`);
  if (value.lastLitAt !== null) assertFiniteNumber(value.lastLitAt, '记忆点.lastLitAt（未点亮请给 null）');
  if ('emotionTags' in value) assertEmotionTagsOf(value['emotionTags'], '记忆点.emotionTags');
  deepFreeze(value);
  validatedPoints.add(value);
}

/** 构造记忆点：校验后冻结；不补触点、不推强度、不动 `lastLitAt`。 */
export function makeMemoryPoint(input: MemoryPoint): MemoryPoint {
  assertMemoryPoint(input);
  return Object.freeze({
    id: input.id,
    text: input.text,
    level: input.level,
    touchpoints: freezeList(input.touchpoints),
    bindings: freezeList(input.bindings.map((b) => Object.freeze({ ...b }))),
    hitCount: input.hitCount,
    seenCount: input.seenCount,
    lastLitAt: input.lastLitAt,
    ...(input.emotionTags === undefined ? {} : { emotionTags: freezeList(input.emotionTags) }),
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// 情景（Scene）—— 一朵云
// ─────────────────────────────────────────────────────────────────────────────

/**
 * 一个情景＝**一次相处**（设计件 §四：从她察觉你在起，到情境中断为止）。
 * 情景只做一件事：把细节吸成一朵云；云里谁留谁烂由细节自身与记忆点决定。
 * - `id`：情景 id；
 * - `opensAt`：这次相处的起始绝对时刻（调用方给；**不开区间**——结束时刻不在此记录，中断与否由调用方判）；
 * - `marks`：情境标记集（谁在场／在哪儿／在做什么／天光如何）；
 * - `detailIds`：吸进这朵云的细节（顺序＝入库顺序）。
 */
export interface Scene {
  readonly id: string;
  readonly opensAt: number;
  readonly marks: readonly string[];
  readonly detailIds: readonly string[];
}

const SCENE_KEYS: readonly string[] = ['id', 'opensAt', 'marks', 'detailIds'];

/** 断言一个值确实是情景（键齐、标记与细节 id 均无重复）。 */
export function assertScene(value: unknown): asserts value is Scene {
  if (!isRecord(value)) fail(`情景不是对象：${JSON.stringify(value)}`);
  if (validatedScenes.has(value)) return;
  assertKeys(value, SCENE_KEYS, '情景');
  assertText(value.id, '情景.id');
  assertFiniteNumber(value.opensAt, '情景.opensAt');
  assertTextList(value.marks, '情景.marks');
  assertTextList(value.detailIds, '情景.detailIds');
  deepFreeze(value);
  validatedScenes.add(value);
}

/** 构造情景：校验后冻结；不算相关性、不判中断（那是 S3 的事）。 */
export function makeScene(input: Scene): Scene {
  assertScene(input);
  return Object.freeze({
    id: input.id,
    opensAt: input.opensAt,
    marks: freezeList(input.marks),
    detailIds: freezeList(input.detailIds),
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// 话题（Topic）—— 事件索引（H172·tp）
// ─────────────────────────────────────────────────────────────────────────────

/**
 * 〔H172·tp〕一条话题＝**一条记录＋指向**（所有者口径：不搞归并算法，归并放睡眠）。
 *
 * 它是**派生结构**（事件点长出来之后才登记），**不占 schema 版本**；旧库没有 `Store.topics` 仍读得进。
 * - `name`：话题名（从事件触点的名词性成分里取第一枚；一枚都取不到 ⇒ 该事件不进话题层，不硬造）；
 * - `aliases`：同一事件取到的其余 1–2 枚名词（指向判定第②步用；**指向既有话题时不追加**——不做归并）；
 * - `eventPointIds`：指向这条话题的事件点 id（**主键列表**，按登记序）；
 * - `firstAt`／`lastAt`：首次／最近一次登记的时刻（由调用方给的 `now` 取 min／max；本件不取时钟）；
 * - `hits`：被登记次数（新建＝1；指向＝+1）；
 * - `state`：`open`＝实时侧仍在收；`closed`＝睡眠侧收口（本单实时侧只写 `open`）。
 * - `weak`（可选，H173 睡眠整理）：**弱话题标记**——「只指向 1 个事件且 `hits === 1`」⇒ 置 `true`（**不删**）。
 *   它是**派生的**（每次睡眠按当时判据重算，不是粘性标记）⇒ 不成立时**不写这个键**；实时侧产出的话题没有
 *   这个键仍必须读得进（走 `assertKeysWithOptional`，同 `emotionTags` 先例）。
 */
export type TopicState = 'open' | 'closed';

export interface Topic {
  readonly id: string;
  readonly name: string;
  readonly aliases: readonly string[];
  readonly eventPointIds: readonly string[];
  readonly firstAt: number;
  readonly lastAt: number;
  readonly hits: number;
  readonly state: TopicState;
  /** 〔H173〕弱话题标记（派生；不成立时缺键）。 */
  readonly weak?: boolean;
  /**
   * 〔H176·v3〕指向本话题的**期待** id（期望＝事件没见「合」就关了）；不成立时缺键。
   * 走可选键 ⇒ 旧话题（无此键）读盘不抛，见 `TOPIC_OPTIONAL_KEYS`。
   */
  readonly expectationIds?: readonly string[];
  /**
   * 〔H274·dp〕本话题收集到的**事件主旨**集合（流式归并的比较面；只追加、不回改历史）。
   * 旧话题没有这个键仍读得进。
   */
  readonly gists?: readonly string[];
  /** 〔H274·dp〕指向本话题的**事件 id**（H176 `Event`，时段内事件）；与 `eventPointIds` 是两套 id。 */
  readonly eventIds?: readonly string[];
}

const TOPIC_KEYS: readonly string[] = ['id', 'name', 'aliases', 'eventPointIds', 'firstAt', 'lastAt', 'hits', 'state'];

/** `Topic` 的可选键（旧话题没有 `weak`／`expectationIds`／`gists`／`eventIds` ⇒ 仍读得进）。 */
const TOPIC_OPTIONAL_KEYS: readonly string[] = ['weak', 'expectationIds', 'gists', 'eventIds'];

const TOPIC_STATES: readonly TopicState[] = ['open', 'closed'];

const validatedTopics = new WeakSet<object>();

/** 断言一个值确实是话题（键齐、名/别名/指向非空串且去重、时刻有限、`state` 闭集、可选 `weak` 为布尔）。 */
export function assertTopic(value: unknown): asserts value is Topic {
  if (!isRecord(value)) fail(`话题不是对象：${JSON.stringify(value)}`);
  if (validatedTopics.has(value)) return;
  assertKeysWithOptional(value, TOPIC_KEYS, TOPIC_OPTIONAL_KEYS, '话题');
  assertText(value.id, '话题.id');
  assertText(value.name, '话题.name');
  assertTextList(value.aliases, '话题.aliases');
  assertTextList(value.eventPointIds, '话题.eventPointIds');
  assertFiniteNumber(value.firstAt, '话题.firstAt');
  assertFiniteNumber(value.lastAt, '话题.lastAt');
  assertCount(value.hits, '话题.hits');
  if (typeof value.state !== 'string' || !TOPIC_STATES.includes(value.state as TopicState)) {
    fail(`话题.state 须为 open／closed：${JSON.stringify(value.state)}`);
  }
  if (value.weak !== undefined && typeof value.weak !== 'boolean') {
    fail(`话题.weak 须为布尔（缺键＝不是弱话题）：${JSON.stringify(value.weak)}`);
  }
  if (value.expectationIds !== undefined) assertTextList(value.expectationIds, '话题.expectationIds');
  if (value.gists !== undefined) assertTextList(value.gists, '话题.gists');
  if (value.eventIds !== undefined) assertTextList(value.eventIds, '话题.eventIds');
  deepFreeze(value);
  validatedTopics.add(value);
}

/** 构造话题：校验后冻结；不补名、不并别名、不排序指向；`weak` 只在给定时落键。 */
export function makeTopic(input: Topic): Topic {
  assertTopic(input);
  return Object.freeze({
    id: input.id,
    name: input.name,
    aliases: freezeList(input.aliases),
    eventPointIds: freezeList(input.eventPointIds),
    firstAt: input.firstAt,
    lastAt: input.lastAt,
    hits: input.hits,
    state: input.state,
    ...(input.weak === undefined ? {} : { weak: input.weak }),
    ...(input.expectationIds === undefined ? {} : { expectationIds: freezeList(input.expectationIds) }),
    ...(input.gists === undefined ? {} : { gists: freezeList(input.gists) }),
    ...(input.eventIds === undefined ? {} : { eventIds: freezeList(input.eventIds) }),
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// 〔H176·v3〕事件（Event）与期待（Expectation）
// ─────────────────────────────────────────────────────────────────────────────

/**
 * 事件的状态：`closed`＝期间见过「兑现」；`open`＝没见过（⇒ 关的时候要生成一条期待）。
 *
 * 所有者口径（H274 简报逐字）：「事件（时段内：提事开 · 兑现关）」
 * ⇒ **「兑现」只是状态标记，不是边界**；边界由下一个「提事」触发。
 */
export type EventState = 'open' | 'closed';

/**
 * 〔H176·v3／H274·dp〕一个事件＝**时段内**由「提事」开启、由下一个「提事」（或时段断／收口）关闭的句子序列。
 *
 * **硬校验：事件不跨时段**——`daypartKey` 非空串，且 `sentenceIds` 里每一句的时段键都必须等于它
 * （用 `assertEvent(value, daypartKeyOf)` 逐句断言；切分器每次 `push` 都带着这条断言跑）。
 * 本件不生成 id、不取时钟（`startAt`／`endAt` 由调用方给）、不判提事／兑现（判据在 `./event-segmenter.ts`）。
 *
 * 〔H274·dp〕由「情景」改「时段」：`sceneId` → `daypartKey`（`dayKey#daypart`，见 `daypart.ts`）；
 * 新增 `gist`（事件主旨，一句：这里发生了什么）。旧库只有 `sceneId` 的事件仍**读得进**（见 `assertEvent`），
 * 下一次回合末重放会被新形状全量替换。
 */
export interface Event {
  readonly id: string;
  /** 时段键（`dayKey#daypart`；H274 取代 `sceneId`）。 */
  readonly daypartKey: string;
  readonly sentenceIds: readonly string[];
  readonly state: EventState;
  readonly startAt: number;
  readonly endAt: number;
  /** 话题键（事件首句首次取到的内容名词；取不到 ⇒ `null`）。 */
  readonly topicKey: string | null;
  /** 〔H274〕事件主旨：一句「这里发生了什么」（提事句首个分句的原文片段；不调模型、不改写）。 */
  readonly gist: string;
}

const EVENT_KEYS: readonly string[] = ['id', 'sentenceIds', 'state', 'startAt', 'endAt', 'topicKey'];

/**
 * `Event` 的可选键：
 * - `daypartKey`（H274 新形状）与 `sceneId`（H176 旧形状）**二选一必居其一**；
 * - `gist`（H274 新形状）可缺——旧事件没有主旨，读盘不抛（重放时全量替换）。
 */
const EVENT_OPTIONAL_KEYS: readonly string[] = ['daypartKey', 'sceneId', 'gist'];

const EVENT_STATES: readonly EventState[] = ['open', 'closed'];

/**
 * 断言一个值确实是事件。`daypartKeyOf` 给了就**逐句**核对「这句属于本事件的时段」（跨时段即抛）；
 * 不给则只验形状（读旧库路径不强制，避免调用方为了读盘去准备映射）。
 *
 * 〔H274〕旧形状（只有 `sceneId`）仍接受：事件表是派生结构，重放会全量换新；
 * 但新写入（`makeEvent`）只产 `daypartKey`，不再写 `sceneId`。
 */
export function assertEvent(value: unknown, daypartKeyOf?: (sentenceId: string) => string): asserts value is Event {
  if (!isRecord(value)) fail(`事件不是对象：${JSON.stringify(value)}`);
  assertKeysWithOptional(value, EVENT_KEYS, EVENT_OPTIONAL_KEYS, '事件');
  assertText(value.id, '事件.id');
  const hasDaypart = 'daypartKey' in value;
  const hasScene = 'sceneId' in value;
  if (hasDaypart && hasScene) fail(`事件不许同时带 daypartKey 与 sceneId（H274 起片段落是时段键）：${JSON.stringify(value.id)}`);
  if (!hasDaypart && !hasScene) fail(`事件缺时段键（daypartKey；旧库可为 sceneId）：${JSON.stringify(value.id)}`);
  const scopeKey = hasDaypart ? (value.daypartKey as string) : (value.sceneId as string);
  assertText(scopeKey, hasDaypart ? '事件.daypartKey' : '事件.sceneId');
  assertTextList(value.sentenceIds, '事件.sentenceIds');
  if (typeof value.state !== 'string' || !EVENT_STATES.includes(value.state as EventState)) {
    fail(`事件.state 须为 open／closed：${JSON.stringify(value.state)}`);
  }
  assertFiniteNumber(value.startAt, '事件.startAt');
  assertFiniteNumber(value.endAt, '事件.endAt');
  if (value.topicKey !== null) assertText(value.topicKey, '事件.topicKey');
  if (value.gist !== undefined) assertText(value.gist, '事件.gist');
  if (daypartKeyOf !== undefined) {
    for (const sentenceId of value.sentenceIds as readonly string[]) {
      const daypartOfSentence = daypartKeyOf(sentenceId);
      if (daypartOfSentence !== scopeKey) {
        fail(
          hasDaypart
            ? `事件跨时段（daypartKey=${scopeKey}）：句子 ${sentenceId} 属于时段 ${daypartOfSentence}`
            : `事件跨情景（sceneId=${scopeKey}；旧形状读盘仍核这一条）：句子 ${sentenceId} 属于情景 ${daypartOfSentence}`,
        );
      }
    }
  }
}

/**
 * 构造事件：校验（含可选的逐句时段核对）后冻结；不排序句子、不补话题键、不改写主旨。
 * 新写入只产 `daypartKey`＋`gist`；旧调用方若仍用 `{sceneId}`（H176 旧自检），按旧形状原样构造，
 * **不落 `daypartKey: undefined`**（否则 `storeWithEvents` 会把空键当新形状读）。
 */
export function makeEvent(input: Event, daypartKeyOf?: (sentenceId: string) => string): Event {
  assertEvent(input, daypartKeyOf);
  const record = input as unknown as Record<string, unknown>;
  const legacySceneId = input.daypartKey === undefined && typeof record['sceneId'] === 'string' ? (record['sceneId'] as string) : null;
  return Object.freeze({
    id: input.id,
    ...(legacySceneId === null ? { daypartKey: input.daypartKey } : { sceneId: legacySceneId }),
    sentenceIds: freezeList(input.sentenceIds),
    state: input.state,
    startAt: input.startAt,
    endAt: input.endAt,
    topicKey: input.topicKey,
    ...(input.gist === undefined ? {} : { gist: input.gist }),
  }) as Event;
}

/**
 * 〔H176·v3〕一条期待＝一个**没见「合」就关了**的事件留下的「等下文」。
 *
 * - `eventId`：产生它的那个事件（必填——「没合上」是事件的性质）；
 * - `topicId`：挂到的话题；**无话题时 `null`**（先挂事件，等话题层建成再牵线）；
 * - `text`：期待内容（由该事件的「启」句原文跨度取，不改写、不扩同义）；
 * - `sentenceIds`：依据句（事件内的句子；至少 1 句）。
 */
export interface Expectation {
  readonly id: string;
  readonly eventId: string;
  readonly topicId: string | null;
  readonly text: string;
  readonly sentenceIds: readonly string[];
  readonly at: number;
}

const EXPECTATION_KEYS: readonly string[] = ['id', 'eventId', 'topicId', 'text', 'sentenceIds', 'at'];

/** 断言一个值确实是期待（形状；挂载关系由切分器保证）。 */
export function assertExpectation(value: unknown): asserts value is Expectation {
  if (!isRecord(value)) fail(`期待不是对象：${JSON.stringify(value)}`);
  assertKeys(value, EXPECTATION_KEYS, '期待');
  assertText(value.id, '期待.id');
  assertText(value.eventId, '期待.eventId');
  if (value.topicId !== null) assertText(value.topicId, '期待.topicId');
  assertText(value.text, '期待.text');
  assertTextList(value.sentenceIds, '期待.sentenceIds');
  assertFiniteNumber(value.at, '期待.at');
}

/** 构造期待：校验后冻结。 */
export function makeExpectation(input: Expectation): Expectation {
  assertExpectation(input);
  return Object.freeze({
    id: input.id,
    eventId: input.eventId,
    topicId: input.topicId,
    text: input.text,
    sentenceIds: freezeList(input.sentenceIds),
    at: input.at,
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// 聚合根（Store）—— 内存态，**本阶段不落盘**
// ─────────────────────────────────────────────────────────────────────────────

/**
 * 内存态聚合根。四个集合各自按插入序存放（插入序即「出现顺序」，供 §十二-2「按出现顺序拼接」用）。
 *
 * **接口口径：只读 ＋ 返回新对象**（无 mutation、无副作用）；本阶段**不落盘、不读盘**。
 * 本件不生成 id（id 由调用方给），不判断成云、不算强度、不排序。
 *
 * 〔H172·tp〕`topics` 是第五个集合，但它是**派生结构**：旧库（`subconscious-state/v1`）没有这个键
 * ⇒ 读盘仍按空数组（`storeTopics` 归一化）；`assertStore` 走 `assertKeysWithOptional`，**不放宽**其余四个键。
 */
export interface Store {
  readonly details: readonly Detail[];
  readonly senseGroups: readonly SenseGroup[];
  readonly points: readonly MemoryPoint[];
  readonly scenes: readonly Scene[];
  readonly topics: readonly Topic[];
  /** 〔H176·v3〕事件表（可选键；旧库没有这个键仍读得进）。 */
  readonly events?: readonly Event[];
  /** 〔H176·v3〕期待表（可选键；旧库没有这个键仍读得进）。 */
  readonly expectations?: readonly Expectation[];
}

const STORE_KEYS: readonly string[] = ['details', 'senseGroups', 'points', 'scenes'];

/** `Store` 的可选键：旧库没有 `topics`／`events`／`expectations` ⇒ 仍读得进（缺键＝没有，不是坏库）。 */
const STORE_OPTIONAL_KEYS: readonly string[] = ['topics', 'events', 'expectations'];

/** 空话题表的**唯一实例**（旧库缺 `topics` 时归一到它，不每次新分配）。 */
const NO_TOPICS: readonly Topic[] = Object.freeze([]);

/** 空事件／期待表的唯一实例（同上：缺键归一，不每次新分配）。 */
const NO_EVENTS: readonly Event[] = Object.freeze([]);
const NO_EXPECTATIONS: readonly Expectation[] = Object.freeze([]);

function frozenStore(store: Store): Store {
  // `events`／`expectations` **缺键就仍缺**（不凭空补键）：旧库回写后的 JSON 形状与改前逐字相同，
  // 只有真的写过事件才落这两个键。`topics` 沿用 H172 的既有行为（恒落键），一行不改。
  return Object.freeze({
    details: freezeList(store.details),
    senseGroups: freezeList(store.senseGroups),
    points: freezeList(store.points),
    scenes: freezeList(store.scenes),
    topics: freezeList(store.topics ?? NO_TOPICS),
    ...(store.events === undefined ? {} : { events: freezeList(store.events) }),
    ...(store.expectations === undefined ? {} : { expectations: freezeList(store.expectations) }),
  });
}

/** 空 Store（唯一合法的起点；不内建任何默认条目）。 */
export function createStore(): Store {
  return frozenStore({ details: [], senseGroups: [], points: [], scenes: [], topics: NO_TOPICS });
}

/** 取事件表：旧库缺 `events` ⇒ 空数组（查询路径 O(1)，不在这里做全库校验）。 */
export function storeEvents(store: Store): readonly Event[] {
  return store.events ?? NO_EVENTS;
}

/** 取期待表：旧库缺 `expectations` ⇒ 空数组。 */
export function storeExpectations(store: Store): readonly Expectation[] {
  return store.expectations ?? NO_EXPECTATIONS;
}

/** 取话题表：旧库缺 `topics` ⇒ 空数组（**不在这里做全库校验**：查询路径要 O(1)）。 */
export function storeTopics(store: Store): readonly Topic[] {
  return store.topics ?? NO_TOPICS;
}

/** 换一整张话题表（逐条校验＋唯一 id＋冻结；原 Store 不动）。 */
export function storeWithTopics(store: Store, topics: readonly Topic[]): Store {
  assertStore(store);
  for (const topic of topics) assertTopic(topic);
  assertUniqueKeys(topics, (topic) => topic.id, 'Store.topics');
  return frozenStore({ ...store, topics });
}

/**
 * 换一整张事件表（逐条校验＋唯一 id＋冻结；原 Store 不动）。
 * `sceneIdOf` 给了就**逐句**核对「事件不跨情景」（本件的硬校验落点之一）。
 */
export function storeWithEvents(store: Store, events: readonly Event[], sceneIdOf?: (sentenceId: string) => string): Store {
  assertStore(store);
  for (const event of events) assertEvent(event, sceneIdOf);
  assertUniqueKeys(events, (event) => event.id, 'Store.events');
  return frozenStore({ ...store, events });
}

/** 换一整张期待表（逐条校验＋唯一 id＋冻结；原 Store 不动）。 */
export function storeWithExpectations(store: Store, expectations: readonly Expectation[]): Store {
  assertStore(store);
  for (const expectation of expectations) assertExpectation(expectation);
  assertUniqueKeys(expectations, (expectation) => expectation.id, 'Store.expectations');
  return frozenStore({ ...store, expectations });
}

/**
 * 〔H154·刀1〕**整组已核过**的集合数组（键唯一 ＋ 每条元素都已校验且已冻结）。
 *
 * 为什么可以按数组身份缓存：`Store` 的四个集合都是冻结数组（`frozenStore` 造），冻结不可逆
 * ⇒ 数组内容此后不会再变；而「键唯一」与「每条元素已校验」都是**内容**的性质 ⇒ 结论不会失效。
 * 只缓存**已冻结**的数组（下面的登记点就在 `deepFreeze` 之后，四个数组此时必为冻结）。
 * 未冻结的数组永不进本表 ⇒ 每次照旧逐条校验（判据不降）。
 */
const validatedCollections = new WeakMap<object, true>();

/** 一个集合的校验三件事（元素断言／唯一键／错误串里的键名）——四个集合共用一份流程。 */
interface CollectionRule {
  readonly key: string;
  readonly items: readonly unknown[];
  readonly assertOne: (item: never) => void;
  readonly keyOf: (item: never) => string;
}

/**
 * 断言一个值确实是 Store：四集合齐全 ＋ 可选话题表，且各自**逐条**通过对应断言。
 *
 * 〔H172·tp〕`topics` 走**可选键**：旧库（四键）仍读得进；缺键时按空表校验（不补键、不改对象）。
 */
export function assertStore(value: unknown): asserts value is Store {
  if (!isRecord(value)) fail(`Store 不是对象：${JSON.stringify(value)}`);
  if (validatedStores.has(value)) return;
  assertKeysWithOptional(value, STORE_KEYS, STORE_OPTIONAL_KEYS, 'Store');
  const topicItems = value.topics === undefined ? NO_TOPICS : (value.topics as readonly unknown[]);
  const eventItems = value.events === undefined ? NO_EVENTS : (value.events as readonly unknown[]);
  const expectationItems = value.expectations === undefined ? NO_EXPECTATIONS : (value.expectations as readonly unknown[]);
  const rules: CollectionRule[] = [
    { key: 'details', items: value.details as readonly unknown[], assertOne: assertDetail as CollectionRule['assertOne'], keyOf: ((d: Detail) => d.id) as CollectionRule['keyOf'] },
    { key: 'senseGroups', items: value.senseGroups as readonly unknown[], assertOne: assertSenseGroup as CollectionRule['assertOne'], keyOf: senseGroupKey as CollectionRule['keyOf'] },
    { key: 'points', items: value.points as readonly unknown[], assertOne: assertMemoryPoint as CollectionRule['assertOne'], keyOf: ((p: MemoryPoint) => p.id) as CollectionRule['keyOf'] },
    { key: 'scenes', items: value.scenes as readonly unknown[], assertOne: assertScene as CollectionRule['assertOne'], keyOf: ((s: Scene) => s.id) as CollectionRule['keyOf'] },
    { key: 'topics', items: topicItems, assertOne: assertTopic as CollectionRule['assertOne'], keyOf: ((t: Topic) => t.id) as CollectionRule['keyOf'] },
    { key: 'events', items: eventItems, assertOne: assertEvent as CollectionRule['assertOne'], keyOf: ((e: Event) => e.id) as CollectionRule['keyOf'] },
    {
      key: 'expectations',
      items: expectationItems,
      assertOne: assertExpectation as CollectionRule['assertOne'],
      keyOf: ((x: Expectation) => x.id) as CollectionRule['keyOf'],
    },
  ];
  // 第一趟：形状（键＝数组）——与改前同一句错文、同一顺序。
  let allFrozen = Object.isFrozen(value);
  const pending: CollectionRule[] = [];
  for (const rule of rules) {
    if (!Array.isArray(rule.items)) fail(`Store.${rule.key} 须为数组：${JSON.stringify(rule.items)}`);
    if (!Object.isFrozen(rule.items)) allFrozen = false;
    // 整组已核过 ⇒ 这一组的「逐条＋唯一键」都不必再走（内容不可变，结论不变）。
    if (!validatedCollections.has(rule.items)) pending.push(rule);
  }
  // 第二趟：逐条（顺序＝details→senseGroups→points→scenes，与改前一致）。
  for (const rule of pending) {
    for (const item of rule.items) {
      rule.assertOne(item as never);
      if (typeof item === 'object' && item !== null && !Object.isFrozen(item)) allFrozen = false;
    }
  }
  // 第三趟：唯一键（顺序同改前）。
  for (const rule of pending) assertUniqueKeys(rule.items as readonly never[], rule.keyOf, `Store.${rule.key}`);
  // 〔H151〕全量校验已过 ⇒ 深度冻结（四个数组与每个元素），随后记「已校验」；此后的 `assertStore` O(1) 返回。
  if (!allFrozen) deepFreeze(value);
  for (const detail of value.details as readonly unknown[]) if (isRecord(detail)) validatedDetails.add(detail);
  for (const point of value.points as readonly unknown[]) if (isRecord(point)) validatedPoints.add(point);
  // 〔H154〕走到这里：四个数组都已冻结（要么本来就冻着，要么刚被 `deepFreeze` 冻上），
  // 且各自「逐条 ＋ 唯一键」都已过 ⇒ 记为整组已核（此后只付一次 WeakMap 查表）。
  for (const rule of rules) validatedCollections.set(rule.items, true);
  validatedStores.add(value);
}

function assertUniqueKeys<T>(items: readonly T[], keyOf: (item: T) => string, where: string): void {
  const seen = new Set<string>();
  for (const item of items) {
    const key = keyOf(item);
    if (seen.has(key)) fail(`${where} 含重复键：${JSON.stringify(key)}`);
    seen.add(key);
  }
}

/** 意群的唯一键：意群**没有独立 id**（简报字段表里没有），同句内以 `start` 为身份。 */
function senseGroupKey(group: SenseGroup): string {
  return `${group.sentenceId}@${group.start}`;
}

/** 追加一条细节（新对象；原 Store 不动）。**id 已存在 ⇒ 抛**（不覆盖、不合并）。 */
export function storeAddDetail(store: Store, detail: Detail): Store {
  assertStore(store);
  assertDetail(detail);
  if (store.details.some((d) => d.id === detail.id)) fail(`细节 id 已存在：${JSON.stringify(detail.id)}`);
  return frozenStore({ ...store, details: [...store.details, detail] });
}

/** 追加一个意群。`id` 已存在 ⇒ 抛；意群的 `sentenceId` 不在此校验是否已入库（由调用方定序）。 */
export function storeAddSenseGroup(store: Store, group: SenseGroup): Store {
  assertStore(store);
  assertSenseGroup(group);
  const exists = store.senseGroups.some((g) => g.sentenceId === group.sentenceId && g.start === group.start);
  if (exists) fail(`意群已存在（同句同起点）：sentenceId=${group.sentenceId} start=${group.start}`);
  return frozenStore({ ...store, senseGroups: [...store.senseGroups, group] });
}

/** 追加一个记忆点。`id` 已存在 ⇒ 抛。 */
export function storeAddPoint(store: Store, point: MemoryPoint): Store {
  assertStore(store);
  assertMemoryPoint(point);
  if (store.points.some((p) => p.id === point.id)) fail(`记忆点 id 已存在：${JSON.stringify(point.id)}`);
  return frozenStore({ ...store, points: [...store.points, point] });
}

/** 追加一个情景。`id` 已存在 ⇒ 抛。 */
export function storeAddScene(store: Store, scene: Scene): Store {
  assertStore(store);
  assertScene(scene);
  if (store.scenes.some((s) => s.id === scene.id)) fail(`情景 id 已存在：${JSON.stringify(scene.id)}`);
  return frozenStore({ ...store, scenes: [...store.scenes, scene] });
}

/**
 * 把一条细节吸进某个情景（返回新 Store；原 Store 与其情景对象都不动）。
 * - 情景不在 ⇒ 抛；
 * - 已在里面 ⇒ **原样返回**（幂等：重复入库不产生重复条目，也不报错——重复调用是调用方的正常重试形态）；
 * - 不校验该细节是否已在本 Store 的 `details` 里（入库与成云的先后由 S3 定，本件不替它定序）。
 */
export function storeAttachDetailToScene(store: Store, sceneId: string, detailId: string): Store {
  assertStore(store);
  assertText(sceneId, 'storeAttachDetailToScene.sceneId');
  assertText(detailId, 'storeAttachDetailToScene.detailId');
  const index = store.scenes.findIndex((s) => s.id === sceneId);
  if (index < 0) fail(`情景 id 不存在：${JSON.stringify(sceneId)}`);
  const scene = store.scenes[index];
  if (scene.detailIds.includes(detailId)) return frozenStore(store);
  const next = makeScene({ ...scene, detailIds: [...scene.detailIds, detailId] });
  const scenes = [...store.scenes];
  scenes[index] = next;
  return frozenStore({ ...store, scenes });
}

/** 取一条细节（只读查；不存在 ⇒ `undefined`，不抛）。 */
export function storeFindDetail(store: Store, id: string): Detail | undefined {
  return store.details.find((d) => d.id === id);
}

/** 取一个情景（只读查；不存在 ⇒ `undefined`，不抛）。 */
export function storeFindScene(store: Store, id: string): Scene | undefined {
  return store.scenes.find((s) => s.id === id);
}

/** 取某句切出的意群（按 `start` 升序；不入库的句子 ⇒ 空数组）。 */
export function storeSenseGroupsOf(store: Store, sentenceId: string): readonly SenseGroup[] {
  return store.senseGroups.filter((g) => g.sentenceId === sentenceId).sort((a, b) => a.start - b.start);
}
