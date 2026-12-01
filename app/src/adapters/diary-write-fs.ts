/**
 * adapters/diary-write-fs.ts —— **日记落盘的 fs 实现体**（H37／D3 从 `core/memory/diary-write.ts` 搬来）
 *
 * ## 为什么搬（不搬就是判据①直接红）
 * H37 冻结判据①原文：「模块侧（`modules/**`＋`subconscious/**`＋`memory/**`）**无 fs 写调用**」。
 * 改前 `core/memory/diary-write.ts:106-112` 的 `fsWriteText`（`mkdirSync`／`writeFileSync`／`renameSync`）
 * 是 `memory/**` 里**唯一**的真 fs 写实现，它的产品外唯一装配是 `:118-125 createFsDiaryWrites`。
 * ⇒ 判据①按字面执行时必红。搬家后：`memory/**` 里 **0 处** fs 写 API 调用（只剩转调，见下）。
 *
 * ## 与 `core/memory/diary-write.ts` 的分工（**判据只有一份**）
 * - 日键合法性（`diaryPath` 的 `YYYY-MM-DD` 判据）**留在 core**（唯一一份）——本件不复制那条正则；
 *   ⇒ 本件收一格注入的 `pathOf`，由 core 把 `diaryPath` 交进来（**adapters 不反向 import core 的值**，
 *   免得 `diary-write.ts ⇄ diary-write-fs.ts` 成环；类型 import 是被擦除的，不算）。
 * - 本件只做「把一段文本原子写进一个路径」这一件**无判据**的事：`.tmp` → `rename`，父目录缺则建。
 *
 * ## 谁用它
 * 只有一条**兼容路**：`createDiaryWritePort` 在调用方没注入 `writes` 时显式选用（并打一行告警，不静默）；
 * 产品装配必须注入 `main.io` 的实现（`core/main.ts` 落盘队列）。本件**不是缺省值兜底**。
 */
import { existsSync, mkdirSync, renameSync, writeFileSync } from 'node:fs';
import type { DiaryWrites } from '../core/memory/diary-write.js';

/** 一次 fs 写的唯一写法（`.tmp` → `rename`；父目录缺则建）。**本件是它唯一的落点**。 */
function fsWriteText(file: string, text: string): void {
  const cut = Math.max(file.lastIndexOf('/'), file.lastIndexOf('\\'));
  if (cut > 0 && !existsSync(file.slice(0, cut))) mkdirSync(file.slice(0, cut), { recursive: true });
  const temp = `${file}.tmp`;
  writeFileSync(temp, text, 'utf8');
  renameSync(temp, file);
}

/** 造这个实现体要什么：落点＋记忆库路径＋**日键→路径的判据**（`pathOf`，由 core 的 `diaryPath` 给）。 */
export interface FsDiaryWritesOptions {
  readonly diaryDir: string;
  readonly memoryFile: string;
  /** 日键→日记文件路径（判据在 `core/memory/diary-write.ts:diaryPath`，本件不另立一份）。 */
  readonly pathOf: (dir: string, dayKey: string) => string;
}

/**
 * **兼容实现体**：把 `DiaryWrites` 两口落成真盘（H37 起旧版 `.bak` 那一口已删——
 * 备份改走独立加密操作日志 `adapters/diary-vault.ts`，不再是同目录副本）。
 */
export function createFsDiaryWrites(options: FsDiaryWritesOptions): DiaryWrites {
  const dir = options.diaryDir;
  if (dir === undefined || dir.trim() === '') {
    throw new Error('日记落盘缺注入：FsDiaryWritesOptions.diaryDir（本实现不取默认值、不自定位路径）');
  }
  return {
    writeDiaryText: (day, text) => { fsWriteText(options.pathOf(dir, day), text); },
    writeMemoryDocument: (value) => { fsWriteText(options.memoryFile, `${JSON.stringify(value, null, 2)}\n`); },
  };
}
