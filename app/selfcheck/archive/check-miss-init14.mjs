#!/usr/bin/env node
/**
 * app/selfcheck/check-miss-init14.mjs —— 未见211·初始化/人格（第十四组）机检（单进程；只读）
 *
 * 被测＝源件三件（**直接读源** `.ts`，**不读** `dist`）：
 * `core/init/{drift-dimension-unnumbered,param-id-column-pending,origin-attitude-not-seeded}.ts`。
 * 去型别用项目自带 `typescript`（`transpileModule`），不手写正则。
 * 另含**引用逐字面**：把三条资产引文与 `初始化清单.md` 原文对照（归一化口径照抄 `check-miss-init13.mjs`），
 * 并对改字引文设一条**必须不命中**的负控制。
 * `--nc` ⇒ 挖空判据后应「静默通过」（证明判据承重）。
 * 退出码：0 通过 · 1 有断言不通过 · 2 前置不满足。
 * 只读：不起子进程、不写盘。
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
  drift: join(app, 'src/core/init/drift-dimension-unnumbered.ts'),
  idcol: join(app, 'src/core/init/param-id-column-pending.ts'),
  origin: join(app, 'src/core/init/origin-attitude-not-seeded.ts'),
};

const fails = [];
const notes = [];
const strip = (s) => String(s).replace(/\s+/gu, '');
const norm = (s) => strip(s).replace(/[\\|｜*_~、]/gu, '').replace(/[“”„‟]/gu, '');
const hole = (src, needle, to = 'if (false) {') => {
  if (!src.includes(needle)) throw new Error(`挖空点未命中：${needle}`);
  return src.replace(needle, to);
};

const load = async (key, mutate = (code) => code) => {
  let code;
  try {
    code = readFileSync(SRC[key], 'utf8');
  } catch (err) {
    console.error(`[check-miss-init14] 前置不满足:${err.message}`);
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
  { key: 'drift', name: 'nc-漂移分维给了编号仍过', mutate: (s) => hole(s, 'if (hasNumber) {'),
    run: (m) => m.assertDriftDimensionNotNumbered(true) },
  { key: 'drift', name: 'nc-豁免的量不引节号仍过', mutate: (s) => hole(s, 'if (sectionRef !== DRIFT_SECTION_REF) {'),
    run: (m) => m.assertExemptStillCited('§6.1') },
  { key: 'idcol', name: 'nc-自己拼第二个口径仍过', mutate: (s) => hole(s, 'if (mergedBySelf) {'),
    run: (m) => m.assertNoSecondIdRegistry(true) },
  { key: 'idcol', name: 'nc-别人给的收口规则仍过', mutate: (s) => hole(s, 'if (owner !== ID_COLUMN_OWNER) {'),
    run: (m) => m.assertIdColumnOwner('会话') },
  { key: 'idcol', name: 'nc-取值域用第 2 列仍过', mutate: (s) => hole(s, 'if (column === 2)'),
    run: (m) => m.assertParamDomainColumn(2) },
  { key: 'origin', name: 'nc-初始化灌入来历态度仍过', mutate: (s) => hole(s, 'if (seededAtInit) {'),
    run: (m) => m.assertOriginAttitudeNotSeeded(true) },
  { key: 'origin', name: 'nc-说成初始化形成仍过', mutate: (s) => hole(s, 'if (when !== ATTITUDE_FORMED_AT) {'),
    run: (m) => m.assertAttitudeFormedAt('初始化') },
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
  console.log(`[check-miss-init14 --nc] 挖空后静默数=${silent}（期望 ${NC.length}）`);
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

// ── A：§5.5.4 漂移分维「保留节号,不给它编号」（L356／L358／L361／L364／L366／L369／L370）
const dr = await load('drift');
notes.push(`A1 名=${dr.DRIFT_DIMENSION_NAME}；判决=${dr.DRIFT_NOT_NUMBERED}；出处=${dr.DRIFT_SECTION_REF}`);
if (dr.DRIFT_DIMENSION_NAME !== '漂移分维') fails.push('A1:L356 名应逐字「漂移分维」');
if (dr.DRIFT_NOT_NUMBERED !== '它不进 `参数清单` 的编号体系') fails.push('A1:L358 判决应逐字');
if (dr.DRIFT_SECTION_REF !== '`参数清单` §6.2') fails.push('A1:L358 节号出处应逐字');
if (dr.assertDriftDimensionNotNumbered(false) !== dr.DRIFT_NOT_NUMBERED) fails.push('A1:不给编号的正样本未通过');
if (dr.assertExemptStillCited('`参数清单` §6.2') !== dr.DRIFT_SECTION_REF) fails.push('A2:引节号的正样本未通过');
expectThrow('A-1 给漂移分维一个 #NN', () => dr.assertDriftDimensionNotNumbered(true));
expectThrow('A-2 豁免的量不引节号（空串）', () => dr.assertExemptStillCited(''));
expectThrow('A-3 引错节号（§6.1）', () => dr.assertExemptStillCited('`参数清单` §6.1'));

// ── B：§5.5.4 第 2 列「机器用的标识符」待填 ＋ 收口归 Lead（L372–L379）────────
const id = await load('idcol');
notes.push(`B1 形态=${id.COLLECTION_SHAPE}；三处=${id.ID_COLUMN_SOURCES}；收口人=${id.ID_COLUMN_OWNER}`);
if (id.COLLECTION_SHAPE !== '六组 · 29 行') fails.push('B1:L372 形态应逐字');
if (id.ID_COLUMN_SOURCES !== '`变量关系表` §三 · `参数清单` · `人格原型库` §5.4') fails.push('B1:L373 三处应逐字');
if (id.SECOND_REGISTRY !== '造第二个口径') fails.push('B1:L374 应逐字「造第二个口径」');
if (id.ID_COLUMN_OWNER !== 'Lead') fails.push('B1:L375 收口人应逐字「Lead」');
if (id.USABLE_NOW.length !== 4) fails.push(`B2:L378 现在就能用的应恰 4 项，读到 ${id.USABLE_NOW.length}`);
if (id.USABLE_NOW[0] !== '定界符与解析规则' || id.USABLE_NOW[1] !== '29 这个数') fails.push('B2:L378 前两项应逐字');
if (id.PARAM_DOMAIN_COLUMNS.join(',') !== '1,3') fails.push('B2:L379 取值域两列应为 1／3');
if (id.assertParamDomainColumn(1) !== 1 || id.assertParamDomainColumn(3) !== 3) fails.push('B2:第 1／3 列正样本未通过');
if (id.assertNoSecondIdRegistry(false) !== id.SECOND_REGISTRY_IS_DEFECT) fails.push('B2:不并口径的正样本未通过');
if (id.assertIdColumnOwner('Lead') !== 'Lead') fails.push('B2:Lead 收口的正样本未通过');
expectThrow('B-1 自己拼成第二个口径', () => id.assertNoSecondIdRegistry(true));
expectThrow('B-2 收口人不是 Lead', () => id.assertIdColumnOwner('会话'));
expectThrow('B-3 取值域用第 2 列', () => id.assertParamDomainColumn(2));
expectThrow('B-4 取值域用第 9 列', () => id.assertParamDomainColumn(9));

// ── C：§5.2 末 定盘星 ⇒ 来历态度不是初始化时灌进去的（L239／L240／L241）──────
const og = await load('origin');
notes.push(`C1 锚=${og.CORE_ANCHOR}；本体=${og.CORE_THESIS}；态度形成于=${og.ATTITUDE_FORMED_AT}`);
if (og.CORE_ANCHOR !== '定盘星') fails.push('C1:L239 锚名应逐字「定盘星」');
if (og.CORE_THESIS !== '她是文学形象,不是 AI') fails.push('C1:L240 本体应逐字');
if (og.ORIGIN_ATTITUDE_QUESTION !== '她怎么看待自己的来历') fails.push('C1:L240 问题应逐字');
if (og.ORIGIN_ATTITUDE_BELONGS_TO !== '这个形象的一部分') fails.push('C1:L240 归属应逐字');
if (og.ATTITUDE_FORMED_AT !== '她活出来以后') fails.push('C1:L241 形成时机应逐字「她活出来以后」');
if (og.ATTITUDE_NOT_SEEDED_AT !== '不是初始化时灌进去的') fails.push('C1:L241 否定面应逐字');
if (og.assertOriginAttitudeNotSeeded(false) !== og.ATTITUDE_NOT_SEEDED_AT) fails.push('C1:不灌态度的正样本未通过');
if (og.assertAttitudeFormedAt('她活出来以后') !== og.ATTITUDE_FORMED_AT) fails.push('C1:形成时机的正样本未通过');
expectThrow('C-2 初始化时灌入来历态度', () => og.assertOriginAttitudeNotSeeded(true));
expectThrow('C-3 把形成时机说成「初始化」', () => og.assertAttitudeFormedAt('初始化'));
expectThrow('C-4 把形成时机说成空串', () => og.assertAttitudeFormedAt(''));

// ── Q：引用逐字面（源件声明的资产引文 vs 初始化清单.md 原文）──────────────
const CITE = [
  [239, '> ⚠️ **而它直接碰到定盘星**([项目现状](项目现状.md) 命题一):'],
  [240, '> **她是文学形象,不是 AI** —— 所以"她怎么看待自己的来历"是**这个形象的一部分**。'],
  [241, '> **走同一套,意味着那份态度是**她活出来以后**才有的,不是初始化时灌进去的。**'],
  [356, '## 5.5.4 ★ 第 29 行「漂移分维」—— **保留节号,不给它编号**(先例,附理由)'],
  [358, '**判决**:**它不进 `参数清单` 的编号体系**,在块里引 **`参数清单` §6.2**。'],
  [361, '一个 `#NN` 意味着一格**待填空的数**'],
  [364, '**⇒ 它的"值"不是数,是"各维落在哪个档"** —— **没有一格可以填**。'],
  [366, '**让"待标定的旋钮"与"一条规则"看起来是同一类东西。**'],
  [369, '**⇒ 判据(先例)**:一个量**可以不进编号体系,当且仅当它不是"一格待填的数",而是一条规则 / 一个映射**;'],
  [370, '**此时它仍必须有节号出处**(否则它就成了没出处的量 —— 那比空编号更坏)。'],
  [372, '- **集合本身现在是唯一的**:六组 · 29 行 · 每行都有**中文名 + 组 + `参数清单` 编号**,**来源可追**。'],
  [373, '- **而"机器用的标识符"这一列,库里分散在三处且互不一致**(`变量关系表` §三 · `参数清单` · `人格原型库` §5.4)。'],
  [374, '**我把它拼出来 = 造第二个口径** —— 那正是本单要防的。'],
  [375, '**⇒ 所以需要一次收口**:**由 Lead 裁一个规则**(例如"标识符 = `参数清单` 的项名,原样")**,或指定由谁给出这一列**。'],
  [378, '① **定界符与解析规则**(5.5.1)· ② **29 这个数**· ③ **六组分组**· ④ **每组的 `参数清单` 编号**。'],
  [379, '**`parameter` 的取值域可先按"第 1 列序号 / 第 3 列中文名"建,第 2 列待填。**'],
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
if (norm(at(370)).includes(norm('**此时它仍必须有节号出处**(否则它就成了没出处的量 —— 那比空编号更好)。'))) {
  fails.push('Q:负控制失效——改字引文竟命中');
} else {
  notes.push('PASS Q-nc 改字引文（L370 更坏→更好）⇒ 不命中（比对器会红）');
}

// ── W：写入口仍恰 5 条（只读；本单未新增写入口）──────────────────────────
const api = readFileSync(join(app, 'src/adapters/ui-api.ts'), 'utf8');
const start = api.indexOf('export const WRITE_ACTIONS');
const block = api.slice(start, api.indexOf('];', start));
const writes = [...block.matchAll(/'POST \/[\w/-]+'/gu)].map((x) => x[0]);
notes.push(`W1 写入口= ${writes.length} 条`);
if (writes.length !== 5) fails.push(`W1:写入口应恰 5 条，读到 ${writes.length}`);

if (fails.length > 0) {
  console.error(`[check-miss-init14] failed=${fails.length}`);
  for (const f of fails) console.error(`FAIL ${f}`);
  process.exit(1);
}
console.log(notes.join('\n'));
console.log(`[check-miss-init14] failed=0（断言 ${notes.filter((n) => n.startsWith('PASS')).length} 条负控制真报错）`);
