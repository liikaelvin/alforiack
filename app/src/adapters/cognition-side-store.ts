/**
 * adapters/cognition-side-store.ts —— 认知层**便签**的落盘口（只有一个文件）
 *
 * ## 〔DECISIONS #81〕工作块摘出
 * 原来这里同时管「工作窗口 ＋ 便签」。工作块摘出（worker 整体删除）后，工作记忆窗口与
 * 「窗口 → 自我行为事件」那一路一并删除，本件只剩**便签**的读写。
 * 老文件里若还留着 `work:[…]`，读侧**忽略**（不报错、不改动它），写回时不再写这一键。
 *
 * ## 它是什么
 * `core/cognition/work-notes.ts` 是纯函数（不读盘、不取时钟）；**盘上那一份**在这里：
 * - 落点：`app/runtime/cognition-side.json`（缺省；`cognitionSideFile()` 解析，调用方也可显式给路径）；
 * - 读：文件不在 ⇒ **空态**；文件在但坏 ⇒ **抛并点名**（不静默当空库，那会让她的便签「凭空消失」）；
 * - 写：`mkdir -p` ＋ 临时文件 ＋ `rename`（原子；与仓内既有写盘先例同形）。
 *
 * ## 「不进心云」在这件里的体现
 * 本件**只** import `node:fs`／`node:path` 与 core 的纯函数件：**不 import** `core/memory/**`、
 * `core/subconscious/**`、`core/refresh.ts`、任何摘要／桩／检索件；写盘只写**这一个**文件。
 */
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { submit, type StoreSpec } from '../core/persist/store.js';
import {
  addNote, deleteNote, editNote, emptyCognitionSide, readNotes, setNotePinned,
  type CognitionSideState, type CognitionViolation, type NoteWriteResult,
} from '../core/cognition/work-notes.js';

/**
 * 缺省落点（相对**工作区根**；产品 `/turn` 的 cwd 即工作区根，与 `app/runtime/**` 其余件同口径）。
 *
 * 为什么**不挤进** `app/runtime/cognition.json`：那一份是「认知层槽位」（`{schema, slots:{self,user,world}}`，
 * 唯一写入门＝`adapters/init-render.ts:confirmOf` 的整份 `writeJsonAtomic`）。把便签塞进同一棵树，
 * 只要初始化侧再写一次 `{schema, slots}` 就会把它们**整批擦掉**（那次写不搬未知键）。
 */
export const COGNITION_SIDE_FILE = 'app/runtime/cognition-side.json';

/** 盘上文件的形状（`version` 只为可辨认；读侧不按版本分支，坏形状即抛）。 */
export interface CognitionSideFile {
  readonly version: string;
  readonly notes: readonly CognitionSideState['notes'][number][];
  /** 〔R69〕超限留痕（撞上限的证据；老文件没有这一格 ⇒ 读成空）。窗口已删，不再产生新的。 */
  readonly violations?: readonly CognitionViolation[];
}

/** 缺省落点（可被调用方覆盖；`root` 缺省＝cwd）。 */
export function cognitionSideFile(root = '.'): string {
  return path.join(root, COGNITION_SIDE_FILE);
}

/** 读文件：不在 ⇒ 空态；坏 ⇒ 抛并点名（含路径与原文原因）。老文件里的 `work` 一律忽略。 */
export function readSideFile(file: string): CognitionSideState {
  if (!existsSync(file)) return emptyCognitionSide();
  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/u, ''));
  } catch (error) {
    throw new Error(`[cognition-side] 读不到／解析不了 ${file}：${error instanceof Error ? error.message : String(error)}（不静默当空库）`);
  }
  const box = raw as { notes?: unknown; violations?: unknown };
  if (typeof box !== 'object' || box === null || !Array.isArray(box.notes)) {
    throw new Error(`[cognition-side] ${file} 形状不对：应为 {version, notes:[…], violations?:[…]}（读到 ${JSON.stringify(raw).slice(0, 200)}）`);
  }
  if (box.violations !== undefined && !Array.isArray(box.violations)) {
    throw new Error(`[cognition-side] ${file} 的 violations 不是数组（读到 ${JSON.stringify(box.violations).slice(0, 200)}）`);
  }
  // `notes` 的形状校验由 core 纯函数在每次读用（`readNotes`／写入前的 `requireState`）时逐项挡。
  const violations = Array.isArray(box.violations) ? Object.freeze([...box.violations] as CognitionViolation[]) : undefined;
  return Object.freeze({
    notes: Object.freeze([...box.notes]),
    ...(violations === undefined ? {} : { violations }),
  }) as CognitionSideState;
}

/** 原子写（临时文件＋rename；目录不存在 ⇒ 建）。临时名用模块内计数器（不取 pid／随机数 ⇒ 可复现）。 */
let tempCounter = 0;
export function writeSideFile(file: string, state: CognitionSideState): void {
  const dir = path.dirname(file);
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  const payload: CognitionSideFile = {
    version: 'cognition-side/v3',
    notes: state.notes,
    ...(state.violations === undefined ? {} : { violations: state.violations }),
  };
  tempCounter += 1;
  const temp = `${file}.tmp-${String(tempCounter)}`;
  writeFileSync(temp, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
  renameSync(temp, file);
}

/* ───────────────────────── 她写：便签（不过期） ───────────────────────── */

/**
 * 便签文件的 store 登记（`core/persist/store.ts`）。
 *
 * - 写者**只有** `model:character`：便签是「她自己的主观认知」，不是系统数据、更不是记忆
 *   （所有者口径：主模型能改自己的主观认知/日记/便签，改不了记忆）；
 * - 条目可寻址（`note.id`）、结构固定（`note.ts:Note` 那五格）；
 * - 顶层还有 `version`／`violations` ⇒ 用 `shape` 原样保住，不丢外来键。
 */
function noteStore(file: string): StoreSpec {
  return {
    file,
    schema: 'cognition-side/v3',
    key: 'notes',
    writers: ['model:character'],
    idOf: (entry) => (typeof entry['id'] === 'string' ? entry['id'] : ''),
    validate: (entry) => {
      if (typeof entry['id'] !== 'string' || entry['id'] === '') return 'id 必须非空字符串';
      if (typeof entry['text'] !== 'string' || entry['text'].trim() === '') return 'text 必须非空';
      if (typeof entry['at'] !== 'number' || !Number.isFinite(entry['at'])) return 'at 必须是有限数';
      if (typeof entry['pinned'] !== 'boolean') return 'pinned 必须是布尔';
      return null;
    },
    shape: (entries, before) => ({
      version: 'cognition-side/v3',
      notes: entries,
      ...(before['violations'] === undefined ? {} : { violations: before['violations'] }),
    }),
  };
}

/** **贴一张便签**（满了 ⇒ `{ok:false, reason}`，**不写盘**）。 */
export function writeNote(
  file: string,
  input: { readonly text: string; readonly about?: string; readonly pinned?: boolean; readonly id?: string },
  now: number,
): NoteWriteResult {
  const state = readSideFile(file);
  const result = addNote(state, input, now);
  if (!result.ok) return result;
  const beforeIds = new Set(state.notes.map((note) => note.id));
  const added = result.state.notes.find((note) => !beforeIds.has(note.id));
  if (added === undefined) return { ok: false, reason: '便签没有产出新条目（内部状态不一致）' };
  /* 落盘走唯一入口：写者＝她（model:character）、时刻＝调用方给的 now、动作＝append */
  const write = submit(noteStore(file), { writer: 'model:character', at: now, action: 'append', entry: added as unknown as Record<string, unknown> });
  if (!write.ok) return { ok: false, reason: write.reason ?? '写盘被拒' };
  return result;
}

/** **改便签**（正文／关于／置顶；拒 ⇒ 不写盘）。 */
export function editNoteFile(file: string, id: string, patch: { readonly text?: string; readonly about?: string; readonly pinned?: boolean }, now: number): NoteWriteResult {
  const state = readSideFile(file);
  const result = editNote(state, id, patch, now);
  if (!result.ok) return result;
  const changed = result.state.notes.find((note) => note.id === id);
  if (changed === undefined) return { ok: false, reason: `改完找不到便签 ${id}（内部状态不一致）` };
  const write = submit(noteStore(file), { writer: 'model:character', at: now, action: 'patch', entryId: id, entry: changed as unknown as Record<string, unknown> });
  if (!write.ok) return { ok: false, reason: write.reason ?? '写盘被拒' };
  return result;
}

/** **删便签**。 */
export function deleteNoteFile(file: string, id: string): { readonly id: string; readonly count: number } {
  const state = readSideFile(file);
  const target = state.notes.find((note) => note.id === id);
  /* 删除也要有时间：用**条目自己的 at**（条目的时刻，不是新读一次钟） */
  const at = target === undefined ? 1 : target.at;
  const next = deleteNote(state, id);
  const write = submit(noteStore(file), { writer: 'model:character', at, action: 'delete', entryId: id });
  if (!write.ok) throw new Error(`[cognition-side] 删便签被拒：${write.reason ?? '未知原因'}`);
  return { id, count: next.state.notes.length };
}

/** **置顶／取消置顶**。 */
export function pinNoteFile(file: string, id: string, pinned: boolean): { readonly id: string; readonly pinned: boolean } {
  const state = readSideFile(file);
  const target = state.notes.find((note) => note.id === id);
  const at = target === undefined ? 1 : target.at;
  setNotePinned(state, id, pinned);
  const write = submit(noteStore(file), { writer: 'model:character', at, action: 'patch', entryId: id, entry: { pinned } });
  if (!write.ok) throw new Error(`[cognition-side] 改置顶被拒：${write.reason ?? '未知原因'}`);
  return { id, pinned };
}

/** **读便签**。 */
export function readNoteList(file: string): ReturnType<typeof readNotes> {
  return readNotes(readSideFile(file));
}
