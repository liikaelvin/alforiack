/**
 * core/subconscious/layers.ts —— 分层：**整句层**与**概念层**（纯函数·零模型·零魔数·不落盘）
 *
 * ## 口径出处（不新造；本件是 H5-L 的落点）
 * - `team/memory-v2-structure.md` **§五「记忆点（钩子）」·分层独立维护**：
 *   - 「三层各自独立：**意群层**／**整句层**（常一起出现的意群组成一句的点）／**概念层**（跨情景反复出现的认定）」；
 *   - 「**每层内部自己自回归**：层内合并与淘汰只看本层的共现与命中，**不跨层合并**」；
 *   - 「**每层只向下一层负责**：概念层只绑整句层；整句层只绑意群层；意群层只绑原文里的意群。**任何一层都不跨级抓东西**」；
 *   - 「层与层之间只是**支撑**……**下层少了，上层只是少一个支撑，不会垮**」。
 * - **§十二-1「升级判据＝共现占优」**（比较，不设阈值）：
 *   `A 被点亮时 B 也被点亮 的比例 ＞ B 的总体点亮比例` ⇒ 二者视为同一个东西 ⇒ **在上一层长出一个点**（下层点保留，不吞）。
 * - **§十二-2「合并文本＝原文拼接**（按出现顺序），**不重写、不生成**」。
 * - **§六「注意力逐层、按需分配」**：`第一层：概念层——在若干整句点之间分配／要下钻 ⇒ 进整句层——在它的意群之间分配`；
 *   「**未被触发的层不分配**：概念层没被碰到，就不给它注意力；只有被点亮的那一层才开窗口（懒分配）」；
 *   「总注意力＝**1**（无量纲）；每个被点亮者占的份额＝**其强度占比**」。
 * - 数据结构与构造器全部来自 S1 `./model.ts`；强度口径 `pointStrength` 来自 T2 `./point.ts`；
 *   情景归属（点 → 它绑的句在哪几朵云里）**复用** `./prune.ts` 的 `scenesOfPoint`（同一把尺，不复制算法）。
 *
 * ## 纪律（逐条对应本批硬纪律）
 * - **零模型**：不 import 任何 model／adapter／网络／文件系统件；本件不调模型。
 * - **零魔数**：本件**没有**阈值、权重、容量常数、相似度分数。出现的数只有三类：
 *   ① `0`／`1`＝比例端点与计数起点（「一个都没有」「总共 1」）；
 *   ② 计数与比例（`litCount`／`observationCount`／`strength`／`share`）；
 *   ③ 数组下标（遍历用）。
 *   **观测序列由调用方给**（＝哪些时刻哪些点亮了）——本件不发明「多久算一次」「亮几次算多」。
 * - **纯函数**：不读时钟／环境／随机；同输入**逐字**同输出（排序键全序，含并列定序键，不用 `localeCompare`）；
 *   传入的 `Store` 与其内对象一个字段都不动，返回的全是新冻结对象。
 * - **不静默**：形状不对、引用悬空、跨级绑定**一律抛**（`[subconscious] …`），不兜底、不补默认值。
 * - **不自证结论**：本件导出的是**判据与读数**（`cooccurrenceRead`／`sceneEvidence`／`layerWindows`…）
 *   与**形状断言**（`assertLayerBindings`），不声明「无损失／无影响」之类的话。
 *
 * ## 判据（逐条，可被外部仪器独立复算）
 * 1. **整句层**：两个**意群层**点的共现**占优** ⇒ 在整句层长出一个点（判据实现＝`cooccurrenceRead`，见 `LAYER_CRITERIA.sentence`）。
 * 2. **概念层**：两个**整句层**点「共现占优」**＋「触点相通」＋「跨情景」** ⇒ 在概念层长出一个点。
 *    - **跨情景**才允许：同情景内**不**上升到概念（`sceneEvidence().crossScene === false` ⇒ 不长）；
 *      情景证据缺失（两侧任一情景集为空）⇒ **无证据 ⇒ 不长**（保守侧，不发明「算跨情景」）。
 * 3. **不跨级**：概念点只绑整句点、整句点只绑意群点、意群点只绑原文句。`assertLayerBindings` 逐条查引用的 `level`。
 * 4. **层内自回归**：`growLayers` 只在**同一对同层点**之间判共现（不跨层合并）；
 *    淘汰只按**本层**命中（`planLayerSink`）；下层点沉了 ⇒ 上层**只少一个支撑**（`sinkPoints` 只摘绑定，不删点）。
 * 5. **按需分配**：`layerWindows`——未被触发的层 `triggered=false`、`windowShare=0`、`entries=[]`；
 *    只有下钻（`drillDownFrom`）才开下一层的窗口。
 *
 * ## 团队构造·可调（设计件未定死、本件必须选一种写法，逐条标出来供核验方复核）
 * 1. **「观测」的形状**＝`{ at, litPointIds }`：一次观测＝**一次点亮事件**（哪一刻、哪些点被点亮）。
 *    §十二-1 的两条比例（`B 的总体点亮比例`／`A 亮时 B 也亮的比例`）都从这个序列直接数出来。
 *    **缺口申报**：`Store` 只记 `lastLitAt`（最近一次点亮），**不存历史** ⇒ 从库里**推不出**观测序列；
 *    本件因此**要求调用方给**（同 `now`／`arousal` 的处置：缺依据就不发明）。
 *    备选（可复算，但更弱）：按 `lastLitAt` 分组成「同一时刻一起亮的点」——本件**未**采用，理由＝会把历史压成一次，
 *    比例退化成 0/1；该备选已在报告未决节列出，请核验方／所有者裁。
 * 2. **占优的方向**：§十二-1 的式子写在**一个方向**上（`P(B|A) ＞ P(B)`）。本件把**两个方向都算出来**并打印
 *    （`condRateAToB`／`condRateBToA`），**任一方向成立**即判「二者视为同一个东西」——
 *    因为结论（在上层长出**一个**点）对称，而式子只在单方向上给出；两个方向读数都对外可见，可复核、可改判。
 * 3. **`不设阈值`的字面落实**：判据是**严格大于**（`condRate > rate`），**不是**「大于等于」、**不是**「大于 0.5」；
 *    相等 ⇒ **不**占优（无优势即不合并）。
 * 4. **同一对点只长一个点**：`layerPointIdOf()` 由「层＋成员 id（码位序）」派生 ⇒ 派生 id 已存在、
 *    或同层已有点的**支撑集完全相同** ⇒ 记 `exists`，**不重复长出**（幂等）。
 * 5. **新点的 `hitCount`／`seenCount`／`lastLitAt` 由观测直接数得**（不拍起始值）：
 *    `seenCount`＝观测次数（每次都碰了它一次）；`hitCount`＝**成员同时被点亮**的观测次数（＝它的「被点亮」）；
 *    `lastLitAt`＝最后一次「成员同时亮」的时刻（无则 `null`）。
 * 6. **触点集**＝成员点触点集的并集（按出现序去重；**只有字面说法**，不做同义词扩充——
 *    与 `point.ts` §五「触点集的来源＝积累，不是扩展」同一口径）。
 * 7. **「触点相通」的判据**＝两组触点里**存在一对**说法互为子串（`a ⊑ b` 或 `b ⊑ a`；
 *    与 `point.ts` 建点节流 ③「触点集重叠」同一把尺）。空触点集 ⇒ 不通（无「通」可言，也不许并吞一切）。
 * 8. **`planLayerSink` 只落端点**：§七.6「**长期**不被点亮且无贡献 ⇒ 沉掉」——「长期」在仓里**无依据**
 *    （没有日界数门槛、没有次数门槛）⇒ 本件**不自定**，只判**端点**「本层命中为零（从未点亮）」。
 *    非端点情形（亮过一次但很久没亮）**不判**，留待所有者给定「长期」的口径。
 * 9. **概念层三道判据的「序」**（L2 追加；先到先判、不做事后选择——代码序＝`growLayers` 里
 *    `dominates` → `touchpointLinked` → 情景）：情景那一道又分两级——**交集非空 ⇒ `same-scene`**
 *    （即使两点各自还另有不重叠的情景，也先判同情景：「同情景内不上升」取先到口径，**不是**
 *    「只要有一对情景不相交就算跨情景」）；交集为空且两侧都有情景 ⇒ 才 `crossScene`。
 *    该优先级是**团队构造**（设计件只写「跨情景反复出现」，没写「既相交又另有不相交部分」时怎么判）；
 *    要改判只动这一支，判据名与读数（`scene.shared`／`scene.crossScene`）不变。
 *
 * ## 本批**未接**（如实申报，不假装有依据）
 * - **`recall.ts` 的分层窗口未接线**：`recall` 仍按单层分配份额（它文件头「层分层窗口本批未分」一节照旧有效）。
 *   本件只提供 `layerWindows` 这一份判据与读数；接线要让 `recall` 的候选集按层推进，属另一处改动，未在本单做。
 * - **概念点的文本**按 §十二-2 **字面**执行＝成员整句点文本**原文拼接**（不重写、不插分隔符）。
 *   这会把「句 A 原文」与「句 B 原文」连成一段长文本；是否该去重／只说一句，设计件未给依据 ⇒ 未自定（见报告未决节）。
 * - **`▩`／日记分支**不在本单（属 `mechanism-diary.md`）。
 *
 * ## C2 追加（2026-10-27）：上层点**继承**下层触点〔旧文一字不删，以本段为准〕
 *
 * **要补的缺口**：上面「团队构造」第 6 条只说「新长出时触点集＝成员并集」⇒ 上层点的触点集**锁在产生它的那些句子**上；
 * 下层点后来按 §五「每次某个说法碰到这个点 ⇒ 把该说法记进触点集」积累出的新说法，上层一概不知道
 * ⇒ 用户句（同一件事的另一种认知表述）就碰不上概念层／整句层。所有者口径（`team/memory-v2-structure.md` §六）：
 * 「匹配顺序＝由抽象到具体（认知惯性）；上层命中即可用，不强求下层」——上层要能被碰到，触点就得**跟着下层长**。
 *
 * **两条规则（继承，不新造）**：
 * 1. `inheritLayerTouchpoints(store)`：概念点继承其**整句点**触点集的并集、整句点继承其**意群点**触点集的并集；
 *    只**抄**下层已有的字面说法（自身已有的排在前面，新继承的按下层出现序追加；去重），**不新造一条串**、
 *    不做同义词／模糊匹配／改写；层序下→上（概念点拿到的是已经继承过的整句集），幂等，只动 `touchpoints`。
 *    `growLayers` 内部**前后各跑一次**（前：让「触点相通」判据看继承后的集；后：新长出的点也继承）。
 * 2. `recordLitLayerSaying(store, {pointIds, saying})`：上层点被点亮时，把**这次碰到的说法**逐字记进它的触点集
 *    （§五的积累规则在**层点**上落地）；已在集里 ⇒ `already-present`；意群点 ⇒ `not-upper-level`（那半边归 `point.ts`）。
 *
 * **判据**：`assertTouchpointsInherited(store)` 逐点查「触点集 ⊇ 其下层点触点集的并集」⇒ 没继承／下层又长了却没再继承
 * ⇒ **必抛**（负控制：拿继承前的库跑它必须抛）。本件**不声明**这条规则「无损失」之类的话：它改变的是
 * **谁能点亮哪一层**，读数（每层命中数、探层序、短路点）由外部仪器复算。
 *
 * **与 §五「不跨层合并」的关系**：继承**不合并点、不删点、不改文本与绑定**，只把下层**已有的字面说法**抄进上层的触点集；
 * 「每层内部自己自回归」「每层只向下一层负责」照旧（只抄**直接**下一层，抄到的下层值本身也已经只抄它自己下一层）。
 *
 * **团队构造·可调（本段新增两条，供核验方复核）**
 * 10. 继承是**单向、逐级的**（概念←整句←意群），**不**反向下发（上层的新说法不会写回下层）；理由是 §五
 *     「每层只向下一层负责」，反向下发等于跨级抓东西。
 * 11. 规则 2 记进去的串＝调用方给的**那一句话原话**（`RecallRequest.clue` 可原样传）。备选读法「只记命中的那条触点串」
 *     结构上恒为空操作（能命中就说明它已在集里），故不取；另一备选「记命中位置所在的意群」需要本件重切意群
 *     （切分归 `sense-group.ts`），且 `recall` 不交出切分 ⇒ 未采用。两条备选都写在报告未决节，请核验方／所有者裁。
 *
 * ## 订正 G2（H15，2026-10-27）：跨情景关联 ⇒ **概念层长出关联点**，下层一个都不动〔上文一字不删，以本段为准〕
 *
 * **要补的缺口（P2 段末「本段没有做的」＋`app/reports/h15-on-demand.md` §4.1 的读数）**：
 * 概念层在生产路径上恒 **0**——`growLayers` 的判据要**观测序列**（`Store` 不存历史）⇒ 产品链上没人能交出它；
 * `growSameSceneSentences` 只管整句层，且它自己写明「概念层仍然不从此处长出」。于是 50 轮后
 * `sense=19／sentence=111／concept=0`：**跨情景的同一件事，在上一层没有落点**。
 *
 * **依据（`team/memory-v2-structure.md` §五，2026-10-27 设计变更原文）**：
 * 「点按需生成：够用就不加。能被已有点钩住 ⇒ 只强化／绑定／积累说法，**不新建**；钩不住且够格 ⇒ 才新建；
 * **跨情景高度关联 ⇒ 在上一层产生关联点，不合并下层**。」
 *
 * **本段落的判据（只用库里已有事实，不取时钟、不设阈值、不看模型）**：
 * 1. **候选对**＝两个**整句层**点（`level === 'sentence'`；概念点不再往上长，`LAYER_UP.concept === null`）。
 * 2. **跨情景**＝既有 `sceneEvidence(store, a, b).crossScene`（两侧情景非空且交集为空；证据缺失不算跨情景）。
 * 3. **相通**＝`touchpointsIntersect(a, b)`（触点集里存在一对说法**有字面交集**：整条命中 ∪ ≥ `MIN_LITERAL_FRAGMENT_CHARS`
 *    字的公共字面片段；判据**委托 T3** `matchTouchpoints`，与 G1 的「触点交集」同一把尺；C2 继承后的集）**或**
 *    **共用细节**＝两者经各自绑定的意群点取到的**句 id 有交集**。两条任一成立即算「关联」。
 *    旧尺 `touchpointLinked`（整条说法互为子串）**一行未改**（`growLayers` 仍用它），两把尺的差别以
 *    `strictTouchpointLinked` 读数逐对交出——由外部仪器判，不由本件下结论。
 * 4. **判据序（先到先判，不做事后选择）**：`exists`（同层已有支撑集完全相同的点／派生 id 已在库里）
 *    → `bound-to-existing`（既有概念点**能钩住这一对**：每个成员要么已是它的成员，要么与它触点相通
 *    ⇒ 按「够用就不加」只**绑上**，不新建）→ `created`。
 * 5. **不合并下层**：本函数**只读**意群层与整句层的点，不改它们的任何字段；概念点的 `bindings` 只绑**整句层**。
 *
 * **团队构造·可调（本段新增三条，供核验方复核）**
 * 12. **`bound-to-existing` 的「钩住」定义**（第 4 条）：成员**已是概念点成员** 或 **与该概念点触点相通**，两者全满足
 *     才绑；多个候选概念点都能钩住时取**已共享成员数多者**，同数取 `Store.points` 出现序在前者（计数与序，不是分数、不是阈值）。
 *     理由是 §五「够用就不加」——同一件事换个情景再说一次，应该并进**已有的那个认定**，而不是又长一个关联点。
 * 13. **`bound` 只做三件事**：`bindings` 并入新成员、`text` 按 §十二-2 **原文拼接（按出现序）重算**、触点集由
 *     `inheritLayerTouchpoints` 按新绑定补抄（不新造一条串）。`hitCount`／`seenCount`／`lastLitAt` **一个数都不动**：
 *     仓内没有「绑定算不算点亮」的依据，本件**不自定**（与 `recordLitLayerSaying` 只动 `touchpoints` 同一处置）。
 * 14. **新建概念点的计数**照 `growSameSceneSentences` 的既有取值：`hitCount=1`／`seenCount=1`／`lastLitAt=now`
 *     ——「这一次跨情景关联被确认」是唯一的观测事实，不发明历史次数（同 `团队构造`第 5 条的类推，不是新口径）。
 * 15. **「已被同一个概念点承载」先于关联判据（纯加速，不是第二套判据）**：两个整句点若都已在同一个概念点的支撑集里，
 *     就直接计数（`skipped.alreadyCovered`）跳过——它判的只是「**已经承载**」这件事实，不做任何关联／情景判断；
 *     未承载的对仍走完整判据。没有这一步时，末态量级（整句点 111 ＝ 6105 对）每轮都要重算一遍关联，
 *     实测 **8.7 s/轮**（`_tmp/h15c/probe-perf.mjs`）；加上之后同一量级 **416 ms（首轮）／约 77 ms（稳态）**。
 *     这是**耗时读数**，不是「无影响」之类的结论；判据结论仍以逐对 `decisions` 与 `skipped` 四档为准。
 *
 * **如实申报（不吞）**
 * 1. **`共用细节` 这一支在当前情景定义下与「跨情景」不能同时成立**（结构性说明）：`scenesOfPoint` 把点的情景算成
 *    「绑定句所在的云」，两个整句点共用同一句 ⇒ 那句所在的云同时出现在两侧 ⇒ `shared` 非空 ⇒ `crossScene === false`。
 *    故第 3 条的两支实际由**触点相通**起作用；本件仍把共用细节**写成判据**（简报原文要求），若情景定义改动它即刻生效；
 *    这一步的读数（`sharedDetailIds`）对外可见，核验方可复算。
 * 2. **概念点文本会变长**：按 §十二-2 原文拼接，被绑进来的成员越多文本越长（不去重、不摘要、不重写——设计件无此依据）。
 * 3. **本件不声称**「概念层因此收敛」：本段只给判据与逐对读数（`created`／`bound`／`skipped` 计数），
 *    收敛与否由外部仪器（G3/V）复跑判断。
 */

import {
  assertStore,
  makeMemoryPoint,
  storeAddPoint,
  type MemoryBinding,
  type MemoryLevel,
  type MemoryPoint,
  type Store,
} from './model.js';
import { erosionStateByReadable } from './erode.js';
import { pointStrength } from './point.js';
import { boundDetailIds, scenesOfPoint } from './prune.js';
import { matchTouchpoints, MIN_LITERAL_FRAGMENT_CHARS } from './touch.js';

/** 统一抛法（同仓风格：前缀标模块，不兜底、不静默）。 */
function fail(message: string): never {
  throw new Error(`[subconscious] ${message}`);
}

/** 码位序比较（不用 `localeCompare`：结果随宿主 locale 变，破坏「同输入同输出」）。 */
function codeSort(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

// ─────────────────────────────────────────────────────────────────────────────
// 层的序（导出给核验方对账；本件按此序执行，不接受调参）
// ─────────────────────────────────────────────────────────────────────────────

/** 三层，**下→上**（§五：意群层 → 整句层 → 概念层）。 */
export const LAYER_LEVELS = Object.freeze(['sense', 'sentence', 'concept'] as const);

/** 注意力分配序，**上→下**（§六：「第一层：概念层……要下钻 ⇒ 进整句层……再下钻 ⇒ 进意群层」）。 */
export const LAYER_ORDER = Object.freeze(['concept', 'sentence', 'sense'] as const);

/** 上一层（顶层 ⇒ `null`）：升级判据只许**升一层**，不跳级。 */
export const LAYER_UP: Readonly<Record<MemoryLevel, MemoryLevel | null>> = Object.freeze({
  sense: 'sentence',
  sentence: 'concept',
  concept: null,
});

/** 下一层（底层 ⇒ `null`）：绑定只许**绑一层**，不跨级。 */
export const LAYER_DOWN: Readonly<Record<MemoryLevel, MemoryLevel | null>> = Object.freeze({
  sense: null,
  sentence: 'sense',
  concept: 'sentence',
});

/**
 * 每层「长出点」的判据名（外部仪器据此对账，不改判据）。
 * 意群层的判据＝触点命中，实现在 `./point.ts`（`THROTTLE_ORDER`），本件不复制、不重判。
 */
export const LAYER_CRITERIA: Readonly<Record<MemoryLevel, readonly string[]>> = Object.freeze({
  sense: Object.freeze(['touch-hit（见 point.ts THROTTLE_ORDER）']),
  sentence: Object.freeze(['cooccurrence-dominance']),
  concept: Object.freeze(['cooccurrence-dominance', 'touchpoint-linked', 'cross-scene']),
});

/** 层点 id 的前缀（`团队构造·可调`，见文件头第 4 条；外部仪器可用 `layerPointIdOf` 复算）。 */
export const DEFAULT_LAYER_ID_PREFIX = 'lay';

/**
 * 层点 id 的派生规则：`<prefix>:<level>:<成员 id 码位序，`+` 连>`。
 * 由**成员**决定 ⇒ 同一对成员永远同一个 id（幂等，不取时钟、不取随机）。
 */
export function layerPointIdOf(
  level: MemoryLevel,
  memberPointIds: readonly string[],
  prefix: string = DEFAULT_LAYER_ID_PREFIX,
): string {
  if (typeof prefix !== 'string' || prefix.length === 0) fail(`layerPointIdOf.prefix 须为非空串：${JSON.stringify(prefix)}`);
  if (!LAYER_LEVELS.includes(level)) fail(`layerPointIdOf.level 须为 sense/sentence/concept：${JSON.stringify(level)}`);
  if (!Array.isArray(memberPointIds) || memberPointIds.length === 0) fail('layerPointIdOf 须给非空成员 id 数组');
  const seen = new Set<string>();
  for (const id of memberPointIds) {
    if (typeof id !== 'string' || id.length === 0) fail(`成员 id 须为非空串：${JSON.stringify(id)}`);
    if (seen.has(id)) fail(`成员 id 重复：${JSON.stringify(id)}`);
    seen.add(id);
  }
  return `${prefix}:${level}:${[...memberPointIds].sort(codeSort).join('+')}`;
}

// ─────────────────────────────────────────────────────────────────────────────
// 观测（点亮事件序列）—— 由调用方给（缺口见文件头「团队构造」第 1 条）
// ─────────────────────────────────────────────────────────────────────────────

/**
 * 一次点亮事件：某一时刻**哪些点被点亮**。
 * 判据只依赖「谁在场」，不依赖 `at` 的数值大小（`at` 只用于取「最后一次同时亮」的序）。
 */
export interface LayerObservation {
  readonly at: number;
  readonly litPointIds: readonly string[];
}

/** 断言观测序列的形状（键齐、`at` 有限数、点亮集合无重复）。不合法 ⇒ 抛。 */
export function assertObservations(value: unknown): asserts value is readonly LayerObservation[] {
  if (!Array.isArray(value)) fail(`观测序列须为数组：${JSON.stringify(value)}`);
  value.forEach((entry, index) => {
    if (typeof entry !== 'object' || entry === null || Array.isArray(entry)) {
      fail(`观测[${index}] 不是对象：${JSON.stringify(entry)}`);
    }
    const record = entry as Record<string, unknown>;
    const keys = Object.keys(record).sort().join(',');
    if (keys !== 'at,litPointIds') fail(`观测[${index}] 键不符（应为 at,litPointIds）：${keys}`);
    if (typeof record.at !== 'number' || !Number.isFinite(record.at)) {
      fail(`观测[${index}].at 须为有限数：${JSON.stringify(record.at)}`);
    }
    if (!Array.isArray(record.litPointIds)) fail(`观测[${index}].litPointIds 须为数组：${JSON.stringify(record.litPointIds)}`);
    const seen = new Set<string>();
    for (const id of record.litPointIds) {
      if (typeof id !== 'string' || id.length === 0) fail(`观测[${index}].litPointIds[] 须为非空串：${JSON.stringify(id)}`);
      if (seen.has(id)) fail(`观测[${index}].litPointIds 含重复：${JSON.stringify(id)}`);
      seen.add(id);
    }
  });
}

/** 单点的点亮读数（**比例**；观测 0 次 ⇒ `rate = null`，不发明 0）。 */
export interface LitRateRead {
  readonly pointId: string;
  readonly observationCount: number;
  readonly litCount: number;
  readonly rate: number | null;
}

/** **某点的总体点亮比例**＝被点亮的观测次数 ÷ 观测次数（§十二-1 的右端）。 */
export function litRateOf(observations: readonly LayerObservation[], pointId: string): LitRateRead {
  assertObservations(observations);
  if (typeof pointId !== 'string' || pointId.length === 0) fail(`litRateOf.pointId 须为非空串：${JSON.stringify(pointId)}`);
  const litCount = observations.filter((observation) => observation.litPointIds.includes(pointId)).length;
  const observationCount = observations.length;
  return Object.freeze({
    pointId,
    observationCount,
    litCount,
    rate: observationCount === 0 ? null : litCount / observationCount,
  });
}

/**
 * **共现占优**的读数（§十二-1 判据本体；一个数都不拍）。
 * - `bRate`＝B 的**总体点亮比例**＝`bLitCount ÷ observationCount`；
 * - `condRateAToB`＝**A 亮时 B 也亮的比例**＝`bothLitCount ÷ aLitCount`（A 一次都没亮 ⇒ `null`）；
 * - `dominatesAToB`＝`condRateAToB > bRate`（**严格大于**；任一为 `null` ⇒ `false`：无证据不算占优）；
 * - `dominates`＝`dominatesAToB || dominatesBToA`（`团队构造`第 2 条：两个方向都打印，任一成立即判同一件事）。
 */
export interface CooccurrenceRead {
  readonly a: string;
  readonly b: string;
  readonly observationCount: number;
  readonly aLitCount: number;
  readonly bLitCount: number;
  readonly bothLitCount: number;
  readonly aRate: number | null;
  readonly bRate: number | null;
  readonly condRateAToB: number | null;
  readonly condRateBToA: number | null;
  readonly dominatesAToB: boolean;
  readonly dominatesBToA: boolean;
  readonly dominates: boolean;
}

/** 算一对点的共现读数（纯函数；**比较**，不设阈值）。 */
export function cooccurrenceRead(
  observations: readonly LayerObservation[],
  a: string,
  b: string,
): CooccurrenceRead {
  assertObservations(observations);
  for (const id of [a, b]) {
    if (typeof id !== 'string' || id.length === 0) fail(`cooccurrenceRead 的点 id 须为非空串：${JSON.stringify(id)}`);
  }
  if (a === b) fail(`cooccurrenceRead 须给两个不同的点：${JSON.stringify(a)}`);
  const observationCount = observations.length;
  let aLitCount = 0;
  let bLitCount = 0;
  let bothLitCount = 0;
  for (const observation of observations) {
    const litA = observation.litPointIds.includes(a);
    const litB = observation.litPointIds.includes(b);
    if (litA) aLitCount += 1;
    if (litB) bLitCount += 1;
    if (litA && litB) bothLitCount += 1;
  }
  const aRate = observationCount === 0 ? null : aLitCount / observationCount;
  const bRate = observationCount === 0 ? null : bLitCount / observationCount;
  const condRateAToB = aLitCount === 0 ? null : bothLitCount / aLitCount;
  const condRateBToA = bLitCount === 0 ? null : bothLitCount / bLitCount;
  const dominatesAToB = condRateAToB !== null && bRate !== null && condRateAToB > bRate;
  const dominatesBToA = condRateBToA !== null && aRate !== null && condRateBToA > aRate;
  return Object.freeze({
    a,
    b,
    observationCount,
    aLitCount,
    bLitCount,
    bothLitCount,
    aRate,
    bRate,
    condRateAToB,
    condRateBToA,
    dominatesAToB,
    dominatesBToA,
    dominates: dominatesAToB || dominatesBToA,
  });
}

/** 一对点**最后一次同时被点亮**的时刻（序；从未同时亮 ⇒ `null`，不发明哨兵数）。 */
export function lastBothLitAt(observations: readonly LayerObservation[], memberPointIds: readonly string[]): number | null {
  assertObservations(observations);
  if (!Array.isArray(memberPointIds) || memberPointIds.length === 0) fail('lastBothLitAt 须给非空成员 id 数组');
  let last: number | null = null;
  for (const observation of observations) {
    if (!memberPointIds.every((id) => observation.litPointIds.includes(id))) continue;
    if (last === null || observation.at > last) last = observation.at;
  }
  return last;
}

// ─────────────────────────────────────────────────────────────────────────────
// 合并文本（§十二-2：原文按出现顺序拼接，不重写、不生成）
// ─────────────────────────────────────────────────────────────────────────────

/**
 * **合并文本＝原文按顺序拼接**：成员点文本按它们在 `Store.points` 里的**出现序**（插入序＝出现顺序）相连。
 * - **不插分隔符、不改写、不去重**（与 `point.ts` 建点节流 ③ 的并入同一口径）；
 * - 成员点不存在 ⇒ 抛（未知 id 不猜）。
 */
export function mergeTextInAppearanceOrder(store: Store, memberPointIds: readonly string[]): string {
  assertStore(store);
  if (!Array.isArray(memberPointIds) || memberPointIds.length === 0) {
    fail('mergeTextInAppearanceOrder 须给非空成员 id 数组');
  }
  const indexOf = new Map<string, number>();
  store.points.forEach((point, index) => indexOf.set(point.id, index));
  const picked = memberPointIds.map((id) => {
    const index = indexOf.get(id);
    if (index === undefined) fail(`mergeTextInAppearanceOrder 未知点 id：${JSON.stringify(id)}`);
    return { index, text: store.points[index].text };
  });
  picked.sort((left, right) => left.index - right.index);
  return picked.map((entry) => entry.text).join('');
}

/** 触点集的并集（按**出现序**去重；只有字面说法，不做同义词扩充——`团队构造`第 6 条）。 */
export function unionTouchpoints(points: readonly MemoryPoint[]): readonly string[] {
  if (!Array.isArray(points) || points.length === 0) fail('unionTouchpoints 须给非空点数组');
  const out: string[] = [];
  const seen = new Set<string>();
  for (const point of points) {
    for (const touchpoint of point.touchpoints) {
      if (typeof touchpoint !== 'string' || touchpoint.length === 0) {
        fail(`unionTouchpoints 遇到非法触点串：${JSON.stringify(touchpoint)}`);
      }
      if (seen.has(touchpoint)) continue;
      seen.add(touchpoint);
      out.push(touchpoint);
    }
  }
  return Object.freeze(out);
}

/** 用一批点替换整个 `points` 集，返回**新的冻结 `Store`**（原对象不动；形状走 `assertStore` 自证）。 */
function withPoints(store: Store, points: readonly MemoryPoint[]): Store {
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

/**
 * **触点相通**：两组触点里**存在一对**说法互为子串（`x.includes(y) || y.includes(x)`）。
 * 口径与 `point.ts` 建点节流 ③「触点集重叠」同一把尺；空触点集 ⇒ `false`（无「通」可言）。
 *
 * 〔G2〕本函数是**旧尺**（整条说法互为子串），`growLayers` 的概念层判据仍用它、读数一字未改；
 * `growCrossSceneConcepts` 改用下面的 `touchpointsIntersect`（公共字面片段尺，与 G1 的「有交集」同一把尺）。
 * 两把尺的差别在 `layers.ts` 的逐对读数里对外可见（`strictTouchpointLinked`），不由本件下结论。
 */
export function touchpointLinked(a: MemoryPoint, b: MemoryPoint): boolean {
  if (a.touchpoints.length === 0 || b.touchpoints.length === 0) return false;
  for (const left of a.touchpoints) {
    for (const right of b.touchpoints) {
      if (left.includes(right) || right.includes(left)) return true;
    }
  }
  return false;
}

/**
 * **触点相通（G2 口径）**：两组触点里存在一对说法**有字面交集**——判据不本件自写，委托 T3 的
 * `matchTouchpoints`（整条命中 ∪ ≥ `MIN_LITERAL_FRAGMENT_CHARS` 的公共字面片段；常数的来历在 `touch.ts` 文件头）。
 *
 * 与 `touchpointLinked` 的差别：后者要求**一条说法整条包住另一条**（自然语言里极少发生），本函数只要求
 * 「说法之间有公共字面」——与 `point.ts` G1 订正的「触点交集」同一把尺（同一件事用同一把尺，不另立一套）。
 * 仍是纯字面：无同义词表、无词干化、无相似度分数。
 */
export function touchpointsIntersect(a: MemoryPoint, b: MemoryPoint): boolean {
  if (a.touchpoints.length === 0 || b.touchpoints.length === 0) return false;
  const sources = a.touchpoints.map((saying, index) =>
    Object.freeze({ id: `${a.id}#${index}`, touchpoints: Object.freeze([saying]) }),
  );
  for (const saying of b.touchpoints) {
    if (matchTouchpoints(saying, sources).hits.length > 0) return true;
  }
  return false;
}

// ─────────────────────────────────────────────────────────────────────────────
// C2：上层点**继承**下层触点（口径见文件头「C2 追加」节；继承，不新造）
// ─────────────────────────────────────────────────────────────────────────────

/** 一次「触点继承」的逐点读数（外部仪器可独立复算：`before`／`after`／`inherited` 全是字面说法）。 */
export interface TouchpointInheritRead {
  readonly pointId: string;
  readonly level: MemoryLevel;
  readonly before: readonly string[];
  readonly after: readonly string[];
  /** 本次**从下层继承**来的说法（顺序＝下层点出现序；没有一条是新造的，见 `assertTouchpointsInherited`）。 */
  readonly inherited: readonly string[];
}

/** 一次「触点继承」的结果（原 `Store` 不动；`reads` 覆盖**每一个有下一层的点**，不静默）。 */
export interface TouchpointInheritResult {
  readonly store: Store;
  readonly reads: readonly TouchpointInheritRead[];
  /** 真发生了继承的点（`inherited` 非空者）；其余点在 `reads` 里读数为空数组。 */
  readonly changed: readonly TouchpointInheritRead[];
}

/**
 * **上层点继承下层触点**（C2 的唯一实现；纯函数，原 `Store` 与传进来的点对象一个字段都不动）。
 *
 * 规则（**继承，不新造**）：
 * - **整句点**继承它绑的**意群点**触点集的并集；**概念点**继承它绑的**整句点**触点集的并集；
 * - 只**抄**下层已经有的字面说法：`after = 自身已有（去重保序）＋ 下层并集里自身还没有的（去重保序）`；
 * - **层序＝下→上**（`LAYER_LEVELS`）：先算整句层再算概念层 ⇒ 概念点拿到的是**已经继承过意群层**的整句集，
 *   因此「概念 ⊇ 整句 ⊇ 意群」在一次调用内成立，**不需要**第二遍；
 * - **幂等**：再调一次 `changed = []`、`store` 逐字相同；
 * - **只动 `touchpoints`**：文本／绑定／计数／`lastLitAt` 一字不改（继承不是点亮、不是合并、不建点）。
 *
 * 结构性说明（不是「无影响」之类的断言）：这条规则补的是**用户句碰不上**的缺口——上层点原先把触点集
 * 锁在「产生它的那些句子」上，下层后来积累的说法它一概不知道；继承之后上层能用的仍**只有下层已有的字面说法**
 * （无同义词、无模糊匹配、无改写），与 `point.ts` §五「触点集的来源＝积累，不是扩展」同一把尺。
 */
export function inheritLayerTouchpoints(store: Store): TouchpointInheritResult {
  assertStore(store);
  const byId = new Map<string, MemoryPoint>();
  for (const point of store.points) byId.set(point.id, point);

  /** 已算过的点（下→上：上层继承的是**已经继承过**的下层）。 */
  const updated = new Map<string, MemoryPoint>();
  const reads: TouchpointInheritRead[] = [];
  const changed: TouchpointInheritRead[] = [];

  for (const level of LAYER_LEVELS) {
    const down = LAYER_DOWN[level];
    for (const point of store.points) {
      if (point.level !== level) continue;
      if (down === null) {
        updated.set(point.id, point); // 意群层：没有下一层，无继承可言（它的触点来自原文）
        continue;
      }
      const lowers: MemoryPoint[] = [];
      for (const binding of point.bindings) {
        if (!('pointId' in binding)) {
          fail(`触点继承：${level} 层点（${point.id}）绑了原文句（${binding.detailId}）——${level} 层只许绑 ${down} 层点`);
        }
        const target = updated.get(binding.pointId) ?? byId.get(binding.pointId);
        if (target === undefined) fail(`触点继承：绑定引用悬空：${point.id}（${level}）→ ${binding.pointId}`);
        if (target.level !== down) {
          fail(`触点继承：跨级绑定：${point.id}（${level}）→ ${target.level}（${target.id}），只许绑 ${down} 层`);
        }
        lowers.push(target);
      }
      if (lowers.length === 0) {
        // 没有下层支撑 ⇒ 无东西可继承（不发明、也不清空它已有的触点）
        updated.set(point.id, point);
        reads.push(
          Object.freeze({
            pointId: point.id,
            level,
            before: point.touchpoints,
            after: point.touchpoints,
            inherited: Object.freeze([] as string[]),
          }),
        );
        continue;
      }
      const lowerUnion = unionTouchpoints(lowers);
      const after: string[] = [];
      const seen = new Set<string>();
      for (const saying of point.touchpoints) {
        if (seen.has(saying)) continue;
        seen.add(saying);
        after.push(saying);
      }
      const inherited: string[] = [];
      for (const saying of lowerUnion) {
        if (seen.has(saying)) continue;
        seen.add(saying);
        after.push(saying);
        inherited.push(saying);
      }
      const nextPoint = inherited.length === 0 ? point : makeMemoryPoint({ ...point, touchpoints: Object.freeze(after) });
      updated.set(point.id, nextPoint);
      const read: TouchpointInheritRead = Object.freeze({
        pointId: point.id,
        level,
        before: point.touchpoints,
        after: nextPoint.touchpoints,
        inherited: Object.freeze(inherited),
      });
      reads.push(read);
      if (inherited.length > 0) changed.push(read);
    }
  }

  const next = withPoints(
    store,
    store.points.map((point) => updated.get(point.id) ?? point),
  );
  assertLayerBindings(next);
  return Object.freeze({ store: next, reads: Object.freeze(reads), changed: Object.freeze(changed) });
}

/**
 * **断言「继承已经补齐」**：每个有下层的点，其触点集必须**含住**它绑的下层点触点集的并集。
 *
 * 这是继承的**判据**（不是结论）：未跑过 `inheritLayerTouchpoints` 的库、或下层后来又积累了新说法而没再继承
 * ⇒ **必抛**（负控制思路：拿继承前的库跑它，必须抛）。层约束（只绑下一层、不悬空）同时被逐条检查。
 */
export function assertTouchpointsInherited(store: Store): void {
  assertStore(store);
  const byId = new Map<string, MemoryPoint>();
  for (const point of store.points) byId.set(point.id, point);
  for (const point of store.points) {
    const down = LAYER_DOWN[point.level];
    if (down === null) continue;
    const lowers: MemoryPoint[] = [];
    for (const binding of point.bindings) {
      if (!('pointId' in binding)) {
        fail(`触点继承断言：${point.level} 层点（${point.id}）绑了原文句（${binding.detailId}）——只许绑 ${down} 层点`);
      }
      const target = byId.get(binding.pointId);
      if (target === undefined) fail(`触点继承断言：绑定引用悬空：${point.id}（${point.level}）→ ${binding.pointId}`);
      if (target.level !== down) {
        fail(`触点继承断言：跨级绑定：${point.id}（${point.level}）→ ${target.level}（${target.id}），只许绑 ${down} 层`);
      }
      lowers.push(target);
    }
    if (lowers.length === 0) continue;
    const own = new Set(point.touchpoints);
    for (const saying of unionTouchpoints(lowers)) {
      if (!own.has(saying)) {
        fail(
          `触点继承未补齐：${point.level} 层点（${point.id}）缺下层说法 ${JSON.stringify(saying)}`
            + '（先跑 inheritLayerTouchpoints）',
        );
      }
    }
  }
}

/** 上层点被点亮时，这次说法进触点集的三种结局（外部仪器按它对账；**不静默**）。 */
export const LAYER_SAYING_OUTCOMES = Object.freeze(['recorded', 'already-present', 'not-upper-level'] as const);
export type LayerSayingOutcome = (typeof LAYER_SAYING_OUTCOMES)[number];

/** 一次「把命中的说法记进触点集」的输入（**全部由调用方给**；本件不取时钟、不猜说法）。 */
export interface LayerSayingRequest {
  /** 本次被点亮的点 id（`recall` 的 `lit[].pointId` 即可直接传；顺序无关）。 */
  readonly pointIds: readonly string[];
  /** 这次**碰到的那个说法**（逐字原话，不改写、不切分、不扩词）。 */
  readonly saying: string;
}

/** 逐点读数。 */
export interface LayerSayingRead {
  readonly pointId: string;
  readonly level: MemoryLevel;
  readonly saying: string;
  readonly outcome: LayerSayingOutcome;
}

/** 一次「说法进触点集」的结果（原 `Store` 不动）。 */
export interface LayerSayingResult {
  readonly store: Store;
  readonly reads: readonly LayerSayingRead[];
  /** 真记进去的点 id（`outcome === 'recorded'`）。 */
  readonly recordedPointIds: readonly string[];
}

/**
 * **上层点被点亮时，把这次命中的说法也记进它的触点集**（C2 第 2 条；§五「每次某个说法碰到这个点 ⇒
 * 把该说法记进触点集」在**层点**上的落地）。
 *
 * - 只对**上层点**（`sentence`／`concept`）生效：意群层的积累归 `point.ts:growPoints`（输入单位＝意群），
 *   本件**不代做**（同一条规矩不写第二遍）——意群点传进来记 `not-upper-level`，如实回传、不静默；
 * - 记进去的串＝调用方给的 `saying` **逐字**（同 §五「只有字面触点」：不改写、不加同义词、不做模糊匹配）；
 * - 已在集里 ⇒ `already-present`（幂等，不重复追加）；
 * - 未知点 id ⇒ **抛**（不猜、不跳过）；
 * - **只动 `touchpoints`**：`hitCount`／`seenCount`／`lastLitAt`／绑定一律不动（那些是"点亮/绑定"的账，
 *   本件只做触点积累；见报告未决节）。
 */
export function recordLitLayerSaying(store: Store, request: LayerSayingRequest): LayerSayingResult {
  assertStore(store);
  if (typeof request !== 'object' || request === null) fail('recordLitLayerSaying.request 须为对象');
  const saying = request.saying;
  if (typeof saying !== 'string' || saying.length === 0) {
    fail(`recordLitLayerSaying.saying 须为非空串（空串会碰到一切触点）：${JSON.stringify(saying)}`);
  }
  if (!Array.isArray(request.pointIds)) fail(`recordLitLayerSaying.pointIds 须为数组：${JSON.stringify(request.pointIds)}`);

  const byId = new Map<string, MemoryPoint>();
  for (const point of store.points) byId.set(point.id, point);
  const updated = new Map<string, MemoryPoint>();
  const reads: LayerSayingRead[] = [];
  const recordedPointIds: string[] = [];
  const seenIds = new Set<string>();

  for (const pointId of request.pointIds) {
    if (typeof pointId !== 'string' || pointId.length === 0) {
      fail(`recordLitLayerSaying.pointIds[] 须为非空串：${JSON.stringify(pointId)}`);
    }
    if (seenIds.has(pointId)) fail(`recordLitLayerSaying.pointIds 含重复：${JSON.stringify(pointId)}`);
    seenIds.add(pointId);
    const point = byId.get(pointId);
    if (point === undefined) fail(`recordLitLayerSaying 未知点 id：${JSON.stringify(pointId)}`);
    const outcome: LayerSayingOutcome =
      point.level === 'sense' ? 'not-upper-level' : point.touchpoints.includes(saying) ? 'already-present' : 'recorded';
    if (outcome === 'recorded') {
      updated.set(pointId, makeMemoryPoint({ ...point, touchpoints: Object.freeze([...point.touchpoints, saying]) }));
      recordedPointIds.push(pointId);
    }
    reads.push(Object.freeze({ pointId, level: point.level, saying, outcome }));
  }

  const next = withPoints(
    store,
    store.points.map((point) => updated.get(point.id) ?? point),
  );
  return Object.freeze({ store: next, reads: Object.freeze(reads), recordedPointIds: Object.freeze(recordedPointIds) });
}

// ─────────────────────────────────────────────────────────────────────────────
// 情景证据（概念层「跨情景才允许」的唯一判据）
// ─────────────────────────────────────────────────────────────────────────────

/**
 * 两个点的情景读数（`团队构造`第 2 条「跨情景」的落地）：
 * - `aScenes`／`bScenes`＝它们各自绑定的句**在哪几朵云里**（`prune.scenesOfPoint`，经 `{pointId}` 传递）；
 * - `shared`＝交集（同情景的证据）；
 * - `crossScene`＝**两侧都非空且交集为空**。证据缺失（任一侧空集）⇒ `false`：**不发明「算跨情景」**。
 */
export interface SceneEvidence {
  readonly a: string;
  readonly b: string;
  readonly aScenes: readonly string[];
  readonly bScenes: readonly string[];
  readonly shared: readonly string[];
  readonly crossScene: boolean;
}

/** 算一对点的情景证据（纯读；不改 `Store`）。点不存在 ⇒ 抛（由 `scenesOfPoint` 兜住）。 */
export function sceneEvidence(store: Store, a: string, b: string): SceneEvidence {
  assertStore(store);
  if (a === b) fail(`sceneEvidence 须给两个不同的点：${JSON.stringify(a)}`);
  const aScenes = scenesOfPoint(store, a);
  const bScenes = scenesOfPoint(store, b);
  const bSet = new Set(bScenes);
  const shared = aScenes.filter((id) => bSet.has(id));
  return Object.freeze({
    a,
    b,
    aScenes,
    bScenes,
    shared: Object.freeze(shared),
    crossScene: aScenes.length > 0 && bScenes.length > 0 && shared.length === 0,
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// 长点（升级判据的唯一落点）
// ─────────────────────────────────────────────────────────────────────────────

/** 一次「想长点」的处置结论（**每一对都有一条**，不静默）。 */
export const LAYER_DECISION_REASONS = Object.freeze([
  'created',
  'exists',
  'no-dominance',
  'touchpoints-not-linked',
  'same-scene',
  'not-cross-scene-evidence',
] as const);
export type LayerDecisionReason = (typeof LAYER_DECISION_REASONS)[number];

/** 一对同层点的处置读数（外部仪器可逐对复算）。 */
export interface LayerDecision {
  /** 想长点的那一层（`sentence`／`concept`）。 */
  readonly level: MemoryLevel;
  /** 参与的那一对同层点的 id（顺序＝`Store.points` 出现序）。 */
  readonly memberPointIds: readonly string[];
  readonly created: boolean;
  readonly reason: LayerDecisionReason;
  /** 派生 id（未长出时也给，便于对账；`created=false` 时它不代表库里有点）。 */
  readonly pointId: string;
  /** 共现读数（§十二-1 的两个比例）。 */
  readonly read: CooccurrenceRead;
  /** 情景读数（只对 `concept` 层算；`sentence` 层为 `null`）。 */
  readonly scene: SceneEvidence | null;
  /** 触点是否相通（只对 `concept` 层算；`sentence` 层为 `null`）。 */
  readonly touchLinked: boolean | null;
}

/** 长点输入：**观测序列由调用方给**（缺口见文件头第 1 条）。 */
export interface LayerGrowRequest {
  readonly observations: readonly LayerObservation[];
  /** 层点 id 前缀（缺省 `DEFAULT_LAYER_ID_PREFIX`；给了就必须是同一口径，不取随机）。 */
  readonly idPrefix?: string;
}

/** 长点结果：**新 `Store` ＋ 新长出的点 ＋ 逐对读数**（原 `Store` 不动）。 */
export interface LayerGrowResult {
  readonly store: Store;
  readonly created: readonly MemoryPoint[];
  readonly decisions: readonly LayerDecision[];
}

/** 同层已有点里，**支撑集完全相同**的那个（判定 `exists` 用；`undefined`＝没有）。 */
function findSameSupport(store: Store, level: MemoryLevel, memberPointIds: readonly string[]): MemoryPoint | undefined {
  const want = [...memberPointIds].sort(codeSort).join('+');
  for (const point of store.points) {
    if (point.level !== level) continue;
    const support = point.bindings
      .filter((binding): binding is { readonly pointId: string } => 'pointId' in binding)
      .map((binding) => binding.pointId)
      .sort(codeSort)
      .join('+');
    if (support === want) return point;
  }
  return undefined;
}

/**
 * **长出上一层点**（§十二-1 的唯一实现）：只升**一层**，下层点保留（不吞、不改）。
 *
 * 判据序（先到先判；不做事后选择）：
 * ① 逐对同层点（`Store.points` 出现序的两两组合）算共现读数 `cooccurrenceRead`；
 * ② **不占优**（两个方向都不严格大于）⇒ `no-dominance`，不建；
 * ③ **概念层额外两道**：触点不相通 ⇒ `touchpoints-not-linked`；情景证据不成立/同情景 ⇒ `same-scene`／`not-cross-scene-evidence`；
 * ④ 派生 id 已存在、或同层已有点支撑集完全相同 ⇒ `exists`（幂等，不重复长）；
 * ⑤ 否则 ⇒ **建**：`text`＝成员原文按出现序拼接（§十二-2）、`touchpoints`＝成员触点并集、
 *    `bindings`＝逐个成员 `{pointId}`（**只绑下一层**）、`hitCount`＝成员同时亮的观测数、
 *    `seenCount`＝观测数、`lastLitAt`＝最后一次同时亮的时刻。
 *
 * 层的推进顺序＝`LAYER_LEVELS`（整句层先于概念层）：本次调用刚长出的整句点**可以**成为概念点的支撑，
 * 但概念点仍然只绑**整句层**——不跨级、不跳级。
 */
export function growLayers(store: Store, request: LayerGrowRequest): LayerGrowResult {
  assertStore(store);
  if (typeof request !== 'object' || request === null) fail('growLayers.request 须为对象');
  assertObservations(request.observations);
  const idPrefix = request.idPrefix === undefined ? DEFAULT_LAYER_ID_PREFIX : request.idPrefix;
  if (typeof idPrefix !== 'string' || idPrefix.length === 0) fail(`growLayers.idPrefix 须为非空串：${JSON.stringify(idPrefix)}`);

  const decisions: LayerDecision[] = [];
  const createdIds: string[] = [];
  /**
   * C2：先按**既有绑定**把继承补齐（幂等）——概念层的「触点相通」判据（`touchpointLinked`）从此看的是
   * **继承后**的触点集，不是「产生它的那些句子」那份旧集。
   */
  let next = inheritLayerTouchpoints(store).store;

  const upperLevels: readonly MemoryLevel[] = ['sentence', 'concept'];
  for (const level of upperLevels) {
    const lower = LAYER_DOWN[level];
    if (lower === null) fail(`层 ${level} 没有下一层（不该被当成上层长出）`);
    const members = next.points.filter((point) => point.level === lower);
    for (let i = 0; i < members.length; i += 1) {
      for (let j = i + 1; j < members.length; j += 1) {
        const left = members[i];
        const right = members[j];
        const memberPointIds: readonly string[] = [left.id, right.id];
        const read = cooccurrenceRead(request.observations, left.id, right.id);
        const pointId = layerPointIdOf(level, memberPointIds, idPrefix);

        if (!read.dominates) {
          decisions.push(
            Object.freeze({ level, memberPointIds, created: false, reason: 'no-dominance', pointId, read, scene: null, touchLinked: null }),
          );
          continue;
        }

        let scene: SceneEvidence | null = null;
        let touchLinked: boolean | null = null;
        if (level === 'concept') {
          touchLinked = touchpointLinked(left, right);
          scene = sceneEvidence(next, left.id, right.id);
          if (!touchLinked) {
            decisions.push(
              Object.freeze({ level, memberPointIds, created: false, reason: 'touchpoints-not-linked', pointId, read, scene, touchLinked }),
            );
            continue;
          }
          if (scene.shared.length > 0) {
            decisions.push(Object.freeze({ level, memberPointIds, created: false, reason: 'same-scene', pointId, read, scene, touchLinked }));
            continue;
          }
          if (!scene.crossScene) {
            decisions.push(
              Object.freeze({ level, memberPointIds, created: false, reason: 'not-cross-scene-evidence', pointId, read, scene, touchLinked }),
            );
            continue;
          }
        }

        const sameSupport = findSameSupport(next, level, memberPointIds);
        if (sameSupport !== undefined || next.points.some((point) => point.id === pointId)) {
          decisions.push(Object.freeze({ level, memberPointIds, created: false, reason: 'exists', pointId, read, scene, touchLinked }));
          continue;
        }

        const bindings: MemoryBinding[] = memberPointIds.map((id) => Object.freeze({ pointId: id }));
        const point = makeMemoryPoint({
          id: pointId,
          text: mergeTextInAppearanceOrder(next, memberPointIds),
          level,
          touchpoints: unionTouchpoints([left, right]),
          bindings,
          hitCount: read.bothLitCount,
          seenCount: read.observationCount,
          lastLitAt: lastBothLitAt(request.observations, memberPointIds),
        });
        next = storeAddPoint(next, point);
        createdIds.push(point.id);
        decisions.push(Object.freeze({ level, memberPointIds, created: true, reason: 'created', pointId, read, scene, touchLinked }));
      }
    }
  }

  /**
   * C2：本次新长出的点也要继承（下层点可能在它长出之后又积累过说法；继承幂等，多跑一次不新增任何说法）。
   * `created` 从**继承后**的库里按 id 取回 ⇒ 交出去的点与 `store.points` 里的那份是同一个冻结对象。
   */
  next = inheritLayerTouchpoints(next).store;
  assertLayerBindings(next);
  const created: MemoryPoint[] = createdIds.map((id) => {
    const point = next.points.find((candidate) => candidate.id === id);
    if (point === undefined) fail(`growLayers：刚长出的点（${id}）在结果库里找不到`);
    return point;
  });
  return Object.freeze({
    store: next,
    created: Object.freeze(created),
    decisions: Object.freeze(decisions),
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// 不跨级（层约束的唯一断言）
// ─────────────────────────────────────────────────────────────────────────────

/**
 * **断言「任何层都不跨级」**（§五）：
 * - `concept` 点只许 `{pointId}`，且目标点必须是 `sentence`；
 * - `sentence` 点只许 `{pointId}`，且目标点必须是 `sense`；
 * - `sense` 点只许 `{detailId}`（原文里的意群所在句），**不得**绑点；
 * - `{pointId}` 指向不存在的点 ⇒ 悬空引用 ⇒ 抛（下沉后应把绑定一并摘掉，见 `sinkPoints`）。
 *
 * 负控制思路：造一个概念点直绑意群点（或让整句点直绑原文句）⇒ 必抛。
 */
export function assertLayerBindings(store: Store): void {
  assertStore(store);
  const byId = new Map<string, MemoryPoint>();
  for (const point of store.points) byId.set(point.id, point);
  for (const point of store.points) {
    const down = LAYER_DOWN[point.level];
    for (const binding of point.bindings) {
      if ('detailId' in binding) {
        if (point.level !== 'sense') {
          fail(`跨级绑定：${point.level} 层点（${point.id}）直绑原文句（${binding.detailId}）——${point.level} 层只许绑 ${String(down)} 层点`);
        }
        continue;
      }
      if (down === null) fail(`意群层点（${point.id}）不得绑点（${binding.pointId}）——意群层只绑原文里的意群`);
      const target = byId.get(binding.pointId);
      if (target === undefined) fail(`绑定引用悬空：${point.id}（${point.level}）→ ${binding.pointId}`);
      if (target.level !== down) {
        fail(`跨级绑定：${point.level}（${point.id}）→ ${target.level}（${target.id}），只许绑 ${down} 层`);
      }
    }
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 层内自回归：只沉本层点，上层只少一个支撑（不连带删）
// ─────────────────────────────────────────────────────────────────────────────

/** 一次下沉的读数（外部仪器可对账：沉了谁、谁还在、摘了几条绑定）。 */
export interface LayerSinkResult {
  readonly store: Store;
  readonly sunkPointIds: readonly string[];
  /** 被摘掉的「指向已沉点」的绑定（条数＝上层少掉的支撑数）。 */
  readonly strippedBindingCount: number;
  /** 下沉之后**仍然在**的上层点（`{id, level, bindingCount}`；只用来说明「不连带删」，不是结论断言）。 */
  readonly keptUpperPoints: readonly { readonly id: string; readonly level: MemoryLevel; readonly bindingCount: number }[];
}

/**
 * **沉掉指定的点**（§五「下层少了，上层只是少一个支撑，不会垮」＋§七.6「淘汰」）。
 *
 * - **只删被点名的点**：不连带删任何别的点（上层点一个都不动）；
 * - **摘掉指向它们的绑定**（`{pointId}` 支）＝下层的支撑少了；绑定被摘空的上层点**仍然存在**（不删）；
 * - **不判「该沉谁」**：判据由调用方给（`planLayerSink` 只给端点那一种，见文件头 `团队构造`第 8 条）；
 * - 未知 id ⇒ 抛（不猜、不静默跳过）。
 */
export function sinkPoints(store: Store, pointIds: readonly string[]): LayerSinkResult {
  assertStore(store);
  if (!Array.isArray(pointIds)) fail(`sinkPoints.pointIds 须为数组：${JSON.stringify(pointIds)}`);
  const sunk = new Set<string>();
  for (const id of pointIds) {
    if (typeof id !== 'string' || id.length === 0) fail(`sinkPoints.pointIds[] 须为非空串：${JSON.stringify(id)}`);
    if (sunk.has(id)) fail(`sinkPoints.pointIds 含重复：${JSON.stringify(id)}`);
    if (!store.points.some((point) => point.id === id)) fail(`sinkPoints 未知点 id：${JSON.stringify(id)}`);
    sunk.add(id);
  }

  let strippedBindingCount = 0;
  const points: MemoryPoint[] = [];
  for (const point of store.points) {
    if (sunk.has(point.id)) continue;
    const keptBindings: MemoryBinding[] = [];
    for (const binding of point.bindings) {
      if ('pointId' in binding && sunk.has(binding.pointId)) {
        strippedBindingCount += 1;
        continue;
      }
      keptBindings.push(binding);
    }
    points.push(
      keptBindings.length === point.bindings.length
        ? point
        : makeMemoryPoint({ ...point, bindings: keptBindings }),
    );
  }
  const next: Store = Object.freeze({
    details: store.details,
    senseGroups: store.senseGroups,
    points: Object.freeze(points),
    scenes: store.scenes,
    // 〔H172·tp〕话题是 Store 的第五个集合：非规范构造点必须原样带回（否则静默抹掉话题）。
    topics: store.topics,
  });
  assertStore(next);
  assertLayerBindings(next);

  const keptUpperPoints = next.points
    .filter((point) => point.level !== 'sense')
    .map((point) => Object.freeze({ id: point.id, level: point.level, bindingCount: point.bindings.length }));
  return Object.freeze({
    store: next,
    sunkPointIds: Object.freeze([...sunk]),
    strippedBindingCount,
    keptUpperPoints: Object.freeze(keptUpperPoints),
  });
}

/** 一层「该沉谁」的清单（**只落端点**，见文件头 `团队构造`第 8 条）。 */
export interface LayerSinkPlan {
  readonly level: MemoryLevel;
  /** 本层**命中为零**（从未点亮：`hitCount === 0` 且 `lastLitAt === null`）的点 id。 */
  readonly neverLitPointIds: readonly string[];
  /** 本层其余点的 id（判据不成立 ⇒ 不沉）。 */
  readonly keptPointIds: readonly string[];
  /** 判据名（外部仪器据此对账）。 */
  readonly criterion: string;
}

/**
 * **本层的淘汰端点**：只看**本层命中**（不看他层、不连带）——`hitCount === 0 && lastLitAt === null` ⇒ 从未点亮 ⇒ 该沉。
 *
 * **缺口申报**：§七.6 的「**长期**不被点亮」在仓里**没有**依据（无日界数门槛、无次数门槛）⇒
 * 本件**不自定年限**，只给端点。亮过一次但很久没亮的**不判**（留给所有者给「长期」的口径）。
 */
export function planLayerSink(store: Store, level: MemoryLevel): LayerSinkPlan {
  assertStore(store);
  if (!LAYER_LEVELS.includes(level)) fail(`planLayerSink.level 须为 sense/sentence/concept：${JSON.stringify(level)}`);
  const neverLitPointIds: string[] = [];
  const keptPointIds: string[] = [];
  for (const point of store.points) {
    if (point.level !== level) continue;
    if (point.hitCount === 0 && point.lastLitAt === null) neverLitPointIds.push(point.id);
    else keptPointIds.push(point.id);
  }
  return Object.freeze({
    level,
    neverLitPointIds: Object.freeze(neverLitPointIds),
    keptPointIds: Object.freeze(keptPointIds),
    criterion: 'hitCount===0 && lastLitAt===null（本层命中为零这个端点；「长期」无依据 ⇒ 不自定）',
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// 注意力：逐层、按需（未被触发的层不分配）
// ─────────────────────────────────────────────────────────────────────────────

/** 窗口里的一条：哪个点、强度多少、在本层占多大份额。 */
export interface LayerWindowEntry {
  readonly pointId: string;
  readonly level: MemoryLevel;
  /** 强度＝`hitCount ÷ seenCount`（`seenCount === 0` ⇒ 按 `0` 计，见 `strengthOf`）。 */
  readonly strength: number;
  /** 层内份额＝强度 ÷ 本层强度之和（Σ＝1；本层强度全 0 ⇒ 按条数均分）。 */
  readonly share: number;
  readonly lastLitAt: number | null;
}

/** 一层的窗口。 */
export interface LayerWindow {
  readonly level: MemoryLevel;
  /** **这一层这次有没有被触发**；`false` ⇒ 窗口不分配（`windowShare=0`、`entries=[]`）。 */
  readonly triggered: boolean;
  /** 触发来源：`clue-lit`＝本层有点被点亮；`drill-down`＝从上一层下钻下来；未触发 ⇒ `null`。 */
  readonly triggeredBy: 'clue-lit' | 'drill-down' | null;
  /** 本层分到的注意力份额（被触发的层之间**Σ＝1**；未触发 ⇒ **0**）。 */
  readonly windowShare: number;
  /** 层内的点（按份额降序 → `lastLitAt` 降序 → id 码位升序；未触发 ⇒ 空数组）。 */
  readonly entries: readonly LayerWindowEntry[];
}

/** 一次按层分配的输入。 */
export interface LayerWindowRequest {
  /** 这一次**被点亮**的点 id（顺序无关；不在 `Store` 里的 id 忽略——不猜、不报错）。 */
  readonly litPointIds: readonly string[];
  /** **下钻起点**：该层被触发时，开它**下一层**的窗口（§六「要下钻 ⇒ 进整句层」）；`null`／缺省 ⇒ 不下钻。 */
  readonly drillDownFrom?: MemoryLevel | null;
}

/** 强度：`hitCount ÷ seenCount`；`seenCount === 0` ⇒ `0`（比例未定，不发明值，但份额要给一个可加的数）。 */
function strengthOf(point: MemoryPoint): number {
  const strength = pointStrength(point);
  return strength === null ? 0 : strength;
}

/** 份额的排序：份额降序 → `lastLitAt` 降序（`null` 排最后）→ id 码位升序（全序，可复现）。 */
function compareEntries(left: LayerWindowEntry, right: LayerWindowEntry): number {
  if (left.share !== right.share) return right.share - left.share;
  if (left.lastLitAt !== right.lastLitAt) {
    if (left.lastLitAt === null) return 1;
    if (right.lastLitAt === null) return -1;
    return right.lastLitAt - left.lastLitAt;
  }
  return codeSort(left.pointId, right.pointId);
}

/** 把一批点按强度摊成层内份额（Σ＝1；强度全 0 ⇒ 按条数均分）。 */
function entriesOf(points: readonly MemoryPoint[]): readonly LayerWindowEntry[] {
  const total = points.reduce((sum, point) => sum + strengthOf(point), 0);
  const entries = points.map((point) =>
    Object.freeze({
      pointId: point.id,
      level: point.level,
      strength: strengthOf(point),
      share: total === 0 ? 1 / points.length : strengthOf(point) / total,
      lastLitAt: point.lastLitAt,
    }),
  );
  entries.sort(compareEntries);
  return Object.freeze(entries);
}

/**
 * **注意力逐层、按需分配**（§六）：
 * - 一层的「触发」＝**本层有点被点亮**（`clue-lit`），或被上一层**下钻**到（`drill-down`）；
 * - **未被触发的层不分配**：`triggered=false`、`windowShare=0`、`entries=[]`（懒分配，不是「分到 0 份额」的巧合）；
 * - **被触发的层之间**：`windowShare`＝本层强度之和 ÷ 各触发层强度之和（总注意力＝**1**；全为 0 ⇒ 按层数均分）；
 * - **层内**：份额＝该点强度 ÷ 本层强度之和（Σ＝1）；
 * - 下钻：`drillDownFrom = L` 且 L 被触发 ⇒ 开 `LAYER_DOWN[L]` 的窗口，条目＝**L 层被点亮的点所绑的下一层点**；
 *   该层自己也有点被点亮时，以自己被点亮的那批为准（`clue-lit` 优先，不合并两批）。
 */
export function layerWindows(store: Store, request: LayerWindowRequest): readonly LayerWindow[] {
  assertStore(store);
  if (typeof request !== 'object' || request === null) fail('layerWindows.request 须为对象');
  if (!Array.isArray(request.litPointIds)) fail(`layerWindows.litPointIds 须为数组：${JSON.stringify(request.litPointIds)}`);
  const litSet = new Set<string>();
  for (const id of request.litPointIds) {
    if (typeof id !== 'string' || id.length === 0) fail(`layerWindows.litPointIds[] 须为非空串：${JSON.stringify(id)}`);
    if (litSet.has(id)) fail(`layerWindows.litPointIds 含重复：${JSON.stringify(id)}`);
    litSet.add(id);
  }
  const drillDownFrom = request.drillDownFrom === undefined ? null : request.drillDownFrom;
  if (drillDownFrom !== null && !LAYER_LEVELS.includes(drillDownFrom)) {
    fail(`layerWindows.drillDownFrom 须为 sense/sentence/concept/null：${JSON.stringify(drillDownFrom)}`);
  }

  const byLevel = new Map<MemoryLevel, readonly MemoryPoint[]>();
  for (const level of LAYER_LEVELS) byLevel.set(level, store.points.filter((point) => point.level === level));

  const pointedLit = (level: MemoryLevel): readonly MemoryPoint[] =>
    (byLevel.get(level) ?? []).filter((point) => litSet.has(point.id));

  const triggeredBy = new Map<MemoryLevel, 'clue-lit' | 'drill-down'>();
  const selected = new Map<MemoryLevel, readonly MemoryPoint[]>();
  for (const level of LAYER_LEVELS) {
    const lit = pointedLit(level);
    if (lit.length > 0) {
      triggeredBy.set(level, 'clue-lit');
      selected.set(level, lit);
    }
  }

  if (drillDownFrom !== null && triggeredBy.get(drillDownFrom) === 'clue-lit') {
    const lower = LAYER_DOWN[drillDownFrom];
    if (lower !== null && !triggeredBy.has(lower)) {
      const supporters = new Set<string>();
      for (const point of selected.get(drillDownFrom) ?? []) {
        for (const binding of point.bindings) {
          if ('pointId' in binding) supporters.add(binding.pointId);
        }
      }
      const lowerPoints = (byLevel.get(lower) ?? []).filter((point) => supporters.has(point.id));
      if (lowerPoints.length > 0) {
        triggeredBy.set(lower, 'drill-down');
        selected.set(lower, lowerPoints);
      }
    }
  }

  const layerStrength = new Map<MemoryLevel, number>();
  for (const [level, points] of selected) {
    layerStrength.set(level, points.reduce((sum, point) => sum + strengthOf(point), 0));
  }
  const totalStrength = [...layerStrength.values()].reduce((sum, value) => sum + value, 0);
  const triggeredCount = selected.size;

  const windows: LayerWindow[] = [];
  for (const level of LAYER_ORDER) {
    const trigger = triggeredBy.get(level) ?? null;
    if (trigger === null) {
      windows.push(
        Object.freeze({
          level,
          triggered: false,
          triggeredBy: null,
          windowShare: 0,
          entries: Object.freeze([] as LayerWindowEntry[]),
        }),
      );
      continue;
    }
    const points = selected.get(level) ?? [];
    const strength = layerStrength.get(level) ?? 0;
    windows.push(
      Object.freeze({
        level,
        triggered: true,
        triggeredBy: trigger,
        windowShare: totalStrength === 0 ? 1 / triggeredCount : strength / totalStrength,
        entries: entriesOf(points),
      }),
    );
  }
  return Object.freeze(windows);
}

// ─────────────────────────────────────────────────────────────────────────────
// 订正 P2（H13，2026-10-27）：整句层点从**同一句里共现的两个意群层点**长出
// ─────────────────────────────────────────────────────────────────────────────

/**
 * 订正 P2〔本段之前的所有条文一字未删，冲突处以本段为准〕
 *
 * **症状**：20 轮真跑里三层点数恒为 `sense=55..65／sentence=0／concept=0`——整句层、概念层**一个点都没长出来**。
 * 真因（`growLayers` 头注自己写明的缺口）：它的判据要**观测序列**（每轮「谁被点亮」的历史），
 * 而 `Store` 只存 `lastLitAt`（每点一个时刻）、不存历史 ⇒ 产品链上**没有任何调用方**能交出一份真实的观测序列，
 * 于是 `growLayers` 在产品路径上从来没被调用过。
 *
 * **本段给的是「同情景也升整句层」那支（批任务 P2 简报原文允许）**，判据全部落在库里已有的事实上：
 * - **共现的证据**＝`lastLitAt` **相同且非 `null`**：写入侧每一轮只用一个 `now`（`turn-write.ts` 的 `now`），
 *   同一轮被碰到的点因此共享同一个 `lastLitAt` ⇒「同一时刻亮过」＝同一轮共现。**判据是相等，不是阈值**。
 * - **同情景的证据**＝两个点**绑同一句原文**（`{detailId}` 相同）：同一句必然落在同一朵云／同一情景里
 *   （§四「情景只做一件事：把细节吸成一朵云」），故不必再查 `Store.scenes`；这也让**共现**与**同情景**
 *   两条合一为「同一句里被同时点亮」。
 * - 长出的点（§十二-1／§十二-2 的既有装配口径，不新造）：
 *   `text`＝成员原文按出现序拼接（`mergeTextInAppearanceOrder`）、`touchpoints`＝成员触点并集（`unionTouchpoints`）、
 *   `bindings`＝逐个成员 `{pointId}`（只绑下一层，`assertLayerBindings` 落盘前自证）、
 *   `id`＝`layerPointIdOf('sentence', 成员)`（同一对成员永远同一 id ⇒ 幂等）、
 *   `hitCount`＝`1`／`seenCount`＝`1`（**这一次**共现是唯一的观测事实；不发明历史次数）、
 *   `lastLitAt`＝`now`（就是它们一起亮的那一刻）。
 * - **幂等**：同一对成员已有整句点（`findSameSupport`／id 已存在）⇒ 不重复长，读数记 `exists`。
 * - **不碰下层**：只读意群层点，不改它们的任何字段（`growPoints` 的强化走它自己那份判据）。
 *
 * **本段没有做的（如实申报）**：概念层**仍然不从此处长出**——概念层的既有判据还要求「触点相通 ＋ 跨情景」，
 * 而整句点的 `lastLitAt` 在产品写口里**不会随读口更新**（写口只强化意群层点，见 `point.ts` 的层过滤），
 * 故概念层在产品链上仍是 0（属未决，交所有者／下一批，不在本段偷偷放宽第二层判据）。
 */
// ─────────────────────────────────────────────────────────────────────────────
// 订正 H168（2026-11-10）：**整句层＝事件点**（本段旧实现已退役，不是删除记录）
// ─────────────────────────────────────────────────────────────────────────────
/**
 * 〔H168〕上面「整句层＝同一句里同时被点亮的两个意群点两两配对、文本按出现序拼接」这一整套
 * （`SAME_SCENE_GROW_REASONS`／`SENTENCE_MERGE_WHYS`／`SameSceneGrow*`／`sameSceneSentenceHostOf`／
 * `coveringSentenceHostOf`／`absorbSentencePoint`／`growSameSceneSentences`）**已从本文件移除**，
 * 因为拼接出来的整句点正是「连续 N 句：一／说／…」文本的来源（`merge.ts:MERGE_TEXT_HEADER_RE` 那一支）。
 *
 * 现在的整句层由 **`./event-points.ts`** 长出：`growSceneEvents` —— 一朵云内按冻结规则连边、
 * 按「起（问／承诺）→ 承（回应／执行）→ 合（认同／落空／兑现）」切事件、按模板成句、每云 ≤5 个。
 * 它仍然只写 `level='sentence'` 的点、仍然只绑意群层点，故 `assertLayerBindings`／`sinkPoints`／
 * `assertLayerBindings` 这三把尺一个都不变；`retireContributionlessPoints` 照旧对事件点生效。
 *
 * 追溯：退役前的行为单测 `app/scripts/h161-sentence-merge-check.mjs` 的 8 条不回归点，对应关系见
 * `app/reports/h168-event-points.md` §3（旧判据「并入优先」不再适用，行为由 `h168-event-points-check.mjs` 接管）。
 */

// ─────────────────────────────────────────────────────────────────────────────
// 订正 H31·E3（所有者裁定）：建点节流——「够用就不加」＋「无边际贡献淘汰」
// ─────────────────────────────────────────────────────────────────────────────
/**
 * ## 订正 H31·E3〔上文一字未删；冲突处以本段为准〕
 *
 * **口径＝所有者裁定（原话）**「点:细节比必须 < 0.5（上一轮 4.43，严重发散）」；手段（简报原文）
 * 「同一情景内，若新意群与本情景任一已有点有**任意触点交集**（**不是全库比较**），即**并入不新建**；
 * 同时启用『**无边际贡献淘汰**』（挂了 0 条可读细节的点直接沉）」；**不许人为上限**。
 *
 * ### ① 整句层的「够用就不加」＝并入既有整句点（不新建）
 * 症状：整句点由「同一句里同时被点亮的意群点**两两配对**」长出，一对一个新点 ⇒ **随每句命中的意群点数平方增长**。
 * 本段在**建点那一刻**加一道门（不是事后删）：配对得到的**候选整句点**先拿去碰**本情景已有的整句点**——
 * 触点**有任意交集**（判据委托 T3 `touchpointsIntersect`，与 `point.ts` G1「触点交集」同一把尺）⇒
 * **并入**那一个（触点并集、绑定并集、文本按成员出现序重拼），**不新建**；没有交集 ⇒ 才按原样新建。
 * - **同情景的判据**：`prune.ts:scenesOfPoint`（点绑的句在哪几朵云里）与**本句所在的云**相交即同情景；
 *   交不出 ⇒ 不并入（保守侧）。**不做全库比较**（跨云/跨情景不并，交概念层长关联点）。
 * - **并入取哪一个**：`Store.points` 出现序的第一个（序，不用分数）；**不是**按强度挑。
 * - **并入不是点亮**：`hitCount`／`seenCount`／`lastLitAt` 一个字段都不动（与 `point.ts` 建点节流③ 同口径）。
 * - 新结局名 `merged-into-existing`（**追加**进 `SAME_SCENE_GROW_REASONS`，旧三项一字未动）。
 *
 * ### ② 无边际贡献淘汰＝挂了 0 条可读细节的点直接沉
 * - **可读细节**判据：该句的意群里有**至少一个**没烂透——三态问 `erode.ts:erosionStateByReadable`
 *   （`readable = 1 − SenseGroup.f`，`f` 是 `erode-settle` 在日界写回的侵蚀比例；**与 `prune.ts` 的「读不出」同一入口**）。
 * - **贡献**＝该点经 `{pointId}` 传递后绑到的句里**有可读细节**（`prune.ts:boundDetailIds` 同一把尺，悬空绑定不猜）。
 *   没有 ⇒ 沉（从 `points` 移除）。~~**收窄处**：被上层点绑着的点**不沉**（否则上层 `{pointId}` 悬空 ⇒ 层约束被破坏）；~~
 *   ~~这与设计件「下层少了，上层只是少一个支撑，不会垮」不同向，**如实申报**（见报告未决节）。~~
 *   〔**订正 ②b 已废止本收窄**：现在是**真沉**——`sinkPoints` 摘掉上层指向它的 `{pointId}` 绑定，上层只少一个支撑、不删点。
 *   废止理由与实测见下一节「②b 订正」。〕
 * - **判据里没有阈值、没有时长、没有上限**：只有「有没有可读细节」这个布尔事实与出现序（迭代到不动点）。
 * - **不动产**：被沉的点上绑的句（`details`／`senseGroups`）一个都不删——淘汰只动 `points`（删除／归档属 `prune.ts`）。
 *
 * ### ②b 订正（同一批内，见下「订正 ②b」）：沉点改为**真沉**（`sinkPoints` 摘掉上层指向它的绑定）
 *
 * 旧写法留了「被上层点绑着的点**不沉**」这道收窄。实测（`_tmp/h31t/e3-throttle.mjs` 的见证树）：
 * 85% 的意群层点都被整句点托着 ⇒ 这道收窄让「无边际贡献淘汰」**恒不触发**（等于只落结构没启用）。
 * 所有者裁定原文是「挂了 0 条可读细节的点**直接沉**」，故按 `sinkPoints` 的既有口径改：
 * 沉点 + 摘掉上层 `{pointId}` 绑定（＝上层少一个支撑，上层**不删**；层约束由 `assertLayerBindings` 自证）。
 * 迭代到不动点：支撑被摘空的整句点自己也可能变成「无贡献」⇒ 同一轮内继续沉。
 *
 * ### ③ 与旧条文的关系
 * ①只**加一道门**，不删旧判据（`exists`／`too-few-co-lit` 两条照旧先判）；②是**新启用的**淘汰（旧件未接）。
 * 两处都**不自证**「无损失」，读数见 `app/reports/h31-throttle.md`（覆盖不变式由外部仪器另测）。
 */

// ─────────────────────────────────────────────────────────────────────────────
// 订正 H161：整句层「并入优先」——最少记忆点覆盖最多细节
// ─────────────────────────────────────────────────────────────────────────────
/**
 * ## 订正 H161〔上文一字未删；冲突处以本段为准〕
 *
 * 症状（H160 诊断，`app/reports/h160-layer-diag.md`）：整句层 472 点 / 意群层 489 点 ≈ 1:1
 * ⇒ 几乎每句都新建、没并过。根因是旧判据要求「同层 ＋ 同情景 ＋ 触点交集」三件同时成立
 * （`sameSceneSentenceHostOf`），跨情景的对永远走新建。
 *
 * **判据（本段口径，判据序先到先判）**：
 * ① **结构覆盖**（新增）：候选对 `(left,right)` 的两个意群层点里，**已有整句层点覆盖其中任一** ⇒
 *    **并入**该点、扩其绑定，不新建。覆盖＝二者任一：
 *    〔成员〕该点的成员集（`bindings` 的 `{pointId}` 支）含 `left` 或 `right`；
 *    〔共享细节〕该点传递绑到的句与这一员绑的句有交集。
 *    **不限情景**。
 *    〔本段**废止** H31·E3 ①「同情景内／不做全库比较／跨情景不并」这条限制（上一节「同情景的判据」一段）：
 *    它使 `_tmp/h159` 那批 472/489 ≈ 1:1 的比值收敛不了。概念层 G2 判据不动。〕
 *    〔**不收「触点相交」**：实测把它放进①（`_tmp/h161/diag200c`／`after600`）会把 79–213 个意群点
 *    坍成 **5** 个整句枢纽（成员中位 41–168、单点覆盖 56–80% 细节）＝为压点数硬并，与第③条冲突。
 *    触点相交仍走②（同情景），行为不减。〕
 * ② **同情景＋触点交集**（旧判据保留为**次选**）：①未命中时照旧判，命中则并入（行为不减）。
 * ③ ①、②都不命中 ⇒ 新建。**新建的正当性**：两者都无宿主、不同情景、无共享支撑——**不许为压点数硬并**。
 * - **并入取哪一个**：命中者中取**成员数最少**者（同数取覆盖细节数最少者，再同取 `Store.points` 出现序
 *   在前者；**序，不用分数**）。
 *   理由＝防枢纽坍缩（成员最多的那个会把全场吞成一个枢纽）；**不引入任何数值上限**（见上节 1307 行裁定）。
 * - **判据里没有阈值、没有时长、没有上限**：只有「成员集含不含这对里的一员」这个布尔事实与出现序。
 * - **留痕**：结局名不新增（仍是 `merged-into-existing`），决策记录**追加** `why`
 *   （`member-covered`／`scene-touch`）与 `hostMemberCount`（并入后该宿主的成员数），
 *   供外部仪器数「哪条判据生效了几次」。
 * - **不碰退役**：`retireContributionlessPoints` 一字未动（H160 已证「退役对单支撑点无效」属另一问题，本段不碰）。
 * - **不自证**：本段不声明「无损失／等价」，读数见 `app/reports/h161-sentence-merge.md`（由外部复核）。
 */

/** 一次「并入既有整句点」的读数（外部仪器可复算：幸存者 ＋ 这一对成员）。 */
export interface SentenceMergeDecision {
  readonly level: 'sentence';
  readonly survivorPointId: string;
  readonly memberPointIds: readonly string[];
  readonly detailId: string;
}

/** 一个被「无边际贡献淘汰」沉掉的点（读数：它传递后绑到的句，全是不可读／没有）。 */
export interface ContributionRetireDecision {
  readonly pointId: string;
  readonly level: MemoryLevel;
  readonly boundDetailIds: readonly string[];
}

/** 淘汰结果：**新 `Store` ＋ 被沉的点的读数**（原 `Store` 不动）。 */
export interface ContributionRetireResult {
  readonly store: Store;
  readonly retired: readonly ContributionRetireDecision[];
  /** 判据用的可读细节集（读数；外部仪器可用同一批 `SenseGroup.f` 复算）。 */
  readonly readableDetailIds: readonly string[];
}

/** 一句是不是**可读**（至少一个意群没烂透）——三态问 `erode.ts`，本件不另写判据。 */
function detailReadableOf(store: Store, detailId: string): boolean {
  return store.senseGroups.some(
    (group) => group.sentenceId === detailId && erosionStateByReadable(group.text, 1 - group.f) !== 'unreadable',
  );
}

/** 本句所在的云 id（`Store.scenes` 里含这句的那些）。 */
function sceneIdsOfDetail(store: Store, detailId: string): readonly string[] {
  return store.scenes.filter((scene) => scene.detailIds.includes(detailId)).map((scene) => scene.id);
}

/**
 * **无边际贡献淘汰**（订正 H31·E3 第②条）：绑着 0 条可读细节的点直接沉（见上面「订正 ②b」）。
 * 迭代到不动点：沉掉的点会把上层指向它的 `{pointId}` 绑定一并摘掉（`sinkPoints` 口径），
 * 支撑被摘空的整句／概念点若自身也无贡献 ⇒ 同一轮内继续沉；上层点本身**不连带删**。
 */
export function retireContributionlessPoints(store: Store): ContributionRetireResult {
  assertStore(store);
  const readableDetailIds = store.details
    .map((detail) => detail.id)
    .filter((detailId) => detailReadableOf(store, detailId));
  const readable = new Set(readableDetailIds);
  const retired: ContributionRetireDecision[] = [];
  let next = store;
  for (;;) {
    const doomed: ContributionRetireDecision[] = [];
    for (const point of next.points) {
      const bound = boundDetailIds(next, point.id);
      if (bound.some((detailId) => readable.has(detailId))) continue;
      doomed.push(Object.freeze({ pointId: point.id, level: point.level, boundDetailIds: Object.freeze([...bound]) }));
    }
    if (doomed.length === 0) break;
    const sunk = sinkPoints(
      next,
      doomed.map((decision) => decision.pointId),
    );
    retired.push(...doomed);
    next = sunk.store;
  }
  assertLayerBindings(next);
  return Object.freeze({
    store: next,
    retired: Object.freeze(retired),
    readableDetailIds: Object.freeze(readableDetailIds),
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// 订正 G2（H15，2026-10-27）：跨情景关联 ⇒ 概念层长出关联点（不合并下层）
// 口径与团队构造见文件头「订正 G2」节；本段只落判据，不自证结论
// ─────────────────────────────────────────────────────────────────────────────

/** 一对跨情景整句点的处置结论（**每一对过关的都有一条**，不静默；过关前的两档只计数，见 `ConceptLinkSkipped`）。 */
export const CONCEPT_LINK_REASONS = Object.freeze(['created', 'exists', 'bound-to-existing'] as const);
export type ConceptLinkReason = (typeof CONCEPT_LINK_REASONS)[number];

/** 逐对读数（外部仪器可用同一批点独立复算：情景／相通／共用细节全是字面事实）。 */
export interface ConceptLinkDecision {
  /** 参与的那一对**整句层**点（顺序＝`Store.points` 出现序）。 */
  readonly memberPointIds: readonly string[];
  readonly created: boolean;
  readonly reason: ConceptLinkReason;
  /** 承载这一对的概念点 id（`created`／`bound-to-existing` 时是库里真有的那个；`exists` 时＝已承载者）。 */
  readonly pointId: string;
  /** 情景读数（`crossScene === true` 才可能走到这里）。 */
  readonly scene: SceneEvidence;
  /** 关联判据：触点**有字面交集**（G2 口径，`touchpointsIntersect`）或共用细节，任一成立。 */
  readonly touchLinked: boolean;
  /** 旧尺读数（整条说法互为子串，`touchpointLinked`）：只作对账用，不参与本函数的判据。 */
  readonly strictTouchpointLinked: boolean;
  /** 两者共用的句 id（经各自绑定的意群点取；空数组＝不共用细节）。 */
  readonly sharedDetailIds: readonly string[];
}

/** 过关前/已承载的三档（只计数，不逐对留痕：量级是「整句点数的平方」，逐条留痕会淹掉读数）。 */
export interface ConceptLinkSkipped {
  readonly pairCount: number;
  readonly notCrossScene: number;
  readonly noLink: number;
  /**
   * **已被同一个概念点承载**的对数（两个成员都在同一个概念点的支撑集里）——按「够用就不加」直接跳过，
   * 连关联判据都不必再过一遍（`团队构造`第 15 条：这是加速路径，不是第二套判据：它在判据**之前**只判「已经承载」这件事实）。
   */
  readonly alreadyCovered: number;
  /** 通过「跨情景 ＋ 关联」两道、且不是「已承载」的对数（＝`decisions.length`）。 */
  readonly linkedPairs: number;
}

/** 长关联点的输入（`now`＝本轮时刻，由调用方给；本件不读时钟）。 */
export interface ConceptLinkRequest {
  readonly now: number;
  /** 层点 id 前缀（缺省 `DEFAULT_LAYER_ID_PREFIX`）。 */
  readonly idPrefix?: string;
}

/** 长关联点的结果：**新 `Store` ＋ 新长出的点 ＋ 逐对读数**（原 `Store` 不动）。 */
export interface ConceptLinkResult {
  readonly store: Store;
  readonly created: readonly MemoryPoint[];
  readonly decisions: readonly ConceptLinkDecision[];
  readonly skipped: ConceptLinkSkipped;
}

/** 一个点经 `{pointId}` 传递后绑到的**句 id**（只走 `{detailId}` 那支；顺序＝首次出现序，去重）。 */
function detailIdsOf(byId: ReadonlyMap<string, MemoryPoint>, point: MemoryPoint): readonly string[] {
  const out: string[] = [];
  const walk = (current: MemoryPoint): void => {
    for (const binding of current.bindings) {
      if (!('pointId' in binding)) {
        if (!out.includes(binding.detailId)) out.push(binding.detailId);
        continue;
      }
      const target = byId.get(binding.pointId);
      if (target === undefined) fail(`detailIdsOf 绑定引用悬空：${current.id} → ${binding.pointId}`); // 悬空不猜
      walk(target); // 层约束（只绑下一层）已由 assertLayerBindings 保证无环
    }
  };
  walk(point);
  return out;
}

/** 一个点的成员 id（只取 `{pointId}` 那支）。 */
function memberIdsOf(point: MemoryPoint): readonly string[] {
  const ids: string[] = [];
  for (const binding of point.bindings) {
    if ('pointId' in binding && !ids.includes(binding.pointId)) ids.push(binding.pointId);
  }
  return ids;
}

/**
 * 既有概念点里**能钩住这对成员**的那个（`团队构造`第 12 条）：每个成员要么**已是它的成员**、
 * 要么与它**触点相通**；多个候选取「已共享成员数多者」，同数取出现序在前者。无 ⇒ `undefined`。
 */
function hostConceptOf(
  memberPointIds: readonly string[],
  conceptMembers: ReadonlyMap<string, Set<string>>,
  byId: ReadonlyMap<string, MemoryPoint>,
): MemoryPoint | undefined {
  let best: MemoryPoint | undefined;
  let bestShared = -1;
  for (const [conceptId, members] of conceptMembers) {
    const concept = byId.get(conceptId);
    if (concept === undefined) fail(`hostConceptOf 概念点不在库里：${conceptId}`); // 不猜
    let shared = 0;
    let hooksAll = true;
    for (const memberId of memberPointIds) {
      if (members.has(memberId)) {
        shared += 1;
        continue;
      }
      const member = byId.get(memberId);
      if (member === undefined) {
        hooksAll = false;
        break;
      }
      if (!touchpointsIntersect(concept, member)) {
        hooksAll = false;
        break;
      }
    }
    if (!hooksAll) continue;
    if (shared > bestShared) {
      best = concept;
      bestShared = shared;
    }
  }
  return best;
}

/**
 * **绑上**（`团队构造`第 13 条）：只并入 `bindings`、按 §十二-2 重算 `text`（成员原文按出现序拼接）；
 * `hitCount`／`seenCount`／`lastLitAt` 一个数都不动（无依据 ⇒ 不自定），触点集由继承补抄。
 */
function bindMembersToConcept(store: Store, concept: MemoryPoint, memberPointIds: readonly string[]): MemoryPoint {
  const members: string[] = [...memberIdsOf(concept)];
  let changed = false;
  for (const id of memberPointIds) {
    if (members.includes(id)) continue;
    members.push(id);
    changed = true;
  }
  if (!changed) return concept;
  const bindings: readonly MemoryBinding[] = members.map((id) => Object.freeze({ pointId: id }));
  return makeMemoryPoint({ ...concept, text: mergeTextInAppearanceOrder(store, members), bindings });
}

/**
 * **跨情景关联 ⇒ 概念层长出关联点**（订正 G2 的唯一实现；纯函数，原 `Store` 不动）。
 *
 * 判据序（先到先判，逐对**整句层**点）：① 跨情景；② **已被同一个概念点承载** ⇒ 只计数（`alreadyCovered`）；
 * ③ 触点相通 **或** 共用细节（否则 `noLink`）；④ 同层已有点支撑集完全相同／派生 id 已在库 ⇒ `exists`；
 * ⑤ 既有概念点能钩住这一对 ⇒ `bound-to-existing`（只绑不建）；⑥ 否则 ⇒ `created`。
 *
 * - **不合并下层**：只读意群层／整句层的点，一个字段都不改；概念点只绑整句层（`assertLayerBindings` 落盘前自证）；
 * - **幂等**：同一对成员不重复长（已承载／支撑集相同／派生 id 已在库 ⇒ 不新建；能钩住 ⇒ 绑上后再跑一次 `changed=false`）；
 * - **不取时钟、不取随机、不设阈值**：唯一的数是计数（`skipped` 四档）与 `now`（调用方给）；
 * - **判据不复制**：跨情景的结论仍由 `sceneEvidence` 交读数（每个要出结论的对都真跑一次）；本件只用**预先算好的情景集**
 *   做「显然不跨情景」的快速筛，两者不一致即**抛**（不静默、不将就）。
 */
export function growCrossSceneConcepts(store: Store, request: ConceptLinkRequest): ConceptLinkResult {
  assertStore(store);
  if (typeof request !== 'object' || request === null) fail('growCrossSceneConcepts.request 须为对象');
  if (typeof request.now !== 'number' || !Number.isFinite(request.now)) {
    fail(`growCrossSceneConcepts.now 须为有限数：${JSON.stringify(request.now)}`);
  }
  const idPrefix = request.idPrefix === undefined ? DEFAULT_LAYER_ID_PREFIX : request.idPrefix;
  if (typeof idPrefix !== 'string' || idPrefix.length === 0) {
    fail(`growCrossSceneConcepts.idPrefix 须为非空串：${JSON.stringify(idPrefix)}`);
  }

  /** C2：先补齐继承（幂等）——「触点相通」判据看的是继承后的触点集，不是产生它的那几句。 */
  let next = inheritLayerTouchpoints(store).store;

  const decisions: ConceptLinkDecision[] = [];
  const createdIds: string[] = [];
  let pairCount = 0;
  let notCrossScene = 0;
  let noLink = 0;
  let alreadyCovered = 0;
  let linkedPairs = 0;

  // ── 本次调用内只建一次的索引（不跨调用缓存：同一输入必得同一输出）──────────────────
  const byId = new Map<string, MemoryPoint>();
  for (const point of next.points) byId.set(point.id, point);
  const pointIds = new Set<string>(byId.keys());
  /** 点的句 id 集（经 `{pointId}` 传递）——「共用细节」的读数 */
  const detailIdList = new Map<string, readonly string[]>();
  const detailSets = new Map<string, Set<string>>();
  for (const point of next.points) {
    const ids = detailIdsOf(byId, point);
    detailIdList.set(point.id, ids);
    detailSets.set(point.id, new Set(ids));
  }
  /** 整句点的情景集（`prune.scenesOfPoint` 同一把尺；候选对只在整句层） */
  const sceneIds = new Map<string, readonly string[]>();
  for (const point of next.points) {
    if (point.level === 'sentence') sceneIds.set(point.id, scenesOfPoint(next, point.id));
  }
  /** 概念点：支撑集（相同 ⇒ `exists`）与成员反查（⇒「已被同一个概念点承载」） */
  const conceptBySupport = new Map<string, string>();
  const conceptMembers = new Map<string, Set<string>>();
  const memberToConcepts = new Map<string, Set<string>>();
  const registerConcept = (conceptId: string, members: readonly string[]): void => {
    conceptMembers.set(conceptId, new Set(members));
    conceptBySupport.set([...members].sort(codeSort).join('+'), conceptId);
    for (const memberId of members) {
      const bucket = memberToConcepts.get(memberId);
      if (bucket === undefined) memberToConcepts.set(memberId, new Set([conceptId]));
      else bucket.add(conceptId);
    }
  };
  for (const point of next.points) {
    if (point.level === 'concept') registerConcept(point.id, memberIdsOf(point));
  }

  const sentences = next.points.filter((point) => point.level === 'sentence');
  for (let i = 0; i < sentences.length; i += 1) {
    for (let j = i + 1; j < sentences.length; j += 1) {
      pairCount += 1;
      const left = sentences[i] as MemoryPoint;
      const right = sentences[j] as MemoryPoint;
      const memberPointIds: readonly string[] = [left.id, right.id];

      // ① 跨情景的快速筛（与 `sceneEvidence().crossScene` 同一谓词；出结论时仍由它交读数）
      const aScenes = sceneIds.get(left.id) ?? [];
      const bScenes = sceneIds.get(right.id) ?? [];
      const bSceneSet = new Set(bScenes);
      const sharedScene = aScenes.some((sceneId) => bSceneSet.has(sceneId));
      if (aScenes.length === 0 || bScenes.length === 0 || sharedScene) {
        notCrossScene += 1;
        continue;
      }

      // ② 已被**同一个**概念点承载 ⇒ 按「够用就不加」跳过（只计数）
      const covered = [...(memberToConcepts.get(left.id) ?? [])].some(
        (conceptId) => conceptMembers.get(conceptId)?.has(right.id) === true,
      );
      if (covered) {
        alreadyCovered += 1;
        continue;
      }

      // ③ 触点相通 或 共用细节（第 3 条；旧尺与共用细节的读数一并交出）
      const touchLinked = touchpointsIntersect(left, right);
      const leftDetails = detailSets.get(left.id) ?? new Set<string>();
      const sharedDetailIds = (detailIdList.get(right.id) ?? []).filter((id) => leftDetails.has(id));
      if (!touchLinked && sharedDetailIds.length === 0) {
        noLink += 1;
        continue;
      }
      linkedPairs += 1;
      const strictTouchpointLinked = touchpointLinked(left, right);
      const scene = sceneEvidence(next, left.id, right.id);
      if (!scene.crossScene) {
        // 快速筛与 `sceneEvidence` 不一致 ⇒ 抛（跨情景口径只许有一份，不静默将就）
        fail(`[G2] 跨情景判据不一致：${left.id} ↔ ${right.id}（快速筛＝true，sceneEvidence＝false）`);
      }

      // ④ 同层已有点支撑集完全相同／派生 id 已在库里 ⇒ 不重复长
      const pointId = layerPointIdOf('concept', memberPointIds, idPrefix);
      const sameSupportId = conceptBySupport.get([...memberPointIds].sort(codeSort).join('+'));
      if (sameSupportId !== undefined || pointIds.has(pointId)) {
        decisions.push(
          Object.freeze({
            memberPointIds,
            created: false,
            reason: 'exists' as const,
            pointId: sameSupportId === undefined ? pointId : sameSupportId,
            scene,
            touchLinked,
            strictTouchpointLinked,
            sharedDetailIds: Object.freeze(sharedDetailIds),
          }),
        );
        continue;
      }

      // ⑤ 「够用就不加」：既有概念点能钩住这一对 ⇒ 只绑上，不新建
      const host = hostConceptOf(memberPointIds, conceptMembers, byId);
      if (host !== undefined) {
        const bound = bindMembersToConcept(next, host, memberPointIds);
        if (bound !== host) {
          next = withPoints(next, next.points.map((point) => (point.id === host.id ? bound : point)));
          byId.set(host.id, bound);
          registerConcept(host.id, memberIdsOf(bound));
        }
        decisions.push(
          Object.freeze({
            memberPointIds,
            created: false,
            reason: 'bound-to-existing' as const,
            pointId: host.id,
            scene,
            touchLinked,
            strictTouchpointLinked,
            sharedDetailIds: Object.freeze(sharedDetailIds),
          }),
        );
        continue;
      }

      // ⑥ 新建（计数照 `growSameSceneSentences` 的既有取值，见团队构造第 14 条）
      const bindings: readonly MemoryBinding[] = memberPointIds.map((id) => Object.freeze({ pointId: id }));
      const point = makeMemoryPoint({
        id: pointId,
        text: mergeTextInAppearanceOrder(next, memberPointIds),
        level: 'concept',
        touchpoints: unionTouchpoints([left, right]),
        bindings,
        hitCount: 1,
        seenCount: 1,
        lastLitAt: request.now,
      });
      next = storeAddPoint(next, point);
      createdIds.push(point.id);
      byId.set(point.id, point);
      pointIds.add(point.id);
      registerConcept(point.id, memberPointIds);
      decisions.push(
        Object.freeze({
          memberPointIds,
          created: true,
          reason: 'created' as const,
          pointId,
          scene,
          touchLinked,
          strictTouchpointLinked,
          sharedDetailIds: Object.freeze(sharedDetailIds),
        }),
      );
    }
  }

  // 新绑上的成员也要把说法抄进概念点（继承幂等；只抄下层已有说法）
  next = inheritLayerTouchpoints(next).store;
  assertLayerBindings(next);
  const created: MemoryPoint[] = createdIds.map((id) => {
    const point = next.points.find((candidate) => candidate.id === id);
    if (point === undefined) fail(`growCrossSceneConcepts：刚长出的点（${id}）在结果库里找不到`);
    return point;
  });
  return Object.freeze({
    store: next,
    created: Object.freeze(created),
    decisions: Object.freeze(decisions),
    skipped: Object.freeze({ pairCount, notCrossScene, noLink, alreadyCovered, linkedPairs }),
  });
}
