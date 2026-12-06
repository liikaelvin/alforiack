/**
 * core/pipeline.ts —— **公共编排 runPipeline**（U1；`team/PIPE-CHECK.md` §二 1→16）
 * 只编排、不取数：每段调**既有段实现件**（各段内部一字不动、公式不重写），入参来自 `PipelineSnapshot`，下游只读上游**本次产出**。
 * **缺依据 ⇒ 该段 `{status:'missing', missing:[…]}`**（明示缺哪项，不补默认值／不按 0 顶；取舍属 U6）；默认入口已由本件产出的读数出话（U4-b），
 * s6／s7／s11 的公式**唯一份在 `segments/steps.ts`**（U4-c：与旧链 `turn.ts`／`loop/l4-turn.ts` 的重复实现已收口）。
 *
 * ## S5 订正（2026-10-18「注意接进回合」）—— 每轮**先感知 → 调制 → 再评价／情绪／表达**
 * 段 4 的感知产出 `modulation` 经 `numeric/modulation.ts`（**档×幅度**；幅度 `modulationAmplitude` 由调用方给，
 * **无默认值**）落到三处：① 评价输入（`appr_pleasantness`，`[-1,1]`）；② 数值基线（`derived.inputs.vad.resting`
 * 的唤醒基线，`[0,1]`）；③ 表达六维（句长×scale／动作密度／自我暴露／主动，`[0,1]`）＋ 落点 E（雪／凌晨／深夜）。
 * **未注意 ⇒ 感知层 `modulation` 为 `null` ⇒ 一分不改**；幅度未给 ⇒ 只产档、不落值（逐轮记进 s5 的 `tuning`）。
 * **s4 缺（感知断面／世界形状／锚点）⇒ 整轮按 missing 抛**（`turn-cache-schema.json:modulation.note`）：
 * 不合成「未注意」段、不写 `null` 顶（`modulationSegmentOf` 的 `missingInputs` 抛点）.
 * 段 3 因此排在感知之后（同一份快照，仍记作 `s3`）。世界锚点（她的创生日）仓内无值 ⇒ 由调用方给；缺 ⇒ 段 4／12 记 missing。
 */
import { stderr } from 'node:process';
import { existsSync, readFileSync } from 'node:fs';

import { ascend } from './authority/ascension.js'; import { compileChain, type CompileInputs } from './compile/chain.js'; import { type DerivedInputs, type DerivedSlot } from './compile/derived-current.js';
// 段 3 派生量**现算**入口（`F` 单）：断面瘦身后盘上无派生块 ⇒ 读侧一律现算，不再从断面读派生表。
import { derivedRowsLive } from './derive/live-derived.js';
import { writePresentDay } from './diary/library.js'; import { offsetForItem, type S5Item } from './init/s5-offset.js';
// 读侧材料（B7／W2 的总装件）。〔H268〕**默认不再每轮组**：心云常态静默（`team/spec-xinyun-tool.md` §二①），
// 材料只在 `deps.assembleMemoryMaterial === true`（旧调用点兼容开关）时才组 ⇒ `PipelineResult.memoryMaterial` **默认 `null`**。
import { assembleMemoryMaterial, type LibraryEntryView, type MemoryMaterial, type RecentSlip } from './memory/inject.js';
// 〔H268〕**心云的两个出口**（`team/spec-xinyun-tool.md` §三／§四）：① 检索（模型主动问；本件只把工具面与回执暴露出去）
// ② 情绪冲击（软件主动推，每轮算一次）。两个实现件各自只取既有已定值（θ／C／名次≤5／去门槛），本件只做接线与读数。
import { impactOf, type Impact, type ImpactInput } from './memory/impact-push.js';
import type { RecallToolInput, RecallToolResult, RecallTrail } from './memory/retrieval-tool.js';
import { forgettingOfLibrary } from './memory/forgetting-state.js'; import { encodingWeight, initialActivation } from './memory/initial-activation.js'; import { isBackgroundMemory, markUsed, retrieve, writeMemory } from './memory/library.js';
import type { BackgroundRecallPool } from './memory/library.js';
import type { EmotionKernelCoefficients } from './numeric/appraisal-emotion.js';
// 〔H207〕评价层＝**五 Δ ＋ 可选 `d_relief` ＋ 瞬时惊讶**（`core/appraisal-delta.ts`）；
// 情绪＝**十维**（`core/emotion10.ts`，比九维多一维 `emo_relief`）。九维件 `core/emotion9.ts` **保留不删＝回退用**。
import { parseAppraisalDelta, type AppraisalDelta } from './appraisal-delta.js';
// 〔H190〕七数编码器的**本机服务客户端**（`core/appraisal-delta-local.ts`）：本地优先；失败必报（点名 s5／URL／阶段）。
import { inferAppraisalDeltaLocal } from './appraisal-delta-local.js';
// 〔H233·单 A〕段 5 的**第 0 档来源**：句行为本地判定 ＋ 矩阵查表（`core/act-judge.ts`；不联网、不调模型服务）。
// 〔H262〕判定输出**四项**（七行为／力度／确定性／表达情绪）：本件先做客观判断，再按固定顺序做三段覆盖。
import { factorsOf, judgeActWithContext, judgeActWithMargin, matrixRowOf, pushOfAct, type ActContextJudgement, type EmotionId } from './act-judge.js';
import { judgeAppraisalShock } from './numeric/shock.js';
import { judgeActByLlm, ACT_JUDGE_MODE, ACT_MARGIN_THRESHOLD } from './act-llm.js';
import { applyModulation as applyActModulation, modulationOfAct } from './act-modulate.js';
// 〔H262〕**覆盖顺序写死在代码**（认知层 → 增益 → 期待）：顺序闸与轨迹在 `core/overlay-order.ts`。
import { overlaySequencer, type OverlaySequencer } from './overlay-order.js';
// 〔H263〕**感受层**（极性解读）：状态 ⇒ 极性 ⇒ 三档读法插值。纯函数，无 I/O；读法表随 `ActData.readings` 注入。
import { feelOfAct, missingStateOf, type FeelState, type Polarity, type ReadingSelection } from './act-feel.js';
// 〔H242〕act 档的**数据件**由初始化一侧一次性装载（`core/init/act-data.ts:loadActData`）后经 `deps.actData` 注入：
// 本件（main 侧）**不读文件**，`import` 本件也不再要求 cwd＝工作区根 ＋ app/data 五件存在。
import type { ActData } from './init/act-data.js';
// 〔R71·#39〕**感情推动幅度表**（`app/data/affection-impulse.json`）：由入口侧装载后经 `deps.impulseTable` 注入，
// main 侧不读盘。不给 ⇒ 行为推动腿不启用（s7 记 gap，不按 0 顶）。
import { impulseOfAct, type ImpulseAxes, type ImpulseTable } from './numeric/affection-impulse.js';
// 〔R90·腿二〕**矩阵＝当前情感的函数**（`app/data/act-matrix.json`）：每一格读哪几维当前情感 ＋ 端点 e（#39 那一格），
// 位移 `d = e × (2p − 1)`。缺件 ⇒ 不调用（推动量逐位＝#39 表值），读数点名「未载」。
import { matrixLegOf, type MatrixLegReading } from './matrix-fn.js';
// 〔DECISIONS #81〕工作块整体摘出 ⇒ 「自我行为」推动量那一路（原 R28 平行一路）连同数据件一并删除：
// 没人替她干活，就不存在「她干完的感受」。s5 现在只有对话那一路推动量。
// 〔H207〕**调用点已从 `core/emotion9.ts` 切到 `core/emotion10.ts`**（回退：把本 import 指回 emotion9，其余不动）。
import {
  EMOTION10_PERSISTENT, INSTANT_DIM, RELIEF_KEY, applyDelta, approachOf, arousalOf as emotion10ArousalOf, clearInstant, distanceOf, headroomsOf, pushesOf,
  type Emotion10Coeffs, type Emotion10Levels, type Emotion10State,
} from './emotion10.js';
import type { AppraisalPromptEnv } from './appraisal.js';
// 〔H237·单 C〕情绪动力学**个体参数**（β 刚度／λ 回落）：算式仍只有 `inertia-layer.ts` 一份；本件只把
// 「这一轮的 β／λ 由人格轴位算出来」接进 s6。不传 `deps.dynamicsParams` ⇒ 仍走 `applyDelta`（逐字不变）。
// 〔H260〕回落改成**按绝对时间差**：s6 另取 Δt（`deps.decayDeltaSeconds` → 快照上一轮时刻 → 标称 1 轮）与 P2 乘数 m(t)，
// 逐维按 `exp(−Δt/τ_eff)` 先降、再加本轮推动。Δt 缺项在 s6 读数里点名（`decay.source='nominal-1-round'`）。
import {
  dynamicsReadingOf, missingRestingOf, resolveDecayDelta, resolveEmotionDynamics, resolveEmotionHalfLife,
  stepEmotionByAbsoluteTime,
  type DynamicsParamsInput,
} from './numeric/emotion-dynamics.js';
// S5：**注意 ⇒ 调制**的唯一算式份在 `numeric/modulation.ts`（本件只装配入参、只落三处，不另写档表）。
import { AMPLITUDE_MISSING_READING, applyModulation, modulationOf, modulationSegmentOf, type ModAmplitude, type ModNull, type ModTargets, type ModulationSegment } from './numeric/modulation.js';
import type { ExpressionDerivationResult } from './expression-derivation.js';
// 段 4 感知／段 12 世界：**只有感知层读世界**（`世界系统.md` §1.1／§2.3）⇒ 本编排只调 `perception/**`，不 import `core/world/**`。
import { perceive, type PerceptSection } from './perception/perceive.js'; import { worldAt, type WorldState } from './perception/world-state.js';
import { s4ArgsOf, worldAtFromSection, type SectionWorld } from './perception/section-world.js';
import type { WorldShape } from './perception/world-shape.js';
// F2：s6 的中间量 `g(d)`／`Δ_d` 取自**同一算式**（`layerContinuousStepDetail`；`emotionDimStep` 内部就是它的 `delta`），不另算第二份。
import { layerContinuousStepDetail } from './numeric/inertia-layer.js';
// 〔H45〕觉醒度：算式（纯函数）只有一份在 `numeric/awareness.ts`；本件只搬带外读数，判定在出话层。
import { computeAwareness } from './numeric/awareness.js';
// 〔H104·A-25〕「没醒 ⇒ 没听见」的唯一判定口（算式仍在 `core/reply.ts`，本件不复制）；写入闸用到它。
import { heardReadingOf } from './awareness-heard.js';
import type { HeardTurnReading } from './awareness-heard.js';
// 〔H104·A-19〕带宽系数：算式唯一一份在 `numeric/bandwidth.ts`；本件只把**记忆读写面**的读数带出去。
import { bandwidthCoefficientOf, memoryIoFaceOf } from './numeric/bandwidth.js';
import type { BandwidthFaceReading } from './numeric/bandwidth.js';
import type { AwarenessBand, AwarenessConfig, AwarenessData, AwarenessForced } from './numeric/awareness.js';
import { affectionOfEmotion, emotionDimStep, expressionProfileOf } from './segments/steps.js';
import { gateUserTurn } from './protection/refusal-turn-gate.js'; import { DeltaT } from './time.js';
// **W2 写入侧接线**（回合末）：新系统（潜意识层）的写入入口只在 `core/subconscious/turn-write.ts`，本件只搬事实。
import { WIRE_SPEAKER_HER, WIRE_SPEAKER_USER, wireTurnEnd, type TurnWriteReading } from './subconscious/turn-write.js';
// 〔H191·evw〕事件层的内容名词取法：**既有**词性表＋`nounFormsOf`（与话题层同一支，不新增表、不新造判据）。
import { nounFormsOf } from './subconscious/topic-index.js';
// **W3 读取侧接线**（回合首，影子对照）：只读状态 → 涌现文本 → 一行日志；〔H90·rw〕同一段文本**还**进材料（给说话）。
import { shadowRead, type ShadowReadReading } from './subconscious/shadow-read.js';
// 〔H90·rw〕涌现文本 ⇒ 一段材料（**只递字面**：不给结论、不带数字；空窗口显式写「（本轮无涌现）」）。
// 〔H94·cw2〕认知层当「解释模板」：材料件只读记忆（`MemoryReadView{get,ids}`）＋当前引用，产一段事实行。
import { buildCognitionMaterial } from './cognition/material.js';
import type { CognitionState } from './cognition/index.js';
// 〔H251〕**认知层（语言经验）**：一个表述 → 它该怎么被认。`lookup` 是**纯字符串三级检索**（精确／通配前缀／未命中），
// 排在句行为判定**之前**：能命中就不用猜（`team/spec-cognition-layer.md` §一）。本件只调纯函数，不读盘。
// 状态由初始化／装配侧读好经 `deps.cognitionLayer` 注入；**不给 ⇒ 这一段不发生**（读数一格不多）。
import { lookup as cognitionLookup, EMOTION_PUSH_DIMS } from './cognition-store.js';
import type { CognitionState as CognitionLayerState } from './cognition-store.js';
import { emergentMaterialOf, type EmergentMaterial } from './subconscious/emergent-material.js';
import type { AttentionWindow } from './subconscious/attention-window.js';
// 〔H244〕**期待落空**（跨轮）：判据与数值只在 `core/expectation-relapse.ts` 一份；本件只把调用方注入的期待表
// 在该轮 act 推动量算完之后判一次，并把 `relationPush` **加性**并入同一份推动量（不给 `deps.expectations`
// ⇒ 整段不发生、s5 读数一格不多，与改前逐字相同）。
import { judgeRelapse, type ExpectationVerdict, type RelationPush } from './expectation-relapse.js';
import type { Expectation } from './subconscious/model.js';
// 〔H99·F-07〕实时出文本只看 `m` 的注入面形状（`recall` 的既有接口）。
// 〔H139 订正〕「没走 m」的原因串**不再由本件写死**：改由读数 `ShadowReadReading.mErosion.notRunReason` 派生
// （原常量仍在 `m-read-path.ts:47`，`shadowRead` 未注入时如实交出）。
import type { RecallMErosion } from './subconscious/recall.js';
// 〔H139〕保留曲线参数：**数据件只在装配侧读**（子库层不自读，同 `turn-write.ts:212` 的 A2 纪律），
// 读好后交给 `shadowRead` 在体内拼 `mErosion` 注入面（见 `subconscious/shadow-read.ts` 文件头 H139 段）。
import { loadRetentionParams } from './numeric/retention-params.js';
// 〔H145·sw〕token 显著性档表：同样**只在装配侧读**（`core/salience-wire.ts` 把数据件读成 `SalienceTable`），
// 交给 `shadowRead({ salience })` → `mErosionInjectionOf` → `senseImportanceOrder` ⇒ 丢序主判据（四档）才真正生效
// （H142 遗留：`salience` 从未被传进去 ⇒ 全档 null、实盘丢序全部等于位置序）。
import { productSalienceReading } from './salience-wire.js';
import type { L4EmotionInput, L4MemoryInput } from './loop/l4-turn.js'; import type { TurnInput } from './turn.js'; import type { SemanticDimensionFilter } from './protection/dimension-wall.js';
import type { ClockSource } from '../ports/clock.js'; import type { Llm } from '../ports/llm.js'; import type { DiaryEntry, MemoryConfig, MemoryEntry } from '../types/memory.js'; import type { Resolved } from '../types/numeric.js';
import type { AscensionInput } from '../types/security.js'; import type { WorldObservation } from '../types/world.js';
// G1：**段产出的唯一交出点**＝`core/turn-context.ts:TurnContext`（本件只写、不改它的实现；写入口仍是恰 5 条）。
import type { TurnContext } from './turn-context.js';
// 〔R2／h34〕模块只认注入：成长参数与情绪十维表由**编排层（装配侧）**读数据件后给进去（缺 ⇒ 模块抛并点名）。
import { loadGrowthParams } from './memory/growth.js';
import { loadEmotionDimensions } from './prompt/render.js';
/** 16 段的名字（逐字照 `team/PIPE-CHECK.md` §二；`readings` 键＝`s1`…`s16`）。 */
export const PIPE_SEGMENTS = ['滑档', '建档', '编译', '感知', '评价', '情绪', '感情', '记忆写', '记忆读', '遗忘', '表达', '世界', '日记', '时间', '安全', '飞升'] as const;
/** 一节读数：**有产**（值）或**缺依据**（缺哪几项，逐条写明）。 */
export type Reading = { readonly status: 'produced'; readonly value: unknown } | { readonly status: 'missing'; readonly missing: readonly string[] };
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
export interface PipelineSnapshot extends TurnInput {
  readonly slide?: { readonly item: S5Item; readonly position: number }; readonly compile?: CompileInputs; readonly derived?: { readonly slots: readonly DerivedSlot[]; readonly inputs?: DerivedInputs };
  readonly observation?: WorldObservation; readonly appraisal?: { readonly dims: Readonly<Record<string, number>>; readonly importance: number }; readonly emotion?: Omit<L4EmotionInput, 'push' | 'coefficients'>;
  readonly coefficients?: EmotionKernelCoefficients; readonly memory?: L4MemoryInput; readonly retrieval?: Pick<MemoryConfig, 'retrievalThreshold' | 'activationDecayExponent' | 'usageBoost'>;
  /**
   * **〔H207〕情绪十维的入参**（`core/emotion10.ts`，比九维多一维 `emo_relief`）：`state`＝上轮的十维状态（九个持续维水平
   * ＋上轮瞬时惊讶，轮末 `clearInstant` 的产出即本轮入参）、`coeffs`＝六个推动维的**拉动系数**（**由调用方给**，本件不自定系数）。
   * 不给 ⇒ s6 记 missing（点名），唤醒也取不到 ⇒ 下游消费者拿不到数（不按 0 顶）。
   *
   * **键名为什么还叫 `emotion9`**：它是快照的**既有 API 名**（`h179`／`h190`／`h193` 等既有仪器与适配层都按这个名字给），
   * 改名只会把旧探针静默打空（`s6` 变 missing）而不改变任何算式。⇒ 名称保留、**类型与算式都是十维**；
   * 这里只有一处真值：`core/emotion10.ts`。
   */
  readonly emotion9?: { readonly state: Emotion10State; readonly coeffs: Emotion10Coeffs };
  /**
   * **〔H193〕趋近／疏离的入参：上一轮 s7 交出的感情当前值**（`aff_*` 六维，归一化 −1…1；
   * 键必须是感情层既有键，由 `core/emotion10.ts:approachOf`／`distanceOf` 逐键校验，缺键**原地抛错点名**）。
   *
   * - **为什么是「上一轮」**：感情当前值在本轮 **s7** 才算出来，情绪在 **s6** 推进 ⇒ 同轮取不到（强行取会把
   *   s6／s7 顺序拧过来）。这两维的时间尺度是秒–小时，滞后一轮可接受（所有者已定，本件不改顺序）。
   * - **不给 ⇒ 两维保持上轮值**（`applyDelta` 不拉这两维），s6 读数记 `source:'missing'` 并点名；
   *   **不按 0 顶、不猜**。给了但缺键 ⇒ 由算式抛（本件**不吞错**）。
   */
  readonly affectionPrevious?: Readonly<Record<string, number>>;
  /**
   * 〔R54·G12〕**逐感情维的「窗口统计值」**（`感情更新机制.md` §9.3 偏移量腿的输入）：
   * `偏移量 = (窗口统计值 − 当前值) × 漂移系数(#29 = 已批 0.03)`。
   * - **不给 ⇒ 漂移腿不发生**（s7 读数 `step.drift.applied=false` ＋ 原话 gap），只走回归腿（#30 = 0.02）；
   * - 谁给：入口按**情绪窗口统计**装配（`core/numeric/window-stats.ts` 的 `win_mean` 等四量）。
   *   ⚠️ 现状：窗口四根判定线在数据层**未载**（`参数清单.md:170`；R53 判 C 类）⇒ 产品入口**没有可给的窗口统计值**，
   *   本字段在 `/turn` 上是 `undefined`（如实留空，**不拿当前值／基线顶**）。接线点已就位：给值即生效。
   */
  readonly windowStat?: Readonly<Record<string, number>>;
  /**
   * 〔R60〕**驱动维的值**（现为 `{aff_longing: 0..1}`）：驱动维的驱动源读数，直接落 s7 的 `after`
   * （驱动维不进回归量／漂移腿；清单由数据件 `driver` 标记现读）。
   * - 谁给：入口每轮按**期待窗口**算（`adapters/expectation-wire.ts:advanceExpectations` ⇒
   *   `longingOf` 的两阶段值）；**零样本 ⇒ 不给**（`longing.status='missing'`），s7 把该维记进 `skipped`
   *   并带「无可算输入」——不按 0 顶、不借别的维。
   */
  readonly driverValues?: Readonly<Record<string, number>>;
  /**
   * 〔R87〕**期待结账的信任位移**（现为 `{aff_trust: ±δ}`）：期待**兑现／失约**结账时的那一笔。
   * - 谁给：入口每轮按期待台账算（`adapters/expectation-wire.ts:advanceExpectations` ⇒
   *   `trustSettlementOf`）；**没有新定论／只悬着 ⇒ 不给**（Δ=0），s7 读数 `step.expectation.applied=false`
   *   并带原话「这一轮没有期待结账」——不按 0 顶。
   * - 位置：与回归量／漂移腿／行为推动**并列的一条染色**（`composeDimension`）；**不动基线**（基线只由升核改）。
   */
  readonly expectationTrust?: Readonly<Record<string, number>>;
  /**
   * 〔R110·B-37／E-1〕**沉淀层给的逐维落点偏移**（感情六维，有符号，维单位）：`settle_d`
   * ⇒ 回归腿目标 `base → base + settle_d`（`core/numeric/affection-impact.ts` 的 `settle` 入参）。
   * - 谁给：入口每轮**只算一次**（`adapters/sediment-wire.ts:sedimentWireOf`：窗口样本
   *   `character.windowHistory` → `samplesFromWindow` → `sedimentOf`，`nowMs`＝本轮 `roundAt`），
   *   结果同时进 `/turn` 读数 `readings.sediment`；
   * - **不给 ⇒ 目标仍是 `base`**（s7 读数 `step.settle.applied=false` ＋ 原话「沉淀层没给这一轮的 settle」），
   *   与改前**逐位相同**；缺窗口／缺 settle-map／缺端点时入口**不给这一格**（读数点名缺什么，不按 0 顶）。
   * - 只含感情六维：驱动维（`aff_longing`）不由沉淀腿给（`settleOf` 的产出本来就只有六维）；
   *   `base` 与 13 轴一格不动（`assertBaseUnchanged` 照旧）。
   */
  readonly affectionSettle?: Readonly<Record<string, number>>;
  readonly diary?: { readonly library: readonly DiaryEntry[]; readonly date: string; readonly text: string }; readonly ascension?: AscensionInput;
  readonly recall?: { readonly library: readonly MemoryEntry[]; readonly atEpochSeconds: number };
  /**
   * **背景记忆的检索池**（段 9 的第 4 参）：触发词表＋裁定「高」对应的数值。
   * `input` **由本件按 `snap.sentence` 绑定**（相关性依据必须就是这一轮的句）⇒ 调用方不给 `input`。
   * 缺 ⇒ 库内 `kind:'world-background'` 条目只进 `backgroundSkipped`（不猜触发、不进注入；不发明数值）。
   */
  readonly background?: Omit<BackgroundRecallPool, 'input'>;
  /**
   * **世界的形状**（段 12 的唯一入参）：`{shape, seed}` —— 由**初始化确认**写进状态文件 `world` 块
   * （两维／种子／seedSource／描述／权重），每轮由适配层读回。**形状⇒状态**走 `perception/world-state.ts:worldAt`，
   * 本件**不另写公式**。不给 ⇒ 段 4／段 12 记 missing（不拿默认形状顶）。
   */
  readonly worldShape?: { readonly shape: WorldShape; readonly seed: string };
  /**
   * **断面世界块**（状态文件 `world` 块）：s4 两个入参的**唯一来源**——`section`（那一行世界断面）与
   * `anchor`（世界起点＝她的创生日，epoch 秒）。断面的产品路径没带 `anchor` ⇒ 段 4 只产 `k₀` 段
   * （`perception/section-world.ts` 头注），不拿 `now` 顶段号；此处给的是**覆盖口**，缺即按缺项处理。
   */
  readonly worldBlock?: SectionWorld;
  /**
   * **感知断面**（段 4）：五条敏感度式子＋N／门槛的输入。`previousAtEpochSeconds`＝上一轮的时刻（判「新的变化」用；
   * 首轮缺 ⇒ 无参照）。`section`（五项敏感度）只有调用方能给——**断面的产品路径没有这份来源** ⇒ 可不给：
   * 未给时段 4 仍照跑（环境描述取断面 `world.section`），只是**不计算注意判定、不调制**（`perceive` 的
   * `sectionUndetermined` 原样进 `s5.tuning.why`；不拿 0／0.5 冒充「没注意」）。
   */
  readonly percept?: { readonly previousAtEpochSeconds?: number | null; readonly section?: PerceptSection };
  /**
   * **〔H264→H265〕上一轮她说的那句话**（第一级的上下文；act 档「有无言外之意」模型的输入前缀）。
   *
   * - 给了（非空字符串）且 `act-judge-model.json` 带 `models.implicature` ⇒ 段 5 走
   *   `core/act-judge.ts:judgeActWithContext`：**只判有没有言外之意，不猜是什么**（`models.trueAct` 不参与），
   *   行为仍取字面判定；s5 读数多 `implicature`／`literal`／`literalAct` 三格。
   * - **给了但空串（首轮／快照取不到）** ⇒ 按「无」处理（行为＝字面判定），读数另记
   *   `implicatureNotRun` 点名原因（不静默当成「没有言外之意」）。
   * - **不给（`undefined`）⇒ 这一层不发生，s5 读数一格不多 ⇒ 与改前逐字相同（负控制）**；
   *   数据件缺 `models.implicature` ⇒ 同样一格不多（「不传模型」负控制）。
   * - 本件**不读状态文件**：上一轮她的话从哪来（会话历史／状态文件）是调用方的事。
   */
  readonly previousHerWords?: string;
  /**
   * **世界锚点＝她的创生日**（epoch 秒；所有者裁定）：段序号只能由「锚点＋前 k 段时长」推出
   * （`perception/world-segments.ts:segmentOf`）。**现从断面世界取**（`worldBlock.anchor`）；两处都没有 ⇒
   * 段 4 只产 `k₀` 段（`世界预设库.md` L132），缺依据写进 s4 读数——**不拿 `now` 顶、不猜日期**。
   */
  readonly worldAnchor?: number;
  /** **调制幅度**（`numeric/modulation.ts:ModAmplitude`：一档＝多少）。资产标 ⚠ 未定 ⇒ **无默认值**；缺 ⇒ 只产档、不落值。 */
  readonly modulationAmplitude?: ModAmplitude;
}
/** 〔H193〕趋近／疏离这一步的读数（随 s6 段交出；两个数就是本轮九维里的 `emo_approach`／`emo_distance`）。 */
export interface RelationImpulseReading {
  readonly approach: number;
  readonly distance: number;
  /** `previous-affection`＝由上一轮感情算出来的；`missing`＝没给上一轮感情 ⇒ **保持上轮值**（不按 0 顶）。 */
  readonly source: 'previous-affection' | 'missing';
  /** `missing` 时点名缺什么（给定时不写）。 */
  readonly why?: string;
}
/** 〔H268〕**出声的那一处**（`PipelineResult.memoryOut`）：两个渠道各自只带**事实与理由**，不带任何提示词指令。 */
export interface MemoryOut {
  readonly channel: 'recall' | 'impact';
  /** 检索（`channel:'recall'`）：谁问的／问了什么／给了几条（轨迹原样，来自 `deps.recallTrail`）。 */
  readonly trail?: RecallTrail;
  /** 冲击（`channel:'impact'`）：一次一条——碰到哪条旧事、当年多重、这一轮哪一维推了多少（`impact-push.ts:Impact`）。 */
  readonly impact?: Impact;
}
/** 编排结果：`readings` 每段一节；`missing` 列缺依据的段号（供入口 fail-closed 用）；
 *  `modulation`＝段 11 环境染色的落盘段（与 s5 `tuning` **同一个引用，非复制**）＋同回合 `nulls` 条目（写入校验按码判）。 */
export interface PipelineResult {
  readonly readings: Readonly<Record<string, Reading>>; readonly missing: readonly string[];
  readonly modulation: ModulationSegment; readonly modulationNulls: Readonly<Record<string, ModNull>>;
  /**
   * **读侧材料（同一份，只组一次）**——〔H268〕**默认 `null`**：心云常态静默（`team/spec-xinyun-tool.md` §二①），
   * 「每轮无条件装配三段」的路径已删；只有 `deps.assembleMemoryMaterial === true`（旧调用点兼容开关）时才组。
   * 说话侧本来就不读它（`core/reply.ts:56-58` 的 H106 塞口），故默认 `null` 不改变任何出声内容。
   * `null`＝本轮没有材料（静默默认／库文件不在／句子为空）——不是「空材料」。
   */
  readonly memoryMaterial: MemoryMaterial | null;
  /**
   * **〔H268〕本轮心云是否静默**（`team/spec-xinyun-tool.md` §二①「没有检索请求、没有冲击 ⇒ 一个字都不输出」）。
   * `true`＝本轮两个出口都没出声（**普通对话恒为 `true`**）；`false`＝有一处出声，内容见 `memoryOut`。
   */
  readonly memorySilent: boolean;
  /**
   * **〔H268〕出声的那一处**（`spec-xinyun-tool.md` §二②：出声必须带理由）。
   * `channel:'recall'`＝模型主动检索（读数来自 `deps.recallTrail`；**本件不自动检索**）；
   * `channel:'impact'`＝软件主动推的冲击（每轮最多一条，`deps.impactPush` 给了才算）。
   * 缺席（`undefined`）＝本轮静默——与 `memorySilent: true` 同义，不写空对象顶。
   */
  readonly memoryOut?: MemoryOut;
  /**
   * **〔H268〕出口一的工具面原样挂出**（`deps.retrievalTool` 给了才有）。
   * 上层在模型要问时调它；本件不调、也不装配任何材料。缺席＝没有可问的工具面。
   */
  readonly retrievalTool?: (input: RecallToolInput) => RecallToolResult;
  /**
   * **W2 写入侧的读数**（只报事实：加了几句／跳了几句／库内计数）；`undefined`＝本轮没接（`deps.subconscious` 未给）。
   * 与 16 段读数分开放：它不是管道的一段，不参与 `missing` 统计。
   */
  readonly subconscious?: TurnWriteReading;
  /**
   * **W3 读取侧的读数**（回合首影子对照：涌现文本＋各类计数，同一个对象也进了日志）；
   * `undefined`＝本轮没接（`deps.subconscious.shadowRead` 未给，或唤醒度两处都没有 ⇒ 见 `shadowReadNotRun`）。
   * 〔H90·rw〕它的 `emerged` 现在**还**经 `emergent-material.ts` 进「说话」侧材料（见 `emergentMaterial`）。
   */
  readonly shadowRead?: ShadowReadReading;
  /**
   * **〔H90·rw〕本轮没跑影子读取的原因**（`deps.subconscious.shadowRead` 给了但唤醒度无来源）。
   * 缺席＝跑了或不涉及。**不冒充「无涌现」**：没跑就是没跑，材料里不写任何标记。
   */
  readonly shadowReadNotRun?: string;
  /**
   * **〔H99·F-07〕本轮实时出文本没走 `m` 的原因**〔H139 订正：**由读数派生**，不再看 deps 给没给〕。
   * 值＝`ShadowReadReading.mErosion.notRunReason`：未注入（`M_EROSION_NOT_INJECTED_REASON`）或
   * **注入前置体检不过**（点名计数，如「缺 forgetting 4 条」）——两者都得留痕，不静默回退。
   * 缺席＝走了 `m`，或本轮根本没跑影子读取（那一支由 `shadowReadNotRun` 记）。
   * 「实时只看 `m`」（`team/spec-forgetting.md:36`）在产品链上**是否走成 m 由库的体检决定**：
   * 真库当前 4/4 条细节缺载荷 ⇒ 产品仍走台账（见 `app/reports/h139-retention-assembly.md`）。
   */
  readonly mErosionNotRun?: string;
  /**
   * **〔H90·rw〕给「说话」侧的涌现材料**（`subconscious/emergent-material.ts` 的产物；内存当轮，不落盘）。
   * `undefined`＝本轮没跑影子读取（同上）；空窗口 ⇒ `{text:'（本轮无涌现）', empty:true}`（**显式标记，不静默**）。
   * 材料正文另存一份在 `memoryMaterial.emergent`（出话层读的是那一份，不读本字段）。
   */
  readonly emergentMaterial?: EmergentMaterial;
  /**
   * **〔H89·aw〕本轮注意力窗口快照**（`subconscious/attention-window.ts` 的产物；**内存当轮**，不落盘）。
   * - `items`＝按份额降序的 `{pointId,share}`（供表达层取**全部**条目、编码重要性按 `share` 加权）；
   * - `focus`＝`items[0]?.pointId ?? null`（**派生不新值**）；
   * - **`undefined` 表示「本轮没调 `recall`」**（`deps.subconscious.shadowRead` 未给，或空线索被跳过）。
   *   「调过了没想起来」是**空窗口对象** `{items:[],focus:null}` —— 两者不许互换。
   * 与状态文件无关：不新增写入口、不加 `STATE_KEYS`（无合法持久化落点 ⇒ 只做当轮内存字段）。
   */
  readonly attentionWindow?: AttentionWindow;
  /**
   * **〔H45〕觉醒度的带外读数**（见 `AwarenessTurnReading`）：`runPipeline` **每轮都给**（不注入时 `status:'not-injected'`）。
   * 与 16 段读数分开放：它不是管道的一段，不参与 `missing` 统计，**也不进提示词**（`spec-clarity.md` L48–L49）。
   * `undefined` 只出现在「手写 `PipelineResult` 的判据替身」上（本件不产这种值）。
   */
  readonly awareness?: AwarenessTurnReading;
  /**
   * **〔H104·A-25〕「本轮听没听见」的机读读数**（`core/awareness-heard.ts`；每轮都给）：
   * 没醒 ⇒ `unheard:true`／`silent:true`／`refusal:false`／`text:''`，且**本轮不写记忆条目、不打情绪标签**。
   * 「之前的仍当没听见」＝**不回填**：本件不排队、不缓存未听见的句子（后续轮次也不补写）。
   */
  readonly heard?: HeardTurnReading;
  /**
   * **〔H104·A-19〕带宽系数（记忆读写面）的读数**：`deps.bandwidth` 给了才有；缺席＝未注入（不是「没降级」）。
   * 系数与另两处（`recall` 的窗口容量、出话层的输出组织）**同一个数**，核验口见 `numeric/bandwidth.ts`。
   */
  readonly bandwidth?: {
    readonly coefficient: number;
    readonly memoryIO: BandwidthFaceReading;
  };
  /**
   * **〔H207〕情绪十维读数**（本轮的十维状态与唤醒）：`s6` 产出过才有。
   * `arousal`＝`max(恐惧,怒,惊讶)`（含当轮惊讶，**舒缓不进**——松了口气是降下来，不是被激活）；
   * `nextState`＝**轮末 `clearInstant` 后**的状态（惊讶已清 ⇒ 次轮为 `null`），
   * 是下一轮 `snapshot.emotion9.state` 的入参。三个数值消费者（`memory/atom` 的唤醒、`heartbeat` 的档位、
   * `numeric/bandwidth` 的 `c = 1 − arousal`）都读这**同一个** `arousal`。
   *
   * **键名沿用 `emotion9`**（既有 API 名；理由见 `PipelineSnapshot.emotion9` 的注）。类型与算式是十维。
   */
  readonly emotion9?: {
    readonly levels: Emotion10Levels;
    readonly instantSurprise: number | null;
    readonly arousal: number;
    readonly nextState: Emotion10State;
    readonly pushes: Readonly<Record<string, number>>;
    readonly headrooms: Readonly<Record<string, number>>;
    /**
     * 〔H207〕**舒缓（第十维）的来路**：`value`＝本轮推进后的 `emo_relief`（缺该维取值时 `null`），
     * `source:'judged'` ＝ 评价层给了 `d_relief`（真推进）；`source:'missing'` ＝ **未判**（该维保持原值，`why` 点名原因）。
     * `pushed` ＝ `d_relief × coeff`（仅 `judged` 时有）——它**不进 `pushes`**（见下）。
     */
    readonly relief?: ReliefReading;
  };
}
/**
 * 〔H207〕舒缓维的读数（`s6` 产出）：`source` 只有两态，且 `missing` **必须**带 `why`。
 * **`missing` 不是「没有舒缓」**：是「这一轮没判」⇒ 该维保持原值，不补 0。
 */
export interface ReliefReading {
  readonly value: number | null;
  readonly source: 'judged' | 'missing';
  readonly why?: string;
  readonly pushed?: number;
}
const produced = (value: unknown): Reading => ({ status: 'produced', value });
const missing = (...items: readonly string[]): Reading => ({ status: 'missing', missing: items });
/**
 * 把一段读数**原样**写进回合对象（G1 的唯一写点）：形状用 G2 的 `SegmentDelivery`（`produced`／`gaps`／`value`），
 * 缺依据的段把 `Reading.missing` 逐条搬进 `gaps`（**不许空着**：空了由 `TurnContext` 自己抛，本件不代写原因）。
 * 同名段重复写由 `TurnContext` 抛错，本件不吞。
 */
function recordSegment(ctx: TurnContext | undefined, id: string, reading: Reading): void {
  if (ctx === undefined) return;
  ctx.setSegment(id, reading.status === 'produced'
    ? { produced: true, gaps: [], value: reading.value }
    : { produced: false, gaps: [...reading.missing] });
}
/** 跑完之后再交出（给「轮末才拿到回合对象」的调用方）：与本件的逐段写**同一条写入口**；同一回合只能用其一，否则重复写。 */
export function writeSegmentsInto(result: PipelineResult, ctx: TurnContext): TurnContext {
  for (const [id, reading] of Object.entries(result.readings)) recordSegment(ctx, id, reading);
  return ctx;
}

/**
 * 〔H244〕把**落空**的关系向度推动量以**加性**并入 act 推动量（与 act 推动同一量纲）。
 *
 * - `d_fear`／`d_acceptance`：act 推动量里**已有**的两维 ⇒ 逐维相加后按矩阵口径界 `[-1, 1]` 截断；
 *   基线缺这一维 ⇒ **抛错点名**（不按 0 顶：缺一维说明 act 档产出坏了，不是「这一维没推」）；
 * - `d_distance`（＝`emo_distance` 方向，见 `expectation-relapse.ts` 头注）：act 矩阵**不治理**这一维（行里没有），
 *   故合入值就是落空那一段（`[0, 1]` 是距离维的取值域）；它是**新增键**，本单只把它记进读数
 *   （s6 的 `emo_distance` 由 H193 `relationImpulse` 每轮按上一轮感情覆盖 ⇒ 这一维没有下游消费者，如实登记在报告）。
 *
 * 纯函数：不改入参、键顺序＝`base` 的字面顺序（新键 `d_distance` 追加在末尾）。
 */
/**
 * 〔H262〕两份推动量是否**逐维相同**（键集合 ∪ 逐位 `===`）：覆盖轨迹靠它判「这一段到底改没改值」。
 * 只用于读数（真改了才记一条 trail），不参与任何数值算式。
 */
function samePush(a: Readonly<Record<string, number>>, b: Readonly<Record<string, number>>): boolean {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const key of keys) if (a[key] !== b[key]) return false;
  return true;
}

function addPushOf(base: Readonly<Record<string, number>>, add: RelationPush): Readonly<Record<string, number>> {
  const out: Record<string, number> = { ...base };
  for (const dim of ['d_fear', 'd_acceptance'] as const) {
    const prev = out[dim];
    if (typeof prev !== 'number' || !Number.isFinite(prev)) {
      throw new Error(`[pipeline] 期待落空并入推动量：act 推动量缺维 ${dim}（不按 0 顶；act 档产出坏了）`);
    }
    out[dim] = clamp(prev + add[dim], -1, 1);
  }
  out['d_distance'] = clamp(add.d_distance, 0, 1);
  return Object.freeze(out);
}
/**
 * 〔H251〕**认知层命中给出的推动量**：`effect.emotion` 逐维原样落进「矩阵行同键集合」的推动量
 * （缺的维按 **0** 补：条目只声明它真推的那几维，不是「其它维没写＝缺依据」——这一条本身就是完整依据）。
 * 越界值按矩阵口径界截断（`surprise` 0…1，其余 −1…1，与 `act-modulate` 同一口径）；未知维 ⇒ **抛并点名**
 * （条目写错了维名不是「推 0」）。
 */
function cognitionPushOf(emotion: Readonly<Record<string, number>>, id: string): Readonly<Record<string, number>> {
  const out: Record<string, number> = { ...ZERO_PUSH };
  for (const [dim, value] of Object.entries(emotion)) {
    if (!(EMOTION_PUSH_DIMS as readonly string[]).includes(dim)) {
      throw new Error(`[pipeline] 认知层条目「${id}」的 effect.emotion 有未知维「${dim}」（只认 ${EMOTION_PUSH_DIMS.join('／')}；不按 0 顶）`);
    }
    out[dim] = dim === 'surprise' ? clamp(value, 0, 1) : clamp(value, -1, 1);
  }
  return Object.freeze(out);
}
/** 〔H251〕**全 0 推动量**（键集合＝矩阵行的键）：认知层「只有 style」命中时推动量形态仍与 act 推动量一致。 */
const ZERO_PUSH: Readonly<Record<string, number>> = Object.freeze(
  Object.fromEntries(EMOTION_PUSH_DIMS.map((dim) => [dim, 0])),
);
/** 缺项登记：`[是否在场, 缺项名]` → 缺项名表（在场的跳过）。 */
const lack = (pairs: readonly (readonly [boolean, string])[]): readonly string[] => pairs.filter(([ok]) => !ok).map(([, name]) => name);
const clamp = (value: number, low: number, high: number): number => Math.min(high, Math.max(low, value));
/** 评价材料里的数值块（`id=值｜…`）；空／缺 ⇒ `undefined`（由材料组装写明「材料缺失」，不替她补）。 */
const numberText = (values: Readonly<Record<string, number>> | undefined): string | undefined => {
  if (values === undefined) return undefined;
  const rows = Object.entries(values).map(([id, value]) => `${id}=${String(value)}`);
  return rows.length === 0 ? undefined : rows.join('｜');
};
/** 读侧材料的两条**产品路径**（`RUNTIME_MEMORY_FILE` 的唯一事实源是 `core/persist/paths.ts`，与
 *  `adapters/turn-assembly.ts` 转发的是同一个值；只给自跑换路径才覆盖）。 */
import { RUNTIME_MEMORY_FILE } from './persist/paths.js';
export const READ_SIDE_MEMORY_FILE = RUNTIME_MEMORY_FILE;
export const BACKGROUND_TRIGGERS_FILE = 'app/data/background-triggers.json';
/** 读一个 JSON 文件：缺 ⇒ `undefined`（不是错误）；坏 ⇒ 点名抛（不静默当空库）。 */
const jsonFileIfExists = (file: string): unknown => {
  if (!existsSync(file)) return undefined;
  try { return JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/u, '')); }
  catch (error) { throw new Error(`读侧材料：${file} 不是合法 JSON（${error instanceof Error ? error.message : String(error)}）`); }
};
/** 记忆库里的一张小抄 → `RecentSlip`（三格缺一给 `null`，由 `inject.ts` 点名抛，不代拟）。 */
const slipOfAtom = (atom: Record<string, unknown>): RecentSlip => ({
  id: typeof atom['id'] === 'string' || typeof atom['id'] === 'number' ? String(atom['id']) : null,
  when: typeof atom['when'] === 'number' ? atom['when'] : null,
  what: typeof atom['what'] === 'string' ? atom['what'] : null,
});
/**
 * **读侧总装（每轮一次）**：记忆库 → 一份 `MemoryMaterial`（三段：最近／命中／信条）。
 * 库文件不在／句子为空 ⇒ `null`（**不编内容**、不拿空串检索）；库坏 ⇒ 抛。式子在 `core/memory/inject.ts`，本件不重写。
 * 第 4 参 `currentArousal`＝本轮 `s3` 现算出的 `emo_arousal`（**她此刻的唤醒**）：只喂给初始种子条目
 * 「第一次被想起时才算」的情绪指纹（`初始化清单.md` §5.2；见 `memory/inject.ts:seedCellsOf`）。
 * 缺 ⇒ 与改前逐字相同（种子照旧判「缺 weight」、照旧点名）。
 * 〔H90·rw〕第 5 参 `emergent`＝潜意识层的涌现材料（**对话侧**，见 `subconscious/emergent-material.ts`）：
 * 原样进 `MemoryMaterial.emergent`（**不并入检索命中、不计入 1200 字口径**、不改 `zeroHit`）。
 * 〔H94·cw2〕第 6 参 `cognition`＝认知层注入（`PipelineCognitionDeps`）：用它＋**本轮这份 `entries`** 现搭一个只读视图
 * （只有 `get`／`ids`，不新增第二个记忆读口），产出一段**材料**进 `MemoryMaterial.cognition`（同样不计入 1200 字口径）。
 * 注入漏了写状态／槽位非法／原文空串 ⇒ `core/cognition/material.ts` 抛并点名（本件不兜底）；不给 ⇒ `null`。
 */
function readSideMaterialOf(sentence: string, now: number, files: PipelineDeps['readSide'], currentArousal?: number, emergent?: EmergentMaterial | null, cognition?: PipelineCognitionDeps): MemoryMaterial | null {
  const file = files?.memoryFile ?? READ_SIDE_MEMORY_FILE;
  const raw = jsonFileIfExists(file);
  if (raw === undefined || sentence.trim() === '') return null;
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new Error(`读侧材料：${file} 不是 JSON 对象`);
  const bag = raw as Record<string, unknown>;
  const rows = (key: string): readonly Record<string, unknown>[] => Array.isArray(bag[key]) ? (bag[key] as readonly Record<string, unknown>[]) : [];
  const entriesRaw = rows('entries');
  // `C1`（压缩执行层的**下游**）：压缩落库的回忆是 **§2.2 的 12 格**（`event`／`quote`／…），**没有 `text` 格**；
  // 旧条目（`mem-seed-*`）才有 `text`。改前这里硬要 `text` ⇒ **第一次压缩成功后，下一轮 `/turn` 当场 500**
  // （`读侧材料：…entries 里有条目缺 id／text（不代拟）`），破的正是「压了之后还能接着说话」。
  // 本处只做**字段名翻译**（`text ?? event`，同 `adapters/memory-store.ts` 的旧形状映射口径：只翻名、不造值）：
  // 两格都缺才点名抛。`event` 是 §2.2 里「发生了什么」那一格，不是本件现编的内容。
  const textOfEntry = (entry: Record<string, unknown>): string | null => {
    const text = entry['text'], event = entry['event'];
    if (typeof text === 'string' && text !== '') return text;
    if (typeof event === 'string' && event !== '') return event;
    return null;
  };
  const entries = entriesRaw.map((entry) => {
    const text = textOfEntry(entry);
    if (typeof entry['id'] !== 'string' || entry['id'] === '' || text === null) throw new Error(`读侧材料：${file} 的 entries 里有条目缺 id／text（也不带 §2.2 的 event ⇒ 不代拟）`);
    return { ...entry, text } as unknown as LibraryEntryView;
  });
  // 信条＝`tier:'creed'` 的条目（M-03：信条走信条段，不进检索池）；冲突状态库内暂无落点 ⇒ 本件不传（不猜测）。
  const creeds = entries.filter((entry) => entry.tier === 'creed').map((entry) => ({ id: entry.id, text: entry.text }));
  // 〔H94·cw2〕认知材料：**只读**视图（`get`／`ids`，签名上没有写入口）建在本轮这份 entries 上——
  // 不另读一次记忆库、不新增记忆读口。空集 ⇒ `null`（本轮没有这段材料，不写占位）。
  const cognitionText = cognition === undefined ? null : buildCognitionMaterial({
    state: cognition.state,
    ...(cognition.slots === undefined ? {} : { slots: cognition.slots }),
    view: {
      get: (memoryId: string) => {
        const hit = entries.find((entry) => entry.id === memoryId);
        return hit === undefined ? null : { id: hit.id, text: hit.text };
      },
      ids: () => entries.map((entry) => entry.id),
    },
  });
  const triggersBag = jsonFileIfExists(files?.backgroundTriggersFile ?? BACKGROUND_TRIGGERS_FILE);
  const triggers = typeof triggersBag === 'object' && triggersBag !== null && Array.isArray((triggersBag as Record<string, unknown>)['triggers'])
    ? ((triggersBag as Record<string, unknown>)['triggers'] as readonly unknown[]).filter((word): word is string => typeof word === 'string') : undefined;
  return assembleMemoryMaterial({
    sentence, now, entries, slips: rows('atoms').map(slipOfAtom), creeds,
    ...(triggers === undefined ? {} : { backgroundTriggers: triggers }),
    ...(currentArousal === undefined ? {} : { currentArousal }),
    ...(emergent === null || emergent === undefined ? {} : { emergent: emergent.text }),
    ...(cognitionText === null ? {} : { cognition: cognitionText.text }),
  }).material;
}

/** ① 评价输入的愉悦性偏移 ——〔H179 v4〕**随旧六维评价一并停用**：七个数里没有 `appr_pleasantness` 这一维，
 *  故本函数在 v4 路径上**没有调用点**（保留算式只作 v3 对照；不删，避免顺手改动旧口径的可用性证据）。
 *  `landed`＝**实际落点**（值真变了才是 true）。 */
export function withPleasantness(dims: Readonly<Record<string, number>>, delta: number): { readonly dims: Readonly<Record<string, number>>; readonly landed: boolean } {
  const key = 'appr_pleasantness'; const current = dims[key];
  if (delta === 0 || typeof current !== 'number' || !Number.isFinite(current)) return { dims, landed: false };
  const next = clamp(current + delta, -1, 1);
  return { dims: { ...dims, [key]: next }, landed: next !== current };
}
/** ② 数值基线：唤醒静息基线（`derived.inputs.vad.resting`，与负载同源）；缺基线 ⇒ 不代填（唤醒行本就 undetermined）。
 *  `landed`＝**实际落点**（delta＝0 ⇒ 没落值，false；缺基线 ⇒ false）。 */
function withArousalBaseline(derived: NonNullable<PipelineSnapshot['derived']>, delta: number): { readonly derived: NonNullable<PipelineSnapshot['derived']>; readonly landed: boolean } {
  const vad = derived.inputs?.vad; const resting = vad?.resting;
  if (delta === 0) return { derived, landed: false };
  if (resting === undefined || resting === null) return { derived, landed: false };
  const next = typeof resting === 'number' ? clamp(resting + delta, 0, 1) : { ...resting, arousal: clamp(resting.arousal + delta, 0, 1) };
  return { derived: { ...derived, inputs: { ...(derived.inputs ?? {}), vad: { ...(vad ?? {}), resting: next } } }, landed: true };
}
/**
 * **段 3 的当前值驱动**（本轮全量；本件不补缺维、不按 0 顶）。
 *
 * 本轮当前值在管道入参里有**两条承载**，来自同一份断面状态块 `character.emotion`：
 * - `snap.emotion.current`＝**段 6 的入参腿**：入口按「静息／区间／速率齐全」的维过滤
 *   （`adapters/preset-feed.ts:presetParams` 的 `emotions`）⇒ 本副本实测 **9 维**（缺 `emo_surprise`：`preset.values` 里没有它）；
 * - `snap.affection.emotion`＝段 7 入参类型的 `emotion` 位（`core/turn.ts:79-81`，**「本轮情绪十维取值」**）；
 *   入口**原样给断面当前情绪**（`adapters/snapshot-entry.ts:206`）⇒ 本副本实测 **10 维**（含 `emo_surprise`）。
 * 三量的算式只吃**当前值**（不需要静息／区间／速率）⇒ 驱动取两者之并：`emotion.current` 已有的维**以它为准**
 * （调用方显式覆盖 `pipeline.emotion` 时不被盖掉），缺的维由 `affection.emotion` 补。
 * 两处都没有的维 ⇒ 由算式逐条点名（`numeric/vad.ts:mass`／`arousalWithBaseline`），本件不代拟、不按 0 顶。
 * 注：`character.emotion` 是**状态**（每轮由段 6 写回），不是断面派生块。
 */
function currentValuesOf(snap: PipelineSnapshot): Readonly<Record<string, number>> | undefined {
  const fromEmotion = snap.emotion?.current;
  const fromAffection = snap.affection?.emotion;
  const merged = { ...(fromAffection ?? {}), ...(fromEmotion ?? {}) };
  if (Object.keys(merged).length > 0) return merged;
  return snap.state.emotion;
}

/** ③ 表达六维：句长区间 ×scale、三个标量 +Δ，全部钳到硬界 `[0,1]`（`变量定义` §3.1–3.6）。
 *  `landed`＝**实际落点**（四维里有任一项钳前钳后真不同；全 0 档＋scale=1 ⇒ false）。 */
function withExpressionTuning(result: ExpressionDerivationResult, steps: ModTargets['expression']): { readonly result: ExpressionDerivationResult; readonly landed: boolean } {
  const p = result.profile;
  const sentenceLength = { min: clamp(p.sentenceLength.min * steps.sentenceLengthScale, 0, 1), max: clamp(p.sentenceLength.max * steps.sentenceLengthScale, 0, 1) };
  const actionDensity = clamp(p.actionDensity + steps.actionDensityDelta, 0, 1);
  const selfDisclosure = clamp(p.selfDisclosure + steps.selfDisclosureDelta, 0, 1);
  const initiative = clamp(p.initiative + steps.initiativeDelta, 0, 1);
  const landed = sentenceLength.min !== p.sentenceLength.min || sentenceLength.max !== p.sentenceLength.max
    || actionDensity !== p.actionDensity || selfDisclosure !== p.selfDisclosure || initiative !== p.initiative;
  return { result: { ...result, profile: { ...p, sentenceLength, actionDensity, selfDisclosure, initiative } }, landed };
}

/**
 * **`headroom_d`（冲击判据 `r_d = push_d ÷ headroom_d` 的分母）**：`bounds[1] − current`＝到区间上界的余量。
 * ⚠️ **口径仓内无出处**（`c2` 报 §5-1；`b1`／`e1` 同记；全仓理论件 0 命中）：本件取这一式并标为**候选口径**
 * （与 `b1`／`c2`／`e1` 的探针同式），三条候选的读数差异见 `app/reports/f2-headroom.md` §6；口径方裁定后**只改这一处**。
 * 区间由调用方给（`preset-feed.ts` 从 `app/data` 的区间表读出）⇒ 本件不自造数值、不设默认值。
 */
export function headroomOfDimension(bounds: readonly [number, number], current: number): number {
  return bounds[1] - current;
}
/** 6 情绪：**5 的推动量**逐维一步（公式在 `segments/steps.ts:emotionDimStep`，本件只装配入参与缺项登记）。
 *  **F2**：同一维的中间量 `headroom／g／Δ` 与合成值一起交出（`g`／`Δ` 取 `layerContinuousStepDetail` 那一份，不重算）。 */
function stepEmotion(input: Omit<L4EmotionInput, 'push' | 'coefficients'>, push: Readonly<Record<string, Resolved<number>>>) {
  const values: Record<string, number> = {}; const undetermined: string[] = [];
  /** 逐维中间量；**给不出就如实留 `null` 并进 `intermediatesGaps`**（不按 0 顶），由轮末判冲击时点名。 */
  const intermediates: Record<string, { readonly headroom: number | null; readonly g: number | null; readonly delta: number | null }> = {};
  const intermediatesGaps: string[] = [];
  for (const [id, s] of Object.entries(push)) {
    const current = input.current[id]; const rest = input.resting[id]; const bounds = input.bounds[id]; const rate = input.decayRate[id];
    if (current === undefined || rest === undefined || bounds === undefined || rate === undefined || s.status !== 'resolved') { undetermined.push(id); continue; }
    const composed = emotionDimStep({ s: s.value, current, resting: rest, bounds, beta: input.beta, gain: input.gain, rate });
    if (composed.status !== 'resolved') { undetermined.push(id); continue; }
    // 中间量：`g`／`Δ` 与 `emotionDimStep` 内的 `layerContinuousStep` **同一份算式**（不另写一套）。
    const detail = layerContinuousStepDetail('emotion', { s: s.value, d: current - rest, beta: input.beta, gain: input.gain, rate });
    const headroom = headroomOfDimension(bounds, current);
    if (detail.status !== 'resolved') intermediatesGaps.push(`${id}:g／Δ 无定（${detail.reason}）⇒ 该维 stiffness／deltas 未写`);
    intermediates[id] = { headroom, g: detail.status === 'resolved' ? detail.value.g : null, delta: detail.status === 'resolved' ? detail.value.delta : null };
    values[id] = composed.value;
  }
  return { push, values, undetermined, intermediates, intermediatesGaps };
}
/** 8 记忆写：三输入 → 编码权重／初始激活（数值全由快照给）→ 条目追加进库；产不出条目即抛。 */
function writeEntry(environment: string, importance: number, memory: L4MemoryInput, sentence: string) {
  const triple = { emotionStrength: memory.emotionStrength, importance, cacheAttention: memory.cacheAttention };
  const activation = initialActivation(triple, { aMin: memory.aMin, span: memory.span });
  const library = writeMemory(memory.library ?? [], { id: memory.id, text: `${environment}｜用户说：${sentence}`, atEpochSeconds: memory.atEpochSeconds, memoryType: '情景', importance }, { initialActivation: activation.activation });
  const entry = library[library.length - 1];
  if (entry === undefined) throw new Error('记忆写入未产出条目（不静默当成功）');
  return { entry, library, encodingWeight: encodingWeight(triple), initialActivation: activation.activation };
}
/** 唤醒入参 → 读数（缺 ⇒ `null`：**不造名字、不自造 N、不自造跨轮计数**）。坏值 ⇒ 抛（契约违例不是缺项）。 */
function wakeReadingOf(deps: PipelineAwarenessDeps | undefined): AwarenessWakeReading {
  const name = deps?.nameForWake ?? null;
  const needed = deps?.stimuliNeeded ?? null;
  const soFar = deps?.stimuliSoFar ?? null;
  if (typeof name === 'string' && name.trim() === '') {
    throw new Error('[pipeline] 觉醒度的唤醒称呼给了空串：deps.awareness.nameForWake（不拿空串顶名字；没有就传 null）');
  }
  if (needed !== null && !(Number.isInteger(needed) && needed >= 1)) {
    throw new Error(`[pipeline] 觉醒度档 5 的「需几次」必须是 ≥1 的整数：stimuliNeeded=${String(needed)}（数值未载，由调用方给；没有就传 null）`);
  }
  if (soFar !== null && !(Number.isInteger(soFar) && soFar >= 0)) {
    throw new Error(`[pipeline] 觉醒度档 5 的「已累计次数」必须是 ≥0 的整数：stimuliSoFar=${String(soFar)}（跨轮计数由调用方给；没有就传 null）`);
  }
  return { name: typeof name === 'string' ? name.trim() : null, stimuliNeeded: needed, stimuliSoFar: soFar };
}

/**
 * **〔H45〕觉醒度的带外读数**（`runPipeline` 每轮算一次）：算式全在 `core/numeric/awareness.ts`（纯函数），
 * 本件**不做判定、不加偏移、不补 0**，只把 `Resolved` 三态搬出来：
 * 未注入 ⇒ `not-injected`；注入但测量值缺项 ⇒ `undetermined`（`reason` 点名缺哪一项）；算出 ⇒ `resolved`。
 */
function awarenessReadingOf(deps: PipelineAwarenessDeps | undefined): AwarenessTurnReading {
  const wake = wakeReadingOf(deps);
  if (deps === undefined) {
    return {
      status: 'not-injected', band: null, forced: null, continuous: null, wake,
      reason: '觉醒度未注入（deps.awareness 未给）⇒ 本轮不判「回不回」；行为与改前逐字相同',
    };
  }
  const computed = computeAwareness(deps.config, deps.data);
  if (computed.status !== 'resolved') {
    return { status: 'undetermined', band: null, forced: null, continuous: null, wake, reason: computed.reason };
  }
  const { band, forced, continuous } = computed.value;
  return { status: 'resolved', band, forced, continuous, wake, reason: null };
}

/** 跑一遍 1→16：每段调用既有实现件，产出统一落 `readings`；缺依据的段如实登记（不抛、不冒值）。 */
/** 〔计时〕可选分段计时口（只给读数，不参与判据；不给 ⇒ 一行不出，行为不变）。 */
export type SegmentTimingSink = (id: string, elapsedMs: number) => void;

export async function runPipeline(deps: PipelineDeps, snap: PipelineSnapshot): Promise<PipelineResult> {
  const awareness = awarenessReadingOf(deps.awareness);
  // 〔H104·A-25〕没醒 ⇒ 没听见：判定走唯一口（`core/awareness-heard.ts` → `core/reply.ts:awarenessReplyVerdict`）。
  // 本轮的话在下面的 s8 写入闸与回合末写入闸被丢弃（不回填）。
  const heard = heardReadingOf(awareness, snap.sentence);
  const r: Record<string, Reading> = {}; const startedAt = deps.clock.now(); const at = startedAt.epochSeconds;
  // 〔计时〕段与段之间的耗时（不给 sink ⇒ 什么都不做）
  let segMarkAt = Date.now();
  const markSeg = (id: string): void => {
    const sink = (deps as { onSegmentTiming?: SegmentTimingSink }).onSegmentTiming;
    if (sink === undefined) return;
    const segNowAt = Date.now();
    sink(id, segNowAt - segMarkAt);
    segMarkAt = segNowAt;
  };
  const ctx = deps.ctx; // 段写回口（不给 ⇒ 只回读数，一字不改旧路）
  const { slide, compile, derived, appraisal } = snap;
  r['s1'] = slide === undefined ? missing('滑档位：slide.item＋slide.position') : produced(offsetForItem(slide.item, slide.position));
  recordSegment(ctx, 's1', r['s1']);
  markSeg('s1');
  r['s2'] = compile === undefined ? missing('七步输入：compile') : produced(compileChain(compile));
  recordSegment(ctx, 's2', r['s2']);
  markSeg('s2');
  // 段 12 先算：**形状 ⇒ 某时刻的世界状态**（`perception/world-state.ts:worldAt`，不另写公式）；段 4 吃它的产出。
  // **s4 的两个入参从断面世界取**（`perception/section-world.ts`）：`section` ← 断面 `world.section`（断面没带
  // 这一格 ⇒ 由世界形状同一算式重算）；`worldAnchor` ← 断面 `world.anchor`。断面没有锚点 ⇒ **只产 k₀ 段**
  // （`世界预设库.md` L132「k₀ 常数 0」；不拿 `now` 顶段号、不猜日期），缺依据逐条写进 s4 读数。
  const shapeIn = snap.worldShape; const perceptIn = snap.percept;
  // 调用方显式给的 `worldAnchor` 优先于断面 `world.anchor`（两者都没有 ⇒ 只产 k₀ 段）。
  const worldBlock = snap.worldAnchor === undefined ? snap.worldBlock : { ...(snap.worldBlock ?? {}), anchor: snap.worldAnchor };
  const s4a = s4ArgsOf(shapeIn, worldBlock, at);
  const s4Gap = 'missing' in s4a ? s4a.missing : [];
  const worldNow: WorldState | undefined = shapeIn === undefined || 'missing' in s4a ? undefined
    : s4a.anchor !== null ? worldAt(shapeIn.shape, shapeIn.seed, at, s4a.anchor)
      : worldAtFromSection(shapeIn.shape, shapeIn.seed, at, s4a.weather);
  const previousAt = perceptIn?.previousAtEpochSeconds ?? null;
  const previous: WorldState | null = shapeIn === undefined || 'missing' in s4a || previousAt === null ? null
    : s4a.anchor !== null ? worldAt(shapeIn.shape, shapeIn.seed, previousAt, s4a.anchor)
      : worldAtFromSection(shapeIn.shape, shapeIn.seed, previousAt, s4a.weather);
  // 段 4 感知：**每轮跑一次**；判新基准＝上一轮的**真实时刻**（〔H39·FD·D-5〕改前传的是 `floor(previousAt/3600)`
  // 这个「小时格」序号 ⇒ 同一格里先后抽出的两条事件，后一条不会被发现；`hour` 只是 `world-events.ts` 的生成分辨率）。
  // 五项敏感度只有调用方能给（断面里没有）⇒ 未给时 `perceive` 不计算注意判定，环境描述用断面那一行文本。
  const perception = worldNow === undefined || 'missing' in s4a ? undefined
    : perceive({
      world: worldNow, previous, lastSeenEventAt: previousAt,
      ...(perceptIn?.section === undefined ? { sectionText: s4a.section } : { section: perceptIn.section }),
    });
  r['s4'] = perception === undefined || 'missing' in s4a ? missing(...s4Gap)
    : produced({ ...perception, s4Args: { section: s4a.source.section, anchor: s4a.source.anchor, notes: s4a.notes } });
  recordSegment(ctx, 's4', r['s4']);
  markSeg('s4');
  // 感知缺 ⇒ **整轮按 missing 抛**（`turn-cache-schema.json:modulation.note`）：不写 null 顶、不合成「未注意」。
  // 抛点放在段装配器（`modulationSegmentOf` 的 `missingInputs`）；其后的 throw 只保证类型收窄，正常到不了。
  if (perception === undefined) {
    modulationSegmentOf({ signal: null, section: null, amplitude: null, targets: null, landing: { appraisal: false, baseline: false, expression: false }, why: null, missingInputs: s4Gap });
    throw new Error(`[pipeline] s4 感知缺依据（${s4Gap.join('；')}）⇒ 整轮按 missing 抛（turn-cache-schema.json:modulation.note）`);
  }
  // ── 注意 ⇒ 调制（`numeric/modulation.ts` 的档×幅度；本件只装配入参与落点）：**未注意 ⇒ 不应用**。
  const sectionIn = perceptIn?.section ?? null;
  const signal = perception.modulation;
  const tuned = signal === null || sectionIn === null || snap.modulationAmplitude === undefined
    ? undefined : applyModulation(modulationOf(signal, sectionIn).steps, snap.modulationAmplitude);
  // 落点三键＝**实际落点**（默认 false，谁真落了值谁为 true；装配段前逐处覆写）。
  const landing = { appraisal: false, baseline: false, expression: false };
  // 每轮把「注意到什么、有没有真落值」如实登记（s5 的读数带出）；未落值即不落，不用 0 顶。
  // 〔R113〕幅度**仓内无来源**（`app/data` 里没有「一档＝多少」的取值表，`entry-pipeline.ts` 也标明只由调用方显式给）
  // ⇒ 缺振幅时**明写未载**：档照算、落值一个不给、不按 0 顶（读数原文＝`AMPLITUDE_MISSING_READING`，产品回执照抄）。
  const tuningWhy = signal === null ? (perception.sectionUndetermined ?? '感知层调制信号为 null（未注意世界）⇒ 不调制')
    : snap.modulationAmplitude === undefined ? `${AMPLITUDE_MISSING_READING}（ModAmplitude 无默认值）⇒ 只产档、不落值、不按 0 参与`
      : null;
  // ② 数值基线：唤醒基线吃 `baselineArousal`；段 3 因此排在感知之后（先感知 → 调制 → 再算基线）。
  const baseline = tuned === undefined || derived === undefined ? { derived, landed: false } : withArousalBaseline(derived, tuned.baseline.arousalDelta);
  landing.baseline = baseline.landed;
  // ── **情绪 v4（H179）＝评价七数 → 九维推进 → 唤醒 `max(九维)`**；〔H190〕七数改**本地优先** ──────────
  // 段 5 七数的来源：**本地优先**（一句话 ⇒ 七个数不再调云端）。
  // 0) 〔H233·单 A〕`deps.actDelta === true` ⇒ **第 0 档**：本机句行为判定（`core/act-judge.ts:actDeltaOf`）
  //    ＋ 矩阵查表得推动量，记 `source:'act'`；本档不碰下两档（本地服务／预录回复给了也不看、不联网）。
  // 1) `deps.appraisalDeltaLocal` 给了 ⇒ 先走本机常驻服务（`core/appraisal-delta-local.ts`），成功记 `source:'local'`。
  // 2) 本地失败 ⇒ **只有**同时给了旧 `appraisalDelta.reply`（预录云端回复）才解析它，记 `source:'cloud'`
  //    ＋ `fallbackReason`（本地错误原文）；**没有旧 reply 就抛**（不静默回退、不补 0）。
  // 3) 没给本地入口 ⇒ 旧 reply 分支照走（记 `source:'cloud'`）；两者都无 ⇒ s5 记 missing（不按 0 顶）。
  const deltaIn = deps.appraisalDelta;
  const localIn = deps.appraisalDeltaLocal;
  let delta7: AppraisalDelta | undefined;
  let deltaWhy: string | undefined;
  let deltaSource: 'act' | 'local' | 'cloud' | undefined;
  let fallbackReason: string | undefined;
  // 第 0 档的读数三件套（只在真走了 act 档时才有 ⇒ 其余路径的 s5 读数逐字不变）。
  let actReading: {
    readonly act: { readonly act: string; readonly force: string; readonly certainty: string };
    readonly row: Readonly<Record<string, number>>;
    readonly factors: { readonly forceFactor: number; readonly certaintyFactor: number };
    readonly push: Readonly<Record<string, number>>;
    readonly modulation: ReturnType<typeof modulationOfAct>;
  } | undefined;
  // 〔H262〕客观判断的第四项（表达情绪）：判了就有（含认知层强命中那几行 —— 客观判断与「她是谁」无关）。
  let actEmotion: EmotionId | undefined;
  // 〔H264→H265〕第一级的读数（**只在「上一轮她的话给了」且数据件带 `models.implicature` 时**才有一格 ⇒ 其余路径一格不多）。
  let actContext: ActContextJudgement | undefined;
  // 〔H262〕三段覆盖（认知层 → 增益 → 期待）的顺序闸与轨迹；只在 act 档有。
  let overlay: OverlaySequencer | undefined;
  // 〔H244〕期待落空的读数（只在「给了 `deps.expectations` 且真走了 act 档」时才有 ⇒ 其余路径一格不多）。
  let expectationReading: {
    readonly push: RelationPush;
    readonly pushMerged: Readonly<Record<string, number>>;
    readonly verdicts: readonly ExpectationVerdict[];
    readonly counts: Readonly<{ total: number; pending: number; relapsed: number; superseded: number }>;
  } | undefined;
  // 〔H251〕认知层（语言经验）的读数：**只在给了 `deps.cognitionLayer` 时**才可能有一格。
  // 不给 ⇒ 一格不多（其余路径的 s5 读数与改前逐字相同）；〔R67〕未命中另有 `cognitionMiss` 一格。
  let cognitionReading: {
    readonly id: string;
    readonly kind?: string;
    readonly hitBy?: string;
    readonly style?: string;
  } | undefined;
  let cognitionWeakHint: boolean | undefined;
  // 〔R67〕**未命中**那一格：只在「给了层、这次真查了、但没中」时出现（不给层 ⇒ 没有这一格）。
  let cognitionMiss: boolean | undefined;
  let pushSuppressed: boolean | undefined;
  // 〔H263〕感受层的三格读数（只在 `deps.actFeel` 给了、且极性真算出来时才有；不给 ⇒ 一格不多）。
  let polarityReading: Polarity | undefined;
  let actReadingSelection: ReadingSelection | undefined;
  let feelNotRun: string | undefined;
  // 〔R90〕矩阵位移（情感 → 情绪推动）的两格读数：`feelMatrix`（逐格 S／p／端点／位移 ＋ 缺格原因）／
  // `feelMatrixNotRun`（本段跑了但矩阵件未载或不可用时点名；**缺件不是错**，退回客观位移、不 500）。
  let feelMatrix: {
    readonly applied: boolean;
    readonly leg: 'emotion';
    readonly act: string;
    readonly cells: readonly {
      readonly dim: string; readonly read: readonly string[]; readonly endpoint: number;
      readonly p: number; readonly displacement: number; readonly basis: string;
    }[];
    readonly missing: readonly { readonly dim: string; readonly why: string }[];
    readonly push: Readonly<Record<string, number>>;
  } | undefined;
  let feelMatrixNotRun: string | undefined;
  /* 〔级联读数〕跨块可见：谁判的这条句行为。 */
  let actJudgedBy: 'local' | 'llm' | 'local-fallback' | undefined;
  /** 〔用户体验改进计划〕这一轮的判行结果（七行为／力度／确定性）——供 s5 读数原样带出。 */
  let actJudged: { readonly act: string; readonly force: string; readonly certainty: string; readonly emotion: string } | undefined;
  let actLlmGap: string | undefined;
  if (deps.actDelta === true) {
    // 〔H242〕数据件由初始化侧装载后注入；缺 ⇒ 抛错点名（main 侧不读文件、不静默回退到本地／云端两档）。
    const actData = deps.actData;
    if (actData === undefined) {
      throw new Error('[pipeline] s5 act 档缺 deps.actData（app/data 的 act-judge-model／act-weights／act-persona／act-relation／parameters 五件未装载）⇒ 由初始化侧 core/init/act-data.ts:loadActData(root) 装载并传 deps.actData；main 侧不读文件、不内置默认值');
    }
    /* ── ① 客观判断（与「她是谁」无关，换谁听都一样）────────────────────────────────
     * 七行为／力度／确定性／〔H262〕表达情绪 —— 四项一次判完（同一串特征、同一个模型文件的四个头）。
     * 推动量＝矩阵行 × 力度 × 确定性（`pushOfAct`）；人格/关系/期待都属**覆盖**，在下面按固定顺序落。
     * 判定／查表抛错 ⇒ 就地冒泡（空句、数据件缺项一律点名）：不按 0 顶、不静默回退到本地／云端。
     * 〔H264→H265〕**第一级**：上下文（`snap.previousHerWords`）＋数据件 `models.implicature` 都在 ⇒
     *   `judgeActWithContext` **只判有没有言外之意**；判「有」也**不换行为**（不猜真意行为，`models.trueAct` 不参与），
     *   底下是什么交给下面的感受层用极性去读（`_implicature` 三档）。
     *   缺上下文或缺那一格模型 ⇒ 按「无」处理 ⇒ 与改前逐字相同（负控制）。
     *   三态：**没给上下文（`undefined`）⇒ 这一层不发生、读数一格不多**（负控制）；
     *   **给了但空串（首轮／快照取不到）⇒ 按「无」处理，并在读数记 `implicatureNotRun` 点名**；
     *   给了非空 ⇒ 读数带 `implicature`／`literal`／`literalAct` 三格。
     */
    const contextOffered = snap.previousHerWords !== undefined;
    const contextReady = contextOffered && (snap.previousHerWords ?? '').trim().length > 0
      && actData.judge.models.implicature !== undefined;
    const contextJudged = judgeActWithContext(snap.sentence, contextReady ? snap.previousHerWords : undefined, actData);
    // 行为类别永远取字面（命中言外之意也不换）⇒ 查矩阵／乘系数与改前逐位相同。
    let judged = contextJudged.literal;
    /* 〔级联·所有者 2026-12-05〕本地判行「拿不准」（第一名与第二名分差 < 阈值）且有模型口 ⇒
     * 让模型补判一次。所有者口径：「规则不可用：主语变了，宾语变了，承前省略都没招」；
     * 「LLM 可以胜任，但成本延迟大」⇒ 只在这一档调，绝大多数句子仍走本地（0 ms、零成本）。 */
    actJudgedBy = 'local';
    const localVerdict = judgeActWithMargin(snap.sentence, actData);
    /* ── 判行分流（所有者 2026-12-05）──────────────────────────────────────────────
     * 「留着，但是先注释掉，用回退链直接走 LLM。等后面数据攒起来了，我们训练。」
     * 当前 `ACT_JUDGE_MODE='llm'`：每句直接问模型；本地判定只作失败回退。
     * 级联分支（本地先判、拿不准或判「平」才问模型）**保留在下面**，切 `ACT_JUDGE_MODE='cascade'` 即启用。 */
    const needsModelCheck = ACT_JUDGE_MODE === 'llm'
      || ((localVerdict.actMargin < ACT_MARGIN_THRESHOLD || localVerdict.act === '平')
        && ACT_JUDGE_MODE === 'cascade');
    if (needsModelCheck && deps.appraisal?.llm !== undefined) {
      try {
        const llm = await judgeActByLlm(snap.sentence, deps.appraisal.llm, {
          timeoutMs: 8000,
          ...(snap.previousHerWords === undefined ? {} : { context: snap.previousHerWords }),
        });
        judged = Object.freeze({
          act: llm.act,
          force: llm.force ?? judged.force,
          certainty: llm.certainty ?? judged.certainty,
          emotion: llm.emotion ?? judged.emotion,
        });
        actJudgedBy = 'llm';
      } catch (error) {
        actJudgedBy = 'local-fallback';
        actLlmGap = `低置信句（margin=${localVerdict.actMargin.toFixed(3)}）走模型判行失败 ⇒ 回退本地判定「${judged.act}」：${error instanceof Error ? error.message : String(error)}`;
      }
    }
    // 数据件没有那一格 ⇒ 读数一格不多（「不传模型」负控制）；给了上下文（含空串）且模型在 ⇒ 记读数。
    if (contextOffered && actData.judge.models.implicature !== undefined) {
      actContext = contextJudged;
    }
    const row = matrixRowOf(judged.act, actData);
    const factors = factorsOf(judged, actData);
    const objectivePush = pushOfAct(judged, actData).push;
    actEmotion = judged.emotion;
    actJudged = { act: judged.act, force: judged.force, certainty: judged.certainty, emotion: judged.emotion };
    let push: Readonly<Record<string, number>> = objectivePush;
    overlay = overlaySequencer();
    /* ── ②-a 认知层覆盖（第 1 段）────────────────────────────────────────────────
     * 〔H251〕**认知层前置查一次**（`team/spec-cognition-layer.md` §一：能命中就不用猜）：
     * 纯字符串三级检索，不调模型、不读盘。**不给 `deps.cognitionLayer` ⇒ 这次调用都不发生**。
     * 命中（强）⇒ 这一段**覆盖**客观判断：有 `effect.emotion` 就用它当推动量（不查矩阵、不做增益）；
     * 只有 `effect.style` ⇒ 推动量压成 0（`pushSuppressed:true`，不是「恰好吃了个 0」）。
     * 未命中／只有弱触发 ⇒ 这一段**不改值**（弱触发只提高警觉，spec §六）⇒ 轨迹里不留空壳条目。
     */
    overlay.enter('cognition');
  const cognized = deps.cognitionLayer === undefined ? undefined : cognitionLookup(deps.cognitionLayer, snap.sentence);
    const cogStrong = cognized !== undefined && cognized.status === 'hit' && cognized.strength === 'strong';
    let cognitionTookOver = false;
    if (cogStrong && cognized.entry.effect.emotion !== undefined) {
      const next = cognitionPushOf(cognized.entry.effect.emotion, cognized.entry.id);
      overlay.record({
        stage: 'cognition', status: 'applied', from: push, to: next,
        why: '强触发命中且条目有 effect.emotion ⇒ 用该条的 emotion 当推动量（覆盖客观判断的矩阵推动量）',
        detail: { id: cognized.entry.id, hitBy: cognized.hitBy, kind: cognized.entry.kind },
      });
      push = next;
      cognitionReading = { id: cognized.entry.id, hitBy: cognized.hitBy, kind: cognized.entry.kind };
      cognitionTookOver = true;
    } else if (cogStrong) {
      overlay.record({
        stage: 'cognition', status: 'suppressed', from: push, to: ZERO_PUSH,
        why: '强触发命中但条目只有 effect.style ⇒ 不产生推动（推动量被压成 0，只影响表达风格）',
        detail: { id: cognized.entry.id, hitBy: cognized.hitBy, style: cognized.entry.effect.style ?? '' },
      });
      push = ZERO_PUSH;
      cognitionReading = { id: cognized.entry.id, hitBy: cognized.hitBy, style: cognized.entry.effect.style ?? '' };
      pushSuppressed = true;
      cognitionTookOver = true;
    }
    // ④ 弱触发单独命中：只留标记，推动量仍是原判定（`cognitionWeakHint:true`）。
    //    强命中那几行**不记**这一格（`cognition` 已经说明了命中；强／弱同时给会让读数自相矛盾）。
    if (cognized !== undefined && cognized.status === 'hit' && !cogStrong) cognitionWeakHint = true;
    // ⑤ 未命中：查过但没中 ⇒ 留一格标记（推动量不变；不造条目、不改 strength 语义）。
    if (cognized !== undefined && cognized.status === 'miss') cognitionMiss = true;
    /* ── ②-a′ 感受（**认知层之后、增益之前**：所有者裁定的「拆 → 感受 → 覆盖」顺序）──────────────
     * 〔H263〕**状态影响评价的唯一接入点**：同一句客观含义，在「极性」这副有色眼镜下被读成不同的推动量。
     * - 极性只由**状态**算（`core/act-feel.ts:polarityOf`）：入参里没有句子、没有行为；
     * - 读法来自 `app/data/act-readings.json` 的端点（每格只有一个 `zero` 档，〔R91〕原 neg／pos 两档已删），
     *   推动量＝端点 × (2p − 1)（〔R90〕），不按档位硬切、不插值；
     * - 端点 `e` 取 `zero`（＝`act-weights.json` 现对应行，装载时逐位校验）；极性只作读数与叙述。
     * **不给 `deps.actFeel` ⇒ 这一整段不发生**，s5 读数一格不多（既有调用方逐字不变）。
     */
    if (deps.actFeel !== undefined) {
      const missingState = missingStateOf(deps.actFeel);
      if (cognitionTookOver) {
        feelNotRun = '认知层强命中已接管推动量（这份推动量不是客观判断的产物）⇒ 感受层不作用（顺序：认知层→拆→感受→增益）';
        overlay.recordFeel({ status: 'skipped', from: push, to: push, why: feelNotRun });
      } else if (missingState.length > 0) {
        // 缺十维或感情 ⇒ 极性算不出 ⇒ 该段不发生：**不按 0 顶、不默认中性**，在读数里点名。
        feelNotRun = `状态缺项（${missingState.join('；')}）⇒ 极性算不出 ⇒ 感受这一段不发生（不按 0 顶、不默认中性）`;
        overlay.recordFeel({ status: 'skipped', from: push, to: push, why: feelNotRun });
      } else {
        const felt = feelOfAct({
          act: judged.act, state: deps.actFeel, ranges: actData.ranges, readings: actData.readings,
          forceFactor: factors.forceFactor, certaintyFactor: factors.certaintyFactor,
          // 〔H265〕第一级命中 ⇒ 读法改从 `_implicature` 取（行为类别仍是字面那个，只读法换了）。
          implicature: contextJudged.implicature,
          // 〔R90〕矩阵件：数据件在 ⇒ 推动量＝端点 × (2p − 1)（p＝当前情感在 S 上的均值）；不在 ⇒ 这一格不传
          // （本段不作用，推动量退回端点位 × 力度 × 确定性）。
          ...(actData.matrix === undefined ? {} : { matrix: actData.matrix }),
        });
        polarityReading = felt.polarity;
        actReadingSelection = felt.reading;
        // 〔R90〕矩阵件的两态读数：**未作用**（未载／缺格／缺端点／读法维缺值 ⇒ 原话点名）与**作用了**（逐格读数）分开记。
        if (felt.matrix === undefined || felt.matrixWhy !== undefined) {
          feelMatrixNotRun = felt.matrixWhy ?? '矩阵件未作用（原因未登记）';
        } else {
          feelMatrix = {
            applied: true,
            leg: 'emotion',
            act: felt.matrix.act,
            cells: felt.matrix.cells.map((cell) => ({
              dim: cell.dim, read: cell.read, endpoint: cell.endpoint,
              p: cell.p, displacement: cell.displacement, basis: cell.basis,
            })),
            missing: felt.matrix.missing,
            push: felt.matrix.push,
          };
        }
        if (!samePush(push, felt.push)) {
          overlay.recordFeel({
            status: 'applied', from: push, to: felt.push,
            why: `状态 ⇒ 极性 p=${felt.polarity.value.toFixed(4)}${felt.polarity.neutral ? '（中性标记）' : ''} ⇒ 读法「${felt.reading.label}」（叙述）；推动量＝端点 × (2p−1) × 力度／确定性`
              + (felt.matrix === undefined || felt.matrixWhy !== undefined
                ? '；矩阵不可用 ⇒ 本段不作用（退回客观位移 e×力度×确定性）'
                : `；逐格：${felt.matrix.cells.map((cell) => `${cell.dim}(p=${cell.p.toFixed(3)},d=${cell.displacement.toFixed(6)})`).join('／')}`),
            detail: {
              polarity: felt.polarity.value, neutral: felt.polarity.neutral,
              reading: { act: felt.reading.act, label: felt.reading.label, name: felt.reading.name },
              ...(felt.matrix === undefined ? {} : {
                matrix: {
                  leg: felt.matrix.leg,
                  cells: felt.matrix.cells.map((cell) => ({ dim: cell.dim, read: cell.read, endpoint: cell.endpoint, p: cell.p, displacement: cell.displacement })),
                  missing: felt.matrix.missing,
                },
              }),
            },
          });
        }
        push = felt.push;
      }
    }
    /* ── ②-b 增益（第 2 段）──────────────────────────────────────────────────────
     * 〔H234〕**人格/关系调制**：`D 性格 × E 关系` 两张矩阵按轴位插值。
     * 〔H237·单 B〕改**逐维**：`增益_d = 1 + Σ_轴(系数_d − 1)`，推动量**逐维**乘本维增益；
     * **总乘子闸 [0.3, 2.0] 作废**（极端就是极端），仍按矩阵口径界逐维截断（见 `core/act-modulate.ts`）。
     * 关系参数取上轮感情当前值（`snap.affectionPrevious`）；性格参数取 `deps.personaParams`；缺值⇒该轴跳过并登记。
     * 认知层已接管时这一段**跳过并留痕**（口径一字未改：认知层给的推动量不再吃人格/关系增益）。
     */
    overlay.enter('gain');
    let modulation: ReturnType<typeof modulationOfAct> | undefined;
    if (cognitionTookOver) {
      overlay.record({
        stage: 'gain', status: 'skipped', from: push, to: push,
        why: '认知层已给出／压掉推动量（强命中）⇒ 增益不作用在这一份推动量上（H251 口径，本单不改）',
      });
    } else {
      modulation = modulationOfAct(judged.act, deps.personaParams ?? {}, snap.affectionPrevious ?? {}, actData);
      const modulated = applyActModulation(push, modulation);
      if (!samePush(push, modulated)) {
        overlay.record({
          stage: 'gain', status: 'applied', from: push, to: modulated,
          why: '人格（P1/P3/P4/P5）× 关系（S1–S6）逐维放大缩小：推动量逐维乘本维增益后按口径界截断',
          detail: {
            gainByDim: modulation.gainByDim, dominantDim: modulation.dominantDim,
            applied: modulation.applied, skipped: modulation.skipped,
          },
        });
      }
      push = modulated;
      actReading = {
        act: { act: judged.act, force: judged.force, certainty: judged.certainty },
        row, factors, push, modulation,
      };
    }
    // 〔H244〕**期待落空**（第 3 段）：act 推动量算完之后（增益已落）判一次落空，把 `relationPush` **加性**并入
    // 同一份推动量 ⇒ `pushForDelta`＝合入后的那一份（s6 吃的就是它）。`actReading.push` 仍是**合入前**的原值，
    // 读数里两格分开记（见 s5 的 `actPush`／`expectationPush`／`pushMerged`），便于复算与回放。
    // **不给 `deps.expectations` ⇒ 这一整段不发生**：`overlayOrder` 里就没有 `expectation`，轨迹一格不多。
    let pushForDelta: Readonly<Record<string, number>> = push;
    if (deps.expectations !== undefined) {
      overlay.enter('expectation');
      const relapse = judgeRelapse({ expectations: deps.expectations, now: at });
      const merged = addPushOf(pushForDelta, relapse.relationPush);
      overlay.record({
        stage: 'expectation', status: samePush(pushForDelta, merged) ? 'skipped' : 'applied',
        from: pushForDelta, to: merged,
        why: samePush(pushForDelta, merged)
          ? '期待表里这一轮没有落空的（全 pending／被顶掉）⇒ 不加这一笔'
          : '他留下未闭合的起、到期没等到回应 ⇒ 落空的关系向度推动量加性并入（distance↑、acceptance↓、fear↑）',
        detail: { relationPush: relapse.relationPush, verdicts: relapse.verdicts, counts: relapse.counts },
      });
      pushForDelta = merged;
      expectationReading = {
        push: relapse.relationPush, pushMerged: pushForDelta,
        verdicts: relapse.verdicts, counts: relapse.counts,
      };
    }
    // 映射回评价层口径：`d_acceptance` 已于 H192 退役（属关系向度）⇒ **不进** `delta`，只留在读数里；
    // 瞬时惊讶按 `AppraisalDelta` 的 0…1 口径截断（与 `emotion10.ts:applyDelta` 的 clamp 同一结果），原值留读数。
    const rawSurprise = pushForDelta['surprise'];
    delta7 = {
      d_joy: pushForDelta['d_joy'] as number,
      d_sadness: pushForDelta['d_sadness'] as number,
      d_disgust: pushForDelta['d_disgust'] as number,
      d_fear: pushForDelta['d_fear'] as number,
      d_anger: pushForDelta['d_anger'] as number,
      ...(typeof pushForDelta['d_relief'] === 'number' ? { d_relief: pushForDelta['d_relief'] } : {}),
      surprise: typeof rawSurprise === 'number' ? Math.min(1, Math.max(0, rawSurprise)) : null,
    };
    deltaSource = 'act';
  } else if (localIn !== undefined) {
    try {
      delta7 = (await inferAppraisalDeltaLocal(snap.sentence, localIn)).delta;
      deltaSource = 'local';
    } catch (error) {
      if (deltaIn === undefined) throw error; // 判据②：服务不可用且无预录回复 ⇒ 整轮 reject，错误原文含 s5／URL／cause
      fallbackReason = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
    }
  }
  if (delta7 === undefined && deltaIn !== undefined) {
    try { delta7 = parseAppraisalDelta(deltaIn.reply); deltaSource = 'cloud'; } catch (error) {
      deltaWhy = `评价七数解析失败（原文原样上报，不改写）：${error instanceof Error ? error.message : String(error)}`;
    }
  }
  if (delta7 === undefined && deltaIn === undefined && fallbackReason === undefined) {
    deltaWhy = '评价七数：deps.appraisalDeltaLocal（本机服务）或 deps.appraisalDelta.reply（预录回复；六推动量 −1…+1 ＋瞬时惊讶 0…1／null）';
  }
  // 〔H192〕**编码器输出降为六数**（五个 Δ ＋ 瞬时惊讶）：`d_acceptance` 不再是句子拉动维，
  // 是关系向度（设计 `变量定义.md:463` 第五对）⇒ 本段不再有「恒 0／未判」策略，也不再改写出口；
  // 接纳由 `core/emotion10.ts:acceptanceOf`（感情＋当前情绪）算。s6 吃的就是这份六数（＋可选 `d_relief`）。
  const delta6: AppraisalDelta | undefined = delta7;
  // 〔H207〕十维一步：`applyDelta`（六推动维 `level += d×coeff`，clamp 0–1；惊讶只写当轮字段）；
  // 轮末 `clearInstant` ⇒ `emo10Next`（下一轮入参）；唤醒＝`arousalOf`（`max(恐惧,怒,惊讶)`，舒缓不进）。
  const emo10In = snap.emotion9;
  let emo10: Emotion10State | undefined;
  let emo10Why: string | undefined;
  // 〔H237·单 C〕s6 的**动力学读数**：只在 `deps.dynamicsParams` 给了时才有这一格（不给 ⇒ 与改前逐字相同）。
  let dynamicsReading: ReturnType<typeof dynamicsReadingOf> | {
    readonly status: 'undetermined' | 'missing'; readonly why: string;
  } | undefined;
  if (delta6 === undefined) {
    emo10Why = '上游评价（s5）未产出 ⇒ 十维不推进';
  } else if (emo10In === undefined) {
    emo10Why = '情绪十维入参：emotion9（上轮 state ＋ 六个拉动系数 coeffs；系数由调用方给，本件不自定）';
  } else if (deps.dynamicsParams === undefined) {
    // **负控制**：不传动力学参数 ⇒ 与改前逐字相同（一行不多、一式不改）。
    emo10 = applyDelta(emo10In.state, delta6, emo10In.coeffs);
  } else {
    const resolved = resolveEmotionDynamics(deps.dynamicsParams);
    const resting = deps.dynamicsParams.resting ?? snap.emotion?.resting;
    if (resolved.status !== 'resolved') {
      dynamicsReading = { status: 'undetermined', why: resolved.reason };
      emo10 = applyDelta(emo10In.state, delta6, emo10In.coeffs);
    } else if (resting === undefined) {
      dynamicsReading = {
        status: 'missing',
        why: '静息水平未给：deps.dynamicsParams.resting 与 snapshot.emotion.resting 都没有 ⇒ 算不出位移 d=current−resting（不按 0 顶）',
      };
      emo10 = applyDelta(emo10In.state, delta6, emo10In.coeffs);
    } else {
      const gaps = missingRestingOf(delta6, resting);
      if (gaps.length > 0) {
        dynamicsReading = {
          status: 'missing',
          why: `静息水平缺维：${gaps.join('、')}（位移 d=current−resting 无基线 ⇒ 不猜；本轮回退 applyDelta）`,
        };
        emo10 = applyDelta(emo10In.state, delta6, emo10In.coeffs);
      } else {
        // 〔H260〕**按绝对时间回落**：Δt 三路来源（显式 → 上一轮时刻 → 标称 1 轮，缺项点名）；
        // P2 只进乘数 m(t)（t=0.5 ⇒ 精确 1.0）；随后逐维「先降后推」。
        const halfLife = resolveEmotionHalfLife(deps.dynamicsParams);
        const decayDelta = resolveDecayDelta({
          explicitSeconds: deps.decayDeltaSeconds,
          previousAtEpochSeconds: snap.percept?.previousAtEpochSeconds ?? null,
          atEpochSeconds: at,
          nominalSecondsPerRound: halfLife.nominalSecondsPerRound,
        });
        const stepped = stepEmotionByAbsoluteTime({
          state: emo10In.state, delta: delta6, coeffs: emo10In.coeffs, resting,
          dynamics: resolved.value, halfLife, decayDelta,
        });
        emo10 = stepped.state;
        dynamicsReading = dynamicsReadingOf(resolved.value, stepped.reading);
      }
    }
  }
  // ── 〔H193〕**趋近／疏离**：由**上一轮感情**定（滞后一轮；顺序约束已定，不改 s6／s7 次序）──────────────
  // 落点选择＝「s6 之后（推进算式 `applyDelta` 已算完）、s7 之前」，具体插在 `clearInstant`／唤醒／s6 读数之前，理由两条：
  // ① **单一事实源**：s6 读数、`nextState`、s7 的上游十维、表达上游、唤醒必须是**同一份**十维。若放在 s7 之后再覆盖，
  //    s6 读数里的两维就与 `nextState` 不一致（要么二次改写已交出的读数，要么同时存在两份真值）；
  // ② 唤醒在覆盖**之后**算 ⇒ 判据「把趋近／疏离推满，唤醒不变」是对**最终值**的负控制，不是对中间值。
  // 算式（含系数）只在 `core/emotion10.ts`：本件只装配入参、只覆盖这两维，一字不改系数。
  // 感情层缺键 ⇒ `approachOf`／`distanceOf` **原地抛错点名**（外层不接、不按 0 顶 —— 缺一份感情＝没判，不是「零冲动」）。
  let relationImpulse: RelationImpulseReading | undefined;
  if (emo10 !== undefined) {
    const affPrev = snap.affectionPrevious;
    if (affPrev === undefined) {
      // 不给上一轮感情 ⇒ **保持上轮值**：`applyDelta` 不拉这两维，这里一字不改；如实记 `missing` 并点名。
      relationImpulse = Object.freeze({
        approach: emo10.levels.emo_approach, distance: emo10.levels.emo_distance, source: 'missing' as const,
        why: '上一轮感情当前值未给：snapshot.affectionPrevious（趋近／疏离不按 0 顶、不猜 ⇒ 保持上轮值）',
      });
    } else {
      const approach = approachOf({ affection: affPrev, levels: emo10.levels });
      const distance = distanceOf({ affection: affPrev, levels: emo10.levels });
      relationImpulse = Object.freeze({ approach, distance, source: 'previous-affection' as const });
      emo10 = Object.freeze({
        levels: Object.freeze({ ...emo10.levels, emo_approach: approach, emo_distance: distance }) as Emotion10Levels,
        instantSurprise: emo10.instantSurprise,
      });
    }
  }
  const emo10Next = emo10 === undefined ? undefined : clearInstant(emo10);
  const arousal10 = emo10 === undefined ? undefined : emotion10ArousalOf(emo10);
  // 〔H207〕`pushes` 是**激活推动量**（与 `arousal` 同口径）：`emo_relief` **不进**（判据②：把 `d_relief` 推到最大，
  // `arousal` 与 `pushes` 都不得变化——舒缓不是激活）。舒缓自己的推动量在 `relief.pushed` 单项报出，不隐瞒。
  const pushes10Raw = delta6 === undefined || emo10In === undefined ? undefined : pushesOf(delta6, emo10In.coeffs);
  const pushes10 = pushes10Raw === undefined ? undefined : Object.freeze(Object.fromEntries(
    Object.entries(pushes10Raw).filter(([dim]) => dim !== 'emo_relief'),
  ));
  const headrooms10 = emo10 === undefined || emo10In === undefined ? undefined : headroomsOf(emo10, emo10In.state.levels);
  /* 〔所有者 2026-12-05〕**冲击＝一次全系统信号**（从评价层发出，只影响当前轮次）：
   * 唯一出口 `core/numeric/shock.ts:judgeAppraisalShock`（`r_d = push_d ÷ headroom_d`）。
   * 本轮消费者（记忆原子／情感冲击位移／信念门）都读这一份，不各自再判一次。 */
  const shock10 = pushes10 === undefined || headrooms10 === undefined
    ? undefined
    : judgeAppraisalShock({ pushes: pushes10, headrooms: headrooms10 });
  // ── 〔H207〕**舒缓的来路**：`d_relief` 在评价层里是可选键；缺 ⇒ **未判**（该维保持原值），不补 0、不当「没有舒缓」──
  let relief: ReliefReading | undefined;
  if (emo10 !== undefined && delta6 !== undefined) {
    const d = delta6[RELIEF_KEY];
    const level = emo10.levels.emo_relief;
    const value = typeof level === 'number' && Number.isFinite(level) ? level : null;
    if (typeof d === 'number' && Number.isFinite(d)) {
      const coeff = emo10In?.coeffs.emo_relief;
      relief = Object.freeze({
        value, source: 'judged' as const,
        ...(typeof coeff === 'number' && Number.isFinite(coeff) ? { pushed: d * coeff } : {}),
      });
    } else {
      relief = Object.freeze({
        value, source: 'missing' as const,
        why: '评价层未给 d_relief（本机编码器 `_models/emotion-delta-v2` 只出 6 个数：五个 Δ ＋ surprise，没有舒缓头）'
          + ' ⇒ 该维**未判**：不推进、保持原值；不补 0（补 0 ＝ 把「没判」说成「没有舒缓」，这一维就永远是 0，等于假上线）',
      });
    }
  }
  // 十维原样（含当轮惊讶，瞬时维只出现在本轮这一份取值里）。
  const levels10withSurprise: Readonly<Record<string, number>> | undefined = emo10 === undefined
    ? undefined
    : { ...emo10.levels, ...(emo10.instantSurprise === null ? {} : { [INSTANT_DIM]: emo10.instantSurprise }) };
  // 段 3：**派生量现算**（读侧不再从断面读派生表）。改前只吃 `derived.slots`（入口从不给 ⇒ 恒 missing ⇒ 组话抛
  // 「组话缺派生量」⇒ `/turn` 500）；改后三量走 `core/derive/` 的现算入口 `derivedRowsLive`——驱动＝**本轮当前值全量**
  // （`currentValuesOf`：`emotion.current` 的维优先，缺维由 `affection.emotion`（本轮情绪十维取值）补），
  // 唤醒的负载／静息基线取单一事实源 `app/data/vad-loads.json`。**缺一即抛**（点名哪条派生量、由哪个输入算不出）；
  // 当前值整份缺 ⇒ 该段记 missing（上游没有，不按 0 顶）。**数值口径一字未改**：算式仍在
  // `compile/derived-current.ts`。直通 `derived.slots`（`body.pipeline.derived`）在时仍走原路，一个数不改（对照口保留）。
  const s3Now = derivedRowsLive({
    values: currentValuesOf(snap),
    ...(baseline.derived === undefined ? {} : { slots: baseline.derived.slots, ...(baseline.derived.inputs === undefined ? {} : { inputs: baseline.derived.inputs }) }),
  });
  // 〔H179 v4〕**`emo_arousal` 一行改由 `max(九维)` 供给**（不给九维 ⇒ 原行照旧、不覆盖：旧口径可对照，不静默换数）。
  const s3Rows = s3Now.status === 'missing'
    ? undefined
    : arousal10 === undefined
      ? s3Now.rows
      : s3Now.rows.map((row) => row.id !== 'emo_arousal'
        ? row
        : { ...row, status: 'computed' as const, value: arousal10, reason: 'emo_arousal = max(恐惧,怒,惊讶)（H207 十维：舒缓不进唤醒；不再走唤醒负载表）', blocker: null });
  r['s3'] = s3Rows === undefined ? missing(...(s3Now.status === 'missing' ? s3Now.missing : [])) : produced(s3Rows);
  recordSegment(ctx, 's3', r['s3']);
  markSeg('s3');
  // 段 9 的检索**先算**：理论顺序「记忆在评价之前」（`变量定义.md` L49）⇒ 评价材料要带「检索到的记忆」。
  // 检索只吃快照（库／时刻／配置／背景池），不依赖任何上游段产出 ⇒ 上移不改语义，段 9 复用同一份结果。
  const rc = snap.recall; const retr = snap.retrieval;
  // 段 9 的第 4 参：背景记忆检索池（`input` 绑定本轮句子；缺 ⇒ 不改检索语义）。
  const bg = snap.background === undefined ? undefined : { ...snap.background, input: snap.sentence };
  const found = rc === undefined || retr === undefined ? undefined : { retrieval: retrieve(rc.library, rc.atEpochSeconds, retr, bg), library: rc.library, retr, at: rc.atEpochSeconds };
  // 段 5 评价（v4・**七个数**）：〔H190〕七数优先由本机服务（`deps.appraisalDeltaLocal`）给，旧 `deps.appraisalDelta`
  // 是**预录回复**的兼容口（本件从不自己拼提示词、从不联网到云端）；解析失败只让**这一段**记 missing（点名原文），
  // 不冒泡吞掉其它段读数（不补 0、不猜数）；本地服务失败且无预录回复 ⇒ 整轮 reject（见上）。
  // **读侧总装（每轮一次）**：材料只在这里组一份 —— 「说话」（`PipelineResult.memoryMaterial`）吃这一份。
  // 第 4 参＝本轮**唤醒**（v4＝`max(九维)`，见上；取不到则退回 s3 现算的 `emo_arousal` 行，仍无 ⇒ 不给）。
  // s3 没算出「唤醒」这一行 ⇒ 不给（`undefined`），不按 0 顶、不拿别的维凑。
  const arousalNow = arousal10
    ?? (s3Now.status === 'missing'
      ? undefined
      : s3Now.rows.find((row) => row.id === 'emo_arousal' && row.status === 'computed')?.value ?? undefined);
  // ── **W3 读取侧接线（〔H90·rw〕移到 s3 之后）** ────────────────────────────────
  // 判据全在 `core/subconscious/shadow-read.ts`（点亮／扩散／窗口／交叉确认／可读度过滤都在 `recall.ts`）；
  // 这里只把**本轮这句话**当线索递过去。读取侧**只读**（不写状态、不改台账），唯一副作用是追加一行日志。
  // **次序**：`recall` 的 `arousal` 是必填的，而它只能由 s3 现算（`arousalNow`）——改前在 s3 之前调，
  // 产品链上根本没有唤醒度可给 ⇒ 整段不跑。现在：调用方显式给了 `arousal` 就用它，否则用 `arousalNow`；
  // **两者都没有 ⇒ 不调**，把原因记在 `shadowReadNotRun`（**不冒充「无涌现」**，也不拿别的维凑）。
  // 日志落点沿用 `logFile`（缺即抛：影子对照的产出只有日志，没落点＝静默）。
  const shadowWire = deps.subconscious?.shadowRead;
  let shadowNotRun: string | undefined;
  let mErosionNotRun: string | undefined;
  let shadowReading: ShadowReadReading | undefined;
  if (shadowWire === undefined) {
    // 整格没给：与改前逐字相同（不做影子读取），也不是缺口 ⇒ 不记原因。
  } else if (shadowWire.arousal === undefined && arousalNow === undefined) {
    shadowNotRun = 'W3 影子读取未跑：deps.subconscious.shadowRead.arousal 未给，且本轮 s3 没算出 emo_arousal（唤醒度无来源 ⇒ 不调 recall，不冒充「无涌现」）';
  } else {
    const wire = deps.subconscious as SubconsciousWireDeps;
    if (wire.logFile === undefined) {
      throw new Error('[pipeline] W3 影子读取没有日志落点：deps.subconscious.logFile 未给（影子对照的产出只有日志，不静默）');
    }
    // 〔H139〕注入面：给了 `mErosion` 就用它（调用方显式优先，原行为）；没给 ⇒ **装配侧读好曲线参数交下去**，
    // 由 `shadowRead` 在体内体检＋拼注入面。数据件只在本层读（同 `growthParams: loadGrowthParams()`），子库层不自读。
    // 〔H99·F-07 → H139 订正〕「没走 m」的原因**改由读数派生**（下面一行）：写死的「未注入」会与体检不过的原因相反。
    shadowReading = shadowRead({
      stateFile: wire.stateFile, now: at, clue: snap.sentence,
      arousal: shadowWire.arousal ?? (arousalNow as number), logFile: wire.logFile,
      ...(shadowWire.mErosion === undefined
        // 〔H150·mw〕合并词的定档查口与档表**同一份读数**（`productSalienceReading()` 只取一次缓存）：
        // 档表查不到的意群再问「主体名词的档」（本体 `core/memory/compound-tier.ts:resolveCompoundTier`）。
        ? {
          retentionParams: loadRetentionParams(),
          salience: (deps.salienceReading ?? productSalienceReading()).salience,
          compoundTierOf: (deps.salienceReading ?? productSalienceReading()).compoundTierOf,
        }
        : { mErosion: shadowWire.mErosion }),
    });
    mErosionNotRun = shadowReading.mErosion.notRunReason ?? undefined;
  }
  // 涌现 ⇒ 一段材料（**只递字面**；空窗口 ⇒ 显式标记）。没跑读取 ⇒ `null` ⇒ 材料里不出现该段（不静默冒充）。
  const emergentMaterial = emergentMaterialOf(shadowReading);
  // ── 〔H268〕**心云工具化：静默默认** ──────────────────────────────────────────────
  // 改前：每轮无条件 `readSideMaterialOf(...)`（装配三段材料），而说话侧根本不读（`core/reply.ts:56-58`）⇒ 白做。
  // 改后：**不装配**；`memoryMaterial` 恒 `null`，只有旧调用点显式写 `deps.assembleMemoryMaterial === true` 才组那一份。
  // 「要不要出声」只由两个出口决定（检索由上层问；冲击下面每轮算一次），与材料装配无关。
  const memoryMaterial = deps.assembleMemoryMaterial === true
    ? readSideMaterialOf(snap.sentence, at, deps.readSide, arousalNow, emergentMaterial, deps.cognition)
    : null;
  const noticedLines = perception === undefined ? [] : [
    ...perception.noticedChanges, ...perception.spaceNoticed,
    ...(perception.modulation === null ? [] : [`天气＝${perception.modulation.weather}`, `时段＝${perception.modulation.daypart}`]),
  ];
  // 〔H190〕s5 读数写明**走了哪条**：`source:'act'`（句行为判定，第 0 档）／`source:'local'`（本机编码器）／
  // `source:'cloud'`（预录云端回复；本地失败而回退时另带 `fallbackReason`＝本地错误原文）。〔H192〕`undetermined` 已摘除：
  // `d_acceptance` 不属本层（改关系向度）⇒ 六数里没有「恒 0 未判」这一项。
  // 〔H233·单 A〕act 档另带四格（其余路径**一格都不多**，逐字不变）：`act` 行为三元组／`actMatrixRow` 矩阵行原样（未乘系数）／
  // `actFactors` 两条系数／`actPush` 推动量（含 `d_acceptance` 与 `surprise` 原值，便于逐格复核）。
  // 〔H237·单 B〕D/E 改**逐维**后，`actModulation` 另带 `gainByDim`（逐维增益）与 `dominantDim`（读数用的主推维）；
  // `factor`／`gainExcess` 保留＝**主推维**那一格的增益（不是全维总和，别当总乘子读）。
  // 〔H238·单 P7 → H262 删〕`actRehash` 那一格**已删**（翻旧账旁路整条移除，读数里不再有它）。
  // 〔H262〕新增三格：`actEmotion`（客观判断第四项：表达情绪七类之一）／`overlayOrder`（实际走过的覆盖段顺序，
  // 写死为 认知层 → 增益 → 期待）／`overlayTrail`（每段改了什么：客观值 → 覆盖后值）。**只输出、不参与任何推动量公式**。
  // 〔H263〕`actPush` 的含义扩一位：现在＝**感受（极性读法）× 增益**之后的那份推动量（`p=0` 时与改前逐位相同）；
  // `actMatrixRow`／`actFactors` 仍是**拆**那一侧的原样（基线行与两条系数，未吃极性）。
  // 〔H264→H265〕第一级两格＋字面一份（**只在「上一轮她的话给了」且数据件带 `models.implicature` 时才有**；
  // 否则一格不多，与改前逐字相同）：`implicature`（判的 有／无）／`literal`（字面判定四项）／
  // `literalAct`（查矩阵用的那个行为＝字面行为）。**不记「真意行为」**——本单不猜（`models.trueAct` 不参与）。
  // 其余路径（local／cloud）**一格都不多** ⇒ 与改前逐字相同。
  const s5Value = delta6 === undefined ? undefined : {
    delta: delta6,
    source: deltaSource ?? 'cloud',
    /* 〔级联读数〕谁判的这条句行为：本地 / 模型兜底 / 模型失败回退本地。 */
    ...(actJudgedBy === undefined ? {} : { actJudgedBy }),
    /* 〔用户体验改进计划〕判行结果原样带出（记录「当时怎么判的」，供开源项目训练）。 */
    ...(actJudged === undefined ? {} : { judgedAct: actJudged.act, judgedForce: actJudged.force, judgedCertainty: actJudged.certainty }),
    ...(actLlmGap === undefined ? {} : { actLlmGap }),
    ...(fallbackReason === undefined ? {} : { fallbackReason }),
    ...(actEmotion === undefined ? {} : { actEmotion }),
    ...(actContext === undefined ? {} : {
      implicature: actContext.implicature,
      literal: {
        act: actContext.literal.act, force: actContext.literal.force,
        certainty: actContext.literal.certainty, emotion: actContext.literal.emotion,
      },
      literalAct: actContext.act,
      // 「给了上下文但取不到（空串）」时点名：不静默当成「没有言外之意」。
      ...(actContext.note === undefined ? {} : { implicatureNotRun: actContext.note }),
    }),
    ...(actReading === undefined ? {} : {
      act: actReading.act, actMatrixRow: actReading.row, actFactors: actReading.factors, actPush: actReading.push,
      actModulation: { factor: actReading.modulation.factor, gainExcess: actReading.modulation.gainExcess,
        dominantDim: actReading.modulation.dominantDim, gainByDim: actReading.modulation.gainByDim,
        applied: actReading.modulation.applied, skipped: actReading.modulation.skipped },
    }),
    ...(overlay === undefined ? {} : { overlayOrder: overlay.order, overlayTrail: overlay.trail }),
    // 〔H244〕落空那一段：`expectationPush`（原样＝模块判出来的关系向度推动量）／`pushMerged`（合入后的推动量，
    // s6 吃的是它）／`expectationVerdicts`＋`expectationCounts`（逐条复算用）。
    // **三格只在「给了 `deps.expectations` 且走了 act 档」时出现**；其余情形一格不多（与改前逐字相同）。
    // 给了期待表却没走 act 档 ⇒ 记 `expectationNotRun` 点名（不静默：没有 act 推动量就没有可并入的那一份）。
    ...(deps.expectations === undefined ? {} : expectationReading === undefined ? {
      expectationNotRun: '期待表已注入，但本轮 s5 没走 act 档（落空段只接在 act 推动量之后：没有 act 推动量就没有「同一份推动量」可并入）',
    } : {
      expectationPush: expectationReading.push,
      pushMerged: expectationReading.pushMerged,
      expectationVerdicts: expectationReading.verdicts,
      expectationCounts: expectationReading.counts,
    }),
    // 〔H251/R67〕认知层读数：**只在给了 `deps.cognitionLayer` 时才有**（命中／未命中／弱命中各一格）——
    // `cognition`（命中条目 id／命中方式／kind，或只有 style 时的 `{id,style}`）／
    // `pushSuppressed`（只有 style ⇒ 推动量被压成 0）／`cognitionWeakHint`（弱触发单独命中 ⇒ 原判定照走）／
    // `cognitionMiss`（〔R67〕查了没中 ⇒ 原判定照走；让窗口分得清「没查」与「查了没中」）。
    // 不给层 ⇒ 这四格一格都不出现（与改前逐字相同）。
    ...(cognitionReading === undefined ? {} : { cognition: cognitionReading }),
    ...(pushSuppressed === undefined ? {} : { pushSuppressed }),
    ...(cognitionWeakHint === undefined ? {} : { cognitionWeakHint }),
    ...(cognitionMiss === undefined ? {} : { cognitionMiss }),
    // 〔H263〕感受层三格（**只在 `deps.actFeel` 给了才有**；不给 ⇒ 一格不多，与改前逐字相同）：
    // `polarity`（p 值＋`neutral` 标记＋八个量归一化前/后的读数）／`reading`（选中/插值后的读法名、各档权重、
    // 插值后的八维推动量——**未乘**力度/确定性）／`feelNotRun`（点了 `actFeel` 却算不出时点名，含缺哪些键）。
    // 感受那一段改了什么，另在 `overlayTrail` 的 `{stage:'feel'}` 条目里（`from`→`to`＝客观推动量→她感到的推动）。
    ...(polarityReading === undefined ? {} : { polarity: polarityReading }),
    ...(actReadingSelection === undefined ? {} : { reading: actReadingSelection }),
    ...(feelNotRun === undefined ? {} : { feelNotRun }),
    // 〔R90〕矩阵位移（情感 → 情绪推动）两格：`feelMatrix`（作用了 ⇒ 逐格 S／p／端点／位移＋缺格原因）／
    // `feelMatrixNotRun`（本段跑了但矩阵不可用 ⇒ 原话点名，推动量退回客观位移）。两格互斥；都没有 ⇒ 本段没跑。
    ...(feelMatrix === undefined ? {} : { feelMatrix }),
    ...(feelMatrixNotRun === undefined ? {} : { feelMatrixNotRun }),
    /* 本轮冲击信号（一轮内有效；不写进断面、不延续到下一轮）。 */
    ...(shock10 === undefined ? {} : { shock: shock10 }),
  };
  r['s5'] = s5Value === undefined ? missing(deltaWhy ?? '评价七数未产出（未点名原因＝契约违例）') : produced(s5Value);
  // 段 6 情绪（〔H207〕**十维**）：`applyDelta` 推进九个持续维 ＋ 当轮惊讶；`arousal`＝`max(恐惧,怒,惊讶)`；
  // `nextState`＝轮末已清惊讶。`relief`＝舒缓维的来路（`judged`／`missing`，见上）。
  // 〔H193〕趋近／疏离两维已在上一步由**上一轮感情**覆盖（`relationImpulse` 随本段交出：两个数＋来源＋缺席点名）。
  // 〔H237·单 C〕给了 `deps.dynamicsParams` ⇒ 本段另带 `dynamics` 一格（t／β／十维 λ 或未定原因）；
  // 不给 ⇒ 这一格不出现（负控制：读数形状与改前逐字相同）。
  r['s6'] = emo10 === undefined || emo10Next === undefined || arousal10 === undefined
    ? missing(emo10Why ?? '情绪十维未推进（未点名原因＝契约违例）')
    : produced({
      levels: emo10.levels, instantSurprise: emo10.instantSurprise, arousal: arousal10, nextState: emo10Next, relationImpulse,
      ...(relief === undefined ? {} : { relief }),
      ...(dynamicsReading === undefined ? {} : { dynamics: dynamicsReading }),
    });
  recordSegment(ctx, 's6', r['s6']);
  markSeg('s6');
  // 〔H179 v4〕**数值消费者改读一个量**：唤醒写进回合对象（`ctx.arousal`）并进 `ctx.derived['emo_arousal']`；
  // 同时按 `pushesOf`／`headroomsOf` 的产出写 `pushes`／`headrooms`（**已写过的不重写**：`turn-assembly` 的既有写点优先）。
  if (ctx !== undefined && arousal10 !== undefined) {
    if (ctx.arousal === null) ctx.setArousal(arousal10);
    if (!('emo_arousal' in ctx.derived)) ctx.setDerived('emo_arousal', arousal10);
    for (const [dim, value] of Object.entries(pushes10 ?? {})) if (!(dim in ctx.pushes)) ctx.setPush(dim, value);
    for (const [dim, value] of Object.entries(headrooms10 ?? {})) if (!(dim in ctx.headrooms)) ctx.setHeadroom(dim, value);
  }
  // 段 7：`affection.resting` 由**入口按断面**给（`character.affectionBase` 六维，`aff_*`）——本段**不认任何「类」**
  // （`preset-library.json` 的「八类」整块已删、按类反查的那个函数已删）。入参已给而段内真抛（如六维缺项）⇒ **只把该段的错因原文
  // 记进 s7 读数**，不吞、不默认；其余段照常跑（冒泡会让整轮全断，连其它段读数都看不到）。
  // 算式一字未动：仍走 `segments/steps.ts:affectionOfEmotion`；上游取值＝**九维原样**（含当轮惊讶）。
  const affIn = snap.affection; const affResting = affIn?.resting;
  // 〔R49·二〕**感情当前值＝断面 `character.affection`**（入口按断面 `affectionPrevious` 给，见
  // `adapters/snapshot-entry.ts:543-548`「回合开始读到的就是上一轮 s7 交出的当前值」）。
  // 改前这一格没接：`buildAffectionState` 拿基线当当前值 ⇒ 位移恒 0 ⇒ 回归量 `−d·r`（§9.3）恒 0
  // ⇒ 四轮 `s7.changed=[]`（审计 §二③）。本件**只装配入参**：算式仍在 `segments/steps.ts:affectionOfEmotion`
  // 与 `numeric/affection-impact.ts`，一个字不改。不给 `affectionPrevious` ⇒ 与改前逐字相同（current 取基线）。
  const affCurrent = snap.affectionPrevious;
  // 〔R54·G12〕漂移腿（偏移量）的输入：逐感情维的「窗口统计值」。给了 ⇒ `affectionStep` 落
  // `(窗口统计值 − 当前值) × aff.drift_coefficient(#29=0.03)`；不给 ⇒ 只走回归腿（#30=0.02）并记原话 gap。
  const affWindowStat = snap.windowStat;
  // 〔R60〕驱动维（`aff_longing`）的驱动源读数：给了 ⇒ 值直接落 `after`（不走回归／漂移腿）；不给 ⇒ 该维进 `skipped`。
  const affDriverValues = snap.driverValues;
  // 〔R87〕**期待结账的信任位移**（`{aff_trust: ±δ}`）：给了 ⇒ 作为又一条染色落进 s7（读数 `step.expectation`）；
  // 不给（没有新定论／只悬着）⇒ 这条腿不发生、信任 Δ=0；基线一格不动（基线只由升核改）。
  const affExpectation = snap.expectationTrust;
  // 〔R110·B-37／E-1〕**沉淀层给的落点偏移**（六维，有符号）：给了 ⇒ `affectionStep` 的回归目标
  //   `base → base + settle_d`（读数 `step.settle`）；不给（缺窗口／缺映射件／缺端点）⇒ 目标仍是 `base`，
  //   与改前逐位相同，且 s7 的 `settle.why` 写「没给」的原话（不按 0 顶）。`nowMs` 早已由入口用本轮
  //   `roundAt` 算好（#67：算式侧不再读钟），本件只搬值。
  const affSettle = snap.affectionSettle;
  // 〔R71·#39／R83〕**行为推动腿**的输入：本轮判出来的行为＋力度 ⇒ 幅度表里**那一行为**的逐感情维幅度
  // （R83：表按七行为建行、行为直接查表；「七行为→四类事件」的折叠层已删）。
  // 行为／力度来自 s5 的 act 档读数（`actReading`）；没走 act 档 ⇒ 不知道是哪个行为，这条腿不发生（不猜）。
  const impulseLeg = deps.impulseTable === undefined || actReading === undefined
    ? null
    : impulseOfAct(deps.impulseTable, actReading.act.act, actReading.act.force, deps.impulseAxes);
  // 〔R90·腿二〕**情感波动的位移**：`push_d = e_d × (2p_d − 1)`，`e_d` ＝ #39 那一格的幅度（`impulseOfAct` 的 `perDim`，
  // 力度换算与 #35 钳位在原处）、`p_d` ＝ 这一格的 S 上当前情感的均值（`deps.actFeel.affection`；与腿一同一个位置源）。
  // - 翻转点由结构给在 1/2（位置的定义域是 [0,1]），代码里没有阈值／权重／地板／曲线；
  // - 数据件未载 ⇒ `undefined` ⇒ 这条腿与改前**逐位相同**（只用 #39 表值），读数点名「未载」（不冒充 ×1）；
  // - 缺 S／缺端点／读法维缺值 ⇒ 该维进 `missing`、**不落位移**（不按 0 顶、不退回常数）；
  // - `aff_longing` 不在这一腿（期待链驱动），读数 `notCovered` 点名；
  // - `deps.actData` 缺（没走 act 档）⇒ `impulseLeg` 本来就是 `null`，这一层不发生。
  const affectMatrixFile = deps.actData?.matrix;
  const impulseMatrix: MatrixLegReading | undefined =
    impulseLeg === null || affectMatrixFile === undefined
      ? undefined
      : matrixLegOf(affectMatrixFile, 'affect', impulseLeg.act, impulseLeg.perDim, deps.actFeel?.affection ?? {});
  const affImpulse = impulseLeg === null
    ? null
    : impulseMatrix === undefined ? impulseLeg.perDim : impulseMatrix.push;
  let affection: ReturnType<typeof affectionOfEmotion> | undefined; let affWhy: string | undefined;
  if (levels10withSurprise !== undefined && affResting !== undefined) {
    try {
      affection = affectionOfEmotion(
        levels10withSurprise, affResting, {}, affCurrent, affWindowStat, affDriverValues, affImpulse, affExpectation, affSettle,
        /* 〔所有者 2026-12-05〕冲击＝一次全系统信号：本段读 s5 那一份，不自己再判。 */
        shock10 === undefined ? null : { shock: shock10.shock, basis: shock10.note },
      );
    } catch (error) { affWhy = error instanceof Error ? error.message : String(error); }
  }
  // `resting` **原样随产出交出**（同一引用，不重算、不四舍五入）⇒ 核验口：`s7.value.resting` 与断面 `character.affectionBase` 逐位相同。
  // 〔R71·#39／R83〕读数：行为／代表力度／力度换算／逐维幅度／档数／被上限钳住的维／不落值的维。
  // 〔R90·腿二〕**在表值那一格旁边**再记两格（`perDim` 仍是**端点 e**＝表值，一格不改；位移后的那一份进 `displacedPerDim`）：
  // - `matrix`（作用了）：逐格 S／p／端点／位移／缺格原因／不覆盖的维（`aff_longing`）；
  // - `matrixNotRun`（未载）：原话点名「未载」⇒ 退回旧行为（`affImpulse === perDim`），不冒充「位移等于端点」。
  const impulseReading = impulseLeg === null
    ? {
      applied: false,
      why: deps.impulseTable === undefined
        ? '感情推动幅度表未载（`deps.impulseTable` 未给；参数清单 #39）⇒ 行为推动腿不启用（不按 0 顶）'
        : '本轮没有行为判定（s5 未走 act 档）⇒ 不知道是哪个行为（哪一行），行为推动腿不发生（不猜）',
    }
    : {
      ...impulseLeg,
      ...(impulseMatrix === undefined
        ? {
          matrixNotRun: affectMatrixFile === undefined
            ? 'app/data/act-matrix.json 未载（`deps.actData.matrix` 未给）⇒ 腿二不作用：情感波动退回旧行为（行为推动量＝#39 表值 ×1，逐位与改前相同）；不按「位移等于端点」冒充已载'
            : '腿二没算（`matrixLegOf` 未被调用）⇒ 行为推动量＝#39 表值（不猜位置）',
        }
        : {
          displacedPerDim: affImpulse ?? {},
          matrix: {
            applied: true,
            leg: impulseMatrix.leg,
            cells: impulseMatrix.cells.map((cell) => ({
              dim: cell.dim, read: cell.read, endpoint: cell.endpoint,
              p: cell.p, displacement: cell.displacement, basis: cell.basis,
            })),
            missing: impulseMatrix.missing,
            notCovered: impulseMatrix.notCovered,
          },
        }),
    };
  r['s7'] = affection !== undefined && affResting !== undefined ? produced({ ...affection, resting: affResting, impulseLeg: impulseReading })
    : affWhy !== undefined ? missing(`感情段抛出（入参已给：affection.resting ← 断面 character.affectionBase）：${affWhy}`)
      : missing(...lack([[levels10withSurprise !== undefined, '上游情绪：s6'], [affResting !== undefined, '感情静息值：affection.resting（断面 character.affectionBase 六维 aff_*）']]));
  recordSegment(ctx, 's7', r['s7']);
  markSeg('s7');
  // 〔H104·A-25〕**没听见 ⇒ 不写**：没醒时这一轮的话不进记忆库（s8 记 missing 并点名「没听见」，
  // 不说成「缺依据」）。没有补写队列 ⇒ 后续轮次不会回填这一轮（spec-clarity L159–L162）。
  // 〔H179 v4〕记忆编码的「重要性」不再来自评价六维（七数里没有这一项）⇒ 只认**断面显式给的** `appraisal.importance`；
  // 缺 ⇒ s8 记 missing 并点名（**不自定替代值**：量化层的重要性口径未随 v4 定稿）。
  const memIn = snap.memory; const apprImportance = appraisal?.importance;
  const written = heard.unheard ? undefined
    : perception === undefined || apprImportance === undefined || memIn === undefined ? undefined
      : writeEntry(perception.environment, apprImportance, memIn, snap.sentence);
  r['s8'] = written !== undefined ? produced(written)
    : heard.unheard
      ? missing(`本轮没听见（${heard.reason}：${heard.detail}）⇒ 不写记忆条目、不打情绪标签；之前的仍当没听见（不回填）`)
      : missing(...lack([[perception !== undefined, '环境描述：s4'], [apprImportance !== undefined, '重要性：断面 appraisal.importance（v4 七数里没有这一项，不代定值）'], [memIn !== undefined, '编码三输入／A_min／span：memory']]));
  recordSegment(ctx, 's8', r['s8']);
  markSeg('s8');
  r['s9'] = found === undefined ? missing(...lack([[rc !== undefined, '检索输入：recall（库＋检索时刻；库＝s8 的产出，下一轮用它）'], [retr !== undefined, '检索配置：retrieval（τ／d／增益）']])) : produced({ recalled: found.retrieval.recalled, undeterminedIds: found.retrieval.undeterminedIds, backgroundHit: found.retrieval.backgroundHit, backgroundSkipped: found.retrieval.backgroundSkipped, library: markUsed(found.library, found.retrieval.recalled.map((row) => row.id), found.at, found.retr.usageBoost) });
  recordSegment(ctx, 's9', r['s9']);
  markSeg('s9');
  const forget = snap.forgetting; const forgetting = forget === undefined ? undefined : forgettingOfLibrary((found?.library ?? written?.library ?? forget.library).filter((entry) => !isBackgroundMemory(entry)), at, forget.curve, forget.threshold);
  r['s10'] = forgetting === undefined ? missing('遗忘输入：forgetting（库／模糊阈值；曲线缺省自数据件）') : produced(forgetting);
  recordSegment(ctx, 's10', r['s10']);
  markSeg('s10');
  const ex = snap.expression; const upstream = { ...(levels10withSurprise ?? {}), ...(affection?.step.after ?? {}), ...(ex?.upstream ?? {}) };
  // 落点 E（**只余时段**：凌晨／深夜，§2.4 乙）：只由本轮注意到的世界定；未注意 ⇒ 不命中（调用方显式给的优先）。
  // 〔B-06〕**「雪」这一项已删**（`DECISIONS-xinyun.md` #54 ①②）：雪不碰她的表达 —— 她不在雪里，
  // 「雪 ⇒ 句长缩短／动作密度降低」正是拿天气改她自己（原 §2.4 甲 雪那一行，已整表废止，
  // 见 `core/numeric/modulation.ts:ABOLISHED_WEATHER_ROWS` 与 `app/data/modulation-table.json`）。
  const landingE = signal === null ? undefined : signal.daypart === '凌晨' || signal.daypart === '深夜';
  // 表达**基线**的来路（不是断面派生块）：`snap.state.expression` ＝ `StateInput['expression']`（`types/injection.ts` 必填字段，
  // 由 `adapters/file-inputs.ts:readStateFile` 从**状态文件**读出，`核心/derive/slim.ts:DERIVED_SNAPSHOT_BLOCKS` 摘的是快照的
  // `character.expression`，与本键不是同一个字段）。缺 ⇒ **此刻就抛并点名**（不让它掉进合成式里的 `undefined.min`）。
  // 不拿快照视图 `deriveSnapshotView(...).character.expression` 顶：那个块只有 5 键、**没有句长区间**（`derive/snapshot-view.ts`），
  // 而合成式要 `baseline.sentenceLength.min/max`（`expression-derivation.ts`）⇒ 顶上去等于自造区间数值（本单不改数值）。
  const baselineProfile = snap.state.expression;
  if (baselineProfile === undefined || baselineProfile === null) {
    throw new Error('[pipeline] s11 表达基线缺依据：state.expression（StateInput 的必填输入；不是快照派生块 character.expression）⇒ 不按 0 顶、不自造基线');
  }
  const expr = Object.keys(upstream).length === 0 ? undefined : expressionProfileOf({ baseline: baselineProfile, weights: ex?.weights ?? null, upstream, apprImportance: ex?.apprImportance ?? apprImportance, perceptionLandingE: ex?.perceptionLandingE ?? landingE, addressThresholds: ex?.addressThresholds, emotionStrength: ex?.emotionStrength });
  // ③ 表达六维：档×幅度落到句长／动作密度／自我暴露／主动（钳到 `[0,1]`）；未调制 ⇒ 原样。`landed` 取实际落点。
  const exprTuned = expr === undefined || tuned === undefined ? undefined : withExpressionTuning(expr, tuned.expression);
  const tunedExpr = exprTuned === undefined ? expr : exprTuned.result;
  if (exprTuned !== undefined) landing.expression = exprTuned.landed;
  // 说话的入参（同一份材料）：`s11` 只带一份**摘要**（三条数与字数）进读数／缓存——材料正文不复制进段值；
  // 正文经 `PipelineResult.memoryMaterial` 原样交给 `core/reply.ts` 的第 4 参（同一个对象，不重检索、不重拼）。
  const materialSummary = memoryMaterial === null ? null : {
    chars: memoryMaterial.chars, maxChars: memoryMaterial.maxChars, emptyNote: memoryMaterial.emptyNote,
    recent: memoryMaterial.recentIds.length, hits: memoryMaterial.hitIds.length, background: memoryMaterial.backgroundIds.length,
    creeds: memoryMaterial.creedIds.length, dropped: memoryMaterial.droppedIds.length, zeroHit: memoryMaterial.zeroHit,
  };
  r['s11'] = tunedExpr === undefined ? missing('上游取值：expression.upstream（s6／s7 产出为空）') : produced({ ...tunedExpr, memoryMaterial: materialSummary });
  recordSegment(ctx, 's11', r['s11']);
  markSeg('s11');
  // B2：环境染色**必写**进缓存（段 11＝本件装配的 `modulation` 段；null 条目随段带出，落盘方并入 `nulls`）。
  // 段在**落点全算完之后**才装配（`landing` 必须是实际落点，不是「入了参」）；s5 的 `tuning` 就是这一份对象（同一引用，非复制）。
  const mod = modulationSegmentOf({ signal, section: sectionIn, amplitude: snap.modulationAmplitude ?? null, targets: tuned ?? null, landing, why: tuningWhy });
  if (s5Value !== undefined) r['s5'] = produced({ ...s5Value, tuning: mod.segment });
  // s5 只写一次：写的是**装配完 `tuning` 之后**的这一份（同上，`mod.segment` 同一引用，非复制）。
  recordSegment(ctx, 's5', r['s5']);
  markSeg('s5');
  // 段 12 世界：**只回世界事实**（无任何角色字段）；进注入的那一段文本 `section` **取段 4 的感知产出**（不收世界原文）。
  r['s12'] = worldNow === undefined || shapeIn === undefined ? missing('世界形状：worldShape（两维＋种子＋权重＝初始化确认写进状态文件 world 块）')
    : produced({ nature: shapeIn.shape.nature, civ: shapeIn.shape.civ, seed: shapeIn.seed, weather: worldNow.weather, daypart: worldNow.daypart, tide: worldNow.tide, moon: worldNow.moon, events: worldNow.events, spaceChanges: worldNow.spaceChanges, ...(perception === undefined ? {} : { section: perception.environment }) });
  recordSegment(ctx, 's12', r['s12']);
  markSeg('s12');
  const diary = snap.diary === undefined ? undefined : writePresentDay(snap.diary.library, snap.diary.date, snap.diary.text);
  r['s13'] = diary === undefined ? missing('日记输入：diary（库＋日切键 date＋正文）') : produced(diary);
  recordSegment(ctx, 's13', r['s13']);
  markSeg('s13');
  r['s14'] = produced({ at: startedAt, deadline: snap.deadline, budget: DeltaT.between(startedAt, snap.deadline) });
  recordSegment(ctx, 's14', r['s14']);
  markSeg('s14');
  const gate = deps.semantic === undefined ? undefined : await gateUserTurn({ category: snap.wall?.category ?? '其它', payload: snap.sentence, atEpochSeconds: at, ...(snap.wall?.passphrase === undefined ? {} : { passphrase: snap.wall.passphrase }) }, { semantic: deps.semantic }, async () => null);
  r['s15'] = gate === undefined ? missing('语义判据：deps.semantic（壁含模型调用；不拿「未接线恒拒」顶替）') : produced({ decision: gate.decision, refused: gate.refused, userText: gate.userText, face: gate.face });
  /* 〔诊断〕拒答是「世界边界」的唯一出口，但以前只留一句给用户看、不留原因码。
   * 现在把壁的结论码与语义失败码打进 stderr（**不打印用户文本**），下次拒答时能一眼定位。 */
  if (gate !== undefined && gate.refused) {
    const wall = gate.decision as { readonly code?: unknown; readonly reason?: unknown; readonly semantic?: unknown; readonly semanticFailureCode?: unknown };
    stderr.write(`[wall-refused] result=拒绝 code=${String(wall.code ?? '?')} semantic=${String(wall.semantic ?? '?')}`
      + ` semanticFailureCode=${String(wall.semanticFailureCode ?? '-')} reason=${String(wall.reason ?? '?')}\n`);
  }
  recordSegment(ctx, 's15', r['s15']);
  markSeg('s15');
  r['s16'] = snap.ascension === undefined ? missing('飞升输入：ascension（三闸门产物；字段名由调用方给）') : produced(ascend(snap.ascension));
  recordSegment(ctx, 's16', r['s16']);
  markSeg('s16');
  // ── **W2 写入侧接线（回合末）** ───────────────────────────────────────────────
  // 口径与判据全在 `core/subconscious/turn-write.ts`（成云判据归 `ingest.ts`，本件不许重写）；
  // 这里只把**本轮已确证的事实**搬过去：用户句＋她的话（调用方给）／本轮时刻 `at`／情境标记／中断布尔。
  // 空句不喂（`ingest` 要非空原文；空句＝这轮没有说话，不拿空串占一个细节）。写失败由 `wireTurnEnd` 抛，本件不吞。
  // 〔H19·W1 订正〕情绪标签的取值：调用方显式给的优先；不给 ⇒ 本轮断面自己的当前十维（`currentValuesOf`）。
  // 产品 `/turn` 走断面 ⇒ `emotion.current`／`affection.emotion` 现成 ⇒ **产品链每轮都把当时情绪带进写入口**
  // （改前这一格没人传 ⇒ 产品路径上 `emotionTags` 恒为 `null`，W1 的行为一次都不发生）。
  // 〔H104·A-25〕没听见 ⇒ 这一轮**不喂任何句子**（用户那句没进耳朵，她也没说话），也**不打情绪标签**；
  // 不排队、不缓存 ⇒ 后续轮次不回填（spec-clarity「之前的仍当没听见」）。
  const emotionCurrent = heard.unheard ? undefined : (deps.subconscious?.emotionCurrent ?? currentValuesOf(snap));
  const userSentence = heard.unheard || snap.sentence.trim() === '' ? [] : [{ text: snap.sentence, speaker: WIRE_SPEAKER_USER }];
  const herSentence = heard.unheard || deps.subconscious?.herWords === null || deps.subconscious?.herWords === undefined
    ? [] : [{ text: deps.subconscious.herWords, speaker: WIRE_SPEAKER_HER }];
  const subconscious = deps.subconscious === undefined ? undefined : wireTurnEnd({
    stateFile: deps.subconscious.stateFile,
    now: at,
    sentences: [...userSentence, ...herSentence],
    scopes: deps.subconscious.scopes,
    interrupted: deps.subconscious.interrupted,
    // 〔H96·sd〕日界数：产品侧**不再声明**（该格已改可选）⇒ 给了才透传，**不拿 0 冒充**「没跨过日」。
    // 它只影响断情景判据②（`ingest.ts`），**不是**结算轴：结算触发＝长睡眠事件。
    ...(deps.subconscious.dayBoundariesCrossed === undefined
      ? {}
      : { dayBoundariesCrossed: deps.subconscious.dayBoundariesCrossed }),
    // F2：本轮「被打进材料」的意群＝回合首影子读取交出的那一份（未接影子读取 ⇒ 空数组，本轮无激活）。
    activatedThisRound: shadowReading === undefined ? [] : shadowReading.activatedThisRound,
    // H19·W2：把**旧信条链路的信条 id** 并列交过去（`memoryMaterial.creedIds`＝`tier:'creed'` 的条目）；
    // 只作对照展示，旧件一行不改、不替旧链造轴偏移。库空／未给读侧材料 ⇒ 空数组。
    oldCreedIds: memoryMaterial?.creedIds ?? [],
    // H19·W1：**当时情绪**（十维取值）交给写入口 ⇒ 本轮细节/点上落 1–2 个中文维名标签（不存数值）。
    emotionCurrent,
    // 〔R2／h34〕成长参数／情绪十维表：装配侧读好注入（缺 ⇒ `turn-write.ts` 抛并点名，不留默认值兜底）。
    growthParams: loadGrowthParams(),
    emotionDimensions: loadEmotionDimensions(),
    // 〔H172·tp〕话题层取名用的词性表：与档表**同一份缓存读数**（`productSalienceReading` 进程内只建一次）；
    // 纯增量注入，不改判据、不改事件层；不给这一格 ⇒ `turn-write.ts` 跳过话题登记（与改前逐字相同）。
    topicPosOf: (deps.salienceReading ?? productSalienceReading()).posOf,
    // 〔H191·evw〕事件层：切分器的内容名词取法＝**同一份**词性表（`topic-index.ts:nounFormsOf`，H176 验收用的同一支）。
    // 给了 ⇒ 回合末按库里已有句子重放切分器、写回 `store.events`／`store.expectations`；不给 ⇒ 事件层整段不发生。
    eventNounsOf: (text: string) => nounFormsOf([text], (deps.salienceReading ?? productSalienceReading()).posOf),
    ...(deps.subconscious.logFile === undefined ? {} : { logFile: deps.subconscious.logFile }),
  });
  // 〔H104·A-19〕记忆读写面（第二处消费）：系数与 `recall` 的窗口容量**同一个数**（同一件算式）；
  // 只报事实：系数、候选数、读预算、写保真比例。未注入 ⇒ 这一格缺席（不按 1 顶）。
  // 〔H207〕驱动量＝**同一个唤醒**：调用方显式给了 `arousal` 就用它，否则用本轮 `max(恐惧,怒,惊讶)`；
  // 两者都没有 ⇒ 不产这一格（不按 1 顶、不假装没降级）。
  const bandwidthArousal = deps.bandwidth?.arousal ?? arousal10;
  const bandwidthReading = deps.bandwidth === undefined || bandwidthArousal === undefined ? undefined : (() => {
    const coefficient = bandwidthCoefficientOf(bandwidthArousal);
    return Object.freeze({ coefficient, memoryIO: memoryIoFaceOf(coefficient, deps.bandwidth!.memoryCandidates) });
  })();
  const emotion10Reading = emo10 === undefined || emo10Next === undefined || arousal10 === undefined
    ? undefined
    : Object.freeze({
      levels: emo10.levels, instantSurprise: emo10.instantSurprise, arousal: arousal10, nextState: emo10Next,
      pushes: pushes10 ?? {}, headrooms: headrooms10 ?? {},
      ...(relief === undefined ? {} : { relief }),
    });
  // ── 〔H268〕**出口二：情绪冲击（每轮算一次，`null` 就不出声）** ─────────────────────
  // `push`＝本轮**七维推动量**（`delta6`：喜／悲／厌／怕／怒＋可选舒缓＋瞬时惊讶）——就是 s6 真吃掉的那一份。
  // θ／档数封顶（0.9／3 档）不在这里写死：由调用方经 `deps.impactPush` 给在册值（`memory/impact-push.ts` 头注有出处）。
  // **不给 `deps.impactPush` ⇒ 整段不发生**：不判冲击、读数里没有 impact 那一格（既有调用方逐字不变）。
  const pushOfRound: Readonly<Record<string, number>> | undefined = delta6 === undefined ? undefined : Object.freeze(Object.fromEntries(
    Object.entries(delta6).filter(([, value]) => typeof value === 'number' && Number.isFinite(value)) as [string, number][],
  ));
  const impact: Impact | null = deps.impactPush === undefined || pushOfRound === undefined
    ? null
    : impactOf({ ...deps.impactPush, push: pushOfRound });
  // 〔H268〕**本轮出声了没有**：冲击优先（一次最多一条），其次模型自己的检索回执（`deps.recallTrail`）。
  // 两个都没有 ⇒ **静默**：`memorySilent: true`、`memoryOut` 缺席——普通对话恒走这一支。
  const memoryOut: MemoryOut | undefined = impact !== null
    ? { channel: 'impact', impact }
    : deps.recallTrail === undefined
      ? undefined
      : { channel: 'recall', trail: deps.recallTrail };
  const memorySilent = memoryOut === undefined;
  return {
    readings: r, missing: Object.keys(r).filter((key) => r[key]?.status === 'missing'),
    modulation: mod.segment, modulationNulls: mod.nulls, memoryMaterial, memorySilent,
    ...(memoryOut === undefined ? {} : { memoryOut }),
    ...(deps.retrievalTool === undefined ? {} : { retrievalTool: deps.retrievalTool }),
    // 〔H45〕带外读数：每轮都给（未注入 ⇒ `not-injected`）；不占 16 段名字表、不进 `missing`。
    awareness,
    heard,
    ...(bandwidthReading === undefined ? {} : { bandwidth: bandwidthReading }),
    // 〔H207〕键名沿用 `emotion9`（既有 API 名；类型与算式是十维，见 `PipelineResult.emotion9` 的注）。
    ...(emotion10Reading === undefined ? {} : { emotion9: emotion10Reading }),
    ...(subconscious === undefined ? {} : { subconscious }),
    ...(shadowReading === undefined ? {} : { shadowRead: shadowReading }),
    // 〔H90·rw〕「没跑」也要留痕（原因）；跑了 ⇒ 这一格缺席（不记空串顶）。
    ...(shadowNotRun === undefined ? {} : { shadowReadNotRun: shadowNotRun }),
    // 〔H99·F-07〕实时没走 `m` 也要留痕（走了 `m` ⇒ 这一格缺席）。
    ...(mErosionNotRun === undefined ? {} : { mErosionNotRun }),
    // 〔H90·rw〕涌现材料＝当轮内存字段（不落盘、不加写入口）；没跑影子读取 ⇒ 不给这个键。
    ...(emergentMaterial === null ? {} : { emergentMaterial }),
    // 〔H89·aw〕窗口＝影子读取里那一格**原样**搬过来（一处赋值；`null`＝本轮没调 `recall` ⇒ 不给这个键）。
    ...(shadowReading === undefined || shadowReading.window === null ? {} : { attentionWindow: shadowReading.window }),
  };
}
