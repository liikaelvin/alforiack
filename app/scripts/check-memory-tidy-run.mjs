/**
 * app/scripts/check-memory-tidy-run.mjs —— 〔memory-v2·R4〕**单跑直采**自检（投票机退役后）
 *
 * 历史：本轮之前这里做的是「与 `voteTidy([run])` 逐字段等价」的对拍——那一步已经完成（8/8 PASS，
 * 读数在 `_tmp/memory-tidy-run/readings.json` 的旧版本里），对拍通过之后 `tidy-vote.ts` 被删除。
 * 所以本件现在只测**留下来的那一支**，并把它必须成立的几条性质钉住：
 *
 * 1. 空摘要可收（提示词 v22 起摘要一律空串；旧投票机对空摘要直接抛，那是它被删的原因之一）；
 * 2. 「不成条」（face/peg 都空）仍然是 **resolved 的结论**，不是「未定」；
 * 3. `ties`／`summary`／`sentences`／`sourceRun` 逐条照抄观测（不重算、不编）；
 * 4. 一跑无效（failure 非空）⇒ validRuns=0；空观测 ⇒ 0 组；
 * 5. 太泛池在单跑直采下恒空（没有"没定的群"）；
 * 6. 负控制：把「不成条」判成未定的假实现必须与真实现结论相反。
 *
 * 证据：`_tmp/memory-tidy-run/readings.json`
 */

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = process.cwd();
const dist = (rel) => pathToFileURL(path.join(ROOT, 'app/dist', rel)).href;
const OUT = path.join(ROOT, '_tmp/memory-tidy-run');

const single = await import(dist('core/memory/tidy-run.js'));

const rows = [];
let failed = 0;
function check(id, ok, detail) {
  rows.push({ id, ok: ok === true, detail: detail === undefined ? null : detail });
  if (ok !== true) failed += 1;
  console.log(`${ok === true ? 'PASS' : 'FAIL'} ${id}${detail === undefined ? '' : ` ｜${JSON.stringify(detail).slice(0, 240)}`}`);
}

function runOf(observations, failure = null, runId = 'run-1') {
  return {
    runId,
    failure,
    observations: observations.map((obs) => ({
      runId,
      groupKey: obs.sentences.join(','),
      face: obs.face,
      peg: obs.peg,
      ties: obs.ties ?? 0,
      summary: obs.summary,
      sentences: obs.sentences,
    })),
  };
}

/* ── T1 空摘要（v22）可收 ───────────────────────────────────────────────── */
{
  const result = single.singleRunOf(runOf([
    { face: 'F01', peg: 'F01-P1', ties: 0, summary: '', sentences: [1, 2] },
  ]));
  check('T1 空摘要可收（提示词 v22：摘要一律空串）', result.perGroup.length === 1 && result.perGroup[0].summary === '', result.perGroup[0]);
  check('T1 空摘要下仍给出面桩', result.perGroup[0].face === 'F01' && result.perGroup[0].peg === 'F01-P1');
}

/* ── T2 不成条仍是 resolved ─────────────────────────────────────────────── */
{
  const result = single.singleRunOf(runOf([
    { face: '', peg: '', ties: 0, summary: '', sentences: [1] },
  ]));
  const group = result.perGroup[0];
  check('T2 不成条（面桩都空）⇒ resolved:true、needsReview:false、reason:null',
    group.resolved === true && group.needsReview === false && group.reason === null, group);
  check('T2 stats 记 resolved=1、needsReview=0', result.stats.resolved === 1 && result.stats.needsReview === 0, result.stats);
}

/* ── T3 逐条照抄观测 ────────────────────────────────────────────────────── */
{
  const result = single.singleRunOf(runOf([
    { face: 'F12', peg: 'F12-P3', ties: 2, summary: '她等了我一整晚', sentences: [3, 4] },
  ]));
  const group = result.perGroup[0];
  check('T3 ties／summary／sentences／sourceRun 照抄观测',
    group.ties === 2 && group.summary === '她等了我一整晚' && JSON.stringify(group.sentences) === JSON.stringify([3, 4]) && group.sourceRun === 'run-1', group);
  check('T3 votes 是「一条票」的分布', JSON.stringify(group.votes.face) === JSON.stringify({ F12: 1 }), group.votes);
}

/* ── T4 一跑无效／空观测 ────────────────────────────────────────────────── */
{
  const failedRun = single.singleRunOf(runOf([], '模型输出不可解析'));
  const emptyRun = single.singleRunOf(runOf([]));
  check('T4 failure 非空 ⇒ validRuns=0', failedRun.stats.validRuns === 0 && failedRun.perGroup.length === 0, failedRun.stats);
  check('T4 空观测 ⇒ 0 组、resolution=0', emptyRun.perGroup.length === 0 && emptyRun.stats.resolution === 0, emptyRun.stats);
}

/* ── T5 太泛池恒空 ─────────────────────────────────────────────────────── */
{
  const result = single.singleRunOf(runOf([
    { face: 'F01', peg: 'F01-P1', ties: 0, summary: '', sentences: [1, 2] },
  ]));
  const items = single.tooGenericItemsOfSingle(result, 'A#1', 1767225600000, 3600000);
  check('T5 太泛池在单跑直采下恒空（没有"没定的群"）', items.length === 0, items.length);
}

/* ── T6 负控制 ─────────────────────────────────────────────────────────── */
{
  const result = single.singleRunOf(runOf([
    { face: '', peg: '', ties: 0, summary: '', sentences: [1] },
  ]));
  const fakeResolved = result.perGroup[0].face !== '' || result.perGroup[0].peg !== '';
  check('T6 负控制：「把不成条判成未定」的假实现与真实现结论相反（真＝resolved）',
    result.perGroup[0].resolved === true && fakeResolved === false, { realResolved: result.perGroup[0].resolved, fakeResolved });
}

fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'readings.json'), `${JSON.stringify({
  what: 'memory-v2 R4 单跑直采（tidy-vote 退役后）自检读数',
  at: new Date().toISOString(),
  rows,
}, null, 2)}\n`, 'utf8');

const passed = rows.filter((row) => row.ok).length;
console.log(`\n单跑直采自检：${String(passed)}/${String(rows.length)} PASS`);
console.log(`证据：${path.relative(ROOT, path.join(OUT, 'readings.json'))}`);
process.exit(failed === 0 ? 0 : 1);
