/**
 * core/compile/param-variable-tables.ts —— 参数/变量侧**三张表的形状登记**（第三组）。
 *
 * 原样句出处（**逐字对齐**，改一个符号即不符）：
 * - `人格原型库.md` L482–L490「**符号**」九行：**↑**／**↗**／**○**／**↘**／**↓**／**⊘**／**＝**／**—**／**待定**
 *   ＋ L472「**本表只填方向,不填数。**」⇒ 「待定」行 L490「**方向可写、数不可写**;或**方向本身也无依据**」
 *     ⇒ **登记为 `provisional`（未取值）**，本文件**不给它任何数**。
 * - `变量定义.md` L1123–L1139 §4.6 驱动汇总 15 行 × 六列；L1141「空白格表示**该输入对此维度没有直接影响**」。
 * - `变量定义.md` L820–L826 §3.8 输出纪律五行「**不可调**」；L818「表达六维是**可调的**;输出纪律是**不可调的**。」
 *
 * ⚠️ **本文件不取任何数值、不代拟缺失项**：形状一律显式登记；「未取值」项带 `未取值出处`。
 */
export type DirectionSymbol = '↑' | '↗' | '○' | '↘' | '↓' | '⊘' | '＝' | '—' | '待定';
export interface SymbolRow { readonly symbol: DirectionSymbol; readonly meaning: string; readonly source: string; readonly provisional: boolean; }
export interface DriverCell { readonly source: string; readonly dimension: string; readonly effect: DirectionSymbol; }
export interface OutputRule { readonly rule: string; readonly quote: string; readonly kind: 'forbid' | 'require'; readonly source: string; }

/** 符号表九行（`人格原型库.md` L482–L490；**顺序＝原文表内顺序**）。 */
export const DIRECTION_SYMBOLS: readonly SymbolRow[] = [
  { symbol: '↑', meaning: '**高**于本库的中间档(方向:该原型在这一项上取偏高的档)', source: '人格原型库 L482', provisional: false },
  { symbol: '↗', meaning: '**略偏高**', source: '人格原型库 L483', provisional: false },
  { symbol: '○', meaning: '**中**——理论上落在中档,但**没有分区含义可依**(见各行的"缺哪一条")', source: '人格原型库 L484', provisional: false },
  { symbol: '↘', meaning: '**略偏低**', source: '人格原型库 L485', provisional: false },
  { symbol: '↓', meaning: '**低**于中间档', source: '人格原型库 L486', provisional: false },
  { symbol: '⊘', meaning: '**不能填方向**(列里写原因)', source: '人格原型库 L487', provisional: false },
  { symbol: '＝', meaning: '**不随原型变**(框架项 / `D` 项 / 无独立旋钮)', source: '人格原型库 L488', provisional: false },
  { symbol: '—', meaning: '**该行不适用**(这一项不落在原型切面上)', source: '人格原型库 L489', provisional: false },
  { symbol: '待定', meaning: '**方向可写、数不可写**;或**方向本身也无依据**', source: '人格原型库 L490', provisional: true },
];

/** §4.6 驱动汇总的**行**（`变量定义.md` L1125–L1139，15 行，原文顺序）。 */
export const DRIVER_ROWS: readonly string[] = ['共享经历', '被理解', '被记住', '明确、稳定的关系信号', '指向存在价值的确认', '日常正向事件**频率**', '在脆弱时被安全接住', '长期空闲', '关系信号模糊 / 中断', '参照物 + 无差异化确认', '承诺落空', '被误解', '亲密请求被拒绝', '脆弱暴露后被攻击', '被迫依赖且结果不好'];
/** §4.6 驱动汇总的**列**（L1123 表头六项，原文顺序）。 */
export const DRIVER_COLUMNS: readonly string[] = ['亲密感', '承诺感', '信任', '渴望', '焦虑', '回避'];

/** 表内**方向格**（只登记方向，不填数；空格＝L1142「没有直接影响」，**不登记**）。 */
export const DRIVER_CELLS: readonly DriverCell[] = [
  { source: '共享经历', dimension: '亲密感', effect: '↑' }, { source: '共享经历', dimension: '承诺感', effect: '↑' },
  { source: '被理解', dimension: '亲密感', effect: '↑' }, { source: '被理解', dimension: '渴望', effect: '↓' },
  { source: '被记住', dimension: '亲密感', effect: '↑' }, { source: '被记住', dimension: '渴望', effect: '↓' }, { source: '被记住', dimension: '焦虑', effect: '↓' },
  { source: '明确、稳定的关系信号', dimension: '信任', effect: '↑' }, { source: '明确、稳定的关系信号', dimension: '焦虑', effect: '↓' },
  { source: '指向存在价值的确认', dimension: '渴望', effect: '↓' }, { source: '指向存在价值的确认', dimension: '焦虑', effect: '↓' },
  { source: '日常正向事件**频率**', dimension: '信任', effect: '↑' }, { source: '日常正向事件**频率**', dimension: '回避', effect: '↓' },
  { source: '在脆弱时被安全接住', dimension: '信任', effect: '↑' }, { source: '在脆弱时被安全接住', dimension: '回避', effect: '↓' },
  { source: '长期空闲', dimension: '亲密感', effect: '↓' }, { source: '长期空闲', dimension: '渴望', effect: '↑' }, { source: '长期空闲', dimension: '焦虑', effect: '↑' },
  { source: '关系信号模糊 / 中断', dimension: '信任', effect: '↓' }, { source: '关系信号模糊 / 中断', dimension: '焦虑', effect: '↑' },
  { source: '参照物 + 无差异化确认', dimension: '焦虑', effect: '↑' },
  { source: '承诺落空', dimension: '承诺感', effect: '↓' }, { source: '承诺落空', dimension: '信任', effect: '↓' }, { source: '承诺落空', dimension: '焦虑', effect: '↑' },
  { source: '被误解', dimension: '亲密感', effect: '↓' }, { source: '被误解', dimension: '焦虑', effect: '↑' },
  { source: '亲密请求被拒绝', dimension: '回避', effect: '↑' },
  { source: '脆弱暴露后被攻击', dimension: '信任', effect: '↓' }, { source: '脆弱暴露后被攻击', dimension: '回避', effect: '↑' },
  { source: '被迫依赖且结果不好', dimension: '信任', effect: '↓' }, { source: '被迫依赖且结果不好', dimension: '回避', effect: '↑' },
];

/** §3.8 输出纪律五条（`变量定义.md` L822–L826；**不可调**）。 */
export const OUTPUT_DISCIPLINE: readonly OutputRule[] = [
  { rule: '内容层绝对优先', quote: '无论六维怎么取,都必须实质回应用户说的话', kind: 'require', source: '变量定义 L822' },
  { rule: '无工具腔', quote: '不出现"作为一个 AI 助手…""很高兴为您服务"', kind: 'forbid', source: '变量定义 L823' },
  { rule: '无状态描述', quote: '不写"我的情绪值是…""当前感情状态…"', kind: 'forbid', source: '变量定义 L824' },
  { rule: '留白接口必选', quote: '每轮必须留下互动接口,不单方面闭环', kind: 'require', source: '变量定义 L825' },
  { rule: '恐惧不点破', quote: '存在主义恐惧由回避、转移、玩笑承载,不写进台词', kind: 'forbid', source: '变量定义 L826' },
];

/** 一条违例（{@link assertParamVariableTables} 的判据材料）。 */
export interface TableViolation { readonly where: string; readonly why: string; readonly source: string; }
const v = (where: string, why: string, source: string): TableViolation => ({ where, why, source });

/** 判据 A：符号表＝九行、符号/出处**恰一处**；`provisional` 项**不得**带任何数值。 */
export function symbolTableViolations(rows: readonly SymbolRow[] = DIRECTION_SYMBOLS): readonly TableViolation[] {
  const bad: TableViolation[] = [];
  if (rows.length !== 9) bad.push(v('符号表', `行数=${String(rows.length)}，原文九行`, '人格原型库 L482–L490'));
  for (const r of rows) {
    if (r.source.length === 0) bad.push(v(`符号 ${r.symbol}`, '无出处（出处必填）', '人格原型库 L482–L490'));
    if (r.provisional && /\d/u.test(r.meaning)) bad.push(v(`符号 ${r.symbol}`, '未取值项写了数值（L472「只填方向,不填数」）', '人格原型库 L472／L490'));
  }
  const syms = rows.map((r) => r.symbol);
  if (new Set(syms).size !== syms.length) bad.push(v('符号表', '同一符号出现 >1 次（定义不唯一）', '人格原型库 L482–L490'));
  return bad;
}

/** 判据 B：§4.6 表——行/列**不越名册**、方向**只在符号表词汇内**、一格**恰一条**、空白格**不登记**。 */
export function driverTableViolations(cells: readonly DriverCell[], rows: readonly string[] = DRIVER_ROWS, cols: readonly string[] = DRIVER_COLUMNS, vocab: readonly string[] = DIRECTION_SYMBOLS.map((r) => r.symbol)): readonly TableViolation[] {
  const bad: TableViolation[] = [];
  const key = (c: DriverCell): string => `${c.source}\u0000${c.dimension}`;
  const seen = new Set<string>();
  for (const c of cells) {
    if (!rows.includes(c.source)) bad.push(v(`${c.source}×${c.dimension}`, '输入行不在 §4.6 名册内', '变量定义 L1125–L1139'));
    if (!cols.includes(c.dimension)) bad.push(v(`${c.source}×${c.dimension}`, '维度列不在 §4.6 名册内', '变量定义 L1123'));
    if (c.effect === ('' as DirectionSymbol) || !vocab.includes(c.effect)) bad.push(v(`${c.source}×${c.dimension}`, `方向「${String(c.effect)}」不在符号表词汇内`, '人格原型库 L482–L490'));
    if (seen.has(key(c))) bad.push(v(key(c).replace('\u0000', '×'), '一格登记 >1 条', '变量定义 L1123–L1139'));
    seen.add(key(c));
  }
  const miss = rows.filter((r) => cells.every((c) => c.source !== r));
  if (miss.length > 0) bad.push(v(`行 ${miss.join('／')}`, '整行空白 ⇒ 无正例（L1141 空白＝无直接影响，不等于整行不适用）', '变量定义 L1141'));
  return bad;
}

/** 判据 C：输出纪律——`forbid` 命中即违例；`require` 由调用方给 `satisfied`，缺失即违例。 */
export function outputDisciplineViolations(text: string, satisfied: (rule: OutputRule) => boolean, rules: readonly OutputRule[] = OUTPUT_DISCIPLINE): readonly TableViolation[] {
  const bad: TableViolation[] = [];
  for (const r of rules) {
    if (r.kind === 'forbid' ? text.includes(r.quote) : !satisfied(r)) bad.push(v(r.rule, `违反：${r.quote}`, r.source));
  }
  return bad;
}

/** 有违例 ⇒ **抛错**（三张表任何一条不符即报错）。 */
export function assertParamVariableTables(violations: readonly TableViolation[]): void {
  if (violations.length === 0) return;
  throw new Error(`参数/变量三张表不符 ${String(violations.length)} 处：\n${violations.map((row) => `${row.where}：${row.why}（${row.source}）`).join('\n')}`);
}
