/**
 * core/pipeline-run-state.ts —— **一轮管道的运行态**：跨段中间值的唯一载体（各段函数只读／写这里，不各带一份）。
 *
 * 行为与拆前逐字一致：每个字段的赋值点＝原 `runPipeline` 里同名局部变量的声明点，读写顺序不变；
 * 字段类型照原声明（无显式标注的按原推断结果补全，不改成更宽的 `unknown`）。
 */
import type { Timestamp } from '../types/time.js';
import type { MemoryEntry } from '../types/memory.js';
import type { TurnContext } from './turn-context.js';
import type { HeardTurnReading } from './awareness-heard.js';
import type { WorldState } from './perception/world-state.js';
import type { PerceptResult, PerceptSection } from './perception/perceive.js';
import type { AppraisalDelta } from './appraisal-delta.js';
import type { ActContextJudgement, EmotionId } from './act-judge.js';
import type { ActData } from './init/act-data.js';
import type { Polarity, ReadingSelection } from './act-feel.js';
import type { ModulationResult } from './act-modulate.js';
import type { OverlaySequencer } from './overlay-order.js';
import type { ModTargets, ModulationSegmentOut } from './numeric/modulation.js';
import type { MatrixLegReading } from './matrix-fn.js';
import type { ShadowReadReading } from './subconscious/shadow-read.js';
import type { EmergentMaterial } from './subconscious/emergent-material.js';
import type { MemoryMaterial } from './memory/inject.js';
import type { Emotion10State } from './emotion10.js';
import type { ExpectationVerdict, RelationPush } from './expectation-relapse.js';
import type { TurnWriteReading } from './subconscious/turn-write.js';
import type { ShockDecision } from './numeric/shock.js';
import type { LiveDerivedResult } from './derive/live-derived.js';
import type { ImpulseReading } from './numeric/affection-impulse.js';
import { dynamicsReadingOf } from './numeric/emotion-dynamics.js';
import { retrieve } from './memory/library.js';
import { affectionOfEmotion } from './segments/steps.js';
import type { Reading } from './pipeline-readings.js';
import type { PipelineDeps, AwarenessTurnReading } from './pipeline-types-input.js';
import type { PipelineSnapshot, PipelineResult, RelationImpulseReading, ReliefReading } from './pipeline-types-result.js';

/** 一轮管道的运行态（见文件头：字段＝原 `runPipeline` 的局部变量）。 */
export interface PipelineRunState {
  // ── 输入归一／感知 ───────────────────────────────────────────────────────────
  /** 〔H45〕觉醒度的带外读数（每轮算一次；不参与 16 段）。 */
  awareness: AwarenessTurnReading;
  /** 〔H104·A-25〕「这一轮听没听见」的机读读数。 */
  heard: HeardTurnReading;
  /** 16 段读数（`s1`…`s16`）。 */
  r: Record<string, Reading>;
  /** 本轮开始时刻（`deps.clock.now()`；s14 用它算预算）。 */
  startedAt: Timestamp;
  /** 本轮时刻（epoch 秒）。 */
  at: number;
  /** 〔计时〕段与段之间的耗时口（不给 sink ⇒ 什么都不做）。 */
  /** 段计时口（只给读数，不参与判据；不给 sink ⇒ 一行不出）。 */
  markSeg: (id: string) => void;
  /** 段写回口（不给 ⇒ 只回读数）。 */
  ctx: TurnContext | undefined;
  /** 断面的派生块（缺失 ⇒ s3 记 missing）。 */
  derived: PipelineSnapshot['derived'];
  /** 断面的评价块（`importance` 进 s8）。 */
  appraisal: PipelineSnapshot['appraisal'];
  /** 世界的形状（段 4／段 12 的唯一入参）。 */
  shapeIn: PipelineSnapshot['worldShape'];
  /** 感知断面（段 4 的敏感度／上一轮时刻）。 */
  perceptIn: PipelineSnapshot['percept'];
  /** 本轮世界状态（形状 ⇒ 状态后的产物；缺 ⇒ 段 4／12 记 missing）。 */
  worldNow: WorldState | undefined;
  /** 段 4 感知产出（缺依据 ⇒ 整轮抛，故过抛点后必然存在）。 */
  perception: PerceptResult | undefined;
  // ── 注意 ⇒ 调制 ─────────────────────────────────────────────────────────────
  /** 感知断面里的那一行（`sectionIn`；未给 ⇒ null）。 */
  sectionIn: PerceptSection | null;
  /** 感知层调制信号（未注意 ⇒ null）。 */
  signal: PerceptResult['modulation'];
  /** 档×幅度后的落点目标（未注意／缺幅度 ⇒ undefined）。 */
  tuned: ModTargets | undefined;
  /** 三处落点的**实际**落地布尔（默认 false，谁真落了值谁为 true）。 */
  landing: { appraisal: boolean; baseline: boolean; expression: boolean };
  /** 调制段的 why（未注意／缺幅度／已作用）。 */
  tuningWhy: string | null;
  /** 数值基线（唤醒静息基线吃了调制的那一份）。 */
  baseline: { derived: PipelineSnapshot['derived']; landed: boolean };
  // ── 评价七数（s5）────────────────────────────────────────────────────────────
  /** 旧预录云端回复口（兼容）。 */
  deltaIn: PipelineDeps['appraisalDelta'];
  /** 本机常驻服务口（本地优先）。 */
  localIn: PipelineDeps['appraisalDeltaLocal'];
  /** 七个数（act／local／cloud 三档之一产出；都没有 ⇒ undefined）。 */
  delta7: AppraisalDelta | undefined;
  /** 七数缺依据的原话（s5 missing 的 `missing` 项）。 */
  deltaWhy: string | undefined;
  /** 七数走了哪条：act／local／cloud。 */
  deltaSource: 'act' | 'local' | 'cloud' | undefined;
  /** 本地失败而回退云端时的本地错误原文。 */
  fallbackReason: string | undefined;
  /** act 档的数据件（`deps.actData` 过了缺件抛点后必然存在）。 */
  actData: ActData;
  /** 〔H265〕第一级的判定结果（上下文＋implicature 模型都齐时才有；否则只有字面）。 */
  contextJudged: ActContextJudgement;
  /** 本轮句行为判定（含言外之意也不换，永远取字面）。 */
  judged: ActContextJudgement['literal'];
  /** 〔级联读数〕谁判的这条句行为。 */
  actJudgedBy: 'local' | 'llm' | 'local-fallback' | undefined;
  /** 〔H262〕客观判断的第四项（表达情绪）。 */
  actEmotion: EmotionId | undefined;
  /** 判行结果原样（供 s5 读数带出）。 */
  actJudged: { readonly act: string; readonly force: string; readonly certainty: string; readonly emotion: string } | undefined;
  /** 〔H264→H265〕第一级读数（只在给了上下文且数据件带 `models.implicature` 时才有）。 */
  actContext: ActContextJudgement | undefined;
  /** act 矩阵行（未乘系数）。 */
  row: Readonly<Record<string, number>>;
  /** 两条系数（力度／确定性）。 */
  factors: { readonly forceFactor: number; readonly certaintyFactor: number };
  /** 本轮推动量（客观 → 认知层 → 感受 → 增益 → 期待 逐段覆盖后）。 */
  push: Readonly<Record<string, number>>;
  /** 覆盖顺序闸（认知层 → 增益 → 期待）。 */
  overlay: OverlaySequencer;
  /** 低置信句走模型失败时的 gap。 */
  actLlmGap: string | undefined;
  /** 〔H251〕认知层命中读数。 */
  cognitionReading: { readonly id: string; readonly kind?: string; readonly hitBy?: string; readonly style?: string } | undefined;
  /** 〔R67〕弱触发命中标记。 */
  cognitionWeakHint: boolean | undefined;
  /** 〔R67〕查了没中的标记。 */
  cognitionMiss: boolean | undefined;
  /** 只有 `style` 的强命中 ⇒ 推动量被压成 0。 */
  pushSuppressed: boolean | undefined;
  /** 认知层强命中是否已接管推动量。 */
  cognitionTookOver: boolean;
  /** 〔H263〕感受层的极性读数。 */
  polarityReading: Polarity | undefined;
  /** 〔H263〕感受层选中的读法。 */
  actReadingSelection: ReadingSelection | undefined;
  /** 感受层未作用的原因。 */
  feelNotRun: string | undefined;
  /** 〔R90〕矩阵位移读数（作用了）。 */
  feelMatrix: {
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
  /** 〔R90〕矩阵位移未作用的原因。 */
  feelMatrixNotRun: string | undefined;
  /** act 档读数四件套（行为三元组／矩阵行／系数／推动量）。 */
  actReading: {
    readonly act: { readonly act: string; readonly force: string; readonly certainty: string };
    readonly row: Readonly<Record<string, number>>;
    readonly factors: { readonly forceFactor: number; readonly certaintyFactor: number };
    readonly push: Readonly<Record<string, number>>;
    readonly modulation: ModulationResult;
  } | undefined;
  /** 〔H244〕期待落空读数。 */
  expectationReading: {
    readonly push: RelationPush;
    readonly pushMerged: Readonly<Record<string, number>>;
    readonly verdicts: readonly ExpectationVerdict[];
    readonly counts: Readonly<{ total: number; pending: number; relapsed: number; superseded: number }>;
  } | undefined;
  // ── 情绪十维（s6）────────────────────────────────────────────────────────────
  /** 六数（≈七数去掉 `d_acceptance`；`delta7` 的另一名字）。 */
  delta6: AppraisalDelta | undefined;
  /** 十维入参（上一轮状态＋六个拉动系数）。 */
  emo10In: PipelineSnapshot['emotion9'];
  /** 十维推进后的状态（轮末清惊讶前）。 */
  emo10: Emotion10State | undefined;
  /** 十维未推进的原因。 */
  emo10Why: string | undefined;
  /** 〔H237／H260〕动力学读数。 */
  dynamicsReading: ReturnType<typeof dynamicsReadingOf> | { readonly status: 'undetermined' | 'missing'; readonly why: string } | undefined;
  /** 〔H193〕趋近／疏离两维的读数。 */
  relationImpulse: RelationImpulseReading | undefined;
  /** 轮末 `clearInstant` 后的十维（下一轮入参）。 */
  emo10Next: Emotion10State | undefined;
  /** 唤醒＝`max(恐惧,怒,惊讶)`。 */
  arousal10: number | undefined;
  /** 激活推动量（舒缓不进）。 */
  pushes10: Readonly<Record<string, number>> | undefined;
  /** 逐维余量。 */
  headrooms10: Readonly<Record<string, number>> | undefined;
  /** 冲击信号（评价层唯一出口，本轮有效）。 */
  shock10: ShockDecision | undefined;
  /** 舒缓维的来路读数。 */
  relief: ReliefReading | undefined;
  /** 十维原样（含当轮惊讶）。 */
  levels10withSurprise: Readonly<Record<string, number>> | undefined;
  /** 段 3 派生量现算结果。 */
  s3Now: LiveDerivedResult;
  // ── 记忆读／写回 ─────────────────────────────────────────────────────────────
  /** 段 9 的检索入参（库＋检索时刻）。 */
  rc: PipelineSnapshot['recall'];
  /** 段 9 的检索配置（τ／d／增益）。 */
  retr: PipelineSnapshot['retrieval'];
  /** 段 9 的检索结果（库／检索输入／时刻）。 */
  found: {
    readonly retrieval: ReturnType<typeof retrieve>;
    readonly library: readonly MemoryEntry[];
    readonly retr: NonNullable<PipelineSnapshot['retrieval']>;
    readonly at: number;
  } | undefined;
  /** W3 影子读取未跑的原因。 */
  shadowNotRun: string | undefined;
  /** 实时没走 `m` 的原因。 */
  mErosionNotRun: string | undefined;
  /** W3 影子读取读数。 */
  shadowReading: ShadowReadReading | undefined;
  /** 涌现材料（内存当轮，不落盘）。 */
  emergentMaterial: EmergentMaterial | null;
  /** 读侧材料（同一份，只组一次；默认 null）。 */
  memoryMaterial: MemoryMaterial | null;
  /** 评价段读数（s5 的 `produced` 值；环境染色段在 s11 之后追加）。 */
  s5Value: Readonly<Record<string, unknown>> | undefined;
  // ── 感情（s7）────────────────────────────────────────────────────────────────
  /** 感情静息值（断面 `character.affectionBase` 六维）。 */
  affResting: Readonly<Record<string, number>> | undefined;
  /** 感情当前值（断面 `affectionPrevious`）。 */
  affCurrent: PipelineSnapshot['affectionPrevious'];
  /** 逐维窗口统计值（漂移腿入参）。 */
  affWindowStat: PipelineSnapshot['windowStat'];
  /** 驱动维取值。 */
  affDriverValues: PipelineSnapshot['driverValues'];
  /** 期待结账的信任位移。 */
  affExpectation: PipelineSnapshot['expectationTrust'];
  /** 沉淀层给的逐维落点偏移。 */
  affSettle: PipelineSnapshot['affectionSettle'];
  /** 行为推动腿用的矩阵件（`deps.actData.matrix`）。 */
  affectMatrixFile: ActData['matrix'];
  /** 行为推动腿读数（幅度表查表结果）。 */
  impulseLeg: ImpulseReading | null;
  /** 腿二（矩阵位移）读数。 */
  impulseMatrix: MatrixLegReading | undefined;
  /** 落进 s7 的逐维推动量（矩阵位移后的那一份）。 */
  affImpulse: Readonly<Record<string, number>> | null;
  /** 感情段产出。 */
  affection: ReturnType<typeof affectionOfEmotion> | undefined;
  // ── 记忆写／读／遗忘与表达（s8–s11）───────────────────────────────────────────
  /** 断面显式给的重要性（v4 七数里没有这一项）。 */
  apprImportance: number | undefined;
  /** 段 11 的环境染色段（与 s5 `tuning` 同一引用）。 */
  mod: ModulationSegmentOut;
  // ── 回合末写回／出口读数 ──────────────────────────────────────────────────────
  /** W2 写入侧的读数（没接 ⇒ undefined）。 */
  subconscious: TurnWriteReading | undefined;
}

/** 建一个空运行态：字段由各段按原顺序填（赋值点＝原局部变量声明点）。 */
export const createRunState = (): PipelineRunState => ({} as PipelineRunState);
