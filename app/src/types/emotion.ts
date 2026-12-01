/**
 * emotion.ts —— **情绪滑动窗口**的形状(纯类型)
 *
 * 出处:`感情更新机制.md` **§二**(L110–179:窗口大小与五量)、**§3.1 映射表**(L259–270)、
 * 读法段(L274–277)、`参数清单.md` L167(窗口大小)／L170「形状有了,**判定的线还没有**」。
 *
 * 标识符**照资产原文,不改名**:`win_mean`／`win_freq`／`win_trend`／`win_peak`／`win_recovery`
 * (`感情更新机制.md` L143–145／L159–160)。
 *
 * 本文件是**纯类型**:没有 `const` / `function` / `class`,没有可求值语句。
 */

/** 五量之一:趋势的**三态**(`感情更新机制.md` L145「在升、在降、还是稳」)。 */
export type TrendState = 'rising' | 'falling' | 'stable';

/** 判定线(high/low)的取值表:逐维给一条线。 */
export type DimensionLevels = Readonly<Record<string, number>>;

/**
 * 窗口里的**一个样本**＝一轮。
 * 时基＝**轮**(`感情更新机制.md` L291–292「时基:轮」)⇒ 样本必须带 `roundIndex` 与时刻。
 */
export interface WindowSample {
  /** 轮序号(单调不减;窗口按最近 N 轮取)。 */
  readonly roundIndex: number;
  /** 该轮的绝对时刻(秒;窗口按「最近 24 小时」取)。 */
  readonly atEpochSeconds: number;
  /**
   * 该轮的**逐维取值**(键＝权威 id,如 `emo_joy`)。
   * ⚠️ **十维都可以进样本**;「窗口统计哪八维」由 `WindowStats.dims` 钉住
   *   (依据:`感情更新机制.md` L204–205「两维未进入统计:`emo_disgust` 厌恶、`emo_surprise` 惊讶。这是**有意的**」)。
   */
  readonly values: Readonly<Record<string, number>>;
}

/** 五条的**聚合结果**(逐维各一个;标识符照资产)。 */
export interface WindowStats {
  /** 均值(逐维)——强度。 */
  readonly win_mean: Readonly<Record<string, number>>;
  /** 频率(逐维,占比;分母＝窗口内轮数)——出现得多不多。 */
  readonly win_freq: Readonly<Record<string, number>>;
  /** 趋势(逐维,三态)。 */
  readonly win_trend: Readonly<Record<string, TrendState>>;
  /** 峰值(逐维)——最激烈到什么程度。 */
  readonly win_peak: Readonly<Record<string, number>>;
  /** 回落(逐维,布尔)——峰值之后是否降回低位。 */
  readonly win_recovery: Readonly<Record<string, boolean>>;
  /** 本结果覆盖的维度(八维,见上)。**不是十维**。 */
  readonly dims: readonly string[];
}

/**
 * 窗口配置。
 * ★ **已载**:窗口大小＝「最近 N 轮(N = 20–30)或 24 小时,取较长者」
 *   (`感情更新机制.md` L114;`参数清单.md` L167)⇒ `windowRounds`／`windowHours` 由调用方给。
 * ★ **未载**(`参数清单.md` L170「形状有了,判定的线还没有」)⇒ **传 `null` ⇒ `undetermined`**,
 *   `computeWindowStats` **不补默认值**:`freqLevelByDim`(频率的「某水平」)、
 *   `trendEpsilon`(升/降死区)、`recoveryLowBand`(「低位」)、`recoveryRounds`(峰值后多少轮内回落)。
 */
export interface WindowConfig {
  /** 窗口的**轮数**上限(N)。 */
  readonly windowRounds: number;
  /** 窗口的**小时数**上限(24)。 */
  readonly windowHours: number;
  /** `win_freq` 的「某水平」(逐维) —— **未载 ⇒ `null`**。 */
  readonly freqLevelByDim: DimensionLevels | null;
  /** `win_trend` 的升/降死区 —— **未载 ⇒ `null`**。 */
  readonly trendEpsilon: number | null;
  /** `win_recovery` 的「低位」判据 —— **未载 ⇒ `null`**。 */
  readonly recoveryLowBand: ((peak: number) => number) | null;
  /**
   * 〔R62〕**逐维「低位」判据**（可选）：③ 落点线是**逐维**的（`静息 + α·(peak − 静息)`，静息逐维不同），
   * 而 `recoveryLowBand` 只有一支函数、认不出维 ⇒ 这一格由调用方给「该维的落点函数」。
   * 给了 ⇒ 该维优先用它（`window-stats.ts` 只在取线的那一步换了来源，**四量算式一字未动**）；
   * 不给 ⇒ 与改前逐字相同（退回 `recoveryLowBand`）。
   */
  readonly recoveryLowBandByDim?: Readonly<Record<string, (peak: number) => number>> | null;
  /** `win_recovery` 的「峰值后多少轮内回落」 —— **未载 ⇒ `null`**。 */
  readonly recoveryRounds: number | null;
}

/**
 * 一条**窗口条件**(表驱动;`op` 只有四态,见 `window-drift.ts`)。
 *
 * ⚠️ **条目的字段面(照资产 L274–277)**:可被条件读的量**只有四量** ——
 * 数值面三量(`win_mean`／`win_freq`／`win_peak`)读 `high`／`low`,布尔面一量(`win_recovery`)读 `present`／`absent`;
 * **`win_trend`(三态面)不在条件面里**(L274–277 三条读法没有它)⇒ 它的结构登记在
 * `core/numeric/window-shape.ts` 的 `WINDOW_STATISTIC_SPECS`(不在此处扩张枚举)。
 */
export interface WindowCondition {
  /** 参与判定的维度(权威 id)。**两维有意不进统计**:`emo_disgust`／`emo_surprise`(L204–205)。 */
  readonly dims: readonly string[];
  /** 读五量里的哪一个(**条件面**:不含 `win_trend`)。 */
  readonly statistic: 'win_mean' | 'win_freq' | 'win_peak' | 'win_recovery';
  /**
   * 判定算子:`high`／`low` 用 `WindowLevels`(线的**值**未载 ⇒ `未取值`,由调用方传);
   * `present`／`absent` 用于 `win_recovery`(**也用于 `win_peak`**:L275 的原样句是「读 `win_peak` **出现**」,
   * 判的是**有无／成立**,不是过一条线)。
   */
  readonly op: 'high' | 'low' | 'present' | 'absent';
}

/** 对感情某一维的**拉动**(方向只有 ±1;幅度由外层「系数 0.02 – 0.05」乘,见 L247)。 */
export interface DriftEffect {
  /** 目标维度(权威 id,如 `aff_longing`)。 */
  readonly target: string;
  /** `+1` ＝ 向上拉;`-1` ＝ 向下拉。 */
  readonly direction: 1 | -1;
}

/** 映射表的一行(`感情更新机制.md` L263–270;**八行 ⇒ 八条**)。 */
export interface WindowDriftRule {
  /** 稳定 id(便于机检与留档引用)。 */
  readonly ruleId: string;
  /** **出处行号**(必须逐条指向 L263–270 的某一行)。 */
  readonly sourceLine: string;
  /** 条件(全满足才成立)。 */
  readonly conditions: readonly WindowCondition[];
  /** 效果(方向)。 */
  readonly effects: readonly DriftEffect[];
  /** 是否＝「习得性无助」那一行(只有第 8 行为 `true`)。 */
  readonly helplessness?: boolean;
}

/**
 * **判定线**的取值表(逐维给 high/low 的线)。
 * 这是**入参**(不是硬编码):spec-fix-mememo §3 末条明确
 * 「把它做成**入参**(`WindowLevels`)而非硬编码,别自造读法」。
 */
export interface WindowLevels {
  /** `high` 判据:该维的取值 ≥ 这条线 ⇒ 「偏高」。 */
  readonly high: DimensionLevels;
  /** `low` 判据:该维的取值 ≤ 这条线 ⇒ 「低位」。 */
  readonly low: DimensionLevels;
}
