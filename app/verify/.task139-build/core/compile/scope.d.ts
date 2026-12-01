/**
 * core/compile/scope.ts —— **计数口径**与**本轮未实现登记**
 *
 * 出处(可读 spec §3):
 * - **计数口径＝32**(全部不由别的东西算出的数值项);
 * - 「**29**」保留但**改写**为「其中由档案推演的那部分」;
 * - 即:**32 中含 3 个与角色无关的框架常数**。
 *   出处:`施工决策` §7.1/§15.1;`收束报告` §3.4;台账 T-006。
 *
 * ⇒ 这三个数必须**自洽**:`由档案推演(29) + 框架常数(3) = 口径(32)`。
 *   本文件把它们放在同一处,并给出自洽判定,避免口径散落到各文件里被改错。
 */
/** **口径 32**:全部不由别的东西算出的数值项。 */
export declare const PRODUCTION_COUNT = 32;
/** 「29」的**改写**口径:其中**由档案推演**的那部分(不是总数)。 */
export declare const DERIVED_FROM_ARCHIVE_COUNT = 29;
/** 口径 32 中与角色无关的**框架常数**个数。 */
export declare const FRAMEWORK_CONSTANT_COUNT = 3;
/** 三块文本产出(**不是**数值的第 33–35 项;spec §3 明写)。 */
export declare const TEXT_BLOCK_COUNT = 3;
/**
 * 初始化产出的**参数项数**(附录 §3:`INITIAL_PARAM_COUNT = 29`)。
 * 与 `DERIVED_FROM_ARCHIVE_COUNT` 同值,但**语义不同**:这条是「参数清单的行数」,
 * 那条是「口径 32 里由档案推演的部分」。
 */
export declare const INITIAL_PARAM_COUNT = 29;
/**
 * **有编号的项数(28)** —— 与 INITIAL_PARAM_COUNT(项数 29)**不是同一件事**。
 *
 * - **29** ＝ INIT_PARAMS 1–29 行(**项数**);
 * - **28** ＝ 其中的**有编号项**(参数清单 的 `#NN`);
 * - **ff_drift_band 属前者、不属后者**:初始化清单 §5.5.4 判决它是「**一条规则/映射**」,
 *   **不是一格待填的数** ⇒ **无编号、无数值格**(出处 参数清单 §6.2)。
 * ⇒ **凡把 29 当"有编号的旋钮数"用的地方,必须改用本常量或加注**。
 */
export declare const NUMBERED_PARAM_COUNT = 28;
/** **规则/映射项**(非数值格;不适用 	ier)。 */
export declare const RULE_PARAM_IDS: readonly string[];
/** 三块文本里**进状态**的条数(白名单 · 称呼词表);第 3 块进上下文(附录 §5)。 */
export declare const TEXT_BLOCK_TO_STATE = 2;
/** 三个与角色无关的框架常数(附录 §3:独立集 = 29 ＋ 这 3 个)。 */
export declare const FRAMEWORK_CONSTANTS: readonly string[];
/**
 * **G-010**:抽取器稳定性规约的**取样次数 N 与一致率阈值**文档未载(附录 §2 的 S-4)。
 * ⇒ 不判、不自定数值;AI 段的稳定性与本地程序的确定性是**两条不同判据**。
 */
export declare const EXTRACTOR_STABILITY_GAP = "G-010:\u53D6\u6837\u6B21\u6570 N \u4E0E\u4E00\u81F4\u7387\u9608\u503C\u6587\u6863\u672A\u8F7D";
/** 口径是否自洽(29 + 3 = 32)。 */
export declare function countsAreConsistent(): boolean;
/** 本轮**明确未实现**的事项与其原因(代码内显式登记,免得被当成已做)。 */
export interface UnimplementedEntry {
    /** 事项名下辖的检查/环节。 */
    readonly scope: string;
    /** 未实现的原因。 */
    readonly reason: string;
}
/**
 * **未实现/未执行**登记(逐条给原因)。
 * ⚠️ 这里**不是**「没做但可以补」,而是**没有可依据的规格就不能做**:
 *    任何一条都不允许用自编数值/自猜判定式补齐。
 * 注:阶段 2 第二轮(task-29)已按 `team/spec-stage2-appendix.md` 落地
 *    T3 / T4 / T6 / T7、档案区块校验、证据字段表与 29 项清单 —— 故它们**不在**下表。
 */
export declare const UNIMPLEMENTED_THIS_ROUND: readonly UnimplementedEntry[];
