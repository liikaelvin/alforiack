/**
 * core/subconscious/event-points.ts —— 整句层＝事件点（规则连边＋**链即事件**＋模板成句）
 *
 * H168 首版把整句层从「成员原文拼接」改成事件点，但切口是三段窗口（每个「起」各自一个事件）⇒ 事件点 283 > 原整句层 225。
 * **H169 只改粒度**：同一朵云内按冻结规则连边后取**连通分量**，**一条链＝一个事件**（不再按三段窗口切）。链内分工：
 * 取链内**最早一条「起」**与**最末一条「合」**成句，中间「承」**只进成员集、不进模板句**（压缩不展开）。
 *
 * ## 这一件替代什么
 * H161 的整句层是「同一句里同时被点亮的两个意群点两两配对 ⇒ 一个新点」，文本＝成员原文**按出现序直接拼接**
 * （`layers.ts:mergeTextInAppearanceOrder`，无分隔符）。结果就是「连续 N 句：一／说／…」这种拼接串
 * （`merge.ts:MERGE_TEXT_HEADER_RE` 那一支）。本件把整句层改成**事件点**：在一朵云（情景）内按冻结规则连边，
 * 一条连通链出一个事件，**事件文本按模板成句**（不是拼接成员）。
 *
 * ## 口径（跑数前写定；跑后不回改）
 * - **规则表＝H163 冻结件逐字复制**：`_tmp/h163/rules.json`，`sha256=c7c5951cb5cf6840f68c1dc5423f1bf4390be2667622d064367e257646f847ab`
 *   （`app/reports/h163-causal-edges.md` 首屏登记同值）。运行时**不读** `_tmp/**`：表在下面写死；复制后视为冻结，
 *   看过读数再改表＝反向拟合。
 * - **连边只作切口依据，不落库**。边只在**同一朵云**内、按云内细节的 `(t, id)` 序、且**两侧说话人不同**时判
 *   （H163 的 `structures.ADJ`：「相邻轮对且 speaker 不同」——本件把「相邻轮」落到「云内相邻、说话人不同的下一条」）。
 * - **链＝云内连通分量**：云内细节按 `(t, id)` 全序；对每个 `i` 取其后**第一条说话人不同的**细节 `j`，若
 *   `edgeKindsOf(details[i], details[j])` 非空则 `union(i, j)`；并查集收集到的连通分量即一条因果链。
 *   **一条链＝一个事件**（H169 判据⑤：事件数与「含起链」数成双射，链集不重复）。
 * - **链内成分分工**：**起**＝链内位置最靠前且命中 `Q`（问）或 `PROMISE`（承诺）的细节；**合**＝链内位置
 *   在起之后、且其**入边**（`incoming[j]`）的结果类型（`resultOfKinds`）非空的最末一条 —— 入边命中
 *   `AGREE`／`SAME`（认同）、`NEG` 句首（冲突／反驳）、`BROKEN`（落空，须该边的前一条先命中 `PROMISE`）、
 *   `DONE`（兑现，同上）。中间成员（承）**只进成员集**、不写进模板句。
 * - **无起链不生事件**（链内一条「起」都没有 ⇒ 不出事件）：其成员作为**残留**并入本云**时间上最近的**前一个事件
 *   的成员集（没有则第一个事件），只做覆盖记账，不进模板句。
 * - **每云至多 `EVENT_MAX_PER_SCENE`＝5 个事件**（简报给的 N），超出按 `EVENT_RESULT_PRIORITY`
 *   「落空 > 冲突 > 兑现 > 日常」保留；**认同**未在简报的四类里 ⇒ 本件把它排在「兑现」之后、「日常」之前
 *   （团队构造·可调，见报告未决项）。被挤掉的**链**的成员并入其所在幸存事件的成员集（保覆盖），**不进模板句**。
 * - **未成事件的句子不生成事件点，但仍被事件点覆盖**：云内每一条细节最终都属于**恰好一个**事件的成员集
 *   （链成员 ＋ 残留归属 ＋ 被挤掉链的成员并入）。事件点只绑成员的**意群点**（`{pointId}`，
 *   `layers.ts:assertLayerBindings` 的硬约束：整句层只许绑意群层）。
 * - **每朵云至少一个事件**：**一条含起链都没有**的云出**日常兜底**事件（`origin='fallback'`），否则覆盖率会掉到
 *   含起信号的那 64.74%（`PLAN-run-mw98ijf8-j6aa.md` §4.3，算术证明）。这一条是保覆盖的**必选项**。
 * - 〔H170·所有者裁定①〕**单细节不建点**：候选事件只罩 **1 条细节**（成员集 < 2）⇒ **不建**，成员按既有残留路径
 *   并进本云幸存的多成员事件（规则同上一条「残留」）；整朵云没有多成员事件可承接时**保留 1 个**。
 *   实现位置＝`describeSceneEvents` 的规划末段（`keptEvents`），事件点生长与 `eventLayerStats` 共用同一份读数。
 *
 * ## 模板（骨架字固定；槽位只许填结构判定出的成分）
 * - 起＋合（问）：`{主体}问「{对象}」，{结果}`
 * - 起＋合（承诺）：`{主体}{触发词}{对象}，{结果}`
 * - 缺合（问）：`{主体}问「{对象}」`；缺合（承诺）：`{主体}{触发词}{对象}`
 *   （承诺触发词之后没有跨度 ⇒ 降级成 `{主体}说「{对象}」`，不给结论）
 * - 无起（日常兜底）：`{主体}说「{对象}」`
 * - **主体**＝`detail.speaker` 经 `SPEAKER_TO_SUBJECT` 映射（`her→她`／`user→用户`／其它原样）；
 *   **触发词**＝命中 `PROMISE` 的那一段原文本身（不改写、不扩同义）；
 *   **对象**＝触发词之后到最近标点的**原文跨度**（去掉句首人称代词、截断到 `OBJECT_MAX_CHARS`；
 *   问／日常取原句第一个从句、截断同上）；
 *   **结果**＝**闭集** `EVENT_RESULT_TAILS`（落空／冲突／兑现／认同，各一条固定尾句）。
 *   骨架里的固定字只有 `问`／`说`／`，`／`「」`——它们在**模板**里，不在槽位里；槽位一词不新造。
 *   〔未裁项 D-2：`问`／`说` 属骨架字，若所有者要求「槽位也只能是表内触发词」，这两处要改口径，见报告。〕
 *
 * ## 纪律
 * - 纯函数：不读时钟／环境／随机／文件；同输入逐字同输出（排序键全序：`(t, id)` 与码位序）；
 *   传入 `Store` 一个字段都不动，返回的全是新冻结对象。
 * - **不调模型**、不读 `_tmp/**`、不落盘。
 * - **不自证**：本件只产出判据与读数；「覆盖不降／文本通顺」由外部仪器（`verify` 任务）复算。
 *
 * ## 概念层
 * 概念层的**输入**按简报应改为「从事件点统计」。本单**只留接口**
 * （`eventLayerStats`），**未接线** `layers.ts:growCrossSceneConcepts`——改它的判据＝动概念层，与 run 纪律冲突。
 */

import type { Detail, MemoryBinding, MemoryPoint, Store } from './model.js';
import { assertStore, makeMemoryPoint, storeAddPoint } from './model.js';
import { assertLayerBindings, inheritLayerTouchpoints, sinkPoints, unionTouchpoints } from './layers.js';

/** 规则表出处与指纹（运行时只读本文件里的常量，不读 `_tmp/**`）。 */
export const EVENT_RULE_SOURCE = Object.freeze({
  version: 'h163-rules-v1-frozen',
  path: '_tmp/h163/rules.json',
  sha256: 'c7c5951cb5cf6840f68c1dc5423f1bf4390be2667622d064367e257646f847ab',
  note: 'H163 冻结表逐字复制（表串见 EVENT_EDGE_TABLES）；复制后视为冻结。',
});

/**
 * 冻结表的**正则源串**（与 `_tmp/h163/rules.json` 的 `tables` 逐字相同；`Q`／`NEG`／`AGREE`／`SAME`／
 * `PROMISE`／`BROKEN`／`DONE` 七张，事件切口只用这七张）。`CONN`／`RESULT`／`REF` 是 H163 的边表，
 * 本件不用（事件不需要它们），故不复制。
 */
export const EVENT_EDGE_TABLES = Object.freeze({
  Q: '([？?]|吗|么|怎么|为什么|哪儿|谁|多少|什么)',
  NEG: '^(不|没|不是|别|也不是|没有|不会|不行)',
  AGREE: '^(对|是|嗯|行|好|就是|是的|对啊|没错)',
  SAME: '(也是|一样|确实|同样)',
  PROMISE: '(答应|说好|保证|会|明天|回头|等下|等我|一定|约好)',
  BROKEN: '^(没|忘)|(迟到|晚|拖|改口|算了|取消|又不)',
  DONE: '(给了|到了|发了|做了|好了|办完|搞定|送来|解决|成了|结束|完事)',
});

/**
 * 〔H273·修2〕**提事框架表**（`TOPIC_OPEN`）：不提问、不承诺，但把**下一件事抬出来**的句子。
 * 它是「启」的**第三类**（前两类＝`Q`／`PROMISE`），只用于**切事件的启判据**，不进 `EVENT_EDGE_TABLES`
 * （那七张是 H163 冻结表，见 `EVENT_RULE_SOURCE`，本单不动）。
 *
 * 依据：`app/reports/h272-event-boundaries.md`（三段真实对话逐句实录）§四问-1——A 句 29「还有一件。…」、
 * B 句 22「我还想过更不切实际的。…」、C 句 22「前两天你要的那两句，我今天补上。」三句是真实换事句，而
 * `Q/PROMISE/AGREE/SAME/NEG/DONE` 一张都没命中（`触发标记`＝`—`、动作＝`append`）⇒ 边界只能由疑问/承诺词
 * 随机触发。逐词依据（原文出处都在这三段里，`另外` 除外）：
 * - `还有一件`：A 句 29「还有一件。这四十天里…」——句面直接宣告"再开一件"（全语料 5 句，5 句都是框架用法）；
 * - `有件事`：A 句 1「有件事，先说。」——同一宣告式（全语料 8 句；**裸子串会误命中 1 句领有结构**，见下）；
 * - `先说`：A 句 1「…先说。」——宣告"下面这句是新事的开头"（全语料 40 句，**裸子串误命中面最大**，见下）；
 * - `补上`：C 句 22「…我今天补上。」——把先前欠的事抬出来另办（全语料 11 句，本表**唯一不加位置约束**的词项）；
 * - `我还想过`：B 句 22「我还想过更不切实际的。」——她的提事框架（全语料 2 句）；
 * - `另外`：**本表唯一的非实测词项**（两处语料实例「不适应的是另外一件事」「挑出来一个，另外几个…」都是定语
 *   用法，不是提事框架；句首实例 0）⇒ 按句首框架收、实测 0 命中，登记为**待所有者裁**，见报告「本单没做的事」。
 *
 * **两条词表设计规则**（不是样例特例，是按命中面实测定的通用口径；读数是全语料计数）：
 * 1. `有件事` 加**否定后顾** `(?<![得没不要能会可])`：`得/没/不/要/能/会/可 + 有件事` 是**领有结构**
 *    （「等着的时候手上得有件事」＝A 句 16），不是提事框架。实测：去掉这条约束，A 句 16 会被判成提事句并在
 *    同一件事中间切开（见报告「负控制」）。
 * 2. `先说` 要求**从句首起**（行首或标点后）：裸子串 40 句里绝大多数是「你先说这个」「能先说一句为什么」这类
 *    句内用法（不是换事宣告）；收到从句首后全语料 3 句。
 * `补上` 不加约束：它的框架用法落在句中（C 句 22「我今天补上。」），加位置锚就取不到；代价是 11 句命中里
 * 多数是普通补语（「拖完能补上」），这是本表已知的误判面，只在负控制里读数，不在样例上调。
 */
export const TOPIC_OPEN_TABLE = '(还有一件)|((?<![得没不要能会可])有件事)|(^另外)|((^|[。，！？；：、,.!?;:\\s])先说)|(我还想过)|(补上)';

/**
 * 〔H273·修3①〕**单字应声**：只是应声，不是「合」。`AGREE` 表串 `^(对|是|嗯|行|好|…)` 会把「嗯。」「行。」
 * 这种单字片段判成认同，而 H272 实录里它们正是误合的来源（A 句 5「嗯。」、A 句 28「嗯。」、C 句 31「好。」）。
 * 判据：去掉句末标点／空白后**只剩一个字**、且该字在本表里 ⇒ 不算命中 `AGREE`（`对／是／行／好` 带后续内容时
 * 仍算完整应答，例如 C 句 29「是。不过我要的时候…」、C 句 31「好。碎的东西才像日子。」）。
 * 本表只用于**切事件的合判据**（`event-segmenter.ts:isHeSentence`），不改 `EVENT_EDGE_TABLES.AGREE`
 * 本身——那张表是 H163 冻结件，且 `edgeKindsOf` 的连边口径不属于本单改动范围。
 */
export const SINGLE_ACK_CHARS = Object.freeze(['嗯', '对', '是', '行', '好', '哦', '喔'] as const);

/** 句末标点／空白（判「单字片段」时先剥掉；只剥尾部，不动句内标点）。 */
export const ACK_TRAILING_RE = /[。，、！？；：,.!?;:\s]+$/u;

/** 判「单字应声」：去掉句末标点空白后只剩一个字，且该字在 `SINGLE_ACK_CHARS` 里。 */
export function isSingleAckSentence(text: string): boolean {
  const core = text.replace(ACK_TRAILING_RE, '').trim();
  return core.length === 1 && (SINGLE_ACK_CHARS as readonly string[]).includes(core);
}

const T: Readonly<Record<keyof typeof EVENT_EDGE_TABLES, RegExp>> = Object.freeze({
  Q: new RegExp(EVENT_EDGE_TABLES.Q),
  NEG: new RegExp(EVENT_EDGE_TABLES.NEG),
  AGREE: new RegExp(EVENT_EDGE_TABLES.AGREE),
  SAME: new RegExp(EVENT_EDGE_TABLES.SAME),
  PROMISE: new RegExp(EVENT_EDGE_TABLES.PROMISE),
  BROKEN: new RegExp(EVENT_EDGE_TABLES.BROKEN),
  DONE: new RegExp(EVENT_EDGE_TABLES.DONE),
});

/** 结果类型（合的四类 ＋ 无合的日常）。 */
export type EventResultKind = '落空' | '冲突' | '兑现' | '认同' | '日常';

/** 每云事件上限（简报给的 N=5；不是调参值）。 */
export const EVENT_MAX_PER_SCENE = 5;

/** 超出上限时的保留序（先到先判；`认同` 未在简报四类里，本件排在「兑现」后、「日常」前）。 */
export const EVENT_RESULT_PRIORITY: readonly EventResultKind[] = Object.freeze(['落空', '冲突', '兑现', '认同', '日常']);

/** 结果尾句（**闭集**；模板只许从这里取字）。 */
export const EVENT_RESULT_TAILS: Readonly<Record<Exclude<EventResultKind, '日常'>, string>> = Object.freeze({
  落空: '，后来没做到',
  兑现: '，后来做到了',
  认同: '，对方认同',
  冲突: '，对方反驳',
});

/** 说话人 → 主体代称（映射表写死；不在表里的人原样用 `speaker`——那也是结构事实）。 */
export const SPEAKER_TO_SUBJECT: Readonly<Record<string, string>> = Object.freeze({
  her: '她',
  user: '用户',
});

/** 对象槽的截断上限（字）。*无仓内依据，属本件自定的展示常量*，见报告未决项。 */
export const OBJECT_MAX_CHARS = 24;

/** 事件点 id 前缀（`<prefix>:<场景 id>:<成员细节 id 码位序>`；由成员派生 ⇒ 幂等）。 */
export const EVENT_POINT_ID_PREFIX = 'evt';

/** 模板名（读数用；同一结果类型可对应不同模板）。 */
export type EventTemplateKind = 'ask-result' | 'promise-result' | 'ask' | 'promise' | 'daily';

/** 一个事件的槽位证据（每个槽都能回溯到结构来源；核验方逐条复算）。 */
export interface EventSlots {
  readonly subject: string;
  readonly action: string;
  readonly object: string;
  readonly result: EventResultKind;
}

/** 事件来源：`chain`＝一条含起链；`fallback`＝该云一条含起链都没有时的日常兜底。 */
export type EventOrigin = 'chain' | 'fallback';

/** 一个事件（纯描述，不含点 id；点由 `growSceneEvents` 装配）。 */
export interface SceneEvent {
  readonly sceneId: string;
  /** 起：本事件的锚句（链内最早一条「起」；兜底事件为云内首条）。 */
  readonly startDetailId: string;
  /** 事件成员集（链成员 ＋ 残留归属 ＋ 被挤掉链的成员）；覆盖记账只用它。 */
  readonly memberDetailIds: readonly string[];
  /** 该事件所对应的**链**的成员（连通分量；不含残留、不含被挤掉链）。判据⑤的双射证据。 */
  readonly chainDetailIds: readonly string[];
  readonly origin: EventOrigin;
  readonly result: EventResultKind;
  readonly template: EventTemplateKind;
  readonly text: string;
  readonly slots: EventSlots;
}

function fail(message: string): never {
  throw new Error(`[subconscious] ${message}`);
}

/** 码位序（与 `layers.ts:codeSort` 同一把尺；不取 `localeCompare`）。 */
function codeSort(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

const PUNCT = /[，。！？；、,.!?;：:]/u;
/** 去掉句末标点（问句的「？／?」保留在对象里更有信息量，故只去尾部的逗号句号分号）。 */
const TRAILING_PUNCT = /[。，；、,.!?;：:]+$/u;
/** 跨度两端悬空的引号（原文引语被从句/触发词切断时会留下半只引号，读起来是坏句）。 */
const BOUNDARY_QUOTES_HEAD = /^[“”‘’"'「」『』]+/u;
const BOUNDARY_QUOTES_TAIL = /[“”‘’"'「」『』]+$/u;

/** 去掉两端悬空引号（只动**边界**，不吃句内的成对引语）。 */
function stripBoundaryQuotes(text: string): string {
  return text.replace(BOUNDARY_QUOTES_HEAD, '').replace(BOUNDARY_QUOTES_TAIL, '').trim();
}

/** 一个点直接绑的句 id（只 `{detailId}` 那支）。 */
function ownDetailIdsOf(point: MemoryPoint): readonly string[] {
  const ids: string[] = [];
  for (const binding of point.bindings) {
    if ('detailId' in binding && !ids.includes(binding.detailId)) ids.push(binding.detailId);
  }
  return ids;
}

/** 原句第一个从句（到最近标点为止）；没有标点 ⇒ 整句。两端悬空引号去掉。 */
function firstClauseOf(text: string): string {
  const cut = text.search(PUNCT);
  return stripBoundaryQuotes((cut < 0 ? text : text.slice(0, cut)).replace(TRAILING_PUNCT, '').trim());
}

/** 去掉句首人称代词（「我／你／他／她」）——主体槽已经承担了说话人，重复会读成两个人。 */
function stripLeadingPronoun(text: string): string {
  return text.replace(/^(我|你|他|她)/u, '').trim();
}

/** 触发词之后到最近标点的原文跨度（去两端悬空引号 ＋ 去句首人称代词 ＋ 截断）。 */
function objectSpanAfter(text: string, trigger: string): string {
  const at = text.indexOf(trigger);
  if (at < 0) return '';
  const rest = text.slice(at + trigger.length);
  const cut = rest.search(PUNCT);
  const span = (cut < 0 ? rest : rest.slice(0, cut)).trim();
  return stripLeadingPronoun(stripBoundaryQuotes(span)).slice(0, OBJECT_MAX_CHARS);
}

/** 一条细节命中的边种类（空数组＝无边）。 */
function edgeKindsOf(prev: Detail, cur: Detail): readonly string[] {
  if (prev.speaker === cur.speaker) return [];
  const kinds: string[] = [];
  if (T.Q.test(prev.text)) kinds.push('q');
  if (T.PROMISE.test(prev.text)) {
    if (T.BROKEN.test(cur.text)) kinds.push('brk');
    if (T.DONE.test(cur.text)) kinds.push('done');
  }
  if (T.AGREE.test(cur.text) || T.SAME.test(cur.text)) kinds.push('agree');
  if (T.NEG.test(cur.text)) kinds.push('neg');
  return kinds;
}

/** 边种类 → 结果类型（先到先判：落空 > 冲突 > 兑现 > 认同）。 */
function resultOfKinds(kinds: readonly string[]): EventResultKind | null {
  if (kinds.includes('brk')) return '落空';
  if (kinds.includes('neg')) return '冲突';
  if (kinds.includes('done')) return '兑现';
  if (kinds.includes('agree')) return '认同';
  return null;
}

/** 起分类：问／承诺。 */
function startKindOf(detail: Detail): 'ask' | 'promise' | null {
  if (T.Q.test(detail.text)) return 'ask';
  if (T.PROMISE.test(detail.text)) return 'promise';
  return null;
}

/**
 * **模板成句**（纯函数；槽位只有四类来源，骨架字固定）。
 * 返回 `{ text, template, slots }`；`result` 为 `'日常'` 时不加尾句。
 */
export function renderEventText(
  sceneId: string,
  start: Detail,
  result: EventResultKind,
  startKind: 'ask' | 'promise' | 'daily',
): { readonly text: string; readonly template: EventTemplateKind; readonly slots: EventSlots } {
  const subject = SPEAKER_TO_SUBJECT[start.speaker] ?? start.speaker;
  const tail = result === '日常' ? '' : EVENT_RESULT_TAILS[result];
  if (startKind === 'daily') {
    const object = stripLeadingPronoun(firstClauseOf(start.text)).slice(0, OBJECT_MAX_CHARS);
    return {
      text: `${subject}说「${object}」`,
      template: 'daily',
      slots: { subject, action: '说', object, result },
    };
  }
  if (startKind === 'ask') {
    const object = stripLeadingPronoun(firstClauseOf(start.text)).slice(0, OBJECT_MAX_CHARS);
    return {
      text: `${subject}问「${object}」${tail}`,
      template: result === '日常' ? 'ask' : 'ask-result',
      slots: { subject, action: '问', object, result },
    };
  }
  const match = T.PROMISE.exec(start.text);
  const trigger = match === null ? '' : match[0];
  const object = objectSpanAfter(start.text, trigger);
  if (object === '') {
    // 触发词之后没有跨度（如「没空就明天」）：降级成引原句、不给结论
    const quoted = stripLeadingPronoun(firstClauseOf(start.text)).slice(0, OBJECT_MAX_CHARS);
    return {
      text: `${subject}说「${quoted}」${tail}`,
      template: 'promise',
      slots: { subject, action: '说', object: quoted, result },
    };
  }
  return {
    text: `${subject}${trigger}${object}${tail}`,
    template: result === '日常' ? 'promise' : 'promise-result',
    slots: { subject, action: trigger, object, result },
  };
}

/**
 * **一朵云的链→事件切分**（纯函数；不改 `Store`）。判据序见文件头，逐条可独立复算。
 * 云内细节按 `(t, id)` 全序；不在 `store.details` 里的悬空 id ⇒ **抛**（不猜）。
 * 链＝并查集连通分量（`edgeKindsOf` 非空的 `(i, j)` 连边）；每条**含起链**一个事件。
 */
export function describeSceneEvents(store: Store, sceneId: string): readonly SceneEvent[] {
  assertStore(store);
  if (typeof sceneId !== 'string' || sceneId.length === 0) fail(`describeSceneEvents.sceneId 须为非空串：${JSON.stringify(sceneId)}`);
  const scene = store.scenes.find((candidate) => candidate.id === sceneId);
  if (scene === undefined) fail(`describeSceneEvents 未知情景 id：${JSON.stringify(sceneId)}`);
  const byId = new Map<string, Detail>();
  for (const detail of store.details) byId.set(detail.id, detail);
  const details: Detail[] = scene.detailIds.map((id) => {
    const detail = byId.get(id);
    if (detail === undefined) fail(`情景 ${sceneId} 含未知细节 id：${JSON.stringify(id)}（悬空不猜）`);
    return detail;
  });
  details.sort((left, right) => left.t - right.t || codeSort(left.id, right.id));
  if (details.length === 0) return Object.freeze([]);

  /**
   * 入边表：`incoming[j]`＝`j` 的「前一条说话人不同的细节」下标及其边种类（无源 ⇒ 无此键）。
   * 一条细节的「前一条说话人不同」最多一条 ⇒ 表是函数，`j` 的入边在分量内唯一。
   */
  const incoming = new Map<number, { readonly from: number; readonly kinds: readonly string[] }>();
  /** 并查集（带路径压缩；结果只依赖云内 `(t, id)` 序，同输入逐字同输出）。 */
  const parent: number[] = details.map((_, index) => index);
  const find = (index: number): number => {
    let root = index;
    while ((parent[root] as number) !== root) root = parent[root] as number;
    let walk = index;
    while ((parent[walk] as number) !== root) {
      const next = parent[walk] as number;
      parent[walk] = root;
      walk = next;
    }
    return root;
  };
  const union = (left: number, right: number): void => {
    const a = find(left);
    const b = find(right);
    if (a !== b) parent[a] = b;
  };
  for (let i = 0; i < details.length; i += 1) {
    let j = i + 1;
    while (j < details.length && (details[j] as Detail).speaker === (details[i] as Detail).speaker) j += 1;
    if (j >= details.length) continue;
    const kinds = edgeKindsOf(details[i] as Detail, details[j] as Detail);
    if (kinds.length === 0) continue;
    incoming.set(j, Object.freeze({ from: i, kinds: Object.freeze([...kinds]) }));
    union(i, j);
  }

  /** 连通分量（成员按云内 `(t, id)` 升序）——**一条分量＝一条因果链**。 */
  const components = new Map<number, number[]>();
  for (let index = 0; index < details.length; index += 1) {
    const root = find(index);
    const list = components.get(root);
    if (list === undefined) components.set(root, [index]);
    else list.push(index);
  }

  /** 一个事件草稿（`chain`＝链成员；`members`＝链 ＋ 残留 ＋ 被挤掉链，覆盖记账只用它）。 */
  interface Draft {
    readonly start: Detail;
    readonly startKind: 'ask' | 'promise' | 'daily';
    readonly chain: readonly string[];
    readonly origin: EventOrigin;
    readonly members: string[];
    readonly result: EventResultKind;
  }
  const drafts: Draft[] = [];
  const residueIndexes: number[] = [];
  for (const indexes of components.values()) {
    indexes.sort((left, right) => left - right);
    /** 起＝链内位置最靠前的一条「问／承诺」。 */
    let startAt = -1;
    for (const index of indexes) {
      if (startKindOf(details[index] as Detail) !== null) {
        startAt = index;
        break;
      }
    }
    if (startAt < 0) {
      /** 无起链：不出事件，成员作残留（覆盖记账并入本云最近事件）。 */
      for (const index of indexes) residueIndexes.push(index);
      continue;
    }
    /** 合＝起之后、入边结果类型非空的最末一条（先到先判：落空 > 冲突 > 兑现 > 认同）。 */
    let result: EventResultKind = '日常';
    for (const index of indexes) {
      if (index <= startAt) continue;
      const edge = incoming.get(index);
      if (edge === undefined) continue;
      const decided = resultOfKinds(edge.kinds);
      if (decided !== null) result = decided;
    }
    const start = details[startAt] as Detail;
    drafts.push({
      start,
      startKind: startKindOf(start) as 'ask' | 'promise',
      chain: Object.freeze(indexes.map((index) => (details[index] as Detail).id)),
      origin: 'chain',
      members: indexes.map((index) => (details[index] as Detail).id),
      result,
    });
  }

  if (drafts.length === 0) {
    /** 本云一条含起链都没有 ⇒ 日常兜底（保「每云至少一个事件」）。 */
    drafts.push({
      start: details[0] as Detail,
      startKind: 'daily',
      chain: Object.freeze([]),
      origin: 'fallback',
      members: details.map((detail) => detail.id),
      result: '日常',
    });
  } else {
    residueIndexes.sort((left, right) => left - right);
    for (const index of residueIndexes) {
      const detail = details[index] as Detail;
      let target = drafts[0] as Draft;
      for (const draft of drafts) if (draft.start.t <= detail.t) target = draft;
      target.members.push(detail.id);
    }
  }

  /** 每云上限：超出按保留序留 5 个；被挤掉的链的成员并入最近的幸存事件（不进模板句）。 */
  let kept: readonly Draft[] = drafts;
  if (drafts.length > EVENT_MAX_PER_SCENE) {
    const ranked = drafts.map((draft, index) => ({ index, rank: EVENT_RESULT_PRIORITY.indexOf(draft.result) }));
    ranked.sort((left, right) => left.rank - right.rank || left.index - right.index);
    const keepIndex = new Set(ranked.slice(0, EVENT_MAX_PER_SCENE).map((entry) => entry.index));
    kept = drafts.filter((_, index) => keepIndex.has(index));
    for (let index = 0; index < drafts.length; index += 1) {
      if (keepIndex.has(index)) continue;
      let target = kept[0] as Draft;
      for (const candidate of kept) if (drafts.indexOf(candidate) <= index) target = candidate;
      for (const id of (drafts[index] as Draft).members) target.members.push(id);
    }
  }

  /**
   * 〔H170·所有者裁定①〕**单细节不建点**：一个候选事件只罩 **1 条细节**（成员集 < 2）⇒ **不建**。
   *
   * - 其成员按**既有残留并入路径**并进本云幸存的**最近**事件（`start.t <= detail.t` 的最后一个，
   *   与上面残留归属同一条规则）——**不新增机制、不新增字段**，覆盖分区（每细节恰好属一个事件）不变；
   * - 云内**没有** ≥2 成员的事件可承接（整朵云全是单成员）⇒ **保留 1 个**（既有不变量
   *   「每云至少一个事件」，见文件头与 `drafts.length === 0` 的兜底），其余成员并入它；
   * - 与「每云 ≤ `EVENT_MAX_PER_SCENE`」互不影响：本条只做**撤点 ＋ 成员并回**，不改保留序。
   */
  let keptEvents: readonly Draft[] = kept;
  const multiMember = kept.filter((draft) => draft.members.length >= 2);
  if (multiMember.length === 0) {
    /** 全云只有一个候选（或全部单成员）：保留第一个，其余成员并进去（「留」而非「撤」）。 */
    const only = kept[0] as Draft;
    for (const draft of kept.slice(1)) for (const id of draft.members) only.members.push(id);
    keptEvents = [only];
  } else if (multiMember.length < kept.length) {
    /** 单成员候选撤掉：成员逐条并进最近的多成员幸存事件（沿用残留归属的最近规则）。 */
    for (const draft of kept) {
      if (draft.members.length >= 2) continue;
      for (const id of draft.members) {
        const detail = byId.get(id) as Detail;
        let target = multiMember[0] as Draft;
        for (const candidate of multiMember) if (candidate.start.t <= detail.t) target = candidate;
        target.members.push(id);
      }
    }
    keptEvents = kept.filter((draft) => draft.members.length >= 2);
  }

  const events: SceneEvent[] = keptEvents.map((draft) => {    const rendered = renderEventText(sceneId, draft.start, draft.result, draft.startKind);
    return Object.freeze({
      sceneId,
      startDetailId: draft.start.id,
      memberDetailIds: Object.freeze([...draft.members]),
      chainDetailIds: Object.freeze([...draft.chain]),
      origin: draft.origin,
      result: draft.result,
      template: rendered.template,
      text: rendered.text,
      slots: Object.freeze(rendered.slots),
    });
  });
  return Object.freeze(events);
}

/** 事件点的稳定 id：场景 id ＋ 成员细节 id 码位序（同一批成员永远同一个 id ⇒ 幂等）。 */
export function eventPointIdOf(sceneId: string, memberDetailIds: readonly string[], prefix: string = EVENT_POINT_ID_PREFIX): string {
  if (typeof prefix !== 'string' || prefix.length === 0) fail(`eventPointIdOf.prefix 须为非空串：${JSON.stringify(prefix)}`);
  if (typeof sceneId !== 'string' || sceneId.length === 0) fail(`eventPointIdOf.sceneId 须为非空串：${JSON.stringify(sceneId)}`);
  if (!Array.isArray(memberDetailIds) || memberDetailIds.length === 0) fail('eventPointIdOf 须给非空成员细节 id 数组');
  const seen = new Set<string>();
  for (const id of memberDetailIds) {
    if (typeof id !== 'string' || id.length === 0) fail(`成员细节 id 须为非空串：${JSON.stringify(id)}`);
    if (seen.has(id)) fail(`成员细节 id 重复：${JSON.stringify(id)}`);
    seen.add(id);
  }
  return `${prefix}:${sceneId}:${[...memberDetailIds].sort(codeSort).join('+')}`;
}

/** 一次事件点的处置读数（外部仪器可复算：场景、链、成员、结果、模板、文本全在里面）。 */
export interface SceneEventDecision {
  readonly sceneId: string;
  readonly pointId: string;
  readonly memberDetailIds: readonly string[];
  /** 该事件对应的链成员（判据⑤：事件 ↔ 链双射的外部证据）。 */
  readonly chainDetailIds: readonly string[];
  readonly origin: EventOrigin;
  readonly result: EventResultKind;
  readonly template: EventTemplateKind;
  readonly text: string;
  readonly outcome: 'created' | 'exists' | 'replaced' | 'skipped-no-support';
}

/** 事件点生长请求（`now` 由调用方给；本件不读时钟）。 */
export interface SceneEventGrowRequest {
  readonly now: number;
  readonly idPrefix?: string;
}

/** 生长结果：新 `Store` ＋ 新长出的事件点 ＋ 逐事件读数（原 `Store` 不动）。 */
export interface SceneEventGrowResult {
  readonly store: Store;
  readonly created: readonly MemoryPoint[];
  readonly decisions: readonly SceneEventDecision[];
  /** 被退役的旧整句点（H168 之前 `lay:*` 那批；本件不静默删，读数里点名）。 */
  readonly retiredLegacyPointIds: readonly string[];
}

/**
 * **长出事件点**：把整句层重算成事件点（每云 ≤5，覆盖由成员集保）。
 * - 只绑成员的**意群点**（`{pointId}`）；成员的细节没有意群点 ⇒ 该事件**不建**（`skipped-no-support`，
 *   绑不到下层就覆盖不到，硬建出来只会被无贡献淘汰反复沉／建）；
 * - 旧 `lay:*` 整句点**一次性退役**（`sinkPoints`，上层只少支撑、不连带删）；
 * - 场景内事件 id 集不变 ⇒ 原样保留（`exists`，不重建、不动 `lastLitAt`）；
 * - 末了跑 `inheritLayerTouchpoints` ＋ `assertLayerBindings`（层约束落盘前自证）。
 */
export function growSceneEvents(store: Store, request: SceneEventGrowRequest): SceneEventGrowResult {
  assertStore(store);
  if (typeof request !== 'object' || request === null) fail('growSceneEvents.request 须为对象');
  if (typeof request.now !== 'number' || !Number.isFinite(request.now)) {
    fail(`growSceneEvents.now 须为有限数：${JSON.stringify(request.now)}`);
  }
  const prefix = request.idPrefix === undefined ? EVENT_POINT_ID_PREFIX : request.idPrefix;
  if (typeof prefix !== 'string' || prefix.length === 0) fail(`growSceneEvents.idPrefix 须为非空串：${JSON.stringify(prefix)}`);

  /** 细节 → 绑它的意群点（只认下一层；一条细节可能被多个意群点绑）。 */
  const senseByDetail = new Map<string, MemoryPoint[]>();
  for (const point of store.points) {
    if (point.level !== 'sense') continue;
    for (const detailId of ownDetailIdsOf(point)) {
      const list = senseByDetail.get(detailId);
      if (list === undefined) senseByDetail.set(detailId, [point]);
      else if (!list.includes(point)) list.push(point);
    }
  }
  const legacyIds = store.points
    .filter((point) => point.level === 'sentence' && !point.id.startsWith(`${prefix}:`))
    .map((point) => point.id);
  let next = store;
  if (legacyIds.length > 0) next = sinkPoints(next, legacyIds).store;

  const decisions: SceneEventDecision[] = [];
  const createdIds: string[] = [];
  const toSink: string[] = [];
  const toAdd: MemoryPoint[] = [];

  for (const scene of next.scenes) {
    const events = describeSceneEvents(next, scene.id);
    const planned: { event: SceneEvent; point: MemoryPoint }[] = [];
    for (const event of events) {
      const bindings: MemoryBinding[] = [];
      const touchpoints: string[] = [];
      for (const detailId of event.memberDetailIds) {
        for (const point of senseByDetail.get(detailId) ?? []) {
          if (!bindings.some((binding) => 'pointId' in binding && binding.pointId === point.id)) {
            bindings.push(Object.freeze({ pointId: point.id }) as MemoryBinding);
          }
          for (const saying of point.touchpoints) if (!touchpoints.includes(saying)) touchpoints.push(saying);
        }
      }
      const pointId = eventPointIdOf(scene.id, event.memberDetailIds, prefix);
      if (bindings.length === 0) {
        decisions.push(Object.freeze({
          sceneId: scene.id,
          pointId,
          memberDetailIds: event.memberDetailIds,
          chainDetailIds: event.chainDetailIds,
          origin: event.origin,
          result: event.result,
          template: event.template,
          text: event.text,
          outcome: 'skipped-no-support' as const,
        }));
        continue;
      }
      planned.push({
        event,
        point: makeMemoryPoint({
          id: pointId,
          text: event.text,
          level: 'sentence',
          touchpoints: Object.freeze(touchpoints),
          bindings: Object.freeze(bindings),
          hitCount: 1,
          seenCount: 1,
          lastLitAt: request.now,
        }),
      });
    }
    const scenePrefix = `${prefix}:${scene.id}:`;
    const existingIds = next.points
      .filter((point) => point.level === 'sentence' && point.id.startsWith(scenePrefix))
      .map((point) => point.id)
      .sort(codeSort);
    const desiredIds = planned.map((entry) => entry.point.id).sort(codeSort);
    if (existingIds.length === desiredIds.length && existingIds.every((id, index) => id === desiredIds[index])) {
      for (const entry of planned) {
        decisions.push(Object.freeze({
          sceneId: scene.id,
          pointId: entry.point.id,
          memberDetailIds: entry.event.memberDetailIds,
          chainDetailIds: entry.event.chainDetailIds,
          origin: entry.event.origin,
          result: entry.event.result,
          template: entry.event.template,
          text: entry.event.text,
          outcome: 'exists' as const,
        }));
      }
      continue;
    }
    for (const id of existingIds) toSink.push(id);
    for (const entry of planned) {
      toAdd.push(entry.point);
      createdIds.push(entry.point.id);
      decisions.push(Object.freeze({
        sceneId: scene.id,
        pointId: entry.point.id,
        memberDetailIds: entry.event.memberDetailIds,
        chainDetailIds: entry.event.chainDetailIds,
        origin: entry.event.origin,
        result: entry.event.result,
        template: entry.event.template,
        text: entry.event.text,
        outcome: existingIds.length === 0 ? ('created' as const) : ('replaced' as const),
      }));
    }
  }

  if (toSink.length > 0) next = sinkPoints(next, toSink).store;
  for (const point of toAdd) next = storeAddPoint(next, point);

  next = inheritLayerTouchpoints(next).store;
  assertLayerBindings(next);
  const created: MemoryPoint[] = createdIds.map((id) => {
    const point = next.points.find((candidate) => candidate.id === id);
    if (point === undefined) fail(`growSceneEvents：刚长出的事件点（${id}）在结果库里找不到`);
    return point;
  });
  return Object.freeze({
    store: next,
    created: Object.freeze(created),
    decisions: Object.freeze(decisions),
    retiredLegacyPointIds: Object.freeze([...legacyIds]),
  });
}

/** 事件层读数（**概念层输入的接口**：`growCrossSceneConcepts` **未接线**，本单只给出可复算的统计）。 */
export interface EventLayerStats {
  readonly eventPointCount: number;
  readonly sceneCount: number;
  readonly scenesWithEvents: number;
  readonly byResult: Readonly<Record<EventResultKind, number>>;
  readonly byTemplate: Readonly<Record<EventTemplateKind, number>>;
  readonly maxEventsPerScene: number;
  readonly medianEventsPerScene: number;
}

/**
 * **从事件点统计**（简报命题 4 的接口；**未**作为概念层判据的输入接线）。
 * 记忆点形状闭合（`model.ts:POINT_KEYS`：结果类型／模板不存字段）⇒ 从库里数不出来，必须**按纯函数复算**。
 */
export function eventLayerStats(store: Store): EventLayerStats {
  assertStore(store);
  const byResult: Record<EventResultKind, number> = { 落空: 0, 冲突: 0, 兑现: 0, 认同: 0, 日常: 0 };
  const byTemplate: Record<EventTemplateKind, number> = { 'ask-result': 0, 'promise-result': 0, ask: 0, promise: 0, daily: 0 };
  const perScene: number[] = [];
  let eventPointCount = 0;
  let scenesWithEvents = 0;
  for (const scene of store.scenes) {
    const events = describeSceneEvents(store, scene.id);
    if (events.length === 0) continue;
    scenesWithEvents += 1;
    perScene.push(events.length);
    eventPointCount += events.length;
    for (const event of events) {
      byResult[event.result] += 1;
      byTemplate[event.template] += 1;
    }
  }
  perScene.sort((left, right) => left - right);
  return Object.freeze({
    eventPointCount,
    sceneCount: store.scenes.length,
    scenesWithEvents,
    byResult: Object.freeze(byResult),
    byTemplate: Object.freeze(byTemplate),
    maxEventsPerScene: perScene.length === 0 ? 0 : (perScene[perScene.length - 1] as number),
    medianEventsPerScene: perScene.length === 0 ? 0 : (perScene[Math.floor(perScene.length / 2)] as number),
  });
}
