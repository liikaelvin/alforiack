/**
 * core/cognition/work-notes.ts —— 认知层的**便签**（纯函数、零 I/O）
 *
 * ## 〔DECISIONS #81〕工作块已整体摘出
 * 原来本件管两块：**工作记忆窗口**＋**便签**。工作块摘出后（worker 整体删除），
 * 工作记忆窗口随之取消 —— 窗口、`WorkStep`／`WorkWindow`、窗口→「自我行为事件」那一路全部删除。
 * 这里现在只剩**便签**，以及「查认知层」的返回形状（`team/spec-her-tools.md` §二／§六）。
 *
 * ## 硬约束：便签**不进心云**
 * 本件对 `core/memory/**`／`core/subconscious/**`／`node:fs` 的 import 数为 **0** ——
 * 便签没有任何入口能流进心云（不进桩、不进摘要、不参与检索）。
 *
 * ## 纪律
 * - **纯函数**：一律返新对象、`Object.freeze`，入参一个字节都不改；不读盘、不写盘、不取时钟（`now` 由调用方给）。
 * - **超限可见**：第 21 张贴不进 ⇒ `{ok:false, reason}`，**不静默丢她的话**。
 * - **缺依据不顶数**：正文空／超 200 字／id 重复 ⇒ 拒或抛，都带原因。
 */

/* ───────────────────────── 常量（全部出自规格，本件不自选） ───────────────────────── */

/** 便签上限：**20 张**（`spec-her-tools.md:108`「不过期；上限 20」）。 */
export const NOTE_MAX = 20;
/** 便签单条字数上限：**200**（同件 `:93`「text: "≤200 字"」）。 */
export const NOTE_MAX_CHARS = 200;

/* ───────────────────────── 形状 ───────────────────────── */

/** 一张便签（规格 §六的形状）。 */
export interface Note {
  readonly id: string;
  readonly at: number;
  readonly text: string;
  /** 关于谁／哪件事（可空串）。 */
  readonly about: string;
  readonly pinned: boolean;
}

/**
 * 〔R69〕一条**超限记录**：上限撞上了就留痕（不静默丢）。
 *
 * 窗口已删（DECISIONS #81）⇒ 这两类**不再产生新的**；类型与字段保留，只为读得懂老状态文件。
 */
export interface CognitionViolation {
  readonly at: number;
  readonly taskId: string;
  readonly kind: 'step-over-limit' | 'window-over-limit';
  readonly detail: string;
}

/** 认知层这一块的状态（**与 `CognitionState`（陈述／交集／槽位）并列，不是同一份**）。 */
export interface CognitionSideState {
  readonly notes: readonly Note[];
  /** 〔R69〕超限留痕（可选：老状态没有这一格；空 ⇒ 上限一次没撞过）。 */
  readonly violations?: readonly CognitionViolation[];
}

/** 空态。 */
export function emptyCognitionSide(): CognitionSideState {
  return Object.freeze({ notes: Object.freeze([]), violations: Object.freeze([]) });
}

/** 读超限留痕（老状态没有这一格 ⇒ 空数组；不把「没有」当「有」）。 */
export function violationsOf(state: CognitionSideState): readonly CognitionViolation[] {
  return requireState(state).violations ?? Object.freeze([]);
}

/** 统一抛法（同仓风格：前缀标模块，不兜底）。 */
function fail(message: string): never {
  throw new Error(`[cognition:work-notes] ${message}`);
}

const isFiniteNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
const frozenNotes = (notes: readonly Note[]): readonly Note[] => Object.freeze(notes.map((note) => Object.freeze({ ...note })));
const withState = (
  notes: readonly Note[],
  violations: readonly CognitionViolation[] = [],
): CognitionSideState =>
  Object.freeze({
    notes: frozenNotes(notes),
    ...(violations.length === 0 ? {} : { violations: Object.freeze(violations.map((item) => Object.freeze({ ...item }))) }),
  });

/** 形状校验：`notes` 不是数组 ⇒ 抛（不把坏状态当空库）。老状态里多出来的 `work` 一律忽略。 */
function requireState(state: unknown): CognitionSideState {
  if (typeof state !== 'object' || state === null) fail(`认知层副状态不是对象：${JSON.stringify(state)}`);
  const record = state as Record<string, unknown>;
  if (!Array.isArray(record['notes'])) fail('认知层副状态缺 notes 数组（便签）');
  return state as CognitionSideState;
}

/* ───────────────────────── 便签（她写、不过期、上限 20） ───────────────────────── */

/** 一张便签的写入结果：满了／字太多 ⇒ `{ok:false, reason}`（**可见拒绝**，不静默丢）。 */
export type NoteWriteResult =
  | { readonly ok: true; readonly state: CognitionSideState; readonly id: string }
  | { readonly ok: false; readonly reason: string };

/** 便签 id 由调用方给（`now` 之外不取时钟、不取随机数 ⇒ 可复现；缺省用「note-<序号>-<at>」）。 */
export type NoteIdFactory = (input: { readonly text: string; readonly at: number; readonly count: number }) => string;

const defaultNoteId: NoteIdFactory = ({ at, count }) => `note-${String(count + 1)}-${String(at)}`;

/**
 * **贴一张便签**（她自由）：`text ≤200 字`；满了 20 张 ⇒ `{ok:false, reason:'满了'}`。
 *
 * 纪律：**不过期**（没有 `expiresAt`，不淡出）；**不进心云**（本件没有到记忆侧的任何写入口）。
 * 置顶的便签不影响上限判定（上限是张数，不是非置顶张数）。
 */
export function addNote(
  state: CognitionSideState,
  input: { readonly text: string; readonly about?: string; readonly pinned?: boolean; readonly id?: string },
  now: number,
  idOf: NoteIdFactory = defaultNoteId,
): NoteWriteResult {
  const side = requireState(state);
  if (!isFiniteNumber(now)) fail(`addNote 的 now 须为有限数：${JSON.stringify(now)}`);
  const text = input.text;
  if (typeof text !== 'string' || text.trim() === '') return { ok: false, reason: '便签正文为空：空便签贴不上（不是「没写」就是「写坏了」）' };
  if ([...text].length > NOTE_MAX_CHARS) {
    return { ok: false, reason: `便签正文 ${String([...text].length)} 字，超过上限 ${String(NOTE_MAX_CHARS)} 字` };
  }
  if (side.notes.length >= NOTE_MAX) {
    return { ok: false, reason: `便签满了（已有 ${String(side.notes.length)} 张，上限 ${String(NOTE_MAX)}）：这张贴不进 —— 清哪张她决定（世界只提醒一句「便签有点多了」）` };
  }
  // 〔R69 修〕默认 id 必须**在删过之后也唯一**：`count` 从现有张数起递增，直到不撞（显式给 id 撞了仍抛——
  // 那是调用方给错了，不能替他改）。改前只试一次：删掉一张后再贴，`note-<count+1>-<at>` 会与剩下的那张重名 ⇒ 500。
  let id = input.id ?? idOf({ text, at: now, count: side.notes.length });
  if (input.id === undefined) {
    for (let bump = 1; side.notes.some((note) => note.id === id) && bump <= NOTE_MAX; bump += 1) {
      id = idOf({ text, at: now, count: side.notes.length + bump });
    }
  }
  if (side.notes.some((note) => note.id === id)) fail(`便签 id「${id}」已存在（id 重复会让她改错一张）`);
  const note: Note = Object.freeze({ id, at: now, text, about: input.about ?? '', pinned: input.pinned === true });
  return { ok: true, state: withState([...side.notes, note], side.violations ?? []), id };
}

/** **改**一张便签（正文／关于／置顶）：不存在 ⇒ 抛；正文越界 ⇒ `{ok:false, reason}`。 */
export function editNote(
  state: CognitionSideState,
  id: string,
  patch: { readonly text?: string; readonly about?: string; readonly pinned?: boolean },
  now: number,
): NoteWriteResult {
  const side = requireState(state);
  if (!isFiniteNumber(now)) fail(`editNote 的 now 须为有限数：${JSON.stringify(now)}`);
  const index = side.notes.findIndex((note) => note.id === id);
  if (index < 0) fail(`editNote 找不到便签「${id}」（不静默新增：改就是改，贴就是贴）`);
  const prev = side.notes[index] as Note;
  const text = patch.text ?? prev.text;
  if (text.trim() === '') return { ok: false, reason: '便签正文为空：改不成空便签（要清就删）' };
  if ([...text].length > NOTE_MAX_CHARS) {
    return { ok: false, reason: `便签正文 ${String([...text].length)} 字，超过上限 ${String(NOTE_MAX_CHARS)} 字` };
  }
  const notes = [...side.notes];
  notes[index] = Object.freeze({ id, at: prev.at, text, about: patch.about ?? prev.about, pinned: patch.pinned ?? prev.pinned });
  return { ok: true, state: withState(notes, side.violations ?? []), id };
}

/** **删**一张便签（她自由）。不存在 ⇒ 抛（不静默当已删）。 */
export function deleteNote(state: CognitionSideState, id: string): { readonly state: CognitionSideState; readonly id: string } {
  const side = requireState(state);
  const kept = side.notes.filter((note) => note.id !== id);
  if (kept.length === side.notes.length) fail(`deleteNote 找不到便签「${id}」`);
  return { state: withState(kept, side.violations ?? []), id };
}

/** **置顶／取消置顶**（世界不替她决定；这里只切一个布尔）。 */
export function setNotePinned(state: CognitionSideState, id: string, pinned: boolean): CognitionSideState {
  const side = requireState(state);
  if (!side.notes.some((note) => note.id === id)) fail(`setNotePinned 找不到便签「${id}」`);
  return withState(side.notes.map((note) => (note.id === id ? Object.freeze({ ...note, pinned }) : note)), side.violations ?? []);
}

/**
 * **读便签**（她只读／也读自己的）：`{id, at, text, pinned}`（规格返回形状；`about` 留在状态里不进这一格）。
 *
 * 〔R69〕**排序＝置顶在前**：置顶组按原序在前，其余按原序在后；同一组内不改次序（稳定）。
 * **只改读出顺序，不改状态里存的那一份**（文件写回仍按她贴的先后）。
 */
export function readNotes(state: CognitionSideState): readonly {
  readonly id: string; readonly at: number; readonly text: string; readonly pinned: boolean;
}[] {
  const side = requireState(state);
  const view = (note: Note): { readonly id: string; readonly at: number; readonly text: string; readonly pinned: boolean } =>
    Object.freeze({ id: note.id, at: note.at, text: note.text, pinned: note.pinned });
  const pinned = side.notes.filter((note) => note.pinned);
  const rest = side.notes.filter((note) => !note.pinned);
  return Object.freeze([...pinned, ...rest].map(view));
}

/** **世界的一句提醒**（不是规则、不替她做决定）：便签满 20 张 ⇒ 一句；否则 `null`。 */
export function worldNudgeOf(state: CognitionSideState): string | null {
  const side = requireState(state);
  return side.notes.length >= NOTE_MAX
    ? `便签有点多了（${String(side.notes.length)} 张／上限 ${String(NOTE_MAX)}）：清不清我自己选择，世界只提醒一句`
    : null;
}

/* ───────────────────────── 「查认知层」的返回（spec-her-tools §二 的形状） ───────────────────────── */

/** 「查认知层」返回的那些块（**没有**心云内容：本件结构上拿不到记忆）。 */
export interface CognitionReadView {
  readonly self: string | null;
  readonly aboutHim: string | null;
  readonly notes: ReturnType<typeof readNotes>;
  readonly worldNudge?: string;
}

/**
 * 组「查认知层」的返回：
 * `self`／`aboutHim` **由调用方给**（本件不认识「哪条陈述是自我」——那属 `statements` 的读侧，不在这里发明），
 * `notes` 现场从状态读；`worldNudge` 只在便签满时出现（世界提醒另列，不混进她的话）。
 */
export function cognitionReadView(
  state: CognitionSideState,
  _now: number,
  parts: { readonly self?: string | null; readonly aboutHim?: string | null } = {},
): CognitionReadView {
  const nudge = worldNudgeOf(state);
  return Object.freeze({
    self: parts.self ?? null,
    aboutHim: parts.aboutHim ?? null,
    notes: readNotes(state),
    ...(nudge === null ? {} : { worldNudge: nudge }),
  });
}
