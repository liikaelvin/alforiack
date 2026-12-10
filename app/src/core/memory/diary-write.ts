/**
 * core/memory/diary-write.ts —— **R2 日记**（日切写前一天 · 3–5 句第一人称 · 进记忆一条 · 挂巩固）
 *
 * 口径来源（简报 R2，非本件自定）：
 * - **何时**：`day_rollover` 时写**前一天**的日记（`dayKey` 由调用方按 `refresh.ts` 的 `dayRolledOver` 给出）；
 * - **写什么**：只用**当天被取进材料的记忆**（`taken`）＋**当天新增的回忆**（`fresh`）；两者都空 ⇒ **不写**（不硬凑）；
 * - **谁写**：本地模型（懒代理 `http://127.0.0.1:8089`），提示词要求「第一人称、3–5 句、只写当天、不编造」；
 * - **存哪**：`app/runtime/diary/<YYYY-MM-DD>.md`；
 * - **是否进记忆**：**进一条** `kind='diary'`／`tier='long'`／`what`＝日记摘要／`when`＝当日 23:59／`tokens` 由词元抽取（`extractTokens`，
 *   与 `§2.3` 同源，不另立抽取器）；
 * - **巩固挂在这**：写完日记**顺带调 `consolidateOnDiary`**（M-06，W1 已有），当天被取进材料的那批各再加固一次。
 *
 * ## 缺依据 / 团队构造（不写成所有者裁定）
 * - **「当日 23:59」的时刻**：`dayKey` 是墙日字符串，反推时区是 gap（`evolution.ts` 的 `dayAnchorOf` 已标同一 gap）⇒ 本件
 *   **要求调用方显式给 `dayEndSeconds`**（该日 23:59 的 unix 秒），不猜时区、不取默认。
 * - **摘要怎么截**：简报只写「`what`＝日记摘要」，**长度未载** ⇒ 团队构造＝取**正文第一句**（不截字符数、不写死长度）。
 * - **「超长」判据**：简报只给「3–5 句」⇒ 超长＝**句数 > 5**；**单句字符上限未载 ⇒ 未实现**（如实登记在 `gaps`）。
 * - **第一人称**：判据＝正文含「我」（简报「第一人称」；词形未细载，只认这一个自指词）。
 * - **巩固落盘不归本件**：本件只调 `consolidateOnDiary`（纯函数）并把结果交回；写回 `memory.json` 用 W1 既有的
 *   `writeEvolutionFields`（`adapters/memory-store.ts`）——**不新增第二个演化写入口**。
 *
 * 纯纪律：不写断面数值字段；本件只碰 `memory.json` 的 `entries[]`（**追加**一条日记条目）与 `app/runtime/diary/*.md`。
 *
 * ## D3 追加（落盘／进记忆／挂巩固三件事补齐；旧段一字未删）
 * 简报 D3 原文：「`runtime/diary/<日期>.md`（一天一个文件，覆盖前先备份旧版）；进记忆一条：`kind='diary'`、
 * `tier='long'`、`what`＝日记摘要（≤60 字）、`when`＝当日 23:59、带 `source:'diary:<日期>'`；写完日记顺带
 * 对当天被取进材料的记忆各加固一次（`consolidateOnDiary`）」。
 * 改前缺的三处（照实登记，不是「已解决」）：
 * 1. **记忆条目没有 `source`**（简报点名要 `diary:<日期>`）——改后补上；
 * 2. **`what` 只取第一句、没有长度上限**（简报给「≤60 字」）——改后按**简报的 60**截断，截断时记 gap；
 * 3. **覆盖前不备份**（简报「覆盖前先备份旧版」）——改后覆盖前把旧版写到同目录 `<日期>.md.bak`。
 *    **备份落点／命名／留几版未载** ⇒ 团队构造：同目录同名 + `.bak`，只留上一版（多版编号未载，不发明）。
 *
 * 另补一件**接线缝**（D2 交办「接进触发链是 D3 的活」，且本件已说明产品入口未注入写入体）：
 * `createDiaryWritePort` 把 `writeDiary` 包成 `core/diary/trigger.ts:DiaryWritePort` 要求的形状
 * （`{date, now} → {path}`）：材料从记忆库现读、当日 23:59 由 `dayCut` 反推、模型口由调用方给。
 * **`core/diary/**` 不得 import `../memory/**`**（`app/selfcheck/import-graph.mjs` 机检），
 * 所以这一件只能落在本文件，不能落在 `core/diary/`。
 */
// 〔H37〕本件**不再有任何 fs 写调用**（`mkdirSync`／`writeFileSync`／`renameSync` 三条已随 `fsWriteText` 搬进
// `adapters/diary-write-fs.ts`）：判据①「模块侧（modules／subconscious／memory）无 fs 写调用」按字面执行。
import { existsSync, readFileSync } from 'node:fs';
// 〔H37〕fs 实现体只在**兼容路**用（`createDiaryWritePort` 没拿到注入口时）；本件只转调，不自己写盘。
// 〔deps-fix〕实现体已整体搬到 `core/persist/diary-write-fs.ts`（core 持久层，非 `memory/**`），
//   本件转调 core 同层实现；`adapters/diary-write-fs.ts` 保留为转发。
import { createFsDiaryWrites as createFsDiaryWritesWithPath } from '../persist/diary-write-fs.js';
import type { DiaryBackup, DiaryBackupRecord } from '../../ports/diary-backup.js';
import { consolidateOnDiary, type RecallEntry } from './evolution.js';
// 〔B-24〕写日记要同时落一条**动作留痕** `写了日记。`（`DECISIONS #66` ②）：形状与那句话的唯一来源。
import { actionRecordOf } from '../absence/action.js';
import { extractTokens } from './token-index.js';
// U2（§3.6）：日记的模型调用走统一层（`core/diary/prompt-call.ts`；本件只把材料与接线递过去，不拼提示词）。
// D2：正文形状判据（标题／列表／围栏）只有一份，在 `core/diary/diary-shape.ts`；本件两条路都复用它。
// **D3：这两个 import 刻意一条静态一条动态——为的是断掉初始化环**（见下）。
import { diaryShapeGaps } from '../diary/diary-shape.js';
import type { DiaryPromptEnv, DiaryPromptResult } from '../diary/prompt-call.js';

/* ── 〔H35·F4〕日记改走**注入的落盘口**（六处 fs 写全部经此口）────────────────────────────────
 * 改前：`writeDiary` 自己 `mkdirSync`／`writeFileSync` 正文、自己写 `.bak`、自己写 `memory.json`，
 * `diaryDir` 还带 `?? RUNTIME_DIARY_DIR` 自定位 ⇒ 模块侧写盘、落点由模块自己猜。
 * 改后（口径：F4「6 写点改缓存；`diaryDir` 自定位删除，改注入」）：
 * 1. **`diaryDir` 必注入**：不给 ⇒ `MissingDiaryWriteError`（点名 `WriteDiaryInput.diaryDir`），
 *    不再回退 `RUNTIME_DIARY_DIR`；该常量仍导出，只作**装配侧的产品路径常量**（同 `main.ts:CURSOR_FILE` 的处置）。
 * 2. **六处写点收进一个注入口 `DiaryWrites`**（正文／旧版备份／记忆库整份文档）：`writeDiary` 本体
 *    不再有任何 fs 写调用；`writes` 不给 ⇒ 抛并点名 `WriteDiaryInput.writes`。
 * 3. **产品路径**：装配点把 `DiaryWrites` 实现成 `main.io.writeDiaryText`／`main.io.writeTurn` 一族
 *    （`main.ts` 收口：原子写、单一写队列）⇒ 日记正文由 main 落盘。
 * 4. **兼容实现体**（本件导出、**不是默认值兜底**）：`createFsDiaryWrites` 把两口落成真 fs。
 *    只有**不接 main 的调用方**（`app/scripts/smoke-chain.mjs` 的 S4d、`app/scripts/soak.mjs` 的补写段，
 *    两处都不在本单写域）才用它；`createDiaryWritePort` 在没注入 `writes` 时会显式选它并**打一行告警**，
 *    **不静默**。产品装配必须注入 main 的实现，否则告警就是「日记没走 main」的读数。
 *
 * ## 〔H37〕备份改「独立加密操作日志」——本件这一侧改了什么（三处，都是**替换**不是补）
 * 1. **`.bak` 那条路已删**：改前 `writeDiary` 在覆盖前把旧版写到同目录 `<day>.md.bak`（`DiaryWrites.writeDiaryBackup`），
 *    `backupDiaryFile(path)` 是它的第二个调用点。owner 本轮裁定：「备份：是完整全细节的……但备份保留了完整的内容和操作痕迹」
 *    ⇒ 备份不再是「同目录里的一份副本」，而是**独立目录里的加密只追加操作日志**（`adapters/diary-vault.ts`；
 *    端口 `ports/diary-backup.ts`）。因此 `DiaryWrites` 少一格（`writeDiaryBackup`）、`DIARY_BACKUP_SUFFIX` 与
 *    `backupDiaryFile` 一并删除 —— 旧口径的**唯一**实现方是本文件自己，删除没有第二处受影响
 *    （调用点 `core/modules/due-settlement.ts:670` 同单改走端口）。
 * 2. **`fsWriteText` 搬进 `adapters/diary-write-fs.ts`**（判据①按字面执行：`memory/**` 里 0 处 fs 写 API 调用）。
 *    本件保留导出名 `createFsDiaryWrites` 与 2 参形状，但只是**转调**，并把日键判据 `diaryPath` 作为注入交进去
 *    （判据只有一份，不复制那条正则）。
 * 3. **备份记录由调用方注入**：`WriteDiaryInput.backup`／`DiaryWritePortOptions.backup` 是可选格
 *    （`DiaryBackupSink`＝端口＋事件时刻）。给了 ⇒ **先留痕迹再动活体**（先 append 备份，再写正文）；
 *    备份写失败 ⇒ 真抛（`VaultWriteError`），活体不动。不给 ⇒ 不产备份记录（装配少装一格时这样安静会留读数，
 *    由 `core/modules/due-settlement.ts` 的空白日路径**必注入**兜住那一侧）。
 */

/** 日记落点（简报口径原样）。**只作装配侧的产品路径常量**——本件不再拿它当缺省（F4 删自定位）。 */
export const RUNTIME_DIARY_DIR = 'app/runtime/diary';

/**
 * **注入的落盘口**（F4）：日记相关的 fs 写全部经这两个口，本件自己不找落点、不自己写盘。
 * 实现方在装配点（`adapters/ui-api-wired.ts` 一类的唯一装配处）给：产品实现＝`main.io` 的落盘队列。
 * 〔H37〕**旧版备份那一口（`writeDiaryBackup`）已删**：备份改走 `ports/diary-backup.ts` 的只追加操作日志，
 * 不再有「同目录 `.bak`」这条产品路径。
 */
export interface DiaryWrites {
  /** 日记正文（`<diaryDir>/<day>.md`）；`day` 是 `YYYY-MM-DD` 日键，落点由实现方决定。 */
  readonly writeDiaryText: (day: string, text: string) => void;
  /** 记忆库**整份文档**（本件只读＋追加一条，落盘归实现方——不新增第二个记忆库写入口）。 */
  readonly writeMemoryDocument: (value: Record<string, unknown>) => void;
}

/** 缺注入的错误：**点名缺哪一格**（`field`），不兜底、不静默。 */
export class MissingDiaryWriteError extends Error {
  readonly field: string;
  constructor(field: string) {
    super(`日记落盘缺注入：${field}（本件不取默认值、不自定位路径；装配点须注入 main.io 的实现）`);
    this.name = 'MissingDiaryWriteError';
    this.field = field;
  }
}

/** `diaryDir` 必注入：空／缺 ⇒ 抛（删掉改前的 `?? RUNTIME_DIARY_DIR`；常量留给装配侧，不当缺省）。 */
function requireDiaryDir(dir: string | undefined): string {
  if (dir === undefined || dir.trim() === '') throw new MissingDiaryWriteError('WriteDiaryInput.diaryDir');
  return dir;
}

/** `writes` 必注入：缺 ⇒ 抛（`writeDiary` 本体不许自己写盘）。 */
function requireWrites(writes: DiaryWrites | undefined): DiaryWrites {
  if (writes === undefined) throw new MissingDiaryWriteError('WriteDiaryInput.writes');
  return writes;
}

/**
 * **兼容实现体**（转调，本件**不含 fs 调用**）：把 `DiaryWrites` 两口落成真盘。**不是缺省值兜底**——
 * 是给不接 main 编排的调用方（门禁脚本／自测）显式选用的实现体；产品装配必须注入 `main.io` 的实现。
 * 〔H37〕实现体在 `core/persist/diary-write-fs.ts`（〔deps-fix〕自 adapters 搬入；判据①：`memory/**` 里 0 处 fs 写 API 调用）。
 * 日键判据 `diaryPath` 由本件**注入**进去（判据只留一份，实现体不复制那条正则）。
 */
export function createFsDiaryWrites(options: { readonly diaryDir: string; readonly memoryFile: string }): DiaryWrites {
  const dir = requireDiaryDir(options.diaryDir);
  return createFsDiaryWritesWithPath({ diaryDir: dir, memoryFile: options.memoryFile, pathOf: diaryPath });
}
/** 记忆条目的类型标记（简报原文 `kind='diary'`）。 */ export const DIARY_KIND = 'diary';
/** 简报「3–5 句」——两端都在简报里，本件不另设阈值。 */
export const DIARY_SENTENCE_MIN = 3, DIARY_SENTENCE_MAX = 5;
/** 简报「第一人称」的唯一判据字符。 */ export const DIARY_SELF = '我';
/** 简报 D3「`what`＝日记摘要（**≤60 字**）」——上限出自简报，本件不另设。 */
export const DIARY_WHAT_MAX_CHARS = 60;
/** 简报 D3「`when`＝**当日 23:59**」⇒ 23:59:00 距当日切点的秒数（23×3600＋59×60）；不是新阈值，是把「23:59」写成秒。 */
export const DIARY_DAY_END_SECONDS = 23 * 3600 + 59 * 60;
/** 简报 D3「带 `source:'diary:<日期>'`」的前缀（格式逐字取简报）。 */
export const DIARY_SOURCE_PREFIX = 'diary:';
/** 一天＝86400 秒（日界换算用；不是可调阈值）。 */
const SECONDS_PER_DAY = 86_400;

/** 本地模型口（只要求一个 `complete`；地址/模型名/预算归调用方，本件不造）。 */
export interface DiaryModel { complete(prompt: string): Promise<string> }
/** 一条来源记忆：`id` 用于巩固，`text` 只用于提示词。
 *  **D3**：`taken` 里要参与巩固的那些条目须是**合回忆尺子的整条**（`consolidateOnDiary` 要 `activation`／`recallCount`／
 *  `weight`，缺即抛、不补默认）——`writeDiary` 只读 `id`／`text`，其余键原样随行传入（`core/memory/evolution.ts` 的
 *  `fieldNum` 缺席即抛就是这条判据的执行者）。 */
export interface DiarySource { readonly id: string; readonly text: string }
/** 巩固口：入参是**当天被取进材料的那批整条**（缺省实现直接转 `consolidateOnDiary`）。 */
export type DiaryConsolidator = (entries: readonly DiarySource[], anchor: number) => readonly RecallEntry[];
/** 一次日记的结果：写没写、落在哪、记忆里那条、巩固了哪些、以及如实交回的 gaps。 */
export interface DiaryRun {
  readonly written: boolean; readonly path: string | null; readonly entryId: string | null;
  readonly what: string | null; readonly tokens: readonly string[];
  readonly consolidated: readonly string[]; readonly gaps: readonly string[]; readonly reason: string;
}
export interface WriteDiaryInput {
  /** **前一天**的日键（`YYYY-MM-DD`）。 */
  readonly dayKey: string;
  /** 当天被取进材料的记忆（提示词来源 ＋ 巩固对象）。 */
  readonly taken: readonly DiarySource[];
  /** 当天新增的回忆（只进提示词）。 */
  readonly fresh: readonly DiarySource[];
  /** 该日 23:59 的 unix 秒（口径由调用方给：时区反推是 gap）。 */
  readonly dayEndSeconds: number;
  readonly memoryFile: string;
  /** **必注入**（F4 删自定位）：日记落点目录；缺 ⇒ `MissingDiaryWriteError`（不回退 `RUNTIME_DIARY_DIR`）。 */
  readonly diaryDir: string;
  /** **必注入**（F4）：六处 fs 写全部经此口；缺 ⇒ `MissingDiaryWriteError`（本件自己不写盘）。
   *  类型上留可选是**过渡**：调用方 `core/modules/due-settlement.ts` 不在本单写域（改它的调用点会让 S2 红），
   *  它今天没交这一格 ⇒ 走到日切写日记时会**抛并点名**（`WriteDiaryInput.writes`），由该件所有者补注入。 */
  readonly writes?: DiaryWrites;
  /**
   * 〔H37〕**备份端口＋事件时刻**（`ports/diary-backup.ts` 的实现由装配点注入）。
   * 给了 ⇒ 每次写正文前先 append 一条 `event:'write'` 的全文快照（**先留痕迹再动活体**；
   * 备份写失败 ⇒ 真抛，正文不动）。不给 ⇒ 本件不产备份记录（**不静默兜底到 `.bak`**：那条路已删）。
   * 为什么自带 `at`：本件没有时基（`WriteDiaryInput` 里只有 `dayEndSeconds`＝该日 23:59，**不是**事件时刻），
   * 让本件读钟就是自定数值 ⇒ 时刻一律由调用方给。
   */
  readonly backup?: DiaryBackupSink;
  readonly model: DiaryModel;
  /** 巩固函数（缺省＝`evolution.consolidateOnDiary`；桩自测在此注入计数器）。
   *  `taken` 须是**合回忆尺子的整条**（`consolidateOnDiary` 要 `activation`／`recallCount`；缺即抛，不补默认）。 */
  readonly consolidate?: DiaryConsolidator;
  /** 词元抽取（缺省＝`token-index.extractTokens`，§2.3 同源）。 */
  readonly tokensOf?: (text: string) => readonly string[];
  /**
   * **U2（§3.6）**：日记这一次调用走**统一调用层**（`core/diary/prompt-call.ts:composeDiaryWithPrompt`，
   * `kind='diary'`，记录落缓存 `prompts` 片区，3–5 句／第一人称由统一层校验）。
   * 不给 ⇒ 保留改前原路（`model.complete(diaryPrompt(...))`＋本件 `diaryVerdict`）。三个外来值（模型名／
   * 毫秒源／记录写口）由入口适配层造（`adapters/prompt-env.ts`），本件不造默认值。
   */
  readonly prompts?: DiaryPromptEnv;
}

const bagOf = (value: unknown): Record<string, unknown> | null =>
  typeof value === 'object' && value !== null && !Array.isArray(value) ? value as Record<string, unknown> : null;
const DAY_KEY = /^(\d{4})-(\d{2})-(\d{2})$/u;

/** 日记文件路径；日键形不符 ⇒ 抛（不猜日期、不拿今天顶）。 */
export function diaryPath(dir: string, dayKey: string): string {
  if (!DAY_KEY.test(dayKey)) throw new Error(`日记日键只认 'YYYY-MM-DD'，收到 ${JSON.stringify(dayKey)}`);
  return `${dir}/${dayKey}.md`;
}

/** 提示词（口径都在简报里；材料为空的那一段整块不出现，不塞占位）。 */
export function diaryPrompt(dayKey: string, taken: readonly DiarySource[], fresh: readonly DiarySource[]): string {
  const block = (title: string, rows: readonly DiarySource[]): string[] =>
    rows.length === 0 ? [] : [title, ...rows.map((row) => `- ${row.text}`)];
  return [
    `今天是 ${dayKey}，写这一天的日记。`,
    ...block('当天被取进材料的记忆：', taken),
    ...block('当天新增的回忆：', fresh),
    `要求：第一人称（我）；3–5 句；只写 ${dayKey} 这一天已经发生的事；不编造材料里没有的内容。`,
    '只输出日记正文：不要标题、不要列表、不要解释。',
  ].join('\n');
}

/** 句数＝按 `。！？!?` 切开后的非空段数（渲染形态，简报未载；只用于判「3–5 句」）。 */
const sentencesOf = (text: string): readonly string[] =>
  text.split(/[。！？!?]+/u).map((part) => part.trim()).filter((part) => part !== '');

/** 模型输出的合规判定：**空／句数不在 3–5／第一人称错／有标题或列表 ⇒ 不合规**（不合规就不写、记 gap）。 */
export function diaryVerdict(raw: string): { readonly ok: boolean; readonly text: string; readonly sentenceCount: number; readonly gaps: readonly string[] } {
  const text = raw.trim();
  if (text === '') return { ok: false, text, sentenceCount: 0, gaps: ['模型输出为空 ⇒ 不写日记'] };
  const parts = sentencesOf(text), count = parts.length, gaps: string[] = [];
  if (count < DIARY_SENTENCE_MIN) gaps.push(`句数 ${String(count)} < ${String(DIARY_SENTENCE_MIN)} 句（简报 3–5 句）⇒ 不写`);
  if (count > DIARY_SENTENCE_MAX) gaps.push(`句数 ${String(count)} > ${String(DIARY_SENTENCE_MAX)} 句＝超长（简报 3–5 句）⇒ 不写；单句字符上限未载，未实现`);
  if (!text.includes(DIARY_SELF)) gaps.push(`第一人称错：正文不含「${DIARY_SELF}」⇒ 不写`);
  // D2：标题／列表／围栏（判法在 `core/diary/prompt-call.ts:diaryShapeGaps`，本件不另立一份）。
  gaps.push(...diaryShapeGaps(text).map((gap) => `${gap} ⇒ 不写`));
  return { ok: gaps.length === 0, text, sentenceCount: count, gaps };
}

/** 摘要＝正文**第一句**（团队构造：简报只写「摘要」，长度未载 ⇒ 不截字符、只取首句）。 */
export function diaryWhat(text: string): string {
  const first = sentencesOf(text)[0];
  return first === undefined ? text : first;
}

/**
 * 摘要**按码点**取到简报的 60 字上限（D3）：基底仍是第一句（`diaryWhat`，本件既有口径），
 * 超过 `DIARY_WHAT_MAX_CHARS` 就截断并回报 `clipped`（**截断这件事要如实交回，不静默**）。
 * 注：`diaryWhat` 本身一字未改（`core/memory/handlers/diary.ts` 的 `diary.what` 仍取第一句，行为不变）。
 */
export function diarySummary(text: string): { readonly what: string; readonly clipped: boolean } {
  const base = diaryWhat(text), points = Array.from(base);
  if (points.length <= DIARY_WHAT_MAX_CHARS) return { what: base, clipped: false };
  return { what: points.slice(0, DIARY_WHAT_MAX_CHARS).join(''), clipped: true };
}

/* ── 〔H37〕备份记录的形状（只**造记录**，不落盘；落盘＝端口 `ports/diary-backup.ts` 的实现）────────
 * 判据③要「写一篇→涂改→删除，备份里三件全在，且删除前全文可从备份恢复」⇒ 每件事各有**唯一**的造记录函数，
 * 免得「涂抹到底记了什么」散落在调用方。四条都是纯函数：**零 fs、零钟、不读全局**（时刻由调用方给）。
 * ⚠️ 形状只此一份，与 `core/diary/library.ts:291-303 appendBackupEntry`（同一天第二份直接抛的「副本」口径）
 *   **不是同一件事**：那是资产 L611 的旧口径，本件不引用它、也不改它（见报告「待处置清单」）。
 */

/** 备份的注入格：**端口＋事件时刻**（时刻由调用方给，本件不读钟——`WriteDiaryInput` 里没有时基）。 */
export interface DiaryBackupSink {
  readonly port: DiaryBackup;
  /** 事件时刻（epoch 秒，与仓内 `when`／`lastSeenAt` 同一口径）。 */
  readonly at: number;
}

/** 全文快照类事件：`write`（写／覆盖）／`annotate`（批注）／`strike`（划掉）／`privacy`（私密标记）——
 *  四者的活体语义都是「正文仍是那一刻这一份」，故 `content` ＝**那一刻的全文**。 */
export function diaryBackupRecordOf(input: {
  readonly at: number;
  readonly event: 'write' | 'annotate' | 'strike' | 'privacy';
  readonly dayKey: string;
  readonly content: string;
}): DiaryBackupRecord {
  return { at: input.at, event: input.event, dayKey: input.dayKey, content: input.content, actor: 'system' };
}

/**
 * **涂抹／划掉**（owner：「涂抹就是替换字符」）⇒ 记录必须三样俱全：
 * ①**替换前原文**（`replaced.text`）②**位置**（`replaced.start`／`replaced.end`，`[start, end)` 码元区间）
 * ③**替换后的样子**（`replacement`）。`content` ＝**替换后的全文**（恢复时由 ① 逆推回替换前那一版）。
 * 位置不合法（非整数／越界／`end < start`）⇒ 真抛，不夹断（夹断会把「涂错了地方」掩盖成一次合法涂抹）。
 */
export function diaryRedactionRecord(input: {
  readonly at: number;
  readonly event: 'redact' | 'strike';
  readonly dayKey: string;
  /** 替换**前**的全文（涂抹发生在它上面）。 */
  readonly before: string;
  readonly start: number;
  readonly end: number;
  /** 替换**后**那一段的样子（空串＝真删掉这一段——「对她来说删掉就是真的删除」）。 */
  readonly replacement: string;
}): DiaryBackupRecord {
  const { before, start, end } = input;
  if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end < start || end > before.length) {
    throw new Error(`涂抹位置不合法：[${String(start)}, ${String(end)}) 不在 ${String(before.length)} 个码元的正文里（不夹断、不改成合法值）`);
  }
  return {
    at: input.at,
    event: input.event,
    dayKey: input.dayKey,
    actor: 'system',
    content: `${before.slice(0, start)}${input.replacement}${before.slice(end)}`,
    replaced: { start, end, text: before.slice(start, end) },
    replacement: input.replacement,
  };
}

/** **删除**（活体真删、不可逆）：`content` ＝**删除前全文**——备份是这一份内容唯一的存留处。 */
export function diaryDeleteRecord(input: {
  readonly at: number;
  readonly dayKey: string;
  /** 删除**前**的全文。 */
  readonly deletedContent: string;
}): DiaryBackupRecord {
  return { at: input.at, event: 'delete', dayKey: input.dayKey, content: input.deletedContent, actor: 'system' };
}

/** 读旧库 → 追加**这一批**条目（**只追加、按 id 幂等**）→ 交出**整份文档**（落盘不在这里）。
 *  改前这函数自己 `mkdirSync`＋`writeFileSync`＋`renameSync`；〔H35·F4〕三处写点收进 `DiaryWrites.writeMemoryDocument`。
 *  〔B-24〕`entries` 由单条变一批：写日记时要同时落**日记条目**与**动作留痕**（`写了日记。`）两行，
 *  一次读盘、一次落盘 ⇒ 不会出现「日记落了、留痕没落」的半截。 */
function memoryDocumentAfter(file: string, entries: readonly Record<string, unknown>[]): { readonly doc: Record<string, unknown>; readonly added: 'added' | 'exists' } {
  const base = existsSync(file) ? bagOf(JSON.parse(readFileSync(file, 'utf8'))) : { schema: 'memory-library/v1', entries: [], atoms: [] };
  if (base === null || !Array.isArray(base['entries'])) throw new Error(`记忆库不是对象或缺 entries（${file}）——不静默重建`);
  const rows = base['entries'] as unknown[];
  let added = 0;
  for (const entry of entries) {
    const id = entry['id'];
    if (rows.some((row) => bagOf(row)?.['id'] === id)) continue;
    rows.push(entry);
    added += 1;
  }
  return { doc: base, added: added === 0 ? 'exists' : 'added' };
}

/**
 * **写前一天日记**：有事才写（`taken`＋`fresh` 都空 ⇒ 不调模型）→ 判合规 → 落 `<日期>.md` → 进记忆一条 → 调巩固。
 * 不合规／无材料 ⇒ `written:false` ＋ `gaps`（**不写半成品、不留空标题**）。模型/写盘异常 ⇒ 真抛（不吞）。
 */
export async function writeDiary(input: WriteDiaryInput): Promise<DiaryRun> {
  // 〔H35·F4〕两格必注入：`diaryDir`（删了 `?? RUNTIME_DIARY_DIR` 自定位）与 `writes`（六处 fs 写全经此口）。
  const dir = requireDiaryDir(input.diaryDir), writes = requireWrites(input.writes);
  const path = diaryPath(dir, input.dayKey);
  if (!Number.isFinite(input.dayEndSeconds) || input.dayEndSeconds < 0) throw new Error(`dayEndSeconds 必须是非负有限秒，收到 ${String(input.dayEndSeconds)}`);
  const tokensOf = input.tokensOf ?? extractTokens;
  const nothing: DiaryRun = { written: false, path: null, entryId: null, what: null, tokens: [], consolidated: [], gaps: [], reason: '' };
  if (input.taken.length === 0 && input.fresh.length === 0) return { ...nothing, reason: `${input.dayKey} 无事（既无取进材料的记忆、也无新增回忆）⇒ 不写日记` };

  // `U2`：`prompts` 给了 ⇒ 走统一调用层（`composeDiaryWithPrompt`：固定八段＋预算＋记录＋3–5 句／第一人称校验）；
  // 不给 ⇒ 保留改前原路（本件拼提示词＋`diaryVerdict` 判）。两条路的「3–5 句／我」尺子同值（常量同源）。
  let text: string;
  if (input.prompts === undefined) {
    const verdict = diaryVerdict(await input.model.complete(diaryPrompt(input.dayKey, input.taken, input.fresh)));
    if (!verdict.ok) return { ...nothing, gaps: verdict.gaps, reason: `${input.dayKey} 模型输出不合规 ⇒ 不写日记` };
    text = verdict.text;
  } else {
    // **动态 import 不是风格选择**：静态 import 会形成
    // `memory/diary-write → diary/prompt-call → prompt/index → prompt/kinds → memory/diary-write` 的初始化环，
    // 先加载本件的那条路（如 `core/memory/handlers/index.js`）会在 kinds 顶层读到未初始化的常量而崩（D3 实测）。
    const { composeDiaryWithPrompt } = await import('../diary/prompt-call.js');
    const composed: DiaryPromptResult = await composeDiaryWithPrompt(input.prompts, { dayKey: input.dayKey, taken: input.taken, fresh: input.fresh });
    text = composed.text;
  }

  // 〔H37〕**先留痕迹、再动活体**：备份给了就把这一份全文记进操作日志，备份写失败 ⇒ 活体不动。
  // 旧口径（改前）是先 `writeDiaryBackup` 写同目录 `.bak`；那条路已删（见文件头「H37」第 1 条）。
  const written = text.endsWith('\n') ? text : `${text}\n`;
  if (input.backup !== undefined) {
    input.backup.port.append(diaryBackupRecordOf({ at: input.backup.at, event: 'write', dayKey: input.dayKey, content: written }));
  }
  writes.writeDiaryText(input.dayKey, written);
  // D3：`what` 按简报「≤60 字」截断；`source` 按简报写成 `diary:<日期>`。
  const summary = diarySummary(text), tokens = [...tokensOf(text)], entryId = `diary-${input.dayKey}`;
  const what = summary.what;
  // 〔B-24／`DECISIONS #66` ②〕**写日记 ⇒ 同时落一条动作留痕 `写了日记。`**（同一份记忆库、同一次落盘）。
  // 只记「她写了日记」这句话，**不带日记正文**（`core/absence/action.ts:ACTION_TRACES` 是唯一来源）；
  // 时刻取这一篇日记的 `when`（＝`dayEndSeconds`，与日记条目同源，不另取钟）。
  const actionEntry = actionRecordOf({ action: 'diary', at: input.dayEndSeconds }) as unknown as Record<string, unknown>;
  const appended = memoryDocumentAfter(input.memoryFile, [
    {
      id: entryId, kind: DIARY_KIND, tier: 'long', when: input.dayEndSeconds, what,
      source: `${DIARY_SOURCE_PREFIX}${input.dayKey}`, tokens,
    },
    actionEntry,
  ]);
  // 只读＋追加一条已在上一步做完；**落盘交给注入口**（同一天重复写 ⇒ `exists` 时不重写整份文档）。
  if (appended.added === 'added') writes.writeMemoryDocument(appended.doc);
  const added = appended.added;

  const consolidate: DiaryConsolidator = input.consolidate
    ?? ((entries: readonly DiarySource[], anchor: number) => consolidateOnDiary(entries as unknown as readonly RecallEntry[], anchor));
  const next = consolidate(input.taken, input.dayEndSeconds);
  const notes: string[] = added === 'added' ? [] : [`记忆里已有 ${entryId}（同一天重复写 ⇒ 只保留第一条，本次未追加）`];  if (summary.clipped) notes.push(`摘要按简报「≤${String(DIARY_WHAT_MAX_CHARS)} 字」截断（原文第一句 ${String(Array.from(diaryWhat(text)).length)} 字）`);
  return {
    written: true, path, entryId, what, tokens, consolidated: next.map((entry) => entry.id),
    gaps: notes,
    reason: added === 'added' ? `${input.dayKey} 日记已写＋进记忆一条＋巩固 ${String(next.length)} 条` : `${input.dayKey} 日记已写；记忆条目已存在`,
  };
}

/* ── D3：接进触发链的写入体（`core/diary/trigger.ts:DiaryWritePort` 的形状）──────────────────────────
 * 改前产品里 `writeDiary` **零调用方**（`core/diary/trigger.ts` 文件头照登过），触发链只登记 `skipped`。
 * 本件把「材料从哪来、当日 23:59 怎么算」这两件**触发侧不知道**的事补上，产出可直接注入
 * `createDiaryTriggerModule({ writeDiary })` 的函数。**不新增写入口**：落盘仍走 `writeDiary` 这同一条路。
 * 材料口径（团队构造，逐条给依据）：
 * - `taken`（当天被取进材料的记忆）＝`lastAt ∈ (日起点, 日终点]` 的条目——「当天被取过」由 `lastAt` 判，
 *   与 `adapters/memory-store.ts:writeDiaryConsolidation` 的既有判据同源（不另设簿记）；
 * - `fresh`（当天新增的回忆）＝`at` 落在同一天、且不在 `taken` 里的条目；
 * - `kind='diary'` 的条目**不当材料**（否则会拿日记写日记）。
 */

/** 一天的日界（与 `core/diary/library.ts:dayKey` 的切片互逆；`dayCut` 由调用方给，本件不猜时区）。 */
export interface DiaryDayBounds { readonly start: number; readonly end: number }

/** 日键＋日切口径 ⇒ 该日的 `[start, end)`（epoch 秒）。日键形不符 ⇒ 抛。 */
export function diaryDayBounds(day: string, dayCut: { readonly offsetHours: number; readonly splitHour: number }): DiaryDayBounds {
  const matched = DAY_KEY.exec(day);
  if (matched === null) throw new Error(`日记日键只认 'YYYY-MM-DD'，收到 ${JSON.stringify(day)}`);
  const utcMidnight = Date.UTC(Number(matched[1]), Number(matched[2]) - 1, Number(matched[3])) / 1000;
  const start = utcMidnight - dayCut.offsetHours * 3600 + dayCut.splitHour * 3600;
  return { start, end: start + SECONDS_PER_DAY };
}

/** 读记忆库 `entries[]`（文件不在 ⇒ 空表；不是对象／`entries` 不是数组 ⇒ 抛，不静默当空）。 */
function readMemoryRows(file: string): readonly Readonly<Record<string, unknown>>[] {
  if (!existsSync(file)) return [];
  const parsed = bagOf(JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/u, '')));
  if (parsed === null) throw new Error(`记忆库不是对象（${file}）`);
  const rows = parsed['entries'];
  if (rows === undefined) return [];
  if (!Array.isArray(rows)) throw new Error(`记忆库 ${file} 的 entries 不是数组`);
  return rows.map((row) => bagOf(row)).filter((row): row is Record<string, unknown> => row !== null);
}

/** 记忆行 → 当日两批材料（判据见上方「材料口径」；行缺 `id` 或缺正文 ⇒ 不进材料）。 */
export function diaryMaterialsOf(rows: readonly Readonly<Record<string, unknown>>[], bounds: DiaryDayBounds): { readonly taken: readonly DiarySource[]; readonly fresh: readonly DiarySource[] } {
  const taken: DiarySource[] = [], fresh: DiarySource[] = [];
  for (const row of rows) {
    if (row['kind'] === DIARY_KIND) continue;
    const id = row['id'], text = row['text'];
    if (typeof id !== 'string' || typeof text !== 'string' || text.trim() === '') continue;
    const lastAt = row['lastAt'], at = row['at'];
    const source = { ...row, id, text } as unknown as DiarySource;
    if (typeof lastAt === 'number' && lastAt > bounds.start && lastAt <= bounds.end) taken.push(source);
    else if (typeof at === 'number' && at > bounds.start && at <= bounds.end) fresh.push(source);
  }
  return { taken, fresh };
}

/** 造这个写入体要什么（**全部由调用方给**：模型口／日切口径／记忆库路径；本件不造默认路由也不造默认时区）。 */
export interface DiaryWritePortOptions {
  readonly model: DiaryModel;
  readonly dayCut: { readonly offsetHours: number; readonly splitHour: number };
  /** 记忆库文件（必给：产品真盘／副本由调用方声明，本件不猜路径）。 */
  readonly memoryFile: string;
  /** **必给**（F4 删自定位）：日记落点目录。 */
  readonly diaryDir: string;
  /**
   * **落盘口**（F4）：产品装配注入 `main.io` 的实现（日记正文由 main 落盘）。
   * 不注入 ⇒ 显式选本件导出的兼容实现体 `createFsDiaryWrites` 并打一行告警（**不静默**）——
   * 这条路只给不接 main 的调用方（门禁脚本／自测）。
   */
  readonly writes?: DiaryWrites;
  /** 〔H37〕备份端口（给了 ⇒ 每次写正文前 append 一条 `event:'write'`；事件时刻＝`input.now`）。 */
  readonly backup?: DiaryBackup;
  readonly prompts?: DiaryPromptEnv;
  readonly consolidate?: DiaryConsolidator;
  readonly tokensOf?: (text: string) => readonly string[];
  /** 材料来源（缺省＝读 `memoryFile` 并按 `diaryMaterialsOf` 分两批）。 */
  readonly materials?: (day: { readonly date: string; readonly start: number; readonly end: number }) => { readonly taken: readonly DiarySource[]; readonly fresh: readonly DiarySource[] };
}

/** 兼容路告警原文（**不静默**：进程里没有 `console`（`app/tsconfig` 无 dom lib），改成可读的告警表）。 */
export const DIARY_WRITES_FALLBACK_NOTE = '未注入 DiaryWrites ⇒ 用本件导出的 fs 实现体落盘（日记不经 main；仅限不接 main 的调用方）';
const advisories: string[] = [];
/** 读到过的告警（判据/仪器读这个；`createDiaryWritePort` 走兼容路时进一条，去重）。 */
export function diaryWriteAdvisories(): readonly string[] { return [...advisories]; }
const advise = (note: string): void => { if (!advisories.includes(note)) advisories.push(note); };

/**
 * 包成触发链要的写入体：`{date, now} → {path}`。
 * **没写成（无材料／不合规）⇒ 抛**（触发链据此记 `skipped`＋原因，**不假装写了**）；
 * 写成 ⇒ 返回该文件路径。`now` 只随形状传入（`when` 用简报的「当日 23:59」，不用写入时刻）。
 */
export function createDiaryWritePort(options: DiaryWritePortOptions): (input: { readonly date: string; readonly now: number }) => Promise<{ readonly path: string }> {
  // 〔H35·F4〕落盘口：装配点注入了就用注入的（产品＝`main.io` 的落盘队列，日记由 main 落盘）；
  // 没注入 ⇒ **显式**选兼容实现体并记一条告警（**不静默**、不当缺省值用；这条路只给不接 main 的调用方）。
  const writes = options.writes ?? ((): DiaryWrites => {
    advise(DIARY_WRITES_FALLBACK_NOTE);
    return createFsDiaryWrites({ diaryDir: requireDiaryDir(options.diaryDir), memoryFile: options.memoryFile });
  })();
  return async (input) => {
    const bounds = diaryDayBounds(input.date, options.dayCut);
    const day = { date: input.date, start: bounds.start, end: bounds.end };
    const materials = options.materials === undefined ? diaryMaterialsOf(readMemoryRows(options.memoryFile), bounds) : options.materials(day);
    const run = await writeDiary({
      dayKey: input.date, taken: materials.taken, fresh: materials.fresh,
      dayEndSeconds: bounds.start + DIARY_DAY_END_SECONDS, memoryFile: options.memoryFile, model: options.model,
      diaryDir: requireDiaryDir(options.diaryDir), writes,
      ...(options.backup === undefined ? {} : {
        // 事件时刻取调用方给的那一拍（`input.now`，触发链本来就传）——本件不读钟，也不拿「该日 23:59」顶事件时刻。
        backup: { port: options.backup, at: input.now },
      }),
      ...(options.prompts === undefined ? {} : { prompts: options.prompts }),
      ...(options.consolidate === undefined ? {} : { consolidate: options.consolidate }),
      ...(options.tokensOf === undefined ? {} : { tokensOf: options.tokensOf }),
    });
    if (!run.written || run.path === null) throw new Error(`日记未写成（${run.reason}）${run.gaps.length === 0 ? '' : `：${run.gaps.join('；')}`}`);
    return { path: run.path };
  };
}
