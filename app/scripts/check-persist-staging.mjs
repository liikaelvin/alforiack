#!/usr/bin/env node
/**
 * app/scripts/check-persist-staging.mjs —— 草稿区 + 提交自检
 *
 * 判据：
 *  1. 未授权写者 ⇒ 开不了草稿
 *  2. 缺 at ⇒ 开不了草稿
 *  3. openDraft 产出**镜像副本**；真实文件逐字不变
 *  4. 在草稿上改条目 ⇒ 真实文件仍然不变（未提交 = 不生效）
 *  5. 草稿里塞坏条目 ⇒ commit 整份拒绝、真实文件不动
 *  6. 合法草稿 ⇒ commit 原子覆盖、真实文件生效、草稿删除
 *  7. meta 不符（source/writer）⇒ 拒绝
 */
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const { openDraft, readDraft, commitDraft } = await import('../dist/core/persist/staging.js');

const fails = [];
const ok = (label, cond, detail = '') => {
  if (cond) console.log(`  ok  ${label}`);
  else { fails.push(`${label} ${detail}`); console.log(`  FAIL ${label} ${detail}`); }
};

const dir = mkdtempSync(join(tmpdir(), 'xinyun-staging-'));
const file = join(dir, 'library.json');
const store = {
  file, schema: 'test-lib/v1', writers: ['agent:scribe', 'system'], key: 'entries',
  idOf: (e) => (typeof e.id === 'string' ? e.id : ''),
  validate: (e) => (typeof e.id === 'string' && e.id !== '' && typeof e.text === 'string' && e.text.trim() !== '' ? null : 'id/text 不合法'),
};

/* 先放一份真实数据 */
writeFileSync(file, `${JSON.stringify({ schema: 'test-lib/v1', entries: [{ id: 'a', text: '原文' }] }, null, 2)}\n`, 'utf8');
const originalText = readFileSync(file, 'utf8');

/* 1. 写者不在白名单 */
let r = openDraft(store, { writer: 'model:character', at: 100, source: file });
ok('未授权写者开不了草稿', r.ok === false && /白名单/.test(r.reason), String(r.reason));

/* 2. 缺 at */
r = openDraft(store, { writer: 'agent:scribe', at: 0, source: file });
ok('缺 at 开不了草稿', r.ok === false && /at/.test(r.reason));

/* 3. 镜像副本；真实文件不变 */
r = openDraft(store, { writer: 'agent:scribe', at: 1796383000, source: file });
ok('openDraft 成功且镜像 1 条', r.ok === true && r.entries === 1, JSON.stringify(r));
ok('草稿文件已建', existsSync(r.path));
ok('真实文件逐字未变（开草稿）', readFileSync(file, 'utf8') === originalText);

/* 4. 在草稿上改，真实文件仍不变 */
const draft = JSON.parse(readFileSync(r.path, 'utf8'));
draft.entries.push({ id: 'b', text: '抄写新条目' });
writeFileSync(r.path, JSON.stringify(draft, null, 2), 'utf8');
ok('草稿改了 2 条', readDraft(store, 'agent:scribe').entries.length === 2);
ok('未提交 ⇒ 真实文件仍只有 1 条（不生效）', readFileSync(file, 'utf8') === originalText);

/* 5. 坏条目 ⇒ 整份拒绝 */
const bad = JSON.parse(readFileSync(r.path, 'utf8'));
bad.entries.push({ id: '', text: '' });
writeFileSync(r.path, JSON.stringify(bad, null, 2), 'utf8');
let c = commitDraft(store, 'agent:scribe');
ok('坏条目 ⇒ 整份拒绝', c.ok === false && /结构不合法/.test(c.reason), String(c.reason));
ok('拒绝后真实文件仍逐字未变', readFileSync(file, 'utf8') === originalText);

/* 6. 合法草稿 ⇒ 提交生效 */
const good = JSON.parse(readFileSync(r.path, 'utf8'));
good.entries = good.entries.filter((e) => e.id !== '');
writeFileSync(r.path, JSON.stringify(good, null, 2), 'utf8');
c = commitDraft(store, 'agent:scribe');
ok('合法草稿提交成功', c.ok === true && c.written === 2, JSON.stringify(c));
const after = JSON.parse(readFileSync(file, 'utf8'));
ok('真实文件已生效（2 条）', Array.isArray(after.entries) && after.entries.length === 2, JSON.stringify(after.entries));
ok('提交后草稿被删', existsSync(r.path) === false);

/* 7. meta 不符 */
writeFileSync(r.path, JSON.stringify({ meta: { writer: 'agent:scribe', at: 1, source: join(dir, 'other.json') }, entries: [] }, null, 2), 'utf8');
c = commitDraft(store, 'agent:scribe');
ok('meta.source 不符 ⇒ 拒绝', c.ok === false && /不符/.test(c.reason), String(c.reason));

rmSync(dir, { recursive: true, force: true });
if (fails.length > 0) { console.error(`\n检查未过：${fails.length} 条`); process.exit(1); }
console.log('\n全部通过');
