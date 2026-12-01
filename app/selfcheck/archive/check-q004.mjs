#!/usr/bin/env node
/**
 * app/selfcheck/check-q004.mjs —— **收尾 + 闭环①** 自检(单进程;R-005)
 *
 * 覆盖 `task-97`:
 * - **① `D3` 状态进留档**(不只 stdout):`poststage-d3-status.json` 存在且写明「暂缓 · 保留可选」;
 * - **② `Q-004＝A` 换算规则**:线性式 ＋ `k ＝ 量程上限 / 2`;**逐项来源标注**;**`k` 可溯源到"已获批"**;
 *   **性质读数**:符号随 `direction`／量级单调于 `strength`／`confidence` 作乘子／**钳制在值域内**;
 * - **常量纪律(机检)**:`core/connect/offset.ts` **不得出现自定常数**(尤其不得把 `k` 写死成 `0.5`)。
 *
 * 运行:① tsc -p app/tsconfig.build.json ・ `node app/dist/cli/stage97.js --out-dir app/data`
 *      ② node app/selfcheck/check-q004.mjs
 * 退出码:0 通过 · 1 有断言不通过 · 2 前置条件不满足。
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const DIST = new URL('../dist/', import.meta.url);
const results = [];
function check(name, ok, detail) {
  results.push({ name, ok: Boolean(ok), detail });
}
const readText = (rel) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), 'utf8');
const readJson = (name) => JSON.parse(readText(`../data/${name}`));

const d3 = readJson('poststage-d3-status.json');
const q004 = readJson('stage97-q004.json');
const values = readJson('values-g012-approved.json');

// ─────────── ① D3 进留档 ───────────
check(
  '① D3 状态**进留档**(不只 stdout):`poststage-d3-status.json` 写明「暂缓 · 保留可选」',
  String(d3.status).includes('暂缓') && String(d3.status).includes('保留可选') && String(d3.note).includes('持久落点'),
  `status=${String(d3.status)};item=${String(d3.item)}`,
);

// ─────────── ② Q-004＝A 规则 ───────────
check(
  '② 批准可溯源 · 数据文件含「Q-004＝A」批准记录(含出处)',
  Array.isArray(values.approvals) && values.approvals.some((item) => item.id === 'Q-004' && item.decision === 'A' && String(item.source).includes('线性式')),
  values.approvals.map((item) => `${item.id}=${item.decision}`).join(','),
);
check(
  '② `k` 可溯源 · 推导＝`rangeUpper / 2` 且标注批准来源(非写死)',
  String(q004.kTrace?.derivation).includes('/ 2') &&
    String(q004.kTrace?.approvedBy).includes('Q-004') &&
    q004.kTrace?.valueUsed === q004.rangeAuthority[0].rangeUpper / 2,
  `k=${String(q004.kTrace?.valueUsed)}(= ${String(q004.rangeAuthority[0].rangeUpper)} / 2);批准=${String(q004.kTrace?.approvedBy)}`,
);
check(
  '② 规则出处逐字在场(§3 第 6 条 ＋ Q-004＝A ＋ 值域来源)',
  String(q004.ruleSource?.rule).includes('§3 第 6 条') &&
    String(q004.ruleSource?.k).includes('量程上限') &&
    String(q004.ruleSource?.approval).includes('Q-004＝A') &&
    String(q004.rangeAuthority[0].rangeSource).includes('变量列表'),
  String(q004.ruleSource?.rule).slice(0, 40) + '…',
);
check(
  '② 逐项来源标注 · 值域表每条带 `tier`(②/③,语义＝**值域项**)与出处',
  Array.isArray(q004.rangeAuthority) &&
    q004.rangeAuthority.length > 0 &&
    q004.rangeAuthority.every((item) => ['②', '③'].includes(item.tier) && String(item.rangeSource) !== '') &&
    String(q004.tierMeaning).includes('值域项') &&
    !String(q004.tierMeaning).includes('默认值的档'),
  `${q004.rangeAuthority.map((item) => `${item.parameterId}:${item.tier}`).join(',')};tierMeaning 在文件内=${String(q004.tierMeaning).slice(0, 18)}…`,
);
check(
  'task-100/档位改动 · `emo_joy`／`aff_intimacy` 的 `tier` ＝ **②**(值域有据:变量列表 L56 的 0–1／L101 的 −1–+1)',
  q004.rangeAuthority.every((item) => item.tier === '②' && /L\d+/.test(String(item.rangeSource))),
  q004.rangeAuthority.map((item) => `${item.parameterId}:${item.tier}:${String(item.rangeSource).slice(0, 18)}`).join(' | '),
);
// ★ 抽验退修:值域出处**必须可核** —— 要么给**文档名＋行号**,要么**明标团队构造**(带 who/basis)
check(
  '退修① 值域出处**可核**:每条要么含「文档名＋行号」(如 `变量列表 L56`),要么标 `团队构造 · 文档未载`',
  q004.rangeAuthority.every((item) =>
    /团队构造 · 文档未载/.test(String(item.rangeSource))
      ? (typeof item.teamConstructed === 'object' && item.teamConstructed !== null && String(item.teamConstructed.definedBy) !== '' && String(item.teamConstructed.basis) !== '')
      : /(变量列表|参数清单|术语表|初始化清单)[^\n]*L\d+/.test(String(item.rangeSource)),
  ),
  q004.rangeAuthority.map((item) => `${item.parameterId}:${String(item.rangeSource).slice(0, 22)}`).join(' | '),
);
check(
  'task-100/结构 · `aff_drift_band` **单列为规则**(不在 `ranges`;`value` 与 `tier` 均不得有;须带 `参数清单` §6.2)',
  (() => {
    const inRanges = q004.rangeAuthority.some((item) => item.parameterId === 'aff_drift_band');
    const rule = (q004.rules ?? []).find((item) => item.parameterId === 'aff_drift_band');
    return (
      inRanges === false &&
      rule !== undefined &&
      rule.kind === 'rule' &&
      rule.value === null &&
      rule.tier === null &&
      rule.tierApplicable === false &&
      String(rule.ruleSource).includes('§6.2') &&
      String(rule.teamConstructed?.basis).includes('L815') &&
      String(rule.teamConstructed?.priorClaimRetracted).includes('已撤')
    );
  })(),
  (() => {
    const rule = (q004.rules ?? []).find((item) => item.parameterId === 'aff_drift_band');
    return `在 ranges 中=${String(q004.rangeAuthority.some((item) => item.parameterId === 'aff_drift_band'))};规则项 value=${String(rule?.value)} tier=${String(rule?.tier)} 出处=${String(rule?.ruleSource)}`;
  })(),
);
check(
  // `task-164` R-031：改前「项数 29」→ 改后「项数 31」；**判据形态未改**（仍核"记录带项数/有编号项的区分"）。
  'task-100/计数口径 · 记录带「项数 31 / 有编号项 28」的区分(31 含规则项＋枚举项,28 不含)',
  Number(q004.counts?.initialParamCount) === 31 && Number(q004.counts?.numberedParamCount) === 28 && String(q004.counts?.note).includes('规则'),
  `31=${String(q004.counts?.initialParamCount)};28=${String(q004.counts?.numberedParamCount)}`,
);
check(
  '② 性质读数 · 符号随 direction／量级单调于 strength／confidence 作乘子／**钳制在值域内**',
  q004.properties?.signFollowsDirection === true &&
    q004.properties?.magnitudeMonotoneInStrength === true &&
    q004.properties?.confidenceAsMultiplier === true &&
    q004.properties?.clampedToRange === true,
  JSON.stringify(q004.properties),
);

// ─────────── 常量纪律(机检) + 判定逻辑 ───────────
{
  const raw = readText('../src/core/connect/offset.ts');
  // ★ 口径:**剔除注释后**再扫(注释里出现"不得写死 k"这类字样不算违规)
  const source = raw.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
  const floats = [...source.matchAll(/\b\d+\.\d+/g)].map((match) => match[0]);
  check(
    '常量纪律 · `offset.ts` **无浮点字面量**(口径:剔除注释后扫;不得把 `k` 写死成常数)',
    floats.length === 0,
    floats.length === 0 ? '0 处浮点字面量(剔除注释)' : floats.join(','),
  );
  check(
    '常量纪律 · 只允许"量程上限 / 2"这一处推导,无其它命名常数',
    source.includes('range.rangemax') === false && /rangeUpper\s*\/\s*2/.test(source) && !/\bconst\s+(beta|alpha|k0|kFixed)\b/.test(source),
    /rangeUpper\s*\/\s*2/.test(source) ? 'k 推导在场(rangeUpper / 2)' : '未找到推导',
  );
}

for (const r of results) {
  console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}  —  ${r.detail}`);
}
const failed = results.filter((r) => !r.ok).length;
console.log(`[selfcheck-q004] ${results.length - failed}/${results.length} 通过`);
console.log('[selfcheck-q004] 注:D3(阶段 7)＝暂缓·保留可选;**Q-004＝A 的线性式已落地**;其它常数一律未自定');
process.exitCode = failed === 0 ? 0 : 1;
void DIST;
