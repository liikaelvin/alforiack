/**
 * adapters/ui-api-debug-records.ts —— **调试页·原始记录层（L3）的只读收集器**（`impl-debug2` 第二批）
 *
 * 照 `app/reports/task-debug-design.md` §2 L3／§4 第 2 批：
 * - **只读**：本文件只 `readFileSync`／`readdirSync`，**不发请求、不写任何文件、不新增任何路由**；
 * - **不发明记录**：目录读不到 ⇒ `stored:false` ＋ `reason`，**不造一条示例记录、不补默认字段**；
 * - **不改写**：字段原样取出（不解析语义、不换算单位／时区、不重算时长）；
 * - **不新增写入口**：每轮记录由既有写入口 `POST /turn` 落盘（design §4 第 2 批），本层只呈现。
 * - 字段名与说明口径全部来自 `ui-api-debug-dict.ts`；**本文件不发明字段**。
 */

import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

/** 一条记录：盘上读到的**原样 JSON 对象**；`path`＝它读自哪个路径（可追溯）。 */
export interface DebugTurnRecord {
  readonly path: string;
  readonly data: Record<string, unknown>;
}

/** 收集结果：`stored` 为假时**只有** `reason`（**不填任何记录**）。 */
export interface DebugRecordsRead {
  readonly stored: boolean;
  readonly reason?: string;
  readonly sourcePath?: string;
  readonly records: readonly DebugTurnRecord[];
}

/** 文件名形态＝一轮一个 `turn-*.json`（design §4 第 2 批「只追加的轮次记录」的口径）。 */
const TURN_FILE = /^turn-.+\.json$/u;

/** 读一个 JSON 对象（**非对象／读不动 ⇒ null**，由调用方如实写「读不到」）。 */
function readJsonObject(path: string): Record<string, unknown> | null {
  try {
    const value: unknown = JSON.parse(readFileSync(path, 'utf8'));
    return typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/** 目录 → 记录列表（**按文件名倒序**＝时间倒序，design §2 L3 口径；不解析时间）。 */
function collectFromDir(path: string): { records: DebugTurnRecord[]; unreadable: number } {
  const records: DebugTurnRecord[] = [];
  let unreadable = 0;
  const names = readdirSync(path, { withFileTypes: true })
    .filter((entry) => entry.isFile() && TURN_FILE.test(entry.name))
    .map((entry) => entry.name)
    .sort()
    .reverse();
  for (const name of names) {
    const data = readJsonObject(join(path, name));
    if (data === null) unreadable += 1;
    else records.push({ path: join(path, name), data });
  }
  return { records, unreadable };
}

/**
 * **只读收集**：把盘上原始记录原样取出来。
 * @param path 记录目录或**单个记录文件**（调用方给的盘上路径；本函数**不发明路径**）。
 */
export function collectRecordsFromDisk(path: string): DebugRecordsRead {
  try {
    if (path.endsWith('.json')) {
      const data = readJsonObject(path);
      return data === null
        ? { stored: false, reason: `文件读不动或不是 JSON 对象：${path}`, sourcePath: path, records: [] }
        : { stored: true, sourcePath: path, records: [{ path, data }] };
    }
    const { records, unreadable } = collectFromDir(path);
    if (records.length === 0) {
      return { stored: false, reason: `目录里没有 turn-*.json（不可解析的候选=${String(unreadable)}）⇒ 未落盘／路径不对`, sourcePath: path, records: [] };
    }
    return { stored: true, reason: unreadable === 0 ? undefined : `另有 ${String(unreadable)} 个候选读不动（未计入）`, sourcePath: path, records };
  } catch (error) {
    return { stored: false, reason: `读不到（${error instanceof Error ? error.message : String(error)}）`, sourcePath: path, records: [] };
  }
}

/** 一处字段：`[值, 说明键, 出处]`（说明键在字典里，页面据此取「每项一句说明」）。 */
export type DebugRecordField = readonly [key: string, value: unknown];

/**
 * **把一条记录摊成字段序列**（键序＝字典顺序；**缺键不补值** —— 页面把 `undefined` 写成「未载」）。
 * 覆盖三层：**事件日志／参数快照／可追溯 id**（design §2 L3 的四段原文 ＋ 台账字段）。
 */
export function recordFields(record: DebugTurnRecord, turnIndex: number): readonly DebugRecordField[] {
  const d = record.data;
  const usage = d.usage;
  const prompt = d.prompt;
  const keys = (value: unknown): number | null =>
    typeof value === 'object' && value !== null ? Object.keys(value as Record<string, unknown>).length : null;
  return [
    ['timestamp', d.timestamp],
    ['endpoint', d.endpoint],
    ['model', d.model],
    ['modelKind', d.modelKind],
    ['latencyMs', d.latencyMs],
    ['rawResponse', d.rawResponse],
    ['ok', d.ok === undefined ? undefined : `${String(d.ok)}${d.failureReason === undefined ? '' : `（${String(d.failureReason)}）`}`],
    ['usage', usage === undefined ? undefined : `${JSON.stringify(usage)}／useCount=${String(d.useCount)}`],
    ['promptSha256', d.promptSha256],
    ['systemSha256', d.systemSha256],
    ['injectionFormVersion', d.injectionFormVersion],
    ['prompt', prompt === undefined ? undefined : `${JSON.stringify(prompt)}（键数=${String(keys(prompt))}）`],
    ['parametersJson', d.parametersJson === undefined ? undefined : `${JSON.stringify(d.parametersJson)}（键数=${String(keys(d.parametersJson))}）`],
    ['recordId', record.path],
    ['turnIndex', turnIndex],
    ['producedBy', d.producedBy],
    ['schemaNote', d.structureNote],
    ['sourcePath', record.path],
  ];
}
