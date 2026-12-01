/**
 * core/memory/topic-tree.ts —— 〔H293〕母题 → 话题线 → 事件段（两步判断）
 *
 * ## 口径（所有者订正逐字）
 * 「我的意思是在母题下面开话题线。这样一条线先有个形状。」
 * ```
 * 母题（16 个，定形状）
 *  └ 话题线（同一母题下可以有多条；线的身份是它的编号＋它已经挂了哪些段）
 *      └ 事件段（一串摘要）
 * ```
 * 主体不再是键：它是某条线自然长出来的内容（可作线的标题来源），不参与相等判断。
 *
 * ## 判断流程（两步，第二步范围窄）
 * ```
 * 第一步  这一段属于哪个母题？       16 选 1
 * 第二步  在那个母题下面看现有几条线
 *         选一条接上（接在某段之后）／在这个母题下开一条新线
 * ```
 * 一次请求同时要模型交付：母题（1..16）＋动作（接已有／开新线／不落线）＋`lineId`／`afterEventId`／
 * `lineName`／`summary`／`why`。
 *
 * ## 校验（六条，逐条给读数；② 是本单的核心）
 * ```
 * ① motif ∈ 1..16
 * ② 接已有：lineId 存在；该线的 motif 与本次相同；afterEventId 在该线上真实存在
 * ③ 开新线：lineName 非空
 * ④ 不落线：why 非空
 * ⑤ summary 非空 ≤25 字；事实校验（数字／专名／宾语；`fact-check.ts:checkFactFaithfulness`）
 * ⑥ 宽容解析（H289 那套；接收端给出 parseMode，本件只按读数判）
 * ```
 * ② 的「motif 必须相同」把跨形状的错接挡在机械层：同一段想接到别的母题下面的线上，一律红。
 *
 * ## 本件与 `topic-motif.ts`（H292 母题●主体）**并列**
 * v9 那条链一字未动（`app/scripts/h292-motif-check.mjs` 仍绿）；本件是 H293 结构的可执行形态。
 * 母题表与「按编号取母题」复用 `topic-motif.ts` 的只读装载（母题表只有一个事实源）。
 *
 * ## 〔H294〕v11：第二步的追问（接之前先看空白）
 * v10 一字未动（`TREE_PROMPT_PATH`／六条／`validateTreeDecision` 仍是 H293 口径）；
 * v11 只加两处：① 正文多一段【第二步的追问】＋输出多两个字段（`loadTreeGapPrompt`）；
 * ② 校验多一条 ⑦（`validateGapDecision`：gapSinceLast 是 true｜false；为 true 时 gapWhy 非空）。
 * ⑦ 只管「空白标记有没有给出」，不判「空白判断对不对」——判断好不好由人逐行看。
 *
 * ## 纪律
 * - 纯函数＋注入：不读时钟／环境／随机；入参不动，返回冻结新对象；注入缺失／形状不对一律抛。
 * - 例外：提示词正文（`prompts/topic-merge.v10.md`）只读一次、按进程缓存；母题表由 `topic-motif.ts` 缓存。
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
import type { EventSentence } from './theme-of-event.js';
import {
  MOTIF_COUNT,
  loadMotifTable,
  motifOf,
  parseMotifId,
  type Motif,
  type MotifTable,
} from './topic-motif.js';

function fail(message: string): never {
  throw new Error(`[memory] ${message}`);
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

// ─────────────────────────────────────────────────────────────────────────────
// 参数
// ─────────────────────────────────────────────────────────────────────────────

/** 提示词正文的数据件（单一事实源）。 */
export const TREE_PROMPT_PATH = 'prompts/topic-merge.v10.md';
/** 正文所在小节标题（该小节下第一个围栏块＝提示词正文，逐字取用、不加工）。 */
export const TREE_PROMPT_SECTION = '## 一、提示词正文';
/** 提示词版本（读数挂载点）。 */
export const TREE_PROMPT_VERSION = 'h293-v10';
/**
 * 〔H294〕v11 提示词：v10 正文 ＋【第二步的追问】（接之前先看空白）＋ `gapSinceLast`／`gapWhy` 两个字段。
 * 与 v10 并列：默认路径／版本／六条校验一字未动，v11 只走 `loadTreeGapPrompt` ＋ `validateGapDecision`。
 */
export const TREE_GAP_PROMPT_PATH = 'prompts/topic-merge.v11.md';
/** v11 版本号（读数挂载点）。 */
export const TREE_GAP_PROMPT_VERSION = 'h294-v11';
/** `gapWhy` 的读数上限（一句话；只作读数，不作闸门）。 */
export const TREE_GAP_WHY_MAX_CHARS = 60;
/** 摘要字数上限（简报逐字 ≤25 字）。 */
export const TREE_SUMMARY_MAX_CHARS = 25;
/** 一次对话段最多尝试次数＝首次 ＋ 2 次重下（与 v8／v9 同口径）。 */
export const TREE_MAX_ATTEMPTS = 3;
/** 模型调用上限。 */
export const TREE_MAX_TOKENS = 400;
/** 采样温度。 */
export const TREE_TEMPERATURE = 0;
/** 思考链开关（必带；不带会空回复）。 */
export const TREE_THINKING = Object.freeze({ type: 'disabled' as const });
/** 线的 id 前缀（身份是编号＋它已经挂了哪些段）。 */
export const TREE_LINE_ID_PREFIX = 'ts:';
/** 宽容解析的合法读数（H289 那套的 parseMode 集合）。 */
export const TREE_PARSE_MODES: readonly string[] = Object.freeze([
  'raw', 'fenced', 'embedded', 'multiline', 'repaired', 'unparsable',
]);

// ─────────────────────────────────────────────────────────────────────────────
// ① 提示词：正文从 v10 文件读，本件只拼输入
// ─────────────────────────────────────────────────────────────────────────────

/** 从 markdown 取指定小节下的第一个围栏块正文（缺件／空正文一律抛）。 */
export function extractTreePromptBody(
  markdown: string,
  section: string = TREE_PROMPT_SECTION,
): string {
  if (typeof markdown !== 'string') fail(`提示词文件内容须为字符串：${JSON.stringify(markdown)}`);
  const sectionAt = markdown.indexOf(section);
  if (sectionAt < 0) fail(`提示词文件缺小节「${section}」：${TREE_PROMPT_PATH}`);
  const openAt = markdown.indexOf('```', sectionAt + section.length);
  if (openAt < 0) fail(`提示词文件「${section}」小节下没有围栏块：${TREE_PROMPT_PATH}`);
  const bodyAt = openAt + 3;
  const closeAt = markdown.indexOf('```', bodyAt);
  if (closeAt < 0) fail(`提示词文件的围栏块没有收尾：${TREE_PROMPT_PATH}`);
  // 围栏首行可能是语言标记（```text），整行去掉。
  const rawBody = markdown.slice(bodyAt, closeAt);
  const trimmed = rawBody.replace(/^[\r\n]*[A-Za-z]*[\r\n]+/u, '');
  const body = trimmed.trim();
  if (body === '') fail(`提示词正文是空的：${TREE_PROMPT_PATH}`);
  return body;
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

let promptBodyCache: string | null = null;

/** 读提示词 v10 正文（首次读盘后按进程缓存）。 */
export function loadTreePrompt(): string {
  if (promptBodyCache !== null) return promptBodyCache;
  promptBodyCache = extractTreePromptBody(readFileSync(repoFile(TREE_PROMPT_PATH), 'utf8'));
  return promptBodyCache;
}

let gapPromptBodyCache: string | null = null;

/** 读提示词 v11 正文（H294；首次读盘后按进程缓存）。与 v10 各自独立，互不覆盖。 */
export function loadTreeGapPrompt(): string {
  if (gapPromptBodyCache !== null) return gapPromptBodyCache;
  gapPromptBodyCache = extractTreePromptBody(
    readFileSync(repoFile(TREE_GAP_PROMPT_PATH), 'utf8'),
    TREE_PROMPT_SECTION,
  );
  return gapPromptBodyCache;
}

// ─────────────────────────────────────────────────────────────────────────────
// ② 数据结构：一条线 ＝ 编号 ＋ 母题 ＋ 标题 ＋ 按顺序挂着的段
// ─────────────────────────────────────────────────────────────────────────────

/** 线上的一个事件段（摘要；按挂上的顺序排）。 */
export interface TopicTreeEntry {
  readonly eventId: string;
  readonly summary: string;
  /** epoch 毫秒。 */
  readonly at: number;
  /** 时段键（`2026-07-12#晚上`；树里显示成 `[07-12 晚上]`）。 */
  readonly daypartKey: string;
}

/** 一条话题线：身份＝编号（`ts:N`）＋它已经挂了哪些段；母题是它所属的形状。 */
export interface TopicTreeLine {
  readonly id: string;
  /** 母题编号 1..16（形状）。 */
  readonly motif: number;
  /** 标题（这条线发展到现在是什么）。 */
  readonly name: string;
  readonly entries: readonly TopicTreeEntry[];
  readonly firstAt: number;
  readonly lastAt: number;
  readonly hits: number;
}

/** 动作：模型的三个选项。 */
export type TopicTreeAction = 'merge' | 'new' | 'drop';

/** 模型可产出的动作集。 */
export const TREE_ACTIONS: readonly TopicTreeAction[] = Object.freeze(['merge', 'new', 'drop']);

/** 通过校验后的规范化决定（字段齐、类型对）。 */
export interface TopicTreeDecision {
  readonly action: TopicTreeAction;
  readonly motif: number;
  readonly lineId: string | null;
  readonly afterEventId: string | null;
  readonly lineName: string | null;
  readonly summary: string;
  readonly why: string | null;
  /** 〔H294／v11〕这一段落不落在一次空白之后（⑦ 通过后给出；v10 决定不带）。 */
  readonly gapSinceLast?: boolean;
  /** 〔H294／v11〕一句话说明那段空白是什么（`gapSinceLast=false` 时可为空串）。 */
  readonly gapWhy?: string | null;
}

/** 单条校验读数（①…⑥，与简报逐条对应；⑦ 是 v11 新加的 gap 字段形状）。 */
export interface TopicTreeCheck {
  readonly id: '①' | '②' | '③' | '④' | '⑤' | '⑥' | '⑦';
  readonly name: string;
  readonly ok: boolean;
  readonly detail: string;
}

/** 接收端读数（H289 宽容解析给出的 parseMode；本件只按读数判 ⑥）。 */
export interface TreeReceiverReading {
  readonly parseMode: string;
  readonly repairs?: readonly string[];
}

/** 一次云端回复的校验结果。 */
export interface TopicTreeValidation {
  readonly ok: boolean;
  readonly checks: readonly TopicTreeCheck[];
  readonly errors: readonly string[];
  readonly decision: TopicTreeDecision | null;
}

// ─────────────────────────────────────────────────────────────────────────────
// ③ 取料 ＋ 拼提示词
// ─────────────────────────────────────────────────────────────────────────────

/** 一个事件段（拼提示词要句子，落库要摘要）。 */
export interface TopicTreeSegment {
  readonly eventId: string;
  readonly daypartKey: string;
  readonly sentences: readonly EventSentence[];
  readonly at?: number;
}

function speakerLabel(speaker: unknown): string {
  if (speaker === 'her') return '我';
  if (speaker === 'user') return '他';
  return '旁白';
}

function motifTableLines(table: MotifTable): string[] {
  return table.motifs.map((motif) => `- ${String(motif.id)}｜${motif.name}｜${motif.form}`);
}

function libraryLines(lines: readonly TopicTreeLine[], table: MotifTable): string[] {
  if (lines.length === 0) return ['（还没有话题线）'];
  return lines.map((line) => {
    const motifName = motifOf(table, line.motif).name;
    const segments = line.entries.length === 0
      ? '（还没有段）'
      : line.entries
        .map((entry, index) => `${String(index + 1)}. ${entry.eventId} ${entry.summary}`)
        .join('；');
    return `- ${line.id}｜母题 ${String(line.motif)} ${motifName}｜标题 ${line.name}｜段：${segments}`;
  });
}

/** 拼一次请求的完整提示词（规则正文逐字 ＋ 甲／乙／丙三块输入 ＋ 可选重下错误）。 */
export function buildTreePrompt(input: {
  readonly eventId: string;
  readonly daypartKey?: string;
  readonly sentences: readonly EventSentence[];
  readonly lines: readonly TopicTreeLine[];
  readonly table?: MotifTable;
  readonly retryErrors?: readonly string[];
  /** 规则正文（缺省＝v10）；H294 传 `loadTreeGapPrompt()` 走 v11。 */
  readonly promptBody?: string;
}): string {
  if (!isRecord(input)) fail(`buildTreePrompt 入参须为对象：${JSON.stringify(input)}`);
  const eventId = typeof input.eventId === 'string' && input.eventId !== ''
    ? input.eventId
    : fail('buildTreePrompt.eventId 须为非空串');
  if (!Array.isArray(input.sentences) || input.sentences.length === 0) {
    fail(`buildTreePrompt.sentences 须为非空数组：${JSON.stringify(input.sentences)}`);
  }
  const table = input.table ?? loadMotifTable();
  const lines = input.lines;
  const retryErrors = input.retryErrors ?? [];
  const sentenceLines = input.sentences.map((sentence, index) =>
    `${String(index + 1)}. ${speakerLabel(sentence.speaker)}：${sentence.text}`);
  const body = typeof input.promptBody === 'string' && input.promptBody.trim() !== ''
    ? input.promptBody
    : loadTreePrompt();
  const parts: string[] = [
    body,
    '',
    '本次输入',
    input.daypartKey === undefined ? `本次对话段：${eventId}` : `本次对话段：${eventId}（时段 ${input.daypartKey}）`,
    '【甲】母题表（十六个，每个一句"它会以什么形式出现"）：',
    ...motifTableLines(table),
    '【乙】现有话题线（每条标着：它属于哪个母题、它的标题、它已经挂了哪些段，按顺序）：',
    ...libraryLines(lines, table),
    `【丙】新的一段对话（共 ${String(input.sentences.length)} 句）：`,
    ...sentenceLines,
  ];
  if (retryErrors.length > 0) {
    parts.push(`上一次回复没通过校验：${retryErrors.join('；')}。请按规则重下，只回一行 JSON。`);
  }
  return parts.join('\n');
}

// ─────────────────────────────────────────────────────────────────────────────
// ④ 解析 ＋ 校验（六条）
// ─────────────────────────────────────────────────────────────────────────────

const ACTION_ALIASES: Readonly<Record<string, TopicTreeAction>> = Object.freeze({
  '接已有': 'merge',
  '落线': 'merge',
  merge: 'merge',
  '开新线': 'new',
  '开线': 'new',
  new: 'new',
  '不落线': 'drop',
  drop: 'drop',
});

/** 宽容收下动作名（v10 用中文三选一；英文口径与旧中文名作同义词）。 */
export function normalizeTreeAction(value: unknown): TopicTreeAction | null {
  const raw = typeof value === 'string' ? value.trim() : '';
  return ACTION_ALIASES[raw] ?? null;
}

/** 宽容收下母题编号（复用 v9 口径：数字或数字串；其余一律 null，不猜最近的值）。 */
export const parseTreeMotifId = parseMotifId;

function check(
  id: TopicTreeCheck['id'],
  name: string,
  ok: boolean,
  detail: string,
): TopicTreeCheck {
  return Object.freeze({ id, name, ok, detail });
}

/** 该线上是否真有这一段（afterEventId 的「真实存在」）。 */
export function entryOf(line: TopicTreeLine, eventId: string): TopicTreeEntry | null {
  return line.entries.find((entry) => entry.eventId === eventId) ?? null;
}

/**
 * **六条校验**（简报逐字；`app/scripts/h293-tree-check.mjs` 逐条造反例，负控制必须真报错）。
 * `texts` 是该对话段全部句子原文；`posOf` 是事实校验的词性表；`receiver` 是宽容解析的读数。
 */
export function validateTreeDecision(
  candidate: Record<string, unknown>,
  lines: readonly TopicTreeLine[],
  texts: readonly string[],
  posOf: PosTable,
  receiver?: TreeReceiverReading,
): TopicTreeValidation {
  if (!isRecord(candidate)) fail(`validateTreeDecision.candidate 须为对象：${JSON.stringify(candidate)}`);
  if (!Array.isArray(lines)) fail(`validateTreeDecision.lines 须为数组：${JSON.stringify(lines)}`);
  const checks: TopicTreeCheck[] = [];
  const errors: string[] = [];

  const action = normalizeTreeAction(candidate.action);
  const motif = parseMotifId(candidate.motif);
  const lineId = typeof candidate.lineId === 'string' ? candidate.lineId.trim() : '';
  const afterEventId = typeof candidate.afterEventId === 'string' ? candidate.afterEventId.trim() : '';
  const lineName = typeof candidate.lineName === 'string' ? candidate.lineName.trim() : '';
  const summary = typeof candidate.summary === 'string' ? candidate.summary.trim() : '';
  const why = typeof candidate.why === 'string' ? candidate.why.trim() : '';

  // ① motif ∈ 1..16
  const motifOk = motif !== null;
  checks.push(check('①', `motif ∈ 1..${String(MOTIF_COUNT)}`, motifOk,
    motifOk
      ? `motif=${String(motif)}`
      : `收到 motif=${JSON.stringify(candidate.motif ?? null)}（须为 1..${String(MOTIF_COUNT)} 的整数）`));
  if (!motifOk) errors.push(`① motif 须为 1..${String(MOTIF_COUNT)} 的整数，收到 ${JSON.stringify(candidate.motif ?? null)}`);

  // ② 接已有：lineId 存在 且 该线的 motif 与本次相同 且 afterEventId 在该线上真实存在
  let mergeOk = true;
  let mergeDetail = '本条不是接已有，不适用';
  if (action === 'merge') {
    const known: TopicTreeLine | null = lineId === '' ? null : (lines.find((line) => line.id === lineId) ?? null);
    if (known === null) {
      mergeOk = false;
      mergeDetail = lineId === ''
        ? '缺 lineId'
        : `lineId=${JSON.stringify(lineId)} 不在当前清单（现有 ${String(lines.length)} 条：${lines.map((line) => line.id).join('／') || '空'}）`;
    } else if (motif === null) {
      mergeOk = false;
      mergeDetail = `lineId=${lineId} 存在，但本次的 motif 不成立（${JSON.stringify(candidate.motif ?? null)}）`;
    } else if (known.motif !== motif) {
      mergeOk = false;
      mergeDetail = `lineId=${lineId} 属于母题 ${String(known.motif)}「${motifNameOf(known.motif)}」，与本次母题 ${String(motif)} 不同（跨形状的错接）`;
    } else if (afterEventId === '') {
      mergeOk = false;
      mergeDetail = `lineId=${lineId} 存在、母题相同，但缺 afterEventId（接在哪一段之后）`;
    } else if (entryOf(known, afterEventId) === null) {
      mergeOk = false;
      mergeDetail = `lineId=${lineId} 上没有 eventId=${JSON.stringify(afterEventId)} 这一段（该线现有：${known.entries.map((entry) => entry.eventId).join('／')}）`;
    } else {
      mergeDetail = `lineId=${lineId} 存在、母题 ${String(known.motif)} 与本次相同、afterEventId=${afterEventId} 在该线上真实存在`;
    }
  }
  checks.push(check('②', '接已有：lineId 存在；该线的 motif 与本次相同；afterEventId 在该线上真实存在',
    mergeOk, mergeDetail));
  if (!mergeOk) errors.push(`② ${mergeDetail}`);

  // ③ 开新线：lineName 非空
  let newOk = true;
  let newDetail = '本条不是开新线，不适用';
  if (action === 'new') {
    if (lineName === '') {
      newOk = false;
      newDetail = '缺 lineName／lineName 为空';
    } else {
      newDetail = `lineName=${lineName}（${String(lineName.length)} 字）`;
    }
  }
  checks.push(check('③', '开新线：lineName 非空', newOk, newDetail));
  if (!newOk) errors.push(`③ ${newDetail}`);

  // ④ 不落线：why 非空
  let dropOk = true;
  let dropDetail = '本条不是不落线，不适用';
  if (action === 'drop') {
    if (why === '') {
      dropOk = false;
      dropDetail = '缺 why';
    } else {
      dropDetail = `why=${why}`;
    }
  }
  checks.push(check('④', '不落线：why 非空', dropOk, dropDetail));
  if (!dropOk) errors.push(`④ ${dropDetail}`);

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
  } else if (summary.length > TREE_SUMMARY_MAX_CHARS) {
    summaryOk = false;
    summaryDetail = `${String(summary.length)} 字 > ${String(TREE_SUMMARY_MAX_CHARS)} 字：${summary}`;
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
    '⑤', `接已有／开新线：summary 非空 ≤${String(TREE_SUMMARY_MAX_CHARS)} 字；事实（数字／专名／宾语）在原文`,
    summaryGateOk, summaryApplicable ? `${summaryDetail}；事实：${factDetail}` : summaryDetail,
  ));
  if (!summaryOk) errors.push(`⑤ summary 必须非空且 ≤${String(TREE_SUMMARY_MAX_CHARS)} 字（${summaryDetail}）`);
  if (summaryApplicable && summaryOk && !factOk) {
    errors.push(`⑤ summary 事实不符：${offenders.map((finding) => `${finding.kind}「${finding.value}」`).join('／')}（原文里找不到）`);
  }

  // ⑥ 宽容解析（H289 那套）：接收端给出 parseMode，本件按读数判
  const parseMode = receiver === undefined ? 'raw' : receiver.parseMode;
  const repairs = receiver?.repairs ?? [];
  const parseOk = typeof parseMode === 'string' && parseMode !== 'unparsable' && TREE_PARSE_MODES.includes(parseMode);
  const parseDetail = parseOk
    ? `parseMode=${parseMode}${repairs.length > 0 ? `（修复：${repairs.join('／')}）` : ''}`
    : `parseMode=${JSON.stringify(parseMode)}：这一条回复抽不出 JSON 对象`;
  checks.push(check('⑥', '宽容解析（H289 那套）：抽得出 JSON 对象', parseOk, parseDetail));
  if (!parseOk) errors.push(`⑥ ${parseDetail}`);

  const ok = checks.every((reading) => reading.ok) && action !== null;
  if (action === null) {
    errors.push(`动作须为 接已有／开新线／不落线 之一，收到 ${JSON.stringify(candidate.action ?? null)}`);
  }
  const decision: TopicTreeDecision | null = ok && action !== null && motif !== null
    ? Object.freeze({
      action,
      motif,
      lineId: action === 'merge' ? lineId : null,
      afterEventId: action === 'merge' ? afterEventId : null,
      lineName: action === 'new' ? lineName : null,
      summary: action === 'drop' ? '' : summary,
      why: action === 'drop' ? why : null,
    })
    : null;
  return Object.freeze({ ok, checks: Object.freeze(checks), errors: Object.freeze(errors), decision });
}

/** 母题名（校验读数用；表缺失时不抛，回空串，校验照走）。 */
function motifNameOf(id: number): string {
  try {
    return motifOf(loadMotifTable(), id).name;
  } catch {
    return '';
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// ④′ ⑦ gap：v11 加的「接之前先看空白」两个字段（形状校验，不判判断对不对）
// ─────────────────────────────────────────────────────────────────────────────

/** 宽容收下 `gapSinceLast`：布尔、`"true"`／`"false"`、`"是"`／`"否"`、`1`／`0`；其余一律 null（不猜）。 */
export function parseGapSinceLast(value: unknown): boolean | null {
  if (typeof value === 'boolean') return value;
  if (value === 1 || value === 0) return value === 1;
  const raw = typeof value === 'string' ? value.trim().toLowerCase() : '';
  if (raw === 'true' || raw === '是') return true;
  if (raw === 'false' || raw === '否') return false;
  return null;
}

/**
 * **⑦ 校验（H294／v11）**：`gapSinceLast` 是 true｜false；为 true 时 `gapWhy` 非空（一句话）。
 * 前六条原样复用 `validateTreeDecision`（读数顺序仍是 ①…⑥，⑦ 追加在末尾），
 * 因此 v10 那条链的读数与判据一字未动。通过后决定里带 `gapSinceLast`／`gapWhy`。
 */
export function validateGapDecision(
  candidate: Record<string, unknown>,
  lines: readonly TopicTreeLine[],
  texts: readonly string[],
  posOf: PosTable,
  receiver?: TreeReceiverReading,
): TopicTreeValidation {
  const base = validateTreeDecision(candidate, lines, texts, posOf, receiver);
  const gapSinceLast = parseGapSinceLast(candidate.gapSinceLast);
  const gapWhy = typeof candidate.gapWhy === 'string' ? candidate.gapWhy.trim() : '';
  let gapOk = true;
  let gapDetail: string;
  if (gapSinceLast === null) {
    gapOk = false;
    gapDetail = `gapSinceLast 须为 true｜false，收到 ${JSON.stringify(candidate.gapSinceLast ?? null)}`;
  } else if (gapSinceLast && gapWhy === '') {
    gapOk = false;
    gapDetail = 'gapSinceLast=true，但 gapWhy 为空（这一段空白是什么，要用一句话写出来）';
  } else if (gapSinceLast) {
    gapDetail = `gapSinceLast=true；gapWhy=${gapWhy}（${String(gapWhy.length)} 字）`;
  } else {
    gapDetail = `gapSinceLast=false${gapWhy === '' ? '' : `；gapWhy=${gapWhy}（${String(gapWhy.length)} 字）`}`;
  }
  const checks: TopicTreeCheck[] = [...base.checks, check('⑦',
    'gapSinceLast 是 true｜false；为 true 时 gapWhy 非空（一句话）', gapOk, gapDetail)];
  const errors: string[] = [...base.errors];
  if (!gapOk) errors.push(`⑦ ${gapDetail}`);
  const ok = base.ok && gapOk;
  const decision: TopicTreeDecision | null = ok && base.decision !== null && gapSinceLast !== null
    ? Object.freeze({
      ...base.decision,
      gapSinceLast,
      gapWhy: gapWhy === '' ? null : gapWhy,
    })
    : null;
  return Object.freeze({ ok, checks: Object.freeze(checks), errors: Object.freeze(errors), decision });
}

// ─────────────────────────────────────────────────────────────────────────────
// ⑤ 落库：三条路径（只追加，不回改历史）
// ─────────────────────────────────────────────────────────────────────────────

/** 落库读数。 */
export interface TopicTreeApplyReading {
  readonly action: TopicTreeAction;
  readonly lineId: string | null;
  readonly name: string | null;
  readonly motif: number | null;
  readonly entries: number;
  readonly hits: number;
  /** 接在哪一段之后（merge 时给出）。 */
  readonly afterEventId: string | null;
}

/** 落库结果（`lines` 是新数组，入参不动）。 */
export interface TopicTreeApplyResult {
  readonly lines: readonly TopicTreeLine[];
  readonly reading: TopicTreeApplyReading;
}

/** 下一个线号（`ts:` 最大值 +1；不复用空号）。 */
export function nextTreeLineSeq(lines: readonly TopicTreeLine[]): number {
  let max = 0;
  for (const line of lines) {
    const match = /^ts:(\d+)$/u.exec(line.id);
    if (match !== null) max = Math.max(max, Number(match[1]));
  }
  return max + 1;
}

/**
 * **落库**：merge（接在 afterEventId 之后，历史顺序不动）／new（在该母题下建一条新线）／drop（不动线）。
 * 校验已在 ②③ 做；这里再核一次（手搓一条坏决定进来直接抛）。
 */
export function applyTreeDecision(
  lines: readonly TopicTreeLine[],
  segment: { readonly eventId: string; readonly daypartKey?: string },
  decision: TopicTreeDecision,
  at: number,
): TopicTreeApplyResult {
  if (!Array.isArray(lines)) fail(`applyTreeDecision.lines 须为数组：${JSON.stringify(lines)}`);
  if (typeof at !== 'number' || !Number.isFinite(at)) fail('applyTreeDecision.at 须为有限数');
  const eventId = typeof segment.eventId === 'string' && segment.eventId !== ''
    ? segment.eventId
    : fail('applyTreeDecision.segment.eventId 须为非空串');
  const daypartKey = typeof segment.daypartKey === 'string' && segment.daypartKey !== ''
    ? segment.daypartKey
    : '';

  if (decision.action === 'drop') {
    return Object.freeze({
      lines: Object.freeze([...lines]),
      reading: Object.freeze({
        action: 'drop' as const, lineId: null, name: null,
        motif: decision.motif, entries: 0, hits: 0, afterEventId: null,
      }),
    });
  }

  const entry: TopicTreeEntry = Object.freeze({ eventId, summary: decision.summary, at, daypartKey });

  if (decision.action === 'new') {
    if (decision.lineName === null || decision.lineName.trim() === '') {
      fail(`new 缺 lineName（③ 应已拦下）：${JSON.stringify(decision)}`);
    }
    const id = `${TREE_LINE_ID_PREFIX}${String(nextTreeLineSeq(lines))}`;
    const line: TopicTreeLine = Object.freeze({
      id,
      motif: decision.motif,
      name: decision.lineName,
      entries: Object.freeze([entry]),
      firstAt: at,
      lastAt: at,
      hits: 1,
    });
    return Object.freeze({
      lines: Object.freeze([...lines, line]),
      reading: Object.freeze({
        action: 'new' as const, lineId: id, name: line.name,
        motif: line.motif, entries: 1, hits: 1, afterEventId: null,
      }),
    });
  }

  if (decision.lineId === null) fail(`merge 缺 lineId（② 应已拦下）：${JSON.stringify(decision)}`);
  const index = lines.findIndex((line) => line.id === decision.lineId);
  if (index < 0) fail(`merge 的 lineId 不在话题库（② 应已拦下）：${JSON.stringify(decision.lineId)}`);
  const line: TopicTreeLine = lines[index];
  if (line.motif !== decision.motif) {
    fail(`merge 的母题 ${String(decision.motif)} 与 ${line.id} 的母题 ${String(line.motif)} 不同（② 应已拦下）：${JSON.stringify(decision)}`);
  }
  if (decision.afterEventId === null) fail(`merge 缺 afterEventId（② 应已拦下）：${JSON.stringify(decision)}`);
  const afterIndex = line.entries.findIndex((item: TopicTreeEntry) => item.eventId === decision.afterEventId);
  if (afterIndex < 0) {
    fail(`merge 的 afterEventId=${JSON.stringify(decision.afterEventId)} 不在 ${line.id} 上（② 应已拦下）：${JSON.stringify(decision)}`);
  }
  const entries = [...line.entries];
  entries.splice(afterIndex + 1, 0, entry);
  const nextLine: TopicTreeLine = Object.freeze({
    id: line.id,
    motif: line.motif,
    name: line.name,
    entries: Object.freeze(entries),
    firstAt: Math.min(line.firstAt, at),
    lastAt: Math.max(line.lastAt, at),
    hits: line.hits + 1,
  });
  const next = [...lines];
  next[index] = nextLine;
  return Object.freeze({
    lines: Object.freeze(next),
    reading: Object.freeze({
      action: 'merge' as const, lineId: line.id, name: nextLine.name,
      motif: nextLine.motif, entries: nextLine.entries.length, hits: nextLine.hits,
      afterEventId: decision.afterEventId,
    }),
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// ⑥ 树：按母题分组渲染
// ─────────────────────────────────────────────────────────────────────────────

/** 有线的母题，按「该母题第一条线出现的先后」排（简报复述的口径；只列有线的母题）。 */
function motifOrderOf(lines: readonly TopicTreeLine[]): number[] {
  const order: number[] = [];
  for (const line of lines) if (!order.includes(line.motif)) order.push(line.motif);
  return order;
}

/** `2026-07-12#晚上` → `[07-12 晚上]`；形状不符就原样给（渲染不在校验面）。 */
export function entryTimeLabel(daypartKey: string): string {
  const matched = /^\d{4}-(\d{2}-\d{2})#(\S+)$/u.exec(daypartKey);
  return matched === null ? '[—]' : `[${matched[1]} ${matched[2]}]`;
}

/**
 * 渲染树（`_tmp/h293/tree.md` 的正文）：
 * ```
 * 母题 12 我该不该等
 *   ├ 线 ts:3「四十天怎么等」
 *   │    1. [07-12 晚上] A#1 他说要走四十天，我数天不数条目
 *   └ …
 * ```
 * 只列有线的母题；母题分组按「该母题第一条线出现的先后」，同组内线按建立顺序；
 * 每条线内的段按挂上的顺序（简报示例里 母题 12 在前、母题 7 在后，即此口径）。
 */
export function renderTree(
  lines: readonly TopicTreeLine[],
  table: MotifTable = loadMotifTable(),
): string {
  if (!Array.isArray(lines)) fail(`renderTree.lines 须为数组：${JSON.stringify(lines)}`);
  const motifIds = motifOrderOf(lines);
  if (motifIds.length === 0) return '（空的树：还没有任何话题线）';
  const out: string[] = [];
  for (const motifId of motifIds) {
    const motif: Motif = motifOf(table, motifId);
    const mine = lines.filter((line) => line.motif === motifId);
    out.push(`母题 ${String(motif.id)} ${motif.name}`);
    for (const [index, line] of mine.entries()) {
      const isLast = index === mine.length - 1;
      out.push(`  ${isLast ? '└' : '├'} 线 ${line.id}「${line.name}」`);
      const indent = `  ${isLast ? ' ' : '│'}`;
      for (const [entryIndex, entry] of line.entries.entries()) {
        out.push(`${indent}    ${String(entryIndex + 1)}. ${entryTimeLabel(entry.daypartKey)} ${entry.eventId} ${entry.summary}`);
      }
    }
  }
  return out.join('\n');
}

/** 母题分布（每条母题下有几条线、几个段）：树交付里「六个母题各落几段」的读数。 */
export function treeDistribution(
  lines: readonly TopicTreeLine[],
  table: MotifTable = loadMotifTable(),
): readonly { readonly motif: number; readonly name: string; readonly lines: number; readonly segments: number }[] {
  return Object.freeze(motifOrderOf(lines)
    .map((id) => motifOf(table, id))
    .map((motif) => {
      const mine = lines.filter((line) => line.motif === motif.id);
      return Object.freeze({
        motif: motif.id,
        name: motif.name,
        lines: mine.length,
        segments: mine.reduce((sum, line) => sum + line.entries.length, 0),
      });
    }));
}

// ─────────────────────────────────────────────────────────────────────────────
// ⑦ loop：逐段 一次请求 → 校验 → 重试 ≤2 → 落库／pending
// ─────────────────────────────────────────────────────────────────────────────

/** 模型调用请求（本件造请求、调用方执行）。 */
export interface AskTreeModelRequest {
  readonly eventId: string;
  readonly prompt: string;
  readonly promptVersion: string;
  readonly thinking: { readonly type: 'disabled' };
  readonly maxTokens: number;
  readonly temperature: number;
  readonly attempt: number;
}

/** 模型调用注入（返回模型原文；解析与校验都归本件）。 */
export type AskTreeModel = (request: AskTreeModelRequest) => Promise<string> | string;

/** 解析：只认一行 JSON 对象（宽容接收端由调用方在外层做）。 */
export function parseTreeReply(raw: string): { readonly ok: true; readonly raw: Record<string, unknown> } | { readonly ok: false; readonly why: string } {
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

/** 一次尝试的读数。 */
export interface TopicTreeAttemptReading {
  readonly attempt: number;
  readonly prompt: string;
  readonly rawReply: string | null;
  readonly parseError: string | null;
  readonly validation: TopicTreeValidation | null;
  readonly errors: readonly string[];
}

/** 一个对话段的归并读数。 */
export interface TopicTreeSegmentReading {
  readonly eventId: string;
  readonly daypartKey: string;
  readonly at: number;
  readonly status: 'merged' | 'created' | 'dropped' | 'pending' | 'alreadyMerged';
  readonly motif: number | null;
  readonly lineId: string | null;
  readonly afterEventId: string | null;
  readonly name: string | null;
  readonly summary: string | null;
  readonly why: string | null;
  readonly attempts: readonly TopicTreeAttemptReading[];
  readonly lastError: string | null;
}

/** 归并入参。 */
export interface TopicTreeMergeRequest {
  readonly lines?: readonly TopicTreeLine[];
  readonly segments: readonly TopicTreeSegment[];
  readonly now: number;
  readonly askModel: AskTreeModel;
  readonly posOf: PosTable;
  readonly table?: MotifTable;
}

/** 归并结果。 */
export interface TopicTreeMergeResult {
  readonly lines: readonly TopicTreeLine[];
  readonly readings: readonly TopicTreeSegmentReading[];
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

/** loop：逐段一次请求 → 校验 → 带错误重下（≤2 次）→ 落库／pending。 */
export async function mergeTreeLines(request: TopicTreeMergeRequest): Promise<TopicTreeMergeResult> {
  if (!isRecord(request)) fail('mergeTreeLines 入参须为对象');
  const now = request.now;
  if (typeof now !== 'number' || !Number.isFinite(now)) fail('mergeTreeLines.now 须为有限数');
  if (typeof request.askModel !== 'function') fail('缺注入 askModel（本件不自造规则版顶替）');
  if (request.posOf === null || typeof request.posOf !== 'object' || typeof request.posOf.get !== 'function') {
    fail('缺注入 posOf（事实校验的词性表）');
  }
  if (!Array.isArray(request.segments)) fail('mergeTreeLines.segments 须为数组');
  const table = request.table ?? loadMotifTable();
  let lines: readonly TopicTreeLine[] = Object.freeze([...(request.lines ?? [])]);
  const readings: TopicTreeSegmentReading[] = [];
  const pending: { eventId: string; daypartKey: string; lastError: string }[] = [];
  const seen = new Set<string>();
  let attemptsTotal = 0;

  for (const segment of request.segments) {
    if (!isRecord(segment)) fail('segments[] 须为对象');
    const eventId = typeof segment.eventId === 'string' && segment.eventId !== '' ? segment.eventId : fail('segments[].eventId 须为非空串');
    if (seen.has(eventId)) fail(`segments[] 里 eventId 重复：${JSON.stringify(eventId)}`);
    seen.add(eventId);
    if (!Array.isArray(segment.sentences) || segment.sentences.length === 0) fail('segments[].sentences 须为非空数组');
    const daypartKey = typeof segment.daypartKey === 'string' && segment.daypartKey !== ''
      ? segment.daypartKey
      : fail(`segments[].daypartKey 须为非空串：${JSON.stringify(segment.daypartKey)}`);
    const at = typeof segment.at === 'number' && Number.isFinite(segment.at) ? segment.at : now;
    const texts = segment.sentences.map((sentence) => sentence.text);

    const existing = lines.find((line) => line.entries.some((entry) => entry.eventId === eventId));
    if (existing !== undefined) {
      readings.push(Object.freeze({
        eventId, daypartKey, at, status: 'alreadyMerged' as const,
        motif: existing.motif, lineId: existing.id, afterEventId: null, name: existing.name,
        summary: null, why: null, attempts: Object.freeze([]), lastError: null,
      }));
      continue;
    }

    const attemptReadings: TopicTreeAttemptReading[] = [];
    let previousErrors: readonly string[] = Object.freeze([]);
    let settled = false;
    for (let attempt = 1; attempt <= TREE_MAX_ATTEMPTS && !settled; attempt += 1) {
      attemptsTotal += 1;
      const prompt = buildTreePrompt({
        eventId, daypartKey, sentences: segment.sentences,
        lines, table, retryErrors: previousErrors,
      });
      let rawReply: string | null = null;
      let parseError: string | null = null;
      let validation: TopicTreeValidation | null = null;
      try {
        const reply = await request.askModel(Object.freeze({
          eventId, prompt, promptVersion: TREE_PROMPT_VERSION,
          thinking: TREE_THINKING, maxTokens: TREE_MAX_TOKENS,
          temperature: TREE_TEMPERATURE, attempt,
        }));
        rawReply = typeof reply === 'string' ? reply : String(reply);
        const parsed = parseTreeReply(rawReply);
        if (!parsed.ok) {
          parseError = parsed.why;
          previousErrors = Object.freeze([parsed.why]);
        } else {
          validation = validateTreeDecision(parsed.raw, lines, texts, request.posOf);
          previousErrors = validation.errors;
        }
      } catch (error) {
        parseError = `调用失败：${error instanceof Error ? error.message : String(error)}`;
        previousErrors = Object.freeze([parseError]);
      }
      const errors = validation === null ? Object.freeze(parseError === null ? [] : [parseError]) : validation.errors;
      attemptReadings.push(Object.freeze({ attempt, prompt, rawReply, parseError, validation, errors }));
      if (validation !== null && validation.ok && validation.decision !== null) {
        const applied = applyTreeDecision(lines, { eventId, daypartKey }, validation.decision, at);
        lines = applied.lines;
        const decision = validation.decision;
        const status = decision.action === 'merge' ? 'merged' : decision.action === 'new' ? 'created' : 'dropped';
        readings.push(Object.freeze({
          eventId, daypartKey, at, status,
          motif: decision.motif,
          lineId: applied.reading.lineId,
          afterEventId: applied.reading.afterEventId,
          name: applied.reading.name,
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
        motif: null, lineId: null, afterEventId: null, name: null,
        summary: null, why: null,
        attempts: Object.freeze([...attemptReadings]), lastError,
      }));
    }
  }

  const count = (status: TopicTreeSegmentReading['status']): number =>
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
