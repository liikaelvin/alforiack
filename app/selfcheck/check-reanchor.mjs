#!/usr/bin/env node
/**
 * app/selfcheck/check-reanchor.mjs —— 「资产加行后必须重锚」机检（`reanchor-rule` 立件，2026-10-16）
 * 判据（只读检件声明＋当前资产，不读申报）：① 每个 `TARGETS` 行号在件内**恰有一条** `- `file` L<n>：` 标注，
 * 且标注引文是**该行当前原文**的前缀（对不上 ⇒ 该行下方加过行、行号已漂、未重锚）；另有不在表内的行号 ⇒ 报「多余标注」。
 * ② `HASHES` ＝ **剥掉件末标注块后正文**的 sha256（块头字面量取自检件 `const HEADER`；不等 ⇒ 正文被改或未随件更新）。
 * ③ 同一检件里两表的文件键集合必须一致。
 * 负控制（**不报错即本件无效**）：① 正文插一行 ⇒ 行号漂移必报；② 改声明哈希末位 ⇒ 必报；③ 抹一条标注 ⇒ 必报「标注数=0」。
 * 扫描范围＝`app/selfcheck/*.mjs` 里形如 `const TARGETS = { '文件': [行号…] }`／`const HASHES = { '文件': 'sha256' }` 的对象声明。
 * 用法：`"$n" app/selfcheck/check-reanchor.mjs [工作区根]`；退出码 0＝一致 · 1＝有件不一致 · 2＝无声明。
 */
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// argv[2] 只在是路径时当工作区根（check-all.mjs 同进程 import 时会带上 `--filter …`）。
const ARG = process.argv[2];
const ROOT = resolve(ARG !== undefined && !ARG.startsWith('-') ? ARG : fileURLToPath(new URL('../../', import.meta.url)));
const SELFDIR = 'app/selfcheck';
const sha = (s) => createHash('sha256').update(s).digest('hex');

/** 取检件里的 TARGETS／HASHES／HEADER 声明。 */
export function readDecls(src) {
  const lit = (n) => (new RegExp(`const ${n} = \\{([\\s\\S]*?)\\};`).exec(src) ?? [])[1] ?? null;
  const targets = {}, hashes = {}, t = lit('TARGETS'), h = lit('HASHES');
  if (t !== null) for (const m of t.matchAll(/'([^']+)':\s*\[([^\]]*)\]/g)) targets[m[1]] = (m[2].match(/\d+/g) ?? []).map(Number);
  if (h !== null) for (const m of h.matchAll(/'([^']+)':\s*'([0-9a-f]{64})'/g)) hashes[m[1]] = m[2];
  return { targets, hashes, header: (/const HEADER = '([^']+)';/.exec(src) ?? [])[1] ?? null };
}
/** 剥掉件末标注块 ⇒ 正文（口径同 check-time-sweep：块前那一个分隔换行属新增行）。 */
export function body(text, header) {
  const i = header === null ? -1 : text.lastIndexOf(`\n${header}\n`);
  return i === -1 ? text : text.slice(0, i);
}
/** 纯函数：一致性审计。texts：文件→当前内容（缺件填 null）。返回不一致条目数组。 */
export function audit({ texts, targets, hashes, header }) {
  const bad = [];
  if (Object.keys(targets).sort().join(',') !== Object.keys(hashes).sort().join(',')) bad.push('TARGETS/HASHES 键集合不一致');
  for (const [file, nums] of Object.entries(targets)) {
    const text = texts[file];
    if (typeof text !== 'string') { bad.push(`${file}:文件不存在`); continue; }
    const lines = body(text, header).split('\n');
    const own = [];
    for (const l of text.split('\n')) {
      const m = /^- `([^`]+)` L(\d+)：「([^」]*)」/u.exec(l);
      if (m !== null && m[1] === file) own.push({ n: Number(m[2]), quote: m[3] });
    }
    for (const n of nums) {
      const hit = own.filter((a) => a.n === n);
      const src = (lines[n - 1] ?? '').trim();
      if (hit.length !== 1) bad.push(`${file} L${n}:标注数=${hit.length}`);
      else if (lines.length < n) bad.push(`${file} L${n}:该行不存在（正文${lines.length}行）`);
      else if (src === '') bad.push(`${file} L${n}:该行为空，引文无着落`);
      else if (!src.startsWith(hit[0].quote.replace(/…$/u, ''))) bad.push(`${file} L${n}:引文≠该行原文`);
    }
    const extra = own.filter((a) => !nums.includes(a.n)).map((a) => a.n);
    if (extra.length > 0) bad.push(`${file}:多余标注 L${extra.join(',')}`);
  }
  for (const [file, want] of Object.entries(hashes)) {
    const got = typeof texts[file] === 'string' ? sha(body(texts[file], header)) : null;
    if (got === null) bad.push(`${file}:文件不存在`);
    else if (got !== want) bad.push(`${file}:正文哈希=${got.slice(0, 12)}≠声明${want.slice(0, 12)}`);
  }
  return bad;
}
function main() {
  const SELF = 'check-reanchor.mjs'; // 本件自身含声明样例文字，故不自扫
  const decls = [];
  for (const f of readdirSync(join(ROOT, SELFDIR)).filter((x) => x.endsWith('.mjs') && x !== SELF).sort()) {
    const d = readDecls(readFileSync(join(ROOT, SELFDIR, f), 'utf8'));
    if (Object.keys(d.targets).length > 0 || Object.keys(d.hashes).length > 0) decls.push({ f, ...d });
  }
  if (decls.length === 0) { console.error('[check-reanchor] 前置不满足：app/selfcheck 内无 TARGETS/HASHES 声明'); process.exit(2); }
  const load = (keys) => Object.fromEntries([...new Set(keys)].map((k) => [k, existsSync(join(ROOT, k)) ? readFileSync(join(ROOT, k), 'utf8') : null]));
  const badFiles = [], badAssets = new Set();
  for (const d of decls) {
    const bad = audit({ texts: load([...Object.keys(d.targets), ...Object.keys(d.hashes)]), targets: d.targets, hashes: d.hashes, header: d.header });
    if (bad.length > 0) { badFiles.push(`${d.f} 不一致${bad.length}处：${bad.slice(0, 3).join('；')}`); for (const b of bad) badAssets.add(b.split(/[:：]/)[0]); }
  }
  const p = decls[0], probe = Object.keys(p.targets)[0], num = p.targets[probe][0];
  const T = load([...Object.keys(p.targets), ...Object.keys(p.hashes)]);
  const A = (o) => audit({ texts: T, targets: p.targets, hashes: p.hashes, header: p.header, ...o });
  const nc1 = A({ texts: { ...T, [probe]: T[probe].replace('\n', '\n新增行\n') } }).length > 0;
  const nc2 = A({ hashes: { ...p.hashes, [probe]: p.hashes[probe].slice(0, 63) + (p.hashes[probe].endsWith('0') ? '1' : '0') } }).length > 0;
  const nc3 = A({ texts: { ...T, [probe]: T[probe].split('\n').filter((l) => !l.startsWith(`- \`${probe}\` L${num}：`)).join('\n') } }).some((x) => x.endsWith('标注数=0'));
  console.log(`[check-reanchor] 检件=${decls.length}；不一致检件=${badFiles.length}；不一致资产=${badAssets.size}（${[...badAssets].slice(0, 5).join('／')}）`);
  for (const b of badFiles) console.log(`  FAIL  ${b}`);
  console.log(nc1 && nc2 && nc3 ? '  PASS  负控制：插行⇒行号漂移报错／改哈希⇒不等／抹标注⇒报缺' : `  FAIL  负控制无效 nc1=${nc1} nc2=${nc2} nc3=${nc3}`);
  process.exit(badFiles.length === 0 && nc1 && nc2 && nc3 ? 0 : 1);
}
// 默认跑主流程：直接运行、或被 check-all.mjs 同进程 import 时都算数；
// 仅回放脚本（`_tmp/reanchor-rule/replay-prefix.mjs`）以 lib 模式 import 时跳过。
if (process.env.CHECK_REANCHOR_LIB !== '1') main();
