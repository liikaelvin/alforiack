/**
 * compile.ts —— **档案编译链**的产出形状(纯类型)
 *
 * 出处:`team/spec-stage2.md` §2(两次编译一致性:比较层级 / 浮点口径 / 输出顺序 / 差异呈现 /
 * 抽取段不稳定项)、§3(输入与输出:参数＝29 项数值 ＋ 三块文本;计数口径＝32)。
 *
 * 本文件是**纯类型**:没有 `const` / `function` / `class`,没有可求值语句。
 *
 * ⚠️ 阶段 2 第二轮(task-29)起,清单/字段表/区块清单已由
 * `team/spec-stage2-appendix.md` 给出 —— 相应形状见 `./evidence.js` 与 `./archive.js`。
 */
/** 检查编号:差异必须归属到 T1–T7(spec §2 D)。取不到归属时用 `unattributed`,**不自造**。 */
export type CheckId = 'T1' | 'T2' | 'T3' | 'T4' | 'T5' | 'T6' | 'T7' | 'unattributed';
/**
 * 差异处置(spec §2 D 的三个取值)。
 * ★ 映射**文档载有**(`档案编译规范` §5.5 失败矩阵,经附录 §6 转述):
 *   T1/T2/T6 ⇒ 硬拒;T3/T4/T5/T7 ⇒ 允许降级(挂起/带报告冻结)。
 *   ⇒ 由 `../core/compile/compare.js` 的 `dispositionFor()` 按**归属检查**给出,
 *     不再使用「统一硬拒」的临时口径(该口径源自已被撤销的 G-009)。
 */
export type Disposition = '作废' | '挂起' | '硬拒';
/** 产出项的类别:数值项 / 文本块项 / 证据集合项 / 参数项(数值未定时)。 */
export type ItemKind = 'number' | 'text' | 'evidence' | 'parameter';
/**
 * 产出项的取值。
 * `null` 用于「**文档未载 ⇒ 未定**」的参数项 —— **不是**「没有值就当 0」。
 */
export type ItemValue = number | string | readonly string[] | null;
/** 一个产出项。**项序即数组顺序**(spec §2 C:顺序必须稳定)。 */
export interface CompileItem {
    /** 稳定项名。 */
    readonly id: string;
    /** 类别。 */
    readonly kind: ItemKind;
    /** 取值。 */
    readonly value: ItemValue;
    /** 该项由哪条检查负责(spec §2 D 要求可归属);缺省即 `unattributed`。 */
    readonly check?: CheckId;
}
/** 一次编译的产出:项序列 ＋ 产出级指纹。 */
export interface CompileOutput {
    readonly items: readonly CompileItem[];
    /** 产出级指纹(算法不规定,只要求确定性与敏感 —— spec §3「指纹口径」)。 */
    readonly fingerprint: string;
}
/** 一条差异记录(spec §2 D:项名／两次取值／归属／处置)。 */
export interface DiffEntry {
    /** 项名。 */
    readonly itemId: string;
    /** 类别;两边都没有该形状时为 `missing`。 */
    readonly kind: ItemKind | 'missing';
    /** 第一次编译的取值(稳定文本形式;缺失为「(缺失)」)。 */
    readonly runA: string;
    /** 第二次编译的取值。 */
    readonly runB: string;
    /** 归属哪条检查。 */
    readonly check: CheckId;
    /** 处置。 */
    readonly disposition: Disposition;
}
/** 两次编译的比较结果(spec §2 A–D 的四个判据)。 */
export interface ComparisonResult {
    /** 总判据:完全一致(含顺序)。 */
    readonly identical: boolean;
    /** A:产出级指纹一致。 */
    readonly fingerprintEqual: boolean;
    /** A/B:数值级**逐位**一致(零容差)。 */
    readonly numericBitwiseEqual: boolean;
    /** C:输出顺序稳定。 */
    readonly orderStable: boolean;
    /** D:不一致时的逐项呈现。 */
    readonly diffs: readonly DiffEntry[];
}
/**
 * 抽取器一次的「参数／方向／强度」三元组(spec §2 末注)。
 * ⚠️ 三元组本身的取值来自**模型输出**,不是本链自造。
 */
export interface ExtractionTriple {
    /** 参数名。 */
    readonly parameter: string;
    /** 方向。 */
    readonly direction: string;
    /** 强度。 */
    readonly strength: string;
}
/** 抽取器的一次运行记录(留档形态;`runId` 用于凭据)。 */
export interface ExtractionRun {
    readonly runId: string;
    readonly triples: readonly ExtractionTriple[];
}
/**
 * 单个参数的稳定性判定。
 * ★ **只有三种取值**,红线见 `../core/compile/stability.js`:不稳定 ⇒ `conflict` 或 `abstain`,
 *   **不得取多数、不得挑选**。
 */
export type StabilityVerdict = 'stable' | 'conflict' | 'abstain';
/** 一个参数的稳定性结论 ＋ 它**实际观测到**的全部取值(排序去重,不隐藏少数派)。 */
export interface ParameterStability {
    readonly parameter: string;
    readonly verdict: StabilityVerdict;
    /** 观测到的不同「方向|强度」取值(排序去重)。冲突时全部列出。 */
    readonly observed: readonly string[];
}
