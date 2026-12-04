/**
 * core/persist/staging.ts —— **草稿区 + 提交**（抄写／整理／期待的写域）
 *
 * ## 所有者口径（2026-12-04，逐字）
 * 「然后是抄写，整理，期待。都是 agent 任务。……先把镜像副本给他们，让这些人在自己的草稿区
 *   写完，检查完毕，再覆盖到真实数据，下次读到的时候就是生效的时候。」
 *
 * ## 流程（三步，缺一步都不算生效）
 *
 * ```
 * openDraft(store, {writer, at})   → 读真实文件 → 写一份**镜像副本**进草稿区；返回草稿路径
 * （agent 在草稿上改：改的是副本，真实文件一个字节不动）
 * commitDraft(store, draftPath)    → 逐条结构校验 → 通过才**原子覆盖**真实文件 → 删草稿
 * ```
 *
 * ## 规矩
 * - 草稿区按 store 分：`<真实文件>.draft-<writer>.json`（同目录、不跨域）；
 * - 草稿里带 `meta: {writer, at, source}`，提交时核对 **writer 在 store 白名单里**；
 * - 提交前**逐条**跑 `store.validate`（草稿是自由编辑的，结构不能自由）；
 * - 覆盖用 `writeJsonAtomic`（`.tmp` → `rename` → 回读逐字校验），所以读者要么看到旧的、要么看到新的；
 * - **未提交 = 不生效**：真实文件在提交前完全不变（自检里逐字比对）。
 */

import { existsSync, readFileSync, rmSync } from 'node:fs';

import { writeJsonAtomic } from '../cache/atomic.js';
import { readDocument, type DocumentSpec, type StoreSpec, type WriterId } from './store.js';

/** 草稿区的元信息（写进草稿文件，提交时核对）。 */
export interface DraftMeta {
  readonly writer: WriterId;
  /** 这一拍的时刻（来自请求／触发器；本件不读钟）。 */
  readonly at: number;
  /** 镜像自哪个真实文件（防串档）。 */
  readonly source: string;
}

export interface DraftHandle {
  readonly ok: boolean;
  /** 草稿文件路径（`ok:false` 时为空串）。 */
  readonly path: string;
  readonly entries: number;
  readonly reason: string | null;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/* 写者 id 里有冒号（`agent:scribe`），Windows 文件名不允许 ⇒ 换成分隔符 */
const safeWriter = (writer: WriterId): string => writer.replace(/[^A-Za-z0-9_-]/gu, '-');

const draftPathOf = (store: StoreSpec, writer: WriterId): string => draftPathOfFile(store.file, writer);
const draftPathOfFile = (file: string, writer: WriterId): string => `${file}.draft-${safeWriter(writer)}.json`;

const keyOf = (store: StoreSpec): string => store.key ?? 'entries';

/** 读真实文件里的条目（与写入口同一形状；不存在 ⇒ 空表）。 */
function readEntries(store: StoreSpec): Record<string, unknown>[] {
  if (!existsSync(store.file)) return [];
  const parsed: unknown = JSON.parse(readFileSync(store.file, 'utf8').replace(/^\uFEFF/u, ''));
  if (!isRecord(parsed)) throw new Error(`[staging] ${store.file} 不是对象`);
  const list = parsed[keyOf(store)];
  if (!Array.isArray(list)) throw new Error(`[staging] ${store.file} 缺 ${keyOf(store)} 数组`);
  return list.filter(isRecord) as Record<string, unknown>[];
}

/** 打开草稿：把真实文件**镜像**一份给 agent（真实文件不动）。 */
export function openDraft(store: StoreSpec, meta: DraftMeta): DraftHandle {
  if (!store.writers.includes(meta.writer)) {
    return { ok: false, path: '', entries: 0, reason: `写者「${meta.writer}」不在 ${store.schema} 的白名单 [${store.writers.join('／')}]` };
  }
  if (!Number.isInteger(meta.at) || meta.at <= 0) {
    return { ok: false, path: '', entries: 0, reason: '缺合法时刻 at（要调用方从请求／触发器带进来的 epoch 秒整数）' };
  }
  const entries = readEntries(store);
  const path = draftPathOf(store, meta.writer);
  writeJsonAtomic(path, { meta: { ...meta }, entries });
  return { ok: true, path, entries: entries.length, reason: null };
}

/** 读草稿（agent 改完之后，提交前先看一遍也是这个口）。 */
export function readDraft(store: StoreSpec, writer: WriterId): { readonly meta: DraftMeta | null; readonly entries: readonly Record<string, unknown>[]; readonly path: string } {
  const path = draftPathOf(store, writer);
  if (!existsSync(path)) return { meta: null, entries: [], path };
  const parsed: unknown = JSON.parse(readFileSync(path, 'utf8').replace(/^\uFEFF/u, ''));
  if (!isRecord(parsed)) return { meta: null, entries: [], path };
  const list = parsed[keyOf(store)];
  const meta = isRecord(parsed['meta']) ? (parsed['meta'] as unknown as DraftMeta) : null;
  return { meta, entries: Array.isArray(list) ? (list.filter(isRecord) as Record<string, unknown>[]) : [], path };
}

/* ───────────────────────── 单例文档的草稿 ───────────────────────── */

/**
 * 单例文档（信念库／期待链／话题库／快照）的草稿：先把真实文档镜像一份给 agent，
 * 它改草稿、提交时才覆盖真实文件。规矩与条目库那份完全一样（写者白名单、meta 核对、结构校验）。
 */
export function openDocumentDraft(spec: DocumentSpec, meta: DraftMeta): DraftHandle {
  if (!spec.writers.includes(meta.writer)) {
    return { ok: false, path: '', entries: 0, reason: `写者「${meta.writer}」不在 ${spec.schema} 的白名单 [${spec.writers.join('／')}]` };
  }
  if (!Number.isInteger(meta.at) || meta.at <= 0) {
    return { ok: false, path: '', entries: 0, reason: '缺合法时刻 at（要调用方从请求／触发器带进来的 epoch 秒整数）' };
  }
  const before = readDocument({ file: spec.file }) ?? {};
  const path = draftPathOfFile(spec.file, meta.writer);
  writeJsonAtomic(path, { meta: { ...meta }, doc: before });
  return { ok: true, path, entries: 1, reason: null };
}

/** 读文档草稿（改完之后、提交之前看一眼也走它）。 */
export function readDocumentDraft(spec: DocumentSpec, writer: WriterId): { readonly meta: DraftMeta | null; readonly doc: Readonly<Record<string, unknown>> | null; readonly path: string } {
  const path = draftPathOfFile(spec.file, writer);
  if (!existsSync(path)) return { meta: null, doc: null, path };
  const parsed: unknown = JSON.parse(readFileSync(path, 'utf8').replace(/^\uFEFF/u, ''));
  if (!isRecord(parsed)) return { meta: null, doc: null, path };
  const meta = isRecord(parsed['meta']) ? (parsed['meta'] as unknown as DraftMeta) : null;
  const doc = isRecord(parsed['doc']) ? (parsed['doc'] as Readonly<Record<string, unknown>>) : null;
  return { meta, doc, path };
}

/** 提交文档草稿：核对 meta → 结构校验 → 原子覆盖真实文件 → 删草稿。 */
export function commitDocumentDraft(spec: DocumentSpec, writer: WriterId): CommitResult {
  const path = draftPathOfFile(spec.file, writer);
  if (!existsSync(path)) return { ok: false, written: 0, reason: '没有草稿（先 openDocumentDraft）' };
  const draft = readDocumentDraft(spec, writer);
  if (draft.meta === null) return { ok: false, written: 0, reason: '草稿缺 meta（来源不明，不提交）' };
  if (draft.meta.writer !== writer) return { ok: false, written: 0, reason: `草稿是「${draft.meta.writer}」写的，不是「${writer}」` };
  if (draft.meta.source !== spec.file) return { ok: false, written: 0, reason: `草稿镜像自「${draft.meta.source}」，与目标「${spec.file}」不符` };
  if (draft.doc === null) return { ok: false, written: 0, reason: '草稿缺 doc（没有内容）' };
  const bad = spec.validate(draft.doc);
  if (bad !== null) return { ok: false, written: 0, reason: `文档结构不合法：${bad}（真实文件未动）` };
  const body = spec.stampSchema === false ? { ...draft.doc } : { ...draft.doc, schema: spec.schema };
  writeJsonAtomic(spec.file, body);
  try { rmSync(path, { force: true }); } catch { /* 删不掉草稿不影响已提交的事实 */ }
  return { ok: true, written: 1, reason: null };
}

export interface CommitResult {
  readonly ok: boolean;
  readonly written: number;
  readonly reason: string | null;
}

/**
 * 提交草稿：**逐条校验 → 原子覆盖真实文件 → 删草稿**。
 *
 * 任一条不合结构 ⇒ 整份拒绝（真实文件一个字节不动）。这就是「检查完毕，再覆盖」。
 */
export function commitDraft(store: StoreSpec, writer: WriterId): CommitResult {
  const path = draftPathOf(store, writer);
  if (!existsSync(path)) return { ok: false, written: 0, reason: '没有草稿（先 openDraft）' };
  const draft = readDraft(store, writer);
  if (draft.meta === null) return { ok: false, written: 0, reason: '草稿缺 meta（来源不明，不提交）' };
  if (draft.meta.writer !== writer) return { ok: false, written: 0, reason: `草稿是「${draft.meta.writer}」写的，不是「${writer}」` };
  if (draft.meta.source !== store.file) return { ok: false, written: 0, reason: `草稿镜像自「${draft.meta.source}」，与目标「${store.file}」不符` };
  if (!store.writers.includes(writer)) return { ok: false, written: 0, reason: `写者「${writer}」不在白名单` };

  const checked: Record<string, unknown>[] = [];
  for (const [index, entry] of draft.entries.entries()) {
    const bad = store.validate(entry);
    if (bad !== null) return { ok: false, written: 0, reason: `第 ${String(index + 1)} 条结构不合法：${bad}（整份拒绝，真实文件未动）` };
    checked.push(entry);
  }
  const key = keyOf(store);
  const body = store.shape !== undefined ? store.shape(checked, {}) : { schema: store.schema, [key]: checked };
  writeJsonAtomic(store.file, body);
  try { rmSync(path, { force: true }); } catch { /* 删不掉草稿不影响已提交的事实 */ }
  return { ok: true, written: checked.length, reason: null };
}
