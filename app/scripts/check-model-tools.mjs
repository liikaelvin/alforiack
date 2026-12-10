#!/usr/bin/env node
/**
 * app/scripts/check-model-tools.mjs —— 工具直通车自检（**一个 `edit_cognition`，四类**）
 *
 * 所有者 2026-12-05：「工具统一成 edit_cognition」「她能改的认知可不止称呼哦。」
 *
 * 覆盖：
 *  1. 解析／strip
 *  2. 工具表只有一个；`type=memory` 被拒（记忆不在可改范围）
 *  3. 权限表：note 五动作、diary 只 write、self/user 四动作
 *  4. 先读后写：self/user 的 edit/delete 目标不存在 ⇒ 拒
 *  5. 便签四动作 + self 写改删 + diary 写（真 port 落盘）
 */
const { parseToolCalls, stripToolBlocks, executeTool, MODEL_TOOL_NAMES, EDIT_COGNITION_TYPES } = await import('../dist/core/tools/model-tools.js');
const { PRODUCT_TOOL_REGISTRY } = await import('../dist/core/tools/product-registry.js');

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

/* 2. 工具表 */
ok('产品注册表恰四件（固定成员）', PRODUCT_TOOL_REGISTRY.ids().join(',') === 'edit_cognition,memory.recall,cognition.read,diary.read', PRODUCT_TOOL_REGISTRY.ids().join(','));
ok('edit 执行器只认 edit_cognition（按 id 分派在产品注册表）', MODEL_TOOL_NAMES.length === 1 && MODEL_TOOL_NAMES[0] === 'edit_cognition', MODEL_TOOL_NAMES.join(','));
ok('可改十一类：便签/日记/认知四类/行为习惯四类/可改外貌/名字（记忆不在）', EDIT_COGNITION_TYPES.join(',') === 'note,diary,self,user,relation,self_preference,self_habit,user_preference,user_habit,appearance,name', EDIT_COGNITION_TYPES.join(','));

/* 假 port */
const notes = new Map();
const slots = { self: [], user: [], relation: [], self_preference: [], self_habit: [], user_preference: [], user_habit: [], appearance: [] };
let diaryText = '';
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
  cognition: {
    list: (slot) => slots[slot].map((row) => ({ ...row })),
    write: (slot, text) => { const id = `cog-${slot}-${slots[slot].length}`; slots[slot].push({ id, text }); return { ok: true, id }; },
    edit: (slot, id, text) => { const row = slots[slot].find((item) => item.id === id); if (!row) return { ok: false, reason: '没有' }; row.text = text; return { ok: true }; },
    delete: (slot, id) => { const i = slots[slot].findIndex((item) => item.id === id); if (i < 0) return { ok: false, reason: '没有' }; slots[slot].splice(i, 1); return { ok: true }; },
    /* 〔2026-12-09〕名字：`self` 里 id＝`name:<新名>` 的那一条；空串＝清掉。 */
    writeName: (name) => {
      const trimmed = String(name ?? '').trim();
      slots.self = slots.self.filter((row) => !String(row.id).startsWith('name:'));
      if (trimmed !== '') slots.self.push({ id: `name:${trimmed}`, text: `我叫${trimmed}` });
      return { ok: true };
    },
  },
  diary: {
    write: (text) => { diaryText = text; return { ok: true, file: 'fake-diary.md' }; },
  },
};
const run = (args) => executeTool({ tool: 'edit_cognition', args }, deps);

/* 3. 权限 */
let r = executeTool({ tool: 'note_write', args: {} }, deps);
ok('旧工具名被拒', r.ok === false && /不认识这个工具/.test(r.reason), String(r.reason));
r = run({ type: 'memory', action: 'write', text: '偷偷写记忆' });
ok('type=memory 被拒（记忆不在可改范围）', r.ok === false && /记忆不在其中/.test(r.reason), String(r.reason));
r = run({ type: 'diary', action: 'delete', id: 'x' });
ok('type=diary 只允许 write', r.ok === false && /不允许 action=delete/.test(r.reason), String(r.reason));

/* 4. 先读后写 */
r = run({ type: 'self', action: 'delete', id: 'nope' });
ok('先读后写：self 删不存在的 ⇒ 拒', r.ok === false && /先读再写/.test(r.reason), String(r.reason));

/* 5. 动作 */
r = run({ type: 'note', action: 'write', text: '他说喜欢下雨。' });
ok('note write 成功', r.ok === true && r.result?.id === 'n1', JSON.stringify(r));
r = run({ type: 'note', action: 'list' });
ok('note list 成功', r.ok === true && Array.isArray(r.result?.notes) && r.result.notes.length === 1, JSON.stringify(r));
r = run({ type: 'note', action: 'pin', id: 'n1', pinned: true });
ok('note pin 成功', r.ok === true && notes.get('n1').pinned === true);
r = run({ type: 'note', action: 'delete', id: 'n1' });
ok('note delete 成功', r.ok === true && notes.has('n1') === false);

r = run({ type: 'self', action: 'write', text: '我叫蓝安安' });
ok('self write 成功', r.ok === true && slots.self.length === 1, JSON.stringify(r));
r = run({ type: 'self', action: 'list' });
const selfId = r.result?.rows?.[0]?.id;
ok('self list 成功', r.ok === true && typeof selfId === 'string', JSON.stringify(r));
r = run({ type: 'self', action: 'edit', id: selfId, text: '我叫蓝安安，他喜欢叫我安安' });
ok('self edit 成功', r.ok === true && slots.self[0].text.includes('安安'));
r = run({ type: 'self', action: 'delete', id: selfId });
ok('self delete 成功', r.ok === true && slots.self.length === 0);

r = run({ type: 'user', action: 'write', text: '阿明：常熬夜' });
ok('user write 成功', r.ok === true && slots.user.length === 1, JSON.stringify(r));

r = run({ type: 'relation', action: 'write', text: '我们之间是恋人。' });
ok('relation write 成功', r.ok === true && slots.relation.length === 1, JSON.stringify(r));
r = run({ type: 'relation', action: 'list' });
const relationId = r.result?.rows?.[0]?.id;
ok('relation list 成功', r.ok === true && typeof relationId === 'string', JSON.stringify(r));
r = run({ type: 'relation', action: 'delete', id: relationId });
ok('relation delete 成功', r.ok === true && slots.relation.length === 0, JSON.stringify(r));

r = run({ type: 'user_habit', action: 'write', text: '他累了会揉眼睛。' });
ok('user_habit write 成功', r.ok === true && slots.user_habit.length === 1, JSON.stringify(r));
r = run({ type: 'appearance', action: 'write', text: '今天把头发扎起来了。' });
ok('appearance write 成功（可改外貌）', r.ok === true && slots.appearance.length === 1, JSON.stringify(r));

/* 〔2026-12-09〕名字：结构化写一格（`name:<新名>`），再写一次旧条目要被摘掉 */
r = run({ type: 'name', action: 'write', text: '澜安安' });
ok('name write 成功（结构化改自己的名字）', r.ok === true && slots.self.some((row) => row.id === 'name:澜安安'), JSON.stringify(r));
r = run({ type: 'name', action: 'write', text: '澜' });
ok('name 再写一次 ⇒ 只留一个名字', r.ok === true && slots.self.filter((row) => String(row.id).startsWith('name:')).length === 1, JSON.stringify(slots.self.filter((row) => String(row.id).startsWith('name:'))));

r = run({ type: 'diary', action: 'write', text: '今天他来看我，我有点高兴。' });
ok('diary write 成功', r.ok === true && diaryText !== '', JSON.stringify(r));
r = run({ type: 'diary', action: 'write' });
ok('diary 缺 text ⇒ 拒', r.ok === false && /缺 text/.test(r.reason), String(r.reason));

/* 6. 真 port：落盘 + 真鉴权 */
{
  const { mkdtempSync, readFileSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const { createNoteToolPort } = await import('../dist/adapters/note-tool-port.js');
  const { createCognitionSlotPort } = await import('../dist/adapters/cognition-slot-port.js');
  const { createDiaryPort } = await import('../dist/adapters/diary-port.js');
  const dir = mkdtempSync(join(tmpdir(), 'xinyun-tools-'));
  const realDeps = {
    at: 1796383000,
    note: createNoteToolPort(1796383000, join(dir, 'cognition-side.json')),
    cognition: createCognitionSlotPort(1796383000, join(dir, 'cognition.json')),
    diary: createDiaryPort(1796383000, join(dir, 'diary')),
  };

  r = executeTool({ tool: 'edit_cognition', args: { type: 'note', action: 'write', text: '他今天很累。' } }, realDeps);
  ok('真 port：写便签落盘', r.ok === true && typeof r.result?.id === 'string', JSON.stringify(r));
  r = executeTool({ tool: 'edit_cognition', args: { type: 'self', action: 'write', text: '我叫蓝安安' } }, realDeps);
  ok('真 port：自我认知落盘', r.ok === true, JSON.stringify(r));
  const cog = JSON.parse(readFileSync(join(dir, 'cognition.json'), 'utf8'));
  ok('认知层 self 里真有「我叫蓝安安」', (cog.slots?.self ?? []).some((row) => row.text === '我叫蓝安安'), JSON.stringify(cog.slots?.self));
  r = executeTool({ tool: 'edit_cognition', args: { type: 'user', action: 'write', text: '阿明：常熬夜' } }, realDeps);
  ok('真 port：对方侧写落盘', r.ok === true, JSON.stringify(r));
  r = executeTool({ tool: 'edit_cognition', args: { type: 'diary', action: 'write', text: '今天他来看我。' } }, realDeps);
  const diaryFile = r.result?.file;
  ok('真 port：日记落盘', r.ok === true && typeof diaryFile === 'string' && readFileSync(diaryFile, 'utf8').includes('今天他来看我'), JSON.stringify(r));
  rmSync(dir, { recursive: true, force: true });
}

if (fails.length > 0) { console.error(`\n检查未过：${fails.length} 条`); process.exit(1); }
console.log('\n全部通过');
