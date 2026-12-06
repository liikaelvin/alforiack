/**
 * core/memory/topic-agent-tidy-validate.ts —— 校验：v19 九条（① 段级 ＋ ②…⑧ 条级 ＋ ⑨ 解析）逐条给读数。
 */

import { checkFactFaithfulness, type FactFinding, type PosTable } from './fact-check.js';
import { fail, isRecord } from './topic-agent-shared.js';
import {
  TIDY_V19_SUMMARY_MAX_CHARS,
  tidyCompressSeqs,
  type TidyPeg,
  type TidyPegTable,
} from './topic-agent-tidy-data.js';
import { normalizeTidyFaceId, normalizeTidyPegId, type TidyParseMode } from './topic-agent-tidy-parse.js';
import { tidyItemOf } from './topic-agent-tidy-validate-item.js';
import {
  tidyCheck,
  type TidyCheckReading,
  type TidyCoverage,
  type TidySummaryRow,
  type TidyValidation,
  type TidyValidateOptions,
} from './topic-agent-tidy-checks.js';

/** 〔H330〕引用覆盖读数：多少句被引用／多少句没人引用（纯读数，不判对错）。 */
function tidyCoverageOf(
  texts: readonly string[],
  passedSentences: readonly (readonly number[])[],
  summaries: number,
): TidyCoverage {
  const referenced = new Set<number>();
  for (const seqs of passedSentences) for (const no of seqs) referenced.add(no);
  const sentences = texts.length;
  return Object.freeze({
    sentences,
    summaries,
    referenced: referenced.size,
    unreferenced: sentences - referenced.size,
  });
}

/** 校验入参归一（文本／桩表／词性表／解析模式／字数上限；形状不对一律抛）。 */
function tidyValidateInputsOf(candidate: Record<string, unknown>, options: TidyValidateOptions) {
  if (!isRecord(candidate)) fail(`validateTidySummaries.candidate 须为对象：${JSON.stringify(candidate)}`);
  const texts = options.texts;
  if (!Array.isArray(texts) || texts.length === 0) fail('validateTidySummaries.texts 须为非空字符串数组');
  const table = options.table;
  if (!isRecord(table) || !(table.byId instanceof Map)) fail('validateTidySummaries.table 须为桩表');
  const posOf = options.posOf;
  if (posOf === null || typeof posOf !== 'object' || typeof posOf.get !== 'function') {
    fail('validateTidySummaries.posOf 须为词性表');
  }
  const parseMode = options.parseMode;
  const repairs = options.repairs === undefined ? [] : options.repairs;
  const summaryMaxChars = options.maxSummaryChars === undefined
    ? TIDY_V19_SUMMARY_MAX_CHARS
    : options.maxSummaryChars;
  if (!Number.isInteger(summaryMaxChars) || summaryMaxChars < 1) {
    fail(`validateTidySummaries.maxSummaryChars 须为 ≥1 的整数：${JSON.stringify(summaryMaxChars)}`);
  }
  return { texts, table, posOf, parseMode, repairs, summaryMaxChars };
}

/** ① 不过的提前返回（照旧落 ⑨ 读数）。 */
function tidyMissingSummariesResult(
  parseMode: TidyParseMode,
  parseOk: boolean,
  repairs: readonly string[],
  segmentChecks: TidyCheckReading[],
  errors: string[],
  texts: readonly string[],
): TidyValidation {
    errors.push('① summaries 须为非空数组');
    segmentChecks.push(tidyCheck('⑨', '宽容解析（围栏／多行／嵌入／修复）', parseOk, `parseMode=${parseMode}`));
    return Object.freeze({
      ok: false,
      parseMode,
      parseOk,
      repairs,
      checks: Object.freeze(segmentChecks),
      items: Object.freeze([]),
      errors: Object.freeze(errors),
      tally: Object.freeze({ pegged: 0, unpegged: 0, blocked: 0 }),
      coverage: tidyCoverageOf(texts, [], 0),
    });
}

/**
 * v19 九条校验。`candidate` 是宽容解析出来的对象（含 `summaries`）。
 * ⑨ 由解析侧给出（`parseMode`），在本函数里落成一条读数；⑧ 走 `checkFactFaithfulness`（只查事实）。
 */
export function validateTidySummaries(candidate: Record<string, unknown>, options: TidyValidateOptions): TidyValidation {
  const { texts, table, posOf, parseMode, repairs, summaryMaxChars } = tidyValidateInputsOf(candidate, options);
  const parseOk = parseMode !== 'unparsable';
  const segmentChecks: TidyCheckReading[] = [];
  const errors: string[] = [];

  // ① summaries 是非空数组
  const rawList = candidate.summaries;
  const summariesOk = Array.isArray(rawList) && rawList.length > 0;
  segmentChecks.push(tidyCheck('①', 'summaries 是非空数组', summariesOk,
    summariesOk ? `${String((rawList as readonly unknown[]).length)} 条` : `收到 ${JSON.stringify(rawList ?? null)}`));
  if (!summariesOk) {
    return tidyMissingSummariesResult(parseMode, parseOk, repairs, segmentChecks, errors, texts);
  }

  const items = (rawList as readonly unknown[]).map((raw, index) => tidyItemOf(raw, index, texts, table, posOf, summaryMaxChars));
  for (const item of items) if (!item.passed) errors.push(`第 ${String(item.index + 1)} 条：${item.errors.join('；')}`);

  // 〔H330〕「群」不再是闸门：段级**没有** ⑩（条数＝群数 / 每群恰被覆盖一次）——摘要条数不设上下限，
  // 「漏掉一些细节」「多条摘要引同一句」都是合法输出。只剩下「引用覆盖」这个读数。
  const passedSentences = items.filter((item) => item.passed).map((item) => item.sentences);
  const coverage = tidyCoverageOf(texts, passedSentences, passedSentences.length);
  void options.clauseGroups;

  segmentChecks.push(tidyCheck('⑨', '宽容解析（围栏／多行／嵌入／修复）', parseOk,
    `parseMode=${parseMode}${repairs.length > 0 ? `（修复：${repairs.join('→')}）` : ''}`));
  if (!parseOk) errors.push('⑨ 宽容解析失败：抽不出带 summaries 的 JSON 对象');

  const ok = parseOk && items.length > 0 && items.every((item) => item.passed);
  return Object.freeze({
    ok,
    parseMode,
    parseOk,
    repairs,
    checks: Object.freeze(segmentChecks),
    items: Object.freeze(items),
    errors: Object.freeze(errors),
    tally: Object.freeze({
      pegged: items.filter((item) => item.pegged && item.passed).length,
      unpegged: items.filter((item) => !item.pegged && item.passed).length,
      blocked: items.filter((item) => !item.passed).length,
    }),
    coverage,
  });
}
