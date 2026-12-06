/**
 * core/memory/topic-agent-tidy-segment.ts —— 核心：v19 一个段 → 若干摘要（零 I/O，模型口注入；重试与收的口径照旧）。
 */

import { fail, isRecord } from './topic-agent-shared.js';
import type { PosTable } from './fact-check.js';
import {
  TIDY_V19_MAX_ATTEMPTS,
  TIDY_V19_MAX_TOKENS,
  TIDY_V19_PROMPT_VERSION,
  TIDY_V19_RETRY_GATES,
  TIDY_V19_SUMMARY_MAX_CHARS,
  TIDY_V19_TEMPERATURE,
  TIDY_V19_THINKING_PARAMS,
  buildTidyPrompt,
  type TidyPegTable,
} from './topic-agent-tidy-data.js';
import { parseTidyReply, type TidyParseMode } from './topic-agent-tidy-parse.js';
import type { TidyCheckReading, TidyCoverage, TidySummaryRow, TidyValidation } from './topic-agent-tidy-checks.js';
import { validateTidySummaries } from './topic-agent-tidy-validate.js';
import type {
  TidyAskModel,
  TidyAttemptReading,
  TidySegmentDeps,
  TidySegmentInput,
  TidySegmentResult,
  TidySummaryOut,
} from './topic-agent-tidy-segment-types.js';

function requireAskModelTidy(value: TidyAskModel | undefined): TidyAskModel {
  if (typeof value !== 'function') fail(`缺注入 askModel（模型调用由调用方注入；本件不自造规则版顶替）：${JSON.stringify(value)}`);
  return value;
}

function requirePegTable(value: TidyPegTable | undefined): TidyPegTable {
  if (!isRecord(value) || !Array.isArray(value.faces) || value.faces.length !== 12 || !(value.byId instanceof Map)) {
    fail(`缺注入 pegs（桩表由调用方注入；本件不读文件）：${JSON.stringify(value)}`);
  }
  return value;
}

/** 段内各次尝试共用的一切（校验过的入参 ＋ 累计状态）；只在本次 `tidySegment` 内使用。 */
type TidyRunInput = ReturnType<typeof tidySegmentInputs>;

type TidyRunState = TidyRunInput & {
  attempts: TidyAttemptReading[];
  previousErrors: readonly string[];
  accepted: { readonly validation: TidyValidation; readonly rawReply: string } | null;
  lastValidation: TidyValidation | null;
  finalPassed: { readonly validation: TidyValidation; readonly rawReply: string } | null;
  retryGateIds: ReadonlySet<string>;
};

/** 入参校验与配置归一（缺注入／形状不对一律抛；缺省值照旧常量）。 */
function tidySegmentInputs(segment: TidySegmentInput, deps: TidySegmentDeps) {
  if (!isRecord(segment)) fail(`tidySegment.segment 须为对象：${JSON.stringify(segment)}`);
  if (!isRecord(deps)) fail(`tidySegment.deps 须为对象：${JSON.stringify(deps)}`);
  const segmentId = segment.segmentId;
  if (typeof segmentId !== 'string' || segmentId === '') fail(`tidySegment.segmentId 须为非空串：${JSON.stringify(segmentId)}`);
  const sentences = segment.sentences;
  if (!Array.isArray(sentences) || sentences.length === 0) fail(`tidySegment.sentences 须为非空数组：${JSON.stringify(sentences)}`);
  for (const [index, sentence] of sentences.entries()) {
    if (!isRecord(sentence) || typeof sentence.text !== 'string' || sentence.text === '') {
      fail(`tidySegment.sentences[${String(index)}].text 须为非空串：${JSON.stringify(sentence)}`);
    }
  }
  const daypartKey = typeof segment.daypartKey === 'string' && segment.daypartKey !== ''
    ? segment.daypartKey
    : '';
  const askModel = requireAskModelTidy(deps.askModel);
  const pegs = requirePegTable(deps.pegs);
  const body = deps.promptBody;
  if (typeof body !== 'string' || body.trim() === '') fail('tidySegment.promptBody 须为非空串（v19 规则正文，由调用方给）');
  const posOf = deps.posOf;
  if (posOf === null || typeof posOf !== 'object' || typeof posOf.get !== 'function') {
    fail(`tidySegment.posOf 须为词性表（事实校验用）：${JSON.stringify(posOf)}`);
  }
  const atValue = deps.at ?? segment.at;
  const at = typeof atValue === 'number' && Number.isFinite(atValue) ? atValue : 0;
  const maxAttempts = deps.maxAttempts === undefined ? TIDY_V19_MAX_ATTEMPTS : deps.maxAttempts;
  if (!Number.isInteger(maxAttempts) || maxAttempts < 1) fail(`tidySegment.maxAttempts 须为 ≥1 的整数：${JSON.stringify(maxAttempts)}`);
  // 〔H310·wire〕参数由调用方从 `app/data/tidy-vote.json` 注入；缺 ⇒ 常量（缺省快照）。
  const injected = deps.params;
  const summaryMaxChars = injected === undefined ? TIDY_V19_SUMMARY_MAX_CHARS : injected.summaryMaxChars;
  if (!Number.isInteger(summaryMaxChars) || summaryMaxChars < 1) {
    fail(`tidySegment.params.summaryMaxChars 须为 ≥1 的整数：${JSON.stringify(summaryMaxChars)}`);
  }
  const maxTokens = injected === undefined ? TIDY_V19_MAX_TOKENS : injected.maxTokens;
  if (!Number.isInteger(maxTokens) || maxTokens < 1) fail(`tidySegment.params.maxTokens 须为 ≥1 的整数：${JSON.stringify(maxTokens)}`);
  const temperature = injected === undefined ? TIDY_V19_TEMPERATURE : injected.temperature;
  if (typeof temperature !== 'number' || !Number.isFinite(temperature) || temperature < 0) {
    fail(`tidySegment.params.temperature 须为 ≥0 的有限数：${JSON.stringify(temperature)}`);
  }
  const thinkingParams = Object.freeze({
    reasoning_effort: injected === undefined ? TIDY_V19_THINKING_PARAMS.reasoning_effort : injected.reasoningEffort,
  });
  if (thinkingParams.reasoning_effort === '') fail('tidySegment.params.reasoningEffort 须为非空串');

  const texts = sentences.map((sentence) => sentence.text);
  // 〔H330〕「群」不再是闸门：不再要求注入句群、不再校验「句群恰好覆盖本段」。
  // 给了就原样拼进提示词【丙】（旧口径）；不给＝产品链现在的样子（模型自己决定引哪几句）。
  const clauseGroups = deps.clauseGroups === undefined ? [] : deps.clauseGroups;
  if (!Array.isArray(clauseGroups)) fail(`tidySegment.clauseGroups 须为数组或缺省：${JSON.stringify(clauseGroups)}`);
  return {
    segmentId,
    daypartKey,
    sentences,
    at,
    maxAttempts,
    summaryMaxChars,
    maxTokens,
    temperature,
    thinkingParams,
    body,
    pegs,
    posOf,
    clauseGroups,
    texts,
    askModel,
  };
}

/** 一次尝试：拼提示词 → askModel（注入） → 宽容解析 → 九条校验（状态写在 ctx 上）。 */
async function tidyAttemptOnce(ctx: TidyRunState, attempt: number): Promise<void> {
  const { body, segmentId, daypartKey, sentences, pegs, clauseGroups, askModel, maxTokens, temperature, thinkingParams, texts, posOf, summaryMaxChars, retryGateIds, attempts } = ctx;
  let previousErrors = ctx.previousErrors;
  let lastValidation = ctx.lastValidation;
  let finalPassed = ctx.finalPassed;
  let accepted = ctx.accepted;
    const prompt = buildTidyPrompt({
      body,
      segmentId,
      ...(daypartKey === '' ? {} : { daypartKey }),
      sentences,
      table: pegs,
      retryErrors: previousErrors,
      clauseGroups,
    });
    let rawReply: string | null = null;
    let parseError: string | null = null;
    let validation: TidyValidation | null = null;
    let parsedMode: TidyParseMode = 'unparsable';
    try {
      const reply = await askModel(Object.freeze({
        segmentId,
        prompt,
        promptVersion: TIDY_V19_PROMPT_VERSION,
        thinkingParams,
        maxTokens,
        temperature,
        attempt,
      }));
      rawReply = typeof reply === 'string' ? reply : String(reply);
      const parsed = parseTidyReply(rawReply);
      parsedMode = parsed.parseMode;
      if (!parsed.ok || parsed.value === null) {
        parseError = parsed.why === null ? '解析失败' : parsed.why;
        previousErrors = Object.freeze([`⑨ 解析：${parseError}`]);
      } else {
        validation = validateTidySummaries(parsed.value, {
          texts,
          posOf,
          table: pegs,
          parseMode: parsed.parseMode,
          repairs: parsed.repairs,
          maxSummaryChars: summaryMaxChars,
          clauseGroups,
        });
        lastValidation = validation;
        previousErrors = validation.errors;
      }
      const errors = validation === null ? Object.freeze(parseError === null ? [] : [parseError]) : validation.errors;
      attempts.push(Object.freeze({ attempt, prompt, rawReply, parseMode: parsedMode, parseError, validation, errors }));
      const passedSome = validation !== null && validation.parseOk && validation.items.some((item) => item.passed);
      // 〔H330〕不再有「条数＝群数」这道闸：只要有 ≥1 条通过校验，这一跑就算拿到结果（条数多少不管）。
      finalPassed = passedSome && rawReply !== null ? { validation: validation as TidyValidation, rawReply } : null;
      if (finalPassed !== null) {
        // H309：只要还有条目被 ②⑤⑦⑧ 拦下，就带具体错误重下（重试 ≤3 次）；全过才收。
        // H310：⑤（面桩不自洽）也进重试名单——形状错，带提示可改对。
        const retriableBlocked = finalPassed.validation.items.some(
          (item) => !item.passed && item.blockedAt.some((gate) => retryGateIds.has(gate)),
        );
        if (!retriableBlocked) accepted = finalPassed;
      }
    } catch (error) {
      const message = `调用失败：${error instanceof Error ? error.message : String(error)}`;
      previousErrors = Object.freeze([message]);
      finalPassed = null;
      attempts.push(Object.freeze({
        attempt,
        prompt,
        rawReply,
        parseMode: 'unparsable' as const,
        parseError: message,
        validation: null,
        errors: Object.freeze([message]),
      }));
    }
  ctx.previousErrors = previousErrors;
  ctx.lastValidation = lastValidation;
  ctx.finalPassed = finalPassed;
  ctx.accepted = accepted;
}

/** 收的口径（H309／H330）：重试到没有被 ②⑤⑦⑧ 拦下的那次；重试用尽取最后一次的通过条目。 */
function tidyResultOf(ctx: TidyRunState, texts: readonly string[]): TidySegmentResult {
  const { segmentId, daypartKey, at, attempts, lastValidation, accepted, finalPassed, previousErrors } = ctx;
  // 收的口径（H309）：重试到没有被 ②⑤⑦⑧ 拦下的那次；重试用尽 ⇒ 用最后一次的通过条目（被拦条目没票）。
  // 〔H330〕条数／覆盖不再是收的条件（`finalPassed` 只看「≥1 条通过」）。
  const settled = accepted ?? finalPassed;
  const finalAttempt = attempts[attempts.length - 1];
  const checks = settled !== null
    ? settled.validation.checks
    : (lastValidation === null ? Object.freeze([] as TidyCheckReading[]) : lastValidation.checks);
  const items = settled !== null ? settled.validation.items : (lastValidation === null ? Object.freeze([] as TidySummaryRow[]) : lastValidation.items);
  const summaries = settled === null
    ? Object.freeze([] as TidySummaryOut[])
    : Object.freeze(settled.validation.items.filter((item) => item.passed).map((item) => Object.freeze({
      summary: item.summary,
      sentences: item.sentences,
      face: item.face,
      peg: item.peg,
      ties: item.ties,
      also: item.also,
      why: item.why,
    })));
  const lastError = previousErrors.length > 0 ? previousErrors.join('；') : null;
  const tidyPending = settled === null;

  return Object.freeze({
    segmentId,
    daypartKey,
    at,
    status: tidyPending ? 'tidyPending' : 'tidied',
    tidyPending,
    summaries,
    items,
    checks,
    parseMode: finalAttempt === undefined ? 'unparsable' : finalAttempt.parseMode,
    repairs: settled === null ? (finalAttempt?.validation?.repairs ?? Object.freeze([] as string[])) : settled.validation.repairs,
    attempts: Object.freeze(attempts),
    errors: finalAttempt === undefined ? Object.freeze([] as string[]) : finalAttempt.errors,
    lastError,
    rawReply: finalAttempt === undefined ? null : finalAttempt.rawReply,
    pegged: summaries.filter((item) => item.peg !== '').length,
    unpegged: summaries.filter((item) => item.peg === '').length,
    blocked: items.filter((item) => !item.passed).length,
    coverage: settled !== null ? settled.validation.coverage : coverageOfTexts(texts, summaries),
  });
}

/** 〔H330〕引用覆盖：本段句数、通过校验的摘要条数、被引用句数、未被引用句数（纯读数，不判对错）。 */
function coverageOfTexts(texts: readonly string[], summaries: readonly TidySummaryOut[]): TidyCoverage {
  const referenced = new Set<number>();
  for (const summary of summaries) for (const no of summary.sentences) referenced.add(no);
  return Object.freeze({
    sentences: texts.length,
    summaries: summaries.length,
    referenced: referenced.size,
    unreferenced: texts.length - referenced.size,
  });
}

/**
 * **v19 核心**：一个段 → 若干摘要（摘要 → 选面 → 选桩＋并列数／允许不成条 → 记牵动）。
 *
 * ```
 * 拼提示词（正文＋甲面表＋乙句子） → askModel（注入） → 宽容解析 → 九条校验
 *   拿到 ≥1 条通过、且没有被 ②⑤⑦⑧ 拦下的条目 ⇒ tidied（每条各落各的：桩 or 未成条池）
 *   被 ②⑤⑦⑧ 拦下（或解析不出／①不过／一条都不过）⇒ 把具体错误写回，重试 ≤3 次
 *   重试用尽仍被拦 ⇒ 取最后一次的通过条目（被拦条目算该跑没票）；一条都没过 ⇒ tidyPending（原文保留）
 * ```
 * 本函数不读文件、不发请求、不读时钟：`askModel`／`promptBody`／`pegs`／`posOf`／`at` 全由调用方给。
 */
export async function tidySegment(segment: TidySegmentInput, deps: TidySegmentDeps): Promise<TidySegmentResult> {
  const input = tidySegmentInputs(segment, deps);
  const ctx: TidyRunState = {
    ...input,
    attempts: [],
    previousErrors: Object.freeze([]),
    accepted: null,
    lastValidation: null,
    finalPassed: null,
    retryGateIds: new Set<string>(TIDY_V19_RETRY_GATES),
  };
  for (let attempt = 1; attempt <= input.maxAttempts && ctx.accepted === null; attempt += 1) {
    await tidyAttemptOnce(ctx, attempt);
  }
  return tidyResultOf(ctx, input.texts);
}
