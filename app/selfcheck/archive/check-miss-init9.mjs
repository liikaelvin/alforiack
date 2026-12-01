#!/usr/bin/env node
/**
 * app/selfcheck/check-miss-init9.mjs —— 未见211·初始化/人格（第九组）机检（单进程；只读）
 *
 * 被测＝源件三件（**直接读源** `.ts`，**不读** `dist`）：`core/init/{init-flow-steps,initial-param-count,init-checklist-layers}.ts`。
 * 去型别用项目自带 `typescript`（`transpileModule`），不手写正则。
 * 另含**引用逐字面**：把源件文件头声明的资产引文与 `初始化清单.md` 原文对照（归一化口径照抄 `check-citations.mjs`），
 * 并对改字引文设一条**必须不命中**的负控制。
 * `--nc` ⇒ 挖空判据后应「静默通过」（证明判据承重，不是真空里 PASS）。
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

const SRC = {
  flow: join(app, 'src/core/init/init-flow-steps.ts'),
  count: join(app, 'src/core/init/initial-param-count.ts'),
  layers: join(app, 'src/core/init/init-checklist-layers.ts'),
};

const fails = [];
const notes = [];
const strip = (s) => String(s).replace(/\s+/gu, '');
const norm = (s) => strip(s).replace(/[\\|｜*_~、]/gu, '').replace(/[“”„‟]/gu, '');
const hole = (src, needle) => src.replace(needle, `${needle} && false`);

const load = async (key, mutate = (code) => code) => {
  let code;
  try {
    code = readFileSync(SRC[key], 'utf8');
  } catch (err) {
    console.error(`[check-miss-init9] 前置不满足:${err.message}`);
    process.exit(2);
  }
  const js = ts.transpileModule(mutate(code), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
  }).outputText;
  return import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}`);
};

const SIX = [
  { name: '感情基础值', count: 6 }, { name: '称呼阈值', count: 3 }, { name: '情绪静息值', count: 10 },
  { name: '依恋机制', count: 4 }, { name: '调制', count: 5 }, { name: '漂移分维', count: 1 },
];

// ── 负控制（挖空判据 ⇒ 该判据应「静默通过」；**每条挖一处独立守卫**）────────────
const NC = [
  { key: 'flow', name: 'nc-七步少一步', mutate: (s) => hole(s, 'steps.length !== INIT_FLOW_STEPS.length'),
    run: (m) => m.assertInitFlowSteps(m.INIT_FLOW_STEPS.slice(0, 6)) },
  { key: 'flow', name: 'nc-步名被换', mutate: (s) => hole(s, 'got.name !== want.name'),
    run: (m) => m.assertInitFlowSteps(m.INIT_FLOW_STEPS.map((x, i) => (i === 0 ? { ...x, name: '一 · 她是谁啊' } : x))) },
  { key: 'flow', name: 'nc-该步输入类型不符', mutate: (s) => hole(s, 'got.kind !== want.kind'),
    run: (m) => m.assertInitFlowSteps(m.INIT_FLOW_STEPS.map((x, i) => (i === 0 ? { ...x, kind: '选项' } : x))) },
  { key: 'count', name: 'nc-框架常数多给一个', mutate: (s) => hole(s, 'ids.length !== FRAMEWORK_CONSTANT_COUNT'),
    run: (m) => m.assertFrameworkConstants(['r', 'β_emo', 'β_aff', '多出来的一个']) },
  { key: 'count', name: 'nc-组名被换成动力学', mutate: (s) => hole(s, 'got.name !== want.name'),
    run: (m) => m.assertInitialParamGroups(SIX.map((g, i) => (i === 5 ? { ...g, name: '动力学' } : g))) },
  { key: 'count', name: 'nc-某组条数被改（和仍 29）', mutate: (s) => hole(s, 'got.count !== want.count'),
    run: (m) => m.assertInitialParamGroups(SIX.map((g, i) => (i === 0 ? { ...g, count: 5 } : i === 1 ? { ...g, count: 4 } : g))) },
  { key: 'layers', name: 'nc-五层少一层', mutate: (s) => hole(s, 'layers.length !== INIT_CHECKLIST_LAYERS.length'),
    run: (m) => m.assertChecklistLayers(m.INIT_CHECKLIST_LAYERS.slice(0, 4)) },
  { key: 'layers', name: 'nc-层内行名被换', mutate: (s) => hole(s, 'got.rows[j] !== row'),
    run: (m) => m.assertChecklistLayers(m.INIT_CHECKLIST_LAYERS.map((l, i) => (i === 2 ? { layer: l.layer, rows: ['四类记忆库初值', ...l.rows.slice(1)] } : l))) },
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
  console.log(`[check-miss-init9 --nc] 挖空后静默数=${silent}（期望 ${NC.length}）`);
  process.exit(silent === NC.length ? 0 : 1);
}

const expectThrow = (label, fn) => {
  try {
    fn();
    fails.push(`${label}:应当真报错,却静默通过`);
  } catch (err) {
    notes.push(`PASS ${label} ⇒ 真报错「${String(err.message).slice(0, 44)}」`);
  }
};

const fl = await load('flow');
notes.push(`A1 步数=${fl.INIT_FLOW_STEPS.length};类型=${fl.INIT_FLOW_INPUT_KINDS.join('／')};步名=${fl.INIT_FLOW_STEPS.map((s) => s.name).join(' → ')}`);
if (fl.INIT_FLOW_STEPS.length !== 7) fails.push('A1:L165–L171 应为七步');
if (fl.INIT_FLOW_INPUT_KINDS.join('／') !== '自由描述／选项／选项 + 种子') fails.push('A1:L161 输入类型应恰三值');
if (fl.assertInitFlowSteps(fl.INIT_FLOW_STEPS) === undefined) fails.push('A1:七步正样本未通过');
expectThrow('A-1 七步少一步', () => fl.assertInitFlowSteps(fl.INIT_FLOW_STEPS.slice(0, 6)));
expectThrow('A-2 七步多出第八步', () => fl.assertInitFlowSteps([...fl.INIT_FLOW_STEPS, { name: '八 · 别的', kind: '选项' }]));
expectThrow('A-3 步名被换字', () => fl.assertInitFlowSteps(fl.INIT_FLOW_STEPS.map((s, i) => (i === 6 ? { ...s, name: '七 · 看结果' } : s))));
expectThrow('A-4 输入类型不在三值内', () => fl.assertInitFlowSteps(fl.INIT_FLOW_STEPS.map((s, i) => (i === 0 ? { ...s, kind: '自由填写' } : s))));
expectThrow('A-5 步序被换（一与二对调）', () => fl.assertInitFlowSteps([fl.INIT_FLOW_STEPS[1], fl.INIT_FLOW_STEPS[0], ...fl.INIT_FLOW_STEPS.slice(2)]));
expectThrow('A-6 步集是数组以外的值', () => fl.assertInitFlowSteps(null));

const ct = await load('count');
notes.push(`B1 32−3=${ct.ARCHIVE_PRODUCT_COUNT}-${ct.FRAMEWORK_CONSTANT_COUNT}=${ct.ARCHIVE_PRODUCT_COUNT - ct.FRAMEWORK_CONSTANT_COUNT};组数=${ct.INITIAL_PARAM_GROUPS.length};和=${ct.INITIAL_PARAM_GROUPS.reduce((a, g) => a + g.count, 0)}`);
if (ct.ASSET_INITIAL_PARAM_COUNT !== 29) fails.push('B1:L299 资产侧 29 不成立');
if (ct.ARCHIVE_PRODUCT_COUNT - ct.FRAMEWORK_CONSTANT_COUNT !== ct.ASSET_INITIAL_PARAM_COUNT) fails.push('B1:L299 32 − 3 与 29 不闭合');
if (ct.INITIAL_PARAM_GROUPS.reduce((a, g) => a + g.count, 0) !== ct.ASSET_INITIAL_PARAM_COUNT) fails.push('B1:L303 六组之和不等于 29');
if (ct.assertInitialParamGroups(SIX) === undefined) fails.push('B1:六组正样本未通过');
if (ct.assertFrameworkConstants(['r', 'β_emo', 'β_aff']) === undefined) fails.push('B1:框架常数正样本未通过');
expectThrow('B-2 组数不是六', () => ct.assertInitialParamGroups(SIX.slice(0, 5)));
expectThrow('B-3 组名换成「动力学」', () => ct.assertInitialParamGroups(SIX.map((g, i) => (i === 5 ? { ...g, name: '动力学' } : g))));
expectThrow('B-4 某组条数被改（6→7）', () => ct.assertInitialParamGroups(SIX.map((g, i) => (i === 0 ? { ...g, count: 7 } : g))));
expectThrow('B-5 框架常数只给两个', () => ct.assertFrameworkConstants(['r', 'β_emo']));
expectThrow('B-6 框架常数名单被换（β_aff→β_aff2）', () => ct.assertFrameworkConstants(['r', 'β_emo', 'β_aff2']));

const ly = await load('layers');
notes.push(`C1 层数=${ly.INIT_CHECKLIST_LAYERS.length};行数=${ly.INIT_CHECKLIST_LAYERS.map((l) => l.rows.length).join('+')};层名=${ly.INIT_CHECKLIST_LAYERS.map((l) => l.layer).join(' → ')}`);
if (ly.INIT_CHECKLIST_LAYERS.map((l) => l.rows.length).join('+') !== '2+5+6+3+2') fails.push('C1:L35–L52 五层行数应为 2/5/6/3/2');
if (ly.assertChecklistLayers(ly.INIT_CHECKLIST_LAYERS) === undefined) fails.push('C1:五层正样本未通过');
expectThrow('C-2 五层少一层', () => ly.assertChecklistLayers(ly.INIT_CHECKLIST_LAYERS.slice(0, 4)));
expectThrow('C-3 层名被换', () => ly.assertChecklistLayers(ly.INIT_CHECKLIST_LAYERS.map((l, i) => (i === 1 ? { ...l, layer: '二 · 世界' } : l))));
expectThrow('C-4 层内行名被换', () => ly.assertChecklistLayers(ly.INIT_CHECKLIST_LAYERS.map((l, i) => (i === 2 ? { layer: l.layer, rows: ['四类记忆库初值', ...l.rows.slice(1)] } : l))));
expectThrow('C-5 层内多出一行', () => ly.assertChecklistLayers(ly.INIT_CHECKLIST_LAYERS.map((l, i) => (i === 0 ? { layer: l.layer, rows: [...l.rows, '别的东西'] } : l))));

// ── Q：引用逐字面（源件文件头声明的资产引文 vs 初始化清单.md 原文）──────────
const lines = readFileSync(join(root, '初始化清单.md'), 'utf8').split(/\r?\n/u);
const CITE = [
  [35, '| **一 · 她** | 29 项基础值 | 档案经编译 | ✅ [角色初始化](角色初始化.md) |'],
  [37, '| **二 · 她的世界** | **世界锚点 `(k₀, h₀, w₀)`** | **种子 + 预设库** | ❌ **无人管** |'],
  [42, '| **三 · 她的记忆** | **四类记忆库的初值** | 用户选 + 档案展开 | ❌ **无人管** |'],
  [48, '| **四 · 缓存落基线** | 感情 / 情绪 / 表达十数维的**当前值** | **= 基线值** |'],
  [51, '| **五 · 第 0 秒** | **她开口说的第一句话** | 产品级交互 | ❌ |'],
  [161, '**所以初始化不是一个界面,是一条流程,而每一步的输入类型不同:**'],
  [165, '| **一 · 她是谁** | **自由描述** | 名字、身份、来历、口癖 |'],
  [171, '| **七 · 看结果并确认** | **选项** | 雷达图 —— **同意 / 重来** |'],
  [173, '> **⚠️ 第七步是唯一的关卡** —— 见 [角色初始化](角色初始化.md) §5.1:'],
  [297, '## 5.5.2 那 29 项是什么(`32 − 3 框架常数`)'],
  [299, '「**初始化产出** = **32 − 3 框架**」·「`INITIAL_PARAM_COUNT` = **29**」'],
  [301, '**被排除的是「动力学」那一组**:`r` / `β_emo` / `β_aff`'],
  [303, '**分组计数**(六组 = 29):感情基础值 **6** + 称呼阈值 **3** + 情绪静息值 **10** + 依恋机制 **4** + 调制 **5** + 漂移分维 **1** = **29** ✓'],
];
for (const [line, quote] of CITE) {
  const got = lines[line - 1];
  if (got === undefined || !norm(got).includes(norm(quote))) fails.push(`Q:初始化清单.md L${line} 未含引文「${quote.slice(0, 24)}」`);
}
notes.push(`Q1 引用逐字面命中 ${CITE.length - fails.filter((f) => f.startsWith('Q:')).length}/${CITE.length}`);
if (norm(lines[302]).includes(norm('漂流分维 **1**'))) fails.push('Q:负控制失效——改字引文竟命中');
else notes.push('PASS Q-nc 改字引文（L303 漂移分维→漂流分维）⇒ 不命中（比对器会红）');

// ── W：写入口仍恰 5 条（只读；本单未新增写入口）────────────────────────────
const api = readFileSync(join(app, 'src/adapters/ui-api.ts'), 'utf8');
const start = api.indexOf('export const WRITE_ACTIONS');
const block = api.slice(start, api.indexOf('];', start));
const writes = [...block.matchAll(/'POST \/[\w/-]+'/gu)].map((x) => x[0]);
notes.push(`W1 写入口= ${writes.length} 条`);
if (writes.length !== 5) fails.push(`W1:写入口应恰 5 条，读到 ${writes.length}`);

if (fails.length > 0) {
  console.error(`[check-miss-init9] failed=${fails.length}`);
  for (const f of fails) console.error(`FAIL ${f}`);
  process.exit(1);
}
console.log(notes.join('\n'));
console.log(`[check-miss-init9] failed=0（断言 ${notes.filter((n) => n.startsWith('PASS')).length} 条负控制真报错）`);
