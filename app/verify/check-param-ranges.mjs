#!/usr/bin/env node
/**
 * check-param-ranges.mjs —— `task-68` 独立核仪器（verifier 自建；**不引** `app/selfcheck/check-param-ranges.mjs` 的实现）
 *
 * 冻结判据（Lead 动手前冻结，G1–G9；不得改判据、不得加试，I-001）：
 * G1 形态合法（{low,high,basisKind,basisRef,note} ＋ basisKind 仅三种枚举）
 * G2 全部 low ≤ high（**逐项列读数**）
 * G3 有文档值域的项 low/high 落在该行值域内（**双侧对账**：`team/spec-param-29.md` 值域列 ＋ `app/data/parameters.json` 的 range）
 * G4 `external-norm-band` 仅允许 #5／#6
 * G5 未载项不得标 `documented-direction`（逐项与 `rangeStatus` 对账）
 * G6 `team-constructed` 必须有理由（逐条核在场）
 * G7 7 项 undetermined 要么"待定＋触发条件"、要么"团队构造＋理由"，不得留空
 * G8 不得出现"默认值已定"/"抽取稳定"（**否定式不算**）
 * G9 `basisRef` 能追到 `team/spec-param-basis.md`
 *
 * 单进程零 spawn（R-005）；只读；自算 SHA-256（R-015）。
 * **实跑 vs 推读（DF-010）**：全部为对文本/结构/JSON 的**实跑机械判定**；解析口径印在输出里。
 *
 * ## R-031 登记（`task-176` 第⑩项；**改前 → 改后**；两处都是"事实变了、期望跟随"，判据 G1–G9 一条未改）
 * - **改动①　切片锚（slicing anchor）**：
 *   **改前** `const gapsText = src.slice(src.indexOf('export const PARAM_RANGE_GAPS'));` —— 该锚取到**文件末尾**；
 *   `task-164` 在 `PARAM_RANGE_GAPS` **之后**新增了 `PARAM_RANGE_ENUMS`（2 项枚举）⇒ 枚举条目被**一并吃进 gaps**
 *   ⇒ 实测 `gaps=5`（正确值 3）⇒ `解析覆盖` 误报 FAIL。
 *   **改后** 补右界 `, src.indexOf('export const PARAM_RANGE_ENUMS')`（锚改到**下一个 export**）⇒ `gaps=3`。
 * - **改动②　期望数**：**改前** `解析覆盖` 写死 `pjRows.size === 29`（parameters.json 项数）＋预期串 `29／29／26／3`；
 *   **改后** `pjRows.size === 31` ＋预期串 `29／31／26／3`（**`spec-param-29.md` 仍是 29 行** —— 它是"由档案推演那一段"
 *   的依据面，与参数表项数**不是同一集合**）。
 * - **未动**：G1–G9 九条判定式、G3 双侧护栏的下界、三条负控制样本。
 *
 * 用法：node check-param-ranges.mjs [--ranges=..] [--spec29=..] [--params=..] [--basis=..] [--draft-prompt=..] [--draft-raw=..]
 * 退出码：0 全过 · 1 有 FAIL · 2 有无法判定 · 3 有步骤无效 · 9 用法错
 */
import { readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';

const WS = 'C:/Users/lenovo/Documents/deepseek-harness/default-workspace';
const argv = process.argv.slice(2);
const opt = (k, d) => {
  const eq = argv.find((a) => a.startsWith(`--${k}=`));
  if (eq !== undefined) return eq.slice(k.length + 3);
  const i = argv.indexOf(`--${k}`);
  const v = i === -1 ? undefined : argv[i + 1];
  return v === undefined || v.startsWith('--') ? d : v;
};
const P = {
  ranges: opt('ranges', `${WS}/app/src/core/compile/param-ranges.ts`),
  spec29: opt('spec29', `${WS}/team/spec-param-29.md`),
  params: opt('params', `${WS}/app/data/parameters.json`),
  basis: opt('basis', `${WS}/team/spec-param-basis.md`),
  dp: opt('draft-prompt', `${WS}/app/data/param-ranges-draft.prompt.txt`),
  dr: opt('draft-raw', `${WS}/app/data/param-ranges-draft.raw.txt`),
};
const out = [];
const push = (id, mark, detail) => out.push({ id, mark, detail });
const sha = (b) => createHash('sha256').update(b).digest('hex');
for (const [k, p] of Object.entries(P)) if (!existsSync(p)) push(`输入(${k})`, '无效', `不存在：${p}`);
if (out.length) { out.forEach((r) => console.log(`${r.mark}  ${r.id}  ${r.detail}`)); process.exit(3); }
const src = readFileSync(P.ranges, 'utf8');
const spec = readFileSync(P.spec29, 'utf8');
const basis = readFileSync(P.basis, 'utf8');
const params = JSON.parse(readFileSync(P.params, 'utf8'));
console.log(`[指纹] param-ranges.ts=${sha(Buffer.from(src))}`);
console.log(`[指纹] spec-param-29.md=${sha(Buffer.from(spec))}`);
console.log(`[指纹] parameters.json=${sha(Buffer.from(readFileSync(P.params)))}`);
console.log(`[指纹] spec-param-basis.md=${sha(Buffer.from(basis))}`);

const ENUMS = ((src.match(/PARAM_RANGE_BASIS_KINDS\s*=\s*\[([^\]]*)\]/s) ?? [])[1] ?? '')
  .split(',').map((s) => s.trim().replace(/^['"`]|['"`]$/g, '')).filter((s) => s !== '');

// ── 解析 bands / gaps（自写解析，不 import 实现）──
const bandsText = src.slice(src.indexOf('export const PARAM_RANGE_BANDS'), src.indexOf('export const PARAM_RANGE_GAPS'));
const bands = bandsText.split(/\{\s*index:/).slice(1).map((c) => ({
  index: Number((c.match(/^\s*(\d+)/) ?? [])[1]),
  id: (c.match(/id:\s*'([^']+)'/) ?? [])[1] ?? '',
  low: Number((c.match(/low:\s*(-?[\d.]+)/) ?? [])[1]),
  high: Number((c.match(/high:\s*(-?[\d.]+)/) ?? [])[1]),
  kind: (c.match(/basisKind:\s*'([^']+)'/) ?? [])[1] ?? '',
  ref: (c.match(/basisRef:\s*'([^']*)'/) ?? [])[1] ?? '',
  hasNote: /note:/.test(c), text: c,
}));
const gapsText = src.slice(src.indexOf('export const PARAM_RANGE_GAPS'), src.indexOf('export const PARAM_RANGE_ENUMS'));
const gaps = gapsText.split(/\{\s*index:/).slice(1).map((c) => ({
  index: Number((c.match(/^\s*(\d+)/) ?? [])[1]),
  id: (c.match(/id:\s*'([^']+)'/) ?? [])[1] ?? '',
  hasWhat: /what:/.test(c), hasTrigger: /trigger:/.test(c),
}));
if (bands.length === 0 || gaps.length === 0) push('解析', '无效', `bands=${String(bands.length)} gaps=${String(gaps.length)} ⇒ 解析条数=0 ⇒ 判定无效`);

// ── 解析 spec-param-29 的 29 行（值域列 ＋ rangeStatus；"同上"按前一行解析值继承）──
const specRows = new Map();
let lastRange = '';
for (const line of spec.split(/\r?\n/)) {
  const m = line.match(/^\|\s*(\d+)\s*\|/);
  if (m === null) continue;
  const cells = line.split('|').map((s) => s.trim());
  const idx = Number(cells[1]);
  const id = (cells[3] ?? '').replace(/`/g, '');
  let rangeText = (cells[5] ?? '').replace(/\*\*/g, '');
  const status = (cells[6] ?? '').replace(/\*\*/g, '').replace(/[（(].*$/u, '').trim();
  if (/同上|同（/.test(rangeText)) rangeText = lastRange; else lastRange = rangeText;
  const norm = rangeText.replace(/−/g, '-').replace(/\+/g, '');
  const rm = norm.match(/(-?\d+(?:\.\d+)?)\s*[-–]\s*(-?\d+(?:\.\d+)?)/);
  specRows.set(idx, { id, status, rangeText, lo: rm ? Number(rm[1]) : null, hi: rm ? Number(rm[2]) : null });
}
// ── 独立第二侧：parameters.json ──
const pjRows = new Map();
for (const it of (params.parameters ?? [])) {
  let lo = null, hi = null;
  const r = it.range;
  if (Array.isArray(r) && r.length === 2 && r.every((x) => typeof x === 'number')) { lo = Number(r[0]); hi = Number(r[1]); }
  else if (typeof r === 'string') {
    const rt = r.replace(/−/g, '-').replace(/\+/g, '');
    const rm = rt.match(/(-?\d+(?:\.\d+)?)\s*[-–]\s*(-?\d+(?:\.\d+)?)/);
    if (rm) { lo = Number(rm[1]); hi = Number(rm[2]); }
  }
  pjRows.set(Number(it.index), { id: String(it.id), status: String(it.rangeStatus ?? ''), lo, hi });
}
push('解析覆盖', specRows.size === 29 && pjRows.size === 31 && bands.length === 26 && gaps.length === 3 ? 'PASS' : 'FAIL',
  `spec-param-29 行=${String(specRows.size)}／parameters.json 项=${String(pjRows.size)}／bands=${String(bands.length)}／gaps=${String(gaps.length)}（预期 29／31／26／3）`);

// ── G1 ──
const bad1 = bands.filter((b) => !Number.isFinite(b.index) || b.id === '' || !Number.isFinite(b.low) || !Number.isFinite(b.high) || b.kind === '' || b.ref === '' || !b.hasNote);
const fourth = bands.filter((b) => !ENUMS.includes(b.kind));
push('G1 形态合法（五字段 ＋ 三枚举）', bad1.length === 0 && fourth.length === 0 && ENUMS.length === 3 ? 'PASS' : 'FAIL',
  `枚举=${JSON.stringify(ENUMS)}（须恰好 3）；缺字段条=${String(bad1.length)}；第四种枚举=${JSON.stringify(fourth.map((b) => `#${String(b.index)}:${b.kind}`))}`);

// ── G2 ──
const bad2 = bands.filter((b) => !(b.low <= b.high));
push('G2 全部 low ≤ high（逐项列读数）', bad2.length === 0 ? 'PASS' : 'FAIL',
  `${bands.map((b) => `#${String(b.index)}[${String(b.low)},${String(b.high)}]`).join(' ')}${bad2.length ? ` ⇒ 违例=${JSON.stringify(bad2.map((b) => b.index))}` : ''}`);

// ── G3（双侧对账）──
const withRange = [...specRows.entries()].filter(([, r]) => r.status === 'documented' || r.status === 'band_only').map(([i]) => i);
const noRange = [...specRows.entries()].filter(([, r]) => r.status === 'undetermined').map(([i]) => i);
// ★ 解析护栏（R-008 硬化／OBS-014）：两侧都必须真的**抽到数**，否则 G3 判无效（不得真空 PASS）
const specNums = [...specRows.values()].filter((r) => r.lo !== null).length;
const pjNums = [...pjRows.values()].filter((r) => r.lo !== null).length;
if (specNums < 22 || pjNums < 19) push('G3 解析护栏', '无效', `两侧抽到的数值值域：spec=${String(specNums)}（预期 ≥22＝documented19＋band_only3）／json=${String(pjNums)}（预期 ≥19＝documented19）⇒ **判定无效（不得真空 PASS）**`);
const g3bad = []; const g3rows = [];
for (const b of bands) {
  const s = specRows.get(b.index); const p = pjRows.get(b.index);
  if (s === undefined || p === undefined) { g3bad.push(`#${String(b.index)} 两表缺行`); continue; }
  if (s.lo === null && p.lo === null) { g3rows.push(`#${String(b.index)}（两测均未载数值值域 ⇒ 只核与 basisKind 自洽，不判通过）`); continue; }
  if (s.lo !== null && p.lo !== null && (s.lo !== p.lo || s.hi !== p.hi)) g3bad.push(`#${String(b.index)} 两侧值域不一致(spec=${String(s.lo)}–${String(s.hi)},json=${String(p.lo)}–${String(p.hi)})`);
  const inS = s.lo === null ? null : (b.low >= s.lo && b.high <= s.hi);
  const inP = p.lo === null ? null : (b.low >= p.lo && b.high <= p.hi);
  if (inS === false) g3bad.push(`#${String(b.index)} 越出 spec 值域(band=[${String(b.low)},${String(b.high)}] doc=[${String(s.lo)},${String(s.hi)}])`);
  if (inP === false) g3bad.push(`#${String(b.index)} 越出 json 值域(band=[${String(b.low)},${String(b.high)}] doc=[${String(p.lo)},${String(p.hi)}])`);
  const side = inS === null ? `json[${String(p.lo)},${String(p.hi)}]` : inP === null ? `spec[${String(s.lo)},${String(s.hi)}]` : `spec[${String(s.lo)},${String(s.hi)}]=json[${String(p.lo)},${String(p.hi)}]`;
  g3rows.push(`#${String(b.index)}[${String(b.low)},${String(b.high)}]⊆${side}`);
}
push('G3 值域内含（spec-param-29 ＋ parameters.json 双侧）', g3bad.length === 0 ? 'PASS' : 'FAIL',
  `有值域项=${String(withRange.length)} · 无值域项=${String(noRange.length)} · 抽到数 spec=${String(specNums)}／json=${String(pjNums)}（json 侧 band_only 无 range 数组 ⇒ 该 3 项只由 spec 侧判）；${g3rows.join(' ')}${g3bad.length ? ` ⇒ ${g3bad.join('；')}` : ''}`);

// ── G4 ──
const ext = bands.filter((b) => b.kind === 'external-norm-band');
const extOk = ext.every((b) => b.index === 5 || b.index === 6) && ext.length === 2;
push('G4 external-norm-band 仅 #5／#6', extOk ? 'PASS' : 'FAIL', `命中=${JSON.stringify(ext.map((b) => `#${String(b.index)}:${b.id}`))}（允许 #5 aff_attach_anx／#6 aff_attach_avo）`);

// ── G5 ──
const g5bad = bands.filter((b) => b.kind === 'documented-direction' && (specRows.get(b.index)?.status ?? '') === 'undetermined');
push('G5 未载项不得标 documented-direction', g5bad.length === 0 ? 'PASS' : 'FAIL',
  `逐项对账：documented-direction 项=${JSON.stringify(bands.filter((b) => b.kind === 'documented-direction').map((b) => b.index))}；其中 rangeStatus=undetermined 者=${JSON.stringify(g5bad.map((b) => b.index))}`);

// ── G6 ──
const tc = bands.filter((b) => b.kind === 'team-constructed');
const g6bad = tc.filter((b) => !/理由/.test(b.text));
push('G6 team-constructed 必须有理由', g6bad.length === 0 && tc.length > 0 ? 'PASS' : 'FAIL',
  `team-constructed=${JSON.stringify(tc.map((b) => b.index))}；缺"理由"句=${JSON.stringify(g6bad.map((b) => b.index))}`);

// ── G7 ──
const gapIdx = new Set(gaps.map((g) => g.index));
const g7rows = []; const g7bad = [];
for (const i of noRange) {
  const inGap = gapIdx.has(i) && gaps.find((g) => g.index === i).hasTrigger;
  const asBand = bands.some((b) => b.index === i && b.kind === 'team-constructed' && /理由/.test(b.text));
  if (!inGap && !asBand) g7bad.push(i);
  g7rows.push(`#${String(i)}:${inGap ? 'gap+触发' : asBand ? 'team-constructed+理由' : '**留空**'}`);
}
push('G7 7 项 undetermined 均有处置（不得留空）', g7bad.length === 0 ? 'PASS' : 'FAIL', `${g7rows.join(' ')}`);

// ── G8 ──
const NEGOK = /不得|不声称|不落|不是|未定|没有/;
const scan = [['param-ranges.ts', src], ['draft.prompt', readFileSync(P.dp, 'utf8')], ['draft.raw', readFileSync(P.dr, 'utf8')]];
const g8hits = [];
for (const [name, text] of scan) {
  for (const line of text.split(/\r?\n/)) {
    if (/默认值已定|抽取稳定/.test(line) && !NEGOK.test(line)) g8hits.push(`${name}: ${line.trim().slice(0, 48)}`);
  }
}
push('G8 不得越界声称（默认值已定／抽取稳定）', g8hits.length === 0 ? 'PASS' : 'FAIL',
  `口径＝逐行扫，**否定式/禁止句不算**；非否定命中=${String(g8hits.length)}${g8hits.length ? `（${g8hits.join(' | ')}）` : ''}`);

// ── G9 ──
// G9：依据面 §2 的行号锚点＝`| N | …`（行首），取自 basis 文件的 §2 段内
const bSec2 = basis.slice(basis.indexOf('## 2 ·'), basis.indexOf('## 3 ·'));
const basisMarks = new Set([...bSec2.matchAll(/^\|\s*(\d+)\s*\|/gm)].map((m) => m[1]));
const g9bad = [];
for (const b of bands) {
  if (!b.ref.includes('spec-param-basis.md')) { g9bad.push(`#${String(b.index)} ref 未指 basis`); continue; }
  const want = (b.ref.match(/§2\s*#(\d+)/) ?? [])[1];
  if (want !== undefined && !basisMarks.has(want)) g9bad.push(`#${String(b.index)} basis §2 内未见 #${want}`);
}
push('G9 basisRef 能追到 spec-param-basis.md', g9bad.length === 0 && bands.length === 26 ? 'PASS' : 'FAIL',
  `26 条 ref 均含文件名=${String(bands.every((b) => b.ref.includes('spec-param-basis.md')))}；basis §2 解析到锚点 ${String(basisMarks.size)} 个（1–29 ⇒ 预期 29）；问题=${JSON.stringify(g9bad)}`);

for (const r of out) console.log(`${r.mark}  ${r.id}  —  ${r.detail}`);
const fails = out.filter((r) => r.mark === 'FAIL').length;
const undet = out.filter((r) => r.mark === '无法判定').length;
const inval = out.filter((r) => r.mark === '无效').length;
console.log(`[summary] 项=${String(out.length)} PASS=${String(out.filter((r) => r.mark === 'PASS').length)} FAIL=${String(fails)} 无法判定=${String(undet)} 无效=${String(inval)}`);
process.exit(inval > 0 ? 3 : fails > 0 ? 1 : undet > 0 ? 2 : 0);
