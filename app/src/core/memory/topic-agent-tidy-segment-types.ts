/**
 * core/memory/topic-agent-tidy-segment-types.ts —— 核心的形状：v19 一段整理（`tidySegment`）的入参／注入／结果类型。
 */

import type { PosTable } from './fact-check.js';
import type { ClauseGroup } from './segment-clauses.js';
import type { TidyCheckReading, TidyCoverage, TidySummaryRow, TidyValidation } from './topic-agent-tidy-checks.js';
import type { TidyPegTable, TidySentence } from './topic-agent-tidy-data.js';
import type { TidyParseMode } from './topic-agent-tidy-parse.js';

// ─────────────────────────────────────────────────────────────────────────────
// 〔H303〕⑤ 核心：tidySegment（零 I/O ＋ 注入模型口）
// ─────────────────────────────────────────────────────────────────────────────
/** 一个待整理的对话段（输入）。 */
export interface TidySegmentInput {
  readonly segmentId: string;
  readonly daypartKey?: string;
  /** 整理时刻（epoch 毫秒；落库 `at` 用它；本件不读时钟）。 */
  readonly at?: number;
  readonly sentences: readonly TidySentence[];
}

/** 模型调用请求（**本件造请求、调用方执行**：网络与密钥都在调用方）。 */
export interface TidyAskModelRequest {
  readonly segmentId: string;
  readonly prompt: string;
  readonly promptVersion: string;
  readonly thinkingParams: { readonly reasoning_effort: string };
  readonly maxTokens: number;
  readonly temperature: number;
  readonly attempt: number;
}

/**
 * 〔H310·wire〕整理链的可调参数（运行时由调用方从 `app/data/tidy-vote.json` 读好后注入；
 * 不传 ⇒ 用本件常量，常量只是数据件的缺省快照）。
 */
export interface TidySegmentParams {
  /** ② 摘要字数上限。 */
  readonly summaryMaxChars: number;
  readonly maxTokens: number;
  /** 思考强度（`reasoning_effort`）。 */
  readonly reasoningEffort: string;
  readonly temperature: number;
}

/** 模型调用注入：一次一个段，返回模型原文（本件负责解析与校验）。 */
export type TidyAskModel = (request: TidyAskModelRequest) => Promise<string> | string;

/** 核心注入项（**核心不读文件、不发请求**：全部由调用方给）。 */
export interface TidySegmentDeps {
  readonly askModel: TidyAskModel;
  /** v19 规则正文（`prompts/topic-merge.v19.md` 逐字）。 */
  readonly promptBody: string;
  /** 桩表（`app/data/motifs.json`，由调用方的取料口读好后传入）。 */
  readonly pegs: TidyPegTable;
  /** 词性表（事实校验用）。 */
  readonly posOf: PosTable;
  /** 段落的整理时刻（缺省用段上的 `at`）。 */
  readonly at?: number;
  /** 总尝试次数（缺省 `TIDY_V19_MAX_ATTEMPTS`＝4：首次＋重试 ≤3 次）。 */
  readonly maxAttempts?: number;
  /**
   * 〔H310·wire〕整理链参数（summaryMaxChars／maxTokens／reasoningEffort／temperature）。
   * 由调用方从 `app/data/tidy-vote.json` 读好后注入；**缺 ⇒ 用本件常量**（常量只是数据件的缺省快照）。
   */
  readonly params?: TidySegmentParams;
  /**
   * @deprecated〔H330〕不再必给、也不再校验：给了只会原样拼进提示词【丙】（旧口径）。
   * 产品链（`daypart-close-tidy.ts`）**不传**它——「群」不再是闸门，摘要条数／覆盖／重叠都不管。
   */
  readonly clauseGroups?: readonly ClauseGroup[];
}

/** 一次尝试的读数。 */
export interface TidyAttemptReading {
  readonly attempt: number;
  readonly prompt: string;
  readonly rawReply: string | null;
  readonly parseMode: TidyParseMode;
  readonly parseError: string | null;
  readonly validation: TidyValidation | null;
  readonly errors: readonly string[];
}

/** v19 输出的一条摘要（brief 的形状：summary／sentences／face／peg／ties／also／why）。 */
export interface TidySummaryOut {
  readonly summary: string;
  readonly sentences: readonly number[];
  readonly face: string;
  readonly peg: string;
  readonly ties: number;
  readonly also: string;
  readonly why: string;
}

/** 一个段的整理结果。 */
export interface TidySegmentResult {
  readonly segmentId: string;
  readonly daypartKey: string;
  readonly at: number;
  /** `tidied`＝至少一条落定；`tidyPending`＝没拿到可用结果，原文保留等下次。 */
  readonly status: 'tidied' | 'tidyPending';
  readonly tidyPending: boolean;
  /** 落定的摘要（只含通过九条的；`peg` 非空⇒落桩，空⇒未成条池）。 */
  readonly summaries: readonly TidySummaryOut[];
  /** 全部条目的完整读数（含被拦下的）。 */
  readonly items: readonly TidySummaryRow[];
  /** 最后一次尝试的段级读数（① 与 ⑨）。 */
  readonly checks: readonly TidyCheckReading[];
  readonly parseMode: TidyParseMode;
  readonly repairs: readonly string[];
  readonly attempts: readonly TidyAttemptReading[];
  readonly errors: readonly string[];
  readonly lastError: string | null;
  readonly rawReply: string | null;
  readonly pegged: number;
  readonly unpegged: number;
  readonly blocked: number;
  /** 〔H330〕引用覆盖读数（本段几句被引用、几句没人引用；不判对错）。 */
  readonly coverage: TidyCoverage;
}