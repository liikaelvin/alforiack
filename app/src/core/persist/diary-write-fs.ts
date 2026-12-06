/**
 * core/persist/diary-write-fs.ts —— **日记落盘的 fs 实现体**（〔deps-fix〕自 `adapters/diary-write-fs.ts` 搬入）
 *
 * ## 为什么搬（dependency-direction 单：core 不得 import adapters）
 * `core/memory/diary-write.ts` 的 **兼容路** `createDiaryWritePort`（调用方没注入 `writes` 时）要一个
 * 「给定 `diaryDir` ＋ `memoryFile` 就直接落盘」的实现体；该实现体原来在 `adapters/diary-write-fs.ts`
 * ⇒ core→adapters 反向 import。
 *
 * 为什么这里选**搬件**而不是注入：走兼容路的调用方是 `app/scripts/{smoke-chain,soak}.mjs`（仓内既有
 * 门禁脚本，直接 `import dist/core/memory/diary-write.js` 并调 `createDiaryWritePort`，**不经过任何适配层**）。
 * 把兼容实现改成必注入会让这两条既有脚本在运行时改行为（现在它们**不传** `writes`）——本单写域只含
 * `app/src/**`，无法同步改脚本。故：实现体**整体搬入 core 的持久层**（`core/persist/**` 本就是 core
 * 内的落盘层，`store.ts`／`cache/atomic.ts` 同层），`core/memory/**` 仍**零 fs 写调用**（H37 判据①的字面
 * 口径不变：本件是 `memory/` 之外的实现，`memory/diary-write.ts` 只转调）；旧
 * `adapters/diary-write-fs.ts` 改为**转发**，既有 import 路径不变。
 *
 * ## 与 `core/memory/diary-write.ts` 的分工（**判据只有一份**）
 * - 日键合法性（`diaryPath` 的 `YYYY-MM-DD` 判据）**留在 core memory**（唯一一份）——本件不复制那条正则；
 *   ⇒ 本件收一格注入的 `pathOf`，由 core 把 `diaryPath` 交进来。
 * - 本件只做「把一段文本原子写进一个路径」这一件**无判据**的事：`.tmp` → `rename`，父目录缺则建。
 *
 * ## 谁用它
 * 只有一条**兼容路**：`createDiaryWritePort` 在调用方没注入 `writes` 时显式选用（并打一行告警，不静默）；
 * 产品装配必须注入 `main.io` 的实现（`core/main.ts` 落盘队列）。本件**不是缺省值兜底**。
 */
import { existsSync, mkdirSync, renameSync, writeFileSync } from 'node:fs';
import type { DiaryWrites } from '../memory/diary-write.js';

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
 * **兼容实现体**：把 `DiaryWrites` 两口落成真盘（旧版 `.bak` 那一口已删——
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
