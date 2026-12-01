#!/usr/bin/env node
/**
 * app/scripts/h147-segment-check.mjs —— 〔H147·seg〕**单字词开关＋判据①（无单字碎片）**的仪器
 *
 * 跑法（cwd＝工作区根；先 `tsc -p app/tsconfig.build.json` 出 `app/dist`）：
 *   <node> app/scripts/h147-segment-check.mjs
 * 末行 `H147-SEGMENT PASS` / `FAIL`；任一红 ⇒ exit 1。只读 `app/dist/**`、`app/data/**`。
 *
 * ## 判据
 * - **① 判据①（所有者）：`开完会的时候朋友们都在等我` 切分无单字碎片**——开关**开**时
 *   `segmentWords` 的 10 段逐字＝`开完/会/的/时候/朋友/们/都/在/等/我`，且 `known=false` 段数 **＝0**。
 * - **② 开关关（缺省）⇒ 与今日逐字节等价**：对四句夹具，`segmentWords(text, lexicon, false)` 与
 *   `segmentWords(text, lexicon.filter(≥2 字))`（＝H143 的调用方式）**逐段相同**；
 *   且关时所有 `known` 段的码点长度 ≥2（H143 不变式）。
 * - **③ 性能**：开关开、31k 词表、16 字句 `segmentWords` ≤ 50 ms（PLAN §4 R1 门）。
 * - **NC**：只给 ≥2 字词表再开关 ⇒ `known=false` 段数 >0（证明「无单字碎片」靠的是词表里的单字词，
 *   不是恒真）。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const DIST = path.join(ROOT, 'app', 'dist');

const results = [];
const check = (name, ok, reading) => {
  results.push({ name, ok: Boolean(ok), reading });
  console.log(`${ok ? 'PASS' : '**FAIL**'} ${name} —— ${reading}`);
};
const nc = (name, ok, reading) => {
  results.push({ name, ok: Boolean(ok), reading });
  console.log(`${ok ? 'PASS' : '**FAIL**'} ${name}（负控制）—— ${reading}`);
};

const dist = (file) => pathToFileURL(path.join(DIST, file)).href;
for (const file of ['core/subconscious/sense-group.js', 'core/subconscious/token-dictionary.js']) {
  if (!fs.existsSync(path.join(DIST, file))) {
    console.error(`缺产物 app/dist/${file}\n先跑：<node> app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json`);
    process.exit(1);
  }
}
const sg = await import(dist('core/subconscious/sense-group.js'));
const td = await import(dist('core/subconscious/token-dictionary.js'));

const forms = td.dictionaryForms(td.loadTokenDictionary());
const TARGET = '开完会的时候朋友们都在等我';
const EXPECT = ['开完', '会', '的', '时候', '朋友', '们', '都', '在', '等', '我'];
const FIXTURES = [
  TARGET,
  '开完会趁脑子还热的时候写，别等下午',
  '早。报告动了没',
  '没，先开会',
];
const lens = (spans) => spans.map((span) => [...span.text].length);
const texts = (spans) => spans.map((span) => span.text);

/* ───────────────────────── ① 判据① ───────────────────────── */
const on = sg.segmentWords(TARGET, forms, true);
const unknownOn = on.filter((span) => !span.known);
check(
  '① 开关开：目标句 10 段逐字＝开完/会/的/时候/朋友/们/都/在/等/我，known=false 段数＝0',
  JSON.stringify(texts(on)) === JSON.stringify(EXPECT) && unknownOn.length === 0,
  `${TARGET}（${String([...TARGET].length)} 字）⇒ ${String(on.length)} 段 ${JSON.stringify(texts(on))}`
    + `；known=false=${String(unknownOn.length)}${unknownOn.length === 0 ? '' : ` ${JSON.stringify(texts(unknownOn))}`}`
    + `；单字段已知＝${JSON.stringify(on.filter((span) => [...span.text].length === 1).map((span) => `${span.text}:${span.known}`))}`,
);

/* ───────────────────────── ② 开关关 ⇒ 与今日等价 ───────────────────────── */
const eqRows = FIXTURES.map((text) => {
  const off = sg.segmentWords(text, forms, false);
  const filtered = sg.segmentWords(text, forms.filter((word) => [...word].length >= 2));
  return {
    text,
    same: JSON.stringify(off) === JSON.stringify(filtered),
    offLens: lens(off),
    knownMinLen: Math.min(...off.filter((span) => span.known).map((span) => [...span.text].length)),
    offUnknown: off.filter((span) => !span.known).length,
  };
});
check(
  '② 开关关（缺省）⇒ 与 H143 调用方式（词表已滤 <2 字）逐段相同；known 段最短 ≥2 字',
  eqRows.every((row) => row.same && (Number.isFinite(row.knownMinLen) ? row.knownMinLen >= 2 : true)),
  eqRows.map((row) => `「${row.text}」逐段相同=${String(row.same)}（known 段最短 ${Number.isFinite(row.knownMinLen) ? String(row.knownMinLen) : '无'} 字，单字碎片 ${String(row.offUnknown)}）`).join('；'),
);

/* ───────────────────────── ③ 性能 ───────────────────────── */
const startedAt = Date.now();
for (let index = 0; index < 5; index += 1) sg.segmentWords(TARGET, forms, true);
const perCallMs = (Date.now() - startedAt) / 5;
check(
  `③ 开关开、${String(forms.length)} 条词表、${String([...TARGET].length)} 字句 ⇒ 单次切分 ${perCallMs.toFixed(1)} ms ≤ 50 ms`,
  perCallMs <= 50,
  `5 次均值 ${perCallMs.toFixed(1)} ms（PLAN §4 R1 门 50 ms）；词表 ${String(forms.length)} 条（含单字 ${String(forms.filter((word) => [...word].length === 1).length)} 条）`,
);

/* ───────────────────────── NC ───────────────────────── */
const onlyMulti = forms.filter((word) => [...word].length >= 2);
const ncSpans = sg.segmentWords(TARGET, onlyMulti, true);
const ncUnknown = ncSpans.filter((span) => !span.known);
nc(
  'NC 词表只留 ≥2 字再开关 ⇒ known=false 段数 >0（判据①不是恒真）',
  ncUnknown.length > 0,
  `开关开但词表 ${String(onlyMulti.length)} 条（无单字）⇒ ${String(ncSpans.length)} 段 ${JSON.stringify(texts(ncSpans))}；known=false=${String(ncUnknown.length)} ${JSON.stringify(texts(ncUnknown))}`,
);

/* ───────────────────────── 收口 ───────────────────────── */
const failed = results.filter((row) => !row.ok);
console.log(`H147-SEGMENT 判据=${String(results.length)} 通过=${String(results.length - failed.length)} 红=${String(failed.length)}`);
for (const row of failed) console.log(`**FAIL** ${row.name}`);
console.log(failed.length === 0 ? 'H147-SEGMENT PASS' : 'H147-SEGMENT FAIL');
process.exit(failed.length === 0 ? 0 : 1);
