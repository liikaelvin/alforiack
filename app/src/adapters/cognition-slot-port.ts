/**
 * adapters/cognition-slot-port.ts —— **她能改的认知**（`cognition.json` 的 `self`／`user` 槽位）
 *
 * 所有者 2026-12-05：
 * - 「给她取了一个名字，想看看她会不会用工具修改自己的系统认知。」
 * - 「她能改的认知可不止称呼哦。」
 *
 * ⇒ 名字不是单独一格，它就是 `self` 里的一条；`self`＝她对自己的看法，`user`＝她对对方的看法。
 * 写走唯一入口（`core/persist/store.ts` 的整份替换），写者 `model:character`；
 * 时刻由调用方给（这一拍），本件不读钟。
 */
import { existsSync, readFileSync } from 'node:fs';

import { writeDocument } from '../core/persist/store.js';
import type { CognitionSlot, CognitionSlotPort } from '../core/tools/model-tools.js';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

interface CognitionDoc {
  readonly schema?: unknown;
  readonly slots?: unknown;
}

function readDoc(file: string): { readonly schema: string; readonly slots: Record<string, readonly unknown[]> } {
  const empty = { schema: 'cognition-store/v1', slots: { self: [], user: [], world: [] } as Record<string, readonly unknown[]> };
  if (!existsSync(file)) return empty;
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/u, ''));
  } catch {
    throw new Error(`[cognition-slot] ${file} 不是合法 JSON`);
  }
  if (!isRecord(parsed)) throw new Error(`[cognition-slot] ${file} 不是对象`);
  const doc = parsed as CognitionDoc;
  const slots: Record<string, readonly unknown[]> = { self: [], user: [], world: [] };
  if (isRecord(doc.slots)) {
    for (const [key, value] of Object.entries(doc.slots)) slots[key] = Array.isArray(value) ? [...value] : [];
  }
  const schema = typeof doc.schema === 'string' && doc.schema !== '' ? doc.schema : 'cognition-store/v1';
  return { schema, slots };
}

const rowTextOf = (row: unknown): string => (isRecord(row) && typeof row['text'] === 'string' ? row['text'].trim() : '');
const rowIdOf = (row: unknown): string => (isRecord(row) && typeof row['id'] === 'string' ? row['id'] : '');

/** 造一个「她改自己认知」的端口（`at`＝这一拍的时刻）。 */
export function createCognitionSlotPort(at: number, file: string): CognitionSlotPort {
  const writeSlots = (slots: Record<string, readonly unknown[]>): { ok: boolean; reason?: string } => {
    const doc = readDoc(file);
    const next = { schema: doc.schema, slots: { ...doc.slots, ...slots } };
    const written = writeDocument({
      file,
      schema: doc.schema,
      writers: ['system', 'model:character'],
      replaceWriters: ['model:character', 'system'],
      stampSchema: false,
      validate: (body) => (isRecord(body['slots']) ? null : 'slots 必须是对象'),
    }, { writer: 'model:character', at, action: 'replace', doc: next });
    return written.ok ? { ok: true } : { ok: false, reason: written.reason ?? '未知原因' };
  };

  return {
    list: (slot: CognitionSlot) => readDoc(file).slots[slot]?.filter(isRecord).map((row) => ({ id: rowIdOf(row), text: rowTextOf(row) })) ?? [],
    write: (slot: CognitionSlot, text: string) => {
      const trimmed = text.trim();
      if (trimmed === '') return { ok: false, reason: '认知内容不能是空串' };
      const doc = readDoc(file);
      const rows = [...(doc.slots[slot] ?? [])];
      const id = `cog-${String(at)}-${String(rows.length)}`;
      const entry = { id, text: trimmed, mutability: 'stance', basis: [] };
      const done = writeSlots({ [slot]: [...rows, entry] });
      return done.ok ? { ok: true, id } : { ok: false, ...(done.reason === undefined ? {} : { reason: done.reason }) };
    },
    edit: (slot: CognitionSlot, id: string, text: string) => {
      const trimmed = text.trim();
      if (trimmed === '') return { ok: false, reason: '认知内容不能是空串' };
      const doc = readDoc(file);
      const rows = (doc.slots[slot] ?? []).map((row) => (rowIdOf(row) === id ? { ...(row as Record<string, unknown>), text: trimmed } : row));
      const done = writeSlots({ [slot]: rows });
      return done.ok ? { ok: true } : { ok: false, ...(done.reason === undefined ? {} : { reason: done.reason }) };
    },
    /* 〔2026-12-09〕名字：`self` 槽位里 id＝`name:<新名>` 的那一条（提示词认这个前缀）。
     * 空串＝清掉（回到建档名）。一格只留一个名字：先摘旧的，再写新的。 */
    writeName: (name: string) => {
      const trimmed = name.trim();
      const doc = readDoc(file);
      const rows = (doc.slots['self'] ?? []).filter((row) => !rowIdOf(row).startsWith('name:'));
      const next = trimmed === '' ? rows : [...rows, { id: `name:${trimmed}`, text: `我叫${trimmed}`, mutability: 'stance', basis: [] }];
      const done = writeSlots({ self: next });
      return done.ok ? { ok: true } : { ok: false, ...(done.reason === undefined ? {} : { reason: done.reason }) };
    },
    delete: (slot: CognitionSlot, id: string) => {
      const doc = readDoc(file);
      const rows = (doc.slots[slot] ?? []).filter((row) => rowIdOf(row) !== id);
      const done = writeSlots({ [slot]: rows });
      return done.ok ? { ok: true } : { ok: false, ...(done.reason === undefined ? {} : { reason: done.reason }) };
    },
  };
}
