#!/usr/bin/env node
/**
 * app/verify/check-values-proposal.mjs
 * 对 `team/values-proposal-stage3.md` 的**机械界内自检**（单进程、不 spawn、不用测试运行器）。
 *
 * 说明：提案是 Markdown 文档，本脚本把它**逐项转录**成数据（每行注明文档中的位置），
 *       然后对每条**建议取值**跑「是否落在该行自己声明的界内」。
 *       脚本只做**界内**判定，**不评价数值是否合理**（那是设计判断，不属 verifier 职责）。
 *
 * 退出码：0 = 全部在界内 **且** 负控制被抓到；1 = 有越界或负控制未被抓到。
 */

const fails = [];

/** 转录自 `team/values-proposal-stage3.md` 的建议取值与**该文件自己声明的界**。 */
const ROWS = [
  { where: '§一 正性维', value: 0.05, band: [0.02, 0.05], bandName: '情绪衰减基准带宽 0.02–0.05' },
  { where: '§一 负性维', value: 0.02, band: [0.02, 0.05], bandName: '情绪衰减基准带宽 0.02–0.05' },
  { where: '§一 其余维', value: 0.03, band: [0.02, 0.05], bandName: '情绪衰减基准带宽 0.02–0.05' },
  { where: '§一 漂移分维（慢 = 0.5×r，r=§二 的 0.03）', value: 0.5 * 0.03, band: [0.02, 0.05], bandName: '§六 自检声称的 0.02–0.05' },
  { where: '§一 漂移分维（中 = 1×r）', value: 1 * 0.03, band: [0.02, 0.05], bandName: '§六 自检声称的 0.02–0.05' },
  { where: '§一 漂移分维（快 = 2×r）', value: 2 * 0.03, band: [0.02, 0.05], bandName: '§六 自检声称的 0.02–0.05' },
  { where: '§二 r', value: 0.03, band: [0.02, 0.05], bandName: '0.02–0.05' },
  { where: '§三 冲击阈值 θ 基准', value: 0.60, band: [0, 1], bandName: '归一化 [0,1]' },
  { where: '§三 θ 下界 θ_min', value: 0.35, band: [0, 1], bandName: '归一化 [0,1] 且为下限' },
  { where: '§三 封顶 C', value: 1.00, band: [0, 1], bandName: '归一化上限' },
  { where: '§三 关系阶段边界 ×3', value: 0.50, band: [0, 1], bandName: '归一化中点' },
  { where: '§三 非对称性倍率 端点1', value: 1.1, band: [1.1, 2.2], bandName: '量级锚点 1.1–2.2' },
  { where: '§三 非对称性倍率 端点2', value: 2.2, band: [1.1, 2.2], bandName: '量级锚点 1.1–2.2' },
];

const inBand = (v, [lo, hi]) => v >= lo && v <= hi;

console.log('==== 界内自检（逐项）====');
for (const r of ROWS) {
  const ok = inBand(r.value, r.band);
  if (!ok) fails.push(`越界：${r.where}`);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${r.where} = ${r.value}  ∈ [${r.band[0]}, ${r.band[1]}]（${r.bandName}）`);
}

console.log('==== 负控制 · 故意注入越界值（自检必须报错）====');
const NEG = [
  { where: '负控制·情绪衰减取到界外的高', value: 0.06, band: [0.02, 0.05] },
  { where: '负控制·情绪衰减取到界外的低', value: 0.015, band: [0.02, 0.05] },
  { where: '负控制·非对称锚点取到区间外', value: 2.3, band: [1.1, 2.2] },
  { where: '负控制·归一化量取到 1 以上', value: 1.2, band: [0, 1] },
];
let negCaught = 0;
for (const n of NEG) {
  const ok = inBand(n.value, n.band);
  if (!ok) negCaught += 1;
  console.log(`${ok ? 'PASS(未被抓到⇒自检无效)' : 'FAIL(被正确抓到)'}  ${n.where} = ${n.value} ∈ [${n.band[0]}, ${n.band[1]}] ⇒ 界内=${ok}`);
}
const negValid = negCaught === NEG.length;
console.log(`  负控制：${negCaught}/${NEG.length} 个越界值被自检抓到 ⇒ 自检${negValid ? '有效' : '无效（判为无效，不是通过）'}`);
if (!negValid) fails.push('负控制未被抓到 ⇒ 自检判为无效');

console.log('==== 无数值界的项（不可做界内判定）====');
for (const x of ['§四 回归系数 #30（形状无、无界）', '§四 β_emo / β_aff / k（无形状、无界）']) console.log(`  N/A  ${x}`);

console.log(`[summary] FAIL 项 = ${fails.length === 0 ? '无' : fails.join(' | ')}`);
process.exitCode = fails.length === 0 ? 0 : 1;
