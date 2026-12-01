/**
 * core/subconscious/touch.ts —— T3 触点匹配（纯函数·零模型·零魔数·不落盘）
 *
 * ## 口径出处（不新造）
 * - `team/memory-v2-structure.md` §五「记忆点」：
 *   - 「**触点集的来源＝积累，不是扩展**」「只有**字面**触点（这个意群里的词与说法）」⇒ 匹配＝**字面包含**，
 *     本件**不做**同义词／近义扩展、不做词干化、不做模糊匹配；
 *   - 「一碰就亮」「它的可触发点多」⇒ **一个意群可同时命中多个点**（全部算命中，不选一个）；
 *   - 「触点越多，越容易被点亮」⇒ 命中只看「串在不在」，**不设分数**、不设权重；
 *   - 「强度只决定优先级与引力」 ⇒ 强度是 §五 的派生比例 `hitCount ÷ seenCount`，**不在本件算**；
 *     本件排序只用**触点串长度（序）**，不使用强度值。
 * - 批任务 T3 简报：匹配＝字面包含；一个意群可命中多个点；命中结果按「触点串长度」排序（长的优先＝更具体），
 *   **不设分数**；断言：同输入同输出；触点集为空的新点不会被自己命中。
 * - 数据结构来自 S1 `./model.ts`（`MemoryPoint`／`Store`）；本件**不 import** `point.ts`（T2 并行件），
 *   只依赖**结构**（`{id, touchpoints}`），以便 T2 用新点或整只 `Store` 都能直接调用。
 *
 * ## 纪律
 * - **纯函数**：不读时钟／环境／随机／网络，不调模型；同输入同输出（排序键全序，含并列时的定序键）。
 * - **零魔数**：本件**没有**任何长度阈值、权重、分数、相似度。
 *   - 「触点串长度下限由**词边界**保证」（T3 简报原文）——下限不在本件拍，本件只拒绝**空串**触点
 *     （空串能命中一切，长度下限＝0，与「由词边界保证」直接相悖 ⇒ 视为非法输入，抛而不吞）。
 *   - 排序只用 `length`／`at`／`id`／串本身，四个都是**序**，没有一个是「拍出来的数」。
 * - **只读**：不新建点、不改 `hitCount`／`seenCount`／`touchpoints`／`lastLitAt`（那是 T2 的写域）；
 *   返回的匹配结果是**新冻结对象**，传入的 `points` / `Store` 一个字段都不动。
 *
 * ## 匹配规则（逐条，可被外部仪器复算）
 * 1. 对每个点的每条触点串 `s`：若 `text` 里 `indexOf(s) >= 0` ⇒ 记一条命中 `{pointId, touchpoint, length, at}`，
 *    `at` ＝ `s` 在 `text` 里的**首次**出现下标（同串多次出现只记一条：命中是布尔事实，不是次数）。
 * 2. **同一触点点上的同一说法只算一次**（去重键＝`pointId + touchpoint`）；点内重复触点串不放大命中。
 * 3. 命中集**全序排序**：`length` 降序（长的优先＝更具体）→ `at` 升序（文中先出现的在前）
 *    → `pointId` 码位升序 → `touchpoint` 码位升序（后两键只为**可复现**，不表达任何语义偏好）。
 * 4. `pointIds` ＝ 命中点在排序后的命中序里**首次出现**的顺序（去重；一个点只出现一次）。
 * 5. **空触点集或触点串一条都不在文本里 ⇒ 该点不出现**；点的 `text` **不参与**匹配
 *    ⇒ 「触点集为空的新点不会被自己命中」是结构事实，不是靠特判。
 *
 * ## 订正 P2（H13，2026-10-27）：触点集里不止「整条说法」，也含**说法里的词**〔上面 1–5 一字不删，以本段为准〕
 *
 * **症状（`app/reports/h12-rerun.md` §2、`h12-verify.md` §2 的读数）**：20 轮真跑，点亮率四段全 **0/20**。
 * p1 已证实读口吃的是新结构 `store`（不是读错结构）⇒ 0 的原因在**匹配口径**这一侧：
 * 上面第 1 条只判「整条触点串是不是线索的**子串**」。而触点集里存的是**整个意群原文**
 * （`point.ts` 团队构造·可调第 4 条），二十轮用户句之间几乎不会出现「上一句整条嵌在这一句里」，
 * 于是候选恒 0（`candidateCount=0`）⇒ 一个点都点不亮、涌现恒空。
 *
 * **订正依据（一个字都不是新造的）**：`team/memory-v2-structure.md` §五 原文——
 * 「最小单位＝一个意群……**词只是触点，不是点本身**」、「只有**字面**触点（这个意群里的**词与说法**）」、
 * 「「他不会丢下我」能被「答应」「别走」「一直在」「丢下」**很多种说法**碰到」。
 * 即：触点集里的**说法**要能被**其中的词**碰到，而不是只能在「整条说法又被逐字复述一遍」时碰到。
 *
 * **订正内容（只改判据的第 1 条，其余规则逐条不变）**：
 * - 判据 1 扩成两步（先到先得）：
 *   a. **整条说法命中**（旧口径，原样保留）：`text.indexOf(touchpoint) >= 0`；
 *   b. **说法里的词命中**（新）：线索与该说法有一段**长度 ≥ `MIN_LITERAL_FRAGMENT_CHARS` 的公共字面片段**
 *      ⇒ 取**最长**的那一段当命中片段（同长取线索里**最先**出现的位置），`touchpoint` 字段回交**该片段**原文、
 *      `length`＝该片段的字符数、`at`＝它在**线索**里的首次下标（`assertTouchMatch` 的「字面包含成立」照样核得上）。
 * - 仍是**纯字面**：没有同义词表、没有词干化、没有相似度分数、没有模型、没有权重；同一批点换个顺序仍逐字同结果。
 * - **空触点串仍是非法**（空串命中一切）；「触点集为空的点不会被自己命中」仍是结构事实。
 * - **负控制不变**：线索与所有触点都**没有**公共片段 ⇒ 命中数仍为 0（不是「怎么读都亮」）。
 *
 * **`MIN_LITERAL_FRAGMENT_CHARS = 2` 的来历（团队构造·可调，非所有者口径）**：仓内没有「词有多长」的表，
 * 本件**不自造开放词表**；2 是「一个汉语词的最短形态」这一语言事实的下限，与 T1 `sense-group.ts`
 * 把单字段记成 `short-standalone`／`known=false` 的处置同向（单字段在切分件里就是退化情形）。
 * 取 1 会让「我」「你」这类单字点亮一切（负控制失效），取 3 会把「下雪」「加班」「开会」这类两字词漏掉。
 * 该常量已导出，核验方可用它复算；若所有者另有口径，改这一个数即可（判据其余部分不看它的具体值）。
 */
import { segmentWords } from './sense-group.js';
// 〔H153〕触点倒排索引（`说法 → 点 id`）：本件先把「可能命中的点」查出来，再对候选点跑**本件自己的**
// 原判据（`matchFragmentOf` 一字未改）。键口径的等价性论证在 `touch-index.ts` 文件头，本件只用不复制。
import { candidatePointIdsOf, touchPointIndexOf } from './touch-index.js';

/** 统一抛法（同仓风格：前缀标模块，不兜底、不静默）。 */
function fail(message: string): never {
  throw new Error(`[subconscious] ${message}`);
}

/** 码位序比较（不用 `localeCompare`：结果随宿主 locale 变，破坏「同输入同输出」）。 */
function codeSort(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/**
 * 匹配所需的**最小形状**（结构化输入，不要求完整的 `MemoryPoint`）。
 * 这样 T2 可以直接传 `Store.points`，也可以传只有 `{id, touchpoints}` 的新点草案。
 */
export interface TouchSource {
  readonly id: string;
  /** 字面触点集（由 T2 积累；本件只读，不扩写、不去同义）。 */
  readonly touchpoints: readonly string[];
}

/** 一条命中：哪个点的哪条触点串，在文本的哪里。 */
export interface TouchHit {
  readonly pointId: string;
  /** 命中的触点串（字面，原样回传，不改写）。 */
  readonly touchpoint: string;
  /** 触点串字符数（**排序键**，不是分数）。 */
  readonly length: number;
  /** 触点串在意群文本里的首次出现下标。 */
  readonly at: number;
}

/** 一次匹配的完整结果（全是新冻结对象；输入不被改动）。 */
export interface TouchMatch {
  /** 被匹配的意群原文。 */
  readonly text: string;
  /** 全部命中，按上述规则全序排序。 */
  readonly hits: readonly TouchHit[];
  /** 命中的点（按命中序首次出现，去重）。 */
  readonly pointIds: readonly string[];
}

/** 一条触点串的合法性（空串＝命中一切，非法；长度下限由词边界保证，本件不拍）。 */
function assertTouchpoint(touchpoint: string, where: string): void {
  if (typeof touchpoint !== 'string') fail(`${where}.touchpoints[] 须为字符串：${JSON.stringify(touchpoint)}`);
  if (touchpoint.length === 0) {
    fail(`${where}.touchpoints[] 不得为空串（空串命中一切；触点串长度下限由词边界保证）`);
  }
}

/** 检查入参形状：点必须带非空 id 与触点数组；触点串非空（空串＝命中一切，非法）。 */
function assertTouchSource(point: TouchSource, where: string): void {
  if (typeof point !== 'object' || point === null) fail(`${where} 须为对象：${JSON.stringify(point)}`);
  if (typeof point.id !== 'string' || point.id.length === 0) {
    fail(`${where}.id 须为非空串：${JSON.stringify(point.id)}`);
  }
  if (!Array.isArray(point.touchpoints)) fail(`${where}.touchpoints 须为字符串数组：${JSON.stringify(point.touchpoints)}`);
  for (const touchpoint of point.touchpoints) assertTouchpoint(touchpoint, where);
}

/** 命中全序比较器：长度降序 → 出现位置升序 → 点 id → 触点串。 */
function compareHits(a: TouchHit, b: TouchHit): number {
  if (a.length !== b.length) return b.length - a.length;
  if (a.at !== b.at) return a.at - b.at;
  const byPoint = codeSort(a.pointId, b.pointId);
  if (byPoint !== 0) return byPoint;
  return codeSort(a.touchpoint, b.touchpoint);
}

/**
 * **公共字面片段的最短字数**（P2 订正；见文件头「订正 P2」末段）。2＝一个汉语词的最短形态，
 * 与 T1 把单字段记成 `short-standalone` 同向；**不是**「相似度阈值」，本件没有分数。
 */
export const MIN_LITERAL_FRAGMENT_CHARS = 2;

/** 一段公共片段：`text`＝片段原文（它在 `a` 与 `b` 里逐字相同）、`atA`＝它在 `a` 里的首次下标。 */
interface CommonFragment {
  readonly text: string;
  readonly atA: number;
}

/**
 * `a` 与 `b` 的**最长公共字面片段**（长度不足 `MIN_LITERAL_FRAGMENT_CHARS` ⇒ `null`）。
 *
 * 取法（全序、可复现）：长度最大者；同长取**在 `a` 里最先出现**的位置；再同则取**在 `b` 里最先出现**的位置。
 * 只看字面（逐字相同），不看语义、不设分数。
 */
function longestCommonFragment(a: string, b: string): CommonFragment | null {
  const min = MIN_LITERAL_FRAGMENT_CHARS;
  if (a.length < min || b.length < min) return null;
  // dp[j] ＝「以 a[i-1] 与 b[j-1] 结尾」的公共后缀长度（一维滚动，省内存）
  const width = b.length;
  let previous = new Array<number>(width + 1).fill(0);
  let best = '';
  let bestAtA = -1;
  for (let i = 1; i <= a.length; i += 1) {
    const current = new Array<number>(width + 1).fill(0);
    for (let j = 1; j <= width; j += 1) {
      if (a.charAt(i - 1) !== b.charAt(j - 1)) continue;
      const length = (previous[j - 1] as number) + 1;
      current[j] = length;
      if (length < min) continue;
      const atA = i - length;
      const text = a.slice(atA, i);
      // 更长 ⇒ 取；同长 ⇒ `a` 里更先出现的那段（同一段只可能有一个起点，故无需再比 `b`）
      if (text.length > best.length || (text.length === best.length && atA < bestAtA)) {
        best = text;
        bestAtA = atA;
      }
    }
    previous = current;
  }
  if (best.length < min || bestAtA < 0) return null;
  return { text: best, atA: bestAtA };
}

/**
 * 一条触点串对一个文本的命中片段（`null`＝没碰到）：整条说法优先（旧口径），否则取其最长公共片段
 * （P2 订正：说法里的**词**也能碰）。
 */
function matchFragmentOf(text: string, touchpoint: string): { text: string; at: number } | null {
  const at = text.indexOf(touchpoint);
  if (at >= 0) return { text: touchpoint, at };
  const fragment = longestCommonFragment(text, touchpoint);
  if (fragment === null) return null;
  return { text: fragment.text, at: fragment.atA };
}

/**
 * **触点匹配**：字面包含即命中；一个意群可命中多个点；结果按触点串长度降序（长的优先）。
 *
 * 不排序前的命中顺序＝`points` 的遍历序 ⇒ 本函数对 `points` 的**数组顺序不敏感**（比较器是全序），
 * 因此「同一批点换个顺序传进来」得到逐字相同的 `TouchMatch`。
 */
export function matchTouchpoints(text: string, points: readonly TouchSource[]): TouchMatch {
  if (typeof text !== 'string') fail(`意群文本须为字符串：${JSON.stringify(text)}`);
  if (!Array.isArray(points)) fail(`points 须为数组：${JSON.stringify(points)}`);
  // 〔H153·D8〕**先对全部入参校验，再过滤**：非法点（空串触点／非数组／空 id）的抛法与改前逐字相同，
  // 不会因为「它没进候选」而漏抛。
  for (const point of points) assertTouchSource(point, '触点源');
  // 〔H153〕候选点＝倒排表给出的**超集**（口径与论证见 `touch-index.ts` 文件头）；候选之外的点一条判据都不跑。
  // 命中结果不变：候选只决定「跳过哪些必然不命中的点」，排序仍由本函数的比较器全序决定。
  const candidates = candidatePointIdsOf(touchPointIndexOf(points, MIN_LITERAL_FRAGMENT_CHARS), text);
  const hits: TouchHit[] = [];
  for (const point of points) {
    if (!candidates.has(point.id)) continue;
    const seen = new Set<string>();
    /** 同一点里同一个**命中片段**只算一次（不同说法可能落在同一段字面上）。 */
    const seenFragment = new Set<string>();
    for (const touchpoint of point.touchpoints) {
      if (seen.has(touchpoint)) continue; // 点内重复说法只算一次
      seen.add(touchpoint);
      const fragment = matchFragmentOf(text, touchpoint);
      if (fragment === null) continue;
      if (seenFragment.has(fragment.text)) continue;
      seenFragment.add(fragment.text);
      hits.push(
        Object.freeze({ pointId: point.id, touchpoint: fragment.text, length: fragment.text.length, at: fragment.at }),
      );
    }
  }
  hits.sort(compareHits);
  const pointIds: string[] = [];
  const seenPoints = new Set<string>();
  for (const hit of hits) {
    if (seenPoints.has(hit.pointId)) continue;
    seenPoints.add(hit.pointId);
    pointIds.push(hit.pointId);
  }
  return Object.freeze({ text, hits: Object.freeze(hits), pointIds: Object.freeze(pointIds) });
}

/**
 * **有没有命中**（`true` ⇔ 至少一条触点串命中 `text`）——与 `matchTouchpoints(...).hits.length > 0`
 * **同一判据、同一份实现**（都走 `matchFragmentOf`），只是不排 `hits`、不去重、不造对象。
 *
 * 存在的意义：覆盖口径（`merge.ts:touchpointCoverage`）只要「碰没碰到」，不需要命中片段。
 * 判据不在这里另写一份（留一份私有判据＝多一处口径漂移点）。
 */
export function textHitsTouchpoints(text: string, touchpoints: readonly string[]): boolean {
  if (typeof text !== 'string') fail(`意群文本须为字符串：${JSON.stringify(text)}`);
  if (!Array.isArray(touchpoints)) fail(`触点集须为字符串数组：${JSON.stringify(touchpoints)}`);
  for (const touchpoint of touchpoints) assertTouchpoint(touchpoint, '触点源');
  for (const touchpoint of touchpoints) {
    if (matchFragmentOf(text, touchpoint) !== null) return true;
  }
  return false;
}

/**
 * 从 `Store.points` 里取触点做匹配（薄封装：只读 `id`／`touchpoints`，**不碰**其它字段）。
 * 存在的意义是避免调用方自己 `map` 时把 `text` 误当触点（`MemoryPoint.text` 不是触点）。
 */
export function matchStoreTouchpoints(
  text: string,
  store: { readonly points: readonly TouchSource[] },
): TouchMatch {
  if (typeof store !== 'object' || store === null || !Array.isArray(store.points)) {
    fail('matchStoreTouchpoints.store 须含 points 数组');
  }
  return matchTouchpoints(text, store.points);
}

// ─────────────────────────────────────────────────────────────────────────────
// 断言与自检（导出给核验方**独立**跑；本件不自证结论）
// ─────────────────────────────────────────────────────────────────────────────

/**
 * 断言一个值是**合法的匹配结果**：形状齐全、命中按规则全序、`pointIds` 与命中序一致且去重。
 * 负控制思路：把 `hits` 故意逆序或把 `length` 改错 ⇒ 必抛。
 */
export function assertTouchMatch(value: unknown): asserts value is TouchMatch {
  if (typeof value !== 'object' || value === null) fail(`匹配结果不是对象：${JSON.stringify(value)}`);
  const match = value as Partial<TouchMatch>;
  if (typeof match.text !== 'string') fail(`匹配结果.text 须为字符串：${JSON.stringify(match.text)}`);
  if (!Array.isArray(match.hits)) fail(`匹配结果.hits 须为数组：${JSON.stringify(match.hits)}`);
  if (!Array.isArray(match.pointIds)) fail(`匹配结果.pointIds 须为数组：${JSON.stringify(match.pointIds)}`);
  const hits = match.hits as readonly TouchHit[];
  for (let i = 0; i < hits.length; i += 1) {
    const hit = hits[i];
    if (typeof hit !== 'object' || hit === null) fail(`命中[${i}] 不是对象`);
    if (typeof hit.pointId !== 'string' || hit.pointId.length === 0) fail(`命中[${i}].pointId 非法`);
    if (typeof hit.touchpoint !== 'string' || hit.touchpoint.length === 0) fail(`命中[${i}].touchpoint 非法`);
    if (hit.length !== hit.touchpoint.length) {
      fail(`命中[${i}].length 与触点串长度不符：${hit.length} ≠ ${hit.touchpoint.length}`);
    }
    if (!Number.isInteger(hit.at) || hit.at < 0) fail(`命中[${i}].at 须为非负整数：${JSON.stringify(hit.at)}`);
    if ((match.text as string).slice(hit.at, hit.at + hit.length) !== hit.touchpoint) {
      fail(`命中[${i}] 在原文里对不上（字面包含不成立）：at=${hit.at} touchpoint=${JSON.stringify(hit.touchpoint)}`);
    }
    if (i > 0 && compareHits(hits[i - 1], hit) > 0) fail(`命中[${i}] 违反排序（应 length↓ → at↑ → id → 串）`);
  }
  const pointIds = match.pointIds as readonly string[];
  const expected: string[] = [];
  const seen = new Set<string>();
  for (const hit of hits) {
    if (seen.has(hit.pointId)) continue;
    seen.add(hit.pointId);
    expected.push(hit.pointId);
  }
  if (pointIds.length !== expected.length || pointIds.some((id, i) => id !== expected[i])) {
    fail(`匹配结果.pointIds 与命中序不符：${JSON.stringify(pointIds)} ≠ ${JSON.stringify(expected)}`);
  }
}

/** 自检读数（每项都是**布尔事实**或清单，不含分数）。 */
export interface TouchInvariantCheck {
  /** 三项全过才为 `true`。 */
  readonly ok: boolean;
  /** 每条文本跑两遍，`JSON.stringify` 是否逐字相同（同输入同输出）。 */
  readonly deterministic: boolean;
  /** 每条文本的命中是否满足排序规则（长度降序）。 */
  readonly orderOk: boolean;
  /** 触点集为空的点被误命中的情形（`pointId@文本`；应为空数组）。 */
  readonly emptyTouchpointHits: readonly string[];
  /** 每次匹配的结果（供核验方抽查；与 `matchTouchpoints` 逐字相同）。 */
  readonly matches: readonly TouchMatch[];
}

/**
 * 断言级自检：同输入同输出 ＋ 排序合法 ＋ **触点集为空的点不会被自己命中**。
 * 注意：这不是「无损失」之类的结论，只是这三条不变式的读数。
 */
export function checkTouchInvariants(
  points: readonly TouchSource[],
  texts: readonly string[],
): TouchInvariantCheck {
  if (!Array.isArray(texts)) fail(`texts 须为数组：${JSON.stringify(texts)}`);
  const matches: TouchMatch[] = [];
  let deterministic = true;
  let orderOk = true;
  const emptyTouchpointHits: string[] = [];
  const emptyIds = points.filter((point) => point.touchpoints.length === 0).map((point) => point.id);
  for (const text of texts) {
    const first = matchTouchpoints(text, points);
    const second = matchTouchpoints(text, points);
    assertTouchMatch(first);
    assertTouchMatch(second);
    if (JSON.stringify(first) !== JSON.stringify(second)) deterministic = false;
    for (let i = 1; i < first.hits.length; i += 1) {
      if (first.hits[i].length > first.hits[i - 1].length) orderOk = false;
    }
    for (const pointId of first.pointIds) {
      if (emptyIds.includes(pointId)) emptyTouchpointHits.push(`${pointId}@${text}`);
    }
    matches.push(first);
  }
  return Object.freeze({
    ok: deterministic && orderOk && emptyTouchpointHits.length === 0,
    deterministic,
    orderOk,
    emptyTouchpointHits: Object.freeze(emptyTouchpointHits),
    matches: Object.freeze(matches),
  });
}

/** 词边界读数：命中的触点串是否**整个落在词序列的段边界上**（T1 责任面，本件只报不判红）。 */
export interface TouchAlignment {
  readonly ok: boolean;
  readonly checked: number;
  readonly unaligned: readonly TouchHit[];
}

/**
 * 复核「触点串长度下限由**词边界**保证」这条口径：命中的串若横跨词段边界，它就不是一个完整的词组合。
 * **只报不拦**——本件不因对齐失败丢弃命中（丢弃会改变匹配语义，且不是 T3 的判据）。
 * 词来源＝`segmentWords`（内置闭类表 ∪ 调用方 `lexicon`），不自造词表。
 */
export function checkTouchAlignment(
  text: string,
  points: readonly TouchSource[],
  lexicon: readonly string[] = [],
): TouchAlignment {
  const match = matchTouchpoints(text, points);
  const words = segmentWords(text, lexicon);
  const boundaries = new Set<number>();
  for (const word of words) boundaries.add(word.start);
  boundaries.add(text.length);
  const unaligned = match.hits.filter(
    (hit) => !(boundaries.has(hit.at) && boundaries.has(hit.at + hit.length)),
  );
  return Object.freeze({
    ok: unaligned.length === 0,
    checked: match.hits.length,
    unaligned: Object.freeze(unaligned),
  });
}
