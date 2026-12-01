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
export const SCRIBE_DEFAULT_BASE_URL = 'http://127.0.0.1:19389';
/** 轮次上限（规格 v2 §七「建议 3，防打转」）。 */
export const SCRIBE_MAX_ROUNDS = 3;
/** 一轮里两次取读数的间隔（毫秒；只为给子智能体的那一轮留时间，不是超时）。 */
export const SCRIBE_POLL_INTERVAL_MS = 1500;
/** 材料里带多少行对话（副本快照，不读活的运行文件）。 */
export const SCRIBE_DIALOGUE_LIMIT = 24;
/** 材料里带多少条摘要（记忆库末尾几条）。 */
export const SCRIBE_SUMMARY_LIMIT = 5;
/** 摘要来源（整理链落的记忆库；产品读口同源）。 */
export const SCRIBE_SUMMARY_FILE = 'app/runtime/memory.json';

/** 思维链缺席的原因（**不编**：本仓 turn 档没有 thinking／reasoning 字段）。 */
export const SCRIBE_THINKING_GAP = '本仓无思维链落盘（turn 档无 thinking／reasoning 字段）⇒ 材料里 thinking 恒 null，不编';

export type HttpGet = (url: string, headers?: Readonly<Record<string, string>>) => Promise<{ readonly status: number; readonly body: string }>;

/**
 * 插件回执（`GET /worker/job/<taskId>`）里本件关心的那几格。
 * `lines` 是子智能体的**原始逐行文本**——本件自己解析，不采信插件侧解析结论（形状归产品）。
 */
export interface ScribeJobReading {
  readonly state: 'queued' | 'running' | 'done' | 'failed';
  readonly lines: string;
  readonly blocker: string | null;
}

/** 依赖（全注入：本件不读环境、不看时钟）。 */
export interface ScribeDeps {
  readonly post: HttpPost;
  readonly get: HttpGet;
  readonly baseUrl: string;
  readonly token?: string;
  /** 毫秒源（入口的钟）。 */
  readonly nowMilliseconds: () => number;
  /** 轮间隔（缺省 {@link SCRIBE_POLL_INTERVAL_MS}）。 */
  readonly pollIntervalMs?: number;
  /** 轮次上限（缺省 {@link SCRIBE_MAX_ROUNDS}）。 */
  readonly maxRounds?: number;
  /** 表文件／seed（缺省 `app/runtime/cognition-lexicon.json`／`app/data/cognition-seed.json`）。 */
  readonly tableFile?: string;
  readonly seedFile?: string;
  /** 读数出口（缺省不进任何地方；调用方传日志）。 */
  readonly log?: (line: string) => void;
}

/* ───────────────────────────── 材料（副本快照） ───────────────────────────── */

/** 一条对话（材料用：谁说的、说了什么）。 */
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

/** 一个工具请求（子智能体出的那一行）。 */
export interface ScribeRequest {
  readonly tool: 'propose_entry' | 'propose_revision';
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
    if (key !== 'propose_entry' && key !== 'propose_revision') {
      errors.push({ line: index + 1, reason: `顶层键「${key}」不是工具请求（只认 propose_entry／propose_revision 与 done）`, raw: rawSlice });
      return;
    }
    const payload = parsed[key];
    if (!isRecord(payload)) { errors.push({ line: index + 1, reason: `${key} 的值不是对象`, raw: rawSlice }); return; }
    const timeKey = findTimeKey(payload);
    if (timeKey !== null) { errors.push({ line: index + 1, reason: `${key} 里带了时间键「${timeKey}」（子智能体不许吐时间，at 由产品给）`, raw: rawSlice }); return; }
    requests.push({ tool: key, payload, line: index + 1 });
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
  readonly applied: { readonly entries: readonly string[]; readonly revisions: readonly string[] };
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
  readonly applied: { readonly entries: readonly string[]; readonly revisions: readonly string[] };
  readonly rejected: readonly ScribeRejection[];
  readonly wrote: boolean;
  readonly written: { readonly chars: number; readonly entries: number } | null;
} {
  let next = state;
  const entries: string[] = [];
  const revisions: string[] = [];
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
        const entry = planEntry(entryOfPayload(request.payload, options.nowSeconds), `propose_entry（第 ${String(request.line)} 行）`);
        next = patch(next, entry).state;
        entries.push(entry.id);
        appliedTools.add('propose_entry');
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
  const wrote = entries.length > 0 || revisions.length > 0;
  const written = wrote ? writeLexiconTable(options.tableFile, next) : null;
  // 〔memory-v2·R7〕一批只写一行／每个工具：10 条 propose_entry ＝ 一次「工作」，不是十次。
  if (appliedTools.size > 0) {
    tryRecordToolLines({ tools: [...appliedTools], atEpochSeconds: options.nowSeconds });
  }
  return { next, applied: { entries, revisions }, rejected, wrote, written: written === null ? null : { chars: written.chars, entries: next.entries.length } };
}

/* ───────────────────────────── 一轮（并发起跑、不 await） ───────────────────────────── */

/** `startScribeRound` 的返回：**同步**拿到 `settled`（调用方不 await 在整理链里）。 */
export interface ScribeRoundHandle {
  readonly taskId: string;
  readonly settled: Promise<ScribeRoundReading>;
}

const headersOf = (deps: ScribeDeps): Record<string, string> => ({
  'content-type': 'application/json',
  ...(deps.token === undefined || deps.token === '' ? {} : { authorization: `Bearer ${deps.token}` }),
});
const baseOf = (deps: ScribeDeps): string => deps.baseUrl.replace(/\/+$/u, '');
const sleep = (ms: number): Promise<void> => new Promise((resolve) => { setTimeout(() => { resolve(); }, ms); });

/** 取一次读数（插件回执；读不到如实返回 failed，不抛给调用方）。 */
async function readingOf(deps: ScribeDeps, taskId: string): Promise<ScribeJobReading> {
  try {
    const response = await deps.get(`${baseOf(deps)}/worker/job/${encodeURIComponent(taskId)}`, headersOf(deps));
    if (response.status !== 200) return { state: 'failed', lines: '', blocker: `scribe 回执 HTTP ${String(response.status)}` };
    const payload: unknown = JSON.parse(response.body);
    if (!isRecord(payload)) return { state: 'failed', lines: '', blocker: 'scribe 回执不是对象' };
    const state = payload['state'];
    if (state !== 'queued' && state !== 'running' && state !== 'done' && state !== 'failed') {
      return { state: 'failed', lines: '', blocker: `scribe 回执的 state 不认识：${JSON.stringify(state ?? null)}` };
    }
    return {
      state,
      lines: typeof payload['lines'] === 'string' ? payload['lines'] : '',
      blocker: typeof payload['blocker'] === 'string' ? payload['blocker'] : null,
    };
  } catch (error) {
    return { state: 'failed', lines: '', blocker: `scribe 没回应：${error instanceof Error ? error.message : String(error)}` };
  }
}

/**
 * **起一轮抄写**（同步返回 `{settled}`）：
 * ① `POST /worker/job`（独立 `taskId: scribe-<ms>`、独立端口 ⇒ 独立闸位）；
 * ② 逐轮取读数，**每轮**解析＋校验＋应用（新出现的请求，按行号去重）；
 * ③ 说 done ⇒ `stopped:'完成'`；到 {@link SCRIBE_MAX_ROUNDS} 还没完 ⇒ `stopped:'上限'`；
 * ④ 任何失败只写进读数（`reason`），**不抛**——整理那一拍不受影响。
 *
 * 材料是**副本**：起跑那一刻打包好，之后子智能体看到的永远是这份快照。
 */
export function startScribeRound(deps: ScribeDeps, materials: ScribeMaterials): ScribeRoundHandle {
  const startedAt = deps.nowMilliseconds();
  const taskId = `scribe-${String(startedAt)}`;
  const tableFile = deps.tableFile ?? lexiconTableFile('.');
  const seedFile = deps.seedFile ?? lexiconSeedFile('.');
  const maxRounds = deps.maxRounds ?? SCRIBE_MAX_ROUNDS;
  const interval = deps.pollIntervalMs ?? SCRIBE_POLL_INTERVAL_MS;
  const log = deps.log ?? (() => {});

  const settled = (async (): Promise<ScribeRoundReading> => {
    const material = {
      dialogue: materials.dialogue.length,
      summary: materials.summary !== null,
      thinking: materials.thinking !== null,
    };
    const base = { taskId, startedAt, material } as const;
    if (materials.tableGap !== null) {
      log(`[scribe.post] 这一轮不跑：${materials.tableGap}`);
      return { ...base, rounds: 0, stopped: '表坏', applied: { entries: [], revisions: [] }, rejected: [], lineErrors: [], write: null, externalWrite: false, reason: materials.tableGap };
    }

    // ① 派活：材料整包随活一起交（副本）。
    try {
      const response = await deps.post({
        url: `${baseOf(deps)}/worker/job`,
        headers: headersOf(deps),
        body: JSON.stringify({
          taskId,
          what: `抄写这一段：读全表 → 对照材料 → 只出 propose_entry／propose_revision 工具请求（${String(materials.dialogue.length)} 行对话）`,
          why: '认知层抄写轮（与时段整理并发；只提案，落盘由产品校验）',
          materials: {
            table: materials.table,
            dialogue: materials.dialogue,
            summary: materials.summary,
            summaryGap: materials.summaryGap,
            thinking: materials.thinking,
            thinkingGap: materials.thinkingGap,
            plan: materials.plan,
          },
        }),
      });
      if (response.status !== 202 && response.status !== 200) {
        const reason = `scribe 拒收（HTTP ${String(response.status)}）`;
        log(`[scribe.post] ${reason}`);
        return { ...base, rounds: 0, stopped: '失败', applied: { entries: [], revisions: [] }, rejected: [], lineErrors: [], write: null, externalWrite: false, reason };
      }
    } catch (error) {
      const reason = `连不上 scribe：${error instanceof Error ? error.message : String(error)}`;
      log(`[scribe.post] ${reason}`);
      return { ...base, rounds: 0, stopped: '失败', applied: { entries: [], revisions: [] }, rejected: [], lineErrors: [], write: null, externalWrite: false, reason };
    }

    // ② 逐轮取读数 → 解析 → 校验 → 应用。
    let state: CognitionState;
    try {
      state = readLexiconTable(tableFile, seedFile);
    } catch (error) {
      const reason = `表读不到（${error instanceof Error ? error.message : String(error)}）`;
      log(`[scribe.post] ${reason}`);
      return { ...base, rounds: 0, stopped: '表坏', applied: { entries: [], revisions: [] }, rejected: [], lineErrors: [], write: null, externalWrite: false, reason };
    }
    const hashBefore = existsSync(tableFile) ? createHash('sha256').update(readFileSync(tableFile, 'utf8'), 'utf8').digest('hex') : null;

    const seen = new Set<number>();
    const appliedEntries: string[] = [];
    const appliedRevisions: string[] = [];
    const rejected: ScribeRejection[] = [];
    const lineErrors: ScribeLineError[] = [];
    let write: { file: string; chars: number; entries: number } | null = null;
    let rounds = 0;
    let stopped: ScribeRoundReading['stopped'] = '上限';
    let reason: string | null = null;

    while (rounds < maxRounds) {
      rounds += 1;
      const reading = await readingOf(deps, taskId);
      if (reading.state === 'failed') {
        stopped = '失败';
        reason = reading.blocker ?? 'scribe 读数失败（没有原因）';
        break;
      }
      const parsed = parseScribeLines(reading.lines);
      for (const error of parsed.errors) if (!lineErrors.some((known) => known.line === error.line)) lineErrors.push(error);
      const fresh = parsed.requests.filter((request) => !seen.has(request.line));
      for (const request of fresh) seen.add(request.line);
      if (fresh.length > 0) {
        const outcome = applyScribeRequests(state, fresh, { nowSeconds: Math.floor(deps.nowMilliseconds() / 1000), tableFile });
        state = outcome.next;
        appliedEntries.push(...outcome.applied.entries);
        appliedRevisions.push(...outcome.applied.revisions);
        rejected.push(...outcome.rejected);
        if (outcome.wrote && outcome.written !== null) {
          write = { file: tableFile, chars: outcome.written.chars, entries: outcome.written.entries };
        }
      }
      if (parsed.done) { stopped = '完成'; break; }
      if (rounds < maxRounds) await sleep(interval);
    }
    if (stopped === '上限') reason = reason ?? `到轮次上限 ${String(maxRounds)} 轮还没说 done ⇒ 停（防打转）`;

    // ③ 写路径核查：盘上内容必须与本件算出的整表逐字一致（有人绕过校验直写 ⇒ 判红）。
    let externalWrite = false;
    try {
      const onDisk = readLexiconTable(tableFile, seedFile);
      const expected = JSON.stringify({ schema: 'cognition-lexicon/v1', entries: state.entries }, null, 2);
      const actual = JSON.stringify({ schema: 'cognition-lexicon/v1', entries: onDisk.entries }, null, 2);
      externalWrite = actual !== expected;
      if (externalWrite) log('[scribe.post] 表文件与本次抄写的预期不一致（有别的写者 ⇒ 判红，不静默）');
    } catch (error) {
      externalWrite = true;
      log(`[scribe.post] 写后回读失败：${error instanceof Error ? error.message : String(error)}`);
    }
    const hashAfter = existsSync(tableFile) ? createHash('sha256').update(readFileSync(tableFile, 'utf8'), 'utf8').digest('hex') : null;
    if ((hashBefore !== hashAfter) !== (write !== null)) {
      externalWrite = true;
      log('[scribe.post] 表文件的哈希变化与本次写回执不符（判红）');
    }

    const result: ScribeRoundReading = {
      ...base, rounds, stopped,
      applied: { entries: appliedEntries, revisions: appliedRevisions },
      rejected, lineErrors, write, externalWrite, reason,
    };
    log(`[scribe.post] 收：task=${taskId} rounds=${String(rounds)} stopped=${stopped}`
      + ` 新条目=${String(appliedEntries.length)} 沿革=${String(appliedRevisions.length)}`
      + ` 拒=${String(rejected.length)} 坏行=${String(lineErrors.length)}`
      + `${reason === null ? '' : ` 原因=${reason}`}`);
    return result;
  })();

  // 调用方拿 `{settled}` 就走：**不 await 在整理链里**（失败已经收在读数里，不会 reject）。
  return { taskId, settled };
}

/** 一条整表 id 清单（读数用；`findById` 的反向：给调用方核"这条在不在"）。 */
export function entryIn(state: CognitionState, id: string): boolean {
  return findById(state, id) !== undefined;
}
