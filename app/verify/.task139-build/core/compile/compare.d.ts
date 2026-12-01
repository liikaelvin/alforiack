/**
 * core/compile/compare.ts —— **两次编译的一致性比较**(spec §2 的 A / B / C / D)
 *
 * 四条判据(全部来自可读 spec §2):
 * - **A 比较层级**:数值级**逐位**一致(29 项逐项相同)＋ 产出级**指纹**一致;
 * - **B 浮点口径**:`零容差` —— 本文件**没有任何 epsilon/近似比较**,只用 `Object.is`
 *   与「十进制表示」双重相等(G-007,我方裁定,L-25 冻结);
 * - **C 输出顺序**:**项序必须稳定**,顺序变化即使值相同也判不通过;
 * - **D 差异呈现**:不一致时逐项给出 项名 / 两次取值 / 归属 / 处置。
 */
import type { CheckId, ComparisonResult, CompileItem, CompileOutput, Disposition, ItemValue } from '../../types/compile.js';
/**
 * 产出级指纹:覆盖**全部产出项**(29 项数值 ＋ 三块文本 ＋ 证据集合 —— spec §3「指纹口径」)。
 * ★ 一次性算好、随产出一起留档,比较时**只比较指纹字符串**,不重算。
 */
export declare function fingerprintItems(items: readonly CompileItem[]): string;
/**
 * 差异处置:**按归属检查**映射(附录 §6 转述的 `档案编译规范` §5.5 失败矩阵)。
 * - **T1 / T2 / T6** ⇒ `硬拒`(拒绝编译);
 * - **T3 / T4 / T5 / T7** ⇒ `挂起`(允许降级 —— 单条作废 / 带报告冻结);
 * - `unattributed` ⇒ `挂起`,并在报告里作为**待裁**登记(不自造映射)。
 */
export declare function dispositionFor(check: CheckId): Disposition;
/** 取值的稳定文本形式(与指纹用的规范化口径一致,便于逐字核对)。 */
export declare function renderValue(value: ItemValue): string;
/** 两个取值是否**逐位**相同(零容差)。 */
export declare function sameValue(left: ItemValue, right: ItemValue): boolean;
/**
 * 比较两次编译的产出。
 * ★ 本函数**只比较,不修正、不挑选**:任何差异都原样进入 `diffs`。
 */
export declare function compareCompilations(runA: CompileOutput, runB: CompileOutput): ComparisonResult;
/** 把比较结果渲染成**逐项**可读文本(spec §2 D:不得只给「不一致」)。 */
export declare function renderComparison(result: ComparisonResult): string;
/** 归属缺省值的显式常量(供回报与测试引用,避免各处硬写字符串)。 */
export declare const UNATTRIBUTED: CheckId;
