/**
 * core/subconscious/recall.ts —— U3「点亮 ＋ 二部图扩散 ＋ 注意力窗口 ＋ 交叉确认 ＋ §8.5 交付文本」
 * （纯函数·零模型·零魔数·只读·不落盘）
 *
 * ## 口径出处（不新造）
 * - `team/memory-v2-structure.md` §六「联想＝二部图扩散，由注意力窗口收口」：
 *   ①线索碰触点⇒点亮；②把它绑着的细节拉出来；③这些细节也被别的点绑着⇒那些点顺带点亮；④继续扩散直到窗口铺满。
 *   「**只有一种边**：细节—记忆点（绑定）。点与点之间不存边，关联算出来（共用细节即桥）。」
 * - §六「注意力逐层分配」＋「**注意力窗口没有“容量常数”**：总注意力＝1（无量纲）；每个被点亮者占的份额
 *   ＝**其强度占比**（按命中率）」＋「唤醒高⇒排序截断的位置上移（只有最强的那条能进），平静⇒截断位置下移」。
 * - §六「交叉确认」：多个点同时激活 ⇒ 取它们各自绑定细节的**交集** ⇒ 交集上「支撑度＝参与点数×各自强度」
 *   ⇒ 支撑度最高的一片＝注意力重心。
 * - §五：强度＝`hitCount ÷ seenCount`（比例，不存字段）；比较强弱**先看最近有没有亮过（序），再看强度**。
 * - §8.5「交给表达层的格式（定稿）」：纯文本、分条、不标层级、**顺序＝注意力份额顺序**、不给数字、
 *   除乱码图例外不给任何解释。
 * - 批任务 U3 简报：扩散「**只走一跳到两跳**，由窗口收口决定何时停」；「输出时把交集内容排在最前」。
 * - **E4（本批改动）**：§八-2「交出：被点亮的点、**还读得出的细节**、情绪标签、以及『哪里空了』」
 *   ＋ §8.5 规矩 3「空位不另写说明：烂的是 `▓`，涂黑是 `▩`，**读不出就不列**」
 *   ＋ §七.1／§七.3（可读度＝两个计数之比；侵蚀比例＝`1 − 可读度`，按意群内顺序换 `▓`）
 *   ⇒ 读出时**按字过滤**（H4-D 订正，取代此前的「按可读度过滤」）：意群内**已无可读字（全 `▓`／空白）**
 *   ＝读不出 ⇒ **不列**；**只要还剩一个可读字**（哪怕可读度极低）⇒ 半烂 ⇒ 用 `▓` 文本**照列**。
 *   **可读度只驱动侵蚀比例，不兼作「读不出」的判据**；判据的唯一实现在 `./read-state.ts`。
 *   本件**不复算**可读度（只用 E1 `readability.ts`），**不复算**替换（只用 E2 `erode.ts`）。
 *
 * ## 纪律（逐条对应本轮硬纪律）
 * - **零模型**：不 import 任何 model／adapter／网络；本件不调模型。
 * - **零魔数**：本件**没有**阈值、权重、容量常数、相似度分数。出现的数只有三类：
 *   ① `1`＝总注意力（§六原文）；② `2`＝扩散跳数上限（简报原文「一拍到两跳」）；③ 计数与比例（n／⌈n·(1−唤醒)⌉）。
 *   **唤醒度由调用方给**（0–1 比例，来自情绪层；本件不发明默认值——缺它本件不下结论，抛）。
 * - **纯函数**：不读时钟／环境／随机／网络；同输入**逐字**同输出；排序键全序（含并列定序键），不用 `localeCompare`。
 * - **只读**：不改 `hitCount`／`seenCount`／`touchpoints`／`lastLitAt`／`bindings`（强化写回归 T2 `point.ts`）；
 *   传入的 `Store` 一个字段都不动，返回的每个对象都是新冻结对象。
 *
 * ## 本批**未接**（如实申报，不假装有依据）
 * - **`▩`（涂掉了／读不出）不产生**：`▩` 属日记机制（`team/mechanism-diary.md`），本件只产生 `▓`；
 *   原文自带 `▩` 时原样透传。日记分支不在本单。
 * - **日记分支**（§8.5 第二段）不在本单（U4／`deliver.ts` 的事）；本件只产出**常态段**。
 * - **层的匹配序**（C1 改动，口径＝`team/memory-v2-structure.md` §六「**匹配顺序＝由抽象到具体（认知惯性）**」）：
 *   线索**先碰概念层，再整句层，最后意群层**（序常量取自 `./layers.ts` 的 `LAYER_ORDER`，本件不另立一份）。
 *   每一层各自跑一遍 T3（`matchTouchpoints`）——层内仍是**字面包含**，未放宽、未加同义词表；
 *   某层查完后**窗口已填到不能再放**（`windowSlots ≥ 候选数`，见 `RecallLayerReading.windowFilled`）
 *   ⇒ **短路**：不再往下层查（上层命中即可用，不强求下层）。
 *   短路只停**层的探查**，不停 §六 的**二部图扩散**（扩散走的是细节桥，与线索匹配是两回事）。
 *   份额仍在**同一窗口内**按强度占比分配（不按层再分一份窗口；§六「总注意力＝1」）。
 * - **没有切出意群的句子**（`senseGroups` 里查不到它的意群）**无从计量**：既不判「读不出」也不判「读得出」，
 *   本件按**原样列出**并标 `measured=false`（团队构造·可调，见报告未决节；不发明可读度）。
 * - **激活时机**不在本件：可读度=0（未登记／从未激活）的意群一律「读不出」⇒ 不列；
 *   新入库的意群何时被激活（`readability.activateSenseGroup`）由入库／点亮路径决定，本件不代激活。
 */

import { erodeByReadable, erosionRatioOf, type ReadState } from './erode.js';
import { detailMViewOf, type DetailMReading } from './detail-m-erosion.js';
import { LAYER_LEVELS, LAYER_ORDER } from './layers.js';
import {
  assertStore,
  type Detail,
  type MemoryLevel,
  type MemoryPoint,
  type SenseGroup,
  type Store,
} from './model.js';
import { pointStrength } from './point.js';
import { bandwidthCoefficientOf, budgetOf } from '../numeric/bandwidth.js';
import { requireRetentionParams, type RetentionParams } from '../numeric/retention-curve.js';
import { hasReadableChar, readStateOfText } from './read-state.js';
import { assertReadabilityLedger, readabilityOfSense, type ReadabilityLedger } from './readability.js';
import { matchTouchpoints } from './touch.js';

/** 统一抛法（同仓风格：前缀标模块，不兜底、不静默）。 */
function fail(message: string): never {
  throw new Error(`[subconscious] ${message}`);
}

/** 码位序比较（不用 `localeCompare`：结果随宿主 locale 变，破坏「同输入同输出」）。 */
function codeSort(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

// ─────────────────────────────────────────────────────────────────────────────
// 判据序（导出给核验方对账；本件按此序执行，不接受调参）
// ─────────────────────────────────────────────────────────────────────────────

/**
 * 一次联想的**判据序**（逐条对应 §六 的判据；导出只为可对账，不改判据）。
 * ① `clue-hit`：线索→触点字面匹配（T3 `matchTouchpoints`，长的触点优先）；命中的点被点亮，`hop=0`；
 *    **按 `RECALL_LAYER_ORDER` 逐层跑**（概念→整句→意群；每层内部只与本层点比）；
 * ② `layer-short-circuit`：每查完一层就判一次「窗口是否已填到不能再放」（`windowSlots ≥ 候选数`）；
 *    填满 ⇒ **不再往下层查**（C1 新增；只停层的探查，不停扩散）；
 * ③ `bind-diffuse`：点→它绑定的细节→**也被别的点绑着**的那些点⇒顺带点亮（`hop+1`，**只走 1–2 跳**）；
 * ④ `window-close`：窗口容量＝`⌈n·(1−唤醒)⌉`（n＝当前候选点数，**比例＋计数，无容量常数**）；
 *    新一跳的候选**一个都进不了窗口** ⇒ **收口即停**（不再往下跳）；
 * ⑤ `share`：份额＝该点强度 ÷ 窗口内强度之和（**Σ份额＝1**；一个点都没点亮 ⇒ 无可分配，Σ＝0）；
 *    强度全为 0 ⇒ 按点数均分（比例，非魔数）；
 * ⑥ `cross-confirm`：窗口内 ≥2 点共同绑定的细节＝交集，支撑度＝参与点数×各自强度之和；
 * ⑦ `emit`：交集内容排最前，其余按**份额序**；分条、不标层级、不给数字（§8.5）。
 */
export const RECALL_ORDER = Object.freeze([
  'clue-hit',
  'layer-short-circuit',
  'bind-diffuse',
  'window-close',
  'share',
  'cross-confirm',
  'emit',
] as const);

/**
 * 层的匹配序：**由抽象到具体**（§六「线索先碰概念层，再整句层，最后意群层」）。
 * 常量**直接引用** `./layers.ts` 的 `LAYER_ORDER`（三层只有一处定义，本件不另立一份）；
 * 导出只为让外部仪器按同一份序对账。
 */
export const RECALL_LAYER_ORDER: readonly MemoryLevel[] = LAYER_ORDER;

/** 扩散跳数上限＝**2**（U3 简报「只走一跳到两跳」；不是可调参数）。 */
export const MAX_DIFFUSE_HOPS = 2;

/** §8.5 的标题行与**唯一**说明行（逐字照抄定稿，不重写、不改标点）。 */
export const RECALL_HEADER = '记忆中涌现出：';
export const RECALL_LEGEND = '（▓＝记不清了；▩＝涂掉了，读不出）';

// ─────────────────────────────────────────────────────────────────────────────
// 输入
// ─────────────────────────────────────────────────────────────────────────────

/** 一次联想的输入（全部由调用方给；本件不取默认值、不读时钟）。 */
export interface RecallRequest {
  /** 线索＝**一句话**（§六「① 线索碰到某个记忆点的触点」）。 */
  readonly clue: string;
  /**
   * 当前**唤醒度**，0–1 **比例**（§六「唤醒高⇒截断位置上移」）。**无默认值**：
   * 仓内没有「默认唤醒度」的依据 ⇒ 不给就抛（不发明数值）。
   */
  readonly arousal: number;
  /**
   * E1 的可读度台账（E4 起**必填**）：读出按它**按可读度过滤**。
   * **无默认值**——不传就抛；「没有台账」不等于「全都读得出」，本件不发明一档「默认全可读」。
   * 空台账 ⇒ 每个意群 `readable=0`（E1 的 `readabilityOf(0,0)`）⇒ 全部意群「读不出」⇒ 不列。
   */
  readonly readability: ReadabilityLedger;
  /**
   * **层的匹配序**（可选；缺省＝`RECALL_LAYER_ORDER`＝概念→整句→意群）。
   *
   * 存在只为**核验负控制**（V⑥：「把顺序改成先意群后概念 ⇒ 点亮数应变少」）能一次跑出对照，
   * **产品路径不传**（`shadow-read.ts` 等调用点均不传 ⇒ 恒走认知惯性序）。
   * 收严校验：必须是三层的**排列**（`LAYER_LEVELS` 全在、不重、不增不减）——
   * 不许用它「只查某一层」来冒充命中。
   */
  readonly levelOrder?: readonly MemoryLevel[];
  /**
   * 〔H91·fw〕读侧 **`m` 支路**的注入（**默认关**：不给 ⇒ 原路 `erodeByReadable` ＋ 台账 `f`，
   * 逐字不变）。给了 ⇒ `detailViewOf` 把**这一条细节**交给 `./detail-m-erosion.ts`。
   * 三个字段都无默认值：曲线四参数产品链**一个数都没有**（`RETENTION_PARAM_PENDING`）、
   * 龄期与丢序也不许本件自己造 ⇒ 缺即抛。
   */
  readonly mErosion?: RecallMErosion;
}

/**
 * 〔H91·fw〕`m` 支路的注入面（`team/spec-forgetting.md:13-16`）：
 * - `params`：曲线四参数（`requireRetentionParams` 校验，缺哪项点名哪项）；
 * - `elapsedSecondsOf`：某条细节的**龄期**（秒，由调用方给时钟；本件不读时钟）；
 * - `orderOf`：该细节意群**丢序**（`sentenceId@start` 的**全序**，升序＝最不重要在前；
 *   意群重要度全仓无来源，故只能注入，见 `./erode-by-m.ts` 头注）。
 */
export interface RecallMErosion {
  readonly params: RetentionParams;
  readonly elapsedSecondsOf: (detailId: string) => number;
  readonly orderOf: (detail: Detail, senseGroups: readonly SenseGroup[]) => readonly string[];
  /** 〔H137〕情绪强度（0–1；喂曲线第 2 项「情绪调制」）。由调用方注入，缺了算不出 m。 */
  readonly emotionStrengthOf: (detailId: string) => number;
  /**
   * 〔H170〕**该细节是否被覆盖**（被 ≥1 个记忆点绑定）——喂遗忘下界二分 `L = covered ? coveredFloor : uncoveredFloor`。
   * 由装配点按 `Store` **现算**（`activation-stack.ts:coveredDetailIdsOf`），每次现算、不缓存；
   * 本件不读 `Store`、不缓存，缺注入 ⇒ 抛（`detailMViewOf` 的覆盖事实必填）。
   */
  readonly coveredOf: (detailId: string) => boolean;
}

// ─────────────────────────────────────────────────────────────────────────────
// E4 读出过滤：意群三态 → 细节视图
// ─────────────────────────────────────────────────────────────────────────────

/**
 * 一个意群在**这次读出**里的样子（逐字来自 E1 的可读度 ＋ E2 的侵蚀结果，本件不复算）：
 * - `readable`：可读度（E1 `readabilityOfSense`；未登记 ⇒ `0`）。
 *   〔H91·fw〕`m` 支路下**不读台账**：按整组丢 ⇒ 只取 `0`（无一个可读字）或 `1`，由文本判（`hasReadableChar`）；
 * - `state`：E2 的三态（`readable`／`half`／`unreadable`，按**字**判）；
 * - `text`：该意群被侵蚀后的文本（半烂／读不出时含 `▓`；`readable=1` 时逐字＝原文）；
 * - `replacedCount`／`replaceableCount`：E2 的读数，供核验方对账（不参与判断）。
 */
export interface RecallSenseView {
  readonly sentenceId: string;
  readonly start: number;
  readonly end: number;
  readonly readable: number;
  readonly erosionRatio: number;
  readonly state: ReadState;
  readonly text: string;
  readonly replacedCount: number;
  readonly replaceableCount: number;
}

/**
 * 一条细节（一句原文）在**这次读出**里的样子：
 * - `listed`：**列不列**（§8.5 规矩 3「读不出就不列」）。`measured=false` 的句子按原样列出；
 * - `measured`：这句话有没有意群可计量（`false`＝查不到它的意群，无从判可读度 ⇒ 不判、不改）；
 * - `text`：拼好的整句——各意群段换成侵蚀后的文本，**意群以外的字原样保留**（不改写、不重排）；
 * - `readableSenseCount`／`unreadableSenseCount`：**还有一个可读字**／**已无可读字（全 `▓`／空白）**的意群数
 *   （H4-D：以字为准，与三态互校；不是按可读度比例切）。
 */
export interface RecallDetailView {
  readonly detailId: string;
  readonly listed: boolean;
  readonly measured: boolean;
  readonly text: string;
  readonly senseGroups: readonly RecallSenseView[];
  readonly readableSenseCount: number;
  readonly unreadableSenseCount: number;
  /**
   * 〔H91·fw〕这次读出走的**哪条支路**：`'ledger'`＝原路（按可读度台账 `f` 按字侵蚀，缺省不下发）；
   * `'m-erosion'`＝注入 `mErosion` 时的按 `m` 意群侵蚀（见 `./detail-m-erosion.ts`）。
   */
  readonly path?: 'ledger' | 'm-erosion';
  /** 〔H91·fw〕`m` 支路的读数（`m`／`τ`／保留率／替换字数）；原路无此键。 */
  readonly mReading?: DetailMReading;
}

/** 没被列出的绑定（**如实记账**，不静默丢）：`dangling`＝`Store.details` 里没这条句；`unreadable`＝全部意群读不出。 */
export const RECALL_OMISSION_REASONS = Object.freeze(['dangling', 'unreadable'] as const);
export type RecallOmissionReason = (typeof RECALL_OMISSION_REASONS)[number];

/** 一条「没列出来」的记账（挂在**窗口内**的某点上）。 */
export interface RecallOmission {
  readonly pointId: string;
  readonly detailId: string;
  readonly reason: RecallOmissionReason;
}

/** 逐条读数的形状（外部仪器可独立复算）。 */
export interface RecallEntry {
  readonly pointId: string;
  /** 点的文本（原样，不改写）。 */
  readonly pointText: string;
  readonly level: MemoryPoint['level'];
  /** 强度＝`hitCount ÷ seenCount`（0–1 比例；`seenCount===0` 时按 `0` 计入，见 `strengthOf`）。 */
  readonly strength: number;
  /** 份额＝强度 ÷ 窗口内强度之和（Σ＝1；强度全 0 时＝1/点数）。 */
  readonly share: number;
  /** 点亮跳数：`0`＝线索直接点亮，`1`／`2`＝扩散顺带点亮。 */
  readonly hop: number;
  readonly lastLitAt: number | null;
  /** 它绑定的句 id（顺序＝绑定序，去重）。 */
  readonly boundDetailIds: readonly string[];
  /**
   * 它绑定、**还读得出**且**在 `Store.details` 里读得到**的细节文本（顺序＝绑定序）。
   * E4 起：文本是**按可读度侵蚀之后**的（半烂含 `▓`）；**读不出的意群所在句若整句都读不出 ⇒ 不在这里出现**。
   */
  readonly detailTexts: readonly string[];
  /** 它绑定的每条细节的**读出视图**（含未列出的；顺序＝绑定序，与 `boundDetailIds` 对齐）。 */
  readonly detailViews: readonly RecallDetailView[];
}

/** 窗口外的候选（如实列出；不是错误）。 */
export interface RecallDropped {
  readonly pointId: string;
  readonly hop: number;
  /** `window-full`＝窗口容量已满；本批只有这一个原因（不设别的剔除口径）。 */
  readonly reason: 'window-full';
}

/** 交叉确认的一条：≥2 个被点亮（且在窗口内）的点共同绑定的**同一块细节**。 */
export interface RecallIntersection {
  readonly detailIds: readonly string[];
  /** 交集细节的原文（顺序＝`detailIds` 序）。 */
  readonly detailTexts: readonly string[];
  /** 参与的点 id（顺序＝份额序）。 */
  readonly pointIds: readonly string[];
  /** 支撑度＝**参与点数 × 各自强度之和**（§六「支撑度＝参与的点数×各自强度」；比例·计数，无阈值）。 */
  readonly support: number;
}

/** 一层查完后的读数（C1：层的匹配序与短路的**唯一**证据；外部仪器可独立复算）。 */
export interface RecallLayerReading {
  readonly level: MemoryLevel;
  /** 本层被线索**直接**点亮的点（T3 命中序；不含扩散点、不含上层已点亮的点）。 */
  readonly hitPointIds: readonly string[];
  /** 本层查完后累计的候选点数（含之前各层）。 */
  readonly candidateCount: number;
  /** 本层查完后的窗口容量＝`⌈候选数·(1−唤醒)⌉`（下限 1、上限候选数；0 个候选 ⇒ 0）。 */
  readonly windowSlots: number;
  /** 窗口是否已**填到不能再放**（`候选数 > 0` 且 `windowSlots ≥ 候选数`）⇒ 短路判据。 */
  readonly windowFilled: boolean;
}

/** 一次联想的完整结果（全是新冻结对象；输入 `Store` 不动）。 */
export interface RecallResult {
  readonly clue: string;
  readonly arousal: number;
  /** 实际使用的**层匹配序**（缺省＝`RECALL_LAYER_ORDER`；核验负控制可传另一排列）。 */
  readonly levelOrder: readonly MemoryLevel[];
  /** **真查过**的层（按序；被短路截断时是 `levelOrder` 的前缀）。 */
  readonly levelsProbed: readonly MemoryLevel[];
  /** 每查过一层的读数（与 `levelsProbed` 一一对齐、同序）。 */
  readonly layerReadings: readonly RecallLayerReading[];
  /** 是否因「窗口已填满」而**没往下层查**。 */
  readonly shortCircuited: boolean;
  /** 触发短路的层（未短路 ⇒ `null`）。 */
  readonly shortCircuitLevel: MemoryLevel | null;
  /** 窗口内被点亮的点，**按份额降序**（并列 → `lastLitAt` 降序 → `id` 码位升序）。 */
  readonly lit: readonly RecallEntry[];
  /** 候选里有、窗口里没有的点（按同一比较器排序）。 */
  readonly dropped: readonly RecallDropped[];
  /** 交叉确认（按支撑度降序；并列 → 首条细节 id 码位升序）。 */
  readonly intersections: readonly RecallIntersection[];
  /** §8.5 条目文本（**交集内容在最前**，其余按份额序；不带 `- ` 前缀、不带数字、不标层级）。 */
  readonly items: readonly string[];
  /** §8.5 常态段**整段文本**（`renderRecallText` 的输出，逐字相同）。 */
  readonly text: string;
  /** 实际走了几跳（0＝线索命中后窗口即收口／无扩散；上限 `MAX_DIFFUSE_HOPS`）。 */
  readonly hopsRun: number;
  /** 窗口容量（＝`⌈候选数·(1−唤醒)⌉`，下限 1、上限候选数）。 */
  readonly windowSlots: number;
  /** 候选点数（窗口前）。 */
  readonly candidateCount: number;
  /** 窗口内强度之和（份额的分母；＝0 时走均分）。 */
  readonly strengthSum: number;
  /** 窗口是否**由一次新跳全部落选**而收口（§六「直到注意力窗口铺满」）。 */
  readonly closedByWindow: boolean;
  /** E4：「没列出来」的绑定记账（只记**窗口内**的点；悬空绑定与整句读不出各一条）。 */
  readonly omitted: readonly RecallOmission[];
  /** E4：本次实际**列出来**的细节条数（＝`items` 的来源条数，去重前）。 */
  readonly listedDetailCount: number;
  /** E4：全部意群都读不出的句数（＝被过滤掉的句数，不含悬空）。 */
  readonly unreadableDetailCount: number;
}

// ─────────────────────────────────────────────────────────────────────────────
// 小工具（全部只读）
// ─────────────────────────────────────────────────────────────────────────────

/** 强度（比例）：`hitCount ÷ seenCount`；`seenCount===0` ⇒ 计入 `0`（§五 只定义了这个比例，无别口径）。 */
function strengthOf(point: MemoryPoint): number {
  const strength = pointStrength(point);
  return strength === null ? 0 : strength;
}

/**
 * 点绑定的句 id（`MemoryBinding` 只有两支；本件只走 `{detailId}` 那支＝"它绑着的细节"）。
 *
 * P2 订正（H13）：上层的整句层／概念层点按层约束只许绑 `{pointId}`（`assertLayerBindings` 的「不跨级」），
 * 若这里只认 `{detailId}`，上层点就会「点亮了却一条句子都拉不出来」（涌现恒空）。故 `{pointId}` 那支
 * **递归下钻**到成员点绑的句（只往下，深度上限＝三层−1＝2，越界即停，不是阈值；`Store` 是有限的 DAG）。
 * 结果顺序＝绑定序、去重；上层点因此仍有「它带什么」那一份原文。
 */
function boundDetailIdsOf(
  point: MemoryPoint,
  pointById: ReadonlyMap<string, MemoryPoint>,
  depth: number = 0,
): readonly string[] {
  const ids: string[] = [];
  for (const binding of point.bindings) {
    if ('detailId' in binding) {
      if (!ids.includes(binding.detailId)) ids.push(binding.detailId);
      continue;
    }
    if (depth >= LAYER_LEVELS.length - 1) continue;
    const member = pointById.get(binding.pointId);
    if (member === undefined) continue; // 悬空引用：不猜，交给核验方（`assertLayerBindings` 管这一条）
    for (const detailId of boundDetailIdsOf(member, pointById, depth + 1)) {
      if (!ids.includes(detailId)) ids.push(detailId);
    }
  }
  return ids;
}

// ─────────────────────────────────────────────────────────────────────────────
// E4：一条细节的读出视图（意群三态 → 整句；读不出不列、半烂带 ▓）
// ─────────────────────────────────────────────────────────────────────────────

/**
 * **一条细节的读出视图**（本件唯一的过滤判据；纯函数，入参一个字段都不改）。
 *
 * - 每个意群：可读度问 E1 的台账（`readabilityOfSense`），三态与 `▓` 文本问 E2（`erodeByReadable`）；
 * - 意群以外的字**原样保留**（不改写、不重排、不补字）；
 * - **列不列**（H4-D：**以字为准**）：`senseGroups` 非空时，**至少一个意群还有一个可读字** ⇒ 列；
 *   每一个意群都**已无可读字**（全 `▓`／空白）⇒ **不列**（§8.5 规矩 3「读不出就不列」）。
 *   判据是 `read-state.ts` 的 `hasReadableChar`，**不是**比例、**不是**可读度阈值；
 *   同时与 E2 的三态**互校**（不一致即抛，不静默——那是两处判据又不同源的信号）。
 *   `senseGroups` 为空 ⇒ **无从计量**：`measured=false`、**原样列出**（不发明可读度）。
 *
 * 不变量（坏了就抛，不静默）：意群必须属于这句、偏移在句内、`text.slice(start,end)` 逐字＝意群原文、
 * 彼此不重叠。
 */
export function detailViewOf(
  detail: Detail,
  groups: readonly SenseGroup[],
  ledger: ReadabilityLedger,
  mErosion?: RecallMErosion,
): RecallDetailView {
  // 〔H91·fw〕`m` 支路（默认关）：只换「怎么出文本」，三态／列不列／台账 `f` 一行不动。
  // 判据唯一份在新件里（不在这里复制一份侵蚀算式）。
  if (mErosion !== undefined) {
    return detailMViewOf({
      detail,
      senseGroups: groups,
      params: mErosion.params,
      elapsedSeconds: mErosion.elapsedSecondsOf(detail.id),
      order: mErosion.orderOf(detail, groups),
      emotionStrength: mErosion.emotionStrengthOf(detail.id),
      covered: mErosion.coveredOf(detail.id),
    });
  }
  assertReadabilityLedger(ledger);
  const ordered = [...groups].sort((a, b) => a.start - b.start || a.end - b.end);
  const views: RecallSenseView[] = [];
  let cursor = 0;
  let out = '';
  for (const group of ordered) {
    if (group.sentenceId !== detail.id) {
      fail(`意群不属于这条细节：${JSON.stringify(group.sentenceId)} ≠ ${JSON.stringify(detail.id)}`);
    }
    if (group.start < cursor) fail(`意群重叠或乱序（start=${group.start} < 上一段末尾 ${cursor}）：${JSON.stringify(detail.id)}`);
    if (group.end > detail.text.length) {
      fail(`意群越界（end=${group.end} > 句长 ${detail.text.length}）：${JSON.stringify(detail.id)}`);
    }
    const slice = detail.text.slice(group.start, group.end);
    if (slice !== group.text) fail(`意群原文与句原文不符（原文不得改写）：${JSON.stringify(group.text)} ≠ ${JSON.stringify(slice)}`);
    const readable = readabilityOfSense(ledger, { sentenceId: group.sentenceId, start: group.start });
    const eroded = erodeByReadable(slice, readable);
    // H4-D：过滤判据与三态**互校**——两者同一实现（`read-state.ts`），不一致即抛（防止三处再分家）
    const byChars = readStateOfText(eroded.text);
    if (eroded.state !== byChars) {
      fail(`意群 ${group.sentenceId}@${group.start} 三态与字不符（E2 ${eroded.state} ≠ 按字 ${byChars}）：${JSON.stringify(eroded.text)}`);
    }
    out += detail.text.slice(cursor, group.start);
    out += eroded.text;
    cursor = group.end;
    views.push(
      Object.freeze({
        sentenceId: group.sentenceId,
        start: group.start,
        end: group.end,
        readable,
        erosionRatio: erosionRatioOf(readable),
        state: eroded.state,
        text: eroded.text,
        replacedCount: eroded.replacedCount,
        replaceableCount: eroded.replaceableCount,
      }),
    );
  }
  out += detail.text.slice(cursor);

  const measured = views.length > 0;
  // H4-D：计数与列不列都**以字为准**（还有一个可读字就算一条「读得出」；全 ▓／空白才算读不出）
  const unreadableSenseCount = views.filter((view) => !hasReadableChar(view.text)).length;
  const readableSenseCount = views.length - unreadableSenseCount;
  return Object.freeze({
    detailId: detail.id,
    listed: measured ? readableSenseCount > 0 : true,
    measured,
    text: out,
    senseGroups: Object.freeze(views),
    readableSenseCount,
    unreadableSenseCount,
  });
}

/** 窗口排序（§五「先看最近有没有亮过（序），再看强度」；并列再按 id 码位，保证全序可复现）。 */
function compareByRecencyThenStrength(a: MemoryPoint, b: MemoryPoint): number {
  const aLit = a.lastLitAt;
  const bLit = b.lastLitAt;
  if (aLit !== bLit) {
    if (aLit === null) return 1; // 从未点亮排后（序：最近亮过的在前）
    if (bLit === null) return -1;
    return bLit - aLit; // 最近的在前
  }
  const sa = strengthOf(a);
  const sb = strengthOf(b);
  if (sa !== sb) return sb - sa; // 强度高的在前
  return codeSort(a.id, b.id);
}

/** 条目排序（份额降序；并列 → 最近点亮 → id）。份额＝强度占比，故强度序与份额序同向。 */
function compareByShare(a: RecallEntry, b: RecallEntry): number {
  if (a.share !== b.share) return b.share - a.share;
  const aLit = a.lastLitAt;
  const bLit = b.lastLitAt;
  if (aLit !== bLit) {
    if (aLit === null) return 1;
    if (bLit === null) return -1;
    return bLit - aLit;
  }
  return codeSort(a.pointId, b.pointId);
}

function assertRequest(request: RecallRequest): void {
  if (typeof request !== 'object' || request === null) fail('RecallRequest 须为对象');
  if (typeof request.clue !== 'string') fail(`线索须为字符串：${JSON.stringify(request.clue)}`);
  if (request.clue.length === 0) fail('线索不得为空串（空线索会碰到一切触点，等于无限注意力）');
  if (typeof request.arousal !== 'number' || !Number.isFinite(request.arousal)) {
    fail(`唤醒度须为有限数（0–1 比例，无默认值）：${JSON.stringify(request.arousal)}`);
  }
  if (request.arousal < 0 || request.arousal > 1) fail(`唤醒度须在 0–1（比例）：${request.arousal}`);
  // E4：可读度台账**必填**（不传就抛；「没有台账」不等于「全都读得出」）
  if (request.readability === undefined) {
    fail('RecallRequest.readability 必填（E4：读出按可读度过滤；无默认台账）');
  }
  assertReadabilityLedger(request.readability);
  // 〔H91·fw〕`m` 支路一旦注入就必须是**能算的那一份**：曲线参数缺项即抛（点名登记 id）、
  // 龄期与丢序必须是函数（本件不读时钟、不自造意群重要度）。
  if (request.mErosion !== undefined) {
    const path = request.mErosion;
    if (typeof path !== 'object' || path === null) fail(`mErosion 须为对象：${JSON.stringify(path)}`);
    if (typeof path.elapsedSecondsOf !== 'function') fail('mErosion.elapsedSecondsOf 须为函数（龄期由调用方给，本件不读时钟）');
    if (typeof path.orderOf !== 'function') fail('mErosion.orderOf 须为函数（意群丢序全仓无来源，只能注入）');
    requireRetentionParams(path.params); // 缺哪项点名哪项（`RETENTION_PARAM_PENDING` 四个 id）
  }
  // C1：层的匹配序（可选）必须是三层的**排列**——不许借它「只查某层」冒充命中，也不许增删层。
  if (request.levelOrder !== undefined) {
    const order = request.levelOrder;
    if (!Array.isArray(order)) fail(`levelOrder 须为数组：${JSON.stringify(order)}`);
    if (order.length !== LAYER_LEVELS.length) {
      fail(`levelOrder 须恰含三层（${LAYER_LEVELS.join('/')}）：${JSON.stringify(order)}`);
    }
    const seen = new Set<string>();
    for (const level of order) {
      if (!(LAYER_LEVELS as readonly string[]).includes(level)) {
        fail(`levelOrder 里的层名须为 ${LAYER_LEVELS.join('/')}：${JSON.stringify(level)}`);
      }
      if (seen.has(level)) fail(`levelOrder 含重复层：${JSON.stringify(level)}`);
      seen.add(level);
    }
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// §8.5 文本（纯文本、两段中的常态段；本批不接日记段）
// ─────────────────────────────────────────────────────────────────────────────

/**
 * 按 §8.5 把一次结果渲染成**纯文本**：
 *
 * ```
 * 记忆中涌现出：
 * - ……
 * （▓＝记不清了；▩＝涂掉了，读不出）
 * ```
 *
 * 规矩：分条、**不标层级**、顺序＝份额顺序（交集内容在最前）、**不给数字**、除乱码图例外**不给任何解释**。
 * **无条目**时只给标题与图例（§8.5 未规定空段写法 ⇒ 不发明"什么都没想起来"之类的解释句）。
 * 同一结果两次渲染**逐字相同**（无时间、无随机、无 locale 依赖）。
 */
export function renderRecallText(result: RecallResult): string {
  if (typeof result !== 'object' || result === null) fail('renderRecallText 须接收 RecallResult');
  if (!Array.isArray(result.items)) fail('RecallResult.items 须为数组');
  const lines: string[] = [RECALL_HEADER];
  for (const item of result.items) {
    if (typeof item !== 'string' || item.length === 0) fail(`条目须为非空串：${JSON.stringify(item)}`);
    lines.push(`- ${item}`);
  }
  lines.push(RECALL_LEGEND);
  return lines.join('\n');
}

// ─────────────────────────────────────────────────────────────────────────────
// 主流程
// ─────────────────────────────────────────────────────────────────────────────

/**
 * **一次联想**：线索 → 点亮 → 一到两跳扩散 → 注意力窗口收口 → 交叉确认 → §8.5 条目与文本。
 *
 * 只读：不改 `Store`、不改任何点字段（强化写回归 T2）；返回全新冻结对象。
 * 判据序＝`RECALL_ORDER`；扩散上限＝`MAX_DIFFUSE_HOPS`；窗口容量＝`⌈n·(1−唤醒)⌉`（比例＋计数）。
 */
export function recall(store: Store, request: RecallRequest): RecallResult {
  assertStore(store);
  assertRequest(request);

  const pointById = new Map<string, MemoryPoint>();
  for (const point of store.points) pointById.set(point.id, point);
  const detailById = new Map<string, Detail>();
  for (const detail of store.details) detailById.set(detail.id, detail);

  // 细节 → 绑着它的点（二部图的另一半；"共用细节即桥"，§六 不存点与点的边）
  const pointsByDetail = new Map<string, string[]>();
  for (const point of store.points) {
    for (const detailId of boundDetailIdsOf(point, pointById)) {
      const list = pointsByDetail.get(detailId);
      if (list === undefined) pointsByDetail.set(detailId, [point.id]);
      else if (!list.includes(point.id)) list.push(point.id);
    }
  }

  // ① 点亮：线索 → 触点字面匹配（T3；**按层逐层跑**，概念→整句→意群）
  const levelOrder: readonly MemoryLevel[] = request.levelOrder === undefined ? RECALL_LAYER_ORDER : request.levelOrder;
  const pointsByLevel = new Map<MemoryLevel, MemoryPoint[]>();
  for (const point of store.points) {
    const list = pointsByLevel.get(point.level);
    if (list === undefined) pointsByLevel.set(point.level, [point]);
    else list.push(point);
  }

  const hopOf = new Map<string, number>();

  /** 窗口容量（比例＋计数；**算式唯一一份在 `numeric/bandwidth.ts`**：`⌈n·c⌉`，下限 1、上限 n；
   *  `c` ＝ 带宽系数（`1 − 唤醒`）⇒ 这里只调那两件，不再本地写一遍算式（A-19 判据①）。 */
  const slotsOf = (n: number): number => budgetOf(n, bandwidthCoefficientOf(request.arousal));

  const layerReadings: RecallLayerReading[] = [];
  const levelsProbed: MemoryLevel[] = [];
  let shortCircuitLevel: MemoryLevel | null = null;
  for (const level of levelOrder) {
    levelsProbed.push(level);
    // 层内细节仍按 T3 字面包含：只把**本层**的点交给 matchTouchpoints（跨层不互相比对）
    const levelMatch = matchTouchpoints(request.clue, pointsByLevel.get(level) ?? []);
    const hitPointIds: string[] = [];
    for (const pointId of levelMatch.pointIds) {
      if (!pointById.has(pointId)) continue; // T3 只认触点源，防御性跳过（不应发生）
      if (hopOf.has(pointId)) continue;
      hopOf.set(pointId, 0);
      hitPointIds.push(pointId);
    }
    const candidateCount = hopOf.size;
    const windowSlots = slotsOf(candidateCount);
    const windowFilled = candidateCount > 0 && windowSlots >= candidateCount;
    layerReadings.push(
      Object.freeze({
        level,
        hitPointIds: Object.freeze(hitPointIds),
        candidateCount,
        windowSlots,
        windowFilled,
      }),
    );
    // ② 上层命中即可用：窗口已填到不能再放 ⇒ 不再往下层查（只停层的探查，不停扩散）
    if (windowFilled) {
      // 已在最后一层 ⇒ 没有「往下层」可停，如实记 `shortCircuited=false`（读数里 windowFilled 仍为 true）
      if (layerReadings.length < levelOrder.length) shortCircuitLevel = level;
      break;
    }
  }

  /** 当前候选（全部点亮的点，按窗口比较器排序）。 */
  const candidatesSorted = (): readonly MemoryPoint[] =>
    [...hopOf.keys()]
      .map((id) => pointById.get(id) as MemoryPoint)
      .sort(compareByRecencyThenStrength);

  /** 窗口内的点 id（前 `slots` 个）。 */
  const admittedIds = (): readonly string[] => candidatesSorted().slice(0, slotsOf(hopOf.size)).map((p) => p.id);


  // ② 扩散：只走 1–2 跳；每到一跳就用窗口收口判「还要不要往下跳」
  let hopsRun = 0;
  let closedByWindow = false;
  for (let hop = 1; hop <= MAX_DIFFUSE_HOPS; hop += 1) {
    const admittedBefore = new Set(admittedIds());
    const introduced: string[] = [];
    for (const [pointId, litAt] of hopOf) {
      if (litAt !== hop - 1) continue;
      const point = pointById.get(pointId) as MemoryPoint;
      for (const detailId of boundDetailIdsOf(point, pointById)) {
        for (const otherId of pointsByDetail.get(detailId) ?? []) {
          if (hopOf.has(otherId)) continue;
          if (introduced.includes(otherId)) continue;
          introduced.push(otherId);
        }
      }
    }
    if (introduced.length === 0) break;
    for (const otherId of introduced) hopOf.set(otherId, hop);
    hopsRun = hop;
    // ③ 窗口收口：新一跳的候选**一个都进不了窗口** ⇒ 停（"铺满即停"）
    const admittedAfter = new Set(admittedIds());
    const entered = [...admittedAfter].some((id) => !admittedBefore.has(id));
    if (!entered) {
      // 本跳的点**一个都进不了窗口** ⇒ 收口即停；这些点仍留在候选里，如实记为 `dropped`（不是删除、不是静默）
      closedByWindow = true;
      break;
    }
  }

  // ③ 窗口定稿
  const ordered = candidatesSorted();
  const windowSlots = slotsOf(ordered.length);
  const admitted = ordered.slice(0, windowSlots);
  const droppedPoints = ordered.slice(windowSlots);

  // ④ E4：细节读出视图（按可读度过滤；同一句只算一次；不改 Store、不改意群）
  const groupsBySentence = new Map<string, SenseGroup[]>();
  for (const group of store.senseGroups) {
    const list = groupsBySentence.get(group.sentenceId);
    if (list === undefined) groupsBySentence.set(group.sentenceId, [group]);
    else list.push(group);
  }
  const viewCache = new Map<string, RecallDetailView>();
  const viewOf = (detailId: string): RecallDetailView | undefined => {
    const cached = viewCache.get(detailId);
    if (cached !== undefined) return cached;
    const detail = detailById.get(detailId);
    if (detail === undefined) return undefined;
    const view = detailViewOf(detail, groupsBySentence.get(detailId) ?? [], request.readability, request.mErosion);
    viewCache.set(detailId, view);
    return view;
  };
  /** 窗口内各点绑定的细节视图（按点序、按绑定序；同一句只算一次）——只作读数，不参与判据。 */
  const admittedDetailViews: RecallDetailView[] = [];
  {
    const seenDetail = new Set<string>();
    for (const point of admitted) {
      for (const detailId of boundDetailIdsOf(point, pointById)) {
        if (seenDetail.has(detailId)) continue;
        const view = viewOf(detailId);
        if (view === undefined) continue;
        seenDetail.add(detailId);
        admittedDetailViews.push(view);
      }
    }
  }

  // ④ 份额＝强度占比（Σ＝1）；强度全 0 ⇒ 按点数均分（比例，不是魔数）
  const strengths = admitted.map((point) => strengthOf(point));
  const strengthSum = strengths.reduce((sum, value) => sum + value, 0);
  const shareOf = (index: number): number =>
    strengthSum === 0 ? 1 / admitted.length : (strengths[index] as number) / strengthSum;

  const lit: RecallEntry[] = admitted.map((point, index) => {
    const boundDetailIds = boundDetailIdsOf(point, pointById);
    const detailTexts: string[] = [];
    const detailViews: RecallDetailView[] = [];
    for (const detailId of boundDetailIds) {
      const view = viewOf(detailId);
      if (view === undefined) continue; // 悬空绑定＝读不出 ⇒ 不列（记账在不在这条上，见下 omitted）
      detailViews.push(view);
      if (view.listed) detailTexts.push(view.text);
    }
    return Object.freeze({
      pointId: point.id,
      pointText: point.text,
      level: point.level,
      strength: strengths[index] as number,
      share: shareOf(index),
      hop: hopOf.get(point.id) ?? 0,
      lastLitAt: point.lastLitAt,
      boundDetailIds: Object.freeze(boundDetailIds),
      detailTexts: Object.freeze(detailTexts),
      detailViews: Object.freeze(detailViews),
    });
  });
  lit.sort(compareByShare);

  // ⑤ 交叉确认：窗口内 ≥2 点共同绑定的细节＝交集；支撑度＝参与点数×各自强度之和
  const participantsByDetail = new Map<string, RecallEntry[]>();
  for (const entry of lit) {
    for (const detailId of entry.boundDetailIds) {
      const list = participantsByDetail.get(detailId);
      if (list === undefined) participantsByDetail.set(detailId, [entry]);
      else list.push(entry);
    }
  }
  const sharedDetailIds = [...participantsByDetail.keys()]
    .filter((detailId) => (participantsByDetail.get(detailId) as RecallEntry[]).length >= 2)
    .sort(codeSort);

  const intersections: RecallIntersection[] = [];
  if (sharedDetailIds.length > 0) {
    // 交集＝"这些点共同绑着的那块内容"：以**参与点集**为键归并（同一批点共享的细节算一条）
    const groupsByKey = new Map<string, { entries: RecallEntry[]; detailIds: string[] }>();
    for (const detailId of sharedDetailIds) {
      const entries = (participantsByDetail.get(detailId) as RecallEntry[]).slice().sort(compareByShare);
      const key = entries.map((entry) => entry.pointId).join('\u0000');
      const group = groupsByKey.get(key);
      if (group === undefined) groupsByKey.set(key, { entries, detailIds: [detailId] });
      else group.detailIds.push(detailId);
    }
    for (const group of groupsByKey.values()) {
      const strengthsOfGroup = group.entries.map((entry) => entry.strength);
      const sum = strengthsOfGroup.reduce((total, value) => total + value, 0);
      const detailTexts: string[] = [];
      // E4：交集里的句子**同样按可读度过滤**（读不出的不列、半烂用 ▓ 文本）
      for (const detailId of group.detailIds) {
        const view = viewOf(detailId);
        if (view === undefined || !view.listed) continue;
        detailTexts.push(view.text);
      }
      intersections.push(
        Object.freeze({
          detailIds: Object.freeze([...group.detailIds]),
          detailTexts: Object.freeze(detailTexts),
          pointIds: Object.freeze(group.entries.map((entry) => entry.pointId)),
          support: group.entries.length * sum,
        }),
      );
    }
    intersections.sort((a, b) => {
      if (a.support !== b.support) return b.support - a.support;
      return codeSort(a.detailIds[0] ?? '', b.detailIds[0] ?? '');
    });
  }

  // ⑥ §8.5 条目：交集内容**排最前**（支撑度降序），其余按份额序、按绑定序；重复内容只列一次
  const emitted = new Set<string>();
  const items: string[] = [];
  const pushItem = (text: string): void => {
    if (text.length === 0) return;
    if (emitted.has(text)) return;
    emitted.add(text);
    items.push(text);
  };
  for (const intersection of intersections) for (const text of intersection.detailTexts) pushItem(text);
  for (const entry of lit) for (const text of entry.detailTexts) pushItem(text);

  // E4：没列出来的绑定**逐条记账**（悬空／整句读不出），不静默丢
  const omitted: RecallOmission[] = [];
  const seenOmission = new Set<string>();
  const omitKey = (pointId: string, detailId: string): string => `${pointId}\u0000${detailId}`;
  for (const entry of lit) {
    for (const detailId of entry.boundDetailIds) {
      const view = viewOf(detailId);
      const reason: RecallOmissionReason | null = view === undefined ? 'dangling' : view.listed ? null : 'unreadable';
      if (reason === null) continue;
      const key = omitKey(entry.pointId, detailId);
      if (seenOmission.has(key)) continue;
      seenOmission.add(key);
      omitted.push(Object.freeze({ pointId: entry.pointId, detailId, reason }));
    }
  }

  const result: RecallResult = Object.freeze({
    clue: request.clue,
    arousal: request.arousal,
    levelOrder: Object.freeze([...levelOrder]),
    levelsProbed: Object.freeze([...levelsProbed]),
    layerReadings: Object.freeze([...layerReadings]),
    shortCircuited: shortCircuitLevel !== null,
    shortCircuitLevel,
    lit: Object.freeze(lit),
    dropped: Object.freeze(
      droppedPoints.map((point) =>
        Object.freeze({ pointId: point.id, hop: hopOf.get(point.id) ?? 0, reason: 'window-full' as const }),
      ),
    ),
    intersections: Object.freeze(intersections),
    items: Object.freeze(items),
    text: '',
    hopsRun,
    windowSlots,
    candidateCount: ordered.length,
    strengthSum,
    closedByWindow,
    omitted: Object.freeze(omitted),
    listedDetailCount: admittedDetailViews.filter((view) => view.listed).length,
    unreadableDetailCount: admittedDetailViews.filter((view) => view.measured && !view.listed).length,
  });
  return Object.freeze({ ...result, text: renderRecallText(result) });
}

// ─────────────────────────────────────────────────────────────────────────────
// 断言（导出给核验方**独立**跑；本件不自证结论）
// ─────────────────────────────────────────────────────────────────────────────

/**
 * 断言一个值是**合法的联想结果**：份额之和＝1、份额与强度占比一致、窗口内按份额序、
 * 被点亮集合＝窗口内集合（互不重叠）、文本逐字等于按 §8.5 重渲染的结果。
 *
 * 负控制思路：把任一 `share` 改大／把 `lit` 打乱顺序／把 `text` 里的图例删掉 ⇒ 必抛。
 */
export function assertRecallResult(value: unknown): asserts value is RecallResult {
  if (typeof value !== 'object' || value === null) fail(`联想结果不是对象：${JSON.stringify(value)}`);
  const result = value as Partial<RecallResult>;
  if (typeof result.clue !== 'string' || result.clue.length === 0) fail('联想结果.clue 非法');
  if (typeof result.arousal !== 'number' || result.arousal < 0 || result.arousal > 1) {
    fail(`联想结果.arousal 须在 0–1：${JSON.stringify(result.arousal)}`);
  }
  if (!Array.isArray(result.lit)) fail('联想结果.lit 须为数组');
  if (!Array.isArray(result.dropped)) fail('联想结果.dropped 须为数组');
  if (!Array.isArray(result.intersections)) fail('联想结果.intersections 须为数组');
  if (!Array.isArray(result.items)) fail('联想结果.items 须为数组');

  const lit = result.lit as readonly RecallEntry[];
  const seen = new Set<string>();
  let shareSum = 0;
  for (let i = 0; i < lit.length; i += 1) {
    const entry = lit[i] as RecallEntry;
    if (seen.has(entry.pointId)) fail(`lit 含重复点：${entry.pointId}`);
    seen.add(entry.pointId);
    if (!(entry.strength >= 0 && entry.strength <= 1)) fail(`lit[${i}].strength 须在 0–1：${entry.strength}`);
    if (!(entry.share >= 0)) fail(`lit[${i}].share 须非负：${entry.share}`);
    shareSum += entry.share;
    if (i > 0 && compareByShare(lit[i - 1] as RecallEntry, entry) > 0) {
      fail(`lit[${i}] 违反份额序（应 份额↓ → 最近点亮↓ → id↑）`);
    }
  }
  // 份额之和＝1：只允许双精度舍入误差（不是产品阈值）。
  // 例外且唯一：**一个点都没被点亮** ⇒ 没有注意力可分配，Σ份额＝0（不发明"空份额"的分布）。
  if (lit.length === 0) {
    if (shareSum !== 0) fail(`无被点亮的点时份额之和须为 0：${shareSum}`);
  } else if (Math.abs(shareSum - 1) > 1e-9) {
    fail(`份额之和须为 1：${shareSum}`);
  }
  const droppedIds = new Set((result.dropped as readonly RecallDropped[]).map((item) => item.pointId));
  for (const entry of lit) if (droppedIds.has(entry.pointId)) fail(`点 ${entry.pointId} 同时在 lit 与 dropped 里`);
  if (result.windowSlots !== lit.length) fail(`windowSlots 与 lit 条数不符：${result.windowSlots} ≠ ${lit.length}`);
  for (const intersection of result.intersections as readonly RecallIntersection[]) {
    if (intersection.pointIds.length < 2) fail(`交叉确认须 ≥2 个参与点：${intersection.pointIds.length}`);
    for (const pointId of intersection.pointIds) {
      if (!seen.has(pointId)) fail(`交叉确认引用了窗口外的点：${pointId}`);
    }
  }

  // C1：层的匹配序与短路的**结构判据**（读数自洽 ⇒ 外部仪器可直接对账）
  const levelOrder = result.levelOrder as readonly MemoryLevel[] | undefined;
  const levelsProbed = result.levelsProbed as readonly MemoryLevel[] | undefined;
  const layerReadings = result.layerReadings as readonly RecallLayerReading[] | undefined;
  if (!Array.isArray(levelOrder)) fail('联想结果.levelOrder 须为数组');
  if (!Array.isArray(levelsProbed)) fail('联想结果.levelsProbed 须为数组');
  if (!Array.isArray(layerReadings)) fail('联想结果.layerReadings 须为数组');
  {
    const orderSeen = new Set<string>();
    for (const level of levelOrder) {
      if (!(LAYER_LEVELS as readonly string[]).includes(level)) {
        fail(`联想结果.levelOrder 含非法层名：${JSON.stringify(level)}`);
      }
      if (orderSeen.has(level)) fail(`联想结果.levelOrder 含重复层：${JSON.stringify(level)}`);
      orderSeen.add(level);
    }
    if (levelOrder.length !== LAYER_LEVELS.length) {
      fail(`联想结果.levelOrder 须恰含三层：${JSON.stringify(levelOrder)}`);
    }
    // 真查过的层＝序的**前缀**（短路只许截尾，不许跳着查）
    if (levelsProbed.length > levelOrder.length) fail('levelsProbed 比 levelOrder 长');
    for (let i = 0; i < levelsProbed.length; i += 1) {
      if (levelsProbed[i] !== levelOrder[i]) {
        fail(`levelsProbed 不是 levelOrder 的前缀：${JSON.stringify(levelsProbed)} vs ${JSON.stringify(levelOrder)}`);
      }
    }
    if (layerReadings.length !== levelsProbed.length) {
      fail(`layerReadings 条数须等于 levelsProbed：${layerReadings.length} ≠ ${levelsProbed.length}`);
    }
    const hitSeen = new Set<string>();
    let previousCount = 0;
    for (let i = 0; i < layerReadings.length; i += 1) {
      const reading = layerReadings[i] as RecallLayerReading;
      if (reading.level !== levelsProbed[i]) {
        fail(`layerReadings[${i}].level 与 levelsProbed 不同序：${reading.level} vs ${levelsProbed[i]}`);
      }
      if (!Array.isArray(reading.hitPointIds)) fail(`layerReadings[${i}].hitPointIds 须为数组`);
      for (const pointId of reading.hitPointIds) {
        if (hitSeen.has(pointId)) fail(`同一线索命中的点跨层重复计数：${pointId}`);
        hitSeen.add(pointId);
      }
      // 本层只**新增**命中点 ⇒ 候选数单调、且增量＝本层命中数
      if (reading.candidateCount !== previousCount + reading.hitPointIds.length) {
        fail(
          `layerReadings[${i}]（${reading.level}）候选数增量与命中数不符：`
            + `${reading.candidateCount} ≠ ${previousCount}+${reading.hitPointIds.length}`,
        );
      }
      const wantSlots =
        reading.candidateCount <= 0
          ? 0
          : Math.min(reading.candidateCount, Math.max(1, Math.ceil(reading.candidateCount * (1 - result.arousal))));
      if (reading.windowSlots !== wantSlots) {
        fail(`layerReadings[${i}].windowSlots 与 ⌈n·(1−唤醒)⌉ 不符：${reading.windowSlots} ≠ ${wantSlots}`);
      }
      const wantFilled = reading.candidateCount > 0 && reading.windowSlots >= reading.candidateCount;
      if (reading.windowFilled !== wantFilled) {
        fail(`layerReadings[${i}].windowFilled 与读数不符：${reading.windowFilled} ≠ ${wantFilled}`);
      }
      previousCount = reading.candidateCount;
    }
    const shortCircuitLevel = result.shortCircuitLevel as MemoryLevel | null | undefined;
    if (shortCircuitLevel === undefined) fail('联想结果.shortCircuitLevel 缺省（未短路须为 null）');
    if (result.shortCircuited !== (shortCircuitLevel !== null)) {
      fail('shortCircuited 与 shortCircuitLevel 不一致');
    }
    if (shortCircuitLevel !== null) {
      if (levelsProbed[levelsProbed.length - 1] !== shortCircuitLevel) {
        fail(`shortCircuitLevel 不是最后查过的那层：${shortCircuitLevel}`);
      }
      const last = layerReadings[layerReadings.length - 1] as RecallLayerReading | undefined;
      if (last === undefined || last.windowFilled !== true) fail('短路层的读数未标 windowFilled');
      if (levelsProbed.length >= levelOrder.length) fail('标了短路却把每一层都查过了（短路没有生效）');
    } else {
      if (levelsProbed.length !== levelOrder.length) fail('未短路却漏查了某层');
      // 最后一层填满 ⇒ 没有「往下层」可停（不算短路）；其余层填满即应短路
      for (let i = 0; i < layerReadings.length; i += 1) {
        const reading = layerReadings[i] as RecallLayerReading;
        if (reading.windowFilled && i !== layerReadings.length - 1) {
          fail(`未短路，但 ${reading.level} 的窗口已填满（应已短路）`);
        }
      }
    }
    // hop=0 的点必须**恰好**来自这些层的命中；命中过的点必须落在窗口内或 dropped 里
    const hopZeroIds = new Set<string>();
    for (const entry of lit) if (entry.hop === 0) hopZeroIds.add(entry.pointId);
    for (const item of result.dropped as readonly RecallDropped[]) if (item.hop === 0) hopZeroIds.add(item.pointId);
    for (const pointId of hopZeroIds) {
      if (!hitSeen.has(pointId)) fail(`hop=0 的点 ${pointId} 不在任何一层的命中里`);
    }
    for (const pointId of hitSeen) {
      if (!hopZeroIds.has(pointId)) fail(`层命中点 ${pointId} 既不在窗口内也不在 dropped 里`);
    }
    const finalCandidateCount = result.candidateCount;
    if (typeof finalCandidateCount !== 'number') fail('联想结果.candidateCount 须为数字');
    if (previousCount > finalCandidateCount) fail('各层候选数之和超过最终候选数（扩散只增不减）');
  }

  // E4：读出过滤的结构判据（**读不出的不列**；半烂/读不出的文本逐条对得上）
  const listedTexts = new Set<string>();
  const unlistedTexts = new Set<string>();
  const detailsListed = new Map<string, boolean>();
  const detailsMeasured = new Map<string, boolean>();
  for (const entry of lit) {
    const views = entry.detailViews as readonly RecallDetailView[];
    for (const view of views) {
      if (!entry.boundDetailIds.includes(view.detailId)) {
        fail(`lit[${entry.pointId}].detailViews 含未绑定的细节：${view.detailId}`);
      }
      const wantListed = view.measured ? view.readableSenseCount > 0 : true;
      if (view.listed !== wantListed) {
        fail(`细节 ${view.detailId} 的 listed=${view.listed} 与读数不符（应 ${wantListed}；measured=${view.measured} readable=${view.readableSenseCount}）`);
      }
      if (view.senseGroups.length !== view.readableSenseCount + view.unreadableSenseCount) {
        fail(`细节 ${view.detailId} 的意群计数不自洽：${view.senseGroups.length} ≠ ${view.readableSenseCount}+${view.unreadableSenseCount}`);
      }
      for (const sense of view.senseGroups) {
        // H4-D：三态**与字互校**（「读不出」⇔ 文本里一个可读字都没有；不再用「替换数＝可替换字数」当定义）
        const byChars = readStateOfText(sense.text);
        if (sense.state !== byChars) {
          fail(`意群 ${sense.sentenceId}@${sense.start} 的三态与字不符（按字应 ${byChars}，实为 ${sense.state}）：${JSON.stringify(sense.text)}`);
        }
        if (sense.state === 'unreadable' && hasReadableChar(sense.text)) {
          fail(`意群 ${sense.sentenceId}@${sense.start} 判读不出但仍有可读字：${JSON.stringify(sense.text)}`);
        }
        if (sense.state !== 'unreadable' && !hasReadableChar(sense.text)) {
          fail(`意群 ${sense.sentenceId}@${sense.start} 判「${sense.state}」但一个可读字都没有：${JSON.stringify(sense.text)}`);
        }
        if (sense.state === 'readable' && sense.replacedCount !== 0) {
          fail(`意群 ${sense.sentenceId}@${sense.start} 判可读但被换了 ${sense.replacedCount} 个字`);
        }
        if (!(sense.readable >= 0 && sense.readable <= 1)) fail(`意群可读度须在 0–1：${sense.readable}`);
      }
      if (view.listed) listedTexts.add(view.text);
      else unlistedTexts.add(view.text);
      detailsListed.set(view.detailId, view.listed);
      detailsMeasured.set(view.detailId, view.measured);
    }
    const want = views.filter((view) => view.listed).map((view) => view.text).join('\u0000');
    if (entry.detailTexts.join('\u0000') !== want) {
      fail(`lit[${entry.pointId}].detailTexts 与「列出来的句子」不逐条相等`);
    }
  }
  for (const item of result.items as readonly string[]) {
    if (unlistedTexts.has(item) && !listedTexts.has(item)) fail(`读不出的句子被列进条目：${JSON.stringify(item)}`);
    if (!listedTexts.has(item)) fail(`条目不是任何「列出来的句子」的文本：${JSON.stringify(item)}`);
  }
  const omissionKeys = new Map<string, RecallOmissionReason>();
  for (const omission of result.omitted as readonly RecallOmission[]) {
    if (!seen.has(omission.pointId)) fail(`omitted 引用了窗口外的点：${omission.pointId}`);
    if (!(RECALL_OMISSION_REASONS as readonly string[]).includes(omission.reason)) {
      fail(`omitted.reason 须为 ${RECALL_OMISSION_REASONS.join('/')}：${JSON.stringify(omission.reason)}`);
    }
    const key = `${omission.pointId}\u0000${omission.detailId}`;
    if (omissionKeys.has(key)) fail(`omitted 含重复记账：${JSON.stringify(key)}`);
    omissionKeys.set(key, omission.reason);
    if (omission.reason === 'unreadable' && detailsListed.get(omission.detailId) === true) {
      fail(`细节 ${omission.detailId} 记作读不出却又被列出来了`);
    }
  }
  // 每个绑定都必须**恰好**落在「列出来了」或「记账没列」之一（不静默丢，也不重复记）
  for (const entry of lit) {
    const viewById = new Map((entry.detailViews as readonly RecallDetailView[]).map((view) => [view.detailId, view]));
    for (const detailId of entry.boundDetailIds) {
      const key = `${entry.pointId}\u0000${detailId}`;
      const view = viewById.get(detailId);
      const recorded = omissionKeys.get(key);
      if (view === undefined) {
        if (recorded !== 'dangling') fail(`悬空绑定未记账（或原因不对）：${key}`);
      } else if (view.listed) {
        if (recorded !== undefined) fail(`列出来的句子又被记成没列：${key}`);
      } else if (recorded !== 'unreadable') {
        fail(`读不出的句子未记账（或原因不对）：${key}`);
      }
    }
  }
  let listedCount = 0;
  let unreadableCount = 0;
  for (const [detailId, listed] of detailsListed) {
    if (listed) listedCount += 1;
    else if (detailsMeasured.get(detailId) === true) unreadableCount += 1;
  }
  if (result.listedDetailCount !== listedCount) {
    fail(`listedDetailCount 与明细不符：${result.listedDetailCount} ≠ ${listedCount}`);
  }
  if (result.unreadableDetailCount !== unreadableCount) {
    fail(`unreadableDetailCount 与明细不符：${result.unreadableDetailCount} ≠ ${unreadableCount}`);
  }
  const expected = renderRecallText(result as RecallResult);
  if (result.text !== expected) fail('联想结果.text 与按 §8.5 重渲染的结果不逐字相同');
}
