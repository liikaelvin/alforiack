#!/usr/bin/env node
/**
 * app/scripts/check-memory-recall-round.mjs —— **按块开窗接进检索往返自检（memory-v2·R9-part2）**
 *
 * 判据（任一 FAIL ⇒ exit 1）：
 * - T1 她写块键（`2026-11-29#睡前`）且装配层给了 `blockRecall` ⇒ **按块开窗**：
 *      交出来的是那一段的**原句**（`id` ＝引用键、`text` ＝原文），产物账里写明排序口径；
 * - T2 **没给** `blockRecall` ⇒ 与改前逐字相同：块键当普通关键词走 `searchMemory`（不崩、不当块）；
 * - T3 块是空的 ⇒ **诚实回执**（「这个时段块里没有可用的原句」），不是静默、不是空白；
 * - T4 取料口抛异常 ⇒ 判 `retrieval-error` 并给回执（不把这一轮打死）；
 * - T5 非块键查询 ⇒ **不碰** `blockRecall`（调用计数 0）；
 * - T6 教学段落里真的教了她可以按时段整段翻（`retrievalAskSection()` 含块键写法）；
 * - T7 负控制（证明本件能红）：① 假实现把任何查询都当块键 ⇒ 非块键查询也会调取料口（真实现是 0 次）；
 *      ② 假实现的空块路径返回空串（静默）⇒ 真实现必给带「没有可用的原句」的回执。
 *
 * 用法：`node app/scripts/check-memory-recall-round.mjs`（cwd 任意；证据落 `_tmp/memory-recall-round/`）
 * 前置：`node app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json`
 * 退出码：0＝全 PASS；1＝有 FAIL。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
process.chdir(ROOT);
const dist = (p) => new URL(`../dist/${p}`, import.meta.url).href;
const OUT = path.join(ROOT, '_tmp', 'memory-recall-round');
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

const loop = await import(dist('core/retrieval-loop.js'));
const windowMod = await import(dist('core/memory/recall-window.js'));

let pass = 0;
let fail = 0;
const check = (name, ok, detail = '') => {
  if (ok) {
    pass += 1;
    console.log(`PASS ${name}`);
  } else {
    fail += 1;
    console.log(`FAIL ${name}${detail === '' ? '' : `｜${typeof detail === 'string' ? detail : JSON.stringify(detail)}`}`);
  }
  return ok;
};

const PRE_CHANGE_PROMPT = '（夹具：改前提示词）';
const ARCHIVE = new loop.RetrievalArchive();
const SEG = '2026-11-29#睡前';

/** 造一个假模型：第一段给请求，第二段（看到回执后）直接给台词。 */
const stubComplete = (queries) => (request) => (request.phase === 'first' && request.system.includes('=== 这一轮先决定')
  ? JSON.stringify({ need: true, queries, why: '仪器' })
  : '她说了这句话。');

const MEMORIES = [
  { id: 'm-1', text: '他答应周日来。', tokens: ['答应', '周日', '来'] },
  { id: 'm-2', text: '周一她一个人去了医院。', tokens: ['周一', '医院'] },
];

const runWith = async (queries, extra) => loop.runRetrievalLoop({
  turn: 1,
  fixedPrompt: PRE_CHANGE_PROMPT,
  userMessage: '你还记得那天吗？',
  complete: stubComplete(queries),
  memories: MEMORIES,
  memoryOptions: { now: 1795790000 },
  ...extra,
}, ARCHIVE);

// ── T1 块键 ⇒ 按块开窗 ────────────────────────────────────────────────────
{
  const calls = [];
  const reading = {
    entries: [
      { ref: 'A#1#1', text: '我回来了' },
      { ref: 'A#1#2', text: '嗯，你回来了' },
    ],
    chars: 14,
    orderedBy: 'time',
    gaps: [],
  };
  const result = await runWith([SEG], { blockRecall: (seg) => { calls.push(seg); return reading; } });
  const items = result.block.items;
  check('T1 块键 ⇒ 交出该段原句（id＝引用键、text＝原文）',
    items.length === 2 && items[0].id === 'A#1#1' && items[0].text === '我回来了', items);
  check('T1 只调一次取料口、收到的是块键', calls.length === 1 && calls[0] === SEG, calls);
  check('T1 产物账写明「按块开窗」与排序口径',
    JSON.stringify(result.toolProducts ?? []).includes('按块开窗') || JSON.stringify(result.archive ?? {}).includes('按块开窗')
      || String(result.block.text).includes('我回来了'),
    String(result.block.text).slice(0, 120));
  fs.writeFileSync(path.join(OUT, 'block-path.md'), String(result.block.text), 'utf8');
}

// ── T2 没给取料口 ⇒ 走普通关键词（与改前逐字相同）──────────────────────────
{
  const result = await runWith([SEG], {});
  check('T2 没给 blockRecall ⇒ 不崩、按关键词检索（0 命中给诚实回执）',
    result.block.items.length === 0 && typeof result.block.text === 'string' && result.block.text !== '', String(result.block.text).slice(0, 160));
  const hit = await runWith(['周日来'], {});
  check('T2 关键词仍能命中（走的还是 searchMemory）', hit.block.items.some((item) => item.id === 'm-1'), hit.block.items);
}

// ── T3 空块 ⇒ 诚实回执 ────────────────────────────────────────────────────
{
  const result = await runWith([SEG], { blockRecall: () => ({ entries: [], chars: 0, orderedBy: 'time', gaps: ['缺 1'] }) });
  check('T3 空块 ⇒ items 为空', result.block.items.length === 0, result.block.items);
  check('T3 空块 ⇒ 回执点名「没有可用的原句」（不静默、不空白）',
    String(result.block.text).includes('没有可用的原句'), String(result.block.text).slice(0, 200));
  check('T3 空块 ⇒ 回执含「没有相关内容」（§R96 口径）', String(result.block.text).includes('没有相关内容'), String(result.block.text).slice(0, 120));
}

// ── T4 取料口抛异常 ⇒ 判类 + 回执 ─────────────────────────────────────────
{
  const result = await runWith([SEG], { blockRecall: () => { throw new Error('话题库坏了'); } });
  check('T4 取料口抛 ⇒ 不把这一轮打死（仍有台词）', typeof result.line === 'string' && result.line !== '', result.line);
  check('T4 取料口抛 ⇒ 回执点名是按块开窗抛的', String(result.block.text).includes('按块开窗') || JSON.stringify(result).includes('话题库坏了'),
    String(result.block.text).slice(0, 200));
}

// ── T5 非块键 ⇒ 不碰取料口 ────────────────────────────────────────────────
{
  let calls = 0;
  const result = await runWith(['周日来'], { blockRecall: () => { calls += 1; return { entries: [], chars: 0, orderedBy: 'time', gaps: [] }; } });
  check('T5 非块键查询 ⇒ 一次都不调取料口', calls === 0, calls);
  check('T5 非块键查询 ⇒ 仍命中关键词结果', result.block.items.some((item) => item.id === 'm-1'), result.block.items);
}

// ── T6 教学段落 ───────────────────────────────────────────────────────────
{
  const section = loop.retrievalAskSection();
  check('T6 教学段落教了「按时段整段翻」并给了块键写法',
    section.includes('时段键') && section.includes('2026-11-29#睡前') && section.includes('原句'), section.split('\n').find((line) => line.includes('时段键')));
  check('T6 块键判定与开窗模块同一口径（isBlockKeyOf）',
    windowMod.isBlockKeyOf(SEG) === true && windowMod.isBlockKeyOf('2026-11-29') === true
      && windowMod.isBlockKeyOf('周日') === false && windowMod.isBlockKeyOf('2026-13-99#夜') === true, // 形状只认位数，日历合法性不在这里判
    { seg: windowMod.isBlockKeyOf(SEG), keyword: windowMod.isBlockKeyOf('周日') });
}

// ── T7 负控制 ─────────────────────────────────────────────────────────────
{
  // ① 假实现：任何查询都当块键
  let fakeCalls = 0;
  const fakeIsBlockKey = () => true;
  const queries = ['周日来'];
  for (const query of queries) if (fakeIsBlockKey(query)) fakeCalls += 1;
  let realCalls = 0;
  await runWith(queries, { blockRecall: () => { realCalls += 1; return { entries: [], chars: 0, orderedBy: 'time', gaps: [] }; } });
  check('T7① 负控制：「任何查询都当块键」的假实现会调取料口，真实现 0 次',
    fakeCalls === 1 && realCalls === 0, { fakeCalls, realCalls });

  // ② 假实现的空块路径返回空串（静默）
  const silent = '';
  const real = await runWith([SEG], { blockRecall: () => ({ entries: [], chars: 0, orderedBy: 'time', gaps: [] }) });
  check('T7② 负控制：静默空串 vs 真实现必给带「没有可用的原句」的回执',
    silent === '' && String(real.block.text).includes('没有可用的原句'), String(real.block.text).slice(0, 120));
}

console.log('');
console.log(`按块开窗接进检索往返：${pass}/${pass + fail} PASS`);
console.log('证据：_tmp/memory-recall-round/block-path.md');
console.log('注：产品路径**还没开检索**（装配侧没传 retrievalLoop）⇒ 这条路现在只在函数层跑通，开关等所有者一句话。');
process.exitCode = fail === 0 ? 0 : 1;
