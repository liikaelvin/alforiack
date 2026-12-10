#!/usr/bin/env node
/**
 * app/selfcheck/check-miss-diary.mjs —— 日记「未见 211」三条结构落地的**只读机检**
 *
 * 被测对象＝`app/src/core/diary/library.ts`（**直接 import 源文件**：Node 24 的 type stripping，
 * 口径抄 `check-diary-ui-partial.mjs` L11–20；**不读 `dist`**，免得改源码没重建时验到旧产物）。
 * 判据（动手前冻结；依据＝`日记系统.md` 正文，**不取被测文件自己的字面量**）：
 * - D1 划掉＝「有内容」上的**标记**，**不是第四态**（`日记系统.md` L199）⇒ `state` 一字不变、`text` 保留（L202）
 * - D2 「重新打开」（L203）⇒ `struck` 可撤回；`private` 与它**并列**（L202）⇒ 不被撤回连带清掉
 * - D3 「重读可以留下一行批注」（L244／§9.3 L488–508）＋「已定 A：绝不改正文，只能批注」（L543）
 *   ⇒ 批注**只追加**，`text` **一字不改**
 *
 * ## 负控制（**必须在沙盒变体上真报错**；变体落在 `_tmp/miss-diary/**`，**本件不碰 `app/src`／`app/dist`**）
 * 本件**零 spawn、零写操作**（两样都会让 `check-all` 跳过它）：只 `import()` 一份**文本变异过的**副本，
 * 驱动器＝`_tmp/miss-diary/neg-control.mjs`（外部变异件，见报告 §3）。
 *
 * 读数走 stdout（`PASS/FAIL <判据号> — <细节>`）；退出码 0 全过 · 1 有不过 · 2 前置不满足（读不到源码／锚不在场）。
 */

import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';

const LIB_TS = fileURLToPath(new URL('../../src/core/diary/library.ts', import.meta.url));
const TMP = fileURLToPath(new URL('../../../../_tmp/miss-diary/check-miss-diary/', import.meta.url));
/** 资产正文在**工作区根**（＝`app/selfcheck/` 的上两级）。 */
const ASSETS = fileURLToPath(new URL('../../../', import.meta.url));
/** 读资产一行（1-based，越界 ⇒ 空串）。 */
const lineOf = (file, n) => readFileSync(`${ASSETS}/${file}`, 'utf8').split(/\r?\n/)[n - 1] ?? '';

let libText;
try {
  libText = readFileSync(LIB_TS, 'utf8');
} catch (error) {
  console.error(`[check-miss-diary] 前置不满足：读不到 src/core/diary/library.ts（${error instanceof Error ? error.message : String(error)}）`);
  process.exit(2);
}

/** 源文件指纹（读数要带指纹）。 */
const fp = createHash('sha256').update(libText).digest('hex').slice(0, 16);

let failed = 0;
const check = (id, ok, detail) => {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${id} — ${detail}`);
  if (!ok) failed += 1;
};

/** 把一份（可能是变异过的）`library.ts` 文本落成临时 `.ts` 再 `import()`；只写在 `_tmp/miss-diary/**`。 */
async function loadVariant(text, tag) {
  mkdirSync(TMP, { recursive: true });
  const file = `${TMP}library.${tag}.ts`;
  writeFileSync(file, text, 'utf8');
  return import(`${pathToFileURL(file).href}?v=${String(Date.now())}`);
}

// 只在**临时变体**里用的原样锚（找不到 ⇒ 前置不满足，不静默跳过）。
const GUARD_ANCHOR = "if (target.state !== '有内容') {";

// ── 夹具：测试输入，**不是产品数值**（日期／时刻都取自本件自己） ──
const AT = 1_732_000_000;
const entryOf = (date, state, text) => ({
  date, state, author: state === '断档' ? '系统' : '她', text,
  trace: state === '断档' ? '痕迹' : '', inferred: state === '断档', backfilled: false,
});
const withContent = entryOf('2030-03-01', '有内容', '她写好的那一天');
const blank = entryOf('2030-03-02', '空白日', '');
const gap = entryOf('2030-03-03', '断档', '');
const base = [withContent, blank, gap];
const pick = (lib, date) => lib.find((entry) => entry.date === date);

try {
  rmSync(TMP, { recursive: true, force: true });
  const real = await loadVariant(libText, 'real');

  // ─────────── D1 划掉＝「有内容」上的标记，不是第四态（L199／L202） ───────────
  const struckThrew = { blank: null, gap: null, missing: null };
  try { real.strikeEntry(base, '2030-03-02'); } catch (error) { struckThrew.blank = error instanceof Error ? error.message : String(error); }
  try { real.strikeEntry(base, '2030-03-03'); } catch (error) { struckThrew.gap = error instanceof Error ? error.message : String(error); }
  try { real.strikeEntry(base, '2030-03-09'); } catch (error) { struckThrew.missing = error instanceof Error ? error.message : String(error); }
  const allThrew = struckThrew.blank !== null && struckThrew.gap !== null && struckThrew.missing !== null;
  check('D1a 空白日／断档／不存在的日子 划掉 ⇒ **三种都真报错**', allThrew,
    `空白日=${String(struckThrew.blank).slice(0, 34)} | 断档=${String(struckThrew.gap).slice(0, 34)} | 无此日=${String(struckThrew.missing).slice(0, 34)}`);

  let struckOk = false;
  let struckDetail = '';
  try {
    const next = real.strikeEntry(base, '2030-03-01');
    const row = pick(next, '2030-03-01');
    struckOk = row !== undefined && row.struck === true && row.state === '有内容' && row.text === withContent.text && row.author === '她';
    struckDetail = `struck=${String(row?.struck)}；state=${String(row?.state)}（L199：不是第四态）；text 原样保留=${String(row?.text === withContent.text)}（L202）`;
  } catch (error) {
    struckDetail = `正控抛错：${error instanceof Error ? error.message : String(error)}`;
  }
  check('D1b 正控 「有内容」日可划掉，且 state／text 不变', struckOk, struckDetail);

  // ─────────── D2 「重新打开」（L203） ───────────
  const origPrivate = pick(await real.strikeEntry(base, '2030-03-01'), '2030-03-01')?.private;
  let reopenThrew = null;
  try { real.reopenEntry(base, '2030-03-01'); } catch (error) { reopenThrew = error instanceof Error ? error.message : String(error); }
  let reopenOk = false;
  let reopenDetail = '';
  try {
    const reopened = real.reopenEntry(await real.strikeEntry(base, '2030-03-01'), '2030-03-01');
    const row = pick(reopened, '2030-03-01');
    reopenOk = row !== undefined && row.struck === false && row.private === origPrivate && row.text === withContent.text;
    reopenDetail = `struck=${String(row?.struck)}；private 原样保留=${String(row?.private)}（L202：与划掉并列 ⇒ 不连带清）；text 原样=${String(row?.text === withContent.text)}`;
  } catch (error) {
    reopenDetail = `正控抛错：${error instanceof Error ? error.message : String(error)}`;
  }
  check('D2a 正控 划掉的文字可以「重新打开」，且不动正文', reopenOk, reopenDetail);
  check('D2b 未划掉的条目「重新打开」⇒ **真报错**', reopenThrew !== null, `未划掉而重开 ⇒ ${reopenThrew === null ? '**静默通过**' : `报错（${reopenThrew.slice(0, 40)}）`}`);

  // ─────────── D3 一行批注：只追加，正文一字不改（L244／L488–508／L543） ───────────
  let annOk = false;
  let annDetail = '';
  let annThrew = { empty: null, missing: null };
  try {
    const once = await real.annotateEntry(base, '2030-03-01', { atEpochSeconds: AT, text: '今天翻到这篇，那时候真傻。' });
    const twice = await real.annotateEntry(once, '2030-03-01', { atEpochSeconds: AT + 1, text: '现在看，当时想错了。' });
    const row = pick(twice, '2030-03-01');
    annOk = row !== undefined && row.annotations?.length === 2 && row.text === withContent.text;
    annDetail = `批注行数=${String(row?.annotations?.length)}；正文与入参逐字相同=${String(row?.text === withContent.text)}（L543 已定 A）`;
  } catch (error) {
    annDetail = `正控抛错：${error instanceof Error ? error.message : String(error)}`;
  }
  try { real.annotateEntry(base, '2030-03-01', { atEpochSeconds: AT, text: '   ' }); } catch (error) { annThrew.empty = error instanceof Error ? error.message : String(error); }
  try { real.annotateEntry(base, '2030-03-09', { atEpochSeconds: AT, text: '给不存在的一天写批注' }); } catch (error) { annThrew.missing = error instanceof Error ? error.message : String(error); }
  check('D3a 正控 批注只追加、正文一字不改', annOk, annDetail);
  check('D3b 空批注／给不存在的日子批注 ⇒ **两种都真报错**',
    annThrew.empty !== null && annThrew.missing !== null,
    `空批注=${String(annThrew.empty).slice(0, 34)} | 无此日=${String(annThrew.missing).slice(0, 34)}`);

  // ─────────── 负控制（≥2；探针均在**临时变体**上，改完即删） ───────────
  // 负控①：把 D1 守卫改成 `if (false) {` ⇒ 划掉「空白日」必须变成**静默通过**（＝证明本检件抓得住违例）。
  check('负控制①自检 探针前提成立：守卫原样锚在场且未变异文本必报错', struckThrew.blank !== null,
    `未变异划空白日＝${struckThrew.blank === null ? '静默通过（探针无效）' : '报错（探针前提成立）'}`);
  const noGuard = libText.replace(GUARD_ANCHOR, 'if (false) {');
  if (noGuard === libText) {
    check('负控制① 删掉 D1 守卫后「划掉空白日」必须变成静默通过', false, `变异失败：找不到守卫原样锚 \`${GUARD_ANCHOR}\``);
  } else {
    const mutated = await loadVariant(noGuard, 'noguard');
    let mutatedThrew = null;
    try { mutated.strikeEntry(base, '2030-03-02'); } catch (error) { mutatedThrew = error instanceof Error ? error.message : String(error); }
    check('负控制① 删掉 D1 守卫后「划掉空白日」必须变成静默通过（否则本检件抓不住违例）', mutatedThrew === null,
      `变异体划空白日 ⇒ ${mutatedThrew === null ? '静默通过（D1a 的报错＝真守卫，不是巧合）' : `仍报错（探针没生效）：${mutatedThrew.slice(0, 40)}`}`);
  }
  // 负控②：把 D3 的空批注守卫拿掉 ⇒ 必须静默接受空批注。
  const noEmptyGuard = libText.replace("if (annotation.text.trim() === '') {", 'if (false) {');
  if (noEmptyGuard === libText) {
    check('负控制② 删掉 D3 空批注守卫后必须变成静默通过', false, "变异失败：找不到锚 `if (annotation.text.trim() === '') {`");
  } else {
    const mutated2 = await loadVariant(noEmptyGuard, 'noempty');
    let mutatedThrew2 = null;
    try { mutated2.annotateEntry(base, '2030-03-01', { atEpochSeconds: AT, text: '   ' }); } catch (error) { mutatedThrew2 = error instanceof Error ? error.message : String(error); }
    check('负控制② 删掉 D3 空批注守卫后必须变成静默通过', mutatedThrew2 === null,
      `变异体写空批注 ⇒ ${mutatedThrew2 === null ? '静默通过（D3b 的报错＝真守卫）' : `仍报错（探针没生效）：${mutatedThrew2.slice(0, 40)}`}`);
  }

  // ─────────── C1 引文对齐：本档引用的行号＋原样串逐行核（读不到资产 ⇒ FAIL，不静默跳过） ───────────
  const CITES = [
    ['日记系统.md', 199, '不是第四态'], ['日记系统.md', 202, '被保留在系统中'],
    ['日记系统.md', 202, '标记为私密'], ['日记系统.md', 203, '重新打开'],
    ['日记系统.md', 244, '重读时她可能留一行'], ['日记系统.md', 488, '9.3 批注'],
    ['日记系统.md', 508, '推翻是'], ['日记系统.md', 543, '已定 A'],
  ];
  const citeBad = [];
  let citeErr = '';
  try {
    for (const [file, n, text] of CITES) if (!lineOf(file, n).includes(text)) citeBad.push(`${file}:${String(n)}「${text}」`);
  } catch (error) { citeErr = error instanceof Error ? error.message : String(error); }
  check(`C1 引文对齐 本档 ${String(CITES.length)} 处「文件:行号＋原样串」逐行对上（读不到资产 ⇒ FAIL）`,
    citeErr === '' && citeBad.length === 0,
    citeErr !== '' ? `读不到资产：${citeErr}`
      : citeBad.length === 0
        ? `${String(CITES.length)}/${String(CITES.length)} 对齐（日记系统 L199／L202／L203／L244／L488／L508／L543）`
        : `对不上：${citeBad.join('、')}`);

  console.log(`[check-miss-diary] 源码指纹 sha256_16=${fp}（app/src/core/diary/library.ts）`);
} catch (error) {
  console.error(`[check-miss-diary] 前置不满足：${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 2;
} finally {
  rmSync(TMP, { recursive: true, force: true });
}

if (typeof process.exitCode !== 'number' || process.exitCode === 0) {
  console.log(`[check-miss-diary] failed=${String(failed)}`);
  process.exitCode = failed === 0 ? 0 : 1;
}
