/**
 * core/diary/long-sleep.ts —— 补写上限之外那一支:**收成一篇「长眠日记」**
 *
 * 出处(原样句):`日记系统.md` L102「| 补写上限 | 单次最多 **7 天**;超过则合并为一篇「**长眠日记**」 |」/ L415「  Step 2
 * 逐日补写(单次最多 7 天,超过合并为「长眠日记」)」/ L583「| **长眠只一篇** | 超过 7 天的缺口只生成一篇,不逐日展开 |」。
 * ⚠️ **同件 L716–L736 的 2026-10-16 裁定**把 L415／L583 标为「与『所有时间严格与现实同步』冲突,**不得作依据**」
 * (L102 **不在该裁定的清单里**)⇒ 本件只落 L102 的**形状**(超过上限 ⇒ 收成一篇),**不落那个数**。
 * 三态:设计片 `design-code-diary.md` 记「**未见**(检索词 `长眠\|longSleep\|longsleep`…**0 命中**)」。
 * ⚠️ **「7」不落常量**:窗口由**调用方**给(资产该数不在本件重写)。
 */

export interface LongSleepConsolidation {
  /** 逐日展开的日子(**静默日**,只在窗口以内 —— L583"不逐日展开")。 */
  readonly silentDates: readonly string[];
  /** 超过窗口的缺口收成的那**一篇**(L102「超过则合并为一篇」)。 */
  readonly consolidatedDates: readonly string[];
  /** 该缺口是否走了「长眠」那一支(L583「长眠只一篇」)。 */
  readonly longSleep: boolean;
}

/** 缺口天数超过窗口 ⇒ 逐日展开的部分**只到窗口**;其余收进 `consolidatedDates`(**恰一篇**,不逐日)。 */
export function consolidateGapBackfill(
  gapDates: readonly string[],
  windowDays: number,
): LongSleepConsolidation {
  if (!Number.isInteger(windowDays) || windowDays <= 0) {
    throw new Error('补写窗口未载 —— `日记系统.md` L102/L415 的数由调用方显式声明,本文件不设默认值');
  }
  if (gapDates.some((date, i) => i > 0 && date <= (gapDates[i - 1] as string))) {
    throw new Error('缺口日子必须严格递增且互不重复 —— L583:同一段缺口"只生成一篇",收两遍即重复生成');
  }
  return {
    silentDates: gapDates.slice(0, windowDays),
    consolidatedDates: gapDates.slice(windowDays),
    longSleep: gapDates.length > windowDays,
  };
}
