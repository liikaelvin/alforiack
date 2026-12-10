/**
 * core/numeric/window-drift.ts —— **「情绪积累 → 感情漂移」的映射表**(表驱动 ＋ 计算函数)
 *
 * ## 出处(逐条对行)
 * 八行原表 = `感情更新机制.md` **L263–270**;读法段 = **L274–277**;
 * 「不能写成单调递增」= **L283–284**;幅度不进表 = **L247**「系数 0.02 – 0.05」。
 *
 * ## 三条口径(照 spec-fix-mememo §3,不自造)
 * ① **表只给方向**(`direction` 只有 `±1`),**幅度**由外层乘那个系数 ⇒ 本文件不算幅度;
 * ② **条件侧读哪一维的哪一个量**是**入参**(`WindowLevels`),不是硬编码
 *    —— 依据:L274–277 只逐字给了三种读法(`win_mean`/`win_freq`、「`win_peak` 出现而
 *    `win_recovery` 不成立」、「`win_recovery` 成立」);
 * ③ **`high`／`low` 具体线未载**(`参数清单` L170)==> **入参**;缺线 ⇒ `undetermined`(**不补默认值**)。
 *
 * ⚠️ 第 8 行必须保留形状:渴望**向下**(L270「**渴望 ↓(习得性无助)**」)—— L283–284 明写
 *    「这个形状必须在实现里保留,**不能写成单调递增**」。
 */

import { resolved, undeterminedBecause, undeterminedWithReason } from './undetermined.js';
import type { DriftEffect, WindowCondition, WindowDriftRule, WindowLevels, WindowStats } from '../../types/emotion.js';
import type { Resolved } from '../../types/numeric.js';

/** 条件侧的三组维度(逐条对应 L263–270 的字面)。 */
const JOY_APPROACH_ACCEPTANCE: readonly string[] = ['emo_joy', 'emo_approach', 'emo_acceptance'];
const SADNESS_DISTANCE_FEAR: readonly string[] = ['emo_sadness', 'emo_distance', 'emo_fear'];
const ANGER: readonly string[] = ['emo_anger'];
const FEAR: readonly string[] = ['emo_fear'];
const APPROACH: readonly string[] = ['emo_approach'];
/** 〔H179 v4〕「期待」维已摘除 ⇒ 渴望组**空**（该条驱动规则随之无维度可读）；
 *  算式一字未动，是否补一维替代**不代定值**（见 `team/spec-emotion-v4.md` §6／§7）。 */
const LONGING: readonly string[] = [];

/** 「持续偏高」读 `win_mean` / `win_freq`(L264–269 的读法;L274–275 原样句)。 */
function highMeanFreq(dims: readonly string[]): readonly WindowCondition[] {
  return [
    { dims, statistic: 'win_mean', op: 'high' },
    { dims, statistic: 'win_freq', op: 'high' },
  ];
}

/**
 * 「持续偏高**且未被安抚**」读 `win_peak` **出现**而 `win_recovery` **不成立**(L265;L275 原样句)。
 * ★ L275 判的是**有无／成立**,不是过一条线 ⇒ `win_peak` 用 `present`(**不读线、不需要线值**);
 *   改前写的是 `op: 'high'`,那会去要一条 L275 未载的线(把「出现」读成「过线」)。
 */
function peakWithoutRecovery(dims: readonly string[]): readonly WindowCondition[] {
  return [
    { dims, statistic: 'win_peak', op: 'present' },
    { dims, statistic: 'win_recovery', op: 'absent' },
  ];
}

/** 「快速回落」读 `win_recovery` 成立(L266;L276 原样句)。 */
function recoveryPresent(dims: readonly string[]): readonly WindowCondition[] {
  return [{ dims, statistic: 'win_recovery', op: 'present' }];
}

/**
 * **映射表**:八条,逐条对齐 `感情更新机制.md` L263–270(一行一条,`sourceLine` 无重复)。
 */
export const WINDOW_DRIFT_RULES: readonly WindowDriftRule[] = [
  {
    ruleId: 'drift.l263.joy-approach-acceptance-high',
    sourceLine: 'L263',
    conditions: highMeanFreq(JOY_APPROACH_ACCEPTANCE),
    effects: [
      { target: 'aff_intimacy', direction: 1 },
      { target: 'aff_trust', direction: 1 },
      { target: 'aff_longing', direction: 1 },
    ],
  },
  {
    ruleId: 'drift.l264.sadness-distance-fear-high',
    sourceLine: 'L264',
    conditions: highMeanFreq(SADNESS_DISTANCE_FEAR),
    effects: [
      { target: 'aff_attach_anx', direction: 1 },
      { target: 'aff_attach_avo', direction: 1 },
      { target: 'aff_trust', direction: -1 },
    ],
  },
  {
    ruleId: 'drift.l265.anger-high-not-soothed',
    sourceLine: 'L265',
    conditions: peakWithoutRecovery(ANGER),
    effects: [
      { target: 'aff_trust', direction: -1 },
      { target: 'aff_attach_avo', direction: 1 },
    ],
  },
  {
    ruleId: 'drift.l266.anger-soothed-recovered',
    sourceLine: 'L266',
    conditions: recoveryPresent(ANGER),
    effects: [
      { target: 'aff_trust', direction: 1 },
      { target: 'aff_attach_avo', direction: -1 },
    ],
  },
  {
    ruleId: 'drift.l267.fear-caught',
    sourceLine: 'L267',
    conditions: [
      { dims: FEAR, statistic: 'win_peak', op: 'high' },
      { dims: FEAR, statistic: 'win_recovery', op: 'present' },
    ],
    effects: [
      { target: 'aff_attach_anx', direction: -1 },
      { target: 'aff_trust', direction: 1 },
    ],
  },
  {
    ruleId: 'drift.l268.approach-answered',
    sourceLine: 'L268',
    conditions: [
      { dims: APPROACH, statistic: 'win_freq', op: 'high' },
      { dims: APPROACH, statistic: 'win_recovery', op: 'present' },
    ],
    effects: [
      { target: 'aff_attach_avo', direction: -1 },
      { target: 'aff_intimacy', direction: 1 },
    ],
  },
  {
    ruleId: 'drift.l269.longing-met',
    sourceLine: 'L269',
    conditions: highMeanFreq(LONGING),
    effects: [
      { target: 'aff_commitment', direction: 1 },
      { target: 'aff_longing', direction: 1 },
    ],
  },
  {
    ruleId: 'drift.l270.longing-unmet-helplessness',
    sourceLine: 'L270',
    conditions: [
      { dims: LONGING, statistic: 'win_mean', op: 'high' },
      { dims: LONGING, statistic: 'win_recovery', op: 'absent' },
    ],
    // ★ 渴望**向下**(L270「渴望 ↓(习得性无助)」＋ L283–284「不能写成单调递增」)
    effects: [
      { target: 'aff_longing', direction: -1 },
      { target: 'aff_attach_anx', direction: 1 },
    ],
    helplessness: true,
  },
];

/** 一条条件是否成立(判定线来自**入参** `levels`;缺线 ⇒ `undetermined`)。 */
function conditionHolds(
  stats: WindowStats,
  levels: WindowLevels,
  condition: WindowCondition,
): Resolved<boolean> {
  for (const dim of condition.dims) {
    if (condition.statistic === 'win_recovery') {
      const recovery = stats.win_recovery[dim];
      if (typeof recovery !== 'boolean') return undeterminedBecause<boolean>(`窗口统计里没有 ${dim} 的 win_recovery`);
      if (condition.op === 'present' && !recovery) return resolved(false);
      if (condition.op === 'absent' && recovery) return resolved(false);
      continue;
    }
    const table = condition.statistic === 'win_mean' ? stats.win_mean : condition.statistic === 'win_freq' ? stats.win_freq : stats.win_peak;
    const value = table[dim];
    if (typeof value !== 'number') return undeterminedBecause<boolean>(`窗口统计里没有 ${dim} 的 ${condition.statistic}`);
    // ★ `present`／`absent` 在**数值面**上也要判（L275「读 `win_peak` **出现**」就是这一读法）：
    //   数值面「出现」＝该维有取值（计数＞0 ⇒ 这里就是表里有值）；**不读线**。
    //   改前这两支**不判就落空**（一律算成立），等于把「出现」读成了恒真。
    if (condition.op === 'present') continue;
    if (condition.op === 'absent') return resolved(false);
    if (condition.op === 'high') {
      const line = levels.high[dim];
      if (typeof line !== 'number') return undeterminedBecause<boolean>(`${dim} 的 high 判定线未载(由调用方给,不补默认值)`);
      if (value < line) return resolved(false);
    }
    if (condition.op === 'low') {
      const line = levels.low[dim];
      if (typeof line !== 'number') return undeterminedBecause<boolean>(`${dim} 的 low 判定线未载(由调用方给,不补默认值)`);
      if (value > line) return resolved(false);
    }
  }
  return resolved(true);
}

/**
 * **评估全部八条**:命中的规则 ⇒ 把它的 `effects` 依序并入结果。
 * 同一条规则内的条件全成立才算命中;条件里的判定线缺失 ⇒ **`undetermined`**(不补默认值)。
 */
export function evaluateWindowDrift(stats: WindowStats, levels: WindowLevels): Resolved<readonly DriftEffect[]> {
  const effects: DriftEffect[] = [];
  for (const rule of WINDOW_DRIFT_RULES) {
    let hit = true;
    for (const condition of rule.conditions) {
      const holds = conditionHolds(stats, levels, condition);
      if (holds.status === 'undetermined') return undeterminedWithReason<readonly DriftEffect[]>(holds.reason);
      if (!holds.value) {
        hit = false;
        break;
      }
    }
    if (hit) effects.push(...rule.effects);
  }
  return resolved<readonly DriftEffect[]>(effects);
}

/**
 * **是不是「习得性无助」那个形状**(只有第 8 条为 `true`)。
 * 判据:第 8 条(`helplessness: true`)**命中** ⇒ `true`。
 * ⚠️ `levels` 只用于 `high`/`low` 条件;本形状两条条件读的是 `win_mean` 与 `win_recovery`,
 *   ⇒ 空线表(`{high:{},low:{}}`)也能判——判定线属**入参**,不由本文件补。
 */
export function isHelplessnessPattern(stats: WindowStats, levels: WindowLevels = { high: {}, low: {} }): Resolved<boolean> {
  const rule = WINDOW_DRIFT_RULES.find((item) => item.helplessness === true);
  if (rule === undefined) return undeterminedBecause<boolean>('映射表里没有 helplessness 行(表被改坏了)');
  for (const condition of rule.conditions) {
    const holds = conditionHolds(stats, levels, condition);
    if (holds.status === 'undetermined') return undeterminedWithReason<boolean>(holds.reason);
    if (!holds.value) return resolved(false);
  }
  return resolved(true);
}
