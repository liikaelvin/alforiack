#!/usr/bin/env node
/**
 * app/scripts/check-model-tools.mjs —— 模型工具直通车自检
 *
 * 覆盖：
 *  1. 解析：正常块 / 多个块 / 非法 JSON / 非对象 / 缺 tool ⇒ 逐条进 rejected
 *  2. strip：工具块从「她说的话」里去掉，其余文字保留
 *  3. 权限：不在工具表里的名字（尤其记忆类）⇒ 拒绝，点名记忆不在其中
 *  4. 先读后写：edit/delete/pin 目标不存在 ⇒ 拒绝（不猜 id 直接改）
 *  5. 四个动作真打到 port（写/改/删/置顶），结果回 id
 *  6. 缺字段：note.write 缺 text、note.edit 没字段 ⇒ 拒绝
 */
const { parseToolCalls, stripToolBlocks, executeTool, MODEL_TOOL_NAMES } = await import('../dist/core/tools/model-tools.js');

const fails = [];
const ok = (label, cond, detail = '') => {
  if (cond) console.log(`  ok  ${label}`);
  else { fails.push(`${label} ${detail}`); console.log(`  FAIL ${label} ${detail}`); }
};

/* 1. 解析 */
const reply = `嗯，我记下了。\n[[tool]]{"tool":"note.write","args":{"text":"他说喜欢下雨。"}}[[/tool]]\n还有：\n[[tool]]{"tool":"note.pin","args":{"id":"n1","pinned":true}}[[/tool]]`;
const parsed = parseToolCalls(reply);
ok('解析出 2 个调用', parsed.calls.length === 2 && parsed.rejected.length === 0, JSON.stringify(parsed));
ok('strip 后只剩她的话', stripToolBlocks(reply) === '嗯，我记下了。\n还有：', JSON.stringify(stripToolBlocks(reply)));
const bad = parseToolCalls('[[tool]]not json[[/tool]][[tool]]{"x":1}[[/tool]][[tool]]{"args":{}}[[/tool]]');
ok('坏块逐条进 rejected', bad.calls.length === 0 && bad.rejected.length === 3, JSON.stringify(bad.rejected));

/* 2. 权限：记忆工具不存在 */
const deps = { at: 1796383000, note: null };
let r = executeTool({ tool: 'memory.write', args: { text: 'x' } }, { at: 1, note: null });
ok('模型调记忆工具被拒', r.ok === false && /记忆不在其中/.test(r.reason), String(r.reason));
ok('工具表只有便签五个动作（没有记忆）', MODEL_TOOL_NAMES.length === 5 && MODEL_TOOL_NAMES.every((n) => n.startsWith('note.')), MODEL_TOOL_NAMES.join(','));

/* 3./4./5. 用假 port 跑四个动作 */
const notes = new Map();
const port = {
  read: (id) => notes.get(id) ?? null,
  list: () => [...notes.values()],
  write: (input) => { const id = `n${notes.size + 1}`; notes.set(id, { id, text: input.text, about: input.about ?? '', pinned: input.pinned === true }); return { ok: true, id }; },
  edit: (id, patch) => { const cur = notes.get(id); if (!cur) return { ok: false, reason: '没有' }; notes.set(id, { ...cur, ...patch }); return { ok: true }; },
  delete: (id) => { if (!notes.has(id)) return { ok: false, reason: '没有' }; notes.delete(id); return { ok: true }; },
  pin: (id, pinned) => { const cur = notes.get(id); if (!cur) return { ok: false, reason: '没有' }; notes.set(id, { ...cur, pinned }); return { ok: true }; },
};
const deps2 = { at: 1796383000, note: port };

r = executeTool({ tool: 'note.delete', args: { id: 'nope' } }, deps2);
ok('先读后写：删不存在的 ⇒ 拒', r.ok === false && /先读再写/.test(r.reason), String(r.reason));
r = executeTool({ tool: 'note.write', args: { text: '' } }, deps2);
ok('note.write 缺 text ⇒ 拒', r.ok === false && /缺 text/.test(r.reason));
r = executeTool({ tool: 'note.list', args: {} }, deps2);
ok('note.list 成功（空表）', r.ok === true && Array.isArray(r.result?.notes) && r.result.notes.length === 0, JSON.stringify(r));

r = executeTool({ tool: 'note.write', args: { text: '他说喜欢下雨。' } }, deps2);
ok('note.write 成功', r.ok === true && r.result?.id === 'n1', JSON.stringify(r));
r = executeTool({ tool: 'note.edit', args: { id: 'n1' } }, deps2);
ok('note.edit 没字段 ⇒ 拒', r.ok === false && /没有要改的字段/.test(r.reason));
r = executeTool({ tool: 'note.edit', args: { id: 'n1', text: '改成这句' } }, deps2);
ok('note.edit 成功', r.ok === true && notes.get('n1').text === '改成这句');
r = executeTool({ tool: 'note.pin', args: { id: 'n1', pinned: true } }, deps2);
ok('note.pin 成功', r.ok === true && notes.get('n1').pinned === true);
r = executeTool({ tool: 'note.delete', args: { id: 'n1' } }, deps2);
ok('note.delete 成功', r.ok === true && notes.has('n1') === false);

/* 7. 真 port（adapters/note-tool-port）：真落盘、真鉴权、真先读后写 */
{
  const { mkdtempSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const { createNoteToolPort } = await import('../dist/adapters/note-tool-port.js');
  const dir = mkdtempSync(join(tmpdir(), 'xinyun-tools-'));
  const sidePath = join(dir, 'cognition-side.json');
  const deps3 = { at: 1796383000, note: createNoteToolPort(1796383000, sidePath) };

  r = executeTool({ tool: 'note.write', args: { text: '他今天很累。', about: '阿明' } }, deps3);
  ok('真 port：写便签落盘', r.ok === true && typeof r.result?.id === 'string', JSON.stringify(r));
  const id = r.result?.id;
  r = executeTool({ tool: 'note.edit', args: { id, text: '他今天特别累。' } }, deps3);
  ok('真 port：改便签', r.ok === true);
  r = executeTool({ tool: 'note.pin', args: { id, pinned: true } }, deps3);
  ok('真 port：置顶', r.ok === true);
  r = executeTool({ tool: 'note.delete', args: { id } }, deps3);
  ok('真 port：删便签', r.ok === true);
  r = executeTool({ tool: 'note.delete', args: { id: 'nope' } }, deps3);
  ok('真 port：删不存在的还是被「先读」挡住', r.ok === false && /先读再写/.test(r.reason));
  rmSync(dir, { recursive: true, force: true });
}

if (fails.length > 0) { console.error(`\n检查未过：${fails.length} 条`); process.exit(1); }
console.log('\n全部通过');
