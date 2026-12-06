/**
 * adapters/diary-write-fs.ts —— **转发**：日记落盘 fs 实现体已搬到 `core/persist/diary-write-fs.ts`
 *
 * 〔deps-fix〕`core/memory/diary-write.ts` 的兼容路（`createDiaryWritePort` 未注入 `writes` 时）直接用它，
 * 而 core 不得 import adapters ⇒ 实现整体搬进 core 的持久层（`core/persist/**`），本件只做 `export *`
 * 转发：既有 import 路径与产物一字不变。
 * `core/memory/**` 仍**零 fs 写调用**（H37 判据①的字面口径不变：实现落 `memory/` 之外，memory 只转调）。
 */
export * from '../core/persist/diary-write-fs.js';
