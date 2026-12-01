#!/usr/bin/env node
/**
 * app/selfcheck/check-stage35.mjs —— **依恋类型形状层**的机检（`task-35`；单进程；R-005）
 *
 * ## 判据（动手前冻结在本头注）
 * ① **四类名逐字一致**：本脚本**独立硬编码**期望名（**不从实现 import**，L-22 第 4 条／OBS-005），
 *    与留档 `types` **逐字、按序**相同；
 * ② **两坐标在场**：id 恰好是 `aff_attach_anx`／`aff_attach_avo`（顺序固定）；且**值域栏照抄为 `0 – 1`**
 *    （**R-015 口径**：值域的出处＝`变量列表.md` L105／L106，由 archivist 取；**本脚本不核资产**）；
 * ③ **未填任何数值**：留档里**所有 `defaultValues`／`defaultValue` 必须是 `null`**，
 *    且**整份留档不得出现任何数值型 JSON 值**（机械扫描 `:<数字>`）；
 * ④ **缺口登记在场**：`Q-011`（暂缓）／`G-028`／`G-008`／`类↔坐标映射未载` 四条。
 *
 * ## 三态口径（照 `team/spec-ui.md` §3 通用条文）
 * - **通过** ＝ 逐项成立且证据可复核；
 * - **不通过** ＝ 任一反例成立；
 * - **无法判定** ＝ 判据所需输入缺失 ⇒ **不得记成通过**。
 *   ⚠️ **本脚本有一处"空真"**：第 ② 条的「落在值域内」在**没有任何出厂值**时**空真**
 *   （∀ 值为 `null` ⇒ 无所谓越界）⇒ 本脚本把它打印为 **「空真（不计为证据）」**，**不记 PASS**。
 *
 * 运行：① `node app/dist/cli/stage35.js --out-dir app/data`
 *      ② `node app/selfcheck/check-stage35.mjs`
 * 退出码：0 通过（含「空真」与「无法判定」如实标注） · 1 有断言不通过 · 2 前置不满足。
 */

import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// ① **独立硬编码的期望名**（不从实现读取；顺序＝转述件顺序）
const EXPECTED_TYPES = ['安全', '迷恋', '回避-轻视', '恐惧-回避'];
// ② **独立硬编码的期望坐标**与其文档值域（照 archivist 回执，2026-10-12）
const EXPECTED_COORDINATES = ['aff_attach_anx', 'aff_attach_avo'];
const EXPECTED_RANGE_TEXT = '0 – 1';
// ④ 期望的缺口编号
const EXPECTED_GAPS = ['Q-011', 'G-028', 'G-008', '未载·类↔坐标映射'];

const recordPath = fileURLToPath(new URL('../data/stage35-attachment-shape.json', import.meta.url));
const raw = readFileSync(recordPath, 'utf8');
const record = JSON.parse(raw);

const results = [];
const check = (name, ok, detail) => results.push({ name, ok: Boolean(ok), detail });

// ─────────── ① 四类名逐字一致 ───────────
const types = Array.isArray(record.types) ? record.types : [];
check(
  '① 四类名与转述件逐字一致（独立硬编码期望名；顺序亦同）',
  types.length === EXPECTED_TYPES.length && EXPECTED_TYPES.every((name, i) => types[i] === name),
  `留档=${JSON.stringify(types)}`,
);

// ─────────── ② 两坐标在场 ＋ 值域栏照抄 ───────────
const coords = Array.isArray(record.coordinates) ? record.coordinates : [];
const ids = coords.map((c) => c?.id);
check(
  '② 两坐标在场（id 与顺序固定）',
  ids.length === EXPECTED_COORDINATES.length && EXPECTED_COORDINATES.every((id, i) => ids[i] === id),
  `留档=${JSON.stringify(ids)}`,
);
check(
  '② 值域栏照抄（`0 – 1`，出处＝变量列表.md L105／L106；本脚本不核资产）',
  coords.length === EXPECTED_COORDINATES.length && coords.every((c) => c?.rangeText === EXPECTED_RANGE_TEXT && typeof c?.rangeSource === 'string' && c.rangeSource.includes('L105')),
  coords.map((c) => `${String(c?.id)}=${String(c?.rangeText)}`).join(' | '),
);
// 空真：没有任何出厂值 ⇒ 「落在值域内」无从证伪，也不构成证据
const anyValue = coords.some((c) => c?.defaultValue !== null);
results.push({
  name: '② 「两坐标落在值域内」＝**空真（不计为证据）**',
  ok: !anyValue,
  detail: anyValue ? '存在非 null 出厂值 ⇒ 该空真不成立，须按值域逐项判' : '所有坐标出厂值均为 null ⇒ 空真，如实标注',
  vacuous: true,
});

// ─────────── ③ 未填任何数值 ───────────
const table = Array.isArray(record.defaultTable) ? record.defaultTable : [];
check(
  '③ 类 → 默认值表：每一行的 defaultValues 都是 null',
  table.length === EXPECTED_TYPES.length && table.every((row) => row?.defaultValues === null),
  `${String(table.length)} 行；非 null 者=${String(table.filter((r) => r?.defaultValues !== null).length)}`,
);
check(
  '③ 坐标出厂值：每一行的 defaultValue 都是 null',
  coords.length > 0 && coords.every((c) => c?.defaultValue === null),
  coords.map((c) => `${String(c?.id)}:${String(c?.defaultValue)}`).join(' | '),
);
// 机械扫描：整份留档不得出现任何数值型 JSON 值（口径＝正则 `:<数字>`，不解析语义）
const numericHits = raw.match(/:\s*-?\d/g) ?? [];
check(
  '③ 留档内**没有任何数值型 JSON 值**（口径：整份文本正则 `:\\s*-?\\d`）',
  numericHits.length === 0,
  `命中 ${String(numericHits.length)} 处${numericHits.length > 0 ? `：${numericHits.slice(0, 3).join(',')}` : ''}`,
);

// ─────────── ④ 缺口登记在场 ───────────
const gaps = Array.isArray(record.gaps) ? record.gaps.map((g) => g?.id) : [];
check(
  '④ 四条缺口登记在场（Q-011／G-028／G-008／类↔坐标映射未载）',
  EXPECTED_GAPS.every((id) => gaps.includes(id)),
  `留档=${JSON.stringify(gaps)}`,
);

for (const r of results) {
  const mark = r.vacuous === true && r.ok ? 'VACUOUS' : r.ok ? 'PASS' : 'FAIL';
  console.log(`${mark}  ${r.name}  —  ${r.detail}`);
}
const failed = results.filter((r) => !r.ok).length;
const real = results.filter((r) => r.vacuous !== true);
const vacuous = results.filter((r) => r.vacuous === true);
console.log(
  `[check-stage35] 共 ${String(results.length)} 条目：` +
    `${String(real.filter((r) => r.ok).length)} 条实数通过 ＋ ${String(vacuous.length)} 条「空真」不计为证据` +
    `（不通过 ${String(failed)} 条；口径：**实数＝去空真后的条目集**——两个数不是同一集合）`,
);
console.log(`[check-stage35] 读数随附:留档 SHA-256=${createHash('sha256').update(raw, 'utf8').digest('hex')}`);
process.exitCode = failed === 0 ? 0 : 1;
