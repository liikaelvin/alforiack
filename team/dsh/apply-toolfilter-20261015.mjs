#!/usr/bin/env node
// apply-toolfilter-20261015.mjs —— 落地 A：把 duty-table.json 的 9 个角色 toolFilter 换成 {allow:[...]}
//
// 纪律：
//   - 只动 roles.<role>.toolFilter 一个键；其它键（model/reasoningEffort/maxTokens/persona/id/label/...）零改动。
//   - 名字来源唯一：team/tools/role-allowlists.json 的 _lists。<role>.allow（不得自创）。
//   - 不写 deny，也不写 deny: []（空数组会被 swarm 拒绝启动）。
//   - 保持 JSON 缩进 2 空格（与现文件一致）。
//   - 默认 dry-run（不写盘）；--commit 才写盘。写盘前先做「除 toolFilter 外逐字节不变」的对照。
//
// 用法:
//   node apply-toolfilter-20261015.mjs --dry
//   node apply-toolfilter-20261015.mjs --commit
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const TABLE = 'C:\\Users\\lenovo\\.dsh\\storages\\swarm\\duty-table.json';
const LISTS = 'C:\\Users\\lenovo\\Documents\\deepseek-harness\\default-workspace\\team\\tools\\role-allowlists.json';

const mode = process.argv[2] === '--commit' ? 'commit' : 'dry';
const raw = fs.readFileSync(TABLE, 'utf8');
const table = JSON.parse(raw);
const lists = JSON.parse(fs.readFileSync(LISTS, 'utf8'))._lists;

// 不改写其它内容的对照：把解析后的对象按 2 空格重新序列化，必须与原文件逐字节相同。
const reserialized = JSON.stringify(table, null, 2) + '\n';
if (reserialized !== raw) {
  console.error('[apply] 中止：现文件不是「JSON.stringify(obj,null,2)+\\n」的规范形态 ⇒ 重写会波及无关字节');
  const a = raw.split('\n'), b = reserialized.split('\n');
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if (a[i] !== b[i]) { console.error(`  首处差异 行${i + 1}: 原=${JSON.stringify(a[i])} 新=${JSON.stringify(b[i])}`); break; }
  }
  process.exit(1);
}

const roles = Object.keys(table.roles);
const applied = [];
for (const role of roles) {
  if (!lists[role]) { console.error(`[apply] 中止：角色 ${role} 在 role-allowlists.json 里没有对应清单`); process.exit(1); }
  const allow = lists[role].allow;
  applied.push({ role, n: allow.length });
  table.roles[role].toolFilter = { allow };
}

// 自检 A：只多了 toolFilter 的改变 —— 逐角色比对除 toolFilter 外的全部键
const before = JSON.parse(raw);
for (const role of roles) {
  const b = { ...before.roles[role] }, a = { ...table.roles[role] };
  delete b.toolFilter; delete a.toolFilter;
  if (JSON.stringify(b) !== JSON.stringify(a)) { console.error(`[apply] 中止：角色 ${role} 的 toolFilter 以外字段被改动`); process.exit(1); }
}
for (const k of Object.keys(before)) if (k !== 'roles' && JSON.stringify(before[k]) !== JSON.stringify(table[k])) { console.error(`[apply] 中止：顶层键 ${k} 被改动`); process.exit(1); }

// 自检 B：写出的形态里没有 deny / 空数组
const out = JSON.stringify(table, null, 2) + '\n';
const chk = JSON.parse(out);
for (const role of roles) {
  const tf = chk.roles[role].toolFilter;
  if (Object.keys(tf).join(',') !== 'allow') { console.error(`[apply] 中止：${role}.toolFilter 的键是 ${Object.keys(tf)}（必须只有 allow）`); process.exit(1); }
  if (!Array.isArray(tf.allow) || tf.allow.length === 0) { console.error(`[apply] 中止：${role}.toolFilter.allow 为空`); process.exit(1); }
}

console.log(`[apply] 模式=${mode} ｜ 角色 ${roles.length} 个 ｜ 逐角色 allow 条数: ${applied.map((x) => `${x.role}=${x.n}`).join(' ')}`);
console.log(`[apply] 改前 sha256_16=${crypto.createHash('sha256').update(raw).digest('hex').slice(0, 16)} 字节=${Buffer.byteLength(raw)} 行=${raw.split('\n').length}`);
console.log(`[apply] 改后 sha256_16=${crypto.createHash('sha256').update(out).digest('hex').slice(0, 16)} 字节=${Buffer.byteLength(out)} 行=${out.split('\n').length}`);

if (mode === 'commit') {
  fs.writeFileSync(TABLE, out, 'utf8');
  console.log('[apply] 已写盘');
} else {
  console.log('[apply] dry-run，未写盘（加 --commit 才写）');
}
