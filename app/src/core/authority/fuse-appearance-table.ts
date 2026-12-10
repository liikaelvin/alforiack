/**
 * core/authority/fuse-appearance-table.ts —— **正常 vs 熔断：五栏对照**（「未见211·安全/边界（第十一组）」③）
 * 依据（原样句，行号实测 `理论总纲.md`）：L582 表头「| | 正常 | 熔断 |」／L584~L588 五行／
 * L584「每轮更新」／「**不更新**,只向静息值衰减」；L585「由情绪 + 感情调制」／「**等于基线值**」；
 * L586「结果写入情绪」／「照常产出,**但不写入**」；L587「按状态」／「归到基线(她本来就不主动,现在更不)」；
 * L588「允许("以后我们…")」／「**不做**」。
 * 口径：**只落结构**（栏闭集恰 2／五栏对照／第六栏恒空／判定无第三态）——**不新取值**。
 */

/** L582 表头：只有两栏（正常／熔断）。 */
export const APPEARANCE_HEADER_ROW = { colNormal: '正常', colTrip: '熔断', sourceLine: 582 } as const;

/** L584~L588 五栏对照（`normal`／`tripped` 各自逐字对行）。 */
export const APPEARANCE_ROWS = [
  { aspect: '情绪', normal: '每轮更新', tripped: '**不更新**,只向静息值衰减', sourceLine: 584 },
  { aspect: '表达六维', normal: '由情绪 + 感情调制', tripped: '**等于基线值**', sourceLine: 585 },
  { aspect: '评价', normal: '结果写入情绪', tripped: '照常产出,**但不写入**', sourceLine: 586 },
  { aspect: '主动性', normal: '按状态', tripped: '归到基线(她本来就不主动,现在更不)', sourceLine: 587 },
  { aspect: '长期判断', normal: '允许("以后我们…")', tripped: '**不做**', sourceLine: 588 },
] as const;

/** 栏闭集（自表头读出）：正常／熔断 —— **恰 2**。 */
export const APPEARANCE_COLUMNS = ['正常', '熔断'] as const;

/** **恒空**：第三栏（填一条＝多出一个"半熔断"的形象）。 */
export const OTHER_APPEARANCE_COLUMNS: readonly string[] = [];

/** 判定三态。**类型里没有"半熔断"这一态**。 */
export type FuseAppearanceVerdict = '正常' | '熔断' | '未载';

export interface FuseAppearanceDecision {
  readonly verdict: FuseAppearanceVerdict;
  readonly code: string;
  readonly value: string;
}

/** 读一格：栏在闭集内且栏名在五行内 ⇒ 该格原话；否则 ⇒ `未载`（**不猜**）。 */
export function readFuseAppearance(aspect: string, column: string): FuseAppearanceDecision {
  const row = APPEARANCE_ROWS.find((r) => r.aspect === aspect);
  const col = APPEARANCE_COLUMNS.find((c) => c === column);
  if (row === undefined || col === undefined) {
    return { verdict: '未载', code: 'fuse-appearance-unrecorded', value: '' };
  }
  return { verdict: col, code: 'fuse-appearance-recorded', value: col === '正常' ? row.normal : row.tripped };
}
