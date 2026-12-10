#!/usr/bin/env node
/**
 * app/selfcheck/check-param-ranges.mjs —— **参数表（`app/data/parameters.json`）结构自洽机检**
 *
 * ## 本件是什么（B-05 改判据；**它以前是别的判据**）
 * 本件原是「31 项区间／带／枚举」的机检：把**编译产物** `app/dist/core/compile/param-ranges.js` 里的
 * `PARAM_RANGE_BANDS`（26）／`PARAM_RANGE_GAPS`（3）／`PARAM_RANGE_ENUMS`（2）三桶拿出来，对齐
 * `parameters.json` 的 `range` 与 `basisKind`。那套判据把**桶的条数**写死（26／3／2／31），
 * 于参数表一行一动就整件失效。
 *
 * ## R-031 登记（B-05，2026-11-22；**改前 → 改后**；本单只允许"判据跟着表的结构走"，不许"读多少算多少"）
 * - **改前**：`EXPECTED_BANDS=26`／`EXPECTED_GAPS=3`／`EXPECTED_ENUMS=2`／`EXPECTED_TOTAL=31`；
 *   前置断言「读到的 band／gap／enum 合计＝31」不满足就 `exit 2`（本轮判定无效）。
 * - **改后**：判据全部改成**对 `parameters.json` 逐行求值**的**结构自洽**九条（见下），
 *   只用**结构**（有没有字段／字段之间是否自洽），**不用桶计数**。行数只保留**一个**钉住值
 *   `EXPECTED_TOTAL = 43`，并在旁边写明沿革与改动规矩。
 * - **被删的判据（只对旧 schema 成立，删是对的）**：`band=26`／`gap=3`／`enum=2` 三桶计数、
 *   「① 26 项齐备」的期望集（＝全表去掉 #20／#21／#29／#30／#31）、「⑧ 三桶合计＝31」、
 *   以及依赖 `PARAM_RANGE_DERIVED`／`PARAM_RANGE_PENDING_CHOICES` 的 ⑨（那是编译层条数，不是参数表结构）。
 * - **被保留／加严的**：`low ≤ high`（旧判据 ①）保留并扩到「所有带区间的行」；
 *   `undetermined ⇒ 不得有区间`（旧判据 ⑥ 的口径）保留并扩到「所有 undetermined 行」。
 * - **为什么这不算"把判据改成读多少算多少"**：① 行数仍钉死（43，不是"有几行算几行"）；
 *   ② 每一条都要求"该有的必须有、不该有的必须没有"（见 ④⑤⑦ 的**否定面**）；
 *   ③ 负控制三条**必须真红**，不红就 `exit 1`（本件自身失效）。
 *
 * ## 判据（九条；对 `parameters.json` 的 `parameters[]` 逐行求值）
 * ① **行数＝43**（`EXPECTED_TOTAL`；改行数必须同时改这里并记沿革）；
 * ② **`index` 齐**：整数、从 1 起、连续无洞、不重复（＝行数与最大号一致）；
 * ③ **每行必有** `index`／`group`／`id`／`name`／`dimension`／`range`／`rangeStatus`／`source`／`kind`／`hasNumberedCell`，
 *    且 `id` 非空且**全表唯一**；
 * ④ **`rangeStatus` 只允许** `documented`／`band_only`／`undetermined`，且与 `range` 的形状自洽：
 *    `range` 是 `[下界, 上界]` 两个有限数且 `下界 ≤ 上界`；`rangeStatus=undetermined` 者 `range` **必须为 null**；
 *    其余两档 `range` **必须不是 null**；
 * ⑤ **`documented` ⇒ 必须有数值区间且 `low ≤ high`**（字段名＝`range`，两端为有限数）；
 * ⑥ **`band_only` ⇒ 必须有区间且 `low ≤ high`**，且区间不得是单点（`low < high`：带不是点）；
 * ⑦ **`undetermined` ⇒ 必须没有值**（`range === null`，且不得有 `values` 以外的取值形态）；
 *    **且必须有一句原因**（`rangeUndeterminedWhy` 非空；没有这个字段也算红）：一句"为什么没有数值区间"；
 * ⑧ **枚举 ⇒ 必须有 `values[]`**：字符串数组、长度 ≥ 2、无重复、无空串；
 *    枚举行（`kind === 'enum'`）**必须**是 `range=null` + `rangeStatus=undetermined` + `values[]` 齐；
 *    非枚举行**不得**有 `values`（不许把枚举值塞进数值行）；
 * ⑨ **区间不得是"全表一个样"的假区间**：所有带区间的行里，`range` 的取值形态必须**可区分**
 *    （至少 2 种不同端点组合——防"全都写 [0,1] 糊过去"）；且 `kind === 'number-cell'` 的行
 *    **必须**有 `hasNumberedCell: true`（口径自洽）。
 *
 * ## 负控制（三条，**必须真报错**；不报 ⇒ 本件判无效、`exit 1`）
 * - **NC-A 删掉一行** ⇒ ①（行数）与 ②（号齐）必须 FAIL；
 * - **NC-B 把某行改成 `low > high`**（在 `documented` 行上）⇒ ④／⑤ 必须 FAIL；
 * - **NC-C 给 `undetermined` 行塞一个区间**（并抹掉原因）⇒ ⑦ 必须 FAIL（"必须没有值"这条真在生效）。
 * 三条都对 ⇒ 末行打印 `NEG CONTROL PASS`；任一条不红 ⇒ `NEG CONTROL FAIL` 且 `exit 1`。
 *
 * ## 正样本（R-035，非零断言）
 * 真表必须**全过**；且先断言「读到的行数＝43」（非零断言，OBS-014）——否则"全过"可能是**真空**（没东西可查）。
 *
 * ## 数的来源（不新造）
 * - `EXPECTED_TOTAL=43`：2026-11-22 盘点 `app/data/parameters.json` 为 43 行（基线 `87349b6` 是 31 行；
 *   31 → 43 的来历见 `app/reports/REVIEW-B05-paramcheck.md` §四）。
 * - `RANGE_STATUSES`：与产品侧 `app/src/adapters/compile-inputs.ts:74` 的 `RANGE_STATUSES` **逐字同**（三值）。
 *
 * 用法：`node app/selfcheck/check-param-ranges.mjs`（cwd 任意；只读，不写盘）
 * 退出码：0 通过 · 1 有断言不通过（含负控制没真红） · 2 前置不满足（读不到数据／行数不是 43）。
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const paramsPath = fileURLToPath(new URL('../data/parameters.json', import.meta.url));
/**
 * 被检数据文件。缺省＝真表；`B05_PARAMS` 只给**负控制演示**用（`_tmp/b05/neg-*.json`），
 * 指过去的文件**由人手工造坏**，用来证明本件真能红——不是产品路径，也不改真表。
 */
const paramsFile = process.env.B05_PARAMS ?? paramsPath;

/** 与 `app/src/adapters/compile-inputs.ts:74` 逐字同的三值。 */
const RANGE_STATUSES = ['documented', 'band_only', 'undetermined'];
/** 2026-11-22 盘点：43 行。**改行数必须同时改这里并记沿革**（见文件头 R-031 登记与 §四）。 */
const EXPECTED_TOTAL = 43;
/** 每行必有的字段（`parameters[]` 的一项）。 */
const REQUIRED_FIELDS = ['index', 'group', 'id', 'name', 'dimension', 'range', 'rangeStatus', 'source', 'kind', 'hasNumberedCell'];

const rows = JSON.parse(readFileSync(paramsFile, 'utf8')).parameters;

const isFiniteNumber = (v) => typeof v === 'number' && Number.isFinite(v);
const rangeShapeOk = (r) => Array.isArray(r) && r.length === 2 && isFiniteNumber(r[0]) && isFiniteNumber(r[1]);
const whyOf = (row) => (typeof row.rangeUndeterminedWhy === 'string' ? row.rangeUndeterminedWhy.trim() : '');

/** 九条判据本体（对**任意一份行集**求值 ⇒ 负控制可复用）。 */
function evaluate(list) {
  const out = [];
  const push = (name, ok, detail) => out.push({ name, ok: Boolean(ok), detail });

  // ① 行数钉住
  push('① 行数＝43', list.length === EXPECTED_TOTAL, `行数=${String(list.length)}（EXPECTED_TOTAL=${String(EXPECTED_TOTAL)}）`);

  // ② index 齐：整数、1 起、连续、不重复
  const indexList = list.map((p) => p.index);
  const notInt = indexList.filter((i) => !Number.isInteger(i));
  const dup = indexList.filter((i, k) => indexList.indexOf(i) !== k);
  const sorted = [...new Set(indexList.filter((i) => Number.isInteger(i)))].sort((a, b) => a - b);
  const holes = [];
  for (let i = 0; i < sorted.length; i += 1) if (sorted[i] !== i + 1) { holes.push(i + 1); break; }
  const maxIndex = sorted.length > 0 ? sorted[sorted.length - 1] : 0;
  push(
    '② index 齐（整数、从 1 起、连续、不重复）',
    notInt.length === 0 && dup.length === 0 && holes.length === 0 && maxIndex === sorted.length,
    `非整数=${JSON.stringify(notInt)};重复=${JSON.stringify(dup)};首个缺号=${JSON.stringify(holes)};最大号=${String(maxIndex)};去重后个数=${String(sorted.length)}`,
  );

  // ③ 每行必有字段；id 非空且全表唯一
  const missing = list.filter((p) => REQUIRED_FIELDS.some((k) => p[k] === undefined)).map((p) => `${String(p.index)}:${REQUIRED_FIELDS.filter((k) => p[k] === undefined).join('/')}`);
  const idList = list.map((p) => p.id);
  const badId = list.filter((p) => typeof p.id !== 'string' || p.id.trim() === '').map((p) => p.index);
  const dupId = idList.filter((id, k) => idList.indexOf(id) !== k);
  push('③ 每行必有 10 个必填字段；id 非空且全表唯一', missing.length === 0 && badId.length === 0 && dupId.length === 0, `缺字段=${JSON.stringify(missing)};空 id=${JSON.stringify(badId)};重复 id=${JSON.stringify(dupId)}`);

  // ④ rangeStatus 合法 + 与 range 形状自洽
  const badStatus = list.filter((p) => !RANGE_STATUSES.includes(p.rangeStatus)).map((p) => `${String(p.index)}:${String(p.rangeStatus)}`);
  const badShape = list.filter((p) => p.range !== null && !rangeShapeOk(p.range)).map((p) => `${String(p.index)}:${JSON.stringify(p.range)}`);
  const undeterminedWithRange = list.filter((p) => p.rangeStatus === 'undetermined' && p.range !== null).map((p) => p.index);
  const determinedWithoutRange = list.filter((p) => (p.rangeStatus === 'documented' || p.rangeStatus === 'band_only') && p.range === null).map((p) => p.index);
  const inverted = list.filter((p) => rangeShapeOk(p.range) && p.range[0] > p.range[1]).map((p) => `${String(p.index)}:[${String(p.range[0])},${String(p.range[1])}]`);
  push(
    '④ rangeStatus 合法且与 range 形状自洽（undetermined⇒null；另两档⇒非 null；low ≤ high）',
    badStatus.length === 0 && badShape.length === 0 && undeterminedWithRange.length === 0 && determinedWithoutRange.length === 0 && inverted.length === 0,
    `非法档=${JSON.stringify(badStatus)};range 形状不合法=${JSON.stringify(badShape)};undetermined 却有区间=${JSON.stringify(undeterminedWithRange)};documented/band_only 却无区间=${JSON.stringify(determinedWithoutRange)};low>high=${JSON.stringify(inverted)}`,
  );

  // ⑤ documented ⇒ 必有区间且 low ≤ high（否定面写在 ④；这里给出这一档的独立计数与点名）
  const documented = list.filter((p) => p.rangeStatus === 'documented');
  const documentedBad = documented.filter((p) => !rangeShapeOk(p.range) || p.range[0] > p.range[1]).map((p) => p.index);
  push('⑤ documented ⇒ 必有数值区间且 low ≤ high', documented.length > 0 && documentedBad.length === 0, `documented=${String(documented.length)};不合法=${JSON.stringify(documentedBad)}`);

  // ⑥ band_only ⇒ 必有一"带"：区间存在、low < high（带不是点）
  const bandOnly = list.filter((p) => p.rangeStatus === 'band_only');
  const bandBad = bandOnly.filter((p) => !rangeShapeOk(p.range)).map((p) => `${String(p.index)}:非区间`);
  const bandPoint = bandOnly.filter((p) => rangeShapeOk(p.range) && !(p.range[0] < p.range[1])).map((p) => `${String(p.index)}:[${String(p.range[0])},${String(p.range[1])}]`);
  push('⑥ band_only ⇒ 必有区间且 low < high（带不是点）', bandOnly.length > 0 && bandBad.length === 0 && bandPoint.length === 0, `band_only=${String(bandOnly.length)};缺区间=${JSON.stringify(bandBad)};退化成点=${JSON.stringify(bandPoint)}`);

  // ⑦ undetermined ⇒ 必须没有值，且必须有一句原因
  const undetermined = list.filter((p) => p.rangeStatus === 'undetermined');
  const undetLeak = undetermined.filter((p) => p.range !== null).map((p) => p.index);
  const undetNoWhy = undetermined.filter((p) => whyOf(p) === '').map((p) => p.index);
  push('⑦ undetermined ⇒ 必须没有值（range=null）且必须有原因（rangeUndeterminedWhy 非空）', undetermined.length > 0 && undetLeak.length === 0 && undetNoWhy.length === 0, `undetermined=${JSON.stringify(undetermined.map((p) => p.index))};有值（泄漏）=${JSON.stringify(undetLeak)};缺原因=${JSON.stringify(undetNoWhy)}`);

  // ⑧ 枚举 ⇒ 必须有 values[]；非枚举行不得有 values
  const enumRows = list.filter((p) => p.kind === 'enum');
  const enumBad = enumRows
    .filter((p) => !Array.isArray(p.values) || p.values.length < 2 || p.values.some((v) => typeof v !== 'string' || v.trim() === '') || new Set(p.values).size !== p.values.length)
    .map((p) => `${String(p.index)}:${JSON.stringify(p.values)}`);
  const enumNotUndetermined = enumRows.filter((p) => p.range !== null || p.rangeStatus !== 'undetermined').map((p) => p.index);
  const valueOnNonEnum = list.filter((p) => p.kind !== 'enum' && p.values !== undefined).map((p) => p.index);
  push(
    '⑧ 枚举 ⇒ 必须有 values[]（≥2、无重复、无空串）且 range=null／undetermined；非枚举行不得有 values',
    enumRows.length > 0 && enumBad.length === 0 && enumNotUndetermined.length === 0 && valueOnNonEnum.length === 0,
    `枚举行=${JSON.stringify(enumRows.map((p) => p.index))};values 不合法=${JSON.stringify(enumBad)};枚举行却有区间/非 undetermined=${JSON.stringify(enumNotUndetermined)};非枚举行带 values=${JSON.stringify(valueOnNonEnum)}`,
  );

  // ⑨ 区间形态必须可区分（防"全表 [0,1] 糊过去"）；number-cell 必 hasNumberedCell=true
  const withRange = list.filter((p) => rangeShapeOk(p.range));
  const shapes = new Set(withRange.map((p) => `[${String(p.range[0])},${String(p.range[1])}]`));
  const numberedBad = list.filter((p) => p.kind === 'number-cell' && p.hasNumberedCell !== true).map((p) => `${String(p.index)}:${String(p.hasNumberedCell)}`);
  push(
    '⑨ 区间形态可区分（≥2 种端点组合）且 number-cell ⇒ hasNumberedCell=true',
    shapes.size >= 2 && numberedBad.length === 0,
    `带区间行=${String(withRange.length)};端点组合=${JSON.stringify([...shapes])};number-cell 但 hasNumberedCell≠true=${JSON.stringify(numberedBad)}`,
  );

  return out;
}

// ─────────── 正样本（真表）＋ 非零断言（OBS-014） ───────────
// 先求值、先打印（负控制演示时 `B05_PARAMS` 指着造坏的文件，要能看见"哪一条红"），
// 再落「行数＝43」这个非零断言：不满足 ⇒ exit 2，本轮判定无效（不是"全过"）。
const real = evaluate(rows);

// ─────────── 负控制（三条，必须真红） ───────────
// NC-A：删掉一行（第 20 行，#21 随后的号就断） ⇒ ① 行数、② 号齐 必须 FAIL
const ncA = evaluate(rows.filter((p) => p.index !== 20));
const ncAFailNames = ncA.filter((r) => !r.ok).map((r) => r.name);
const ncAFails = ncAFailNames.includes('① 行数＝43') && ncAFailNames.includes('② index 齐（整数、从 1 起、连续、不重复）');

// NC-B：把第 1 行（documented）改成 low > high ⇒ ④、⑤ 必须 FAIL
const ncBRows = rows.map((p) => (p.index === 1 ? { ...p, range: [1, -1] } : p));
const ncB = evaluate(ncBRows);
const ncBFailNames = ncB.filter((r) => !r.ok).map((r) => r.name);
const ncBFails = ncBFailNames.includes('⑤ documented ⇒ 必有数值区间且 low ≤ high') && ncBFailNames.some((n) => n.startsWith('④'));

// NC-C：给一条 undetermined 行塞一个区间（并抹掉原因） ⇒ ⑦ 必须 FAIL
const ncCRows = rows.map((p) => (p.index === 21 ? { ...p, range: [0, 1], rangeUndeterminedWhy: undefined } : p));
const ncC = evaluate(ncCRows);
const ncCFailNames = ncC.filter((r) => !r.ok).map((r) => r.name);
const ncCFails = ncCFailNames.some((n) => n.startsWith('⑦'));

const negativeControlValid = ncAFails && ncBFails && ncCFails;

// ─────────── 打印读数 ───────────
const byStatus = rows.reduce((acc, p) => {
  const k = String(p.rangeStatus);
  acc[k] = (acc[k] ?? 0) + 1;
  return acc;
}, {});
for (const r of real) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}  —  ${r.detail}`);
console.log(
  `[check-param-ranges] 九条：${String(real.filter((r) => r.ok).length)}/${String(real.length)} 通过（正样本；行数=${String(rows.length)} 非零断言已过；分布 ${JSON.stringify(byStatus)}）`,
);
console.log(
  `[check-param-ranges] 负控制：NC-A 删一行 ⇒ ${ncAFails ? `FAIL（有效：${ncAFailNames.join('；')}）` : '**未报出 ⇒ 无效**'}；NC-B low>high ⇒ ${ncBFails ? `FAIL（有效：${ncBFailNames.join('；')}）` : '**未报出 ⇒ 无效**'}；NC-C undetermined 塞区间 ⇒ ${ncCFails ? `FAIL（有效：${ncCFailNames.join('；')}）` : '**未报出 ⇒ 无效**'}`,
);
console.log(`[check-param-ranges] ${negativeControlValid ? 'NEG CONTROL PASS' : 'NEG CONTROL FAIL（本件判无效）'}`);

// 非零断言（OBS-014）：真表必须恰好 43 行——否则"逐行全过"可能是真空（没东西可查）
const notEmpty = Array.isArray(rows) && rows.length === EXPECTED_TOTAL;
if (!notEmpty) {
  console.error(
    `[check-param-ranges] 前置不满足：读到的行数=${String(Array.isArray(rows) ? rows.length : 'N/A')}（期望 ${String(EXPECTED_TOTAL)}）⇒ 本轮判定无效`,
  );
}

const failed = real.filter((r) => !r.ok).length;
process.exitCode = failed === 0 && negativeControlValid && notEmpty ? 0 : !notEmpty ? 2 : 1;
