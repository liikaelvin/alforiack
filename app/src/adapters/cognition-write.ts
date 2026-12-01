/**
 * adapters/cognition-write.ts —— 认知层**便签**的写入口（她写）
 *
 * ## 〔DECISIONS #81〕工作块摘出
 * 原来本件有两组写入口：**手写工作窗口**（`hand*`）＋ **她写便签**（`her*`）。
 * 工作块摘出（worker 整体删除）后，工作记忆窗口与 `hand*` 一并删除 —— 本件只剩便签。
 *
 * ## 纪律
 * - **便签只能她写**：`her*` 之外没有写便签的口；
 * - **缺就是缺**：改／删不存在的便签 ⇒ 抛（不静默）；
 * - 便签**不进心云**：本件只 import 两个 store 与 node:path，没有任何记忆侧写入口。
 */
import { cognitionSideFile } from './cognition-side-store.js';
import { deleteNoteFile, editNoteFile, pinNoteFile, writeNote } from './cognition-side-store.js';
import type { NoteWriteResult } from '../core/cognition/work-notes.js';

/* ───────────────────────── 她写：便签 ───────────────────────── */

/** **她贴一张便签**（≤200 字；满 20 张 ⇒ `{ok:false, reason}`，不写盘）。 */
export function herWriteNote(
  input: { readonly text: string; readonly about?: string; readonly pinned?: boolean },
  now: number,
  sidePath: string = cognitionSideFile(),
): NoteWriteResult {
  return writeNote(sidePath, input, now);
}

/** **她改一张便签**（正文／关于／置顶）。 */
export function herEditNote(
  id: string,
  patch: { readonly text?: string; readonly about?: string; readonly pinned?: boolean },
  now: number,
  sidePath: string = cognitionSideFile(),
): NoteWriteResult {
  return editNoteFile(sidePath, id, patch, now);
}

/** **她删一张便签**（找不到 ⇒ 抛，不静默当已删）。 */
export function herDeleteNote(id: string, sidePath: string = cognitionSideFile()): { readonly ok: true; readonly id: string; readonly count: number } {
  const removed = deleteNoteFile(sidePath, id);
  return Object.freeze({ ok: true, id: removed.id, count: removed.count });
}

/** **她置顶／取消置顶**。 */
export function herPinNote(id: string, pinned: boolean, sidePath: string = cognitionSideFile()): { readonly ok: true; readonly id: string; readonly pinned: boolean } {
  const pinnedNote = pinNoteFile(sidePath, id, pinned);
  return Object.freeze({ ok: true, id: pinnedNote.id, pinned: pinnedNote.pinned });
}
