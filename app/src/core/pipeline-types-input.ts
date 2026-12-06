/**
 * core/pipeline-types-input.ts —— **编排入参的类型面**：时钟／语义判据／评价三档／act 数据件／调制与感受／期待／动力学／觉醒度／潜意识接线。
 *
 * 拆前与 `runPipeline` 同处一件；本件只含类型与文档注，逐字搬出（数值与判定仍只在各自实现件里）。
 */

import { assembleMemoryMaterial } from './memory/inject.js';
import type { ImpactInput } from './memory/impact-push.js';
import type { RecallToolInput, RecallToolResult, RecallTrail } from './memory/retrieval-tool.js';
import type { FeelState } from './act-feel.js';
import type { ActData } from './init/act-data.js';
import type { ImpulseAxes, ImpulseTable } from './numeric/affection-impulse.js';
import type { AppraisalPromptEnv } from './appraisal.js';
import type { DynamicsParamsInput } from './numeric/emotion-dynamics.js';
import type { AwarenessBand, AwarenessConfig, AwarenessData, AwarenessForced } from './numeric/awareness.js';
import { shadowRead } from './subconscious/shadow-read.js';
import type { CognitionState } from './cognition/index.js';
import type { CognitionState as CognitionLayerState } from './cognition-store.js';
import type { Expectation } from './subconscious/model.js';
import type { RecallMErosion } from './subconscious/recall.js';
import type { SemanticDimensionFilter } from './protection/dimension-wall.js';
import type { ClockSource } from '../ports/clock.js';
import type { Llm } from '../ports/llm.js';
import type { TurnContext } from './turn-context.js';

/**
 * **W2 写入侧接线的入参**（回合末那两句话的**事实**——全部由调用方给，本件不自造）：
 * - `herWords`：她这一轮说的话。**`runPipeline` 自己产不出它**：回复在 `runPipeline` **之后**由
 *   `core/reply.ts:composeReplyFromReadings` 出（产品入口 `adapters/ui-api.ts` 在 W2 写域之外）
 *   ⇒ 只能由调用方传；`null`＝本轮没有她的话（或调用方还没有这一句）。
 * - `scopes`：情境标记（谁在场／在哪儿／在做什么／天光如何；§四），来自断面／世界，本件不造。
 * - `interrupted`：与上一轮之间是否中断（离线归来／休眠复苏／跨日；布尔事实，§四），调用方给。
 */
export interface SubconsciousWireDeps {
  /** 新系统状态文件（产品路径＝`app/runtime/subconscious/state.json`）。 */
  readonly stateFile: string;
  /** 她这一轮说的话；`null`＝没有。 */
  readonly herWords: string | null;
  /** 情境标记（§四）。 */
  readonly scopes: readonly string[];
  /** 中断布尔（§四）。 */
  readonly interrupted: boolean;
  /**
   * **这段区间跨过了几个日界**（F2 订正；`0`＝同一天）。**调用方按本地日历数好**（§七.1「日界数是唯一的时间刻度」；
   * `dayboundary.ts` 的既有入参就是「跨了几个」）——本件不取时钟、不数天数。
   * 〔H96·sd 订正〕**改为可选**：所有者裁定「睡眠替代日切」后，产品侧**不再声明日界数**
   * （`product-wire.ts` 里那个「日界数」产品常量已删；H96 前的标识符见报告 `h96-sleep-drives.md`）⇒ 不给这一格就是「产品不声明」。
   * 给了才透传给 `wireTurnEnd`（仍只影响断情景判据②，**不再**是结算轴：结算触发＝长睡眠事件）。
   */
  readonly dayBoundariesCrossed?: number;
  /** 审计日志（JSONL）；不给 ⇒ 不写。**W3 影子读取也写这一份**（给了 `shadowRead` 却没给日志 ⇒ 抛）。 */
  readonly logFile?: string;
  /**
   * **W3 读取侧接线（回合首，影子对照）**：给了 ⇒ 回合首用用户这句话当线索调 `recall`
   * （`subconscious/shadow-read.ts`），涌现文本进日志；**〔H90·rw〕同一段文本还作为材料进「说话」侧提示词**
   * （`subconscious/emergent-material.ts`；进不进评价侧＝上报点 R3，本件不决）。
   * `arousal` 是 `recall` 的必填入参（0–1 比例，**无默认值**；仓内无「默认唤醒度」的依据）：
   * - **给了** ⇒ 用它（调用方显式值优先，原行为）；
   * - **没给** ⇒ 用本轮 `s3` 现算的 `emo_arousal`（`arousalNow`，她此刻的唤醒）；
   * - **两者都没有** ⇒ **不调** `recall`，`PipelineResult.shadowReadNotRun` 记原因（**不冒充「无涌现」**）。
   * **不给 `shadowRead` 整格 ⇒ 与改前逐字相同**（本轮不做影子读取，也不冒充「无涌现」）。
   */
  readonly shadowRead?: {
    readonly arousal?: number;
    /**
     * 〔H99·F-07〕**实时出文本只看 `m`** 的注入面（`subconscious/m-read-path.ts:mErosionInjectionOf`）。
     * 给了 ⇒ 本轮影子读取的读出按 `m` 渲染（台账 `f` 不参与）；不给 ⇒ 原路，且 `PipelineResult.mErosionNotRun` 记原因。
     * 〔H139 订正〕**不给也还有一条路**：本件会在调用点读保留曲线参数（`loadRetentionParams()`，
     * 与下面 `growthParams: loadGrowthParams()` 同一手法）交给 `shadowRead`，由它在体内拼注入面——
     * 于是「没走 m」不再只取决于这里给没给，而由 `ShadowReadReading.mErosion.notRunReason` **如实交出**
     * （未注入／注入前置体检不过，两种原因都在那一格）。
     */
    readonly mErosion?: RecallMErosion;
  };
  /**
   * 〔H19·W1 订正〕**这一轮写作时的情绪十维取值**（`emo_*` → 0–1 比例），交给 `wireTurnEnd` 取「最强 1–2 维」
   * 写成**中文维名标签**（**只存标签、不存数值**；判据唯一份在 `subconscious/emotion-tag.ts`）。
   * **不给 ⇒ 用本轮断面自己的当前情绪**（`currentValuesOf(snap)`：`snap.emotion.current` 维优先，缺维由
   * `snap.affection.emotion` 补，再缺由 `snap.state.emotion` 顶）——这就是产品 `/turn` 的真实来源，故产品链
   * 现在**每轮都带情绪**；两处都没有 ⇒ 传 `undefined` ＝ 本件不写标签（不冒充「无情绪」）。
   */
  readonly emotionCurrent?: Readonly<Record<string, number>>;
}
/**
 * **觉醒度（awareness）的注入**（〔H45〕`team/spec-clarity.md`）——全部由调用方给值：
 * 本件**不自读配置、不造数值、不写盘**（`core/numeric/undetermined.ts` L5–L11 的既有纪律）。
 * 算式只有一份，在 `core/numeric/awareness.ts`（切点／边界／保底两时长／惯性参数一律注入；缺或坏 ⇒ 那里抛）。
 * **不给这一格 ⇒ 本轮不判觉醒度**：读数写 `{status:'not-injected'}`，行为与改前逐字相同（「不注入 ≠ 判成醒着」）。
 */
export interface PipelineAwarenessDeps {
  /** 五条切点 ＋ 值域边界 ＋ 双向保底两时长（数值**未载**，见 `spec-clarity.md` L80）。 */
  readonly config: AwarenessConfig;
  /** 本轮测量值（主体值／三项偏移／惯性余量／连续清醒秒数／连续睡眠秒数）。 */
  readonly data: AwarenessData;
  /**
   * 档 4「叫名字」用的称呼：**来自调用方的称呼来源**（例：断面档案的「她叫你什么」）。
   * 未给／`null` ⇒ 本件**不造名字**：档 4 只认「喂」「嗨」，名字这条判定记缺口
   * （`spec-clarity.md` L58；风险 E-3「名字来源」由所有者定，代码里不硬编码任何名字）。
   */
  readonly nameForWake?: string | null;
  /** 档 5「需多次」的 N（数值**未载**，由调用方给）。未给 ⇒ `null` ⇒ 该档只记缺口并保持不回（E-2）。 */
  readonly stimuliNeeded?: number | null;
  /** 档 5 本轮**之前**已累计的言语刺激次数（跨轮计数由调用方给；本件不新建计数器、不碰持久化）。 */
  readonly stimuliSoFar?: number | null;
}

/** 唤醒入参的读数（跟着带外读数交给出话层；**不进提示词**）。 */
export interface AwarenessWakeReading {
  readonly name: string | null;
  readonly stimuliNeeded: number | null;
  readonly stimuliSoFar: number | null;
}

/**
 * **觉醒度的带外读数**（〔H45〕照 `subconscious`／`shadowRead` 的先例：**不是管道的一段**，不参与 `missing` 统计，
 * 也不占 16 段的名字表）。本件只搬读数；「回不回」的判定在出话层（`core/reply.ts`）。
 * - `not-injected`：调用方没注入 ⇒ **不判**（不冒充「醒着」，也不冒充「睡着」）；
 * - `resolved`：算出来了（`band`／`forced`／`continuous`）；
 * - `undetermined`：本轮测量值缺项 ⇒ **不补 0**，`reason` 点名缺什么。
 */
export interface AwarenessTurnReading {
  readonly status: 'not-injected' | 'resolved' | 'undetermined';
  readonly band: AwarenessBand | null;
  readonly forced: AwarenessForced | null;
  readonly continuous: number | null;
  readonly wake: AwarenessWakeReading;
  /** 未注入／未定的原因（`resolved` 时 `null`）。 */
  readonly reason: string | null;
}

/**
 * **〔H94·cw2〕认知层的注入**（`team/spec-cognition.md` §1–§3）：
 * 把**当前引用**当「解释模板」递进提示词——只为「说话」侧产一段**材料**（`core/cognition/material.ts`），
 * 不给结论、不写记忆、不写认知状态。
 *
 * - `state`：认知层内存态（`CognitionState`；**无持久化**，`core/cognition/index.ts:28` 自述「状态由调用方持有」）
 *   ⇒ 只能由调用方注入；**不给这一格 ⇒ 本轮没有认知段**，行为与改前逐字相同。
 * - `slots`：要取用的槽位（缺省＝`state.current` 的键，**派生不发明**）。
 * - 记忆**只读**：本件用当轮读侧材料里那份 `entries` 现搭一个 `MemoryReadView`（只有 `get`／`ids`），
 *   不新增第二个记忆读口、不给任何写入口。
 * - 缺注入即抛：`state` 形状不对／槽位非法／声明的槽位没有当前引用／原文空串 ⇒ `core/cognition/material.ts` 抛并点名。
 */
export interface PipelineCognitionDeps {
  readonly state: CognitionState;
  readonly slots?: readonly string[];
}

/** 编排依赖：时钟端口 ＋ 管道 15 的语义判据（壁含模型调用，`T-191`）＋ **段 5 的评价模型**（`E2`）。 */
export interface PipelineDeps {
  readonly clock: ClockSource; readonly semantic?: SemanticDimensionFilter;
  /**
   * **〔H179 v4·段 5 的评价入口〕七个数**（`core/appraisal-delta.ts`）：调用方给一条**一行 JSON**（固定桩或模型产出），
   * 本件只做严格解析（`parseAppraisalDelta`：缺键／多键／非数／越界一律抛），**本件不调模型**。
   * 不给 ⇒ s5 记 missing（点名），s6 随之不推进（不按 0 顶）。
   */
  readonly appraisalDelta?: { readonly reply: string };
  /**
   * **〔H190・段 5 的本地七数入口〕**：给了 ⇒ s5 **本地优先**——先调本条的本机服务
   * （`core/appraisal-delta-local.ts`；默认 `http://127.0.0.1:8093/infer`，默认 100ms 超时）；
   * 成功记 `source:'local'`。本地失败：**仅当**同时给了旧 `appraisalDelta.reply`（预录云端回复）才解析它，
   * 记 `source:'cloud'` ＋ `fallbackReason`（本地错误原文）；**没有旧 reply ⇒ `runPipeline` reject**
   * （不静默回退、不补 0）。**不给本条** ⇒ 旧 reply 分支照走（记 `source:'cloud'`）。
   */
  readonly appraisalDeltaLocal?: { readonly baseUrl?: string; readonly timeoutMs?: number };
  /**
   * **〔H233·单 A〕段 5 的来源优先级第 0 档：句子行为判定**（`core/act-judge.ts:actDeltaOf`）。
   * 给了 `true` ⇒ s5 **先走这一档**：本机判「这句话在做什么」（七行为 ＋ 力度 ＋ 确定性）＋查矩阵得推动量，
   * 记 `source:'act'`，读数同时带出**行为三元组／矩阵行／推动量**。
   * 本档**不联网、不调模型服务、也不看** `appraisalDeltaLocal`／`appraisalDelta`（两者给了也不碰）。
   * **不给（或缺省）⇒ 与改前逐字相同**：既有两档（本地编码器 → 云端预录）的判定与错误语义一字未动。
   * 判定抛错（空句／数据件缺项）⇒ 本轮 reject 并点名出处：不按 0 顶、不静默回退到下一档。
   */
  readonly actDelta?: boolean;
  /**
   * **〔H242〕act 档的数据件**（初始化一侧的产出物：`core/init/act-data.ts:loadActData(rootDir)`）。
   *
   * `actDelta: true` 时**必给**：给了 `actDelta` 却没给本条 ⇒ 段 5 就地抛错点名（**不读文件、不内置默认值、
   * 不回退到本地／云端两档**）——main 侧不碰盘，装载是 main 之前的一次性初始化。
   * `actDelta` 未开时本条一字不用（不给也不影响任何既有路径）。
   */
  readonly actData?: ActData;
  /**
   * **〔R71·#39〕感情推动幅度表**（`core/numeric/affection-impulse.ts:ImpulseTable`；装载口
   * `adapters/affection-impulse-wire.ts`，数据件 `app/data/affection-impulse.json`）。
   *
   * 给了且本轮走了 act 档 ⇒ s7 用「本轮行为＋力度」**直接查该行为那一行**的逐维幅度（R83：无折类映射），作为**又一条染色**落进
   * `affectionStep`（读数 `s7.value.step.impulse`）。**不给 ⇒ 这条腿不发生**（`impulse.why` 点名
   * 「幅度表未载」＋ gap），回归量／漂移量／冲击位移一条不改、不按 0 顶。
   */
  readonly impulseTable?: ImpulseTable;
  /**
   * **〔B-40〕档宽的两根自变量**（易感度 P1／承诺；`core/numeric/affection-impulse.ts:ImpulseAxes`）。
   *
   * 给了 ⇒ s7 的档数按**她自己的档宽**算（`stepWidth_i ＝ Q_i ÷ capSteps`，DECISIONS #75），读数另带
   * `rangeGain`／`stepWidth`／`rangeTop`（＝`cap_i`）；不给 ⇒ 档数按中位人那一档、三格记 `null` 并在
   * `stepWidthWhy` 点名（**缺轴不按 0.5 顶、不拿中位人冒充她**）。轴由装配侧从断面读
   * （`adapters/affection-impulse-wire.ts:impulseAxesOrGap`，缺轴两态化、不 500）。
   */
  readonly impulseAxes?: ImpulseAxes;
  /** 〔H234〕act 档的**人格调制**入参：6 项性格参数现值（`per_*`）。缺 ⇒ 对应轴跳过并登记（不按 0.5 顶）。 */
  readonly personaParams?: Readonly<Record<string, number>>;
  /**
   * **〔H263〕感受层的状态**（＝「有色眼镜」的两半：情绪十维水平 ＋ 感情六维当前值）。
   *
   * 给了 ⇒ s5 的 act 档在**认知层之后、增益之前**多跑一段「感受」：先由状态算极性
   * `p = clamp((pos−neg)/(pos+neg+ε), −1, +1)`（`core/act-feel.ts:polarityOf`，**不看句子**），
   * 再把客观推动量按 `app/data/act-readings.json` 的端点（每格只有 `zero` 一档）在当前情感上做位移
   * （〔R90〕`push_d = e_d × (2p − 1)`；〔R91〕原先与 `zero` 并列的 `neg`／`pos` 两档已删），
   * 之后**照旧**吃人格/关系增益与期待落空。读数多三格：`polarity`／`reading`／`overlayTrail` 里的 `feel` 段。
   *
   * - **不给（缺省）⇒ 与改前逐字相同**：整段不发生，s5 读数**一格不多**（既有调用方不受影响）。
   * - 给了但状态缺项（缺十维／缺感情／非有限数）⇒ 极性算不出 ⇒ 该段**不发生**，读数记 `feelNotRun` 点名
   *   （不按 0 顶、不默认中性）。
   * - 认知层强命中已接管推动量 ⇒ 感受层跳过并留痕（推动量不是客观判断的产物，读它就说不通）。
   * - **状态从哪来**：同上轮情绪水平与感情当前值——产品侧即 `snapshot.emotion9.state.levels` 与
   *   `snapshot.affectionPrevious`（本件**不读状态文件**，纪律同 `expectations`）。
   */
  readonly actFeel?: FeelState;
  /**
   * **〔H244〕期待表（跨轮事实，由调用方读好注入）**：`core/subconscious/model.ts:Expectation` 原样
   * （`id`／`eventId`／`topicId`／`text`／`sentenceIds`／`at`）。
   *
   * - 给了 ⇒ s5 的 act 档**在推动量算完之后**（调制／翻旧账都已落）判一次落空
   *   （`core/expectation-relapse.ts:judgeRelapse`），把 `relationPush` **加性**并入同一份推动量；
   *   读数分三格记：`actPush`（原有）／`expectationPush`（落空那一段）／`pushMerged`（合入后），
   *   另带 `expectationVerdicts`／`expectationCounts` 便于逐条复算；s6 吃的是 `pushMerged`。
   * - **不给 ⇒ 与改前逐字相同**：整段不发生，s5 读数里不出现 `expectationPush` 等任何一格。
   * - **本件不读状态文件**：期待表从哪来（状态文件／夹具）是调用方的事（纪律：main 里不读文件）。
   * - 给了但本轮没走 act 档 ⇒ 读数记 `expectationNotRun` 并点名（**不静默**：没有 act 推动量就没有可并入的同一份）。
   * - 期待里 `at` 晚于本轮时刻／形状非法 ⇒ `judgeRelapse` 就地抛错点名（不按 0 顶、不静默去重）。
   */
  readonly expectations?: readonly Expectation[];
  /**
   * **〔H237·单 C〕情绪动力学的个体参数**（`core/numeric/emotion-dynamics.ts`，数据件 `app/data/dynamics-persona.json`）。
   *
   * 给了 ⇒ s6 的十维一步改走**带 β／λ 的那一式**：`Δ_d = d·k·g(位移) − 位移·λ_d`，其中
   * `g(d)=1/(1+β·d)`（算式唯一份在 `numeric/inertia-layer.ts`），β／λ 由**人格轴位 t** 经数据件算出
   * （`β = β_base·(1+κ_β·(2t−1))`、`λ_d = λ_base_d·(1+κ_λ_d·(2t−1))`）；s6 读数另带 `dynamics` 一格
   * （t／β／十维 λ），便于逐轮复核。
   *
   * - **不给（缺省）⇒ 与改前逐字相同**：仍走 `applyDelta`（H207 原式），s6 读数**一格不多**；
   * - 给了但 `t` 取不到 ⇒ 读数记 `dynamics.status='undetermined'`（点名缺哪个参数）并**回退** `applyDelta`：
   *   不按 0／0.5 顶、也不静默当成「无动力学」；
   * - 给了但静息水平缺某维 ⇒ 记 `status='missing'`（点名缺哪些维）并回退 `applyDelta`：位移 `d=current−resting`
   *   没有基线就算不出，不猜；
   * - 坏数据（轴位越界／β、λ 非正）⇒ **真抛**（数据坏了不是「取个近似」）。
   * - 静息水平来源优先级：本格的 `resting` → 断面 `snapshot.emotion.resting`（`adapters/preset-feed.ts` 那条腿）。
   */
  readonly dynamicsParams?: DynamicsParamsInput;
  /**
   * **〔H260〕本轮与上一轮的真实时间差 Δt（秒）**：情绪十维的回落按它算（`exp(−Δt/τ_eff)`）。
   *
   * - 给了（有限、≥0）⇒ 用它，s6 读数 `dynamics.decay.source='deps'`；
   * - 没给 ⇒ 退回**快照里的上一轮时刻**（`snapshot.percept.previousAtEpochSeconds`）与本轮时刻之差，
   *   读数 `source='snapshot-previous'`；
   * - 两处都取不到 ⇒ 按数据件 `nominalSecondsPerRound`（标称 1 轮＝60 秒）并**在读数里点名**
   *   `source='nominal-1-round'` ＋ `why`（不静默、不按 0 顶）。
   * - 给了但为负／非有限 ⇒ **真抛**（时间不倒退）；本轮时刻早于上一轮时刻同样抛。
   */
  readonly decayDeltaSeconds?: number;
  /**
   * **段 5 的旧六维评价调用**——〔H179 v4〕**已停用**：本件不再 import／调用 `core/appraisal.ts:appraise`
   * （七数走 `appraisalDelta`）。本格保留仅为**不改动既有装配侧的入参形状**（`adapters/ui-api.ts:693`／
   * `cli/main.ts:449` 仍会传），本件**一字不用**；退役依据见 `team/spec-emotion-v4.md` §6。
   */
  readonly appraisal?: { readonly llm: Llm; readonly prompts?: AppraisalPromptEnv };
  /**
   * 〔档位表注入〕装配侧建好的档位表（含关键帧库）。不给 ⇒ 退回 `productSalienceReading()`（零参数装配），
   * 行为与改前逐字相同。core 不读盘：语料／关键帧库一律由适配层读好交进来。
   */
  readonly salienceReading?: import('./salience-wire.js').SalienceTierSourcesReading;
  /**
   * **G1 段写回（唯一写点）**：给了 ⇒ 16 段**每段跑完**就把 `{produced, gaps, output}` 写进这个回合对象
   * （每段一个键；`produced=true` 时 `output` 是该段**实际产出**，`gaps=[]`；`produced=false` 时 `gaps` 逐条写明缺依据，
   * `output=null`）。**不给 ⇒ 与旧路完全一致**：只回 `readings`，不造回合对象（本件不凭默认值造 ctx）。
   */
  readonly ctx?: TurnContext;
  /**
   * **〔H45〕觉醒度的注入**（见 `PipelineAwarenessDeps`）：给了 ⇒ 本轮算一次带外读数 `PipelineResult.awareness`，
   * 由出话层（`core/reply.ts`）据此判「回不回」。**不给 ⇒ 不判觉醒度**：读数 `not-injected`，行为与改前逐字相同。
   * 本件**不读盘、不取时钟、不造数值**：主体值／三项偏移／惯性余量／两个连续时长全由调用方给。
   */
  readonly awareness?: PipelineAwarenessDeps;
  /**
   * **〔H104·A-19〕带宽系数的记忆读写面**（`numeric/bandwidth.ts`）：给了 ⇒ 本轮把「读预算／写保真」的读数
   * 带进 `PipelineResult.bandwidth`（三处消费面的**第二处**；第一处＝`recall` 的窗口容量，第三处＝出话层的输出组织）。
   * **不给 ⇒ 不产这一格**（不按 1 顶、不假装没降级）。两个数由调用方给：`memoryCandidates`（读写侧候选条目数），
   * 以及 `arousal`（比例，0–1）。〔H179 v4〕`arousal` **改为可选**：不给 ⇒ 用本轮 `max(九维)`（同一个唤醒）。
   */
  readonly bandwidth?: {
    readonly arousal?: number;
    readonly memoryCandidates: number;
  };
  /**
   * **〔H94·cw2〕认知层的注入**（见 `PipelineCognitionDeps`）：给了 ⇒ 本轮给「说话」侧产一段认知**材料**
   * （当前引用的条目原文；只读记忆、不给结论）。**不给 ⇒ 没有这一段**，行为与改前逐字相同。
   */
  readonly cognition?: PipelineCognitionDeps;
  /**
   * **〔H251・s5 前置〕认知层（语言经验）的状态**：`core/cognition-store.ts:CognitionState`
   * （一个表述 → 它该怎么被认：`read`／`tags`／`triggers`／`effect`）。
   *
   * - 给了 ⇒ s5 的 act 档**最前面**先查一次（`lookup`：纯字符串三级检索，不调模型）：
   *   ① 强触发命中且条目有 `effect.emotion` ⇒ **用该条的 emotion 当推动量**（不跑判定器、不查行为矩阵），
   *      s5 读数记 `cognition:{id,hitBy,kind}`；
   *   ② 强触发命中但只有 `effect.style` ⇒ **不产生推动**（推动量全 0），读数记 `cognition:{id,style}`
   *      与 `pushSuppressed:true`；
   *   ③ 弱触发命中（强触发没中）⇒ 只记 `cognitionWeakHint:true`，**推动量仍走原判定**（spec §六「弱触发误命中要能退回」）；
   *   ④ 未命中 ⇒ 推动量仍走原判定，读数记 `cognitionMiss:true`（〔R67〕：**查了没中**也是一格，
   *      窗口里能把它与「这一轮根本没查」分开——不然空表与没接层在读数上无法区分）。
   * - **不给 ⇒ 整段不发生**：读数里没有 `cognition`／`cognitionWeakHint`／`cognitionMiss`／`pushSuppressed`
   *   任何一格（与改前逐字相同，不按 0 顶、不按「空层」顶）。
   * - 〔R67〕**三态各一格**（简报③）：强命中＝`cognition`（＋仅 style 时 `pushSuppressed`）、未命中＝`cognitionMiss`、
   *   弱命中＝`cognitionWeakHint`；三种都**不动 strength 语义**（弱仍不产生推动）。
   * - **本件不读状态文件**：状态从哪来（`app/data/cognition-seed.json` ＋ 外部经验轨迹）是初始化／装配侧的事
   *   （纪律：main 里不读文件）。写入口不在本件：层内只读，写只走 `cognition-store.ts:patch`。
   */
  readonly cognitionLayer?: CognitionLayerState;
  /**
   * **〔H94·cw2〕认知层的注入**（`team/spec-cognition.md` §1–§3）＋〔H251〕**认知层（语言经验）**两件不同的东西：
   * 前者是「认知陈述／交集引用／槽位」（H94，产说话侧材料），后者是「表述 → 读法」（H251，进 s5 推动量）。
   * H251 用 `deps.cognitionLayer`（本字段已被 H94 占用，不复用、不改名）。
  /**
   * **读侧材料的两个入参文件**（每轮组一次的那一份；缺省＝产品路径）。
   * `memoryFile`＝记忆库（长期 `entries[]` ＋ 未压缩小抄 `atoms[]` ＋ 信条 `tier:'creed'` 的条目）；
   * `backgroundTriggersFile`＝世界背景记忆的触发词表（原路径，机械判定、不调模型）。只给自跑／桩调用换路径。
   */
  readonly readSide?: { readonly memoryFile?: string; readonly backgroundTriggersFile?: string };
  /**
   * **〔H268〕静默装配开关（默认关）**。心云工具化后「每轮无条件装配三段材料」这条路径**已删**：
   * 装配完的材料在说话侧早就被丢弃（`core/reply.ts:56-58` 的 H106 塞口），等于白做。
   * 因此 `PipelineResult.memoryMaterial` **默认 `null`**；只有旧调用点显式写 `true` 才会组那一份（兼容口，不是默认路径）。
   */
  readonly assembleMemoryMaterial?: boolean;
  /**
   * **〔H268〕出口一：检索工具面**（`core/memory/retrieval-tool.ts:recallAsTool`）。
   * 由**上层在模型要问时**调（本件不自动调、不带任何检索请求）；本件只把它原样挂到
   * `PipelineResult.retrievalTool` 上，供回合编排取用。**不给 ⇒ 没有可问的工具面**（不是「空工具」）。
   */
  readonly retrievalTool?: (input: RecallToolInput) => RecallToolResult;
  /**
   * **〔H268〕出口一的回执（读数用）**：本轮模型真问过检索时，上层把那一份 `RecallTrail` 交进来；
   * 本件据此记 `memoryOut: {channel:'recall', …}`。**不给 ⇒ 读数里没有 recall 这一格**（不冒充「问过」）。
   */
  readonly recallTrail?: RecallTrail;
  /**
   * **〔H268〕出口二：情绪冲击（软件主动推）**。给了 ⇒ 每轮算**一次**
   * （`core/memory/impact-push.ts:impactOf`；`push` 由本件用本轮七维推动量填，其余字段由调用方给：
   * 在册 θ＝0.9、档数封顶 3 档见该文件头）。返回 `null` ⇒ **不出声**（`memorySilent: true`）。
   * **不给 ⇒ 整段不发生**：本轮不判冲击、读数里没有 impact 那一格（与改前逐字相同）。
   */
  readonly impactPush?: Omit<ImpactInput, 'push'>;
  /**
   * **W2 写入侧接线（回合末）**：给了 ⇒ 回合末把本轮【用户句】与【她的话】各作为「一句话」喂进**新系统**
   * （`core/subconscious/turn-write.ts`：`ingest` → 按 `(text, t, speaker)` 去重 → 原子写 `state.json`）；
   * **不给 ⇒ 与改前逐字相同**（不读、不写新系统）。
   * 只写新系统：本件不 import 任何 `core/memory/**`，旧记忆系统一行不动（W2 简报）。
   * 写失败 ⇒ **抛**（简报「写失败必须抛」），不吞、不降级。
   */
  readonly subconscious?: SubconsciousWireDeps;
}
/** **状态快照**：每段要什么就带什么（`TurnInput` 字段沿用旧形状）；没带 ⇒ 该段记 missing。 */
