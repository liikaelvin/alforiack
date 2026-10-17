#!/usr/bin/env node
/**
 * app/selfcheck/check-param-ranges.mjs —— **31 项「区间／带／枚举」的机检**（`task-67`；单步；R-005）
 *
 * ## R-031 登记（`task-164`，**改前 → 改后**；本单只允许"事实变了、期望数值跟随"）
 * - **改前**：两桶 —— `band=26`／`gap=3`（判定六条；硬编码 `EXPECTED_BANDS=26`／`EXPECTED_GAPS=3`），
 *   ① 的期望集＝「全 29 项去掉 #20／#21／#29」。
 * - **改后**：**第三桶「枚举」**——`enum=2`（世界两维 `env_nature`／`env_civ`；**枚举 4 值、没有数值区间**），
 *   ⇒ **三桶合计 31 ＝ 参数表项数**（`app/data/parameters.json` 由 29 行 → 31 行）。
 *   **① 的期望集＝「全 31 项去掉 #20／#21／#29（不给数）与 #30／#31（枚举）」⇒ 仍是 26。**
 * - **口径**：**枚举项不得混进 `band`／`gap`**（塞进去会让"26 项区间"与"3 项不给数"两个口径同时失真）
 *   ⇒ 专门加**判据 ⑦（枚举桶对账）**与**判据 ⑧（三桶合计＝31）**；**原有六条一条未删、判据形态未改**。
 *
 *
 * ## R-031 登记（`task-numerics`，2026-10-15，**改前 → 改后**）
 * - **改前**：三桶 `band=26`／`gap=3`／`enum=2`（合计 31），判据八条。
 * - **改后**：**三桶一个数都没动**（仍 26／3／2＝31；①⑥⑦⑧ 的期望值原样）；
 *   **新增第三类登记** `PARAM_RANGE_DERIVED`（`task-numerics` 落地的"有据可推／照录提案"条）
 *   与 `PARAM_RANGE_PENDING_CHOICES`（**仍等所有者定**的选择）
 *   ⇒ **新增判据 ⑨（落地登记自洽 ＋ 不计入三桶）**，并加**负控制 NC5**；
 *   **原有八条一条未删、形态未改、期望值未动**。
 * - **为什么这不算"改判据为了变绿"**：⑨ **只加严**（新增条目必须：id 唯一、`low ≤ high`、
 *   `basisKind` 属三枚举、`derived` 为真者必写推导式、`note` 非空、**不得混进 bands／gaps／enums**）；
 *   **没有任何一条既有判据被放宽**。
 *
 * ## 判据（09 条；动手前冻结；①②③④⑤⑥ 同 `task-67` 原文，⑦⑧ 为 `task-164` 追加，⑨ 为 `task-numerics` 追加）
 * ① **26 项齐备**（＝全 31 项去掉 #20／#21／#29（不给数）与 #30／#31（枚举））**且 `low ≤ high`**；
 * ② **`low`／`high` 落在该行文档值域内**（值域取 `app/data/parameters.json` 的 `range`；
 *    **`range` 为 `null` 者**只核 **"与 `basisKind` 自洽"**——即不得标成 `documented-direction`）；
 * ③ **`basisKind` 只用三种枚举**；
 * ④ **`external-norm-band` 只允许 #5／#6**；
 * ⑤ **不得出现"文档未给却标 documented"**（`parameters.json.range === null` 或 `rangeStatus !== documented/band_only` ⇒ 不得 `documented-direction`）；
 * ⑥ **3 项"不给数"者不得出现数值区间**（#20／#21／#29 必须**只在 gaps 里**）；
 * ⑦ **枚举桶恰 2 项**：`index`＝`[30, 31]`、`id` 与该行 `parameters.json` 一致、**取值逐字等于该行 `values`（4 值）**，
 *    且**这 2 项不出现在 bands／gaps 里**；
 * ⑧ **三桶合计＝31**（`band 26 ＋ gap 3 ＋ enum 2`，且 ＝ `parameters.json` 的行数）；
 * ⑨（`task-numerics`）**落地登记自洽**：`PARAM_RANGE_DERIVED` **恰 18 条**、`PARAM_RANGE_PENDING_CHOICES` **恰 5 条**、
 *    `PARAM_RANGE_DERIVED_TOTAL` 五个计数与实测一致；每条 `id` 非空且不重复、`low ≤ high`、
 *    `basisKind` 属三枚举、`derived` 为真者 `formula` 必是推导式（含 τ／推导）、`note` 非空；
 *    **且这 18＋5 条一律不出现在 `bands`／`gaps`／`enums` 里**（不撑大三桶口径）。
 *
 * ## 负控制（四条，**必须真报错**；不报 ⇒ 本检查判无效）
 * - **NC1** 某项 `low > high` ⇒ 必须 FAIL；
 * - **NC2** `external-norm-band` 贴到第三项（非 #5／#6）⇒ 必须 FAIL；
 * - **NC3** 给 #20／#21／#29 塞区间 ⇒ 必须 FAIL；
 * - **NC4**（`task-164`）把**枚举项当区间**塞进 bands ⇒ 必须 FAIL（**证"枚举不得混进 band"这条真在生效**）；
 * - **NC5**（`task-numerics`）把**落地登记条**当区间塞进 bands（复用 id `tau_emo_recovery_time`）⇒ 必须 FAIL（**证 ⑨ 真在生效**）。
 *
 * ## 正样本（R-035）
 * 真表必须**全过**；且本脚本**先断言"读到的 band 数＝26、gap 数＝3、enum 数＝2、合计＝31"**（非零断言，OBS-014）——
 * 否则"全过"可能是**真空**（没东西可查）。
 *
 * 退出码：0 通过 · 1 有断言不通过 · 2 前置不满足（读不到实现产物／数据）。
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const implPath = new URL('../dist/core/compile/param-ranges.js', import.meta.url);
const paramsPath = fileURLToPath(new URL('../data/parameters.json', import.meta.url));

const ALLOWED_KINDS = ['documented-direction', 'external-norm-band', 'team-constructed'];
const EXTERNAL_ALLOWED = [5, 6];
const NO_VALUE_INDICES = [20, 21, 29];
const ENUM_INDICES = [30, 31];
const EXPECTED_BANDS = 26;
const EXPECTED_GAPS = 3;
const EXPECTED_ENUMS = 2;
const EXPECTED_TOTAL = 31;
// `task-numerics`：落地登记条数（**只加严**，不改三桶期望）
const EXPECTED_DERIVED = 18;
const EXPECTED_PENDING_CHOICES = 5;

const impl = await import(implPath.href);
const params = JSON.parse(readFileSync(paramsPath, 'utf8')).parameters;
const rangeOf = new Map(params.map((p) => [p.index, p]));
const statusOf = (index) => rangeOf.get(index)?.rangeStatus ?? 'unknown';

const results = [];
const check = (name, ok, detail) => results.push({ name, ok: Boolean(ok), detail });

/** 九条判据本体（对**任意一份表**求值 ⇒ 负控制可复用）。 */
function evaluate(bands, gaps, enums, derived = [], pending = []) {
  const out = [];
  const push = (name, ok, detail) => out.push({ name, ok: Boolean(ok), detail });
  const indices = bands.map((b) => b.index);
  const unique = new Set(indices);

  // ① 26 项齐备且 low ≤ high（域＝31 项去掉「不给数 3」与「枚举 2」）
  const expected = params
    .map((p) => p.index)
    .filter((i) => !NO_VALUE_INDICES.includes(i) && !ENUM_INDICES.includes(i));
  const missing = expected.filter((i) => !unique.has(i));
  const extra = indices.filter((i) => !expected.includes(i));
  const orderBad = bands.filter((b) => !(Number.isFinite(b.low) && Number.isFinite(b.high) && b.low <= b.high)).map((b) => b.index);
  push('① 26 项齐备且 low ≤ high', bands.length === EXPECTED_BANDS && missing.length === 0 && extra.length === 0 && orderBad.length === 0, `n=${String(bands.length)};缺=${JSON.stringify(missing)};多=${JSON.stringify(extra)};low>high=${JSON.stringify(orderBad)}`);

  // ② 落在文档值域内（range=null 者只核自洽）
  const outOfRange = bands.filter((b) => {
    const r = rangeOf.get(b.index)?.range ?? null;
    if (r === null) return false; // 交给 ⑤ 管
    return b.low < r[0] || b.high > r[1];
  }).map((b) => b.index);
  push('② low/high 落在文档值域内（range=null 者只核自洽）', outOfRange.length === 0, `越界=${JSON.stringify(outOfRange)}`);

  // ③ 只用三种枚举
  const badKind = bands.filter((b) => !ALLOWED_KINDS.includes(b.basisKind)).map((b) => `${String(b.index)}:${String(b.basisKind)}`);
  push('③ basisKind 只用三种枚举', badKind.length === 0, `非法=${JSON.stringify(badKind)}`);

  // ④ external-norm-band 只允许 #5／#6
  const extBad = bands.filter((b) => b.basisKind === 'external-norm-band' && !EXTERNAL_ALLOWED.includes(b.index)).map((b) => b.index);
  const extMissingNote = bands.filter((b) => b.basisKind === 'external-norm-band' && !/x₀₁\s*=\s*\(x₁₇\s*−\s*1\)\s*\/\s*6/u.test(String(b.note))).map((b) => b.index);
  push('④ external-norm-band 只允许 #5／#6（且 note 必带换算假设）', extBad.length === 0 && extMissingNote.length === 0, `越权=${JSON.stringify(extBad)};缺换算假设=${JSON.stringify(extMissingNote)}`);

  // ⑤ 不得出现"文档未给却标 documented"
  const undocumentedButDocumented = bands.filter((b) => {
    const st = statusOf(b.index);
    const documented = st === 'documented' || st === 'band_only';
    return b.basisKind === 'documented-direction' && !documented;
  }).map((b) => `${String(b.index)}:${statusOf(b.index)}`);
  // team-constructed 必须写理由
  const teamNoReason = bands.filter((b) => b.basisKind === 'team-constructed' && !/理由|中性/u.test(String(b.note))).map((b) => b.index);
  push('⑤ 不得"文档未给却标 documented"；team-constructed 必写理由', undocumentedButDocumented.length === 0 && teamNoReason.length === 0, `冒标=${JSON.stringify(undocumentedButDocumented)};无理由=${JSON.stringify(teamNoReason)}`);

  // ⑥ 3 项"不给数"者不得出现数值区间
  const leaked = bands.filter((b) => NO_VALUE_INDICES.includes(b.index)).map((b) => b.index);
  const gapIndices = gaps.map((g) => g.index);
  const gapOk = NO_VALUE_INDICES.every((i) => gapIndices.includes(i)) && gaps.length === EXPECTED_GAPS;
  const gapTriggers = gaps.filter((g) => typeof g.trigger !== 'string' || g.trigger === '').map((g) => g.index);
  push('⑥ #20／#21／#29 只登记触发条件、不得出现区间', leaked.length === 0 && gapOk && gapTriggers.length === 0, `泄漏=${JSON.stringify(leaked)};gaps=${JSON.stringify(gapIndices)};缺触发条件=${JSON.stringify(gapTriggers)}`);

  // ⑦（`task-164`）枚举桶对账：恰 2 项、index=[30,31]、id 与数据一致、取值逐字等于该行 values、且不出现在 bands／gaps
  const enumIndices = enums.map((e) => e.index);
  const enumBadIndex = enumIndices.filter((i) => !ENUM_INDICES.includes(i));
  const enumMissingIndex = ENUM_INDICES.filter((i) => !enumIndices.includes(i));
  const enumBadId = enums.filter((e) => rangeOf.get(e.index)?.id !== e.id).map((e) => `${String(e.index)}:${String(e.id)}≠${String(rangeOf.get(e.index)?.id)}`);
  const enumBadValues = enums
    .filter((e) => {
      const declared = rangeOf.get(e.index)?.values;
      return !Array.isArray(declared) || !Array.isArray(e.values) || e.values.length !== 4 || declared.length !== e.values.length || declared.some((v, i) => v !== e.values[i]);
    })
    .map((e) => `${String(e.index)}:${JSON.stringify(e.values)}≠${JSON.stringify(rangeOf.get(e.index)?.values)}`);
  const enumInBands = enums.filter((e) => indices.includes(e.index)).map((e) => e.index);
  const enumInGaps = enums.filter((e) => gapIndices.includes(e.index)).map((e) => e.index);
  push(
    '⑦ 枚举桶恰 2 项（#30／#31；id 与数据一致、取值逐字等于该行 values；**不得混进 band／gap**）',
    enums.length === EXPECTED_ENUMS && enumBadIndex.length === 0 && enumMissingIndex.length === 0 && enumBadId.length === 0 && enumBadValues.length === 0 && enumInBands.length === 0 && enumInGaps.length === 0,
    `enum=${JSON.stringify(enumIndices)};越界号=${JSON.stringify(enumBadIndex)};缺号=${JSON.stringify(enumMissingIndex)};id 不符=${JSON.stringify(enumBadId)};取值不符=${JSON.stringify(enumBadValues)};混进 band=${JSON.stringify(enumInBands)};混进 gap=${JSON.stringify(enumInGaps)}`,
  );

  // ⑧（`task-164`）三桶合计＝31＝参数表行数
  const total = bands.length + gaps.length + enums.length;
  push('⑧ 三桶合计＝31（band 26 ＋ gap 3 ＋ enum 2 ＝ 参数表行数）', total === EXPECTED_TOTAL && params.length === EXPECTED_TOTAL, `合计=${String(total)};参数表行数=${String(params.length)}`);

  // ⑨（`task-numerics`）落地登记自洽：条数、id 唯一、low ≤ high、basisKind 合法、有据必写推导式、不混进三桶
  const derivedIds = derived.map((d) => d.id);
  const derivedIdDup = derivedIds.filter((id, i) => id === '' || derivedIds.indexOf(id) !== i);
  const derivedOrderBad = derived.filter((d) => !(Number.isFinite(d.low) && Number.isFinite(d.high) && d.low <= d.high)).map((d) => d.id);
  const derivedKindBad = derived.filter((d) => !ALLOWED_KINDS.includes(d.basisKind)).map((d) => `${String(d.id)}:${String(d.basisKind)}`);
  const derivedNoFormula = derived.filter((d) => typeof d.formula !== 'string' || d.formula === '' || (d.derived === true && !/[=τ]/.test(d.formula))).map((d) => d.id);
  const derivedNoNote = derived.filter((d) => typeof d.note !== 'string' || d.note === '').map((d) => d.id);
  const derivedInBuckets = derivedIds.filter((id) => bands.some((b) => b.id === id) || gaps.some((g) => g.id === id) || enums.some((e) => e.id === id));
  push(
    '⑨ 落地登记自洽（18 条 derived ／ 5 条待定；id 唯一、low ≤ high、basisKind 合法、有据必写推导式、不混进三桶）',
    derived.length === EXPECTED_DERIVED && pending.length === EXPECTED_PENDING_CHOICES && derivedIdDup.length === 0 && derivedOrderBad.length === 0 && derivedKindBad.length === 0 && derivedNoFormula.length === 0 && derivedNoNote.length === 0 && derivedInBuckets.length === 0,
    `derived=${String(derived.length)}（期望 ${String(EXPECTED_DERIVED)}）;pending=${String(pending.length)}（期望 ${String(EXPECTED_PENDING_CHOICES)}）;重复=${JSON.stringify(derivedIdDup)};low>high=${JSON.stringify(derivedOrderBad)};非法 kind=${JSON.stringify(derivedKindBad)};缺推导式=${JSON.stringify(derivedNoFormula)};缺 note=${JSON.stringify(derivedNoNote)};混进三桶=${JSON.stringify(derivedInBuckets)}`,
  );

  return out;
}

// ─────────── 正样本（真表）＋非零断言（OBS-014） ───────────
const bands = impl.PARAM_RANGE_BANDS;
const gaps = impl.PARAM_RANGE_GAPS;
const enums = impl.PARAM_RANGE_ENUMS ?? [];
const derived = impl.PARAM_RANGE_DERIVED ?? [];
const pending = impl.PARAM_RANGE_PENDING_CHOICES ?? [];
const derivedTotal = impl.PARAM_RANGE_DERIVED_TOTAL ?? {};
if (bands.length !== EXPECTED_BANDS || gaps.length !== EXPECTED_GAPS || enums.length !== EXPECTED_ENUMS || bands.length + gaps.length + enums.length !== EXPECTED_TOTAL) {
  console.error(
    `[check-param-ranges] 前置不满足：读到的 band=${String(bands.length)}／gap=${String(gaps.length)}／enum=${String(enums.length)}／合计=${String(bands.length + gaps.length + enums.length)}（期望 26／3／2／31）⇒ 本轮判定无效`,
  );
  process.exit(2);
}
const real = evaluate(bands, gaps, enums, derived, pending);

// ─────────── 负控制（四条） ───────────
const nc1 = evaluate(bands.map((b) => (b.index === 1 ? { ...b, low: b.high + 0.1 } : b)), gaps, enums);
const nc1Fails = nc1.some((r) => !r.ok);
const nc2 = evaluate(bands.map((b) => (b.index === 7 ? { ...b, basisKind: 'external-norm-band' } : b)), gaps, enums);
const nc2Fails = nc2.some((r) => !r.ok);
const nc3 = evaluate(
  bands.map((b) => (b.index === 20 ? { ...b, low: 0, high: 1 } : b)),
  gaps.filter((g) => g.index !== 20),
  enums,
);
const nc3Fails = nc3.some((r) => !r.ok);
// NC4（`task-164`）：把枚举项当**区间**塞进 bands ⇒ ⑦（不得混进 band）与 ①（多出一项）必须 FAIL
const nc4 = evaluate([...bands, { index: 30, id: 'env_nature', low: 0, high: 1, basisKind: 'team-constructed', basisRef: 'nc', note: '负控制' }], gaps, enums);
const nc4Fails = nc4.some((r) => !r.ok);
// NC5（`task-numerics`）：把**落地登记条**当区间塞进 bands ⇒ ①（多出一项）与 ⑨（混进三桶）必须 FAIL
const nc5 = evaluate(
  [...bands, { index: 1, id: 'tau_emo_recovery_time', low: 0.9, high: 6, basisKind: 'team-constructed', basisRef: 'nc', note: '负控制' }],
  gaps,
  enums,
  derived,
  pending,
);
const nc5Fails = nc5.some((r) => !r.ok);
const negativeControlValid = nc1Fails && nc2Fails && nc3Fails && nc4Fails && nc5Fails;

for (const r of real) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}  —  ${r.detail}`);
console.log(`[check-param-ranges] 九条：${String(real.filter((r) => r.ok).length)}/${String(real.length)} 通过（正样本；band=26／gap=3／enum=2／合计=31／derived=18／pending=5 非零断言已过；DERIVED_TOTAL=${JSON.stringify(derivedTotal)}）`);
console.log(`[check-param-ranges] 负控制：NC1 low>high ⇒ ${nc1Fails ? 'FAIL（有效）' : '**未报出 ⇒ 无效**'}；NC2 external-norm-band 越权 ⇒ ${nc2Fails ? 'FAIL（有效）' : '**未报出 ⇒ 无效**'}；NC3 给 #20 塞区间 ⇒ ${nc3Fails ? 'FAIL（有效）' : '**未报出 ⇒ 无效**'}；NC4 把枚举当区间 ⇒ ${nc4Fails ? 'FAIL（有效）' : '**未报出 ⇒ 无效**'}；NC5 把落地登记条当区间 ⇒ ${nc5Fails ? 'FAIL（有效）' : '**未报出 ⇒ 无效**'}`);

const failed = real.filter((r) => !r.ok).length;
// `task-numerics`：⑨ 的附加对账——`PARAM_RANGE_DERIVED_TOTAL` 必须与实测一致（不一致也算不通过）
const derivedTotalConsistent =
  derivedTotal.derived === derived.filter((d) => d.derived).length &&
  derivedTotal.recorded === derived.filter((d) => !d.derived).length &&
  derivedTotal.pointLike === derived.filter((d) => d.pointLike).length &&
  derivedTotal.total === derived.length &&
  derivedTotal.pendingOwnerChoices === pending.length;
if (!derivedTotalConsistent) {
  console.error(`[check-param-ranges] ⑨ 附加：PARAM_RANGE_DERIVED_TOTAL 与实测不一致（${JSON.stringify(derivedTotal)}）`);
}
process.exitCode = failed === 0 && negativeControlValid && derivedTotalConsistent ? 0 : 1;
void root;
