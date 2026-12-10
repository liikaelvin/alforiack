#!/usr/bin/env node
/**
 * app/selfcheck/check-miss-init15.mjs —— 未见211·初始化/人格（第十五组）机检（单进程；只读）
 *
 * 被测＝源件三件（**直接读源** `.ts`，**不读** `dist`）：
 * `core/init/{core-memory-question-pending,initial-memory-metadata-pending,checklist-missing-scopes}.ts`。
 * 去型别用项目自带 `typescript`（`transpileModule`），不手写正则。
 * 另含**引用逐字面**：把三件声明的资产引文与 `初始化清单.md` 原文对照（归一化＝去空白与强调符／表线／引号／反引号），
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
  coreq: join(app, 'src/core/init/core-memory-question-pending.ts'),
  meta: join(app, 'src/core/init/initial-memory-metadata-pending.ts'),
  scope: join(app, 'src/core/init/checklist-missing-scopes.ts'),
};

const fails = [];
const notes = [];
const norm = (s) =>
  String(s)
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
    console.error(`[check-miss-init15] 前置不满足:${err.message}`);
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
  { key: 'coreq', name: 'nc-初始条目进了核心记忆表仍过', mutate: (s) => hole(s, 'if (choice !== RULING_ON_CORE_MEMORY) {'),
    run: (m) => m.assertInitialEntriesNotCore('进') },
  { key: 'coreq', name: 'nc-把待裁当开放项仍过', mutate: (s) => hole(s, 'if (implementedAsOpen) {'),
    run: (m) => m.assertQuestionNotOpenAnyMore(true) },
  { key: 'meta', name: 'nc-无初始条目却给了元数据槽位仍过', mutate: (s) => hole(s, 'if (slots.length !== 0) {'),
    run: (m) => m.assertNoMetadataWithoutInitialEntries(['情绪指纹']) },
  { key: 'meta', name: 'nc-缺遗忘度仍过', mutate: (s) => hole(s, 'if (missing.length > 0) {'),
    run: (m) => m.assertMetadataDefinedIfRemembered(['情绪指纹', '激活值']) },
  { key: 'meta', name: 'nc-自行定元数据来源仍过', mutate: (s) => hole(s, 'if (claimedSettled)'),
    run: (m) => m.assertMetadataSourceStillOpen(true) },
  { key: 'scope', name: 'nc-缺项多一样仍过', mutate: (s) => hole(s, 'if (got !== want) {'),
    run: (m) => m.assertMissingScopes(['她活在什么地方', '从什么时候开始', '之前发生过什么', '她的口味']) },
  { key: 'scope', name: 'nc-把无起点当连续仍过', mutate: (s) => hole(s, 'if (treatedAsContinuous) {'),
    run: (m) => m.assertStartIsRequired(true) },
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
  console.log(`[check-miss-init15 --nc] 挖空后静默数=${silent}（期望 ${NC.length}）`);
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

// ── A：§3.3 关键一问（L101／L103／L107／L108／L110／L111 ＋ 裁决 L182）──────────
const cq = await load('coreq');
notes.push(`A1 问=${cq.CORE_MEMORY_QUESTION}；两选=${cq.CORE_MEMORY_CHOICES.join('/')}；裁决=${cq.RULING_ON_CORE_MEMORY}`);
if (cq.CORE_MEMORY_QUESTION !== '初始的那几条,进不进核心记忆表') fails.push('A1:L101 问题应逐字');
if (cq.GROWTH_IS_FUNCTION_OF_CORE !== '核心记忆表是「最深的 ≤ 5 条」,而成长值 = 它的函数。') fails.push('A1:L103 应逐字');
if (cq.CORE_MEMORY_CHOICES.join(',') !== '不进,进') fails.push('A1:L107／L108 两选应逐字');
if (cq.CORE_MEMORY_CONSEQUENCES.不进 !== '成长值 = 0 → 实际底色 = 基础值。她一出生就是"未成长"的,自洽') fails.push('A1:L107 后果应逐字');
if (cq.CORE_MEMORY_CONSEQUENCES.进 !== '她一出生就带着成长 —— 而那意味着"她已经被过去塑造过"') fails.push('A1:L108 后果应逐字');
if (cq.START_IS_THE_STAKE !== '她的起点是"空白"还是"已经有分量"') fails.push('A1:L110 应逐字');
if (cq.QUESTION_REGISTERED_OPEN !== '本文不裁,登记为待裁') fails.push('A1:L111 应逐字');
if (cq.RULING_ON_CORE_MEMORY !== '不进') fails.push('A1:L182 裁决应逐字「不进」');
if (cq.assertInitialEntriesNotCore('不进') !== '不进') fails.push('A1:「不进」正样本未通过');
if (cq.assertQuestionNotOpenAnyMore(false) !== '不进') fails.push('A1:已裁的正样本未通过');
expectThrow('A-1 初始条目进了核心记忆表', () => cq.assertInitialEntriesNotCore('进'));
expectThrow('A-2 仍把 L111 当可自选的开放项', () => cq.assertQuestionNotOpenAnyMore(true));

// ── B：§3.3 初始记忆元数据（L113／L115／L119–L121／L123–L125）──────────────────
const md = await load('meta');
notes.push(`B1 问=${md.METADATA_QUESTION}；三行=${md.INITIAL_METADATA_ROWS.map((r) => r.field).join('/')}`);
if (md.METADATA_QUESTION !== '初始记忆条目的元数据从哪来') fails.push('B1:L113 应逐字');
if (md.EVERY_MEMORY_CARRIES.join(',') !== '情绪指纹,激活值,情感强度') fails.push('B1:L115 正文三样应逐字');
if (md.INITIAL_METADATA_ROWS.length !== 3) fails.push(`B1:L117–L121 应恰 3 行，读到 ${md.INITIAL_METADATA_ROWS.length}`);
if (md.INITIAL_METADATA_ROWS[0].source !== '⚠️ 是"她现在读它时的情绪",还是"当时的情绪"?两者不同') fails.push('B1:L119 应逐字');
if (!md.INITIAL_METADATA_ROWS[1].source.includes('没有"写入时刻"')) fails.push('B1:L120 应含「没有"写入时刻"」');
if (md.INITIAL_METADATA_ROWS[2].source !== '同上') fails.push('B1:L121 应逐字「同上」');
if (md.METADATA_STILL_OPEN !== '登记为待裁') fails.push('B1:L125 应逐字');
if (md.assertNoMetadataWithoutInitialEntries([]).length !== 0) fails.push('B2:无初始条目的正样本未通过');
if (md.assertMetadataDefinedIfRemembered(['情绪指纹', '激活值', '遗忘度']).length !== 3) fails.push('B2:三样齐的正样本未通过');
if (md.assertMetadataSourceStillOpen(false) !== '登记为待裁') fails.push('B2:未裁的正样本未通过');
expectThrow('B-1 无初始条目却给了元数据槽位', () => md.assertNoMetadataWithoutInitialEntries(['情绪指纹']));
expectThrow('B-2 选了「她记得」但缺遗忘度', () => md.assertMetadataDefinedIfRemembered(['情绪指纹', '激活值']));
expectThrow('B-3 自行把元数据来源当已裁', () => md.assertMetadataSourceStillOpen(true));

// ── C：§一 缺项与起点命题（L12／L13／L19／L21／L25／L26／L27）──────────────────
const sc = await load('scope');
notes.push(`C1 只初始化=${sc.ONLY_SELF_IS_INITIALIZED}；缺项=${sc.MISSING_INIT_SCOPES.join('/')}`);
if (sc.ONLY_SELF_IS_INITIALIZED !== '角色初始化 现在只初始化「她是一个什么样的人」') fails.push('C1:L12 应逐字');
if (sc.MISSING_INIT_SCOPES.join(',') !== '她活在什么地方,从什么时候开始,之前发生过什么') fails.push('C1:L13 三样应逐字');
if (sc.WORLD_SYSTEM_ONLY_SAYS !== '只需一行锚点:(段序号 k₀, 起始小时 h₀, 天气 w₀)') fails.push('C1:L19 应逐字');
if (sc.START_DECIDES_HER_TODAY !== '它决定了她的"今天"有没有"昨天"。') fails.push('C1:L25 应逐字');
if (sc.STATELESS_IS_FAKE_SNAPSHOT !== '一份没有起点的状态,就是一个伪装成连续性的快照。') fails.push('C1:L27 应逐字');
if (sc.assertMissingScopes(sc.MISSING_INIT_SCOPES).length !== 3) fails.push('C2:三样缺项的正样本未通过');
if (sc.assertStartIsRequired(false) !== sc.START_DECIDES_HER_TODAY) fails.push('C2:有起点的正样本未通过');
expectThrow('C-1 缺项多登记一样', () => sc.assertMissingScopes(['她活在什么地方', '从什么时候开始', '之前发生过什么', '她的口味']));
expectThrow('C-2 缺项少登记一样', () => sc.assertMissingScopes(['她活在什么地方']));
expectThrow('C-3 把没有起点的状态当连续', () => sc.assertStartIsRequired(true));

// ── Q：引用逐字面（资产原句 vs 初始化清单.md）＋不许命中的改字引文 ──────────────
const CITE = [
  [12, '> ### `角色初始化` 现在只初始化「**她是一个什么样的人**」,'],
  [13, '> ### 没有初始化「**她活在什么地方**」「**从什么时候开始**」「**之前发生过什么**」。'],
  [15, '**证据:全库「初始化」出现 300 多次,而 `世界系统` 里 —— 零。**'],
  [19, '> | 持久化 | **只需一行锚点**:`(段序号 k₀, 起始小时 h₀, 天气 w₀)` |'],
  [21, '**—— 而 `k₀ / h₀ / w₀` 从哪来,没人管。**'],
  [25, '> **它决定了她的"今天"有没有"昨天"。**'],
  [26, '> **而「她的今天是否依赖于昨天」—— 正是本项目的核心命题之二。**'],
  [27, '> **一份没有起点的状态,就是一个伪装成连续性的快照。**'],
  [101, '### ★ 关键一问:初始的那几条,进不进**核心记忆表**?'],
  [103, '**核心记忆表是「最深的 ≤ 5 条」,而成长值 = 它的函数。**'],
  [107, '| **不进** | 成长值 = 0 → 实际底色 = 基础值。**她一出生就是"未成长"的,自洽** |'],
  [108, '| **进** | 她**一出生就带着成长** —— 而那意味着"她已经被过去塑造过" |'],
  [110, '> **两种都讲得通,而它决定的是:她的起点是"空白"还是"已经有分量"。**'],
  [111, '> **⚠️ 本文不裁,登记为待裁。**'],
  [113, '### 另一个必须写清的:**初始记忆条目的元数据从哪来**'],
  [115, '**每条记忆都带情绪指纹、激活值、情感强度。而初始的那几条:**'],
  [119, '| **情绪指纹** | ⚠️ 是"她**现在**读它时的情绪",还是"**当时**的情绪"?**两者不同** |'],
  [120, '| **激活值** | 若按 ACT-R,新写入的激活值由情感强度决定 —— **那初始的几条没有"写入时刻"** |'],
  [121, '| **遗忘度** | 同上 |'],
  [123, '> **这三样在"从零开始"时都没问题(没有初始条目)。**'],
  [124, '> **而一旦用户选了"她记得",它们就必须有定义。**'],
  [125, '> **⚠️ 登记为待裁。**'],
  [182, '| **一** | **初始那几条进不进核心记忆表** | ✅ **不进** —— 记忆库有初始条目,**核心记忆表为空** |'],
];
let citeMiss = 0;
for (const [line, quote] of CITE) {
  if (!norm(at(line)).includes(norm(quote))) {
    fails.push(`Q:初始化清单.md L${line} 未含引文「${String(quote).slice(0, 24)}」`);
    citeMiss += 1;
  }
}
notes.push(`Q1 引用逐字面命中 ${CITE.length - citeMiss}/${CITE.length}`);
if (norm(at(107)).includes(norm('| **不进** | 成长值 = 1 → 实际底色 = 基础值。**她一出生就是"已成长"的,自洽** |'))) {
  fails.push('Q:负控制失效——改字引文竟命中');
} else {
  notes.push('PASS Q-nc 改字引文（L107 成长值 0→1、未成长→已成长）⇒ 不命中（比对器会红）');
}

// ── W：写入口仍恰 5 条（只读；本单未新增写入口）──────────────────────────
const api = readFileSync(join(app, 'src/adapters/ui-api.ts'), 'utf8');
const start = api.indexOf('export const WRITE_ACTIONS');
const block = api.slice(start, api.indexOf('];', start));
const writes = [...block.matchAll(/'POST \/[\w/-]+'/gu)].map((x) => x[0]);
notes.push(`W1 写入口= ${writes.length} 条`);
if (writes.length !== 5) fails.push(`W1:写入口应恰 5 条，读到 ${writes.length}`);

if (fails.length > 0) {
  console.error(`[check-miss-init15] failed=${fails.length}`);
  for (const f of fails) console.error(`FAIL ${f}`);
  process.exit(1);
}
console.log(notes.join('\n'));
console.log(`[check-miss-init15] failed=0（断言 ${notes.filter((n) => n.startsWith('PASS')).length} 条负控制真报错）`);
