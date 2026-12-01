/**
 * core/numeric/approved-config.ts —— **把已批准数值接进实现**(L-51)
 *
 * 数据来源:`app/data/approved-values-stage3.json`(**唯一集中处**);读取在适配层,
 * 本文件只做**聚合与校验**(核心层不碰 IO)。
 *
 * ★ 纪律:本文件**不写任何数值**;所有数都从传入的文件来;缺项 ⇒ `undetermined`(**不给默认值**)。
 * ★ 产出中声明**整数语义**(L-55)。
 */

import { INTEGER_SEMANTICS, INTEGER_SEMANTICS_NOTE } from './rounding.js';
import { undeterminedBecause } from './undetermined.js';
import type { ApprovedValue, ApprovedValuesFile } from '../../types/approved.js';
import type { Resolved } from '../../types/numeric.js';

/**
 * 九个情绪维(与 `parameters.json` 的 `emo_*` 一致；〔H179 v4〕「期待」维已随所有者定稿摘除)。
 *
 * 〔H206 如实登记〕第十维 `emo_relief` **未加入本表**：本表的每一维都要求一条已批准衰减速率
 * `emo.decay_rate.<dim>`（`collectDecayRates` 缺项 ⇒ `undetermined`），而 `emo_relief` **没有**
 * 所有者批准的衰减速率；实测把它们一起加进来会让 `buildApprovedConfig` 变 `undetermined`
 * （`已批准数值缺项:emo.decay_rate.emo_relief`），进而 `buildAffectionState`
 * （`numeric/affection-state.ts:58-59` 对非 resolved **真抛**）当场抛错。
 * ⇒ 十维常量落在 `core/emotion10.ts:EMOTION10`；本表加维待所有者给出该衰减速率后一行补上（见
 * `app/reports/h206-relief-dim.md`「未决」）。
 */
export const EMOTION_DIMENSIONS: readonly string[] = [
  'emo_joy',
  'emo_sadness',
  'emo_acceptance',
  'emo_disgust',
  'emo_fear',
  'emo_anger',
  'emo_surprise',
  'emo_approach',
  'emo_distance',
];

/** 聚合后的阶段 3 配置(全部来自已批准数值)。 */
export interface Stage3ApprovedConfig {
  /** 每个情绪维的衰减速率(`emo.decay_rate.<dim>`)。 */
  readonly decayRateByDimension: Readonly<Record<string, number>>;
  /** 感情回归系数 #30。 */
  readonly regressionCoefficient: number;
  /** 漂移系数基准 #29。 */
  readonly driftCoefficient: number;
  /** 漂移分维三档。 */
  readonly driftBand: { readonly high: number; readonly base: number; readonly low: number };
  /** 关系阶段三轴边界。 */
  readonly stageBoundaries: Readonly<Record<string, number>>;
  /** 非对称性端点。 */
  readonly asymmetry: { readonly from: number; readonly to: number };
  /** 冲击阈值(基准 / 下限)。 */
  readonly theta: { readonly base: number; readonly min: number };
  /** 冲击封顶 C。 */
  readonly capC: number;
  /** 位移刚度。 */
  readonly betaEmo: number;
  readonly betaAff: number;
  /** 推动增益 k。 */
  readonly pushGain: number;
  /** **整数语义声明**(L-55)。 */
  readonly integerSemantics: string;
  readonly integerSemanticsNote: string;
}

function numberValue(value: ApprovedValue): number | null {
  return typeof value.value === 'number' ? value.value : null;
}

function recordValue(value: ApprovedValue): Record<string, number> | null {
  const raw = value.value;
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return null;
  }
  const out: Record<string, number> = {};
  for (const [key, entry] of Object.entries(raw)) {
    if (typeof entry === 'number') {
      out[key] = entry;
    }
  }
  return out;
}

/** 收 10 维情绪衰减速率（`task-121` 拆分：从 `buildApprovedConfig` 抽出；**只搬代码、行为不变**）。 */
function collectDecayRates(byId: Map<string, ApprovedValue>, missing: string[]): Record<string, number> {
  const decayRateByDimension: Record<string, number> = {};
  for (const dimension of EMOTION_DIMENSIONS) {
    const value = byId.get(`emo.decay_rate.${dimension}`);
    const rate = value === undefined ? null : numberValue(value);
    if (rate === null) {
      missing.push(`emo.decay_rate.${dimension}`);
    } else {
      decayRateByDimension[dimension] = rate;
    }
  }
  return decayRateByDimension;
}

/** 收三条阶段边界（`task-121` 拆分：同上；**只搬代码、行为不变**）。 */
function collectStageBoundaries(byId: Map<string, ApprovedValue>, missing: string[]): Record<string, number> {
  const stageBoundaries: Record<string, number> = {};
  for (const [axis, id] of [
    ['亲密', 'stage.boundary.intimacy'],
    ['渴望+专属感', 'stage.boundary.longing_commitment'],
    ['承诺+安全', 'stage.boundary.commitment_safety'],
  ] as const) {
    const value = byId.get(id);
    const boundary = value === undefined ? null : numberValue(value);
    if (boundary === null) {
      missing.push(id);
    } else {
      stageBoundaries[axis] = boundary;
    }
  }
  return stageBoundaries;
}

/**
 * 把已批准数值聚合成配置。
 * ⚠️ **任一项缺失即 `undetermined`**(逐个指名,不给默认值)。
 */
export function buildApprovedConfig(file: ApprovedValuesFile): Resolved<Stage3ApprovedConfig> {
  const byId = new Map<string, ApprovedValue>();
  for (const value of file.values) {
    byId.set(value.id, value);
  }
  const missing: string[] = [];

  const decayRateByDimension = collectDecayRates(byId, missing);

  const scalar = (id: string): number | null => {
    const value = byId.get(id);
    if (value === undefined) {
      missing.push(id);
      return null;
    }
    const number = numberValue(value);
    if (number === null) {
      missing.push(`${id}(非标量)`);
    }
    return number;
  };

  const regressionCoefficient = scalar('aff.regression_coefficient');
  const driftCoefficient = scalar('aff.drift_coefficient');
  const capC = scalar('impact.cap_c');
  const betaEmo = scalar('inertia.beta_emo');
  const betaAff = scalar('inertia.beta_aff');
  const pushGain = scalar('inertia.push_gain_k');

  const driftBandValue = byId.get('aff.drift_band');
  const driftBandRecord = driftBandValue === undefined ? null : recordValue(driftBandValue);
  if (driftBandRecord === null || driftBandRecord['high'] === undefined || driftBandRecord['base'] === undefined || driftBandRecord['low'] === undefined) {
    missing.push('aff.drift_band');
  }

  const thetaValue = byId.get('impact.theta');
  const thetaRecord = thetaValue === undefined ? null : recordValue(thetaValue);
  if (thetaRecord === null || thetaRecord['base'] === undefined || thetaRecord['min'] === undefined) {
    missing.push('impact.theta');
  }

  const asymValue = byId.get('aff.asymmetry_multiplier');
  const asymRecord = asymValue === undefined ? null : recordValue(asymValue);
  if (asymRecord === null || asymRecord['from'] === undefined || asymRecord['to'] === undefined) {
    missing.push('aff.asymmetry_multiplier');
  }

  const stageBoundaries = collectStageBoundaries(byId, missing);

  if (missing.length > 0) {
    return undeterminedBecause<Stage3ApprovedConfig>(`已批准数值缺项:${missing.join(', ')}`);
  }

  return {
    status: 'resolved',
    value: {
      decayRateByDimension,
      regressionCoefficient: regressionCoefficient ?? 0,
      driftCoefficient: driftCoefficient ?? 0,
      driftBand: {
        high: driftBandRecord?.['high'] ?? 0,
        base: driftBandRecord?.['base'] ?? 0,
        low: driftBandRecord?.['low'] ?? 0,
      },
      stageBoundaries,
      asymmetry: { from: asymRecord?.['from'] ?? 0, to: asymRecord?.['to'] ?? 0 },
      theta: { base: thetaRecord?.['base'] ?? 0, min: thetaRecord?.['min'] ?? 0 },
      capC: capC ?? 0,
      betaEmo: betaEmo ?? 0,
      betaAff: betaAff ?? 0,
      pushGain: pushGain ?? 0,
      integerSemantics: INTEGER_SEMANTICS,
      integerSemanticsNote: INTEGER_SEMANTICS_NOTE,
    },
  };
}
