/**
 * core/loop/l4-turn.ts —— **L4 对话一轮**：输入 → 感知 → 评价 → 情绪更新 → **感情一步（管道 7）** → 记忆写入 → 表达输出
 * 出处：`team/CLOSED-LOOP.md` L4 行；执行侧见 `core/numeric/eight-steps.ts`（第 1 步评价＝[模型]、第 3 步＝[代码]但
 * 内部式未逐式转述 ⇒ 由调用方给值，本文件不自造公式）；各输入面出处见 `app/scripts/l4-turn.mjs` 文件头。
 * **只编排、不取任何数值**：感知走 `perceive.ts`；评价六维与「评价→情绪的推动量」映射文档未载
 * ⇒ 由调用方给（不按 0 顶）；情绪一步走**已载连续式** `s·k·g(d) − d·r` 再按**已载合成式**
 * `clamp(基线 + Σ 染色)` 落维，β／k／r 是**已批数值**由调用方传入；记忆写入走 `writeMemory` ＋
 * 已批算子 `A₀ = A_min + span·编码权重`；表达六维断面数值亦未载（#20／#14–#18）⇒ 由调用方给。
 * ⚠️ 一步 Δ 直接叠加属离散化写法（缺口 G-016 未载）⇒ 由调用方选，脚本记进留档。缺项一律真报错。
 */
import { renderExpression, validateRenderedForm } from '../expression.js';
import { assembleInjection } from '../injection.js';
import { writeMemory } from '../memory/library.js';
import { encodingWeight, initialActivation } from '../memory/initial-activation.js';
import { affectionOfEmotion, emotionDimStep } from '../segments/steps.js';
import { emotionValues, loadEmotionKernelCoefficients } from '../numeric/appraisal-emotion.js';
import { perceiveObservation } from '../perception/perceive.js';
import type { AffectionStepResult, ImpactFinding } from '../numeric/affection-impact.js';
import type { EmotionKernelCoefficients } from '../numeric/appraisal-emotion.js';
import type { Llm } from '../../ports/llm.js';
import type { ExpressionProfile } from '../../types/expression.js';
import type { ArchiveInput, Injection } from '../../types/injection.js';
import type { MemoryEntry } from '../../types/memory.js';
import type { Timestamp } from '../../types/time.js';
import type { PerceptionObservation, WorldObservation } from '../../types/world.js';

export interface L4Appraisal { readonly dims: Readonly<Record<string, number>>; readonly importance: number }
export interface L4EmotionInput {
  readonly resting: Readonly<Record<string, number>>; readonly current: Readonly<Record<string, number>>;
  /** 推动量 `s`（按维）；**不给** ⇒ 由 `appraisal` 六维经 `emotionValues`（映射核 W／b／σ_k，系数取自 `app/data/eval-emo-coefficients.json`）产八维。 */
  /** 推动量 `s`（按维）。**产品主链路不再采信非空表**：推动量一律由 `appraisal` 六维经 `emotionValues`
   *  （映射核 W／b／σ_k，系数自读 `app/data/eval-emo-coefficients.json`）产八维；只有**显式空表** `{}`
   *  ＝「本轮声明无推动」（既有负控制口径）原样生效。 */
  readonly bounds: Readonly<Record<string, readonly [number, number]>>; readonly push?: Readonly<Record<string, number>>;
  /** 映射核系数；不给 ⇒ 由本件自读 `app/data/eval-emo-coefficients.json`（缺／坏 ⇒ 真抛，不用门控值顶替）。 */
  readonly coefficients?: EmotionKernelCoefficients;
  readonly decayRate: Readonly<Record<string, number>>; readonly beta: number; readonly gain: number;
}
export interface L4MemoryInput {
  readonly id: string; readonly atEpochSeconds: number; readonly emotionStrength: number;
  readonly cacheAttention: number; readonly aMin: number; readonly span: number;
  /** **上一轮结束时的库**（管道 8 的出／入口）。不给 ⇒ 空库（＝恰一条，与改前逐位一致）。
   * 给 ⇒ 本轮条目**追加在原库之后**，整库随结果回交 ⇒ 管道 9 可原样接住，不必调用方手拼库。 */
  readonly library?: readonly MemoryEntry[];
}
export interface L4Input {
  readonly sentence: string; readonly observation: WorldObservation; readonly appraisal: L4Appraisal;
  readonly emotion: L4EmotionInput; readonly expression: ExpressionProfile; readonly archive: ArchiveInput;
  readonly constraint: string; readonly deadline: Timestamp; readonly memory: L4MemoryInput;
}
export interface L4EmotionChange { readonly id: string; readonly before: number; readonly after: number; readonly delta: number }
/** **管道 7 的感情段读数**（p7c 接入；本文件的出口）：冲击＋六维一步＋巩固交接量。 */
export interface L4AffectionResult {
  readonly classId: string; readonly current: Readonly<Record<string, number>>; readonly after: Readonly<Record<string, number>>;
  readonly changed: readonly L4EmotionChange[]; readonly impact: ImpactFinding; readonly deltas: Readonly<Record<string, number>>;
  readonly consolidation: AffectionStepResult['consolidation']; readonly gaps: readonly string[];
}
export interface L4TurnResult {
  readonly perception: PerceptionObservation; readonly emotionBefore: Readonly<Record<string, number>>;
  readonly emotionAfter: Readonly<Record<string, number>>; readonly changes: readonly L4EmotionChange[];
  readonly memory: MemoryEntry; readonly encodingWeight: number; readonly initialActivation: number;
  /** **本轮结束时的整库**（＝传入的 `memory.library` ＋ 本轮这条）；管道 9 的入口直接取它。 */
  readonly library: readonly MemoryEntry[];
  readonly expressionBlock: string; readonly injection: Injection; readonly reply: string;
  /** **管道 7 的感情段**（冲击检测 → 六维一步 → 上限/巩固）：由 `emotionAfter`（本轮情绪出口）驱动。 */
  readonly affection: L4AffectionResult;
}
/** 感情段：**实现唯一份在 `segments/steps.ts:affectionOfEmotion`**（U4-c 去重）；本件只做形状转换。
 *  初值／基线／区间与 θ／C／r／β／k 由数据件取（类由情绪静息值定）；未定 ⇒ **真抛**。 */
function stepAffection(input: L4Input, emotionAfter: Readonly<Record<string, number>>): L4AffectionResult {
  const { classId, current, impact, step } = affectionOfEmotion(emotionAfter, input.emotion.resting);
  return {
    classId, current, after: step.after, changed: step.changed,
    impact, deltas: step.impact?.deltas ?? {}, consolidation: step.consolidation, gaps: step.gaps,
  };
}
/** 情绪更新：逐维一步（公式唯一份在 `segments/steps.ts:emotionDimStep`，U4-c 去重）；只把**真有变化**的维记进 `changes`。 */
function updateEmotion(input: L4EmotionInput): { after: Record<string, number>; changes: L4EmotionChange[] } {
  const pushTable = input.push;
  if (pushTable === undefined) throw new Error('情绪推动量未提供（不按 0 顶）');
  const after: Record<string, number> = { ...input.current }; const changes: L4EmotionChange[] = [];
  for (const id of Object.keys(input.current).sort()) {
    const before = input.current[id] as number;
    const push = pushTable[id];
    if (push === undefined) continue; // 未给推动 ⇒ 本维不动（不按 0 顶）
    const resting = input.resting[id], bounds = input.bounds[id], rate = input.decayRate[id];
    if (resting === undefined) throw new Error(`情绪维「${id}」缺静息值（不代拟）`);
    if (bounds === undefined) throw new Error(`情绪维「${id}」缺区间 low/high（不代拟）`);
    if (rate === undefined) throw new Error(`情绪维「${id}」缺衰减速率 emo.decay_rate.${id}（不补默认值）`);
    const composed = emotionDimStep({ s: push, current: before, resting, bounds, beta: input.beta, gain: input.gain, rate });
    if (composed.status !== 'resolved') throw new Error(`情绪维「${id}」一步未定（连续式或合成式）：${composed.reason}`);
    after[id] = composed.value;
    if (composed.value !== before) changes.push({ id, before, after: composed.value, delta: composed.value - before });
  }
  return { after, changes };
}

/** 推动量：**主链路一律取自映射核**（`emotionValues`：门控×线性核×σ_k，系数由本件自读
 *  `app/data/eval-emo-coefficients.json`，也可由调用方 `emotion.coefficients` 给）。
 *  - 调用方给的**非空** `push` **不再采信**——那是文档未载的旧测试推动量（八步第 1 步＝[模型]），
 *    采信它则产品链永远读不到系数（pipe-5c 的堵点就是这条）；
 *  - 调用方给**显式空表** `push: {}` ⇒ 原样返回空表＝「本轮声明无推动」（既有负控制口径，读数不变）；
 *  - 系数读不到／任一维未定 ⇒ **真抛**（不用门控值／0 顶替）。 */
function pushOf(input: L4Input): Readonly<Record<string, number>> {
  const declared = input.emotion.push;
  if (declared !== undefined && Object.keys(declared).length === 0) return declared;
  const coefficients = input.emotion.coefficients ?? loadEmotionKernelCoefficients();
  const derived = emotionValues(input.appraisal.dims, coefficients);
  const undetermined = Object.entries(derived).filter(([, value]) => value.status !== 'resolved');
  if (undetermined.length > 0) {
    throw new Error(`评价→情绪推动量未定：${undetermined.map(([id, value]) => `${id}（${value.status === 'resolved' ? '' : value.reason}）`).join('；')}`);
  }
  return Object.fromEntries(Object.entries(derived).map(([id, value]) => [id, value.status === 'resolved' ? value.value : Number.NaN]));
}

/** 跑一轮：感知 →（评价由调用方给）→ 情绪更新 → 记忆写入 → 表达层渲染 → 模型端口回话。 */
export async function runL4Turn(llm: Llm, input: L4Input): Promise<L4TurnResult> {
  const perception = perceiveObservation(input.observation);
  const { after, changes } = updateEmotion({ ...input.emotion, push: pushOf(input) });
  const affection = stepAffection(input, after); // 管道 7：情绪出口 → 冲击检测 → 感情六维一步
  const triple = {
    emotionStrength: input.memory.emotionStrength,
    importance: input.appraisal.importance,
    cacheAttention: input.memory.cacheAttention,
  };
  const weight = encodingWeight(triple);
  const activation = initialActivation(triple, { aMin: input.memory.aMin, span: input.memory.span });
  const written = writeMemory(input.memory.library ?? [], {
    id: input.memory.id,
    text: `${perception.environment}｜用户说：${input.sentence}`,
    atEpochSeconds: input.memory.atEpochSeconds,
    memoryType: '情景',
    importance: input.appraisal.importance,
  }, { initialActivation: activation.activation });
  const entry = written[written.length - 1]; if (entry === undefined) throw new Error('记忆写入未产出条目（不静默当成功）');
  validateRenderedForm(input.expression); // 表达层出口自检（块名＋六维各一行）
  const expressionBlock = renderExpression(input.expression);
  const injection = assembleInjection(input.archive, { expression: input.expression }, input.constraint);
  const reply = await llm.complete({
    system: injection.text,
    messages: [{ role: 'user', content: input.sentence }],
    deadline: input.deadline,
  });
  return {
    perception, emotionBefore: { ...input.emotion.current }, emotionAfter: after, changes, memory: entry, library: written,
    encodingWeight: weight, initialActivation: activation.activation, expressionBlock, injection, reply, affection,
  };
}
