#!/usr/bin/env node
/**
 * app/selfcheck/check-miss-init8.mjs —— 未见211·初始化/人格（第八组）机检（单进程；只读）
 *
 * 被测＝源件三件（**直接读源** `.ts`，**不读** `dist`）：`core/init/{start-time-anchor,initial-memory-marks,first-recall-route}.ts`。
 * 去型别用项目自带 `typescript`（`transpileModule`），不手写正则。
 * 另含**引用逐字面**：把源件文件头声明的资产引文与 `初始化清单.md` 原文对照
 * （归一化口径照抄 `check-citations.mjs`：剥空白＋剥 `\ | ｜ * _ ~ 、 “ ” „ ‟`），并对改字引文设一条**必须不命中**的负控制。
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
  startTime: join(app, 'src/core/init/start-time-anchor.ts'),
  marks: join(app, 'src/core/init/initial-memory-marks.ts'),
  route: join(app, 'src/core/init/first-recall-route.ts'),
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
    console.error(`[check-miss-init8] 前置不满足:${err.message}`);
    process.exit(2);
  }
  const js = ts.transpileModule(mutate(code), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
  }).outputText;
  return import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}`);
};

// ── 负控制（挖空判据 ⇒ 该判据应「静默通过」；**每条挖一处独立守卫**）────────────
const NC = [
  { key: 'startTime', name: 'nc-起时多出第三格', mutate: (s) => hole(s, 'extra.length > 0'),
    run: (m) => m.assertStartTimeInput({ 起始日期: 'a', 时刻: 'b', 第三格: 'c' }) },
  { key: 'startTime', name: 'nc-起时值为空串', mutate: (s) => hole(s, "typeof bag[field] !== 'string' || bag[field].trim() === ''"),
    run: (m) => m.assertStartTimeInput({ 起始日期: '  ', 时刻: 'b' }) },
  { key: 'marks', name: 'nc-初始记忆缺激活值', mutate: (s) => hole(s, "bag['初始激活值'] === undefined"),
    run: (m) => m.assertInitialMemoryMarks({}) },
  { key: 'marks', name: 'nc-初始记忆带情绪指纹', mutate: (s) => hole(s, 'bag[INITIAL_MEMORY_NOT_CARRIES] !== undefined'),
    run: (m) => m.assertInitialMemoryMarks({ 初始激活值: null, 情绪指纹: ['怒'] }) },
  { key: 'route', name: 'nc-指纹挂到初始化上', mutate: (s) => hole(s, 'route !== FIRST_RECALL_ROUTE'),
    run: (m) => m.assertFirstRecallRoute('初始化') },
  { key: 'route', name: 'nc-两步之一被换字', mutate: (s) => hole(s, 'steps[i] !== REREAD_STEPS[i]'),
    run: (m) => m.assertRereadSteps(['刷新激活值', '产生旧情绪'], '走评价通路') },
  { key: 'route', name: 'nc-出口不是评价通路', mutate: (s) => hole(s, 'exit !== REREAD_EXIT'),
    run: (m) => m.assertRereadSteps(['刷新激活值', '产生新情绪'], '走别的路') },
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
  console.log(`[check-miss-init8 --nc] 挖空后静默数=${silent}（期望 ${NC.length}）`);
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

const st = await load('startTime');
notes.push(`P1 格名=${st.START_TIME_INPUT_LABEL};决定=${st.START_TIME_DERIVES.join('／')};两格=${st.START_TIME_FIELDS.join('／')}`);
if (st.START_TIME_INPUT_LABEL !== '起始日期与时刻') fails.push('P1:L80 格名应为「起始日期与时刻」');
if (st.START_TIME_DERIVES.join('／') !== 'k₀／h₀') fails.push('P1:L80「决定 k₀ 与 h₀」应恰两字段');
if (st.assertStartTimeInput({ 起始日期: '2024-01-01', 时刻: '08:00' }) === undefined) fails.push('P1:起时正样本未通过');
expectThrow('P-1 起时缺「时刻」', () => st.assertStartTimeInput({ 起始日期: '2024-01-01' }));
expectThrow('P-2 起时传数组（不是两格对象）', () => st.assertStartTimeInput(['2024-01-01', '08:00']));
expectThrow('P-3 起时「起始日期」为空白', () => st.assertStartTimeInput({ 起始日期: '   ', 时刻: '08:00' }));
expectThrow('P-4 起时多出第三格', () => st.assertStartTimeInput({ 起始日期: 'a', 时刻: 'b', 第三格: 'c' }));
expectThrow('P-5 起时「时刻」不是字符串（如原始时间戳）', () => st.assertStartTimeInput({ 起始日期: 'a', 时刻: 1700000000 }));

const mk = await load('marks');
notes.push(`M1 带=${mk.INITIAL_MEMORY_CARRIES};不带=${mk.INITIAL_MEMORY_NOT_CARRIES}`);
if (mk.INITIAL_MEMORY_NOT_CARRIES !== '情绪指纹') fails.push('M1:L218「初始记忆不带的」应为「情绪指纹」');
if (mk.assertInitialMemoryMarks({ 初始激活值: null }) === undefined) fails.push('M1:初始记忆正样本未通过');
expectThrow('M-1 初始记忆缺激活值槽位', () => mk.assertInitialMemoryMarks({}));
expectThrow('M-2 初始记忆带情绪指纹', () => mk.assertInitialMemoryMarks({ 初始激活值: null, 情绪指纹: ['怒'] }));
expectThrow('M-3 初始记忆传数组', () => mk.assertInitialMemoryMarks([{ 初始激活值: null }]));

const rt = await load('route');
notes.push(`R1 路=${rt.FIRST_RECALL_ROUTE};触发=${rt.FIRST_RECALL_TRIGGER};两步=${rt.REREAD_STEPS.join('＋')}→${rt.REREAD_EXIT}`);
if (rt.FIRST_RECALL_ROUTE !== '重读') fails.push('R1:L222/L223 同一条路应为「重读」');
if (rt.assertFirstRecallRoute('重读') !== '重读') fails.push('R1:路由正样本未通过');
if (rt.assertRereadSteps(['刷新激活值', '产生新情绪'], '走评价通路') !== true) fails.push('R1:步序正样本未通过');
expectThrow('R-1 指纹挂到「初始化」上', () => rt.assertFirstRecallRoute('初始化'));
expectThrow('R-2 路由未给（undefined）', () => rt.assertFirstRecallRoute(undefined));
expectThrow('R-3 两步少一步', () => rt.assertRereadSteps(['刷新激活值'], '走评价通路'));
expectThrow('R-4 出口不是「走评价通路」', () => rt.assertRereadSteps(['刷新激活值', '产生新情绪'], '走别的路'));

// ── Q：引用逐字面（源件文件头声明的资产引文 vs 初始化清单.md 原文）──────────
const lines = readFileSync(join(root, '初始化清单.md'), 'utf8').split(/\r?\n/u);
const CITE = [
  [70, '用户填种子（或随机） ──▶ 预设库 ──▶ 世界配置 ──▶ 锚点 (k₀, h₀, w₀)'],
  [80, '| **起始日期与时刻** | 决定 `k₀` 与 `h₀` |'],
  [213, '### 裁决:**C —— 第一次被想起时才算**'],
  [217, '| **初始记忆带的** | **一个统一的初始激活值**'],
  [218, '| **初始记忆不带的** | **情绪指纹** |'],
  [219, '| **情绪指纹何时产生** | **她第一次真正想起它的那一刻** |'],
  [222, '**它和库里已有的一个机制是同一个动作**'],
  [223, '刷新激活值 + 产生新情绪 → 走评价通路'],
];
for (const [line, quote] of CITE) {
  const got = lines[line - 1];
  if (got === undefined || !norm(got).includes(norm(quote))) fails.push(`Q:初始化清单.md L${line} 未含引文「${quote.slice(0, 24)}」`);
}
notes.push(`Q1 引用逐字面命中 ${CITE.length - fails.filter((f) => f.startsWith('Q:')).length}/${CITE.length}`);
if (norm(lines[217]).includes(norm('| **初始记忆带的** | **情绪指纹** |'))) fails.push('Q:负控制失效——改字引文竟命中');
else notes.push('PASS Q-nc 改字引文（L217 带激活值→带情绪指纹）⇒ 不命中（比对器会红）');

// ── W：写入口仍恰 5 条（只读；本单未新增写入口）────────────────────────────
const api = readFileSync(join(app, 'src/adapters/ui-api.ts'), 'utf8');
const start = api.indexOf('export const WRITE_ACTIONS');
const block = api.slice(start, api.indexOf('];', start));
const writes = [...block.matchAll(/'POST \/[\w/-]+'/gu)].map((x) => x[0]);
notes.push(`W1 写入口= ${writes.length} 条`);
if (writes.length !== 5) fails.push(`W1:写入口应恰 5 条，读到 ${writes.length}`);

if (fails.length > 0) {
  console.error(`[check-miss-init8] failed=${fails.length}`);
  for (const f of fails) console.error(`FAIL ${f}`);
  process.exit(1);
}
console.log(notes.join('\n'));
console.log(`[check-miss-init8] failed=0（断言 ${notes.filter((n) => n.startsWith('PASS')).length} 条负控制真报错）`);
