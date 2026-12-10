#!/usr/bin/env node
/**
 * app/selfcheck/check-debug-page.mjs —— **开发者调试页（第一批＋第二批）的机检**（`impl-debug`／`impl-debug2`；单进程；只读）
 *
 * ## 判据（动手前冻结；**不采用实现者的自检**，本档是另写的独立机检）
 * ① **页在场**：`debug-page.html` 非空，且含三层标题（概览／模块／原始记录）与四个模块锚（`#params`／`#emotion`／`#memory`／`#world`）；
 * ② **每项有说明＋出处**：说明行数 ≥ 14（比字典 18 项少也报 FAIL）且每行都带「文件＋行号」出处、都带 `[只读]` 标；
 * ③ **只读**：页里 `0` 个写入口控件（`<button`／`<form`／`<input`／`<textarea>`），且 `debug-page.json` 的 `writes` 为空数组、`fetches` 里 `POST`＝0 条；
 * ④ **走的是既有只读路由**：`fetches` 覆盖 `/present/self`／`/init/radar`／`/init/world`／`/self/memory`／`/self/relation` 五条且全 `200`；
 * ⑤ **写入口仍恰 5 条**：从 `app/src/adapters/ui-api.ts` 原文数 `WRITE_ACTIONS`（**不从本档写死**）⇒ 应等于 5，且与 `json.writeActionsCount` 相同；
 * ⑥ **第二批·记录层结构**：页里含 `L3 原始记录` 标题；`recordsRead.stored` 为真 ⇒ 有 `stored` 条记录节（`<h4>第 N 条`）、
 *    三张表（事件日志／参数快照／可追溯 id）齐全、且**逐项带出处与 `[只读]`**；为假 ⇒ 页里**不得**出现记录节（**不发明记录**）；
 * ⑦ **第二批·只读收集器**：`app/src/adapters/ui-api-debug-records.ts` 原文里**无任何写调用**（`writeFileSync`／`appendFileSync`／`createWriteStream`／`mkdirSync`）
 *    且**无 HTTP 发送**（`http.request`／`fetch(`）—— 记录层只许读盘。
 *
 * 负控制（**必须报错才算有效**）：人为改坏的输入各跑一遍 ⇒ 都必须 FAIL。
 *
 * 用法：`node app/selfcheck/check-debug-page.mjs [--dir <目录>]`（默认 `_tmp/impl-debug`）
 * 退出码：0 通过 · 1 有断言不通过 · 2 前置不满足。
 */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const dirIndex = process.argv.indexOf('--dir');
const dir = join(root, dirIndex === -1 ? '_tmp/impl-debug' : process.argv[dirIndex + 1]);
const RECORDS_SRC = join(root, 'app', 'src', 'adapters', 'ui-api-debug-records.ts');

let html = '';
let record = null;
try {
  html = readFileSync(join(dir, 'debug-page.html'), 'utf8');
  record = JSON.parse(readFileSync(join(dir, 'debug-page.json'), 'utf8'));
} catch (error) {
  console.error(`[check-debug-page] 前置不满足：读不到页或读数（先跑 debug-page）：${String(error.message)}`);
  process.exit(2);
}

/** 从源码原文数写入口条数（**判据自己取数**，不信被检方的申报字段）。 */
function writeActionsCount() {
  const text = readFileSync(join(root, 'app', 'src', 'adapters', 'ui-api.ts'), 'utf8');
  const match = /export const WRITE_ACTIONS[^=]*=\s*\[([^\]]*)\]/u.exec(text);
  return match === null ? -1 : (match[1].match(/'[^']+'/gu) ?? []).length;
}

/** 记录层源码里有没有写/发请求的调用（判据**自己读源码**）。 */
function recordsSourceWrites() {
  const text = readFileSync(RECORDS_SRC, 'utf8');
  return (text.match(/writeFileSync|appendFileSync|createWriteStream|mkdirSync|http\.request|fetch\(/gu) ?? []).length;
}

/** 数据行＝键格 `<code>` 起、出处格非空、末格 `<code>` 收尾（出处里可含 `<code>` ⇒ 出处格放宽为「非空且无内层 `<td>`」）。 */
const rowRe = /<tr><td><code>([^<]*)<\/code><\/td><td>[^<]*<\/td><td>(.*?)<\/td><td>(.+?)<\/td><td><code>.*?<\/code><\/td><\/tr>/gu;

/** 判据本体（**对任意一份页文本求值** ⇒ 负控制复用）。 */
export function evaluate(page, rec, sourceWrites = writeActionsCount(), recSrcWrites = recordsSourceWrites()) {
  const rows = [...page.matchAll(rowRe)];
  const sourced = rows.filter((row) => /\.(?:ts|md|json)\b.*L\d|键\s|文件名/u.test(row[3])).length;
  const marked = rows.filter((row) => row[2].includes('[只读]')).length;
  const stored = rec.recordsRead?.stored === true;
  const blocks = (page.match(/<h4>第 \d+ 条/gu) ?? []).length;
  const tables = ['事件日志', '参数快照', '可追溯 id'].filter((title) => page.includes(title)).length;
  const recRows = rows.filter((row) => /turn-|local-model|debug-records/u.test(row[3]));
  const recSourced = recRows.filter((row) => /\.(?:ts|md|json)|文件名|本页实读/u.test(row[3])).length;
  const recMarked = recRows.filter((row) => row[2].includes('[只读]')).length;
  return [
    { name: '① 页在场＋三层标题＋四模块锚', ok: page.length > 2000 && ['L1 概览', 'L2 模块', 'L3 原始记录', '#params', '#emotion', '#memory', '#world'].every((needle) => page.includes(needle)), detail: `字节=${String(page.length)}` },
    { name: '② 每项有说明＋出处＋只读标（数据行 ≥14）', ok: rows.length >= 14 && sourced === rows.length && marked === rows.length, detail: `数据行=${String(rows.length)};带出处=${String(sourced)};带只读标=${String(marked)}` },
    { name: '③ 只读：无控件 ＋ writes=[] ＋ fetches 无 POST', ok: !/<button|<form|<input|<textarea/iu.test(page) && Array.isArray(rec.writes) && rec.writes.length === 0 && (rec.fetches ?? []).every((line) => !line.startsWith('POST')), detail: `writes=${String(rec.writes?.length)};fetches=${String((rec.fetches ?? []).length)}` },
    { name: '④ 走既有只读路由（五条覆盖且全 200）', ok: ['/present/self', '/init/radar', '/init/world', '/self/memory', '/self/relation'].every((path) => (rec.fetches ?? []).some((line) => line.includes(path) && line.endsWith('→ 200'))), detail: JSON.stringify(rec.fetches) },
    { name: '⑤ 写入口仍恰 5 条（源码取数）', ok: sourceWrites === 5 && rec.writeActionsCount === sourceWrites, detail: `源码数=${String(sourceWrites)};页申报=${String(rec.writeActionsCount)}` },
    {
      name: '⑥ 第二批·记录层：有记录⇒逐条三表带出处；无记录⇒不得有记录节',
      ok: stored
        ? blocks === (rec.recordsRead.records ?? []).length && tables === 3 && recRows.length > 0 && recSourced === recRows.length && recMarked === recRows.length
        : blocks === 0,
      detail: `stored=${String(rec.recordsRead?.stored)};申报条数=${String((rec.recordsRead?.records ?? []).length)};记录节=${String(blocks)};三表=${String(tables)};记录行=${String(recRows.length)};带出处=${String(recSourced)};带只读标=${String(recMarked)}`,
    },
    { name: '⑦ 第二批·只读收集器源码里无写调用/无发请求', ok: recSrcWrites === 0, detail: `命中=${String(recSrcWrites)}` },
  ];
}

const readSource = () => readFileSync(RECORDS_SRC, 'utf8');
/** 人为抹掉**出处格**里的「文件＋行号」（逐格替换 ⇒ 保留行结构，专打判据 ② 的出处位）。 */
const blankSourceColumn = () =>
  html
    .replaceAll(
      /(<tr><td><code>[^<]*<\/code><\/td><td>[^<]*<\/td><td>.*?<\/td><td>)([^<]*)/gu,
      (_all, head) => `${head}(抹掉)`,
    )
    .replaceAll(/<td>[^<]*\.(?:ts|md|json)[^<]*L\d[^<]*<\/td>/gu, '<td>(抹掉)</td>');
/** 「有记录」的代表页（**负控制的载体**）：被检页可能本就是「无记录」的老样本 ⇒ 负控制不能依附它。 */
const WITH_RECORD_HTML = `${html}\n<h4>第 1 条 · <code>(负控制载体)</code></h4>`;
const NEG = [
  ['② 抹掉只读标', () => evaluate(html.replaceAll('[只读]', ''), record)],
  ['② 抹掉出处列', () => evaluate(blankSourceColumn(), record)],
  ['⑤ 页申报写成 4 条（与源码不符）', () => evaluate(html, { ...record, writeActionsCount: 4 })],
  ['⑥ 有记录节却不申报记录（必须 FAIL）', () => evaluate(WITH_RECORD_HTML, { ...record, recordsRead: { stored: false, reason: '抹掉', records: [] } })],
  ['⑥ 申报 1 条记录却没有记录节（必须 FAIL）', () => evaluate(html, { ...record, recordsRead: { stored: true, sourcePath: '_tmp/负控制', records: [{ path: 'turn-x.json', data: {} }] } })],
  ['⑦ 收集器里塞一处写调用（必须 FAIL）', () => evaluate(html, record, writeActionsCount(), (readSource() + '\n// writeFileSync\n').match(/writeFileSync|appendFileSync|createWriteStream|mkdirSync|http\.request|fetch\(/gu)?.length ?? 0)],
];

const results = evaluate(html, record);
const negativeControl = NEG.map(([label, run]) => {
  const checked = run();
  return { case: label, failed: checked.some((check) => !check.ok), failedChecks: checked.filter((check) => !check.ok).map((check) => check.name) };
}).map((item) => item);

const failed = results.filter((check) => !check.ok);
console.log(`[check-debug-page] 目录=${dirIndex === -1 ? '_tmp/impl-debug' : process.argv[dirIndex + 1]}；判据=${String(results.length - failed.length)}/${String(results.length)} 通过`);
for (const check of results) console.log(`[check-debug-page] ${check.ok ? 'PASS' : 'FAIL'} ${check.name} —— ${check.detail}`);
for (const item of negativeControl) console.log(`[check-debug-page] 负控制 ${item.case} ⇒ ${item.failed ? 'FAIL（有效）' : '**未报出 ⇒ 无效**'}${item.failed ? `：${item.failedChecks.join('／')}` : ''}`);
process.exitCode = failed.length === 0 && negativeControl.every((item) => item.failed) ? 0 : 1;
