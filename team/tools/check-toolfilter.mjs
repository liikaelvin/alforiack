#!/usr/bin/env node
// check-toolfilter.mjs —— 只读校验：把一个 toolFilter{allow?,deny?} 里的每个名字对着 known-tools.json 比对。
//
// 为什么需要它：swarm 侧 `sanitizeToolNames()`（dsh-swarm-orchestrator/lib/service.js:36-70）对
//   deny 里出现未知名 ⇒ 直接 `refusal: 'deny-list contains unknown tools; launch refused rather than widening access'`
//   ⇒ **整个 run 的任务全部拒绝启动**（不是忽略那一个名字）。
//   deny: [] / allow: [] 空数组 ⇒ `refusal: 'empty tool restrictions are ambiguous; launch refused'`。
//   allow 里未知名 ⇒ 静默丢弃；若 allow 全被丢光 ⇒ refusal（整条 filter 被忽略而非放宽）。
// 所以名字必须**对着真实目录**逐个核过再写进配置。本脚本就是那道闸。
//
// 用法（只读，不写任何文件）：
//   node check-toolfilter.mjs --allow a,b,c [--deny d,e]
//   node check-toolfilter.mjs --file filter.json     # filter.json = {"allow":[...],"deny":[...]}
//   node check-toolfilter.mjs --json '{"deny":["pwsh"]}'
//   node check-toolfilter.mjs --self-test            # 自测：故意塞一个假名，必须非 0 退出
//
// 退出码：0 = 全部合法且非空；1 = 有非法名；2 = 用法/读盘错误；3 = 空数组（会被 swarm 拒绝）。
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const KNOWN = path.join(HERE, 'known-tools.json');

function fail(code, msg) {
  console.error(`[check-toolfilter] ${msg}`);
  process.exit(code);
}

function parseArgs(argv) {
  const out = { allow: null, deny: null, selfTest: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--allow') out.allow = (argv[++i] ?? '').split(',');
    else if (a === '--deny') out.deny = (argv[++i] ?? '').split(',');
    else if (a === '--file') out.file = argv[++i];
    else if (a === '--json') out.json = argv[++i];
    else if (a === '--key') out.key = argv[++i];
    else if (a === '--all') out.all = true;
    else if (a === '--self-test') out.selfTest = true;
    else if (a === '--help' || a === '-h') { console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1, 20).join('\n')); process.exit(0); }
    else fail(2, `未知参数 ${JSON.stringify(a)}（--help 看用法）`);
  }
  return out;
}

function loadKnown() {
  if (!fs.existsSync(KNOWN)) fail(2, `找不到 ${KNOWN}`);
  const bytes = fs.readFileSync(KNOWN);
  const fp = crypto.createHash('sha256').update(bytes).digest('hex');
  const j = JSON.parse(bytes.toString('utf8'));
  if (!Array.isArray(j.tools)) fail(2, 'known-tools.json 结构不对：缺 .tools 数组');
  const names = new Set(j.tools.map((t) => (typeof t === 'string' ? t : t && t.name)).filter(Boolean));
  return { j, names, fp, bytes: bytes.length };
}

function check(filter, known) {
  const res = { ok: true, problems: [], perKey: {} };
  const keys = ['allow', 'deny'].filter((k) => filter[k] !== undefined);
  if (keys.length === 0) { res.ok = false; res.problems.push('filter 里 allow 与 deny 都没有：swarm 的 parseToolFilter 会报 "toolFilter must declare allow and/or deny"'); return res; }
  for (const key of keys) {
    const list = filter[key];
    if (!Array.isArray(list)) { res.ok = false; res.problems.push(`${key} 不是数组`); continue; }
    const clean = list.map((s) => String(s).trim()).filter(Boolean);
    const legal = clean.filter((n) => known.names.has(n));
    const illegal = clean.filter((n) => !known.names.has(n));
    const dup = clean.filter((n, i) => clean.indexOf(n) !== i);
    res.perKey[key] = { declared: list.length, legal, illegal, dup: [...new Set(dup)] };
    if (illegal.length) {
      res.ok = false;
      res.problems.push(key === 'deny'
        ? `${key} 含 ${illegal.length} 个未知名 ⇒ swarm 会以 "deny-list contains unknown tools; launch refused rather than widening access" 拒绝启动整个 run`
        : `${key} 含 ${illegal.length} 个未知名 ⇒ 会被静默丢弃（allow 全丢光才会 refusal）`);
    }
    if (clean.length === 0) { res.ok = false; res.problems.push(`${key} 是空数组 ⇒ swarm 会以 "empty tool restrictions are ambiguous; launch refused" 拒绝启动`); }
    if (res.perKey[key].legal.length > 15 && key === 'allow') res.problems.push(`提示（不算错）：allow 有 ${res.perKey[key].legal.length} 项 > 15，超出本批目标 10–15`);
  }
  return res;
}

const args = parseArgs(process.argv.slice(2));
const known = loadKnown();

console.log(`[check-toolfilter] known-tools.json ｜ ${known.names.size} 名 ｜ ${known.bytes} B ｜ sha256_16=${known.fp.slice(0, 16)} ｜ 取数时点 ${new Date().toISOString()}`);

if (args.selfTest) {
  // 负控制：假名必须被判非法并给出非 0 退出码
  const before = process.exitCode;
  const bad = check({ allow: ['read', 'no_such_tool_zzz'] }, known);
  console.log(`[self-test] allow 里塞假名 no_such_tool_zzz ⇒ ok=${bad.ok} illegal=[${bad.perKey.allow.illegal.join(',')}]`);
  const bad2 = check({ deny: ['pwsh', 'also_not_a_tool_qqq'] }, known);
  console.log(`[self-test] deny 里塞假名 also_not_a_tool_qqq ⇒ ok=${bad2.ok} illegal=[${bad2.perKey.deny.illegal.join(',')}]`);
  const bad3 = check({ deny: [] }, known);
  console.log(`[self-test] deny: [] ⇒ ok=${bad3.ok}（应 false）`);
  const good = check({ allow: ['read', 'write', 'pwsh'] }, known);
  console.log(`[self-test] 正样本 allow=[read,write,pwsh] ⇒ ok=${good.ok}（应 true）`);
  const pass = !bad.ok && !bad2.ok && !bad3.ok && good.ok;
  console.log(`[self-test] 负控制真报错=${!bad.ok && !bad2.ok} ｜ 空数组被抓=${!bad3.ok} ｜ 正样本通过=${good.ok}`);
  console.log(`[self-test] 结论=${pass ? '通过' : '不通过'}`);
  void before;
  process.exit(pass ? 0 : 1);
}

let filter;
if (args.all) {
  // 批量模式：跑 team/tools/role-allowlists.json 的 _lists 里每一条
  const P = path.join(HERE, 'role-allowlists.json');
  if (!fs.existsSync(P)) fail(2, `找不到 ${P}`);
  const j = JSON.parse(fs.readFileSync(P, 'utf8'));
  const lists = j._lists ?? j;
  let bad = 0;
  const rows = [];
  for (const [key, v] of Object.entries(lists)) {
    const r = check(v, known);
    if (!r.ok) bad++;
    rows.push({ key, n: r.perKey.allow?.declared ?? 0, legal: r.perKey.allow?.legal.length ?? 0, illegal: r.perKey.allow?.illegal ?? [], ok: r.ok });
  }
  for (const x of rows) {
    console.log(`  ${x.ok ? '合法' : '非法'}  ${x.key.padEnd(18)} 声明=${String(x.n).padStart(2)} 合法=${String(x.legal).padStart(2)}${x.illegal.length ? '  非法=' + x.illegal.join(',') : ''}`);
  }
  console.log(`[check-toolfilter] 批量结论：${rows.length} 份，非法 ${bad} 份`);
  process.exit(bad === 0 ? 0 : 1);
}
if (args.file && args.key) {
  const j = JSON.parse(fs.readFileSync(args.file, 'utf8'));
  const src = j._lists ?? j;
  if (!(args.key in src)) fail(2, `${args.file} 里没有键 ${JSON.stringify(args.key)}`);
  filter = src[args.key];
} else if (args.file) {
  try { filter = JSON.parse(fs.readFileSync(args.file, 'utf8')); }
  catch (e) { fail(2, `读 ${args.file} 失败：${e.message}`); }
} else if (args.json) {
  try { filter = JSON.parse(args.json); }
  catch (e) { fail(2, `--json 解析失败：${e.message}`); }
} else if (args.allow || args.deny) {
  filter = {};
  if (args.allow) filter.allow = args.allow;
  if (args.deny) filter.deny = args.deny;
} else {
  fail(2, '没给过滤对象。用法：--allow a,b / --deny a,b / --file f.json / --json \'{...}\' / --all / --self-test');
}

const r = check(filter, known);
for (const [key, v] of Object.entries(r.perKey)) {
  console.log(`  合法名单（${key}，${v.legal.length}）: ${v.legal.join(', ') || '—'}`);
  console.log(`  非法名单（${key}，${v.illegal.length}）: ${v.illegal.join(', ') || '—'}`);
  if (v.dup.length) console.log(`  重复名（${key}）: ${v.dup.join(', ')}`);
}
for (const p of r.problems) console.log(`  ! ${p}`);
console.log(`[check-toolfilter] 结论=${r.ok ? '合法' : '非法'}`);
process.exit(r.ok ? 0 : 1);
