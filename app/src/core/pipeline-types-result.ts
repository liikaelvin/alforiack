/**
 * core/pipeline-types-result.ts —— **快照与结果的类型面**：断面（每段要什么带什么）、16 段读数、出口读数。
 *
 * 拆前与 `runPipeline` 同处一件；本件只含类型与文档注，逐字搬出。
 */

import type { CompileInputs } from './compile/chain.js';
import type { DerivedInputs, DerivedSlot } from './compile/derived-current.js';
import type { S5Item } from './init/s5-offset.js';
import type { MemoryMaterial } from './memory/inject.js';
import type { Impact } from './memory/impact-push.js';
import type { RecallToolInput, RecallToolResult, RecallTrail } from './memory/retrieval-tool.js';
import type { BackgroundRecallPool } from './memory/library.js';
import type { EmotionKernelCoefficients } from './numeric/appraisal-emotion.js';
import type { Emotion10Coeffs, Emotion10Levels, Emotion10State } from './emotion10.js';
import type { ModAmplitude, ModNull, ModulationSegment } from './numeric/modulation.js';
import type { PerceptSection } from './perception/perceive.js';
import type { SectionWorld } from './perception/section-world.js';
import type { WorldShape } from './perception/world-shape.js';
import type { HeardTurnReading } from './awareness-heard.js';
import type { BandwidthFaceReading } from './numeric/bandwidth.js';
import type { TurnWriteReading } from './subconscious/turn-write.js';
import { shadowRead } from './subconscious/shadow-read.js';
import type { ShadowReadReading } from './subconscious/shadow-read.js';
import type { EmergentMaterial } from './subconscious/emergent-material.js';
import type { AttentionWindow } from './subconscious/attention-window.js';
import type { L4EmotionInput, L4MemoryInput } from './loop/l4-turn.js';
import type { TurnInput } from './turn.js';
import type { DiaryEntry, MemoryConfig, MemoryEntry } from '../types/memory.js';
import type { AscensionInput } from '../types/security.js';
import type { WorldObservation } from '../types/world.js';
import type { AwarenessTurnReading } from './pipeline-types-input.js';
import { missing } from './pipeline-readings.js';
import type { Reading } from './pipeline-readings.js';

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
