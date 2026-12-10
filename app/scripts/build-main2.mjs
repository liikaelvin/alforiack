#!/usr/bin/env node
// build-main2.mjs —— A–D 按序拼接 theory/MAIN.md；只删「逐字重复的整段」（保留首次出现），正文不改写
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';
const ROOT = path.resolve(decodeURI(new URL('../../', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')));
const VOLS = ['A', 'B', 'C', 'D'];
const split = (t) => t.split(/((?:\r?\n[ \t]*){2,})/).map((s, i) => ({ text: s, isSep: i % 2 === 1 }));
function dedupe(segs, seen, vol, file, log) {
  const kept = []; let d = 0;
  for (let i = 0; i < segs.length; i++) {
    const s = segs[i];
    if (s.isSep) { kept.push(s); continue; }
    const k = s.text.trim();
    if (k && seen.has(k)) { d++; log.push({ file, from: seen.get(k), head: k.split('\n')[0].slice(0, 80) }); if (segs[i + 1]?.isSep) i++; continue; }
    if (k) seen.set(k, vol); kept.push(s);
  }
  return { body: kept.map((s) => s.text).join(''), deleted: d };
}
if (process.argv.includes('--selftest')) { // 正控：合成重复段须删 1 次且留首次；负控：无重复须 0 删除
  const a = dedupe(split('甲。\n\n乙。\n\n乙。\n\n丙。\n'), new Map(), 'A', 'fix', []);
  const b = dedupe(split('甲。\n\n乙。\n'), new Map(), 'A', 'fix2', []);
  const ok = a.deleted === 1 && a.body === '甲。\n\n乙。\n\n丙。\n' && b.deleted === 0;
  console.log(JSON.stringify({ selftest: { dupDeleted: a.deleted, okDup: a.deleted === 1, okFirst: a.body === '甲。\n\n乙。\n\n丙。\n', okNone: b.deleted === 0, ok } }));
  process.exit(ok ? 0 : 1);
}
// 章级：D 卷用 `#`，A/B/C 用 `##`；各卷首行的一级标题是卷名，不入目录
const heads = (b) => [...b.matchAll(/^(#{1,2}) (.+)$/gm)]
  .map((m) => ({ level: m[1].length === 1 ? (m.index === 0 ? 0 : 2) : 2, title: m[2].trim() }))
  .filter((h) => h.level === 2);
const seen = new Map(), deleted = [], out = [], vols = [];
for (const v of VOLS) {
  const file = `theory/MAIN-${v}.md`; const raw = fs.readFileSync(path.join(ROOT, file), 'utf8');
  const { body, deleted: d } = dedupe(split(raw.replace(/\n$/, '')), seen, v, file, deleted);
  vols.push({ vol: v, file, srcLines: raw.split('\n').length - 1, srcBytes: Buffer.byteLength(raw), dupDeleted: d });
  out.push({ v, file, body });
}
const toc = ['# 理论主文档 MAIN（A–D 合成本）', '', '> 机械拼接产物，由 `app/scripts/build-main2.mjs` 生成，勿手改。',
  '> 拼接序 A→B→C→D；正文逐字保留源卷；仅删「逐字重复的整段」并保留首次出现。', '', '## 总目录', ''];
for (const { v, file, body } of out) { toc.push(`### ${v} 卷（源：\`${file}\`）`, ''); for (const h of heads(body)) toc.push(`- ${h.title}`); toc.push(''); }
toc.push('## 对照表（章 ← 组）', '', '| 卷 | 章数 | 覆盖范围 | 源件 |', '|---|---|---|---|');
for (const { v, file, body } of out) { const h = heads(body); toc.push(`| ${v} | ${h.length} | ${h[0].title} … ${h.at(-1).title} | \`${file}\` |`); }
const finalText = [toc.join('\n'), ...out.map(({ v, body }) => `\n\n---\n\n<!-- 卷 ${v} 起 -->\n${body}\n`)].join('').replace(/\n*$/, '\n');
fs.writeFileSync(path.join(ROOT, 'theory/MAIN.md'), finalText, 'utf8');
let missing = 0; // 自检：各卷剩余正文行须逐字、同序出现
for (const { body } of out) { let c = 0; for (const l of body.split('\n').filter((l) => l.trim())) { const at = finalText.indexOf(l, c); if (at < 0) { missing++; break; } c = at + l.length; } }
const stats = { volumes: vols, deleted, dupDeletedTotal: deleted.length, totalLines: finalText.split('\n').length - 1,
  totalBytes: Buffer.byteLength(finalText), sha256: crypto.createHash('sha256').update(finalText).digest('hex'), missingLines: missing };
fs.writeFileSync(path.join(ROOT, '_tmp/merge-main2/stats.json'), JSON.stringify(stats, null, 2), 'utf8');
console.log(JSON.stringify({ out: 'theory/MAIN.md', lines: stats.totalLines, bytes: stats.totalBytes, sha16: stats.sha256.slice(0, 16), deleted: stats.dupDeletedTotal, missingLines: missing, volumes: vols }, null, 2));
if (missing) { console.error('FAIL: 正文行未逐字出现'); process.exit(1); }
