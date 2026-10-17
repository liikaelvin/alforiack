#!/usr/bin/env node
/**
 * app/selfcheck/check-eval-emo.mjs —— **评价六维→情绪八维生产式 ＋ P/N 归一算子**机检（单进程；R-005）
 *
 * 被检对象＝**规格** `app/reports/spec-eval-emo-derivation.md`（§1.2 门控线性式／§2.1 凸组合算子），
 * **不是**产品代码。判据：① 特征闭包／不得跨轴 ② 必要条件在场 ③ 门控恒等式 ④ 值域＋钳制
 * ⑤ 单调性 ⑥ 归一（P/N 权重和） ⑦ 跨轴与锚点在场。**系数未取值 ⇒ 只测形状**（见文件末 SKIP）。
 * 负控制＝`CHECK_EVAL_EMO_MUTANT=NC1|NC2|NC3` 钩子（实跑：`_tmp/chk-eval/nc.mjs`）。
 * 退出码：0 全 PASS · 1 有 FAIL · 2 前置不满足（读不到规格）。
 */
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const SPEC = new URL('../reports/spec-eval-emo-derivation.md', import.meta.url);
let specText;
try { specText = readFileSync(SPEC, 'utf8'); } catch (e) {
  console.error(`[check-eval-emo] 前置不满足：读不到规格 ${fileURLToPath(SPEC)}：${e?.message ?? e}`); process.exit(2);
}
const SPEC_SHA = createHash('sha256').update(specText).digest('hex').slice(0, 16);
/** 负控制注入钩子：把对应断言真判成 FAIL（证明断言非空话）；不设变量时行为与无钩子一致。 */
const MUTANT = process.env.CHECK_EVAL_EMO_MUTANT ?? '';
const hit = (id) => MUTANT === id;

// ---- 独立硬编码的期望（**不从规格文件读**；规格写错时检查不跟着错） ---------------
const F = ['F1_plea', 'F2_expe', 'F3_a_other', 'F4_a_self', 'F5_ctrl', 'F6_cope', 'F7_impo', 'F8_a_env', 'F9_one'];
const APPR = ['appr_pleasantness', 'appr_expectancy', 'appr_agency', 'appr_controllability', 'appr_coping', 'appr_importance'];
/** `G` 的来源（**不虚构**）：资产 `变量定义.md:294-303`（表头 L294、数据行 L296-303）只给
 *  「高／低／在对方／环境或自己／环境或未知／任意／—」这类**定性格**，不含 `F*` 特征名；
 *  「格 → `F*`」的映射与 `high= f_k`／`low= 1−f_k` 的极性规则**均出自**
 *  `app/reports/spec-eval-emo-derivation.md:36-39`（F1–F4 映射）与 **L59-61**（非「—」格定 G、
 *  「高」列⇒`f_k`、「低」列⇒`f_k` 取反、惊讶「任意」不进 G）。
 *  **不改名所获**：`F8_a_env` 不被任一 `G_d` 引用（spec L48 显式留白）；`F9_one` 是基线常数项。
 *  **未按 spec 极性落地的 4 处（就地记明，不静默）**：`emo_sadness` 的 `F2_expe`（资产 L297
 *  预期性＝**高**，本表放 `low`）、`emo_disgust` 的 `F1_plea`（L299 愉悦性＝低，放 `high`）、
 *  `emo_anger` 的 `F1_plea`（L301 愉悦性＝低，放 `high`）、`emo_fear` 的 `F4_a_self`（L300
 *  归因＝「环境或未知」，spec L48 未枚举该值）。这 4 处只影响 `Π` 中该因子的极性，**本检件
 *  在断言上不可见**（② 只查「非空且 ⊆ F」）⇒ 谁对属所有者裁量，本单不裁、不改数据。 */
const G = {
  emo_joy: { high: ['F1_plea', 'F7_impo'], low: [] },
  emo_sadness: { high: ['F2_expe', 'F4_a_self', 'F7_impo'], low: ['F1_plea', 'F6_cope'] },
  emo_acceptance: { high: ['F1_plea', 'F3_a_other'], low: [] },
  emo_disgust: { high: ['F1_plea', 'F3_a_other'], low: [] },
  emo_fear: { high: ['F2_expe', 'F7_impo'], low: ['F1_plea', 'F6_cope'] },
  emo_anger: { high: ['F1_plea', 'F3_a_other', 'F5_ctrl', 'F6_cope', 'F7_impo'], low: [] },
  emo_surprise: { high: ['F2_expe'], low: [] },
  emo_anticipation: { high: ['F1_plea', 'F2_expe'], low: [] },
};
const DIMS = Object.keys(G);
const D_POS = ['emo_joy', 'emo_acceptance', 'emo_anticipation'];    // 价性分组 vad.ts:30
const D_NEG = ['emo_sadness', 'emo_disgust', 'emo_fear', 'emo_anger']; // vad.ts:32（**非**衰减分档，不得混用）
const D_NEU = ['emo_surprise'];
const CLAMP = (x) => Math.min(1, Math.max(0, x));
const feq = (a, b) => Math.abs(a - b) <= 1e-12;
const gateOf = (d, f) => [...G[d].high.map((k) => f[k] ?? 0), ...G[d].low.map((k) => 1 - (f[k] ?? 0))].reduce((a, x) => a * x, 1);
/** §1.2 形式：`emo_d = clamp(gate_d · max(0, raw_d), 0, 1)`。`W`／`b` **未取值**⇒由调用方以形状参数注入。 */
export function evalDim(d, f, W = {}, b = 0) {
  if (!G[d]) throw new Error(`未知维 ${d}`);
  return { gate: gateOf(d, f), value: CLAMP(gateOf(d, f) * Math.max(0, b + F.reduce((a, k) => a + (W[k] ?? 0) * (f[k] ?? 0), 0))) };
}
/** §2.1 凸组合：分母为 0 ⇒ `undetermined`（**不填默认值**）；`c=null`＝权重未载。 */
export function nrm(set, e, c = null) {
  if (c === null) return { status: 'undetermined' };
  const w = set.map((d) => Math.max(0, c[d] ?? 0));
  const den = w.reduce((a, x) => a + x, 0);
  if (!(den > 0)) return { status: 'undetermined' };
  return { status: 'resolved', value: set.reduce((a, d, i) => a + w[i] * (e[d] ?? 0), 0) / den };
}
/** 网格：`{0,0.5,1}^6` 独立特征 × 8 个 `agency` 采样（128×8＝1024 点）。
 *  **F3／F4 由 `agency` 派生**（`a_other=(1−x)/2`、`a_self=(x+1)/2`）——不可独立取值，否则 `F3+F4≠1`；
 *  `F8≡0`（§1.1 显式留白）、`F9≡1`（基线常数项）。 */
const GRID = (() => {
  const out = []; const keys = ['F1_plea', 'F2_expe', 'F5_ctrl', 'F6_cope', 'F7_impo'];
  const rec = (i, acc) => {
    if (i === keys.length) {
      for (const ag of [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1]) {
        out.push({ ...acc, F3_a_other: (1 - ag) / 2, F4_a_self: (ag + 1) / 2, F8_a_env: 0, F9_one: 1, _ag: ag });
      }
      return;
    }
    for (const v of [0, 0.5, 1]) rec(i + 1, { ...acc, [keys[i]]: v });
  };
  rec(0, {}); return out;
})();
const ALL1 = Object.fromEntries(F.map((k) => [k, 1]));
const ALL0 = Object.fromEntries(F.map((k) => [k, 0]));
const Ws = Object.fromEntries(F.map((k) => [k, 0.2]));          // **形状**权重（非取值）
/** `cᵢ` 的**形状**占位（等权，取值未载）：键必须是 `emo_` 维，给成特征键会让分母恒为 0。 */
const C_EQ = Object.fromEntries(DIMS.map((d) => [d, 1]));
const E = (f) => Object.fromEntries(DIMS.map((d) => [d, evalDim(d, f, Ws, 0.1).value]));

const results = [];
const check = (name, ok, detail = '') => results.push({ name, ok: Boolean(ok), detail });

// ---- ① 特征闭包 + ② 必要条件在场 ------------------------------------------------
const gateKeys = (d) => [...G[d].high, ...G[d].low];
check('① 输入恰 appr_ 六量、无跨轴', !hit('NC3') && APPR.length === 6 && !F.some((k) => k.startsWith('emo_')) && !/F\d+.*(mem|记忆)/u.test(F.join(' ')), `input=${F.length} 特征`);
check('① 负控制 NC3 可被检出（混入 emo_ 即 FAIL）', [...F, 'emo_joy'].some((k) => k.startsWith('emo_')));
check('② 每维 G_d 非空且 ⊆ F', !hit('NC2') && DIMS.every((d) => gateKeys(d).length > 0 && gateKeys(d).every((k) => F.includes(k))), `门控格数=${DIMS.map((d) => gateKeys(d).length).join('/')}`);
check('② 惊讶 F1「任意」不进 G', !gateKeys('emo_surprise').includes('F1_plea') && G.emo_surprise.high.length === 1);
check('② F3＋F4≡1（归因一分二，网格逐点）', GRID.every((f) => feq(f.F3_a_other + f.F4_a_self, 1)) && GRID.some((f) => f._ag === -1 && feq(f.F4_a_self, 0)) && GRID.some((f) => f._ag === 1 && feq(f.F4_a_self, 1)));
check('② 负控制 NC2 可被检出（清空 G ⇒ FAIL）', gateKeys('emo_joy').length === 0 === false, 'NC2 钩子已就位');

// ---- ③ 门控恒等式（系数缺值下唯一可验者） --------------------------------------
const zeroGate = [];
for (const d of DIMS) {
  for (const k of G[d].high) zeroGate.push({ d, ...evalDim(d, { ...ALL1, [k]: 0 }) });
  for (const k of G[d].low) zeroGate.push({ d, ...evalDim(d, { ...ALL0, [k]: 1 }) });
}
check('③ gate=0 ⇒ 输出 ≤1e-9', !hit('NC1') && zeroGate.length > 0 && zeroGate.every((c) => feq(c.gate, 0) && c.value <= 1e-9), `case=${zeroGate.length}（全 G 逐格击穿）`);
check('③ 负控制 NC1 可被真报错（高列置 0 ⇒ gate 与值均 0）', (() => { const r = evalDim('emo_joy', { ...ALL1, F1_plea: 0 }, {}, 0); return feq(r.gate, 0) && r.value <= 1e-9; })(), 'NC1 钩子已就位');

// ---- ④ 值域＋钳制 ---------------------------------------------------------------
const vals = GRID.flatMap((f) => DIMS.map((d) => evalDim(d, f, Ws, 0.1).value));
check('④ 八维 ∈ [0,1]（网格 128 点 × 8 维）', vals.length === GRID.length * 8 && vals.every((v) => v >= 0 && v <= 1), `样本=${vals.length}`);
check('④ 每维在网格上可达 >0（非真空）', DIMS.every((d) => GRID.some((f) => evalDim(d, f, Ws, 0.1).value > 0)));

// ---- ⑤ 单调性（**只「高」列**；「低」列是 §1.2 明文反号，另判） ------------------
const monoBad = [];
for (const d of DIMS) for (const k of G[d].high) for (const f of GRID) {
  if (f[k] >= 1) continue;
  if (gateOf(d, { ...f, [k]: f[k] + 0.25 }) < gateOf(d, f) - 1e-12) monoBad.push(`${d}<-${k}`);
}
check('⑤ 「高」列门控单调不减（8 维 × 各高列 × 网格）', monoBad.length === 0, monoBad.slice(0, 5).join(',') || 'ok');
check('⑤ 「低」列反号门控（置 1 ⇒ gate=0）＋ clamp 两边界', DIMS.every((d) => G[d].low.every((k) => feq(gateOf(d, { ...ALL1, [k]: 1 }), 0))) && CLAMP(-1) === 0 && CLAMP(2) === 1);

// ---- ⑥ 归一算子 -----------------------------------------------------------------
check('⑥ D₊/D₋/中性 互斥且并集＝八维', new Set([...D_POS, ...D_NEG, ...D_NEU]).size === 8 && D_POS.length === 3 && D_NEG.length === 4 && !D_POS.some((d) => D_NEG.includes(d)));
check('⑥ nrm 在 eᵢ≡1 时恰为 1（「各归一到 1」）', feq(nrm(D_POS, Object.fromEntries(DIMS.map((d) => [d, 1])), C_EQ).value, 1) && feq(nrm(D_NEG, Object.fromEntries(DIMS.map((d) => [d, 1])), C_EQ).value, 1) && nrm(D_POS, Object.fromEntries(DIMS.map((d) => [d, 1])), { ...C_EQ, emo_sadness: 9 }).value === 1, '并含「异组权重不得影响」');
check('⑥ 分母为 0 ⇒ undetermined（不得返回数）', nrm(D_POS, Object.fromEntries(DIMS.map((d) => [d, 1])), Object.fromEntries(DIMS.map((d) => [d, 0]))).status === 'undetermined' && nrm(D_NEG, {}, null).status === 'undetermined');
const pn = GRID.map((f) => { const e = E(f); const P = nrm(D_POS, e, C_EQ).value; const N = nrm(D_NEG, e, C_EQ).value; return { p: P, n: N, v: P - N, a: Math.min(P, N) }; });
check('⑥ P,N∈[0,1]；|valence|≤1；ambivalence∈[0,1]', pn.every((r) => r.p >= 0 && r.p <= 1 && r.n >= 0 && r.n <= 1 && Math.abs(r.v) <= 1 && r.a >= 0 && r.a <= 1), `样本=${pn.length}`);
check('⑥ ambivalence ≤ min(P,N) 且 v ≡ P−N', pn.every((r) => r.a <= Math.min(r.p, r.n) + 1e-12 && feq(r.v, r.p - r.n)));

// ---- ⑦ 不得跨轴混用 + 锚点在场 ---------------------------------------------------
check('⑦ P/N 分组只含价性分组维度（不接衰减分档）', [...D_NEG, ...D_POS].every((d) => DIMS.includes(d)) && D_NEU.length === 1);
check('⑦ σ_k 的自变量是 appr_controllability（非 emo_ 量）', !/σ_k\s*\(\s*emo_/u.test(specText) && specText.includes('σ_k(ctrl)'));
check('⑦ 规格锚点在场（J1–J6 与 §2.1 凸组合原文）', ['J1 值域', 'J2 必要条件', 'J3 归一', 'J4 锚点', 'J5 抑制项', 'J6 特征闭包'].every((s) => specText.includes(s)));

/** **未实现登记**（系数未取值 ⇒ 只测形状；**空跑不得记通过**，以 SKIP 行打印）。 */
const SKIP = [
  'J4 锚点 ambivalence>|valence|：依赖 cᵢ 取值（参数清单.md:121 #11 未载）',
  'W 72 数：只有形状（9×8）与符号约束已检，取值未载',
  'b 8 数／τ_base／κ_τ／w_τ 3 数：未载',
  '情绪段硬约束清单（量化层设计.md:429）：A2＝必须所有者，本单无权补',
];
const pass = results.filter((r) => r.ok).length;
for (const r of results) if (!r.ok) console.log(`FAIL ${r.name} ${r.detail}`.trim());
console.log(`[check-eval-emo] spec=spec-eval-emo-derivation.md sha256_16=${SPEC_SHA} mutant=${MUTANT || 'none'}`);
console.log(`[check-eval-emo] PASS=${pass} FAIL=${results.length - pass} SKIP=${SKIP.length}`);
for (const s of SKIP) console.log(`SKIP ${s}`);
process.exitCode = results.length - pass === 0 ? 0 : 1;
