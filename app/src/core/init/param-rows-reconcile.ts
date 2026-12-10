/**
 * core/init/param-rows-reconcile.ts —— §二／§5.5.2／§5.5.3 的**数据件对账**：`app/data/parameters.json`
 * 的行数、六组计数、未载标识符，逐项与资产原话对齐。**只读行数组、无 I/O、不落盘**。
 *
 * 出处（原样句）：
 * - `初始化清单.md` L35「| **一 · 她** | 29 项基础值 | 档案经编译 | ✅ [角色初始化](角色初始化.md) |」；
 * - L303「**分组计数**(六组 = 29):感情基础值 **6** + 称呼阈值 **3** + 情绪静息值 **10** + 依恋机制 **4** + 调制 **5** + 漂移分维 **1** = **29** ✓」；
 * - L340「标识符必须**能追到 `术语表.md` 的一行**;」／L341「**追不到的,就补一行进 `术语表.md` —— 补的是那一行,不是编一个名。**」；
 * - `app/data/parameters.json` `_id_naming`：「**9 项未载**(称呼阈值 2 ＋ 依恋更新速率 3 ＋ 时间感知 4)保持自拟并标 idAuthority=团队自造 · 文档未载,未推定」。
 * 口径：29 与六组计数**不在此另写**，取 `./initial-param-count` 的同一份登记（一数据一登记）；
 * 规则项／世界枚举项的 id 名单由调用方传入（权威位＝`core/compile/scope.ts`），本件**不复制**。
 * 未裁：组名漂移「漂移分维」（资产 L303）vs「动力学」（数据件 #20 `group`）**只登记别名、不判错**（解释权在所有者）。
 */

import { ASSET_INITIAL_PARAM_COUNT, INITIAL_PARAM_GROUPS } from './initial-param-count.js';

/** 数据件行（只认本件用到的六个字段；多余字段忽略）。 */
export interface ParamRow {
  readonly index: number;
  readonly group: string;
  readonly id: string;
  readonly idAuthority: string;
  readonly hasNumberedCell: boolean;
}

/** 组名别名：资产 L303 的「漂移分维」在数据件 #20 `group` 里写作「动力学」（`design-code-init-list.md` L40 实测）。 */
export const ASSET_GROUP_ALIAS: Readonly<Record<string, string>> = { 漂移分维: '动力学' };

/** 标识符权威标记（数据件 `_id_naming` 逐字）：带此标记的行＝未载 ⇒ 追不到 `术语表`。 */
export const AUTHORITY_TEAM_MADE = '团队自造';
export const AUTHORITY_TEAM_BUILT = '团队构造';
export const AUTHORITY_AUTHORITATIVE = '权威';

/** `_id_naming` 的 9 项未载分组（逐字：称呼阈值 2 ＋ 依恋更新速率 3 ＋ 时间感知 4；组名取数据件 `group`）。 */
export const UNDOCUMENTED_ID_BREAKDOWN: readonly { readonly group: string; readonly count: number }[] = [
  { group: '称呼阈值', count: 2 },
  { group: '依恋机制', count: 3 },
  { group: '调制', count: 4 },
];

const isTeamMarked = (r: ParamRow): boolean =>
  r.idAuthority.includes(AUTHORITY_TEAM_MADE) || r.idAuthority.includes(AUTHORITY_TEAM_BUILT);

/** 按数据件 `group` 字段计数。**真抛**：非数组／某行缺 `group`。 */
export function groupCounts(rows: readonly ParamRow[]): Readonly<Record<string, number>> {
  if (!Array.isArray(rows)) throw new Error('§5.5.2 参数行须为数组：初始化清单.md L303');
  const out: Record<string, number> = {};
  for (const r of rows) {
    if (typeof r?.group !== 'string' || r.group.length === 0) {
      throw new Error(`§5.5.2 第 ${String(r?.index)} 行缺 group 字段：初始化清单.md L303`);
    }
    out[r.group] = (out[r.group] ?? 0) + 1;
  }
  return out;
}

/**
 * 六组计数须与 L303 逐组相等（经 `ASSET_GROUP_ALIAS` 归名）。**真抛**：某组缺失／条数不符。
 * 六组**之外**的 group（数据件的「世界」两行）不在 L303 口径内 ⇒ 本件不计、不判错；
 * 总数由 {@link assertRowTotals} 单独守（29 ＋ 世界项）。
 */
export function assertSixGroupCounts(rows: readonly ParamRow[]): Readonly<Record<string, number>> {
  const counts = groupCounts(rows);
  for (const assetGroup of INITIAL_PARAM_GROUPS) {
    const codeGroup = ASSET_GROUP_ALIAS[assetGroup.name] ?? assetGroup.name;
    const got = counts[codeGroup];
    if (got !== assetGroup.count) {
      throw new Error(
        `§5.5.2 组「${assetGroup.name}」（数据件 group=「${codeGroup}」）须 ${assetGroup.count} 行，实得 ${String(got)}：初始化清单.md L303`,
      );
    }
  }
  return counts;
}

/**
 * 行数口径：总行数 ＝ 29 项 ＋ 世界枚举项；有编号行 ＝ 总行数 − 规则项 − 枚举项。
 * **真抛**：总行数不符／有编号行数不符。规则项与世界枚举项的 id 由调用方给（权威位 `core/compile/scope.ts`）。
 */
export function assertRowTotals(
  rows: readonly ParamRow[],
  ruleIds: readonly string[],
  worldIds: readonly string[],
): true {
  const expectedTotal = ASSET_INITIAL_PARAM_COUNT + worldIds.length;
  if (rows.length !== expectedTotal) {
    throw new Error(`§二 29 项 ＋ 世界 ${worldIds.length} 项 ＝ ${expectedTotal} 行，实得 ${rows.length}：初始化清单.md L35／L303`);
  }
  const expectedNumbered = rows.length - ruleIds.length - worldIds.length;
  const numbered = rows.filter((r) => r.hasNumberedCell === true).length;
  if (numbered !== expectedNumbered) {
    throw new Error(`§5.5.4 有编号行须 ${expectedNumbered}（总数 − 规则项 − 枚举项），实得 ${numbered}：初始化清单.md L369`);
  }
  return true;
}

/** 未载标识符的登记态：带团队标记的行按组计数须与 `_id_naming` 的 2／3／4 相等。**真抛**：逐组不等／权威行被误标。 */
export function assertUndocumentedAuthorities(rows: readonly ParamRow[]): readonly ParamRow[] {
  const team = rows.filter(isTeamMarked);
  for (const want of UNDOCUMENTED_ID_BREAKDOWN) {
    const got = team.filter((r) => r.group === want.group).length;
    if (got !== want.count) {
      throw new Error(`§5.5.3 未载标识符「${want.group}」须 ${want.count} 项，实得 ${got}：parameters.json _id_naming`);
    }
  }
  const strayCount = team.length - UNDOCUMENTED_ID_BREAKDOWN.reduce((a, w) => a + w.count, 0);
  const worldStray = team.filter((r) => !UNDOCUMENTED_ID_BREAKDOWN.some((w) => w.group === r.group)).length;
  if (strayCount !== worldStray) {
    throw new Error(`§5.5.3 未载标识符行须逐项落在 ${UNDOCUMENTED_ID_BREAKDOWN.map((w) => w.group).join('／')} 或世界枚举项上`);
  }
  return team;
}

/**
 * 可追性（L340／L341）：带团队标记的行 ⇒ 在 `术语表` 里 **0 命中**（追不到，须补登记，属未收口）；
 * 标「权威」的行 ⇒ **≥1 命中**（追得到）。**真抛**：两侧任一不成立（含标记与实际相反）。
 */
export function assertIdTraceability(
  rows: readonly ParamRow[],
  glossaryText: string,
): { readonly untraceable: readonly string[]; readonly traceable: number } {
  if (typeof glossaryText !== 'string' || glossaryText.length === 0) {
    throw new Error('§5.5.3 可追性须拿 `术语表.md` 全文来核：初始化清单.md L340');
  }
  const hits = (id: string): number => glossaryText.split(id).length - 1;
  const untraceable: string[] = [];
  let traceable = 0;
  for (const r of rows) {
    const got = hits(r.id);
    if (isTeamMarked(r)) {
      if (got !== 0) {
        throw new Error(`§5.5.3 「${r.id}」标未载却在 术语表 命中 ${got} 次：初始化清单.md L340`);
      }
      untraceable.push(r.id);
    } else if (r.idAuthority.includes(AUTHORITY_AUTHORITATIVE)) {
      if (got < 1) {
        throw new Error(`§5.5.3 「${r.id}」标权威却在 术语表 0 命中：初始化清单.md L340`);
      }
      traceable += 1;
    } else {
      throw new Error(`§5.5.3 「${r.id}」的 idAuthority「${r.idAuthority}」既非权威也非未载标记：无法判定`);
    }
  }
  return { untraceable, traceable };
}

/**
 * §5.5.2 同名不同义（资产 L299 `INITIAL_PARAM_COUNT` = 29 vs 代码 `scope.ts` = 31）：
 * 须满足 ①代码总数＝29＋世界枚举 ②代码侧 29 另有其名且等于资产 29 ③32 − 3 ＝ 29 自洽。
 * **真抛**：任一不成立（＝口径被就地改错，须按 R-004 停）。
 */
export function assertParamCountNameClash(
  counts: {
    readonly codeTotal: number;
    readonly codeDerivedFromArchive: number;
    readonly production: number;
    readonly framework: number;
    readonly worldIds: readonly string[];
  },
): true {
  if (counts.codeTotal !== counts.codeDerivedFromArchive + counts.worldIds.length) {
    throw new Error(`§5.5.2 代码总数须＝由档案推演 ${counts.codeDerivedFromArchive} ＋ 世界 ${counts.worldIds.length}，实得 ${counts.codeTotal}：scope.ts／task-164`);
  }
  if (counts.codeDerivedFromArchive !== ASSET_INITIAL_PARAM_COUNT) {
    throw new Error(`§5.5.2 由档案推演项须＝资产 ${ASSET_INITIAL_PARAM_COUNT}，实得 ${counts.codeDerivedFromArchive}：初始化清单.md L299`);
  }
  if (counts.production - counts.framework !== ASSET_INITIAL_PARAM_COUNT) {
    throw new Error(`§5.5.2 ${counts.production} − ${counts.framework} 须＝${ASSET_INITIAL_PARAM_COUNT}：初始化清单.md L299`);
  }
  return true;
}
