/**
 * adapters/lexicon-store.ts —— 〔R67〕语言经验表（认知层）的**唯一落盘口**
 *
 * ## 它是什么
 * - `core/cognition-store.ts`：纯函数（`normalize`／`lookup`／`patch`／`validateState`），一行 I/O 都没有；
 * - `core/lexicon-tools.ts`：两件工具（查说法／记说法）的**语义与校验**（纯函数，不落盘）；
 * - **本件**：盘上那一份。三者**同一张表**——本件不新建第二份存储，也不给她的写入单开一个文件。
 *
 * ## 存哪儿（一个文件，表就是它）
 * - 表：`app/runtime/cognition-lexicon.json`（`{schema:'cognition-lexicon/v1', entries:[…]}`）。
 * - 出生自带的那份：`app/data/cognition-seed.json`（`{schema:'cognition-seed/v1', entries:[…]}`，spec §七⑤）。
 *   **它不是第二个存储**：表文件还不存在时，那份 seed 就是表的**初始内容**（读它 ⇒ 得到同一张表）；
 *   第一次「记说法」把「seed 里的条目 ＋ 新一条」整表原子落进表文件，之后**只有表文件**被读。
 *   ⇒ 产品内置条目与她记的条目在**同一个 `CognitionState`**里，过**同一条** `lookup`（验收④）。
 * - 为什么整表落一次而不是叠加式 overlay：叠加（seed ⊕ 覆盖层）等于两份存储、且「覆盖即消失」（spec §四）
 *   在两份之间就会失真。整表落盘后表文件是**唯一真值**，`patch` 的覆盖语义逐字保留在层内。
 *
 * ## 读（装载）
 * - 表文件不在 ⇒ 读 seed（＝初始内容）；
 * - 读到的整层过 `cognition-store.ts:validateState`：**坏条目在装载期抛并点名**
 *   （缺 `effect`／`strength` 认不出／id 重复 ⇒ 抛，**不默认弱、不静默跳过**——简报④负控制）；
 * - 空表（`entries: []`）⇒ 返回**空层**，不报错、也不造条目（简报验收①）。
 *
 * ## 写（请求式网关，`spec-tool-gateway.md` §一③④）
 * 入参只有「哪个说法 ＋ 新值」（校验在 `core/lexicon-tools.ts:planLexemeRecord`）；
 * 落盘 ＝ 读 → `patch`（覆盖式）→ 临时文件 ＋ `rename` 原子写 → **回读再校验**；
 * 回执 `{ok, id, before, after, overwritten, written:{path, chars, entries}}`——
 * **不给**「整表替换」「顺手改别的」这两个口（函数签名里就没有）。
 */
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import {
  findById, patch, validateState, type CognitionEntry, type CognitionState,
} from '../core/cognition-store.js';
import {
  planLexemeRecord, queryLexeme,
  type LexiconQueryInput, type LexiconQueryResult, type LexiconRememberInput, type LexiconReject,
} from '../core/lexicon-tools.js';

/** 表文件（相对工作区根；产品 `/turn` 的 cwd 即工作区根，与 `app/runtime/**` 其余件同口径）。 */
export const LEXICON_TABLE_FILE = 'app/runtime/cognition-lexicon.json';
/** 出生自带的那份语言经验（`app/data`，只读；表文件不在时它就是表的初始内容）。 */
export const LEXICON_SEED_FILE = 'app/data/cognition-seed.json';
/** 表文件的 schema 标记（只为可辨认；读侧不按版本分支，坏形状即抛）。 */
export const LEXICON_TABLE_SCHEMA = 'cognition-lexicon/v1';

export function lexiconTableFile(root = '.'): string {
  return path.join(root, LEXICON_TABLE_FILE);
}
export function lexiconSeedFile(root = '.'): string {
  return path.join(root, LEXICON_SEED_FILE);
}

interface EntriesFile { readonly entries?: unknown }

/** 读一个 `{entries:[…]}` 文件并过装载期校验（不在／坏 ⇒ 点名抛；不静默当空库）。 */
function readEntriesFile(file: string, what: string): CognitionState {
  if (!existsSync(file)) throw new Error(`[lexicon] ${what}不在：${file}（读不到表就装载不了认知层；不静默当空库）`);
  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/u, ''));
  } catch (error) {
    throw new Error(`[lexicon] ${what}读不到／解析不了 ${file}：${error instanceof Error ? error.message : String(error)}`);
  }
  const box = raw as EntriesFile;
  if (typeof box !== 'object' || box === null || !Array.isArray(box.entries)) {
    throw new Error(`[lexicon] ${what}形状不对：${file} 应为 {schema, entries:[…]}（读到 ${JSON.stringify(raw).slice(0, 200)}）`);
  }
  const state: CognitionState = { entries: box.entries as readonly CognitionEntry[] };
  // 装载期校验：坏条目在这里抛并点名（不许默认弱、不许跳过）。
  validateState(state, `语言经验表（${file}）`);
  return state;
}

/** **装载**：表文件在 ⇒ 读它；不在 ⇒ 读 seed（＝初始内容）。整层过 `validateState`。 */
export function readLexiconTable(tableFile = lexiconTableFile(), seedFile = lexiconSeedFile()): CognitionState {
  return existsSync(tableFile) ? readEntriesFile(tableFile, '语言经验表') : readEntriesFile(seedFile, '出生自带的语言经验（seed）');
}

/** 原子写（临时文件 ＋ rename；目录不存在 ⇒ 建。临时名用模块内计数器 ⇒ 不取随机数、可复现）。 */
let tempCounter = 0;
export function writeLexiconTable(file: string, state: CognitionState): { readonly chars: number } {
  validateState(state, `语言经验表（写 ${file} 前）`);
  const dir = path.dirname(file);
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  const payload = `${JSON.stringify({ schema: LEXICON_TABLE_SCHEMA, entries: state.entries }, null, 2)}\n`;
  tempCounter += 1;
  const temp = `${file}.tmp-${String(tempCounter)}`;
  writeFileSync(temp, payload, 'utf8');
  renameSync(temp, file);
  return { chars: payload.length };
}

/** `/turn` 的**装配点**用它：给工作区根 ⇒ 认知层状态（表在/不在都成立；坏就抛）。 */
export function loadLexiconLayer(root = '.'): CognitionState {
  return readLexiconTable(lexiconTableFile(root), lexiconSeedFile(root));
}

/* ───────────────────────── 工具一：查说法（读） ───────────────────────── */

/** 「查说法」的落盘侧：装载表 → `core/lexicon-tools.ts:queryLexeme`（检索与视图都在 core，本件只搬运）。 */
export function queryLexicon(
  input: LexiconQueryInput,
  options: { readonly root?: string; readonly tableFile?: string; readonly seedFile?: string } = {},
): LexiconQueryResult & { readonly store: { readonly file: string; readonly entries: number } } {
  const root = options.root ?? '.';
  const tableFile = options.tableFile ?? lexiconTableFile(root);
  const seedFile = options.seedFile ?? lexiconSeedFile(root);
  const state = readLexiconTable(tableFile, seedFile);
  const result = queryLexeme(state, input);
  return {
    ...result,
    // 读回执（`spec-tool-gateway.md` §二「读」）：表在哪儿、几条候选——**不给整包**。
    store: { file: existsSync(tableFile) ? tableFile : seedFile, entries: state.entries.length },
  };
}

/* ───────────────────────── 工具二：记说法（写） ───────────────────────── */

/** 写回执（`spec-tool-gateway.md` §二「写」：`{ok, id, before, after}` ＋ 落点读数）。 */
export interface LexiconRememberReceipt {
  readonly ok: true;
  readonly id: string;
  /** 覆盖前的那一条（新增 ⇒ `null`）。 */
  readonly before: CognitionEntry | null;
  readonly after: CognitionEntry;
  readonly overwritten: boolean;
  readonly inherited: readonly string[];
  readonly written: { readonly path: string; readonly chars: number; readonly entries: number };
}

/** 记说法不成立时的回执：与 `LexiconReject` 同形 ＋ 落点读数（**没写**，文件按当前状态给出）。 */
export interface LexiconRememberFailure extends LexiconReject {
  readonly written: { readonly path: string; readonly chars: 0; readonly entries: number };
}

/**
 * **记说法**：请求式 upsert。校验不过 ⇒ **不写**，回 `{ok:false, reason, detail}`；
 * 通过 ⇒ `patch`（同 id 覆盖，不并存）→ 原子写 → **回读校验** ⇒ 回执。
 */
export function rememberLexicon(
  input: LexiconRememberInput,
  options: { readonly root?: string; readonly tableFile?: string; readonly seedFile?: string; readonly now: number },
): LexiconRememberReceipt | LexiconRememberFailure {
  const root = options.root ?? '.';
  const tableFile = options.tableFile ?? lexiconTableFile(root);
  const seedFile = options.seedFile ?? lexiconSeedFile(root);
  const state = readLexiconTable(tableFile, seedFile);
  const plan = planLexemeRecord(state, input, { writtenAt: options.now });
  if (!plan.ok) {
    return { ...plan, written: { path: existsSync(tableFile) ? tableFile : seedFile, chars: 0, entries: state.entries.length } };
  }
  const before = findById(state, plan.id) ?? null;
  const patched = patch(state, plan.entry);
  const { chars } = writeLexiconTable(tableFile, patched.state);
  // 回读（写完再读一次并校验）：写失败／写坏不许静默——回执里的 `after` 必须是**盘上读回来的**那一条。
  const readBack = readLexiconTable(tableFile, seedFile);
  const after = findById(readBack, plan.id);
  if (after === undefined) throw new Error(`[lexicon] 写后回读失败：${tableFile} 里没有 id「${plan.id}」（不静默当成功）`);
  return {
    ok: true, id: plan.id, before, after, overwritten: plan.overwritten, inherited: plan.inherited,
    written: { path: tableFile, chars, entries: readBack.entries.length },
  };
}
