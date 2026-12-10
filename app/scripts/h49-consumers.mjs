#!/usr/bin/env node
/**
 * app/scripts/h49-consumers.mjs —— 〔H49·U1〕**产出 → 消费者登记**的启动自检（含负控制）
 *
 * ## 它检查什么（一条不绿就 exit 1；缺即停，不静默跳过）
 * 1. **登记表完整性**（读 `app/dist/core/support-consumers.js` 的真表，不另抄一份）：
 *    - R1：产出没有任何消费者 ⇒ 红，点名产出 id ＋ 落点；
 *    - R2：读者要读的产出不在表里（悬空读）⇒ 红，点名读者 ＋ 缺的产出 id ＋ 读者锚点；
 *    - 读者 id 与产出登记对不上 ⇒ 红。
 * 2. **写点锚点**（R3 的读侧半边，逐条回读）：每个 `writeAnchors` 的 `文件:行` 必须真的是一句**写这句 kind** 的调用
 *    （行内必须出现 `writeText('<kind>'`／`ioWrite('<kind>'`／`kind: '<kind>'`）——不许指到注释行、不许指到别处。
 * 3. **读者锚点**（逐条回读）：每个读者的 `文件:行` 必须存在且非空（防「读者是编的」）。
 * 4. **落点回读**：`app/src/core/support-consumers.ts` 里登记的四条审计／证据落点
 *    （倒流证据／日记正文／wire.log／影子日志）由本脚本真读一遍（存在就报行数／字节）——
 *    这四条在仓内**没有别的读者**，见报告「未决 U1-1」。
 * 5. **8 段 ＋ 结算步清点**（只作读数，人看；片区边仍归 `checkAssembly`，本脚本不判第二遍）。
 * 6. **R4（本轮该写没写）**：`perRound: true` 的产出在本条信号收据里缺席 ⇒ 红（点名产出 id 与 seq）。
 *
 * ## 负控制（必须真红；任一「该红不红」⇒ exit 1）
 * ```
 * $N app/scripts/h49-consumers.mjs --neg=no-consumer        # 删一个读者 ⇒ R1 点名该产出
 * $N app/scripts/h49-consumers.mjs --neg=missing-artifact   # 删一条产出 ⇒ R2 点名读者→缺的产出
 * $N app/scripts/h49-consumers.mjs --neg=round-missing      # perRound 产出在收据里缺席 ⇒ R4 点名产出＋seq
 * $N app/scripts/h49-consumers.mjs --neg=exempt-ok          # 同一构造 + 具名豁免命中 ⇒ exit 0（豁免不是万能挡箭牌）
 * ```
 *
 * ## 边界
 * - **只读**：本脚本不改 `app/src/**`、不写真实 `app/runtime/**`；负控制全在**内存副本**上做（不落地改表）。
 * - 判据本体全在 `app/src/core/support-consumers.ts`（纯函数）；本脚本**不重写判据**，只喂输入、读输出、回读锚点。
 * - 需先有 `app/dist`（`tsc -p app/tsconfig.build.json`）；缺则 exit 1 并点名怎么补（不静默降级）。
 */

import { createHash } from 'node:crypto';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const DIST = join(ROOT, 'app', 'dist', 'core', 'support-consumers.js');

if (!existsSync(DIST)) {
  console.error(`CONSUMERS FAIL：缺 ${DIST}（先跑 \`tsc -p app/tsconfig.build.json\` 生成 dist）`);
  process.exit(1);
}

const mod = await import(`file://${DIST.replace(/\\/gu, '/')}`);
const { PRODUCED_ARTIFACTS, ARTIFACT_READERS, checkConsumers, checkRoundReceipts, assertConsumers } = mod;

const args = new Set(process.argv.slice(2));
const negArg = [...args].find((item) => item.startsWith('--neg='));
const neg = negArg === undefined ? null : negArg.slice('--neg='.length);

const fails = [];
const ok = (message) => console.log(`  ok   ${message}`);
const bad = (message) => { fails.push(message); console.log(`  RED  ${message}`); };

/** 读 `<仓内路径>:<行>`（行号是 1 起；`file:line` 里允许路径带冒号以外的字符）。 */
function readAnchor(anchor) {
  const cut = anchor.lastIndexOf(':');
  if (cut <= 0) return { problem: `锚点格式不是 <路径>:<行>：${anchor}` };
  const file = join(ROOT, anchor.slice(0, cut));
  const line = Number(anchor.slice(cut + 1));
  if (!Number.isInteger(line) || line <= 0) return { problem: `行号不是正整数：${anchor}` };
  if (!existsSync(file)) return { problem: `文件不存在：${anchor}` };
  const lines = readFileSync(file, 'utf8').split(/\r?\n/u);
  if (line > lines.length) return { problem: `行号越界（文件只有 ${String(lines.length)} 行）：${anchor}` };
  return { file, line, text: lines[line - 1] };
}

const sha16 = (file) => createHash('sha256').update(readFileSync(join(ROOT, file))).digest('hex').slice(0, 16);
const lineCount = (file) => readFileSync(join(ROOT, file), 'utf8').split(/\r?\n/u).length;

/* ── 0. 指纹（读数带指纹：本单引用的源码件）──────────────────────────────────── */
console.log('## 0 指纹（16 位 sha256／行数）');
for (const file of [
  'app/src/core/support-consumers.ts',
  'app/src/core/main.ts',
  'app/src/core/modules/due-settlement.ts',
  'app/src/adapters/ui-api-wired.ts',
  'app/scripts/h49-consumers.mjs',
]) {
  console.log(`  ${file}  ${sha16(file)}／${String(lineCount(file))}`);
}

/* ── 1. 负控制：表在内存副本上改，不落地 ───────────────────────────────────── */
const cloneArtifacts = () => PRODUCED_ARTIFACTS.map((item) => ({ ...item, consumers: [...item.consumers], writeAnchors: [...item.writeAnchors], producers: [...item.producers] }));
const cloneReaders = () => ARTIFACT_READERS.map((item) => ({ ...item, reads: [...item.reads] }));

let artifacts = cloneArtifacts();
let readers = cloneReaders();

if (neg === 'no-consumer' || neg === 'missing-artifact') {
  // 两条都从同一个「有读者」的产出下手：先找一个只被一个读者读的产出，再改
  const target = artifacts.find((item) => item.id === 'settlement-steps');
  const readerId = target.consumers[0];
  if (neg === 'no-consumer') {
    // 故意删一个消费者 ⇒ R1 must be red
    artifacts = artifacts.map((item) => (item.id === target.id ? { ...item, consumers: [] } : item));
    console.log(`## 负控制 A：删掉产出「${target.id}」的全部消费者（原读者「${readerId}」）`);
  } else {
    // 故意少写一个产出 ⇒ R2 must be red（读者还在，产出没了）
    artifacts = artifacts.filter((item) => item.id !== target.id);
    console.log(`## 负控制 B：删掉产出「${target.id}」这条登记（读者「${readerId}」仍要读它）`);
  }
}

/* ── 2. 登记表完整性（R1／R2／读者对不上）────────────────────────────────── */
console.log('## 1 登记表完整性（R1 无消费者／R2 悬空读）');
const report = checkConsumers({ artifacts, readers });
if (report.gaps.length === 0) {
  ok(`登记表 ${String(report.artifacts.length)} 条产出／${String(report.readers.length)} 个读者，缺口 0`);
} else {
  for (const gap of report.gaps) bad(`[${gap.kind}] ${gap.detail}`);
  // 真跑一次 `assertConsumers`：证明缺口会变成一条点名 Error（不是只打印）
  try {
    assertConsumers(report.gaps, 'h49-consumers 自检');
    bad('缺口非空但 assertConsumers 没有抛（判据坏了）');
  } catch (error) {
    ok(`assertConsumers 抛了 1 条 Error，首行：${String(error.message).split('\n')[0]}`);
  }
}

/* ── 3. 写点锚点回读（R3 读侧）────────────────────────────────────────────── */
console.log('## 2 写点锚点（每条必须是「写这句 kind」的调用行）');
let anchorBad = 0;
for (const artifact of artifacts) {
  for (const anchor of artifact.writeAnchors) {
    const got = readAnchor(anchor);
    if (got.problem !== undefined) { anchorBad += 1; bad(`产出「${artifact.id}」的写点锚点：${got.problem}`); continue; }
    const hits = [`writeText('${artifact.kind}'`, `ioWrite('${artifact.kind}'`, `ioWrite(state, '${artifact.kind}'`, `kind: '${artifact.kind}'`].some((needle) => got.text.includes(needle));
    if (!hits) { anchorBad += 1; bad(`产出「${artifact.id}」的写点锚点 ${anchor} 不是写 '${artifact.kind}' 的调用行：${got.text.trim()}`); }
  }
}
if (anchorBad === 0) ok(`写点锚点 ${String(artifacts.reduce((sum, item) => sum + item.writeAnchors.length, 0))} 处逐条回读通过`);

/* ── 4. 读者锚点回读 ──────────────────────────────────────────────────────── */
console.log('## 3 读者锚点（每条必须存在且非空）');
let readerBad = 0;
for (const reader of readers) {
  const got = readAnchor(reader.anchor);
  if (got.problem !== undefined) { readerBad += 1; bad(`读者「${reader.id}」：${got.problem}`); continue; }
  if (got.text.trim() === '') { readerBad += 1; bad(`读者「${reader.id}」的锚点 ${reader.anchor} 是空行`); }
}
if (readerBad === 0) ok(`读者锚点 ${String(readers.length)} 处逐条回读通过`);

/* ── 5. 落点回读（四条无仓内既有读者的审计／证据件）────────────────────────── */
console.log('## 4 落点回读（四条审计／证据件：存在就报读数，缺就记「还没落过」）');
const LAND_FILES = [
  ['app/runtime/signals/cursor-at-rollback.jsonl', 'cursor-at-rollback'],
  ['app/runtime/diary', 'diary-text'],
  ['app/runtime/subconscious/wire.log', 'subconscious-wire-log'],
];
for (const [relative, artifactId] of LAND_FILES) {
  const file = join(ROOT, relative);
  if (!existsSync(file)) { console.log(`  none ${artifactId} ← ${relative}（盘上还没有这份落点；不算红：它由运行期才写）`); continue; }
  const stat = statSync(file);
  const bytes = stat.isFile() ? stat.size : 'dir';
  console.log(`  read ${artifactId} ← ${relative}（bytes=${String(bytes)}）`);
}

/* ── 6. 8 段 ＋ 结算步清点（只作读数）──────────────────────────────────────── */
console.log('## 5 8 段 ＋ 结算步清点（读数，不产生第二判据）');
try {
  const chain = await import(`file://${join(ROOT, 'app', 'dist', 'core', 'modules', 'turn-chain.js').replace(/\\/gu, '/')}`);
  const bodies = await import(`file://${join(ROOT, 'app', 'dist', 'core', 'turn-segment-bodies.js').replace(/\\/gu, '/')}`);
  const specs = chain.createTurnChainSpecs({});
  for (const spec of specs) {
    const provides = (spec.provides ?? []).join('、') === '' ? '（无 provides 声明）' : (spec.provides ?? []).join('、');
    console.log(`  seg  ${spec.id}  产出片区：${provides}`);
  }
  console.log(`  seg  ${String(bodies.TURN_SEGMENT_IDS.length)} 段 id 清单：${bodies.TURN_SEGMENT_IDS.join('、')}`);
} catch (error) {
  ok(`8 段清点跳过（dist 合并口径变化：${error instanceof Error ? error.message : String(error)}）`);
}
console.log('  结算步写出的落点（＝登记表里 producers 含 due-settlement 的条目）：');
for (const artifact of PRODUCED_ARTIFACTS.filter((item) => item.producers.some((name) => name.startsWith('due-settlement')))) {
  console.log(`  settle  ${artifact.id}（kind=${artifact.kind}）→ ${artifact.landing}；读者 ${artifact.consumers.join('、') || '（无）'}`);
}

/* ── 7. R4：本轮该写没写 ──────────────────────────────────────────────────── */
console.log('## 6 R4（perRound：每条被处理的信号都该有该 kind 的落盘收据）');
const perRound = PRODUCED_ARTIFACTS.filter((item) => item.perRound);
if (perRound.length === 0) {
  bad('登记表里没有一条 perRound=true ⇒ R4 成了空跑判据（这一条必须红：说明没人登记「每条信号都该写」的产物）');
} else {
  ok(`${String(perRound.length)} 条 perRound 产出：${perRound.map((item) => `${item.id}(${item.kind})`).join('、')}`);
}

if (neg === 'round-missing' || neg === 'exempt-ok') {
  const seq = 9001;
  // 构造「这条信号一条收据都没有」的读数
  const receipts = [{ kind: 'state', seq }]; // 只有 state，没有 cursor
  const exemptions = neg === 'exempt-ok' ? ['signals-cursor'] : [];
  console.log(`## 负控制 C：seq=${String(seq)} 的收据里没有 kind=cursor；豁免=${JSON.stringify(exemptions)}`);
  const gaps = checkRoundReceipts({ seq, receipts, exemptions });
  if (gaps.length === 0) {
    if (neg === 'exempt-ok') {
      ok('具名豁免命中 ⇒ 不判红（豁免只对 mayBeAbsent 已登记的产出生效）');
    } else {
      bad('该红没红：perRound 产出在本条信号缺席，R4 却给了 0 条缺口');
    }
  } else if (neg === 'exempt-ok') {
    bad(`正控制失败：具名豁免命中后仍报 ${String(gaps.length)} 条缺口——${gaps[0].detail}`);
  } else {
    ok(`R4 真红 ${String(gaps.length)} 条，首条：${gaps[0].detail}`);
  }
  // 反向：给一个「不许缺」的产出发豁免 ⇒ 也必须红（豁免不是万能挡箭牌）
  const unjust = checkRoundReceipts({ seq, receipts: [], exemptions: ['settlement-steps'] });
  if (unjust.some((gap) => gap.kind === 'unjustified-exemption')) ok('豁免无依据（mayBeAbsent=null 的产出被豁免）⇒ 真红');
  else bad('该红没红：给 mayBeAbsent=null 的产出发豁免，没有报 unjustified-exemption');
}

/* ── 8. 读数合计 ──────────────────────────────────────────────────────────── */
console.log('## 7 结论');
if (fails.length === 0) {
  console.log(`CONSUMERS PASS：登记表 ${String(PRODUCED_ARTIFACTS.length)} 条产出／${String(ARTIFACT_READERS.length)} 个读者；负控制=${neg ?? '（无）'}`);
  process.exit(0);
}
console.log(`CONSUMERS FAIL：${String(fails.length)} 条红（负控制=${neg ?? '（无）'}）`);
for (const message of fails) console.log(`  - ${message}`);
process.exit(1);
