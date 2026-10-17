/**
 * core/numeric/input-routing.ts —— **输入类型分流表（9 行）＋「可多属／可零属」**（只读面 ＋ 结构校验）
 *
 * 出处（逐字，行号指向原句所在行）：
 * - `定义层.md` **L548**「每条输入都要先判断它属于哪一类:」
 * - `定义层.md` **L550**「| 输入类型 | 影响 |」（表头两列）
 * - `定义层.md` **L552–L560** 九行（↓焦虑 2／↓回避 3／↑焦虑 2／↑回避 2）
 * - `定义层.md` **L562**「**同一件事可能同时属于多类,也可能一类都不属于。**」
 *
 * ⚠️ 资产**不给强度、不给权重、不给阈值**：每行只给「类型 → 影响哪个变量 ＋ 方向」⇒
 * 本文件只落结构（方向只落符号），**一个量值都不写**。
 */

/** 影响的方向：资产用 ↓／↑ 两个箭头（本文件只落符号，不落幅值）。 */
export type RoutingDirection = 'down' | 'up';

/** 被影响的变量（id 取自资产用语；`emo` 侧不在本表内）。 */
export type RoutingTargetId = 'aff_attach_anx' | 'aff_attach_avo';

/** 一行：一种输入类型（名逐字取自 L552–L560 首列）。 */
export interface InputRoutingRow {
  /** 输入类型名（逐字，含资产里的空格与加粗记号之外的字面）。 */
  readonly inputId: string;
  readonly targetId: RoutingTargetId;
  readonly direction: RoutingDirection;
  /** 该行原样的影响格（逐字，用于机器对位）。 */
  readonly effect: string;
  readonly sourceLine: string;
}

/** 分流表九行（行序＝L552–L560；同一件事可多属 ⇒ 本表**不去重**为单一映射）。 */
export const INPUT_ROUTING_ROWS: readonly InputRoutingRow[] = [
  { inputId: '清晰的、稳定的关系信号', targetId: 'aff_attach_anx', direction: 'down', effect: '↓ 焦虑', sourceLine: 'L552' },
  { inputId: '指向她存在价值的确认', targetId: 'aff_attach_anx', direction: 'down', effect: '↓ 焦虑', sourceLine: 'L553' },
  { inputId: '日常正向关系事件的频率', targetId: 'aff_attach_avo', direction: 'down', effect: '↓ 回避', sourceLine: 'L554' },
  { inputId: '信任的建立', targetId: 'aff_attach_avo', direction: 'down', effect: '↓ 回避', sourceLine: 'L555' },
  { inputId: '在脆弱时刻被安全接住', targetId: 'aff_attach_avo', direction: 'down', effect: '↓ 回避', sourceLine: 'L556' },
  { inputId: '关系信号模糊 / 中断', targetId: 'aff_attach_anx', direction: 'up', effect: '↑ 焦虑', sourceLine: 'L557' },
  { inputId: '参照物出现,且无差异化确认', targetId: 'aff_attach_anx', direction: 'up', effect: '↑ 焦虑', sourceLine: 'L558' },
  { inputId: '亲密请求被拒绝或惩罚', targetId: 'aff_attach_avo', direction: 'up', effect: '↑ 回避', sourceLine: 'L559' },
  { inputId: '脆弱暴露后被用于攻击', targetId: 'aff_attach_avo', direction: 'up', effect: '↑ 回避', sourceLine: 'L560' },
];

/** 资产后缀（L562）：分流表**不是**「一类一事」的映射。 */
export const INPUT_ROUTING_READING = {
  multiClassAllowed: true,
  zeroClassAllowed: true,
  note: '同一件事可能同时属于多类,也可能一类都不属于。',
  sourceLine: 'L562',
} as const;

/** 分流表破了（形状层面，不是缺输入）。 */
export class InputRoutingError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InputRoutingError';
  }
}

/** 表头两列（L550 原样）。 */
export const INPUT_ROUTING_COLUMNS: readonly string[] = ['输入类型', '影响'];

/** 表自检：恰九行、字段非空、`inputId` 无重复、每行的 `effect` 与 `targetId`＋`direction` 同向。 */
export function assertInputRoutingTable(rows: readonly InputRoutingRow[] = INPUT_ROUTING_ROWS): number {
  if (rows.length !== 9) {
    throw new InputRoutingError(`分流表行数≠9（L552–L560）：实得 ${String(rows.length)}`);
  }
  const ids = rows.map((row) => row.inputId);
  if (new Set(ids).size !== ids.length) {
    throw new InputRoutingError(`输入类型名重复 ⇒ 同一类被拆成两行：${ids.join('／')}`);
  }
  const bad = rows.filter((row) => row.inputId === '' || row.effect === '' || row.sourceLine === '');
  if (bad.length > 0) {
    throw new InputRoutingError(`分流表有空字段：坏行 ${String(bad.length)}`);
  }
  for (const row of rows) {
    const wanted = row.direction === 'down' ? `↓ ${row.targetId === 'aff_attach_anx' ? '焦虑' : '回避'}` : `↑ ${row.targetId === 'aff_attach_anx' ? '焦虑' : '回避'}`;
    if (row.effect !== wanted) {
      throw new InputRoutingError(`第 ${row.sourceLine} 行的「影响」与目标／方向不同向：实得 ${JSON.stringify(row.effect)}／期望 ${JSON.stringify(wanted)}`);
    }
  }
  return rows.length;
}

/**
 * 覆盖自检：两变量各有**升**有**降**（否则「分流」就退化成一个方向）。
 * 破 ⇒ 抛（真报错）。**不断条数上限**（L562 明写可多属）。
 */
export function assertRoutingCoverage(rows: readonly InputRoutingRow[] = INPUT_ROUTING_ROWS): { readonly anx: number; readonly avo: number } {
  const combos = new Set(rows.map((row) => `${row.targetId}/${row.direction}`));
  const want = ['aff_attach_anx/down', 'aff_attach_anx/up', 'aff_attach_avo/down', 'aff_attach_avo/up'];
  const missing = want.filter((key) => !combos.has(key));
  if (missing.length > 0) {
    throw new InputRoutingError(`分流表缺方向：${missing.join('／')}`);
  }
  return {
    anx: rows.filter((row) => row.targetId === 'aff_attach_anx').length,
    avo: rows.filter((row) => row.targetId === 'aff_attach_avo').length,
  };
}

/**
 * 「多属」判据（L562 前半）：同一个输入类型名落**多行**是**允许**的 ⇒ 本函数正常返回行数；
 * 与之相对，`assertInputRoutingTable` 禁止**同名重复**（同名同表即拆行）。这里只判「能否多属」这一口径。
 */
export function primaryTargets(inputId: string, rows: readonly InputRoutingRow[] = INPUT_ROUTING_ROWS): readonly RoutingTargetId[] {
  const hits = rows.filter((row) => row.inputId === inputId);
  if (hits.length === 0) {
    throw new InputRoutingError(`输入类型不在分流表内（L552–L560）⇒ 不推定：${inputId}`);
  }
  return [...new Set(hits.map((row) => row.targetId))];
}
