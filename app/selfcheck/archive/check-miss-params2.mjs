#!/usr/bin/env node
/* check-miss-params2.mjs —— 参数登记 ·「一数据一登记」三条机检（第二组；只读 · 单进程 · 零 spawn）
 * 依据原样句：`team/spec-datum-discipline.md` L17「每个数据**恰一处**权威登记位（正典件／台账／参数表，三者之一）」
 * ／L18「**只许引用**（给编号或路径＋指针），**不得另写值**」／L20「机检＝搜同一个数值/字段名是否在 >1 处出现为「定义」形态」
 * ＋`app/src/core/compile/param-ranges.ts:34`「**必须能追到** …（G9 判据）」；退出码 0 全过／1 有违例／2 前置不满足。 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const read = (p) => readFileSync(ROOT + p, 'utf8'); const lines = (p) => read(p).split('\n').length;
const has = (p) => { try { lines(p); return true; } catch { return false; } };
let paramsText; let rangesText; let apprText;
try {
  paramsText = read('app/data/parameters.json');
  rangesText = read('app/src/core/compile/param-ranges.ts');
  apprText = read('app/data/approved-values-stage3.json');
} catch (e) { console.error(`[check-miss-params2] 前置不满足:${String(e?.message ?? e)}`); process.exit(2); }
const TABLE = JSON.parse(paramsText).parameters;
const seg = (a, b) => rangesText.slice(rangesText.indexOf(`export const ${a}`), rangesText.indexOf(`export const ${b}`));
const ent = (s) => [...s.matchAll(/index:\s*(\d+),\s*id:\s*('([^']+)'|[\w$]+)/g)].map((m) => ({ index: Number(m[1]), id: m[3] ?? m[2] }));
const BUCKETS = {
  bands: ent(seg('PARAM_RANGE_BANDS', 'PARAM_RANGE_GAPS')),
  gaps: ent(seg('PARAM_RANGE_GAPS', 'PARAM_RANGE_ENUMS')),
  enums: ent(seg('PARAM_RANGE_ENUMS', 'PARAM_RANGE_TOTAL')),
};
const BASIS = [...rangesText.matchAll(/basisRef:\s*'([^']+)'/g)].map((m) => m[1]);

// ── 判据本体（对**任意一份登记面快照**求值 ⇒ 负控制复用同一判据）──
function violations(table, buckets, appr, basis) {
  const bad = [];
  const idx = table.map((r) => r.index); const ids = table.map((r) => r.id);
  const all = [...buckets.bands, ...buckets.gaps, ...buckets.enums].map((b) => b.index);
  if (new Set(ids).size !== ids.length) bad.push('A1 参数表内同一 id 出现 >1 次（定义形态重复）');
  if (new Set(idx).size !== idx.length) bad.push('A2 参数表内同一 index 出现 >1 次');
  if (new Set(all).size !== all.length) bad.push('A3 从属登记面同一 index 出现在 >1 桶（位点不唯一）');
  if (all.length !== idx.length || idx.some((i) => !all.includes(i))) bad.push('A4 从属登记面未与参数表逐 index 对账');
  for (const b of [...buckets.bands, ...buckets.gaps]) {
    const row = table.find((r) => r.index === b.index);
    if (row !== undefined && row.id !== b.id) bad.push(`A5 同 index 两处 id 不一致 #${String(b.index)}`);
  }
  for (const g of buckets.gaps) if (new RegExp(`"id"\\s*:\\s*"${g.id}(?:[."]|$)`).test(appr)) bad.push(`B1 缺口项在取值面另写了值 ${g.id}`);
  for (const ref of basis) {
    for (const p of new Set([...ref.matchAll(/([\w./-]+\.(?:md|json|ts))/g)].map((m) => m[1]))) if (!has(p)) bad.push(`C1 指针指不到文件 ${p}`);
    const m = /([\w./-]+\.(?:md|json|ts))[^（]*（第\s*(\d+)\s*行/.exec(ref);
    if (m !== null && has(m[1]) && Number(m[2]) > lines(m[1])) bad.push(`C2 指针行号越界 ${m[1]}:${m[2]}`);
  }
  return bad;
}

// ── 三条读数 ＋ 负控制（4 条，**各自必须真报错**）──
const bad = violations(TABLE, BUCKETS, apprText, BASIS);
const NC = [
  ['NC1 参数表复制一行 ⇒ A1 必须报错', TABLE.concat([TABLE[0]]), BUCKETS, apprText, BASIS],
  ['NC2 从属面同一 index 进两桶 ⇒ A3 必须报错', TABLE, { ...BUCKETS, gaps: BUCKETS.gaps.concat([BUCKETS.bands[0]]) }, apprText, BASIS],
  ['NC3 缺口项在取值面另写值 ⇒ B1 必须报错', TABLE, BUCKETS, `${apprText}{"id":"${BUCKETS.gaps[0].id}"}`, BASIS],
  ['NC4 指针指向不存在的文件 ⇒ C1 必须报错', TABLE, BUCKETS, apprText, ['team/no-such-file-params2.md §1（第 1 行）']],
];
let ncOk = true;
for (const [name, t, b, a, bb] of NC) { const out = violations(t, b, a, bb); const fired = out.length > 0; ncOk &&= fired; console.log(`${fired ? 'PASS' : 'FAIL'}  ${name}  —  ${fired ? `真报错（${out[0]}）` : '**未报出 ⇒ 该判据无分辨力**'}`); }
console.log(`[check-miss-params2] 参数表 ${String(TABLE.length)} 行／桶 ${String(BUCKETS.bands.length)}+${String(BUCKETS.gaps.length)}+${String(BUCKETS.enums.length)}／指针 ${String(BASIS.length)} 条；${bad.length === 0 ? 'A+B+C 三条零违例' : `FAIL ${String(bad.length)}：${bad.slice(0, 3).join('；')}`}`);
process.exitCode = bad.length === 0 && ncOk ? 0 : 1;
