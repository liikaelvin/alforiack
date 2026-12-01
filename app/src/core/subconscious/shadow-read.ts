/**
 * core/subconscious/shadow-read.ts —— H6·W3「读取侧最小接线（影子对照）」
 *
 * ## 口径出处（不新造）
 * - 批任务 W3 简报：**回合首**用**用户这句话**当线索调 `recall` → 拿到「记忆中涌现出：…」文本；
 *   **只写进日志／报告，不塞进提示词**（本批是影子对照，不改说话内容）；日志里若空则写「（无涌现）」，**不许静默**。
 * - `team/memory-v2-structure.md` §8.5「交给表达层的格式（定稿）」：`记忆中涌现出：` ＋ 若干 `- …` ＋ 唯一说明行
 *   —— 这段文本的**唯一**生产者是 `./recall.ts:renderRecallText`（`RecallResult.text`），本件**不重写**、不重排、不裁剪。
 * - 判据全在既有件：点亮／扩散／窗口／交叉确认／可读度过滤（`./recall.ts`）、可读度台账（`./readability.ts`）、
 *   状态的形状与读法（`./state-file.ts`）。本件**只做**「读状态 → 调 recall → 写一行日志」。
 *
 * ## 纪律（逐条）
 * - **零模型**：不 import 任何 model／adapter／网络。
 * - **零魔数**：本件**没有**阈值、权重、容量、默认唤醒度。出现的数只有计数（点了几个／列了几条）与
 *   调用方给的唤醒度（原样转交，不钳、不四舍五入）。
 * - **纯装配＋一次追加写**：不读系统时钟（`now` 由调用方给）、不取随机。
 * - **只读状态**：不写 `state.json`（`recall` 是只读件；本件不 `assertStore` 之外不改 `Store`），
 *   唯一副作用是**追加一行** `logFile`（失败即抛，不静默）。
 * - **不进提示词**：本件不 import 任何提示词／注入件，返回值只由调用方自行处置（本批只进日志）。
 *
 * ## 团队构造·可调（简报未给细目，本件显式标注）
 * 1. **空线索**：`recall` 明文禁止空线索（空线索会碰到一切触点）⇒ 用户这轮没说话时本件**不调 recall**，
 *    日志照写一行并把 `skipped` 记成 `'empty-clue'`（不静默、也不拿「无涌现」冒充「调过了没想起来」）。
 * 2. **「空」的判定**：`RecallResult.items` 为空 ⇒ 涌现文本取字面 `（无涌现）`（简报原文用词）。
 *    `RecallResult.text` 的既有写法是「标题＋图例、无条目」，那是**给人读的**空段；日志要的是**机器可判**的标记
 *    （见判据④「空也要有标记」）⇒ 本件在 `items.length === 0` 时把 `text` 换成该标记，**两个字段都写进日志**
 *    （`emerged`＝标记，`text`＝`recall` 原文），既不发明解释句，也不丢原始产物。
 * 3. **日志行内容**：JSONL 一行一轮，`schema` 常量固定；只记事实（线索／涌现文本／各类计数／唤醒度）。
 * 4. **`logFile` 必填**：影子对照的全部产出就是这一行日志 ⇒ 没给日志落点等于**静默**，故本件必填、缺即抛。
 *
 * ## 本批**未接**（如实申报）
 * - **产品链上还没人给 `arousal`**：`runPipeline` 的 `deps.subconscious.shadowRead` 由调用方给（唤醒度无默认值），
 *   而产品入口 `adapters/entry-pipeline.ts:EntryPipelineDeps` 目前**类型上排除** `subconscious`
 *   ⇒ 产品链上这一路仍是「未接线」（与 W2 同一缺口，属 `adapters/**`＝本单写域之外）。
 * - **涌入提示词**不在本批：本件不产出任何注入文本，`renderRecallText` 的产物**只**落在日志。
 * - **日记段**（§8.5 第二段）同 U3／U4，本批不渲染。
 *
 * ## 订正 F2（2026-10-27）：把「本轮哪些意群被打进材料」交出来〔旧文一字不删，以本段为准〕
 *
 * 上面「未接」第 1 条只说了**谁给 `arousal`**；本条补另一半：`recall` 已经把「哪些细节被列出来」算完了，
 * 但读数里只有计数（`listedDetailCount`），**意群级的引用**没交出去 ⇒ 写入侧无法记「激活」，
 * 台账 `activationCount` 永远写不进（`activateSenseGroup` 仓内无外部调用点），可读度恒 0 ⇒ 侵蚀 day0 即到底。
 *
 * 本件现在多交一个字段 `activatedThisRound`：**本次真被列出来（＝打进材料）的细节所含意群**的引用
 * （§七.1「激活次数＝被点亮／被打进材料的次数」；判据仍是 `recall` 那一份，本件只搬运，不另判）。
 * - 本件**仍然只读**：不写状态、不改台账；`act += 1` 由**既有写入口**（`turn-write.ts`）在回合末落盘，
 *   写入口仍恰 5 条（RULES §2）。
 * - 只收 `listed === true` 的细节：整句读不出的（`listed=false`）**不算打进材料**（§8.5 规矩 3「读不出就不列」），
 *   故不激活——「久不激活 ⇒ 越来越模糊」这条单向衰减不靠本件拐回去（§七.2「可逆是补帧，不是恢复原文」）。
 *
 * ## 订正 P1（H13，2026-10-27）：库的计数**只从新结构 `store` 里取**，并把三层点数交出来
 *
 * 库文件顶层是 `{ schema, store, readability, settledAt }`——细节／意群／点／云**全在 `store` 里**，顶层没有这些字段。
 * 本件原先自己写 `state.store.details.length` 这类式子（**读的是新结构**，这点没错），但读数里**没有三层各几个点**，
 * 仪器只能自己拼、拼错也没人对账。本件现在把这四个数（细节／意群／点／云）与**三层点数**、
 * 台账的两条计数、`settledAt` 一律交给 `./read-store.ts:storeReadingOf`（读侧唯一份，本件不另数一遍），
 * 并把它们写进同一行日志（新增字段：`pointsByLevel`／`readabilityRecordCount`／`activatedSenseGroupCount`／`settledAt`）。
 * - 旧字段 `detailCount`／`senseGroupCount`／`pointCount` **一个不删、语义不变**（仍是从 `store` 数出来的真实条数）；
 * - 本件仍然**只读**：`read-store.ts` 不写盘、不改台账。
 *
 * ## 追加 H89·aw（注意力窗口快照＋焦点）：只多交一格 `window`〔以上各段一字未删，以本段为准〕
 *
 * 读数加 `window: AttentionWindow | null`，判据全在 `./attention-window.ts:attentionWindowOf`
 * （`items` ＝ `recall.lit` 的 `{pointId,share}` 投影、`focus = items[0]?.pointId ?? null`）——本件**只搬运**，
 * 不算份额、不重排、不判「焦点该是哪个」。
 * - **`window = null` 的语义只有一种**：本轮**没调** `recall`（`skipped='empty-clue'`）。
 *   「调过了没想起来」（`lit=[]`）给的是**空窗口对象** `{items:[],focus:null}` —— **两者不许互换**，
 *   否则「没调」会被冒充成「没想起来」。
 * - **日志行一字不加**：`SHADOW_LOG_SCHEMA` 仍是 `subconscious-shadow-read/v1`，`window` 只在这份读数里，
 *   供管道当轮取用（落盘／进提示词都不是本件的事；`STATE_KEYS` 与写入口都不动）。
 *
 * ## 装配 H139（2026-10-28）：在**本件内部**拼出 `mErosion` 注入面，让读路径的遗忘真正生效
 *
 * 前面各段一字未删，本段为准。`recall.ts` 的 `m` 支路（`detailViewOf` → `detail-m-erosion.ts`）早就通了，
 * 缺的只是**注入面没人拼**（`mErosion` 一直是可选格、产品零调用）。本件现在在 `shadowRead` 体内拼它——
 * 因为 `store`／`readability`／细节时刻**只有这里同时拿得到**。
 *
 * **参数从哪来（与 `turn-write.ts:212`／`:320-321` 的 A2 纪律一致）**：
 * `RetentionParams` 由**装配点读好注入**（`ShadowReadRequest.retentionParams`；`core/pipeline.ts` 那一侧调
 * `loadRetentionParams()`，与 `pipeline.ts:842` 的 `loadGrowthParams()` 同一手法）——
 * 本件是潜意识库层（`core/subconscious/**`），**不自己读数据件**（cwd 依赖不进子库层）。
 * 曲线本体与数据件**一行未改**；本件只把 `m-read-path.ts:mErosionInjectionOf` 的既有实现接上（不自写第二份）。
 *
 * **注入前置体检（团队构造·保底·待所有者裁）**：`detailMViewOf` 对「缺 `forgetting`／缺 `emotionTags`／
 * 细节无意群／意群未登记台账」**一律硬抛**（`detail-m-erosion.ts:108-126`、`:139-160`，
 * `sense-importance.ts:176-184`），而真产品库当前 4/4 条细节缺 `forgetting` ⇒ 装上不体检就**每轮崩**。
 * ⇒ 注入前逐项计数（`storeCheck`），**任一项非零就不注入**，并把点名计数的原因写进 `mErosion.notRunReason`
 * （**不静默**：没生效也必须有理由；见判据⑤）。
 *
 * **`emotionStrengthOf` 的保底规则（团队构造·保底·待所有者裁）**：`spec-forgetting.md:29` 只给方向
 * 「当时情绪越强，整条曲线往右拉」，**没给强度来源**（产品链无落盘字段）⇒ 本件按标签有无取端点：
 * - 标签含 `NO_EMOTION_TAG`（`'无情绪标签'`，`emotion-tag.ts:61`） ⇒ `0.0`；
 * - 标签存在且不含标记串 ⇒ `1.0`；
 * - 标签**键缺失** ⇒ `0.0`（该取值实际到不了：`detail-m-erosion.ts:114-119` 先抛；体检也先拦）。
 * **不**做任何加权/插值——强度没有产品来源，加权就是自造数。待所有者裁定（H139 R-2）。
 *
 * ## 追加 H145·sw：`salience`（token 显著性档表）也由装配点注入〔以上各段一字未删，以本段为准〕
 *
 * H142 起丢序主判据＝token 显著性四档，但 `m-read-path.ts` 构造注入面时**没传 `salience`**
 * ⇒ 实盘丢序全部退化成位置序。本件补两件事：
 * 1. `ShadowReadRequest.salience?`（`../memory/token-significance.ts:SalienceTable`）：**与 `retentionParams`
 *    同一手法**——数据件由装配点（`core/salience-wire.ts`，`core/pipeline.ts` 调用）读好交进来，
 *    本件是潜意识库层、**不自己读数据件**；给了就原样转交给 `mErosionInjectionOf`（那一侧的 `orderOf` 再转给
 *    `senseImportanceOrder`）。不判档、不改档、不补默认档。
 * 2. 读数新增一格 `salience`（`ShadowSalienceReading`）：**档表覆盖情况**——库内意群几个／有档几个／
 *    **取不到档几个**（取不到者按 `sense-importance.ts:SENSE_IMPORTANCE_DEFAULT_TIER`＝`low` 处理，
 *    这里**如实计数，不静默**）／各档分布／没注入时的原因串。
 * - **日志行一字不加**（`SHADOW_LOG_SCHEMA` 不动，同 H89 的先例）：`salience` 只在读数里，供核验与当轮取用。
 * - **不注入 `salience` ⇒ H142 前行为逐字不变**（全档 `null`、旧两键序），只是读数里多一句「档表未注入」的原因。
 *
 * ## 追加 H146·sf：`MISS`（查不到档）单独报出来〔以上各段一字未删，以本段为准〕
 *
 * 上面第 2 条只给了 `missingTierGroups` 一个总数，单字实词「查不到档」与虚词「`none`」在读数里分不开。
 * 本段给 `ShadowSalienceReading` **加两格**（既有键一个不改、语义不变）：
 * - `missingTierBreakdown: { singleChar, multiChar }`（两者之和＝`missingTierGroups`）；
 * - `missingTierTop: { form, count }[]`（前 `MISSING_TIER_TOP_LIMIT` 个高频词形；读数上限，非判据）。
 * 判据仍**只有一条**：`tierOf(salience, text) === undefined`（与 `missingTierGroups` 同源，不另立第二套）；
 * 默认档仍是 `sense-importance.ts:SENSE_IMPORTANCE_DEFAULT_TIER`（`low`），本件**不改档、不改序**。
 *
 * ## 追加 〔H150·mw〕合并词中心名词定档由装配点注入〔以上各段一字未删，以本段为准〕
 *
 * 档表查不到的意群（「修饰语＋名词」这类合并词）在丢序里原先一律落默认档 `low`。本段补两处：
 * - `ShadowReadRequest.compoundTierOf?`（`sense-importance.ts:CompoundTierLookup` 的结构化函数类型）——
 *   由装配点给（`core/salience-wire.ts:reading.compoundTierOf`），与 `mErosion` **不许同时给**（同 `salience` 的守卫口径）；
 *   给了就与 `salience` 一起转交给 `mErosionInjectionOf`。本件不判档、不建解析器。
 * - `ShadowSalienceReading.compoundResolvedGroups`：**档表查不到、但被中心名词解出档**的意群数。
 *   `missingTierGroups` 的判据**一字不动**（仍是「档表里有没有证据」——`MISS` 是档表层读数），
 *   本格只是把「这批 MISS 里有多少已按主体名词定档」如实数出来（不静默、也不改写 MISS）。
 */

import { attentionWindowOf, type AttentionWindow } from './attention-window.js';
import { coveredDetailIdsOf } from './activation-stack.js';
import { NO_EMOTION_TAG } from './emotion-tag.js';
import { M_EROSION_NOT_INJECTED_REASON, mErosionInjectionOf } from './m-read-path.js';
import { storeReadingOf, type StoreLayerCounts } from './read-store.js';
import { recall, type RecallMErosion, type RecallResult } from './recall.js';
import { findRecord, type SenseRef } from './readability.js';
import type { Detail, SenseGroup } from './model.js';
import { SENSE_IMPORTANCE_DEFAULT_TIER, type CompoundTierLookup } from './sense-importance.js';
import {
  SALIENCE_TIERS,
  assertSalienceTable,
  tierOf,
  type SalienceTable,
  type SalienceTier,
} from '../memory/token-significance.js';
import { readSubconsciousState, requireSubconsciousIo, MissingSubconsciousIoError, type SubconsciousState } from './state-file.js';
import type { RetentionParams } from '../numeric/retention-curve.js';

/** 统一抛法（同仓风格：前缀标模块，不兜底、不静默）。 */
function fail(message: string): never {
  throw new Error(`[subconscious] ${message}`);
}

/** 「这一轮没有涌现」的唯一字面量（逐字照简报：「若空则写“（无涌现）”」）。 */
export const SHADOW_NO_EMERGENCE = '（无涌现）';

/** 审计日志的 schema 标识（团队构造·可调第 3 条；换形状必须换这个串）。 */
export const SHADOW_LOG_SCHEMA = 'subconscious-shadow-read/v1';

/** 日志行里「为什么没调 recall」的取值（只有空线索这一支；别的原因一律抛，不记成「没涌现」）。 */
export const SHADOW_SKIP_REASONS = Object.freeze(['empty-clue'] as const);
export type ShadowSkipReason = (typeof SHADOW_SKIP_REASONS)[number];

/** 一次影子读取的入参（全由调用方给；本件不取默认值、不读时钟）。 */
export interface ShadowReadRequest {
  /** 新系统状态文件（只读；不在 ⇒ 视作空库，`readSubconsciousState` 的既有口径）。 */
  readonly stateFile: string;
  /** 本轮时刻（绝对秒）。〔H139 订正〕**它现在是龄期基准**：`elapsedSecondsOf(id) = now − detail.t`；
   *  不再是「只进日志，不参与判据」（改前那行注释会说谎，见 `PLAN-run-mw6kxvpd-o0zp.md` D5）。 */
  readonly now: number;
  /** 线索＝**用户这一轮说的那句话**（原文，不切、不改写）。 */
  readonly clue: string;
  /** 唤醒度（0–1 比例；`recall` 的必填入参，**无默认值**——本件不发明一档）。 */
  readonly arousal: number;
  /** 日志落点（JSONL；**必填**，见团队构造·可调第 4 条）。 */
  readonly logFile: string;
  /**
   * 〔H99·F-07〕**实时出文本只看 `m`**（`team/spec-forgetting.md:36`）的注入面
   * （`./m-read-path.ts:mErosionInjectionOf`）。不给 ⇒ 原路（按可读度台账 `f` 出文本），逐字不变；
   * 本件**不给默认值、不造曲线四参数**（`RETENTION_PARAM_PENDING` 一个数都没有）。
   */
  readonly mErosion?: RecallMErosion;
  /**
   * 〔H139〕**曲线参数（由装配点读好注入）**：`core/pipeline.ts` 调 `loadRetentionParams()` 后交进来
   * （与 `pipeline.ts:842` 的 `loadGrowthParams()` 同一手法：数据件只在装配侧读，子库层不自读）。
   * 给了 ⇒ 本件在体内拼 `mErosion` 注入面（体检不过则不注入并留原因）；
   * 与 `mErosion` **同时给 ⇒ 抛**（两条注入面不许静默择一）。
   */
  readonly retentionParams?: RetentionParams;
  /**
   * 〔H145〕**token 显著性档表**（`../memory/token-significance.ts:SalienceTable`，由装配点读好注入——
   * 装配件是 `core/salience-wire.ts`，`core/pipeline.ts` 调用）。
   * 给了 ⇒ 转交给 `mErosionInjectionOf`，丢序主判据＝四档才真正生效；不给 ⇒ 旧两键序（H142 前）＋读数留原因。
   * 与 `mErosion`（现成注入面）同时给 ⇒ 抛：现成注入面里的序已经是调用方拼好的，两处档表不许静默择一。
   */
  readonly salience?: SalienceTable;
  /**
   * 〔H150·mw〕**合并词的定档查口**（`sense-importance.ts:CompoundTierLookup`；本体＝
   * `../memory/compound-tier.ts:resolveCompoundTier`，装配点给的是它的偏应用）。
   * 给了 ⇒ 档表查不到的意群再问「主体名词的档」；不给 ⇒ 逐字退回改前（默认档 `low`）。
   * 与 `mErosion` 同时给 ⇒ 抛（同 `salience` 的守卫口径）。
   */
  readonly compoundTierOf?: CompoundTierLookup;
}

/**
 * 〔H145〕**档表覆盖读数**（只数事实；本件不判「覆盖够不够」）。
 *
 * `missingTierGroups` ＝ 档表里查不到该意群文本的个数（这些**不是虚词**，按
 * `sense-importance.ts:SENSE_IMPORTANCE_DEFAULT_TIER`＝`low` 处理，本格的存在就是为了不静默）。
 *
 * 〔H146·sf〕`missingTierBreakdown`／`missingTierTop` 把这一类**单独报出来**（原先全部混在 `missingTierGroups`
 * 一个数里，看不出「单字实词查不到档」）：`MISS` 与 `none`（虚词）是两回事，前者是「档表无证据」。
 */
export interface ShadowSalienceReading {
  /** 本轮有没有拿到档表（`false` ⇒ 丢序退回旧两键序，原因见 `notInjectedReason`）。 */
  readonly injected: boolean;
  /** 没拿到档表的原因（拿到 ⇒ `null`；**不许为空串**）。 */
  readonly notInjectedReason: string | null;
  /** 档表登记条数（`form → tier`；未注入 ⇒ `null`）。 */
  readonly tableRecords: number | null;
  /** 库内意群个数（分母；`= store.senseGroups.length`）。 */
  readonly senseGroups: number;
  /** 其中**在档表里查得到**的个数。 */
  readonly tieredGroups: number;
  /** 其中**查不到档**的个数（取不到档 ⇒ 默认档 `fallbackTier`；不静默）。 */
  readonly missingTierGroups: number;
  /** 取不到档时用的默认档（原样引自 `sense-importance.ts`，本件不自造）。 */
  readonly fallbackTier: SalienceTier;
  /** 查得到档的意群按档分布（四档都在，缺的写 0）。 */
  readonly tierCounts: Readonly<Record<SalienceTier, number>>;
  /** 〔H146〕`missingTierGroups` 的单字／多字拆分（两者之和＝`missingTierGroups`）。 */
  readonly missingTierBreakdown: MissingTierBreakdown;
  /** 〔H146〕`missingTierGroups` 里出现次数最多的词形（前 `MISSING_TIER_TOP_LIMIT` 个；读数上限，非判据）。 */
  readonly missingTierTop: readonly MissingTierForm[];
  /**
   * 〔H150·mw〕**档表查不到、但被中心名词解析器解出档**的意群数（`compoundTierOf` 给了才有意义）。
   * 与 `missingTierGroups` **口径分开**：后者仍是「档表有没有证据」（`MISS`），本格是「这批 MISS 里
   * 已按主体名词定档」的个数。没注入解析器 ⇒ `0`（如实，不冒充解出）。
   */
  readonly compoundResolvedGroups: number;
}

/** 〔H146〕`MISS` 的单字／多字拆分（只数事实）。 */
export interface MissingTierBreakdown {
  /** 单字意群（`[...text].length === 1`）里查不到档的个数。 */
  readonly singleChar: number;
  /** 多字意群里查不到档的个数。 */
  readonly multiChar: number;
}

/** 〔H146〕`MISS` 的一个词形及其出现次数。 */
export interface MissingTierForm {
  readonly form: string;
  readonly count: number;
}

/**
 * 〔H146〕`missingTierTop` 的**读数上限**（只是打印前几个词形的显示上限，不是阈值、不参与任何判定）。
 * 取自 `app/reports/h146-salience-fix.md` 口径（架构单 §1 D5「前 10 词形」）。
 */
export const MISSING_TIER_TOP_LIMIT = 10;

/** 〔H145〕没注入档表时的**留痕**原因串（写进 `ShadowReadReading.salience.notInjectedReason`）。 */
export const SALIENCE_NOT_INJECTED_REASON =
  '丢序未用 token 显著性档表：装配点未注入 salience（SalienceTable）⇒ 全档为 null、'
  + '序退回 H142 之前的两键序（activationCount→focusHit→位置序）；'
  + '档表来源＝core/salience-wire.ts:loadSalienceTierSources（判定归 core/memory/token-two-tier.ts:salienceTableOf）';

/** 〔H145〕档分布的空表（四档全 0；冻结，供读数复用）。 */
const EMPTY_TIER_COUNTS: Readonly<Record<SalienceTier, number>> = Object.freeze({
  none: 0, low: 0, keyframe: 0, assigned: 0,
});

/**
 * 〔H146〕数一遍**查不到档**的那一类（`MISS`：单字／多字拆分＋前几个高频词形）。
 * - 判据与 `missingTierGroups` **同一口径**（`tierOf(...) === undefined`），不另立第二套；
 * - 未注入档表时**全部意群都算查不到**（与既有 `missingTierGroups = groups.length` 一致，不静默缩水）；
 * - 只数事实：本件不改默认档、不判「该不该有档」。
 */
function missingTierReadingOf(
  salience: SalienceTable | undefined,
  groups: readonly SenseGroup[],
): { readonly missing: number; readonly breakdown: MissingTierBreakdown; readonly top: readonly MissingTierForm[] } {
  const tally = new Map<string, number>();
  let singleChar = 0;
  let multiChar = 0;
  let missing = 0;
  for (const group of groups) {
    if (salience !== undefined && tierOf(salience, group.text) !== undefined) continue;
    missing += 1;
    if ([...group.text].length === 1) singleChar += 1;
    else multiChar += 1;
    tally.set(group.text, (tally.get(group.text) ?? 0) + 1);
  }
  const top = [...tally]
    .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
    .slice(0, MISSING_TIER_TOP_LIMIT)
    .map(([form, count]) => Object.freeze({ form, count }));
  return {
    missing,
    breakdown: Object.freeze({ singleChar, multiChar }),
    top: Object.freeze(top),
  };
}

/**
 * 〔H150·mw〕数一遍「档表查不到、但被中心名词解析器解出档」的意群（只数事实；不改 MISS 计数）。
 * 判据：`tierOf(salience, text) === undefined` 且 `compoundTierOf(text).tier !== null`（与丢序侧同一查口）。
 * 没注入档表／没注入解析器 ⇒ `0`。
 */
function compoundResolvedCountOf(
  salience: SalienceTable | undefined,
  compoundTierOf: CompoundTierLookup | undefined,
  groups: readonly SenseGroup[],
): number {
  if (salience === undefined || compoundTierOf === undefined) return 0;
  let count = 0;
  for (const group of groups) {
    if (tierOf(salience, group.text) !== undefined) continue;
    if (compoundTierOf(group.text).tier !== null) count += 1;
  }
  return count;
}

/**
 * 〔H145〕数一遍**档表覆盖**（唯一实现；只查表，不判档、不改档）。
 * 口径：意群文本（`SenseGroup.text`）→ `tierOf(salience, text)`；查不到即 `missingTierGroups`
 * （其细分与高频词形见 `missingTierReadingOf`，两者同一判据）。
 * 〔H142 起 1 意群 = 1 token〕故本格既是「意群数」也是「token 数」（旧切法的多字意群按一个文本算一格，如实标注）。
 * 〔H150·mw〕另加一格 `compoundResolvedGroups`（判据与 MISS 分开，见其注释）。
 */
function salienceReadingOf(
  salience: SalienceTable | undefined,
  groups: readonly SenseGroup[],
  compoundTierOf?: CompoundTierLookup,
): ShadowSalienceReading {
  const miss = missingTierReadingOf(salience, groups);
  const compoundResolvedGroups = compoundResolvedCountOf(salience, compoundTierOf, groups);
  if (salience === undefined) {
    return Object.freeze({
      injected: false,
      notInjectedReason: SALIENCE_NOT_INJECTED_REASON,
      tableRecords: null,
      senseGroups: groups.length,
      tieredGroups: 0,
      missingTierGroups: miss.missing,
      fallbackTier: SENSE_IMPORTANCE_DEFAULT_TIER,
      tierCounts: EMPTY_TIER_COUNTS,
      missingTierBreakdown: miss.breakdown,
      missingTierTop: miss.top,
      compoundResolvedGroups: 0,
    });
  }
  const tierCounts: Record<SalienceTier, number> = { ...EMPTY_TIER_COUNTS };
  for (const group of groups) {
    const tier = tierOf(salience, group.text);
    if (tier === undefined) continue;
    tierCounts[tier] += 1;
  }
  return Object.freeze({
    injected: true,
    notInjectedReason: null,
    tableRecords: salience.records.length,
    senseGroups: groups.length,
    tieredGroups: groups.length - miss.missing,
    missingTierGroups: miss.missing,
    fallbackTier: SENSE_IMPORTANCE_DEFAULT_TIER,
    tierCounts: Object.freeze({ ...tierCounts }),
    missingTierBreakdown: miss.breakdown,
    missingTierTop: miss.top,
    compoundResolvedGroups,
  });
}

/**
 * 〔H139〕**注入前置体检的读数**（纯计数；本件判「为不为零」，不判「该不该合格」）。
 *
 * 四项都是「`detailMViewOf`／`senseImportanceOrder` 会硬抛」的前置条件（见文件头「注入前置体检」），
 * `detailsWithoutSenseGroups` 是第五项（细节一个意群都没有时 `detail-m-erosion.ts:139-145` 先抛）。
 */
export interface ShadowStoreCheck {
  /** 库内细节条数（分母；为 0 ⇒ 其余四项必为 0，注入也无害）。 */
  readonly details: number;
  /** 缺遗忘载荷（`Detail.forgetting === undefined`）的条数。 */
  readonly missingForgetting: number;
  /** 缺情绪标签（`Detail.emotionTags === undefined`）的条数。 */
  readonly missingEmotionTags: number;
  /** 意群在可读度台账里**没有记录**的个数（口径同 `sense-importance.ts:176-184`）。 */
  readonly unregisteredGroups: number;
  /** **一个意群都没有**的细节条数（`detail-m-erosion.ts` 对空意群抛）。 */
  readonly detailsWithoutSenseGroups: number;
}

/** 〔H139〕本轮**走没走 `m`** 的显式读数（不静默：没走必有非空原因）。 */
export interface ShadowMErosionReading {
  /** 实际走的支路：`m-erosion`＝按 `m` 出文本；`ledger`＝原路（可读度台账 `f`）。 */
  readonly path: 'ledger' | 'm-erosion';
  /** 没走 `m` 的原因（走了 `m` ⇒ `null`；**不许为空串**）。 */
  readonly notRunReason: string | null;
  /** 注入前置体检的逐项计数（走了 `m` 也表示体检通过时的读数；没走时用它说明为什么）。 */
  readonly storeCheck: ShadowStoreCheck;
}

/** 一次影子读取的读数（事实，不含任何判断）。 */
export interface ShadowReadReading {  readonly stateFile: string;
  readonly now: number;
  readonly clue: string;
  readonly arousal: number;
  /**
   * 进日志的「涌现」文本：有条目 ⇒ `RecallResult.text` 逐字；`items` 为空 ⇒ `SHADOW_NO_EMERGENCE`；
   * 空线索 ⇒ 同样是 `SHADOW_NO_EMERGENCE`（同时 `skipped='empty-clue'`，两者合起来才说得清）。
   */
  readonly emerged: string;
  /** `recall` 的原文（空线索时没有调 ⇒ `null`）。**只为对账**，日志里也写。 */
  readonly text: string | null;
  /** 没调 `recall` 的原因；`undefined`＝真调了。 */
  readonly skipped?: ShadowSkipReason;
  /**
   * **注意力窗口快照**（H89·aw；见 `./attention-window.ts`）：`items` 按份额降序、`focus`＝`items[0]` 派生。
   * `null` 只有一种来源——**本轮没调** `recall`（`skipped='empty-clue'`）；调过但没想起来是**空窗口对象**。
   */
  readonly window: AttentionWindow | null;
  /** 涌现条目数（`items` 长度）。 */
  readonly itemCount: number;
  /** 窗口内被点亮的点数。 */
  readonly litCount: number;
  /** 候选点数（窗口前）／窗口容量／实走跳数（原样来自 `recall`，本件不复算）。 */
  readonly candidateCount: number;
  readonly windowSlots: number;
  readonly hopsRun: number;
  /** 列出来的细节条数／整句读不出的条数。 */
  readonly listedDetailCount: number;
  readonly unreadableDetailCount: number;
  /**
   * **本轮被打进材料的意群**（F2 订正，见文件头）：`recall` 列出来的细节所含意群的引用，
   * 顺序＝首次出现序、已去重；空线索／无条目 ⇒ 空数组。本件只用它**交差**，不落盘、不改台账。
   */
  readonly activatedThisRound: readonly SenseRef[];
  /** 库里现有规模（供核验方对账：影子读取不该改它们）。 */
  readonly detailCount: number;
  readonly senseGroupCount: number;
  readonly pointCount: number;
  /**
   * **三层各几个点**（H13·P1 订正：读口从新结构 `store` 里数，三层都列出来，某层 0 个就写 0）。
   * 判据与计数唯一份在 `./read-store.ts:storeReadingOf`，本件只搬运。
   */
  readonly pointsByLevel: StoreLayerCounts;
  /** 可读度台账登记条数（每个意群一条）。 */
  readonly readabilityRecordCount: number;
  /** 台账里 `activationCount > 0` 的意群数（被点亮／被打进材料过的）。 */
  readonly activatedSenseGroupCount: number;
  /** 上次日界结算时刻（`null`＝还没结算过；原样透传）。 */
  readonly settledAt: number | null;
  readonly logFile: string;
  /**
   * 〔H139〕本轮**走没走 `m`**（读路径遗忘是否真生效）＋ 体检计数。
   * `path='ledger'` 时 `notRunReason` 必非空：未注入（`M_EROSION_NOT_INJECTED_REASON`）或体检不过（点名计数）。
   */
  readonly mErosion: ShadowMErosionReading;
  /**
   * 〔H145〕**token 显著性档表的覆盖读数**（丢序主判据有没有真拿到档表、取不到档几个）。
   * 与 `mErosion` 分开两格：档表可以注入而 `m` 因体检不过没跑；「没跑 m」不等于「没有档表」。
   */
  readonly salience: ShadowSalienceReading;
}

/** 断言非空串。 */
function assertText(value: unknown, where: string): string {
  if (typeof value !== 'string' || value === '') fail(`${where} 须为非空串：${JSON.stringify(value)}`);
  return value;
}

/** 断言有限数。 */
function assertFiniteNumber(value: unknown, where: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    fail(`${where} 须为有限数：${JSON.stringify(value)}`);
  }
  return value;
}

/** 追加一行日志（JSONL）。写失败 ⇒ 抛（与 W2 状态落盘同口径：不静默）。 */
function appendShadowLog(logFile: string, reading: ShadowReadReading): void {
  const line = `${JSON.stringify({
    schema: SHADOW_LOG_SCHEMA,
    at: reading.now,
    clue: reading.clue,
    emerged: reading.emerged,
    text: reading.text,
    ...(reading.skipped === undefined ? {} : { skipped: reading.skipped }),
    arousal: reading.arousal,
    itemCount: reading.itemCount,
    litCount: reading.litCount,
    candidateCount: reading.candidateCount,
    windowSlots: reading.windowSlots,
    hopsRun: reading.hopsRun,
    listedDetailCount: reading.listedDetailCount,
    unreadableDetailCount: reading.unreadableDetailCount,
    // F2 订正：本轮被打进材料的意群数（引用本身太长，日志只记数与键，键在 `text`／`emerged` 里可对）
    activatedSenseGroups: reading.activatedThisRound.length,
    detailCount: reading.detailCount,
    senseGroupCount: reading.senseGroupCount,
    pointCount: reading.pointCount,
    // H13·P1 订正：三层点数与台账读数（读口从新结构 `store` 里数，见 `read-store.ts`）
    pointsByLevel: reading.pointsByLevel,
    readabilityRecordCount: reading.readabilityRecordCount,
    activatedSenseGroupCount: reading.activatedSenseGroupCount,
    settledAt: reading.settledAt,
  })}\n`;
  // 〔H36·T1〕写盘不经本件：交**装配点注入的写口**（`SubconsciousIo.appendShadowLog` ⇒
  // `main.io.writeText('shadow-log', …)`，原子写＝读旧文＋接上这一行后整份重写；行尾 `\n` 由上面的 `line` 自带
  // ⇒ 落盘字节与改前逐字相同，**仍只追加**）。缺注入 ⇒ 点名抛；写失败 ⇒ 抛（不静默）。
  const io = requireSubconsciousIo('SubconsciousIo.appendShadowLog');
  try {
    io.appendShadowLog(logFile, line);
  } catch (error) {
    if (error instanceof MissingSubconsciousIoError) throw error;
    fail(`影子读取日志写入失败（${logFile}）：${error instanceof Error ? error.message : String(error)}`);
  }
}

/**
 * 本次 `recall` **列出来**（＝打进材料）的细节所含意群的引用（F2 订正；顺序＝首次出现序、去重）。
 *
 * 直接数 `RecallResult.lit[].detailViews` 的 `senseGroups`（那些意群正是 `detailViewOf` 逐个数过可读度、
 * 并真进了 §8.5 条目文本的段）：判据在 `recall.ts`，本件**不重判**「算不算被打进材料」。
 */
function activatedRefsOf(result: RecallResult | null): readonly SenseRef[] {
  if (result === null) return Object.freeze([]);
  const seen = new Set<string>();
  const refs: SenseRef[] = [];
  for (const entry of result.lit) {
    for (const view of entry.detailViews) {
      if (!view.listed) continue;
      for (const group of view.senseGroups) {
        const key = `${group.sentenceId}@${group.start}`;
        if (seen.has(key)) continue;
        seen.add(key);
        refs.push(Object.freeze({ sentenceId: group.sentenceId, start: group.start }));
      }
    }
  }
  return Object.freeze(refs);
}

/**
 * 〔H139〕**注入前置体检**：逐项数「`detailMViewOf`／`senseImportanceOrder` 会硬抛」的前置条件。
 *
 * 只数事实（不判「该不该合格」）：四类缺口＋一类空意群；口径全部借既有件——
 * 细节的意群归属＝`SenseGroup.sentenceId === Detail.id`（`recall.ts:684-696` 同一份读法），
 * 台账登记＝`readability.ts:325` 的 `findRecord`（**不另写一套键比较**）。
 */
function storeCheckOf(state: SubconsciousState): ShadowStoreCheck {
  const groupsBySentence = new Map<string, number>();
  for (const group of state.store.senseGroups) {
    groupsBySentence.set(group.sentenceId, (groupsBySentence.get(group.sentenceId) ?? 0) + 1);
  }
  let missingForgetting = 0;
  let missingEmotionTags = 0;
  let detailsWithoutSenseGroups = 0;
  for (const detail of state.store.details) {
    if (detail.forgetting === undefined) missingForgetting += 1;
    if (detail.emotionTags === undefined) missingEmotionTags += 1;
    if ((groupsBySentence.get(detail.id) ?? 0) === 0) detailsWithoutSenseGroups += 1;
  }
  let unregisteredGroups = 0;
  for (const group of state.store.senseGroups) {
    if (findRecord(state.readability, { sentenceId: group.sentenceId, start: group.start }) === undefined) {
      unregisteredGroups += 1;
    }
  }
  return Object.freeze({
    details: state.store.details.length,
    missingForgetting,
    missingEmotionTags,
    unregisteredGroups,
    detailsWithoutSenseGroups,
  });
}

/** 体检通过（五项全 0；`details=0` 时也通过——空库注入无害，`recall` 本来就没有细节可渲染）。 */
function storeCheckPassed(check: ShadowStoreCheck): boolean {
  return check.missingForgetting === 0
    && check.missingEmotionTags === 0
    && check.unregisteredGroups === 0
    && check.detailsWithoutSenseGroups === 0;
}

/** 体检不过时的**点名计数**原因串（判据⑤：没走 m 必须有理由，且理由要能对上账）。 */
function gateReasonOf(check: ShadowStoreCheck): string {
  return '影读未走 m：注入前置体检不过（库内细节 ' + check.details + ' 条；缺遗忘载荷 forgetting '
    + check.missingForgetting + ' 条／缺情绪标签 emotionTags ' + check.missingEmotionTags
    + ' 条／意群未登记可读度台账 ' + check.unregisteredGroups + ' 个／细节无意群 '
    + check.detailsWithoutSenseGroups + ' 条）⇒ 本轮原路按可读度台账 f 出文本'
    + '（detail-m-erosion.ts 对缺载荷／缺标签／空意群一律硬抛，装上不体检就每轮崩）';
}

/** 〔H139〕拼注入面要的索引：`detailId → Detail`（`elapsedSecondsOf`／`emotionStrengthOf` 共用一份）。 */
function detailIndexOf(state: SubconsciousState): ReadonlyMap<string, Detail> {
  const index = new Map<string, Detail>();
  for (const detail of state.store.details) index.set(detail.id, detail);
  return index;
}

/**
 * **一次影子读取**（回合首）：读状态 → （可选）拼 `mErosion` 注入面 → 调 `recall` → 追加一行日志 → 交回读数。
 *
 * 只读状态：`state.json` 一个字节都不写（本件不 import 任何写入件）。
 * `arousal` 的合法性交给 `recall` 自己断言（同一份判据，不在这里另写一套）；空线索不调（`recall` 明文禁止）。
 */
export function shadowRead(request: ShadowReadRequest): ShadowReadReading {
  if (typeof request !== 'object' || request === null) fail(`影子读取入参须为对象：${JSON.stringify(request)}`);
  const stateFile = assertText(request.stateFile, '影子读取.stateFile');
  const logFile = assertText(request.logFile, '影子读取.logFile（影子对照的产出只有日志，没落点＝静默）');
  const now = assertFiniteNumber(request.now, '影子读取.now');
  if (typeof request.clue !== 'string') fail(`影子读取.clue 须为字符串：${JSON.stringify(request.clue)}`);
  const arousal = assertFiniteNumber(request.arousal, '影子读取.arousal');

  const state = readSubconsciousState(stateFile);
  // 库的**真实计数**（含三层各几个点）走读侧唯一份 `read-store.ts`；本件不自己数（免得两份口径）。
  const storeReading = storeReadingOf(state, stateFile);
  const clue = request.clue;

  // 〔H139〕注入面：`mErosion`（现成对象）与 `retentionParams`（参数）**不许同时给**（不静默择一）。
  if (request.mErosion !== undefined && request.retentionParams !== undefined) {
    fail('影子读取入参 mErosion 与 retentionParams 同时给了：两条注入面不许静默择一（留一条）');
  }
  // 〔H145〕档表：与现成注入面**不许同时给**（现成注入面里的序已由调用方拼好，两处档表不许静默择一）。
  const salienceRaw = request.salience;
  if (salienceRaw !== undefined) {
    if (request.mErosion !== undefined) {
      fail('影子读取入参 salience 与 mErosion 同时给了：现成注入面里的丢序已拼好，两处档表不许静默择一（留一条）');
    }
    assertSalienceTable(salienceRaw); // 形状不合法 ⇒ 抛并点名（本件不猜档、不清洗）
  }
  const salience = salienceRaw;
  // 〔H150·mw〕合并词定档查口：形状校验＋与现成注入面**不许同时给**（同 `salience` 的守卫口径）。
  const compoundRaw = request.compoundTierOf;
  if (compoundRaw !== undefined) {
    if (typeof compoundRaw !== 'function') {
      fail(`影子读取入参 compoundTierOf 须为函数（词形 → {tier}）：${JSON.stringify(compoundRaw)}`);
    }
    if (request.mErosion !== undefined) {
      fail('影子读取入参 compoundTierOf 与 mErosion 同时给了：现成注入面里的丢序已拼好，两处档表不许静默择一（留一条）');
    }
  }
  const compoundTierOf = compoundRaw === undefined ? undefined : (compoundRaw as CompoundTierLookup);
  const salienceReading = salienceReadingOf(salience, state.store.senseGroups, compoundTierOf);
  const storeCheck = storeCheckOf(state);
  const detailsById = detailIndexOf(state);
  let mErosion: RecallMErosion | undefined;
  let mErosionReading: ShadowMErosionReading;
  if (request.mErosion !== undefined) {
    // 现成注入面：与 H99 改前**逐字同一行为**（调用方已自备四键，本件不重判、不体检）。
    mErosion = request.mErosion;
    mErosionReading = Object.freeze({ path: 'm-erosion' as const, notRunReason: null, storeCheck });
  } else if (request.retentionParams === undefined) {
    // 没给参数 ⇒ 原路；原因串复用既有常量（`m-read-path.ts:47`），不新写一条同义串。
    mErosionReading = Object.freeze({ path: 'ledger' as const, notRunReason: M_EROSION_NOT_INJECTED_REASON, storeCheck });
  } else if (!storeCheckPassed(storeCheck)) {
    // 体检不过 ⇒ 不注入（否则每轮硬抛），并把点名计数的原因交出去（判据⑤：不许静默）。
    mErosionReading = Object.freeze({ path: 'ledger' as const, notRunReason: gateReasonOf(storeCheck), storeCheck });
  } else {
    const params = request.retentionParams;
    // 〔H170〕覆盖事实：按**本轮** `Store` 现算一份名册（被 ≥1 个记忆点直接绑定的细节），
    // 逐细节只做 `has` 查询；**不跨轮缓存** ⇒ 点被撤除／消散 ⇒ 下一轮名册里就没有它 ⇒ 下界回落 `uncoveredFloor`。
    const coveredDetailIds = coveredDetailIdsOf(state.store);
    mErosion = mErosionInjectionOf({
      params,
      ledger: state.readability,
      // 龄期：`now − detail.t`（`now` 由调用方给）；不在库／龄期为负 ⇒ 抛并点名（不钳 0）。
      elapsedSecondsOf: (detailId: string): number => {
        const detail = detailsById.get(detailId);
        if (detail === undefined) {
          fail(`m 注入面.elapsedSecondsOf：细节 ${JSON.stringify(detailId)} 不在库（state.store.details）里，算不出龄期`);
        }
        const elapsedSeconds = now - detail.t;
        if (!Number.isFinite(elapsedSeconds) || elapsedSeconds < 0) {
          fail(
            `细节 ${JSON.stringify(detailId)} 的龄期算出 ${String(elapsedSeconds)}（now=${now} − t=${detail.t}）：`
              + '细节 t 晚于本轮 now ⇒ 不钳 0、不静默',
          );
        }
        return elapsedSeconds;
      },
      // 团队构造·保底·待所有者裁（见文件头）：有真标签 ⇒ 1.0；只有标记串／键缺失 ⇒ 0.0。
      emotionStrengthOf: (detailId: string): number => {
        const detail = detailsById.get(detailId);
        if (detail === undefined) {
          fail(`m 注入面.emotionStrengthOf：细节 ${JSON.stringify(detailId)} 不在库（state.store.details）里，算不出情绪强度`);
        }
        const tags = detail.emotionTags;
        if (tags === undefined) return 0;
        return tags.includes(NO_EMOTION_TAG) ? 0 : 1;
      },
      // 〔H145〕档表：丢序主判据（token 四档）真正生效的那一格；没注入 ⇒ 不转交（旧两键序）。
      ...(salience === undefined ? {} : { salience }),
      // 〔H150·mw〕合并词中心名词定档：档表查不到时再问主体名词；没注入 ⇒ 不转交（旧默认档）。
      ...(compoundTierOf === undefined ? {} : { compoundTierOf }),
      // 〔H170〕覆盖事实：按本轮 `Store` **现算一次**（「被 ≥1 个记忆点绑定的细节」名册）⇒ 下界二分
      // `L = covered ? coveredFloor : uncoveredFloor`。不缓存：点被撤除／消散 ⇒ 下一轮名册里就没有它。
      coveredOf: (detailId: string): boolean => coveredDetailIds.has(detailId),
    });
    mErosionReading = Object.freeze({ path: 'm-erosion' as const, notRunReason: null, storeCheck });
  }

  let result: RecallResult | null = null;
  let skipped: ShadowSkipReason | undefined;
  if (clue.length === 0) {
    skipped = 'empty-clue'; // 团队构造·可调第 1 条：空线索不调 recall
  } else {
    // 〔H99·F-07〕`mErosion` 是**可选注入**：不给 ⇒ 这一行与改前逐字相同（`recall` 内部走台账支路）。
    result = recall(state.store, {
      clue,
      arousal,
      readability: state.readability,
      ...(mErosion === undefined ? {} : { mErosion }),
    });
  }

  const emerged = result === null || result.items.length === 0 ? SHADOW_NO_EMERGENCE : result.text;
  const reading: ShadowReadReading = Object.freeze({
    stateFile,
    now,
    clue,
    arousal,
    emerged,
    text: result === null ? null : result.text,
    ...(skipped === undefined ? {} : { skipped }),
    window: result === null ? null : attentionWindowOf(result),
    itemCount: result === null ? 0 : result.items.length,
    litCount: result === null ? 0 : result.lit.length,
    candidateCount: result === null ? 0 : result.candidateCount,
    windowSlots: result === null ? 0 : result.windowSlots,
    hopsRun: result === null ? 0 : result.hopsRun,
    listedDetailCount: result === null ? 0 : result.listedDetailCount,
    unreadableDetailCount: result === null ? 0 : result.unreadableDetailCount,
    activatedThisRound: activatedRefsOf(result),
    detailCount: storeReading.details,
    senseGroupCount: storeReading.senseGroups,
    pointCount: storeReading.points,
    pointsByLevel: storeReading.pointsByLevel,
    readabilityRecordCount: storeReading.readabilityRecords,
    activatedSenseGroupCount: storeReading.activatedSenseGroups,
    settledAt: storeReading.settledAt,
    logFile,
    mErosion: mErosionReading,
    salience: salienceReading,
  });

  appendShadowLog(logFile, reading);
  return reading;
}
