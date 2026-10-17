/**
 * adapters/approved-values.ts —— 读取**已批准数值**数据文件(L-51)
 *
 * 出处:`team/values-proposal-stage3.md`(第三版,Lead 批准 L-51);
 * 任务约束:每值**必须带**档位(②/③)＋**批准日期**＋**指向该提案**;集中一处,不散落。
 *
 * ## R8:来源标注**可机检**
 * `validateProvenance()` 逐条检查 tier ∈ {②,③} / approvalDate 形如 `YYYY-MM-DD` /
 * approvalRef / proposal / proposalSection 非空;**缺任一项即视为不可机检**。
 *
 * ## R9(从真实事故立的规矩)
 * `readApprovedValues()` **先断言条数 > 0 且等于预期**(默认 22,可传预期);
 * 否则直接抛错 —— 防「解析出 0 条、后面所有检查真空通过」。
 */

import { readFileSync } from 'node:fs';
import type { ApprovedValue, ApprovedValuesFile } from '../types/approved.js';

/** 已批准数值的**预期条数**(L-51:② 档 8 ＋ ③ 档 14 = 22)。 */
export const EXPECTED_APPROVED_COUNT = 22;
/** 预期档位分布。 */
export const EXPECTED_TIER_COUNTS: Readonly<Record<string, number>> = { '②': 8, '③': 14 };

function describe(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function needString(source: Record<string, unknown>, key: string, path: string): string {
  const value = source[key];
  if (typeof value !== 'string' || value === '') {
    throw new Error(`${path}:字段 ${key} 必须是非空字符串`);
  }
  return value;
}

/** 读并**先断言条数**(R9)。 */
export function readApprovedValues(
  path: string,
  expectedCount: number = EXPECTED_APPROVED_COUNT,
): ApprovedValuesFile {
  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(path, 'utf8').replace(/^\uFEFF/, ''));
  } catch (error) {
    throw new Error(`读不到/解析不了已批准数值文件:${path}(${describe(error)})`);
  }
  if (!isRecord(raw)) {
    throw new Error(`${path}:根必须是对象`);
  }
  const list = raw['values'];
  if (!Array.isArray(list)) {
    throw new Error(`${path}:values 必须是数组`);
  }
  // ★ R9:先断言条数,再做任何后续检查(0 条 = 事故,不是"通过")。
  if (list.length === 0) {
    throw new Error(`${path}:解析出 0 条已批准数值 —— 拒绝继续(R9:0 条等于全项真空通过)`);
  }
  if (list.length !== expectedCount) {
    throw new Error(`${path}:已批准数值条数 = ${list.length},预期 ${expectedCount}(R9:条数不符即停)`);
  }

  const values: ApprovedValue[] = list.map((entry, index) => {
    const item = isRecord(entry) ? entry : (() => {
      throw new Error(`${path}:values[${index}] 必须是对象`);
    })();
    const tierRaw = needString(item, 'tier', path);
    if (tierRaw !== '②' && tierRaw !== '③') {
      throw new Error(`${path}:values[${index}].tier 只能是 ② / ③,收到 ${tierRaw}`);
    }
    return {
      id: needString(item, 'id', path),
      name: needString(item, 'name', path),
      tier: tierRaw,
      approvalDate: needString(item, 'approvalDate', path),
      approvalRef: needString(item, 'approvalRef', path),
      proposal: needString(item, 'proposal', path),
      proposalSection: needString(item, 'proposalSection', path),
      value: item['value'],
      unit: needString(item, 'unit', path),
      note: typeof item['note'] === 'string' ? item['note'] : '',
    };
  });

  const notProposedRaw = raw['notProposed'];
  const notProposed = Array.isArray(notProposedRaw)
    ? notProposedRaw.map((entry, index) => {
        const item = isRecord(entry) ? entry : (() => {
          throw new Error(`${path}:notProposed[${index}] 必须是对象`);
        })();
        // ★ R8:「不推」的项**必须留空** —— 填了任何值即报错(不是警告)。
        if (item['value'] !== undefined && item['value'] !== null) {
          throw new Error(`${path}:notProposed[${index}] 必须留空(不得填任何数值),收到 ${JSON.stringify(item['value'])}`);
        }
        return {
          id: needString(item, 'id', path),
          name: needString(item, 'name', path),
          reason: needString(item, 'reason', path),
          source: needString(item, 'source', path),
          proposalSection: needString(item, 'proposalSection', path),
          value: null,
        };
      })
    : [];

  const meta = isRecord(raw['_meta']) ? raw['_meta'] : {};
  return {
    meta: {
      approvalRef: typeof meta['approvalRef'] === 'string' ? meta['approvalRef'] : '',
      approvalDate: typeof meta['approvalDate'] === 'string' ? meta['approvalDate'] : '',
      proposal: typeof meta['proposal'] === 'string' ? meta['proposal'] : '',
    },
    values,
    notProposed,
  };
}

/** R8:来源标注是否**可机检**(逐条;返回不合格项)。 */
export function validateProvenance(file: ApprovedValuesFile): readonly string[] {
  const findings: string[] = [];
  const datePattern = /^\d{4}-\d{2}-\d{2}$/;
  for (const value of file.values) {
    const missing: string[] = [];
    if (value.tier !== '②' && value.tier !== '③') missing.push('tier');
    if (!datePattern.test(value.approvalDate)) missing.push('approvalDate');
    if (value.approvalRef === '') missing.push('approvalRef');
    if (value.proposal === '') missing.push('proposal');
    if (value.proposalSection === '') missing.push('proposalSection');
    if (missing.length > 0) {
      findings.push(`${value.id} 缺来源标注:${missing.join('/')}`);
    }
  }
  return findings;
}

/** 档位计数(与 L-51 的 8／14 对照)。 */
export function countByTier(values: readonly ApprovedValue[]): Readonly<Record<string, number>> {
  return values.reduce<Record<string, number>>((acc, value) => {
    acc[value.tier] = (acc[value.tier] ?? 0) + 1;
    return acc;
  }, {});
}

/** 按 id 取已批准值(取不到返回 `null`,不返回默认值)。 */
export function approvedValueById(file: ApprovedValuesFile, id: string): ApprovedValue | null {
  return file.values.find((value) => value.id === id) ?? null;
}
