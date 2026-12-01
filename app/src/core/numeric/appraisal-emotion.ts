/**
 * core/numeric/appraisal-emotion.ts —— 评价六维 → 情绪前四对（八维）**数值核**
 * 规格＝`app/reports/spec-eval-emo-derivation.md` §1.2/§1.3/§1.4：`raw = b_d + Σ W[d,f]·f`；
 * `emo_d = clamp(gate_d·max(0,raw),0,1)`（`量化层设计.md:419-420`）。特征 F1–F7／门控取自 `./emotion-mapping.js`
 * （同一必要条件表 L294–L303）；本件只补核＋钳制＋§1.4 σ_k。⚠️ 系数（`参数清单.md:101` #3 的 W 72 数＋b
 * 8 数；`:103` #5 的 τ_base／κ_τ／w_τ）**未载** ⇒ 不填数：缺系数 ⇒ 该维 `undetermined`，不按 0 顶；悲伤的 `(1−a_other)` 与门控 `a_self` 恒等（F3+F4≡1），不重复乘。
 */
import { appraisalFeatures, emotionPushFromAppraisal } from './emotion-mapping.js';
import { defaultTextReader, type TextReader } from './io-defaults.js';
import { resolved, undeterminedBecause, undeterminedWithReason } from './undetermined.js';
import type { Resolved } from '../../types/numeric.js';
/** 规格 §1.1 的九个特征列（F8 `a_env` 取 0；F9 常数项 ≡1）。 */
export const KERNEL_FEATURES = ['F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7', 'F8', 'F9'] as const;
export type KernelFeature = (typeof KERNEL_FEATURES)[number];
/** 前四对八维的权威 id（第五对不在本式内）。〔H179 v4〕「期待」维已摘除（旧六维→情绪映射随之停用）。 */
export const FIRST_PAIR_EMOTION_IDS = ['emo_joy', 'emo_sadness', 'emo_acceptance', 'emo_disgust', 'emo_fear', 'emo_anger', 'emo_surprise'] as const;
/** 规格 §1.4 的 σ_k 三参（#5；文档未载）＋ §1.3 的系数形状（W 9 列 × 8 维 ＋ b 8 数）。 */
export interface SigmaParams { readonly tauBase: number; readonly kTau: number; readonly wTau: number }
export interface EmotionKernelCoefficients {
  readonly weights: Readonly<Record<string, Readonly<Partial<Record<KernelFeature, number>>>>>;
  readonly baselines: Readonly<Record<string, number>>;
  readonly sigma?: SigmaParams;
}
/** 特征／门控／逐维值三件（下游各取所需）。 */
export interface AppraisalEmotionReadout {
  readonly features: Resolved<Readonly<Record<KernelFeature, number>>>;
  readonly gates: Resolved<Readonly<Record<string, number>>>;
  readonly emotions: Readonly<Record<string, Resolved<number>>>;
}
const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));
/** 六维 → F1–F9（F8/F9 为规格定的常数列）。 */
export function kernelFeatures(appraisal: Readonly<Record<string, number>>): Resolved<Readonly<Record<KernelFeature, number>>> {
  const f = appraisalFeatures(appraisal);
  if (f.status !== 'resolved') return undeterminedWithReason(f.reason);
  return resolved({ F1: f.value.plea, F2: f.value.expe, F3: f.value.aOther, F4: f.value.aSelf, F5: f.value.ctrl, F6: f.value.cope, F7: f.value.impo, F8: 0, F9: 1 });
}
/** §1.4：`σ_k = clamp((ctrl − τ(ctrl))/w_τ,0,1)`，`τ(ctrl) = τ_base − κ_τ·(1−ctrl)`。 */
export function sigmaOf(ctrl: number, params: SigmaParams): number {
  return clamp01((ctrl - (params.tauBase - params.kTau * (1 - ctrl))) / params.wTau);
}
/** 评价六维 → 前四对八维（逐维 `Resolved`；某维系缺数 ⇒ 该维 `undetermined`，其余维照算）。 */
export function emotionValues(
  appraisal: Readonly<Record<string, number>>,
  coefficients?: EmotionKernelCoefficients,
): Readonly<Record<string, Resolved<number>>> {
  const features = kernelFeatures(appraisal);
  const gates = emotionPushFromAppraisal(appraisal);
  const readout: Record<string, Resolved<number>> = {};
  for (const id of FIRST_PAIR_EMOTION_IDS) {
    if (features.status !== 'resolved' || gates.status !== 'resolved') {
      const reason = features.status !== 'resolved' ? features.reason : (gates as { readonly reason: string }).reason;
      readout[id] = undeterminedBecause(`评价六维未定 ⇒ ${id} 无输入（${reason}）`);
      continue;
    }
    const row = coefficients?.weights[id];
    const b = coefficients?.baselines[id];
    if (row === undefined || typeof b !== 'number' || !Number.isFinite(b)) {
      readout[id] = undeterminedBecause(`${id}：映射系数未载（#3 的 W 72 数＋b 8 数；本件不填数）`);
      continue;
    }
    const missing = KERNEL_FEATURES.filter((f) => typeof row[f] !== 'number' || !Number.isFinite(row[f] as number));
    if (missing.length > 0) { readout[id] = undeterminedBecause(`${id}：W 行缺列 ${missing.join('／')}（不按 0 顶）`); continue; }
    const raw = b + KERNEL_FEATURES.reduce((sum, f) => sum + (row[f] as number) * features.value[f], 0);
    let factor = 1;
    if (id === 'emo_anger' || id === 'emo_fear') {
      if (coefficients?.sigma === undefined) {
        readout[id] = undeterminedBecause(`${id}：σ_k 三参未载（#5 的 τ_base／κ_τ／w_τ）`);
        continue;
      }
      const sigma = sigmaOf(features.value.F5, coefficients.sigma);
      factor = id === 'emo_anger' ? sigma : 1 - sigma;
    }
    readout[id] = resolved(clamp01(factor * (gates.value[id] as number) * Math.max(0, raw)));
  }
  return readout;
}
/** 一次读出特征／门控／逐维值。 */
export function readAppraisalEmotion(appraisal: Readonly<Record<string, number>>, coefficients?: EmotionKernelCoefficients): AppraisalEmotionReadout {
  return { features: kernelFeatures(appraisal), gates: emotionPushFromAppraisal(appraisal), emotions: emotionValues(appraisal, coefficients) };
}

/* ─────────── 系数来源：`app/data/eval-emo-coefficients.json`（单一事实源） ───────────
 * `参数清单.md:101` #3（W 9×8＋b 8）／`:103` #5（σ_k 三参）在资产里**未载实值**；
 * 该数据文件按 `spec-eval-emo-derivation.md` §1.3／§1.4 的**已载区间**给出**团队构造·可调**缺省值
 * （构造式写在该文件 `_meta.derivation`；换值只改数据文件）。★ 本件**不填任何数**：缺项即抛，
 * 不按 0 顶、不给默认值。 */
export const EVAL_EMO_COEFFICIENT_FILE = 'app/data/eval-emo-coefficients.json';

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const finiteOf = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);

/** 解析系数数据文件（根对象带 `coefficients`，也接受直接给 `coefficients` 三块）；缺项／非数即抛。 */
export function readEmotionKernelCoefficients(raw: unknown): EmotionKernelCoefficients {
  if (!isRecord(raw)) throw new Error(`${EVAL_EMO_COEFFICIENT_FILE}:根必须是对象`);
  const block = isRecord(raw['coefficients']) ? raw['coefficients'] : raw;
  const weightsRaw = block['weights'], baselinesRaw = block['baselines'], sigmaRaw = block['sigma'];
  if (!isRecord(weightsRaw) || !isRecord(baselinesRaw) || !isRecord(sigmaRaw)) {
    throw new Error(`${EVAL_EMO_COEFFICIENT_FILE}:coefficients 必须含 weights／baselines／sigma 三块对象`);
  }
  const weights: Record<string, Readonly<Record<KernelFeature, number>>> = {};
  const baselines: Record<string, number> = {};
  for (const id of FIRST_PAIR_EMOTION_IDS) {
    const row = weightsRaw[id];
    if (!isRecord(row)) throw new Error(`${EVAL_EMO_COEFFICIENT_FILE}:weights 缺 ${id} 行（不按 0 顶）`);
    const filled: Partial<Record<KernelFeature, number>> = {};
    const missing = KERNEL_FEATURES.filter((f) => finiteOf(row[f]) === null);
    if (missing.length > 0) throw new Error(`${EVAL_EMO_COEFFICIENT_FILE}:${id} 的 W 行缺列 ${missing.join('／')}（不按 0 顶）`);
    for (const f of KERNEL_FEATURES) filled[f] = finiteOf(row[f]) as number;
    weights[id] = filled as Readonly<Record<KernelFeature, number>>;
    const b = finiteOf(baselinesRaw[id]);
    if (b === null) throw new Error(`${EVAL_EMO_COEFFICIENT_FILE}:baselines 缺 ${id}（不按 0 顶）`);
    baselines[id] = b;
  }
  const tauBase = finiteOf(sigmaRaw['tauBase']), kTau = finiteOf(sigmaRaw['kTau']), wTau = finiteOf(sigmaRaw['wTau']);
  if (tauBase === null || kTau === null || wTau === null) throw new Error(`${EVAL_EMO_COEFFICIENT_FILE}:sigma 缺 τ_base／κ_τ／w_τ（不按 0 顶）`);
  if (!(wTau > 0)) throw new Error(`${EVAL_EMO_COEFFICIENT_FILE}:w_τ 必须 > 0（规格 §1.4 区间 (0,0.3]）`);
  return { weights, baselines, sigma: { tauBase, kTau, wTau } };
}

/** **注入口（纯）**：系数文件**原文** → 系数。去 BOM、解析、校验；坏 ⇒ 真抛。
 *  D1：文件怎么来的**不归本件管** —— 装配层（main）把原文／对象递进来。 */
export function parseEmotionKernelCoefficientsText(text: string): EmotionKernelCoefficients {
  return readEmotionKernelCoefficients(JSON.parse(text.replace(/^\uFEFF/u, '')) as unknown);
}

/** **注入口（纯）**：已解析的对象 → 系数（等价于 `readEmotionKernelCoefficients`，仅为调用侧对称留名）。 */
export function parseEmotionKernelCoefficients(raw: unknown): EmotionKernelCoefficients {
  return readEmotionKernelCoefficients(raw);
}

/** **产品读口（D1 起改为入参注入）**：`EVAL_EMO_COEFFICIENT_FILE` 仍是唯一的系数事实源，但
 *  **本件不再自己读盘**：读者由装配层注入（`readText`）。缺省读者仅供未迁移的旧调用点
 *  （`core/pipeline.ts`、`core/loop/l4-turn.ts` —— 不在 D1 写域）暂时取默认值，**handler 路径不经过它**。
 *  读不到／坏 ⇒ **真抛**（不返回空系数、不静默回退到门控值）。 */
export function loadEmotionKernelCoefficients(
  readText: TextReader = defaultTextReader,
  path: string = EVAL_EMO_COEFFICIENT_FILE,
): EmotionKernelCoefficients {
  let text: string;
  try {
    text = readText(path);
  } catch (error) {
    throw new Error(`${EVAL_EMO_COEFFICIENT_FILE}:读不到系数文件（本件不自读盘：读者须由装配层注入；路径相对工作目录）：${error instanceof Error ? error.message : String(error)}`);
  }
  return parseEmotionKernelCoefficientsText(text);
}
