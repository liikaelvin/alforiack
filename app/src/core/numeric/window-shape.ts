/**
 * core/numeric/window-shape.ts —— **情绪窗口五量的「面」与「读法」**(结构/只读面;不含取值)
 *
 * 出处(逐条对行,原样句为摘引):
 * - `感情更新机制.md` **L143–145**「均值 `win_mean` … 频率 `win_freq` … 趋势 `win_trend`」;
 * - `感情更新机制.md` **L159–160**「峰值 `win_peak` … 回落 `win_recovery`」;
 * - `感情更新机制.md` **L162–164**(均值看强度、频率看出现得多不多,**两者都要**);
 * - `感情更新机制.md` **L204–205**「两维未进入统计:`emo_disgust` 厌恶、`emo_surprise` 惊讶。这是**有意的**」;
 * - `感情更新机制.md` **L275**「读 `win_peak` **出现**而 `win_recovery` **不成立**」＋ **L276**「读 `win_recovery` **成立**」;
 * - `感情更新机制.md` **L283–284**(形状必须在实现里保留,**不能写成单调递增**);
 * - `参数清单.md` **L170**「形状有了,**判定的线还没有**」(⇒ 线的值全部是**入参**,本文件**不载值**)。
 *
 * ## 本文件只做两件事(结构,不含取值)
 * 1. **「面」登记**:五量各自的**值域面**(数值／三态／布尔)与各自的**判定要不要一条线**;
 * 2. **结构校验**:给一份 `WindowStats` 或一份 `WINDOW_DIMENSIONS`,判它**合不合形状**
 *    —— 不合就**真报错**(`throw`),不返回 `undetermined`、不补默认值。
 *
 * ⚠️ **不载任何数值**:判定线(`high`／`low`)的**值**未载(`参数清单.md` L170)
 *    ⇒ 一律标 `未取值`,由调用方经 `WindowLevels` 传入;**本文件没有默认线、没有兜底值**。
 */

import type { TrendState, WindowStats } from '../../types/emotion.js';

/** 五量的**标识符**(照资产原名,不改名、不加别名)。 */
export type WindowStatistic = 'win_mean' | 'win_freq' | 'win_trend' | 'win_peak' | 'win_recovery';

/**
 * 五量按资产 L143–145／L159–160 的**行文分组**:
 * 前三量＝**边际统计**(均值／频率／趋势),后两量＝**形状统计**(峰值／回落)。
 */
export type WindowStatisticFamily = 'marginal' | 'shape';

/** 一量的**值域面**。`number` ⇒ 判定读一条线;`categorical`／`boolean` ⇒ 判定读有无/成立,**不读线**。 */
export type WindowStatisticFace = 'number' | 'categorical' | 'boolean';

/** 一量的登记项(**只读面**;无值域数值、无判定线)。 */
export interface WindowStatisticSpec {
  /** 资产原名。 */
  readonly id: WindowStatistic;
  /** 分组:边际／形状(L143–145 vs L159–160)。 */
  readonly family: WindowStatisticFamily;
  /** 值域面。 */
  readonly face: WindowStatisticFace;
  /** 判定要不要一条线(`high`／`low`)⇒ 线的**值**未载,标 `未取值`。 */
  readonly needsLevel: boolean;
  /**
   * 判定算子(结构性枚举;`op` 的取值来自 `WindowCondition`)。
   * `win_peak` 两读都有:L275「读 `win_peak` **出现**」⇒ `present`(不读线);
   * 阈值侧读法用 `high` ⇒ 那条线的**值**未载(`未取值`)。
   */
  readonly ops: readonly ('high' | 'low' | 'present' | 'absent')[];
}

/**
 * **五量的面**(顺序＝资产行文顺序:边际三量 → 形状两量)。
 *
 * - `win_mean`／`win_freq`／`win_peak` ＝ 数值面,判定线由 `WindowLevels` 给 ⇒ `未取值`;
 * - `win_trend` ＝ **三态面**(`rising`／`falling`／`stable`)⇒ **不读线**;
 * - `win_recovery` ＝ **布尔面** ⇒ 判 `成立`(`present`)／`不成立`(`absent`),**不读线**。
 */
export const WINDOW_STATISTIC_SPECS: readonly WindowStatisticSpec[] = [
  { id: 'win_mean', family: 'marginal', face: 'number', needsLevel: true, ops: ['high', 'low'] },
  { id: 'win_freq', family: 'marginal', face: 'number', needsLevel: true, ops: ['high', 'low'] },
  { id: 'win_trend', family: 'marginal', face: 'categorical', needsLevel: false, ops: [] },
  { id: 'win_peak', family: 'shape', face: 'number', needsLevel: true, ops: ['high', 'low', 'present'] },
  { id: 'win_recovery', family: 'shape', face: 'boolean', needsLevel: false, ops: ['present', 'absent'] },
];

/** 五量的 id 表(顺序同上)。 */
export const WINDOW_STATISTIC_IDS: readonly WindowStatistic[] = WINDOW_STATISTIC_SPECS.map((spec) => spec.id);

/**
 * **两维有意不进统计**(`感情更新机制.md` **L204–205** 原样句:
 * 「两维未进入统计:`emo_disgust` 厌恶、`emo_surprise` 惊讶。这是**有意的**」)。
 * ⇒ 任何「窗口维度名单」**必须**不含这两维;含了就是**形状被改坏**,由 `validateWindowDimensions` 报错。
 */
export const WINDOW_EXCLUDED_DIMENSIONS: readonly string[] = ['emo_disgust', 'emo_surprise'];

/** 资产写明的**两维有意排除**的原文行号(便于机检与留档引用)。 */
export const WINDOW_EXCLUDED_DIMENSIONS_SOURCE = 'L204–205';

/** 形状被改坏时的报错(不是 `undetermined`:这是**非法形状**,不是**缺输入**)。 */
export class WindowShapeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'WindowShapeError';
  }
}

/** 五量各取什么类型(校验用;**与 `WindowStats` 的字段逐一对上**)。 */
function isFaceValue(face: WindowStatisticFace, value: unknown): boolean {
  if (face === 'boolean') return typeof value === 'boolean';
  if (face === 'categorical') return value === 'rising' || value === 'falling' || value === 'stable';
  return typeof value === 'number' && Number.isFinite(value);
}

/**
 * 校验一份 `WindowStats` 的**形状**:五量齐备、逐维取值合「面」、不带表外的量。
 * 不合 ⇒ **`throw WindowShapeError`**(负控制见 `app/selfcheck/check-miss-emo-aff.mjs`)。
 */
export function validateWindowStatsShape(stats: WindowStats): true {
  if (stats === null || typeof stats !== 'object') throw new WindowShapeError('WindowStats 不是对象');
  const present = Object.keys(stats).filter((key) => key !== 'dims');
  for (const id of WINDOW_STATISTIC_IDS) if (!present.includes(id)) throw new WindowShapeError(`五量缺项:${id}`);
  for (const key of present) {
    if (!WINDOW_STATISTIC_IDS.includes(key as WindowStatistic)) throw new WindowShapeError(`表外多出量:${key}`);
  }
  if (!Array.isArray(stats.dims)) throw new WindowShapeError('dims 不是数组');
  for (const spec of WINDOW_STATISTIC_SPECS) {
    const table: Readonly<Record<string, unknown>> = stats[spec.id];
    if (table === null || typeof table !== 'object') throw new WindowShapeError(`${spec.id} 不是逐维表`);
    for (const dim of stats.dims) {
      const value = table[dim];
      if (value === undefined) throw new WindowShapeError(`${spec.id} 缺维:${dim}`);
      if (!isFaceValue(spec.face, value)) {
        throw new WindowShapeError(`${spec.id}[${dim}] 的取值不合「面」(${spec.face}):${JSON.stringify(value)}`);
      }
    }
  }
  return true;
}

/**
 * 校验一份**窗口维度名单**:不得含 `WINDOW_EXCLUDED_DIMENSIONS`(L204–205「这是有意的」)。
 * 另外校验**维度级**形状(逐维取值已在 `validateWindowStatsShape` 里校)。
 * 不合 ⇒ **`throw WindowShapeError`**。
 */
export function validateWindowDimensions(dims: readonly string[]): true {
  if (!Array.isArray(dims)) throw new WindowShapeError('dims 不是数组');
  for (const excluded of WINDOW_EXCLUDED_DIMENSIONS) {
    if (dims.includes(excluded)) {
      throw new WindowShapeError(`${excluded} 不得进入窗口统计(${WINDOW_EXCLUDED_DIMENSIONS_SOURCE}「两维未进入统计…这是有意的」)`);
    }
  }
  return true;
}

/**
 * **某量读一个 `op` 要不要一条线**(结构问题,回答不涉值)。
 * - `high`／`low` ⇒ `true`(线的**值**未载 ⇒ `未取值`,由 `WindowLevels` 入参);
 * - `present`／`absent` ⇒ `false`(只判有无/成立,**不读线**)。
 * ⇒ 返回值**只由 `op` 决定**,与 `needsLevel`(「该量有没有阈值侧读法」)不是同一件事
 *   (`win_peak` 两读都有:阈值侧要线、`present` 侧不要线)。
 * 量名或 `op` 不在登记表里 ⇒ **`throw`**。
 */
export function statisticNeedsLevel(statistic: WindowStatistic, op: 'high' | 'low' | 'present' | 'absent'): boolean {
  const spec = WINDOW_STATISTIC_SPECS.find((item) => item.id === statistic);
  if (spec === undefined) throw new WindowShapeError(`未登记的量:${String(statistic)}`);
  if (!spec.ops.includes(op)) throw new WindowShapeError(`量 ${statistic} 不支持算子 ${op}(登记允许:${spec.ops.join('|') === '' ? '(无)' : spec.ops.join('|')})`);
  return op === 'high' || op === 'low';
}

/** 三态面的**唯一来源**(与 `window-stats.ts` 的 `TREND_STATES` 同表;此处只作结构引用)。 */
export const WINDOW_TREND_STATES: readonly TrendState[] = ['rising', 'falling', 'stable'];
