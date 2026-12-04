#!/usr/bin/env node
/**
 * app/scripts/check-persist-gateway.mjs —— 写入口自检（core/persist/store.ts）
 *
 * 覆盖（每条都是硬判据）：
 *  1. 白名单：不在 writers 里的写者 ⇒ 拒绝，文件不动
 *  2. 时间：缺 at／非整数 ⇒ 拒绝（本件不读钟）
 *  3. append 一条；重复 id ⇒ 拒绝（不覆盖）
 *  4. patch 靶向改一个字段；delete 靶向删一条
 *  5. 连写 20 条（同一 store，同步调用）⇒ 一条不丢、id 全在
 *  6. 整文件永远不是半份：写后 JSON 可解析、schema 在
 */
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const { submit, readAll, readOne } = await import('../dist/core/persist/store.js');

const dir = mkdtempSync(join(tmpdir(), 'xinyun-gateway-'));
const file = join(dir, 'items.json');

const spec = {
  file, schema: 'test/v1', writers: ['system', 'agent:scribe'], maxEntries: 0,
  idOf: (entry) => (typeof entry.id === 'string' ? entry.id : ''),
  validate: (entry) => {
    if (typeof entry.id !== 'string' || entry.id === '') return 'id 必须非空字符串';
    if (typeof entry.text !== 'string') return 'text 必须是字符串';
    return null;
  },
};

const fails = [];
const ok = (label, cond, detail = '') => {
  if (cond) { console.log(`  ok  ${label}`); } else { fails.push(`${label} ${detail}`); console.log(`  FAIL ${label} ${detail}`); }
};

/* 1. 鉴权 */
let r = submit(spec, { writer: 'model:character', at: 100, action: 'append', entry: { id: 'a', text: 'x' } });
ok('未授权写者被拒', r.ok === false && /白名单/.test(r.reason), String(r.reason));
ok('被拒时文件未创建', !readAll(spec).length);

/* 2. 时间 */
r = submit(spec, { writer: 'system', at: 0, action: 'append', entry: { id: 'a', text: 'x' } });
ok('缺 at 被拒', r.ok === false && /at/.test(r.reason), String(r.reason));
r = submit(spec, { writer: 'system', at: 1.5, action: 'append', entry: { id: 'a', text: 'x' } });
ok('at 非整数被拒', r.ok === false);

/* 3. append + 重复 id */
r = submit(spec, { writer: 'system', at: 101, action: 'append', entry: { id: 'a', text: 'one' } });
ok('append 成功', r.ok === true && r.total === 1, JSON.stringify(r));
r = submit(spec, { writer: 'system', at: 102, action: 'append', entry: { id: 'a', text: 'dup' } });
ok('重复 id 被拒（不覆盖）', r.ok === false && /已存在/.test(r.reason), String(r.reason));
ok('重复写没有改动原文', readOne(spec, 'a')?.text === 'one');

/* 4. patch / delete */
r = submit(spec, { writer: 'agent:scribe', at: 103, action: 'patch', entryId: 'a', entry: { text: 'patched' } });
ok('patch 靶向改', r.ok === true && readOne(spec, 'a')?.text === 'patched', String(r.reason));
r = submit(spec, { writer: 'agent:scribe', at: 104, action: 'patch', entryId: 'nope', entry: { text: 'x' } });
ok('patch 不存在的 id 被拒', r.ok === false && /先读再写/.test(r.reason));
r = submit(spec, { writer: 'system', at: 105, action: 'delete', entryId: 'a' });
ok('delete 靶向删', r.ok === true && readOne(spec, 'a') === null);

/* 5. 连写 20 条不丢 */
for (let i = 0; i < 20; i += 1) {
  const out = submit(spec, { writer: 'system', at: 200 + i, action: 'append', entry: { id: `i${i}`, text: `t${i}` } });
  if (!out.ok) throw new Error(`第 ${i} 条写失败：${out.reason}`);
}
const all = readAll(spec);
ok('连写 20 条一条不丢', all.length === 20 && new Set(all.map((e) => e.id)).size === 20, `条数=${all.length}`);

/* 6. 文件永远完整 */
const raw = JSON.parse(readFileSync(file, 'utf8'));
ok('写后文件可解析且 schema 在', raw.schema === 'test/v1' && Array.isArray(raw.entries));
ok('文件里没有 .tmp 残留', !readFileSync(file, 'utf8').includes('.tmp'));

/* 6.5 upsert 与批量提交 */
{
  const upFile = join(dir, 'upsert.json');
  const upSpec = {
    file: upFile, schema: 'test-up/v1', writers: ['agent:scribe', 'system'], key: 'rows',
    idOf: (e) => (typeof e.id === 'string' ? e.id : ''),
    validate: (e) => (typeof e.id === 'string' && e.id !== '' && typeof e.text === 'string' ? null : 'id/text 不合法'),
  };
  const { submitMany } = await import('../dist/core/persist/store.js');
  r = submit(upSpec, { writer: 'agent:scribe', at: 400, action: 'upsert', entry: { id: 'a', text: 'one', extra: 'keep' } });
  ok('upsert 不存在 ⇒ 追加', r.ok === true && readAll(upSpec).length === 1, JSON.stringify(r));
  r = submit(upSpec, { writer: 'agent:scribe', at: 401, action: 'upsert', entry: { id: 'a', text: 'two' } });
  const up = readAll(upSpec)[0];
  ok('upsert 存在 ⇒ 合并且保留外来字段', r.ok === true && up.text === 'two' && up.extra === 'keep', JSON.stringify(up));
  r = submit(upSpec, { writer: 'model:character', at: 402, action: 'upsert', entry: { id: 'b', text: 'x' } });
  ok('upsert 也受写者白名单约束', r.ok === false && /白名单/.test(r.reason), String(r.reason));

  const batch = submitMany(upSpec, [
    { writer: 'system', at: 403, action: 'upsert', entry: { id: 'c', text: 'c1' } },
    { writer: 'system', at: 403, action: 'upsert', entry: { id: 'd', text: 'd1' } },
  ]);
  ok('批量提交一次写两条', batch.ok === true && readAll(upSpec).length === 3, JSON.stringify(batch));
  const beforeBad = readAll(upSpec).length;
  const badBatch = submitMany(upSpec, [
    { writer: 'system', at: 404, action: 'upsert', entry: { id: 'e', text: 'ok' } },
    { writer: 'system', at: 404, action: 'upsert', entry: { id: 'f', text: 123 } },
  ]);
  ok('批量里有一条坏 ⇒ 整份放弃', badBatch.ok === false && readAll(upSpec).length === beforeBad, JSON.stringify(badBatch));
}

/* 7. 单例文档：鉴权 / 时间 / patch / replace */
const docFile = join(dir, 'doc.json');
const docSpec = {
  file: docFile, schema: 'test-doc/v1', writers: ['system', 'model:character'],
  validate: (doc) => (typeof doc.name === 'string' ? null : 'name 必须是字符串'),
};
const { writeDocument, readDocument } = await import('../dist/core/persist/store.js');

r = writeDocument(docSpec, { writer: 'agent:scribe', at: 300, action: 'patch', doc: { name: 'x' } });
ok('单例：未授权写者被拒', r.ok === false && /白名单/.test(r.reason), String(r.reason));
r = writeDocument(docSpec, { writer: 'system', at: 0, action: 'replace', doc: { name: 'x' } });
ok('单例：缺 at 被拒', r.ok === false && /at/.test(r.reason));
r = writeDocument(docSpec, { writer: 'model:character', at: 301, action: 'replace', doc: { name: 'x' } });
ok('单例：非 system 不许整份替换', r.ok === false && /只允许 system/.test(r.reason), String(r.reason));
r = writeDocument(docSpec, { writer: 'system', at: 302, action: 'replace', doc: { name: 'first', extra: 1 } });
ok('单例：system replace 成功', r.ok === true && readDocument({ file: docFile })?.name === 'first', String(r.reason));
r = writeDocument(docSpec, { writer: 'model:character', at: 303, action: 'patch', doc: { name: 'second' } });
const patched = readDocument({ file: docFile });
ok('单例：patch 只改字段、保留其余', r.ok === true && patched?.name === 'second' && patched?.extra === 1, JSON.stringify(patched));
ok('单例：schema 自动写对', patched?.schema === 'test-doc/v1');
r = writeDocument(docSpec, { writer: 'system', at: 304, action: 'patch', doc: { name: 42 } });
ok('单例：结构不合法被拒', r.ok === false && /name/.test(r.reason));

rmSync(dir, { recursive: true, force: true });
if (fails.length > 0) { console.error(`\n检查未过：${fails.length} 条`); process.exit(1); }
console.log('\n全部通过');
