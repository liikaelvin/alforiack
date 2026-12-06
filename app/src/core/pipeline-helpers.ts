/**
 * core/pipeline-helpers.ts —— **段装配用的小算式**：调制基线（唤醒静息）、表达六维、十维一步、记忆写、觉醒读数。
 *
 * 算式本身仍只有一份（真正的数值实现分别在 `segments/steps.ts`／`emotion10.ts`／`memory/**`／`numeric/**`）；
 * 本件只是拆前的同文件小工具，逐字搬出、行为不变。
 */

import { encodingWeight, initialActivation } from './memory/initial-activation.js';
import { writeMemory } from './memory/library.js';
import type { ModTargets } from './numeric/modulation.js';
import type { ExpressionDerivationResult } from './expression-derivation.js';
import { layerContinuousStepDetail } from './numeric/inertia-layer.js';
import { computeAwareness } from './numeric/awareness.js';
import { emotionDimStep } from './segments/steps.js';
import type { L4EmotionInput, L4MemoryInput } from './loop/l4-turn.js';
import type { Resolved } from '../types/numeric.js';
import type { PipelineAwarenessDeps, AwarenessWakeReading, AwarenessTurnReading } from './pipeline-types-input.js';
import type { PipelineSnapshot } from './pipeline-types-result.js';
import { clamp } from './pipeline-readings.js';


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
export function withArousalBaseline(derived: NonNullable<PipelineSnapshot['derived']>, delta: number): { readonly derived: NonNullable<PipelineSnapshot['derived']>; readonly landed: boolean } {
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
export function currentValuesOf(snap: PipelineSnapshot): Readonly<Record<string, number>> | undefined {
  const fromEmotion = snap.emotion?.current;
  const fromAffection = snap.affection?.emotion;
  const merged = { ...(fromAffection ?? {}), ...(fromEmotion ?? {}) };
  if (Object.keys(merged).length > 0) return merged;
  return snap.state.emotion;
}

/** ③ 表达六维：句长区间 ×scale、三个标量 +Δ，全部钳到硬界 `[0,1]`（`变量定义` §3.1–3.6）。
 *  `landed`＝**实际落点**（四维里有任一项钳前钳后真不同；全 0 档＋scale=1 ⇒ false）。 */
export function withExpressionTuning(result: ExpressionDerivationResult, steps: ModTargets['expression']): { readonly result: ExpressionDerivationResult; readonly landed: boolean } {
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
export function stepEmotion(input: Omit<L4EmotionInput, 'push' | 'coefficients'>, push: Readonly<Record<string, Resolved<number>>>) {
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
export function writeEntry(environment: string, importance: number, memory: L4MemoryInput, sentence: string) {
  const triple = { emotionStrength: memory.emotionStrength, importance, cacheAttention: memory.cacheAttention };
  const activation = initialActivation(triple, { aMin: memory.aMin, span: memory.span });
  const library = writeMemory(memory.library ?? [], { id: memory.id, text: `${environment}｜用户说：${sentence}`, atEpochSeconds: memory.atEpochSeconds, memoryType: '情景', importance }, { initialActivation: activation.activation });
  const entry = library[library.length - 1];
  if (entry === undefined) throw new Error('记忆写入未产出条目（不静默当成功）');
  return { entry, library, encodingWeight: encodingWeight(triple), initialActivation: activation.activation };
}
/** 唤醒入参 → 读数（缺 ⇒ `null`：**不造名字、不自造 N、不自造跨轮计数**）。坏值 ⇒ 抛（契约违例不是缺项）。 */
export function wakeReadingOf(deps: PipelineAwarenessDeps | undefined): AwarenessWakeReading {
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
export function awarenessReadingOf(deps: PipelineAwarenessDeps | undefined): AwarenessTurnReading {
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
