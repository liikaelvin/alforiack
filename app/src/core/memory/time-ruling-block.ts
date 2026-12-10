/**
 * core/memory/time-ruling-block.ts —— **资产末尾的时间口径裁定块（2026-10-16）：六行「不得作依据」**（`记忆系统.md` L741–L748）
 *
 * ## 出处（原样句）
 * L741「# 时间口径标注（2026-10-16 裁定 · 「所有时间严格与现实同步」）」；
 * L742「<!-- ══ 时间口径标注 · 2026-10-16 所有者裁定「所有时间严格与现实同步」（本块**只新增行**；以上正文一字未改） ══ -->」；
 * L743–L748 六条裁定行各自点名 L139／L582／L618／L646／L648／L639 与『所有时间严格与现实同步』冲突,**不得作依据**。
 *
 * ## 本条补的是什么
 * 改前：`grep -rn -E "不得作依据|现实同步" app/src/core/memory` ⇒ **0 命中** ⇒
 * 代码可以拿这六行里的 `tick`／`年` 当时基依据而不被拦（`core/diary/library.ts` 对日记侧同款裁定已有登记，记忆侧没有）。
 * 现在函数**只判**——不读时钟、不算时刻、不改任何时基 ⇒ **不是写入口**。
 *
 * ## 数值纪律（R9）
 * 本文件**不含数值**：`139/582/618/646/648/639` 是**资产行号**，`743–748` 是裁定行号；时间点值一个未载、一个未拟。
 */

/** L741／L742 原样：裁定句。 */
export const TIME_RULING = '所有时间严格与现实同步';
export const RULING_ONLY_ADDS_LINES = '本块只新增行;以上正文一字未改';
/** L743–L748 的拒收字面。 */
export const RULED_OUT_NOT_BASIS = '不得作依据';

/**
 * 被裁定的六行（`line`＝资产行号，`quote`＝该行原样片段，`citation`＝裁定块里的引用行号）。
 * 顺序照裁定块 L743→L748。
 */
export const RULED_OUT_LINES = [
  { line: 139, quote: '写入:轮', citation: 743 },
  { line: 582, quote: '重算:tick', citation: 744 },
  { line: 618, quote: '核心记忆逐年给', citation: 745 },
  { line: 646, quote: '重算可以挂在 tick 上', citation: 746 },
  { line: 648, quote: '轮决定"变不变",tick 决定"什么时候把它算出来"', citation: 747 },
  { line: 639, quote: '成长值的时标 = 核心记忆表的时标 = 年', citation: 748 },
] as const;

/** 一次「引一行作时间依据」的申报：`assetLine`＝被引行，`basis`＝据此说的时间口径。 */
export interface BasisSpec { readonly assetLine: number; readonly basis: string }

/**
 * 引资产某行作时间依据前先查裁定（**只判**）。
 * - `assetLine` 在六行内 ⇒ **抛错**（2026-10-16 裁定：不得作依据）；
 * - `basis` 空 ⇒ **抛错**（空则无据可查）。
 */
export function requireBasisNotRuledOut(spec: BasisSpec): string {
  const hit = RULED_OUT_LINES.find((row) => row.line === spec.assetLine);
  if (hit !== undefined) {
    throw new Error(`记忆系统.md L${String(hit.line)} 已被 2026-10-16 裁定判为「${RULED_OUT_NOT_BASIS}」(同件 L${String(hit.citation)});裁定＝${TIME_RULING}`);
  }
  if (typeof spec.basis !== 'string' || spec.basis.trim() === '') throw new Error('时间依据不得为空(空＝无据可查)');
  return spec.basis;
}
