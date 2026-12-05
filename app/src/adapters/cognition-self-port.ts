/**
 * adapters/cognition-self-port.ts —— **她改自己的名字**（自我认知，不是死档案）
 *
 * ## 所有者口径（2026-12-05）
 * 「我给她取了一个名字，想看看她会不会用工具修改自己的系统认知。」
 *
 * 名字分两种，别混：
 * - **死档案的 `name`**（`dead-archive.json`）：建档时确认的 6 项不变量，**确认后不可改**；
 * - **她的自我认知**（`cognition.json` 的 `slots.self`）：她自己怎么称呼自己 —— 这一格归
 *   `model:character` 写，工具 `self_name` 就是这条通道。
 *
 * 写走唯一入口（`core/persist/store.ts` 的整份替换），写者 `model:character`；
 * 时刻由调用方给（这一拍），本件不读钟。
 */
import { existsSync, readFileSync } from 'node:fs';

import { writeDocument } from '../core/persist/store.js';
import type { SelfCognitionPort } from '../core/tools/model-tools.js';

const NAME_PREFIX = 'name:';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

interface CognitionDoc {
  readonly schema?: unknown;
  readonly slots?: unknown;
}

function readDoc(file: string): { readonly schema: string; readonly slots: Record<string, unknown[]> } {
  const empty = { schema: 'cognition-store/v1', slots: { self: [], user: [], world: [] } as Record<string, unknown[]> };
  if (!existsSync(file)) return empty;
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/u, ''));
  } catch {
    throw new Error(`[cognition-self] ${file} 不是合法 JSON`);
  }
  if (!isRecord(parsed)) throw new Error(`[cognition-self] ${file} 不是对象`);
  const doc = parsed as CognitionDoc;
  const slotsRaw = doc.slots;
  const slots: Record<string, unknown[]> = { self: [], user: [], world: [] };
  if (isRecord(slotsRaw)) {
    for (const [key, value] of Object.entries(slotsRaw)) slots[key] = Array.isArray(value) ? [...value] : [];
  }
  const schema = typeof doc.schema === 'string' && doc.schema !== '' ? doc.schema : 'cognition-store/v1';
  return { schema, slots };
}

/** 名字条目（自我认知里的一条 stance；`id` 固定成 `name:<名字>`，换名字就替换旧的）。 */
function nameEntry(name: string): Record<string, unknown> {
  return { id: `${NAME_PREFIX}${name}`, text: `我叫${name}`, mutability: 'stance', basis: [] };
}

/** 造一个「她改自己名字」的端口（`at`＝这一拍的时刻）。 */
export function createSelfCognitionPort(at: number, file: string): SelfCognitionPort {
  return {
    readName: () => {
      const doc = readDoc(file);
      const self = doc.slots['self'] ?? [];
      for (const row of self) {
        if (!isRecord(row)) continue;
        const id = typeof row['id'] === 'string' ? row['id'] : '';
        if (id.startsWith(NAME_PREFIX)) return id.slice(NAME_PREFIX.length);
      }
      return null;
    },
    setName: (name: string) => {
      const trimmed = name.trim();
      if (trimmed === '') return { ok: false, reason: '名字不能是空串' };
      const doc = readDoc(file);
      /* 先把旧的名字条目摘掉（换名字不是加第二条） */
      const others = (doc.slots['self'] ?? []).filter((row) => {
        const id = isRecord(row) && typeof row['id'] === 'string' ? row['id'] : '';
        return !id.startsWith(NAME_PREFIX);
      });
      const next = {
        schema: doc.schema,
        slots: { ...doc.slots, self: [...others, nameEntry(trimmed)] },
      };
      const written = writeDocument({
        file,
        schema: doc.schema,
        writers: ['system', 'model:character'],
        replaceWriters: ['model:character', 'system'],
        stampSchema: false,
        validate: (body) => (isRecord(body['slots']) ? null : 'slots 必须是对象'),
      }, { writer: 'model:character', at, action: 'replace', doc: next });
      return written.ok ? { ok: true } : { ok: false, reason: written.reason ?? '未知原因' };
    },
  };
}
