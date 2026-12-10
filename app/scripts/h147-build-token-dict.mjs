#!/usr/bin/env node
/**
 * app/scripts/h147-build-token-dict.mjs —— 〔H147·dict〕**标准词库**的生成器（唯一生产者）
 *
 * 跑法（cwd＝工作区根；不联网）：
 *   <node> app/scripts/h147-build-token-dict.mjs           # 写 app/data/token-dictionary.json
 *   <node> app/scripts/h147-build-token-dict.mjs --dry     # 只打印读数，不落盘
 *   <node> app/scripts/h147-build-token-dict.mjs --dict=<path>  # 覆盖 jieba dict.txt 落点
 *
 * ## 口径（所有者裁定·词库三层；数值全部来自裁定或 jieba 自带字段，本件不新造）
 * 1. **标准库**：jieba `dict.txt`（349,046 行，字段＝`词 词频 词性`）⇒ 按词频降序、同频按词形码点升序，
 *    取**词频前 30,000** 落 `words: [{ w, freq, pos }]`。元数据逐字写「来源 jieba 0.42.1 dict.txt，MIT；取词频前 3 万」。
 * 2. **合并词**（共现长出来的语料词）：**与标准词同级**，不额外加权。两个来源都是**冻结件**
 *    （不在这里重跑生长，生长只发生在生成件里）：
 *    - `_tmp/h147/corpus-lexicon.json`（H143 `h143-build-token-dict.mjs` 产物 1,551 条的冻结快照，
 *      因为 `h143-build` 本轮改为转调本件，不冻结就再无处可读）；
 *    - 〔H150·mw〕`_tmp/h150/merged-words.json`（`app/scripts/h150-grow-merged.mjs` 从
 *      `_tmp/h130/corpus-B/*.jsonl` 经 `growTokenLexicon({mergeRatio:1})` 长出的冻结件；`freq` 取 `together`）。
 *    `pos` 取 jieba **全库**同词标签；jieba 无此词 ⇒ 不填 `pos`（记入 `meta.mergedNoPos`，**不猜**——
 *    登记 pending `mem.merged_word_pos_source`）。与标准库同形、或与前一来源同形的词**不重复落 `merged`**
 *    （解析器把跨段重复词形判红）。
 * 3. **赋义词**：不在数据件里（`personal.assigned` 由认知层给），本件不造。
 *
 * ## 纪律
 * - 只写 `app/data/token-dictionary.json`（`--dry` 时连它也不写），外加读 `_tmp/h147/corpus-lexicon.json`。
 * - 不手工塞词、不筛词、不改 jieba 的词频/词性；同输入同输出（排序键全定死）。
 * - 不自定阈值：`30000` 是所有者裁定的「前 3 万」；边界词频 138 是排序结果，只报不设。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const OUT = path.join(ROOT, 'app', 'data', 'token-dictionary.json');
const CORPUS = path.join(ROOT, '_tmp', 'h147', 'corpus-lexicon.json');
/** 〔H150·mw〕第二合并词来源（冻结件，由 `app/scripts/h150-grow-merged.mjs` 产出）。 */
const H150_MERGED = path.join(ROOT, '_tmp', 'h150', 'merged-words.json');
const DRY = process.argv.includes('--dry');

const argOf = (name, fallback) => {
  const hit = process.argv.find((arg) => arg.startsWith(`--${name}=`));
  return hit === undefined ? fallback : hit.slice(name.length + 3);
};

/** jieba 词典落点（本机已装；可用 `--dict=` 或环境变量覆盖，缺省见 PLAN-run-mw7mpo2w-o6yw.md F1）。 */
const JIEBA_DICT = argOf(
  'dict',
  process.env.H147_JIEBA_DICT
    ?? 'C:/Users/lenovo/AppData/Local/Programs/Python/Python310/lib/site-packages/jieba/dict.txt',
);

/** 所有者裁定的取数规模（「词频前 3 万」），不是本件自定阈值。 */
const STANDARD_SIZE = 30000;

/** `meta.source` 逐字（所有者裁定：注明「来源 jieba 0.42.1 dict.txt，MIT；取词频前 3 万」）。 */
export const META_SOURCE = '来源 jieba 0.42.1 dict.txt，MIT；取词频前 3 万';

const cmpWord = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

/** 读 jieba dict.txt ⇒ `[{w,freq,pos}]`（保持文件内原始顺序，排序由调用处做）。 */
function readJiebaDict(file) {
  const text = fs.readFileSync(file, 'utf8');
  const rows = [];
  let badShape = 0;
  for (const line of text.split(/\r?\n/)) {
    if (line.trim() === '') continue;
    const parts = line.split(' ');
    const [w, freqText, pos] = parts;
    const freq = Number(freqText);
    if (parts.length !== 3 || w === '' || pos === '' || !Number.isInteger(freq) || freq < 0) {
      badShape += 1;
      continue;
    }
    rows.push({ w, freq, pos });
  }
  return { rows, badShape };
}

/** 语料词快照（H143 产物）；缺件即抛（不静默当作「没有合并词」）。 */
function readCorpusLexicon(file) {
  if (!fs.existsSync(file)) {
    throw new Error(`[h147-build] 缺语料词快照 ${file}（先由 h143 产物冻结：见文件头「口径」第 2 条）`);
  }
  const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (!Array.isArray(raw.words)) throw new Error(`[h147-build] ${file} 缺 words 数组`);
  for (const item of raw.words) {
    if (typeof item?.w !== 'string' || item.w === '') throw new Error(`[h147-build] ${file} 有非法条目 ${JSON.stringify(item)}`);
  }
  return raw.words;
}

/**
 * 〔H150·mw〕合并词生长冻结件（`app/scripts/h150-grow-merged.mjs` 产物）；缺件即抛（不静默当作「没长出来」）。
 * 条目的 `freq` 取 `together`（同现次数），成分/比值只留在冻结件里（数据件 schema 只许 `w/freq/pos/class`）。
 */
function readGrownMerged(file) {
  if (!fs.existsSync(file)) {
    throw new Error(`[h147-build] 缺合并词生长冻结件 ${file}（先跑 app/scripts/h150-grow-merged.mjs）`);
  }
  const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (!Array.isArray(raw.words)) throw new Error(`[h147-build] ${file} 缺 words 数组`);
  for (const item of raw.words) {
    if (typeof item?.form !== 'string' || item.form === '') throw new Error(`[h147-build] ${file} 有非法条目 ${JSON.stringify(item)}`);
    if (!Array.isArray(item.mergedFrom) || item.mergedFrom.length !== 2) {
      throw new Error(`[h147-build] ${file} 的 ${item.form} 缺 mergedFrom 两段：${JSON.stringify(item.mergedFrom)}`);
    }
    if (!Number.isInteger(item.together) || item.together < 0) {
      throw new Error(`[h147-build] ${file} 的 ${item.form} 的 together 非自然数：${JSON.stringify(item.together)}`);
    }
  }
  return raw.words;
}

export function buildTokenDictionary({ dictFile = JIEBA_DICT, corpusFile = CORPUS, grownFile = H150_MERGED } = {}) {
  const { rows, badShape } = readJiebaDict(dictFile);
  const byFreq = [...rows].sort((a, b) => b.freq - a.freq || cmpWord(a.w, b.w));
  const standard = byFreq.slice(0, STANDARD_SIZE).map((r) => ({ w: r.w, freq: r.freq, pos: r.pos }));
  const cutoff = standard.length === 0 ? null : standard[standard.length - 1].freq;
  const nextFreq = byFreq.length > STANDARD_SIZE ? byFreq[STANDARD_SIZE].freq : null;

  const fullPos = new Map(rows.map((r) => [r.w, r.pos]));
  const standardForms = new Set(standard.map((r) => r.w));

  const corpusWords = readCorpusLexicon(corpusFile);
  const merged = [];
  const mergedNoPos = [];
  const mergedInStandard = [];
  const seen = new Set();
  for (const item of corpusWords) {
    if (seen.has(item.w)) continue;
    seen.add(item.w);
    if (standardForms.has(item.w)) {
      mergedInStandard.push(item.w);
      continue;
    }
    const entry = { w: item.w, freq: item.freq };
    const pos = fullPos.get(item.w);
    if (pos !== undefined) entry.pos = pos;
    else mergedNoPos.push(item.w);
    if (typeof item.class === 'string') entry.class = item.class;
    merged.push(entry);
  }
  const corpusMergedCount = merged.length;

  // 〔H150·mw〕第二来源：语料共现长出的合并词（`freq = together`）；同形去重（对 `words` 与既有 `merged` 双查）。
  const grownWords = readGrownMerged(grownFile);
  const h150 = { file: path.relative(ROOT, grownFile).split(path.sep).join('/'), grown: grownWords.length, sameAsStandard: 0, sameAsCorpusMerged: 0, kept: 0 };
  const grownNoPos = [];
  for (const item of grownWords) {
    if (seen.has(item.form)) {
      h150.sameAsCorpusMerged += 1;
      continue;
    }
    if (standardForms.has(item.form)) {
      h150.sameAsStandard += 1;
      continue;
    }
    seen.add(item.form);
    const entry = { w: item.form, freq: item.together };
    const pos = fullPos.get(item.form);
    if (pos !== undefined) entry.pos = pos;
    else grownNoPos.push(item.form);
    merged.push(entry);
    h150.kept += 1;
  }
  for (const form of grownNoPos) mergedNoPos.push(form);
  h150.noPos = grownNoPos.length;
  h150.freqRule = 'freq＝together（同现次数）；成分 mergedFrom/ratio 只在冻结件与报告里（数据件 schema 只许 w/freq/pos/class）';
  merged.sort((a, b) => b.freq - a.freq || cmpWord(a.w, b.w));

  const posTags = [...new Set([...standard, ...merged].filter((e) => e.pos !== undefined).map((e) => e.pos))].sort(cmpWord);

  const meta = {
    source: META_SOURCE,
    builtBy: 'app/scripts/h147-build-token-dict.mjs',
    discipline: '标准库＝jieba dict.txt 词频前 3 万（原样，不筛不补）；合并词＝H143 语料词快照去掉与标准库同形者，与标准词同级；赋义词不在数据件（认知层给）。',
    standardSource: {
      file: path.relative(ROOT, dictFile).split(path.sep).join('/'),
      license: 'MIT（jieba 0.42.1 自带 dict.txt）',
      rows: rows.length,
      badShape,
      order: '词频降序、同频按词形码点升序',
      cutoffFreq: cutoff,
      nextFreq,
    },
    mergedSource: {
      file: '_tmp/h147/corpus-lexicon.json（H143 h143-build-token-dict.mjs 产物 1,551 条的快照）',
      corpusWords: corpusWords.length,
      sameAsStandard: mergedInStandard.length,
      mergedKept: corpusMergedCount,
      posRule: 'jieba 全库同词标签优先；无此词 ⇒ 不填 pos，入 meta.mergedNoPos（pending mem.merged_word_pos_source），不猜',
      mergedNoPos: mergedNoPos.length,
      mergedNoPosSample: mergedNoPos.slice(0, 20),
      h150: { ...h150, corpusRule: '语料 _tmp/h130/corpus-B/*.jsonl → growTokenLexicon({mergeRatio:1})（判据一字未改，无最小次数）' },
    },
    posRule: 'u/d/p/c（助/副/介/连）⇒none；r/nz ⇒assigned；n/an/vn/v ⇒keyframe；其余实词 ⇒low；查不到 ⇒MISS（映射在 app/src/core/salience-wire.ts:tierOfPosTag）',
    posTags,
    counts: {
      standard: standard.length,
      merged: merged.length,
      mergedFromCorpus: corpusMergedCount,
      mergedFromH150: h150.kept,
      total: standard.length + merged.length,
      standardSingleChar: standard.filter((e) => [...e.w].length === 1).length,
      mergedSingleChar: merged.filter((e) => [...e.w].length === 1).length,
    },
  };
  return { meta, words: standard, merged };
}

const isCli = (() => {
  const entry = process.argv[1];
  return entry !== undefined && path.resolve(entry) === path.resolve(fileURLToPath(import.meta.url));
})();

if (isCli) {
  const { meta, words, merged } = buildTokenDictionary();
  const { counts } = meta;
  console.log(`h147-build: jieba 行数=${meta.standardSource.rows}（坏行 ${meta.standardSource.badShape}）；`
    + `边界词频=${meta.standardSource.cutoffFreq}（第 ${STANDARD_SIZE + 1} 名=${meta.standardSource.nextFreq}）`);
  console.log(`h147-build: standard=${counts.standard}（单字 ${counts.standardSingleChar}）`
    + ` merged=${counts.merged}（与标准同形丢弃 ${meta.mergedSource.sameAsStandard}，无词性 ${meta.mergedSource.mergedNoPos}）`
    + ` total=${counts.total}；pos 标签 ${meta.posTags.length} 个`);
  if (!DRY) {
    fs.writeFileSync(OUT, `${JSON.stringify({ meta, words, merged }, null, 1)}\n`);
    console.log(`h147-build: 写入 ${path.relative(ROOT, OUT).split(path.sep).join('/')}`);
  } else {
    console.log('h147-build: --dry 不落盘');
  }
}
