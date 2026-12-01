#!/usr/bin/env node
/**
 * app/selfcheck/check-theta-derived.mjs —— **θ 按「派生量」处置的判据机检**（单进程、零 spawn、只读）
 *
 * 依据：`派生量与动力学.md` 表行「| **五 冲击阈值** | **阈值 θ** | **感情状态** | **焦虑 / 回避** |」（θ 是派生量）；
 * 同件「| 情绪要**多高**才触发 | 阈值 `θ` = 0.9 | ✅ 已定 |」（base 唯一有据的数）；
 * 同件「⚠️ **`θ_min` 必须存在。**」（min 只要求在场，未给数 ⇒ 团队构造·可调）。
 * 只测在册值与标注，不测下移/上移的函数形状（文档未载，不记通过）。
 * 负控制：NC1（base 改回 0.6 ⇒ 判据必红）、NC2（θ 写成单个结果值 ⇒ 判据必红）、NC3（min 去掉团队构造标注 ⇒ 判据必红）。
 * 用法：node app/selfcheck/check-theta-derived.mjs；退出码 0 全过 · 1 有断言不过 · 2 前置不满足。
 */
import { readFileSync } from 'node:fs';

const FILE = new URL('../data/approved-values-stage3.json', import.meta.url);
let entry;
let prior;
try {
  const doc = JSON.parse(readFileSync(FILE, 'utf8'));
  entry = doc.values.find((v) => v.id === 'impact.theta');
  prior = entry?.history?.find((h) => h.approvalRef === 'L-51')?.value;
} catch (error) {
  console.error(`[check-theta-derived] 前置不满足：${String(error?.message ?? error)}`);
  process.exit(2);
}
if (entry === undefined) { console.error('[check-theta-derived] 前置不满足：在册无 impact.theta'); process.exit(2); }

// ── 判据（对「任意一份 θ 条目」求值，负控制复用同一份判据） ──
const isBase09 = (e) => e?.value?.base === 0.9;
const hasMinTeam = (e) => Number.isFinite(e?.value?.min) && /团队构造/u.test(String(e?.valueBasis?.min?.status ?? '')) && /可调/u.test(String(e?.valueBasis?.min?.status ?? ''));
const isDerived = (e) => e?.class === '派生量'
  && /感情状态/u.test(String(e?.derivedFrom?.what ?? '')) && /焦虑/u.test(String(e?.derivedFrom?.what ?? '')) && /回避/u.test(String(e?.derivedFrom?.what ?? ''));
const notScalar = (e) => e?.value !== null && typeof e?.value === 'object' && Number.isFinite(e.value.base) && Number.isFinite(e.value.min);
const hasNotAdopted06 = (e) => Array.isArray(e?.notAdopted) && e.notAdopted.some((r) => r.value === 0.6 && /未采纳/u.test(String(r.status ?? '')) && /0\.9/u.test(String(r.basis ?? '')));
const keepsPrior = (e) => e?.history?.some((h) => h.value?.base === 0.6 && h.value?.min === 0.35);

const FAILS = [];
const check = (ok, name, detail) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  —  ${detail}`); if (!ok) FAILS.push(name); };

check(isBase09(entry), 'T1 base ＝ 0.9（资产原句「阈值 `θ` = 0.9」）', `在册 base=${String(entry.value.base)}`);
check(hasMinTeam(entry), 'T2 min 存在 ∧ 标「团队构造·可调」（资产只说必须存在，未给数）', `min=${String(entry.value.min)}；status=${String(entry.valueBasis?.min?.status)}`);
check(isDerived(entry), 'T3 θ 标为派生量（感情状态调制，因子 焦虑/回避）', `class=${String(entry.class)}；what=${String(entry.derivedFrom?.what)}`);
check(notScalar(entry), 'T4 θ 不得写死成单个结果值（值必须是 base+min 对象）', `typeof value=${typeof entry.value}`);
check(hasNotAdopted06(entry), 'T5 0.6 记入「提案未采纳」且附 0.9 依据', `notAdopted=${JSON.stringify(entry.notAdopted?.map((r) => [r.field, r.value, r.status]))}`);
check(keepsPrior(entry), 'T6 原批准值 {base:0.6, min:0.35} 原样保留在 history', `history=${JSON.stringify(entry.history?.map((h) => h.value))}`);

// ── 负控制：同一份判据必须对突变体判红 ──
const clone = () => JSON.parse(JSON.stringify(entry));
const nc1 = clone(); nc1.value.base = 0.6;
check(isBase09(nc1) === false, 'NC1 负控制 base 改回 0.6 ⇒ T1 判据必红', `同判据(0.6)=${String(isBase09(nc1))}`);
const nc2 = clone(); nc2.value = 0.9;
check(notScalar(nc2) === false, 'NC2 负控制 θ 写成单个结果值 0.9 ⇒ T4 判据必红', `同判据(scalar)=${String(notScalar(nc2))}`);
const nc3 = clone(); nc3.valueBasis.min.status = '已定(资产原文)';
check(hasMinTeam(nc3) === false, 'NC3 负控制 min 去掉「团队构造·可调」标注 ⇒ T2 判据必红', `同判据(伪已定)=${String(hasMinTeam(nc3))}`);

console.log(`\n[check-theta-derived] 断言 ${FAILS.length === 0 ? '全过' : `${String(FAILS.length)} 条失败`}；负控制=3；在册原值 ${JSON.stringify(prior)}`);
process.exitCode = FAILS.length === 0 ? 0 : 1;
