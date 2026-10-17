/**
 * core/world/library-status.ts —— 世界标签库的**定位**与**角色无关**
 *
 * 出处（逐字，`世界标签库.md` §四 本文状态表 L295–L301）：
 * - `世界标签库.md` L297「| **它是什么** | **库** —— 自然四标签 + 人文四标签,字段填满;**十六种组合全写** |」
 * - `世界标签库.md` L298「| **它不是什么** | **不是规格** —— 规格见 [世界预设库](世界预设库.md) |」
 * - `世界标签库.md` L299「| **角色无关** | ✅ 全部条目与"她是谁"无关 |」
 * - L295／L296 表头；L300／L301「加权」「上游」「下游」三键（**取值不落**：1–5／civ_share 属数值面）
 * 只落**状态键与三条状态句**：库内条目文本一字不落。
 */

export const LIBRARY_STATUS_KEYS = ['它是什么', '它不是什么', '角色无关', '加权', '上游', '下游'] as const;
export type LibraryStatusKey = (typeof LIBRARY_STATUS_KEYS)[number];

export const LIBRARY_IS = '**库** —— 自然四标签 + 人文四标签,字段填满;**十六种组合全写**';
export const LIBRARY_IS_NOT = '**不是规格** —— 规格见 [世界预设库](世界预设库.md)';
export const IDENTITY_FREE = '✅ 全部条目与"她是谁"无关';

/** 状态表守卫：六键齐全、不得多、不得少；每值非空；「角色无关」须逐字为 L299 那一句。 */
export function assertLibraryStatus(status: Readonly<Record<string, unknown>>): void {
  for (const key of LIBRARY_STATUS_KEYS) {
    if (!(key in status)) throw new Error(`缺状态键「${key}」(世界标签库.md L295–L301 恰六行)`);
  }
  for (const key of Object.keys(status)) {
    if (!(LIBRARY_STATUS_KEYS as readonly string[]).includes(key)) throw new Error(`未知状态键「${key}」`);
    const value = status[key];
    if (typeof value !== 'string' || value.trim().length === 0) throw new Error(`状态键「${key}」的值不得为空`);
  }
  if (status['角色无关'] !== IDENTITY_FREE) {
    throw new Error('角色无关须逐字为「✅ 全部条目与"她是谁"无关」(世界标签库.md L299)');
  }
}

/** 角色无关守卫（L299）：条目文本含任何**调用方给的**身份标记 ⇒ 真抛（标记清单本件不发明）。 */
export function assertIdentityFree(entries: readonly string[], identityMarkers: readonly string[]): void {
  if (!Array.isArray(identityMarkers) || identityMarkers.length === 0) {
    throw new Error('身份标记清单不得为空:该判据面由调用方给(世界标签库.md L299「全部条目与"她是谁"无关」)');
  }
  for (const entry of entries) {
    for (const marker of identityMarkers) {
      if (String(entry).includes(marker)) {
        throw new Error(`条目含身份标记「${marker}」:全部条目与"她是谁"无关(世界标签库.md L299)`);
      }
    }
  }
}
