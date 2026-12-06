/**
 * core/memory/topic-agent-tidy-data.ts —— 取料＋提示词：v19 整理链的数据件（桩表／提示词／句群参数）读取与提示词拼装。
 */

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { cwd } from 'node:process';

import { clauseRangeLabel, parseClauseSplitParams, type ClauseGroup, type ClauseSplitParams } from './segment-clauses.js';
import { resolvePromptFile } from '../prompt/prompt-files.js';
import { fail, isRecord } from './topic-agent-shared.js';

// ═════════════════════════════════════════════════════════════════════════════
// 〔H303·tidy〕v19 整理链：**段 → 若干摘要**（摘要 → 选面 → 选桩＋并列数／允许不成条 → 记牵动）
//
// 这一节取代上面 H278–H291 的 v9 链（`mergeTopicLines` 那一套，保留并标 `deprecated`，便于回退）：
// ```
// v9   一个段 → 一个动作（接已有／开新线／不落线），摘要挂在话题线（ts:）上
// v19  一个段 → 若干条摘要，每条各自落：peg 非空 ⇒ 追加到桩（F01-P1…）；peg 空 ⇒ 进未成条池
// ```
// 桩表＝`app/data/motifs.json`（motifs/v3：12 面 × 36 桩，桩字段 `topic`）；提示词正文＝
// `prompts/topic-merge.v19.md`（单一事实源，本件不内联规则）；落库形状＝`app/data/topic-store-schema.json`。
//
// ## 纪律（与文件头同口径，v19 这一节同样守）
// - **核心零 I/O**：`tidySegment()` 不读文件、不发请求；模型口 `deps.askModel` 注入，正文 `deps.promptBody`、
//   桩表 `deps.pegs`、词性表 `deps.posOf` 全部注入。本节的 `loadTidyPegTable()`／`loadTidyPromptBody()`
//   是给**调用方**用的取料口，不在核心路径上。
// - 纯函数：不读时钟／环境／随机；入参不动，返回冻结新对象；注入缺失／形状不对一律抛（不兜底）。
// - 校验按 v19 九条：① summaries 非空数组 ② summary 非空且 ≤30 字 ③ sentences 在本段范围内
//   ④ peg 空串或 36 桩之一 ⑤ peg 非空 ⇒ face ∈ F01..F12 且与桩同面；**peg 空 ⇒ face 必须空**
//   ⑥ peg 非空 ⇒ ties ∈ 0..该面桩数−1；**peg 空 ⇒ ties＝0** ⑦ peg 非空 ⇒ also 空串或 36 桩且 ≠ peg；
//   **peg 空 ⇒ also 必须空** ⑧ 事实校验（数字／专名／宾语在覆盖句里） ⑨ 宽容解析
// - 宽容解析：原样／围栏／嵌入／多行／最小修复／多对象取最后一个；抽不出记 `unparsable`。
// - 被 ②⑤⑦⑧ 拦下（或整跑没拿到可用回复）⇒ 把具体错误写回下一次提示词重下，重试 ≤3 次（H309）；
//   重试用尽仍被拦 ⇒ 用最后一次的通过条目（被拦条目算该跑没票）；整跑一条都没过 ⇒ `tidyPending`（原文保留）。
// ═════════════════════════════════════════════════════════════════════════════

/**
 * 〔memory-v2·R3〕**整理链的提示词数据件（单一事实源）**：v22。
 *
 * v22 ＝ v19 正文 ＋ 开头一段**覆盖**：「第一条不再写摘要，`summary` 一律输出空串」。
 * 这是所有者 2026-12-01 的裁定（「摘要不要了」）落在提示词层；
 * **v19 文件保留不动**（回退只需把这一行改回 v19 的路径）。
 * 常量名沿用 `TIDY_V19_PROMPT_PATH` 不改：还有旧调用点按这个名字取（改名＝多一轮无谓改动）。
 */
export const TIDY_V19_PROMPT_PATH = 'prompts/topic-merge.v22.md';
/** v22 是从 v19 派生的：v19 **已移入归档**（`prompts/archive/`），本常量只作读数／回退时的指路。 */
export const TIDY_PREVIOUS_PROMPT_PATH = 'prompts/archive/topic-merge.v19.md';
/** v19 提示词正文所在小节（该小节下第一个围栏块＝正文，逐字取用）。 */
export const TIDY_V19_PROMPT_SECTION = '## 提示词正文';
/** 桩表数据件（12 面 × 36 桩，motifs/v3）。 */
export const TIDY_V19_PEG_TABLE_PATH = 'app/data/motifs.json';
/** 落库形状的事实源（桩结点 ＋ 未成条池）。 */
export const TIDY_V19_STORE_SCHEMA_PATH = 'app/data/topic-store-schema.json';
/** 提示词版本（读数挂载点）。 */
export const TIDY_V19_PROMPT_VERSION = 'v19';
/** 摘要字数上限（与提示词 v21 同值；H309 所有者裁定 25 → 30）。 */
export const TIDY_V19_SUMMARY_MAX_CHARS = 30;
/** 总尝试次数：首次 ＋ 重试 ≤3 次（H309 硬上限；`app/data/tidy-vote.json:params.retriesPerRun`）。 */
export const TIDY_V19_MAX_ATTEMPTS = 4;
/**
 * 触发「该跑重试」的条目级闸门（H309：②⑦⑧；H310：**追加 ⑤**——面填了、桩留空／面桩不同面是形状错，
 * 带具体错误重下，模型能改对；⑨ 是整跑解析，解析不出时本来就重试）。
 * 其余闸门（③④⑥）不触发重试：句子序号越界／桩不存在／ties 越界属不可由重下修好的同类问题。
 */
export const TIDY_V19_RETRY_GATES = Object.freeze(['②', '⑤', '⑦', '⑧'] as const);
/** 温度（简报口径：0）。 */
export const TIDY_V19_TEMPERATURE = 0;
/** max_tokens（简报口径：16000）。 */
export const TIDY_V19_MAX_TOKENS = 16000;
/** 思考强度（简报口径：low；请求参数原样交给调用方）。 */
export const TIDY_V19_THINKING_PARAMS = Object.freeze({ reasoning_effort: 'low' as const });
/**
 * 〔H310·ddl〕未成条池的遗忘 DDL：1 小时（与 `app/data/tidy-vote.json:params.unpeggedTtlMs` 同值）。
 * **删除已实现**：`unpegged-expiry.ts:expireUnpegged`，接线在 `daypart-close-tidy.ts:tidyDaypartSegments` 开头。
 */
export const TIDY_V19_UNPEGGED_TTL_MS = 60 * 60 * 1000;
/**
 * @deprecated〔H330〕机械句群参数件：**产品链已不读它**（「群」不再是闸门，见 `segment-clauses.ts` 文件头）。
 * 常量留着只为旧读数脚本／显式注入路径（`loadClauseSplitParams`）不断链。
 */
export const TIDY_CLAUSE_PARAMS_PATH = 'app/data/clause-split.json';
/**
 * @deprecated〔H330〕「条数＝群数」闸门已删除：摘要条数不设上下限、不要求覆盖、允许重叠。
 * 常量只作历史指针（报告里引用 H322 的那道闸门时用它）。
 */
export const TIDY_V19_COUNT_GATE = '⑩';

// ─────────────────────────────────────────────────────────────────────────────
// 〔H303〕① 桩表（motifs/v3：12 面 × 36 桩）
// ─────────────────────────────────────────────────────────────────────────────

/** 一个桩：id（F01-P1）＋肯定式定义（topic）＋所属面。 */
export interface TidyPeg {
  readonly id: string;
  readonly topic: string;
  readonly faceId: string;
  readonly faceName: string;
  readonly poles: readonly [string, string];
}

/** 一个生活面：id ＋ 名字 ＋ 两端 ＋ 面下的桩。 */
export interface TidyFace {
  readonly id: string;
  readonly name: string;
  readonly poles: readonly [string, string];
  readonly pegs: readonly TidyPeg[];
}

/** 桩表（运行时读法）。 */
export interface TidyPegTable {
  readonly file: string;
  readonly version: string;
  readonly faces: readonly TidyFace[];
  readonly pegs: readonly TidyPeg[];
  readonly byId: ReadonlyMap<string, TidyPeg>;
  readonly faceById: ReadonlyMap<string, TidyFace>;
}

/**
 * 桩表解析（**纯函数**：只吃已读出的 JSON 值，不碰盘）。形状不认识就抛，不猜：
 * 12 面／36 桩、每面两端、桩必须有非空 `topic`（v3 起桩不写成问句，带 `question` 即抛）。
 */
export function parseTidyPegTable(raw: unknown, file: string = TIDY_V19_PEG_TABLE_PATH): TidyPegTable {
  if (!isRecord(raw)) fail(`桩表须为对象：${JSON.stringify(raw)}`);
  const rawFaces = raw.faces;
  if (!Array.isArray(rawFaces) || rawFaces.length === 0) fail(`桩表缺 faces：${TIDY_V19_PEG_TABLE_PATH}`);
  const pegs: TidyPeg[] = [];
  const faces: TidyFace[] = rawFaces.map((face) => {
    if (!isRecord(face)) fail(`面形状不认识：${JSON.stringify(face)}`);
    const id = face.id;
    const name = face.name;
    if (typeof id !== 'string' || typeof name !== 'string') fail(`面形状不认识：${JSON.stringify(face)}`);
    const poles = face.poles;
    if (!Array.isArray(poles) || poles.length !== 2 || poles.some((pole) => typeof pole !== 'string' || pole.trim() === '')) {
      fail(`面 ${id} 的两端形状不认识：${JSON.stringify(poles)}`);
    }
    if (!Array.isArray(face.pegs) || face.pegs.length === 0) fail(`面 ${id} 没有桩`);
    const list: TidyPeg[] = face.pegs.map((peg) => {
      if (!isRecord(peg)) fail(`桩形状不认识：${JSON.stringify(peg)}`);
      const pegId = peg.id;
      const topic = peg.topic;
      if (typeof pegId !== 'string' || typeof topic !== 'string' || topic.trim() === '') {
        fail(`桩形状不认识（v3 要求 topic 字段）：${JSON.stringify(peg)}`);
      }
      if (Object.prototype.hasOwnProperty.call(peg, 'question')) {
        fail(`桩 ${pegId} 仍带 question 字段：v3 起桩只用 topic`);
      }
      const row: TidyPeg = Object.freeze({
        id: pegId,
        topic,
        faceId: id,
        faceName: name,
        poles: Object.freeze([poles[0] as string, poles[1] as string]) as unknown as readonly [string, string],
      });
      pegs.push(row);
      return row;
    });
    return Object.freeze({
      id,
      name,
      poles: Object.freeze([poles[0] as string, poles[1] as string]) as unknown as readonly [string, string],
      pegs: Object.freeze(list),
    });
  });
  const ids = pegs.map((peg) => peg.id);
  if (new Set(ids).size !== ids.length) fail('桩 id 有重复');
  if (pegs.length !== 36) fail(`桩数 ${String(pegs.length)} ≠ 36`);
  if (faces.length !== 12) fail(`面数 ${String(faces.length)} ≠ 12`);
  const version = typeof raw.version === 'string' ? raw.version : 'unknown';
  return Object.freeze({
    file,
    version,
    faces: Object.freeze(faces),
    pegs: Object.freeze(pegs),
    byId: new Map(pegs.map((peg) => [peg.id, peg])),
    faceById: new Map(faces.map((face) => [face.id, face])),
  });
}

let pegTableCache: TidyPegTable | null = null;

/** 读桩表（**取料口，不在核心路径上**）：首次读盘后按进程缓存；桩表是数据件，不是热配置。 */
export function loadTidyPegTable(file: string = TIDY_V19_PEG_TABLE_PATH): TidyPegTable {
  if (pegTableCache !== null && file === TIDY_V19_PEG_TABLE_PATH) return pegTableCache;
  const absolute = tidyDataFile(file);
  const parsed = parseTidyPegTable(JSON.parse(readFileSync(absolute, 'utf8')), file);
  if (file === TIDY_V19_PEG_TABLE_PATH) pegTableCache = parsed;
  return parsed;
}

/** 数据件路径：从 cwd 起向上找 ≤4 层（跟仓根相对路径约定走）；找不到就抛并列出试过的路径。 */
function tidyDataFile(relative: string): string {
  const candidates: string[] = [];
  let base = cwd();
  for (let depth = 0; depth < 4; depth += 1) {
    candidates.push(join(base, relative));
    base = join(base, '..');
  }
  for (const candidate of candidates) if (existsSync(candidate)) return candidate;
  return fail(`找不到数据件 ${relative}（试过：${candidates.join('｜')}）`);
}

// ─────────────────────────────────────────────────────────────────────────────
// 〔H303〕② 提示词（规则正文从 `prompts/topic-merge.v19.md` 逐字取；本件不再内联一份）
// ─────────────────────────────────────────────────────────────────────────────

/** 从 markdown 取指定小节下的第一个围栏块正文（缺小节／空正文一律抛）。 */
export function extractTidyPromptBody(markdown: string, heading: string = TIDY_V19_PROMPT_SECTION): string {
  if (typeof markdown !== 'string') fail(`提示词文件内容须为字符串：${JSON.stringify(markdown)}`);
  const sectionAt = markdown.indexOf(heading);
  if (sectionAt < 0) fail(`提示词文件缺小节「${heading}」：${TIDY_V19_PROMPT_PATH}`);
  const openAt = markdown.indexOf('```', sectionAt + heading.length);
  if (openAt < 0) fail(`提示词文件「${heading}」小节下没有围栏块：${TIDY_V19_PROMPT_PATH}`);
  const bodyAt = openAt + 3;
  const closeAt = markdown.indexOf('```', bodyAt);
  if (closeAt < 0) fail(`提示词文件的围栏块没有收尾：${TIDY_V19_PROMPT_PATH}`);
  const body = markdown.slice(bodyAt, closeAt).replace(/^[\r\n]+/u, '').trim();
  if (body === '') fail(`提示词正文是空的：${TIDY_V19_PROMPT_PATH}`);
  return body;
}

let tidyPromptCache: { readonly file: string; readonly body: string } | null = null;

/** 读 v19 提示词正文（**取料口，不在核心路径上**）：首次读盘后按进程缓存。 */
export function loadTidyPromptBody(file: string = TIDY_V19_PROMPT_PATH): { readonly file: string; readonly body: string } {
  if (tidyPromptCache !== null && file === TIDY_V19_PROMPT_PATH) return tidyPromptCache;
  // 〔取料口统一〕与 `creed-config.ts:loadCreedPrompt` 走同一个解析（先 cwd，再上溯 ≤4 层）；
  // 改前这里用本文件的 `tidyDataFile`，信念链却直接读相对路径 ⇒ 成品里两条链一个读得到、一个 ENOENT。
  const absolute = resolvePromptFile(file, '提示词');
  const loaded = Object.freeze({ file, body: extractTidyPromptBody(readFileSync(absolute, 'utf8')) });
  if (file === TIDY_V19_PROMPT_PATH) tidyPromptCache = loaded;
  return loaded;
}

let clauseParamsCache: { readonly file: string; readonly params: ClauseSplitParams } | null = null;

/**
 * 〔H322〕**读机械句群参数**（取料口，不在纯函数路径上）：与 H305 同一份 `app/data/clause-split.json`。
 * 首次读盘后按进程缓存；参数件形状不认识一律抛（`parseClauseSplitParams` 不兜底、不补默认）。
 *
 * 为什么要在这个位置读：条数守卫的**分母**（句群数）必须和 H305 的读数同源——两处读同一个参数件、
 * 同一支 `splitClauses()`，群数才有可比性（H321 的 18 vs H305 的 12 就是因为产品链根本没读它）。
 */
export function loadClauseSplitParams(file: string = TIDY_CLAUSE_PARAMS_PATH): ClauseSplitParams {
  if (clauseParamsCache !== null && clauseParamsCache.file === file) return clauseParamsCache.params;
  const absolute = tidyDataFile(file);
  const parsed: unknown = JSON.parse(readFileSync(absolute, 'utf8').replace(/^\uFEFF/u, ''));
  const params = parseClauseSplitParams(parsed);
  if (file === TIDY_CLAUSE_PARAMS_PATH) clauseParamsCache = Object.freeze({ file, params });
  return params;
}

/** 讲话人标签（与产品同口径：her→我／user→他）。 */export function tidySpeakerLabel(speaker: unknown): string {
  if (speaker === 'her') return '我';
  if (speaker === 'user') return '他';
  return '旁白';
}

/** 句子序号压缩：[3,4,5,7] → 「3–5, 7」（读数用）。 */
export function tidyCompressSeqs(seqs: readonly number[]): string {
  const sorted = [...new Set(seqs)].sort((a, b) => a - b);
  const out: string[] = [];
  let i = 0;
  while (i < sorted.length) {
    let j = i;
    while (j + 1 < sorted.length && (sorted[j + 1] as number) === (sorted[j] as number) + 1) j += 1;
    out.push(j === i ? String(sorted[i]) : `${String(sorted[i])}–${String(sorted[j])}`);
    i = j + 1;
  }
  return out.join(', ');
}

/** 面表注入行：面 id ＋ 面名 ＋ 两端；面下列这个面的桩（id ＋ 定义句）。12 面 36 桩全列。 */
export function tidyFaceTableLines(table: TidyPegTable): readonly string[] {
  const lines: string[] = [];
  for (const face of table.faces) {
    lines.push(`- 面 ${face.id}　${face.name}　两端：${face.poles[0]} ⇄ ${face.poles[1]}`);
    for (const peg of face.pegs) lines.push(`    · ${peg.id}　${peg.topic}`);
  }
  return lines;
}

/** 一句（与 `EventSentence` 同形；`speaker` 只用于渲染「我／他」；`t` 原样透传，只进原始记录，不参与校验）。 */
export interface TidySentence {
  readonly speaker?: string;
  readonly text: string;
  /** 这句的时间（epoch 秒）；缺省＝没有时间信息。 */
  readonly t?: number;
}

/** 拼一次请求的提示词入参。 */
export interface TidyPromptRequest {
  /** v19 规则正文（逐字；来自 `prompts/topic-merge.v19.md`）。 */
  readonly body: string;
  readonly segmentId: string;
  /** 来源标签（如 `[2026-06-26 睡前]`）；只作读。 */
  readonly label?: string;
  readonly daypartKey?: string;
  readonly sentences: readonly TidySentence[];
  readonly table: TidyPegTable;
  /** 上一次不通过的具体错误（带错误重下；空数组＝首次）。 */
  readonly retryErrors?: readonly string[];
  /**
   * @deprecated〔H330〕句群不再是闸门：产品链（`daypart-close-tidy.ts`）**不再注入**它，
   * 提示词里也就没有【丙】（模型自己决定摘要引哪几句、可漏可重叠）。字段只为旧调用点不断链。
   */
  readonly clauseGroups?: readonly ClauseGroup[];
}

/**
 * 云端提示词 ＝ v19 规则正文（逐字）＋【甲】面表（12 面 × 两端，面下列桩）＋【乙】本段句子（序号＋讲话人＋原文）
 * ＋〔H330 起缺省无〕【丙】句群：只在调用方**显式**注入 `clauseGroups` 时才有（旧口径；产品链不传）。
 */
export function buildTidyPrompt(request: TidyPromptRequest): string {
  if (!isRecord(request)) fail(`buildTidyPrompt 入参须为对象：${JSON.stringify(request)}`);
  const body = request.body;
  if (typeof body !== 'string' || body.trim() === '') fail('buildTidyPrompt.body 须为非空串');
  const segmentId = request.segmentId;
  if (typeof segmentId !== 'string' || segmentId === '') fail(`buildTidyPrompt.segmentId 须为非空串：${JSON.stringify(segmentId)}`);
  const sentences = request.sentences;
  if (!Array.isArray(sentences) || sentences.length === 0) fail('buildTidyPrompt.sentences 须为非空数组');
  const table = request.table;
  if (!isRecord(table) || !Array.isArray(table.faces) || table.faces.length !== 12 || table.pegs.length !== 36) {
    fail('buildTidyPrompt.table 须为 12 面 36 桩的桩表');
  }
  const retryErrors = request.retryErrors === undefined ? [] : request.retryErrors;
  const clauseGroups = request.clauseGroups === undefined ? [] : request.clauseGroups;
  if (!Array.isArray(clauseGroups)) fail('buildTidyPrompt.clauseGroups 须为数组或缺省');
  const label = request.label === undefined ? '' : `${request.label}　`;
  const tail = request.daypartKey === undefined
    ? `共 ${String(sentences.length)} 句`
    : `（时段键 ${request.daypartKey}，共 ${String(sentences.length)} 句）`;
  const header = `本次对话段：${segmentId}　${label}${tail}`;
  const parts: string[] = [
    body,
    '',
    '本次输入',
    header,
    '【甲】面表（十二个生活面，每个面给出它的两端；面下列出这个面下面的定义，定义前面的编号是它的桩 id）：',
    ...tidyFaceTableLines(table),
    `【乙】新的一段对话（共 ${String(sentences.length)} 句）：`,
    ...sentences.map((sentence, index) => `${String(index + 1)}. ${tidySpeakerLabel(sentence.speaker)}：${sentence.text}`),
  ];
  if (clauseGroups.length > 0) {
    parts.push(`【丙】句群（共 ${String(clauseGroups.length)} 群；每个句群对应一条摘要，sentences 已按群预填，原样回填）：`);
    for (const [index, group] of clauseGroups.entries()) {
      parts.push(`句群 ${String(index + 1)}（${clauseRangeLabel(group)}，${String(group.chars)} 字）：sentences = [${group.sentences.join(', ')}]`);
    }
  }
  if (retryErrors.length > 0) {
    parts.push(`上一次回复没通过校验：${retryErrors.join('；')}。请按规则重下，只回一行 JSON。`);
  }
  return parts.join('\n');
}