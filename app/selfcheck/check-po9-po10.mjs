#!/usr/bin/env node
/**
 * app/selfcheck/check-po9-po10.mjs —— **PO-09／PO-10 机检**（单进程；只读；不改盘）
 * 被测：`app/src/core/init/expression-baseline-names.mjs`＋`app/data/init-expression-baseline-names.json`（维名列／上限）
 * 与 `定义层.md` 行标（PO-10）。断言 3 条 ＋ **负控制 4 条（必须真报错；不报 ⇒ 本检查判无效）**。
 * 退出码：0 通过 · 1 有断言不通过 · 2 前置不满足。
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  DIMENSION_NAMES,
  SELF_CONCEPT_MAX_ENTRIES,
  loadBaselineNames,
  validateBaselineNames,
} from '../src/core/init/expression-baseline-names.mjs';

const DEF_LAYER = fileURLToPath(new URL('../../定义层.md', import.meta.url));
const ROW_LABEL = '0.5＝中立点（2026-10-16 所有者批）';
const fails = [];
const notes = [];
const throws = (fn) => { try { fn(); return false; } catch { return true; } };
const clone = (o) => JSON.parse(JSON.stringify(o));

let data;
try { data = loadBaselineNames(); } catch (err) { console.error(`[check-po9-po10] 前置不满足：${err.message}`); process.exit(2); }
const names = data.baselineDimensions.map((row) => row.name);
// 判据 A（PO-09）：六维名列恰六行、顺序＋逐字＝所有者批件
notes.push(`判据A 件=${names.join('／')}｜批=${DIMENSION_NAMES.join('／')}`);
if (names.join('／') !== DIMENSION_NAMES.join('／')) fails.push(`判据A：维名列与批件不符（${names.join('／')}）`);
if (validateBaselineNames(data) !== true) fails.push('判据A：validateBaselineNames 未回 true');

// 判据 B（PO-09）：`self_concept` 上限＝8（件内值 ＝ 模块常量）
notes.push(`判据B 件=${String(data.selfConcept.maxEntries)}｜批=${String(SELF_CONCEPT_MAX_ENTRIES)}`);
if (data.selfConcept.maxEntries !== 8) fails.push(`判据B：上限不是 8（${String(data.selfConcept.maxEntries)}）`);
if (SELF_CONCEPT_MAX_ENTRIES !== data.selfConcept.maxEntries) fails.push('判据B：模块常量与数据件不一致');

// 判据 C（PO-10）：`定义层.md` 含行标，且该块自陈「只新增行」
const doc = readFileSync(DEF_LAYER, 'utf8');
const hits = doc.split(ROW_LABEL).length - 1;
notes.push(`判据C 行标命中=${hits}｜只新增行标记=${doc.includes('本块**只新增行**')}`);
if (hits !== 1) fails.push(`判据C：行标「${ROW_LABEL}」命中 ${hits} 次（应为 1）`);
if (!doc.includes('本块**只新增行**')) fails.push('判据C：缺「只新增行」块标记');

// 负控制（4 条；每条必须真报错，正常数据上必须先通过 validate）
const nc = [];
nc.push(['N1 缺一行（5 行）', throws(() => validateBaselineNames({ ...clone(data), baselineDimensions: clone(data).baselineDimensions.slice(0, 5) }))]);
const swapped = clone(data);
[swapped.baselineDimensions[4].name, swapped.baselineDimensions[5].name] = [swapped.baselineDimensions[5].name, swapped.baselineDimensions[4].name];
nc.push(['N2 第 5／6 维名对调', throws(() => validateBaselineNames(swapped))]);
const dup = clone(data); dup.baselineDimensions[2].name = '句长';
nc.push(['N3 维名重名', throws(() => validateBaselineNames(dup))]);
const cap9 = clone(data); cap9.selfConcept.maxEntries = 9;
nc.push(['N4 上限改成 9', throws(() => validateBaselineNames(cap9))]);
for (const [label, threw] of nc) { notes.push(`负控制 ${label}=${threw ? '真报错' : '未报错'} `); if (!threw) fails.push(`负控制未报错：${label}`); }

for (const line of notes) console.log(`[check-po9-po10] ${line}`);
console.log(`[check-po9-po10] 读数 断言=3 负控制=${nc.length} failed=${fails.length}`);
for (const f of fails) console.log(`[check-po9-po10] FAIL ${f}`);
process.exit(fails.length === 0 ? 0 : 1);
