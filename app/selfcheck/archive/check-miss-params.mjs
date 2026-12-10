#!/usr/bin/env node
/**
 * app/selfcheck/check-miss-params.mjs —— **参数与变量登记**三条结构实现机检（`miss-params`；单进程 · 零 spawn · 只读）
 *
 * ## 三条对应（依据件原样条目）
 * - **A**「两栏并存」：`人格分类.md:62–78`（§1.3）「**参数走的是同一条路:它也不能被"升",不能被"降"。**
 *   所以模板里"给代码"的那两项(`升 / 降`)在参数上**落空**; 参数要补的那一栏,只能是另一件事——
 *   **"它在哪个式子里被读、当什么用"**。」
 * - **B**「未取值必须显式登记」：`人格分类.md:226–233`（§3.1）「**三条缺任何一条 → 这一项现在给数就是拍的。**」
 *   ＋ `参数清单.md:728`「> **按规矩,真缺口登记下来,不替设计者决定。**」
 *   ＋ `core/numeric/undetermined.ts` 铁律 1–2（不填默认值／不写占位数值）；`参数清单.md` §4②（3 项不给数）＝`PARAM_RANGE_GAPS`。
 * - **C**「登记行数口径」：`人格分类.md:250–270`（§3.3）「**按登记行数(14 行):**」「**✅ 完整** | **1 行** | #7」
 *   「**不完整** | **13 行** | #2 / #21 / #23–28 / #44 / #69 / #82 / #83 / #84」。
 *
 * ## 口径
 * 本件**只读**（不改盘、不 import 适配层／cli）；**不调被测函数去"自证"**：
 * 登记数据从既有三个登记面**现读**（`data/parameters.json`、`dist/core/compile/param-ranges.js`、
 * `dist/core/numeric/undetermined.js`），判据写在本文件里。
 * 负控制 5 条（NC1–NC5，**各自必须真报错**）。
 * ⚠️ **本表不推定"哪一项是派生量"**（现有登记面无该字段可读）⇒ `派生量` 一律 `false`；
 *   该维的判据只以负控制证其"真报错"；**"派生量清单"＝本单未落项**（见 `app/reports/impl-miss-params.md` §4）。
 * 退出码：0 全过 · 1 有断言不过 · 2 前置不满足（读不到 dist 模块／数据）。
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const FAILS = [];
const check = (ok, name, detail) => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  —  ${detail}`);
  if (!ok) FAILS.push(name);
};

let ranges;
let undet;
let rows;
try {
  ranges = await import(new URL('../../dist/core/compile/param-ranges.js', import.meta.url).href);
  undet = await import(new URL('../../dist/core/numeric/undetermined.js', import.meta.url).href);
  rows = JSON.parse(readFileSync(fileURLToPath(new URL('../../data/parameters.json', import.meta.url)), 'utf8')).parameters;
} catch (error) {
  console.error(`[check-miss-params] 前置不满足:${String(error?.message ?? error)}—— 先 tsc -p app/tsconfig.build.json`);
  process.exit(2);
}

const PARAMS = rows;
const BANDS = ranges.PARAM_RANGE_BANDS;
const GAPS = ranges.PARAM_RANGE_GAPS;
const ENUMS = ranges.PARAM_RANGE_ENUMS;
const UNDET = undet.UNDETERMINED_INPUTS;

// ─────────── 登记表（**值仍取自既有三个登记面**；本文件不复制数值/文案） ───────────
const SEMANTIC = (row) => [`它是什么：${row.name}`, `范围：${row.range === null ? '未载（见未取值出处）' : JSON.stringify(row.range)}`, `分组：${row.group}`];
const FUNCTIONAL = (row) => [`它在哪个式子里被读、当什么用：${row.kind === 'enum' ? '枚举项（4 选 1），无数值格' : '数值格（见参数表同行）'}`];
const BASIS = (row) => (row.rangeStatus === 'documented' ? '文档已给值域（`data/parameters.json`.range）' : row.rangeStatus === 'band_only' ? '文档已给区间／带（`参数清单` 状态栏）' : '**文档未载**——只登记触发条件，不填数');

/** 逐项登记（**未取值项一律带出处**；出处取自 `gaps`／枚举桶）。 */
function buildRegistry(params, gaps, enums) {
  const gapIndex = new Map(gaps.map((g) => [g.index, g]));
  const enumIndex = new Map(enums.map((e) => [e.index, e]));
  return params.map((row) => {
    const isGap = gapIndex.has(row.index) || enumIndex.has(row.index) || row.rangeStatus === 'undetermined';
    const source = gapIndex.get(row.index) ?? enumIndex.get(row.index);
    return {
      序号: row.index,
      标识符: row.id,
      分组: row.group,
      载体: row.kind === 'enum' ? 'param-ranges' : row.rangeStatus === 'undetermined' ? 'undetermined 表' : 'parameters.json',
      语义格: SEMANTIC(row),
      函数格: FUNCTIONAL(row),
      未取值: isGap,
      取值状态: !isGap ? '已取值' : '未取值',
      取值依据: BASIS(row),
      未取值出处: source === undefined ? undefined : `param-ranges.ts:${source.index} ${source.trigger ?? source.basisRef}`,
      // ⚠️ **不推定**：本表**不自行判定"哪一项是派生量"**（现有登记面无"派生量"字段可读）。
      // 故一律 `false` ＋ `由什么算出` 留空；**"哪一项是派生量、由什么算出"＝本单未落项**（见报告 §4）。
      派生量: false,
      由什么算出: '',
    };
  });
}
const REG = buildRegistry(PARAMS, GAPS, ENUMS);

// ─────────── 判据本体（对**任意一份登记表**求值 ⇒ 负控制复用同一判据） ───────────
/** 返回**不通过的格子**（空数组＝全过）。 */
function violations(registry, params, gaps, enums, undetermined) {
  const bad = [];
  const ids = params.map((p) => p.id);
  if (registry.length !== params.length) bad.push(`A0 行数：登记 ${String(registry.length)} ≠ 参数表 ${String(params.length)}`);
  const seen = new Set();
  for (const e of registry) {
    const tag = `#${String(e.序号)} ${e.标识符}`;
    if (seen.has(e.序号)) bad.push(`A0 重复登记行 ${tag}`);
    seen.add(e.序号);
    if (ids[e.序号 - 1] !== e.标识符) bad.push(`A1 标识符不符 ${tag} ≠ parameters.json ${String(ids[e.序号 - 1])}`);
    if (e.语义格.length === 0) bad.push(`A2 语义格缺 ${tag}`);
    if (e.函数格.length === 0) bad.push(`A3 函数格缺 ${tag}`);
    if (e.函数格.some((x) => /升|降/u.test(x))) bad.push(`A4 函数格里出现了「升／降」 ${tag}（人格分类.md:62–78）`);
    if (e.语义格.some((x) => x === '')) bad.push(`A2 语义格空串 ${tag}`);
    const unvalued = e.未取值 === true || e.取值状态 !== '已取值';
    if (unvalued && (e.未取值 !== true || e.取值状态 === '已取值')) bad.push(`B1 「未取值」与「取值状态」自相矛盾 ${tag}`);
    if (unvalued && (typeof e.未取值出处 !== 'string' || e.未取值出处 === '')) bad.push(`B2 未取值却无出处 ${tag}`);
    if (typeof e.取值依据 !== 'string' || e.取值依据 === '') bad.push(`B3 取值依据为空 ${tag}`);
    if (/^(0|1|0\.0|-1)$/u.test(String(e.取值依据)) && unvalued) bad.push(`B4 未取值项用数字冒充依据 ${tag}`);
    const derivedOk = e.派生量 !== true || (typeof e.由什么算出 === 'string' && e.由什么算出 !== '');
    if (!derivedOk) bad.push(`C1 标了派生量却没写「由什么算出」 ${tag}`);
    const row = params[e.序号 - 1];
    const expected = row.rangeStatus === 'undetermined' || gaps.some((g) => g.index === e.序号) || enums.some((x) => x.index === e.序号);
    if (expected !== e.未取值) bad.push(`C2 「未取值」登记与数据面不一致 ${tag}（数据面=${String(expected)}）`);
  }
  const undetIds = undetermined.map((u) => u.id);
  if (undetIds.length === 0 || new Set(undetIds).size !== undetIds.length) bad.push('C3 undetermined 表 id 缺失或重复');
  return bad;
}

const bad = violations(REG, PARAMS, GAPS, ENUMS, UNDET);
check(
  bad.length === 0,
  'A+B+C 三条（两栏并存／未取值显式登记／登记行数与数据面对账）',
  bad.length === 0 ? `登记 ${String(REG.length)} 行（未取值 ${String(REG.filter((e) => e.未取值).length)} 行），零违例` : `违例 ${String(bad.length)}：${bad.slice(0, 3).join('；')}`,
);

// ─────────── 非零断言（防"真空全过"） ───────────
check(
  REG.length === 31 && BANDS.length === 26 && GAPS.length === 3 && ENUMS.length === 2 && UNDET.length >= 1,
  '正样本非零（2 项前置）',
  `登记=${String(REG.length)}／band=${String(BANDS.length)}／gap=${String(GAPS.length)}／enum=${String(ENUMS.length)}／undetermined=${String(UNDET.length)}`,
);

// ─────────── 负控制（4 条，**必须真报错**） ───────────
const NC = [
  ['NC1 抹掉未取值出处的行 ⇒ B2 必须报错', REG.map((e) => (e.序号 === 21 ? { ...e, 未取值出处: undefined } : e))],
  ['NC2 函数格塞「升／降」⇒ A4 必须报错', REG.map((e) => (e.序号 === 10 ? { ...e, 函数格: ['升：越高越亮'] } : e))],
  ['NC3 未取值项的取值依据用数字冒充 ⇒ B4 必须报错', REG.map((e) => (e.序号 === 20 ? { ...e, 取值依据: '0' } : e))],
  ['NC4 漏登记一行 ⇒ A0（行数不符）必须报错', REG.filter((e) => e.序号 !== 7)],
  ['NC5 标了派生量却没写「由什么算出」⇒ C1 必须报错', REG.map((e) => (e.序号 === 1 ? { ...e, 派生量: true, 由什么算出: '' } : e))],
];
let ncAllValid = true;
for (const [name, mutated] of NC) {
  const out = violations(mutated, PARAMS, GAPS, ENUMS, UNDET);
  const fired = out.length > 0;
  ncAllValid &&= fired;
  check(fired, name, fired ? `真报错（${out[0]}）` : '**未报出 ⇒ 该判据无分辨力**');
}

// ─────────── 读数（照实报；只报数） ───────────
const pending = REG.filter((e) => e.未取值).map((e) => e.序号);
const selfSha = createHash('sha256').update(readFileSync(fileURLToPath(import.meta.url))).digest('hex').slice(0, 12);
console.log(`[check-miss-params] 指纹 ${selfSha}；登记 ${String(REG.length)} 行；未取值 ${String(pending.length)} 行；待定 [${pending.join(',')}]`);
console.log(`[check-miss-params] 断言 ${FAILS.length === 0 ? '全过' : `FAIL ${FAILS.length}`}；负控制 5 条${ncAllValid ? '全有效' : '**有未报出**'}；自指纹 ${selfSha}`);
process.exitCode = FAILS.length === 0 && ncAllValid ? 0 : 1;
