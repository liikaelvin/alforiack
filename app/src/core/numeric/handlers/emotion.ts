/**
 * core/numeric/handlers/emotion.ts —— **情绪**模块的 `handle` 形态（D1：只包一层）
 *
 * ## 包了什么
 * ① 评价六维 → 推动量：既有 `numeric/appraisal-emotion.ts:readAppraisalEmotion`（门控×线性核×σ_k）；
 * ② 推动量 → 情绪一步：既有 `core/segments/steps.ts:emotionDimStep`（连续式→合成式），
 *    入参装配与 `core/pipeline.ts:stepEmotion` **同序同参**（`current`／`resting`／`bounds`／`beta`／`gain`／`rate`）。
 * 本件**不重写任何算式**，只装配 + 交 `patch`；缺系数／缺一步入参 ⇒ 该维记 `undetermined` 并列出（不按 0 顶）。
 *
 * ## 读盘
 * **0**。系数（`EmotionKernelCoefficients`，已解析对象）由 main 注入：本件不调 `loadEmotionKernelCoefficients`。
 *
 * ## 编排
 * 不 emits：段间跳转归 main 的分派（A3）。
 */
import { parseEmotionKernelCoefficients, readAppraisalEmotion, type EmotionKernelCoefficients } from '../appraisal-emotion.js';
import type { HandlerContext, HandlerOutput, RegisteredModule } from '../../main.js';
import { emotionDimStep } from '../../segments/steps.js';
import type { SignalId } from '../../events.js';
import type { Resolved } from '../../../types/numeric.js';
import { asNumberRecord, asRecord, optionalField, requireField } from './payload.js';

/** 模块 id＝它的缓存片区名。 */
export const EMOTION_MODULE_ID = 'emotion';
/** 只监听段 6（`PIPE_SEGMENTS` 的「情绪」）。 */
export const EMOTION_SIGNALS: readonly SignalId[] = ['s6.emotion'];

/** 一维一步的入参（`s` 由推动量给；其余由装配层从断面／已批标量取）。 */
export interface EmotionStepInputs {
  readonly current: Readonly<Record<string, number>>;
  readonly resting: Readonly<Record<string, number>>;
  readonly bounds: Readonly<Record<string, readonly [number, number]>>;
  readonly beta: number;
  readonly gain: number;
  readonly decayRate: Readonly<Record<string, number>>;
}

/** 取一步入参（缺键即抛；不做默认值）。 */
function stepInputsOf(raw: unknown): EmotionStepInputs {
  const record = asRecord(raw, EMOTION_MODULE_ID, 'emotion');
  const boundsRaw = asRecord(requireField(record, 'bounds', EMOTION_MODULE_ID), EMOTION_MODULE_ID, 'emotion.bounds');
  const bounds: Record<string, readonly [number, number]> = {};
  for (const [id, band] of Object.entries(boundsRaw)) {
    if (!Array.isArray(band) || band.length !== 2 || typeof band[0] !== 'number' || typeof band[1] !== 'number') {
      throw new Error(`${EMOTION_MODULE_ID}：emotion.bounds.${id} 必须是 [low, high]（收到 ${JSON.stringify(band)}）`);
    }
    bounds[id] = [band[0], band[1]];
  }
  const beta = requireField(record, 'beta', EMOTION_MODULE_ID);
  const gain = requireField(record, 'gain', EMOTION_MODULE_ID);
  if (typeof beta !== 'number' || !Number.isFinite(beta)) throw new Error(`${EMOTION_MODULE_ID}：emotion.beta 必须是有限数`);
  if (typeof gain !== 'number' || !Number.isFinite(gain)) throw new Error(`${EMOTION_MODULE_ID}：emotion.gain 必须是有限数`);
  return {
    current: asNumberRecord(requireField(record, 'current', EMOTION_MODULE_ID), EMOTION_MODULE_ID, 'emotion.current'),
    resting: asNumberRecord(requireField(record, 'resting', EMOTION_MODULE_ID), EMOTION_MODULE_ID, 'emotion.resting'),
    bounds,
    beta,
    gain,
    decayRate: asNumberRecord(requireField(record, 'decayRate', EMOTION_MODULE_ID), EMOTION_MODULE_ID, 'emotion.decayRate'),
  };
}

/** 取系数的两种注入形态都接：**已解析**（`weights`／`baselines` 在根）或**数据文件原文对象**
 *  （根带 `coefficients` 三块）。归一化走纯解析器 `parseEmotionKernelCoefficients`（不读盘）。 */
function coefficientsOf(raw: unknown): EmotionKernelCoefficients {
  const record = asRecord(raw, EMOTION_MODULE_ID, 'coefficients');
  if (typeof record['weights'] === 'object' && record['weights'] !== null
    && typeof record['baselines'] === 'object' && record['baselines'] !== null) {
    return record as unknown as EmotionKernelCoefficients;
  }
  return parseEmotionKernelCoefficients(record);
}

/** 情绪：评价六维（＋注入的系数）→ 推动量；若同时给了「一步入参」⇒ 再走一步得本轮情绪值。 */
export async function handleEmotion(context: HandlerContext): Promise<HandlerOutput> {
  const { signal } = context;
  if (!EMOTION_SIGNALS.includes(signal.id)) {
    throw new Error(`${EMOTION_MODULE_ID}：只处理 ${EMOTION_SIGNALS.join('／')}，收到「${signal.id}」（不自认信号）`);
  }
  const dims = asNumberRecord(requireField(signal.payload, 'appraisal', EMOTION_MODULE_ID), EMOTION_MODULE_ID, 'appraisal');
  const coefficients = coefficientsOf(requireField(signal.payload, 'coefficients', EMOTION_MODULE_ID));
  const push = readAppraisalEmotion(dims, coefficients).emotions;

  const rawStep = optionalField(signal.payload, 'emotion');
  if (rawStep === undefined) {
    return { patch: [{ owner: EMOTION_MODULE_ID, data: { 'emotion.push': { ...push } } }], emits: [] };
  }
  const inputs = stepInputsOf(rawStep);
  const values: Record<string, number> = {};
  const undetermined: string[] = [];
  for (const [id, s] of Object.entries(push) as readonly (readonly [string, Resolved<number>])[]) {
    const current = inputs.current[id]; const resting = inputs.resting[id]; const bounds = inputs.bounds[id]; const rate = inputs.decayRate[id];
    if (current === undefined || resting === undefined || bounds === undefined || rate === undefined || s.status !== 'resolved') {
      undetermined.push(id);
      continue;
    }
    const composed = emotionDimStep({ s: s.value, current, resting, bounds, beta: inputs.beta, gain: inputs.gain, rate });
    if (composed.status !== 'resolved') { undetermined.push(id); continue; }
    values[id] = composed.value;
  }
  return {
    patch: [{
      owner: EMOTION_MODULE_ID,
      data: { 'emotion.push': { ...push }, 'emotion.values': values, 'emotion.undetermined': undetermined },
    }],
    emits: [],
  };
}

/** 契约（`requires`／`provides` 是结构标签；值域归 A1）。 */
export const emotionModule: RegisteredModule = {
  id: EMOTION_MODULE_ID,
  on: EMOTION_SIGNALS,
  requires: ['appraisal.dims', 'emotion.coefficients', 'emotion.stepInputs'],
  provides: ['emotion.push', 'emotion.values'],
  handle: handleEmotion,
};
