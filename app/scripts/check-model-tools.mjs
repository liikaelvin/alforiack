#!/usr/bin/env node
/**
 * app/scripts/check-model-tools.mjs —— 工具直通车自检（**收敛成一个 `edit_cognition`**）
 *
 * 所有者 2026-12-05：「工具统一成 edit_cognition，修改项应该是工具参数。」
 *
 * 覆盖：
 *  1. 解析：正常块 / 多个块 / 非法 JSON / 非对象 / 缺 tool ⇒ 逐条进 rejected
 *  2. strip：工具块从「她说的话」里去掉，其余文字保留
 *  3. 工具表只有一个；`type=memory` 被拒（记忆不在可改范围）
 *  4. 权限表：type=note 允许的动作、type=name 只允许 write
 *  5. 先读后写：edit/delete/pin 目标不存在 ⇒ 拒绝（不猜 id）
 *  6. 四个便签动作 + 名字写入（真 port 落盘）
 */
const { parseToolCalls, stripToolBlocks, executeTool, MODEL_TOOL_NAMES, EDIT_COGNITION_TYPES } = await import('../dist/core/tools/model-tools.js');

const fails = [];
const ok = (label, cond, detail = '') => {
  if (cond) console.log(`  ok  ${label}`);
  else { fails.push(`${label} ${detail}`); console.log(`  FAIL ${label} ${detail}`); }
};

/* 1. 解析 */
const reply = `嗯，我记下了。\n[[tool]]{"tool":"edit_cognition","args":{"type":"note","action":"write","text":"他说喜欢下雨。"}}[[/tool]]\n还有：\n[[tool]]{"tool":"edit_cognition","args":{"type":"note","action":"pin","id":"n1","pinned":true}}[[/tool]]`;
const parsed = parseToolCalls(reply);
ok('解析出 2 个调用', parsed.calls.length === 2 && parsed.rejected.length === 0, JSON.stringify(parsed));
ok('strip 后只剩她的话', stripToolBlocks(reply) === '嗯，我记下了。\n还有：', JSON.stringify(stripToolBlocks(reply)));
const bad = parseToolCalls('[[tool]]not json[[/tool]][[tool]]{"x":1}[[/tool]][[tool]]{"args":{}}[[/tool]]');
ok('坏块逐条进 rejected', bad.calls.length === 0 && bad.rejected.length === 3, JSON.stringify(bad.rejected));

/* 2. 工具表只有一个 */
ok('工具表只有一个 edit_cognition', MODEL_TOOL_NAMES.length === 1 && MODEL_TOOL_NAMES[0] === 'edit_cognition', MODEL_TOOL_NAMES.join(','));
ok('可改类型只有 note／name（记忆不在）', EDIT_COGNITION_TYPES.join(',') === 'note,name', EDIT_COGNITION_TYPES.join(','));

/* 假 port */
const notes = new Map();
const self = { name: null };
const deps = {
  at: 1796383000,
  note: {
    read: (id) => notes.get(id) ?? null,
    list: () => [...notes.values()],
    write: (input) => { const id = `n${notes.size + 1}`; notes.set(id, { id, text: input.text, about: input.about ?? '', pinned: input.pinned === true }); return { ok: true, id }; },
    edit: (id, patch) => { const cur = notes.get(id); if (!cur) return { ok: false, reason: '没有' }; notes.set(id, { ...cur, ...patch }); return { ok: true }; },
    delete: (id) => { if (!notes.has(id)) return { ok: false, reason: '没有' }; notes.delete(id); return { ok: true }; },
    pin: (id, pinned) => { const cur = notes.get(id); if (!cur) return { ok: false, reason: '没有' }; notes.set(id, { ...cur, pinned }); return { ok: true }; },
  },
  self: {
    readName: () => self.name,
    setName: (name) => { self.name = name.trim() === '' ? null : name.trim(); return { ok: true }; },
  },
};
const run = (args) => executeTool({ tool: 'edit_cognition', args }, deps);

/* 3. 权限 */
let r = executeTool({ tool: 'note_write', args: {} }, deps);
ok('旧工具名被拒', r.ok === false && /不认识这个工具/.test(r.reason), String(r.reason));
r = run({ type: 'memory', action: 'write', text: '偷偷写记忆' });
ok('type=memory 被拒（记忆不在可改范围）', r.ok === false && /记忆不在其中/.test(r.reason), String(r.reason));
r = run({ type: 'name', action: 'delete', name: 'x' });
ok('type=name 只允许 write', r.ok === false && /不允许 action=delete/.test(r.reason), String(r.reason));

/* 4. 先读后写 */
r = run({ type: 'note', action: 'delete', id: 'nope' });
ok('先读后写：删不存在的 ⇒ 拒', r.ok === false && /先读再写/.test(r.reason), String(r.reason));

/* 5. 动作 */
r = run({ type: 'note', action: 'write', text: '他说喜欢下雨。' });
ok('note write 成功', r.ok === true && r.result?.id === 'n1', JSON.stringify(r));
r = run({ type: 'note', action: 'list' });
ok('note list 成功', r.ok === true && Array.isArray(r.result?.notes) && r.result.notes.length === 1, JSON.stringify(r));
r = run({ type: 'note', action: 'edit', id: 'n1', text: '改成这句' });
ok('note edit 成功', r.ok === true && notes.get('n1').text === '改成这句');
r = run({ type: 'note', action: 'pin', id: 'n1', pinned: true });
ok('note pin 成功', r.ok === true && notes.get('n1').pinned === true);
r = run({ type: 'note', action: 'delete', id: 'n1' });
ok('note delete 成功', r.ok === true && notes.has('n1') === false);

/* 6. 名字 */
r = run({ type: 'name', action: 'write', name: '蓝安安' });
ok('name write 成功', r.ok === true && self.name === '蓝安安', JSON.stringify(r));
r = run({ type: 'name', action: 'write' });
ok('name write 缺 name ⇒ 拒', r.ok === false && /缺 name/.test(r.reason));

/* 7. 真 port（adapters/note-tool-port + cognition-self-port）：真落盘、真鉴权 */
{
  const { mkdtempSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const { createNoteToolPort } = await import('../dist/adapters/note-tool-port.js');
  const { createSelfCognitionPort } = await import('../dist/adapters/cognition-self-port.js');
  const dir = mkdtempSync(join(tmpdir(), 'xinyun-tools-'));
  const sidePath = join(dir, 'cognition-side.json');
  const cognitionPath = join(dir, 'cognition.json');
  const realDeps = { at: 1796383000, note: createNoteToolPort(1796383000, sidePath), self: createSelfCognitionPort(1796383000, cognitionPath) };

  r = executeTool({ tool: 'edit_cognition', args: { type: 'note', action: 'write', text: '他今天很累。' } }, realDeps);
  ok('真 port：写便签落盘', r.ok === true && typeof r.result?.id === 'string', JSON.stringify(r));
  r = executeTool({ tool: 'edit_cognition', args: { type: 'name', action: 'write', name: '蓝安安' } }, realDeps);
  ok('真 port：名字写进认知', r.ok === true, JSON.stringify(r));
  const cog = JSON.parse((await import('node:fs')).readFileSync(cognitionPath, 'utf8'));
  const nameRow = (cog.slots?.self ?? []).find((row) => String(row.id).startsWith('name:'));
  ok('认知层里真有「我叫蓝安安」', nameRow !== undefined && nameRow.text === '我叫蓝安安', JSON.stringify(nameRow));
  rmSync(dir, { recursive: true, force: true });
}

if (fails.length > 0) { console.error(`\n检查未过：${fails.length} 条`); process.exit(1); }
console.log('\n全部通过');
