/**
 * adapters/init-render.ts —— **建档案页 · 长文渲染 → 条目草案 → 确认落库**（R37 ②③）
 *
 * ## 三段
 * | 段 | 入参 | 做什么 | 不做什么 |
 * |---|---|---|---|
 * | `renderOf` | `{freeText, profile, deadlineEpochSeconds}` | **调一次**模型（提示词要求只输出 JSONL）→ 解析成条目草案 | **不落库**；解析失败 ⇒ `RenderParseError`（路由回 400 ＋ **原文**） |
 * | `confirmOf` | `{items:[…]}`（可删减） | **一条一条**写：`memory` ⇒ 心云记忆库的既有合并写口；`cognition` ⇒ 认知层的既有写入门 `writeCognitionUnique` | 不做语义改写、不编条目、不批量吞错 |
 * | `readStateOf` | — | 两边各**再查回**一次（证明真落进去了；也给页面在确认后转正式条目用） | 只读 |
 *
 * ## 落点（都复用既有的写口，不新造写入纪律）
 * - **memory**：`adapters/memory-store.ts:writeMemoryEntries`（按 `id` 合并写、幂等、外来字段不抹）——
 *   与初始化那条 `core/init/init-product-memory.ts` 走的是**同一个函数**；落点＝产品读口
 *   `app/runtime/memory.json`（`turn-assembly.ts:RUNTIME_MEMORY_FILE`）。
 *   **append-only**：本件从不删、不改旧条目；同一批 `id` 再提一次 ⇒ 只 merged／skipped，字节不变（同 sha）。
 *   身份键 `id`＝`mem-r37-<kind|text|about 的 sha256 前 12 位>` ⇒ 同一段自由描述重渲染出同一条 ⇒ 重跑不增条目。
 * - **cognition**：`core/cognition/index.ts:writeCognitionUnique`（认知层**唯一**的独有部分写入门；`objective` 档与
 *   交集条目一律拒）。**槽位**＝条目的 `about`（`self`＝自我认知／`user`＝对他的评价／`world`＝对外部世界的看法），
 *   落 `app/runtime/cognition.json`（`cognition-store/v1`，两个键 `schema`／`slots`；认知层此前**无持久化**
 *   ——`core/cognition/index.ts` 头上写着「状态由调用方持有」⇒ 本件就是那个调用方的落盘点）。
 *
 * ## 为什么 memory 不走 tidy 库（心云的摘要／桩那一层）
 * 那条链的身份键是 `tidyEntryIdentityOf(段号, 句序号)`——**位置**派生的键，需要「原文入库 → 意群切分」的段／句编号；
 * 长文渲染出的条目是模型给的**文字**、没有段句坐标（编一套坐标＝自造身份键）。⇒ 走记忆库那条既有的**按 id 合并写**：
 * 身份键由内容 sha 派生（同内容同 id ⇒ 幂等），「重跑同 sha」在文件字节上可核（两次写后 sha256 相同）。
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { writeJsonAtomic } from '../core/cache/atomic.js';
import { writeCognitionUnique, type CognitionState } from '../core/cognition/index.js';
import type { CognitionStatement } from '../types/cognition.js';
import type { Llm } from '../ports/llm.js';
import type { ClockSource } from '../ports/clock.js';
import { RUNTIME_MEMORY_FILE } from './turn-assembly.js';
import { readMemoryLibrary, writeMemoryEntries } from './memory-store.js';
import { writeDocument } from '../core/persist/store.js';
import type { MemorySeedEntry } from '../core/init/memory-seed.js';
import { PROFILE_AXIS_IDS } from './init-profile.js';

/* ───────────────────────── 常量（路径／上限都点名出处，不写死数值） ───────────────────────── */

/** 认知层落点（认知层此前无持久化 ⇒ 本单新建的状态文件；schema 见下）。 */
export const COGNITION_STORE_FILE = 'app/runtime/cognition.json';
export const COGNITION_STORE_SCHEMA = 'cognition-store/v1';
/** 条目 `text` 的上限（**逐字取简报**：「≤80字」）。超了**截断并标记**（`truncated:true`），不静默。 */
export const RENDER_TEXT_MAX_CHARS = 80;
/** 提示词版本串（改动提示词就改它；读数里带出来）。 */
export const RENDER_PROMPT_VERSION = 'r37-render/v3';

/** 提示词正文（要求**只输出 JSONL**；分类口径与字段名逐字取简报）。 */
export const RENDER_SYSTEM_PROMPT = [
  '你把用户写的一段自由描述整理成「认知条目／记忆条目」草案。',
  '',
  '**只输出 JSONL**：一行一个 JSON 对象，不要代码块围栏、不要解释、不要序号、不要空行。',
  '每行恰好这四样（顺序不限）：',
  '{"kind":"memory"|"cognition","text":"≤80字","why":"归到这里的理由","about":"user"|"self"|"world"}',
  '',
  '分类口径（照这个分，不要另立标准）：',
  '- kind=memory：**经历／发生过的事**（去过哪、发生过什么、当时怎么样；含具体时间／地点／一次动作的都算这类）。',
  '- kind=cognition：**喜好与看法**（喜欢／讨厌什么）、**对用户的印象**（角色怎么看用户）——是「一直如此」的判断，不是一次发生的事。',
  '- **性子／习惯的怕与不怕**（怕被打断、不爱说话、慢热、讨厌被拍肩膀）也是「一直如此」⇒ cognition；'
    + '只有「某一次被打断／那一天发生的事」才是 memory。',
  '- 判断法（逐条自问）：这条能补上「每次／一直」⇒ cognition；能补上「有一次／那天」⇒ memory。',
  '- 一条里既有「发生过的事」又有「看法」⇒ 拆成两条：事件那条 memory、看法那条 cognition。',
  '- about：看这句的**主语**——主语是他（他做了什么／说了什么／用户怎么对角色）⇒ user，哪怕TA也在场；'
    + '主语是角色（角色的经历、喜好、性子）⇒ self；外部世界 ⇒ world。',
  '  （举例：原文写「他借书时我写错他的姓，他没说什么」⇒ 主语是他／讲的是他的反应 ⇒ about=user；'
    + '写「她不爱吃甜的」⇒ 主语是角色 ⇒ about=self。）',
  '- why：一句话说清「为什么归到这里」，引用原文里的词，不要空话。',
  '',
  '**只认原文里有的**：原文没写的事、没写的人、没写的时间，一律不要编、不要补、不要合并成新事实。',
  '一句原文可以拆成多条；一条只讲一件事。text 用第三人称陈述，不超过 80 个汉字。',
  '',
  '形状示例（只示范口径与字段，**不要照抄内容**）：',
  '原文「他昨天带我去看了海。我不喜欢人多的地方，但那天海边没什么人」⇒ 三行：',
  '{"kind":"memory","text":"他昨天带她去看海","why":"经历：昨天发生过的事","about":"user"}',
  '{"kind":"cognition","text":"她不喜欢人多的地方","why":"喜好：原文说TA不喜欢人多的场合","about":"self"}',
  '{"kind":"cognition","text":"她觉得那天海边清静，挺好","why":"看法：原文说那天海边没什么人","about":"self"}',
].join('\n');

/* ───────────────────────── 形状 ───────────────────────── */

/** 一条草案（`id` 由内容派生 ⇒ 幂等）。 */
export interface RenderItem {
  readonly id: string;
  readonly kind: 'memory' | 'cognition';
  readonly text: string;
  readonly why: string;
  readonly about: 'user' | 'self' | 'world';
  /** `text` 原样超 80 字 ⇒ 截断并置 `true`（不静默）。 */
  readonly truncated?: boolean;
}

/** `POST /init/render` 的响应体。 */
export interface RenderResponse {
  readonly ok: true;
  readonly note: string;
  readonly items: readonly RenderItem[];
  readonly raw: string;
  readonly elapsedMs: number;
  readonly model: { readonly source: string; readonly promptVersion: string; readonly calls: number };
  readonly notes: readonly string[];
}

/** 解析失败：**原文一起带走**（路由据此回 400 ＋ `raw`）。 */
export class RenderParseError extends Error {
  readonly code = 'render-parse-failed';
  constructor(message: string, readonly raw: string) {
    super(message);
    this.name = 'RenderParseError';
  }
}
/** 坏请求（空长文／缺 deadline／条目形状不对）⇒ 400。 */
export class RenderBadRequest extends Error {
  readonly code = 'render-bad-request';
  constructor(message: string) {
    super(message);
    this.name = 'RenderBadRequest';
  }
}

const sha12 = (text: string): string => createHash('sha256').update(text, 'utf8').digest('hex').slice(0, 12);
/** 条目身份键：`kind|about|text` 的 sha256 前 12 位（同一内容 ⇒ 同一 id ⇒ 重跑幂等）。 */
export function itemIdOf(kind: string, about: string, text: string): string {
  return `${kind === 'memory' ? 'mem' : 'cog'}-r37-${sha12(`${kind}|${about}|${text}`)}`;
}

const charCount = (text: string): number => Array.from(text).length;
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

/* ───────────────────────── ② 渲染（一次模型调用） ───────────────────────── */

/**
 * 把模型回复解析成条目（**严格**：一行一个 JSON；任何一行不成形 ⇒ `RenderParseError`，带原文）。
 * 不修剪、不补字段、不猜：`kind`／`text`／`why`／`about` 少一样或取值不在枚举内 ⇒ 抛。
 */
export function parseRenderReply(raw: string): { readonly items: readonly RenderItem[]; readonly notes: readonly string[] } {
  if (typeof raw !== 'string' || raw.trim() === '') throw new RenderParseError('模型回复是空的（要 JSONL，一行一条）', typeof raw === 'string' ? raw : String(raw));
  const lines = raw.split(/\r?\n/u).map((line) => line.trim()).filter((line) => line !== '');
  if (lines.length === 0) throw new RenderParseError('模型回复只有空行（要 JSONL）', raw);
  const items: RenderItem[] = [];
  const notes: string[] = [];
  for (const [index, line] of lines.entries()) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(line);
    } catch (error) {
      throw new RenderParseError(`第 ${String(index + 1)} 行不是合法 JSON（${error instanceof Error ? error.message : String(error)}）：本接口只认 JSONL`, raw);
    }
    if (!isRecord(parsed)) throw new RenderParseError(`第 ${String(index + 1)} 行不是 JSON 对象：${line}`, raw);
    const kind = parsed['kind'];
    const text = parsed['text'];
    const why = parsed['why'];
    const about = parsed['about'];
    if (kind !== 'memory' && kind !== 'cognition') throw new RenderParseError(`第 ${String(index + 1)} 行的 kind 不是 memory／cognition（读到 ${JSON.stringify(kind)}）`, raw);
    if (typeof text !== 'string' || text.trim() === '') throw new RenderParseError(`第 ${String(index + 1)} 行缺非空 text`, raw);
    if (typeof why !== 'string' || why.trim() === '') throw new RenderParseError(`第 ${String(index + 1)} 行缺非空 why（归到这里的理由不许空）`, raw);
    if (about !== 'user' && about !== 'self' && about !== 'world') throw new RenderParseError(`第 ${String(index + 1)} 行的 about 不是 user／self／world（读到 ${JSON.stringify(about)}）`, raw);
    const trimmed = text.trim();
    const over = charCount(trimmed) > RENDER_TEXT_MAX_CHARS;
    const kept = over ? Array.from(trimmed).slice(0, RENDER_TEXT_MAX_CHARS).join('') : trimmed;
    if (over) notes.push(`第 ${String(index + 1)} 行 text 超 ${String(RENDER_TEXT_MAX_CHARS)} 字（${String(charCount(trimmed))} 字）⇒ 截断到 ${String(RENDER_TEXT_MAX_CHARS)} 字并标 truncated（原文见 raw）`);
    items.push({
      id: itemIdOf(kind, about, kept),
      kind,
      text: kept,
      why: why.trim(),
      about,
      ...(over ? { truncated: true } : {}),
    });
  }
  const dup = items.map((item) => item.id).filter((id, index, all) => all.indexOf(id) !== index);
  if (dup.length > 0) notes.push(`同一条内容出现多次（同 id）：${[...new Set(dup)].join('／')} —— 保留全部，确认写入时按 id 幂等合并`);
  return { items, notes };
}

/** `POST /init/render` 的读法：**恰好一次**模型调用；空长文／缺截止时刻前就拒，不进模型。 */
export async function renderOf(input: {
  readonly llm: Llm;
  readonly clock: ClockSource;
  readonly body: unknown;
}): Promise<RenderResponse> {
  if (!isRecord(input.body)) throw new RenderBadRequest(`body 须为对象：${JSON.stringify(input.body)}`);
  const freeText = input.body['freeText'];
  if (typeof freeText !== 'string' || freeText.trim() === '') throw new RenderBadRequest('body.freeText 须为非空字符串（空长文不渲染：一次模型调用只花在有内容的时候）');
  const deadline = input.body['deadlineEpochSeconds'];
  if (typeof deadline !== 'number' || !Number.isFinite(deadline) || deadline <= 0) {
    throw new RenderBadRequest('body.deadlineEpochSeconds 必填（绝对截止时刻由调用方给；本层不自造预算）');
  }
  const now = input.clock.now().epochSeconds;
  if (deadline <= now) throw new RenderBadRequest(`body.deadlineEpochSeconds=${String(deadline)} 已过期（现在 ${String(now)}）`);
  const profile = input.body['profile'];
  const startedAt = Date.now();
  const raw = await input.llm.complete({
    system: RENDER_SYSTEM_PROMPT,
    messages: [{ role: 'user', content: renderUserContent(freeText, profile) }],
    deadline: { __kind: 'timestamp', epochSeconds: deadline },
  });
  const elapsedMs = Date.now() - startedAt;
  const parsed = parseRenderReply(raw);
  return {
    ok: true,
    note: 'R37 ②：一次模型调用 → 条目草案（**不落库**；确认写入走 POST /init/render/confirm）',
    items: parsed.items,
    raw,
    elapsedMs,
    model: { source: 'DSH 模型配置（cli/product-model.ts:createProductModel → adapters/model/dsh-config.ts）', promptVersion: RENDER_PROMPT_VERSION, calls: 1 },
    notes: parsed.notes,
  };
}

/** 用户消息：自由描述原文 ＋（可选）档案摘要（只递字段，不改写）。 */
export function renderUserContent(freeText: string, profile: unknown): string {
  const summary = isRecord(profile) ? summarizeProfile(profile) : '(未给档案)';
  return `【档案摘要】\n${summary}\n\n【自由描述原文】\n${freeText}`;
}
/** 档案摘要：只挑身份与 13 轴（**不重算任何数值**；轴清单读产品件，不手抄；没给就写「未给」）。 */
function summarizeProfile(profile: Record<string, unknown>): string {
  const pick = (key: string): string => (typeof profile[key] === 'string' ? profile[key] as string : '(未给)');
  const axes = isRecord(profile['axes']) ? profile['axes'] : {};
  const axisText = PROFILE_AXIS_IDS
    .map((code) => `${code}=${typeof axes[code] === 'number' ? String(axes[code]) : '?'}`)
    .join(' ');
  return `名字：${pick('name')}｜性别：${pick('sex')}｜种族：${pick('race')}｜${String(PROFILE_AXIS_IDS.length)} 轴：${axisText}`;
}

/* ───────────────────────── ③ 确认落库 ───────────────────────── */

/** `POST /init/render/confirm` 的入参条目（**可删减**：只写调用方给的那几条）。 */
export interface ConfirmItem {
  readonly id?: string;
  readonly kind: 'memory' | 'cognition';
  readonly text: string;
  readonly why?: string;
  readonly about: 'user' | 'self' | 'world';
}

export interface ConfirmResponse {
  readonly ok: true;
  readonly note: string;
  readonly written: readonly { readonly kind: string; readonly id: string; readonly where: Record<string, unknown> }[];
  readonly skipped: readonly { readonly itemId: string; readonly code: string; readonly reason: string }[];
  readonly stores: { readonly memory: string; readonly cognition: string };
}

/** 认知层文件形状：`{schema, slots:{self:[…], user:[…], world:[…]}}`，条目就是冻结形状 `CognitionStatement`。 */
interface CognitionFile extends Record<string, unknown> {
  readonly schema: string;
  readonly slots: Readonly<Record<string, readonly CognitionStatement[]>>;
}

export function emptyCognitionFile(): CognitionFile {
  return { schema: COGNITION_STORE_SCHEMA, slots: { self: [], user: [], world: [] } };
}
/** 读认知层状态（缺文件 ⇒ 空；坏文件 ⇒ 抛，**不静默清空**）。 */
export function readCognitionFile(path: string): CognitionFile {
  if (!existsSync(path)) return emptyCognitionFile();
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(path, 'utf8').replace(/^\uFEFF/u, ''));
  } catch (error) {
    throw new Error(`[init-render] 认知层文件 JSON 坏（${path}）：${error instanceof Error ? error.message : String(error)}`);
  }
  if (!isRecord(parsed)) throw new Error(`[init-render] 认知层文件不是对象（${path}）`);
  if (parsed['schema'] !== COGNITION_STORE_SCHEMA) throw new Error(`[init-render] 认知层文件 schema 不是 ${COGNITION_STORE_SCHEMA}（${path}）：${String(parsed['schema'])}`);
  const slots = parsed['slots'];
  if (!isRecord(slots)) throw new Error(`[init-render] 认知层文件缺 slots（${path}）`);
  const out: Record<string, readonly CognitionStatement[]> = {};
  for (const [slot, rows] of Object.entries(slots)) {
    if (!Array.isArray(rows)) throw new Error(`[init-render] 认知层 slots.${slot} 不是数组（${path}）`);
    for (const [index, row] of rows.entries()) {
      if (!isRecord(row) || typeof row['id'] !== 'string' || typeof row['text'] !== 'string') throw new Error(`[init-render] 认知层 slots.${slot}[${String(index)}] 形状不对（${path}）`);
    }
    out[slot] = rows as readonly CognitionStatement[];
  }
  return { schema: COGNITION_STORE_SCHEMA, slots: out };
}
/** 认知层一个槽位的 `CognitionState`（认知层是纯函数：状态由调用方持有 ⇒ 这里就是那个持有者）。 */
export function cognitionStateOf(file: CognitionFile, slot: string): CognitionState {
  return { statements: file.slots[slot] ?? [], selections: [], current: {} };
}

/** 逐条校验：一条非法 ⇒ 记进 `skipped`（**不拖累其它条**），与「写失败」用 code 区分。 */
function readConfirmItems(body: unknown): { readonly valid: readonly ConfirmItem[]; readonly skipped: ConfirmResponse['skipped'] } {
  if (!isRecord(body) || !Array.isArray(body['items'])) throw new RenderBadRequest(`body.items 须为数组：${JSON.stringify(body)}`);
  const valid: ConfirmItem[] = [];
  const skipped: { itemId: string; code: string; reason: string }[] = [];
  for (const [index, raw] of (body['items'] as readonly unknown[]).entries()) {
    const itemId = isRecord(raw) && typeof raw['id'] === 'string' && raw['id'] !== '' ? raw['id'] : `items[${String(index)}]`;
    if (!isRecord(raw)) { skipped.push({ itemId, code: 'invalid-item', reason: `第 ${String(index + 1)} 条不是对象` }); continue; }
    const kind = raw['kind'];
    const text = raw['text'];
    const about = raw['about'];
    if (kind !== 'memory' && kind !== 'cognition') { skipped.push({ itemId, code: 'invalid-item', reason: `kind 不是 memory／cognition（读到 ${JSON.stringify(kind)}）` }); continue; }
    if (typeof text !== 'string' || text.trim() === '') { skipped.push({ itemId, code: 'invalid-item', reason: 'text 为空（空条目不许入库）' }); continue; }
    if (about !== 'user' && about !== 'self' && about !== 'world') { skipped.push({ itemId, code: 'invalid-item', reason: `about 不是 user／self／world（读到 ${JSON.stringify(about)}）` }); continue; }
    valid.push({ id: typeof raw['id'] === 'string' && raw['id'] !== '' ? raw['id'] : undefined, kind, text: text.trim(), about, ...(typeof raw['why'] === 'string' ? { why: raw['why'] } : {}) } as ConfirmItem);
  }
  return { valid, skipped };
}

/** 记忆条目（`MemorySeedEntry` 形状）：写不出的字段一律进 `pending` **点名**（不拿默认值顶）。 */
function memoryEntryOf(item: ConfirmItem, id: string): MemorySeedEntry {
  return {
    id,
    text: item.text,
    useCount: 0,
    useEpochSeconds: [],
    memoryType: '情景',
    quote: item.text,
    pending: [
      `createdAtEpochSeconds／lastUsedAtEpochSeconds／useEpochSeconds：写入时刻推不出（原文只给「去哪／发生什么」，没有绝对时刻）⇒ 留 pending，本件不补默认时间`,
      `activation：统一初始激活值未标定（初始化清单.md L392）⇒ 留 pending，不按 0／0.5 顶`,
    ],
  } as unknown as MemorySeedEntry;
}

/**
 * `POST /init/render/confirm`：**一条一条写**，失败的逐条报，重复提交幂等。
 * - `memory` ⇒ `writeMemoryEntries`（按 id 合并；已存在 ⇒ `skipped:already-present`，文件字节不变）；
 * - `cognition` ⇒ `writeCognitionUnique`（认知层唯一写入门）→ 整份 `slots` 原子落盘；
 *   已存在同 id ⇒ `skipped:already-present`（不改写、不新增历史）。
 */
export function confirmOf(input: {
  readonly body: unknown;
  readonly memoryPath?: string;
  readonly cognitionPath?: string;
  /** 确认这一刻（入口那只钟给；不给 ⇒ 取此刻）。 */
  readonly atSeconds?: number;
}): ConfirmResponse {
  const confirmAt = Number.isInteger(input.atSeconds) && (input.atSeconds as number) > 0 ? (input.atSeconds as number) : Math.floor(Date.now() / 1000);
  const memoryPath = input.memoryPath ?? RUNTIME_MEMORY_FILE;
  const cognitionPath = input.cognitionPath ?? COGNITION_STORE_FILE;
  const { valid, skipped: invalid } = readConfirmItems(input.body);
  const skipped: { itemId: string; code: string; reason: string }[] = [...invalid];
  const written: { kind: string; id: string; where: Record<string, unknown> }[] = [];
  const failures: { itemId: string; code: string; reason: string }[] = [];
  let cognitionFile = readCognitionFile(cognitionPath);
  for (const item of valid) {
    const id = item.id ?? itemIdOf(item.kind, item.about, item.text);
    try {
      if (item.kind === 'memory') {
        const library = readMemoryLibrary(memoryPath);
        const exists = library !== null && library.entries.some((entry) => entry.id === id);
        if (exists) { skipped.push({ itemId: id, code: 'already-present', reason: `记忆库里已有 id=${id}（append-only：不覆盖、不改写）` }); continue; }
        const write = writeMemoryEntries(memoryPath, [memoryEntryOf(item, id)], confirmAt);
        written.push({ kind: 'memory', id, where: { store: 'memory-library（心云记忆库）', file: write.path, added: write.added, merged: write.merged, slot: 'memory' } });
        continue;
      }
      const state = cognitionStateOf(cognitionFile, item.about);
      if (state.statements.some((row) => row.id === id)) {
        skipped.push({ itemId: id, code: 'already-present', reason: `认知层槽位 ${item.about} 已有 id=${id}（同内容不重复落）` });
        continue;
      }
      const next = writeCognitionUnique(state, { id, text: item.text, mutability: 'stance', basis: [] });
      cognitionFile = { schema: COGNITION_STORE_SCHEMA, slots: { ...cognitionFile.slots, [item.about]: next.statements } };
      /* 落盘走唯一入口：写者＝系统（建档准备），整份替换 slots，时刻＝入口这只钟 */
      const cognitionWrite = writeDocument({
        file: cognitionPath,
        schema: COGNITION_STORE_SCHEMA,
        writers: ['system'],
        validate: (doc) => (typeof doc['slots'] === 'object' && doc['slots'] !== null ? null : 'slots 必须是对象'),
      }, { writer: 'system', at: confirmAt, action: 'replace', doc: cognitionFile as unknown as Record<string, unknown> });
      if (!cognitionWrite.ok) throw new Error(`[init-render] 认知层落盘被拒绝：${cognitionWrite.reason ?? '未知原因'}`);
      written.push({ kind: 'cognition', id, where: { store: 'cognition-store（认知层）', file: cognitionPath, slot: item.about, mutability: 'stance' } });
    } catch (error) {
      failures.push({ itemId: id, code: 'write-failed', reason: error instanceof Error ? error.message : String(error) });
    }
  }
  return {
    ok: true,
    note: 'R37 ③：确认写入（memory ⇒ 心云记忆库既有合并写；cognition ⇒ 认知层 writeCognitionUnique）；一条一条写、失败逐条报、重复提交幂等',
    written,
    skipped: [...skipped, ...failures],
    stores: { memory: memoryPath, cognition: cognitionPath },
  };
}

/* ───────────────────────── 再查回（只读） ───────────────────────── */

/** `GET /init/render/state`：两边各查回一次（证明真落进去了；页面确认后据此转正式条目）。 */
export function readStateOf(input: { readonly memoryPath?: string; readonly cognitionPath?: string }): Record<string, unknown> {
  const memoryPath = input.memoryPath ?? RUNTIME_MEMORY_FILE;
  const cognitionPath = input.cognitionPath ?? COGNITION_STORE_FILE;
  const library = readMemoryLibrary(memoryPath);
  const cognition = readCognitionFile(cognitionPath);
  const memoryEntries = (library === null ? [] : library.entries).map((entry) => ({ id: entry.id, text: entry.text }));
  return {
    ok: true,
    note: 'R37 ③ 再查回：记忆库与认知层各读一次（只读）',
    memory: { file: memoryPath, exists: library !== null, count: memoryEntries.length, entries: memoryEntries },
    cognition: {
      file: cognitionPath,
      exists: existsSync(cognitionPath),
      slots: Object.fromEntries(Object.entries(cognition.slots).map(([slot, rows]) => [slot, rows.map((row) => ({ id: row.id, text: row.text, mutability: row.mutability }))])),
    },
  };
}
