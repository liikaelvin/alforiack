#!/usr/bin/env node
/**
 * app/selfcheck/check-miss-init16.mjs —— 未见211·初始化/人格（第十六组）机检（单进程；只读）
 *
 * 被测＝源件三件（**直接读源** `.ts`，**不读** `dist`）：
 * `core/init/{citation-anchor-rule,glossary-single-registry,doc-change-ledger}.ts`。
 * 去型别用项目自带 `typescript`（`transpileModule`），不手写正则。
 * 另含**引用逐字面**：把三件声明的资产引文与 `初始化清单.md` 原文对照
 * （归一化＝去空白与强调符／表线／反引号之外，并把 markdown 链接 `[T](U)` 折成 `T`），
 * 并对改字引文设一条**必须不命中**的负控制。
 * `--nc` ⇒ 挖空判据后应「静默通过」（证明判据承重）。
 * 退出码：0 通过 · 1 有断言不通过 · 2 前置不满足。只读：不起子进程、不写盘。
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
  cite: join(app, 'src/core/init/citation-anchor-rule.ts'),
  gloss: join(app, 'src/core/init/glossary-single-registry.ts'),
  ledger: join(app, 'src/core/init/doc-change-ledger.ts'),
};

const fails = [];
const notes = [];
const norm = (s) =>
  String(s)
    .replace(/\[([^\]]*)\]\([^)]*\)/gu, '$1')
    .replace(/\s+/gu, '')
    .replace(/[\\|｜*_~、`]/gu, '')
    .replace(/[“”„‟]/gu, '');
const hole = (src, needle, to = 'if (false) {') => {
  if (!src.includes(needle)) throw new Error(`挖空点未命中：${needle}`);
  return src.replace(needle, to);
};

const load = async (key, mutate = (code) => code) => {
  let code;
  try {
    code = readFileSync(SRC[key], 'utf8');
  } catch (err) {
    console.error(`[check-miss-init16] 前置不满足:${err.message}`);
    process.exit(2);
  }
  const js = ts.transpileModule(mutate(code), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
  }).outputText;
  return import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}`);
};

const assetLines = readFileSync(join(root, '初始化清单.md'), 'utf8').split(/\r?\n/u);
const at = (line) => assetLines[line - 1] ?? '';

// ── 负控制（挖空判据 ⇒ 应静默通过；每条挖一处独立守卫）────────────────────
const NC = [
  { key: 'cite', name: 'nc-允许行号作锚仍过', mutate: (s) => hole(s, "if (Array.isArray(anchor.lineNumbers) && anchor.lineNumbers.length > 0) {"),
    run: (m) => m.assertCitationAnchor({ section: '§5.5.2', text: 'x', lineNumbers: ['L297'] }) },
  { key: 'cite', name: 'nc-缺节号仍过', mutate: (s) => hole(s, "if (typeof anchor.section !== 'string' || anchor.section.trim() === '') {"),
    run: (m) => m.assertCitationAnchor({ text: 'x' }) },
  { key: 'cite', name: 'nc-缺原文仍过', mutate: (s) => hole(s, "if (typeof anchor.text !== 'string' || anchor.text.trim() === '') {"),
    run: (m) => m.assertCitationAnchor({ section: '§5.5.2' }) },
  { key: 'gloss', name: 'nc-三处之一自定标识符仍过', mutate: (s) => hole(s, 'if (definesLocally) {'),
    run: (m) => m.assertNoParallelDefinition('`参数清单`', true) },
  { key: 'gloss', name: 'nc-来源不在三处内仍过', mutate: (s) => hole(s, 'if (!(DISAGREEING_SOURCES as readonly string[]).includes(source)) {'),
    run: (m) => m.assertNoParallelDefinition('`变量列表`', false) },
  { key: 'gloss', name: 'nc-换一个登记处仍过', mutate: (s) => hole(s, 'if (registry !== SINGLE_REGISTRY) {'),
    run: (m) => m.assertSingleRegistry('`变量关系表`') },
  { key: 'ledger', name: 'nc-改动账多于一处仍过', mutate: (s) => hole(s, 'if (changes.length > 1) {'),
    run: (m) => m.assertOnlyBaselineDocTouched([{ doc: '三部分架构', what: '"落基线"写进 三部分架构' }, { doc: '系统架构', what: 'x' }]) },
  { key: 'ledger', name: 'nc-改动落在别的文档仍过', mutate: (s) => hole(s, 'if (one.doc !== BASELINE_DOC_TARGET) {'),
    run: (m) => m.assertOnlyBaselineDocTouched([{ doc: '世界系统', what: '"落基线"写进 三部分架构' }]) },
  { key: 'ledger', name: 'nc-声称改了别处仍过', mutate: (s) => hole(s, 'if (claimsChanged) {'),
    run: (m) => m.assertRegistrationOnly('参数清单', true) },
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
  console.log(`[check-miss-init16 --nc] 挖空后静默数=${silent}（期望 ${NC.length}）`);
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

// ── A：§5.5.2 L300 抗漂铁律：引文锚＝节号＋原文 ─────────────────────────────
const ct = await load('cite');
notes.push(`A1 为何不给行号=${ct.LINE_NUMBERS_DRIFT}；锚=${ct.CITATION_ANCHOR_FORM}；结论=${ct.NO_MORE_LINE_NUMBERS}`);
if (ct.LINE_NUMBERS_DRIFT !== '行号会漂') fails.push('A1:L300 应逐字「行号会漂」');
if (ct.CITATION_ANCHOR_FORM !== '节号 + 原文') fails.push('A1:L300 应逐字「节号 + 原文」');
if (ct.NO_MORE_LINE_NUMBERS !== '不再给行号') fails.push('A1:L300 应逐字「不再给行号」');
if (ct.LEGACY_LINE_ONLY_CITATIONS.join(',') !== 'L297,L302–303') fails.push('A1:L300 两个反例字面应逐字');
if (ct.assertCitationAnchor({ section: '§5.5.2', text: '行号会漂' }) !== '节号 + 原文') fails.push('A2:合法锚的正样本未通过');
expectThrow('A-1 仍用行号作锚', () => ct.assertCitationAnchor({ section: '§5.5.2', text: 'x', lineNumbers: ['L297'] }));
expectThrow('A-2 缺节号', () => ct.assertCitationAnchor({ text: 'x' }));
expectThrow('A-3 缺原文', () => ct.assertCitationAnchor({ section: '§5.5.2' }));
expectThrow('A-4 入参不是对象', () => ct.assertCitationAnchor(null));

// ── B：§5.5.3 L350／L351 唯一登记处定式 ─────────────────────────────────────
const gl = await load('gloss');
notes.push(`B1 问题=${gl.THREE_SOURCES_DISAGREE}；三处=${gl.DISAGREEING_SOURCES.join(' · ')}；登记处=${gl.SINGLE_REGISTRY}`);
if (gl.THREE_SOURCES_DISAGREE !== '标识符分散在三处且互不一致') fails.push('B1:L350 应逐字');
if (gl.DISAGREEING_SOURCES.length !== 3) fails.push(`B1:L350 应恰三处，读到 ${gl.DISAGREEING_SOURCES.length}`);
if (gl.DISPOSAL_IS_AN_EXISTING_PATTERN !== '"三处不一致"的处置在本项目里已有定式') fails.push('B1:L351 应逐字「已有定式」');
if (gl.SINGLE_REGISTRY !== '`术语表`') fails.push('B1:L351 应逐字「`术语表`」');
if (gl.OTHERS_POINT_HERE !== '别处一律指过去') fails.push('B1:L351 应逐字「别处一律指过去」');
if (gl.assertNoParallelDefinition('`参数清单`', false) !== '别处一律指过去') fails.push('B2:不自定标识符的正样本未通过');
if (gl.assertSingleRegistry('`术语表`') !== '`术语表`') fails.push('B2:登记处为术语表的正样本未通过');
expectThrow('B-1 三处之一自己定标识符', () => gl.assertNoParallelDefinition('`参数清单`', true));
expectThrow('B-2 来源不在三处内', () => gl.assertNoParallelDefinition('`变量列表`', false));
expectThrow('B-3 换了登记处', () => gl.assertSingleRegistry('`变量关系表`'));

// ── C：§六 L391 改动账：只落了一处 ─────────────────────────────────────────
const lg = await load('ledger');
notes.push(`C1 唯一改动=${lg.THE_ONE_CHANGE} → ${lg.BASELINE_DOC_TARGET}；其余=${lg.REST_IS_REGISTRATION_ONLY}`);
if (lg.ONLY_ONE_DOC_TOUCHED !== '只落了一处') fails.push('C1:L391 应逐字「只落了一处」');
if (lg.REST_IS_REGISTRATION_ONLY !== '其余只登记') fails.push('C1:L391 应逐字「其余只登记」');
if (lg.BASELINE_DOC_TARGET !== '三部分架构') fails.push('C1:L391 落点应逐字「三部分架构」');
if (lg.THE_ONE_CHANGE !== '"落基线"写进 三部分架构') fails.push('C1:L391 改动内容应逐字');
if (lg.assertOnlyBaselineDocTouched([{ doc: '三部分架构', what: lg.THE_ONE_CHANGE }]) !== '只落了一处') fails.push('C2:恰一处的正样本未通过');
if (lg.assertRegistrationOnly('参数清单', false) !== '其余只登记') fails.push('C2:只登记的正样本未通过');
expectThrow('C-1 改动账多于一处', () => lg.assertOnlyBaselineDocTouched([{ doc: '三部分架构', what: lg.THE_ONE_CHANGE }, { doc: '系统架构', what: 'x' }]));
expectThrow('C-2 改动落在别的文档', () => lg.assertOnlyBaselineDocTouched([{ doc: '世界系统', what: lg.THE_ONE_CHANGE }]));
expectThrow('C-3 改动账为空', () => lg.assertOnlyBaselineDocTouched([]));
expectThrow('C-4 说的不是落基线', () => lg.assertOnlyBaselineDocTouched([{ doc: '三部分架构', what: '缓存层' }]));
expectThrow('C-5 声称改了别处', () => lg.assertRegistrationOnly('参数清单', true));
expectThrow('C-6 把那一处改动混进「只登记」', () => lg.assertRegistrationOnly('三部分架构', false));

// ── Q：引用逐字面（资产原句 vs 初始化清单.md）＋不许命中的改字引文 ──────────────
const CITE = [
  [300, '(**★ 本条原写 `L297` / `L302–303` —— 行号会漂,按 §十 的规矩改成"节号 + 原文",不再给行号。**)'],
  [350, '**★ 为什么"登"能消掉那个问题**:实现人报的是"标识符分散在三处且互不一致"(`变量关系表` §三 · `参数清单` · `人格原型库` §5.4)。'],
  [351, '**⇒ "三处不一致"的处置在本项目里已有定式:`术语表` 是唯一登记处,别处一律指过去。**'],
  [391, '| **它改了什么现有文档** | 只落了一处:**"落基线"写进 [三部分架构](三部分架构.md)**;其余只登记 |'],
];
let citeMiss = 0;
for (const [line, quote] of CITE) {
  if (!norm(at(line)).includes(norm(quote))) {
    fails.push(`Q:初始化清单.md L${line} 未含引文「${String(quote).slice(0, 24)}」`);
    citeMiss += 1;
  }
}
notes.push(`Q1 引用逐字面命中 ${CITE.length - citeMiss}/${CITE.length}`);
if (norm(at(351)).includes(norm('⇒ "三处不一致"的处置在本项目里已有定式:`变量关系表` 是唯一登记处,别处一律指过去。'))) {
  fails.push('Q:负控制失效——改字引文（`术语表`→`变量关系表`）竟命中');
} else {
  notes.push('PASS Q-nc 改字引文（L351 登记处 术语表→变量关系表）⇒ 不命中（比对器会红）');
}

// ── W：写入口仍恰 5 条（只读；本单未新增写入口）──────────────────────────
const api = readFileSync(join(app, 'src/adapters/ui-api.ts'), 'utf8');
const start = api.indexOf('export const WRITE_ACTIONS');
const block = api.slice(start, api.indexOf('];', start));
const writes = [...block.matchAll(/'POST \/[\w/-]+'/gu)].map((x) => x[0]);
notes.push(`W1 写入口= ${writes.length} 条`);
if (writes.length !== 5) fails.push(`W1:写入口应恰 5 条，读到 ${writes.length}`);

if (fails.length > 0) {
  console.error(`[check-miss-init16] failed=${fails.length}`);
  for (const f of fails) console.error(`FAIL ${f}`);
  process.exit(1);
}
console.log(notes.join('\n'));
console.log(`[check-miss-init16] failed=0（断言 ${notes.filter((n) => n.startsWith('PASS')).length} 条负控制真报错）`);
