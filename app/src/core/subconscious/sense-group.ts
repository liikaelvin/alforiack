/**
 * core/subconscious/sense-group.ts —— S2 意群切分器（纯函数、零模型、可复现）
 *
 * ## 〔H142·tg〕切分落地：**一个 token 一个意群**（替换 H100／H101 的「证据处切一刀」）
 * H100 落地的是「块内相邻两段都命中词表时，取离中点最近的那**一刀**」——块越长、块数越少，实盘上
 * `开完会趁脑子还热的时候写，别等下午`（16 字）只切出 **2 个意群**，且同句两意群激活次数恒等 ⇒ 丢序退化成位置序。
 * 本轮按 `team/spec-token-groups.md:8` 的字面口径（「切开的**每一段**就是一个意群」）改为：
 * 1. **逐块按词元序列分段，段边界全部落刀**（`tokenSpansOf`）：一个 token 一个意群，不再只取中点那一刀；
 * 2. **「token」在本件的定义**（如实申报，见报告「口径」节）：`segmentWords` 的**每一段**——
 *    命中词表的多字整词是一段，词表未覆盖的**单字**也是一段（词元库没给它证词，也不假装它是词）。
 *    逐段落刀 ⇒ 译文与原文**全量分区**（`model.ts:172` 的 `end-start === text.length` 契约照旧满足）；
 *    仓内通用词表恒 294 条、且只收 ≥2 字词（`wordOrder`），故未登录处必然落到单字段——这是词表缺口的
 *    如实呈现，不是本件另补的词表（词表缺口仍按文件末尾「词表缺口」节申报）。
 *    〔H147·seg〕补一个**默认关**的开关 `SenseGroupSplitRequest.singleCharWords`：关时 `wordOrder` 仍过滤
 *    `<2` 字（逐字节等价于 H143 行为）；开时单字词（`我/会/的/们/都/在/等`）也可命中，用于判据①
 *    「那句切分无单字碎片」——只改「哪些词可命中」，**不改切点/守门/成组规则**。
 * 3. **冷启动兜底（七条规则）的触发条件＝块内 token 段不足两段**（无内部边界可落刀）。**如实说明**：
 *    自本轮起，正文里 ≥2 字的块**恒有** token 边界（未登录字按单字成段）⇒ 七条规则在真实正文上
 *    **不再参与裁决**；规则本体、词表、`word-cut`／`rule-defer` 标记与相关函数**一条未删**，仍由
 *    `app/scripts/h100-token-check.mjs` 的 NC3（关掉 token 层 ⇒ 老切法逐字复现）证明其能切。
 *    这是「按词元库切」这条裁定的直接后果，本件不替它遮掩（报告「未决」节同样登记）。
 *
 * ## 口径（H101 定稿·正式降级）：**意群＝token**
 * **意群＝词元库切出的 token**。依据 `team/spec-token-groups.md` §1：「按词元库切，切开的每一段就是一个意群；
 * 一个意群＝一个 token」（所有者设计·文档未载）。该件**取代** `team/memory-v2-structure.md` §1 的
 * 「意群按七条语法规则切分」——**七条规则不再定义意群，只是词库查不到时的冷启动兜底**。
 * 1. **先词库**：块内相邻两段**都命中词表**时，其段边界就是词元库给的切点（`source='tokens'`）；
 *    这类切点存在时，七条规则**不参与裁决**（其候选逐条记 `rule-defer` 留痕，不静默吞）。
 * 2. **查不到再走规则**：块内**没有**词元证据切点（或证据切点都不满足长度约束）⇒ 走七条规则
 *    （`source=2..6`），行为与引入词元库前逐字相同。**词库全不命中时规则仍能切**——兜底不删。
 * 3. **冲突时词库胜出**：规则候选若落在词条内部（`word-cut`）或与词元边界冲突（`rule-defer`），一律丢弃。
 * 4. **降级≠删除**：七条规则本体、其判定词表（`SENSE_GROUP_WORDS`）与既有测试**一条不动**；
 *    降级的只有**裁决优先级**——「七条规则定义意群」→「七条规则是冷启动兜底」。
 *
 * ## 判据①的打点出口（旁路，不改判定）
 * `splitSenseGroupsTrace(request)` 逐块给出 `source`／`evidenceCount`／`deferredRuleCandidates`：
 * `source='tokens'` ⇒ 词库命中且该块内规则未参与裁决；`evidenceCount=0` ⇒ 走冷启动兜底层。
 * 主流程 `splitSenseGroups` 的输入输出形状**不变**（打点不参与判定，也不写标记）。
 *
 * ## 冷启动兜底规则（原七条口径，已降级：仅在词库查不到时使用）
 * 出处 `team/memory-v2-structure.md` §一「切分信号（纯规则，按优先级）」——**该节关于「由此定义意群」的效力
 * 已由 `team/spec-token-groups.md` 取代**，下面七条保留为兜底规则（编号与原文一致）：
 * - 七条：
 *   1 标点（，。；？！、——）；2 并列连词前后；3 状语独立成块（时间／地点／方式）；
 *   4 主谓之间（主语长 > 约 6 字或带定语）；5 动宾之间（宾语长时切）；6 「的」常是定语边界（「我的猫」不切）；
 *   7 软约束 8–20 字：超 20 字在下一可能边界强切；短于 6 字一般不单独成块。
 * - 同件 §一末「自检（可机检）：一个意群内**不应出现两个主动词**」。
 * - 事件词表：`app/data/word-class.json` 的 `classes.event.words`（66 词，其 `source` ＝
 *   `app/src/core/init/prose-events.ts` 的 `ACTION` 词表原样收录）——本件**逐字照抄**，不新增词。
 *
 * ## 数值纪律（RULES §0.1／§1）
 * 本件出现的数字**全部逐个带出处**，且集中在本块下面四个常量里：
 * - `LEN_TARGET_MIN`／`LEN_TARGET_MAX`（8／20）＝设计件 §一-7 原文「软约束 8–20 字」；
 * - `LEN_FLOOR`（6）＝设计件 §一-7 原文「短于 6 字一般不单独成块」；
 * - `SUBJECT_LONG`（6）＝设计件 §一-4 原文「主语长 > 约 6 字」；
 * - 「两个主动词」＝设计件 §一 原文「不应出现两个主动词」（**计数阈值 2 来自原文，不是拍的**）。
 * 其余判定一律用**比例／序／计数**：动宾切分用「宾语占比 > 1/2」（比例，无阈值常数）；
 * 候选边界取**离算术中点最近者**（比例位置，无阈值常数）；规则优先级用**序**。
 *
 * ## 纪律
 * - **零模型**：不 import 任何模型／网络件。
 * - **纯函数**：不读系统时钟（`t` 由调用方给）、不读环境、不写盘；同输入同输出。
 * - **不静默**：切不开／被并入／自检不过 ⇒ 一律进 `flags`，**不闭嘴塞进上一块就算完**。
 * - **偏移可核**：每个意群给出 `start`／`end`（左闭右开），且 `text.slice(start,end) === 意群.text`；
 *   标点与空白**不进意群文本**（它们是边界，不是组块内容）。
 *
 * ## 词表纪律
 * 除事件词表（有出处，逐字照抄）外，还有六张**判定用词表**：并列连词表／状语引导词表／
 * 「含事件词但本身不是动词」的排除词表／「含连词字但本身不是连词」的排除词表（`NON_CONJUNCTION_WORDS`）／
 * 「的」非边界排除词表／**谓语链**的两张读法表（`COMPLEMENT_ROLE_VERBS`／`AUX_ROLE_VERBS`）。
 * 设计件未给这些表 ⇒ 本件按**团队构造·可调**标注，取最小可用集，行为逐字可由报告里的样例复核。
 *
 * 两张排除词表用的是**同一机制**：把词原位遮成不可命中字符（长度不变 ⇒ 偏移不变），
 * 只挡单字命中，不做分词。另有 `PROTECTED_WORDS`（四表 ∪ 多字连词）∪ **调用方 `lexicon`** 做**词界守门**：
 * 任何规则的候选切点若严格落在这些词内部，丢弃该候选并记 `word-cut`——**不切在词内，且不静默**。
 *
 * ## 词边界保护（H2／T1 追加：先取词，再在词序列上落切点）
 * 上一轮遗留：切点落在多字词内部（核验件 `app/reports/h1-verify.md` s6 的
 * 「…粥一口一口吃｜完然后站起来…」把「吃完」劈开）。本轮修法＝**先取词、后落切点**，两层：
 * 1. **词序列**（`segmentWords`）：用**词表最长匹配、不重叠**把整块切成 `WordSpan`（`known`＝该段是否命中词表）。
 *    词表＝本件已可枚举的**闭类表**（多字连词／多字状语引导词／多字事件词／三张排除词表）
 *    ∪ **仓内既有词表两件**（`app/data/synonyms.json` 的 zh roots ×125、`app/data/word-class.json` 四表 ×91，
 *    H3／U1 追加；逐字照抄，见 `SOURCE_SYNONYM_ROOTS`／`SOURCE_WORD_CLASS_WORDS`）∪ 调用方 `lexicon`；
 *    未命中的字按**单字**成段（`known=false`＝「不是词」，不是「把它当成一个词」）。
 * 2. **切点只许落在词边界**：`chooseBoundary` 的合法偏移＝切分结果里的**段首位置**；任何规则的候选切点
 *    若严格落在某个 `known` 词内部 ⇒ 丢弃并记 `word-cut`（不静默）。H3／U1 起词表已含**仓内既有两件词表**
 *    （`synonyms.json` zh roots ＋ `word-class.json` 四表），故「留‖下」「接‖纳」这类仓内已登记的复合词不再被劈；
 *    词表**仍不含**的复合词（`直接`／`只读`／`拍板` 一类开放类生词）仍可能被切——本件**不自造词表**
 *    （缺依据，见报告未决节）；调用方可用导出的 `checkWordBoundaries` 独立复核「任一切点两侧都是完整词」。
 * 3. **链尾补语不单独成块**（第二层修法，不靠词表）：规则 5 落刀前先吞掉链尾紧跟的**结果补语**
 *    （`完／掉／好／光／住／成／遍`，`RESULT_COMPLEMENT_CHARS`）与体标记 ⇒「吃完」不再被劈开。
 *
 * ## 降级实现（H100 落地 → H101 定稿；措辞来自 `team/spec-token-groups.md`）
 * `:8` 「按词元库切，切开的每一段就是一个意群」⇒ **切点来源是词元序列**，七条规则**降为冷启动兜底**：
 * 1. **词元证据层**（`chooseBoundary` 的第一段）：块内相邻两段**都命中词表**时，其段边界就是词元序列给的切点；
 *    满足 `LEN_FLOOR` 双侧约束的这类切点里取**离块算术中点最近者**（比例位置，同规则候选的取法）。
 *    此时七条规则的候选**一律不采用**（被丢弃者逐条记 `rule-defer`，留在 `flags` 里可追溯——不留痕就是静默吞）。
 * 2. **冷启动层（兜底唯一去处，不删）**：块内**没有**词元证据切点（或证据切点都不满足长度约束）⇒ 走规则 2→3→4→5→6
 *    （本函数第二段），行为与引入词元库前**逐字相同**；规则的词界守门（`word-cut`）照旧生效。
 * 3. 规则**不删**：`SENSE_GROUP_WORDS` 的表一条不动，降级只改**裁决优先级**。
 * 4. **打点**：`splitSenseGroupsTrace` 逐块报 `source`（`'tokens'`／2–6）与 `evidenceCount`，判据①据此机检
 *    「词库命中时不走规则」，不靠读实现猜。
 * 5. 判据方向说明（不夸大）：H100／H101 证的是「有词元证据处，切点由词元序列产生」；**没有**证明「词元库切出的每一段
 *    都等于一个意群」。**〔H142〕该差距已按 §1 字面口径消除**：`tokenSpansOf` 逐段落刀（见文件头 H142 节），
 *    段数＝意群数；仍不成立的只有「块内只有一个 token 时无边界可切」（单字块），本件原样保留、不并块。
 * 6. 「词库全不命中」在本件的实际含义：块内**无相邻双命中词对**（`evidenceCount=0`）。仓内通用词表恒 294 条
 *    （`builtinWords`），故**空 `lexicon` ≠ 全不命中**——判据②的样例按 `evidenceCount=0` 取，不按「空词表」取。
 *
 * ## 词表缺口（如实申报，不自己补）
 * 设计件**没有给「哪些是词」的词表**，也**没有给词表的来源**。本件因此：
 * ① 只用**有出处**的词表：**闭类词表**（连词／状语引导词／代词性排除串等，可枚举）+ 一张照抄的事件词表；
 * ② **不自造词表**（那等于自定口径）；H3／U1 起另接**仓内既有两件词表**（`synonyms.json` zh roots ＋
 *    `word-class.json` 四表，逐字照抄、不改一词）——这是「用仓里已登记的词源」，不是「拍一张词表」；
 *    仍缺表带来的词内切点（`直接`／`只读`／`拍板` 这类开放类生词）已在报告里**量化并逐类列例**；
 * ③ 把「不可切词」做成**调用方入口**（`SenseGroupSplitRequest.lexicon`）：调用方有词表就给，
 *    本件据此丢弃切点并记 `word-cut`（该标记因此有可达输入，不是死码）。
 * ④ 动词侧的自检计数单位是**谓语链**（「看·见」「打·开」「走·过·去」算一条链＝一个主动词），
 *    链边界也就是规则 3／4／5 的锚点 ⇒ 不会把一条链劈成两块。
 */
import { makeSenseGroup, type SenseGroup } from './model.js';

/** 软约束下界（设计件 §一-7「软约束 8–20 字」）。 */
const LEN_TARGET_MIN = 8;
/** 软约束上界（同上）。 */
const LEN_TARGET_MAX = 20;
/** 短块下限（设计件 §一-7「短于 6 字一般不单独成块」）。 */
const LEN_FLOOR = 6;
/** 主语「长」的门槛（设计件 §一-4「主语长 > 约 6 字」）。 */
const SUBJECT_LONG = 6;

// ─────────────────────────────────────────────────────────────────────────────
// 词表
// ─────────────────────────────────────────────────────────────────────────────

/**
 * 事件／动作词表（＝`app/data/word-class.json` 的 `classes.event.words`，66 词，逐字照抄）。
 * 用途：① 定位「主动词」（切分规则 3／4／5 的锚点）；② §一 自检「一个意群内不得出现两个主动词」。
 */
const EVENT_VERBS: readonly string[] = [
  '吃', '喝', '走', '跑', '去', '来', '回', '睡', '醒', '哭', '笑', '说', '聊', '唱', '跳',
  '买', '卖', '做', '写', '读', '看', '听', '玩', '洗', '煮', '包', '送', '接', '等', '找',
  '见', '抱', '打', '开', '关', '坐', '站', '躺', '搬', '装', '修', '剪', '拍',
  '遇见', '碰见', '认识', '上班', '下班', '上学', '放学', '旅行', '旅游', '结婚', '吵架',
  '分手', '生病', '住院', '做饭', '散步', '加班', '搬家', '离开', '发生', '想', '陪', '留',
];

/**
 * **补语读法的动词**：紧跟在另一个动词后的「见／开／去／来／回」读作结果／趋向补语，
 * 与前面那个动词同属**一条谓语链**，不另计一个主动词（「看·见」「打·开」「走·过·去」「笑·起来」）。
 * 理由（与设计件 §一 自检同口径）：设计件只禁「两个主动词」；把「看见」数成「看」＋「见」
 * 会让单谓语句一律判红、自检失去区分力。**团队构造·可调**（设计件未给补语动词表）。
 */
const COMPLEMENT_ROLE_VERBS: readonly string[] = ['见', '开', '去', '来', '回'];

/**
 * **助动读法的动词**：链首是它、且紧贴后一个动词时，两者同属一条谓语链（「去·看」「想·去」）。
 * 与补语读法方向相反（助动在前、补语在后），故分开两张表。**团队构造·可调**。
 */
const AUX_ROLE_VERBS: readonly string[] = ['去', '来', '回', '想'];

/**
 * 趋向补语字：助动词与主动词之间／之前只隔这些字时，仍视为同一条谓语链
 * （「想起来」「走进去」「打开」）。**团队构造·可调**（设计件未给补语表）。
 */
const COMPLEMENT_CHARS = '起上下出进到开回';

/**
 * 谓语链「胶水字」＝补语字 ＋ 体标记（`了着过得到`）：链内两动词之间只隔这些字 ⇒ 同一条链。
 * 体标记与 `VERB_PARTICLES` 同一串（规则 5 跳过它们取宾语起点），此处逐字复用、不另立一套。
 */
const CHAIN_GLUE_CHARS = `${COMPLEMENT_CHARS}了着过得到`;

/** 判定「紧贴」的最长间隔（补语字个数；**团队构造·可调**，只挡一小串补语，不跨词判断）。 */
const COMPLEMENT_GAP = 2;

/**
 * **结果补语字**（H2／T1 追加；**团队构造·可调**：设计件未给补语表，本件逐字列出这一小类）：
 * `完／掉／好／光／住／成／遍`。它们紧跟在动词后时是**同一条谓语链的尾巴**，不是下一块的起点
 * （「吃·完」「扔·掉」「关·好」）。
 * 用途＝**只**给规则 5 的落刀位置用：切在链尾＋其后的补语／体标记**之后**，故不会切出「粥一口一口吃｜完然后…」。
 * **不并进** `CHAIN_GLUE_CHARS`：那会把「吃完·去·看」误并成一条链（`去` 是补语读法动词），
 * 多并链会改变「主动词个数」自检，属另一条口径，本件不顺手改。
 */
const RESULT_COMPLEMENT_CHARS = '完掉好光住成遍';

/** 并列连词（规则 2；**团队构造·可调**：设计件只举例「并列连词」，未给词单）。长词优先匹配。 */
const CONJUNCTIONS: readonly string[] = [
  '以及', '而且', '并且', '但是', '不过', '然而', '同时', '或者', '还是', '和', '与', '跟', '同', '或', '而', '但',
];

/**
 * 「含连词字、但整词不是连词」的排除词（**团队构造·可调**；与 `NON_VERB_WORDS` 同一机制，
 * 只做**长度不变的词界遮罩**，不是分词）。
 *
 * 用途：单字连词（`和`／`与`／`同`／`而`／`或`／`但`）落在这些词里时不得当边界——
 * 否则会切在词内（实测：「温和｜而且」「参与｜的」「同意｜之后」）。
 * 多字连词（`而且`／`然而`／`或者`／`还是`）不靠本表，由规则 2 的**最长匹配**保证不被单字重复命中。
 * `虽然` 不含连词字（`虽`／`然` 均不在 `CONJUNCTIONS`），列入本表只是防御性占位，行为无变化。
 */
const NON_CONJUNCTION_WORDS: readonly string[] = [
  '参与', '与其', '相与',
  '相同', '共同', '同意', '同步',
  '温和', '暖和', '饱和', '和谐',
  '然后', '而已', '反而', '虽然',
];

/** 状语引导词（规则 3：时间／地点／方式三类；**团队构造·可调**）。 */
const ADVERBIAL_CUES: readonly string[] = [
  '在', '从', '到', '向', '对', '给', '于', '当', '因为', '为了', '如果', '虽然', '趁着',
  '昨天', '今天', '明天', '前天', '后天', '早上', '上午', '中午', '下午', '晚上', '夜里',
  '半夜', '深夜', '小时候', '后来', '以前', '现在', '刚才', '刚刚', '当时', '那时', '那天',
  '那年', '每天', '每年', '之后', '之前', '起初', '最后',
  '突然', '忽然', '慢慢', '渐渐', '终于', '已经', '曾经', '总是', '一直', '从来', '马上',
  '立刻', '仍然', '悄悄', '轻轻', '认真', '小心', '一边', '一起',
];

/**
 * 「含事件词表里的字、但整词不是动词」的排除词（**团队构造·可调**；不是分词，只挡这一串）。
 * 「去年」含「去」、「好看」含「看」、「关于」含「关」——不挡会把副词／名词误认成主动词。
 */
const NON_VERB_WORDS: readonly string[] = [
  '去年', '来年', '开心', '好看', '好笑', '关于', '关系', '意见', '小说', '好看',
];

/** 「的」不当定语边界的固定串（`目的`／`的确`／`的话`／`似的`；**团队构造·可调**）。 */
const DE_EXCLUDES: readonly string[] = ['目的', '的确', '的话', '似的'];

/**
 * 四张判定用词表 ＋ 多字连词的并集（**只读导出**，供外部仪器复算；H2／T1 起它们已**并入词序列**的
 * 内置词表 `BUILTIN_WORDS`，守门改由词序列驱动，本常量不再单独当守门依据）。
 */
const PROTECTED_WORDS: readonly string[] = [
  ...NON_CONJUNCTION_WORDS,
  ...NON_VERB_WORDS,
  ...DE_EXCLUDES,
  ...CONJUNCTIONS.filter((word) => word.length >= 2),
];

/** 长词优先的连词匹配序（同级按字典序，保证可复现；规则 2 用）。 */
const CONJUNCTIONS_BY_LENGTH: readonly string[] = [...CONJUNCTIONS].sort((a, b) =>
  b.length - a.length || (a < b ? -1 : a > b ? 1 : 0),
);

/** 标点与空白＝规则 1 的边界（设计件 §一-1「标点（，。；？！、——）」；附空白/换行按同类处理）。 */
const PUNCTUATION = /[，。；？！、：,.;?!:…—（）()「」『』“”"'‘’\n\r\t \u3000]/u;

/** 动词后的体标记／补语标记（规则 5 切在它们之后，**团队构造·可调**：设计件只说「动宾之间」）。 */
const VERB_PARTICLES = '了着过得到';

/** 长词优先的动词匹配序（同级按字典序，保证可复现）。 */
const VERBS_BY_LENGTH: readonly string[] = [...EVENT_VERBS].sort((a, b) =>
  b.length - a.length || (a < b ? -1 : a > b ? 1 : 0),
);

/**
 * 规则 5 落刀前要吞掉的链尾尾串＝体标记 ＋ 结果补语（两串的并集，逐字吞到不能吞为止）。
 * 声明位置在 `VERB_PARTICLES` 之后：常量的初始化顺序即求值顺序，前移会 TDZ 报错。
 */
const CHAIN_TAIL_CHARS = `${VERB_PARTICLES}${RESULT_COMPLEMENT_CHARS}`;

// ─────────────────────────────────────────────────────────────────────────────
// 词序列（先取词，再在词序列上落切点）
// ─────────────────────────────────────────────────────────────────────────────

/**
 * **仓内既有词表①**＝`app/data/synonyms.json` 的 `lang === 'zh'` 组 `roots`（只取 ≥2 字，125 条，
 * 逐字照抄、不改序；该件 sha256 前 16＝`c148811323a6591c`）。
 *
 * 为什么是「加词表」而不是「造词表」（H3／U1）：这批词**仓内早已登记**（同义归并用的词根表），
 * 只是切分器此前只吃闭类表，没把它们接进词序列 ⇒ 语料里仍出现「留‖下」「接‖纳」这类词内切点。
 * 本件**不自造任何新词**：表内容与 `app/data/synonyms.json` 逐字相同（复算命令见报告）。
 * 若该件改动，本表须同步（本件所在写域无门禁脚本，已在报告未决节申报）。
 */
const SOURCE_SYNONYM_ROOTS: readonly string[] = [
  '疲惫', '累了', '疲倦', '乏累', '没精神', '下雪', '飘雪', '雪天', '记忆', '记性',
  '想起来', '记下来', '睡眠', '睡觉', '熬夜', '电影', '影片', '片子', '激活', '唤起',
  '重新激活', '走路', '步行', '脚酸', '阈值', '门槛', '临界值', '饥饿', '饿了', '肚子饿',
  '寒冷', '高兴', '开心', '快活', '难过', '伤心', '沮丧', '生气', '发火', '恼火',
  '下雨', '落雨', '雨天', '刮风', '起风', '风大', '工作', '上班', '加班', '学习',
  '看书', '读书', '火车', '列车', '铁道', '村子', '村庄', '老家', '今天', '今日',
  '今儿', '世界', '世间', '检测', '检查', '探测', '用户', '使用者', '连接', '联接',
  '连线', '判定', '判断', '认定', '中断', '断开', '系统', '体系', '即将', '马上',
  '将要', '执行', '运行', '强制', '强行', '冬眠', '休眠', '入睡', '睡着', '就寝',
  '选择', '挑选', '留下', '告别', '道别', '离别', '恢复', '复原', '本次', '这次',
  '此次', '时长', '历时', '确认', '核实', '复苏', '苏醒', '程序', '流程', '睁开',
  '睁眼', '眼睛', '起雾', '外面', '外边', '微风', '巨大', '什么', '怎么样', '怎么',
  '如何', '话语', '句子', '连续', '接连',
];

/**
 * **仓内既有词表②**＝`app/data/word-class.json` 四张表（`function`／`state`／`event`／`entity`）的
 * `words`（只取 ≥2 字，91 条去重，逐字照抄、不改序；该件 sha256 前 16＝`1969ed24439eed21`）。
 * 与 `EVENT_VERBS` 有 7 条重合（`EVENT_VERBS` 本就是 `event` 表的逐字照抄件），并集时去重，不新增词。
 * 用途与①同：给 `segmentWords` 一张**有出处**的开放类词源，消掉词内切点（`接‖纳` 就来自 `state` 表）。
 */
const SOURCE_WORD_CLASS_WORDS: readonly string[] = [
  '开心', '高兴', '快乐', '难过', '伤心', '委屈', '害怕', '紧张', '安心', '温暖',
  '暖和', '生气', '愤怒', '失望', '幸福', '害羞', '尴尬', '踏实', '孤单', '心疼',
  '平静', '舒服', '难受', '兴奋', '想哭', '感动', '喜悦', '悲伤', '接纳', '厌恶',
  '恐惧', '惊讶', '期待', '趋近', '疏离', '遇见', '碰见', '认识', '上班', '下班',
  '上学', '放学', '旅行', '旅游', '结婚', '吵架', '分手', '生病', '住院', '做饭',
  '散步', '加班', '搬家', '离开', '发生', '我们', '你们', '他们', '她们', '妈妈',
  '爸爸', '父母', '奶奶', '爷爷', '外婆', '外公', '姥姥', '姥爷', '姐姐', '妹妹',
  '哥哥', '弟弟', '朋友', '同学', '同事', '老师', '邻居', '室友', '老板', '医生',
  '护士', '孩子', '女儿', '儿子', '男朋友', '女朋友', '爱人', '丈夫', '妻子', '对象',
  '家人',
];

/**
 * **内置词表**＝本件已可枚举的闭类表（多字连词／多字状语引导词／多字事件词／三张排除词表）
 * ∪ **仓内既有词表的两件**（`SOURCE_SYNONYM_ROOTS`／`SOURCE_WORD_CLASS_WORDS`，H3／U1 追加）。
 * 单字不成「词内」，不入表；表内容各有出处或标「团队构造·可调」（见各表注释），本常量只做**并集**，
 * 不新增任何词。
 */
const BUILTIN_WORDS: readonly string[] = [
  ...CONJUNCTIONS,
  ...ADVERBIAL_CUES,
  ...EVENT_VERBS,
  ...NON_CONJUNCTION_WORDS,
  ...NON_VERB_WORDS,
  ...DE_EXCLUDES,
  ...SOURCE_SYNONYM_ROOTS,
  ...SOURCE_WORD_CLASS_WORDS,
].filter((word) => word.length >= 2);

/** 长词优先、同级按字典序（可复现）的比对序；词表合并后用于最长匹配。 */
const byLengthDesc = (a: string, b: string): number => b.length - a.length || (a < b ? -1 : a > b ? 1 : 0);

/** 内置序（进程内只算一次）。 */
const BUILTIN_WORDS_BY_LENGTH: readonly string[] = [...new Set(BUILTIN_WORDS)].sort(byLengthDesc);

/**
 * 内置词表 ∪ 调用方 `lexicon` 的比对序（去重／去掉空串；每次调用最多算一次）。
 *
 * 〔H147·seg〕`allowSingle`（默认 **false**）＝是否让**单字**也进比对序：
 * - `false` ⇒ 逐字节等价于 H143 行为（`filter(word => word.length >= 2)` 原位保留）；
 * - `true` ⇒ 单字词（`我/会/的/们/都/在/等`）也能命中 ⇒ 目标句不再落单字碎片（判据①）。
 * 开关只改「哪些词形可命中」，**不改任何切点/守门/成组规则**。
 */
function wordOrder(lexicon: readonly string[], allowSingle = false): readonly string[] {
  if (lexicon.length === 0) return BUILTIN_WORDS_BY_LENGTH;
  const minLength = allowSingle ? 1 : 2;
  const extra = lexicon.filter((word) => word.length >= minLength);
  if (extra.length === 0) return BUILTIN_WORDS_BY_LENGTH;
  return [...new Set([...BUILTIN_WORDS_BY_LENGTH, ...extra])].sort(byLengthDesc);
}

/**
 * 词序列的一段：`[start,end)`（相对被切文本）。
 * `known=true`＝命中词表（是一个**词**）；`known=false`＝词表不认识，按**单字**成段（不是词）。
 */
export interface WordSpan {
  readonly start: number;
  readonly end: number;
  readonly text: string;
  readonly known: boolean;
}

/**
 * 取词：**词表最长匹配、不重叠**（零模型；同输入同输出）。
 * 未命中处逐**单字**成段（`known=false`）——「不认识就不能假装是词」，故它两侧都是**合法切点**
 * （词表缺口的残留因此不被隐藏：见导出的 `checkWordBoundaries`）。
 */
export function segmentWords(text: string, lexicon: readonly string[] = [], allowSingle = false): readonly WordSpan[] {
  const order = wordOrder(lexicon, allowSingle);
  const spans: WordSpan[] = [];
  let i = 0;
  while (i < text.length) {
    let word: string | undefined;
    for (const candidate of order) {
      if (text.startsWith(candidate, i)) {
        word = candidate;
        break;
      }
    }
    const length = word === undefined ? 1 : word.length;
    spans.push(Object.freeze({ start: i, end: i + length, text: text.slice(i, i + length), known: word !== undefined }));
    i += length;
  }
  return Object.freeze(spans);
}

// ─────────────────────────────────────────────────────────────────────────────
// 主动词判定（自检＋切分锚点共用）
// ─────────────────────────────────────────────────────────────────────────────

/** 一个命中的动词：相对文中的起点与词形。 */
interface VerbHit {
  readonly index: number;
  readonly word: string;
}

/**
 * 把词表里的词原位遮成不可命中字符（**长度不变 ⇒ 偏移不变**；长词优先，同级按字典序保证可复现）。
 * 同一机制供「非动词词」「非连词词」两处使用：遮罩只挡单字命中，不做分词。
 */
function maskWords(text: string, words: readonly string[]): string {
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

/** 把「含连词字但本身不是连词」的词原位遮成不可命中字符（规则 2 用）。 */
function maskNonConjunctions(text: string): string {
  return maskWords(text, NON_CONJUNCTION_WORDS);
}

/** 把「含事件词但本身不是动词」的词原位遮成不可命中字符。 */
function maskNonVerbs(text: string): string {
  return maskWords(text, NON_VERB_WORDS);
}

/**
 * 块内**词序列**（相对块首）——切点守门的唯一依据（H2／T1：先取词，再在词序列上落切点）。
 * 「词内」的判据＝切点严格落在某个 `known` 段的内部（`start < pos < end`）；落在段边界上不是词内。
 * 词来源＝内置闭类表 ∪ 调用方 `lexicon`（**不自造开放词表**：设计件未给词表来源，见文件头）。
 */
function chunkWords(chunk: string, lexicon: readonly string[], allowSingle = false): readonly WordSpan[] {
  return segmentWords(chunk, lexicon, allowSingle);
}

/** 切点是否严格落在某个**词**内部；是则返回该词的词形与区间（相对块首），否则 undefined。 */
function wordAtCut(
  words: readonly WordSpan[],
  offset: number,
): { start: number; end: number; word: string } | undefined {
  for (const word of words) {
    if (word.known && offset > word.start && offset < word.end) return { start: word.start, end: word.end, word: word.text };
  }
  return undefined;
}

/** 该偏移是否落在词边界上（＝某一词段的段首；偏移 0 与块尾天然合法）。 */
function isWordBoundary(words: readonly WordSpan[], offset: number): boolean {
  if (offset <= 0) return true;
  return words.some((word) => word.start === offset);
}

/**
 * **词边界复核**（导出给外部仪器／核验方独立跑，不依赖本件私有函数）。
 * 判据（T1 简报原文）：**任一切点两侧都必须是完整词**——即切点必须是词序列的段边界，
 * 不得落在任何 `known` 词内部。负控制：把切点故意放进词内 ⇒ `ok=false`。
 */
export interface WordBoundaryCut {
  /** 切点（绝对下标）。 */
  readonly pos: number;
  /** 该切点是否合法（两侧都是完整词）。 */
  readonly ok: boolean;
  /** 左侧紧邻的段（切点左近的那个词）。 */
  readonly left: string;
  /** 右侧紧邻的段。 */
  readonly right: string;
  /** 若切点落在词内，这里是那个词的词形；否则 `null`。 */
  readonly insideWord: string | null;
}

export interface WordBoundaryCheck {
  /** 全部切点都合法才为 `true`。 */
  readonly ok: boolean;
  /** 整段文本的词序列（`known=false`＝词表不认识，按单字成段）。 */
  readonly words: readonly WordSpan[];
  readonly cuts: readonly WordBoundaryCut[];
  /** 落在词内的切点个数（＝ `ok` 为 false 时的违反条数）。 */
  readonly violations: number;
}

export function checkWordBoundaries(
  text: string,
  spans: readonly { readonly start: number; readonly end: number }[],
  lexicon: readonly string[] = [],
): WordBoundaryCheck {
  const words = segmentWords(text, lexicon);
  const cuts: WordBoundaryCut[] = [];
  for (let i = 0; i + 1 < spans.length; i += 1) {
    const pos = (spans[i] as { readonly end: number }).end;
    const inside = wordAtCut(words, pos);
    const leftSpan = [...words].filter((word) => word.end === pos).pop();
    const rightSpan = words.find((word) => word.start === pos);
    cuts.push(
      Object.freeze({
        pos,
        ok: inside === undefined && isWordBoundary(words, pos),
        left: leftSpan === undefined ? '' : leftSpan.text,
        right: rightSpan === undefined ? '' : rightSpan.text,
        insideWord: inside === undefined ? null : inside.word,
      }),
    );
  }
  const violations = cuts.filter((cut) => !cut.ok).length;
  return Object.freeze({ ok: violations === 0, words, cuts: Object.freeze(cuts), violations });
}

/** 一条**谓语链**（链内动词不另计主动词）：`[start,end)` 覆盖链首动词起点到链尾动词终点。 */
interface VerbChain {
  readonly start: number;
  readonly end: number;
  readonly hits: readonly VerbHit[];
}

/** 按事件词表做**最长匹配、不重叠**扫描；`index` 是词形在 `text` 中的**字符下标**。 */
function scanVerbs(text: string): readonly VerbHit[] {
  const masked = maskNonVerbs(text);
  const hits: VerbHit[] = [];
  let i = 0;
  while (i < masked.length) {
    const word = VERBS_BY_LENGTH.find((candidate) => masked.startsWith(candidate, i));
    if (word === undefined) {
      i += 1;
      continue;
    }
    hits.push({ index: i, word });
    i += word.length;
  }
  return hits;
}

/**
 * 链内间隔判据：两个动词之间只隔「胶水字」（补语字／体标记），或只隔 ≤`COMPLEMENT_GAP` 个字
 * 且其中每个非胶水字都**紧跟在胶水字之后**（补语短语内部的实词，如「笑·出声·来」里的「声」）。
 * 后一条挡的是「开门·出去」这类跨谓语句：`门` 紧跟的是动词 `开`，不是胶水字 ⇒ 不合并。
 * **团队构造·可调**（设计件未给补语表；判据只用「序」与已申报的间隔上限，不引入新数值）。
 */
function gapKeepsChain(masked: string, from: number, to: number): boolean {
  if (to < from) return false;
  const gap = masked.slice(from, to);
  if (gap.length > COMPLEMENT_GAP) return false;
  for (let k = 0; k < gap.length; k += 1) {
    if (CHAIN_GLUE_CHARS.includes(gap.charAt(k))) continue;
    const previous = k === 0 ? '' : gap.charAt(k - 1);
    if (previous === '' || !CHAIN_GLUE_CHARS.includes(previous)) return false;
  }
  return true;
}

/**
 * 把扫描到的动词切成**谓语链**（同一机制供自检与切分锚点用）。
 *
 * 合并判据（两条，方向不同）：
 * - **补语读法**：当前动词 ∈ `COMPLEMENT_ROLE_VERBS` 且与前一条链的链尾之间只隔胶水字
 *   （「看·见」「打·开」「走·过·去」「笑·出声·来」）；
 * - **助动读法**：链首动词 ∈ `AUX_ROLE_VERBS`（链内只有它命中过）且与当前动词之间只隔胶水字
 *   （「去·看」「想·去」）。
 * 两条都不成立 ⇒ 新开一条链（＝另一个主动词）。链首不是助动词时**不**向后合并：
 * 「走过来·坐下」里的 `来` 已作为补语并入首链，`坐` 仍算第二个主动词。
 */
function matchChains(text: string): readonly VerbChain[] {
  const masked = maskNonVerbs(text);
  const hits = scanVerbs(text);
  const chains: VerbChain[] = [];
  for (const hit of hits) {
    const current = chains[chains.length - 1];
    if (current !== undefined) {
      const tail = current.hits[current.hits.length - 1] as VerbHit;
      const gapOk = gapKeepsChain(masked, tail.index + tail.word.length, hit.index);
      const asComplement = gapOk && COMPLEMENT_ROLE_VERBS.includes(hit.word);
      const asAuxHead = gapOk && current.hits.length === 1 && AUX_ROLE_VERBS.includes(tail.word);
      if (asComplement || asAuxHead) {
        chains[chains.length - 1] = { start: current.start, end: hit.index + hit.word.length, hits: [...current.hits, hit] };
        continue;
      }
    }
    chains.push({ start: hit.index, end: hit.index + hit.word.length, hits: [hit] });
  }
  return chains;
}

/** 自检读数：一个意群内出现了几个主动词。 */
export interface ActiveVerbCheck {
  readonly text: string;
  /** 判据：主动词**至多 1 个**（设计件 §一「不应出现两个主动词」）。 */
  readonly ok: boolean;
  /**
   * **谓语链**的原文片段（按出现序），不是单字命中。
   * 「看见」→ `['看见']`（一条链）；「她又吃又喝」→ `['吃','喝']`（两条链）。
   */
  readonly verbs: readonly string[];
}

/**
 * 自检（可机检）：一个意群内**不应出现两个主动词**。
 * 纯函数、不抛错、只报读数 —— 调用方（切分器／入库／核验）都用这一份判据。
 * 计数单位＝**谓语链**（同一条链只算 1 个主动词），判据本身（`>1` 即红）逐字来自设计件。
 */
export function checkActiveVerbs(text: string): ActiveVerbCheck {
  const verbs = matchChains(text).map((chain) => text.slice(chain.start, chain.end));
  return Object.freeze({ text, ok: verbs.length <= 1, verbs: Object.freeze(verbs) });
}

/** 同上，但**违反即抛**（供负控制与入库前守门用；抛法同仓 `[subconscious]` 前缀）。 */
export function assertOneActiveVerb(text: string): void {
  const check = checkActiveVerbs(text);
  if (!check.ok) {
    throw new Error(`[subconscious] 意群内出现两个以上主动词（${check.verbs.join('／')}）：${text}`);
  }
}

/** 块内第一条谓语链（切分锚点用：规则 3／4 切在链首前，规则 5 切在链尾后）。 */
function firstChain(text: string): VerbChain | undefined {
  return matchChains(text)[0];
}

// ─────────────────────────────────────────────────────────────────────────────
// 候选边界（规则 2–6）
// ─────────────────────────────────────────────────────────────────────────────

/** 切分规则号（1 标点＝切块阶段；7＝软约束＝收尾阶段；此处只产出 2–6 的候选）。 */
type SplitRule = 2 | 3 | 4 | 5 | 6;

/**
 * 切点来源：`'tokens'`＝**词元序列**给的边界（`team/spec-token-groups.md:8`，优先）；
 * `2`–`6`＝七条规则里的某一条（只在无词元证据处做冷启动兜底）。
 */
type SplitSource = SplitRule | 'tokens';

/** 被词元证据挤掉的规则候选（让路留痕，转成 `rule-defer` 标记；`pos`／`chosen` 为绝对下标）。 */
interface RuleDeferRecord {
  readonly rule: SplitRule;
  readonly pos: number;
  readonly chosen: number;
  /** 该候选所在的块区间（绝对下标，左闭右开）——标记要指回块，才能看出「让的是哪一刀」。 */
  readonly chunkStart: number;
  readonly chunkEnd: number;
}

interface BoundaryCandidate {
  readonly rule: SplitRule;
  /** 相对块首的切点（切点右侧从该字符起属于下一块）。 */
  readonly offset: number;
}

/** 找出块内某条规则给出的所有候选切点（相对块首）。 */
function candidatesOfRule(rule: SplitRule, chunk: string): readonly BoundaryCandidate[] {
  const out: BoundaryCandidate[] = [];
  const push = (offset: number): void => {
    if (offset > 0 && offset < chunk.length) out.push({ rule, offset });
  };

  if (rule === 2) {
    // **最长匹配、不重叠**（同一机制同 `matchVerbs`）：多字连词整体吃掉它占的字符，
    // 单字连词（和／与／同／而／或／但）不会在「而且」「或者」「还是」内部再命中一次；
    // 含连词字但本身不是连词的词（温和／参与／同意……）先做长度不变遮罩，单字不再命中。
    const masked = maskNonConjunctions(chunk);
    let i = 0;
    while (i < masked.length) {
      const word = CONJUNCTIONS_BY_LENGTH.find((candidate) => masked.startsWith(candidate, i));
      if (word === undefined) {
        i += 1;
        continue;
      }
      push(i); // 连词前
      push(i + word.length); // 连词后
      i += word.length;
    }
    return out;
  }

  const chain = firstChain(chunk);
  if (chain === undefined) return out;
  const verb = chain.start;

  if (rule === 3) {
    const prefix = chunk.slice(0, verb);
    const hasCue = ADVERBIAL_CUES.some((cue) => prefix.includes(cue));
    if (hasCue && prefix.length >= LEN_FLOOR) push(verb); // 状语独立出去，切在谓语前
    return out;
  }

  if (rule === 4) {
    const prefix = chunk.slice(0, verb);
    const longSubject = prefix.length > SUBJECT_LONG;
    const withModifier = prefix.includes('的');
    if (longSubject || withModifier) push(verb); // 主谓之间
    return out;
  }

  if (rule === 5) {
    // 切在**链尾**之后（「看·见」是一条链，动宾边界在链尾，不在链中）；
    // H2／T1：再吞掉链尾紧跟的**体标记与结果补语**（了着过得到／完掉好光住成遍）——
    // 否则「吃·完」的「完」会被甩到下一块（核验件 s6：「粥一口一口吃｜完然后站起来」）。
    let after = chain.end;
    while (after < chunk.length && CHAIN_TAIL_CHARS.includes(chunk.charAt(after))) after += 1;
    const object = chunk.slice(after);
    // 宾语「长」＝宾语占本块**比例大于 1/2**（比例判据，不用拍的阈值）。
    if (object.length > 0 && object.length / chunk.length > 1 / 2) push(after);
    return out;
  }

  // rule 6：「的」后切；固定串（目的／的确／的话／似的）里的「的」不算边界。
  const excluded = new Set<number>();
  for (const word of DE_EXCLUDES) {
    let at = chunk.indexOf(word);
    while (at >= 0) {
      for (let k = at; k < at + word.length; k += 1) excluded.add(k);
      at = chunk.indexOf(word, at + word.length);
    }
  }
  for (let i = 0; i < chunk.length; i += 1) {
    if (chunk.charAt(i) === '的' && !excluded.has(i)) push(i + 1);
  }
  return out;
}

/**
 * 被守门丢弃的候选：切点落在受保护词内部 ⇒ 不许切（改由下一条规则或留原样），并记 `word-cut`。
 * `pos`＝切点的文中绝对下标；`wordStart`／`wordEnd`＝该词在文中的区间（供标记定位）。
 * 受保护词＝**内置表**（`PROTECTED_WORDS`）∪ **调用方词表**（`lexicon`）。
 */
interface WordCutReject {
  readonly rule: SplitRule;
  readonly pos: number;
  readonly word: string;
  readonly wordStart: number;
  readonly wordEnd: number;
}

/**
 * 在块 `[start,end)` 里按规则优先级（2→3→4→5→6）挑一个切点：
 * 先取**优先级最高且有候选的规则**，再在该规则的候选里取**离块算术中点最近**者
 * （比例位置；并列时取靠前者，保证可复现）。两侧都须 ≥ `LEN_FLOOR` 才算数。
 *
 * 规则 6 另加一条下界：切点右侧也须 ≥ `LEN_TARGET_MIN`（软约束下界，设计件 §一-7）。
 * 理由（团队构造·可调）：`的` 是定语边界，切在「的」后会让中心语只剩余几字（「外面的」｜「雨声」），
 * 不成意群；右侧不足软约束下界时**宁可不切**——不切也是一条明确判据，不是静默。
 *
 * **词界守门**（对所有规则生效，H2／T1 改为「先取词」驱动）：块先经 `chunkWords` 切成**词序列**，
 * 合法偏移＝词段的**段首**；候选切点若严格落在某个 `known` 词内部 ⇒ 丢弃并写进 `rejects`
 * （调用方转成 `word-cut`）。宁可少切一刀，也不切在词内。
 *
 * 谓语链内部不会被切：规则 3／4 的锚点是**链首**、规则 5 的锚点是**链尾（并吞链尾补语后）**，
 * 候选天然落在链边界上（「看·见」这类两词链不再被劈成两块——R2 的 A9 就是被劈的实例）。
 */
/**
 * **打点记录**：一次切点裁决的来历（判据①「词库命中时不走规则」的可核读数）。
 * 只由 `splitSenseGroupsTrace` 收集；主流程 `splitSenseGroups` 不产出它（输入输出形状不变）。
 */
export interface SenseGroupBoundaryChoice {
  /** 该次裁决所在的块区间（绝对下标，左闭右开）。 */
  readonly chunkStart: number;
  readonly chunkEnd: number;
  /** 选中的切点（绝对下标）。〔H142〕`source='tokens'` 时块内有**多**刀，本格只记**第一个**切点；
   *  该块的刀数见 `evidenceCount`。 */
  readonly pos: number;
  /** `'tokens'`＝词元库（词元序列）赢；`2`–`6`＝冷启动兜底层的那条规则。 */
  readonly source: SplitSource;
  /** `source='tokens'` ⇒ 该块 token 边界数（＝该块意群数 − 1）；兜底层 ⇒ `0`。 */
  readonly evidenceCount: number;
  /** 该块内被词元证据压掉、记入 `rule-defer` 的规则候选条数。 */
  readonly deferredRuleCandidates: number;
}

function chooseBoundary(
  text: string,
  start: number,
  end: number,
  lexicon: readonly string[],
  rejects: WordCutReject[],
  defers: RuleDeferRecord[],
  choices?: SenseGroupBoundaryChoice[],
  allowSingle = false,
): { pos: number; source: SplitSource } | null {
  const chunk = text.slice(start, end);
  const words = chunkWords(chunk, lexicon, allowSingle);
  const rules: readonly SplitRule[] = [2, 3, 4, 5, 6];

  // ── 第一段：**词元证据层**（`team/spec-token-groups.md:8`「按词元库切」）────────────────────────
  // 〔H142〕本函数现在**只在块内不足两段 token**时被调到；块内 token 段 ≥2 的情况已由 `tokenSpansOf`
  // 逐段落刀处理（见 `splitChunk`）。这一段保留原样（H100 的实现一字未改），由判据件的 NC3 证明它仍能切。
  // 候选＝块内相邻两段**都命中词表**时的段边界（＝词元序列给出的切点），且两侧都 ≥ LEN_FLOOR。
  const evidence: number[] = [];
  for (let index = 1; index < words.length; index += 1) {
    const left = words[index - 1] as WordSpan;
    const right = words[index] as WordSpan;
    if (!left.known || !right.known) continue;
    const offset = right.start;
    if (offset <= 0 || offset >= chunk.length) continue;
    if (offset < LEN_FLOOR || chunk.length - offset < LEN_FLOOR) continue;
    evidence.push(offset);
  }
  if (evidence.length > 0) {
    const chosen = nearestToMidpoint(evidence.map((offset) => start + offset), start, end);
    // 规则让路留痕：规则本来会切在哪（除被选中者外的合法候选），逐条交出去
    const defersBefore = defers.length;
    collectRuleCandidates(start, end, chunk, words, rules, rejects, (rule, pos) => {
      if (pos !== chosen) defers.push({ rule, pos, chosen, chunkStart: start, chunkEnd: end });
    });
    choices?.push({
      chunkStart: start,
      chunkEnd: end,
      pos: chosen,
      source: 'tokens',
      evidenceCount: evidence.length,
      deferredRuleCandidates: defers.length - defersBefore,
    });
    return { pos: chosen, source: 'tokens' };
  }

  // ── 第二段：**冷启动兜底层**（无词元证据处，行为与引入词元库前逐字相同）──────────────────────────
  for (const rule of rules) {
    const kept: number[] = [];
    collectRuleCandidates(start, end, chunk, words, [rule], rejects, (_rule, pos) => {
      kept.push(pos);
    });
    if (kept.length === 0) continue;
    const pos = nearestToMidpoint(kept, start, end);
    choices?.push({
      chunkStart: start,
      chunkEnd: end,
      pos,
      source: rule,
      evidenceCount: 0,
      deferredRuleCandidates: 0,
    });
    return { pos, source: rule };
  }
  return null;
}

/** 取离块算术中点最近者（比例位置；并列取靠前者，保证可复现）。`2×中点` 用整数算，避免小数。 */
function nearestToMidpoint(candidates: readonly number[], start: number, end: number): number {
  const midpoint2 = start + end;
  let best = candidates[0] as number;
  for (const pos of candidates) {
    const dBest = Math.abs(best * 2 - midpoint2);
    const dCur = Math.abs(pos * 2 - midpoint2);
    if (dCur < dBest || (dCur === dBest && pos < best)) best = pos;
  }
  return best;
}

/**
 * 收一条规则在块内的**合法候选切点**（带两侧长度约束与词界守门）：
 * - 落在某个 `known` 词内部 ⇒ 丢弃并记 `word-cut`（`rejects`）；
 * - 不在词段边界上 ⇒ 丢弃（不静默：词界守门不产生切点即可，规则还有别的候选）；
 * - 两侧不足 `LEN_FLOOR`（规则 6 右侧用 `LEN_TARGET_MIN`）⇒ 不采用。
 * `take(rule, pos)` 拿到的是**绝对下标**。
 */
function collectRuleCandidates(
  start: number,
  end: number,
  chunk: string,
  words: readonly WordSpan[],
  rules: readonly SplitRule[],
  rejects: WordCutReject[],
  take: (rule: SplitRule, pos: number) => void,
): void {
  for (const rule of rules) {
    const minRight = rule === 6 ? LEN_TARGET_MIN : LEN_FLOOR;
    for (const candidate of candidatesOfRule(rule, chunk)) {
      const pos = start + candidate.offset;
      const insideWord = wordAtCut(words, candidate.offset);
      if (insideWord !== undefined) {
        rejects.push({
          rule,
          pos,
          word: insideWord.word,
          wordStart: start + insideWord.start,
          wordEnd: start + insideWord.end,
        });
        continue;
      }
      if (!isWordBoundary(words, candidate.offset)) continue;
      if (pos - start < LEN_FLOOR || end - pos < minRight) continue;
      take(rule, pos);
    }
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 输出形状
// ─────────────────────────────────────────────────────────────────────────────

/** 一个切出的字符区间（左闭右开；`text.slice(start,end)` 即意群原文）。 */
export interface SenseSpan {
  readonly text: string;
  readonly start: number;
  readonly end: number;
}

/** 如实申报的「没做成」记录种类。 */
export type SplitFlagKind =
  /**
   * 短于 `LEN_FLOOR` 且两侧都是标点／句界，无处可并 ⇒ 只能单独成块（**记录在案，不静默**）。
   * 注：规则 2–6 的切点本身要求两侧都 ≥ `LEN_FLOOR`，故**不会**切出更短的碎块；
   * 本标记只可能来自标点边界（规则 1）切出的原子块。
   */
  | 'short-standalone'
  /** 超 20 字且块内**无可用的规则 2–6 边界**，只能原样留成一意群（设计件 §一-7「超 20 字在下一可能边界强切」——无边界可强切）。 */
  | 'overlong'
  /** 自检红：该意群内含两个以上主动词（设计件 §一 自检）。 */
  | 'two-verbs'
  /**
   * 某条规则的候选切点**落在受保护词内部**（温和／参与／同意／而且……），已丢弃该候选。
   * 记录在案＝不静默：这一刀本来会被切在词内，现在不切（改走下一条规则或留原样）。
   */
  | 'word-cut'
  /**
   * 七条规则的候选**让路**给词元序列给的切点（H100：`team/spec-token-groups.md:8` 词元库优先）。
   * 记录在案＝不静默：这一条规则的这一刀本来要切在这里，现在由词元边界决定（`start/end` 覆盖整块）。
   */
  | 'rule-defer';

export interface SplitFlag {
  readonly kind: SplitFlagKind;
  readonly start: number;
  readonly end: number;
  readonly text: string;
  readonly note: string;
}

/** 切分请求：意群的身份字段（`sentenceId`／`t`／`f`／`scopes`）由调用方给，切分器不造。 */
export interface SenseGroupSplitRequest {
  readonly text: string;
  readonly sentenceId: string;
  readonly t: number;
  /** 烂度 0–1（S1 `SenseGroup.f`；切分器不改写它，只透传）。 */
  readonly f: number;
  readonly scopes: readonly string[];
  /**
   * **调用方给的不可切词表**（可缺省＝空表＝只用内置表）。
   *
   * 为什么由调用方给而不内置：设计件 §一 只给七条规则，**没有给词表来源**（见报告 §7 未决第 1 条）；
   * 本件不自造词表（那等于自定口径）。缺表时的残留已在报告里量化（动词侧词内切点），
   * 给表后这些切点会被 `word-cut` 守门丢弃**并标记**（不静默）。
   * 缺省（`singleCharWords` 不为 true）时**只接受长度 ≥2 的词**，单字与空串忽略；
   * 打开 `singleCharWords` 后单字词也接受（见下一格）。
   */
  readonly lexicon?: readonly string[];
  /**
   * 〔H147·seg〕**单字词开关**（默认 `false`）。
   *
   * 为什么加：所有者判据①要求「开完会的时候朋友们都在等我」切分**无单字碎片**，而 H143 口径下
   * `wordOrder` 恒过滤 `<2` 字（`sense-group.ts` 文件头）：`会/的/们/都/在/等/我` 这类单字词永远
   * `known=false`，只换词表达不成判据①。
   * - `false`（缺省）⇒ **逐字节等价于 H143 行为**（既有夹具 100／142／143 不受扰动）；
   * - `true` ⇒ 单字词形也参与最长匹配；**只改「哪些词可命中」，不改切点/守门/成组规则**。
   * 上线与否属装配决策（本件不自定默认值）。
   */
  readonly singleCharWords?: boolean;
}

/** 切分结果：意群 ＋ 区间 ＋ 如实申报的未成项。 */
export interface SenseGroupSplit {
  readonly groups: readonly SenseGroup[];
  readonly spans: readonly SenseSpan[];
  readonly flags: readonly SplitFlag[];
  /** 自检结论：所有意群都至多 1 个主动词才为 true。 */
  readonly selfCheckOk: boolean;
}

// ─────────────────────────────────────────────────────────────────────────────
// 切分主流程
// ─────────────────────────────────────────────────────────────────────────────

/**
 * **词元序列给的切分**（〔H142〕一个 token 一个意群）：把块 `[start,end)` 按 `segmentWords` 的段边界
 * **全部落刀**，返回每段的绝对区间。段数 ≥2 ⇒ 该块由词元层裁决，规则不参与（见文件头 H142 节）。
 *
 * 全量分区：段与段首尾相接、覆盖整块（`model.ts:172` 的 `end-start === text.length` 契约照旧）。
 */
function tokenSpansOf(
  text: string,
  start: number,
  end: number,
  lexicon: readonly string[],
  allowSingle = false,
): readonly { start: number; end: number }[] {
  const segs = segmentWords(text.slice(start, end), lexicon, allowSingle);
  return segs.map((seg) => ({ start: start + seg.start, end: start + seg.end }));
}

/** 规则 1：按标点／空白切块（标点自身不进块）。返回块的 `[start,end)` 列表。 */
function punctuationChunks(text: string): readonly { start: number; end: number }[] {
  const chunks: { start: number; end: number }[] = [];
  let cursor = 0;
  let i = 0;
  while (i < text.length) {
    if (!PUNCTUATION.test(text.charAt(i))) {
      i += 1;
      continue;
    }
    if (i > cursor) chunks.push({ start: cursor, end: i });
    i += 1;
    cursor = i;
  }
  if (cursor < text.length) chunks.push({ start: cursor, end: text.length });
  return chunks;
}

/**
 * 〔H142〕**词元层 → 冷启动兜底**的逐块裁决：
 * 1. 块内 token 段 ≥2 ⇒ **逐段落刀**（一个 token 一个意群），规则不参与（`source='tokens'`）；
 * 2. 块内 token 段只有 1 段（无内部边界可落刀）⇒ **冷启动兜底层**：规则 2→3→4→5→6，行为与 H101 逐字相同。
 *
 * `choices` 只为打点服务（主流程缺省不收集）：token 层一条记录／块，`pos`＝该块**第一个**切点，
 * `evidenceCount`＝该块 token 边界数（＝意群数 − 1），`deferredRuleCandidates`＝0（规则未参与裁决，
 * 故没有「让路」可记；本件不补记假的让路条数）。
 */
function splitChunk(
  text: string,
  start: number,
  end: number,
  lexicon: readonly string[],
  out: { start: number; end: number }[],
  rejects: WordCutReject[],
  defers: RuleDeferRecord[],
  choices?: SenseGroupBoundaryChoice[],
  allowSingle = false,
): void {
  // ── 第一段：**词元层**（`team/spec-token-groups.md:8`「切开的每一段就是一个意群」）──────────────
  const tokenSpans = tokenSpansOf(text, start, end, lexicon, allowSingle);
  if (tokenSpans.length > 1) {
    for (const span of tokenSpans) out.push(span);
    choices?.push({
      chunkStart: start,
      chunkEnd: end,
      pos: (tokenSpans[0] as { readonly end: number }).end,
      source: 'tokens',
      evidenceCount: tokenSpans.length - 1,
      deferredRuleCandidates: 0,
    });
    return;
  }

  // ── 第二段：**冷启动兜底层**（无内部 token 边界，行为与引入词元库前逐字相同）────────────────────
  if (end - start <= LEN_FLOOR) {
    out.push({ start, end });
    return;
  }
  const boundary = chooseBoundary(text, start, end, lexicon, rejects, defers, choices, allowSingle);
  if (boundary === null) {
    out.push({ start, end });
    return;
  }
  splitChunk(text, start, boundary.pos, lexicon, out, rejects, defers, choices, allowSingle);
  splitChunk(text, boundary.pos, end, lexicon, out, rejects, defers, choices, allowSingle);
}

/** 把被词界守门丢弃的候选转成 `word-cut` 标记（同一 (规则,切点) 只记一次；按切点排序，可复现）。 */
function flagWordCuts(text: string, rejects: readonly WordCutReject[], flags: SplitFlag[]): void {
  const seen = new Set<string>();
  const ordered = [...rejects].sort((a, b) => a.wordStart - b.wordStart || a.pos - b.pos || a.rule - b.rule);
  for (const reject of ordered) {
    const key = `${reject.rule}:${reject.pos}`;
    if (seen.has(key)) continue;
    seen.add(key);
    flags.push({
      kind: 'word-cut',
      start: reject.wordStart,
      end: reject.wordEnd,
      text: text.slice(reject.wordStart, reject.wordEnd),
      note: `规则 ${reject.rule} 的候选切点（偏移 ${reject.pos}）落在词「${reject.word}」内部，已丢弃（不切在词内；改走下一条规则或留原样）`,
    });
  }
}

/**
 * 把「让路」的规则候选转成 `rule-defer` 标记（同一 (块,规则,切点) 只记一次；按块起点／切点排序，可复现）。
 * H100：词元证据赢时，规则本来要切的那几刀逐条留痕——不记就等于静默吞掉七条规则。
 */
function flagRuleDefers(text: string, defers: readonly RuleDeferRecord[], flags: SplitFlag[]): void {
  const seen = new Set<string>();
  const ordered = [...defers].sort((a, b) => a.chunkStart - b.chunkStart || a.pos - b.pos || a.rule - b.rule);
  for (const defer of ordered) {
    const key = `${defer.chunkStart}:${defer.rule}:${defer.pos}`;
    if (seen.has(key)) continue;
    seen.add(key);
    flags.push({
      kind: 'rule-defer',
      start: defer.chunkStart,
      end: defer.chunkEnd,
      text: text.slice(defer.chunkStart, defer.chunkEnd),
      note: `规则 ${defer.rule} 的候选切点（偏移 ${defer.pos}）让路给词元边界（偏移 ${defer.chosen}）：词元库优先（team/spec-token-groups.md:8）`,
    });
  }
}

/**
 * 规则 7 的第一半：短于 `LEN_FLOOR` 的块**如实标记**。
 * 说明：规则 2–6 的切点已要求两侧都 ≥ `LEN_FLOOR`，故不可能切出碎块——短块只可能来自
 * 规则 1 的标点边界（如「嗯。」本身就是一个原子块）。跨标点不合并（合并会破坏「标点即边界」），
 * 也不静默塞进邻块：留标记，交由调用方看。
 */
function flagShortSpans(
  text: string,
  spans: readonly { start: number; end: number }[],
  flags: SplitFlag[],
): void {
  for (const span of spans) {
    if (span.end - span.start >= LEN_FLOOR) continue;
    flags.push({
      kind: 'short-standalone',
      start: span.start,
      end: span.end,
      text: text.slice(span.start, span.end),
      note: `不足 ${LEN_FLOOR} 字且两侧为标点／句界（设计件 §一-7「短于 ${LEN_FLOOR} 字一般不单独成块」；跨标点不合并，故单独成块）`,
    });
  }
}

/** 规则 7 的第二半：超 `LEN_TARGET_MAX` 且块内无规则 2–6 边界 ⇒ 如实标记（不编切点）。 */
function flagOverlong(text: string, spans: readonly { start: number; end: number }[], flags: SplitFlag[]): void {
  for (const span of spans) {
    if (span.end - span.start <= LEN_TARGET_MAX) continue;
    flags.push({
      kind: 'overlong',
      start: span.start,
      end: span.end,
      text: text.slice(span.start, span.end),
      note: `超 ${LEN_TARGET_MAX} 字（软约束 ${LEN_TARGET_MIN}–${LEN_TARGET_MAX}），块内无规则 2–6 可用边界，未强切`,
    });
  }
}

/**
 * 切一句原文为意群（**纯函数**：同输入同输出，不取时钟、不读环境、不写盘）。
 *
 * 顺序（H142：**先词元库逐段落刀（一个 token 一个意群），块内不足两段才走规则**）：
 * 1 标点 →（逐块）**词元序列的段边界全部落刀**；块内 token 段不足 2 ⇒ 无内部边界，回落
 * 2 并列连词 → 3 状语独立 → 4 主谓之间 → 5 动宾之间 → 6「的」边界 →
 * 7 软约束（短块／超长无边界如实标记；只在兜底那一支记）。
 * 最后跑 §一 自检：每个意群都跑 `checkActiveVerbs`，不过则记 `two-verbs`。
 */
export function splitSenseGroups(request: SenseGroupSplitRequest): SenseGroupSplit {
  return splitSenseGroupsWithChoices(request);
}

/** 主流程本体（`choices` 缺省＝不收集打点，输出与 H100 完全一致）。 */
function splitSenseGroupsWithChoices(
  request: SenseGroupSplitRequest,
  choices?: SenseGroupBoundaryChoice[],
): SenseGroupSplit {
  const { text, sentenceId, t, f, scopes } = request;
  const allowSingle = request.singleCharWords === true;
  const minWordLength = allowSingle ? 1 : 2;
  const lexicon = (request.lexicon ?? []).filter((word) => word.length >= minWordLength);
  const flags: SplitFlag[] = [];
  const spans: { start: number; end: number }[] = [];
  const rejects: WordCutReject[] = [];
  const defers: RuleDeferRecord[] = [];

  for (const chunk of punctuationChunks(text)) {
    const local: { start: number; end: number }[] = [];
    // 〔H142〕token 段 ≥2 ⇒ 词元层逐段落刀（一个 token 一个意群），不再收集短块／超长标记：
    // 短意群是 §1 口径的**预期产物**，不是「没做成」；规则兜底那一支仍照旧记 `short-standalone`／`overlong`。
    const tokenSpans = tokenSpansOf(text, chunk.start, chunk.end, lexicon, allowSingle);
    if (tokenSpans.length > 1) {
      local.push(...tokenSpans);
      choices?.push({
        chunkStart: chunk.start,
        chunkEnd: chunk.end,
        pos: (tokenSpans[0] as { readonly end: number }).end,
        source: 'tokens',
        evidenceCount: tokenSpans.length - 1,
        deferredRuleCandidates: 0,
      });
    } else {
      splitChunk(text, chunk.start, chunk.end, lexicon, local, rejects, defers, choices, allowSingle);
      flagShortSpans(text, local, flags);
      flagOverlong(text, local, flags);
    }
    spans.push(...local);
  }
  flagWordCuts(text, rejects, flags);
  flagRuleDefers(text, defers, flags);

  const groups = spans.map((span) =>
    makeSenseGroup({
      text: text.slice(span.start, span.end),
      start: span.start,
      end: span.end,
      sentenceId,
      t,
      f,
      scopes,
    }),
  );

  for (const group of groups) {
    const check = checkActiveVerbs(group.text);
    if (check.ok) continue;
    flags.push({
      kind: 'two-verbs',
      start: group.start,
      end: group.end,
      text: group.text,
      note: `自检红：意群内出现 ${check.verbs.length} 个主动词（${check.verbs.join('／')}）`,
    });
  }

  const selfCheckOk = flags.every((flag) => flag.kind !== 'two-verbs');
  return Object.freeze({
    groups: Object.freeze(groups),
    spans: Object.freeze(spans.map((span) => Object.freeze({ text: text.slice(span.start, span.end), start: span.start, end: span.end }))),
    flags: Object.freeze(flags.map((flag) => Object.freeze(flag))),
    selfCheckOk,
  });
}

/** 打点结果：主流程输出原样 ＋ 逐块裁决来历（**判定不变**，只多一份可核读数）。 */
export interface SenseGroupSplitTrace {
  /** 与 `splitSenseGroups(同一 request)` 逐字相同的切分结果（打点不参与判定）。 */
  readonly split: SenseGroupSplit;
  /** 逐块裁决记录，按块起点／递归顺序排列。 */
  readonly choices: readonly SenseGroupBoundaryChoice[];
  /** 由词元库给出切点的次数（判据①：>0 且 `ruleBoundaries=0` ⇒ 该句规则全程未参与裁决）。 */
  readonly tokenBoundaries: number;
  /** 走冷启动兜底层的次数（判据②：块内无词元证据时规则仍切得动）。 */
  readonly ruleBoundaries: number;
}

/**
 * **判据①打点入口**：与 `splitSenseGroups` 同一次切分，额外返回逐块 `source`／`evidenceCount`。
 * 为什么另开一口而不改主流程输出：主流程的 `groups`／`spans`／`flags` 形状被 S3／S4 依赖，
 * 打点属于仪器需求，不该混进产品输出（也不该因此改任何既有断言）。
 */
export function splitSenseGroupsTrace(request: SenseGroupSplitRequest): SenseGroupSplitTrace {
  const choices: SenseGroupBoundaryChoice[] = [];
  const split = splitSenseGroupsWithChoices(request, choices);
  const frozen = Object.freeze(choices.map((choice) => Object.freeze(choice)));
  return Object.freeze({
    split,
    choices: frozen,
    tokenBoundaries: frozen.filter((choice) => choice.source === 'tokens').length,
    ruleBoundaries: frozen.filter((choice) => choice.source !== 'tokens').length,
  });
}

/**
 * 只要区间（供 S3 入库自行拼 `SenseGroup` 时复用同一份切分）：与 `splitSenseGroups` 的 `spans` 逐字相同。
 * `lexicon` 与 `SenseGroupSplitRequest.lexicon` 同一份（缺省＝只内置表）。
 */
export function splitSenseSpans(text: string, lexicon: readonly string[] = []): readonly SenseSpan[] {
  const words = lexicon.filter((word) => word.length >= 2);
  const spans: { start: number; end: number }[] = [];
  for (const chunk of punctuationChunks(text)) {
    const local: { start: number; end: number }[] = [];
    splitChunk(text, chunk.start, chunk.end, words, local, [], []);
    spans.push(...local);
  }
  return Object.freeze(spans.map((span) => Object.freeze({ text: text.slice(span.start, span.end), start: span.start, end: span.end })));
}

/** 判据用的软约束读数（报告里打印用；不影响切分结论）。 */
export const SENSE_GROUP_LIMITS = Object.freeze({
  lenTargetMin: LEN_TARGET_MIN,
  lenTargetMax: LEN_TARGET_MAX,
  lenFloor: LEN_FLOOR,
  subjectLong: SUBJECT_LONG,
});

/**
 * 判定用词表（只读导出，供**外部仪器**独立复核——不必读私有实现）。
 * 全部为**团队构造·可调**；事件词表不在此导出（它是照抄件，见文件头出处）。
 * `complementRoleVerbs`／`auxRoleVerbs`／`chainGlueChars` 是**谓语链判据**的三张表：
 * 外部仪器可以据此独立复算「哪两个动词算同一条链」，不必依赖本件的私有函数。
 */
export const SENSE_GROUP_WORDS = Object.freeze({
  conjunctions: Object.freeze([...CONJUNCTIONS]),
  nonConjunctionWords: Object.freeze([...NON_CONJUNCTION_WORDS]),
  nonVerbWords: Object.freeze([...NON_VERB_WORDS]),
  deExcludes: Object.freeze([...DE_EXCLUDES]),
  protectedWords: Object.freeze([...PROTECTED_WORDS]),
  complementRoleVerbs: Object.freeze([...COMPLEMENT_ROLE_VERBS]),
  auxRoleVerbs: Object.freeze([...AUX_ROLE_VERBS]),
  chainGlueChars: CHAIN_GLUE_CHARS,
  complementGap: COMPLEMENT_GAP,
  /** H2／T1：结果补语字（规则 5 落刀前吞掉的链尾）＋ 链尾尾串（体标记 ∪ 结果补语）。 */
  resultComplementChars: RESULT_COMPLEMENT_CHARS,
  chainTailChars: CHAIN_TAIL_CHARS,
  /** H2／T1：词序列用的**内置词表**（＝多字连词／多字状语引导词／多字事件词／三张排除词表的并集，不自造词）。 */
  builtinWords: BUILTIN_WORDS_BY_LENGTH,
  /**
   * H3／U1：**仓内既有词表的两件原表**（逐字照抄，供外部仪器直接与 `app/data/*.json` 对账，
   * 不必读私有实现）。`builtinWords` ＝ 其余表 ∪ 这两件的并集（去重后按长度降序）。
   */
  sourceSynonymRoots: Object.freeze([...SOURCE_SYNONYM_ROOTS]),
  sourceWordClassWords: Object.freeze([...SOURCE_WORD_CLASS_WORDS]),
});

