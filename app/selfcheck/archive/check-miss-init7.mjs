#!/usr/bin/env node
/**
 * app/selfcheck/check-miss-init7.mjs —— 未见211·初始化/人格（第七组）机检（单进程；只读）
 *
 * 被测＝源件一件（**直接读源** `.ts`，**不读** `dist`；按全批约束，新增源件的 dist 由收尾重建单统一重建）：
 * `core/init/world-preset-products.ts`。去型别用项目自带 `typescript`（`transpileModule`），不手写正则。
 * 另含**引用逐字面**：把源件文件头声明的资产引文与 `初始化清单.md` 原文对照
 * （归一化口径照抄 `check-citations.mjs`：剥空白＋剥 `\ | ｜ * _ ~ 、 “ ” „ ‟`），
 * 并对"错引文"设一条**必须不命中**的负控制。`--nc` ⇒ 挖空判据后应「静默通过」（证明判据承重）。
 * 退出码：0 通过 · 1 有断言不通过 · 2 前置不满足。
 */

import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(dirname(fileURLToPath(import.meta.url)));
const app = join(here, '..');
const root = join(app, '..');
const ts = createRequire(import.meta.url)('typescript');

const SRC = join(app, 'src/core/init/world-preset-products.ts');

const fails = [];
const notes = [];

const load = async (mutate = (code) => code) => {
  let code;
  try {
    code = readFileSync(SRC, 'utf8');
  } catch (err) {
    console.error(`[check-miss-init7] 前置不满足:${err.message}`);
    process.exit(2);
  }
  const js = ts.transpileModule(mutate(code), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
  }).outputText;
  return import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}`);
};

const strip = (s) => String(s).replace(/\s+/gu, '');
const norm = (s) => strip(s).replace(/[\\|｜*_~、]/gu, '').replace(/[“”„‟]/gu, '');
const hole = (src, needle) => src.replace(needle, `${needle} && false`);

const OK = {
  区域配置: { 住所: { name: '灯塔', has: '一张床、一台收音机' }, 过渡空间: { name: '石阶', has: '通向岸边' } },
  景观配置: ['礁石', '潮线'],
  天气集合: ['晴', '雨'],
};
const REGION_KEYS = ['住所', '过渡空间'];

// ── 负控制（挖空判据 ⇒ 该判据应「静默通过」；**每条挖的是一处独立守卫**）──────
const NC = [
  {
    name: 'nc-区域缺件',
    mutate: (s) => hole(s, 'item === undefined'),
    // 缺的件由代理「取到」⇒ 挖空后整条判据失去承重（否则会与后面的形状判据叠在一起，读不出因果）
    run: (m) => m.assertRegionConfig(new Proxy({ 住所: { name: 'a', has: 'b' } }, { get: (t, k) => (k === '过渡空间' ? { name: 'c', has: 'd' } : t[k]) })),
  },
  {
    name: 'nc-区域整体不是对象',
    mutate: (s) => hole(s, 'Array.isArray(region)'),
    // 代理冒充「两件齐」的对象 ⇒ 挖空类型判据后，后面的存在性判据不再顶替它报错
    run: (m) =>
      m.assertRegionConfig(
        new Proxy(OK.区域配置, { ownKeys: () => REGION_KEYS, get: (t, k) => (k === '住所' || k === '过渡空间' ? t[k] : undefined) }),
      ),
  },
  {
    name: 'nc-区域多件',
    mutate: (s) => hole(s, 'extra.length > 0'),
    run: (m) => m.assertRegionConfig({ ...OK.区域配置, 第三件: { name: 'a', has: 'b' } }),
  },
  {
    name: 'nc-区域内容为空',
    mutate: (s) => hole(s, "!text(item.name) || !text(item.has)"),
    run: (m) => m.assertRegionConfig({ 住所: { name: 'a', has: '  ' }, 过渡空间: { name: 'b', has: 'c' } }),
  },
  {
    name: 'nc-预设产物缺件',
    mutate: (s) => hole(s, 'bag[name] === undefined'),
    run: (m) =>
      m.assertPresetProducts(
        new Proxy({ 区域配置: OK.区域配置, 景观配置: OK.景观配置 }, { get: (t, k) => (k === '天气集合' ? ['晴'] : t[k]) }),
      ),
  },
  {
    name: 'nc-天气集合为空',
    mutate: (s) => hole(s, 'list.length === 0'),
    run: (m) => m.assertPresetProducts({ ...OK, 天气集合: [] }),
  },
];

if (process.argv.includes('--nc')) {
  let silent = 0;
  for (const c of NC) {
    try {
      c.run(await load(c.mutate));
      notes.push(`${c.name} ⇒ 挖空后**静默通过**（判据承重）`);
      silent += 1;
    } catch (err) {
      notes.push(`${c.name} ⇒ 挖空后仍报错（${String(err.message).slice(0, 36)}）`);
    }
  }
  console.log(notes.join('\n'));
  console.log(`[check-miss-init7 --nc] 挖空后静默数=${silent}（期望 ${NC.length}）`);
  process.exit(silent === NC.length ? 0 : 1);
}

const m = await load();

const expectThrow = (label, fn) => {
  try {
    fn();
    fails.push(`${label}:应当真报错,却静默通过`);
  } catch (err) {
    notes.push(`PASS ${label} ⇒ 真报错「${String(err.message).slice(0, 46)}」`);
  }
};

// ── P：一个预设给出的「一套」产物（L79 三件）／区域两件（L82）──────────────
notes.push(`P1 三件=${m.PRESET_PRODUCTS.join('／')};区域两件=${m.REGION_CONFIG_PARTS.join('／')}`);
if (m.PRESET_PRODUCTS.length !== 3) fails.push('P1:L79「一套区域 / 景观 / 天气集合」应为三件');
if (m.REGION_CONFIG_PARTS.length !== 2) fails.push('P1:L82「一个住所 + 一个过渡空间」应为两件');
if (m.assertRegionConfig(OK.区域配置) !== OK.区域配置) fails.push('P1:区域正样本未通过');
if (m.assertPresetProducts(OK) !== OK) fails.push('P1:预设正样本未通过');
expectThrow('P-2 区域缺过渡空间', () => m.assertRegionConfig({ 住所: OK.区域配置.住所 }));
expectThrow('P-2b 区域多出第三件', () => m.assertRegionConfig({ ...OK.区域配置, 家具: { name: 'a', has: 'b' } }));
expectThrow('P-2c 区域「有什么」为空', () =>
  m.assertRegionConfig({ 住所: { name: 'a', has: '' }, 过渡空间: OK.区域配置.过渡空间 }));
expectThrow('P-2d 区域传数组（不是两格对象）', () => m.assertRegionConfig([OK.区域配置.住所, OK.区域配置.过渡空间]));
expectThrow('P-3 预设产物缺「天气集合」', () =>
  m.assertPresetProducts({ 区域配置: OK.区域配置, 景观配置: OK.景观配置 }));
expectThrow('P-3b 景观配置为空', () => m.assertPresetProducts({ ...OK, 景观配置: [] }));
expectThrow('P-3c 天气集合为空', () => m.assertPresetProducts({ ...OK, 天气集合: [] }));
expectThrow('P-3d 景观配置传字符串（不是集合）', () => m.assertPresetProducts({ ...OK, 景观配置: '礁石' }));

// ── Q：引用逐字面（源件文件头声明的资产引文 vs 初始化清单.md 原文）──────────
const lines = readFileSync(join(root, '初始化清单.md'), 'utf8').split(/\r?\n/u);
const CITE = [
  [70, '用户填种子（或随机） ──▶ 预设库 ──▶ 世界配置 ──▶ 锚点 (k₀, h₀, w₀)'],
  [72, '        │                    └── 几个预设：海洋性 / 内陆 / 高纬 / …（我们来写）'],
  [79, '| **预设库** | **几个预设**,每个预设给出一套区域 / 景观 / 天气集合 |'],
  [82, '| **区域配置** | 一个**住所** + 一个**过渡空间** —— 各自叫什么、有什么 |'],
  [83, '| **景观配置** | 住所之外有什么 |'],
  [84, '| **天气集合** | 她的世界有哪几种天气 |'],
  [87, '> 而它们的**归位处**就是这里:**它们是档案/预设的产物,不是理论的一部分。**'],
];
for (const [line, quote] of CITE) {
  const got = lines[line - 1];
  if (got === undefined || !norm(got).includes(norm(quote))) {
    fails.push(`Q:初始化清单.md L${line} 未含引文「${quote.slice(0, 24)}」`);
  }
}
notes.push(`Q1 引用逐字面命中 ${CITE.length - fails.filter((f) => f.startsWith('Q:')).length}/${CITE.length}`);
// 负控制（对引用比对器本身）：改一个字的引文必须**不**命中
if (norm(lines[78]).includes(norm('每个预设给出一份区域 / 景观 / 天气集合'))) {
  fails.push('Q:负控制失效——改字引文竟命中');
} else notes.push('PASS Q-nc 改字引文（一套→一份）⇒ 不命中（比对器会红）');

if (fails.length > 0) {
  console.error(`[check-miss-init7] failed=${fails.length}`);
  for (const f of fails) console.error(`FAIL ${f}`);
  process.exit(1);
}
console.log(notes.join('\n'));
console.log(`[check-miss-init7] failed=0（断言 ${notes.filter((n) => n.startsWith('PASS')).length} 条负控制真报错）`);
