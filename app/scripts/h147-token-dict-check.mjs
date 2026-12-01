#!/usr/bin/env node
/**
 * app/scripts/h147-token-dict-check.mjs —— 〔H147·lex〕**标准库（jieba 前 3 万，带词性）**的仪器
 *
 * 跑法（cwd＝工作区根；先 `tsc -p app/tsconfig.build.json` 出 `app/dist`）：
 *   <node> app/scripts/h147-token-dict-check.mjs
 * 末行 `H147-TOKEN-DICT PASS` / `FAIL`；任一红 ⇒ exit 1。只读 `app/data/**`、`app/dist/**`、`app/scripts/**`。
 *
 * ## 判据（规模／词性／层结构；每条读数都打出来）
 * - **① 标准库规模**：`words.length === 30000`（所有者裁定「词频前 3 万」）且 `meta.counts` 三数与实表一致，
 *   且 `meta.source` 逐字＝`来源 jieba 0.42.1 dict.txt，MIT；取词频前 3 万`；`posTags` 55 个。
 * - **② 词性在位**：`我=r`／`会=v`／`的=uj`／`都=d`／`在=p`／`等=u`／`朋友=n`（逐条来自 jieba 原字段，本件不猜）。
 * - **③ 合并词与标准词同级**：`merged` 段非空、`开完` 在 `merged` 且 `pos=v`、且 `merged` 与 `words` **无同形**
 *   （同形即解析器抛）；`merged` 内无 `pos` 的条数如实打印（pending `mem.merged_word_pos_source`）。
 * - **NC1**：把 `merged` 删掉再解析 ⇒ `开完` 不再在词表里（证明层 2 不是装饰，PLAN F7）。
 * - **NC2**：把 `words` 截到 1 万但 `counts` 不动 ⇒ 解析器**抛**（证明「规模断言」不是恒真）。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const APP = path.join(ROOT, 'app');
const DIST = path.join(APP, 'dist');
const DATA = path.join(APP, 'data', 'token-dictionary.json');

const results = [];
const check = (name, ok, reading) => {
  results.push({ name, ok: Boolean(ok), reading });
  console.log(`${ok ? 'PASS' : '**FAIL**'} ${name} —— ${reading}`);
};
const nc = (name, ok, reading) => {
  results.push({ name, ok: Boolean(ok), reading });
  console.log(`${ok ? 'PASS' : '**FAIL**'} ${name}（负控制）—— ${reading}`);
};

for (const file of ['core/subconscious/token-dictionary.js']) {
  if (!fs.existsSync(path.join(DIST, file))) {
    console.error(`缺产物 app/dist/${file}\n先跑：<node> app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json`);
    process.exit(1);
  }
}
const td = await import(pathToFileURL(path.join(DIST, 'core/subconscious/token-dictionary.js')).href);

const raw = JSON.parse(fs.readFileSync(DATA, 'utf8'));
const dictionary = td.parseTokenDictionary(raw);
const counts = dictionary.meta.counts;
const STANDARD_SIZE = 30000;

/* ───────────────────────── ① 规模 ───────────────────────── */
check(
  '① 标准库 30000 条（词频前 3 万）＋counts 三数一致＋meta.source 逐字＋55 个词性标签',
  dictionary.words.length === STANDARD_SIZE
    && counts.standard === dictionary.words.length
    && counts.merged === dictionary.merged.length
    && counts.total === dictionary.words.length + dictionary.merged.length
    && dictionary.meta.source === td.TOKEN_DICTIONARY_SOURCE
    && dictionary.meta.posTags.length === 55,
  `words=${String(dictionary.words.length)} merged=${String(dictionary.merged.length)} total=${String(counts.total)}`
    + `（三数一致=${String(counts.standard === dictionary.words.length && counts.merged === dictionary.merged.length && counts.total === dictionary.words.length + dictionary.merged.length)}）`
    + `；meta.source=${JSON.stringify(dictionary.meta.source)}`
    + `；posTags=${String(dictionary.meta.posTags.length)} 个`
    + `；边界词频=${String(dictionary.meta.standardSource?.cutoffFreq)}`
    + `；单字=${String(counts.standardSingleChar)}`,
);

/* ───────────────────────── ② 词性在位 ───────────────────────── */
const PROBES = { 我: 'r', 会: 'v', 的: 'uj', 都: 'd', 在: 'p', 等: 'u', 朋友: 'n', 时候: 'n', 开完: 'v' };
const posOf = new Map();
for (const entry of dictionary.words) posOf.set(entry.w, entry.pos);
for (const entry of dictionary.merged) if (entry.pos !== undefined) posOf.set(entry.w, entry.pos);
const probeRows = Object.entries(PROBES).map(([word, want]) => ({ word, want, got: posOf.get(word) ?? 'MISS' }));
const probeBad = probeRows.filter((row) => row.got !== row.want);
check(
  '② 探针词性逐条对上 jieba 原字段',
  probeBad.length === 0,
  probeRows.map((row) => `${row.word}=${row.got}${row.got === row.want ? '' : `（期望 ${row.want}）`}`).join('／'),
);

/* ───────────────────────── ③ 层结构 ───────────────────────── */
const mergedForms = new Set(dictionary.merged.map((entry) => entry.w));
const standardForms = new Set(dictionary.words.map((entry) => entry.w));
const overlap = [...mergedForms].filter((form) => standardForms.has(form));
const kaiwan = dictionary.merged.find((entry) => entry.w === '开完');
const noPos = dictionary.merged.filter((entry) => entry.pos === undefined);
check(
  '③ 合并词与标准词同级：merged 非空、开完 在 merged 且 pos=v、两段无同形',
  dictionary.merged.length > 0 && kaiwan?.pos === 'v' && overlap.length === 0,
  `merged=${String(dictionary.merged.length)} 条；开完=${JSON.stringify(kaiwan)}；两段同形=${String(overlap.length)}`
    + `；merged 无词性=${String(noPos.length)} 条（pending mem.merged_word_pos_source，不猜）`,
);

/* ───────────────────────── NC1／NC2 ───────────────────────── */
const withoutMerged = td.parseTokenDictionary({ ...raw, meta: { ...raw.meta, counts: { ...raw.meta.counts, merged: 0, total: raw.words.length } }, merged: [] });
const formsWithoutMerged = new Set(td.dictionaryForms(withoutMerged));
nc(
  'NC1 去掉 merged 段 ⇒ 开完 不再是词（层 2 不是装饰）',
  !formsWithoutMerged.has('开完') && td.dictionaryForms(dictionary).includes('开完'),
  `去 merged 后词表 ${String(formsWithoutMerged.size)} 条，含 开完=${String(formsWithoutMerged.has('开完'))}；`
    + `完整词表 ${String(td.dictionaryForms(dictionary).length)} 条，含 开完=${String(td.dictionaryForms(dictionary).includes('开完'))}`,
);

let nc2Threw = null;
try {
  td.parseTokenDictionary({ ...raw, words: raw.words.slice(0, 10000) });
} catch (error) {
  nc2Threw = String(error.message);
}
nc(
  'NC2 截到 1 万但 counts 不动 ⇒ 解析器抛（规模断言不是恒真）',
  nc2Threw !== null && nc2Threw.includes('counts.standard'),
  `抛了＝${JSON.stringify(nc2Threw)}`,
);

/* ───────────────────────── 收口 ───────────────────────── */
const failed = results.filter((row) => !row.ok);
console.log(`H147-TOKEN-DICT 判据=${String(results.length)} 通过=${String(results.length - failed.length)} 红=${String(failed.length)}`);
for (const row of failed) console.log(`**FAIL** ${row.name}`);
console.log(failed.length === 0 ? 'H147-TOKEN-DICT PASS' : 'H147-TOKEN-DICT FAIL');
process.exit(failed.length === 0 ? 0 : 1);
