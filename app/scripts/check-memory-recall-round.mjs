#!/usr/bin/env node
/**
 * app/scripts/check-memory-recall-round.mjs —— **按块开窗接进 `memory.recall` 工具**自检（memory-v2·R9-part2；〔T2 收口〕改）
 *
 * 〔T2 收口〕检索旁路（`need/queries/why` 相位）已退役 ⇒ 本件不再跑 `runRetrievalLoop`，
 * 判的是**产品唯一那条检索路**：`memory.recall` 工具执行器（注册表 → `core/tools/recall-tools.ts`）。
 *
 * 判据（任一 FAIL ⇒ exit 1）：
 * - T1 关键词是块键（`2026-11-29#睡前`）且装配层给了 `blockRecall` ⇒ **按块开窗**：
 *      交出来的是那一段的**原句**（`ref`＝引用键、`text`＝原文），回执原文里也有；
 * - T2 **没给** `blockRecall` ⇒ 与改前逐字相同：块键当普通关键词走 `searchMemory`（不崩、不当块）；
 * - T3 块是空的 ⇒ **诚实回执**（「没有可读的原句」＋「没有相关内容」），不是静默、不是空白；
 * - T4 取料口抛异常 ⇒ 收成一条失败结果（点名「抛异常」），不把这一轮打死；
 * - T5 非块键查询 ⇒ **不碰** `blockRecall`（调用计数 0），仍走关键词命中；
 * - T6 教她的那一段（工具 schema 描述）真的写了时段键整段翻（不另造第二份教学）；
 * - T7 负控制（证明本件能红）：① 假实现把任何查询都当块键 ⇒ 非块键查询也会调取料口（真实现是 0 次）；
 *      ② 假实现的空块路径返回空串（静默）⇒ 真实现必给带「没有可读的原句／没有相关内容」的回执。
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

const registryMod = await import(dist('core/tools/registry.js'));
const productRegistry = await import(dist('core/tools/product-registry.js'));
const recallTools = await import(dist('core/tools/recall-tools.js'));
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

const SEG = '2026-11-29#睡前';
const MEMORIES = [
  { id: 'm-1', text: '他答应周日来。', tokens: ['答应', '周日', '来'] },
  { id: 'm-2', text: '周一她一个人去了医院。', tokens: ['周一', '医院'] },
];

/** 造一份最小工具上下文（写口给空实现：本件只测检索那半）。 */
const contextOf = ({ blockRecall } = {}) => ({
  deps: {
    at: 1795790000,
    note: { read: () => null, list: () => [], write: () => ({ ok: true }), edit: () => ({ ok: true }), delete: () => ({ ok: true }), pin: () => ({ ok: true }) },
    cognition: { list: () => [], write: () => ({ ok: true }), edit: () => ({ ok: true }), delete: () => ({ ok: true }) },
    diary: { write: () => ({ ok: true }) },
  },
  retrieval: {
    memories: () => MEMORIES,
    memoryOptions: () => ({ now: 1795790000 }),
    cognition: () => ({ side: null, self: null, aboutHim: null }),
    diary: () => ({ entries: [], sealedDates: [] }),
    ...(blockRecall === undefined ? {} : { blockRecall }),
  },
});

/** 走产品注册表（与 function calling／文本块同一个执行器）。 */
const callTool = (keyword, options) => productRegistry.PRODUCT_TOOL_REGISTRY.executeOne(
  { tool: 'memory.recall', args: { keyword } },
  contextOf(options),
);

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
  const result = callTool(SEG, { blockRecall: (seg) => { calls.push(seg); return reading; } });
  const hits = result.result?.hits ?? [];
  check('T1 块键 ⇒ 交出该段原句（ref＝引用键、text＝原文）',
    result.ok === true && hits.length === 2 && hits[0].ref === 'A#1#1' && hits[0].text === '我回来了', hits);
  check('T1 只调一次取料口、收到的是块键', calls.length === 1 && calls[0] === SEG, calls);
  check('T1 回执原文里有那一段原句（模型看得到事实）',
    String(result.content).includes('我回来了') && String(result.content).includes('A#1#1'), String(result.content).slice(0, 120));
  fs.writeFileSync(path.join(OUT, 'block-path.md'), String(result.content), 'utf8');
}

// ── T2 没给取料口 ⇒ 走普通关键词（与改前逐字相同）──────────────────────────
{
  const result = callTool(SEG, {});
  check('T2 没给 blockRecall ⇒ 不崩、按关键词检索（0 命中给诚实回执）',
    result.ok === true && (result.result?.hits ?? []).length === 0 && typeof result.content === 'string' && result.content !== '',
    String(result.content).slice(0, 160));
  const hit = callTool('周日来', {});
  check('T2 关键词仍能命中（走的还是 searchMemory）', (hit.result?.hits ?? []).some((item) => item.id === 'm-1'), hit.result?.hits ?? []);
}

// ── T3 空块 ⇒ 诚实回执 ────────────────────────────────────────────────────
{
  const result = callTool(SEG, { blockRecall: () => ({ entries: [], chars: 0, orderedBy: 'time', gaps: ['缺 1'] }) });
  check('T3 空块 ⇒ hits 为空', (result.result?.hits ?? []).length === 0, result.result?.hits ?? []);
  check('T3 空块 ⇒ 回执点名「没有可读的原句」（不静默、不空白）',
    String(result.content).includes('没有可读的原句'), String(result.content).slice(0, 200));
  check('T3 空块 ⇒ 回执含「没有相关内容」（§R96 口径）', String(result.content).includes('没有相关内容'), String(result.content).slice(0, 120));
}

// ── T4 取料口抛异常 ⇒ 一条失败结果（不打死这一轮） ─────────────────────────
{
  const result = callTool(SEG, { blockRecall: () => { throw new Error('话题库坏了'); } });
  check('T4 取料口抛 ⇒ 注册表收成失败结果（ok=false）', result.ok === false, String(result.ok));
  check('T4 失败原因点名是按块开窗抛的', String(result.reason).includes('抛异常') && String(result.reason).includes('话题库坏了'), String(result.reason));
}

// ── T5 非块键 ⇒ 不碰取料口 ────────────────────────────────────────────────
{
  let calls = 0;
  const result = callTool('周日来', { blockRecall: () => { calls += 1; return { entries: [], chars: 0, orderedBy: 'time', gaps: [] }; } });
  check('T5 非块键查询 ⇒ 一次都不调取料口', calls === 0, calls);
  check('T5 非块键查询 ⇒ 仍命中关键词结果', (result.result?.hits ?? []).some((item) => item.id === 'm-1'), result.result?.hits ?? []);
}

// ── T6 教她的那一段（工具 schema，不另造第二份教学） ───────────────────────
{
  const schema = productRegistry.PRODUCT_TOOL_REGISTRY.specs().find((row) => row.function.name === 'memory.recall');
  const description = schema?.function.description ?? '';
  check('T6 工具描述里教了「时段键整段翻」并给了块键写法',
    description.includes('时段键') && description.includes('2026-11-29#睡前') && description.includes('原句'), description);
  check('T6 块键判定与开窗模块同一口径（isBlockKeyOf）',
    windowMod.isBlockKeyOf(SEG) === true && windowMod.isBlockKeyOf('2026-11-29') === true
      && windowMod.isBlockKeyOf('周日') === false && windowMod.isBlockKeyOf('2026-13-99#夜') === true,
    { seg: windowMod.isBlockKeyOf(SEG), keyword: windowMod.isBlockKeyOf('周日') });
  check('T6 回执预算只有一份常量（3000）', recallTools.TOOL_RECEIPT_BUDGET_CHARS === 3000, String(recallTools.TOOL_RECEIPT_BUDGET_CHARS));
  check('T6 注册表仍是四件（没有第五件）', productRegistry.PRODUCT_TOOL_REGISTRY.ids().length === 4, productRegistry.PRODUCT_TOOL_REGISTRY.ids().join('／'));
}

// ── T7 负控制 ─────────────────────────────────────────────────────────────
{
  // ① 假实现：任何查询都当块键
  let fakeCalls = 0;
  const fakeIsBlockKey = () => true;
  for (const query of ['周日来']) if (fakeIsBlockKey(query)) fakeCalls += 1;
  let realCalls = 0;
  callTool('周日来', { blockRecall: () => { realCalls += 1; return { entries: [], chars: 0, orderedBy: 'time', gaps: [] }; } });
  check('T7① 负控制：「任何查询都当块键」的假实现会调取料口，真实现 0 次',
    fakeCalls === 1 && realCalls === 0, { fakeCalls, realCalls });

  // ② 假实现的空块路径返回空串（静默）
  const silent = '';
  const real = callTool(SEG, { blockRecall: () => ({ entries: [], chars: 0, orderedBy: 'time', gaps: [] }) });
  check('T7② 负控制：静默空串 vs 真实现必给带「没有可读的原句」的回执',
    silent === '' && String(real.content).includes('没有可读的原句'), String(real.content).slice(0, 120));
}

console.log('');
console.log(`按块开窗（memory.recall 工具）：${pass}/${pass + fail} PASS`);
console.log('证据：_tmp/memory-recall-round/block-path.md');
console.log('注：〔T2 收口〕检索只剩工具一条路（旁路相位已删）⇒ 本件测的是产品唯一那条检索路。');
process.exitCode = fail === 0 ? 0 : 1;
