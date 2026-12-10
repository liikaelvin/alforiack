#!/usr/bin/env node
/**
 * app/selfcheck/check-miss-init13.mjs —— 未见211·初始化/人格（第十三组）机检（单进程；只读）
 *
 * 被测＝源件三件（**直接读源** `.ts`，**不读** `dist`）：
 * `core/init/{moodless-metadata-infeasible,mood-owner-at-first-recall,no-past-before-first-recall}.ts`。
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
  infeasible: join(app, 'src/core/init/moodless-metadata-infeasible.ts'),
  owner: join(app, 'src/core/init/mood-owner-at-first-recall.ts'),
  past: join(app, 'src/core/init/no-past-before-first-recall.ts'),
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
    console.error(`[check-miss-init13] 前置不满足:${err.message}`);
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
  { key: 'infeasible', name: 'nc-被排除的方案仍过', mutate: (s) => hole(s, 'scheme === INFEASIBLE_METADATA_OPTION'),
    run: (m) => m.assertMetadataSchemeFeasible('当作一直存在、不标情绪') },
  { key: 'infeasible', name: 'nc-问成「要不要元数据」仍过', mutate: (s) => hole(s, 'question !== METADATA_QUESTION_FORM'),
    run: (m) => m.assertMetadataQuestionForm('要不要元数据') },
  { key: 'owner', name: 'nc-用「当时的情绪」仍过', mutate: (s) => hole(s, 'owner !== MOOD_OWNER'),
    run: (m) => m.assertMoodOwner('当时的情绪') },
  { key: 'past', name: 'nc-造时序仍过',
    mutate: (s) => {
      const needle = 'if (buildsTimeline) {';
      if (!s.includes(needle)) throw new Error(`挖空点未命中：${needle}`);
      return s.replace(needle, 'if (false) {');
    },
    run: (m) => m.assertNoPrequelTimeline(true) },
  { key: 'past', name: 'nc-说「初始化时生成过去」仍过', mutate: (s) => hole(s, 'when !== PAST_GENERATED_AT'),
    run: (m) => m.assertPastGeneratedAt('初始化') },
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
  console.log(`[check-miss-init13 --nc] 挖空后静默数=${silent}（期望 ${NC.length}）`);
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

// ── A：§5.2「先把一条不可行排除掉」（L206／L208／L209／L211）──────────────
const inf = await load('infeasible');
notes.push(`A1 被排除=${inf.INFEASIBLE_METADATA_OPTION}；链条=${inf.INFEASIBLE_METADATA_CHAIN.join(' → ')}`);
notes.push(`A2 问题形态=${inf.METADATA_QUESTION_FORM}（不是「${inf.METADATA_QUESTION_NOT}」）`);
if (inf.INFEASIBLE_METADATA_OPTION !== '当作一直存在、不标情绪') fails.push('A1:L208 被排除的方案应逐字');
const CHAIN = ['没有情绪指纹', '情感强度为 0', '激活值最低', '永远不会被检索到', '等于不存在'];
if (inf.INFEASIBLE_METADATA_CHAIN.length !== CHAIN.length) fails.push(`A1:L209 链条应恰 ${CHAIN.length} 步`);
if (inf.INFEASIBLE_METADATA_CHAIN.join(',') !== CHAIN.join(',')) fails.push('A1:L209 链条五步应与资产逐字同序');
if (inf.METADATA_QUESTION_FORM !== '它什么时候产生') fails.push('A2:L211 问题形态应逐字「它什么时候产生」');
if (inf.METADATA_QUESTION_NOT !== '要不要元数据') fails.push('A2:L211 被否的问题应逐字「要不要元数据」');
if (inf.assertMetadataSchemeFeasible('统一初始激活值') !== '统一初始激活值') fails.push('A-1 合法方案未通过');
if (inf.assertMetadataQuestionForm('它什么时候产生') !== '它什么时候产生') fails.push('A-1 合法问题形态未通过');
expectThrow('A-2 用被排除的方案', () => inf.assertMetadataSchemeFeasible('当作一直存在、不标情绪'));
expectThrow('A-3 问成「要不要元数据」', () => inf.assertMetadataQuestionForm('要不要元数据'));
expectThrow('A-4 问题形态含混', () => inf.assertMetadataQuestionForm('什么时候'));

// ── B：§5.2 表行「用谁的情绪」＝她此刻的（L220）────────────────────────────
const own = await load('owner');
notes.push(`B1 行名=${own.MOOD_OWNER_ROW}；取值=${own.MOOD_OWNER}；不是=${own.MOOD_OWNER_NOT}`);
if (own.MOOD_OWNER_ROW !== '用谁的情绪') fails.push('B1:L220 行名应逐字「用谁的情绪」');
if (own.MOOD_OWNER !== '她此刻的情绪') fails.push('B1:L220 取值应逐字「她此刻的情绪」');
if (own.MOOD_OWNER_NOT !== '当时') fails.push('B1:L220 被否的应逐字「当时」');
if (own.assertMoodOwner('她此刻的情绪') !== '她此刻的情绪') fails.push('B1:正样本未通过');
expectThrow('B-2 用「当时的情绪」', () => own.assertMoodOwner('当时的情绪'));
expectThrow('B-3 用「她当时的情绪」', () => own.assertMoodOwner('她当时的情绪'));
expectThrow('B-4 给空串', () => own.assertMoodOwner(''));

// ── C：§5.2「她没有过去」（L225／L227／L229）──────────────────────────────
const past = await load('past');
notes.push(`C1 句子=${past.NO_PAST_SENTENCE}；生成于=${past.PAST_GENERATED_AT}`);
if (past.NO_PAST_SENTENCE !== '她没有过去 —— 她的过去是在「第一次想起」那一刻生成的。') fails.push('C1:L227 句子应逐字');
if (past.NO_TIMELINE_NEEDED !== '不需要造一段时序') fails.push('C1:L229 应逐字「不需要造一段时序」');
if (past.NO_ORDERING_QUESTION !== '第 3 条发生在第 1 条之后吗') fails.push('C1:L229 引文应逐字');
if (past.PAST_GENERATED_AT !== '第一次想起') fails.push('C1:L227 生成时机应逐字「第一次想起」');
if (past.assertNoPrequelTimeline(false) !== past.NO_PAST_SENTENCE) fails.push('C1:不造时序的正样本未通过');
if (past.assertPastGeneratedAt('第一次想起') !== '第一次想起') fails.push('C1:生成时机的正样本未通过');
expectThrow('C-2 要造时序', () => past.assertNoPrequelTimeline(true));
expectThrow('C-3 说「初始化时生成过去」', () => past.assertPastGeneratedAt('初始化'));
expectThrow('C-4 给空串当时机', () => past.assertPastGeneratedAt(''));

// ── Q：引用逐字面（源件声明的资产引文 vs 初始化清单.md 原文）──────────────
const CITE = [
  [206, '**先把一条不可行排除掉:**'],
  [208, '> **"当作一直存在、不标情绪"是走不通的 ——**'],
  [209, '> **记忆的检索靠情绪匹配:没有情绪指纹 → 情感强度为 0 → 激活值最低 → 永远不会被检索到 → 等于不存在。**'],
  [211, '**所以真正的选择不是"要不要元数据",而是"它什么时候产生"。**'],
  [220, '| **用谁的情绪** | **她**此刻**的情绪**,不是"当时"的 |'],
  [225, '> ### ★ 而由此得到一句必须写进文档的话'],
  [227, '> **她没有过去 —— 她的过去是在「第一次想起」那一刻生成的。**'],
  [229, '**这一句把它整件事变简单了:不需要造一段时序,不需要回答"第 3 条发生在第 1 条之后吗"。**'],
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
if (norm(at(227)).includes(norm('> **她没有过去 —— 她的过去是在「第一次想起」那一刻之前生成的。**'))) {
  fails.push('Q:负控制失效——改字引文竟命中');
} else {
  notes.push('PASS Q-nc 改字引文（L227 那一刻生成→那一刻之前生成）⇒ 不命中（比对器会红）');
}

// ── W：写入口仍恰 5 条（只读；本单未新增写入口）────────────────────────────
const api = readFileSync(join(app, 'src/adapters/ui-api.ts'), 'utf8');
const start = api.indexOf('export const WRITE_ACTIONS');
const block = api.slice(start, api.indexOf('];', start));
const writes = [...block.matchAll(/'POST \/[\w/-]+'/gu)].map((x) => x[0]);
notes.push(`W1 写入口= ${writes.length} 条`);
if (writes.length !== 5) fails.push(`W1:写入口应恰 5 条，读到 ${writes.length}`);

if (fails.length > 0) {
  console.error(`[check-miss-init13] failed=${fails.length}`);
  for (const f of fails) console.error(`FAIL ${f}`);
  process.exit(1);
}
console.log(notes.join('\n'));
console.log(`[check-miss-init13] failed=0（断言 ${notes.filter((n) => n.startsWith('PASS')).length} 条负控制真报错）`);
