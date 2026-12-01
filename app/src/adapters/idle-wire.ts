/**
 * adapters/idle-wire.ts —— **空闲循环的读写口**（唯一碰盘的地方〔B-27〕）
 *
 * ## 分工
 * `core/idle/**` 是纯编排（提示词、解析、循环、查期待回执），**零 I/O**；
 * 本件是它的装配侧：读期待账本／读回顾材料／把她说的话**真写盘**进 `turns/`（`origin:'idle'`）／
 * 把日记**走既有日记写口**（`core/memory/diary-write.ts:writeDiary`）。
 *
 * ## 三条硬口径（B-27 简报逐字）
 * 1. **真写盘、不改记录形状**：轮档一律走既有写口 `core/trace-store.ts:writeTurnFile`（同一份
 *    `turn-cache-schema.json` 尺子、同一轮号算法、同一保留口径），只**多一格** `origin:'idle'`；
 *    读取仍走既有读口（`listTurnFiles`／`readLastTurn`）⇒「可与真实对话同一读取器读出」。
 * 2. **日记不进痕迹面板**（#63）：只调 `writeDiary`（正文 `<day>.md` ＋ 记忆库一条 `kind='diary'`），
 *    本件**不产**任何 trace／读数条目。
 * 3. **查期待只读**：本件只读账本（`readExpectationStore`），回执由 `core/idle/expectation-tool.ts` 造。
 *
 * ## 一处如实登记的构造（不是所有者裁定）
 * 空闲回合**没有刺激进场** ⇒ 轮档的 `pushes` 五维写 **0**（「没有推动」是这一回合的事实，不是补默认值），
 * `shock` 写 `fired:null`（**判不了**，不当「无冲击」），`composed` 取**断面当时的水平**（`character.emotion`）。
 * 为什么必须写：`app/data/turn-cache-schema.json` 把 `pushes`／`composed` 列为必含且非空——不写就落不了盘。
 * 这一条在 `app/reports/REVIEW-B27-idle-loop.md`「真写盘」一段里也写明。
 *
 * ## 触发秒数（**已废止**〔B-33〕）
 * 旧口径：spec `team/spec-idle-loop.md` §五③「空闲多久触发（设计未载；现值 1800 秒，团队构造）」。
 * `team/DECISIONS-xinyun.md` #70③ 逐字「空闲阈值　**不要固定间隔**（改由状态腿决定）」⇒ 自主行动的时机改由
 * `core/self-act.ts:selfActLegsOf`（时间腿／情绪腿）判；本件保留 `IDLE_TRIGGER_SECONDS` **只作留档**，
 * 产品链上已无调用者（装配改用 `selfActGateOf`）。
 *
 * ## B-33 新增的三个口（都在本件，纯搬运）
 * - `readSelfActBehaviorConfig`：读 `app/data/self-act-config.json`（日记「下午或晚上」「每天最多一篇」的数值）；
 * - `diariesTodayOf`：今天写过几篇日记（判据＝当天那份 `<dayKey>.md` 在不在；数不出来就抛，不按 0 顶）；
 * - `selfActGateOf`／`rateMemoryOf`：时机端口的两个输入（两条腿 ＋ 记忆面）。
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';

import { expectationToolDeclaration, EXPECTATION_TOOL_ID, lookupExpectations, missingLedgerLookup, type ExpectationLookup, type ExpectationRow } from '../core/idle/expectation-tool.js';
import { appendAbsenceAction } from './absence-wire.js';
import { IDLE_ORIGIN } from '../core/idle/limits.js';
import {
  localDayKeyOf, parseSelfActBehaviorConfig, type SelfActBehaviorConfig,
} from '../core/idle/behaviors.js';
import { selfActLegsOf, type IntentSnapshot, type SelfActConfig, type SelfActLegsReading } from '../core/self-act.js';
import type { ProactiveAxes } from '../core/proactive-rate.js';
import type { RateMemory } from '../core/proactive-rate.js';
import type { IdleReviewBlock } from '../core/idle/materials.js';
import { createFsDiaryWrites, diaryPath, writeDiary, type DiaryRun, type DiarySource } from '../core/memory/diary-write.js';
import { readLastTurn, TurnContext, type LastTurnReading } from '../core/turn-context.js';import { listTurnFiles, writeTurnFile, type TurnWriteReceipt } from '../core/trace-store.js';
import { EXPECTATION_STORE_FILE, readExpectationStore } from './expectation-wire.js';

/** 产品落点（与 `adapters/turn-assembly.ts:RUNTIME_TURNS_DIR`／`core/memory/diary-write.ts:RUNTIME_DIARY_DIR` 同值；本件只作常量，不当缺省）。 */
export const IDLE_TURNS_DIR = 'app/runtime/turns';
export const IDLE_DIARY_DIR = 'app/runtime/diary';
export const IDLE_MEMORY_FILE = 'app/runtime/memory.json';
export const IDLE_COGNITION_FILE = 'app/runtime/cognition.json';
export const IDLE_EXPECTATION_FILE = EXPECTATION_STORE_FILE;

const fail = (message: string): never => { throw new Error(`[idle-wire] ${message}`); };
const isObj = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

/** 读 JSON（缺文件 ⇒ `undefined`；坏 JSON ⇒ 抛）。 */
function readJsonMaybe(file: string): unknown {
  if (!existsSync(file)) return undefined;
  try {
    return JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/u, '')) as unknown;
  } catch (error) {
    fail(`${file}：解析失败（${error instanceof Error ? error.message : String(error)}）`);
  }
}

/* ────────────────────────── 一、查期待（只读） ────────────────────────── */

/** 账本读入回执：`present=false` ⇔ 缺件（不许编：回执走 `missingLedgerLookup`）。 */
export interface IdleLedgerRead {
  readonly present: boolean;
  readonly rows: readonly ExpectationRow[];
  readonly path: string;
}

/** 读期待账本（`readExpectationStore` 是既有读口：坏形状抛，不静默丢）。 */
export function readIdleLedger(file: string = IDLE_EXPECTATION_FILE): IdleLedgerRead {
  const present = existsSync(file);
  if (!present) return { present: false, rows: [], path: file };
  return { present: true, rows: readExpectationStore(file) as unknown as readonly ExpectationRow[], path: file };
}

/** 「查期待」的一次实跑（缺件 ⇒ `还没有在等什么`；有账本 ⇒ 按到期升序）。 */
export function lookupIdleExpectations(input: {
  readonly nowMs: number;
  readonly file?: string;
  readonly includeMissed?: boolean;
}): ExpectationLookup & { readonly ledgerPresent: boolean; readonly path: string } {
  const file = input.file ?? IDLE_EXPECTATION_FILE;
  const ledger = readIdleLedger(file);
  if (!ledger.present) return { ...missingLedgerLookup(), ledgerPresent: false, path: file };
  const lookup = lookupExpectations({
    records: ledger.rows,
    nowMs: input.nowMs,
    ...(input.includeMissed === undefined ? {} : { includeMissed: input.includeMissed }),
  });
  return { ...lookup, ledgerPresent: true, path: file };
}

/* ────────────────────────── 二、回顾材料 ────────────────────────── */

/** 认知槽的中文标题（槽名 → 人话；不认识的槽名原样用槽名）。 */
const COGNITION_TITLES: Readonly<Record<string, string>> = {
  self: '她自己的认知', user: '她对他的看法', aboutHim: '她对他的看法', work: '她的事', notes: '她的零碎笔记', world: '她对身边世界的认知',
};

/** 回顾一块材料的读入面（全部路径可注入；缺文件 ⇒ 该块写「没读到」，不编内容）。 */
export interface IdleReviewSources {
  readonly cognitionFile?: string;
  readonly memoryFile?: string;
  readonly diaryDir?: string;
  /** 心云取最近几条（缺省 5；呈现用，不是产品参数）。 */
  readonly memoryRecent?: number;
  /** 日记取多少字（缺省 400；呈现用）。 */
  readonly diaryChars?: number;
}

/** 回顾材料：认知层／心云／日记（spec §三「已存在：查认知层／查心云／查日记／查说法」中的前三样，说法本批未接）。 */
export function readIdleReviewBlocks(sources: IdleReviewSources = {}): readonly IdleReviewBlock[] {
  const blocks: IdleReviewBlock[] = [];
  const cognitionFile = sources.cognitionFile ?? IDLE_COGNITION_FILE;
  const memoryFile = sources.memoryFile ?? IDLE_MEMORY_FILE;
  const diaryDir = sources.diaryDir ?? IDLE_DIARY_DIR;

  // 认知层：`slots.<槽>[{text}]`
  const cognition = readJsonMaybe(cognitionFile);
  if (cognition === undefined) {
    blocks.push({ title: '认知层', text: `（没读到：${cognitionFile} 不在）` });
  } else {
    const slots = isObj(cognition) && isObj(cognition['slots']) ? cognition['slots'] : null;
    const lines: string[] = [];
    if (slots !== null) {
      for (const [name, rows] of Object.entries(slots)) {
        if (!Array.isArray(rows)) continue;
        const texts = rows.map((row) => (isObj(row) && typeof row['text'] === 'string' ? row['text'].trim() : '')).filter((text) => text !== '');
        if (texts.length === 0) continue;
        lines.push(`【${COGNITION_TITLES[name] ?? name}】`, ...texts.map((text) => `- ${text}`));
      }
    }
    blocks.push({ title: '认知层', text: lines.length === 0 ? `（${cognitionFile} 里没有可读的条目）` : lines.join('\n') });
  }

  // 心云：`entries[]` 最近 N 条原文
  const memory = readJsonMaybe(memoryFile);
  if (memory === undefined) {
    blocks.push({ title: '心云', text: `（没读到：${memoryFile} 不在）` });
  } else {
    const rows = isObj(memory) && Array.isArray(memory['entries']) ? (memory['entries'] as readonly unknown[]) : [];
    const recent = Math.max(0, Math.trunc(sources.memoryRecent ?? 5));
    const texts = rows
      .map((row) => {
        if (!isObj(row)) return '';
        const text = row['text'];
        if (typeof text === 'string') return text.trim();
        const quote = row['quote'];
        return typeof quote === 'string' ? quote.trim() : '';
      })
      .filter((text) => text !== '')
      .slice(-recent);
    blocks.push({ title: '心云', text: texts.length === 0 ? `（${memoryFile} 里没有可读的条目）` : texts.map((text) => `- ${text}`).join('\n') });
  }

  // 日记：最近一篇的前若干字
  const days = existsSync(diaryDir)
    ? readdirSync(diaryDir, { withFileTypes: true }).filter((entry) => entry.isFile() && /^\d{4}-\d{2}-\d{2}\.md$/u.test(entry.name)).map((entry) => entry.name).sort()
    : [];
  const lastDay = days[days.length - 1];
  if (lastDay === undefined) {
    blocks.push({ title: '日记', text: `（${diaryDir} 里还没有日记）` });
  } else {
    const text = readFileSync(`${diaryDir}/${lastDay}`, 'utf8').replace(/^\uFEFF/u, '').trim();
    const chars = Math.max(1, Math.trunc(sources.diaryChars ?? 400));
    const head = [...text].slice(0, chars).join('');
    blocks.push({ title: `日记（${lastDay.slice(0, 10)}）`, text: head === text ? head : `${head}……` });
  }
  return blocks;
}

/** 材料里那段「查期待」工具声明（与 `core/idle/materials.ts` 用的是同一份字面）。 */
export function idleExpectationToolLine(): string {
  return expectationToolDeclaration();
}

/* ────────────────────────── 三、真写盘：她说的话 ⇒ turns/ ────────────────────────── */

/** 写一条空闲消息要什么（断面只取四样：情绪水平、派生量、世界天气／时段、当时时刻）。 */
export interface IdleSnapshotSlice {
  readonly emotion: Readonly<Record<string, number>>;
  readonly derived: Readonly<Record<string, number>>;
  readonly weather: string | null;
  readonly daypart: string | null;
}

/** `composed` 必含的六维（`app/data/turn-cache-schema.json:stages.composed.fields` 里 required 的那六个）。 */
const COMPOSED_REQUIRED = ['emo_joy', 'emo_sadness', 'emo_acceptance', 'emo_disgust', 'emo_fear', 'emo_anger'] as const;
/** `pushes` 必含的五维（同 schema `stages.pushes`；`emo_acceptance` 不是推动维、`emo_surprise` 待定）。 */
const PUSH_REQUIRED = ['emo_joy', 'emo_sadness', 'emo_disgust', 'emo_fear', 'emo_anger'] as const;

/** 从断面切片造一份**空闲回合**的轮档对象（形状＝既有 `TurnContext.toJSON()`，另加一格 `origin`）。 */
export function idleTurnRecordOf(input: {
  readonly message: string;
  readonly atEpochSeconds: number;
  readonly slice: IdleSnapshotSlice;
}): Record<string, unknown> {
  const { message, atEpochSeconds, slice } = input;
  if (typeof message !== 'string' || message.trim() === '') fail('一条消息不许是空的（空气泡不写盘）');
  if (!Number.isFinite(atEpochSeconds)) fail(`atEpochSeconds 必须是有限数（实得 ${JSON.stringify(atEpochSeconds)}）`);
  const input_ = {
    what: message,
    atEpochSeconds,
    who: { kind: 'role', speaker: '她' },
    where: {
      weather: slice.weather,
      daypart: slice.daypart,
    },
  };
  const fingerprint = createHash('sha256').update(JSON.stringify(slice), 'utf8').digest('hex');
  const ctx = new TurnContext(-1, input_, fingerprint); // 轮号由 writeTurnFile 指派（既有算法，本件不自算）
  // 断面缺天气／时段 ⇒ 值写 null ＋ 码 not_loaded（schema 只许这一码；不写 'missing'）
  if (slice.weather === null) ctx.setNull('input.where.weather', 'not_loaded', '断面 world.weather 缺');
  if (slice.daypart === null) ctx.setNull('input.where.daypart', 'not_loaded', '断面 world.daypart 缺');
  for (const dim of PUSH_REQUIRED) ctx.setPush(dim, 0); // 空闲回合没有刺激进场 ⇒ 推动量 0（见文件头「一处如实登记的构造」）
  for (const dim of COMPOSED_REQUIRED) {
    const value = slice.emotion[dim];
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      fail(`断面 character.emotion 缺 ${dim}（空闲回合的 composed 取断面当时的水平；缺就写不了完整轮档，不按 0 顶）`);
    }
    ctx.setComposed(dim, value);
  }
  for (const [dim, value] of Object.entries(slice.derived)) if (Number.isFinite(value)) ctx.setDerived(dim, value);
  const arousal = slice.derived['arousal'] ?? slice.derived['emo_arousal'];
  if (typeof arousal === 'number' && Number.isFinite(arousal)) ctx.setArousal(arousal);
  ctx.setShock({
    fired: null, maxRatio: null, maxPush: 0, thresholds: null,
    gaps: ['空闲回合：没有刺激进场 ⇒ 没有推动量 ⇒ 冲击判不了（不按「无冲击」冒充）'],
  });
  return { ...(ctx.toJSON() as Record<string, unknown>), origin: IDLE_ORIGIN };
}

/** 一条写盘回执（`turn` 从落点文件名读，不自算）。 */
export interface IdleMessageWritten {
  readonly message: string;
  readonly turn: number;
  readonly path: string;
  readonly origin: string;
  readonly receipt: TurnWriteReceipt;
}

/**
 * **真写盘**：她的每一句话写成一份轮档 `<turnsDir>/<turn>.json`（`origin:'idle'`）。
 * 走既有写口 `writeTurnFile`（schema 校验／轮号算法／拒绝覆写历史都在那边），本件不自己 `writeFileSync`。
 */
export function writeIdleMessages(input: {
  readonly messages: readonly string[];
  readonly turnsDir: string;
  readonly atEpochSeconds: number;
  readonly slice: IdleSnapshotSlice;
}): readonly IdleMessageWritten[] {
  const out: IdleMessageWritten[] = [];
  for (const message of input.messages) {
    const record = idleTurnRecordOf({ message, atEpochSeconds: input.atEpochSeconds, slice: input.slice });
    const receipt = writeTurnFile(input.turnsDir, record);
    const turn = Number(receipt.path.slice(receipt.path.lastIndexOf('/') + 1).replace(/\.json$/u, ''));
    out.push({ message, turn, path: receipt.path, origin: IDLE_ORIGIN, receipt });
  }
  return out;
}

/** 用**既有读口**把刚写的轮档读回来（证明「可与真实对话同一读取器读出」）。 */
export function readIdleTurns(turnsDir: string): { readonly count: number; readonly files: readonly { readonly turn: number; readonly path: string }[]; readonly last: LastTurnReading } {
  return { count: listTurnFiles(turnsDir).length, files: listTurnFiles(turnsDir), last: readLastTurn(turnsDir) };
}

/* ────────────────────────── 四、真写盘：日记走既有写口 ────────────────────────── */

/** 回顾到的东西都没有时，喂给日记写口的那一条来源（**描述事实**，不是编的记忆）。 */
export const IDLE_DIARY_SOURCE_WHEN_EMPTY = '（这次空闲循环里没有想起具体的事，只是写了日记）';

/** 一次空闲日记的产物：日记写口回执 ＋ 落点 ＋ 〔B-24〕动作留痕（`写了日记。`）的回执。 */
export interface IdleDiaryWritten {
  readonly run: DiaryRun;
  readonly diaryDir: string;
  readonly memoryFile: string;
  /** 〔B-24〕动作留痕回执；`null`＝这一篇没写成（没发生过的日记不留痕）。 */
  readonly actionTrace: { readonly id: string; readonly text: string; readonly landed: 'added' | 'exists' } | null;
}

/**
 * **日记走既有写口**：`core/memory/diary-write.ts:writeDiary`（形状判据／`<day>.md`／记忆库一条 `kind='diary'`／
 * 巩固全在那边）。她这次写的正文作为**模型口**喂进去——既不另开一条写链，也不绕过「3–5 句／第一人称」判据。
 *
 * 〔B-24／`DECISIONS #66` ②〕**写日记 ⇒ 同时落一条动作留痕 `写了日记。`**：那条留痕由**日记写口自己**落
 * （`core/memory/diary-write.ts` 的 `memoryDocumentAfter` 一次写两行：日记条目 ＋ 动作记录；只记「她写了日记」，
 * **不带日记正文**）——所以这里**不重复写**，只做一次「它在不在盘上」的回读（`appendAbsenceAction` 按 id 幂等：
 * 已在 ⇒ `landed:'exists'`，一格不改）。
 */
export async function writeIdleDiary(input: {
  readonly dayKey: string;
  readonly text: string;
  readonly fresh: readonly DiarySource[];
  readonly memoryFile: string;
  readonly diaryDir: string;
  readonly dayEndSeconds: number;
}): Promise<IdleDiaryWritten> {
  const fresh = input.fresh.length === 0
    ? [{ id: `idle-diary-${input.dayKey}`, text: IDLE_DIARY_SOURCE_WHEN_EMPTY }]
    : input.fresh;
  const run = await writeDiary({
    dayKey: input.dayKey,
    taken: [],
    fresh,
    dayEndSeconds: input.dayEndSeconds,
    memoryFile: input.memoryFile,
    diaryDir: input.diaryDir,
    writes: createFsDiaryWrites({ diaryDir: input.diaryDir, memoryFile: input.memoryFile }),
    model: { complete: async (): Promise<string> => input.text },
  });
  // 〔B-24〕**回读这条留痕**：没写成 ⇒ `null`（没发生过的日记不留痕）；写成 ⇒ 盘上必须有那一条，缺就是真错（抛）。
  if (run.written) {
    const receipt = appendAbsenceAction({ action: 'diary', at: input.dayEndSeconds, memoryFile: input.memoryFile });
    return { run, diaryDir: input.diaryDir, memoryFile: input.memoryFile, actionTrace: { id: receipt.id, text: receipt.text, landed: receipt.landed } };
  }
  return { run, diaryDir: input.diaryDir, memoryFile: input.memoryFile, actionTrace: null };
}

/** 日记库条数（`entries[]` 长度；缺文件 ⇒ 0）；判据「日记库多 1 条」读它。 */
export function diaryLibraryCount(memoryFile: string): number {
  const raw = readJsonMaybe(memoryFile);
  if (raw === undefined) return 0;
  const rows = isObj(raw) && Array.isArray(raw['entries']) ? raw['entries'] : [];
  return rows.length;
}

/**
 * **已废止**〔B-33〕：空闲触发秒数（旧 ∶「空闲 1800 秒起一次循环」）。
 * `team/DECISIONS-xinyun.md` #70③ 逐字「空闲阈值　**不要固定间隔**（改由状态腿决定）」
 * ⇒ 自主行动的时机改由 `core/self-act.ts:selfActLegsOf`（两条腿）判，**装配不再读本常量**。
 * 常量留着只为留档（读数件要能对上旧账）；`idleTriggerSecondsOf` 同理，产品链上已无调用者。
 */
export interface IdleTriggerSeconds {
  readonly value: number;
  readonly source: string;
  readonly gap: string | null;
}
export const IDLE_TRIGGER_SECONDS: IdleTriggerSeconds = {
  value: 1800,
  source: 'team/spec-idle-loop.md §五③「现值 1800 秒，团队构造」（**已废止**，见上）',
  gap: 'B-33 起不再使用：时机由状态腿决定（DECISIONS #70③「不要固定间隔」）',
};

/* ────────────────── B-33：自主行动的两个行为（条件与候选） ────────────────── */

/** 行为条件的数据件（`app/data/self-act-config.json`；日记「下午或晚上」「每天最多一篇」的数值）。 */
export const SELF_ACT_CONFIG_FILE = 'app/data/self-act-config.json';

/** 读行为条件（缺文件／坏形状 ⇒ 由 `parseSelfActBehaviorConfig` 抛，带字段路径；不补默认值）。 */
export function readSelfActBehaviorConfig(file: string = SELF_ACT_CONFIG_FILE): SelfActBehaviorConfig {
  const raw = readJsonMaybe(file);
  if (raw === undefined) fail(`${file} 缺失（日记「下午或晚上」「每天最多一篇」的数值只在这个数据件里，代码不补默认值）`);
  return parseSelfActBehaviorConfig(raw);
}

/**
 * **今天已经写过几篇日记**（当地日键）。
 *
 * 判据＝日记库当天那份文件在不在（`core/memory/diary-write.ts:diaryPath`：一天一个 `<dayKey>.md`）。
 * 在 ⇒ 1 篇；不在 ⇒ 0 篇。**数不出来就抛**（不按 0 顶——按 0 顶会让「每天最多一篇」静默失效）。
 */
export function diariesTodayOf(input: {
  readonly at: number;
  readonly config: SelfActBehaviorConfig;
  readonly diaryDir: string;
}): number {
  const dayNumber = localDayKeyOf(input.at, input.config.diary.dayOffsetHours);
  const dayKey = new Date(dayNumber * 86_400_000).toISOString().slice(0, 10);
  return existsSync(diaryPath(input.diaryDir, dayKey)) ? 1 : 0;
}

/**
 * 记忆库 → 时间腿的输入（`RateMemory`：`id` ＋ 初始激活值 ＋ 上次提及时刻）。
 *
 * 只有**两格都是有限数**的条目才进时间腿（缺一格的演化占位是「料」，不是「淡化了的记忆」；
 * 这与 `adapters/proactive-refresh.ts:readRateMemory` 同一口径，本件不另立）。
 */
export function rateMemoryOf(memoryFile: string): readonly RateMemory[] {
  const raw = readJsonMaybe(memoryFile);
  if (raw === undefined) return [];
  const rows = isObj(raw) ? (['entries', 'memories'].map((key) => raw[key]).find((value) => Array.isArray(value)) ?? []) : [];
  const out: RateMemory[] = [];
  for (const row of rows as readonly unknown[]) {
    if (!isObj(row)) continue;
    const id = row['id'];
    const activation = row['activation'];
    const lastAt = row['lastAt'];
    if (typeof id !== 'string' || id === '') continue;
    if (typeof activation !== 'number' || !Number.isFinite(activation)) continue;
    if (typeof lastAt !== 'number' || !Number.isFinite(lastAt)) continue;
    // 〔B-39〕两格记忆分量，口径与 `adapters/proactive-refresh.ts:readRateMemory` 同一份（本件不另立）：
    // 级别缺 ⇒ 普通（未分级＝普通级）；强度 `arousal` 缺 ⇒ 该条不进时间腿（不拿 0 顶）。
    const levelRaw = row['consolidationLevel'];
    const level = levelRaw === '普通' || levelRaw === '重要' || levelRaw === '核心' ? levelRaw : '普通';
    const arousal = row['arousal'];
    const intensity = typeof arousal === 'number' && Number.isFinite(arousal) && arousal >= 0 && arousal <= 1 ? arousal : null;
    if (intensity === null) continue;
    out.push({ id, initialActivation: activation, lastMentionedAt: lastAt, level, intensity });
  }
  return out;
}

/**
 * **时机**端口：给「此刻」，回两条腿的读数（`core/self-act.ts:selfActLegsOf`）。
 * 断面／记忆／配置**每次都现取**（判定是纯函数，取数在装配侧）。
 */
export function selfActGateOf(sources: {
  readonly snapshot: () => IntentSnapshot;
  readonly memory: () => readonly RateMemory[];
  readonly config: SelfActConfig;
  /** 〔B-39〕四根人格轴（现取；缺 ⇒ 抛，不按 0.5 顶）。 */
  readonly axes: () => ProactiveAxes;
}): (at: number) => SelfActLegsReading {
  return (at: number): SelfActLegsReading => selfActLegsOf({
    snapshot: sources.snapshot(),
    memory: sources.memory(),
    now: at,
    config: sources.config,
    axes: sources.axes(),
  });
}

/** 〔B-24〕本件对痕迹面板的贡献：**只有一句动作留痕**（`写了日记。`），**没有一个字**来自日记正文。 */
export const IDLE_TRACE_NOTE = '日记正文不产痕迹条目（#63）；写成之后只落一条动作留痕「写了日记。」（#66 ②，core/absence/action.ts）';

/** 工具 id 二次导出（读数件里核「查期待」用的是同一个 id）。 */
export const IDLE_EXPECTATION_TOOL_ID = EXPECTATION_TOOL_ID;
