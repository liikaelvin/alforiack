/**
 * core/memory/topic-agent-line-validate.ts —— 校验：v9 旧编造校验（对照用）与六条结构化校验（逐条给读数）。
 */

import { checkFactFaithfulness, type FactFinding, type PosTable } from './fact-check.js';
import { bigramsOf, normalizeForCompare, type ContentWordsOf } from './theme-of-event.js';
import { fail, isRecord, trimmedOrNull } from './topic-agent-shared.js';
import {
  TOPIC_NAME_MAX_CHARS,
  TOPIC_RENAME_WHY_MAX_CHARS,
  TOPIC_SUMMARY_MAX_CHARS,
  TOPIC_VIRTUAL_WORDS,
  TOPIC_WHY_MAX_CHARS,
  type TopicLine,
} from './topic-agent-line.js';
import {
  ACTIONS,
  TOPIC_RETIRED_ACTIONS,
  TOPIC_RETIRED_ACTION_NOTE,
  isVirtualWord,
  normalizeCandidate,
  type NormalizedTopicAction,
  type TopicAction,
  type TopicActionValidation,
  type TopicCheckReading,
} from './topic-agent-line-parse.js';

/**
 * **旧编造校验（⑥）——`deprecated`（H284 起不再被调用，保留便于对照）**。
 *
 * @deprecated（H284）实词逐字或字二元组重叠 ≥0.5 的判据把语义生长判成编造，属误杀；
 * 现役判据是 `fact-check.ts:checkFactFaithfulness`。本函数保留便于新旧对照，运行时不再调用。
 *
 * 判据：摘要里除虚词／标点外的每个实词，必须逐字出现于该对话段原文，或字二元组包含度 ≥ 0.5。
 * 被取代原因（所有者裁定逐字）：「这个程度的校验不该存在。事实性的校验没问题，但是语义生长是正常的。」
 * 它把同义替换／概括／抽象／换说法一并判成编造，现役判据是 `fact-check.ts:checkFactFaithfulness`。
 */
export function checkSummaryFaithfulness(
  summary: string,
  texts: readonly string[],
  contentWordsOf: ContentWordsOf,
): { readonly ok: boolean; readonly offenders: readonly string[]; readonly checked: readonly string[]; readonly coverage: number } {
  if (typeof summary !== 'string') fail(`checkSummaryFaithfulness.summary 须为字符串：${JSON.stringify(summary)}`);
  if (!Array.isArray(texts) || texts.some((text) => typeof text !== 'string')) {
    fail(`checkSummaryFaithfulness.texts 须为字符串数组：${JSON.stringify(texts)}`);
  }
  if (typeof contentWordsOf !== 'function') fail(`缺注入 contentWordsOf（实词取法由调用方注入）：${JSON.stringify(contentWordsOf)}`);
  const normalizedTexts = texts.map((text) => normalizeForCompare(text));
  const words = contentWordsOf([summary]);
  if (!Array.isArray(words)) fail(`contentWordsOf 须返回数组：${JSON.stringify(words)}`);
  const checked: string[] = [];
  const offenders: string[] = [];
  for (const word of words) {
    const normalizedWord = normalizeForCompare(word.w);
    if (normalizedWord === '') continue;
    // 虚词表里的词不参与编造校验（它们本就抽象；但线名仍不许用）。
    if (isVirtualWord(word.w)) continue;
    checked.push(word.w);
    if (normalizedTexts.some((text) => text.includes(normalizedWord))) continue;
    const wordGrams = bigramsOf(word.w);
    const textGrams = new Set<string>();
    for (const text of normalizedTexts) for (const gram of bigramsOf(text)) textGrams.add(gram);
    let shared = 0;
    for (const gram of wordGrams) if (textGrams.has(gram)) shared += 1;
    const overlap = wordGrams.size === 0 ? 0 : shared / wordGrams.size;
    if (overlap >= 0.5) continue;
    offenders.push(word.w);
  }
  const summaryGrams = bigramsOf(summary);
  const allTextGrams = new Set<string>();
  for (const text of normalizedTexts) for (const gram of bigramsOf(text)) allTextGrams.add(gram);
  let totalShared = 0;
  for (const gram of summaryGrams) if (allTextGrams.has(gram)) totalShared += 1;
  return Object.freeze({
    ok: offenders.length === 0,
    offenders: Object.freeze(offenders),
    checked: Object.freeze(checked),
    coverage: summaryGrams.size === 0 ? 0 : totalShared / summaryGrams.size,
  });
}

function check(
  id: TopicCheckReading['id'],
  name: string,
  ok: boolean,
  detail: string,
): TopicCheckReading {
  return Object.freeze({ id, name, ok, detail });
}

/** 直取一条线（校验 ② 用）。 */
function lineById(lines: readonly TopicLine[], id: string): TopicLine | null {
  for (const line of lines) if (line.id === id) return line;
  return null;
}

/** ① 动作读数：动作是否在可产出的三选一里（岔口／并线给「已停止产出」的明确读数）。 */
function checkActionPart(
  candidate: Record<string, unknown>,
  value: Record<string, unknown>,
  checks: TopicCheckReading[],
  errors: string[],
): TopicAction | null {
  // ① action ∈ {接已有, 开新线, 不落线}（merge／new／drop 与旧中文名 落线／开线 作同义词；
  //    岔口／并线已停止产出，落到这里即拦下并给出明确读数）
  const rawAction = typeof value.action === 'string' ? value.action.trim() : '';
  const action = (ACTIONS as readonly string[]).includes(rawAction) ? (rawAction as TopicAction) : null;
  const retired = (TOPIC_RETIRED_ACTIONS as readonly string[]).includes(rawAction);
  const reportedAction = candidate.action ?? candidate.choice ?? null;
  checks.push(check(
    '①', 'action ∈ {接已有,开新线,不落线}', action !== null,
    action !== null
      ? `action=${action}（收到 ${JSON.stringify(reportedAction)}）`
      : retired
        ? `action=${rawAction} 已停止产出：${TOPIC_RETIRED_ACTION_NOTE}`
        : `action=${JSON.stringify(reportedAction)} 不在三选一里`,
  ));
  if (action === null) {
    errors.push(retired
      ? `① ${rawAction} 已停止产出：${TOPIC_RETIRED_ACTION_NOTE}；只回 接已有／开新线／不落线`
      : `① action 必须是 接已有／开新线／不落线 之一，收到 ${JSON.stringify(reportedAction)}`);
  }
  return action;
}

/** ② 接到哪：接已有要 lineId ＋ afterEventId（两样都指向真实存在的线与段）；带 renameTo 时副条件齐。 */
function checkLinkPart(
  lines: readonly TopicLine[],
  action: TopicAction | null,
  topicId: string | null,
  afterEventId: string | null,
  renameTo: string | null,
  renameWhy: string | null,
  checks: TopicCheckReading[],
  errors: string[],
): void {
  // ② 接到哪：接已有要 lineId ＋ afterEventId（两样都指向真实存在的线与段）；带 renameTo 时副条件齐。
  let linkOk = true;
  const linkDetails: string[] = [];
  const entryExists = (line: TopicLine, afterEntryId: string): boolean =>
    line.entries.some((entry) => entry.eventId === afterEntryId);

  if (action === 'merge') {
    const known = topicId === null ? null : lineById(lines, topicId);
    if (topicId === null) {
      linkOk = false;
      linkDetails.push('缺 lineId');
    } else if (known === null) {
      linkOk = false;
      linkDetails.push(`lineId=${JSON.stringify(topicId)} 不在当前清单（现有 ${String(lines.length)} 条：${lines.map((line) => line.id).join('／') || '空'}）`);
    } else {
      linkDetails.push(`lineId=${topicId} 存在于清单（${known.name}）`);
      if (afterEventId === null) {
        linkOk = false;
        linkDetails.push('缺 afterEventId（须指名承接的那一段事件）');
      } else if (!entryExists(known, afterEventId)) {
        linkOk = false;
        linkDetails.push(`afterEventId=${JSON.stringify(afterEventId)} 不是 ${topicId} 上的段（该线段编号：${known.entries.map((entry) => entry.eventId).join('／') || '空'}）`);
      } else {
        linkDetails.push(`承接位置＝${topicId} 的 ${afterEventId} 之后（线与段都存在）`);
      }
    }
    // 空串＝没给（输出模板里字段常驻，模型用 "" 表示「标题照旧」）；给了非空名字才要求 renamedWhy。
    if (renameTo !== null) {
      if (isVirtualWord(renameTo)) {
        linkOk = false;
        linkDetails.push(`renamedTo=${JSON.stringify(renameTo)} 是虚词`);
      } else if (renameTo.length > TOPIC_NAME_MAX_CHARS) {
        linkOk = false;
        linkDetails.push(`renamedTo ${String(renameTo.length)} 字 > ${String(TOPIC_NAME_MAX_CHARS)} 字`);
      }
      if (renameWhy === null) {
        linkOk = false;
        linkDetails.push('给了 renamedTo 却没给 renamedWhy');
      } else if (renameWhy.length > TOPIC_RENAME_WHY_MAX_CHARS) {
        linkOk = false;
        linkDetails.push(`renamedWhy ${String(renameWhy.length)} 字 > ${String(TOPIC_RENAME_WHY_MAX_CHARS)} 字`);
      }
    }
  } else {
    linkDetails.push('本条不接指针，不适用');
  }
  checks.push(check('②', '接到哪：接已有的 lineId ＋ afterEventId 必须指向真实存在的线与段', linkOk, linkDetails.join('；')));
  if (!linkOk) errors.push(`② ${linkDetails.filter((detail) => !detail.includes('不适用')).join('；')}`);
}

/** ③ 开新线：topicName 非空、非虚词、不在现有线名里。 */
function checkNewLinePart(
  lines: readonly TopicLine[],
  action: TopicAction | null,
  topicName: string | null,
  checks: TopicCheckReading[],
  errors: string[],
): void {
  // ③ 开新线：topicName 非空、非虚词、不在现有线名里
  const creating = action === 'new';
  let newOk = true;
  const newDetails: string[] = [];
  if (!creating) {
    newDetails.push('本条不建新线，不适用');
  } else if (topicName === null) {
    newOk = false;
    newDetails.push('缺 lineName');
  } else if (isVirtualWord(topicName)) {
    newOk = false;
    newDetails.push(`lineName=${JSON.stringify(topicName)} 在虚词表（${TOPIC_VIRTUAL_WORDS.join('／')}）`);
  } else if (topicName.length > TOPIC_NAME_MAX_CHARS) {
    newOk = false;
    newDetails.push(`lineName ${String(topicName.length)} 字 > ${String(TOPIC_NAME_MAX_CHARS)} 字`);
  } else if (lines.some((line) => line.name === topicName)) {
    newOk = false;
    newDetails.push(`lineName=${JSON.stringify(topicName)} 已是现有线名（该归线就别开线）`);
  } else {
    newDetails.push(`lineName=${topicName}`);
  }
  checks.push(check('③', '开新线：lineName 非空、非虚词、不在现有线名里', newOk, newDetails.join('；')));
  if (!newOk) errors.push(`③ ${newDetails.filter((detail) => !detail.includes('不适用')).join('；')}`);
}

/** ④ summary：接已有／开新线必填、≤25 字；不落线忽略 summary。 */
function checkSummaryPart(
  action: TopicAction | null,
  summary: string | null,
  checks: TopicCheckReading[],
  errors: string[],
): void {
  let summaryOk = true;
  let summaryDetail: string;
  if (action === 'drop') {
    summaryDetail = '本条是 不落线，summary 不适用（忽略）';
  } else if (action === null) {
    summaryDetail = 'action 未定，不判 summary（由①拦）';
  } else {
    summaryOk = summary !== null && summary.length <= TOPIC_SUMMARY_MAX_CHARS;
    summaryDetail = summary === null
      ? '缺 summary／summary 为空'
      : `${String(summary.length)} 字${summaryOk ? '' : ` > ${String(TOPIC_SUMMARY_MAX_CHARS)} 字`}：${summary}`;
  }
  checks.push(check(
    '④', `接已有／开新线：summary 非空、≤${String(TOPIC_SUMMARY_MAX_CHARS)} 字（不落线忽略）`, summaryOk, summaryDetail,
  ));
  if (!summaryOk) errors.push(`④ summary 必须非空且 ≤${String(TOPIC_SUMMARY_MAX_CHARS)} 字${summary === null ? '（缺失）' : `（收到 ${String(summary.length)} 字）`}`);
}

/** ⑤ 不落线：why 必填、≤40 字；其余动作忽略 why。 */
function checkDropPart(
  action: TopicAction | null,
  why: string | null,
  checks: TopicCheckReading[],
  errors: string[],
): void {
  // ⑤ 不落线：why 必填、≤40 字；其余动作忽略 why。
  let dropOk = true;
  let dropDetail = '本条不是 drop，不适用';
  if (action === 'drop') {
    if (why === null) {
      dropOk = false;
      dropDetail = '缺 why';
    } else if (why.length > TOPIC_WHY_MAX_CHARS) {
      dropOk = false;
      dropDetail = `why ${String(why.length)} 字 > ${String(TOPIC_WHY_MAX_CHARS)} 字`;
    } else {
      dropDetail = `why=${why}`;
    }
  }
  checks.push(check('⑤', `不落线：why 非空、≤${String(TOPIC_WHY_MAX_CHARS)} 字`, dropOk, dropDetail));
  if (!dropOk) errors.push(`⑤ ${dropDetail}`);
}

/** ⑥ 编造校验：summary 存在时才执行（接已有／开新线）；不落线与 action 未定一律不适用。 */
function checkFaithfulPart(
  action: TopicAction | null,
  summary: string | null,
  texts: readonly string[],
  posOf: PosTable,
  checks: TopicCheckReading[],
  errors: string[],
): void {
  const summaryApplicable = action === 'merge' || action === 'new';
  // ⑥ 编造校验：**summary 存在时**才执行（接已有／开新线）；不落线与 action 未定一律不适用。
  let faithfulOk = true;
  let faithfulDetail: string;
  let faithfulOffenders: readonly FactFinding[] = Object.freeze([]);
  if (!summaryApplicable) {
    faithfulDetail = action === 'drop' ? '本条是 不落线，无 summary，不执行' : 'action 未定，不适用';
  } else if (summary === null || summary.length === 0) {
    faithfulOk = false;
    faithfulDetail = '未执行（summary 不可用，见④）';
  } else {
    const faithful = checkFactFaithfulness(summary, texts, posOf);
    faithfulOk = faithful.ok;
    faithfulOffenders = faithful.offenders;
    faithfulDetail = faithful.ok
      ? `事实项 ${String(faithful.checked.length)} 条全在原文（判不了放行 ${String(faithful.undetermined.length)} 条；覆盖率 ${faithful.coverage.toFixed(2)} 只作读数）`
      : faithful.offenders.map((finding) => `${finding.kind}「${finding.value}」：${finding.why}`).join('；');
  }
  checks.push(check('⑥', '事实：数字／专名／宾语须在对话段原文（语义生长放行；summary 存在时执行）', faithfulOk, faithfulDetail));
  if (!faithfulOk && faithfulOffenders.length > 0) {
    errors.push(`⑥ summary 事实不符：${faithfulOffenders.map((finding) => `${finding.kind}「${finding.value}」`).join('／')}（原文里找不到；不许编造事实）`);
  }
}

/**
 * **结构化校验**：六条逐条判，读数一条不落（`app/scripts/h278-topic-agent-check.mjs` 逐条造反例）。
 * @deprecated〔H303〕v9 链已从产品路径摘掉（改用文件末尾的 v19 整理链 `tidySegment`）；保留本件只为回退，产品不再调用。
 *
 * `texts` 是该对话段**全部**句子原文（校验面不截断：截断只影响喂模型，不影响「原文里有没有」）。
 */
export function validateTopicAction(
  candidate: Record<string, unknown>,
  lines: readonly TopicLine[],
  texts: readonly string[],
  posOf: PosTable,
): TopicActionValidation {
  if (!isRecord(candidate)) fail(`validateTopicAction.candidate 须为对象：${JSON.stringify(candidate)}`);
  const checks: TopicCheckReading[] = [];
  const errors: string[] = [];
  /** 中文五选一／lineId 三个字段名先归一到内部口径（旧英文口径照收）。 */
  const value = normalizeCandidate(candidate);
  const action = checkActionPart(candidate, value, checks, errors);
  const summary = trimmedOrNull(value.summary);
  const topicId = trimmedOrNull(value.topicId);
  const topicName = trimmedOrNull(value.topicName);
  const renameTo = trimmedOrNull(value.renameTo);
  const renameWhy = trimmedOrNull(value.renameWhy);
  const why = trimmedOrNull(value.why);
  /** 〔H291〕接已有：承接的那一段事件在该线上的编号。 */
  const afterEventId = trimmedOrNull(value.afterEventId);
  checkLinkPart(lines, action, topicId, afterEventId, renameTo, renameWhy, checks, errors);
  checkNewLinePart(lines, action, topicName, checks, errors);
  checkSummaryPart(action, summary, checks, errors);
  checkDropPart(action, why, checks, errors);
  checkFaithfulPart(action, summary, texts, posOf, checks, errors);
  const creating = action === 'new';
  const ok = checks.every((reading) => reading.ok);
  // 按 action 归一：只保留该动作要用的字段，其余一律置空（对应「其余字段忽略」）。
  // `branchFrom`／`mergeFrom` 在 H291 起恒为 null（① 已不再收 branch／join）。
  const normalized: NormalizedTopicAction | null = ok && action !== null
    ? Object.freeze({
      action,
      topicId: action === 'merge' ? topicId : null,
      topicName: creating ? topicName : null,
      summary: action === 'drop' ? '' : (summary as string),
      renameTo: action === 'merge' ? renameTo : null,
      renameWhy: action === 'merge' ? renameWhy : null,
      why: action === 'drop' ? why : null,
      afterEventId: action === 'merge' ? afterEventId : null,
      branchFrom: null,
      mergeFrom: null,
    })
    : null;
  return Object.freeze({
    ok,
    checks: Object.freeze(checks),
    errors: Object.freeze(errors),
    action: normalized,
  });
}
