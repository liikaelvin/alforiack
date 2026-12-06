#!/usr/bin/env node
/**
 * app/scripts/check-tool-registry.mjs —— **工具注册表探针**（`TASK-AGENT-TOOLS-20261206` E1／E2＋T 组读数）
 *
 * 跑法（cwd＝工作区根；先 `tsc -p app/tsconfig.build.json`）：
 *   node app/scripts/check-tool-registry.mjs
 *
 * 判据：
 *  1. 产品注册表恰四件固定成员；`specs()`／`promptLines()` 与条目一一对应；没有 `enabled`；
 *  2. E1：`createToolRegistry([...四件, 测试工具])` ⇒ schema／promptLines 出现、`executeOne` 能跑、
 *     `withToolSteps` 能执行并把结果回灌（假 Llm 脚本化两次调用）；
 *  3. E2：去掉测试条目 ⇒ schema 与 promptLines 同步消失；
 *  4. 循环与提示词代码**零改动**：`git diff HEAD` 不含 `tool-steps.ts`／提示词文件；
 *  5. T 组读数：四件工具的正／负向（未命中／未授权／未注册）；
 *  6. `TOOL_RECEIPT_BUDGET_CHARS` 与 `retrieval-loop.ts:MAX_RECEIPT_CHARS` 相等（3000）。
 */
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = process.cwd();
const dist = (file) => pathToFileURL(path.join(ROOT, 'app', 'dist', file)).href;
const registryMod = await import(dist('core/tools/registry.js'));
const product = await import(dist('core/tools/product-registry.js'));
const recall = await import(dist('core/tools/recall-tools.js'));
const loop = await import(dist('core/retrieval-loop.js'));
const tokenIndex = await import(dist('core/memory/token-index.js'));
const toolSteps = await import(dist('core/tool-steps.js'));

const fails = [];
const ok = (label, cond, detail = '') => {
  if (cond) console.log(`  ok  ${label}`);
  else { fails.push(label); console.log(`  FAIL ${label} ${detail}`); }
};
const chars = (text) => [...String(text)].length;

/* ── 假 port：写口 ＋ 检索口 ── */
const MEM = [
  { id: 'm1', text: '那天下雨，他来看我。', at: 1700000000, lastAt: 1700000000, weight: 0.6, arousal: 0.4, activation: 1.2, recallCount: 2 },
  { id: 'm2', text: '周一她一个人去了医院。', at: 1701555200, lastAt: 1701555200, weight: 0.5, arousal: 0.5, activation: 1.0, recallCount: 1 },
].map((entry) => ({ ...entry, tokens: tokenIndex.extractTokens(entry.text) }));
const notes = new Map();
const slots = { self: [{ id: 'c1', text: '我叫蓝安安' }], user: [{ id: 'c2', text: '他常熬夜' }] };
const deps = {
  at: 1796383000,
  note: {
    read: (id) => notes.get(id) ?? null,
    list: () => [...notes.values()],
    write: (input) => { const id = `n${notes.size + 1}`; notes.set(id, { id, text: input.text }); return { ok: true, id }; },
    edit: (id, patch) => { const cur = notes.get(id); if (!cur) return { ok: false, reason: '没有' }; notes.set(id, { ...cur, ...patch }); return { ok: true }; },
    delete: (id) => { notes.delete(id); return { ok: true }; },
    pin: () => ({ ok: true }),
  },
  cognition: {
    list: (slot) => slots[slot] ?? [],
    write: () => ({ ok: true, id: 'x' }),
    edit: () => ({ ok: true }),
    delete: () => ({ ok: true }),
  },
  diary: { write: () => ({ ok: true, file: 'fake.md' }) },
};
const context = {
  deps,
  retrieval: {
    memories: () => MEM,
    memoryOptions: () => ({ now: 1701600000 }),
    cognition: () => ({ side: { notes: [{ id: 'note-1', at: 1700000000, text: '记得带伞', pinned: false }], violations: [] }, self: '我叫蓝安安', aboutHim: '他常熬夜' }),
    diary: () => ({
      entries: [
        { date: '2026-11-30', text: '今天下雨了，他来看我。', state: '有内容', author: '她', trace: '', inferred: false, backfilled: false },
        { date: '2026-12-01', text: '医院走廊很冷。', state: '有内容', author: '她', trace: '', inferred: false, backfilled: false },
      ],
      sealedDates: [],
    }),
  },
};

/* ── 1. 产品注册表：四条固定、无 enabled ── */
console.log('[1] 产品注册表');
ok('产品注册表恰四件', product.PRODUCT_TOOL_REGISTRY.ids().join(',') === 'edit_cognition,memory.recall,cognition.read,diary.read', product.PRODUCT_TOOL_REGISTRY.ids().join(','));
ok('四条都是固定成员（定义里没有 enabled／unload 字段）', product.PRODUCT_TOOL_DEFINITIONS.every((def) => !('enabled' in def) && !('unload' in def)));
ok('specs() 与条目一一对应（4 条，id 与 schema.name 一致）', product.PRODUCT_TOOL_REGISTRY.specs().length === 4 && product.PRODUCT_TOOL_REGISTRY.specs().every((spec, index) => spec.function.name === product.PRODUCT_TOOL_REGISTRY.ids()[index]));
ok('promptLines() 四块（读／写／意思各三行）', product.PRODUCT_TOOL_REGISTRY.promptLines().length === 4 && product.PRODUCT_TOOL_REGISTRY.promptLines().every((line) => line.split('\n').length === 4));
ok('注册表没有启用/停用开关（对象只有查询与执行方法）', ['specs', 'promptLines', 'has', 'ids', 'executeOne', 'executeMany'].every((key) => typeof product.PRODUCT_TOOL_REGISTRY[key] === 'function') && Object.keys(product.PRODUCT_TOOL_REGISTRY).length === 6);
ok('回执预算与检索循环同一口径（3000）', recall.TOOL_RECEIPT_BUDGET_CHARS === loop.MAX_RECEIPT_CHARS && loop.MAX_RECEIPT_CHARS === 3000, `${String(recall.TOOL_RECEIPT_BUDGET_CHARS)} vs ${String(loop.MAX_RECEIPT_CHARS)}`);

/* ── 2. E1：加一个测试工具（只加注册表条目＋执行器） ── */
console.log('[2] E1 加测试工具（循环与提示词 0 改动）');
const TEST_ID = 'echo.test';
const testDefinition = {
  id: TEST_ID,
  schema: { type: 'function', function: { name: TEST_ID, description: '探针测试工具', parameters: { type: 'object', properties: { value: { type: 'string' } }, required: [] } } },
  permission: 'read',
  failure: '测试工具失败（仅探针）',
  promptLine: ['测试工具', '  读    —', '  写    —', '  意思  仅探针使用'].join('\n'),
  promptOrder: 9,
  execute: (call) => ({ ok: true, tool: call.tool, reason: null, result: { value: call.args.value ?? '' }, content: `测试工具回执：${String(call.args.value ?? '')}` }),
};
const withTest = registryMod.createToolRegistry([...product.PRODUCT_TOOL_DEFINITIONS, testDefinition]);
ok('E1 specs() 含测试工具', withTest.specs().some((spec) => spec.function.name === TEST_ID));
ok('E1 promptLines() 含测试工具', withTest.promptLines().some((line) => line.startsWith('测试工具')));
const one = withTest.executeOne({ tool: TEST_ID, args: { value: 'hi' } }, context);
ok('E1 executeOne 能跑', one.ok === true && one.result?.value === 'hi' && one.content === '测试工具回执：hi', JSON.stringify(one));

/* 假 Llm：第一次回一条 tool_call，第二次回台词；看工具结果有没有回灌进第二次的消息流。 */
const requests = [];
const fakeLlm = {
  async complete(request) {
    requests.push(request);
    if (requests.length === 1) {
      request.onToolCalls?.([{ id: 'call-1', name: TEST_ID, arguments: '{"value":"回灌"}' }]);
      return '';
    }
    return '收到了。';
  },
};
const wrapped = toolSteps.withToolSteps(fakeLlm, registryMod.toolStepExecutorOf(withTest, context));
const text = await wrapped.complete({ system: 's', messages: [{ role: 'user', content: '跑一下测试工具' }], deadline: { __kind: 'timestamp', epochSeconds: 2000 } });
const second = requests[1];
const toolMessage = second.messages.find((message) => message.role === 'tool');
ok('E1 循环执行了测试工具（第二次调用前有 tool 回执）', text === '收到了。' && requests.length === 2 && toolMessage !== undefined, JSON.stringify({ calls: requests.length, text }));
ok('E1 结果回灌进消息流（role=tool，内容＝工具回执）', toolMessage?.content === '测试工具回执：回灌' && toolMessage?.toolCallId === 'call-1', JSON.stringify(toolMessage));

/* ── 3. E2：去掉测试条目 ⇒ schema 与 promptLines 同步消失 ── */
console.log('[3] E2 删测试工具');
const withoutTest = registryMod.createToolRegistry([...product.PRODUCT_TOOL_DEFINITIONS]);
ok('E2 specs() 不含测试工具', !withoutTest.specs().some((spec) => spec.function.name === TEST_ID));
ok('E2 promptLines() 不含测试工具', !withoutTest.promptLines().some((line) => line.startsWith('测试工具')));
ok('E2 其余四件原样（ids 未变）', withoutTest.ids().join(',') === 'edit_cognition,memory.recall,cognition.read,diary.read', withoutTest.ids().join(','));

/* ── 4. 循环与提示词代码零改动（就 E1/E2 而言） ── */
console.log('[4] 循环与提示词代码 0 改动');
const diff = spawnSync('git', ['diff', '--name-only', 'HEAD', '--',
  'app/src/core/tool-steps.ts', 'app/src/core/prompt', 'app/src/adapters/prompt-layers-wire.ts', 'app/src/adapters/tool-action.ts',
], { cwd: ROOT, encoding: 'utf8' });
const changed = (diff.stdout ?? '').trim().split('\n').filter((line) => line !== '');
ok('E1/E2 未改 tool-steps.ts／提示词文件（git diff 为空）', diff.status === 0 && changed.length === 0, changed.join(','));

/* ── 5. T 组：四件工具的正／负向 ── */
console.log('[5] T 组读数');
const call = (id, args) => product.PRODUCT_TOOL_REGISTRY.executeOne({ tool: id, args }, context);

const unknown = call('note.write', { text: '偷偷记' });
ok('T5 未注册工具被拒并点名', unknown.ok === false && /不认识这个工具「note\.write」/.test(unknown.reason ?? '') && (unknown.reason ?? '').includes('edit_cognition／memory.recall／cognition.read／diary.read'), String(unknown.reason));

const memHit = call('memory.recall', { keyword: '下雨' });
ok('T2 memory.recall 正向：命中原文', memHit.ok === true && Array.isArray(memHit.result?.hits) && memHit.result.hits.length > 0 && memHit.result.hits[0].id === 'm1' && String(memHit.content).includes('那天下雨'), JSON.stringify({ hits: memHit.result?.hits?.map((hit) => hit.id), chars: chars(memHit.content ?? '') }));
const memMiss = call('memory.recall', { keyword: '完全不存在的词' });
ok('T2 memory.recall 负向：空回执带原因', memMiss.ok === true && memMiss.result?.empty === true && /没有相关内容（查过：完全不存在的词；原因：/.test(String(memMiss.content)), String(memMiss.content).split('\n')[1]);
ok('T2 回执不超 3000 字', chars(memMiss.content ?? '') <= 3000 && chars(memHit.content ?? '') <= 3000, `${String(chars(memHit.content ?? ''))}／${String(chars(memMiss.content ?? ''))}`);

const cogSelf = call('cognition.read', { part: 'self' });
const cogAll = call('cognition.read', {});
ok('T3 cognition.read part=self 只回 self', cogSelf.ok === true && cogSelf.result?.view?.self === '我叫蓝安安' && cogSelf.result?.view?.aboutHim === undefined && cogSelf.result?.view?.notes === undefined, JSON.stringify(cogSelf.result?.view));
ok('T3 cognition.read 省略 part＝全部（self／aboutHim／notes）', cogAll.ok === true && cogAll.result?.view?.self === '我叫蓝安安' && cogAll.result?.view?.aboutHim === '他常熬夜' && Array.isArray(cogAll.result?.view?.notes), JSON.stringify(Object.keys(cogAll.result?.view ?? {})));
ok('T3 cognition.read 不返回 work（#81 已删）', !('work' in (cogAll.result?.view ?? {})) && !('work' in (cogSelf.result?.view ?? {})) && !String(cogAll.content).includes('"work"'));
const cogBad = call('cognition.read', { part: 'work' });
ok('T3 cognition.read 未授权 part（work）被拒并点名合法值', cogBad.ok === false && /part 只认 self／about-him／notes/.test(cogBad.reason ?? ''), String(cogBad.reason));

const diaryRange = call('diary.read', { from: '2026-12-01', to: '2026-12-31' });
const diaryKey = call('diary.read', { keyword: '医院' });
const diaryEmpty = call('diary.read', { keyword: '不存在的日记词' });
ok('T4 diary.read from／to：按日期区间返回', diaryRange.ok === true && diaryRange.result?.entries?.length === 1 && diaryRange.result.entries[0].date === '2026-12-01', JSON.stringify(diaryRange.result?.entries));
ok('T4 diary.read keyword：命中原文', diaryKey.ok === true && diaryKey.result?.entries?.[0]?.date === '2026-12-01' && String(diaryKey.content).includes('医院走廊很冷'));
ok('T4 diary.read 无命中：空＋一句“没找到”', diaryEmpty.ok === true && diaryEmpty.result?.empty === true && /没有相关内容/.test(String(diaryEmpty.content)));

const editNote = call('edit_cognition', { type: 'note', action: 'write', text: '他说喜欢下雨。' });
ok('T1 edit_cognition 经注册表执行（便签落盘）', editNote.ok === true && typeof editNote.result?.id === 'string', JSON.stringify(editNote));
const editDenied = call('edit_cognition', { type: 'memory', action: 'write', text: '偷偷写记忆' });
ok('T1 edit_cognition 权限表未变：memory 不在可改范围', editDenied.ok === false && /记忆不在其中/.test(editDenied.reason ?? ''), String(editDenied.reason));

/* ── 汇总 ── */
if (fails.length > 0) {
  console.error(`\n检查未过：${fails.length} 条`);
  process.exit(1);
}
console.log('\nTOOL-REGISTRY PASS');
