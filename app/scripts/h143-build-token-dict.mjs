#!/usr/bin/env node
/**
 * app/scripts/h143-build-token-dict.mjs —— 〔H143 → H147〕**历史入口**（薄壳）
 *
 * **唯一生产者已迁至 `app/scripts/h147-build-token-dict.mjs`**（H147·lex：标准库＝jieba dict.txt 词频前 3 万，
 * 带词性；合并词＝H143 语料词快照，与标准词同级）。本件保留原名只为「同一入口重跑」的习惯与既有仪器的
 * 调用点（`h143-token-dict-check.mjs:③` 用 `execFileSync` 跑本件 `--dry` 对数），**不做任何自己的计算**：
 * 转调 h147 的 `buildTokenDictionary()`，参数原样透传（`--dry`／`--dict=`）。
 *
 * 为什么不留两份实现：两份生产者 ⇒ 谁重跑谁就把数据件覆盖回旧 schema（H147 PLAN D2）。
 * 旧的「语料自长」筛法（2/3-gram × freq≥4 × cohesion≥0.045 × 保底并集）**已停用**；
 * 它产出的 1,551 条词形冻结在 `_tmp/h147/corpus-lexicon.json`，由 h147 构建器作为「合并词」读入。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildTokenDictionary } from './h147-build-token-dict.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const OUT = path.join(ROOT, 'app', 'data', 'token-dictionary.json');

const isCli = (() => {
  const entry = process.argv[1];
  if (entry === undefined) return false;
  try {
    return path.resolve(entry) === path.resolve(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
})();

if (isCli) {
  const DRY = process.argv.includes('--dry');
  const argOf = (name, fallback) => {
    const hit = process.argv.find((arg) => arg.startsWith(`--${name}=`));
    return hit === undefined ? fallback : hit.slice(name.length + 3);
  };
  const dictFile = argOf('dict', process.env.H147_JIEBA_DICT
    ?? 'C:/Users/lenovo/AppData/Local/Programs/Python/Python310/lib/site-packages/jieba/dict.txt');
  const { meta, words, merged } = buildTokenDictionary({ dictFile });
  const { counts } = meta;
  console.log('[h143-build] 薄壳：唯一生产者＝app/scripts/h147-build-token-dict.mjs（旧「语料自长」筛法已停用）');
  console.log(`h143-build: standard=${counts.standard} merged=${counts.merged} total=${counts.total}；`
    + `边界词频=${meta.standardSource.cutoffFreq}；pos 标签 ${meta.posTags.length} 个`);
  if (!DRY) {
    fs.writeFileSync(OUT, `${JSON.stringify({ meta, words, merged }, null, 1)}\n`);
    console.log(`h143-build: 写入 ${path.relative(ROOT, OUT).split(path.sep).join('/')}`);
  } else {
    console.log('h143-build: --dry 不落盘');
  }
}
