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
import type { ApprovedValue, ApprovedValuesFile } from '../types/approved.js';
/** 已批准数值的**预期条数**(L-51:② 档 8 ＋ ③ 档 14 = 22)。 */
export declare const EXPECTED_APPROVED_COUNT = 22;
/** 预期档位分布。 */
export declare const EXPECTED_TIER_COUNTS: Readonly<Record<string, number>>;
/** 读并**先断言条数**(R9)。 */
export declare function readApprovedValues(path: string, expectedCount?: number): ApprovedValuesFile;
/** R8:来源标注是否**可机检**(逐条;返回不合格项)。 */
export declare function validateProvenance(file: ApprovedValuesFile): readonly string[];
/** 档位计数(与 L-51 的 8／14 对照)。 */
export declare function countByTier(values: readonly ApprovedValue[]): Readonly<Record<string, number>>;
/** 按 id 取已批准值(取不到返回 `null`,不返回默认值)。 */
export declare function approvedValueById(file: ApprovedValuesFile, id: string): ApprovedValue | null;
