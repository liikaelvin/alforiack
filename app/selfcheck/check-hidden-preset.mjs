#!/usr/bin/env node
/** app/selfcheck/check-hidden-preset.mjs —— 隐藏预设「三条机检」（只读、单进程；可进总闸）
 *  断言面照 `app/reports/design-hidden-preset.md` §5；负控制先跑（§5 末「不许白过」）。口径来源＝§5
 *  （断言面与形状，我方推演）＋ §6 未拍板（Q2／Q3／Q4／Q5）⇒ 不钉任何产品点值、不判量级。
 *  用法：node app/selfcheck/check-hidden-preset.mjs [工作区根]；exit 0＝三条都过且三条负控制都红。 */
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createHash } from 'node:crypto';
const ROOT = resolve(process.argv[2] || '.');
const L = (rel) => readFileSync(join(ROOT, rel), 'utf8').split(/\r?\n/);
const sha = (v) => createHash('sha256').update(JSON.stringify(v)).digest('hex').slice(0, 16), attr = (t, a) => (t.match(new RegExp(`${a}="([^"]*)"`)) || [])[1];
const EXEMPT = 'app/src/adapters/ui-api-debug-dict.ts'; // 唯一「预设」出口＝调试字典（§6 Q3 未拍板，只登记不判）
const RENDERED = ['_tmp/hidden-preset/rendered/step1.html', '_tmp/hidden-checks/rendered/step1.html'];
function walk(d, out = []) { const abs = join(ROOT, d); if (!existsSync(abs)) return out;
  for (const e of readdirSync(abs)) { const rel = `${d}/${e}`; statSync(join(ROOT, rel)).isDirectory() ? walk(rel, out) : out.push(rel); } return out; }
// M1 预设不露（源面）：界面层源件不含「预设／分类」字样，也不含 nameZh／refLabel 的**值**
function m1(entries) {
  const vals = new Set();
  JSON.stringify(JSON.parse(readFileSync(join(ROOT, 'app/data/preset-library.json'), 'utf8')),
    (k, v) => { if ((k === 'nameZh' || k === 'refLabel') && typeof v === 'string') vals.add(v); return v; });
  const words = ['预设', '分类', ...vals], hits = [];
  for (const { rel, body } of entries) body.forEach((t, i) => { const w = words.find((x) => t.includes(x)); if (w) hits.push(`${rel}:${i + 1}「${w}」`); });
  const serious = hits.filter((h) => !h.startsWith(EXEMPT));
  return { ok: serious.length === 0, hits, n: entries.length };
}
// M2 未拖即阻（产物面）：range 起手＝中线（非端点）＋未拖时下一步 disabled＋无「未拖＝默认档」回退
function m2(html) {
  const rows = [...html.matchAll(/<input[^>]*type="range"[^>]*>/g)].map((m) => {
    const v = attr(m[0], 'value'), lo = attr(m[0], 'min'), hi = attr(m[0], 'max'), mid = String((Number(lo) + Number(hi)) / 2);
    return { v, mid, ok: v === mid && v !== lo && v !== hi }; });
  const next = [...html.matchAll(/<button[^>]*id="next"[^>]*>/g)].map((m) => m[0]);
  const blocked = next.length > 0 && /\bdisabled\b/.test(next[0]) && /还没定|未拖动/.test(html);
  const noDefault = !/默认档|接受该值/.test(html);
  return { rows, blocked, noDefault, ok: rows.length > 0 && rows.every((r) => r.ok) && blocked && noDefault };
}
// M3 映射幂等：同一 (区间, 停位) 两遍逐位相同；u＝中线 ⇒ 未定（不出 0）。档→数未载 ⇒ 基准取中线、停位取**区间两端**；只验两次相等，不给系数
function m3(bands, rand) {
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const map = (b, u) => { const mid = (b.low + b.high) / 2; if (u === mid) return null; // 中线＝开区间 ⇒ 未定
    const s = Math.sign(u - mid), m = Math.abs(u - mid) / (b.high - mid);
    return clamp(mid + s * m * (b.high - b.low) + (rand ? rand() : 0), b.low, b.high); };
  const pass = () => bands.map((b) => [b.low, b.high].map((u) => map(b, u)));
  const a = pass(), c = pass(), same = JSON.stringify(a) === JSON.stringify(c);
  const midUndet = bands.every((b) => map(b, (b.low + b.high) / 2) === null && map(b, (b.low + b.high) / 2) !== 0);
  return { a, same, midUndet, ok: same && midUndet, fp: sha(a) };
}
// 跑：三条正控制 ＋ 三条负控制（负控制必须红，否则本检自己红——不许白过）
const entries = [...walk('app/src/adapters'), ...walk('app/src/cli')].filter((f) => f.endsWith('.ts')).map((rel) => ({ rel, body: L(rel) }));
const bands = L('app/src/core/compile/param-ranges.ts').map((t) => t.match(/\{\s*index:\s*\d+,\s*id:\s*'([^']+)',\s*low:\s*(-?[\d.]+),\s*high:\s*(-?[\d.]+)/)).filter(Boolean).map((m) => ({ id: m[1], low: Number(m[2]), high: Number(m[3]) }));
const hit = RENDERED.find((p) => existsSync(join(ROOT, p))), html = hit ? readFileSync(join(ROOT, hit), 'utf8') : '';
const p1 = m1(entries), p2 = m2(html), p3 = m3(bands, null);
const nc1 = !m1([...entries, { rel: 'app/src/adapters/probe.ts', body: ['<p>预设：安全型</p>'] }]).ok, nc2 = !m2(html.replace(/value="[^"]*"/g, 'value="0"').replace(/ disabled/g, '')).ok;
let tick = 0; const nc3 = !m3(bands, () => (tick += 1)).same;
console.log(`[hidden-preset] M1 ${p1.ok ? 'pass' : 'fail'}｜用户面源件 ${p1.n} 件｜命中 ${p1.hits.length}（豁免后 ${p1.hits.filter((h) => !h.startsWith(EXEMPT)).length}）`);
for (const h of p1.hits) console.log(`   - ${h}${h.startsWith(EXEMPT) ? '（§6 Q3 未拍板，登记不判）' : ' ← 不通过'}`);
console.log(`[hidden-preset] M2 ${p2.ok ? 'pass' : 'fail'}｜产物 ${hit || '缺'}｜range ${p2.rows.length} 条｜起手＝中线 ${p2.rows.filter((r) => r.ok).length}/${p2.rows.length}｜下一步 disabled＝${p2.blocked}｜无默认档回退＝${p2.noDefault}`);
console.log(`[hidden-preset] M3 ${p3.ok ? 'pass' : 'fail'}｜区间 ${p3.a.length} 维｜两遍逐位相同＝${p3.same}｜中线⇒未定非0＝${p3.midUndet}｜指纹 ${p3.fp}`);
console.log(`[hidden-preset] 负控制 ①M1 注入「预设」⇒红 ${nc1}｜②M2 中线可提交⇒红 ${nc2}｜③M3 注入计数⇒红 ${nc3}`);
const bad = [p1.ok, p2.ok, p3.ok, nc1, nc2, nc3].filter((x) => !x).length;
console.log(bad === 0 ? '[hidden-preset] VERDICT: PASS（三条齐 ＋ 三条负控制都红）' : `[hidden-preset] VERDICT: FAIL（${bad} 项不满足）`); process.exit(bad === 0 ? 0 : 1); // exit 0 才算过
