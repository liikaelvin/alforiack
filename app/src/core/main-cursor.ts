/**
 * core/main-cursor.ts —— **游标**：最后处理完的那条信号（原子写＋回读逐字校验），只前移；
 * 以及 `at` 倒流证据的落点名。
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { renameSync } from 'node:fs';
import { isSignalId, type Signal, type SignalId } from './events.js';
import { isObject } from './main-shared.js';

/** 游标版本（文件里带 `schema`，读时对不上 ⇒ 抛，不静默当新游标）。 */
export const CURSOR_SCHEMA = 'signals-cursor/1';
/** 游标的产品路径（工作区根相对；`team/spec-time-traceability.md` 的「落盘可续」）。 */
export const CURSOR_FILE = 'app/runtime/signals/cursor.json';

/**
 * **游标**：最后处理完的那条信号。`seq=0`／`signal=null`／`at=null`＝**还没处理过任何信号**（起点，不是业务值）。
 */
export interface Cursor {
  readonly schema: typeof CURSOR_SCHEMA;
  readonly seq: number;
  readonly signal: SignalId | null;
  readonly at: number | null;
}

export const INITIAL_CURSOR: Cursor = { schema: CURSOR_SCHEMA, seq: 0, signal: null, at: null };


/** 读游标：**缺文件 ⇒ 起点**（还没跑过，不是错误）；坏 JSON／坏 `schema`／`seq` 非非负整数 ⇒ 抛。 */
export function readCursor(file: string = CURSOR_FILE): Cursor {
  if (!existsSync(file)) return INITIAL_CURSOR;
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/u, ''));
  } catch (error) {
    throw new Error(`游标 JSON 坏（${file}）：${error instanceof Error ? error.message : String(error)}`);
  }
  if (!isObject(parsed)) throw new Error(`游标不是 JSON 对象（${file}）`);
  if (parsed['schema'] !== CURSOR_SCHEMA) throw new Error(`游标 schema 不是 ${CURSOR_SCHEMA}（${file}）：${String(parsed['schema'])}`);
  const seq = parsed['seq'];
  if (typeof seq !== 'number' || !Number.isInteger(seq) || seq < 0) throw new Error(`游标 seq 必须为非负整数（${file}）：${String(seq)}`);
  const signal = parsed['signal'];
  if (!(signal === null || isSignalId(signal))) throw new Error(`游标 signal 既不是 null 也不在信号清单里（${file}）：${JSON.stringify(signal)}`);
  const at = parsed['at'];
  if (!(at === null || (typeof at === 'number' && Number.isFinite(at)))) throw new Error(`游标 at 必须为 null 或有限数（${file}）：${String(at)}`);
  return { schema: CURSOR_SCHEMA, seq, signal, at };
}

/** 写游标：**原子写**（`.tmp` → `rename`）＋ 回读**逐字校验**；不一致 ⇒ 抛。 */
export function writeCursor(cursor: Cursor, file: string = CURSOR_FILE): void {
  const text = `${JSON.stringify(cursor, null, 2)}\n`;
  const cut = Math.max(file.lastIndexOf('/'), file.lastIndexOf('\\'));
  if (cut > 0 && !existsSync(file.slice(0, cut))) mkdirSync(file.slice(0, cut), { recursive: true });
  writeFileSync(`${file}.tmp`, text, 'utf8');
  renameSync(`${file}.tmp`, file);
  const back = readFileSync(file, 'utf8');
  if (back !== text) throw new Error(`游标写后校验不一致（${file}）：落盘 ${String(back.length)} 字符 ≠ 待写 ${String(text.length)} 字符`);
}

/** 处理完一条信号之后的新游标（`signal`／`at` 原样留档，便于对账）。 */
export function cursorAfter(signal: Signal): Cursor {
  return { schema: CURSOR_SCHEMA, seq: signal.trace.seq, signal: signal.id, at: signal.trace.at };
}

/**
 * 〔H39·FD·D-2〕**倒流被拒的一条证据**：信号的 `at` 早于盘上已记的游标时刻 ⇒ 游标 `at` 不后退。
 * 落到 `<游标同目录>/cursor-at-rollback.jsonl`（一行一条，追加），并进 `PumpReport.cursorRollbacks`。
 */
export interface CursorAtRollback {
  /** 本条信号号。 */
  readonly seq: number;
  /** 本条信号 id。 */
  readonly signal: SignalId;
  /** 本条信号声明的时刻（**未被采纳**，原样留证）。 */
  readonly signalAt: number;
  /** 盘上游标的号。 */
  readonly cursorSeq: number;
  /** 盘上游标的时刻（**保留在游标上的那个值**）。 */
  readonly cursorAt: number;
}

/** 倒流证据的文件名（与游标同目录；游标文件是注入的，故这里只放文件名）。 */
export const CURSOR_ROLLBACK_FILE_NAME = 'cursor-at-rollback.jsonl';
