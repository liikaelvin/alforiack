#!/usr/bin/env node
/**
 * app/selfcheck/check-miss-init11.mjs —— 未见211·初始化/人格（第十一组）机检（单进程；只读）
 *
 * 被测＝源件三件（**直接读源** `.ts`，**不读** `dist`）：`core/init/{world-preset-spec-items,day-zero-second,first-recall-triggers}.ts`。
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
  spec: join(app, 'src/core/init/world-preset-spec-items.ts'),
  zero: join(app, 'src/core/init/day-zero-second.ts'),
  trig: join(app, 'src/core/init/first-recall-triggers.ts'),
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
    console.error(`[check-miss-init11] 前置不满足:${err.message}`);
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
  { key: 'spec', name: 'nc-内容被改写仍过（字段）', mutate: (s) => hole(s, 'got.content !== want.content'),
    run: (m) => m.assertPresetSpecItems(m.WORLD_PRESET_SPEC_ITEMS.map((x, i) => (i === 0 ? { ...x, content: '随便什么' } : x))) },
  { key: 'spec', name: 'nc-多一项仍过', mutate: (s) => hole(s, 'items.length !== WORLD_PRESET_SPEC_ITEMS.length'),
    run: (m) => m.assertPresetSpecItems([...m.WORLD_PRESET_SPEC_ITEMS, { item: '多出来的', content: 'x' }]) },
  { key: 'zero', name: 'nc-两个时刻仍过', mutate: (s) => hole(s, 'baselineAt !== firstDayAt'),
    run: (m) => m.assertSameSecond('第0秒', '第二天零点') },
  { key: 'zero', name: 'nc-说明被改写仍过（第一天起算）', mutate: (s) => hole(s, 'got.note !== want.note'),
    run: (m) => m.assertDayZeroOpenItems(m.DAY_ZERO_OPEN_ITEMS.map((x, i) => (i === 1 ? { ...x, note: '零点起算' } : x))) },
  { key: 'trig', name: 'nc-三条仍过', mutate: (s) => hole(s, 'triggers.length !== FIRST_RECALL_TRIGGERS.length'),
    run: (m) => m.assertRecallTriggers([...m.FIRST_RECALL_TRIGGERS, { mark: '①', path: '用户问到了 → 走检索' }]) },
  { key: 'trig', name: 'nc-来历被当成创伤仍过', mutate: (s) => hole(s, 'statement !== ORIGIN_AS_RECALLED_FACT'),
    run: (m) => m.assertOriginNotTrauma('她的来历是一个创伤') },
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
  console.log(`[check-miss-init11 --nc] 挖空后静默数=${silent}（期望 ${NC.length}）`);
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

// ── A：§5.3 世界预设库「规格要回答的五项」（L243–L257）──────────────────────
const sp = await load('spec');
notes.push(`A1 规格项=${sp.WORLD_PRESET_SPEC_ITEMS.length}；项名=${sp.WORLD_PRESET_SPEC_ITEMS.map((x) => x.item).join('／')}；规则=${sp.WORLD_PRESET_SPEC_RULE}`);
if (sp.WORLD_PRESET_SPEC_ITEMS.length !== 5) fails.push('A1:L251–L255 应恰 5 项');
if (sp.WORLD_PRESET_SPEC_RULE !== '先写规格,不写库') fails.push('A1:L245 应逐字「先写规格,不写库」');
if (sp.assertPresetSpecItems(sp.WORLD_PRESET_SPEC_ITEMS) === undefined) fails.push('A1:五项正样本未通过');
for (const [i, want] of ['字段', '怎么被种子选中', '区域表的形状', '景观表的形状', '天气集合的形状'].entries()) {
  if (sp.WORLD_PRESET_SPEC_ITEMS[i].item !== want) fails.push(`A1:L${251 + i} 第 ${i + 1} 项应为「${want}」`);
}
expectThrow('A-2 只有四项', () => sp.assertPresetSpecItems(sp.WORLD_PRESET_SPEC_ITEMS.slice(0, 4)));
expectThrow('A-3 内容被改写', () => sp.assertPresetSpecItems(sp.WORLD_PRESET_SPEC_ITEMS.map((x, i) => (i === 0 ? { ...x, content: '随便什么' } : x))));
expectThrow('A-4 相邻两项对调', () => sp.assertPresetSpecItems([sp.WORLD_PRESET_SPEC_ITEMS[1], sp.WORLD_PRESET_SPEC_ITEMS[0], ...sp.WORLD_PRESET_SPEC_ITEMS.slice(2)]));
expectThrow('A-5 入参不是数组', () => sp.assertPresetSpecItems(null));

// ── B：§3.5 第 0 秒：同一时刻 ＋ 两个待定项（L143–L153）─────────────────────
const zr = await load('zero');
notes.push(`B1 同一时刻引文=${zr.ZERO_SECOND_IDENTITY.slice(0, 18)}…；待定项=${zr.DAY_ZERO_OPEN_ITEMS.map((x) => x.item).join('／')}`);
if (zr.DAY_ZERO_OPEN_ITEMS.length !== 2) fails.push('B1:L152／L153 本件应登记 2 项');
if (zr.DAY_ZERO_OPEN_ITEMS[0].item !== '她知道这是第一天吗') fails.push('B1:L152 首项应为「她知道这是第一天吗」');
if (zr.DAY_ZERO_OPEN_ITEMS[1].item !== '日记的第一次触发') fails.push('B1:L153 次项应为「日记的第一次触发」');
if (zr.assertDayZeroOpenItems(zr.DAY_ZERO_OPEN_ITEMS) === undefined) fails.push('B1:两项正样本未通过');
if (zr.assertSameSecond('第0秒', '第0秒') !== true) fails.push('B1:L147 同一时刻正样本未通过');
expectThrow('B-2 落基线与第一天给了两个时刻', () => zr.assertSameSecond('第0秒', '第二天零点'));
expectThrow('B-3 落基线时刻为空', () => zr.assertSameSecond('  ', '  '));
expectThrow('B-4 第一天起算点被自定（数字）', () => zr.assertDayOneStart(1767225600));
expectThrow('B-5 第一天起算点被自定（null 也不行）', () => zr.assertDayOneStart(null));
expectThrow('B-6 说明被改写成「零点起算」', () => zr.assertDayZeroOpenItems(zr.DAY_ZERO_OPEN_ITEMS.map((x, i) => (i === 1 ? { ...x, note: '零点起算' } : x))));
expectThrow('B-7 少一项', () => zr.assertDayZeroOpenItems(zr.DAY_ZERO_OPEN_ITEMS.slice(0, 1)));

// ── C：§5.2 连带 2／3：两边都行 ＋ 来历走同一套（L231–L237）──────────────────
const tg = await load('trig');
notes.push(`C1 宽度=${tg.FIRST_RECALL_WIDTH}；触发=${tg.FIRST_RECALL_TRIGGERS.map((x) => x.mark).join('')}；来历定性=${tg.ORIGIN_AS_RECALLED_FACT.slice(0, 12)}…`);
if (tg.FIRST_RECALL_WIDTH !== '两边都行') fails.push('C1:L236 判据宽度应逐字「两边都行」');
if (tg.FIRST_RECALL_TRIGGERS.length !== 2) fails.push('C1:L236 触发侧应恰 2 条');
if (tg.FIRST_RECALL_TRIGGERS[0].mark !== '①' || tg.FIRST_RECALL_TRIGGERS[1].mark !== '②') fails.push('C1:L236 两条编号应为 ①②');
if (tg.assertRecallTriggers(tg.FIRST_RECALL_TRIGGERS) === undefined) fails.push('C1:两侧正样本未通过');
if (tg.assertOriginNotTrauma(tg.ORIGIN_AS_RECALLED_FACT) === undefined) fails.push('C1:来历定性正样本未通过');
expectThrow('C-2 只留①（收窄判据）', () => tg.assertRecallTriggers(tg.FIRST_RECALL_TRIGGERS.slice(0, 1)));
expectThrow('C-3 三条（多造一条）', () => tg.assertRecallTriggers([...tg.FIRST_RECALL_TRIGGERS, { mark: '①', path: '用户问到了 → 走检索' }]));
expectThrow('C-4 两条对调', () => tg.assertRecallTriggers([tg.FIRST_RECALL_TRIGGERS[1], tg.FIRST_RECALL_TRIGGERS[0]]));
expectThrow('C-5 来历被当成创伤', () => tg.assertOriginNotTrauma('她的来历是一个创伤'));

// ── Q：引用逐字面（源件声明的资产引文 vs 初始化清单.md 原文）──────────────
const CITE = [
  [143, '## 3.5 第 0 秒 ⚠️ 完全没有'],
  [145, '**而它和 §3.4 是同一件事的两面:**'],
  [147, zr.ZERO_SECOND_IDENTITY],
  [152, '| **她知道这是第一天吗** | 取决于 §3.3 的自传体记忆 |'],
  [153, '| **日记的第一次触发** | 24 小时后 —— **那"第一天"从哪一刻起算** |'],
  [231, '### 连带三条(同轮已定)'],
  [236, '| **2** | **"第一次想起"谁触发** | ✅ **两边都行** —— ① 用户问到了 → 走检索;② **她自己无端想起**(激活值随时间自然落,落到阈下就该被想起) |'],
  [237, '| **3** | **她的来历** | ✅ **走同一套** —— 它对"自己从哪来"**没有当时的感受**,但**有一组随时可被想起的条目**。**所以它不是一个"创伤",是一条可被提起的事实。** |'],
  [243, '## 5.3 ✅ 三 · 世界预设库:先写规格'],
  [245, '**按设计者定:「先写规格,不写库」。**'],
  [247, '**规格要回答的:**'],
  ...sp.WORLD_PRESET_SPEC_ITEMS.map((x, i) => [251 + i, `| **${x.item}** | ${x.content} |`]),
  [257, '**⚠️ 而这三个"形状"是从 [世界系统](世界系统.md) §4.1 / §4.2 / §5.2 反推的** ——'],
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
if (norm(at(236)).includes(norm('只有用户问到才算'))) fails.push('Q:负控制失效——改字引文竟命中');
else notes.push('PASS Q-nc 改字引文（L236 两边都行→只有用户问到才算）⇒ 不命中（比对器会红）');

// ── W：写入口仍恰 5 条（只读；本单未新增写入口）────────────────────────────
const api = readFileSync(join(app, 'src/adapters/ui-api.ts'), 'utf8');
const start = api.indexOf('export const WRITE_ACTIONS');
const block = api.slice(start, api.indexOf('];', start));
const writes = [...block.matchAll(/'POST \/[\w/-]+'/gu)].map((x) => x[0]);
notes.push(`W1 写入口= ${writes.length} 条`);
if (writes.length !== 5) fails.push(`W1:写入口应恰 5 条，读到 ${writes.length}`);

if (fails.length > 0) {
  console.error(`[check-miss-init11] failed=${fails.length}`);
  for (const f of fails) console.error(`FAIL ${f}`);
  process.exit(1);
}
console.log(notes.join('\n'));
console.log(`[check-miss-init11] failed=0（断言 ${notes.filter((n) => n.startsWith('PASS')).length} 条负控制真报错）`);
