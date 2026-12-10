#!/usr/bin/env node
/**
 * app/selfcheck/check-miss-init12.mjs —— 未见211·初始化/人格（第十二组）机检（单进程；只读）
 *
 * 被测＝源件三件（**直接读源** `.ts`，**不读** `dist`）：`core/init/{world-anchor-triple,initial-weather-w0,constant-zero-inits}.ts`。
 * 去型别用项目自带 `typescript`（`transpileModule`），不手写正则。
 * 另含**引用逐字面**：把源件声明的资产引文与 `初始化清单.md` 原文对照（归一化口径照抄 `check-citations.mjs`），
 * 并对改字引文设一条**必须不命中**的负控制。
 * `--nc` ⇒ 挖空判据后应「静默通过」（证明判据承重，不是真空里 PASS）。
 * 退出码：0 通过 · 1 有断言不通过 · 2 前置不满足。
 * 只读：不起子进程、不写盘（故总闸 `check-all.mjs` 会收它）。
 */

import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(dirname(fileURLToPath(import.meta.url)));
const app = join(here, '..');
const root = join(app, '..');
const ts = createRequire(import.meta.url)('typescript');

const SRC = {
  anchor: join(app, 'src/core/init/world-anchor-triple.ts'),
  w0: join(app, 'src/core/init/initial-weather-w0.ts'),
  zero: join(app, 'src/core/init/constant-zero-inits.ts'),
};

const fails = [];
const notes = [];
const strip = (s) => String(s).replace(/\s+/gu, '');
const norm = (s) => strip(s).replace(/[\\|｜*_~、]/gu, '').replace(/[“”„‟]/gu, '');
const hole = (src, needle) => {
  if (!src.includes(needle)) throw new Error(`挖空点未命中：${needle}`);
  return src.replace(needle, `${needle} && false`);
};

const load = async (key, mutate = (code) => code) => {
  let code;
  try {
    code = readFileSync(SRC[key], 'utf8');
  } catch (err) {
    console.error(`[check-miss-init12] 前置不满足:${err.message}`);
    process.exit(2);
  }
  const js = ts.transpileModule(mutate(code), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
  }).outputText;
  return import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}`);
};

const assetLines = readFileSync(join(root, '初始化清单.md'), 'utf8').split(/\r?\n/u);
const at = (line) => assetLines[line - 1] ?? '';

// ── 负控制（挖空判据 ⇒ 该判据应「静默通过」；每条挖一处独立守卫）────────────
const NC = [
  { key: 'anchor', name: 'nc-少一个字段仍过', mutate: (s) => hole(s, '!keys.includes(want)'),
    run: (m) => m.assertAnchorShape({ 'k₀': 0, 'h₀': 8 }) },
  { key: 'anchor', name: 'nc-多出第四字段仍过', mutate: (s) => hole(s, "!(ANCHOR_FIELDS as readonly string[]).includes(got)"),
    run: (m) => m.assertAnchorShape({ 'k₀': 0, 'h₀': 8, 'w₀': '晴', 段时长: 6 }) },
  { key: 'anchor', name: 'nc-来源只给一项仍过', mutate: (s) => hole(s, 'sources.length !== ANCHOR_PROVENANCE.length'),
    run: (m) => m.assertAnchorProvenance(['种子', '预设库', '档案']) },
  { key: 'w0', name: 'nc-种子为空仍过', mutate: (s) => hole(s, "source.seed.trim() === ''"),
    run: (m) => m.assertInitialWeatherSource({ seed: '  ', preset: '海洋性' }) },
  { key: 'w0', name: 'nc-预设为空仍过', mutate: (s) => hole(s, "source.preset.trim() === ''"),
    run: (m) => m.assertInitialWeatherSource({ seed: 'abc', preset: '' }) },
  { key: 'w0', name: 'nc-多带第三样输入仍过', mutate: (s) => hole(s, "!['seed', 'preset'].includes(got)"),
    run: (m) => m.assertInitialWeatherSource({ seed: 'abc', preset: '海洋性', 日期: 'x' }) },
  { key: 'zero', name: 'nc-第三格仍过', mutate: (s) => hole(s, '!(ZERO_INIT_FIELDS as readonly string[]).includes(field)'),
    run: (m) => m.assertZeroInit('某个没人写过的格', 0) },
  { key: 'zero', name: 'nc-值是 1 仍过', mutate: (s) => hole(s, 'value !== ZERO_INIT_VALUE'),
    run: (m) => m.assertZeroInit('world_seq 初值', 1) },
];

if (process.argv.includes('--nc')) {
  let silent = 0;
  for (const c of NC) {
    try {
      c.run(await load(c.key, c.mutate));
      notes.push(`${c.name} ⇒ 挖空后**静默通过**（判据承重）`);
      silent += 1;
    } catch (err) {
      notes.push(`${c.name} ⇒ 挖空后仍报错（${String(err.message).slice(0, 34)}）`);
    }
  }
  console.log(notes.join('\n'));
  console.log(`[check-miss-init12 --nc] 挖空后静默数=${silent}（期望 ${NC.length}）`);
  process.exit(silent === NC.length ? 0 : 1);
}

const expectThrow = (label, fn) => {
  try {
    fn();
    fails.push(`${label}:应当真报错,却静默通过`);
  } catch (err) {
    notes.push(`PASS ${label} ⇒ 真报错「${String(err.message).slice(0, 46)}」`);
  }
};

// ── A：§二 表行「世界锚点 (k₀,h₀,w₀)」（L19／L21／L37／L70）──────────────
const an = await load('anchor');
notes.push(`A1 三字段=${an.ANCHOR_FIELDS.join('／')}；读法=${Object.values(an.ANCHOR_FIELD_LABELS).join('／')}；从哪来=${an.ANCHOR_PROVENANCE.join(' + ')}`);
if (an.ANCHOR_FIELDS.length !== 3) fails.push('A1:L19 锚点应恰 3 个字段');
if (an.ANCHOR_FIELDS.join(',') !== 'k₀,h₀,w₀') fails.push('A1:L19／L37 三字段应为 k₀／h₀／w₀');
if (an.ANCHOR_FIELD_LABELS['k₀'] !== '段序号' || an.ANCHOR_FIELD_LABELS['h₀'] !== '起始小时' || an.ANCHOR_FIELD_LABELS['w₀'] !== '天气') {
  fails.push('A1:L19 三字段读法应为 段序号／起始小时／天气');
}
if (an.assertAnchorShape({ 'k₀': 0, 'h₀': 8, 'w₀': '晴' }) === undefined) fails.push('A1:三字段正样本未通过');
if (an.assertAnchorProvenance(['种子', '预设库']) === undefined) fails.push('A1:L37 两项正样本未通过');
if (an.assertAnchorProvenance(['预设库', '种子']) === undefined) fails.push('A1:L37 顺序不应是判据（并列）');
expectThrow('A-2 少一个字段', () => an.assertAnchorShape({ 'k₀': 0, 'h₀': 8 }));
expectThrow('A-3 多出第四字段', () => an.assertAnchorShape({ 'k₀': 0, 'h₀': 8, 'w₀': '晴', 段时长: 6 }));
expectThrow('A-4 字段改名', () => an.assertAnchorShape({ k0: 0, 'h₀': 8, 'w₀': '晴' }));
expectThrow('A-5 来源只给种子（收窄）', () => an.assertAnchorProvenance(['种子']));
expectThrow('A-6 来源掺第三项', () => an.assertAnchorProvenance(['种子', '预设库', '档案']));
expectThrow('A-7 来源不是数组', () => an.assertAnchorProvenance(null));

// ── B：§3.2 初始天气 w₀「由种子与预设推」（L81）────────────────────────────
const w0 = await load('w0');
notes.push(`B1 格名=${w0.INITIAL_WEATHER_LABEL}；规则=${w0.INITIAL_WEATHER_RULE}；两样输入=${w0.INITIAL_WEATHER_INPUTS.join('／')}`);
if (w0.INITIAL_WEATHER_RULE !== '由种子与预设推') fails.push('B1:L81 规则应逐字「由种子与预设推」');
if (w0.INITIAL_WEATHER_INPUTS.join(',') !== '种子,预设') fails.push('B1:L81 输入应恰 种子／预设 两样');
if (w0.assertInitialWeatherSource({ seed: 'abc', preset: '海洋性' }) === undefined) fails.push('B1:两样齐的正样本未通过');
expectThrow('B-2 缺种子', () => w0.assertInitialWeatherSource({ preset: '海洋性' }));
expectThrow('B-3 种子空白', () => w0.assertInitialWeatherSource({ seed: '  ', preset: '海洋性' }));
expectThrow('B-4 缺预设', () => w0.assertInitialWeatherSource({ seed: 'abc' }));
expectThrow('B-5 预设非字符串', () => w0.assertInitialWeatherSource({ seed: 'abc', preset: 7 }));
expectThrow('B-6 多带第三样输入', () => w0.assertInitialWeatherSource({ seed: 'abc', preset: '海洋性', 日期: 'x' }));

// ── C：两格取值写死为 0（L41／L50）────────────────────────────────────────
const zr = await load('zero');
notes.push(`C1 两格=${zr.ZERO_INIT_FIELDS.join('／')}；初值=${zr.ZERO_INIT_VALUE}`);
if (zr.ZERO_INIT_FIELDS.length !== 2) fails.push('C1:L41／L50 本件应只覆盖 2 格');
if (zr.ZERO_INIT_VALUE !== 0) fails.push('C1:L41「常数 0」／L50「0」应读作 0');
if (zr.assertZeroInit('world_seq 初值', 0) !== 0) fails.push('C1:L41 正样本未通过');
if (zr.assertZeroInit('cache_world_cursor 初值', 0) !== 0) fails.push('C1:L50 正样本未通过');
expectThrow('C-2 world_seq 初值被改成 1', () => zr.assertZeroInit('world_seq 初值', 1));
expectThrow('C-3 初值给了字符串 "0"', () => zr.assertZeroInit('cache_world_cursor 初值', '0'));
expectThrow('C-4 拿第三格来套', () => zr.assertZeroInit('cache_attention 初值', 0));

// ── Q：引用逐字面（源件声明的资产引文 vs 初始化清单.md 原文）──────────────
const CITE = [
  [19, '| 持久化 | **只需一行锚点**:`(段序号 k₀, 起始小时 h₀, 天气 w₀)` |'],
  [21, '—— 而 `k₀ / h₀ / w₀` 从哪来,没人管。'],
  [37, '| **二 · 她的世界** | **世界锚点 `(k₀, h₀, w₀)`** | **种子 + 预设库** | ❌ **无人管** |'],
  [41, '| | **`world_seq` 初值** | 常数 0 | ❌ |'],
  [50, '| | `cache_world_cursor` 初值 | 0 | ❌ |'],
  [70, an.ANCHOR_IS_CHAIN_END],
  [76, '| 要写的 | 说明 |'],
  [78, '| **种子** | 用户填,或随机。**同一个种子必须得到同一个世界** |'],
  [79, '| **预设库** | **几个预设**,每个预设给出一套区域 / 景观 / 天气集合 |'],
  [81, '| **初始天气 `w₀`** | 由种子与预设推 |'],
];
let citeMiss = 0;
for (const [line, quote] of CITE) {
  const got = at(line);
  if (got === '' || !norm(got).includes(norm(quote))) {
    fails.push(`Q:初始化清单.md L${line} 未含引文「${String(quote).slice(0, 24)}」`);
    citeMiss += 1;
  }
}
notes.push(`Q1 引用逐字面命中 ${CITE.length - citeMiss}/${CITE.length}`);
if (norm(at(81)).includes(norm('由装备与预设推'))) fails.push('Q:负控制失效——改字引文竟命中');
else notes.push('PASS Q-nc 改字引文（L81 由种子与预设推→由装备与预设推）⇒ 不命中（比对器会红）');

// ── W：写入口仍恰 5 条（只读；本单未新增写入口）────────────────────────────
const api = readFileSync(join(app, 'src/adapters/ui-api.ts'), 'utf8');
const start = api.indexOf('export const WRITE_ACTIONS');
const block = api.slice(start, api.indexOf('];', start));
const writes = [...block.matchAll(/'POST \/[\w/-]+'/gu)].map((x) => x[0]);
notes.push(`W1 写入口= ${writes.length} 条`);
if (writes.length !== 5) fails.push(`W1:写入口应恰 5 条，读到 ${writes.length}`);

if (fails.length > 0) {
  console.error(`[check-miss-init12] failed=${fails.length}`);
  for (const f of fails) console.error(`FAIL ${f}`);
  process.exit(1);
}
console.log(notes.join('\n'));
console.log(`[check-miss-init12] failed=0（断言 ${notes.filter((n) => n.startsWith('PASS')).length} 条负控制真报错）`);
