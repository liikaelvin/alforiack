/**
 * core/main-io-atomic.ts —— **原子写**（`.tmp` → `rename` → 回读逐字校验；失败清 `.tmp` 后原样抛）
 * 与两个追加口（补换行／不补换行，逐字保持改前字节）。
 */
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';

/** 原子写要用的 `rename`：`adapters/node-builtins.d.ts` 未声明（同 `core/snapshot.ts` 的补声明，可合并）。 */
declare module 'node:fs' {
  export function renameSync(from: string, to: string): void;
}

/** 路径的父目录（无分隔符 ⇒ 空串＝当前目录，不建目录）。 */
function parentDirOf(file: string): string {
  const cut = Math.max(file.lastIndexOf('/'), file.lastIndexOf('\\'));
  return cut > 0 ? file.slice(0, cut) : '';
}

/**
 * **原子写文本**（`.tmp` → `rename` → 回读逐字校验）：与 `core/cache/atomic.ts:writeJsonAtomic` 同一手法，
 * 只是内容是原样文本（`steps.jsonl` 追加、日记正文都要它）。失败 ⇒ 清掉 `.tmp` 后原样上抛。
 */
export function writeTextAtomic(file: string, text: string): number {
  const parent = parentDirOf(file);
  if (parent !== '' && !existsSync(parent)) mkdirSync(parent, { recursive: true });
  const tmp = `${file}.tmp`;
  try {
    writeFileSync(tmp, text, 'utf8');
    renameSync(tmp, file);
  } catch (error) {
    try { if (existsSync(tmp)) rmSync(tmp); } catch { /* 清理失败不掩盖原始错误 */ }
    throw new Error(`[main] 原子写失败（${file}）：${error instanceof Error ? error.message : String(error)}`);
  }
  const back = readFileSync(file, 'utf8');
  if (back !== text) throw new Error(`[main] 写后校验不一致（${file}）：落盘 ${String(back.length)} 字符 ≠ 待写 ${String(text.length)} 字符`);
  return text.length;
}

/** **原子追加一行**：读旧文 → 追加 → 整份原子重写（单写手 ⇒ 不并发追加；坏行不影响旧行可读）。 */
export function appendLineAtomic(file: string, line: string): number {
  const previous = existsSync(file) ? readFileSync(file, 'utf8') : '';
  return writeTextAtomic(file, `${previous}${line}\n`);
}

/**
 * **原子追加原文**（`MainIo.writeText(mode='append')` 的实现）：读旧文 → 接上调用方给的原文 → 整份原子重写。
 * 与 `appendLineAtomic` 的差别只有一处：**本函数不补换行**（调用方的文本自己带 `\n`；
 * 潜意识链的两份日志都是「一行一笔、行尾自带 `\n`」⇒ 逐字保持改前字节）。
 */
export function appendRawAtomic(file: string, text: string): number {
  const previous = existsSync(file) ? readFileSync(file, 'utf8') : '';
  return writeTextAtomic(file, `${previous}${text}`);
}
