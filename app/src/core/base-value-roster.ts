/** core/base-value-roster.ts —— 感情「六基础值」名册：类＝I／产生＝初始化／依赖＝无／被读＝回归项
 * 出处（逐字，`变量关系表.md` **L67**）：`| **六基础值** | **I** | **初始化** | **无** | 回归项 |`
 * （主表 L43 与源片记 L66；实测该行在 L67、L66 是表头分隔行——如实记，不就地改主表。）
 * ⚠️ 只登记类别与读写边，不含取值；`table-invariants.ts` 明写「不代拟名单」⇒ 名单由本件给、判据沿用既有件。 */
import { checkInitializedOnly, type QuantityShape, type TableViolation } from './table-invariants.js';
export type CellClass = 'I' | 'D' | 'S';
/** 一条名册行 ＝ L67 一行四列 ＋ 标识（`source` 缺行号 ⇒ trace 断开）。 */
export interface BaseValueRow {
  readonly id: string; readonly name: string; readonly cls: CellClass; readonly producedBy: string;
  readonly dependsOn: readonly string[]; readonly readBy: readonly string[]; readonly source: string;
}
export const BASE_VALUE_SOURCE = '变量关系表 L67（主表锚记 L66）';
/** L67 首列逐字「**六基础值**」；同名组见 `app/data/parameters.json`（`group:"感情基础值"` 恰 6 项）。 */
export const BASE_VALUE_COUNT = 6;
export const BASE_VALUE_CLASS: CellClass = 'I';
export const BASE_VALUE_PRODUCER = '初始化';
export const BASE_VALUE_READER = '回归项';
const row = (id: string, name: string): BaseValueRow => ({ id, name, cls: BASE_VALUE_CLASS, producedBy: BASE_VALUE_PRODUCER, dependsOn: [], readBy: [BASE_VALUE_READER], source: BASE_VALUE_SOURCE });
/** 六基础值（id 与 `core/id-authority.ts` 感情六维同源：`变量列表` L101–106）。 */
export const INITIALIZED_BASE_VALUES: readonly BaseValueRow[] = [
  row('aff_intimacy', '亲密感'), row('aff_commitment', '承诺感'), row('aff_trust', '信任'),
  row('aff_longing', '渴望'), row('aff_attach_anx', '依恋焦虑'), row('aff_attach_avo', '依恋回避'),
];
/** 逐格对 L67 四列。空数组＝合规。 */
export function baseValueViolations(rows: readonly BaseValueRow[]): readonly string[] {
  const out: string[] = [];
  if (rows.length !== BASE_VALUE_COUNT) out.push(`六基础值必须恰 ${String(BASE_VALUE_COUNT)} 条（L67 首列「六基础值」）⇒ 实得 ${String(rows.length)}`);
  const seen = new Set<string>();
  for (const spec of rows) {
    if (seen.has(spec.id)) out.push(`${spec.id} 重复登记`);
    seen.add(spec.id);
    if (!spec.source.includes('L6')) out.push(`${spec.id} trace 断开：无资产行号（L67）`);
    if (spec.cls !== BASE_VALUE_CLASS) out.push(`${spec.id} 类≠I：L67 第 2 列「**I**」`);
    if (spec.producedBy !== BASE_VALUE_PRODUCER) out.push(`${spec.id} 产生≠初始化：L67 第 3 列「**初始化**」`);
    if (spec.dependsOn.length !== 0) out.push(`${spec.id} 依赖≠无：L67 第 4 列「**无**」`);
    if (spec.readBy.length !== 1 || spec.readBy[0] !== BASE_VALUE_READER) out.push(`${spec.id} 被读≠回归项：L67 第 5 列「回归项」`);
  }
  return out;
}
/** 不合 ⇒ **抛错**。 */
export function assertInitializedBaseValues(rows: readonly BaseValueRow[]): void {
  const found = baseValueViolations(rows);
  if (found.length === 0) return;
  throw new Error(`六基础值名册不合 L67 共 ${String(found.length)} 处：\n${found.join('\n')}`);
}
/** 接到既有检查四「I 只能被初始化写」：名单由本件给，判据不重写。 */
export function asQuantityShapes(rows: readonly BaseValueRow[]): readonly QuantityShape[] {
  return rows.map((spec) => ({ id: spec.id, isDerived: spec.cls === 'D', isInitialized: spec.cls === 'I', writtenBy: spec.producedBy === '运行时' ? '运行时' : '初始化', dependsOn: spec.dependsOn, consumers: spec.readBy }));
}
/** 跑既有 `checkInitializedOnly`：运行时写 I 类 ⇒ 逐条给出违例。 */
export function initializedWriteViolations(rows: readonly BaseValueRow[]): readonly TableViolation[] {
  const out: TableViolation[] = [];
  for (const shape of asQuantityShapes(rows)) { const hit = checkInitializedOnly(shape); if (hit !== null) out.push(hit); }
  return out;
}
