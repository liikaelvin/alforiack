#!/usr/bin/env node
/**
 * app/scripts/h51-region-consumers.mjs —— **H51 片区终态读数的自检**（`terminal` 两级分列）
 *
 * ## 它挡什么
 * `main.ts` 第 2 格（`provides` 有人消费）过去把「整片区需求」与「逐字段需求」算成同一条消费边
 * （`cache:wall` 存在 ⇒ `cache:wall.decision` 算已消费）⇒「字段没人读」在启动自检里**结构性看不见**。
 * H51 把读数拆成两级（`regionTerminal`／`fieldTerminal`，`terminal` 仍是并集、仍**不拒启**）。
 * 本件是那条读数的自检：读产品 `app/dist` 的 `checkAssembly`，逐项对读数，并在**内存副本**上
 * 做三条负控制（不落地、不改产品声明面）。
 *
 * ## 判据（全过才 exit 0；任一不符 exit 1）
 * 1. **正控**：`turn-chain` 链（8 段＋链尾守卫，`createTurnChainSpecs()`）的读数恰为
 *    `terminal`＝4 条（`cache:wall.decision`／`cache:turn-write.writeback`／`cache:memory-write.id`／
 *    `cache:turn-chain.segments`）、`regionTerminal`＝1 条（`cache:turn-chain.segments`）、
 *    `fieldTerminal`＝3 条（其余三条）、`gaps`＝0。
 * 2. **提供侧真红（NC1）**：删 `emotion` 的 `provides:'cache:emotion.values'` ⇒ `gaps` 恰 3 条
 *    `require-unprovided`，owner＝`affection`／`expression`／`turn-write`，item 均 `cache:emotion.values`
 *    （证明拆分没有把第 1 格咬合弄松）。
 * 3. **字段级差分（NC2）**：删 `turn-write` 对 `cache:expression.profile` 的逐字 require ⇒
 *    `fieldTerminal` 多一条 `cache:expression.profile`（改前这种「唯一读者被删」只有仪器自算看得见，
 *    改后由产品自己报）。**另记**：删 `emotion` 对 `cache:appraisal.dims` 的 require **不改读数**——
 *    `turn-write` 也 require 同一格，它不是唯一读者（这一档如实当「无差分」打印，不写成通过）。
 * 4. **片区级差分（NC3）**：删守卫 `requires` 里的 `cache:wall` ⇒ `cache:wall.decision` 从
 *    `fieldTerminal` 挪进 `regionTerminal`（整片区没人读），`terminal` 总数不变。
 *
 * ## 不做什么
 * 不改任何产品件（只 `import` `app/dist`）；不改声明面；不把任何一档塞进 `gaps`（那会让
 * `createWiredMain` 拒启＝造红）；负控制只改内存副本。产物：只 `stdout`。
 *
 * 用法：`node app/scripts/h51-region-consumers.mjs`（cwd 任意）
 * 退出码：0＝四条判据全符；1＝任一不符（会逐条打印期望／实读）。
 */
import { checkAssembly } from '../dist/core/main.js';
import { createTurnChainSpecs } from '../dist/core/modules/turn-chain.js';

const K = ['cache:wall.decision', 'cache:turn-write.writeback', 'cache:memory-write.id', 'cache:turn-chain.segments'];
const failures = [];

/** 声明面快照（内存副本；不改产品件）。 */
const base = createTurnChainSpecs().map((spec) => ({
  id: spec.id,
  requires: [...(spec.requires ?? [])],
  provides: [...(spec.provides ?? [])],
  carriers: [...spec.on],
}));

const run = (modules) => checkAssembly({ modules, runners: {}, runnerKeys: [] });
const items = (rows) => rows.map((row) => row.item);
const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

/** 一条判据：`ok` 假时把期望／实读一起打进 failures。 */
function expect(label, ok, expected, actual) {
  console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${label}`);
  if (!ok) {
    failures.push(label);
    console.log(`       期望：${expected}`);
    console.log(`       实读：${actual}`);
  }
}

/* ── 1 正控（改后读数） ──────────────────────────────────────────────────────── */
console.log('## 1 正控：链（8 段＋链尾守卫）的终态读数');
const pos = run(base);
console.log(`  terminal = ${JSON.stringify(pos.terminal)}`);
console.log(`  regionTerminal = ${JSON.stringify(pos.regionTerminal ?? null)}`);
console.log(`  fieldTerminal = ${JSON.stringify(pos.fieldTerminal ?? null)}`);
expect('terminal 恰 4 条且为那四条', same(items(pos.terminal).slice().sort(), K.slice().sort()),
  JSON.stringify(K.slice().sort()), JSON.stringify(items(pos.terminal).slice().sort()));
expect('regionTerminal 恰 1 条＝cache:turn-chain.segments',
  same(items(pos.regionTerminal ?? []), ['cache:turn-chain.segments']),
  '["cache:turn-chain.segments"]', JSON.stringify(items(pos.regionTerminal ?? [])));
expect('fieldTerminal 恰 3 条＝其余三条',
  same(items(pos.fieldTerminal ?? []).slice().sort(), K.filter((k) => k !== 'cache:turn-chain.segments').sort()),
  JSON.stringify(K.filter((k) => k !== 'cache:turn-chain.segments').sort()),
  JSON.stringify(items(pos.fieldTerminal ?? []).slice().sort()));
expect('gaps 为空（terminal 不拒启）', pos.gaps.length === 0, '0', String(pos.gaps.length));

/* ── 2 NC1 提供侧真红 ────────────────────────────────────────────────────────── */
console.log('## 2 NC1（提供侧真红）：删 emotion 的 provides:cache:emotion.values');
const nc1 = run(base.map((m) => (m.id === 'emotion'
  ? { ...m, provides: m.provides.filter((p) => p !== 'cache:emotion.values') } : m)));
console.log(`  gaps = ${JSON.stringify(nc1.gaps.map((g) => `${g.kind}|${g.owner}|${g.item}`))}`);
expect('gaps 恰 3 条 require-unprovided／cache:emotion.values',
  nc1.gaps.length === 3
    && nc1.gaps.every((g) => g.kind === 'require-unprovided' && g.item === 'cache:emotion.values')
    && same(nc1.gaps.map((g) => g.owner).slice().sort(), ['affection', 'expression', 'turn-write']),
  '3 条：affection／expression／turn-write｜require-unprovided｜cache:emotion.values',
  JSON.stringify(nc1.gaps));

/* ── 3 NC2 字段级差分 ───────────────────────────────────────────────────────── */
console.log('## 3 NC2（字段级差分）：删唯一逐字读者');
const nc2 = run(base.map((m) => (m.id === 'turn-write'
  ? { ...m, requires: m.requires.filter((r) => r !== 'cache:expression.profile') } : m)));
console.log(`  fieldTerminal = ${JSON.stringify(items(nc2.fieldTerminal ?? []))}`);
expect('删 turn-write 的 cache:expression.profile require ⇒ fieldTerminal 多这一条',
  items(nc2.fieldTerminal ?? []).includes('cache:expression.profile'),
  '含 cache:expression.profile', JSON.stringify(items(nc2.fieldTerminal ?? [])));
const nc2b = run(base.map((m) => (m.id === 'emotion'
  ? { ...m, requires: m.requires.filter((r) => r !== 'cache:appraisal.dims') } : m)));
const noDiff = same(items(nc2b.fieldTerminal ?? []), items(pos.fieldTerminal ?? []));
console.log(`  （记录，不判红）删 emotion 的 cache:appraisal.dims require ⇒ fieldTerminal 差分=${String(!noDiff)}`
  + '（turn-write 也 require 同一格 ⇒ 不是唯一读者）');

/* ── 4 NC3 片区级差分 ───────────────────────────────────────────────────────── */
console.log('## 4 NC3（片区级差分）：删守卫 requires 里的 cache:wall');
const nc3 = run(base.map((m) => (m.id === 'turn-chain'
  ? { ...m, requires: m.requires.filter((r) => r !== 'cache:wall') } : m)));
console.log(`  regionTerminal = ${JSON.stringify(items(nc3.regionTerminal ?? []))}`);
console.log(`  terminal.length = ${String(nc3.terminal.length)}`);
expect('cache:wall.decision 从 fieldTerminal 挪进 regionTerminal',
  items(nc3.regionTerminal ?? []).includes('cache:wall.decision')
    && !items(nc3.fieldTerminal ?? []).includes('cache:wall.decision'),
  'regionTerminal 含 cache:wall.decision 且 fieldTerminal 不含',
  `region=${JSON.stringify(items(nc3.regionTerminal ?? []))} field=${JSON.stringify(items(nc3.fieldTerminal ?? []))}`);
expect('terminal 总数仍 4（片区级与字段级是同一集合的两列）', nc3.terminal.length === 4, '4', String(nc3.terminal.length));

/* ── 5 结论 ─────────────────────────────────────────────────────────────────── */
console.log('## 5 结论');
if (failures.length > 0) {
  console.log(`H51 REGION CONSUMERS FAIL：${String(failures.length)} 条不符 → ${failures.join('；')}`);
  process.exit(1);
}
console.log('H51 REGION CONSUMERS PASS：terminal 4＝region 1＋field 3；gaps 0；NC1 真红；NC2／NC3 差分如实');
process.exit(0);
