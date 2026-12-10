/**
 * core/memory/topic-agent-tidy-checks.ts —— 校验读数：v19 的读数形状（条级／段级／覆盖）与校验注入项。
 */

import type { PosTable } from './fact-check.js';
import type { ClauseGroup } from './segment-clauses.js';
import type { TidyPegTable } from './topic-agent-tidy-data.js';
import type { TidyParseMode } from './topic-agent-tidy-parse.js';

// ─────────────────────────────────────────────────────────────────────────────
// 〔H303〕④ 九条校验（逐条给读数；单条不合格只拦那一条，不连坐其它条）
// ─────────────────────────────────────────────────────────────────────────────

/** 校验读数（条级与段级共用一个形状）。 */
export interface TidyCheckReading {
  readonly id: '①' | '②' | '③' | '④' | '⑤' | '⑥' | '⑦' | '⑧' | '⑨' | '⑩';
  readonly name: string;
  readonly ok: boolean;
  readonly detail: string;
}

/**
 * 〔H330〕**引用覆盖读数**（取代 H322 的「条数＝群数」守卫；条数不再设上限、也不要求相等）。
 *
 * 判据只有一条（其余在 ③ 里逐条查）：每条摘要的 `sentences` 必须非空、整数、在本段范围内。
 * 允许多条摘要引用同一句（**重叠合法**）、允许有句子没被任何摘要引用（**不要求覆盖**）；
 * 这里只把「多少句被引用／多少句没人引用」如实记下来，供报告与 1 小时 DDL 读数用。
 */
export interface TidyCoverage {
  /** 本段句数（分母）。 */
  readonly sentences: number;
  /** 这一跑通过了九条校验的摘要条数（不是「群数」）。 */
  readonly summaries: number;
  /** 被至少一条摘要引用的句子数。 */
  readonly referenced: number;
  /** 没有任何摘要引用的句子数（这些句子的原始记录按 1 小时 DDL 到期真删）。 */
  readonly unreferenced: number;
}


/** 一条摘要的校验读数。 */
export interface TidySummaryRow {
  readonly index: number;
  readonly summary: string;
  readonly sentences: readonly number[];
  readonly pegged: boolean;
  /** 通过时：peg 的面；不成条：空串。 */
  readonly face: string;
  readonly peg: string;
  readonly pegTopic: string | null;
  readonly ties: number;
  readonly also: string;
  readonly alsoTopic: string | null;
  readonly why: string;
  readonly checks: readonly TidyCheckReading[];
  readonly errors: readonly string[];
  readonly blockedAt: readonly string[];
  readonly passed: boolean;
  readonly fact: { readonly ok: boolean; readonly detail: string };
}

/** 一次回复的校验结果。 */
export interface TidyValidation {
  readonly ok: boolean;
  readonly parseMode: TidyParseMode;
  readonly parseOk: boolean;
  readonly repairs: readonly string[];
  /** 段级读数：① 与 ⑨。 */
  readonly checks: readonly TidyCheckReading[];
  readonly items: readonly TidySummaryRow[];
  readonly errors: readonly string[];
  readonly tally: { readonly pegged: number; readonly unpegged: number; readonly blocked: number };
  /** 〔H330〕引用覆盖读数（不再有「条数＝群数」的守卫）。 */
  readonly coverage: TidyCoverage;
}

export const tidyCheck = (id: TidyCheckReading['id'], name: string, ok: boolean, detail: string): TidyCheckReading =>
  Object.freeze({ id, name, ok, detail });

/** 一次校验的注入项（**零 I/O**：本段原文、词性表、桩表全部由调用方给）。 */
export interface TidyValidateOptions {
  readonly texts: readonly string[];
  readonly posOf: PosTable;
  readonly table: TidyPegTable;
  readonly parseMode: TidyParseMode;
  readonly repairs?: readonly string[];
  /** 〔H310·wire〕② 的字数上限（缺省 `TIDY_V19_SUMMARY_MAX_CHARS`；由调用方从数据件注入）。 */
  readonly maxSummaryChars?: number;
  /**
   * @deprecated〔H330〕「群」不再是闸门：本选项不再产生任何校验（摘要条数不设上下限、句集不必等于某个群、
   * 同一句可被多条摘要引用、允许有句子没被引用）。保留字段只为旧调用点编译不断链；
   * 产品链（`daypart-close-tidy.ts`）已不再传它。
   */
  readonly clauseGroups?: readonly ClauseGroup[];
}