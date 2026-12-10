/**
 * core/main-seq.ts —— **号发生器**：信号号与游标解耦（一份文件，只往前推），发号前先落盘；
 * 显式给号不推进发生器，盘上号低于游标起点时取起点。
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { renameSync } from 'node:fs';
import { isObject } from './main-shared.js';

/* ══════════════════════════════════════════════════════════════════════════════════════════════
 * 〔H39·FB·B1〕**号发生器**：信号号与游标解耦（一份文件，只往前推）
 *
 * ## 改前（审计 `h39-B.md` B1，`main.ts:806`／`:865`／`:867`）
 * `let nextSeq = cursor.seq + 1;`，而游标**只在整轮落完之后**才前移（`advanceCursor`）⇒
 * 一轮失败后重启，`nextSeq` 又回到 `cursor.seq + 1`，**同一个号被发第二次**
 * （实跑 R8：失败轮 `seq=302`／`cursor=0`，重启后新 main 取到 `seq=1`，盘上却留着 `seq=302` 的条目）。
 * 「一轮一个唯一号」在「失败＋重启」这条路上不成立。
 *
 * ## 改后（本段）
 * 号**不再由游标推出**：`<号发生器文件>` 里存 `next`（下一个可用号），**发号前先落盘**——
 * 崩在发号之后也不会把同一个号再用一次（号只增，失败轮的号**不复用**）。
 * 号发生器文件：`MainDeps.seqFile` 注入优先；没注入 ⇒ 取**注入的 `cursorFile` 的同目录 + `seq.json`**
 * （从注入的落点推出来，不是自定位；与游标分文件，故两件事互不覆盖）。
 * 缺文件（老仓没有这份）⇒ `next = 游标 seq + 1`（迁移口径：与改前同一个起点，此后独立推进）。
 * 显式给号（重放旧号）不推进发生器、也不回退发生器（`seq` 仍然只增）。
 * ══════════════════════════════════════════════════════════════════════════════════════════════ */

/** 号发生器文件的版本串（读时对不上 ⇒ 抛，不静默当新文件）。 */
export const SEQ_SCHEMA = 'signals-seq/1';
/** 号发生器文件名（缺省与游标同目录；`MainDeps.seqFile` 可覆盖成任意路径）。 */
export const SEQ_FILE_NAME = 'seq.json';

/** 号发生器的状态：`next` ＝**下一个可用号**。 */
export interface SeqState {
  readonly schema: typeof SEQ_SCHEMA;
  readonly next: number;
}

/** 由另一个落点推同目录下的兄弟文件（不留自定位：`base` 是调用方注入的路径）。 */
export function siblingOf(file: string, name: string): string {
  const cut = Math.max(file.lastIndexOf('/'), file.lastIndexOf('\\'));
  return cut >= 0 ? `${file.slice(0, cut + 1)}${name}` : name;
}

/**
 * 读号发生器：**缺文件 ⇒ `{ next: floor }`**（`floor` ＝迁移起点，由调用方按游标给）；
 * 坏 JSON／坏 `schema`／`next` 非非负整数 ⇒ 抛。盘上号**低于** `floor` ⇒ 取 `floor`
 * （游标已越过它 ⇒ 那些号已经用掉了，发生器不许把号发回去）。
 */
export function readSeqState(file: string, floor: number): SeqState {
  if (!existsSync(file)) return { schema: SEQ_SCHEMA, next: floor };
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/u, ''));
  } catch (error) {
    throw new Error(`号发生器 JSON 坏（${file}）：${error instanceof Error ? error.message : String(error)}`);
  }
  if (!isObject(parsed)) throw new Error(`号发生器不是 JSON 对象（${file}）`);
  if (parsed['schema'] !== SEQ_SCHEMA) throw new Error(`号发生器 schema 不是 ${SEQ_SCHEMA}（${file}）：${String(parsed['schema'])}`);
  const next = parsed['next'];
  if (typeof next !== 'number' || !Number.isInteger(next) || next < 0) throw new Error(`号发生器 next 必须为非负整数（${file}）：${String(next)}`);
  return { schema: SEQ_SCHEMA, next: Math.max(next, floor) };
}

/** 写号发生器：**原子写**（`.tmp` → `rename`）＋ 回读**逐字校验**；不一致 ⇒ 抛（同 `writeCursor` 手法）。 */
export function writeSeqState(state: SeqState, file: string): void {
  const text = `${JSON.stringify(state, null, 2)}\n`;
  const cut = Math.max(file.lastIndexOf('/'), file.lastIndexOf('\\'));
  if (cut > 0 && !existsSync(file.slice(0, cut))) mkdirSync(file.slice(0, cut), { recursive: true });
  writeFileSync(`${file}.tmp`, text, 'utf8');
  renameSync(`${file}.tmp`, file);
  const back = readFileSync(file, 'utf8');
  if (back !== text) throw new Error(`号发生器写后校验不一致（${file}）：落盘 ${String(back.length)} 字符 ≠ 待写 ${String(text.length)} 字符`);
}
