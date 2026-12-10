/**
 * core/init/sentinel-block.ts —— **定界符哨兵块**的解析形态
 *
 * 出处(原样句):`初始化清单.md` L284「### 定界符(实现人照此解析)」/ L286「**块以这两个哨兵开头/结尾,
 * 各占一整行;块内是 TSV(制表符分隔),`#` 开头的行为注释:**」/ L293「**⇒ 解析规则**:取两哨兵**之间**的内容 ·
 * 跳过空行与 `#` 开头的行 · **按 `\t` 切 5 列** · **行数必须为 29** · **第 2 列为标识符,它必须唯一**。」/
 * L294「**⚠️ 哨兵在本文件里出现两次**」/ L295「**⇒ 请取**最后一对**(或取"内含恰好 29 行数据的那一对")。**」。
 * ⚠️「说明／真表」的语义判据本文件不认(由调用方给行,一般取 `L305/L336` 那对) ⇒ `未取值`;不含任何数值。
 */

/** 一对定界哨兵(行号从 0 起;**由调用方扫出来**)。 */
export interface SentinelPair {
  readonly beginLine: number;
  readonly endLine: number;
}

/** 扫出所有「BEGIN…END」对(重复的、嵌套的一律照扫,不挑、不跳)。 */
export function findSentinelPairs(lines: readonly string[], begin: string, end: string): readonly SentinelPair[] {
  const pairs: SentinelPair[] = [];
  let open = -1;
  for (let i = 0; i < lines.length; i += 1) {
    const line = (lines[i] ?? '').trim();
    if (line === begin.trim()) {
      open = i;
      continue;
    }
    if (line !== end.trim() || open < 0) continue;
    pairs.push({ beginLine: open, endLine: i });
    open = -1;
  }
  return pairs;
}

/** 取**最后一对**(L295 首要口径);一对都没有 ⇒ `null`(不推定)。 */
export function selectLastPair(pairs: readonly SentinelPair[]): SentinelPair | null {
  return pairs.length > 0 ? (pairs[pairs.length - 1] as SentinelPair) : null;
}

/** 跳空行与 `#` 开头行(L293 第二句),再按 `\t` 切列(切几列由调用方给)。 */
export function dataRows(lines: readonly string[], columns: number): readonly (readonly string[])[] {
  return lines.filter((l) => l.trim() !== '' && !l.trim().startsWith('#')).map((l) => l.split('\t').slice(0, columns));
}

/** 重复的标识符(L293 末句「它必须唯一」;第 2 列＝下标 1)。 */
export function duplicateIdentifiers(ids: readonly string[]): readonly string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const id of ids) {
    if (seen.has(id) && !out.includes(id)) out.push(id);
    seen.add(id);
  }
  return out;
}

export interface BlockFacts {
  readonly pairCount: number;
  readonly chosen: SentinelPair | null;
  readonly dataRowCount: number;
  readonly columnCounts: readonly number[];
  readonly duplicates: readonly string[];
}

/** 只报**事实**:选中哪一对、几行数据、每行几列、哪几个标识符重复(**判据由调用方下**)。 */
export function blockFacts(lines: readonly string[], begin: string, end: string, columns: number): BlockFacts {
  const pairs = findSentinelPairs(lines, begin, end);
  const chosen = selectLastPair(pairs);
  const block = chosen === null ? [] : lines.slice(chosen.beginLine + 1, chosen.endLine);
  const rows = chosen === null ? [] : dataRows(block, columns);
  return {
    pairCount: pairs.length,
    chosen,
    dataRowCount: rows.length,
    columnCounts: rows.map((r) => r.length),
    duplicates: duplicateIdentifiers(rows.map((r) => r[1] ?? '')),
  };
}
