/**
 * core/memory/consolidation-priority.ts —— §6.3「检索优先级」列（资产 `记忆系统.md` L372–L376）
 *
 * 出处（逐字）：L372「| 级别 | 遗忘度上限 | 检索优先级 | 说明 |」；L374「| **普通** | 100 | 低 | 可被遗忘 |」；
 *   L375「| **重要** | 60 | 中 | 遗忘度上限降低 |」；L376「| **核心** | 20 | 高 | **几乎不可遗忘,定义"她是谁"的时刻** |」。
 * 本条补什么：改前 `grep -rn "检索优先级" app/src` ⇒ 0 命中（`consolidation-level.ts` 只判级别三值，
 *   自注「不建级别→上限点数映射」）⇒ 三级的检索优先级可被实现成任意次序而不报错。
 * 边界：不登记遗忘度上限点值（100/60/20 属既有落点），不含数值；只判、不写库。
 * 数值纪律（R9）：优先级是资产原样字面量；「同向」判据＝我方推演（依原表三行次序），非所有者原话。
 */
import { CONSOLIDATION_LEVELS } from './consolidation-level.js';

/** 三个检索优先级（资产 L374–L376 该列字面）。 */
export const CONSOLIDATION_PRIORITIES = ['低', '中', '高'] as const;
export type ConsolidationPriority = (typeof CONSOLIDATION_PRIORITIES)[number];
/** 资产 L372 表头原样句（内容锚）。 */
export const PRIORITY_TABLE_HEADER = '| 级别 | 遗忘度上限 | 检索优先级 | 说明 |';
/** 一行：级别 → 检索优先级 ＋ 说明列。 */
export interface LevelPriorityRow { readonly level: string; readonly priority: string; readonly note: string }

/** 三级表（次序＝资产 L374–L376 行序）。 */
export const LEVEL_PRIORITY_ROWS: readonly LevelPriorityRow[] = [
  { level: '普通', priority: '低', note: '可被遗忘' },
  { level: '重要', priority: '中', note: '遗忘度上限降低' },
  { level: '核心', priority: '高', note: '几乎不可遗忘' },
];

/** 取某级别的检索优先级；表外级别（含空串）⇒ 抛错，不补默认值。 */
export function priorityOfLevel(level: string): ConsolidationPriority {
  const row = LEVEL_PRIORITY_ROWS.find((candidate) => candidate.level === level);
  if (!row) throw new Error(`不是三级巩固的级别:${JSON.stringify(level)}(只有 普通/重要/核心)`);
  return row.priority as ConsolidationPriority;
}

/** 逐条违例（不抛，如实列名；空数组＝合规）。 */
export function priorityViolations(rows: readonly LevelPriorityRow[]): string[] {
  const out: string[] = [];
  if (rows.length !== CONSOLIDATION_LEVELS.length) out.push(`优先级表必须恰 ${CONSOLIDATION_LEVELS.length} 行(普通/重要/核心),收到 ${rows.length} 行`);
  const seen = new Set<string>();
  for (const row of rows) {
    if (!CONSOLIDATION_LEVELS.includes(row.level)) out.push(`表外巩固级别:${JSON.stringify(row.level)}`);
    else if (seen.has(row.level)) out.push(`巩固级别重复登记:${row.level}`);
    seen.add(row.level);
    if (!(CONSOLIDATION_PRIORITIES as readonly string[]).includes(row.priority)) {
      out.push(`检索优先级只有三个值:低/中/高,收到 ${JSON.stringify(row.priority)}(级别 ${row.level})`);
    }
    if (!row.note) out.push(`说明列为空:${JSON.stringify(row.level)}`);
  }
  const order = rows.map((row) => row.priority).join('/');
  if (rows.length === CONSOLIDATION_PRIORITIES.length && order !== CONSOLIDATION_PRIORITIES.join('/')) {
    out.push(`检索优先级必须与级别次序同向(普通→低,重要→中,核心→高),收到 ${order}`);
  }
  return out;
}

/** 违例即抛（不是写入口：不写库、不改条目）。 */
export function assertConsolidationPriorities(rows: readonly LevelPriorityRow[]): void {
  const violations = priorityViolations(rows);
  if (violations.length > 0) throw new Error(`三级巩固的检索优先级不合规:${violations.join(';')}`);
}
