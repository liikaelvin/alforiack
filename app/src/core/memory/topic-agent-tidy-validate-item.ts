/**
 * core/memory/topic-agent-tidy-validate-item.ts —— 校验：v19 一条摘要的 ②…⑧ 逐条读数（① 与 ⑨ 是段级）。
 */

import { checkFactFaithfulness, type FactFinding, type PosTable } from './fact-check.js';
import { isRecord } from './topic-agent-shared.js';
import { tidyCompressSeqs, type TidyPeg, type TidyPegTable } from './topic-agent-tidy-data.js';
import { normalizeTidyFaceId, normalizeTidyPegId } from './topic-agent-tidy-parse.js';
import { tidyCheck, type TidyCheckReading, type TidySummaryRow } from './topic-agent-tidy-checks.js';

/** ② summary：〔memory-v2·R3〕允许空串；非空时 ≤ 上限。 */
function tidySummaryCheckOf(
  row: Record<string, unknown>,
  summaryMaxChars: number,
  itemChecks: TidyCheckReading[],
  itemErrors: string[],
): { summary: string; why: string; summaryOk: boolean } {
    const summary = typeof row.summary === 'string' ? row.summary.trim() : '';
    const why = typeof row.why === 'string' ? row.why.trim() : '';

    // ② summary：〔memory-v2·R3〕**允许空串**（§八-2 把它降级为「块标签」、不再进提示词）。
    //    这一步只做「接受空串」，**不强制**——v19 的旧输出（写了摘要）照样能落，改提示词是下一步。
    //    非空时仍要求 ≤ `summaryMaxChars`（超长说明提示词没换或模型乱写，仍要拦）。
    const summaryOk = summary.length <= summaryMaxChars;
    itemChecks.push(tidyCheck('②', `summary 为空串（块标签）或 ≤${String(summaryMaxChars)} 字`, summaryOk,
      summary === ''
        ? 'summary 为空串（R3 口径：允许，块标签留空）'
        : (summaryOk ? `${String(summary.length)} 字：${summary}` : `${String(summary.length)} 字 > ${String(summaryMaxChars)} 字：${summary}`)));
    if (!summaryOk) itemErrors.push(`② summary 超长（${String(summary.length)} 字）`);
  return { summary, why, summaryOk };
}

/** ③ sentences：非空整数数组，序号在本段范围内。 */
function tidySentencesCheckOf(
  row: Record<string, unknown>,
  texts: readonly string[],
  itemChecks: TidyCheckReading[],
  itemErrors: string[],
): { sentences: number[]; sentencesOk: boolean } {
    // ③ sentences 非空整数数组，序号在本段范围内
    const seqNotes: string[] = [];
    let sentences: number[] = [];
    let badSeqs: string[] = [];
    const rawSentences = row.sentences;
    if (!Array.isArray(rawSentences) || rawSentences.length === 0) {
      badSeqs = [JSON.stringify(rawSentences ?? null)];
    } else {
      for (const value of rawSentences as readonly unknown[]) {
        let n: number | null = null;
        if (typeof value === 'number' && Number.isInteger(value)) n = value;
        else if (typeof value === 'string' && /^\d+$/u.test(value.trim())) {
          n = Number(value.trim());
          seqNotes.push(`句子序号「${value}」按数字收下`);
        }
        if (n === null || n < 1 || n > texts.length) badSeqs.push(JSON.stringify(value));
        else sentences.push(n);
      }
      sentences = [...new Set(sentences)].sort((a, b) => a - b);
    }
    const sentencesOk = badSeqs.length === 0 && sentences.length > 0;
    itemChecks.push(tidyCheck('③', `sentences 非空整数数组且在本段范围内（1..${String(texts.length)}）`, sentencesOk,
      sentencesOk
        ? `覆盖句 ${tidyCompressSeqs(sentences)}${seqNotes.length > 0 ? `（${seqNotes.join('；')}）` : ''}`
        : `不合格：${badSeqs.length > 0 ? `越界／非整数 ${badSeqs.join('、')}` : '没有合法序号'}`));
    if (!sentencesOk) itemErrors.push(`③ sentences 不合格：${badSeqs.length > 0 ? badSeqs.join('、') : '空'}`);
  return { sentences, sentencesOk };
}

/** ④ peg：空串（不成条）或存在于 36 桩。 */
function tidyPegCheckOf(
  row: Record<string, unknown>,
  table: TidyPegTable,
  itemChecks: TidyCheckReading[],
  itemErrors: string[],
): { pegged: boolean; peg: string; pegCheckOk: boolean; pegDetail: string; unpegged: boolean; pegRow: TidyPeg | null } {
    // ④ peg 为空串（不成条）或存在于 36 桩
    const rawPeg = row.peg;
    let pegged = false;
    let peg = '';
    let pegCheckOk = true;
    let pegDetail = '';
    if (rawPeg === undefined || rawPeg === null) {
      pegDetail = 'peg 缺省（按空串收下，记为不成条）';
    } else if (typeof rawPeg !== 'string') {
      pegCheckOk = false;
      pegDetail = `收到 peg=${JSON.stringify(rawPeg)}，不是字符串`;
    } else if (rawPeg.trim() === '') {
      pegDetail = 'peg 为空串 ⇒ 不成条';
    } else {
      const id = normalizeTidyPegId(rawPeg);
      const hit = id === null ? null : table.byId.get(id);
      if (hit === undefined || hit === null) {
        pegCheckOk = false;
        pegDetail = `peg=${JSON.stringify(rawPeg)} 不在 36 桩里`;
      } else {
        pegged = true;
        peg = hit.id;
        pegDetail = `${hit.id}｜${hit.faceName}｜${hit.topic}`;
      }
    }
    itemChecks.push(tidyCheck('④', 'peg 为空串（不成条），或存在于 36 桩', pegCheckOk, pegDetail));
    if (!pegCheckOk) itemErrors.push(`④ peg 不合格：${pegDetail}`);

    const unpegged = pegCheckOk && !pegged;
    const pegRow = pegged ? table.byId.get(peg) ?? null : null;
  return { pegged, peg, pegCheckOk, pegDetail, unpegged, pegRow };
}

/** ⑤ peg 非空 ⇒ face ∈ F01..F12 且与桩同面；peg 空 ⇒ face 必须空。 */
function tidyFaceCheckOf(
  row: Record<string, unknown>,
  table: TidyPegTable,
  pegCheckOk: boolean,
  pegDetail: string,
  unpegged: boolean,
  peg: string,
  pegRow: TidyPeg | null,
  itemChecks: TidyCheckReading[],
  itemErrors: string[],
): { gate5Ok: boolean; faceOut: string } {
    // ⑤ peg 非空 ⇒ face ∈ F01..F12 且 peg 的所属面 ＝ face；peg 空 ⇒ face 必须空（简报分派）
    const rawFace = row.face;
    const faceEmpty = rawFace === undefined || rawFace === null || (typeof rawFace === 'string' && rawFace.trim() === '');
    const faceId = normalizeTidyFaceId(rawFace);
    const faceRow = faceId === null ? null : table.faceById.get(faceId) ?? null;
    let gate5Ok = false;
    let gate5Detail = '';
    let faceOut = '';
    if (!pegCheckOk) {
      gate5Detail = `peg 不合格（${pegDetail}），面桩无法对齐`;
    } else if (unpegged) {
      gate5Ok = faceEmpty;
      gate5Detail = faceEmpty
        ? 'peg 为空串（不成条），face 也是空串'
        : `peg 为空串（不成条），但 face=${JSON.stringify(rawFace)}；不成条时 face 必须为空`;
    } else if (faceRow === null) {
      gate5Detail = `peg=${peg} 非空，但 face=${JSON.stringify(rawFace ?? null)} 不在 F01..F12 里`;
    } else if (pegRow !== null && pegRow.faceId === faceId) {
      gate5Ok = true;
      faceOut = faceId as string;
      gate5Detail = `${peg} 属于 ${faceId as string}（${faceRow.name}），与 face 自洽`;
    } else {
      gate5Detail = `${peg} 属于 ${pegRow === null ? '未知面' : pegRow.faceId}（${pegRow === null ? '未知' : pegRow.faceName}），与本次 face=${faceId as string} 对不上`;
    }
    itemChecks.push(tidyCheck('⑤', 'peg 非空 ⇒ face ∈ F01..F12 且与桩同面；peg 空 ⇒ face 为空', gate5Ok, gate5Detail));
    if (!gate5Ok) itemErrors.push(`⑤ 面桩不合格：${gate5Detail}`);
  return { gate5Ok, faceOut };
}

/** ⑥ peg 非空 ⇒ ties ∈ 0..该面桩数−1；peg 空 ⇒ ties＝0。 */
function tidyTiesCheckOf(
  row: Record<string, unknown>,
  table: TidyPegTable,
  pegCheckOk: boolean,
  pegDetail: string,
  pegged: boolean,
  pegRow: TidyPeg | null,
  peg: string,
  itemChecks: TidyCheckReading[],
  itemErrors: string[],
): { gate6Ok: boolean; ties: number } {
    // ⑥ peg 非空 ⇒ ties ∈ 0..该面桩数−1；peg 空 ⇒ ties＝0
    const rawTies = row.ties;
    let ties = 0;
    let tiesMax = 0;
    let gate6Ok = false;
    let gate6Detail = '';
    const tiesNotes: string[] = [];
    const tiesValueOf = (): number | null => {
      if (typeof rawTies === 'number' && Number.isInteger(rawTies)) return rawTies;
      if (typeof rawTies === 'string' && /^-?\d+$/u.test(rawTies.trim())) {
        tiesNotes.push(`ties「${rawTies}」按整数收下`);
        return Number(rawTies.trim());
      }
      return null;
    };
    if (!pegCheckOk) {
      gate6Detail = `peg 不合格（${pegDetail}），ties 范围无从谈起`;
    } else if (pegged) {
      const face = table.faceById.get(pegRow === null ? '' : pegRow.faceId);
      tiesMax = face === undefined ? 0 : face.pegs.length - 1;
      const value = tiesValueOf();
      if (value === null) {
        gate6Detail = `收到 ties=${JSON.stringify(rawTies ?? null)}，不是整数（该面 ${String(tiesMax + 1)} 桩，范围 0..${String(tiesMax)}）`;
      } else if (value < 0 || value > tiesMax) {
        gate6Detail = `ties=${String(value)} 不在 0..${String(tiesMax)}（该面 ${String(tiesMax + 1)} 桩）`;
      } else {
        gate6Ok = true;
        ties = value;
        gate6Detail = `ties=${String(value)}（0..${String(tiesMax)} 之内；该面 ${String(tiesMax + 1)} 桩）`;
      }
    } else {
      tiesMax = 0;
      const value = rawTies === undefined || rawTies === null ? 0 : tiesValueOf();
      if (value === 0) {
        gate6Ok = true;
        ties = 0;
        gate6Detail = 'peg 为空串（不成条），ties=0';
      } else if (value === null) {
        gate6Detail = `收到 ties=${JSON.stringify(rawTies ?? null)}，不是整数；不成条时 ties 须为 0`;
      } else {
        gate6Detail = `peg 为空串（不成条），但 ties=${String(value)}；不成条时 ties 须为 0`;
      }
    }
    itemChecks.push(tidyCheck('⑥', 'peg 非空 ⇒ ties ∈ 0..该面桩数−1；peg 空 ⇒ ties=0', gate6Ok,
      `${gate6Detail}${tiesNotes.length > 0 ? `（${tiesNotes.join('；')}）` : ''}`));
    if (!gate6Ok) itemErrors.push(`⑥ ties 不合格：${gate6Detail}`);
  return { gate6Ok, ties };
}

/** ⑦ peg 非空 ⇒ also 为空串或 36 桩且 ≠ peg；peg 空 ⇒ also 必须空。 */
function tidyAlsoCheckOf(
  row: Record<string, unknown>,
  table: TidyPegTable,
  pegCheckOk: boolean,
  pegDetail: string,
  unpegged: boolean,
  peg: string,
  itemChecks: TidyCheckReading[],
  itemErrors: string[],
): { gate7Ok: boolean; also: string } {
    // ⑦ peg 非空 ⇒ also 为空串，或存在于 36 桩且 ≠ peg；peg 空 ⇒ also 必须空
    const rawAlso = row.also;
    let also = '';
    let gate7Ok = true;
    let gate7Detail = '';
    if (!pegCheckOk) {
      gate7Ok = false;
      gate7Detail = `peg 不合格（${pegDetail}），also 的门无从谈起`;
    } else if (unpegged) {
      if (rawAlso === undefined || rawAlso === null || (typeof rawAlso === 'string' && rawAlso.trim() === '')) {
        gate7Detail = 'peg 为空串（不成条），also 也是空串';
      } else {
        gate7Ok = false;
        gate7Detail = `peg 为空串（不成条），但 also=${JSON.stringify(rawAlso)} 不是空串；不成条时 also 必须为空`;
      }
    } else if (rawAlso === undefined || rawAlso === null) {
      gate7Detail = 'also 缺省（按空串收下）';
    } else if (typeof rawAlso !== 'string') {
      gate7Ok = false;
      gate7Detail = `also 不是单值字符串：${JSON.stringify(rawAlso)}`;
    } else if (rawAlso.trim() === '') {
      gate7Detail = '没给副桩（空串）';
    } else {
      const id = normalizeTidyPegId(rawAlso);
      const hit = id === null ? null : table.byId.get(id);
      if (hit === undefined || hit === null) {
        gate7Ok = false;
        gate7Detail = `also=${JSON.stringify(rawAlso)} 不在 36 桩里`;
      } else if (hit.id === peg) {
        gate7Ok = false;
        gate7Detail = `also=${hit.id} 等于 peg`;
      } else {
        also = hit.id;
        gate7Detail = `${hit.id}｜${hit.faceName}｜${hit.topic}`;
      }
    }
    itemChecks.push(tidyCheck('⑦', 'peg 非空 ⇒ also 空串或 36 桩且 ≠ peg；peg 空 ⇒ also 空', gate7Ok, gate7Detail));
    if (!gate7Ok) itemErrors.push(`⑦ also 不合格：${gate7Detail}`);
  return { gate7Ok, also };
}

/** ⑧ 事实校验：数字／专名／宾语须在它覆盖的那几句原文里出现。 */
function tidyFactCheckOf(
  summary: string,
  sentences: readonly number[],
  sentencesOk: boolean,
  summaryOk: boolean,
  texts: readonly string[],
  posOf: PosTable,
  itemChecks: TidyCheckReading[],
  itemErrors: string[],
): { factOk: boolean; factDetail: string } {
    // ⑧ 事实校验：数字／专名／宾语须在它覆盖的那几句原文里出现
    let factOk = false;
    let factDetail = '未执行';
    if (sentencesOk && summaryOk) {
      const covered = sentences.map((n) => texts[n - 1] as string);
      const faithful = checkFactFaithfulness(summary, covered, posOf);
      factOk = faithful.ok;
      factDetail = faithful.ok
        ? `事实项 ${String(faithful.checked.length)} 条全在覆盖句里（判不了放行 ${String(faithful.undetermined.length)} 条；覆盖率 ${faithful.coverage.toFixed(2)} 只作读数）`
        : faithful.offenders.map((finding: FactFinding) => `${finding.kind}「${finding.value}」：${finding.why}`).join('；');
    } else {
      factDetail = '未执行（②／③ 不合格）';
    }
    itemChecks.push(tidyCheck('⑧', '事实：数字／专名／宾语在覆盖的原文句里', factOk, factDetail));
    if (!factOk) itemErrors.push(`⑧ 事实不符：${factDetail}`);
  return { factOk, factDetail };
}

/** 一条摘要的 ②…⑧ 校验与读数（① 与 ⑨ 是段级，不在这里）。 */
export function tidyItemOf(
  raw: unknown,
  index: number,
  texts: readonly string[],
  table: TidyPegTable,
  posOf: PosTable,
  summaryMaxChars: number,
): TidySummaryRow {
  const itemChecks: TidyCheckReading[] = [];
  const itemErrors: string[] = [];
  const row = isRecord(raw) ? raw : {};
  const basic = tidySummaryCheckOf(row, summaryMaxChars, itemChecks, itemErrors);
  const sentencePart = tidySentencesCheckOf(row, texts, itemChecks, itemErrors);
  const pegPart = tidyPegCheckOf(row, table, itemChecks, itemErrors);
  const facePart = tidyFaceCheckOf(row, table, pegPart.pegCheckOk, pegPart.pegDetail, pegPart.unpegged, pegPart.peg, pegPart.pegRow, itemChecks, itemErrors);
  const tiesPart = tidyTiesCheckOf(row, table, pegPart.pegCheckOk, pegPart.pegDetail, pegPart.pegged, pegPart.pegRow, pegPart.peg, itemChecks, itemErrors);
  const alsoPart = tidyAlsoCheckOf(row, table, pegPart.pegCheckOk, pegPart.pegDetail, pegPart.unpegged, pegPart.peg, itemChecks, itemErrors);
  const factPart = tidyFactCheckOf(basic.summary, sentencePart.sentences, sentencePart.sentencesOk, basic.summaryOk, texts, posOf, itemChecks, itemErrors);
  const passed = itemChecks.every((check) => check.ok);
  return Object.freeze({
    index,
    summary: basic.summary,
    sentences: Object.freeze([...sentencePart.sentences]),
    pegged: pegPart.pegged,
    face: facePart.faceOut,
    peg: pegPart.peg,
    pegTopic: pegPart.pegged && pegPart.pegRow !== null ? pegPart.pegRow.topic : null,
    ties: tiesPart.ties,
    also: alsoPart.also,
    alsoTopic: alsoPart.also === '' ? null : table.byId.get(alsoPart.also)?.topic ?? null,
    why: basic.why,
    checks: Object.freeze(itemChecks),
    errors: Object.freeze(itemErrors),
    blockedAt: Object.freeze(itemChecks.filter((check) => !check.ok).map((check) => check.id)),
    passed,
    fact: Object.freeze({ ok: factPart.factOk, detail: factPart.factDetail }),
  });
}

