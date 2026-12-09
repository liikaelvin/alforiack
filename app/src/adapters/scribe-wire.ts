/**
 * adapters/scribe-wire.ts —— **抄写轮**（认知层写手）的产品侧接线
 *
 * 口径：`docs/cognition-writeback.md` v2 §三／§七／§九（所有者 2026-11-28）：
 * > 「抄写轮跟时段整理同一时间跑，并发。需要整理的内容打包成副本，并发模型去干，
 * >  返回结果直接写入，下一轮的各模块无感更新。」
 *
 * ## 这条链的三段（各归各）
 * | 段 | 在哪 | 做什么 |
 * |---|---|---|
 * | **子智能体** | DSH 插件第二实例（`dsh-xinyun-scribe`，19389，preset `scribe`） | 读全表 → 对照材料 → **只出工具请求**（`propose_entry`／`propose_revision`），不写文件 |
 * | **校验＋落盘** | 本件 | 形状归产品：只认两类请求，逐条校验（cogdict 的 `planEntry`／`revise`），**非法整条拒并回原因**；合法才经 `lexicon-store.writeLexiconTable`（唯一落盘口）写一次 |
 * | **挂点** | `adapters/ui-api-wired.ts:startBackgroundPostTurn` | 与整理**同一 tick 并发**起跑，**不 await**；失败只留一行读数，不影响整理 |
 *
 * ## 纪律（逐条对应判据）
 * - **不 await 在整理链里**：{@link startScribeRound} 是**同步返回**的（内部起 Promise），
 *   调用方拿到 `{settled}` 就走 ⇒ 整理不等抄写（S-6）；
 * - **轮次上限 {@link SCRIBE_MAX_ROUNDS}＝3**：超限即停并记 `stopped:'上限'`（S-4）；
 * - **不编材料**：思维链本仓没有落盘（turn 档无 `thinking`／`reasoning` 键）⇒ `thinking:null` ＋ `thinkingGap`；
 *   摘要读不到 ⇒ `summary:null` ＋ `summaryGap`（S-7）；`at` 由本件给（子智能体不许吐时间）；
 * - **不造假**：`effect` 缺了不补（规格 §七 写 `effect?`，但条目准入要求「推得动或有风格」）⇒ 拒并回原因；
 * - **写路径唯一**：写只经 `lexicon-store`；写完回读，盘上内容必须与本件算出的整表**逐字一致**，
 *   否则 `externalWrite:true`（防"子智能体直写文件绕过校验"，S 节 R5）。
 */

import { correctionInputOf, correctionOf, entryGateOf, namesOfSources, retireInputOf, retireOf, sweptOf, type Finder } from '../core/memory/lexicon-maintain.js';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';

import type { HttpPost } from './model-remote.js';
import { readChatLines, CHAT_LOG_FILE, type ChatLogLine } from './chat-log-wire.js';
import { readMemoryLibrary } from './memory-store.js';
// 〔memory-v2·R7〕抄写子智能体的写入口（`propose_entry`／`propose_revision`）真落库之后，
// 在当轮剧本里留一行 `角色[工作：<工具标识>]`（§9.3 硬需求 2）。只记行、不发页面块。
// **一批一次**：同一次抄写里十条 `propose_entry` 只留一行（去重在 `tryRecordToolLines` 里）。
import { tryRecordToolLines } from './memory-record-file.js';
import {
  findById, normalize, patch, COGNITION_KINDS, EMOTION_PUSH_DIMS,
  type CognitionEntry, type CognitionState, type CognitionTrigger,
} from '../core/cognition-store.js';
import {
  planEntry, revise, formsGroupOf, validateReading,
  type CognitionReading, type DictionaryEntry,
} from '../core/cognition-dictionary.js';
import {
  lexiconSeedFile, lexiconTableFile, readLexiconTable, writeLexiconTable,
} from './lexicon-store.js';

/** 抄写轮的默认端口（`cordis.patch.yml` 的第二实例 `dsh-xinyun-scribe`；产品侧现走产品内驱动，本端口未启用）。 */
/** 轮次上限（规格 v2 §七「建议 3，防打转」）。 */
export const SCRIBE_MAX_ROUNDS = 3;
/** 一轮里两次取读数的间隔（毫秒；只为给子智能体的那一轮留时间，不是超时）。 */
/** 材料里带多少行对话（副本快照，不读活的运行文件）。 */
export const SCRIBE_DIALOGUE_LIMIT = 24;
/** 材料里带多少条摘要（记忆库末尾几条）。 */
export const SCRIBE_SUMMARY_LIMIT = 5;
/** 摘要来源（整理链落的记忆库；产品读口同源）。 */
export const SCRIBE_SUMMARY_FILE = 'app/runtime/memory.json';

/** 思维链缺席的原因（**不编**：本仓 turn 档没有 thinking／reasoning 字段）。 */
export const SCRIBE_THINKING_GAP = '本仓无思维链落盘（turn 档无 thinking／reasoning 字段）⇒ 材料里 thinking 恒 null，不编';

/**
 * 插件回执（`GET /worker/job/<taskId>`）里本件关心的那几格。
 * `lines` 是子智能体的**原始逐行文本**——本件自己解析，不采信插件侧解析结论（形状归产品）。
 */
export interface ScribeDialogueLine {
  readonly who: 'user' | 'her';
  readonly text: string;
}

/** 交给子智能体的材料（**副本**：起跑那一刻打包，之后不与主线互相踩）。 */
export interface ScribeMaterials {
  readonly dialogue: readonly ScribeDialogueLine[];
  readonly summary: string | null;
  readonly summaryGap: string | null;
  readonly thinking: null;
  readonly thinkingGap: string;
  /** 字典全表（读全表再提案；字段是子智能体对照用的最小面，`at` 一律不给）。 */
  readonly table: readonly {
    readonly id: string;
    readonly kind: string;
    readonly forms: readonly string[];
    readonly read: string;
    readonly readings: number;
  }[];
  /** 表读不到 ⇒ 这一轮**不跑**（没有全表就没法"沿革还是新开"，不许瞎提案）。 */
  readonly tableGap: string | null;
  /** 这一拍整理的排期（纯数据，原样给子智能体当"这一段是哪个时段"的上下文）。 */
  readonly plan: Readonly<Record<string, unknown>> | null;
}

/** 材料打包的入参（**只读**：本件不改任何运行文件）。 */
export interface BuildScribeMaterialsInput {
  readonly chatLogFile?: string;
  readonly memoryFile?: string;
  readonly tableFile?: string;
  readonly seedFile?: string;
  readonly plan?: Readonly<Record<string, unknown>> | null;
  readonly dialogueLimit?: number;
  readonly summaryLimit?: number;
  /** 读文本（缺省 `node:fs`；离线 sim 可注入）。 */
  readonly readText?: (file: string) => string;
}

/**
 * 打包抄写材料（**副本**）：对话（聊天记录末 N 行）＋摘要（记忆库末几条）＋（有则）思维链。
 * 读不到的一律 `null` ＋ 原因，**不编**（S-7）。
 */
export function buildScribeMaterials(input: BuildScribeMaterialsInput = {}): ScribeMaterials {
  const chatLogFile = input.chatLogFile ?? CHAT_LOG_FILE;
  const memoryFile = input.memoryFile ?? SCRIBE_SUMMARY_FILE;
  const dialogueLimit = input.dialogueLimit ?? SCRIBE_DIALOGUE_LIMIT;
  const summaryLimit = input.summaryLimit ?? SCRIBE_SUMMARY_LIMIT;

  // ① 对话：读不到就是空表（文件不在＝新档案，不是错误），坏行由 readChatLines 自己进 gaps。
  //   〔DECISIONS #81〕`teacher` 行（她请教的那位说的话）**不进抄写材料**：抄写写的是「她怎么看这件事」，
  //   第三方的话既不是她说的、也不是用户说的；它进她的记忆走的是那一轮本身，不走这里。
  const read = readChatLines({ file: chatLogFile, limit: dialogueLimit });
  const dialogue: ScribeDialogueLine[] = read.lines
    .filter((line: ChatLogLine) => line.who !== 'teacher')
    .map((line: ChatLogLine) => ({ who: line.who as 'user' | 'her', text: line.text }));

  // ② 摘要：记忆库末尾几条（整理链落的那些）；读不到／坏 ⇒ null ＋ 原因。
  let summary: string | null = null;
  let summaryGap: string | null = null;
  try {
    const library = readMemoryLibrary(memoryFile);
    if (library === null) summaryGap = `摘要读不到：${memoryFile} 不在（不编摘要）`;
    else {
      const texts: string[] = [];
      for (const entry of library.entries) {
        const text = (entry as unknown as Record<string, unknown>)['text'];
        if (typeof text === 'string' && text.trim() !== '') texts.push(text.trim());
      }
      const tail = texts.slice(-summaryLimit);
      if (tail.length === 0) summaryGap = `摘要读不到：${memoryFile} 里没有可用条目（不编摘要）`;
      else summary = tail.join('；');
    }
  } catch (error) {
    summaryGap = `摘要读不到：${error instanceof Error ? error.message : String(error)}（不编摘要）`;
  }

  // ③ 字典全表：读不到 ⇒ 这一轮不跑（没有全表就判不了沿革还是新开）。
  let table: ScribeMaterials['table'] = [];
  let tableGap: string | null = null;
  try {
    const state = readLexiconTable(lexiconTableFile('.'), lexiconSeedFile('.'));
    table = state.entries.map((entry) => ({
      id: entry.id,
      kind: entry.kind,
      forms: formsGroupOf(entry as DictionaryEntry),
      read: entry.read,
      readings: Array.isArray((entry as DictionaryEntry).readings) ? ((entry as DictionaryEntry).readings as readonly CognitionReading[]).length : 0,
    }));
  } catch (error) {
    tableGap = `字典全表读不到：${error instanceof Error ? error.message : String(error)}`;
  }

  return {
    dialogue, summary, summaryGap,
    thinking: null, thinkingGap: SCRIBE_THINKING_GAP,
    table, tableGap,
    plan: input.plan ?? null,
  };
}

/* ───────────────────────────── 收活解析（严格） ───────────────────────────── */

/** 空的应用读数（几处「没跑到」的返回共用一份，免得逐个补字段）。 */
const EMPTY_APPLIED = Object.freeze({ entries: [] as readonly string[], revisions: [] as readonly string[], corrections: [] as readonly string[], retired: [] as readonly string[] });

/** 认的四种请求：建、沿革、改（更正已有一条）、撤（不该在表里的）。 */
const SCRIBE_REQUEST_TOOLS = ['propose_entry', 'propose_revision', 'propose_correction', 'propose_retire'] as const;

/** 一个工具请求（子智能体出的那一行）。 */
export interface ScribeRequest {
  readonly tool: 'propose_entry' | 'propose_revision' | 'propose_correction' | 'propose_retire';
  readonly payload: Readonly<Record<string, unknown>>;
  readonly line: number;
}

/** 一行坏了的登记（整行拒，不猜）。 */
export interface ScribeLineError {
  readonly line: number;
  readonly reason: string;
  readonly raw: string;
}

export interface ScribeParseReading {
  readonly requests: readonly ScribeRequest[];
  readonly done: boolean;
  readonly errors: readonly ScribeLineError[];
}

/** 时间键（子智能体不许吐时间；命中即整行判坏）。 */
const TIME_KEYS = ['at', 'time', 'timestamp', 'writtenAt', 'now', 'clock', 'date'];

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

function findTimeKey(value: unknown, path = ''): string | null {
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i += 1) {
      const hit = findTimeKey(value[i], `${path}[${String(i)}]`);
      if (hit !== null) return hit;
    }
    return null;
  }
  if (!isRecord(value)) return null;
  for (const key of Object.keys(value)) {
    const here = path === '' ? key : `${path}.${key}`;
    if (TIME_KEYS.includes(key)) return here;
    const hit = findTimeKey(value[key], here);
    if (hit !== null) return hit;
  }
  return null;
}

/**
 * **严格解析**子智能体的逐行输出（与 `parseDispatchAnswer` 同一套"只认 JSON"的做法）：
 * 顶层**恰一个**键，取值只能是 `propose_entry`／`propose_revision`／`done`；
 * `done` 只许 `true`；提案里带时间键 ⇒ 整行判坏。坏行进 `errors`，**不猜、不部分采用**。
 */
export function parseScribeLines(text: string): ScribeParseReading {
  const requests: ScribeRequest[] = [];
  const errors: ScribeLineError[] = [];
  let done = false;
  String(text ?? '').split(/\r?\n/u).forEach((raw, index) => {
    const line = raw.trim();
    if (line === '') return;
    const rawSlice = line.slice(0, 200);
    let parsed: unknown;
    try {
      parsed = JSON.parse(line);
    } catch (error) {
      errors.push({ line: index + 1, reason: `不是合法 JSON：${error instanceof Error ? error.message : String(error)}`, raw: rawSlice });
      return;
    }
    if (!isRecord(parsed)) { errors.push({ line: index + 1, reason: '不是 JSON 对象', raw: rawSlice }); return; }
    const keys = Object.keys(parsed);
    if (keys.length !== 1) {
      errors.push({ line: index + 1, reason: `顶层只许恰一个键（读到 ${String(keys.length)} 个：${keys.join('／') === '' ? '（空）' : keys.join('／')}）`, raw: rawSlice });
      return;
    }
    const key = keys[0] as string;
    if (key === 'done') {
      if (parsed['done'] !== true) { errors.push({ line: index + 1, reason: `done 行只许 {"done":true}（读到 ${JSON.stringify(parsed['done'] ?? null)}）`, raw: rawSlice }); return; }
      done = true;
      return;
    }
    if (!(SCRIBE_REQUEST_TOOLS as readonly string[]).includes(key)) {
      errors.push({ line: index + 1, reason: `顶层键「${key}」不是工具请求（只认 ${SCRIBE_REQUEST_TOOLS.join('／')} 与 done）`, raw: rawSlice });
      return;
    }
    const payload = parsed[key];
    if (!isRecord(payload)) { errors.push({ line: index + 1, reason: `${key} 的值不是对象`, raw: rawSlice }); return; }
    const timeKey = findTimeKey(payload);
    if (timeKey !== null) { errors.push({ line: index + 1, reason: `${key} 里带了时间键「${timeKey}」（子智能体不许吐时间，at 由产品给）`, raw: rawSlice }); return; }
    requests.push({ tool: key as ScribeRequest['tool'], payload, line: index + 1 });
  });
  return { requests, done, errors };
}

/* ───────────────────────────── 校验＋落盘 ───────────────────────────── */

/** 一条被拒的登记（整条拒；表**不动**）。 */
export interface ScribeRejection {
  readonly line: number;
  readonly tool: string;
  readonly reason: string;
}

/** 抄写一轮的读数（全部是事实：应用了哪几条、拒了哪几条、走了几轮、为什么停、写到哪儿）。 */
export interface ScribeRoundReading {
  readonly taskId: string;
  readonly startedAt: number;
  readonly rounds: number;
  readonly stopped: '完成' | '上限' | '失败' | '表坏';
  readonly applied: { readonly entries: readonly string[]; readonly revisions: readonly string[]; readonly corrections: readonly string[]; readonly retired: readonly string[] };
  readonly rejected: readonly ScribeRejection[];
  readonly lineErrors: readonly ScribeLineError[];
  readonly write: { readonly file: string; readonly chars: number; readonly entries: number } | null;
  /** 盘上内容与本件算出的整表不一致（有人绕过校验直写文件）⇒ `true`。 */
  readonly externalWrite: boolean;
  readonly reason: string | null;
  readonly material: { readonly dialogue: number; readonly summary: boolean; readonly thinking: boolean };
}

/** 把 `forms`（或单个 `form`）读成一组词形；空／非字符串一条都不放过。 */
function formsOf(payload: Readonly<Record<string, unknown>>): readonly string[] {
  const forms = payload['forms'];
  if (Array.isArray(forms)) {
    return forms.map((form) => (typeof form === 'string' ? form : ''));
  }
  const one = payload['form'];
  return typeof one === 'string' ? [one] : [];
}

/** 稳定 id：`scribe-<归一化首词形的 sha256 前 12 位>`（同一说法重复入表拿到同一个 id；不取随机数）。 */
export function scribeEntryIdOf(form: string): string {
  const digest = createHash('sha256').update(normalize(form, true), 'utf8').digest('hex');
  return `scribe-${digest.slice(0, 12)}`;
}

/** 表里是否已有说得出这个说法的条目（归一化全等；不做子串模糊匹配）。 */
/**
 * 写域闸要的人名：档案 + 她自己改过的名字。读盘只在本函数里（`namesOfSources` 只做纯计算）。
 * 读不到 ⇒ 空表（不猜）。
 */
function archiveNamesOfNow(): readonly string[] {
  const readJson = (file: string): unknown => {
    try {
      return JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/u, ''));
    } catch {
      return null;
    }
  };
  const draft = readJson('app/runtime/draft.json');
  const archive = isRecord(draft) && isRecord(draft['archive']) ? draft['archive'] : null;
  const cog = readJson('app/runtime/cognition.json');
  const slots = isRecord(cog) && isRecord(cog['slots']) ? cog['slots'] : null;
  const selfRows = slots !== null && Array.isArray(slots['self']) ? (slots['self'] as unknown[]) : [];
  return namesOfSources({ archive: archive === null ? null : archive as { name?: unknown; self_claim?: unknown; user_name?: unknown }, selfRows });
}

/** 给 `lexicon-maintain` 用的定位器（同一套归一化匹配，不复制规则）。 */
const findSpeaking: Finder = (state: CognitionState, form: string) => {
  const hit = entrySpeakingOf(state, form);
  return hit === null ? null : { entry: hit as unknown as DictionaryEntry };
};

function entrySpeakingOf(state: CognitionState, form: string): CognitionEntry | null {
  const target = normalize(form, true);
  for (const entry of state.entries) {
    const group = formsGroupOf(entry as DictionaryEntry);
    if (group.some((candidate) => normalize(candidate, true) === target)) return entry;
  }
  return null;
}

/** `propose_entry` 的形状（产品侧合成；`at`／`writtenAt`／`source`／`id` 一律由本件给）。 */
function entryOfPayload(payload: Readonly<Record<string, unknown>>, nowSeconds: number): DictionaryEntry {
  const forms = formsOf(payload);
  if (forms.length === 0) throw new Error('propose_entry 缺 forms（等价说法：数组，至少一条非空）');
  for (const form of forms) if (form.trim() === '') throw new Error('propose_entry 的 forms 里有空说法');
  const kind = payload['kind'];
  if (typeof kind !== 'string' || !(COGNITION_KINDS as readonly string[]).includes(kind)) {
    throw new Error(`propose_entry 的 kind「${String(kind)}」不在八类里（${COGNITION_KINDS.join('／')}）`);
  }
  const rawReadings = payload['readings'];
  if (!Array.isArray(rawReadings) || rawReadings.length === 0) throw new Error('propose_entry 至少要一条 readings（read ＋ basis）');
  const readings: CognitionReading[] = rawReadings.map((item, index) => {
    if (!isRecord(item)) throw new Error(`propose_entry 的 readings[${String(index)}] 不是对象`);
    return validateReading({ read: item['read'], basis: item['basis'], at: nowSeconds }, `propose_entry 的 readings[${String(index)}]`);
  });
  const latest = readings[readings.length - 1] as CognitionReading;
  const effectRaw = payload['effect'];
  if (!isRecord(effectRaw)) throw new Error('缺 effect，须给 emotion 或 style（不补默认值）');
  const effect: { emotion?: Record<string, number>; style?: string } = {};
  const emotionRaw = effectRaw['emotion'];
  if (emotionRaw !== undefined) {
    if (!isRecord(emotionRaw)) throw new Error('effect.emotion 不是对象');
    const emotion: Record<string, number> = {};
    for (const [dim, value] of Object.entries(emotionRaw)) {
      if (!(EMOTION_PUSH_DIMS as readonly string[]).includes(dim)) throw new Error(`effect.emotion 有未知维「${dim}」（只认 ${EMOTION_PUSH_DIMS.join('／')}）`);
      if (typeof value !== 'number' || !Number.isFinite(value)) throw new Error(`effect.emotion.${dim} 不是有限数`);
      emotion[dim] = value;
    }
    if (Object.keys(emotion).length > 0) effect.emotion = emotion;
  }
  const styleRaw = effectRaw['style'];
  if (styleRaw !== undefined) {
    if (typeof styleRaw !== 'string') throw new Error('effect.style 不是字符串');
    if (styleRaw.trim() !== '') effect.style = styleRaw;
  }
  if (effect.emotion === undefined && effect.style === undefined) throw new Error('effect 既没 emotion 也没 style（推不动也没风格，写了等于没写）');
  const triggersRaw = payload['triggers'];
  const triggers: CognitionTrigger[] = Array.isArray(triggersRaw) && triggersRaw.length > 0
    ? triggersRaw.map((item, index) => {
      if (!isRecord(item)) throw new Error(`triggers[${String(index)}] 不是对象`);
      const form = item['form'];
      const strength = item['strength'];
      if (typeof form !== 'string' || form.trim() === '') throw new Error(`triggers[${String(index)}].form 为空`);
      if (strength !== 'strong' && strength !== 'weak') throw new Error(`triggers[${String(index)}].strength 非 strong／weak`);
      return { form, strength };
    })
    : forms.map((form): CognitionTrigger => ({ form, strength: 'strong' }));
  const privateWithRaw = payload['privateWith'];
  if (kind === '私人约定' && (typeof privateWithRaw !== 'string' || privateWithRaw.trim() === '')) {
    throw new Error('kind 是「私人约定」却没给 privateWith（私人约定必须绑定关系）');
  }
  return {
    id: scribeEntryIdOf(forms[0] as string),
    kind: kind as CognitionEntry['kind'],
    // v2 里 `read` 是最新一条读法的镜像（`planEntry` 会再判一次）。
    read: latest.read,
    tags: [],
    triggers,
    effect,
    source: 'model',
    writtenAt: nowSeconds,
    ...(kind === '私人约定' ? { privateWith: privateWithRaw as string } : {}),
    forms,
    readings,
  } as DictionaryEntry;
}

/** `propose_revision` 的读法（`at` 由本件给；只追加、不覆盖）。 */
function readingOfPayload(payload: Readonly<Record<string, unknown>>, nowSeconds: number): CognitionReading {
  return validateReading({ read: payload['read'], basis: payload['basis'], at: nowSeconds }, 'propose_revision 的读法');
}

/**
 * 校验并应用一批工具请求（**纯逻辑 ＋ 一次落盘**）：
 * 逐条：合法 ⇒ 改内存里的整表；非法 ⇒ 进 `rejected`（表不动、原因带行号）。
 * 一条合法都没有 ⇒ 不写盘。
 */
export function applyScribeRequests(
  state: CognitionState,
  requests: readonly ScribeRequest[],
  options: { readonly nowSeconds: number; readonly tableFile: string },
): {
  readonly next: CognitionState;
  readonly applied: { readonly entries: readonly string[]; readonly revisions: readonly string[]; readonly corrections: readonly string[]; readonly retired: readonly string[] };
  readonly rejected: readonly ScribeRejection[];
  readonly wrote: boolean;
  readonly written: { readonly chars: number; readonly entries: number } | null;
} {
  let next = state;
  const archiveNames = archiveNamesOfNow();
  const entries: string[] = [];
  const revisions: string[] = [];
  const corrections: string[] = [];
  const retired: string[] = [];
  /* 〔2026-12-09 所有者〕**一次维护就要干净**：不符合写域的旧条目直接撤（确定性判据，不必等模型确认）。 */
  const swept = sweptOf(next, { names: archiveNames, nowSeconds: options.nowSeconds });
  next = swept.state;
  for (const row of swept.retired) retired.push(row.id);
  const rejected: ScribeRejection[] = [];
  // 〔memory-v2·R7〕这一批**真落了库**的工具标识（去重后整批只写一行，见函数末尾）。
  const appliedTools = new Set<string>();
  for (const request of requests) {
    try {
      if (request.tool === 'propose_entry') {
        const forms = formsOf(request.payload);
        const first = forms.find((form) => form.trim() !== '');
        if (first === undefined) throw new Error('propose_entry 缺 forms（等价说法：数组，至少一条非空）');
        const existing = entrySpeakingOf(next, first);
        if (existing !== null) {
          throw new Error(`表里已有说得出「${first}」的条目（id=${existing.id}）⇒ 应走 propose_revision，不另开一条`);
        }
        const planned = entryOfPayload(request.payload, options.nowSeconds);
        const gate = entryGateOf({ forms, read: typeof planned['read'] === 'string' ? planned['read'] : '', kind: typeof planned['kind'] === 'string' ? planned['kind'] : '', names: archiveNames });
        if (gate !== null) throw new Error(`propose_entry 被写域闸拒：${gate}`);
        const entry = planEntry(planned, `propose_entry（第 ${String(request.line)} 行）`);
        next = patch(next, entry).state;
        entries.push(entry.id);
        appliedTools.add('propose_entry');
      } else if (request.tool === 'propose_correction') {
        const input = correctionInputOf(request.payload, options.nowSeconds);
        const gate = entryGateOf({ forms: input.forms ?? [], read: input.read ?? '', names: archiveNames });
        if (gate !== null) throw new Error(`propose_correction 被写域闸拒：${gate}`);
        const done = correctionOf(next, input, findSpeaking);
        next = done.state; corrections.push(done.entry.id); appliedTools.add('propose_correction');
      } else if (request.tool === 'propose_retire') {
        const done = retireOf(next, retireInputOf(request.payload, options.nowSeconds), findSpeaking);
        next = done.state; retired.push(done.entry.id); appliedTools.add('propose_retire');
      } else {
        const form = request.payload['form'];
        if (typeof form !== 'string' || form.trim() === '') throw new Error('propose_revision 缺 form（要指出表里已有的哪个说法）');
        const reading = readingOfPayload(request.payload, options.nowSeconds);
        const result = revise(next, { form, reading });
        next = result.state;
        revisions.push(`${String(form)}→${result.entry.id}`);
        appliedTools.add('propose_revision');
      }
    } catch (error) {
      rejected.push({ line: request.line, tool: request.tool, reason: error instanceof Error ? error.message : String(error) });
    }
  }
  const wrote = entries.length > 0 || revisions.length > 0 || corrections.length > 0 || retired.length > 0;
  const written = wrote ? writeLexiconTable(options.tableFile, next) : null;
  // 〔memory-v2·R7〕一批只写一行／每个工具：10 条 propose_entry ＝ 一次「工作」，不是十次。
  if (appliedTools.size > 0) {
    tryRecordToolLines({ tools: [...appliedTools], atEpochSeconds: options.nowSeconds });
  }
  return { next, applied: { entries, revisions, corrections, retired }, rejected, wrote, written: written === null ? null : { chars: written.chars, entries: next.entries.length } };
}

/* ───────────────────────────── 一轮（并发起跑、不 await） ───────────────────────────── */

/** 一条整表 id 清单（读数用；`findById` 的反向：给调用方核"这条在不在"）。 */
export function entryIn(state: CognitionState, id: string): boolean {
  return findById(state, id) !== undefined;
}
