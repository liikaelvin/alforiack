#!/usr/bin/env node
/**
 * app/selfcheck/check-miss-init10.mjs —— 未见211·初始化/人格（第十组）机检（单进程；只读）
 *
 * 被测＝源件三件（**直接读源** `.ts`，**不读** `dist`）：`core/init/{param-block-parse,param-block-sentinel-pick,param-id-registry-state}.ts`。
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
  parse: join(app, 'src/core/init/param-block-parse.ts'),
  pick: join(app, 'src/core/init/param-block-sentinel-pick.ts'),
  reg: join(app, 'src/core/init/param-id-registry-state.ts'),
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
    console.error(`[check-miss-init10] 前置不满足:${err.message}`);
    process.exit(2);
  }
  const js = ts.transpileModule(mutate(code), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
  }).outputText;
  return import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}`);
};

const assetLines = readFileSync(join(root, '初始化清单.md'), 'utf8').split(/\r?\n/u);
/** 两哨兵**之间**的行（不含哨兵行本身）。 */
const innerOf = (pair) => assetLines.slice(pair.beginLine, pair.endLine - 1);

// 检查件**自己**扫哨兵对（不复用被测件的扫描）：BEGIN 行起、下一 END 行止。
const scanPairs = (lines) => {
  const pairs = [];
  let open = -1;
  lines.forEach((line, i) => {
    const t = line.trim();
    if (t.startsWith('<!-- BEGIN: INIT_PARAMS')) open = i;
    else if (t.startsWith('<!-- END: INIT_PARAMS') && open >= 0) {
      const data = lines.slice(open + 1, i).filter((l) => l.trim() !== '' && !l.trimStart().startsWith('#'));
      pairs.push({ beginLine: open + 1, endLine: i + 1, dataLineCount: data.length });
      open = -1;
    }
  });
  return pairs;
};
const PAIRS = scanPairs(assetLines);

// ── 负控制（挖空判据 ⇒ 该判据应「静默通过」；每条挖一处独立守卫）────────────
const NC = [
  { key: 'parse', name: 'nc-行数不是 29', mutate: (s) => hole(s, 'dataLines.length !== PARAM_BLOCK_ROW_COUNT'),
    run: (m) => m.parseParamBlock(m.innerLinesBetweenSentinels(assetLines).slice(0, 28)) },
  { key: 'parse', name: 'nc-第 2 列重复', mutate: (s) => hole(s, 'seen.has(row.id)'),
    run: (m) => m.parseParamBlock(innerOf(PAIRS[1]).map((l, i) => (i === 2 ? l.split('\t').map((c, j) => (j === 1 ? 'aff_intimacy' : c)).join('\t') : l))) },
  { key: 'parse', name: 'nc-列数不是 5', mutate: (s) => hole(s, 'cells.length !== PARAM_BLOCK_COLUMN_COUNT'),
    run: (m) => m.parseParamBlock(innerOf(PAIRS[1]).map((l, i) => (i === 0 ? l.replace(/\t/gu, ' ') : l))) },
  { key: 'parse', name: 'nc-END 哨兵缺失', mutate: (s) => hole(s, '!hasEnd'),
    run: (m) => m.innerLinesBetweenSentinels(assetLines.filter((l) => !l.includes('END: INIT_PARAMS'))) },
  { key: 'pick', name: 'nc-不是两对', mutate: (s) => hole(s, 'pairs.length !== SENTINEL_PAIR_COUNT_IN_ASSET'),
    run: (m) => m.assertSentinelPairCount([PAIRS[1]]) },
  { key: 'pick', name: 'nc-空配对取最后一对', mutate: (s) => hole(s, 'pairs.length === 0'),
    run: (m) => m.chooseLastPair([]) },
  { key: 'pick', name: 'nc-按行数选中两对', mutate: (s) => hole(s, 'hits.length !== 1'),
    run: (m) => m.chooseSinglePairByRowCount([...PAIRS, { beginLine: 1, endLine: 2, dataLineCount: 29 }], 29) },
  { key: 'reg', name: 'nc-① 之和不是 16', mutate: (s) => hole(s, 'gotFilled !== ID_REGISTRY_FILLED_COUNT'),
    run: (m) => m.assertIdRegistryTotals([{ name: '感情基础值', count: 6 }], m.ID_REGISTRY_PENDING_GROUPS) },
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
  console.log(`[check-miss-init10 --nc] 挖空后静默数=${silent}（期望 ${NC.length}）`);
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

// ── A：§5.5.1 定界符与五条解析规则（L284–L295）────────────────────────────
const pa = await load('parse');
notes.push(`A1 哨兵逐字=${pa.PARAM_BLOCK_BEGIN === assetLines[288].trim()}／${pa.PARAM_BLOCK_END === assetLines[289].trim()}；列=${pa.PARAM_BLOCK_COLUMN_COUNT}；行=${pa.PARAM_BLOCK_ROW_COUNT}`);
if (pa.PARAM_BLOCK_BEGIN !== assetLines[288].trim()) fails.push('A1:L289 BEGIN 哨兵未被逐字登记');
if (pa.PARAM_BLOCK_END !== assetLines[289].trim()) fails.push('A1:L290 END 哨兵未被逐字登记');
if (pa.PARAM_BLOCK_COLUMN_COUNT !== 5) fails.push('A1:L293 应切 5 列');
if (pa.PARAM_BLOCK_ROW_COUNT !== 29) fails.push('A1:L293 行数必须为 29');

expectThrow('A-1 第一对（示例）哨兵之间为空表', () => pa.parseParamBlock(pa.innerLinesBetweenSentinels(assetLines)));
expectThrow('A-2 无 BEGIN 哨兵', () => pa.innerLinesBetweenSentinels(assetLines.map((l) => l.replace('BEGIN: INIT_PARAMS', 'BEGIN: 别的'))));
expectThrow('A-3 少一行（28 行）', () => pa.parseParamBlock(innerOf(PAIRS[1]).filter((_, i) => i !== 5)));
expectThrow('A-4 多一行（30 行）', () => pa.parseParamBlock([...innerOf(PAIRS[1]), '30\tx_extra\t多出来的\t调制\t#999']));
expectThrow('A-5 某行只切出 4 列', () => pa.parseParamBlock(innerOf(PAIRS[1]).map((l, i) => (i === 3 ? l.replace(/\t/gu, ' ') : l))));
expectThrow('A-6 第 2 列重复', () => pa.parseParamBlock(innerOf(PAIRS[1]).map((l, i) => (i === 2 ? l.split('\t').map((c, j) => (j === 1 ? 'aff_intimacy' : c)).join('\t') : l))));
expectThrow('A-7 第 2 列为空', () => pa.parseParamBlock(innerOf(PAIRS[1]).map((l, i) => (i === 1 ? l.split('\t').map((c, j) => (j === 1 ? '' : c)).join('\t') : l))));
expectThrow('A-8 输入不是数组', () => pa.parseParamBlock(null));

// ── B：§5.5.1 哨兵两次 ⇒ 取最后一对（L294–L295）─────────────────────────────
const pn = await load('pick');
const last = pn.chooseLastPair(PAIRS);
notes.push(`B1 资产内哨兵对=${PAIRS.length}（L294 说两次）；各行数据行=${PAIRS.map((p) => p.dataLineCount).join('/')}；最后一对=L${last.beginLine}~L${last.endLine}`);
if (pn.SENTINEL_PAIR_COUNT_IN_ASSET !== 2) fails.push('B1:L294 应登记「出现两次」＝2 对');
if (PAIRS.length !== 2) fails.push(`B1:资产内实际哨兵对=${PAIRS.length}，与 L294「出现两次」不符`);
if (pn.assertSentinelPairCount(PAIRS) === undefined) fails.push('B1:两对正样本未通过');
if (last.beginLine !== 305 || last.endLine !== 336) fails.push(`B1:L295「取最后一对」应得 L305~L336，实际 L${last.beginLine}~L${last.endLine}`);
if (pn.chooseSinglePairByRowCount(PAIRS, pa.PARAM_BLOCK_ROW_COUNT).beginLine !== 305) fails.push('B1:L295 替代口径应命中 L305 那一对');
expectThrow('B-2 只有一对', () => pn.assertSentinelPairCount([PAIRS[1]]));
expectThrow('B-3 有三对', () => pn.assertSentinelPairCount([...PAIRS, { beginLine: 1, endLine: 2, dataLineCount: 0 }]));
expectThrow('B-4 行号倒挂', () => pn.assertSentinelPairCount([{ beginLine: 9, endLine: 3, dataLineCount: 0 }, PAIRS[1]]));
expectThrow('B-5 没有配对却取最后一对', () => pn.chooseLastPair([]));
expectThrow('B-6 按行数命中零对', () => pn.chooseSinglePairByRowCount(PAIRS, 7));
expectThrow('B-7 按行数命中两对（不止一对真表）', () => pn.chooseSinglePairByRowCount([...PAIRS, { beginLine: 1, endLine: 2, dataLineCount: 29 }], 29));

// 真表逐行落入本件断言（数目＝29、首末标识符逐字）
const rows = pa.parseParamBlock(innerOf(last));
notes.push(`B2 真表行=${rows.length}；首=${rows[0].id}；末=${rows[28].id}；组集合=${[...new Set(rows.map((r) => r.group))].join('／')}`);
if (rows.length !== 29) fails.push('B2:L307–L335 应有 29 行');
if (rows[0].id !== 'aff_intimacy') fails.push('B2:首行标识符应为 aff_intimacy（L307）');
if (rows[28].id !== 'aff_drift_band') fails.push('B2:末行标识符应为 aff_drift_band（L335）');

// ── C：§5.5.3 第 2 列 16／13 与两侧分组（L338／L345／L346）───────────────────
const rg = await load('reg');
const sums = (gs) => gs.reduce((a, g) => a + g.count, 0);
notes.push(`C1 ①=${rg.ID_REGISTRY_FILLED_COUNT}（分组和=${sums(rg.ID_REGISTRY_FILLED_GROUPS)}）；②=${rg.ID_REGISTRY_PENDING_COUNT}（分组和=${sums(rg.ID_REGISTRY_PENDING_GROUPS)}）；登记处=${rg.ID_REGISTRY_AUTHORITY}`);
if (rg.ID_REGISTRY_FILLED_COUNT !== 16) fails.push('C1:L345 ① 应为 16');
if (rg.ID_REGISTRY_PENDING_COUNT !== 13) fails.push('C1:L346 ② 应为 13');
if (rg.ID_REGISTRY_FILLED_COUNT + rg.ID_REGISTRY_PENDING_COUNT !== pa.PARAM_BLOCK_ROW_COUNT) fails.push('C1:16 + 13 与 L293 的 29 行不闭合');
if (rg.ID_REGISTRY_AUTHORITY !== '术语表.md') fails.push('C1:L345／L346 登记处应为 术语表.md');
if (rg.assertIdRegistryTotals(rg.ID_REGISTRY_FILLED_GROUPS, rg.ID_REGISTRY_PENDING_GROUPS) !== true) fails.push('C1:两侧合计正样本未通过');
if (rg.assertIdRegistryGroups(rg.ID_REGISTRY_FILLED_GROUPS, rg.ID_REGISTRY_PENDING_GROUPS) !== true) fails.push('C1:逐组名数正样本未通过');
expectThrow('C-2 ① 之和被改成 15', () => rg.assertIdRegistryTotals([{ name: '感情基础值', count: 6 }, { name: '情绪静息值', count: 9 }], rg.ID_REGISTRY_PENDING_GROUPS));
expectThrow('C-3 ② 之和被改成 12', () => rg.assertIdRegistryTotals(rg.ID_REGISTRY_FILLED_GROUPS, [{ name: '称呼阈值', count: 2 }, { name: '依恋机制', count: 4 }, { name: '调制', count: 5 }, { name: '漂移分维', count: 1 }]));
expectThrow('C-4 ② 少一组', () => rg.assertIdRegistryGroups(rg.ID_REGISTRY_FILLED_GROUPS, rg.ID_REGISTRY_PENDING_GROUPS.slice(0, 3)));
expectThrow('C-5 组名被换成「动力学」', () => rg.assertIdRegistryGroups(rg.ID_REGISTRY_FILLED_GROUPS, rg.ID_REGISTRY_PENDING_GROUPS.map((g, i) => (i === 3 ? { ...g, name: '动力学' } : g))));
expectThrow('C-6 组序被换', () => rg.assertIdRegistryGroups(rg.ID_REGISTRY_FILLED_GROUPS, [rg.ID_REGISTRY_PENDING_GROUPS[1], rg.ID_REGISTRY_PENDING_GROUPS[0], ...rg.ID_REGISTRY_PENDING_GROUPS.slice(2)]));
expectThrow('C-7 组条数非正整数', () => rg.assertIdRegistryTotals([{ name: '感情基础值', count: 6 }, { name: '情绪静息值', count: 0 }], rg.ID_REGISTRY_PENDING_GROUPS));

// ── Q：引用逐字面（源件声明的资产引文 vs 初始化清单.md 原文）──────────────
const CITE = [
  [284, '### 定界符(实现人照此解析)'],
  [286, '块以这两个哨兵开头/结尾,各占一整行;块内是 TSV(制表符分隔),`#` 开头的行为注释:'],
  [289, '<!-- BEGIN: INIT_PARAMS (29 rows, TSV, #-comments) -->'],
  [290, '<!-- END: INIT_PARAMS -->'],
  [293, '**⇒ 解析规则**:取两哨兵**之间**的内容 · 跳过空行与 `#` 开头的行 · **按 `\\t` 切 5 列** · **行数必须为 29** · **第 2 列为标识符,它必须唯一**。'],
  [294, '**⚠️ 哨兵在本文件里出现两次** —— 一次是上面这段说明(示例),一次是下面那张真表。'],
  [295, '**⇒ 请取**最后一对**(或取"内含恰好 29 行数据的那一对")。** 这是不得已:任何"说明哨兵写法"的文字本身都会含哨兵。'],
  [338, '## 5.5.3 第 2 列现在**填了 16 行**,剩 13 行是 `(待补登)`'],
  [345, '| **① 已在 `术语表.md` 查得到** | **16** | ✅ **原样用,出处写在块内第 5 列**(感情基础值 6 · 情绪静息值 10) |'],
  [346, '| **② 查不到** | **13** | ⚠️ `(待补登)` —— **待补进 `术语表.md`**(称呼阈值 3 · 依恋机制 4 · 调制 5 · 漂移分维 1) |'],
];
for (const [line, quote] of CITE) {
  const got = assetLines[line - 1];
  if (got === undefined || !norm(got).includes(norm(quote))) fails.push(`Q:初始化清单.md L${line} 未含引文「${quote.slice(0, 24)}」`);
}
notes.push(`Q1 引用逐字面命中 ${CITE.length - fails.filter((f) => f.startsWith('Q:')).length}/${CITE.length}`);
if (norm(assetLines[293]).includes(norm('哨兵在本文件里出现三次'))) fails.push('Q:负控制失效——改字引文竟命中');
else notes.push('PASS Q-nc 改字引文（L294 两次→三次）⇒ 不命中（比对器会红）');

// ── W：写入口仍恰 5 条（只读；本单未新增写入口）────────────────────────────
const api = readFileSync(join(app, 'src/adapters/ui-api.ts'), 'utf8');
const start = api.indexOf('export const WRITE_ACTIONS');
const block = api.slice(start, api.indexOf('];', start));
const writes = [...block.matchAll(/'POST \/[\w/-]+'/gu)].map((x) => x[0]);
notes.push(`W1 写入口= ${writes.length} 条`);
if (writes.length !== 5) fails.push(`W1:写入口应恰 5 条，读到 ${writes.length}`);

if (fails.length > 0) {
  console.error(`[check-miss-init10] failed=${fails.length}`);
  for (const f of fails) console.error(`FAIL ${f}`);
  process.exit(1);
}
console.log(notes.join('\n'));
console.log(`[check-miss-init10] failed=0（断言 ${notes.filter((n) => n.startsWith('PASS')).length} 条负控制真报错）`);
