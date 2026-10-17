/**
 * app/src/core/init/expression-baseline-names.mjs —— **表达六维基线维名 ＋ `self_concept` 条数上限**（PO-09）
 *
 * 出处（逐字）：
 * - `app/reports/spec-init-27values.md` L24–L29 六行＝「必须所有者」的第 17–22 项（`exp_baseline_1`…`exp_baseline_6`）；
 *   同件 L60「| **必须所有者** | **6** | 第 17–22 项表达六维基线 · 第 28 项 `self_concept` 条数上限 |」。
 * - **取值本身**＝本批所有者已批（**照抄任务简报，本件不另立数、不另造名**）。
 * 只读；不写盘；不新增写入口。
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const DATA_URL = new URL('../../../data/init-expression-baseline-names.json', import.meta.url);

/** 所有者批的**维名列**（顺序即基线表顺序，1→6）。 */
export const DIMENSION_NAMES = ['句长', '动作密度', '比喻温度', '自我暴露', '主动性', '称呼方式'];

/** 所有者批的 `self_concept` 条数上限。 */
export const SELF_CONCEPT_MAX_ENTRIES = 8;

export function loadBaselineNames(dataUrl = DATA_URL) {
  return JSON.parse(readFileSync(fileURLToPath(dataUrl), 'utf8'));
}

/**
 * 数据件形状校验：维名列**恰六行、顺序与名逐字等于批件**、编号 `exp_baseline_1`…`6` 逐位对上；
 * `self_concept.maxEntries` 必须**恰等于批件上限**。任一不符即**抛**（不静默兜底）。
 */
export function validateBaselineNames(data) {
  const rows = data?.baselineDimensions;
  if (!Array.isArray(rows) || rows.length !== DIMENSION_NAMES.length) {
    throw new Error(`表达基线维名必须恰六行：实为 ${String(Array.isArray(rows) ? rows.length : rows)}`);
  }
  rows.forEach((row, i) => {
    if (row?.index !== i + 1 || row?.internalName !== `exp_baseline_${String(i + 1)}`) {
      throw new Error(`第 ${String(i + 1)} 行编号不符：${JSON.stringify([row?.index, row?.internalName])}`);
    }
    if (row?.name !== DIMENSION_NAMES[i]) {
      throw new Error(`第 ${String(i + 1)} 行维名不符：件=${String(row?.name)} 批=${String(DIMENSION_NAMES[i])}`);
    }
  });
  if (new Set(rows.map((row) => row.name)).size !== rows.length) throw new Error('维名有重名');
  const cap = data?.selfConcept?.maxEntries;
  if (cap !== SELF_CONCEPT_MAX_ENTRIES) {
    throw new Error(`self_concept 上限不符：件=${String(cap)} 批=${String(SELF_CONCEPT_MAX_ENTRIES)}`);
  }
  if (data?.selfConcept?.internalName !== 'self_concept') throw new Error('self_concept 内部名不符');
  return true;
}

/** 从数据件读出**已批维名列**（校验不过即抛，不回退到任何缺省名）。 */
export function readDimensionNames(dataUrl = DATA_URL) {
  const data = loadBaselineNames(dataUrl);
  validateBaselineNames(data);
  return data.baselineDimensions.map((row) => row.name);
}
