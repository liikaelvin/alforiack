#!/usr/bin/env node
// estimate-toolfilter-savings-20261015.mjs —— 只读静态估算：9 角色 allow 收录工具集的 schema 体积 vs 全量。
// 口径：Σ known-tools.json 里该名字的 bytes（bytesSource=live-listTools 为主，缺失则注记）。
// token 两口径都给：① 字节/4（代理自身口径，instr.stdout.log 的 TOOLS 行）② 字节/2（本任务简报口径）。
import fs from 'node:fs';
const K = JSON.parse(fs.readFileSync('C:\\Users\\lenovo\\Documents\\deepseek-harness\\default-workspace\\team\\tools\\known-tools.json', 'utf8'));
const L = JSON.parse(fs.readFileSync('C:\\Users\\lenovo\\Documents\\deepseek-harness\\default-workspace\\team\\tools\\role-allowlists.json', 'utf8'))._lists;

const byName = new Map();
for (const t of K.tools) byName.set(typeof t === 'string' ? t : t.name, t);

const FULL = { n: K.sources[0].count, bytes: K.sources[0].bytes, when: K.sources[0].allNamesTakenAt, id: K.sources[0].id };
console.log(`全量基线 ${FULL.id}: ${FULL.n} 名 / ${FULL.bytes} B / 时点 ${FULL.when} ⇒ 字节/4=${Math.round(FULL.bytes / 4)} tok, 字节/2=${Math.round(FULL.bytes / 2)} tok`);
console.log(`known-tools 工具条目 ${K.tools.length} 条；∑bytes=${K.tools.reduce((s, t) => s + (t.bytes || 0), 0)}`);
console.log('role | n | Σbytes | 每工具均B | vs87名 省B | /4省tok | /2省tok');
const rows = [];
for (const [role, v] of Object.entries(L)) {
  const allow = v.allow;
  if (role.startsWith('tool-subagent')) continue; // 只算 duty-table 的 9 个落点
  let sum = 0, missing = [];
  for (const nm of allow) { const t = byName.get(nm); if (!t || !t.bytes) missing.push(nm); else sum += t.bytes; }
  rows.push({ role, n: allow.length, sum, missing });
}
for (const r of rows) {
  console.log(`${r.role} | ${r.n} | ${r.sum} | ${Math.round(r.sum / r.n)} | ${FULL.bytes - r.sum} | ${Math.round((FULL.bytes - r.sum) / 4)} | ${Math.round((FULL.bytes - r.sum) / 2)}${r.missing.length ? '  ⚠缺体积: ' + r.missing.join(',') : ''}`);
}
const sums = rows.reduce((s, r) => s + r.sum, 0);
console.log(`均值: Σbytes/角色=${Math.round(sums / rows.length)} B ⇒ 省 ${FULL.bytes - Math.round(sums / rows.length)} B ≈ ${Math.round((FULL.bytes - sums / rows.length) / 4)} tok(/4) 或 ${Math.round((FULL.bytes - sums / rows.length) / 2)} tok(/2)`);
console.log(`9 角色合计 Σbytes=${sums}（同一角色不叠加，仅示规模）`);
