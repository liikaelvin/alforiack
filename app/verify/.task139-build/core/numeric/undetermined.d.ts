/**
 * core/numeric/undetermined.ts —— **未定输入的登记与取值纪律**
 *
 * 出处:`team/spec-stage3.md` §3(逐条公式与常数,列明「已载 / 未载」)、§5(不发明数值)、§6(未定项)。
 *
 * ## 铁律
 * 1. 下表各项**一律不得自造、不得填默认值、不得写占位数值**;
 * 2. 任何依赖它们的计算,若调用方**没把值显式传进来**,必须返回 `undetermined`
 *    (带原因),**不许悄悄用 0 / 1 / 常量顶上去**;
 * 3. 取值只能**由调用方传入**(宿主 / 夹具 / 未来的定值文档),代码里**没有默认值**。
 */
import type { Resolved, UndeterminedInputSpec } from '../../types/numeric.js';
/**
 * **未定输入登记表**(spec-stage3 §3 的定量阻塞项,逐条给原因与出处)。
 * 顺序即 spec §3 的行序(便于逐条核对)。
 */
export declare const UNDETERMINED_INPUTS: readonly UndeterminedInputSpec[];
/** 未定输入的 id 全集(供机检与产出登记)。 */
export declare const UNDETERMINED_INPUT_IDS: readonly string[];
/**
 * **口径提醒(Lead 裁定,回查后确立)**:本表凡写「未载」者,一律是
 * **待回查确认**的判断 —— **未回查通过前不得当定论**。
 * (教训:`g(d)` 的形状当时被我写成「未载」,回查发现**其实载有** `1/(1+β·d)`。)
 */
export declare const UNDETERMINED_CONFIRMATION_NOTE = "\u672C\u8868\u7684\u300C\u672A\u8F7D\u300D\u5224\u65AD\u4E00\u5F8B\u4E3A**\u5F85\u56DE\u67E5\u786E\u8BA4**;\u53EA\u6709\u6863\u6848\u5B98\u56DE\u67E5\u901A\u8FC7\u540E\u624D\u6210\u7ACB\u3002";
/**
 * **挂起项 ＋ 触发条件**(Lead 裁定:三项全部**挂起**,**一个数都不许自定**)。
 * 「触发条件」＝什么情况下才需要/才允许补值。
 */
export declare const SUSPENDED_WITH_TRIGGERS: readonly {
    readonly gap: string;
    readonly id: string;
    readonly state: string;
    readonly trigger: string;
}[];
/**
 * **本阶段未实现**的数值层部分(逐条给原因)。
 * ⚠️ 两类原因要分开写清:
 * - **式子在其出处文档中已载,但未转述进可读 spec** ⇒ 执行者无法照实现(**不是**文档没有);
 * - **式子本身未载**。
 */
export declare const UNIMPLEMENTED_STAGE3: readonly {
    readonly scope: string;
    readonly reason: string;
}[];
/** 按 id 取登记项(取不到就报错 —— 防止代码里出现**未登记**的"未定"来源)。 */
export declare function undeterminedSpec(id: string): UndeterminedInputSpec;
/** 构造一个**已定**结果。 */
export declare function resolved<T>(value: T): Resolved<T>;
/** 构造一个**未定**结果(原因取自登记表)。 */
export declare function undetermined<T>(id: string): Resolved<T>;
/** 构造一个**未定**结果,原因**自定义**(用于形状/口径类未定,如 6×6 尺度)。 */
export declare function undeterminedBecause<T>(reason: string): Resolved<T>;
/** 把**已有的未定结果**的原因原样传递(用于把内层的未定向外传播)。 */
export declare function undeterminedWithReason<T>(reason: string): Resolved<T>;
/**
 * 取一个**必须由调用方显式传入**的数值。
 * ★ 没有传入(或不是有限数值)⇒ `undetermined`;代码里**没有默认值**。
 */
export declare function requireNumber(value: number | null | undefined, id: string): Resolved<number>;
/** 判断一个 `Resolved` 是否为未定。 */
export declare function isUndetermined<T>(value: Resolved<T>): value is {
    readonly status: 'undetermined';
    readonly reason: string;
};
