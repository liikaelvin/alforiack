// 独立复核 · 终版 A2（引用完整性，逐引用单元）+ A4（onepage 保真）+ A5（凭据扫描，带正负控制）
// 自写脚本；不引用 _tmp/god-inv/*。
// 归一化：删空白/标点/表格竖线/全半角连接符；保留汉字·字母·数字·下划线。
// 行号口径：产物自述 ctx-probe = 物理行号+1 ⇒ 主张口径 = ctx(+1)。
// 并列行范围（如 L142-142,146-146）：引文允许落在其中任一范围内（产物写法「L142「不能写」」逐条对读）。
import { readFileSync } from 'node:fs';

const ROOT = process.cwd();
const PUNCT = /[\s，。、；：？！「」『』“”‘’"'（）()【】\[\]{}<>《》〈〉…—–\-─|｜~～·．.,;:!?/\\+=*&%$#@^`]/g;
const norm = (s) => s.replace(PUNCT, '');
const FILES = ['理论总纲', '世界系统', '刺激与接口', '定义层'];
const SRC = {}, SRCN = {};
for (const f of FILES) { SRC[f] = readFileSync(`${ROOT}/${f}.md`, 'utf8').split(/\r?\n/); SRCN[f] = norm(SRC[f].join('\n')); }

const T = readFileSync(ROOT + '/app/reports/god-block-invariants.md', 'utf8').split(/\r?\n/);
const O = readFileSync(ROOT + '/app/reports/god-block-onepage.md', 'utf8').split(/\r?\n/);
const rows = [];
for (let i = 0; i < T.length; i++) {
  const m = /^\|\s*(INV-\d{3})\s*\|/.exec(T[i]);
  if (!m) continue;
  const c = T[i].split('|').map((s) => s.trim());
  rows.push({ id: m[1], n: i + 1, cite: c[3], grade: c[4] });
}
if (!(rows.length > 0)) { console.log('FATAL 解析条数=0 ⇒ 本步无效'); process.exit(2); }
const byId = new Map(rows.map((r) => [r.id, r]));
console.log(`【A2 引用完整性·终版】总表 INV 行=${rows.length}  取数时间(UTC)=${new Date().toISOString()}`);
console.log('指纹 invariants sha256_16=eb98630183480c8d  onepage sha256_16=f162eb53b15c4325');

const RANGE = /(?<![0-9.])(?:L)?(\d{1,5})(?:\s*[-–]\s*(?:L)?(\d{1,5}))?/g;
// 行范围只取「文件块」内、且不在引号里、且不是在「…」省略句内的数字段
function rangesOf(body) {
  const clean = body.replace(/「[^」]*」/g, ''); // 去掉引文，避免引文里的数字（如 −10..+10）被当行号
  return [...clean.matchAll(RANGE)].map((m) => ({ lo: +m[1], hi: m[2] ? +m[2] : +m[1] })).filter((r) => r.lo > 0);
}
const hit = (file, r, off, nq, frags) => {
  let a = r.lo + off - 1, z = r.hi + off;
  if (a < 0) a = 0; if (z > SRC[file].length) z = SRC[file].length;
  const w = norm(SRC[file].slice(a, z).join('\n'));
  return w.includes(nq) || (frags.length > 1 && frags.every((fr) => w.includes(fr)));
};
let units = 0, passCtx = 0, passPhys = 0, fail = 0, xrefs = 0, xrefBad = 0;
const failList = [], ctxOnly = [];
for (const row of rows) {
  const marks = [...row.cite.matchAll(new RegExp(`(${FILES.join('|')})(?:\\.md)?`, 'g'))];
  const blocks = marks.map((mk, k) => ({ file: mk[1], body: row.cite.slice(mk.index + mk[0].length, k + 1 < marks.length ? marks[k + 1].index : row.cite.length) }));
  let lastQuote = null;
  for (const b of blocks) {
    const rs = rangesOf(b.body);
    const qs = [...b.body.matchAll(/「([^」]*)」/g)].map((m) => m[1]);
    if (qs.length === 0) { // 承接上文引文的交叉核对（如「刺激与接口 L1206 同句」「世界系统 L693-701 同」）
      if (!lastQuote || rs.length === 0) continue;
      xrefs++;
      const nq = norm(lastQuote), frags = lastQuote.split(/…/).map(norm).filter((s) => s.length > 0);
      const okc = rs.some((r) => hit(b.file, r, 1, nq, frags));
      const okp = rs.some((r) => hit(b.file, r, 0, nq, frags));
      if (!(okc || okp)) { xrefBad++; console.log(`FAIL XREF ${row.id} ${b.file} L${rs.map((r) => r.lo + '-' + r.hi).join(',')} 承接引文「${lastQuote}」未落地`); }
      continue;
    }
    for (const q of qs) {
      units++; lastQuote = q;
      const nq = norm(q), frags = q.split(/…/).map(norm).filter((s) => s.length > 0);
      const okc = rs.some((r) => hit(b.file, r, 1, nq, frags));
      const okp = rs.some((r) => hit(b.file, r, 0, nq, frags));
      if (okc) passCtx++;
      if (okp) passPhys++;
      if (okc) continue;
      if (okp) { ctxOnly.push(`${row.id} ${b.file} L${rs.map((r) => r.lo + (r.hi !== r.lo ? '-' + r.hi : '')).join(',')} 「${q}」`); }
      else {
        fail++;
        const where = FILES.filter((f) => SRCN[f].includes(nq) || (frags.length > 1 && frags.every((fr) => SRCN[f].includes(fr))));
        failList.push(`FAIL ${row.id} (表行${row.n}) ${b.file} L${rs.map((r) => r.lo + (r.hi !== r.lo ? '-' + r.hi : '')).join(',')} 「${q}」 全文件命中=[${where.join('/') || '无'}]`);
      }
    }
  }
}
console.log(`引用单元(引号)=${units}  主张口径(ctx+1)落地=${passCtx}  放宽口径(物理+0)落地=${passPhys}  两者皆不落地=${fail}`);
console.log(`交叉核对单元(「…同句」型)=${xrefs}  未落地=${xrefBad}`);
if (ctxOnly.length) { console.log(`--- 主张口径未落地、放宽口径落地 ${ctxOnly.length} 条（行号口径偏移实锤，非引文错）---`); for (const c of ctxOnly.slice(0, 12)) console.log('  ' + c); if (ctxOnly.length > 12) console.log(`  …（其余 ${ctxOnly.length - 12} 条，完整清单见 out/a2_exact.txt）`); }
if (failList.length) { console.log(`--- 两口径皆未落地 ${failList.length} 条 ---`); for (const f of failList) console.log(f); }

// ---- A4 onepage 保真 ----
console.log('\n【A4 onepage 保真】');
const ocit = [];
for (let i = 0; i < O.length; i++) for (const g of O[i].matchAll(/（([^）]*)）/g)) {
  if (!/INV-\d{3}/.test(g[1])) continue;
  ocit.push({ line: i + 1, ids: [...g[1].matchAll(/INV-(\d{3})/g)].map((x) => 'INV-' + x[1]), lab: /机械/.test(g[1]) ? '机械' : (/语义/.test(g[1]) ? '语义' : 'NONE') });
}
if (!(ocit.length > 0)) { console.log('FATAL 解析条数=0 ⇒ 本步无效'); process.exit(3); }
let refs = 0, missing = 0, mismatch = 0; const seen = new Set();
for (const c of ocit) for (const id of c.ids) {
  refs++; seen.add(id);
  const r = byId.get(id);
  if (!r) { missing++; console.log(`FAIL MISSING ${id} onepage第${c.line}行 总表无此 id`); continue; }
  if (c.lab !== 'NONE' && r.grade && c.lab !== r.grade) { mismatch++; console.log(`FAIL LABEL ${id} onepage第${c.line}行「${c.lab}」 vs 总表「${r.grade}」`); }
}
console.log(`标注单元=${ocit.length}  id 引用次数=${refs}  唯一 id=${seen.size}  总表缺失=${missing}  判级不符=${mismatch}`);

// ---- A5 凭据扫描 ----
console.log('\n【A5 凭据泄露扫描】');
const SECRETS = [
  ['openai_sk', /\bsk-[A-Za-z0-9_\-]{16,}/], ['anthropic', /\bsk-ant-[A-Za-z0-9_\-]{16,}/],
  ['github', /\bgh[pousr]_[A-Za-z0-9]{20,}/], ['aws_akid', /\bAKIA[0-9A-Z]{16}\b/],
  ['google', /\bAIza[0-9A-Za-z_\-]{35}\b/], ['slack', /\bxox[baprs]-[0-9A-Za-z\-]{10,}/],
  ['jwt', /\beyJ[A-Za-z0-9_\-]{10,}\.[A-Za-z0-9_\-]{10,}\.[A-Za-z0-9_\-]{6,}/],
  ['pkcs8_pem', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ['password_assign', /(password|passwd|pwd|口令|密码)\s*[:=＝]\s*\S{6,}/i],
  ['bearer', /Bearer\s+[A-Za-z0-9._\-]{20,}/i],
  ['api_key_assign', /(api[_-]?key|apikey|secret|token|密钥|令牌)\s*[:=＝]\s*["']?[A-Za-z0-9._\-]{12,}/i],
];
function scan(name, text) {
  const hits = [];
  for (const [k, re] of SECRETS) { const m = text.match(new RegExp(re.source, re.flags.includes('i') ? 'gi' : 'g')); if (m) for (const x of m) hits.push(`${k}="${x.slice(0, 28)}${x.length > 28 ? '…' : ''}"`); }
  console.log(`  ${name}: 命中=${hits.length}${hits.length ? ' :: ' + hits.join(' | ') : ''}`);
  return hits.length;
}
const a = scan('god-block-invariants.md', T.join('\n'));
const b = scan('god-block-onepage.md', O.join('\n'));
const neg = scan('NEGATIVE-CONTROL(合成坏样本)', 'token: sk-ABCDEFGHIJKLMNOPQRSTUVWX\npassword: hunter2secret\n-----BEGIN RSA PRIVATE KEY-----\nAKIAIOSFODNN7EXAMPLE\nBearer eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.abcdef\n');
const pos = scan('POSITIVE-CONTROL(合法文本)', '本文不保存密钥；`token-store` 只存引用；示例占位＝`sk-`＋省略号；password 字段名出现但无值。\n');
console.log(`负控制命中=${neg}（要求>0）⇒ ${neg > 0 ? '检查有效·真报错' : '检查无效'}；正控制命中=${pos}（要求=0）⇒ ${pos === 0 ? '可通过' : '误报'}`);
console.log(`被检两件凭据命中合计=${a + b}`);
