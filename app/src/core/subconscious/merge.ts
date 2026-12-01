/**
 * core/subconscious/merge.ts —— 局部合并优化器「最少点 × 最大覆盖」（纯函数·零模型·零魔数·不落盘）
 *
 * ## 口径出处（不新造）
 * - 本批派单（方案试验）原文：「优化目标＝用最少的点覆盖最多的细节」；「允许合并的条件（两条都要）：
 *   ① **时间连续**：两点绑定的细节在时间上**无中断**（中间没有 `interrupted`／情境变化）；
 *   ② **覆盖不损失**：合并后覆盖 ＝ 两点覆盖之和（合并后的触点集为并集，能勾回全部细节）」；
 *   「合并结果：一个抽象点，**身份＝触点集并集**；文本**机械生成**（不许用模型）」；
 *   「优化时机：每轮结束后做一次**局部合并**（能合就合），反复直到没有可合」。
 * - `team/memory-v2-structure.md` §四（情景＝共享情境标记＋无中断；**中断是布尔事实**，由调用方在入库时判定并
 *   **直接开新云** ⇒ 「有没有中断」在 `Store` 里的**可读证据就是场景归属**，见条件①第 4 条）；
 *   §五（记忆点：触点集／绑定／强度＝比例）与 `model.ts` 的层注释「**层内不跨层合并**」；
 *   §十二.2「合并文本＝原文拼接（按出现顺序），**不重写、不生成**」。
 *
 * ## 实现的两条条件（逐条可被外部仪器复算）
 *
 * **条件① 时间连续**（`timeContinuityOf`，只读 `Store`，不读时钟）：
 * 1. 两点的**绑定句**（`bindings` 里 `detailId` 那支，含 `{pointId}` 传递）在 `Store.details` 的
 *    **出现序**上取并集，升序；取**首句到末句**这一段为「区间」；
 * 2. 区间内**不许有中断**——判据取**情景归属**：必须存在**一朵云**（`Scene`）同时含区间内的
 *    **全部**细节（含中间那些两点都没绑的）。中断是布尔事实、入库时直接开新云（§四）⇒
 *    没有一朵云装得下整个区间 ⇔ 中间断过 ⇒ `interrupted`。库里**一朵云都没有** ⇒ `no-scene-evidence`
 *    （连「一次相处」都没有 ⇒ 没有时间连续的证据，保守不合）；
 * 3. 区间内细节的 `t` 必须**非递减**（`time-reversed`：出现序与时刻序打架 ⇒ 时间证据自相矛盾）；
 * 4. 区间内相邻两条细节的**情景标记**（它们所切意群的 `scopes`）必须相交（`scene-change`：情境变了）。
 *    若某条细节**没有**意群标记 ⇒ 记 `markEvidenceMissing`（读数），**不据此拒绝**——
 *    「标记缺证据」不是「情境变了」的正向证据；①的中断证据由第 2 条（云）承担。此为读取法，见「团队构造·可读 2」。
 * 5. **区间内两点没绑的细节不算中断**（派单原话是「中间没有 `interrupted`／情境变化」，枚举的是中断，
 *    不是「有没有别的句子」）⇒ 那些细节记进 `gaps` 读数（**不据此拒绝**），合并点的绑定仍是两点**并集**；
 *    合并文本里的 `N` 也仍是**合并点自己覆盖**的条数，不是区间长度。
 *    〔订正〕本条是本次实现时对 ① 的第二稿读法：第一稿要求「区间内不许有空隙」，在真数据（H15 五十轮：
 *    100 细节／19 个意群层点，覆盖稀疏）上使**所有点对**都判 `time-gap`、零合并 ⇒ 与派单判据句不符，故改按本稿。
 *
 * **条件② 覆盖不损失**（`coveragePreserved`，判据本体只有一句：**旧覆盖的每一条都还在新覆盖里**）：
 * - 「覆盖」＝一个点的触点集**能勾回哪些细节**（`CoverageOracle`；缺省＝`touchpointCoverage`，
 *   判据**逐字委托 T3** 的 `matchTouchpoints`：整条说法命中 ∪ ≥2 字公共字面片段，与建点/检索同一把尺，不另立判据）；
 * - 判据＝「并集 ⊇ 两者之和」，**允许多出**（多出记 `gained` 读数）。派单写的是「＝两点覆盖之和」，
 *   其判据句是「**能勾回全部细节**」⇒ 本件按「不许少」实现；「多出也算不许」这一更严读法**未采纳**，
 *   已列为待裁项（见「团队构造·可读 1」）。
 *
 * **两个口径分支（性能所致，必须说清）**：
 * - **缺省口径**（`touchpointCoverage`）对「触点集取并集」是**封闭**的：一条细节被合并点碰到 ⇔ 它被
 *   A 的某条触点碰到或 B 的某条触点碰到（触点并集 ＋ `matchTouchpoints` 对触点集单调）⇒
 *   合并点覆盖**恒等于** `covA ∪ covB`。故本件在该口径下**不重算**合并点的覆盖（恒等式，重算是纯浪费：
 *   真 store 100 细节 × 上百触点 × 逐对 = 秒级→分钟级）。
 * - **注入口径**（`options.coverageOf` 不是 `touchpointCoverage` 本身）⇒ **一律重算** `oracle(store, merged)`，
 *   不看并集。③ 号负控制正是走这条分支。
 * - 因此：**在缺省口径下 `coverage-lost` 不会触发**（这是构造事实，不是「无损失」结论——那要核验方判）；
 *   该判据的可失败性由 ③ 号负控制（判据本体直喂 ＋ 注入径）证明。
 *
 * ## 合并出来的点（形状全走 `model.ts` 的构造器，非法即抛）
 * - `id`＝`merge:<前一个 id>+<后一个 id>`（前／后按**覆盖细节的首个出现序**定；同首则按 id 码位序 ⇒ 可复现）；
 * - `text`＝**机械生成**：`连续 <N> 句：<片段>／<片段>`，`N`＝覆盖细节条数（并集去重后的条数），
 *   片段＝两个点各自文本**去掉自己那层 `连续 k 句：` 头**后的原文（不重写、不摘要、不调模型；嵌套合并因此保持扁平）；
 * - `touchpoints`＝两点**并集**（序＝先第一个点后第二个点；去重即「积累」口径，不做同义词扩展）；
 * - `bindings`＝两点并集（同 `detailId`／`pointId` 只留一条）；
 * - `level`＝两点的层（**跨层不合**，故必然相同）；
 * - `hitCount`／`seenCount`＝**两者之和**（合并点继承两段历史；`hitCount ≤ seenCount` 逐项相加后仍成立）；
 *   强度是派生比例，本件不算、不存；
 * - `lastLitAt`＝两者中**较大者**，双 `null` ⇒ `null`（不发明哨兵数）。
 *
 * ## 纪律
 * - **零模型**：不 import 任何 model／adapter／网络件；文本全部机械拼接。
 * - **零魔数**：本件**没有**阈值、权重、分数、相似度、容量上限、每轮合并次数上限。
 *   出现的数字只有 `0`／`1`（计数起点、比例端点）与**数组下标**。
 * - **纯函数**：输入 `Store` → 输出**新** `Store`；原 `Store`、原 `MemoryPoint` 对象一个字段都不动；
 *   不读时钟／环境／随机；同输入同输出（缓存只按**点 id／对 id** 键，键的内容由输入决定，不引入新语义）。
 * - **不静默**：每个候选对都给 `MergeVerdict`（`allowed` ＋ 逐条理由 ＋ 覆盖读数）；
 *   未入库的点、非法 store 一律抛 `[subconscious] …`，不兜底、不猜。
 *
 * ## 性能处置（如实记，不改判据）
 * 真 store 量级（H15 五十轮：100 细节／130 点／370 意群）下，逐对判若每对都跑 `assertStore` 与
 * 「100 细节 × 每点上百触点」的匹配，会到分钟级。故：**公开入口断言一次**，内层走不重复断言的
 * 同名口径（`boundDetailIdsRaw` 与 `prune.ts:boundDetailIds` 同一走法：递归收集 `detailId`、`{pointId}` 传递）；
 * 覆盖按**点 id** 缓存、判定按**对 id** 缓存、首个出现序按点 id 缓存。
 * 缓存前提（**口径须遵守**）：覆盖口径只能依赖 `store.details` 与点自身，**不得**依赖 `store.points`
 * 的组成——点合并只动 `points`、不动 `details`／`scenes`，故本件内缓存不会失真。
 *
 * ## 入向绑定同步（H133 订正）
 * 合并点换 id（`merge:<a>+<b>` 取代两个旧 id）时，指向旧 id 的**入向** `{pointId}` 绑定必须同步改写
 * （重绑到合并点＋同键去重）——修前无人改写，整句层／概念层留下悬空引用，下一轮触点继承必炸
 * （真盘 H132 五十轮第 4 轮即此崩溃）。判据复用 `layers.ts:assertLayerBindings`：重绑结果当场红；
 * 继承处（`layers.ts:inheritLayerTouchpoints`）对悬空的检出**原样保留**，本件不放宽、不跳过。
 * 见 `rebindPointReferences`。
 *
 * ## 已知缺口（如实申报，不在本件偷偷补）
 * 1. `model.ts` **没有**「删点」操作（与 `point.ts` 申报的「没有替换点」同一缺口）⇒ 本件用文件内
 *    `replacePoints()` 组合出**新且冻结**的 `Store`（原对象不动），返回前跑 `assertStore()` 自证形状。
 * 2. `Store` **没有**「中断」字段（`interrupted` 是入库时调用方给的布尔事实，只落成「开新云」）⇒
 *    条件①的中断证据只能取「云归属」＋「出现序缺口」，无法直接读那个布尔。
 * 3. 派单示例文本「连续 7 句：加班／累／八点…」里的碎片是**信号词**；本件取的是**整句原文片段**，
 *    因为按词抽取要另立「哪个词算信号」的判据（`point.ts` 的信号提取未导出，且本单写域不动它）⇒ **缺依据**，
 *    不实现、不臆造词表。见报告「未决」。
 */

import {
  assertMemoryPoint,
  assertStore,
  makeMemoryPoint,
  type Detail,
  type MemoryBinding,
  type MemoryPoint,
  type Scene,
  type SenseGroup,
  type Store,
} from './model.js';
import { MIN_LITERAL_FRAGMENT_CHARS, textHitsTouchpoints } from './touch.js';
// 〔H153〕触点倒排索引：覆盖口径改成「先用细节侧倒排表取**候选细节**，再对候选跑原判据」，
// 不再「每个点 × 每条细节」地跑 15862 次判据（口径与等价性论证在 `touch-index.ts` 文件头）。
import { candidateDetailPositionsOf, touchDetailIndexOf } from './touch-index.js';
// 〔H133〕重绑后的判据复用 `layers.ts` 的既有断言（唯一份，不自造）：合并点换 id 的那一刻就红，
// 不拖到下一轮触点继承（`layers.ts:inheritLayerTouchpoints`）才炸。层级规则 L-R1..L-R5 不涉及
// subsystem 内部 import；本件不许被 `layers.ts` 反向 import（无环：layers.ts 不 import 本件）。
import { assertLayerBindings } from './layers.js';

/** 统一抛法（同仓风格：前缀标模块，不兜底）。 */
function fail(message: string): never {
  throw new Error(`[subconscious] ${message}`);
}

/** 码位序比较（不用 `localeCompare`：结果随宿主 locale 变，破坏「同输入同输出」）。 */
function codeSort(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function pushUnique(list: string[], value: string): void {
  if (!list.includes(value)) list.push(value);
}

function pushReason(list: MergeRefusal[], reason: MergeRefusal): void {
  if (!list.includes(reason)) list.push(reason);
}

// ─────────────────────────────────────────────────────────────────────────────
// 覆盖口径（可注入；缺省＝触点集能勾回的细节）
// ─────────────────────────────────────────────────────────────────────────────

/**
 * **覆盖口径**＝给定一个点，它**能勾回哪些细节**（返回细节 id，顺序＝`Store.details` 出现序）。
 * 缺省实现见 `touchpointCoverage`；核验方可用自己的口径注入（本件不自证「覆盖」该长什么样）。
 */
export type CoverageOracle = (store: Store, point: MemoryPoint) => readonly string[];

/**
 * 缺省覆盖口径：用**该点的触点集**去碰每一条细节的原文，碰到就算「勾得回」。
 * 判据**逐字复用** T3 的 `matchTouchpoints`（与建点 G1、检索同一把尺：整条说法命中 ∪ ≥ 2 字公共字面片段）；
 * 本件不新增匹配规则、不设分数、不做同义词扩展。
 *
 * 〔H153〕**取候选再判**：细节侧倒排表（`touch-index.ts`）给出「该点的触点**可能**碰到的细节位置」——
 * 那是精确覆盖集的**超集**（长度 ≥ `MIN_LITERAL_FRAGMENT_CHARS` 的公共片段必含一个公共 n-gram；
 * 短串走「整条被包含」那一支）；再由 `touch.ts` 的**原判据**（`textHitsTouchpoints`，同一份 `matchFragmentOf`）
 * 精确判定。候选位置按升序返回＝`Store.details` 出现序 ⇒ `covered` 的顺序与内容与改前逐字相同。
 */
export function touchpointCoverage(store: Store, point: MemoryPoint): readonly string[] {
  const covered: string[] = [];
  const detailIndex = touchDetailIndexOf(store.details, MIN_LITERAL_FRAGMENT_CHARS);
  for (const at of candidateDetailPositionsOf(detailIndex, point.touchpoints)) {
    const detail = store.details[at];
    if (!textHitsTouchpoints(detail.text, point.touchpoints)) continue;
    covered.push(detail.id);
  }
  return Object.freeze(covered);
}

// ─────────────────────────────────────────────────────────────────────────────
// 条件① 时间连续
// ─────────────────────────────────────────────────────────────────────────────

/** 不许合并的理由（**逐条可复算**；`allowed === true` ⇔ 本表为空）。 */
export const MERGE_REFUSALS = Object.freeze([
  'level-mismatch',
  'no-bound-detail',
  'unknown-detail',
  'time-reversed',
  'no-scene-evidence',
  'interrupted',
  'scene-change',
  'coverage-lost',
] as const);

export type MergeRefusal = (typeof MERGE_REFUSALS)[number];

/** 条件①的读数（外部仪器可对每个候选对独立复算）。 */
export interface TimeContinuityReading {
  /** ①整条成立 ⇔ `reasons` 为空。 */
  readonly continuous: boolean;
  /** 两点绑定句的并集（按 `Store.details` 出现序）。 */
  readonly detailIds: readonly string[];
  /** 区间内**两点都没绑**的细节 id（读数；**不是拒绝理由**，见文件头条件①第 5 条）。 */
  readonly gaps: readonly string[];
  /** 同时含**区间内全部**细节的情景 id（空 ⇒ 中间断过／库里没有云）。 */
  readonly scenes: readonly string[];
  /** 是否有相邻细节**缺**情景标记证据（读数，**不据此拒绝**；见文件头条件①第 4 条）。 */
  readonly markEvidenceMissing: boolean;
  /** 拒绝理由（空＝通过）。 */
  readonly reasons: readonly MergeRefusal[];
}

/**
 * 点绑定的细节 id（去重、序＝首次出现序）。
 * **与 `prune.ts:boundDetailIds` 同一走法**（`{detailId}` 直收，`{pointId}` 递归传递，环靠 visited 断），
 * 差别只有一处：不重复跑 `assertStore`（内层循环用；公开口径仍是 `prune.ts` 那份）。
 */
/**
 * 〔H154·刀3〕点 id → 点对象的索引（按 `points` 数组身份缓存）。
 *
 * 修前：`boundDetailIdsRaw` **每次调用**都先把全部点扫一遍建 `Map`（真库 77 点 × 每步 77 次调用
 * ⇒ 每步 5929 次 `Map.set`）。索引只改**取数方式**：`byId.get(id)` 与「扫一遍同名点」取到的是同一个对象，
 * 绑定集合的内容与顺序逐字不变。`Store` 按契约不可变（数组冻结、点对象冻结）⇒ 以数组身份为键不会失真。
 */
const pointMaps = new WeakMap<readonly MemoryPoint[], ReadonlyMap<string, MemoryPoint>>();

function pointMapOf(points: readonly MemoryPoint[]): ReadonlyMap<string, MemoryPoint> {
  const cached = pointMaps.get(points);
  if (cached !== undefined) return cached;
  const byId = new Map<string, MemoryPoint>();
  for (const point of points) byId.set(point.id, point);
  pointMaps.set(points, byId);
  return byId;
}

function boundDetailIdsRaw(
  points: readonly MemoryPoint[],
  pointId: string,
  byId: ReadonlyMap<string, MemoryPoint> = pointMapOf(points),
): readonly string[] {
  const out: string[] = [];
  const visited = new Set<string>();
  const walk = (id: string): void => {
    if (visited.has(id)) return;
    visited.add(id);
    const point = byId.get(id);
    if (point === undefined) return;
    for (const binding of point.bindings) {
      if ('detailId' in binding) pushUnique(out, binding.detailId);
      else walk(binding.pointId);
    }
  };
  walk(pointId);
  return Object.freeze(out);
}

/**
 * 〔H151〕**按 Store 预建的只读索引**（一次扫描建好，后续 O(1)／O(k)）。
 *
 * 修前：`scopesOfDetail` 每调一次都扫全库 `senseGroups`（真库 2043 条 × 每轮 36 万次），`indexMapOf`
 * 每个候选对都重建一次；`timeContinuityRaw` 里判「云是否含区间全部细节」用 `includes`（O(区间×云)）。
 * 索引只改**取数方式**，读到的集合内容与顺序与逐次扫描逐字相同；`Store` 不可变 ⇒ 以 Store 对象为键缓存不会失真。
 */
interface StoreIndex {
  /** `sentenceId` → 该句所有意群的 `scopes` 并集（序＝首次出现序）。 */
  readonly scopesBySentence: ReadonlyMap<string, readonly string[]>;
  /** 细节 id → 在 `Store.details` 里的出现序。 */
  readonly detailPos: ReadonlyMap<string, number>;
  /** 情景 id → 该云细节 id 集（成员判据同 `detailIds.includes`）。 */
  readonly sceneMembers: ReadonlyMap<string, ReadonlySet<string>>;
  /** 点 id → 绑定细节 id（惰性填；口径仍是 `boundDetailIdsRaw`）。 */
  readonly boundByPoint: Map<string, readonly string[]>;
  /** 出现序上「时刻倒退」的**前缀计数**（下标 i＝到细节 i 为止，相邻 i-1→i 是否倒退的条数）。 */
  readonly timeReversedPrefix: readonly number[];
  /** 出现序上「相邻细节缺情景标记」的前缀计数（读数 `markEvidenceMissing` 的判据）。 */
  readonly markMissingPrefix: readonly number[];
  /** 出现序上「相邻细节情景标记不相交」的前缀计数（拒绝理由 `scene-change` 的判据）。 */
  readonly sceneChangePrefix: readonly number[];
  /** 情景 id → 按 `Store.details` 出现序的成员前缀计数（区间内是否全在本云：差值＝区间长度）。 */
  readonly scenePrefixes: ReadonlyMap<string, readonly number[]>;
  /** 〔H153〕点 id → 绑定细节的**出现序**（升序，惰性填；口径＝`boundDetailIdsIn` ＋ `detailPos`）。 */
  readonly boundSpans: Map<string, BoundSpan>;
}

/**
 * 〔H153〕一个点的绑定细节在 `Store.details` 里的**出现序**读数（合并候选对前置筛用）。
 * `positions` 升序；`unknown`＝有绑定细节不在 `Store.details` 里（`timeContinuityRaw` 的 `unknown-detail`）。
 */
interface BoundSpan {
  readonly positions: readonly number[];
  readonly unknown: boolean;
}

const storeIndexes = new WeakMap<Store, StoreIndex>();
const EMPTY_SCOPES: readonly string[] = Object.freeze([]);

/**
 * 〔H154·刀3〕**只按集合数组身份缓存**派生件：`Store` 的四个集合都是冻结数组（`model.ts:frozenStore`），
 * 而 `model.ts:freezeList` 已改成「已冻结的数组原样返回」⇒ 新建 `Store` 壳时未改动的集合**保持同一身份**，
 * 派生件可以跨步复用。冻结不可逆 ⇒ 数组内容不会再变，缓存不会失真。
 *
 * 修前：`storeIndexOf` 每个新 `Store` 都重扫 2043 条意群建 `scopesBySentence`、给 38 朵云各建 206 长前缀数组。
 */
const groupScopesCache = new WeakMap<readonly SenseGroup[], ReadonlyMap<string, readonly string[]>>();
const detailPosCache = new WeakMap<readonly Detail[], ReadonlyMap<string, number>>();
const detailPrefixCache = new WeakMap<readonly Detail[], WeakMap<readonly SenseGroup[], {
  readonly timeReversedPrefix: readonly number[];
  readonly markMissingPrefix: readonly number[];
  readonly sceneChangePrefix: readonly number[];
}>>();
const sceneIndexCache = new WeakMap<readonly Scene[], WeakMap<readonly Detail[], {
  readonly sceneMembers: ReadonlyMap<string, ReadonlySet<string>>;
  readonly scenePrefixes: ReadonlyMap<string, readonly number[]>;
}>>();

/** 缓存取数：容器已冻结才落表（未冻结的容器内容可变，缓存会失真）。 */
function derivedOnce<K extends object, V>(cache: WeakMap<K, V>, key: K, build: () => V): V {
  const hit = cache.get(key);
  if (hit !== undefined) return hit;
  const built = build();
  if (Object.isFrozen(key)) cache.set(key, built);
  return built;
}

function scopesBySentenceOf(groups: readonly SenseGroup[]): ReadonlyMap<string, readonly string[]> {
  return derivedOnce(groupScopesCache, groups, () => {
    const map = new Map<string, string[]>();
    for (const group of groups) {
      let list = map.get(group.sentenceId);
      if (list === undefined) {
        list = [];
        map.set(group.sentenceId, list);
      }
      for (const scope of group.scopes) pushUnique(list, scope);
    }
    return map as ReadonlyMap<string, readonly string[]>;
  });
}

function detailPosOf(details: readonly Detail[]): ReadonlyMap<string, number> {
  return derivedOnce(detailPosCache, details, () => {
    const map = new Map<string, number>();
    details.forEach((detail, index) => map.set(detail.id, index));
    return map as ReadonlyMap<string, number>;
  });
}

/** 相邻对判据的前缀计数（`details` 与 `groups` 两个数组身份共同决定结果）。 */
function prefixesOf(
  details: readonly Detail[],
  groups: readonly SenseGroup[],
  scopesBySentence: ReadonlyMap<string, readonly string[]>,
): {
  readonly timeReversedPrefix: readonly number[];
  readonly markMissingPrefix: readonly number[];
  readonly sceneChangePrefix: readonly number[];
} {
  let byGroups = detailPrefixCache.get(details);
  if (byGroups === undefined) {
    byGroups = new WeakMap();
    if (Object.isFrozen(details)) detailPrefixCache.set(details, byGroups);
  }
  const inner = byGroups;
  return derivedOnce(inner, groups, () => {
    const count = details.length;
    const timeReversedPrefix = new Array<number>(count).fill(0);
    const markMissingPrefix = new Array<number>(count).fill(0);
    const sceneChangePrefix = new Array<number>(count).fill(0);
    for (let at = 1; at < count; at += 1) {
      const previous = details[at - 1];
      const current = details[at];
      timeReversedPrefix[at] = timeReversedPrefix[at - 1] + (current.t < previous.t ? 1 : 0);
      const previousScopes = scopesBySentence.get(previous.id) ?? EMPTY_SCOPES;
      const currentScopes = scopesBySentence.get(current.id) ?? EMPTY_SCOPES;
      const missing = previousScopes.length === 0 || currentScopes.length === 0;
      markMissingPrefix[at] = markMissingPrefix[at - 1] + (missing ? 1 : 0);
      const changed = !missing && !previousScopes.some((scope) => currentScopes.includes(scope));
      sceneChangePrefix[at] = sceneChangePrefix[at - 1] + (changed ? 1 : 0);
    }
    return Object.freeze({
      timeReversedPrefix: Object.freeze(timeReversedPrefix),
      markMissingPrefix: Object.freeze(markMissingPrefix),
      sceneChangePrefix: Object.freeze(sceneChangePrefix),
    });
  });
}

/** 云成员集与「区间内是否全在本云」的前缀计数（`scenes` 与 `details` 两个数组身份共同决定结果）。 */
function sceneFactsOf(
  store: Store,
  _scopesBySentence: ReadonlyMap<string, readonly string[]>,
): {
  readonly sceneMembers: ReadonlyMap<string, ReadonlySet<string>>;
  readonly scenePrefixes: ReadonlyMap<string, readonly number[]>;
} {
  let byDetails = sceneIndexCache.get(store.scenes);
  if (byDetails === undefined) {
    byDetails = new WeakMap();
    if (Object.isFrozen(store.scenes)) sceneIndexCache.set(store.scenes, byDetails);
  }
  const inner = byDetails;
  return derivedOnce(inner, store.details, () => {
    const sceneMembers = new Map<string, ReadonlySet<string>>();
    for (const scene of store.scenes) sceneMembers.set(scene.id, new Set(scene.detailIds));
    const scenePrefixes = new Map<string, readonly number[]>();
    const count = store.details.length;
    for (const scene of store.scenes) {
      const members = sceneMembers.get(scene.id) as ReadonlySet<string>;
      const prefix = new Array<number>(count + 1).fill(0);
      for (let at = 0; at < count; at += 1) {
        prefix[at + 1] = prefix[at] + (members.has(store.details[at].id) ? 1 : 0);
      }
      scenePrefixes.set(scene.id, Object.freeze(prefix));
    }
    return Object.freeze({ sceneMembers, scenePrefixes });
  });
}

function storeIndexOf(store: Store): StoreIndex {
  const cached = storeIndexes.get(store);
  if (cached !== undefined) return cached;
  const scopesBySentence = scopesBySentenceOf(store.senseGroups);
  const detailPos = detailPosOf(store.details);

  // 相邻对判据的前缀计数：区间 [first, last] 的「有没有」＝两端前缀计数之差是否 > 0（与逐对扫逐字同判）。
  // 〔H154〕只依赖「细节序 ＋ 意群作用域」⇒ 按这两个数组的身份缓存（未改动时跨步复用）。
  const prefixes = prefixesOf(store.details, store.senseGroups, scopesBySentence);

  // 〔H154〕云成员与前缀只依赖「云表 ＋ 细节序」⇒ 同样按数组身份缓存。
  const sceneFacts = sceneFactsOf(store, scopesBySentence);
  void scopesBySentence;

  const index: StoreIndex = {
    scopesBySentence,
    detailPos,
    sceneMembers: sceneFacts.sceneMembers,
    boundByPoint: new Map<string, readonly string[]>(),
    timeReversedPrefix: prefixes.timeReversedPrefix,
    markMissingPrefix: prefixes.markMissingPrefix,
    sceneChangePrefix: prefixes.sceneChangePrefix,
    scenePrefixes: sceneFacts.scenePrefixes,
    boundSpans: new Map<string, BoundSpan>(),
  };
  storeIndexes.set(store, index);
  return index;
}

/** 一条细节在 `Store.details` 里的出现序（不存在 ⇒ `undefined`，不猜位置）。 */
function indexMapOf(store: Store): ReadonlyMap<string, number> {
  return storeIndexOf(store).detailPos;
}

/** 点绑定细节（按 Store 缓存；口径与 `boundDetailIdsRaw` 逐字相同）。 */
function boundDetailIdsIn(store: Store, pointId: string): readonly string[] {
  const index = storeIndexOf(store);
  const cached = index.boundByPoint.get(pointId);
  if (cached !== undefined) return cached;
  const ids = boundDetailIdsRaw(store.points, pointId);
  index.boundByPoint.set(pointId, ids);
  return ids;
}

/** 〔H153〕点绑定细节的**出现序**（升序、去重；`unknown`＝有绑定细节不在库里）。按 Store 缓存。 */
function boundSpanIn(store: Store, pointId: string): BoundSpan {
  const index = storeIndexOf(store);
  const cached = index.boundSpans.get(pointId);
  if (cached !== undefined) return cached;
  const positions: number[] = [];
  let unknown = false;
  for (const id of boundDetailIdsIn(store, pointId)) {
    const at = index.detailPos.get(id);
    if (at === undefined) {
      unknown = true;
      continue;
    }
    if (!positions.includes(at)) positions.push(at);
  }
  positions.sort((left, right) => left - right);
  const span: BoundSpan = Object.freeze({ positions: Object.freeze(positions), unknown });
  index.boundSpans.set(pointId, span);
  return span;
}

/**
 * 〔H153〕**合并候选对的前置筛**：只用「① 时间连续」的**必要条件**（都是必要非充分 ⇒ 仍是超集）。
 *
 * 判据逐条（与 `timeContinuityRaw` 一一对应；本函数只回答「**有没有可能**连续」，不代替判定）：
 * - 两点各自都要有绑定细节（否则 `timeContinuityRaw` 必推 `no-bound-detail`）；
 * - 绑定细节都要在 `Store.details` 里（否则必推 `unknown-detail`）；
 * - 首句到末句的区间上：无「时刻倒退」（`timeReversedPrefix` 差 0）、无「相邻情景标记不相交」
 *   （`sceneChangePrefix` 差 0）、且**存在一朵云**装下整个区间（否则 `interrupted`／`no-scene-evidence`）。
 * - 满足以上，`timeContinuityRaw` 的 `reasons` 仍可能非空（例如 `markEvidenceMissing` 只是读数，不影响，
 *   但这里**不**据此放行任何别的理由）⇒ 放行后**仍走原 `judgeIn`**，判据一行未改。
 *
 * 为什么不用触点索引当键：可合性由**绑定区间／情境**决定，与触点集无关（触点集不相交的点对也可能可合，
 * 且触点并集不改变覆盖）⇒ 用触点取候选对会**改语义**（漏判）。见 PLAN §D4。
 */
function pairMayBeContinuous(store: Store, a: MemoryPoint, b: MemoryPoint): boolean {
  const first = boundSpanIn(store, a.id);
  const second = boundSpanIn(store, b.id);
  if (first.positions.length === 0 || second.positions.length === 0) return false;
  if (first.unknown || second.unknown) return false;
  const low = Math.min(first.positions[0] as number, second.positions[0] as number);
  const high = Math.max(
    first.positions[first.positions.length - 1] as number,
    second.positions[second.positions.length - 1] as number,
  );
  const prefix = storeIndexOf(store);
  if (high > low && prefix.timeReversedPrefix[high] - prefix.timeReversedPrefix[low] > 0) return false;
  if (high > low && prefix.sceneChangePrefix[high] - prefix.sceneChangePrefix[low] > 0) return false;
  const span = high - low + 1;
  for (const scene of store.scenes) {
    const scenePrefix = prefix.scenePrefixes.get(scene.id);
    if (scenePrefix !== undefined && scenePrefix[high + 1] - scenePrefix[low] === span) return true;
  }
  return false;
}

/** 条件①的**无断言**内层（公开 `timeContinuityOf` 断言后走这里）。 */
function timeContinuityRaw(store: Store, a: MemoryPoint, b: MemoryPoint): TimeContinuityReading {
  if (a.id === b.id) fail(`不可自合（同一个点）：${JSON.stringify(a.id)}`);

  const positions: number[] = [];
  const reasons: MergeRefusal[] = [];
  const indexOf = indexMapOf(store);

  for (const point of [a, b]) {
    const ids = boundDetailIdsIn(store, point.id);
    if (ids.length === 0) {
      pushReason(reasons, 'no-bound-detail');
      continue;
    }
    for (const id of ids) {
      const at = indexOf.get(id);
      if (at === undefined) {
        pushReason(reasons, 'unknown-detail');
        continue;
      }
      if (!positions.includes(at)) positions.push(at);
    }
  }
  positions.sort((x, y) => x - y);

  if (positions.length === 0) {
    return Object.freeze({
      continuous: false,
      detailIds: Object.freeze([]),
      gaps: Object.freeze([]),
      scenes: Object.freeze([]),
      markEvidenceMissing: false,
      reasons: Object.freeze(reasons.length === 0 ? (['no-bound-detail'] as readonly MergeRefusal[]) : reasons),
    });
  }

  const first = positions[0];
  const last = positions[positions.length - 1];
  /** 区间＝首句到末句（含中间两点都没绑的细节）：①的分家判据都在这段上判。 */
  const detailIds: string[] = positions.map((at) => store.details[at].id);
  const positionSet = new Set<number>(positions);
  const gaps: string[] = [];
  for (let at = first; at <= last; at += 1) {
    if (!positionSet.has(at)) gaps.push(store.details[at].id);
  }

  // 〔H151〕三条相邻对判据改用**前缀计数**（区间两端的差 > 0 ⇔ 区间内存在这样的相邻对）。
  // 判据与读数逐字相同（只把「逐对扫」换成「查前缀差」）；见 `storeIndexOf` 的前缀数组。
  const prefix = storeIndexOf(store);
  if (last > first && prefix.timeReversedPrefix[last] - prefix.timeReversedPrefix[first] > 0) {
    pushReason(reasons, 'time-reversed');
  }

  const scenes: string[] = [];
  const span = last - first + 1;
  for (const scene of store.scenes) {
    const scenePrefix = prefix.scenePrefixes.get(scene.id);
    // 区间内该云成员数 == 区间长度 ⇔ 区间内**每条**细节都在云里（与 `interval.every(includes)` 同判）。
    if (scenePrefix !== undefined && scenePrefix[last + 1] - scenePrefix[first] === span) scenes.push(scene.id);
  }
  if (scenes.length === 0) pushReason(reasons, store.scenes.length === 0 ? 'no-scene-evidence' : 'interrupted');

  let markEvidenceMissing = false;
  if (last > first && prefix.markMissingPrefix[last] - prefix.markMissingPrefix[first] > 0) {
    markEvidenceMissing = true;
  }
  if (last > first && prefix.sceneChangePrefix[last] - prefix.sceneChangePrefix[first] > 0) {
    pushReason(reasons, 'scene-change');
  }

  return Object.freeze({
    continuous: reasons.length === 0,
    detailIds: Object.freeze(detailIds),
    gaps: Object.freeze(gaps),
    scenes: Object.freeze(scenes),
    markEvidenceMissing,
    reasons: Object.freeze(reasons),
  });
}

/**
 * **条件①**：两点绑定的细节在时间上有没有中断。
 * 判据逐条见文件头「条件①」；本函数只读 `Store`，不读时钟、不看 `interrupted` 布尔。
 */
export function timeContinuityOf(store: Store, a: MemoryPoint, b: MemoryPoint): TimeContinuityReading {
  assertStore(store);
  assertMemoryPoint(a);
  assertMemoryPoint(b);
  return timeContinuityRaw(store, a, b);
}

// ─────────────────────────────────────────────────────────────────────────────
// 条件② 覆盖不损失
// ─────────────────────────────────────────────────────────────────────────────

/** 一次合并的三份覆盖读数（同一口径：前一点／后一点／合并后的点）。 */
export interface MergeCoverageSets {
  readonly a: readonly string[];
  readonly b: readonly string[];
  readonly merged: readonly string[];
}

/** 覆盖判据的读数。 */
export interface CoverageCheck {
  /** ⇔ `lost` 为空（**只判「少没少」**；多出的记 `gained`，不据此拒绝）。 */
  readonly ok: boolean;
  /** 旧覆盖里有、新覆盖里没有的细节（**负控制就看这一栏非空时 `ok === false`**）。 */
  readonly lost: readonly string[];
  /** 新覆盖比旧覆盖多出来的细节（读数；不是错误）。 */
  readonly gained: readonly string[];
}

/**
 * **条件②判据本体**：合并后覆盖是否**没少**。
 *
 * 输入是**显式覆盖集**（不做任何假设、不读 `Store`）⇒ 核验方可以拿任意三份集合直接复算，
 * 也可以喂一份「少了一条」的读数来证明这条判据**会真报错**（自测③a）。
 */
export function coveragePreserved(coverage: MergeCoverageSets): CoverageCheck {
  const lost: string[] = [];
  // 〔H151〕用集合查「还在不在」（修前对每条旧覆盖都 `merged.includes` ⇒ O(n²)）。判据与读数顺序不变。
  const mergedSet = new Set<string>(coverage.merged);
  for (const id of [...coverage.a, ...coverage.b]) {
    if (!mergedSet.has(id)) pushUnique(lost, id);
  }
  const before = new Set<string>([...coverage.a, ...coverage.b]);
  const gained: string[] = [];
  for (const id of coverage.merged) if (!before.has(id)) pushUnique(gained, id);
  return Object.freeze({ ok: lost.length === 0, lost: Object.freeze(lost), gained: Object.freeze(gained) });
}

// ─────────────────────────────────────────────────────────────────────────────
// 合并出来那个点（机械生成，全部走 model.ts 的构造器）
// ─────────────────────────────────────────────────────────────────────────────

/** 合并点文本的头：`连续 <N> 句：`（`N`＝覆盖细节条数；机械生成用，也可被外部仪器识别）。 */
export const MERGE_TEXT_HEADER_RE = /^连续 \d+ 句：/u;

/** 去掉一层合并头（嵌套合并保持扁平；只认本件自己生成的那一种形状）。 */
export function stripMergeHeader(text: string): string {
  return text.replace(MERGE_TEXT_HEADER_RE, '');
}

/** 机械生成合并点文本：`连续 <N> 句：<片段>／<片段>`（片段＝原文去头，按给定顺序拼接，不改写）。 */
export function mergedTextOf(detailCount: number, texts: readonly string[]): string {
  const fragments = texts.map(stripMergeHeader);
  return `连续 ${detailCount} 句：${fragments.join('／')}`;
}

/** 合并点的 id（**按给定顺序**；`merge:<前>+<后>`，确定性由调用方给的顺序决定）。 */
export function mergedPointIdOf(first: MemoryPoint, second: MemoryPoint): string {
  return `merge:${first.id}+${second.id}`;
}

/**
 * 造出「两点合并后」的那个点（**纯构造**，不判条件、不改输入）。
 * 逐字段口径见文件头「合并出来的点」；`level` 取 `first` 的层（跨层不合由判据拦，构造不掩）。
 */
export function buildMergedPoint(
  first: MemoryPoint,
  second: MemoryPoint,
  detailIds: readonly string[],
): MemoryPoint {
  assertMemoryPoint(first);
  assertMemoryPoint(second);
  if (!Array.isArray(detailIds)) fail(`buildMergedPoint.detailIds 须为数组：${JSON.stringify(detailIds)}`);

  const touchpoints: string[] = [];
  for (const touch of [...first.touchpoints, ...second.touchpoints]) pushUnique(touchpoints, touch);

  const bindings: MemoryBinding[] = [];
  const seenBindings = new Set<string>();
  for (const binding of [...first.bindings, ...second.bindings]) {
    const key = 'detailId' in binding ? `detail:${binding.detailId}` : `point:${binding.pointId}`;
    if (seenBindings.has(key)) continue;
    seenBindings.add(key);
    bindings.push(Object.freeze({ ...binding }));
  }

  const lit = [first.lastLitAt, second.lastLitAt].filter((value): value is number => value !== null);

  return makeMemoryPoint({
    id: mergedPointIdOf(first, second),
    text: mergedTextOf(detailIds.length, [first.text, second.text]),
    level: first.level,
    touchpoints,
    bindings,
    hitCount: first.hitCount + second.hitCount,
    seenCount: first.seenCount + second.seenCount,
    lastLitAt: lit.length === 0 ? null : Math.max(...lit),
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// 判据合成：一对点能不能合
// ─────────────────────────────────────────────────────────────────────────────

/** 判一对点的完整读数（`allowed` ⇔ `reasons` 为空）。 */
export interface MergeVerdict {
  readonly allowed: boolean;
  /** 同层（`model.ts` §五「层内不跨层合并」）。 */
  readonly sameLevel: boolean;
  /** 条件①读数。 */
  readonly time: TimeContinuityReading;
  /** 条件②的三份覆盖读数。 */
  readonly coverage: MergeCoverageSets;
  /** 条件②判据读数。 */
  readonly coverageCheck: CoverageCheck;
  /** 不许合并的理由（**逐条**；空＝可以合）。 */
  readonly reasons: readonly MergeRefusal[];
  /** 合并后会得到的那个点（**即使不许合也给出**，供读数与抽查；不会写进任何 `Store`）。 */
  readonly merged: MemoryPoint;
}

/** 判据的可选项：覆盖口径（缺省 `touchpointCoverage`）。 */
export interface MergeOptions {
  readonly coverageOf?: CoverageOracle;
}

/** 一次「判定会话」内的缓存（键只由输入决定；不作隐式状态跨调用保留）。 */
interface JudgeContext {
  readonly oracle: CoverageOracle;
  /** 口径是不是缺省那份（缺省对触点并集封闭 ⇒ 合并点覆盖不必重算，见文件头）。 */
  readonly unionClosed: boolean;
  /** 点 id → 覆盖。 */
  readonly coverage: Map<string, readonly string[]>;
  /** 点 id → 首个覆盖细节的出现序。 */
  readonly firstIndex: Map<string, number>;
  /** `a.id` → `b.id` → 判定（点对的内容不随合并而变，故可跨趟复用）。〔H151〕嵌套表免得每次重扫都拼键串。 */
  readonly verdicts: Map<string, Map<string, MergeVerdict>>;
}

function createContext(store: Store, oracle: CoverageOracle): JudgeContext {
  void store;
  return {
    oracle,
    unionClosed: oracle === touchpointCoverage,
    coverage: new Map<string, readonly string[]>(),
    firstIndex: new Map<string, number>(),
    verdicts: new Map<string, Map<string, MergeVerdict>>(),
  };
}

function coverageIn(store: Store, point: MemoryPoint, context: JudgeContext): readonly string[] {
  const cached = context.coverage.get(point.id);
  if (cached !== undefined) return cached;
  const covered = context.oracle(store, point);
  if (!Array.isArray(covered)) fail(`覆盖口径须返回数组：${JSON.stringify(point.id)}`);
  context.coverage.set(point.id, covered);
  return covered;
}

/** 合并点的覆盖：缺省口径走并集恒等（见文件头）；注入口径**重算**。 */
function mergedCoverageIn(
  store: Store,
  merged: MemoryPoint,
  first: readonly string[],
  second: readonly string[],
  context: JudgeContext,
): readonly string[] {
  if (context.unionClosed) {
    // 〔H151〕并集用集合查重（修前 `pushUnique` 对每条都 `includes` ⇒ 两份覆盖各 ~65 条时 O(n²)）。
    // 输出顺序仍是「先第一个点、后第二个点，去重留首次出现」——与 `pushUnique` 逐字相同。
    const seen = new Set<string>(first);
    const union: string[] = [...first];
    for (const id of second) {
      if (seen.has(id)) continue;
      seen.add(id);
      union.push(id);
    }
    return Object.freeze(union);
  }
  return coverageIn(store, merged, context);
}

function firstDetailIndexIn(store: Store, point: MemoryPoint, context: JudgeContext): number {
  const cached = context.firstIndex.get(point.id);
  if (cached !== undefined) return cached;
  const indexOf = indexMapOf(store);
  let best = Number.POSITIVE_INFINITY;
  for (const id of boundDetailIdsIn(store, point.id)) {
    const at = indexOf.get(id);
    if (at === undefined) continue;
    if (at < best) best = at;
  }
  context.firstIndex.set(point.id, best);
  return best;
}

/** 两点的先后序：按**首个覆盖细节的出现序**（同首则按 id 码位序 ⇒ 全序、可复现）。 */
function orderPair(store: Store, a: MemoryPoint, b: MemoryPoint, context: JudgeContext): readonly [MemoryPoint, MemoryPoint] {
  const left = firstDetailIndexIn(store, a, context);
  const right = firstDetailIndexIn(store, b, context);
  if (left < right) return Object.freeze([a, b] as const);
  if (right < left) return Object.freeze([b, a] as const);
  return codeSort(a.id, b.id) <= 0 ? Object.freeze([a, b] as const) : Object.freeze([b, a] as const);
}

/** 判定的内层（无断言、带缓存；跨层对**不跑判据**——`model.ts` 明文「层内不跨层合并」）。 */
function judgeIn(store: Store, a: MemoryPoint, b: MemoryPoint, context: JudgeContext): MergeVerdict {
  if (a.level !== b.level) {
    const order = orderPair(store, a, b, context);
    const time = timeContinuityRaw(store, a, b);
    return Object.freeze({
      allowed: false,
      sameLevel: false,
      time,
      coverage: Object.freeze({ a: Object.freeze([]), b: Object.freeze([]), merged: Object.freeze([]) }),
      coverageCheck: Object.freeze({ ok: true, lost: Object.freeze([]), gained: Object.freeze([]) }),
      reasons: Object.freeze(['level-mismatch'] as readonly MergeRefusal[]),
      merged: buildMergedPoint(order[0], order[1], time.detailIds),
    });
  }

  const time = timeContinuityRaw(store, a, b);
  const order = orderPair(store, a, b, context);
  const merged = buildMergedPoint(order[0], order[1], time.detailIds);
  const coverageA = coverageIn(store, a, context);
  const coverageB = coverageIn(store, b, context);
  const coverageMerged = mergedCoverageIn(store, merged, coverageA, coverageB, context);
  const coverage: MergeCoverageSets = Object.freeze({ a: coverageA, b: coverageB, merged: coverageMerged });
  // 〔H151〕缺省口径下 `coverageMerged` **就是** `a ∪ b` 的并集（`mergedCoverageIn` 的 unionClosed 支，
  // 见文件头「两个口径分支」）⇒ `lost`／`gained` 按构造恒为空；再跑一遍集合比较只是重复劳动。
  // 判据本体一行未改：注入口径（`unionClosed === false`）仍逐对调用 `coveragePreserved`，
  // 负控制③也仍可直接喂它一组「少了一条」的读数看它真报错。
  const coverageCheck: CoverageCheck = context.unionClosed
    ? Object.freeze({ ok: true, lost: Object.freeze([]), gained: Object.freeze([]) })
    : coveragePreserved(coverage);

  const reasons: MergeRefusal[] = [];
  for (const reason of time.reasons) pushReason(reasons, reason);
  if (!coverageCheck.ok) pushReason(reasons, 'coverage-lost');

  return Object.freeze({
    allowed: reasons.length === 0,
    sameLevel: true,
    time,
    coverage,
    coverageCheck,
    reasons: Object.freeze(reasons),
    merged,
  });
}

function cachedVerdictIn(context: JudgeContext, a: MemoryPoint, b: MemoryPoint): MergeVerdict | undefined {
  return context.verdicts.get(a.id)?.get(b.id);
}

function rememberVerdictIn(context: JudgeContext, a: MemoryPoint, b: MemoryPoint, verdict: MergeVerdict): void {
  let row = context.verdicts.get(a.id);
  if (row === undefined) {
    row = new Map<string, MergeVerdict>();
    context.verdicts.set(a.id, row);
  }
  row.set(b.id, verdict);
}

/**
 * 判一对点能不能合（两条条件都成立才 `allowed`）。
 * 输入点须**已在** `store.points` 里（否则抛：本件不猜未入库的点）。
 */
export function judgeMerge(store: Store, a: MemoryPoint, b: MemoryPoint, options: MergeOptions = {}): MergeVerdict {
  assertStore(store);
  assertMemoryPoint(a);
  assertMemoryPoint(b);
  for (const point of [a, b]) {
    if (!store.points.some((candidate) => candidate.id === point.id)) {
      fail(`judgeMerge 的点不在 store.points 里：${JSON.stringify(point.id)}（本件不猜未入库的点）`);
    }
  }
  const context = createContext(store, options.coverageOf ?? touchpointCoverage);
  return judgeIn(store, a, b, context);
}

// ─────────────────────────────────────────────────────────────────────────────
// 局部合并：反复「能合就合」，直到没有可合
// ─────────────────────────────────────────────────────────────────────────────

/** 一次合并的记录（来源两点 → 合成点）。 */
export interface MergeStep {
  readonly fromIds: readonly string[];
  readonly intoId: string;
  /** 该次合并覆盖的细节（按出现序）。 */
  readonly detailIds: readonly string[];
  /** 该次合并的两条条件读数（外部仪器可逐条复算）。 */
  readonly verdict: MergeVerdict;
}

/** 局部合并的结果：**新 `Store`** ＋ 逐步记录（原 `Store` 不动）。 */
export interface MergeResult {
  readonly store: Store;
  readonly steps: readonly MergeStep[];
}

/** 用一批新点替换整个 `points` 集，返回**新的冻结 `Store`**（原对象不动；形状走 `assertStore` 自证）。 */
function replacePoints(store: Store, points: readonly MemoryPoint[]): Store {
  const next: Store = Object.freeze({
    details: store.details,
    senseGroups: store.senseGroups,
    points: Object.freeze([...points]),
    scenes: store.scenes,
    // 〔H172·tp〕话题是 Store 的第五个集合：非规范构造点必须原样带回（否则静默抹掉话题）。
    topics: store.topics,
  });
  assertStore(next);
  return next;
}

// ─────────────────────────────────────────────────────────────────────────────
// 入向绑定同步（H133）：合并换 id ⇒ 全表重绑指向旧 id 的 {pointId}
// ─────────────────────────────────────────────────────────────────────────────
//
// ## 口径出处（H133 任务口径，逐字）
// 「从根上修：合并删点/改 id 时，同步处理上层（整句层、概念层）的绑定引用（删除、重绑或明确失效）」；
// 「禁止在 `inheritLayerTouchpoints` 里跳过悬空引用——那是掩盖」。本件取「**重绑到合并点**」：
// 合并点的触点集＝两点并集（文件头「合并出来的点」）、覆盖＝两点覆盖之和（条件②）⇒ 旧点能勾回的
// 细节合并点都能勾回；`boundDetailIdsRaw` 对 `{pointId}` **递归**，把 `{pointId: 旧 id}` 改写成
// `{pointId: 合并 id}` 前后走到的细节集相同（改写不改变绑定的取数，只修引用的落点）。
// 摘绑定（`sinkPoints` 口径）会让上层少一个支撑、继承集变小——备选，未取（计划 §6-Q1 由所有者裁）。
//
// ## 实现读法（每条可被外部仪器复算）
// - **按 step 顺序逐步应用**：嵌套合并（`merge:merge:A+B+C`，真盘 H132 第 3 轮实测存在）的后一步
//   `fromIds` 含前一步 `intoId`，只按最终 id 一次性替换会漏中间态；
// - **同键去重**：一步把两条不同绑定改写到同一合并 id（如整句点绑 A、B 而 A、B 合并 ⇒ 2→1），
//   不去重会撞 `model.ts:assertMemoryPoint` 的「bindings 含重复绑定」；去重键与 `model.ts` 的
//   `bindingKey` 同一走法（同类同 id 视为同一条）；
// - **没改写 ⇒ 返回入参同一引用**（不造多余新对象）；改写过的点经 `makeMemoryPoint` 重冻结
//   （原 `Store`／原点对象一个字段不动）；
// - **判据**：结果必须过 `assertLayerBindings`（零悬空、零跨级）。库本来就带悬空 ⇒ 这里当场红，
//   不拖到下一轮继承；本件**不吞**这条错（吞＝掩盖，与任务口径相抵触）；
// - 读数（`rewrittenBindingCount`／`dedupedBindingCount`／`touchedPointIds`）供外部仪器对账，
//   本件不自证「无损失」。

/** 一步重绑指令（`MergeStep` 的 `fromIds`／`intoId` 两格；`MergeStep` 结构相容，可直接喂）。 */
export interface PointRebindStep {
  readonly fromIds: readonly string[];
  readonly intoId: string;
}

/** 一次重绑的读数。 */
export interface PointRebindReading {
  readonly store: Store;
  /** 改写掉的 `{pointId}` 绑定条数（改前指向某步 `fromIds` 的）。 */
  readonly rewrittenBindingCount: number;
  /** 同键去重删掉的绑定条数。 */
  readonly dedupedBindingCount: number;
  /** 被改写了绑定的点 id（出现序；空 ⇒ 没动任何点，`store` 即入参同一引用）。 */
  readonly touchedPointIds: readonly string[];
}

/** 绑定去重键（与 `model.ts` 的 `bindingKey` 同一走法；`model.ts` 未导出，此处不复制断言只复制键形）。 */
function rebindBindingKey(binding: MemoryBinding): string {
  return 'detailId' in binding ? `detail:${binding.detailId}` : `point:${binding.pointId}`;
}

/**
 * **入向绑定同步**：把全表每个点里指向各步 `fromIds` 的 `{pointId}` 绑定改写为该步 `intoId`，
 * 同键去重，按 step 顺序逐步应用；返回新 `Store`（没改写 ⇒ 入参同一引用）。
 * 结果必须过 `assertLayerBindings`：合并点换 id 的那一刻就红，不带悬空落盘、不拖到触点继承。
 */
export function rebindPointReferences(store: Store, steps: readonly PointRebindStep[]): PointRebindReading {
  assertStore(store);
  if (!Array.isArray(steps)) fail(`重绑.steps 须为数组：${JSON.stringify(steps)}`);
  let current = store;
  let rewrittenTotal = 0;
  let dedupedTotal = 0;
  const touched: string[] = [];
  for (const step of steps) {
    if (step === null || typeof step !== 'object') fail(`重绑.steps[] 须为对象：${JSON.stringify(step)}`);
    if (!Array.isArray(step.fromIds) || step.fromIds.length === 0
      || step.fromIds.some((id: string) => typeof id !== 'string' || id === '')) {
      fail(`重绑.fromIds 须为非空 id 数组：${JSON.stringify(step.fromIds)}`);
    }
    if (typeof step.intoId !== 'string' || step.intoId === '') {
      fail(`重绑.intoId 须为非空串：${JSON.stringify(step.intoId)}`);
    }
    if (step.fromIds.includes(step.intoId)) {
      fail(`重绑.intoId 不得出现在 fromIds 里（自指）：${JSON.stringify(step.intoId)}`);
    }
    const from = new Set<string>(step.fromIds);
    let stepRewritten = 0;
    let stepDeduped = 0;
    const nextPoints: MemoryPoint[] = [];
    let changed = false;
    for (const point of current.points) {
      let pointChanged = false;
      const kept: MemoryBinding[] = [];
      const seen = new Set<string>();
      for (const binding of point.bindings) {
        const rewritten: MemoryBinding = 'pointId' in binding && from.has(binding.pointId)
          ? Object.freeze({ pointId: step.intoId })
          : binding;
        if (rewritten !== binding) {
          pointChanged = true;
          stepRewritten += 1;
        }
        const key = rebindBindingKey(rewritten);
        if (seen.has(key)) {
          pointChanged = true;
          stepDeduped += 1;
          continue;
        }
        seen.add(key);
        kept.push(rewritten);
      }
      if (pointChanged) {
        changed = true;
        if (!touched.includes(point.id)) touched.push(point.id);
        nextPoints.push(makeMemoryPoint({ ...point, bindings: kept }));
      } else {
        nextPoints.push(point);
      }
    }
    if (changed) current = replacePoints(current, nextPoints);
    rewrittenTotal += stepRewritten;
    dedupedTotal += stepDeduped;
  }
  assertLayerBindings(current);
  return Object.freeze({
    store: current,
    rewrittenBindingCount: rewrittenTotal,
    dedupedBindingCount: dedupedTotal,
    touchedPointIds: Object.freeze([...touched]),
  });
}

/** 一个候选对的读数（`aId`／`bId` 按出现序；`verdict` 含两条条件的全部读数）。 */
export interface PairVerdict {
  readonly aId: string;
  readonly bId: string;
  readonly verdict: MergeVerdict;
}

/**
 * **全部同层点对的判定读数**（共用一份缓存：每个点的覆盖只算一次）。
 * 只读、不合并；给外部仪器出「拒绝理由直方图／可合对数」用——逐个调 `judgeMerge` 会把覆盖重算 N 遍
 * （真 store 上百点 ⇒ 分钟级），故提供这一个批量口，判据与 `judgeMerge` 逐字相同。
 */
export function judgeAllPairs(store: Store, options: MergeOptions = {}): readonly PairVerdict[] {
  assertStore(store);
  const context = createContext(store, options.coverageOf ?? touchpointCoverage);
  const pairs: PairVerdict[] = [];
  for (let left = 0; left < store.points.length; left += 1) {
    for (let right = left + 1; right < store.points.length; right += 1) {
      const a = store.points[left];
      const b = store.points[right];
      if (a.level !== b.level) continue;
      let verdict = cachedVerdictIn(context, a, b);
      if (verdict === undefined) {
        verdict = judgeIn(store, a, b, context);
        rememberVerdictIn(context, a, b, verdict);
      }
      pairs.push(Object.freeze({ aId: a.id, bId: b.id, verdict }));
    }
  }
  return Object.freeze(pairs);
}

interface MergeablePair {
  readonly left: number;
  readonly right: number;
  readonly verdict: MergeVerdict;
}

/** 〔H154·刀3〕候选对索引：`Store` → 每个点序号的「同桶伙伴」（升序，含左侧自身）。 */
const candidateBuckets = new WeakMap<Store, ReadonlyMap<number, readonly number[]>>();

/**
 * 〔H154·刀3〕**候选对索引**：按「绑定区间落在同一段连云成员区间 ＋ 同层」给点分桶，桶内两两才是候选对。
 *
 * 为什么这桶是**超集**（不漏判）：`pairMayBeContinuous` 要成立，必要条件之一是「存在一朵云装下两点绑定
 * 区间的**并**」；并区间装得下 ⇒ 两个点各自的区间都装得下，且都落在**同一段连续成员区间**（run）里。
 * 桶键＝`层 ＋ 云 id ＋ 该区间之前有几个非成员`（run 的编号：run 内这个差值恒定、run 之间必不同）。
 * ⇒ 任何能通过 `pairMayBeContinuous` 的对，两点必同桶。反过来说，被跳过只可能是「连必要条件都不满足」的对，
 * 那些对在改前也是 `continue`。**扫描顺序不变**：每个左侧点仍按右点**升序**看，仍用原 `pairMayBeContinuous`
 * 与原 `judgeIn` 判定 ⇒ 「第一个可合对」与改前同一对。
 *
 * 不拿触点当键（与 `pairMayBeContinuous` 的注释同一理由：触点集与可合性无关，用它取候选会漏判）。
 */
function candidateBucketsOf(store: Store): ReadonlyMap<number, readonly number[]> {
  const cached = candidateBuckets.get(store);
  if (cached !== undefined) return cached;
  const index = storeIndexOf(store);
  // 出现序 → 含该位置的云（真库每位置 1–2 朵；建一次，O(Σ云成员数)）。
  const scenesAtPosition = new Map<number, string[]>();
  for (const scene of store.scenes) {
    for (const detailId of scene.detailIds) {
      const at = index.detailPos.get(detailId);
      if (at === undefined) continue;
      const list = scenesAtPosition.get(at);
      if (list === undefined) scenesAtPosition.set(at, [scene.id]);
      else if (!list.includes(scene.id)) list.push(scene.id);
    }
  }
  const buckets = new Map<string, number[]>();
  store.points.forEach((point, position) => {
    const span = boundSpanIn(store, point.id);
    if (span.unknown || span.positions.length === 0) return; // 必要条件已不成立（原判据必拒）
    const low = span.positions[0] as number;
    const high = span.positions[span.positions.length - 1] as number;
    const length = high - low + 1;
    for (const sceneId of scenesAtPosition.get(low) ?? []) {
      const prefix = index.scenePrefixes.get(sceneId);
      if (prefix === undefined) continue;
      if (prefix[high + 1] - prefix[low] !== length) continue; // 区间不是全在本云 ⇒ 不是候选
      const key = `${point.level}\u0000${sceneId}\u0000${low - prefix[low]}`;
      const members = buckets.get(key);
      if (members === undefined) buckets.set(key, [position]);
      else members.push(position);
    }
  });
  const partners = new Map<number, readonly number[]>();
  for (const members of buckets.values()) {
    if (members.length < 2) continue;
    for (const position of members) {
      const previous = partners.get(position);
      const merged = previous === undefined ? [...members] : [...new Set([...previous, ...members])];
      partners.set(position, merged.sort((left, right) => left - right));
    }
  }
  // 没有桶的点＝连必要条件都不满足（绑定为空／绑定细节不在库／区间跨云）⇒ 伙伴只有它自己。
  candidateBuckets.set(store, partners);
  return partners;
}

/**
 * 找**第一个**可合的点对：按 `Store.points` 的出现序 `i < j` 升序扫，先到先得（序即判据，不设分数）。
 * 判定结果按对缓存（同一趟里同一对不会判两次；点对内容不随合并改变）。
 *
 * 〔H153〕**前置筛**：先用 `pairMayBeContinuous` 的必要条件过滤（同层 ＋ 绑定区间／云／时刻序），
 * 再对剩下的对跑**原 `judgeIn`**（判据一行未改）。①「第一个」不变：筛选只**跳过**必然 `allowed === false`
 * 的对，不改变扫描顺序、不重排、不换键（`mergeOptimize` 的结果依赖合并次序，见 PLAN §R5）。
 * 〔H154·刀3〕**候选对改由索引给**（`candidateBucketsOf`）：不再遍历全部点对，只遍历「同桶」的点对；
 * 索引是前置筛的**超集**（同桶是 `pairMayBeContinuous` 的必要条件）⇒ 能走到 `judgeIn` 的对一个不少。
 */
function firstMergeablePair(store: Store, context: JudgeContext): MergeablePair | null {
  const partners = candidateBucketsOf(store);
  for (let left = 0; left < store.points.length; left += 1) {
    const rights = partners.get(left);
    if (rights === undefined) continue; // 一个候选伙伴都没有 ⇒ 改前也会逐对 `continue`
    for (const right of rights) {
      if (right <= left) continue;
      const a = store.points[left];
      const b = store.points[right];
      if (a.level !== b.level) continue;
      if (!pairMayBeContinuous(store, a, b)) continue;
      let verdict = cachedVerdictIn(context, a, b);
      if (verdict === undefined) {
        verdict = judgeIn(store, a, b, context);
        rememberVerdictIn(context, a, b, verdict);
      }
      if (verdict.allowed) return Object.freeze({ left, right, verdict });
    }
  }
  return null;
}

/**
 * **局部合并优化**：反复「能合就合」，直到没有可合（派单「反复直到没有可合」）。
 * 每一趟取**第一个**可合对（出现序），合并点落在两者中**较早**的位置（保持「出现顺序」），
 * 然后**整表重扫**（合并后新点的触点集变大，可合关系会变）⇒ 终止性由「每次合并点数 −1」保证。
 */
export function mergeOptimize(store: Store, options: MergeOptions = {}): MergeResult {
  assertStore(store);
  const context = createContext(store, options.coverageOf ?? touchpointCoverage);
  let current = store;
  const steps: MergeStep[] = [];
  for (;;) {
    const pair = firstMergeablePair(current, context);
    if (pair === null) break;
    const fromIds = Object.freeze([current.points[pair.left].id, current.points[pair.right].id]);
    const merged = pair.verdict.merged;
    const nextPoints: MemoryPoint[] = [];
    current.points.forEach((point, index) => {
      if (index === pair.left) nextPoints.push(merged);
      else if (index !== pair.right) nextPoints.push(point);
    });
    current = replacePoints(current, nextPoints);
    // 〔H133〕合并点换 id ⇒ 全表同步改写入向 `{pointId}` 绑定（判据＝重绑结果零悬空，
    //   `assertLayerBindings` 唯一份，当场红）。保证本函数**单独被调用**时返回的库也自洽。
    const rebound = rebindPointReferences(current, [{ fromIds, intoId: merged.id }]);
    current = rebound.store;
    // 重绑改了这些点的绑定 ⇒ 与它们相关的判定缓存作废（覆盖／首个出现序／点对判定），
    // 下一趟整表重扫用**当前表**的点重新判——缓存只是加速，作废只多算不算错；
    // `merged.bindings` 是判定时用旧点对象拼的，绑定被改写后必须重判，否则陈旧绑定会随下一个合并点入表。
    for (const id of rebound.touchedPointIds) {
      context.coverage.delete(id);
      context.firstIndex.delete(id);
    }
    if (rebound.touchedPointIds.length > 0) {
      const touched = new Set<string>(rebound.touchedPointIds);
      for (const id of touched) context.verdicts.delete(id);
      for (const row of context.verdicts.values()) {
        for (const id of touched) row.delete(id);
      }
    }
    steps.push(
      Object.freeze({
        fromIds,
        intoId: merged.id,
        detailIds: pair.verdict.time.detailIds,
        verdict: pair.verdict,
      }),
    );
  }
  return Object.freeze({ store: current, steps: Object.freeze(steps) });
}

/** 一次合并（只做一对；不许合 ⇒ `null`；返回的 `Store` 是新对象，原对象不动）。 */
export function mergeOnePair(
  store: Store,
  a: MemoryPoint,
  b: MemoryPoint,
  options: MergeOptions = {},
): { readonly store: Store; readonly step: MergeStep } | null {
  assertStore(store);
  const verdict = judgeMerge(store, a, b, options);
  if (!verdict.allowed) return null;
  const leftIndex = store.points.findIndex((point) => point.id === a.id);
  const rightIndex = store.points.findIndex((point) => point.id === b.id);
  const early = Math.min(leftIndex, rightIndex);
  const late = Math.max(leftIndex, rightIndex);
  const nextPoints: MemoryPoint[] = [];
  store.points.forEach((point, index) => {
    if (index === early) nextPoints.push(verdict.merged);
    else if (index !== late) nextPoints.push(point);
  });
  // 〔H133〕与 `mergeOptimize` 同一助手（不许两份实现）：换 id ⇒ 入向绑定同步重绑。
  const rebound = rebindPointReferences(
    replacePoints(store, nextPoints),
    [{ fromIds: Object.freeze([store.points[early].id, store.points[late].id]), intoId: verdict.merged.id }],
  );
  return Object.freeze({
    store: rebound.store,
    step: Object.freeze({
      fromIds: Object.freeze([store.points[early].id, store.points[late].id]),
      intoId: verdict.merged.id,
      detailIds: verdict.time.detailIds,
      verdict,
    }),
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// 延迟合并：只在「中断」时合；只合已中断的场次；活跃场次一点不合
// ─────────────────────────────────────────────────────────────────────────────
//
// ## 口径出处（所有者裁定，逐字）
// 「① 合并只发生在“中断”时：你走了／她睡了／跨日。**当前正在聊的场次一个点都不合**（保证这一轮能用到上一轮的话）。
//   ② 整理时同一场内部也归拢（这样“那时聊了一堆杂七杂八”才长得出来）。」
//
// ## 实现读法（每条都可被外部仪器复算）
// - **合并时机**：唯一开关是入参 `interrupted`（调用方给的布尔事实）。`false` ⇒ **不调用** `mergeOptimize`、
//   `steps` 为 0 步、返回**同一个** `Store` 引用（「不许偷偷合」的判据就是这两条读数）。
// - **活跃场次**＝**最后一条细节所在的情景**（`activeSceneOf`）：`ingest.ts` 的成云判据是「并入**上一句**所在云」，
//   故最新一句所在的云就是「此刻正在聊的这一场」；它**没有**被任何后续中断开的新云顶掉。
//   调用方也可显式给 `activeSceneId`（给了就只用它，不在 `Store.scenes` 里 ⇒ 抛，不猜）。
// - **合并范围**＝所有**已中断**的场次：候选点＝**没有绑定任何活跃场次细节**的点（活跃场次的点整批排除）。
//   一次 `mergeOptimize` 跑完全部候选点即可得到「场内归拢」：跨场次的两个点，其绑定细节区间必然横跨两朵云，
//   条件① 判 `interrupted` 拒绝合（判据唯一份仍是 `timeContinuityRaw`，本函数**不复制**判据）。
//   因此「同一场内部归拢」与「跨场次不合」都由既有 ① 承担，本函数只负责**圈定候选点**。
// - **活跃场次一点不合**：活跃场次的点不在候选集里 ⇒ 其点数前后必相等；本函数把这两个读数
//   （`activeScenePointCountBefore/After`）与「碰到活跃场次的点数」（`activeSceneTouchingPointCountBefore/After`）
//   一并回交，供外部仪器对账——本函数**不自证**「无损失」，只报读数。
// - **覆盖口径**：候选子库仍保留**全库细节**（只裁点，不裁细节）⇒ 条件② 仍在全库细节上算，不因切片而放宽。
// - **原对象不动**：返回新 `Store`（`store.points` 换成合并后的表，其余三个集合原引用），原 `Store` 与原
//   `MemoryPoint` 对象一个字段都不动。

/** 延迟合并的入参。 */
export interface DeferredMergeOptions {
  /** 与上一轮之间是否中断（布尔事实，调用方给）。`false` ⇒ 一步都不合。 */
  readonly interrupted: boolean;
  /** 活跃场次 id（不给 ⇒ 按 `activeSceneOf` 取「最后一条细节所在的云」）。 */
  readonly activeSceneId?: string;
  /** 覆盖口径（同 `MergeOptions`；不给 ＝ `touchpointCoverage`）。 */
  readonly coverageOf?: CoverageOracle;
}

/** 一个场次的合并读数（`active=true` 的那条就是活跃场次：它的点数前后必相等）。 */
export interface SceneMergeReading {
  readonly sceneId: string;
  readonly active: boolean;
  readonly pointCountBefore: number;
  readonly pointCountAfter: number;
  /** 落在本场次内的合并步数（`detailIds` 全在本云里的那些步）。 */
  readonly stepCount: number;
}

/** 一次延迟合并的结果：新 `Store` ＋ 逐步记录 ＋ 活跃场次的点数读数。 */
export interface DeferredMergeResult {
  readonly store: Store;
  readonly steps: readonly MergeStep[];
  /** 是否真的进了合并分支（`false` ⇔ `interrupted === false`）。 */
  readonly attempted: boolean;
  readonly activeSceneId: string | null;
  /** 活跃场次**内部**的点数（绑定细节全在活跃云里的点）——前后必相等。 */
  readonly activeScenePointCountBefore: number;
  readonly activeScenePointCountAfter: number;
  /** **碰到**活跃场次（绑定细节里有活跃云的细节）的点数——前后必相等（跨场次的点也不许动）。 */
  readonly activeSceneTouchingPointCountBefore: number;
  readonly activeSceneTouchingPointCountAfter: number;
  readonly scenes: readonly SceneMergeReading[];
}

/**
 * **活跃场次**＝最后一条细节所在的情景（没有细节／细节不在任何云里 ⇒ `null`）。
 * 依据：`ingest.ts` 的并入规则是「并入上一句所在云」⇒ 最新一句所在的云就是此刻这一场。
 */
function activeSceneIdRaw(store: Store): string | null {
  for (let at = store.details.length - 1; at >= 0; at -= 1) {
    const detailId = store.details[at].id;
    const scene = store.scenes.find((item) => item.detailIds.includes(detailId));
    if (scene !== undefined) return scene.id;
  }
  return null;
}

/** `Store` 里每个点绑定的细节 id（每个点只走一次；递归口径同 `boundDetailIdsRaw`）。 */
function boundMapOf(store: Store): ReadonlyMap<string, readonly string[]> {
  const map = new Map<string, readonly string[]>();
  for (const point of store.points) map.set(point.id, boundDetailIdsIn(store, point.id));
  return map;
}

/** 绑定细节**全在** `inside` 里的点数（一个点都不绑 ⇒ 不算；它不是「这场次里的点」）。 */
function countBoundInside(
  store: Store,
  bound: ReadonlyMap<string, readonly string[]>,
  inside: ReadonlySet<string>,
): number {
  let count = 0;
  for (const point of store.points) {
    const ids = bound.get(point.id) ?? Object.freeze([]);
    if (ids.length === 0) continue;
    if (ids.every((id) => inside.has(id))) count += 1;
  }
  return count;
}

/** 绑定细节里**至少一条**在 `inside` 里的点数。 */
function countTouching(
  store: Store,
  bound: ReadonlyMap<string, readonly string[]>,
  inside: ReadonlySet<string>,
): number {
  let count = 0;
  for (const point of store.points) {
    const ids = bound.get(point.id) ?? Object.freeze([]);
    if (ids.some((id) => inside.has(id))) count += 1;
  }
  return count;
}

/**
 * **当前活跃场次 id**（只读；口径见 `activeSceneIdRaw`）。给调用方／外部仪器对账用。
 */
export function activeSceneOf(store: Store): string | null {
  assertStore(store);
  return activeSceneIdRaw(store);
}

/**
 * **延迟合并**：只在中断事件发生时，把**所有已中断场次**（含场内归拢）合一遍；活跃场次一点不合。
 * - `interrupted === false` ⇒ 直接返回原 `Store`（同一引用）、`steps = []`、`attempted = false`；
 * - `interrupted === true` ⇒ 候选点＝未绑定活跃场次细节的点，对候选子库跑**既有** `mergeOptimize`；
 * - 判据不复制：能不能合仍由 `judgeIn`（①时间连续 ②覆盖不损失）决定，本函数只圈候选点；
 * - 返回**新 `Store`**；原 `Store`／原点对象不动。
 */
export function mergeInterruptedScenes(store: Store, options: DeferredMergeOptions): DeferredMergeResult {
  assertStore(store);
  if (typeof options !== 'object' || options === null) {
    fail(`延迟合并入参须为对象：${JSON.stringify(options)}`);
  }
  if (typeof options.interrupted !== 'boolean') {
    fail(`延迟合并.interrupted 须为布尔：${JSON.stringify(options.interrupted)}`);
  }
  let activeSceneId: string | null;
  if (options.activeSceneId === undefined) {
    activeSceneId = activeSceneIdRaw(store);
  } else {
    const asked: string = options.activeSceneId;
    if (!store.scenes.some((scene) => scene.id === asked)) {
      fail(`延迟合并.activeSceneId 不在 Store.scenes 里：${JSON.stringify(asked)}`);
    }
    activeSceneId = asked;
  }
  const activeScene = activeSceneId === null ? undefined : store.scenes.find((scene) => scene.id === activeSceneId);
  const activeInside: ReadonlySet<string> = new Set(activeScene === undefined ? [] : activeScene.detailIds);

  const boundBefore = boundMapOf(store);
  const pointCountBefore = countBoundInside(store, boundBefore, activeInside);
  const touchingBefore = countTouching(store, boundBefore, activeInside);

  const readingsOf = (
    after: Store,
    afterBound: ReadonlyMap<string, readonly string[]>,
    steps: readonly MergeStep[],
  ): readonly SceneMergeReading[] =>
    Object.freeze(
      store.scenes.map((scene) => {
        const inside: ReadonlySet<string> = new Set(scene.detailIds);
        const stepCount = steps.filter((step) => step.detailIds.every((id) => inside.has(id))).length;
        return Object.freeze({
          sceneId: scene.id,
          active: scene.id === activeSceneId,
          pointCountBefore: countBoundInside(store, boundBefore, inside),
          pointCountAfter: countBoundInside(after, afterBound, inside),
          stepCount,
        });
      }),
    );

  // ① 不中断 ⇒ 一步都不合（不调 `mergeOptimize`，返回同一引用）。
  if (!options.interrupted) {
    const steps: readonly MergeStep[] = Object.freeze([]);
    return Object.freeze({
      store,
      steps,
      attempted: false,
      activeSceneId,
      activeScenePointCountBefore: pointCountBefore,
      activeScenePointCountAfter: pointCountBefore,
      activeSceneTouchingPointCountBefore: touchingBefore,
      activeSceneTouchingPointCountAfter: touchingBefore,
      scenes: readingsOf(store, boundBefore, steps),
    });
  }

  // ② 候选点＝没有绑定任何活跃场次细节的点（活跃场次的点整批排除）。
  const candidates = store.points.filter((point) => {
    const ids = boundBefore.get(point.id) ?? Object.freeze([]);
    return !ids.some((id) => activeInside.has(id));
  });
  const candidateIds = new Set(candidates.map((point) => point.id));
  const subStore: Store = Object.freeze({
    details: store.details,
    senseGroups: store.senseGroups,
    points: Object.freeze([...candidates]),
    scenes: store.scenes,
    // 〔H172·tp〕话题是 Store 的第五个集合：非规范构造点必须原样带回（否则静默抹掉话题）。
    topics: store.topics,
  });
  const merged = mergeOptimize(
    subStore,
    options.coverageOf === undefined ? {} : { coverageOf: options.coverageOf },
  );

  // 没有一步合并 ⇒ 原样返回同一引用（不造多余新对象）。
  if (merged.steps.length === 0) {
    return Object.freeze({
      store,
      steps: merged.steps,
      attempted: true,
      activeSceneId,
      activeScenePointCountBefore: pointCountBefore,
      activeScenePointCountAfter: pointCountBefore,
      activeSceneTouchingPointCountBefore: touchingBefore,
      activeSceneTouchingPointCountAfter: touchingBefore,
      scenes: readingsOf(store, boundBefore, merged.steps),
    });
  }

  // ③ 合并后的候选点按原位置回填（活跃场次的点原位不动；合并点落在它两个来源里较早的那格）。
  const survivorPoints = merged.store.points;
  const nextPoints: MemoryPoint[] = [];
  let cursor = 0;
  for (const point of store.points) {
    if (!candidateIds.has(point.id)) {
      nextPoints.push(point);
      continue;
    }
    if (cursor < survivorPoints.length) {
      nextPoints.push(survivorPoints[cursor]);
      cursor += 1;
    }
  }
  if (cursor !== survivorPoints.length) fail(`延迟合并回填失配：候选 ${survivorPoints.length} 个，回填 ${cursor} 个`);
  const assembled: Store = Object.freeze({
    details: store.details,
    senseGroups: store.senseGroups,
    points: Object.freeze(nextPoints),
    scenes: store.scenes,
    // 〔H172·tp〕话题是 Store 的第五个集合：非规范构造点必须原样带回（否则静默抹掉话题）。
    topics: store.topics,
  });
  // 〔H133〕回填后对**全量 `store.points`** 重绑：`mergeOptimize` 内部的重绑只覆盖候选子库，
  //   活跃场次的点不在候选里（`:907-917` 圈候选时整批排除），它们绑向已合并候选点的 `{pointId}`
  //   只有在这里才够得着（计划 R2）。按 step 顺序应用，嵌套合并 id 的中间态照序吃掉。
  const rebound = rebindPointReferences(assembled, merged.steps);
  const nextStore: Store = rebound.store;
  assertStore(nextStore);

  const boundAfter = boundMapOf(nextStore);
  return Object.freeze({
    store: nextStore,
    steps: merged.steps,
    attempted: true,
    activeSceneId,
    activeScenePointCountBefore: pointCountBefore,
    activeScenePointCountAfter: countBoundInside(nextStore, boundAfter, activeInside),
    activeSceneTouchingPointCountBefore: touchingBefore,
    activeSceneTouchingPointCountAfter: countTouching(nextStore, boundAfter, activeInside),
    scenes: readingsOf(nextStore, boundAfter, merged.steps),
  });
}
