/**
 * core/memory/topic-motif.ts —— 〔H292〕话题线 ＝ 母题 ● 主体（母题定形状，主体定内容）
 *
 * ## 口径（所有者裁定，H292 简报逐字）
 * 「母题定形状，加上主体定内容。」
 * 「写成一个loop，一次请求，自己完成任务并交付。问题集中于判据的问题。」
 * ```
 * 话题线 ＝ 母题 ● 主体
 *   母题  16 选 1（固定集合，定形状）
 *   主体  原文里的具体人／物／事（定内容）
 * 两段属同一条线 ⇔ 母题相同 且 主体相同
 * ```
 * 本件与 `topic-agent.ts`（v8 事件级承接）**并列**：v8 那条主链一字未动，本件是 H292 判据的
 * 可执行形态（母题表＋提示词 v9＋相等校验＋落库 loop）。把主链换成 v9 牵动 schema／时段收尾／
 * 线遍历三处，属下一单的写域，本单只在报告里登记（见 `app/reports/h292-motif-subject.md`）。
 *
 * ## 一次请求的形状（loop 的形状）
 * 提示词正文＝`prompts/topic-merge.v9.md` 的「## 一、提示词正文」小节（单一事实源，逐字取用）；
 * 本次输入由本件拼：
 * ```
 * 【甲】母题表（十六个，每个一句「它会以什么形式出现」）   ← app/data/motifs.json
 * 【乙】现有话题线（每条：母题编号｜主体｜标题｜各段摘要）
 * 【本次】对话段原文（逐句，说话人标成「我」／「他」）
 * ```
 * 一次请求要模型同时交付：母题（1..16）＋主体（原文具体名）＋动作（接已有／开新线／不落线）＋摘要＋凭据。
 *
 * ## 校验（六条，逐条给读数；③④ 是本单的核心）
 * ```
 * ① motif ∈ 1..16
 * ② subject 非空；且该主体必须在原文里出现过（逐字或字二元组重叠 ≥0.5）
 * ③ 接已有：lineId 存在 且 该线的 (motif, subject) 与本次相同
 * ④ 开新线：库里没有 (motif, subject) 相同的线
 * ⑤ summary 非空 ≤30 字；事实校验（数字／专名／宾语；`fact-check.ts:checkFactFaithfulness`）
 * ⑥ 不落线：why 非空
 * ```
 * ③④ 把「母题＋主体」压成机械可核的相等判断：同一对组合只允许落在一条线上。
 *
 * ## 纪律
 * - 纯函数＋注入：不读时钟／环境／随机；入参不动，返回冻结新对象；注入缺失／形状不对一律抛。
 * - 例外：母题表（`app/data/motifs.json`）与提示词正文（`prompts/topic-merge.v9.md`）只读一次、
 *   按进程缓存；除此之外不碰盘。
 * - 本件不含 fetch／密钥／端点；模型调用由调用方注入（`askModel`）。
 */

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { cwd } from 'node:process';

import {
  checkFactFaithfulness,
  type FactFinding,
  type PosTable,
} from './fact-check.js';
import {
  bigramsOf,
  normalizeForCompare,
  type EventSentence,
} from './theme-of-event.js';

function fail(message: string): never {
  throw new Error(`[memory] ${message}`);
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

// ─────────────────────────────────────────────────────────────────────────────
// 参数（与 `app/data/motifs.json` 的 params 同值；`app/scripts/h292-motif-check.mjs` T1 逐项比对）
// ─────────────────────────────────────────────────────────────────────────────

/** 母题表数据件（16 个母题＋每个一句「它会以什么形式出现」）。 */
export const MOTIF_TABLE_PATH = 'app/data/motifs.json';
/** 提示词正文的数据件（单一事实源）。 */
export const MOTIF_PROMPT_PATH = 'prompts/topic-merge.v9.md';
/** 正文所在小节标题（该小节下第一个围栏块＝提示词正文，逐字取用、不加工）。 */
export const MOTIF_PROMPT_SECTION = '## 一、提示词正文';
/** 提示词版本（读数挂载点）。 */
export const MOTIF_PROMPT_VERSION = 'h292-v9';
/** 母题固定集合的大小。 */
export const MOTIF_COUNT = 16;
/** 母题的合法编号区间（闭区间）。 */
export const MOTIF_IDS: readonly number[] = Object.freeze([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16]);
/** 摘要字数上限（H309 所有者裁定 25 → 30；与 `app/data/motifs.json:params.summaryMaxChars` 同值）。 */
export const MOTIF_SUMMARY_MAX_CHARS = 30;
/** 主体必须在原文里出现：逐字，或字二元组重叠 ≥0.5。 */
export const MOTIF_SUBJECT_MIN_OVERLAP = 0.5;
/** 凭据（why）字数上限。 */
export const MOTIF_WHY_MAX_CHARS = 40;
/** 一次对话段最多尝试次数＝首次 ＋ 2 次重下（与 v8 同口径 ≤2 次）。 */
export const MOTIF_MAX_ATTEMPTS = 3;
/** 模型调用上限。 */
export const MOTIF_MAX_TOKENS = 400;
/** 采样温度。 */
export const MOTIF_TEMPERATURE = 0;
/** 思考链开关（必带；不带会空回复）。 */
export const MOTIF_THINKING = Object.freeze({ type: 'disabled' as const });
/** 线的 id 前缀（身份仍是 id；母题＋主体是判据，不是主键）。 */
export const MOTIF_LINE_ID_PREFIX = 'ts:';
/** 喂给云端的每条线「最近 N 条摘要」。 */
export const MOTIF_LINE_RECENT_SUMMARIES = 5;

// ─────────────────────────────────────────────────────────────────────────────
// ① 母题表
// ─────────────────────────────────────────────────────────────────────────────

/** 一个母题：编号 ＋ 名字 ＋ 一句「它会以什么形式出现」。 */
export interface Motif {
  readonly id: number;
  readonly name: string;
  readonly form: string;
}

/** 解析出来的一张母题表。 */
export interface MotifTable {
  readonly version: string;
  readonly motifs: readonly Motif[];
}

function trimmedOrEmpty(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

/**
 * 解析母题表（形状不对一律抛，不兜底）：16 条、编号恰为 1..16、名字与形态句都非空。
 */
export function parseMotifTable(raw: unknown): MotifTable {
  if (!isRecord(raw)) fail(`母题表须为对象：${JSON.stringify(raw)}`);
  const version = trimmedOrEmpty(raw.version);
  if (version === '') fail('母题表缺 version');
  if (!Array.isArray(raw.motifs)) fail('母题表缺 motifs 数组');
  if (raw.motifs.length !== MOTIF_COUNT) {
    fail(`母题表须为 ${String(MOTIF_COUNT)} 条，收到 ${String(raw.motifs.length)} 条`);
  }
  const motifs = raw.motifs.map((entry, index) => {
    if (!isRecord(entry)) fail(`motifs[${String(index)}] 须为对象：${JSON.stringify(entry)}`);
    const id = entry.id;
    if (typeof id !== 'number' || !Number.isInteger(id) || !MOTIF_IDS.includes(id)) {
      fail(`motifs[${String(index)}].id 须为 1..${String(MOTIF_COUNT)} 的整数：${JSON.stringify(id)}`);
    }
    const name = trimmedOrEmpty(entry.name);
    if (name === '') fail(`motifs[${String(index)}].name 须为非空串`);
    const form = trimmedOrEmpty(entry.form);
    if (form === '') fail(`motifs[${String(index)}].form 须为非空串（一句「它会以什么形式出现」）`);
    return Object.freeze({ id, name, form });
  });
  const ids = motifs.map((motif) => motif.id).sort((a, b) => a - b);
  if (ids.join(',') !== MOTIF_IDS.join(',')) fail(`母题编号须恰为 1..${String(MOTIF_COUNT)} 各一次，收到 ${ids.join(',')}`);
  const names = new Set(motifs.map((motif) => motif.name));
  if (names.size !== motifs.length) fail('母题名有重复');
  return Object.freeze({ version, motifs: Object.freeze(motifs) });
}

/** 从 cwd 起向上找 ≤4 层的仓内文件（跟仓根相对路径约定走）；找不到就抛并列出试过的路径。 */
function repoFile(relative: string): string {
  const candidates: string[] = [];
  let base = cwd();
  for (let depth = 0; depth < 4; depth += 1) {
    candidates.push(join(base, relative));
    base = join(base, '..');
  }
  for (const candidate of candidates) if (existsSync(candidate)) return candidate;
  return fail(`找不到 ${relative}（试过：${candidates.join('｜')}）`);
}

let motifTableCache: MotifTable | null = null;

/** 读母题表（首次读盘后按进程缓存；母题是发布的判据，不是热配置）。 */
export function loadMotifTable(): MotifTable {
  if (motifTableCache !== null) return motifTableCache;
  const raw: unknown = JSON.parse(readFileSync(repoFile(MOTIF_TABLE_PATH), 'utf8'));
  motifTableCache = parseMotifTable(raw);
  return motifTableCache;
}

/** 按编号取母题名（校验读数与交付件都要用）；编号不在表里就抛。 */
export function motifOf(table: MotifTable, id: number): Motif {
  for (const motif of table.motifs) if (motif.id === id) return motif;
  return fail(`母题编号 ${String(id)} 不在母题表里`);
}

// ─────────────────────────────────────────────────────────────────────────────
// ② 提示词：正文从 v9 文件读，本件只拼输入
// ─────────────────────────────────────────────────────────────────────────────

/** 从 markdown 取指定小节下的第一个围栏块正文（缺件／空正文一律抛）。 */
export function extractPromptBody(markdown: string, section: string = MOTIF_PROMPT_SECTION): string {
  if (typeof markdown !== 'string') fail(`提示词文件内容须为字符串：${JSON.stringify(markdown)}`);
  const sectionAt = markdown.indexOf(section);
  if (sectionAt < 0) fail(`提示词文件缺小节「${section}」：${MOTIF_PROMPT_PATH}`);
  const openAt = markdown.indexOf('```', sectionAt + section.length);
  if (openAt < 0) fail(`提示词文件「${section}」小节下没有围栏块：${MOTIF_PROMPT_PATH}`);
  const bodyAt = openAt + 3;
  const closeAt = markdown.indexOf('```', bodyAt);
  if (closeAt < 0) fail(`提示词文件的围栏块没有收尾：${MOTIF_PROMPT_PATH}`);
  const body = markdown.slice(bodyAt, closeAt).replace(/^[\r\n]+/u, '').trim();
  if (body === '') fail(`提示词正文是空的：${MOTIF_PROMPT_PATH}`);
  return body;
}

let promptBodyCache: string | null = null;

/** 读提示词 v9 正文（首次读盘后按进程缓存）。 */
export function loadMotifPrompt(): string {
  if (promptBodyCache !== null) return promptBodyCache;
  promptBodyCache = extractPromptBody(readFileSync(repoFile(MOTIF_PROMPT_PATH), 'utf8'));
  return promptBodyCache;
}

// ─────────────────────────────────────────────────────────────────────────────
// ③ 数据结构：一条线 ＝ 母题 ● 主体 ＋ 各段摘要
// ─────────────────────────────────────────────────────────────────────────────

/** 线上的一个 entry：一条摘要（线的身份由 (motif, subject) 定，entry 只记内容）。 */
export interface MotifLineEntry {
  readonly eventId: string;
  readonly summary: string;
  /** epoch 毫秒。 */
  readonly at: number;
}

/** 一条话题线：`(motif, subject)` 是它的身份，`title` 只是给人看的名字。 */
export interface MotifLine {
  readonly id: string;
  /** 母题编号 1..16（形状）。 */
  readonly motif: number;
  /** 主体：原文里的具体人／物／事（内容）。 */
  readonly subject: string;
  /** 标题（＝主体；只在显示时用，不进相等校验）。 */
  readonly title: string;
  readonly entries: readonly MotifLineEntry[];
  readonly firstAt: number;
  readonly lastAt: number;
  readonly hits: number;
}

/** 动作：模型的三个选项。 */
export type MotifAction = 'merge' | 'new' | 'drop';

/** 模型可产出的动作集（① 只认这三个）。 */
export const MOTIF_ACTIONS: readonly MotifAction[] = Object.freeze(['merge', 'new', 'drop']);

/** 通过校验后的规范化决定（字段齐、类型对）。 */
export interface MotifDecision {
  readonly action: MotifAction;
  readonly motif: number;
  readonly subject: string;
  readonly lineId: string | null;
  readonly summary: string;
  readonly why: string | null;
}

/** 单条校验读数（①…⑥，与简报逐条对应）。 */
export interface MotifCheckReading {
  readonly id: '①' | '②' | '③' | '④' | '⑤' | '⑥';
  readonly name: string;
  readonly ok: boolean;
  readonly detail: string;
}

/** 一次云端回复的校验结果。 */
export interface MotifValidation {
  readonly ok: boolean;
  readonly checks: readonly MotifCheckReading[];
  readonly errors: readonly string[];
  readonly decision: MotifDecision | null;
}

// ─────────────────────────────────────────────────────────────────────────────
// ④ 取料 ＋ 拼提示词
// ─────────────────────────────────────────────────────────────────────────────

/** 喂给云端的一条线的视图（母题编号｜主体｜标题｜最近 N 段摘要）。 */
export interface MotifLibraryRow {
  readonly id: string;
  readonly motif: number;
  readonly subject: string;
  readonly title: string;
  readonly recentSummaries: readonly string[];
  readonly recentEntryIds: readonly string[];
}

/** 取料：话题库 → 云端视图。 */
export function motifLibraryOf(lines: readonly MotifLine[]): readonly MotifLibraryRow[] {
  if (!Array.isArray(lines)) fail(`motifLibraryOf.lines 须为数组：${JSON.stringify(lines)}`);
  return Object.freeze(lines.map((line) => {
    const tail: readonly MotifLineEntry[] = line.entries.slice(-MOTIF_LINE_RECENT_SUMMARIES);
    return Object.freeze({
      id: line.id,
      motif: line.motif,
      subject: line.subject,
      title: line.title,
      recentSummaries: Object.freeze(tail.map((entry) => entry.summary)),
      recentEntryIds: Object.freeze(tail.map((entry) => entry.eventId)),
    });
  }));
}

function motifTableLines(table: MotifTable): string[] {
  return table.motifs.map((motif) => `- ${String(motif.id)}｜${motif.name}｜${motif.form}`);
}

function libraryLines(rows: readonly MotifLibraryRow[], table: MotifTable): string[] {
  if (rows.length === 0) return ['（话题库是空的）'];
  return rows.map((row) => {
    const motifName = motifOf(table, row.motif).name;
    const segments = row.recentSummaries.length === 0
      ? '（还没有段）'
      : row.recentSummaries
        .map((summary, index) => `${row.recentEntryIds[index] ?? ''} ${summary}`)
        .join('；');
    return `- ${row.id}｜母题 ${String(row.motif)} ${motifName}｜主体 ${row.subject}｜标题 ${row.title}｜各段：${segments}`;
  });
}

function speakerLabel(speaker: unknown): string {
  if (speaker === 'her') return '我';
  if (speaker === 'user') return '他';
  return '旁白';
}

/** 拼一次请求的完整提示词（规则正文逐字 ＋ 甲／乙／本次三块输入 ＋ 可选重下错误）。 */
export function buildMotifPrompt(input: {
  readonly eventId: string;
  readonly daypartKey?: string;
  readonly sentences: readonly EventSentence[];
  readonly rows: readonly MotifLibraryRow[];
  readonly table?: MotifTable;
  readonly retryErrors?: readonly string[];
}): string {
  if (!isRecord(input)) fail(`buildMotifPrompt 入参须为对象：${JSON.stringify(input)}`);
  const eventId = typeof input.eventId === 'string' && input.eventId !== ''
    ? input.eventId
    : fail(`buildMotifPrompt.eventId 须为非空串`);
  if (!Array.isArray(input.sentences) || input.sentences.length === 0) {
    fail(`buildMotifPrompt.sentences 须为非空数组：${JSON.stringify(input.sentences)}`);
  }
  const table = input.table ?? loadMotifTable();
  const rows = input.rows;
  const retryErrors = input.retryErrors ?? [];
  const sentenceLines = input.sentences.map((sentence, index) =>
    `${String(index + 1)}. ${speakerLabel(sentence.speaker)}：${sentence.text}`);
  const parts: string[] = [
    loadMotifPrompt(),
    '',
    '本次输入',
    input.daypartKey === undefined ? `本次对话段：${eventId}` : `本次对话段：${eventId}（时段 ${input.daypartKey}）`,
    '【甲】母题表（十六个，每个一句"它会以什么形式出现"）：',
    ...motifTableLines(table),
    '【乙】现有话题线（每条：母题编号｜主体｜标题｜各段摘要）：',
    ...libraryLines(rows, table),
    `【本次】对话段原文（共 ${String(input.sentences.length)} 句）：`,
    ...sentenceLines,
  ];
  if (retryErrors.length > 0) {
    parts.push(`上一次回复没通过校验：${retryErrors.join('；')}。请按规则重下，只回一行 JSON。`);
  }
  return parts.join('\n');
}

// ─────────────────────────────────────────────────────────────────────────────
// ⑤ 解析 ＋ 相等校验（六条）
// ─────────────────────────────────────────────────────────────────────────────

const ACTION_ALIASES: Readonly<Record<string, MotifAction>> = Object.freeze({
  '接已有': 'merge',
  '落线': 'merge',
  merge: 'merge',
  '开新线': 'new',
  '开线': 'new',
  new: 'new',
  '不落线': 'drop',
  drop: 'drop',
});

/** 宽容收下动作名（v9 用中文三选一；英文口径与旧中文名作同义词）。 */
export function normalizeMotifAction(value: unknown): MotifAction | null {
  const raw = trimmedOrEmpty(value);
  return ACTION_ALIASES[raw] ?? null;
}

/** 宽容收下母题编号（数字或数字串；其余一律 null，不猜最近的值）。 */
export function parseMotifId(value: unknown): number | null {
  if (typeof value === 'number') {
    return Number.isInteger(value) && MOTIF_IDS.includes(value) ? value : null;
  }
  if (typeof value === 'string') {
    const raw = value.trim();
    if (!/^\d{1,2}$/u.test(raw)) return null;
    const parsed = Number(raw);
    return MOTIF_IDS.includes(parsed) ? parsed : null;
  }
  return null;
}

/**
 * 主体是否在原文里出现过：逐字（归一化后）命中，或字二元组重叠 ≥ `MOTIF_SUBJECT_MIN_OVERLAP`。
 * 原文＝本段**全部**句子原文（校验面不截断）。
 */
export function subjectAppearsIn(
  subject: string,
  texts: readonly string[],
): { readonly ok: boolean; readonly overlap: number; readonly verbatim: boolean } {
  if (typeof subject !== 'string') fail(`subjectAppearsIn.subject 须为字符串：${JSON.stringify(subject)}`);
  if (!Array.isArray(texts) || texts.some((text) => typeof text !== 'string')) {
    fail(`subjectAppearsIn.texts 须为字符串数组：${JSON.stringify(texts)}`);
  }
  const needle = normalizeForCompare(subject);
  if (needle === '') return { ok: false, overlap: 0, verbatim: false };
  const normalizedTexts = texts.map((text) => normalizeForCompare(text));
  const verbatim = normalizedTexts.some((text) => text.includes(needle));
  const subjectGrams = bigramsOf(subject);
  const textGrams = new Set<string>();
  for (const text of texts) for (const gram of bigramsOf(text)) textGrams.add(gram);
  let shared = 0;
  for (const gram of subjectGrams) if (textGrams.has(gram)) shared += 1;
  const overlap = subjectGrams.size === 0 ? 0 : shared / subjectGrams.size;
  return { ok: verbatim || overlap >= MOTIF_SUBJECT_MIN_OVERLAP, overlap, verbatim };
}

function sameIdentity(a: { readonly motif: number; readonly subject: string }, b: MotifLine): boolean {
  return a.motif === b.motif && normalizeForCompare(a.subject) === normalizeForCompare(b.subject);
}

function check(
  id: MotifCheckReading['id'],
  name: string,
  ok: boolean,
  detail: string,
): MotifCheckReading {
  return Object.freeze({ id, name, ok, detail });
}

/**
 * **六条校验**（简报逐字；`app/scripts/h292-motif-check.mjs` 逐条造反例，负控制必须真报错）。
 * `texts` 是该对话段全部句子原文；`posOf` 是事实校验的词性表。
 */
export function validateMotifDecision(
  candidate: Record<string, unknown>,
  lines: readonly MotifLine[],
  texts: readonly string[],
  posOf: PosTable,
): MotifValidation {
  if (!isRecord(candidate)) fail(`validateMotifDecision.candidate 须为对象：${JSON.stringify(candidate)}`);
  if (!Array.isArray(lines)) fail(`validateMotifDecision.lines 须为数组：${JSON.stringify(lines)}`);
  const checks: MotifCheckReading[] = [];
  const errors: string[] = [];

  const action = normalizeMotifAction(candidate.action);
  const motif = parseMotifId(candidate.motif);
  const subject = trimmedOrEmpty(candidate.subject);
  const lineId = trimmedOrEmpty(candidate.lineId);
  const summary = trimmedOrEmpty(candidate.summary);
  const why = trimmedOrEmpty(candidate.why);

  // ① motif ∈ 1..16
  const motifOk = motif !== null;
  checks.push(check('①', `motif ∈ 1..${String(MOTIF_COUNT)}`, motifOk,
    motifOk
      ? `motif=${String(motif)}`
      : `收到 motif=${JSON.stringify(candidate.motif ?? null)}（须为 1..${String(MOTIF_COUNT)} 的整数）`));
  if (!motifOk) errors.push(`① motif 须为 1..${String(MOTIF_COUNT)} 的整数，收到 ${JSON.stringify(candidate.motif ?? null)}`);

  // ② subject 非空；且该主体在原文里出现过（逐字或字二元组重叠 ≥0.5）
  let subjectOk = subject !== '';
  let subjectDetail: string;
  if (!subjectOk) {
    subjectDetail = '缺 subject／subject 为空';
  } else {
    const appears = subjectAppearsIn(subject, texts);
    subjectOk = appears.ok;
    subjectDetail = appears.ok
      ? `subject=${subject}（${appears.verbatim ? '逐字命中原文' : `二元组重叠 ${appears.overlap.toFixed(2)} ≥ ${String(MOTIF_SUBJECT_MIN_OVERLAP)}`}）`
      : `subject=${subject} 在原文里找不到（逐字未命中，二元组重叠 ${appears.overlap.toFixed(2)} < ${String(MOTIF_SUBJECT_MIN_OVERLAP)}）`;
  }
  checks.push(check('②', `subject 非空；且该主体在原文里出现过（逐字或二元组重叠 ≥${String(MOTIF_SUBJECT_MIN_OVERLAP)}）`, subjectOk, subjectDetail));
  if (!subjectOk) errors.push(`② ${subjectDetail}`);

  // ③ 接已有：lineId 存在 且 该线的 (motif, subject) 与本次相同
  let mergeOk = true;
  let mergeDetail = '本条不是接已有，不适用';
  if (action === 'merge') {
    const known = lineId === '' ? null : lines.find((line) => line.id === lineId) ?? null;
    if (known === null) {
      mergeOk = false;
      mergeDetail = lineId === ''
        ? '缺 lineId'
        : `lineId=${JSON.stringify(lineId)} 不在当前清单（现有 ${String(lines.length)} 条：${lines.map((line) => line.id).join('／') || '空'}）`;
    } else if (motif === null || subject === '') {
      mergeOk = false;
      mergeDetail = `lineId=${lineId} 存在，但本次的 (motif, subject) 不完整（motif=${JSON.stringify(candidate.motif ?? null)}／subject=${JSON.stringify(candidate.subject ?? null)}）`;
    } else if (!sameIdentity({ motif, subject }, known)) {
      mergeOk = false;
      mergeDetail = `lineId=${lineId} 的 (母题,主体) 是 (${String(known.motif)}, ${known.subject})，与本次 (${String(motif)}, ${subject}) 不同`;
    } else {
      mergeDetail = `lineId=${lineId} 存在，且 (母题,主体)＝(${String(known.motif)}, ${known.subject}) 与本次相同`;
    }
  }
  checks.push(check('③', '接已有：lineId 存在 且 该线的 (motif, subject) 与本次相同', mergeOk, mergeDetail));
  if (!mergeOk) errors.push(`③ ${mergeDetail}`);

  // ④ 开新线：库里没有 (motif, subject) 相同的线
  let newOk = true;
  let newDetail = '本条不是开新线，不适用';
  if (action === 'new') {
    if (motif === null || subject === '') {
      newOk = false;
      newDetail = `本次的 (motif, subject) 不完整（motif=${JSON.stringify(candidate.motif ?? null)}／subject=${JSON.stringify(candidate.subject ?? null)}）`;
    } else {
      const twin = lines.find((line) => sameIdentity({ motif, subject }, line)) ?? null;
      if (twin !== null) {
        newOk = false;
        newDetail = `库里已有 (母题,主体)＝(${String(motif)}, ${subject}) 的线 ${twin.id}「${twin.title}」（该接已有，别开新线）`;
      } else {
        newDetail = `库里没有 (母题,主体)＝(${String(motif)}, ${subject}) 的线`;
      }
    }
  }
  checks.push(check('④', '开新线：库里没有 (motif, subject) 相同的线', newOk, newDetail));
  if (!newOk) errors.push(`④ ${newDetail}`);

  // ⑤ 接已有／开新线：summary 非空 ≤25 字 ＋ 事实校验（数字／专名／宾语）
  const summaryApplicable = action === 'merge' || action === 'new';
  let summaryOk = true;
  let summaryDetail: string;
  let factDetail = '不适用';
  let factOk = true;
  let offenders: readonly FactFinding[] = Object.freeze([]);
  if (!summaryApplicable) {
    summaryDetail = action === 'drop' ? '本条是不落线，summary 不适用（忽略）' : 'action 未定，不判 summary（由动作口径拦）';
  } else if (summary === '') {
    summaryOk = false;
    summaryDetail = '缺 summary／summary 为空';
    factOk = false;
    factDetail = '未执行（summary 不可用）';
  } else if (summary.length > MOTIF_SUMMARY_MAX_CHARS) {
    summaryOk = false;
    summaryDetail = `${String(summary.length)} 字 > ${String(MOTIF_SUMMARY_MAX_CHARS)} 字：${summary}`;
    factOk = false;
    factDetail = '未执行（summary 超长，见⑤）';
  } else {
    summaryDetail = `${String(summary.length)} 字：${summary}`;
    const faithful = checkFactFaithfulness(summary, texts, posOf);
    factOk = faithful.ok;
    offenders = faithful.offenders;
    factDetail = faithful.ok
      ? `事实项 ${String(faithful.checked.length)} 条全在原文（判不了放行 ${String(faithful.undetermined.length)} 条；覆盖率 ${faithful.coverage.toFixed(2)} 只作读数）`
      : faithful.offenders.map((finding) => `${finding.kind}「${finding.value}」：${finding.why}`).join('；');
  }
  const summaryGateOk = summaryOk && factOk;
  checks.push(check(
    '⑤', `接已有／开新线：summary 非空 ≤${String(MOTIF_SUMMARY_MAX_CHARS)} 字；事实（数字／专名／宾语）在原文`,
    summaryGateOk, summaryApplicable ? `${summaryDetail}；事实：${factDetail}` : summaryDetail,
  ));
  if (!summaryOk) errors.push(`⑤ summary 必须非空且 ≤${String(MOTIF_SUMMARY_MAX_CHARS)} 字（${summaryDetail}）`);
  if (summaryApplicable && summaryOk && !factOk) {
    errors.push(`⑤ summary 事实不符：${offenders.map((finding) => `${finding.kind}「${finding.value}」`).join('／')}（原文里找不到）`);
  }

  // ⑥ 不落线：why 非空
  let dropOk = true;
  let dropDetail = '本条不是不落线，不适用';
  if (action === 'drop') {
    if (why === '') {
      dropOk = false;
      dropDetail = '缺 why';
    } else if (why.length > MOTIF_WHY_MAX_CHARS) {
      dropOk = false;
      dropDetail = `why ${String(why.length)} 字 > ${String(MOTIF_WHY_MAX_CHARS)} 字`;
    } else {
      dropDetail = `why=${why}`;
    }
  }
  checks.push(check('⑥', `不落线：why 非空 ≤${String(MOTIF_WHY_MAX_CHARS)} 字`, dropOk, dropDetail));
  if (!dropOk) errors.push(`⑥ ${dropDetail}`);

  const ok = checks.every((reading) => reading.ok) && action !== null;
  if (action === null) {
    errors.push(`动作须为 接已有／开新线／不落线 之一，收到 ${JSON.stringify(candidate.action ?? null)}`);
  }
  const decision: MotifDecision | null = ok && action !== null && motif !== null
    ? Object.freeze({
      action,
      motif,
      subject,
      lineId: action === 'merge' ? lineId : null,
      summary: action === 'drop' ? '' : summary,
      why: action === 'drop' ? why : null,
    })
    : null;
  return Object.freeze({ ok, checks: Object.freeze(checks), errors: Object.freeze(errors), decision });
}

// ─────────────────────────────────────────────────────────────────────────────
// ⑥ 落库：三条路径（只追加，不回改历史）
// ─────────────────────────────────────────────────────────────────────────────

/** 落库读数。 */
export interface MotifApplyReading {
  readonly action: MotifAction;
  readonly lineId: string | null;
  readonly title: string | null;
  readonly motif: number | null;
  readonly subject: string | null;
  readonly entries: number;
  readonly hits: number;
}

/** 落库结果（`lines` 是新数组，入参不动）。 */
export interface MotifApplyResult {
  readonly lines: readonly MotifLine[];
  readonly reading: MotifApplyReading;
}

/** 下一个线号（`ts:` 最大值 +1；不复用空号）。 */
export function nextMotifLineSeq(lines: readonly MotifLine[]): number {
  let max = 0;
  for (const line of lines) {
    const match = /^ts:(\d+)$/u.exec(line.id);
    if (match !== null) max = Math.max(max, Number(match[1]));
  }
  return max + 1;
}

/**
 * **落库**：merge（追加 entry）／new（按 `(motif, subject)` 建线，标题＝主体）／drop（不动线）。
 * 相等校验已在 ③④ 做；这里再核一次（校验与落库同源，手搓一条坏决定进来直接抛）。
 */
export function applyMotifDecision(
  lines: readonly MotifLine[],
  segment: { readonly eventId: string },
  decision: MotifDecision,
  at: number,
): MotifApplyResult {
  if (!Array.isArray(lines)) fail(`applyMotifDecision.lines 须为数组：${JSON.stringify(lines)}`);
  if (typeof at !== 'number' || !Number.isFinite(at)) fail(`applyMotifDecision.at 须为有限数`);
  const eventId = typeof segment.eventId === 'string' && segment.eventId !== ''
    ? segment.eventId
    : fail('applyMotifDecision.segment.eventId 须为非空串');
  const entry: MotifLineEntry = Object.freeze({ eventId, summary: decision.summary, at });

  if (decision.action === 'drop') {
    return Object.freeze({
      lines: Object.freeze([...lines]),
      reading: Object.freeze({
        action: 'drop' as const, lineId: null, title: null,
        motif: decision.motif, subject: decision.subject, entries: 0, hits: 0,
      }),
    });
  }

  if (decision.action === 'new') {
    const twin = lines.find((line) => sameIdentity(decision, line));
    if (twin !== undefined) fail(`new 的 (motif, subject) 已有线 ${twin.id}（④ 应已拦下）：${JSON.stringify(decision)}`);
    const id = `${MOTIF_LINE_ID_PREFIX}${String(nextMotifLineSeq(lines))}`;
    const line: MotifLine = Object.freeze({
      id,
      motif: decision.motif,
      subject: decision.subject,
      title: decision.subject,
      entries: Object.freeze([entry]),
      firstAt: at,
      lastAt: at,
      hits: 1,
    });
    return Object.freeze({
      lines: Object.freeze([...lines, line]),
      reading: Object.freeze({
        action: 'new' as const, lineId: id, title: line.title,
        motif: line.motif, subject: line.subject, entries: 1, hits: 1,
      }),
    });
  }

  if (decision.lineId === null) fail(`merge 缺 lineId（③ 应已拦下）：${JSON.stringify(decision)}`);
  const index = lines.findIndex((line) => line.id === decision.lineId);
  if (index < 0) fail(`merge 的 lineId 不在话题库（③ 应已拦下）：${JSON.stringify(decision.lineId)}`);
  const line = lines[index];
  if (!sameIdentity(decision, line)) {
    fail(`merge 的 (motif, subject) 与 ${line.id} 不同（③ 应已拦下）：${JSON.stringify(decision)}`);
  }
  const nextLine: MotifLine = Object.freeze({
    id: line.id,
    motif: line.motif,
    subject: line.subject,
    title: line.title,
    entries: Object.freeze([...line.entries, entry]),
    firstAt: Math.min(line.firstAt, at),
    lastAt: Math.max(line.lastAt, at),
    hits: line.hits + 1,
  });
  const next = [...lines];
  next[index] = nextLine;
  return Object.freeze({
    lines: Object.freeze(next),
    reading: Object.freeze({
      action: 'merge' as const, lineId: line.id, title: nextLine.title,
      motif: nextLine.motif, subject: nextLine.subject,
      entries: nextLine.entries.length, hits: nextLine.hits,
    }),
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// ⑦ loop：逐段 一次请求 → 校验 → 重试 ≤2 → 落库／pending
// ─────────────────────────────────────────────────────────────────────────────

/** 模型调用请求（本件造请求、调用方执行）。 */
export interface AskMotifModelRequest {
  readonly eventId: string;
  readonly prompt: string;
  readonly promptVersion: string;
  readonly thinking: { readonly type: 'disabled' };
  readonly maxTokens: number;
  readonly temperature: number;
  readonly attempt: number;
}

/** 模型调用注入（返回模型原文；解析与校验都归本件）。 */
export type AskMotifModel = (request: AskMotifModelRequest) => Promise<string> | string;

/** 一个对话段（sentences 里带 speaker）。 */
export interface MotifSegment {
  readonly eventId: string;
  readonly daypartKey: string;
  readonly sentences: readonly EventSentence[];
  readonly at?: number;
}

/** 一次尝试的读数。 */
export interface MotifAttemptReading {
  readonly attempt: number;
  readonly prompt: string;
  readonly rawReply: string | null;
  readonly parseError: string | null;
  readonly validation: MotifValidation | null;
  readonly errors: readonly string[];
}

/** 一个对话段的归并读数。 */
export interface MotifSegmentReading {
  readonly eventId: string;
  readonly daypartKey: string;
  readonly at: number;
  readonly status: 'merged' | 'created' | 'dropped' | 'pending' | 'alreadyMerged';
  readonly motif: number | null;
  readonly subject: string | null;
  readonly lineId: string | null;
  readonly summary: string | null;
  readonly why: string | null;
  readonly attempts: readonly MotifAttemptReading[];
  readonly lastError: string | null;
}

/** 归并入参。 */
export interface MotifMergeRequest {
  readonly lines?: readonly MotifLine[];
  readonly segments: readonly MotifSegment[];
  readonly now: number;
  readonly askModel: AskMotifModel;
  readonly posOf: PosTable;
  readonly table?: MotifTable;
}

/** 归并结果。 */
export interface MotifMergeResult {
  readonly lines: readonly MotifLine[];
  readonly readings: readonly MotifSegmentReading[];
  readonly pending: readonly { readonly eventId: string; readonly daypartKey: string; readonly lastError: string }[];
  readonly counts: {
    readonly merged: number;
    readonly created: number;
    readonly dropped: number;
    readonly pending: number;
    readonly alreadyMerged: number;
    readonly attempts: number;
  };
}

/** 解析：只认一行 JSON 对象（与 v8 同口径，宽容接收端由调用方在外层做）。 */
export function parseMotifReply(raw: string): { readonly ok: true; readonly raw: Record<string, unknown> } | { readonly ok: false; readonly why: string } {
  if (typeof raw !== 'string') return { ok: false, why: `回复不是字符串：${JSON.stringify(raw)}` };
  const text = raw.trim();
  if (text === '') return { ok: false, why: '空回复' };
  if (text.includes('\n')) return { ok: false, why: `不是一行（${String(text.split('\n').length)} 行）` };
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch (error) {
    return { ok: false, why: `JSON 坏：${error instanceof Error ? error.message : String(error)}` };
  }
  if (!isRecord(value)) return { ok: false, why: `JSON 不是对象：${text.slice(0, 80)}` };
  return { ok: true, raw: value };
}

/** loop：逐段一次请求 → 校验 → 带错误重下（≤2 次）→ 落库／pending。 */
export async function mergeMotifLines(request: MotifMergeRequest): Promise<MotifMergeResult> {
  if (!isRecord(request)) fail(`mergeMotifLines 入参须为对象`);
  const now = request.now;
  if (typeof now !== 'number' || !Number.isFinite(now)) fail(`mergeMotifLines.now 须为有限数`);
  if (typeof request.askModel !== 'function') fail('缺注入 askModel（本件不自造规则版顶替）');
  if (request.posOf === null || typeof request.posOf !== 'object' || typeof request.posOf.get !== 'function') {
    fail('缺注入 posOf（事实校验的词性表）');
  }
  if (!Array.isArray(request.segments)) fail(`mergeMotifLines.segments 须为数组`);
  const table = request.table ?? loadMotifTable();
  let lines: readonly MotifLine[] = Object.freeze([...(request.lines ?? [])]);
  const readings: MotifSegmentReading[] = [];
  const pending: { eventId: string; daypartKey: string; lastError: string }[] = [];
  const seen = new Set<string>();
  let attemptsTotal = 0;

  for (const segment of request.segments) {
    if (!isRecord(segment)) fail('segments[] 须为对象');
    const eventId = typeof segment.eventId === 'string' && segment.eventId !== '' ? segment.eventId : fail('segments[].eventId 须为非空串');
    if (seen.has(eventId)) fail(`segments[] 里 eventId 重复：${JSON.stringify(eventId)}`);
    seen.add(eventId);
    if (!Array.isArray(segment.sentences) || segment.sentences.length === 0) fail(`segments[].sentences 须为非空数组`);
    const daypartKey = typeof segment.daypartKey === 'string' && segment.daypartKey !== ''
      ? segment.daypartKey
      : fail(`segments[].daypartKey 须为非空串：${JSON.stringify(segment.daypartKey)}`);
    const at = typeof segment.at === 'number' && Number.isFinite(segment.at) ? segment.at : now;
    const texts = segment.sentences.map((sentence) => sentence.text);

    const existing = lines.find((line) => line.entries.some((entry) => entry.eventId === eventId));
    if (existing !== undefined) {
      readings.push(Object.freeze({
        eventId, daypartKey, at, status: 'alreadyMerged' as const,
        motif: existing.motif, subject: existing.subject, lineId: existing.id,
        summary: null, why: null, attempts: Object.freeze([]), lastError: null,
      }));
      continue;
    }

    const attemptReadings: MotifAttemptReading[] = [];
    let previousErrors: readonly string[] = Object.freeze([]);
    let settled = false;
    for (let attempt = 1; attempt <= MOTIF_MAX_ATTEMPTS && !settled; attempt += 1) {
      attemptsTotal += 1;
      const prompt = buildMotifPrompt({
        eventId, daypartKey, sentences: segment.sentences,
        rows: motifLibraryOf(lines), table, retryErrors: previousErrors,
      });
      let rawReply: string | null = null;
      let parseError: string | null = null;
      let validation: MotifValidation | null = null;
      try {
        const reply = await request.askModel(Object.freeze({
          eventId, prompt, promptVersion: MOTIF_PROMPT_VERSION,
          thinking: MOTIF_THINKING, maxTokens: MOTIF_MAX_TOKENS,
          temperature: MOTIF_TEMPERATURE, attempt,
        }));
        rawReply = typeof reply === 'string' ? reply : String(reply);
        const parsed = parseMotifReply(rawReply);
        if (!parsed.ok) {
          parseError = parsed.why;
          previousErrors = Object.freeze([parsed.why]);
        } else {
          validation = validateMotifDecision(parsed.raw, lines, texts, request.posOf);
          previousErrors = validation.errors;
        }
      } catch (error) {
        parseError = `调用失败：${error instanceof Error ? error.message : String(error)}`;
        previousErrors = Object.freeze([parseError]);
      }
      const errors = validation === null ? Object.freeze(parseError === null ? [] : [parseError]) : validation.errors;
      attemptReadings.push(Object.freeze({ attempt, prompt, rawReply, parseError, validation, errors }));
      if (validation !== null && validation.ok && validation.decision !== null) {
        const applied = applyMotifDecision(lines, { eventId }, validation.decision, at);
        lines = applied.lines;
        const decision = validation.decision;
        const status = decision.action === 'merge' ? 'merged' : decision.action === 'new' ? 'created' : 'dropped';
        readings.push(Object.freeze({
          eventId, daypartKey, at, status,
          motif: decision.motif, subject: decision.subject,
          lineId: applied.reading.lineId,
          summary: decision.summary === '' ? null : decision.summary,
          why: decision.why, attempts: Object.freeze([...attemptReadings]), lastError: null,
        }));
        settled = true;
      }
    }
    if (!settled) {
      const lastError = previousErrors.length > 0 ? previousErrors.join('；') : '云端未给出可用回复';
      pending.push(Object.freeze({ eventId, daypartKey, lastError }));
      readings.push(Object.freeze({
        eventId, daypartKey, at, status: 'pending' as const,
        motif: null, subject: null, lineId: null, summary: null, why: null,
        attempts: Object.freeze([...attemptReadings]), lastError,
      }));
    }
  }

  const count = (status: MotifSegmentReading['status']): number =>
    readings.filter((reading) => reading.status === status).length;
  return Object.freeze({
    lines,
    readings: Object.freeze(readings),
    pending: Object.freeze(pending),
    counts: Object.freeze({
      merged: count('merged'), created: count('created'), dropped: count('dropped'),
      pending: count('pending'), alreadyMerged: count('alreadyMerged'), attempts: attemptsTotal,
    }),
  });
}
