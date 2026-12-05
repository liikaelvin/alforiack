#!/usr/bin/env node
/**
 * app/scripts/check-tool-turn.mjs —— 工具回合自检
 *
 * 判据：
 *  1. 触发词命中／不命中（词表在 app/data/tool-trigger.json）
 *  2. 模型返回工具调用 ⇒ 真执行、结果逐条回
 *  3. 模型不返回工具调用 ⇒ 不执行、不报错
 *  4. 模型调用失败 ⇒ 只进 gap，不抛（不打扰这一轮）
 *  5. arguments 坏 JSON ⇒ 那一条被拒，其余照跑
 *  6. 工具名不在表里（如 memory.write）⇒ 被拒（模型改不了记忆）
 */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const { shouldRunToolTurn } = await import('../dist/core/tools/tool-trigger.js');
const { runToolTurn } = await import('../dist/adapters/tool-turn.js');
const { createNoteToolPort } = await import('../dist/adapters/note-tool-port.js');
const { readNoteList } = await import('../dist/adapters/cognition-side-store.js');

const fails = [];
const ok = (label, cond, detail = '') => {
  if (cond) console.log(`  ok  ${label}`);
  else { fails.push(`${label} ${detail}`); console.log(`  FAIL ${label} ${detail}`); }
};

/* 1. 触发词 */
ok('命中「记住」', shouldRunToolTurn('你记住我喜欢下雨') === true);
ok('命中「便签」', shouldRunToolTurn('写进你的便签') === true);
ok('不命中普通闲聊', shouldRunToolTurn('今天天气不错') === false);
ok('空句不触发', shouldRunToolTurn('   ') === false);

/* 假 llm：按预设返回一次工具调用 */
const fakeLlm = (calls, throwIt = false) => ({
  async complete(request) {
    if (throwIt) throw new Error('model-down');
    for (const call of calls) request.onToolCalls?.([call]);
  },
});

const dir = mkdtempSync(join(tmpdir(), 'xinyun-tool-turn-'));
const sidePath = join(dir, 'cognition-side.json');
const port = createNoteToolPort(1796383000, sidePath);
const base = { at: 1796383000, sentence: '你记住我喜欢下雨', herReply: '好。', deadline: { __kind: 'timestamp', epochSeconds: 1796383120 }, port, sidePath };

/* 2. 有工具调用 ⇒ 真执行 */
let r = await runToolTurn({ ...base, llm: fakeLlm([{ id: 'c1', name: 'edit_cognition', arguments: '{"type":"note","action":"write","text":"他喜欢下雨"}' }]) });
ok('工具回合执行了', r.ran === true && r.calls === 1 && r.results.length === 1 && r.results[0].ok === true, JSON.stringify(r));
ok('便签真的落盘', readNoteList(sidePath).length === 1, JSON.stringify(readNoteList(sidePath)));

/* 3. 没有工具调用 ⇒ 不执行 */
r = await runToolTurn({ ...base, llm: fakeLlm([]) });
ok('模型不调 ⇒ 不执行', r.ran === true && r.calls === 0 && r.results.length === 0 && r.gap === null, JSON.stringify(r));

/* 4. 模型失败 ⇒ 只进 gap */
r = await runToolTurn({ ...base, llm: fakeLlm([], true) });
ok('模型失败 ⇒ gap 而不抛', r.ran === true && /没跑成/.test(r.gap ?? ''), String(r.gap));

/* 5. 坏 arguments ⇒ 那一条被拒 */
r = await runToolTurn({ ...base, llm: fakeLlm([{ id: 'c2', name: 'edit_cognition', arguments: '{bad json' }]) });
ok('坏 arguments 被拒', r.results.length === 1 && r.results[0].ok === false && /不是合法 JSON/.test(r.results[0].reason ?? ''), JSON.stringify(r.results));

/* 6. 记忆工具不存在 */
r = await runToolTurn({ ...base, llm: fakeLlm([{ id: 'c3', name: 'edit_cognition', arguments: '{"type":"memory","action":"write","text":"偷偷写记忆"}' }]) });
ok('模型改记忆被拒（type=memory 不在可改范围）', r.results.length === 1 && r.results[0].ok === false && /记忆不在其中/.test(r.results[0].reason ?? ''), JSON.stringify(r.results));

rmSync(dir, { recursive: true, force: true });
if (fails.length > 0) { console.error(`\n检查未过：${fails.length} 条`); process.exit(1); }
console.log('\n全部通过');
