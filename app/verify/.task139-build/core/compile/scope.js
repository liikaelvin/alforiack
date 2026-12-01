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
export const PRODUCTION_COUNT = 32;
/** 「29」的**改写**口径:其中**由档案推演**的那部分(不是总数)。 */
export const DERIVED_FROM_ARCHIVE_COUNT = 29;
/** 口径 32 中与角色无关的**框架常数**个数。 */
export const FRAMEWORK_CONSTANT_COUNT = 3;
/** 三块文本产出(**不是**数值的第 33–35 项;spec §3 明写)。 */
export const TEXT_BLOCK_COUNT = 3;
/**
 * 初始化产出的**参数项数**(附录 §3:`INITIAL_PARAM_COUNT = 29`)。
 * 与 `DERIVED_FROM_ARCHIVE_COUNT` 同值,但**语义不同**:这条是「参数清单的行数」,
 * 那条是「口径 32 里由档案推演的部分」。
 */
export const INITIAL_PARAM_COUNT = 29;
/**
 * **有编号的项数(28)** —— 与 INITIAL_PARAM_COUNT(项数 29)**不是同一件事**。
 *
 * - **29** ＝ INIT_PARAMS 1–29 行(**项数**);
 * - **28** ＝ 其中的**有编号项**(参数清单 的 `#NN`);
 * - **ff_drift_band 属前者、不属后者**:初始化清单 §5.5.4 判决它是「**一条规则/映射**」,
 *   **不是一格待填的数** ⇒ **无编号、无数值格**(出处 参数清单 §6.2)。
 * ⇒ **凡把 29 当"有编号的旋钮数"用的地方,必须改用本常量或加注**。
 */
export const NUMBERED_PARAM_COUNT = 28;
/** **规则/映射项**(非数值格;不适用 	ier)。 */
export const RULE_PARAM_IDS = ['aff_drift_band'];
/** 三块文本里**进状态**的条数(白名单 · 称呼词表);第 3 块进上下文(附录 §5)。 */
export const TEXT_BLOCK_TO_STATE = 2;
/** 三个与角色无关的框架常数(附录 §3:独立集 = 29 ＋ 这 3 个)。 */
export const FRAMEWORK_CONSTANTS = ['r', 'β_emo', 'β_aff'];
/**
 * **G-010**:抽取器稳定性规约的**取样次数 N 与一致率阈值**文档未载(附录 §2 的 S-4)。
 * ⇒ 不判、不自定数值;AI 段的稳定性与本地程序的确定性是**两条不同判据**。
 */
export const EXTRACTOR_STABILITY_GAP = 'G-010:取样次数 N 与一致率阈值文档未载';
/** 口径是否自洽(29 + 3 = 32)。 */
export function countsAreConsistent() {
    return DERIVED_FROM_ARCHIVE_COUNT + FRAMEWORK_CONSTANT_COUNT === PRODUCTION_COUNT;
}
/**
 * **未实现/未执行**登记(逐条给原因)。
 * ⚠️ 这里**不是**「没做但可以补」,而是**没有可依据的规格就不能做**:
 *    任何一条都不允许用自编数值/自猜判定式补齐。
 * 注:阶段 2 第二轮(task-29)已按 `team/spec-stage2-appendix.md` 落地
 *    T3 / T4 / T6 / T7、档案区块校验、证据字段表与 29 项清单 —— 故它们**不在**下表。
 */
export const UNIMPLEMENTED_THIS_ROUND = [
    {
        scope: 'T1(归属可分:原型集合 P)',
        reason: '缺口 G-008:原型预设值与距离函数文档未载 —— 本次未执行(裁定 L-27;task-29 范围 4)',
    },
    {
        scope: 'T2(偏移有界:距离函数 d 与 D_max)',
        reason: '缺口 G-008:原型预设值与距离函数文档未载 —— 本次未执行(裁定 L-27;task-29 范围 4)',
    },
    {
        scope: '29 项参数的**数值**',
        reason: '数值合成规则(方向/强度/置信 → 数值)文档未载 ⇒ `value` 恒为 null,**不自造数值**',
    },
    {
        scope: 'T4 的 c / d / e 三条',
        reason: 'c 的「高度重复」阈值、d 的比例下限、e 的可替换性判据均文档未载 ⇒ 只给指标,不判',
    },
    {
        scope: '抽取器稳定性 S-4(一致率)',
        reason: 'G-010:取样次数 N 与一致率阈值文档未载 ⇒ 不判。AI 段稳定性与本地程序确定性是两条判据',
    },
    {
        scope: '抽取器本身(调模型的那一段)与模型留档',
        reason: '本轮喂入的是**已记录的抽取结果**;样例留档非模型产出 ⇒ S-1/S-3 未定,不伪造模型版本',
    },
    {
        scope: '档案 §2.7 第②–⑦条',
        reason: '运行终止字样 / 口令式触发 / 会话事实 / 算好的基线 / 绕过开关 / 判据式文本:无词表或判据 ⇒ 不判(只判了第①条:自由文本无数字)',
    },
];
