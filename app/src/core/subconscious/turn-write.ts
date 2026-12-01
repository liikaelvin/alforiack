/**
 * core/subconscious/turn-write.ts —— H6·W2「写入侧最小接线」（回合末把一句话喂进新系统）
 *
 * ## 口径出处（不新造）
 * - `team/memory-v2-structure.md` §〇-1：**所有细节都收进空间**（不丢弃、不摘要）⇒ 每轮**用户句**与**她的话**
 *   各作为「一句话」入库，一句不少。
 * - §一「保存单位＝原文」⇒ 直接喂 `ingestSentence`（原文整句），本件不切、不改、不摘要。
 * - §四「情景＝引力」：情境标记（在场者／地点／活动／天光）与**中断布尔**（离线归来／休眠复苏／跨日）
 *   一律**由调用方给**，本件不读时钟、不判昼夜、不自造标记。
 * - 批任务 W2 简报：① 回合末各喂一句 ② **只写新系统、不动旧记忆系统** ③ 落盘
 *   `app/runtime/subconscious/state.json`（原子写，写失败抛）④ 按 `(text, t, speaker)` 去重。
 *
 * ## 本件只做「搬运＋去重＋落盘」
 * - 入库判据全部在 `./ingest.ts`（成云／共享标记／中断），本件**不重实现**；
 * - 「被激活／被点亮」不在本件（那是读取侧）；本件只把新入库的意群**登记**进可读度台账
 *   （`registerSenseGroup`，计数从 `0`／`0` 起算——E1 原文的起点，不是拍的数值），
 *   **不代激活**（`act=0` ⇒ 可读度 `0`；这与 E1 的「一次都没点亮过」同义，本件不改它）。
 * - **零模型／零魔数**：本件无阈值、无权重、无容量；出现的数只有「加了几个／跳了几个」这类计数。
 * - **纯装配 + 一次落盘**：不读系统时钟（`now` 由调用方给）、不取随机、不调模型。
 *
 * ## 团队构造·可调（设计件未给，本件显式标注）
 * 1. **句子 id**：`Detail.id` 必须在本库内唯一，而简报只给了去重键 `(text, t, speaker)`（不是 id）。
 *    ⇒ 取 `${speaker}@${t}`；同一说话人在同一时刻还要再说一句（不同文本）时追加 `#2`、`#3`…
 *    （计数器，不是阈值）。id 不参与判据，只作身份；去重仍按简报的三元组。
 * 2. **中断布尔的分配**：一轮里第一句吃调用方给的那一个布尔（离线归来／休眠复苏／跨日）；
 *    **同轮后续句子（她的话）取 `false`**——她的话是对这一句的回答，同一次相处里没有中断
 *    （§四「中断是布尔事实」；同一轮里不可能是两次中断）。本件不替调用方算这个布尔。
 * 3. **说话人标签**：用户句＝`用户`、她的话＝`她`（简报原文用词）；标签是数据，不参与判据。
 *
 * ## 订正 F3（2026-10-27）：写入链**接上建点**〔旧文一字不删，以本段为准〕
 *
 * 下面「未决」第 1 条当时记的是「写链（`ingest`／`turn-write`）不调用 `growPoints` ⇒ 产品链上点库恒 0」。
 * 后果是双面的：**她的话与用户句都碰不到任何点**（触点集恒空 ⇒ `recall` 无线索可命中 ⇒ 涌现恒 0）。
 * 本单（F3）把这一环补上：**每句话入库之后立刻按产品次序调一次 `point.ts:growPoints`**（判据仍是那一份，
 * 本件不复制、不改它一行），新 `Store` 继续往后传、随同一次原子写落盘。
 * - 为什么放在本件：建点的判据唯一份在 `point.ts`，而**回合末的唯一写入口**就是本件（RULES §2「写入口恰 5 条」）；
 *   在 `pipeline.ts` 里另开一个写点会变成第二个调用点、两处次序可能分叉。
 * - 次序与 h7 仪器实测的产品次序**逐字相同**：`ingestSentence` → `registerSenseGroup` → `growPoints`，
 *   用户句在前、她的话在后（`sentences` 的到达序）。
 * - 本件**不自造**建点用的外部词表：`properNames`／`actionVerbs`／`lexicon` 一律不传（缺省＝不启用，
 *   与 `point.ts` 的缺口申报一致），免得把「调用方没给的表」当成有依据。
 *
 * ## 未决（如实申报 —— 独立核验已判「产品链未接」）
 * - **产品链上一轮写入＝0 条，不是 +1**：`adapters/entry-pipeline.ts:60` 的 `EntryPipelineDeps`
 *   是 `Pick<PipelineDeps,'clock'|'semantic'|'appraisal'>`（**类型上排除** `subconscious`），
 *   `adapters/ui-api.ts` 组 deps 的字面量也不含它 ⇒ `runPipeline` 里那段 `deps.subconscious === undefined`
 *   ⇒ **`wireTurnEnd` 在产品链上根本不被调用**。现有 +2／+4 读数全部由仪器（或 CLI）**自己充当调用方**得到。
 * - **「她的话」从哪来**：`runPipeline` **拿不到**本轮回复（回复在它之后由 `composeReplyFromReadings` 产出）
 *   ⇒ 产品入口的写入点必须在**出话之后**，故本件另给 `wireTurnEndWithReply`（拼装两句话，判据仍只有 `wireTurnEnd` 一份）。
 *   这两处接线（deps 类型 ＋ 出话后调用点）都在 `adapters/**`＝**本单写域之外**，本件不越界改。
 * - **旧记忆系统**：本件不 import 任何 `core/memory/**` 件，不读写 `app/runtime/memory.json`（简报「旧件一行不改」）。
 *
 * ## 订正 F2（2026-10-27）：回合末**顺手把日界结算做完**〔旧文一字不删，以本段为准〕
 *
 * 上面「未决」只说了写什么；F2 补的是**结算**：`wireTurnEnd` 原先只把 `settledAt` 原样搬回去，
 * 产品链上**没有任何一处**调 `driveDayBoundary`／`settleDayBoundary` ⇒ `idleDayBoundaries` 永远不涨
 * ⇒ 可读度不变 ⇒ 侵蚀文本（`▓`）day0 与 day2 逐字相同。本件现在在**同一次原子写**里补三步：
 * 1. **记激活**（`readability.activateSenseGroup`）：`request.activatedThisRound`＝本轮被打进材料的意群
 *    （回合首由 `shadow-read.ts` 从 `recall` 的「列出来的细节」交出，§七.1「激活次数＝被点亮／被打进材料的次数」）。
 * 2. **日界结算**（`erode-settle.ts:settleDayBoundary`）：对**未被激活**的意群 `idle += 跨过的日界数`
 *    ⇒ 重算每个意群的 `1 − 可读度` 写回 `SenseGroup.f` ⇒ `settledAt = now`。跨了几个日界**由调用方给**
 *    （`dayBoundariesCrossed`；§七.1「日界数是唯一的时间刻度」——本件不取时钟、不数天数、不判昼夜）。
 * 3. **一致性断言**（`assertErosionConsistentWithLedger`）：落盘前逐条核「`f` ≡ `1 − 可读度`」，
 *    不一致即抛（防止「写了 f 却没重算」再混过去）。
 *
 * **写入口仍是同一个**（RULES §2「恰 5 条」）：本件把结算塞进**已有的**回合末写入口，不另开写点。
 * **可见文本走哪条腿（如实说）**：读路径（`recall.ts:detailViewOf`）按**台账**现算 `▓`，不读 `f`；
 * `f` 是同一比例的**落盘镜像**（给 `erode.ts:erodeSenseGroup` 这类按 `SenseGroup` 出文的调用方用）。
 * 因此「打通」的证据只用**读路径产物**（`detailViewOf`／`recall` 出文）报，不用 `f` 自证。
 *
 * ### 团队构造（设计件未给，本件显式标注；**不是所有者口径**）
 * 1. **「本回合自己写的句子」＝本回合的打进材料**：本轮入库的每个意群直接走 `activateSenseGroup`
 *    （`act += 1`、`idle` 清零），而不是只 `registerSenseGroup`（`0/0` 起算）。
 *    依据：§七.1 把「激活次数」定义为「被点亮／**被打进材料**的次数」——这一轮的用户句与她的话**正是**
 *    送进模型的材料本体；若只登记不激活，新意群 `act = 0` ⇒ 可读度 `0` ⇒ **入库即全 `▓`**
 *    （H7 真跑 33 个意群 `act≡0`、`▓` 242 字、day0 就饱和的真因之一）。
 *    **另一种读法**（只认 `recall` 列出来的＝「被点亮」那半边）也成立，但**产品链上点亮恒 0**
 *    （`recall` 的触点一个都没命中，属 F3 边界）⇒ 那种读法下本件交付的东西看不见任何变化。
 *    口径归所有者／核验方；改动只在本行内（换成 `registerSenseGroup` 即回到旧行为）。
 * 2. **两条激活来源并存**：`activatedThisRound`（回合首 `shadow-read.ts` 从 `recall` 交出＝被点亮那半边）
 *    ＋ 本轮入库意群（被打进材料那半边）。两条都记进同一个 `activatedThisDay`（§七.1 的「当日未被激活」口径）。
 * 3. **`dayBoundariesCrossed` 必填**：本件不数天数（时区／日切口径仓内未定，见 `diary/library.ts:dayKey` 的「偏移由夹具声明」）。
 *    本件**不设默认值**——「没给」不等于「0 个日界」。
 *    〔H96·sd 订正·以本行为准〕**改可选**：所有者裁定「睡眠替代日切」后，产品侧不再声明日界
 *    （`product-wire.ts` 的「日界数」产品常量已删；H96 前的标识符见报告 `h96-sleep-drives.md`）⇒ 不给 ⇒ 按 `0` 处理（＝不声明），
 *    给了非法值仍抛。旧句保留作锚。日界从此只影响断情景判据②（`ingest.ts`），**不再是结算轴**。
 *
 * ## 订正 H18（2026-10-28）：回合末加一步**延迟合并**〔旧文一字不删，以本段为准〕
 *
 * 所有者裁定（原话）：「合并只发生在**中断**时：你走了／她睡了／跨日。**当前正在聊的场次一个点都不合**」；
 * 「整理时同一场内部也归拢」。本件据此在**已有的唯一回合末写入口**里插一步（不另开写点）：
 * - **时机**：仅当 `request.interrupted === true`。为 `false` 时 `merge.ts:mergeInterruptedScenes` **不调用**
 *   `mergeOptimize`、返回同一份 `Store`、0 步 ⇒ 正在聊的这一场一步都不合。
 * - **范围**：所有已中断场次（含场内归拢）。活跃场次＝**最后一条细节所在的云**（`activeSceneOf`；依据
 *   `ingest.ts`「并入上一句所在云」）⇒ 它的点整批不进候选集；跨场次点对由既有条件① 判 `interrupted` 拒绝。
 * - **读数**：`TurnWriteReading` 追加 `deferredMerge*`／`activeScene*`（只报事实；`interrupted === false`
 *   时 `deferredMergeStepCount` 恒 0、活跃场次点数前后必相等）。
 * - **产品路径现状（缺口申报，不是结论）**：`product-wire.ts:PRODUCT_WIRE_INTERRUPTED` 恒 `false`
 *   （`/turn` 入参没有中断这一格）⇒ 产品 `/turn` 上这一步**不会触发**。中断来源属产品入口未申报缺口的同一处，
 *   本单不越界补（改 `/turn` 入参在 `adapters/**`＝写域之外）。
 *
 * ## 订正 H19·W1（2026-10-28）：把**当时的情绪**作为**标签**写进这一轮的细节与点〔旧文一字不删〕
 *
 * 所有者要求①「情绪写进记忆」。本件在**已有的唯一回合末写入口**里加一步（不另开写点、旧记忆系统一行不动）：
 * - **取标签**：入参 `emotionCurrent`（十维取值，由调用方给）⇒ `emotion-tag.ts:emotionTagsOf` 取**最强 1–2 维**，
 *   翻成**中文维名**（表＝`app/data/emotion-dimensions.json`，本件不写死维名）；**只存标签、不存数值**。
 * - **写哪里**：本轮**新增的细节**（`added[].sentenceId`）与**本轮新长出的点**（写入前后 id 差集，三层都算）
 *   各得 `emotionTags`（`model.ts` 的**可选**字段；老库没有这个键仍照读）。
 * - **同一个库不重复写**：条目已有 `emotionTags` ⇒ 原样保留、只计数（`alreadyTaggedCount`）。
 * - **无情绪**（十维全 0／未载）⇒ 写标记串 `无情绪标签` 记 `emotionGap`（写进读数与审计日志），**不编维名**。
 * - **未接的一格（如实申报）**：产品 `/turn` 目前**没有把情绪交给 `deps.subconscious`**（`SubconsciousWireDeps`
 *   没有这一格，补它在 `pipeline.ts`／`adapters/**`＝本单写域之外）⇒ **产品路径上 `emotionTags` 仍为 `null`**
 *   （＝本件没写标签，不是「没有情绪」）。本单的断言因此在**写入口边界**（`wireTurnEnd` 的入参）上成立。
 *
 * #### 〔核验退回后的订正·2026-10-28 晚〕上一段「未接的一格」**已作废**（旧文保留，见下）
 *
 * 核验方判定「本体对、没接上线」：产品路径上没有任何一格传情绪 ⇒ 真实 `POST /turn` 写进去的细节/点恒 0 标签。
 * 本单据此补两个**都在本单写域内**的接线口，旧件一行不改：
 * 1. `core/pipeline.ts`（写域「接线处」）：`SubconsciousWireDeps` 增可选 `emotionCurrent`，回合末 `wireTurnEnd({...})`
 *    传 `deps.subconscious.emotionCurrent ?? currentValuesOf(snap)`——产品 `/turn` 走断面，`emotion.current`／
 *    `affection.emotion` 现成 ⇒ **产品链每轮都把当时情绪带进写入口**。
 * 2. **同一轮第二笔写**（产品：出话之后「她的话」，那一笔在 `adapters/ui-api.ts`＝本单写域之外，**未改**）：
 *    一轮只有一份当时情绪，故 `wireTurnEnd` 在调用方没给情绪时，沿用**本库同一 `now`** 已落盘的标签
 *    （`emotion-tag.ts:roundEmotionTagsOf`：只认同一时刻、两组不一致即抛）。读数新增 `emotionSource`
 *    （`caller`／`inherited-same-round`／`none`），不冒充「无情绪」。
 * - **仍然如实的缺口**：`adapters/**` 那一笔**没有显式传**情绪（写域外）；靠上述第 2 条按同一轮时刻沿用。
 *   若所有者要求「她的话那一笔自己带情绪」，需明确扩大写域到 `adapters/ui-api.ts:610`。
 */

/**
 * ## 订正 H31（所有者裁定）：情景只按「在线 ＋ 时间」切〔旧文一字不删，以本段为准〕
 *
 * 所有者裁定（原话）：「**情景的划分标准只有两个量**：**用户是否在线** ＋ **时间**（跨日即断）。
 * **没有"她睡了"、没有地点/活动变化**」。
 *
 * ⇒ 本件喂给 `ingestSentence` 的断开事实，从「一个笼统的 `interrupted` 布尔」换成**两条**：
 * `onlineResumed`（判据①）与 `dayBoundariesCrossed`（判据②）；判据唯一份在 `ingest.ts`，本件只搬运。
 * - `request.interrupted` **保留但只用于延迟合并**（`merge.ts:mergeInterruptedScenes` 的时机；H18 所有者原话），
 *   不再参与情景切分——旧读法（「中断即分家」）作废，见 `ingest.ts` 订正 H31。
 * - **同轮分配**：第一句吃本轮这两条事实；同轮后续句子（她的话）取 `false`／`0`（同一场里不可能是两次断开）。
 * - **产品路径缺口（如实申报，不越界补）**：`/turn` 入参没有「用户是否离线过」这一格
 *   （`SubconsciousWireDeps` 在 `core/pipeline.ts`＝本单写域之外），故 `onlineResumed` 在产品链上恒缺省 `false`
 *   ⇒ **产品链上判据①不发生**（不是「用户一直在」）；判据② 依赖调用方给的 `dayBoundariesCrossed`
 *   （产品缺省 `0`，见 `product-wire.ts:PRODUCT_WIRE_MISSING_FACTS`）。两处都已在报告 `h31-scene.md` 申报。
 */

/**
 * ## 订正 H82·cv（2026-10）：回合末补上**删除／淘汰的执行**〔旧文一字不删，以本段为准〕
 *
 * 修前：`prune.ts:planPrune`（§七.4 意群删、§十二.3 归档按句删、§七.6 点淘汰）在 `app/src/**` 里
 * **零消费者**（`grep -rn planPrune app/src` 只有定义与注释）⇒ 写入路径**只增不收**：细节／意群永不删除。
 * 本段在**已有的唯一回合末写入口**里接一行（不另开写点、`prune.ts` 的判据一行不改）：
 * `prunePlan = planPrune(store, readability)` ⇒ `applyPrunePlan(...)` ⇒ 新 `store` 随**同一份原子写**落盘。
 * - **位置**：三层建点（`growPoints`／`event-points.ts:growSceneEvents`／`growCrossSceneConcepts`）与无边际淘汰
 *   （`retireContributionlessPoints`）**之后**、延迟合并（`mergeInterruptedScenes`）与日界结算**之前**
 *   —— 本轮的每个点都被看见一次；删除与合并互不依赖。
 * - **判据不新增**：本件不重判「读不出」「有没有绑」「有没有贡献」，只交 `store`／台账给 `prune.ts`；
 *   `applyPrunePlan` 在执行点会再核一次（清单与库不一致、或「有绑／可读」被带走 ⇒ 抛，不静默跳过）。
 * - **覆盖不损失（硬纪律的接线层）**：被淘汰的点若还绑着可读细节 ⇒ `planPrune` 本就不列它，
 *   `applyPrunePlan` 再抛一次。本件**不自证**「没有损失」——那是核验方另写仪器的活（见报告未决节）。
 * - **读数**：`TurnWriteReading.pruned`（三张清单各几条，只报事实），审计日志同一行也带这三个数。
 * - **仍然如实的缺口**：`growLayers`（通用分层生长）**没有接**——它要 `LayerGrowRequest.observations`
 *   （一条观测序列），产品链上**没有这一格来源**；同为「分层生长」职能的 `growSceneEvents`（整句层／事件点）
 *   与 `growCrossSceneConcepts`（概念层）**早已接在** `:525`／`:531`（本段未动）。故 `growLayers` 仍是 0 调用点，
 *   这是**缺注入**（不许拿空序列顶），不是「已接」。
 */

/**
 * ## 订正 H92·sl（2026-11）：**结算轴换成睡眠**；清理从「每轮」挪到「长睡眠确认后」
 * 〔旧文一字不删，以本段为准；本段只报事实与改动点，不替核验方下「无损失」这类结论〕
 *
 * 口径：`team/spec-memory-revision-01.md` §6「引入生物节律后，**用睡眠代替日切**。确认一次**长睡眠**后，
 * 当天的记忆干两件事：清理和整理浓缩。」⇒ 本件在**已有的唯一回合末写入口**里改两处：
 *
 * ### 一、清理（`prune.ts` 三张清单的执行）**不再每轮跑**，只在长睡眠确认后跑
 * - 修前：`:planPrune`／`:applyPrunePlan` 在**每个回合末**无条件执行（H82·cv 接线）。
 * - 修后：整段搬进 `sleep-settle.ts` 的第①步（判据仍是 `prune.ts`，**一行不改**）；本件只剩下读数。
 * - **这是行为变更**（如实登记）：不睡长觉的回合里该删的东西会**留着**，直到下一次长睡眠结算。
 *   前后两组读数见 `app/reports/h92-sleep.md`（本件不自证「影响范围」）。
 *
 * ### 二、结算轴：`sleep` 事实注入时走睡眠结算；**没注入 ⇒ 与改前逐字相同**
 * - 新入参 `request.sleep`（可选）：`{asleepSeconds, inject:{rhythm, thirdLayer, idPrefix?}}`。
 * - **给了 `sleep`** ⇒ 结算整段交给 `sleep-settle.ts:settleSleep`（①清理 ②一轮 ③二轮 ④三层 ⑤推进
 *   **一个睡眠时间单位**）；本件则**不再**调用 `settleDayBoundary(… dayBoundariesCrossed …)`——
 *   睡眠路上结算**不读日界**（判据③）。日界数仍只喂 `ingestSentence` 断情景（判据②，`ingest.ts:309/371`），
 *   **没有**从仓库里拔掉。
 * - **没给 `sleep`**（产品 `/turn` 的现状：`/turn` 入参没有睡眠时长，`product-wire.ts` 已登记该缺口）⇒
 *   走**原路**：`settleDayBoundary`＋`dayBoundariesCrossed`，读数与改前逐字相同。
 * - **仍未做的**：睡眠「段／已过秒数」**不落盘**（`state-file.ts:64` 恰四键，本件不新增 schema 键）⇒
 *   跨重启即丢，由调用方内存持有（H89 先例）。本件**不判**她睡没睡（那是觉醒度／`reply.ts` 那张卡）。
 */

import { ingestSentence, type SceneDecisionRule } from './ingest.js';
// 〔H92·sl〕长睡眠结算（清理→整理三轮→可读度推进）；判据全部在既有件里，本件只接线。
import {
  settleSleep,
  type SleepSettleInject,
  type SleepSettleReading,
} from './sleep-settle.js';
// 〔H19·W1 订正〕情绪写进记忆：当时情绪 → 1–2 个中文维名 → 写进该轮细节与点（判据唯一份在 `emotion-tag.ts`）。
import {
  emotionTagsOf,
  roundEmotionTagsOf,
  withEmotionTags,
  type EmotionDimension,
  type EmotionTagReading,
} from './emotion-tag.js';
import { assertErosionConsistentWithLedger, settleDayBoundary } from './erode-settle.js';
// 〔H19·W2 订正〕概念点 → 成长偏移：`growth.growthOffsetOf` 的既有入口由 `growth-link.ts` 调（本件只接线）。
import { growthCompareOf, type GrowthCompareReading, type GrowthLinkReading } from './growth-link.js';
// 〔H33·A2 订正〕成长参数**只借类型**：数值由装配方读数据件后注入（`TurnWriteRequest.growthParams`）；
// 本件不再自己 `loadGrowthParams()`（那就是模块自己找依赖）。缺注入 ⇒ 抛并点名。
import type { GrowthParams } from '../memory/growth.js';
import { growSceneEvents } from './event-points.js';
// 〔H172·tp〕话题层（实时侧）：事件成型**之后**登记一条话题记录＋指向；判据唯一份在 `topic-index.ts`。
import { indexTopics } from './topic-index.js';
// 〔H191·evw〕事件层接线：用库里已有句子**重放**切分器（不落第二份状态），写回 `events`／`expectations`。
import { rebuildEventLayer, type EventLayerReading } from './event-wire.js';
import { growCrossSceneConcepts, retireContributionlessPoints } from './layers.js';
import { mergeInterruptedScenes, type DeferredMergeResult } from './merge.js';
// 〔H141·pl〕`DetailForgettingFields` **只借类型**：`Detail.forgetting` 的形状判据只有 `model.ts` 一份
// （经 `ingest.ts` 那一笔走 `makeDetail`），本件不复制校验器、不产任何取值。
import { type DetailForgettingFields, type Store } from './model.js';
import { growPoints } from './point.js';
// 〔H92·sl 订正〕`prune.ts` 的两个执行入口**不再由本件 import**：清理整段搬进 `sleep-settle.ts`（第①步），
// 判据仍只有 `prune.ts` 一份。本件现在只消费 `sleep-settle.ts` 回交的三张清单读数。
import { activateSenseGroups, type ReadabilityLedger, type SenseRef } from './readability.js';
import {
  makeSubconsciousState,
  readSubconsciousState,
  writeSubconsciousStateAtomic,
  requireSubconsciousIo,
  MissingSubconsciousIoError,
  type SubconsciousState,
} from './state-file.js';

/** 统一抛法（同仓风格：前缀标模块，不兜底）。 */
function fail(message: string): never {
  throw new Error(`[subconscious] ${message}`);
}

/**
 * 〔H33·A2〕**缺注入 ⇒ 抛，点名缺哪一格**（本件唯一取值口：没有第二个默认值、不读配置文件）。
 * `field` 只用于报错点名，不参与逻辑。
 */
function requireInjection<T>(value: T | null | undefined, field: string): T {
  if (value === undefined || value === null) {
    throw new Error(
      `[subconscious] 缺注入 ${field}：本模块不自己找依赖（不读配置文件／不拼默认值／不 new 依赖）⇒ `
        + '必须由装配方（main 侧）注入；缺它这一步不跑半步（点名即止，不拿空值顶）',
    );
  }
  return value;
}

/** 说话人标签（团队构造·可调第 3 条：用户句＝`用户`、她的话＝`她`，逐字照简报用词）。 */
export const WIRE_SPEAKER_USER = '用户';
export const WIRE_SPEAKER_HER = '她';

/**
 * 一句话（要喂进新系统的最小单位：原文＋说话人；时刻由本轮统一给）。
 *
 * 〔H141·pl〕**载荷通道**：下面两格是**评价层已算好**的载荷，本件只做「接收并落库」这一段搬运——
 * - 给了 ⇒ **原样**落到 `Detail.forgetting`／`Detail.emotionTags`（**不重算、不改值、不校验语义**）；
 * - 不给 ⇒ **现状逐字不变**（旧调用方零改动：两格都是可选，缺席时不写这两个键，也不补默认值）。
 * 形状校验仍各走唯一份（`model.ts:assertForgettingFieldsOf`／`emotion-tag.ts:withEmotionTags`），
 * 坏值抛并点名到键（本件不复制第二份校验器）。
 */
export interface WireSentence {
  readonly text: string;
  readonly speaker: string;
  /**
   * 〔H141·pl〕本条细节的**遗忘载荷**（`weight`／`shock`／`consolidationLevel`），由评价层算好原样交付。
   * 缺键／类型错 ⇒ 落库时抛并点名（`细节.forgetting.*`）；不给 ⇒ 本条细节**不带** `forgetting`（不造值、不留占位）。
   */
  readonly forgetting?: DetailForgettingFields;
  /**
   * 〔H141·pl〕本条细节的**情绪标签**（评价层贴好的 1–2 个中文维名，或标记串 `无情绪标签`），原样落库。
   * 给了 ⇒ 本句这一条细节用这份标签（且本笔**不**走「沿用同一轮已落标签」那条腿——载荷是权威来源）；
   * 不给 ⇒ 仍按原路（调用方情绪十维 ⇒ 同轮已落标签）。非空／不重复／≤2 项的自检在 `emotion-tag.ts`。
   */
  readonly emotionTags?: readonly string[];
}

/** 一次回合末接线的输入（全部由调用方给；本件不取时钟、不判昼夜）。 */
export interface TurnWriteRequest {
  /** 新系统状态文件（产品路径＝`app/runtime/subconscious/state.json`）。 */
  readonly stateFile: string;
  /** 本轮时刻（绝对秒；调用方统一单位）。 */
  readonly now: number;
  /** 本轮要喂的句子（顺序＝出现顺序；用户句在前、她的话在后）。 */
  readonly sentences: readonly WireSentence[];
  /**
   * 情境标记（在场者／地点／活动／天光；来自断面或世界，§四）。〔H128·订正〕**改可选**：不传 ⇒ 由
   * `scene-scope.ts` 内部推（与 `IngestRequest.scopes` 同口径）；给了 ⇒ 逐项校验（字符串数组），坏值照旧抛。
   */
  readonly scopes?: readonly string[];
  /**
   * 〔H31 订正〕与上一轮之间是否中断（离线归来／休眠复苏／跨日；布尔事实，调用方给）。
   * **只用于「延迟合并」的时机**（`merge.ts:mergeInterruptedScenes`；H18 所有者原话「合并只发生在中断时」）。
   * **不再参与情景切分**——断情景的判据只剩 `onlineResumed`／`dayBoundariesCrossed` 两条（见 `ingest.ts` 订正 H31）。
   */
  readonly interrupted: boolean;
  /**
   * 〔H31 订正·判据①〕**用户离线之后重新上线**：`true` ＝ 本轮第一句是「回来」后的第一句 ⇒ 断情景。
   * **本件不产这个事实**：产品 `/turn` 里没有「上次相处到这次是否离线过」的来源（申报缺省见 `product-wire.ts`）。
   * 不给 ⇒ 按 `false` 处理（＝本轮不声明「离线后重新上线」，不是「测出用户一直在」）。
   */
  readonly onlineResumed?: boolean;
  /**
   * **这段区间跨过了几个日界**（F2 订正；`0`＝同一天）。**由调用方按本地日历数好**——
   * `dayboundary.ts`／§七.1 的口径就是「日界数由调用方给」，本件不取时钟、不数天数、不判昼夜。
   * 〔H96·sd 订正〕**改为可选**（改前必填）：所有者裁定「睡眠替代日切」后，产品侧不再声明日界
   * （`pipeline.ts:SubconsciousWireDeps.dayBoundariesCrossed` 已改可选）⇒ **不给 ⇒ 按 0 处理**
   * （＝本轮不声明跨日，断情景判据②不发生）；给了非法值（非整数／负数）⇒ 照旧抛。
   * 它**不再**是结算轴：结算触发＝长睡眠事件（`core/modules/due-settlement.ts:sleep-settle`）。
   */
  readonly dayBoundariesCrossed?: number;
  /**
   * **本轮被打进材料的意群**（F2 订正）：回合首 `shadow-read.ts:ShadowReadReading.activatedThisRound`
   * 原样交过来即可（判据在 `recall.ts`，本件不重判）。空数组＝本轮没有意群被打进材料（不是「不知道」）。
   */
  readonly activatedThisRound: readonly SenseRef[];
  /** 审计日志（JSONL，一行一轮）；不给 ⇒ 不写日志。 */
  readonly logFile?: string;
  /**
   * 〔H19·W2 订正〕**旧信条链路的信条 id 清单**（`tier:'creed'` 条目的 id，由调用方给）。
   * 只用于**并列展示**（`growth-link.ts:growthCompareOf` 的 `old` 侧）；不给 ⇒ 旧侧为空表。
   * 本件不读旧记忆库、不替旧链算轴偏移（口径见 `growth-link.ts` 文件头）。
   */
  readonly oldCreedIds?: readonly string[];
  /**
   * 〔H19·W1 订正〕**这一轮写作时的情绪十维取值**（`emo_*` → 0–1 比例；产品侧来自断面/状态块
   * `character.emotion.current`，由调用方给）。给了 ⇒ 本件取**最强的 1–2 维**翻成中文名，写进
   * **本轮新增的细节**与**本轮新长出的点**的 `emotionTags`（**只存标签、不存数值**）；
   * **不给 ⇒ 沿用本库同一 `now` 已落盘的标签**（同一轮第二笔写；见文件头「订正」第 2 条）；
   * 本库同一轮也没有 ⇒ 不写标签、不冒充「无情绪」（见 `emotion-tag.ts`）。
   */
  readonly emotionCurrent?: Readonly<Record<string, number>>;
  /**
   * 〔H19·W1 订正〕情绪十维翻译表（注入用）。**〔H33·A2 订正〕改为必注入**：给了 `emotionCurrent`
   * 却没给这一格 ⇒ 抛并点名（改前「不给 ⇒ 读 `app/data/emotion-dimensions.json`」已删——那就是模块自己找依赖）。
   */
  readonly emotionDimensions?: readonly EmotionDimension[];
  /**
   * 〔H33·A2 订正〕**成长参数（数据件算好的对象）**：由装配方 `loadGrowthParams()` 读好后注入。
   * 改前本件自己 `loadGrowthParams()` 读 `app/data/growth-params.json`（模块自己找依赖）——**已删**：
   * 缺这一格 ⇒ 抛并点名 `TurnWriteRequest.growthParams`，**没有默认值兜底**。
   */
  readonly growthParams?: GrowthParams;
  /**
   * 〔H172·tp〕**话题层取名用的词性表**（词形 → jieba 词性标签；由装配方 `productSalienceReading().posOf` 注入）。
   * - 给了 ⇒ 事件成型后只对**本轮新长出的事件点**登记话题（`topic-index.ts`；三步指向判定，不做语义）；
   * - **不给 ⇒ 跳过话题登记**（与改前逐字相同；睡眠路径不传这一格，故睡眠侧一行不变）。
   * 本件不读数据件、不自造词性表。
   */
  readonly topicPosOf?: ReadonlyMap<string, string>;
  /**
   * 〔H191·evw〕**事件层接线**：切分器的内容名词取法 `deps.nounsOf`（由装配方注入既有词性表：
   * `(text) => nounFormsOf([text], productSalienceReading().posOf)`）。
   * - 给了 ⇒ 结算后按 `Store.details` **重放**（含本轮新句）⇒ `store.events`／`store.expectations` 全量写回；
   * - **不给 ⇒ 事件层整段不发生**（与改前逐字相同；`undefined` ＝「没接这一格」，不是空实现——
   *   任何自造的空 `nounsOf` 都会改掉切分判据，见 `event-wire.ts` 文件头）。给了但非函数 ⇒ 抛并点名。
   */
  readonly eventNounsOf?: (text: string) => readonly string[];
  /**
   * 〔H92·sl 订正〕**本轮的睡眠事实**（可选）：给了 ⇒ 结算走睡眠轴（`sleep-settle.ts:settleSleep`：
   * 清理 → 整理三轮 → 推进一个睡眠时间单位），**清理整段也只在这一路发生**；
   * 不给 ⇒ 走原路（`settleDayBoundary` ＋ `dayBoundariesCrossed`，与改前逐字相同），清理不发生。
   * 「多长算长睡眠」「段表」「老资历判据」「`minMembers`」全部由 `inject` 注入，缺 ⇒ 抛并点名。
   */
  readonly sleep?: TurnSleepFacts;
}

/**
 * 〔H92·sl〕一次回合的睡眠事实（**全部由调用方给**；本件不读钟、不知睡眠起点）。
 * - `asleepSeconds`：本次睡眠已过秒数（判长睡眠用；本件不自算）；
 * - `inject`：段表＋长睡眠判据＋第三层两格（**一个默认值都没有**，见 `sleep-rhythm.ts`／`sleep-third-layer.ts`）。
 */
export interface TurnSleepFacts {
  readonly asleepSeconds: number;
  readonly inject: SleepSettleInject;
}

/** 一条被加进去的句子（读数；外部仪器可据此对账）。 */
export interface WireAddedSentence {
  readonly speaker: string;
  readonly text: string;
  readonly sentenceId: string;
  readonly sceneId: string;
  readonly sceneCreated: boolean;
  readonly decision: SceneDecisionRule;
  /** 〔H31 订正〕本句是否落在断开点上（＝`onlineResumed || dayBoundariesCrossed > 0`；只报事实）。 */
  readonly interrupted: boolean;
  /** 〔H31 订正·判据①〕本句吃到的「离线后重新上线」事实（同轮后续句子恒 `false`）。 */
  readonly onlineResumed: boolean;
  /** 〔H31 订正·判据②〕本句吃到的「跨过的日界数」（同轮后续句子恒 `0`）。 */
  readonly dayBoundariesCrossed: number;
  /** 这句**新建**的点 id（F3 订正：入库后立刻 `growPoints`；顺序＝切分顺序）。 */
  readonly createdPointIds: readonly string[];
  /** 这句**点亮**（触点命中）的点 id（F3 订正；顺序＝首次命中顺序）。 */
  readonly hitPointIds: readonly string[];
}

/** 一条被跳过的句子（去重；简报要求「同一句重复喂 ⇒ 不产生重复 detail」）。 */
export interface WireSkippedSentence {
  readonly speaker: string;
  readonly text: string;
  readonly reason: 'duplicate';
}

/** 一次回合末接线的读数（**只报事实**，不判好坏）。 */
export interface TurnWriteReading {
  readonly stateFile: string;
  readonly now: number;
  readonly added: readonly WireAddedSentence[];
  readonly skipped: readonly WireSkippedSentence[];
  readonly detailCount: number;
  readonly senseGroupCount: number;
  readonly sceneCount: number;
  /** 库内记忆点条数（F3 订正：写链现在真建点，故这条读数会非 0）。 */
  readonly pointCount: number;
  /** 本轮这**几句**新建的点数（不是库内总数；读数）。 */
  readonly createdPointCount: number;
  /**
   * 〔G2 订正〕本轮**概念层**新建的关联点数（`layers.ts:growCrossSceneConcepts` 的 `created`）。
   * 只报这一步的读数；整句层的读数由 `layers.ts` 的逐对清单对外给。
   */
  readonly conceptCreatedPointCount: number;
  /** 〔G2 订正〕本轮按「够用就不加」**绑进既有概念点**的对数（`bound-to-existing`）。 */
  readonly conceptBoundPairCount: number;
  readonly readabilityRecordCount: number;
  // ── 以下五条是 〔H19·W1〕「情绪写进记忆」的读数（只报事实；数值不落盘、不回吐）──
  /** 本轮写进细节与点的标签（1–2 个中文维名，或仅 `无情绪标签`）；`null`＝这一笔没写标签（调用方没给情绪且本库同一轮也没有）。 */
  readonly emotionTags: readonly string[] | null;
  /** 无情绪时按规矩记的 gap 文本（不编）；有情绪或没给情绪时为 `null`。 */
  readonly emotionGap: string | null;
  /**
   * 〔H19·W1 订正〕这一笔的标签从哪来：`caller`＝调用方给了情绪十维（本笔现算）；
   * `inherited-same-round`＝调用方没给，沿用**本库同一 `now`**已落盘的标签（一轮只有一份当时情绪）；
   * `payload`＝〔H141·pl〕调用方按句给了评价层算好的 `emotionTags`（本笔不现算、不沿用）；
   * `none`＝没写标签（本轮确实没有情绪来源，不冒充「无情绪」）。
   */
  readonly emotionSource: 'caller' | 'inherited-same-round' | 'payload' | 'none';
  /** 本轮真写了标签的**细节**条数。 */
  readonly taggedDetailCount: number;
  /** 本轮真写了标签的**点**条数（含意群层／整句层／概念层在这一轮新长出的点）。 */
  readonly taggedPointCount: number;
  /** 本轮**已经有标签、没重写**的条数（细节＋点；「同一个库不重复写」）。 */
  readonly alreadyTaggedCount: number;
  // ── 以下四条是 F2 订正的结算读数（只报事实，供核验方对账）──
  /** 本次跨过的日界数（＝入参 `dayBoundariesCrossed`，原样回交）。 */
  readonly dayBoundariesCrossed: number;
  /** 本次记了激活的意群数（＝`activatedThisRound` 的长度，去重后；「被点亮」那半边）。 */
  readonly activatedSenseGroupCount: number;
  /** 本轮**入库意群**里记了激活的个数（「被打进材料」那半边；见文件头团队构造第 1 条）。 */
  readonly ownActivatedSenseGroupCount: number;
  /** 本次 `idle += crossed` 的意群数（`driveDayBoundary` 的 `advancedKeys` 长度；跨 0 个时必为 0）。 */
  readonly advancedSenseGroupCount: number;
  /** 结算后状态的 `settledAt`（绝对秒；＝本次 `now`）。 */
  readonly settledAt: number;
  /** 结算后逐意群的 `▓` 字数（`erode-settle.ts:erosionReadingsOf` 的重算结果，不是 `f` 反推）。 */
  readonly erodedChars: number;
  /** 结算后「已到底」（三态＝`unreadable`）的意群数。 */
  readonly atFloorCount: number;
  // ── 以下五条是 H18 T1「延迟合并」的读数（只报事实，供核验方对账）──
  /** 本轮是否进了合并分支（＝入参 `interrupted`；`false` ⇒ 一步都没合）。 */
  readonly deferredMergeAttempted: boolean;
  /** 本轮合并步数（`interrupted === false` 时恒为 0）。 */
  readonly deferredMergeStepCount: number;
  /** 本轮活跃场次 id（`interrupted === false` 时也报；无细节／无云 ⇒ `null`）。 */
  readonly activeSceneId: string | null;
  /** 活跃场次**内部**点数（合并前／合并后；两值必相等——活跃场次一点不合）。 */
  readonly activeScenePointCountBeforeMerge: number;
  readonly activeScenePointCountAfterMerge: number;
  /** **碰到**活跃场次的点数（合并前／合并后；同上必相等）。 */
  readonly activeSceneTouchingPointCountBeforeMerge: number;
  readonly activeSceneTouchingPointCountAfterMerge: number;
  /**
   * 〔H19·W2 订正〕**概念点 → 成长偏移**（`growth-link.ts:growthLinkOf`；调既有 `growth.growthOffsetOf`）。
   * 0 概念点 ⇒ `offset` 全 0 且 `note` 写明「无概念点」；每条移动可追到点 id（`lines[]`）。
   * 本件只**接线**：轴／档位／方向的接线口径与其「缺依据」申报见 `growth-link.ts` 文件头 `CALIBERS`。
   */
  readonly growthLink: GrowthLinkReading;
  /** 与旧信条链路的**并列**视图（旧侧 `offset: null`——旧链不产轴偏移，不替它造映射）。 */
  readonly growthCompare: GrowthCompareReading;
  /**
   * 〔H82·cv〕本轮**真删掉**的条数（`prune.ts:applyPrunePlan` 的三张清单各几条；`0`＝这轮没有可删的）。
   * 只说事实：意群／句／点三种粒度分开报，`0` 不等于「没有该删的」，也不等于「库收敛了」。
   */
  readonly pruned: {
    readonly deletedSenseGroups: number;
    readonly deletedDetailIds: number;
    readonly retiredPointIds: number;
  };
  /**
   * 〔H92·sl 订正〕**本轮睡眠结算的读数**（`sleep-settle.ts:SleepSettleReading`，逐名单／逐步留名）。
   * `null`＝本轮**没有**睡眠事实（睡眠结算整段不发生；清理也因此不发生——与 `pruned` 全 0 一一对应）。
   */
  readonly sleep: SleepSettleReading | null;
  /**
   * 〔H191·evw〕**事件层重放的读数**（喂了几句／跳过几句无情景句／现在几个事件几条期待）。
   * `null`＝调用方没注入 `eventNounsOf`（事件层整段不发生，事件表保持库里原样）。
   */
  readonly eventLayer: EventLayerReading | null;
}

/** 去重键：`(text, t, speaker)`（W2 简报原文的三个字段，顺序无关）。 */
export function wireKey(text: string, t: number, speaker: string): string {
  return `${speaker}\u0000${t}\u0000${text}`;
}

function assertText(value: unknown, where: string): string {
  if (typeof value !== 'string' || value === '') fail(`${where} 须为非空串：${JSON.stringify(value)}`);
  return value;
}

function assertFiniteNumber(value: unknown, where: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) fail(`${where} 须为有限数：${JSON.stringify(value)}`);
  return value;
}

/** 本库里尚未被占用的句子 id（团队构造·可调第 1 条：`speaker@t`，撞了追加 `#n`）。 */
function nextSentenceId(store: Store, speaker: string, t: number): string {
  const taken = new Set(store.details.map((detail) => detail.id));
  const base = `${speaker}@${t}`;
  if (!taken.has(base)) return base;
  let index = 2;
  while (taken.has(`${base}#${index}`)) index += 1;
  return `${base}#${index}`;
}

/**
 * **回合末接线**：把本轮那几句话喂进新系统，落盘一份新的 `state.json`。
 *
 * 步骤：读状态（不在 ⇒ 空状态）→ 逐句去重／入库 → 登记新意群 → **原子写**状态 → （可选）追加审计日志。
 * - 去重按 `(text, t, speaker)`：库里已有**或本轮前一句已加** ⇒ 跳过（不产生重复 detail）；
 * - 〔H31 订正〕**断情景**：第一句吃 `request.onlineResumed`（判据①）与 `request.dayBoundariesCrossed`
 *   （判据②），同轮后续句子取 `false`／`0`（同一场里不可能是两次断开）；
 *   `request.interrupted` **只供延迟合并**，不再参与情景切分；
 * - 写盘失败 ⇒ 抛（`writeSubconsciousStateAtomic`），本件不吞、不回滚内存（内存态即返回值，盘上仍是旧内容）。
 */
export function wireTurnEnd(request: TurnWriteRequest): TurnWriteReading {
  if (typeof request !== 'object' || request === null) fail(`回合末接线入参须为对象：${JSON.stringify(request)}`);
  const stateFile = assertText(request.stateFile, '回合末接线.stateFile');
  const now = assertFiniteNumber(request.now, '回合末接线.now');
  if (!Array.isArray(request.sentences)) fail(`回合末接线.sentences 须为数组：${JSON.stringify(request.sentences)}`);
  // 〔H128·订正〕`scopes` 可选：不传 ⇒ 保持 `undefined` 原样下传（`ingestSentence` 走 `scene-scope.ts`
  // 内部推导，与 `IngestRequest.scopes` 同口径）；给了 ⇒ 照旧强制数组并逐项 `assertText`（坏值即抛，不静默）。
  const scopes: readonly string[] | undefined = (() => {
    if (request.scopes === undefined) return undefined;
    if (!Array.isArray(request.scopes)) fail(`回合末接线.scopes 须为数组：${JSON.stringify(request.scopes)}`);
    return request.scopes.map((mark, index) => assertText(mark, `回合末接线.scopes[${index}]`));
  })();
  if (typeof request.interrupted !== 'boolean') {
    fail(`回合末接线.interrupted 须为布尔：${JSON.stringify(request.interrupted)}`);
  }
  // 〔H31 订正·判据①〕「离线后重新上线」：可选，缺省＝`false`（＝本轮不声明；**不是**「测出用户一直在」）。
  const onlineResumed = (() => {
    const value = request.onlineResumed;
    if (value === undefined) return false;
    if (typeof value !== 'boolean') fail(`回合末接线.onlineResumed 须为布尔：${JSON.stringify(value)}`);
    return value;
  })();
  // F2 订正：日界数由调用方给（`0`＝同一天）。非整数／负数 ⇒ 抛（不猜、不夹）。
  // 〔H96·sd 订正〕**不给 ⇒ 0**（产品侧已不声明日界，见 `TurnWriteRequest.dayBoundariesCrossed`）；
  // 给了非法值仍照旧抛——「没声明」与「声明了一个坏数」是两件事。
  const dayBoundariesCrossed = (() => {
    const value = request.dayBoundariesCrossed;
    if (value === undefined) return 0;
    if (typeof value !== 'number' || !Number.isInteger(value)) {
      fail(`回合末接线.dayBoundariesCrossed 须为整数：${JSON.stringify(value)}`);
    }
    if (value < 0) fail(`回合末接线.dayBoundariesCrossed 须为非负整数（日界数）：${value}`);
    return value;
  })();
  // F2 订正：本轮被打进材料的意群（回合首 `shadow-read.ts` 交出；空数组＝本轮没有）。
  if (!Array.isArray(request.activatedThisRound)) {
    fail(`回合末接线.activatedThisRound 须为数组：${JSON.stringify(request.activatedThisRound)}`);
  }
  const activatedThisRound: SenseRef[] = request.activatedThisRound.map((ref, index) => {
    if (typeof ref !== 'object' || ref === null) fail(`回合末接线.activatedThisRound[${index}] 须为对象`);
    if (typeof ref.sentenceId !== 'string' || ref.sentenceId === '') {
      fail(`回合末接线.activatedThisRound[${index}].sentenceId 须为非空串：${JSON.stringify(ref.sentenceId)}`);
    }
    if (typeof ref.start !== 'number' || !Number.isInteger(ref.start) || ref.start < 0) {
      fail(`回合末接线.activatedThisRound[${index}].start 须为非负整数：${JSON.stringify(ref.start)}`);
    }
    return Object.freeze({ sentenceId: ref.sentenceId, start: ref.start });
  });
  const sentences: WireSentence[] = request.sentences.map((item, index) => {
    if (typeof item !== 'object' || item === null) fail(`回合末接线.sentences[${index}] 须为对象`);
    return Object.freeze({
      text: assertText(item.text, `回合末接线.sentences[${index}].text`),
      speaker: assertText(item.speaker, `回合末接线.sentences[${index}].speaker`),
      // 〔H141·pl〕载荷通道：评价层给的两格**原样带过**（这里只搬、不校验、不改值——形状判据唯一份在
      // `model.ts:assertForgettingFieldsOf`／`emotion-tag.ts:withEmotionTags`，坏值在落库那一步抛并点名）。
      // 缺键 ⇒ 不带该键（入参形状与改前逐字相同；旧调用方零改动）。
      ...(item.forgetting === undefined ? {} : { forgetting: item.forgetting }),
      ...(item.emotionTags === undefined ? {} : { emotionTags: item.emotionTags }),
    });
  });

  const current: SubconsciousState = readSubconsciousState(stateFile);
  let store: Store = current.store;
  let readability: ReadabilityLedger = current.readability;

  // 〔H19·W1〕当时情绪（可选）。给了就必须是对象（十维取值）；不给 ⇒ 本轮不写标签（与改前逐字相同）。
  if (request.emotionCurrent !== undefined
    && (typeof request.emotionCurrent !== 'object' || request.emotionCurrent === null || Array.isArray(request.emotionCurrent))) {
    fail(`回合末接线.emotionCurrent 须为对象（十维取值）：${JSON.stringify(request.emotionCurrent)}`);
  }
  // 〔H172·tp〕话题词性表（可选）：给了必须是 Map 形状；本件不读文件、不自造词性表。
  if (request.topicPosOf !== undefined
    && (typeof request.topicPosOf !== 'object' || request.topicPosOf === null || typeof request.topicPosOf.get !== 'function')) {
    fail(`回合末接线.topicPosOf 须为词性表（ReadonlyMap<string,string>）：${JSON.stringify(request.topicPosOf)}`);
  }
  const topicPosOf = request.topicPosOf;
  // 〔H191·evw〕事件层注入：**给了就必须是函数**（坏值即抛，不静默降级）；不给 ⇒ 事件层整段不发生。
  const eventNounsOf = request.eventNounsOf;
  if (eventNounsOf !== undefined && typeof eventNounsOf !== 'function') {
    fail(`回合末接线.eventNounsOf 须为函数（内容名词取法）：${JSON.stringify(eventNounsOf)}`);
  }
  // 〔H19·W1〕本轮**新长出**的点＝写入前后差集（意群层／整句层／概念层都算；判据不复制第二份：
  // 「新」只由 id 差集给，`layers.ts`／`point.ts` 一行不改）。
  const pointIdsBefore = new Set<string>(store.points.map((point) => point.id));

  // 已存在的去重键（本轮之前的库）
  const seen = new Set<string>(
    store.details.map((detail) => wireKey(detail.text, detail.t, detail.speaker)),
  );

  const added: WireAddedSentence[] = [];
  const skipped: WireSkippedSentence[] = [];
  let createdTotal = 0; // 本轮新建点数（读数；F3 订正见文件头）
  let ownActivated = 0; // F2 订正：本轮入库意群里记了激活的个数（＝被打进材料那半边）
  for (const [index, sentence] of sentences.entries()) {
    const key = wireKey(sentence.text, now, sentence.speaker);
    if (seen.has(key)) {
      skipped.push(Object.freeze({ speaker: sentence.speaker, text: sentence.text, reason: 'duplicate' as const }));
      continue;
    }
    // 〔H31 订正〕断情景的两条事实：第一句吃本轮的值，同轮后续句子（她的话）同属这一场 ⇒ `false`／`0`
    // （判据唯一份在 `ingest.ts:ingestSentence`，本件不重判）。
    const sentenceOnlineResumed = index === 0 ? onlineResumed : false;
    const sentenceDayCrossed = index === 0 ? dayBoundariesCrossed : 0;
    const sentenceId = nextSentenceId(store, sentence.speaker, now);
    const result = ingestSentence(store, {
      sentenceId,
      text: sentence.text,
      t: now,
      speaker: sentence.speaker,
      // 〔H128〕条件透传：不传 ⇒ `ingestSentence` 走内部推导（不显式塞 `undefined`，与同文件其它可选格同款）。
      ...(scopes === undefined ? {} : { scopes }),
      // 〔H141·pl〕载荷通道：评价层给了遗忘载荷就**原样**透传（不重算、不改值；形状判据唯一份在 `model.ts`，
      // 经 `makeDetail` 抛并点名 `细节.forgetting.weight` 等）。不给 ⇒ 不带该键（与改前逐字相同）。
      ...(sentence.forgetting === undefined ? {} : { forgetting: sentence.forgetting }),
      onlineResumed: sentenceOnlineResumed,
      dayBoundariesCrossed: sentenceDayCrossed,
    });
    store = result.store;
    // 〔H141·pl〕载荷通道：评价层给了情绪标签 ⇒ 原样落到**本句这一条**细节（不重算、不改值、不判语义；
    // 非空／不重复／≤2 项的自检仍走 `emotion-tag.ts:withEmotionTags`，坏值抛并点名「情绪标签」）。
    // 不给 ⇒ 什么都不做（现状不变）。只碰刚写的这一条：其余细节原样返回。
    if (sentence.emotionTags !== undefined) {
      const payloadTags = sentence.emotionTags;
      const payloadDetails = store.details.map((detail) => (
        detail.id === sentenceId ? withEmotionTags(detail, payloadTags) : detail
      ));
      store = Object.freeze({ ...store, details: Object.freeze(payloadDetails) });
    }
    // F2 订正（见文件头「团队构造」第 1 条）：本轮自己写的句子＝本回合的打进材料 ⇒ 直接记激活
    // （`activateSenseGroup` 对未登记的意群就地登记，计数从 0／0 起算后 `act += 1`、`idle` 清零；
    //  判据唯一份在 `readability.ts`，本件不复制、不自造计数）。
    // 〔H151〕同一句切出的意群**一次批量激活**：逐条激活的结果逐字相同（`readability.ts:activateSenseGroups`
    //   的判据与 `activateSenseGroup` 同一支），但省掉「每条都复制／重索引整张台账」的 O(N²)。
    if (result.senseGroups.length > 0) {
      readability = activateSenseGroups(
        readability,
        result.senseGroups.map((group) => ({ sentenceId: group.sentenceId, start: group.start })),
      );
      ownActivated += result.senseGroups.length;
    }
    // F3 订正：入库之后立刻按产品次序建点／强化（判据唯一份在 `point.ts`，本件不复制）。
    // 不传 `properNames`／`actionVerbs`／`lexicon`：调用方没给的表不当有依据（`point.ts` 的缺口申报）。
    // `scopes` 与入库同一份（情景标记是同一事实）；`f` 用 `point.ts` 的缺省（`ingest` 入库时同样是缺省 0）。
    const grown = growPoints(store, { sentenceId, text: sentence.text, now, scopes });
    store = grown.store;
    createdTotal += grown.createdPointIds.length;
    seen.add(key);
    added.push(Object.freeze({
      speaker: sentence.speaker,
      text: sentence.text,
      sentenceId,
      sceneId: result.sceneId,
      sceneCreated: result.sceneCreated,
      decision: result.decision.rule,
      interrupted: sentenceOnlineResumed || sentenceDayCrossed > 0,
      onlineResumed: sentenceOnlineResumed,
      dayBoundariesCrossed: sentenceDayCrossed,
      createdPointIds: grown.createdPointIds,
      hitPointIds: grown.hitPointIds,
    }));
  }

  // ── 〔H168〕整句层＝事件点：按云切「起（问／承诺）→ 承 → 合（认同／落空／兑现）」并模板成句 ────────
  // 判据唯一份在 `event-points.ts:growSceneEvents`（规则表＝H163 冻结件，本件不重判、不改表）。
  // 放在逐句建点**之后**：事件点只绑意群点，故本轮新长出的意群点也能被事件点绑上。
  // 仍然只有**这一个**写入口（RULES §2「恰 5 条」）：这一笔随同一次原子写落盘。
  const layered = growSceneEvents(store, { now });
  store = layered.store;

  // ── 〔H172·tp〕话题层（实时侧）：事件成型**之后**登记话题（一条记录＋指向；不做归并、不调模型） ──
  // 判据唯一份在 `topic-index.ts`：名词成分→指向三步（名字命中／触点重叠≥2／新建）；
  // 只登记**本轮新长出的事件点**（`layered.created`；`exists` 的旧事件不重复登记 ⇒ 幂等）。
  // 不给 `topicPosOf`（睡眠路径等旧调用方）⇒ 整段跳过，行为与改前逐字相同。
  if (topicPosOf !== undefined && layered.created.length > 0) {
    store = indexTopics(store, { now, posOf: topicPosOf, eventPoints: layered.created }).store;
  }

  // ── G2 订正（H15）：概念层关联点（跨情景 ＋ 触点相通／共用细节 ⇒ 上一层长关联点，下层不动） ──
  // 判据唯一份在 `layers.ts:growCrossSceneConcepts`（跨情景＝既有 `sceneEvidence`，相通＝既有 `touchpointLinked`），
  // 本件不重判；同一份原子写落盘。`created`／`bound` 两个计数只是读数，不参与任何判据。
  const concepted = growCrossSceneConcepts(store, { now });
  store = concepted.store;
  const conceptCreatedCount = concepted.created.length;
  const conceptBoundPairCount = concepted.decisions.filter((decision) => decision.reason === 'bound-to-existing').length;

  // ── 〔H31·E3〕无边际贡献淘汰：绑着 0 条可读细节的点直接沉（判据唯一份在 `layers.ts:retireContributionlessPoints`，
  //    本件不重判）。只动 `points`，不删 `details`／`senseGroups`（删除与归档属 `prune.ts`）。
  //    位置：全部建点之后 ⇒ 本轮的整句点／概念点也各被看见一次；仍同一份原子写落盘（写入口数不变）。
  store = retireContributionlessPoints(store).store;

  // ── 〔H82·cv〕删除与淘汰的**执行** —— 〔H92·sl 订正〕**不再每轮跑** ─────────────────────────
  //    修前（H82·cv）：`planPrune` ⇒ `applyPrunePlan` 在**每个回合末**无条件执行。
  //    修后（H92·sl，口径＝`team/spec-memory-revision-01.md` §6「确认长睡眠之后…清理」）：
  //    整段搬进 `sleep-settle.ts` 的第①步（判据仍是 `prune.ts`，一行不改），**只在长睡眠确认后**发生。
  //    这是**行为变更**（不睡长觉的回合里该删的会留着）——前后读数见 `app/reports/h92-sleep.md`。

  // ── H18 T1 延迟合并：**只在“中断”时**合；只合已中断的场次（含场内归拢）；活跃场次一点不合 ──
  // 判据唯一份在 `merge.ts:mergeInterruptedScenes`（本件不重实现：时机＝`request.interrupted`、
  // 活跃场次＝最后一条细节所在的云、跨场次由既有条件① 拒绝）。`interrupted === false` ⇒ 该函数
  // 直接返回同一份 `Store`、0 步，故本件在「正在聊的这一场」里绝不合并。
  const deferred: DeferredMergeResult = mergeInterruptedScenes(store, { interrupted: request.interrupted });
  store = deferred.store;

  // ── 〔H19·W1〕情绪写进记忆：标签写进**本轮新增的细节**与**本轮新长出的点** ────────────
  // 判据唯一份在 `emotion-tag.ts`（最强 1–2 维／翻中文名／无情绪写 `无情绪标签` ＋ 记 gap／不存数值）。
  // 位置：所有建点（意群层→整句层→概念层）与合并**之后**、结算**之前** ⇒ 本轮的每个点都被看见一次；
  // 仍只有**这一个**写入口（RULES §2「恰 5 条」）：标签随同一份原子写落盘。
  // 「同一个库不重复写」：条目**已有** `emotionTags` ⇒ 原样保留、只计数（不覆盖、不追加）。
  // 〔H33·A2 订正〕给了 `emotionCurrent` 就**必须**给翻译表（`emotionDimensions`）；缺 ⇒ `emotion-tag.ts`
  // 抛并点名（改前「没给就自己读数据件」已删——DEBT B-3 已清，不留默认值兜底）。
  const emotionTag: EmotionTagReading | null = request.emotionCurrent === undefined
    ? null
    : emotionTagsOf(request.emotionCurrent, request.emotionDimensions);
  // 〔H19·W1 订正〕**同一轮的第二笔写**（产品：回合末用户句 ⇒ 出话后她的话）手里常常没有情绪那一格。
  // 一轮只有一份当时情绪 ⇒ 第二笔沿用**本库同一 `now` 已经落盘的**标签（判据在 `emotion-tag.ts`
  // `roundEmotionTagsOf`：只认同一时刻、冲突即抛）。库里没有 ⇒ 仍不写（不冒充「无情绪」）。
  // 〔H141·pl〕**载荷优先**：本轮只要有一句带了评价层给的 `emotionTags`，就**跳过**下面「沿用同一轮已落标签」
  // 那条腿（`roundEmotionTagsOf` 对同一 `t` 上标签不一致**硬抛**；语料实测有 75/1222 轮同轮标签不一致）。
  // 跳过 ≠ 放宽：带载荷的句子各自按 `sentence.emotionTags` 落库（见上面逐句那一段），其余条目不因本笔被改。
  const payloadTagsGiven = sentences.some((sentence) => sentence.emotionTags !== undefined);
  const inheritedTags = emotionTag !== null || payloadTagsGiven ? null : roundEmotionTagsOf(store, now);
  const tagsToWrite: readonly string[] | null = emotionTag !== null ? emotionTag.tags : inheritedTags;
  let taggedDetailCount = 0;
  let taggedPointCount = 0;
  let alreadyTaggedCount = 0;
  if (tagsToWrite !== null) {
    const tags = tagsToWrite;
    const roundDetailIds = new Set<string>(added.map((item) => item.sentenceId));
    const nextDetails = store.details.map((detail) => {
      if (!roundDetailIds.has(detail.id)) return detail; // 只碰本轮写的细节
      if (detail.emotionTags !== undefined) { alreadyTaggedCount += 1; return detail; }
      taggedDetailCount += 1;
      return withEmotionTags(detail, tags);
    });
    const nextPoints = store.points.map((point) => {
      if (pointIdsBefore.has(point.id)) return point; // 只碰本轮新长出的点
      if (point.emotionTags !== undefined) { alreadyTaggedCount += 1; return point; }
      taggedPointCount += 1;
      return withEmotionTags(point, tags);
    });
    store = Object.freeze({ ...store, details: Object.freeze(nextDetails), points: Object.freeze(nextPoints) });
  }

  // ── F2 订正：先把本轮「被打进材料」的意群记进台账（`act += 1`、`idle` 清零） ──────────────  // 这一步必须在结算**之前**：`driveDayBoundary` 对「当日激活过」的意群不清算（§七.1），
  // 而这个集合正是由 `activateSenseGroup` 写进 `activatedThisDay` 的（判据唯一份在 `readability.ts`）。
  // 〔H151〕本轮激活**一次批量记**（结果与逐条 `activateSenseGroup` 逐字相同：同序、同幂等、
  //   `activatedThisDay` 同样只去重追加；见 `readability.ts:activateSenseGroups`）。
  readability = activateSenseGroups(readability, activatedThisRound);

  // ── 〔H92·sl 订正〕结算轴：**睡眠** or 原路（日界）？ ────────────────────────────────
  // 给了 `request.sleep` ⇒ 结算整段交给 `sleep-settle.ts:settleSleep`（①清理 ②一轮 ③二轮 ④三层
  // ⑤推进**一个睡眠时间单位**）；**这一路不再把日界数交给结算**（判据③）。
  // 没给 ⇒ 原路（`settleDayBoundary` ＋ `dayBoundariesCrossed`），读数与改前逐字相同。
  let sleepReading: SleepSettleReading | null = null;
  let next: SubconsciousState;
  let advancedSenseGroupCount: number;
  let settledAt: number;
  let erodedChars: number;
  let atFloorCount: number;
  let prunedCounts: TurnWriteReading['pruned'];
  if (request.sleep === undefined) {
    const settled = settleDayBoundary(
      makeSubconsciousState({ schema: current.schema, store, readability, settledAt: current.settledAt }),
      { now, dayBoundariesCrossed, activatedThisRound },
    );
    next = settled.state;
    advancedSenseGroupCount = settled.advancedKeys.length;
    settledAt = settled.settledAt;
    erodedChars = settled.totals.erodedChars;
    atFloorCount = settled.totals.atFloorCount;
    // 没走睡眠 ⇒ 清理整段没发生（三张清单都没跑，故全 0；`0` 不等于「没有该删的」）。
    prunedCounts = Object.freeze({ deletedSenseGroups: 0, deletedDetailIds: 0, retiredPointIds: 0 });
  } else {
    const slept = settleSleep({
      state: makeSubconsciousState({ schema: current.schema, store, readability, settledAt: current.settledAt }),
      now,
      asleepSeconds: request.sleep.asleepSeconds,
      inject: request.sleep.inject,
    });
    sleepReading = slept.reading;
    next = slept.state;
    advancedSenseGroupCount = slept.reading.settle.advancedSenseGroupCount;
    settledAt = slept.reading.settle.settledAt;
    erodedChars = slept.reading.settle.erodedChars;
    atFloorCount = slept.reading.settle.atFloorCount;
    prunedCounts = Object.freeze({
      deletedSenseGroups: slept.reading.prune.deletedSenseGroupCount,
      deletedDetailIds: slept.reading.prune.deletedDetailCount,
      retiredPointIds: slept.reading.prune.retiredPointCount,
    });
  }
  // ── 〔H191·evw〕事件层：结算之后、落盘之前**重放重建**（不新增落盘字段，切分器状态不存） ──────
  // 位置理由：结算（含睡眠清理／合并）可能删细节 ⇒ 重放只认**这一笔要落盘的** `details`／`scenes`，
  // 事件表与细节表因此永远同源；放在写盘之前 ⇒ 与其它几步同一次原子写（写入口数不变）。
  // `sceneId`／`t` 逐句取自 `Store.scenes[].detailIds` 与 `Detail.t`（不猜）；`nounsOf` 缺注入 ⇒ `event-wire.ts` 抛并点名。
  let eventLayer: EventLayerReading | null = null;
  if (eventNounsOf !== undefined) {
    const rewired = rebuildEventLayer(next.store, { nounsOf: eventNounsOf });
    eventLayer = rewired.reading;
    // 只换 `store`（读可度台账／`settledAt` 原样）；`makeSubconsciousState` 走整份校验（`assertStore` 在内）。
    next = makeSubconsciousState({
      schema: current.schema,
      store: rewired.store,
      readability: next.readability,
      settledAt: next.settledAt,
    });
  }
  // 落盘前核「f ≡ 1 − 可读度」：不一致即抛（「写了 f 却没重算」不许再混过去）。
  assertErosionConsistentWithLedger(next, `回合末结算（${stateFile}）`);
  // 一句都没加（全重复）⇒ 仍写一次（写入是幂等的原子覆盖，保证「跑过一轮」有落点；
  // 结算本身也可能改了台账／`f`／`settledAt`，故未加句也必须落盘）。
  writeSubconsciousStateAtomic(stateFile, next);

  // ── 〔H19·W2 订正〕概念点 → 成长偏移（落盘前后都不改状态：纯派生，只报账） ──────────────
  // 取的是**本笔写入之后**的 `next.store`：本轮新长出的概念点（G2）也算数；判据唯一份在
  // `growth-link.ts`，成长算法唯一份在 `memory/growth.ts`（本件只接线，不改旧件）。
  // 〔H33·A2 订正〕成长参数**只认注入**（装配方 `loadGrowthParams()` 读好给进来）；缺 ⇒ 抛并点名。
  // 改前这里是 `loadGrowthParams()`——模块自己读 `app/data/growth-params.json`，已删，且不留默认值。
  const growthParams = requireInjection(request.growthParams, 'TurnWriteRequest.growthParams');
  const oldCreedIds = request.oldCreedIds ?? [];
  const growthCompare = growthCompareOf({ store: next.store, oldCreedIds, params: growthParams });
  const growthLink: GrowthLinkReading = growthCompare.new;

  const reading: TurnWriteReading = Object.freeze({
    stateFile,
    now,
    added: Object.freeze(added),
    skipped: Object.freeze(skipped),
    detailCount: next.store.details.length,
    senseGroupCount: next.store.senseGroups.length,
    sceneCount: next.store.scenes.length,
    pointCount: next.store.points.length,
    createdPointCount: createdTotal,
    // G2 订正：概念层读数（本轮新建关联点数／绑进既有概念点的对数）
    conceptCreatedPointCount: conceptCreatedCount,
    conceptBoundPairCount,
    readabilityRecordCount: next.readability.records.length,
    // H19·W1：情绪标签读数（标签只有中文维名／`无情绪标签`；数值一个都不落盘）
    emotionTags: tagsToWrite,
    emotionGap: emotionTag === null ? null : emotionTag.gap,
    emotionSource: emotionTag !== null
      ? 'caller'
      : payloadTagsGiven ? 'payload' : inheritedTags !== null ? 'inherited-same-round' : 'none',
    taggedDetailCount,
    taggedPointCount,
    alreadyTaggedCount,
    // F2 订正：结算读数（睡眠路上取自 `settleSleep` 的读数，原路取自 `settleDayBoundary` 的产物）
    dayBoundariesCrossed,
    activatedSenseGroupCount: activatedThisRound.length,
    ownActivatedSenseGroupCount: ownActivated,
    advancedSenseGroupCount,
    settledAt,
    erodedChars,
    atFloorCount,
    // H18 T1：延迟合并读数（合并发生在结算之前；活跃场次点数前后必相等）
    deferredMergeAttempted: deferred.attempted,
    deferredMergeStepCount: deferred.steps.length,
    activeSceneId: deferred.activeSceneId,
    activeScenePointCountBeforeMerge: deferred.activeScenePointCountBefore,
    activeScenePointCountAfterMerge: deferred.activeScenePointCountAfter,
    activeSceneTouchingPointCountBeforeMerge: deferred.activeSceneTouchingPointCountBefore,
    activeSceneTouchingPointCountAfterMerge: deferred.activeSceneTouchingPointCountAfter,
    // H19·W2：概念点 → 成长偏移（新侧）＋与旧信条的并列视图
    growthLink,
    growthCompare,
    // H82·cv：删除／淘汰执行读数（三张清单各删掉几条；H92·sl 起只在长睡眠结算那一路非 0）
    pruned: prunedCounts,
    // H92·sl：睡眠结算读数（逐名单／逐步留名）；`null`＝本轮没有睡眠事实
    sleep: sleepReading,
    // H191·evw：事件层重放读数；`null`＝调用方没注入 `eventNounsOf`
    eventLayer,
  });

  if (request.logFile !== undefined) {
    const logFile = assertText(request.logFile, '回合末接线.logFile');
    appendWireLog(logFile, reading);
  }
  return reading;
}

/**
 * 追一行审计日志（JSONL）：一行一轮，只记**事实**（加了哪几句／跳了几句／当前计数）。
 * 写日志失败 ⇒ 抛（与状态落盘同口径：不静默）。
 * 〔H36·T1〕写由**装配点注入的写口**做（`SubconsciousIo.appendWireLog`），本件零 `node:fs` 写调用。
 */
export function appendWireLog(logFile: string, reading: TurnWriteReading): void {
  const line = `${JSON.stringify({
    schema: 'subconscious-wire-log/v1',
    at: reading.now,
    added: reading.added.map((item) => ({
      speaker: item.speaker, sentenceId: item.sentenceId, sceneId: item.sceneId,
      createdPoints: item.createdPointIds.length, hitPoints: item.hitPointIds.length,
    })),
    skipped: reading.skipped.length,
    detailCount: reading.detailCount,
    senseGroupCount: reading.senseGroupCount,
    sceneCount: reading.sceneCount,
    pointCount: reading.pointCount,
    createdPointCount: reading.createdPointCount,
    // F2 订正：结算读数（跨了几个日界／记了几条激活／推了几条 idle／结算后 ▓ 字数）
    dayBoundariesCrossed: reading.dayBoundariesCrossed,
    activatedSenseGroupCount: reading.activatedSenseGroupCount,
    ownActivatedSenseGroupCount: reading.ownActivatedSenseGroupCount,
    advancedSenseGroupCount: reading.advancedSenseGroupCount,
    settledAt: reading.settledAt,
    erodedChars: reading.erodedChars,
    atFloorCount: reading.atFloorCount,
    // H19·W2：概念点 → 成长偏移（10 维数组＋两句话结论；旧侧只记 id 清单，不记偏移——旧链不产偏移）
    conceptPointCount: reading.growthLink.conceptPointCount,
    creedCount: reading.growthLink.creedCount,
    growthOffset: reading.growthLink.offset,
    growthNote: reading.growthLink.note,
    oldCreedIds: reading.growthCompare.old.creedIds,
    // H19·W1：情绪标签（中文维名／`无情绪标签`；无数值）＋ gap ＋ 来源 ＋ 三条计数
    emotionTags: reading.emotionTags,
    emotionGap: reading.emotionGap,
    emotionSource: reading.emotionSource,
    taggedDetailCount: reading.taggedDetailCount,
    taggedPointCount: reading.taggedPointCount,
    alreadyTaggedCount: reading.alreadyTaggedCount,
    // H82·cv：删除／淘汰执行读数（三张清单各删掉几条；0 不等于「没有该删的」）
    pruned: reading.pruned,
    // 〔H92·sl〕睡眠结算：有没有跑、算不算长睡眠、五步各是什么状态、三张清单各删了什么（逐名单）
    sleep: reading.sleep === null ? null : {
      asleepSeconds: reading.sleep.asleepSeconds,
      isLongSleep: reading.sleep.isLongSleep,
      segment: reading.sleep.segment,
      longSleepSeconds: reading.sleep.longSleepSeconds,
      timeUnits: reading.sleep.settle.timeUnits,
      steps: reading.sleep.steps.map((step) => `${step.step}=${step.status}`),
      deletedSenseGroups: reading.sleep.prune.deletedSenseGroups,
      deletedDetailIds: reading.sleep.prune.deletedDetailIds,
      retiredPointIds: reading.sleep.prune.retiredPointIds,
      countsBefore: reading.sleep.countsBefore,
      countsAfter: reading.sleep.countsAfter,
      thirdLayerCreated: reading.sleep.thirdLayer.createdCount,
    },
  })}\n`;
  // 〔H36·T1〕写盘不经本件：交**装配点注入的写口**（`SubconsciousIo.appendWireLog` ⇒ `main.io.writeText('wire-log', …)`，
  // 原子写＝读旧文＋接上这一行后整份重写，行尾 `\n` 由上面的 `line` 自带 ⇒ 落盘字节与改前逐字相同）。
  // 缺注入 ⇒ `MissingSubconsciousIoError`（点名 `SubconsciousIo.appendWireLog`）；写失败 ⇒ 抛（不静默）。
  const io = requireSubconsciousIo('SubconsciousIo.appendWireLog');
  try {
    io.appendWireLog(logFile, line);
  } catch (error) {
    if (error instanceof MissingSubconsciousIoError) throw error;
    fail(`回合末接线日志写入失败（${logFile}）：${error instanceof Error ? error.message : String(error)}`);
  }
}

/**
 * **出话之后**那一版回合末接线的入参（`wireTurnEndWithReply`）：她的话在 `composeReplyFromReadings`
 * 返回之后才可得 ⇒ 产品入口的写入点必须落在**出话之后**，届时手里正好是这四个事实。
 */
export interface ReplyWireRequest {
  /** 新系统状态文件（产品路径＝`app/runtime/subconscious/state.json`）。 */
  readonly stateFile: string;
  /** 本轮时刻（绝对秒；调用方统一单位）。 */
  readonly now: number;
  /** 本轮用户句；`null`／空白＝这一轮用户没说（不拿空串占一个细节）。 */
  readonly userSentence: string | null;
  /** 她这一轮说的话；`null`／空白＝本轮没有她的话（如旧链出话、拒答）。 */
  readonly herWords: string | null;
  /**
   * 情境标记（在场者／地点／活动／天光；来自断面或世界）。〔H128·订正〕**改可选**：不传 ⇒ 由
   * `scene-scope.ts` 内部推（同 `TurnWriteRequest.scopes` 口径）；给了 ⇒ 逐项校验，坏值照旧抛。
   */
  readonly scopes?: readonly string[];
  /** 与上一轮之间是否中断（离线归来／休眠复苏／跨日；布尔事实）。**只供延迟合并**（H31 订正）。 */
  readonly interrupted: boolean;
  /** 〔H31 订正·判据①〕用户离线后重新上线（可选；缺省＝本轮不声明）。 */
  readonly onlineResumed?: boolean;
  /** 这段区间跨过几个日界（F2 订正；`0`＝同一天；由调用方按本地日历数好）。
   *  〔H96·sd 订正〕**可选**：不给 ⇒ 0（产品侧不再声明日界）；见 `TurnWriteRequest.dayBoundariesCrossed`。 */
  readonly dayBoundariesCrossed?: number;
  /** 本轮被打进材料的意群（F2 订正；回合首 `shadow-read.ts` 的交出值）。 */
  readonly activatedThisRound: readonly SenseRef[];
  /** 审计日志（JSONL）；不给 ⇒ 不写。 */
  readonly logFile?: string;
  /** 〔H19·W1〕这一轮写作时的情绪十维取值（选项同 `TurnWriteRequest.emotionCurrent`；不给 ⇒ 不写标签）。 */
  readonly emotionCurrent?: Readonly<Record<string, number>>;
  /** 〔H19·W1〕情绪十维翻译表（注入用）。〔H33·A2 订正〕给了 `emotionCurrent` 就**必须**给这一格，缺 ⇒ 抛并点名。 */
  readonly emotionDimensions?: readonly EmotionDimension[];
  /** 〔H33·A2 订正〕成长参数（数据件算好的对象，装配方注入）；缺 ⇒ 抛并点名 `TurnWriteRequest.growthParams`。 */
  readonly growthParams?: GrowthParams;
  /**
   * 〔H92·sl 订正〕**本轮的睡眠事实**（选项同 `TurnWriteRequest.sleep`；不给 ⇒ 原路结算、清理不发生）。
   * 产品 `/turn` 目前**没有**这一格的来源（`product-wire.ts` 已登记缺口）⇒ 产品链上恒不传。
   */
  readonly sleep?: TurnSleepFacts;
  /** 〔H191·evw〕事件层的内容名词取法（口径同 `TurnWriteRequest.eventNounsOf`；不给 ⇒ 事件层不发生）。 */
  readonly eventNounsOf?: (text: string) => readonly string[];
}

/**
 * **出话之后**接线：把「用户句」与「她的话」按出现顺序拼好交给 `wireTurnEnd`。
 *
 * 本件**只做拼装**：去重、入库判据、原子写、失败抛全在 `wireTurnEnd` 里（判据不复制第二份）。
 * 空句（`null`／空白）**不喂**——`ingestSentence` 要非空原文，空句＝这轮没有那句话。
 */
export function wireTurnEndWithReply(request: ReplyWireRequest): TurnWriteReading {
  if (typeof request !== 'object' || request === null) fail(`出话后接线入参须为对象：${JSON.stringify(request)}`);
  const sentences: WireSentence[] = [];
  if (typeof request.userSentence === 'string' && request.userSentence.trim() !== '') {
    sentences.push(Object.freeze({ text: request.userSentence, speaker: WIRE_SPEAKER_USER }));
  }
  if (typeof request.herWords === 'string' && request.herWords.trim() !== '') {
    sentences.push(Object.freeze({ text: request.herWords, speaker: WIRE_SPEAKER_HER }));
  }
  return wireTurnEnd({
    stateFile: request.stateFile,
    now: request.now,
    sentences,
    // 〔H128〕`scopes` 可选：给了才传（不给 ⇒ `wireTurnEnd` 走内部推导，与其它可选格同款）。
    ...(request.scopes === undefined ? {} : { scopes: request.scopes }),
    interrupted: request.interrupted,
    ...(request.onlineResumed === undefined ? {} : { onlineResumed: request.onlineResumed }),
    // 〔H96·sd〕日界数可选：给了才传（不给 ⇒ `wireTurnEnd` 按 0 处理，产品侧就是不声明）。
    ...(request.dayBoundariesCrossed === undefined ? {} : { dayBoundariesCrossed: request.dayBoundariesCrossed }),
    activatedThisRound: request.activatedThisRound,
    ...(request.logFile === undefined ? {} : { logFile: request.logFile }),
    // 〔H19·W1〕情绪标签：两笔写（回合末／出话后）都给同一份当时情绪 ⇒ 同一轮两句拿到**同一组**标签。
    ...(request.emotionCurrent === undefined ? {} : { emotionCurrent: request.emotionCurrent }),
    ...(request.emotionDimensions === undefined ? {} : { emotionDimensions: request.emotionDimensions }),
    ...(request.growthParams === undefined ? {} : { growthParams: request.growthParams }),
    // 〔H92·sl〕睡眠事实：给了才传（不给 ⇒ 原路结算，与改前逐字相同）。
    ...(request.sleep === undefined ? {} : { sleep: request.sleep }),
    // 〔H191·evw〕事件层注入：给了才传（不给 ⇒ 事件层整段不发生，与改前逐字相同）。
    ...(request.eventNounsOf === undefined ? {} : { eventNounsOf: request.eventNounsOf }),
  });
}

/** 文件的父目录（同仓写法：不依赖 `node:path` 的 `dirname`——`node-builtins.d.ts` 未声明它）。
 *  〔H36·T1〕建目录随写口一起搬进了 `core/main.ts:writeTextAtomic`（唯一落盘手负责 `.tmp` 的父目录）；
 *  本件不再用这个函数。 */
