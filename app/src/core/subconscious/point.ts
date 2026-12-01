/**
 * core/subconscious/point.ts —— 记忆点（钩子）**流式生成**（纯函数、零模型、零魔数、不落盘）
 *
 * ## 口径出处（不新造）
 * - `team/memory-v2-structure.md` **§五「记忆点（钩子）」**：
 *   - 「最小单位＝一个意群……词只是触点，不是点本身」；
 *   - 「**流式更新**：输入单位＝一句话；一句话进来先切成意群，再逐个意群去碰触点——命中则强化并绑上、
 *     把新说法加进触点集；不命中且够格 ⇒ 新建点（低强度起步）；不够格 ⇒ 只入空间不建点。
 *     **不做事后选择**，代表地位由反复碰撞自然长出」；
 *   - 「触点集的来源＝**积累，不是扩展**」：只有字面触点；每次某说法碰到这个点 ⇒ 把该说法记进触点集；
 *     **不做同义词表扩充**；
 *   - 「它带什么」：它自己（文本）／触点集／它绑着的那批细节／**强度（比例）**＋**最近点亮时刻（序）**；
 *   - 「**强度＝被点亮次数 ÷ 被碰到次数**（天然 0–1，不需要『每次涨多少』）」；比较强弱时先看最近有没有亮过（序）。
 * - 意群切分**不重实现**：直接调 T1 的 `splitSenseGroups`（`./sense-group.js`，H2 起切点守词边界）。
 * - 数据结构与构造器全部来自 S1 `./model.ts`（本件不复制其校验、不改它一行）。
 *
 * ## 纪律
 * - **零模型／零读数**：不 import 任何模型、网络、文件系统件；不读系统时钟（`now` 由调用方给）、不读环境、不取随机。
 * - **纯函数**：输入→**新 `Store`**，原 `Store` 与其内对象一律不动；同输入同输出（逐字相同）。
 * - **零魔数**：本件**没有**任何阈值／权重／分数／容量常数。判据只有两种：
 *   ① **序**（具体性按 `SIGNAL_ORDER` 排列，靠前者更具体）；
 *   ② **比例**（强度＝`hitCount ÷ seenCount`，天然 0–1，不存成字段）。
 *   本件出现的数字只有 `0`／`1`（＝比例端点、计数起点）与**数组下标**（含 U2 起点的中位下标 `⌊(n−1)/2⌋`），
 *   无一个是「拍出来的阈值」。
 * - **不静默**：每个意群都留一条 `PointDecision`（命中／新建／只入空间 ＋ 原因 ＋ 具体性读数）；
 *   T1 的 `flags`（含 `two-verbs`／`overlong`／`short-standalone`／`word-cut`）**原样带出**，不吞不改。
 * - **触点只积累、不主动扩**：触点串**只**来自「实际碰过这个点的那个意群原文」；
 *   本件**没有**同义词表、没有扩写、没有相似度、没有模型补漏。
 *
 * ## 建点节流（H3／U2 追加；只用**序**与**比例**，不设任何魔数）
 *
 * 判据序（先到先判；**同一份序也导出成 `THROTTLE_ORDER`**，外部仪器可据此复算）：
 * ① **触点命中 ⇒ `hit`**（原样；命中优先于一切节流）；
 * ② **不够格 ⇒ `space-only`**（`abstract`／`unjudged`；原有判据原样保留）；
 * ③ **触点集重叠（一方是另一方的子集）⇒ `merged`**（并入已有点，**不新建**；限**同情景**内，见下）；
 * ④ **短于本剧集意群长度中位数 ⇒ `space-only`**（长度**序**，不是字数阈值）；
 * ⑤ 否则 ⇒ `created`（原有行为）。
 *
 * - **③ 的判据＝「一方的触点集是另一方的子集」**（简报原话）：说法上的包含序 `a ⊑ b` ⇔ `b` 里含 `a`（b 说得更长、把 a 包在里面）；
 *   触点集 `A ⊑ B` ⇔ `A` 的**每条**说法都被 `B` 里某条包含住。判据＝`{新意群原文} ⊑ 点的触点集`
 *   **或** `点的触点集 ⊑ {新意群原文}`（任一方向），且两侧都非空（空触点集无「重叠」可言，也不许吞并一切）。
 *   **两个方向不是对称的**（结构性事实，不是特判）：
 *   - **反向那一支**（点的每条触点都是新意群原文的子串）⇒ 字面命中已经发生（`literalTouchOf` 非空）⇒ 走①，轮不到③；
 *   - **正向那一支**（新意群原文被某条触点包含住＝「新说法是旧说法的一段」）⇒ 字面命中**不发生**
 *     （本文件的命中判据是「触点 ⊆ 意群」，方向相反）⇒ 这正是③实际生效的情形：
 *     **同一件事换个更短的说法再来一次，不再另建一个点，并进原点上**。
 *   并入动作（`team/memory-v2-structure.md` §十二.2「合并文本＝原文拼接（按出现顺序），不重写、不生成」）：
 *   文本＝**原文拼接**（按到达序＝流式序；**不插分隔符、不改写**）；触点集 ＋该说法；绑定 ＋该句（同句去重）；
 *   `hitCount` **不动**（并入不是点亮）、`lastLitAt` **不写**；`seenCount` 与本句其它已有点同口径 ＋1。
 *   多个候选点时取**序**：被包含住的触点串**最长**者（长的更具体，与 `hits` 的排序同一把尺），同长按点 id 升序。
 * - **④ 的中位数**：本剧集意群长度全集 ＝ `Store.senseGroups`（已入库的）∪ 本句新切的长度；
 *   取法＝**序**：长度升序后取下标 `⌊(n−1)/2⌋`（**下中位数**；不取平均，免造出「长度＝12.5」这种不存在的值）。
 *   空集 ⇒ `null`（无中位 ⇒ 该判据不生效，**不发明默认值**）。
 *   缺口申报：`Store` **没有**「剧集」字段（无 episode id）⇒「本剧集」只能落到「整个 `Store` 的 `senseGroups` ∪ 本句」；
 *   跨剧集时中位数会被上一剧集的长度带走。如实申报，不偷偷按句／按时间分桶。
 * - **「同情景」的判据（〔2026-11 架构对齐〕**只剩一条证据**，原文两条已废）**：
 *   ~~a. 标记相交：点的情景标记 ∩ 本意群 `scopes` 非空~~ ⇒ **已删**（缺「中间无中断」这半条，会跨情景合并，
 *      与 `team/memory-v2-structure.md` §4「成云判据＝共享情境标记＋中间无中断」冲突）；
 *   b. **同云**（**唯一判据**）：`Store.scenes` 里存在一朵云，其 `detailIds` 同时含**本句**与**点的某个绑定句**
 *      （§四「情景只做一件事：把细节吸成一朵云」；云本身在中断处断开 ⇒ 含「无中断」）。
 *   不成立 ⇒ 不同情景 ⇒ **不合并**（保守侧）。冷启动（无 `scenes`）⇒ 情景证据缺失 ⇒ 不合并，留在读数里。
 *   ⚠️ **订正 H31·E3 之后的一处论证要撤回**：本文原写「同云天然含无中断」——**这句只对「云怎么划」成立，
 *   不对「本句是否同情景」成立**：`ingest.ts` 的断开口径目前只有在线翻转＋跨日，没有「换地点／换个事」；
 *   所以「同云」仍是**近似**的同情景，不是严格判据。真判据要等断开口径补齐（登记，不在本件改）。
 * - **③ 与 ④ 的先后**：③ 在前。理由：③ **根本不建点**（与④同向），且触点包含是**正向证据**、长度只是**序**。
 *
 * ## 订正 F3（2026-10-27）：判据偏「她的话」——通道缺三类，已补〔旧文一字不删，以本段为准〕
 *
 * **症状（`app/reports/h7-realrun.md` §2 真跑读数）**：points 14／details 10，来源＝她 12／用户 2；
 * 用户句 6 个意群里 5 个只入空间 ⇒「用户的话碰不到任何点」。
 *
 * **实测病因（本件自测，仪器 `_tmp/h8u/probe.mjs`，读数见 `app/reports/h8-userpoints.md`）**：
 * 不是抽象词判据误伤（用户句被判 `abstract` 只 1 群），也不是切分把她的话切碎（8 群，长度 3–10 字，`flags` 无红），
 * 而是**具体性信号的通道不全**：旧四类里 `number`／`body-sense` 是「字出现即有」，`action-verb` 是 66 词事件表，
 * `proper-name` 缺省空表（仓内无表）⇒ **时间（去年／明天）、人物（妈妈／朋友）、地点（在山里）这三类
 * 在她的话与用户的话里同样具体的成分，旧判据一个都不认**。用户句正是靠这些成分承载具体性（「去年那间小屋」
 * 「我明天要去开会」），她的话则常带动作词（说／看／想）⇒ 判据看上去「偏她的话」，实为**成分通道偏**。
 *
 * **订正内容**（判据本体，不放宽到「什么都建点」）：
 * - `SIGNAL_ORDER` 由四类扩到七类，**新增三类排在设计件原有四类之后**（`place`／`person`／`time`）：
 *   设计件给的序（专名／地名／数字／身体感官／动作动词）**一位不改**，新类只能挂尾（不擅自插进设计序）。
 * - 三类的口径与出处（全部闭类、有出处，**不自造开放词表**）：
 *   - `time`＝相对时间词，**逐字照** `app/src/core/init/prose-events.ts` 的 `TIME`（四要素提取用的同一张表）；
 *   - `place`＝**窄口径**：只认 `在／到／去了／回到／来自／从` 后短语内含地点语素字者，
 *     语素字集逐字照同件的 `PLACE_CUE`，「先排除的抽象名词」逐字照同件的 `NOT_PLACE`。
 *     **不用裸字扫描**：否则「时间」「大家」「市场」会被当地点（放宽到乱建点）；
 *   - `person`＝人物称呼，逐字照 `app/data/word-class.json` 的 `classes.entity.words`，
 *     **去掉人称代词**（我／你／他／她／我们／你们／他们／她们）——同该件 `classes.function.source`
 *     写明的「去代词」口径。留着代词等于「有『我』就建点」＝乱建点。
 * - `qualified` 的语义不变：仍是「命中任意一类具体信号」（`signals.length > 0`），**不新增阈值、不新增分数**；
 *   `abstract`／`unjudged` 两档照旧不够格。
 *
 * **如实申报（不掩盖）**：
 * 1. **「物」这一类仍未实现**：仓内没有可枚举的物名词表（`properNames` 同理，靠调用方给）⇒ **缺依据**，
 *    本件不自造（见报告未决节）。用户句里「小屋」「雪」「电影」这类物名词目前只能经 `action-verb`／`time`
 *    等邻类间接落格。
 * 2. **同源两份**：`TIME`／`PLACE_CUE`／`NOT_PLACE` 的原文在 `core/init/prose-events.ts`（未导出），
 *    本件**逐字搬用一份**——本单写域不含 `app/src/core/init/**`，不能上收为导出；**记为债**（应上收进
 *    `app/data/word-class.json` 做单一事实源，与本件既有的「抽象词表逐字照抄」同一处置）。
 * 3. **判据不看说话人**（结构性事实）：`growPoints`／`judgeSpecificity` 的入参里**没有 speaker**
 *    ⇒ 逐字相同的两段内容必然同判。故「用户句 vs 她的话内容几乎相同 ⇒ 建点数差 ≤1」这条断言
 *    **对判据本身不敏感**（改前也成立）；能抓到本偏置的是**通道覆盖率**（哪些具体成分旧判据不认），
 *    两者在报告里分开给读数。
 *
 * ## 团队构造·可调（设计件未给的，逐条标出来，供核验方复核）
 * 1. **「够格」的判据＝正向证据**（简报原文「专名／地名／数字／身体感官／动作动词 ＞ 抽象词；抽象词不建点」）：
 *    本件把它落成**三类读数 ＋ 一条判据**——
 *    - `concrete`（具体）：命中 `SIGNAL_ORDER` 里任意一类信号 ⇒ **够格**；
 *    - `abstract`（抽象）：无具体信号、但命中抽象词表（`ABSTRACT_STATE_WORDS`）⇒ **不够格**（简报明文）；
 *    - `unjudged`（未判）：两类都不命中 ⇒ 也**不够格**（无正向证据不建点——「不做事后选择」的保守侧）。
 *    **未判不等于抽象**，故读数里分开记，不合并。
 * 2. **信号表的来源**（本件不自造开放词表，全部可枚举闭类）：
 *    - `action-verb`：**复用 T1 的判据** `checkActiveVerbs().verbs`（词表＝`app/data/word-class.json` 的
 *      `classes.event.words`，有出处，见 `sense-group.ts` 文件头）；**外加**调用方给的 `actionVerbs`
 *      （事件词表只有 66 词，`踩`／`搓`／`蹭`／`绕` 一类不在表内 ⇒ **缺依据**，本件不自造，
 *      同 T1 的 `lexicon` 模式：调用方有表就给，缺省＝只认事件词表）；
 *    - `abstract`：`app/data/word-class.json` 的 `classes.state.words`（情绪／状态词 38 词，**逐字照抄**；
 *      该件 `source` 写明其来处＝`prose-events.ts` 的 `FEELING`＋情绪十维名）；
 *    - `number`：**闭类字符集**（阿拉伯数字 0–9／全角 0–9 ＋ 汉语数字字「零一二三四五六七八九十百千万亿两」，
 *      汉语数字字是闭类，可枚举）；扫描前用 T1 的 `segmentWords` **遮掉内置词表命中的多字词**
 *      （`一起`／`一直`／`一边` 等不是数字），故不会把副词误当数字；
 *    - `body-sense`：**闭类字符集**（身体部位／感官器官字 20 个，见 `BODY_SENSE_CHARS`）——
 *      设计件**没给**这张表（**缺依据**，见报告未决节），本件按「可枚举闭类、行为可逐字复核」标 `团队构造·可调`；
 *    - `proper-name`（专名／地名）：仓里**没有**地名词表，本件**不自造**——
 *      由**调用方**经 `PointGrowRequest.properNames` 给（同 T1 的 `lexicon` 模式），缺省空表＝该类信号**未启用**。
 *      这是本件唯一「按设计件要求存在、但仓内无依据落地」的信号，已在报告里如实申报。
 *    - `place`／`person`／`time`（**F3 订正新补**，见文件头「订正 F3」）：`place`←`prose-events.ts` 的
 *      `PLACE_CUE`＋`NOT_PLACE`（窄口径，`在／到` 后短语）；`person`←`word-class.json` 的 `classes.entity`
 *      去人称代词；`time`←`prose-events.ts` 的 `TIME`（相对时间词）。三类同源两份，记债（应上收进 `app/data`）。
 *      **物类（object）仍是缺依据**：仓内无可枚举物名词表，本件不自造。
 * 3. **抽象词先遮后扫**：判 `number`／`body-sense` 前先把抽象词原位遮成不可命中字符（长度不变 ⇒ 偏移不变），
 *    故「心疼」这类**抽象词**不会因含身体字（`心`）而被误判成具体。
 * 4. **触点的初始内容**：新建点的触点集＝**该意群原文**（一条）。理由＝§五「把该说法记进触点集」：
 *    新点是被「这个说法」碰出来的，那个说法就是它自己的原文；这也是**第二次听到同一说法必命中**（不再新建点）
 *    的充要条件（验证项③）。**不是**同义词扩展。
 * 5. **`seenCount` 的口径**（设计件只说「被碰到次数」，未说谁算「碰到」）：本件取**逐点逐意群计一次**——
 *    每来一个意群，库里**当时已存在**的每个点 `seenCount + 1`（都拿这个意群碰了一次），命中的再加 `hitCount + 1`。
 *    另一读法「只在命中时 seen+1」会让 `hitCount ≡ seenCount`、强度恒为 1（设计件「天然 0–1」即失效），故不取；
 *    两种读法的数值差异在报告里并列给出，供裁。新建点按简报 `seenCount=1, hitCount=1`。
 * 6. **`lastLitAt` 只写「命中的点」**：§五 说它是「**最近点亮**时刻」，未点亮的点写它就成了「假装亮过」；
 *    故未命中的点 `lastLitAt` 原样保留（含 `null`＝从未点亮）。
 * 7. **绑定目标＝句 id**：`SenseGroup` **没有 id 字段**（S1 意图群身份＝`sentenceId@start`），而 `MemoryBinding`
 *    只有 `{detailId}`／`{pointId}` 两种形状 ⇒ 本件把意群**绑到它所属的那句 `Detail`**（`{detailId: sentenceId}`，
 *    去重）。这是接口缺口下的唯一可表达选择，已在报告未决节申报；不新造第三种绑定形状（那要改 S1）。
 * 8. **点 id 是派生标签**：`point:<sentenceId>#<start>`（沿用 `ingest.ts` 的 `${sentenceId}#${start}` 口径）。
 *    理由：`id` 必须由调用方数据决定才可复现（不取时钟、不取随机），「造出它的那个意群」是它的天然身份。
 *
 * ## 已知接口缺口（如实申报，不在本件偷偷补 model.ts）
 * `model.ts` 只提供 `storeAddPoint`（**追加**、拒重 id），**没有**「替换／更新某个记忆点」的公开操作；
 * 而命中强化（`hitCount`／`seenCount`／`bindings`／`touchpoints`／`lastLitAt` 都会变）必须就地更新。
 * 本件因此在文件内用 `replacePoints()` 组合出**新且冻结**的 `Store`（只读替换，原 `Store` 与原 `MemoryPoint`
 * 对象都不动），返回前跑 `assertStore()` 自证形状合法——与 `ingest.ts` 的 `replaceScene()` 同一处置，同一缺口。
 *
 * ## 与 T3（`touch.ts`）的边界
 * 触点匹配（字面包含）在 T3 的 `touch.ts` 里；**本轮 T2 不写那个文件**（那是 T3 的写域），
 * 故本件内保留一处**最小字面匹配** `literalTouchOf()`（8 行）供自己用，**不对外导出**、不构成第二套 API。
 * T3 落地后本件应改为委托它；口径逐字相同：意群文本 `includes` 触点串即命中，不设分数、不设长度下限。
 *
 * ## 订正 G1（H15，2026-10-27）：**按需生成——够用就不加**〔上文一字不删，以本段为准〕
 *
 * **症状（`app/reports/h14-converge.md` §1 实测）**：50 轮五段新建点 `44／26／43／33／60`，末段 ≥ 首段 ⇒ 发散。
 * **根因**：上文①的命中判据是「**整条触点串是意群的子串**」；自然语言极少把上一句整条逐字复述 ⇒ 几乎每个意群都「碰不到」⇒
 * 近乎每句一建。触点集里存的是整句原文（团队构造·可调第 4 条），于是这条判据在真实对话里恒不命中。
 *
 * **依据（`team/memory-v2-structure.md` §五，2026-10-27 设计变更，不是补丁）**：
 * 「**点按需生成：够用就不加。**能被已有点钩住 ⇒ 只强化／绑定／积累说法，**不新建**；**钩不住**（与**情景内**已有点的触点无交集）
 * 且够格 ⇒ 才新建；**跨情景高度关联 ⇒ 在上一层产生关联点**，不合并下层。」
 *
 * **订正内容（只改「怎么算钩住」与「拿谁去钩」，其余判据序原样）**：
 * 1. **触点交集**（代替整条包含）：候选点与意群之间只要有**字面相交**就算钩住。判据**不再本件自写**，
 *    改为**委托 T3** 的 `matchTouchpoints`（`./touch.js`，P2 订正口径）：整条说法命中 **或** 与说法有一段
 *    ≥ `MIN_LITERAL_FRAGMENT_CHARS`（＝2，来历见 `touch.ts` 文件头，不是本件拍的常数）的公共字面片段 ⇒ 命中。
 *    仍是纯字面：没有同义词表、没有词干化、没有相似度分数。
 * 2. **候选范围＝当前情景内的意群层点**（不是全库）：用既有的 `sharesSceneWithPoint`（**同云**；标记相交那一支已删）筛。
 *    〔H31·E3 第 2 版曾把候选放宽到全库，已按核验方驳回撤回；本条即现状，见文末「订正 H31·E3」〕
 *    上层点（`sentence`／`concept`）照旧一字段不动（P2 的跨级绑定约束）。
 * 3. **有交集 ⇒ 强化该点、绑上、把该说法（意群原文）记进触点集**，**不新建**；一个意群可同时钩住多个点（T3 口径）。
 * 4. **无交集**且够格 ⇒ **才**新建（⑤ 短于中位数仍只入空间）。**同一情景内新点数量不设上限**——
 *    本件没有「每情景最多 N 个点」这类人为上限，新建只由「无交集」驱动。
 * 5. **`seenCount` 口径随之订正**（上文团队构造·可调第 5 条的「每个已有点都 +1」不再成立）：
 *    「碰到」＝**被检查过**⇒ 只有**当前情景内的意群层点**每意群 `+1`；情景外的点**不参与检查、不计数**
 *    （它没被拿去碰，就不算碰到）。命中的那些再加 `hitCount + 1`。
 *
 * **如实申报**：本仓库的日程（`_tmp/h14/schedule.mjs` 同款）里每组 `scopes` 恒含 `地点=`／`聚落=` 两条基线标记
 * ⇒ **旧口径**（标记相交还在时）里「情景判据 a」几乎恒真，本订正的「情景内」过滤在那份日程下**接近不生效**
 *    （读数见 `app/reports/h15-on-demand.md`）。
 *    ⚠️ **2026-11 删掉 a 之后，那条读数已过期**：过滤从此真的由「同云」决定，h15 的「接近不生效」结论**不得再引**；
 *    新的过滤强度**未测**（登记为待测，不拿旧数顶）。收敛是否由「交集」而非「情景过滤」带来，仍要分开给读数。
 *
 * **零魔数**：本订正**没有新增**任何数字；`2` 是 T3 已导出常量 `MIN_LITERAL_FRAGMENT_CHARS`（它自己的来历写在 `touch.ts`）。
 *
 * ## 订正 H31·E3（H31）：**候选范围仍＝本情景内；全库扩写已撤回**〔上文一字未删，以本段为准〕
 *
 * **判据现状＝上一节（G1）一字未改**：触点匹配候选＝**本情景内的意群层点**（`sharesSceneWithPoint` 筛），
 * 不是全库比较。本节只记 E3 的口径历史与读数，供核验方按条文复核。
 *
 * **第 2 版做过什么（已撤回，不是「没发生过」）**：把 ② 的触点匹配候选由「本情景内」放宽到
 * **全库意群层点**（并入 ④ 仍限本情景），理由是跨日断景下「每朵新云的第一句看不到前几天的点」——
 * 同一说法换一天再来一次就再建一个点，且情景外的点不参与命中 ⇒ 该句拿不到绑定 ⇒ 细节从所有点上不可达。
 * 该版实测：跨日断景 7 朵云下 **27 点／0.321／覆盖 79=79**。
 *
 * **为什么撤回**：核验方驳回（`app/reports/h31-verify-e3-r2.md`）——E3 手段原文是「同一情景内，若新意群与
 * 本情景任一已有点有任意触点交集（**不是全库比较**），即并入不新建」；放宽候选范围属**口径变更**，
 * 核验方只能核、不能批改口径 ⇒ 本件撤回，恢复 G1 的「本情景内」候选。
 *
 * **撤回后的实测（`_tmp/h31t/e3-throttle.mjs`，同剧本 84 句；读数见 `app/reports/h31-throttle.md`）**：
 * - 产品现状（日界事实恒 0 ⇒ 情景恒 1）：22 意群／5 整句／0 概念＝**27 点／0.321**，覆盖 79=79；
 * - 按 E1 口径跨日断景（7 朵云）：**97 点／1.155**，覆盖 **79→67**（前有后无 12 条）。
 * ⇒ **在本条文的手段下（不是全库比较），E1 口径的 <0.5 达不到**：情景内的「≥2 字公共字面片段」等价类
 * 按云各算一份点，意群层与（由意群层长出的）整句层都随云数增长；同时新云第一句拿不到跨云绑定 ⇒ 覆盖也掉。
 * 这只是**读数**，不是结论、也不自证「已达标」；要不要改口径（授权把复用扩到全库）由所有者裁定，
 * 本件不自行放宽，也不把「单情景下 0.321」充当达标配置。
 */
import {
  assertMemoryPoint,
  assertStore,
  makeMemoryPoint,
  type MemoryPoint,
  type SenseGroup,
  type Store,
} from './model.js';
import {
  checkActiveVerbs,
  segmentWords,
  splitSenseGroups,
  type SplitFlag,
} from './sense-group.js';
import { matchTouchpoints } from './touch.js';

// ─────────────────────────────────────────────────────────────────────────────
// 词表／字符集（全部可枚举闭类；见文件头第 2 条）
// ─────────────────────────────────────────────────────────────────────────────

/**
 * 具体性信号的**序**（靠前者更具体；序即判据，不设权重、不设分数）。
 * 逐字对简报：「专名／地名／数字／身体感官／动作动词 ＞ 抽象词」——**前四类一字未动、相对序不变**。
 * 后三类（`place`／`person`／`time`）是 F3 订正新补的**通道**（订正缘由见文件头「订正 F3」）：
 * 设计件没给这三类的序 ⇒ 一律**挂尾**，不擅自插进设计序（序只影响 `topSignal` 读数，不影响 `qualified`）。
 */
export const SIGNAL_ORDER = Object.freeze([
  'proper-name',
  'number',
  'body-sense',
  'action-verb',
  'place',
  'person',
  'time',
] as const);

/** 具体性信号名（序见 `SIGNAL_ORDER`）。 */
export type SpecificitySignal = (typeof SIGNAL_ORDER)[number];

/**
 * 抽象词表＝`app/data/word-class.json` 的 `classes.state.words`（38 词，**逐字照抄**）。
 * 该件 `source`：情绪标签来源（`app/src/core/init/prose-events.ts` 的 `FEELING` ＋情绪十维名）。
 * 用途**只**用于判「抽象」这一档——命中它且**无**具体信号 ⇒ 不够格（简报「抽象词不建点」）。
 */
const ABSTRACT_STATE_WORDS: readonly string[] = [
  '开心', '高兴', '快乐', '难过', '伤心', '委屈', '害怕', '紧张', '安心', '温暖', '暖和', '冷', '累',
  '生气', '愤怒', '失望', '幸福', '害羞', '尴尬', '踏实', '孤单', '心疼', '平静', '舒服', '难受',
  '兴奋', '想哭', '感动', '喜悦', '悲伤', '接纳', '厌恶', '恐惧', '惊讶', '期待', '趋近', '疏离', '好',
];

/**
 * 数字字符集（**闭类**，可枚举）：阿拉伯半角／全角 0–9 ＋ 汉语数字字。
 * 汉语数字字十三个：零一二三四五六七八九十百千万亿两。
 * 扫描前先用 T1 的 `segmentWords` 遮掉内置词表命中的**多字词**（`一起`／`一直`／`一边` 不是数字）。
 */
const NUMBER_CHARS = '0123456789０１２３４５６７８９零一二三四五六七八九十百千万亿两';

/**
 * 身体部位／感官器官字（**闭类**，20 字）。**设计件未给这张表 ⇒ 缺依据**（见报告未决节）；
 * 本件只取「可枚举、行为可逐字复核」的闭类字符集，标 `团队构造·可调`，不扩、不引同义词。
 */
const BODY_SENSE_CHARS = '手脚脸眼头腰背腿嘴耳鼻心肩牙舌脖肚嗓掌指膝肘';

/** 点 id 的默认前缀（`团队构造·可调`，见文件头第 8 条）。 */
export const DEFAULT_POINT_ID_PREFIX = 'point';

// ─────────────────────────────────────────────────────────────────────────────
// F3 新增的三类通道（全部闭类、有出处；见文件头「订正 F3」；**物类缺依据，未实现**）
// ─────────────────────────────────────────────────────────────────────────────

/**
 * 相对时间词（**闭类**）——**逐字照** `app/src/core/init/prose-events.ts` 的 `TIME`（该件用于四要素提取）。
 * 同源两份，记债：应上收进 `app/data/word-class.json`（该件尚未有 `time` 类）。
 * 命中即记 `time` 信号；**不换算**成绝对日期（与该件「原样取用」同口径）。
 */
const TIME_WORDS_RE =
  /(?:去年|今年|前年|明年|去年底|年初)(?:的)?(?:冬天|夏天|春天|秋天|初|底|末)?|(?:上|这|下)(?:个)?(?:周|星期|月)|(?:昨天|今天|明天|前天|后天|当晚|那天|那晚|那年|那时|当时|后来|从前|以前|曾经|小时候|童年|上次|这次|第一次|第二天|次日|周末|凌晨|清晨|早上|上午|中午|下午|傍晚|晚上|夜里|半夜|深夜|多年|当年)|[\d一二三四五六七八九十百]+(?:年|月|日|岁)(?:前|底|初|的时候)?/u;

/**
 * 地点语素字（**闭类**）——**逐字照** `app/src/core/init/prose-events.ts` 的 `PLACE_CUE`。
 * 只在「在／到／去了／回到／来自／从」之后的短语里用（窄口径）；**不做裸字扫描**
 * （否则「时间」「大家」「市场」会被错判成地点 ⇒ 放宽到乱建点）。
 */
const PLACE_CUE_CHARS = '家里园校院馆店场站楼房室厅间街路镇村市厂司台港岛山河湖海';

/** 「在／到」的宾语里属于抽象名词的，先于地点判定排除——**逐字照** `prose-events.ts` 的 `NOT_PLACE`。 */
const NOT_PLACE_WORDS: readonly string[] = [
  '记忆', '印象', '梦', '心里', '心中', '电话', '视频', '网上', '一起', '时候', '此', '一切',
  '这件事', '那件事', '手中', '眼里',
];

/** 取「在／到／回到…」后短语的同一形状（**逐字照** `prose-events.ts` 的 `PREP_PLACE`）。 */
const PREP_PLACE_RE = /(?:在|到|去了|回到|来自|从)([^，。！？；、\s]{1,10})/gu;

/**
 * 人物称呼（**闭类**）——`app/data/word-class.json` 的 `classes.entity.words`，**去掉人称代词**
 * （我／你／他／她／我们／你们／他们／她们）；去代词的口径照该件 `classes.function.source` 的原话。
 * 留代词等于「有『我』就建点」＝乱建点，故不留。
 */
const PERSON_WORDS: readonly string[] = [
  '妈妈', '爸爸', '父母', '奶奶', '爷爷', '外婆', '外公', '姥姥', '姥爷', '姐姐', '妹妹', '哥哥', '弟弟',
  '朋友', '同学', '同事', '老师', '邻居', '室友', '老板', '医生', '护士', '孩子', '女儿', '儿子',
  '男朋友', '女朋友', '爱人', '丈夫', '妻子', '对象', '家人',
];

/**
 * 「在／到…」后短语里落出一个**地点**（`null`＝没有）：先遮 `NOT_PLACE_WORDS`（长度不变 ⇒ 偏移不变），
 * 再按 `PREP_PLACE_RE` 逐个别宾语判：时间词不算地点（同 `prose-events.ts:pickPlace`），含地点语素字才算。
 * 返回命中的那个宾语（读数用；不是分数）。
 */
function placePhraseOf(text: string): string | null {
  const masked = maskSpans(text, NOT_PLACE_WORDS);
  for (const match of masked.matchAll(PREP_PLACE_RE)) {
    const raw = match[1] as string;
    if (TIME_WORDS_RE.test(raw)) continue;
    for (const char of PLACE_CUE_CHARS) if (raw.includes(char)) return raw;
  }
  return null;
}

/**
 * 建点节流的**判据序**（先到先判；字符串即判据名，外部仪器可用它对账读数的顺序）。
 * 见文件头「建点节流」节：命中 → 不够格 → 触点包含并入 → 短于中位 → 建点。
 */
export const THROTTLE_ORDER = Object.freeze([
  'hit',
  'not-qualified',
  'touch-containment-merge',
  'shorter-than-episode-median',
  'create',
] as const);

/** 节流判据名（序见 `THROTTLE_ORDER`）。 */
export type ThrottleCriterion = (typeof THROTTLE_ORDER)[number];

// ─────────────────────────────────────────────────────────────────────────────
// 具体性判定（序，不是数）
// ─────────────────────────────────────────────────────────────────────────────

/** 一个意群的具体性读数（外部仪器可逐项复算，不必读本件内部）。 */
export interface SpecificityReading {
  readonly text: string;
  /** 命中的信号（按 `SIGNAL_ORDER` 排序；去重）。 */
  readonly signals: readonly SpecificitySignal[];
  /** 最具体的那个信号（`signals[0]`）；无则 `null`。 */
  readonly topSignal: SpecificitySignal | null;
  /** 命中的抽象词（按词表序；去重）。 */
  readonly abstractWords: readonly string[];
  /**
   * 三档之一（见文件头第 1 条）：`concrete`＝有具体信号（够格）／`abstract`＝只有抽象词（不够格）／
   * `unjudged`＝两类都不命中（不够格；**不等于**抽象）。
   */
  readonly kind: 'concrete' | 'abstract' | 'unjudged';
  /** 是否够格建点：**当且仅当** `kind === 'concrete'`（正向证据，不设阈值）。 */
  readonly qualified: boolean;
}

/** 把一串词原位遮成不可命中字符（长度不变 ⇒ 偏移不变）；长词优先、同级按字典序（可复现）。 */
function maskSpans(text: string, words: readonly string[]): string {
  let masked = text;
  const ordered = [...words].sort((a, b) => b.length - a.length || (a < b ? -1 : a > b ? 1 : 0));
  for (const word of ordered) {
    if (word === '') continue;
    const filler = '\u0001'.repeat(word.length);
    let from = 0;
    for (;;) {
      const at = masked.indexOf(word, from);
      if (at < 0) break;
      masked = masked.slice(0, at) + filler + masked.slice(at + word.length);
      from = at + word.length;
    }
  }
  return masked;
}

/**
 * 词表命中区（长度 ≥2 的 `known` 词段）——数字／身体字扫描时要跳过这些位置。
 * 依据＝T1 的 `segmentWords`（内置闭类表 ∪ 调用方 `lexicon`），不另立词表。
 */
function wordCovered(text: string, lexicon: readonly string[] = []): readonly boolean[] {
  const covered: boolean[] = new Array<boolean>(text.length).fill(false);
  for (const span of segmentWords(text, lexicon)) {
    if (!span.known || span.end - span.start < 2) continue;
    for (let i = span.start; i < span.end; i += 1) covered[i] = true;
  }
  return covered;
}

/**
 * 判一个意群/文本的**具体性**（纯函数；序判据，无阈值、无分数）。
 *
 * 判定序（先到先得，阅后即焚地只留结论）：
 * ① 专名／地名：`properNames` 里任一串被文本包含（**调用方给**；缺省空表＝该类未启用）；
 * ② 抽象词：`ABSTRACT_STATE_WORDS` 里任一被包含 → 记 `abstractWords`；
 * ③ 数字：抽象词被遮后，未被词表覆盖的位置出现数字字符；
 * ④ 身体感官：抽象词被遮后出现 `BODY_SENSE_CHARS` 里的字；
 * ⑤ 动作动词：复用 T1 的 `checkActiveVerbs`（事件词表，有出处）；
 * ⑥ 地点（F3）：`placePhraseOf` —— `在／到…` 后短语含地点语素字且不是时间词／抽象名词（窄口径）；
 * ⑦ 人物（F3）：`PERSON_WORDS`（`classes.entity` 去人称代词）；
 * ⑧ 时间（F3）：`TIME_WORDS_RE`（相对时间词，逐字照 `prose-events.ts` 的 `TIME`）。
 * ⑥⑦⑧ 都不引入阈值、不引入分数：命中即记一条信号（与 ③④⑤ 同一种判据形态）。
 */
export function judgeSpecificity(
  text: string,
  options: {
    readonly properNames?: readonly string[];
    readonly lexicon?: readonly string[];
    readonly actionVerbs?: readonly string[];
  } = {},
): SpecificityReading {
  const properNames = (options.properNames ?? []).filter((name) => name.length > 0);
  const lexicon = (options.lexicon ?? []).filter((word) => word.length >= 2);
  const actionVerbs = (options.actionVerbs ?? []).filter((word) => word.length > 0);

  const hits: SpecificitySignal[] = [];

  if (properNames.some((name) => text.includes(name))) hits.push('proper-name');

  const abstractWords = ABSTRACT_STATE_WORDS.filter((word) => text.includes(word));

  // 抽象词先遮（长度不变），再扫数字／身体字：`心疼` 不会因含 `心` 被误判成具体。
  const masked = maskSpans(text, ABSTRACT_STATE_WORDS);
  const covered = wordCovered(text, lexicon);

  let number = false;
  let body = false;
  for (let i = 0; i < masked.length; i += 1) {
    if (covered[i]) continue;
    const ch = masked.charAt(i);
    if (NUMBER_CHARS.includes(ch)) number = true;
    if (BODY_SENSE_CHARS.includes(ch)) body = true;
  }
  if (number) hits.push('number');
  if (body) hits.push('body-sense');
  if (checkActiveVerbs(text).verbs.length > 0 || actionVerbs.some((verb) => text.includes(verb))) hits.push('action-verb');
  // ⑥⑦⑧ F3 补的三类通道（见文件头「订正 F3」）：人物／地点／时间在用户句与她的话里同样具体。
  if (placePhraseOf(text) !== null) hits.push('place');
  if (PERSON_WORDS.some((word) => text.includes(word))) hits.push('person');
  if (TIME_WORDS_RE.test(text)) hits.push('time');

  const signals = Object.freeze(SIGNAL_ORDER.filter((signal) => hits.includes(signal)));
  const kind: SpecificityReading['kind'] =
    signals.length > 0 ? 'concrete' : abstractWords.length > 0 ? 'abstract' : 'unjudged';
  return Object.freeze({
    text,
    signals,
    topSignal: signals.length === 0 ? null : (signals[0] as SpecificitySignal),
    abstractWords: Object.freeze([...abstractWords]),
    kind,
    qualified: kind === 'concrete',
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// 强度（比例，不存字段）
// ─────────────────────────────────────────────────────────────────────────────

/**
 * **强度＝`hitCount ÷ seenCount`**（§五「被点亮次数 ÷ 被碰到次数」，天然 0–1；**不存成字段**）。
 * `seenCount === 0` ⇒ 比例**未定**，返回 `null`（不发明值）。本件不产生 `seenCount = 0` 的点，
 * 该分支是防御（供外部仪器复用）。
 */
export function pointStrength(point: MemoryPoint): number | null {
  if (point.seenCount === 0) return null;
  return point.hitCount / point.seenCount;
}

// ─────────────────────────────────────────────────────────────────────────────
// 触点匹配（**G1 订正：委托 T3 `touch.ts` 的 `matchTouchpoints`**；本件不再自存一份）
// ─────────────────────────────────────────────────────────────────────────────

/**
 * 〔G1 订正〕原函数 `literalTouchOf()`（整条触点串 `includes` 即命中）**已删除**——
 * 文件头末节早就写明「T3 落地后本件应改为委托它」，G1 正是那一步：命中判据改为 T3 的
 * `matchTouchpoints`（整条命中 ∪ ≥2 字公共字面片段），候选范围＝**本情景内的意群层点**（G1 口径；
 * H31·E3 第 2 版曾放宽到全库、已按核验方驳回撤回，见文件头「订正 H31·E3」）。
 * 删掉而不是留着不用：留一份私有判据就多一处口径漂移点。
 */

// ─────────────────────────────────────────────────────────────────────────────
// 建点节流（U2）：中位长度／同情景／触点包含（全部纯函数、只用序与比例）
// ─────────────────────────────────────────────────────────────────────────────

/**
 * **本剧集意群长度中位数**（序判据，不取平均）：长度升序后取下标 `⌊(n−1)/2⌋`（下中位数）。
 * 空集 ⇒ `null`（无中位 ⇒ 判据不生效；**不发明默认值**）。
 * 依据与缺口见文件头「建点节流」第 ④ 条。
 */
export function episodeLengthMedian(lengths: readonly number[]): number | null {
  if (lengths.length === 0) return null;
  const sorted = [...lengths].sort((a, b) => a - b);
  return sorted[Math.floor((sorted.length - 1) / 2)] as number;
}

/** 说法上的包含序：`a ⊑ b` ⇔ `b.includes(a)`（b 说得更长、把 a 包在里面）。 */
function sayingContainedIn(a: string, b: string): boolean {
  return b.includes(a);
}

/** 触点集包含：`A ⊑ B` ⇔ `A` 的**每条**说法都被 `B` 里某条包含住。 */
function touchSetContainedIn(a: readonly string[], b: readonly string[]): boolean {
  return a.every((saying) => b.some((other) => sayingContainedIn(saying, other)));
}

/**
 * 触点集**重叠**（③ 的判据本体）＝**一方的触点集是另一方的子集**（简报原话）：
 * 按说法包含序 `⊑` 的**任一方向**成立即算，且要求双方都非空（空触点集无「重叠」可言，也不许吞并一切）。
 * 反向那一支（点的每条触点都是新意群原文的子串）在①之后不可能出现——见文件头「建点节流」③ 的结构性说明。
 */
function touchSetsOverlapByContainment(a: readonly string[], b: readonly string[]): boolean {
  if (a.length === 0 || b.length === 0) return false;
  return touchSetContainedIn(a, b) || touchSetContainedIn(b, a);
}

/** 一条「可并入」读数（外部仪器可对每个已有点独立复算）。 */
export interface MergeCandidate {
  readonly pointId: string;
  /** 把新意群原文包含住的那条触点串（取**最长**＝更具体，序判据）。 */
  readonly touch: string;
  /** `touch.length`（排序键，不是分数）。 */
  readonly touchLength: number;
}

/**
 * 一个新意群文本相对**单个**已有点是否「触点集重叠（一方是另一方的子集）」⇒ 可并入
 * （返回最长被包含触点；否则 `null`）。只读该点的触点集与 id，不碰 `Store`（同情景另由 `sharesSceneWithPoint` 判）。
 */
export function mergeCandidateOf(point: MemoryPoint, text: string): MergeCandidate | null {
  if (!touchSetsOverlapByContainment([text], point.touchpoints)) return null;
  let best: string | null = null;
  for (const touch of point.touchpoints) {
    if (!sayingContainedIn(text, touch)) continue;
    if (best === null || touch.length > best.length) best = touch;
  }
  if (best === null) return null;
  return Object.freeze({ pointId: point.id, touch: best, touchLength: best.length });
}

/** 点绑定的句 id（`MemoryBinding` 只有 `{detailId}`／`{pointId}` 两形状，取 `detailId` 那支）。 */
function boundDetailIds(point: MemoryPoint): readonly string[] {
  const ids: string[] = [];
  for (const binding of point.bindings) {
    if ('detailId' in binding && !ids.includes(binding.detailId)) ids.push(binding.detailId);
  }
  return ids;
}

/**
 * 点的**情景标记**集（序＝首次出现序）：从它绑定的细节所切意群的 `scopes` 上读。
 * 读不到（绑定句未入库／意群无标记）⇒ 空集（**不是**「任何情景都算」）。
 */
export function pointSceneMarks(point: MemoryPoint, store: Store): readonly string[] {
  const detailIds = new Set(boundDetailIds(point));
  const marks: string[] = [];
  for (const group of store.senseGroups) {
    if (!detailIds.has(group.sentenceId)) continue;
    for (const scope of group.scopes) if (!marks.includes(scope)) marks.push(scope);
  }
  return Object.freeze(marks);
}

/**
 * **同情景**判据（**只有一条证据**；见文件头「订正 H31·E3 之后 / 2026-11 架构对齐」）：
 * **同云**：`Store.scenes` 中存在一朵云，其 `detailIds` 同时含本句与点的某个绑定句。
 *
 * ## 为什么删掉原来的「标记相交」那一支
 * 原文有两条证据（标记相交／同云），任一成立即判同情景。**标记相交会跨情景合并**：
 * 两场**不同的相处**只要共享一个情境标记（都在家、都有他在场），就会被判成同情景，
 * 于是跨云建点／并点——这与 `team/memory-v2-structure.md` §4 的口径冲突：
 * **成云判据＝共享情境标记 ＋ 中间无中断**；「标记相交」缺了「无中断」这一半，是半个判据。
 * 「同云」这一支天然含了「无中断」（云本身在中断处就断开了），所以只留它。
 *
 * 代价（照实记）：绑定句都还没入过任何云的旧点，从此判不到「同情景」——
 * 那是保守侧，不会造成跨云合并；需要它时可让上游先成云再判，不得回头放宽本条。
 *
 * `groupScopes` 保留在签名里（调用方已按位置传；本判据不再读它）。
 */
export function sharesSceneWithPoint(
  point: MemoryPoint,
  store: Store,
  sentenceId: string,
  groupScopes: readonly string[],
): boolean {
  void groupScopes;
  const bound = new Set(boundDetailIds(point));
  return store.scenes.some(
    (scene) => scene.detailIds.includes(sentenceId) && scene.detailIds.some((id) => bound.has(id)),
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Store 装配（memory 点就地更新；model.ts 无替换操作，见文件头「已知接口缺口」）
// ─────────────────────────────────────────────────────────────────────────────

/** 用一批新记忆点替换整个 `points` 集，返回**新的冻结 `Store`**（原对象不动；形状走 `assertStore` 自证）。 */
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

/** 绑定的去重：同句只绑一次（`MemoryBinding` 只有 `{detailId}`／`{pointId}` 两形状，见文件头第 7 条）。 */
function bindDetail(bindings: readonly { readonly detailId?: string; readonly pointId?: string }[], detailId: string): boolean {
  return bindings.some((binding) => 'detailId' in binding && binding.detailId === detailId);
}

// ─────────────────────────────────────────────────────────────────────────────
// 主流程
// ─────────────────────────────────────────────────────────────────────────────

/** 一次流式处理的输入＝**一句话**（§五「输入单位＝一句话」）＋ 调用方给的事实。 */
export interface PointGrowRequest {
  /** 句子 id（＝`Detail.id`；用来派生点 id 与绑定目标）。 */
  readonly sentenceId: string;
  /** 整句原文（本件不改写；切分归 T1）。 */
  readonly text: string;
  /** 绝对时刻（**点亮时刻用它**；本件不取系统时钟）。 */
  readonly now: number;
  /** 该句情境标记（透传给 T1 的 `SenseGroup.scopes`；缺省空数组）。 */
  readonly scopes?: readonly string[];
  /** 烂度 0–1（透传给 `SenseGroup.f`；缺省 `0`＝可读端点，与 `ingest.ts` 同口径）。 */
  readonly f?: number;
  /** 透传给 T1 的不可切词表（缺省＝只用 T1 内置表）。 */
  readonly lexicon?: readonly string[];
  /** 专名／地名表（**调用方给**；仓内无依据，缺省空表＝该类信号未启用）。 */
  readonly properNames?: readonly string[];
  /**
   * 追加的**动作动词**表（**调用方给**；仓内事件词表只有 66 词，`踩`／`搓`／`蹭` 一类不在表内 ⇒ 缺依据）。
   * 缺省空表＝只认事件词表（T1 `checkActiveVerbs` 的口径）。
   */
  readonly actionVerbs?: readonly string[];
  /** 点 id 前缀（缺省 `point`）。 */
  readonly pointIdPrefix?: string;
}

/** 一个意群的处置结果（**每个意群都有一条**，不静默）。 */
export interface PointDecision {
  /** 意群原文。 */
  readonly text: string;
  /** 该意群在整句里的起点（左闭）。 */
  readonly start: number;
  /** 该意群字符数（`text.length`；节流判据 ④ 的左侧读数，不是阈值）。 */
  readonly length: number;
  /** 结局（四选一；判据序见 `THROTTLE_ORDER`）。 */
  readonly outcome: 'hit' | 'created' | 'merged' | 'space-only';
  /** 命中的点（按**命中触点串长度**降序，长的更具体；不设分数）。 */
  readonly hits: readonly PointHit[];
  /** 本次新建的点 id（未建则 `null`）。 */
  readonly createdPointId: string | null;
  /** 本次**并入**的点 id（`outcome === 'merged'` 时非 `null`；未并入则 `null`）。 */
  readonly mergedIntoPointId: string | null;
  /** 并入时被包含住的那条触点串（读数；未并入则 `null`）。 */
  readonly mergedTouch: string | null;
  /**
   * 未建点的原因（`space-only` 才有值，`null`＝不适用）：
   * `abstract`／`unjudged`（不够格）／`shorter-than-median`（短于本剧集意群长度中位数）。
   */
  readonly notBuiltReason: 'abstract' | 'unjudged' | 'shorter-than-median' | null;
  /** 具体性读数（不够格的原因就在这里：`kind`）＋判定用的 `qualified`。 */
  readonly specificity: SpecificityReading;
}

/** 一次命中：哪个点、命中的是哪个**说法**（触点串）、该触点串多长、在意群里的首次下标。 */
export interface PointHit {
  readonly pointId: string;
  /** 命中的说法（该点触点集里被这段意群碰到的**最长**公共字面片段；整条命中时＝整条说法）。 */
  readonly touch: string;
  /** `touch.length`（排序用；不是分数）。 */
  readonly touchLength: number;
  /** `touch` 在意群文本里的首次下标（G1 订正新增：读数用，排序仍只看长度／点 id）。 */
  readonly at: number;
}

/** 一句话处理完的结果：**新 `Store` ＋ 逐意群读数**（原 `Store` 不动）。 */
export interface PointGrowResult {
  /** 装配后的**新** `Store`（已 `assertStore`；原 `Store` 不动）。 */
  readonly store: Store;
  /** 本句切出的意群（T1 原样）。 */
  readonly groups: readonly SenseGroup[];
  /** 逐意群处置（顺序＝切分顺序）。 */
  readonly decisions: readonly PointDecision[];
  /** T1 的未成项／红标记，原样带出（`two-verbs`／`overlong`／`short-standalone`／`word-cut`）。 */
  readonly flags: readonly SplitFlag[];
  /** 本句新建的点 id（顺序＝创建顺序）。 */
  readonly createdPointIds: readonly string[];
  /** 本句命中的点 id（去重；顺序＝首次命中顺序）。 */
  readonly hitPointIds: readonly string[];
  /** 本句**并入**的点 id（去重；顺序＝首次并入顺序）。 */
  readonly mergedIntoPointIds: readonly string[];
  /**
   * 本句用的**本剧集意群长度中位数**（节流判据 ④ 的右侧读数；序取法见 `episodeLengthMedian`）。
   * `null` ⇒ 长度集合为空，判据 ④ 本句不生效（不发明默认值）。
   */
  readonly lengthMedian: number | null;
  /** 取中位数用的意群条数（`Store.senseGroups` ∪ 本句；读数，用于外部复算）。 */
  readonly lengthMedianBasis: number;
  /**
   * 本句的 `Detail` 是否已在 `store.details` 里。
   * `false` ⇒ 绑定的是「尚未入库的句 id」（悬空绑定由调用方负责；本件**如实回传**，不静默拦也不静默放）。
   */
  readonly detailPresent: boolean;
}

/** 点 id 的派生规则（`团队构造·可调`，见文件头第 8 条；外部仪器可用它复算）。 */
export function pointIdOf(sentenceId: string, start: number, prefix: string = DEFAULT_POINT_ID_PREFIX): string {
  return `${prefix}:${sentenceId}#${start}`;
}

/**
 * 把一个新意群**并入**已有点（不新建）：文本原文拼接、触点集 ＋该说法、绑定 ＋该句；
 * `hitCount`／`lastLitAt` 不动（并入不是点亮；`seenCount` 已由调用方的那一轮 ＋1）。
 * 口径见文件头「建点节流」③（§十二.2「合并文本＝原文拼接，按出现顺序」）。
 */
function mergeIntoPoint(point: MemoryPoint, text: string, detailId: string): MemoryPoint {
  const touchpoints = point.touchpoints.includes(text) ? point.touchpoints : [...point.touchpoints, text];
  const bindings = bindDetail(point.bindings, detailId) ? point.bindings : [...point.bindings, Object.freeze({ detailId })];
  return makeMemoryPoint({
    ...point,
    // 原文拼接：按到达序（＝流式序＝原文顺序），不重写、不生成、不插分隔符
    text: `${point.text}${text}`,
    touchpoints,
    bindings,
  });
}

/**
 * 流式生长记忆点：**一句话进 → 新 `Store` 出**（纯函数）。
 *
 * 判据序（＝`THROTTLE_ORDER`，逐意群先到先判）：
 * ① 切意群（调 T1 的 `splitSenseGroups`）；情景内的意群层点先 `seenCount + 1`（碰了一次；情景外的点既不参与命中、
 *    也不计数——「没被拿去碰，就不算碰到」）；
 * ② **命中**（触点字面包含；候选＝**本情景内的**意群层点）⇒ 强化：`hitCount + 1`、绑上该句、把该说法记进触点集、`lastLitAt = now`；
 * ③ **不够格**（`abstract`／`unjudged`）⇒ 只入空间；
 * ④ **同情景且触点集重叠（一方是另一方的子集）** ⇒ **并入**已有点（文本原文拼接、绑定合并），**不新建**；
 * ⑤ **短于本剧集意群长度中位数** ⇒ 只入空间（长度序，非字数阈值）；
 * ⑥ 其余 ⇒ 新建 `level='sense'` 的点（文本＝该意群，`seenCount=1, hitCount=1`，触点集＝[该意群]，绑定＝[该句]）。
 */
export function growPoints(store: Store, request: PointGrowRequest): PointGrowResult {
  assertStore(store);

  const split = splitSenseGroups({
    text: request.text,
    sentenceId: request.sentenceId,
    t: request.now,
    f: request.f ?? 0,
    scopes: request.scopes ?? [],
    ...(request.lexicon === undefined ? {} : { lexicon: request.lexicon }),
  });

  const detailId = request.sentenceId;
  const prefix = request.pointIdPrefix ?? DEFAULT_POINT_ID_PREFIX;
  const groupScopes = request.scopes ?? [];
  /**
   * 本剧集意群长度全集＝已入库的 `Store.senseGroups` ∪ 本句新切的意群（缺口见文件头 ④）：
   * `Store` 无剧集字段，故「本剧集」落到「整个 `Store`」。
   */
  const lengthBasis = [...store.senseGroups.map((group) => group.text.length), ...split.groups.map((group) => group.text.length)];
  const lengthMedian = episodeLengthMedian(lengthBasis);

  let points: readonly MemoryPoint[] = store.points;
  const decisions: PointDecision[] = [];
  const createdPointIds: string[] = [];
  const hitPointIds: string[] = [];
  const mergedIntoPointIds: string[] = [];

  for (const group of split.groups) {
    const text = group.text;
    const specificity = judgeSpecificity(text, {
      ...(request.properNames === undefined ? {} : { properNames: request.properNames }),
      ...(request.lexicon === undefined ? {} : { lexicon: request.lexicon }),
      ...(request.actionVerbs === undefined ? {} : { actionVerbs: request.actionVerbs }),
    });

    // **候选＝本情景内的意群层点**（G1 口径，一字未改；H31·E3 第 2 版的全库扩写已按核验方驳回撤回，
    // 缘由与读数见文件头「订正 H31·E3」）。上层点不参与命中（P2：跨级绑定会炸）。
    const scenePointIds = new Set<string>();
    const candidatePoints: MemoryPoint[] = [];
    for (const point of points) {
      if (point.level !== 'sense') continue;
      if (!sharesSceneWithPoint(point, store, detailId, groupScopes)) continue;
      candidatePoints.push(point);
      scenePointIds.add(point.id);
    }

    // **G1 订正：触点交集**（委托 T3 `matchTouchpoints`；整条包含 ∪ ≥2 字公共字面片段），一个意群可钩住多个点
    const touchMatch = matchTouchpoints(text, candidatePoints);
    /** 每个点只留一条命中读数（排序后首个＝最长片段，T3 口径）；其余同点命中只作强化，不重复进 `hits`。 */
    const hits: PointHit[] = [];
    const hitIds = new Set<string>();
    for (const hit of touchMatch.hits) {
      if (hitIds.has(hit.pointId)) continue;
      hitIds.add(hit.pointId);
      hits.push(Object.freeze({ pointId: hit.pointId, touch: hit.touchpoint, touchLength: hit.length, at: hit.at }));
      if (!hitPointIds.includes(hit.pointId)) hitPointIds.push(hit.pointId);
    }

    // 逐点处置：情景内命中 ⇒ 强化／绑上／积累说法；情景内未命中 ⇒ `seenCount + 1`；
    // 情景外 ⇒ 不检查、不计数（不把「扫过一眼」记成碰到）。
    const bumped: MemoryPoint[] = [];
    for (const point of points) {
      if (point.level !== 'sense') {
        bumped.push(point); // 上层点：一个字段都不动
        continue;
      }
      const inScene = scenePointIds.has(point.id);
      if (!hitIds.has(point.id)) {
        bumped.push(inScene ? makeMemoryPoint({ ...point, seenCount: point.seenCount + 1 }) : point);
        continue;
      }
      const touchpoints = point.touchpoints.includes(text) ? point.touchpoints : [...point.touchpoints, text];
      const bindings = bindDetail(point.bindings, detailId)
        ? point.bindings
        : [...point.bindings, Object.freeze({ detailId })];
      bumped.push(
        makeMemoryPoint({
          ...point,
          touchpoints,
          bindings,
          hitCount: point.hitCount + 1,
          seenCount: point.seenCount + 1,
          lastLitAt: request.now,
        }),
      );
    }

    // 命中按触点串长度降序（长的更具体；同长按点 id 升序，保证可复现）
    const orderedHits = Object.freeze(
      [...hits].sort((a, b) => b.touchLength - a.touchLength || (a.pointId < b.pointId ? -1 : a.pointId > b.pointId ? 1 : 0)),
    );

    if (orderedHits.length > 0) {
      points = Object.freeze(bumped);
      decisions.push(
        Object.freeze({
          text,
          start: group.start,
          length: text.length,
          outcome: 'hit' as const,
          hits: orderedHits,
          createdPointId: null,
          mergedIntoPointId: null,
          mergedTouch: null,
          notBuiltReason: null,
          specificity,
        }),
      );
      continue;
    }

    // ③ 不够格：只入空间（本件不动空间；原因如实记，不静默）
    if (!specificity.qualified) {
      points = Object.freeze(bumped);
      decisions.push(
        Object.freeze({
          text,
          start: group.start,
          length: text.length,
          outcome: 'space-only' as const,
          hits: orderedHits,
          createdPointId: null,
          mergedIntoPointId: null,
          mergedTouch: null,
          notBuiltReason: specificity.kind === 'abstract' ? ('abstract' as const) : ('unjudged' as const),
          specificity,
        }),
      );
      continue;
    }

    // ④ 同情景 ＋ 触点集重叠（一方是另一方的子集）⇒ 并入（不新建；判据见文件头「建点节流」③）。
    //    与上面 ② 同一道「本情景内」门（简报原话「不是全库比较」，H31·E3 的扩写已撤回）。
    const merged = points
      .filter((point) => sharesSceneWithPoint(point, store, detailId, groupScopes))
      .map((point) => mergeCandidateOf(point, text))
      .filter((candidate): candidate is MergeCandidate => candidate !== null)
      .sort(
        (a, b) =>
          b.touchLength - a.touchLength || (a.pointId < b.pointId ? -1 : a.pointId > b.pointId ? 1 : 0),
      );
    if (merged.length > 0) {
      const target = merged[0] as MergeCandidate;
      points = Object.freeze(
        bumped.map((point) => (point.id === target.pointId ? mergeIntoPoint(point, text, detailId) : point)),
      );
      if (!mergedIntoPointIds.includes(target.pointId)) mergedIntoPointIds.push(target.pointId);
      decisions.push(
        Object.freeze({
          text,
          start: group.start,
          length: text.length,
          outcome: 'merged' as const,
          hits: orderedHits,
          createdPointId: null,
          mergedIntoPointId: target.pointId,
          mergedTouch: target.touch,
          notBuiltReason: null,
          specificity,
        }),
      );
      continue;
    }

    // ⑤ 短于本剧集意群长度中位数：只入空间，不单独建点（长度序，不是字数阈值）
    if (lengthMedian !== null && text.length < lengthMedian) {
      points = Object.freeze(bumped);
      decisions.push(
        Object.freeze({
          text,
          start: group.start,
          length: text.length,
          outcome: 'space-only' as const,
          hits: orderedHits,
          createdPointId: null,
          mergedIntoPointId: null,
          mergedTouch: null,
          notBuiltReason: 'shorter-than-median' as const,
          specificity,
        }),
      );
      continue;
    }

    // ⑥ 建点
    const id = pointIdOf(detailId, group.start, prefix);
    if (points.some((point) => point.id === id)) {
      throw new Error(`[subconscious] 记忆点 id 冲突（同句同起点已有点）：${JSON.stringify(id)}`);
    }
    const created = makeMemoryPoint({
      id,
      text,
      level: 'sense',
      touchpoints: [text],
      bindings: [{ detailId }],
      hitCount: 1,
      seenCount: 1,
      lastLitAt: request.now,
    });
    points = Object.freeze([...bumped, created]);
    createdPointIds.push(id);
    decisions.push(
      Object.freeze({
        text,
        start: group.start,
        length: text.length,
        outcome: 'created' as const,
        hits: orderedHits,
        createdPointId: id,
        mergedIntoPointId: null,
        mergedTouch: null,
        notBuiltReason: null,
        specificity,
      }),
    );
  }

  const next = replacePoints(store, points);
  return Object.freeze({
    store: next,
    groups: split.groups,
    decisions: Object.freeze(decisions),
    flags: split.flags,
    createdPointIds: Object.freeze(createdPointIds),
    hitPointIds: Object.freeze(hitPointIds),
    mergedIntoPointIds: Object.freeze(mergedIntoPointIds),
    lengthMedian,
    lengthMedianBasis: lengthBasis.length,
    detailPresent: store.details.some((detail) => detail.id === detailId),
  });
}

/** 判据用的读数（报告里打印用；不影响任何结论）。 */
export const POINT_TABLES = Object.freeze({
  signalOrder: SIGNAL_ORDER,
  /** U2 建点节流的判据序（外部仪器按它对账）。 */
  throttleOrder: THROTTLE_ORDER,
  abstractStateWords: Object.freeze([...ABSTRACT_STATE_WORDS]),
  numberChars: NUMBER_CHARS,
  bodySenseChars: BODY_SENSE_CHARS,
  /** F3 新补三类的词表（外部仪器可逐条复算；出处见 `sources`）。 */
  placeCueChars: PLACE_CUE_CHARS,
  notPlaceWords: Object.freeze([...NOT_PLACE_WORDS]),
  personWords: Object.freeze([...PERSON_WORDS]),
  /** 相对时间词（闭类；正则原文，逐字照 `prose-events.ts` 的 `TIME`）。 */
  timeWordsPattern: TIME_WORDS_RE.source,
  prepPlacePattern: PREP_PLACE_RE.source,
  /** 表的来源申报（哪张有出处、哪张缺依据）。 */
  sources: Object.freeze({
    abstractStateWords: 'app/data/word-class.json classes.state.words（38 词，逐字照抄；该件 source＝prose-events.ts FEELING＋情绪十维名）',
    actionVerb: 'T1 sense-group.ts checkActiveVerbs（事件词表＝word-class.json classes.event.words，66 词，有出处）＋调用方 actionVerbs（仓内缺开放动词表 ⇒ 缺依据）',
    numberChars: '闭类字符集：阿拉伯半角／全角 0–9 ＋ 汉语数字字 13 个（可枚举）',
    bodySenseChars: '闭类字符集（20 字）；设计件未给此表 ⇒ 缺依据，团队构造·可调',
    properName: '仓内无地名词表 ⇒ 由调用方 PointGrowRequest.properNames 给（缺省＝未启用）',
    place: 'F3：app/src/core/init/prose-events.ts 的 PLACE_CUE／NOT_PLACE／PREP_PLACE（逐字搬用，窄口径）；该件未导出 ⇒ 同源两份，记债（应上收进 app/data/word-class.json）',
    person: 'F3：app/data/word-class.json classes.entity.words 去人称代词（去代词口径照该件 classes.function.source）；代词不留，避免「有我就建点」',
    time: 'F3：app/src/core/init/prose-events.ts 的 TIME（相对时间词，逐字搬用）；该件未导出 ⇒ 同源两份，记债（应上收进 app/data/word-class.json）',
    object: 'F3 未实现：仓内无可枚举物名词表 ⇒ 缺依据，本件不自造（见 app/reports/h8-userpoints.md 未决节）',
  }),
});
