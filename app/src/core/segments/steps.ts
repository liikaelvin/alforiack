/**
 * core/segments/steps.ts —— **段实现的唯一份**（U4-c：消掉 turn／pipeline 两套口径）
 *
 * 缘由：`pipeline.ts`（新链 s6／s7／s11）与 `turn.ts`／`loop/l4-turn.ts`（旧链）此前**各写一份**
 * 情绪一步（连续式 → 合成式）、感情一步（冲击检测 → 六维一步）、表达六维派生 ⇒ 同一口径存两份，
 * 两份都能决定输出。现三条公式**只在本文件出现一次**；两侧只做入参装配与错误策略包装。
 * 本件只转发、不取数：公式仍属各原实现件（`numeric/inertia-layer.ts`／`numeric/compose.ts`／
 * `numeric/affection-impact.ts`／`expression-derivation.ts`），**不重写、不加默认值**。
 */
import { deriveExpressionProfile, emotionStrengthOf } from '../expression-derivation.js';
import type { AddressThresholds, ExpressionDerivationResult } from '../expression-derivation.js';
import { affectionStep, detectImpact } from '../numeric/affection-impact.js';
import type { AffectionStepResult, ImpactFinding } from '../numeric/affection-impact.js';
import { loadAffectionState } from '../numeric/affection-state.js';
import type { SkippedDim } from '../numeric/affection-state.js';
import { composeDimension } from '../numeric/compose.js';
import { assertBaseUnchanged } from '../numeric/base-layer.js';
import { layerContinuousStep } from '../numeric/inertia-layer.js';
import type { Resolved } from '../../types/numeric.js';

/** 6 情绪：**一维一步**（已载连续式 `s·k·g(d) − d·r` → 已载合成式 `clamp(基线＋Σ染色)`）。 */
export function emotionDimStep(input: {
  readonly s: number; readonly current: number; readonly resting: number;
  readonly bounds: readonly [number, number]; readonly beta: number; readonly gain: number; readonly rate: number;
}): Resolved<number> {
  const step = layerContinuousStep('emotion', {
    s: input.s, d: input.current - input.resting, beta: input.beta, gain: input.gain, rate: input.rate,
  });
  if (step.status !== 'resolved') return step;
  return composeDimension({ baseline: input.current, stains: [step.value], bounds: input.bounds });
}

/** 7 感情：情绪出口 → 冲击检测 → 一步（`loadAffectionState` 定基线与 θ／C／β／k；缺项真抛，不按 0 顶）。
 *  〔R05〕**必填维＝基础五维**：暂缺维（数据件 `status:'pendingDriver'`，现为 `aff_longing`）缺值**不抛**，
 *  逐条进 `skipped`（带数据件原话理由）；**基础维缺值仍真抛**（不放松）。
 *  〔R49·二〕**`current`（可选）＝断面 `character.affection` 的当前值**：给了才把位移 `d = current − base` 交进
 *  `affectionStep`（回归量 `−d·r` 才有非零值）；**不给 ⇒ 与改前逐字相同**（`current` 取基线，位移恒 0）。
 *  〔R54·G12〕**`windowStat`（可选）＝逐感情维的「窗口统计值」**：给了才落**偏移量腿**
 *  `(窗口统计值 − 当前值) × 漂移系数`（系数取自已批 `aff.drift_coefficient` 0.03，经 `AffectionState` 带出）。
 *  **不给 ⇒ 漂移腿不发生**（`affectionStep` 读数 `drift.applied=false` ＋ 原话 gap），回归腿（#30 0.02）照旧。
 *  〔R60〕**`driverValues`（可选）＝驱动维的值**（现为 `aff_longing` ← 期待窗口「被满足比例」的两阶段函数）：
 *  驱动维**不走进式子**，值原样落 `after`；缺值（窗口里没有已定论样本）⇒ 该维进 `skipped`（理由「无可算输入」），
 *  **不按 0 顶、不拿当前值顶**。
 *  〔R71·#39〕**`impulse`（可选）＝幅度表换算好的一笔事件推动**（逐感情维，维单位，有符号）：
 *  给了 ⇒ 作为**又一条染色**落进同一份 `composeDimension`（读数 `step.impulse`）；**不给 ⇒ 该腿不发生**
 *  （缺口原话写进 `gaps`，不按 0 顶）。
 *  〔R87〕**`expectation`（可选）＝期待结账给的一笔信任位移**（现只有 `aff_trust`，有符号）：
 *  给了 ⇒ 再染一笔（读数 `step.expectation`）；**不给 ⇒ 该腿不发生**（「这一轮没有期待结账」，不按 0 顶）。
 *  〔R110·B-37／E-1〕**`settle`（可选）＝沉淀层给的逐维落点偏移**（感情六维，有符号，维单位）：
 *  给了 ⇒ 回归腿的目标由 `base` 改为 `base + settle_d`（读数 `step.settle`）；**不给 ⇒ 目标仍是 `base`
 *  （`base + 0 === base`），与改前逐位相同**。来源＝`adapters/sediment-wire.ts:sedimentWireOf`
 *  （`sedimentOf` 的产出；只六维、不含驱动维 `aff_longing`），`nowMs` 用本轮 `roundAt`（#67）。
 *  基座照旧一格不动（`settle` 只挪目标，不写 `base`／不写 13 轴；本函数末尾的 `assertBaseUnchanged` 是第二道闸）。 */
export function affectionOfEmotion(
  emotion: Readonly<Record<string, number>>,
  resting: Readonly<Record<string, number>>,
  paths: { readonly s4?: string; readonly approved?: string; readonly weights?: string } = {},
  current?: Readonly<Record<string, number>> | null,
  windowStat?: Readonly<Record<string, number>> | null,
  driverValues?: Readonly<Record<string, number>> | null,
  impulse?: Readonly<Record<string, number>> | null,
  expectation?: Readonly<Record<string, number>> | null,
  settle?: Readonly<Record<string, number>> | null,
  /** 〔所有者 2026-12-05〕**本轮冲击信号**（评价层 `shock.ts` 的唯一出口）；给了 ⇒ 不再按「情绪 ≥ θ」自判。 */
  shock?: { readonly shock: boolean; readonly basis: string } | null,
): { readonly classId: string; readonly current: Readonly<Record<string, number>>; readonly impact: ImpactFinding; readonly step: AffectionStepResult; readonly skipped: readonly SkippedDim[] } {
  const s = loadAffectionState(resting, paths, current);
  const impact = detectImpact({
    emotion, theta: s.theta, capC: s.capC,
    anxiety: s.current['aff_attach_anx'] as number, avoidance: s.current['aff_attach_avo'] as number,
    shift: null, rise: null, steps: null, // #37／#38 调制形状与 #39 幅度表未载 ⇒ 不调制、不换算档数
    shock: shock ?? null,
  });
  if (impact.status !== 'resolved') throw new Error(`冲击检测未定：${impact.reason}（不按 0 顶）`);
  // 〔R60〕驱动维：有值才送进式子；缺值的进 `skipped`（「无可算输入」，不按 0 顶）。
  const drivenIds: string[] = [];
  const driverGiven: Record<string, number> = {};
  const skipped = [...s.skipped];
  for (const row of s.driven) {
    const value = driverValues?.[row.id];
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      skipped.push({
        id: row.id,
        reason: `驱动源「${row.driver}」这一轮没有可算输入（窗口里没有已定论样本）⇒ 不出值（不按 0 顶、不拿别的维冒充）`,
        upstreamValue: null,
      });
      continue;
    }
    drivenIds.push(row.id);
    driverGiven[row.id] = value;
  }
  // 〔R62〕**两层分离的步级闸**：这一步是**抖动**（回归腿／偏移量腿／冲击位移）⇒ 基线一格都不许变。
  //   步前留一份基线（同一引用不算数），步后逐维比；变了就抛（`core/numeric/base-layer.ts` 的第二道闸也在
  //   断面级再比一次，两道互不依赖）。**这里不调 `assertBaseWriteSource('jitter')`**：那一道闸挂在
  //   「改基线」的入口上（本步根本不改基线）；把它挂到这里会把每一轮正常的抖动都误杀——反证见
  //   `_tmp/r62/layers.md` ③（路径人为打开后由「按值」那道闸拦住）。
  const baseBefore = { ...s.base };
  const step = affectionStep({
    current: s.current, base: s.base, bounds: s.bounds, regressionRate: s.regressionRate,
    driftCoefficient: s.driftCoefficient, ...(windowStat === undefined || windowStat === null ? {} : { windowStat }),
    beta: s.beta, gain: s.gain, impact: impact.value, push: null,
    skipped: skipped.map((row) => row.id),
    ...(drivenIds.length === 0 ? {} : { drivenIds, driverValues: driverGiven }),
    ...(impulse === undefined || impulse === null ? {} : { impulse }),
    ...(expectation === undefined || expectation === null ? {} : { expectation }),
    // 〔R110·B-37〕沉淀层给的落点偏移：只此一处传进 `affectionStep`（目标 `base → base + settle_d`）；
    //   没给（`null`／`undefined`）⇒ 一格不传 ⇒ 目标仍是 `base`（与改前逐位相同，不按 0 顶）。
    ...(settle === undefined || settle === null ? {} : { settle }),
  });
  if (step.status !== 'resolved') throw new Error(`感情一步未定：${step.reason}（不按 0 顶）`);
  assertBaseUnchanged(baseBefore, s.base, 'segments/steps.ts:affectionOfEmotion（抖动一步之后）');
  return { classId: s.classId, current: s.current, impact: impact.value, step: step.value, skipped };
}

/** 11 表达：上游取值 → 六维（合成式不重写；权重缺省＝等分，情绪强度缺省＝十维最大值）。 */
export function expressionProfileOf(input: {
  readonly baseline: ExpressionDerivationResult['profile']; readonly upstream: Readonly<Record<string, number>>;
  readonly weights?: Readonly<Record<string, Readonly<Record<string, number>>>> | null;
  readonly apprImportance?: number; readonly perceptionLandingE?: boolean;
  readonly addressThresholds?: AddressThresholds; readonly emotionStrength?: number;
}): ExpressionDerivationResult {
  return deriveExpressionProfile({
    baseline: input.baseline,
    weights: input.weights ?? null,
    upstream: input.upstream,
    apprImportance: input.apprImportance,
    perceptionLandingE: input.perceptionLandingE,
    addressThresholds: input.addressThresholds,
    emotionStrength: input.emotionStrength ?? emotionStrengthOf(input.upstream),
  });
}
