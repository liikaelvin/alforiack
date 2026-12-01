#!/usr/bin/env node
/**
 * app/scripts/h150-grow-merged.mjs —— 〔H150·mw〕**合并词生成件**：语料 → 既有共现判据 → 冻结件
 *
 * 跑法（cwd＝工作区根；先 `tsc -p app/tsconfig.build.json` 出 `app/dist`）：
 *   <node> app/scripts/h150-grow-merged.mjs            # 写 _tmp/h150/merged-words.json
 *   <node> app/scripts/h150-grow-merged.mjs --dry      # 只打印读数
 *
 * ## 口径（一字不改既有判据；本件不新增判据、不设阈值）
 * - 语料：`_tmp/h130/corpus-B/*.jsonl`（按文件名升序；每行取 `text`）。
 * - 取词：`core/subconscious/sense-group.ts:segmentWords`（唯一取词口）＋
 *   `core/memory/token-lexicon.ts:tokenFormsOf`（只留 `known=true`）。
 *   切分词表＝`dictionaryForms(标准库＋合并词)` ∪ `SENSE_GROUP_WORDS.builtinWords`（读者与
 *   `app/scripts/h100-token-check.mjs:97-105` 同一构造；只为让取词结果全在词表内，不参与判据）。
 * - 判据：`growTokenLexicon({ mergeRatio: 1 })`——「共现比≈1」的唯一量化口径给出处（`token-lexicon.ts:279-318`；
 *   产品无默认值，本件填 `1` 即「≈1」）。**不迭代到不动点、不加最小次数**（规格未载）。
 * - 冻结件字段＝`TokenMergeRecord` 原值（`form/mergedFrom/ratio/together/fromCount`）＋`freq`（＝`together`，
 *   供数据件同名字段用）；排序键定死：`ratio↓, together↓, form↑`（与 `tallyCooccurrence` 同序，可复现）。
 *
 * ## 纪律
 * - 只写 `_tmp/h150/merged-words.json`（`--dry` 时连它也不写）；不写 `app/data/**`（那是生成器的事）。
 * - 不手改词形、不筛词、不补 `pos`；缺 `app/dist` ⇒ 抛（不静默空跑）。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const APP = path.join(ROOT, 'app');
const DIST = path.join(APP, 'dist');
const CORPUS_DIR = path.join(ROOT, '_tmp', 'h130', 'corpus-B');
const OUT_DIR = path.join(ROOT, '_tmp', 'h150');
const OUT = path.join(OUT_DIR, 'merged-words.json');
const DRY = process.argv.includes('--dry');

/** 「共现比≈1」的量化口径：判据件无默认值，本件填 1（＝总是一起出现）。 */
const MERGE_RATIO = 1;

const cmpWord = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

for (const file of ['core/memory/token-lexicon.js', 'core/subconscious/sense-group.js', 'core/subconscious/token-dictionary.js']) {
  if (!fs.existsSync(path.join(DIST, file))) {
    console.error(`缺产物 app/dist/${file}\n先跑：<node> app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json`);
    process.exit(1);
  }
}
const lex = await import(pathToFileURL(path.join(DIST, 'core', 'memory', 'token-lexicon.js')).href);
const sense = await import(pathToFileURL(path.join(DIST, 'core', 'subconscious', 'sense-group.js')).href);
const td = await import(pathToFileURL(path.join(DIST, 'core', 'subconscious', 'token-dictionary.js')).href);

/* ── 语料 ─────────────────────────────────────────────────────────────── */
if (!fs.existsSync(CORPUS_DIR)) throw new Error(`[h150-grow] 缺语料目录 ${CORPUS_DIR}`);
const files = fs.readdirSync(CORPUS_DIR).filter((name) => name.endsWith('.jsonl')).sort(cmpWord);
if (files.length === 0) throw new Error(`[h150-grow] ${CORPUS_DIR} 里没有 .jsonl`);
const texts = [];
for (const name of files) {
  for (const line of fs.readFileSync(path.join(CORPUS_DIR, name), 'utf8').split(/\r?\n/)) {
    if (line.trim() === '') continue;
    const row = JSON.parse(line);
    if (typeof row.text !== 'string' || row.text === '') throw new Error(`[h150-grow] ${name} 有缺 text 的行`);
    texts.push(row.text);
  }
}

/* ── 切分词表（读者与 h100-token-check:97-105 同一构造） ───────────────── */
const raw = JSON.parse(fs.readFileSync(path.join(APP, 'data', 'token-dictionary.json'), 'utf8'));
const dictionary = td.parseTokenDictionary(raw);
const forms = [...td.dictionaryForms(dictionary), ...sense.SENSE_GROUP_WORDS.builtinWords];
const lexicon = lex.makeTokenLexicon(forms);
const ledgerForms = lex.lexiconForms(lexicon);

/* ── 取词序列 ＋ 生长（判据原样） ─────────────────────────────────────── */
const sequences = texts.map((text) => lex.tokenFormsOf(sense.segmentWords(text, ledgerForms)));
const grown = lex.growTokenLexicon({ lexicon, sequences, mergeRatio: MERGE_RATIO });

const merged = [...grown.merged]
  .map((row) => ({
    form: row.form,
    mergedFrom: [...row.mergedFrom],
    ratio: row.ratio,
    together: row.together,
    fromCount: row.fromCount,
    freq: row.together,
  }))
  .sort((a, b) => b.ratio - a.ratio
    || b.together - a.together
    || cmpWord(a.form, b.form));

const byTogether = merged.filter((row) => row.together >= 2).length;
const charCounts = {};
for (const row of merged) {
  const size = String([...row.form].length);
  charCounts[size] = (charCounts[size] ?? 0) + 1;
}

if (!DRY) {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(OUT, `${JSON.stringify({
    source: 'app/scripts/h150-grow-merged.mjs（growTokenLexicon mergeRatio=1，语料 _tmp/h130/corpus-B/*.jsonl）',
    mergeRatio: MERGE_RATIO,
    corpus: { dir: '_tmp/h130/corpus-B', files: files.length, lines: texts.length },
    sequenceRule: 'segmentWords(唯一取词口) → tokenFormsOf；切分词表＝dictionaryForms ∪ SENSE_GROUP_WORDS.builtinWords',
    order: 'ratio↓, together↓, form↑',
    counts: { grown: merged.length, togetherAtLeast2: byTogether, charCounts },
    words: merged,
  }, null, 1)}\n`);
}

console.log(`h150-grow: 语料 ${files.length} 件 ${texts.length} 行；切分词表 ${forms.length} 条（去重后 ${lexicon.entries.length}）`);
console.log(`h150-grow: mergeRatio=${MERGE_RATIO} ⇒ 合并词 ${merged.length} 条；together≥2＝${byTogether}；词长分布 ${JSON.stringify(charCounts)}`);
console.log(`h150-grow: 样例（前 10）${JSON.stringify(merged.slice(0, 10).map((row) => `${row.mergedFrom.join('+')}→${row.form}(比 ${row.ratio.toFixed(2)}, 同现 ${row.together})`))}`);
console.log(DRY ? 'h150-grow: --dry 不落盘' : `h150-grow: 写入 ${path.relative(ROOT, OUT).split(path.sep).join('/')}`);
