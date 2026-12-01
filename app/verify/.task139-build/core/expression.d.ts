/**
 * core/expression.ts —— **表达六维的正式键名与顺序**(渲染侧的唯一来源)
 *
 * 出处:`变量定义` §3.1–§3.6;键名与顺序经 Lead 任务单 task-22 / L-19 转达。
 *
 * ## ★ 注入形态(L-19)
 * 只输出「**编号＋名称＝数值**」六行(**顺序即下表顺序**);
 * **不携带任何定性解释**,也**不出现「高/低」这类标签**。
 * ⇒ 渲染函数只做字符串拼接,没有任何判断数值含义的分支。
 *
 * ## ★ 形状对齐(task-22 要点 3)
 * 每维带一个 `kind`:`interval`(句长·两端)/ `scalar`(四个标量)/ `selector`(称呼·三选一)。
 * 渲染方式各不相同 —— 它们**不是同一种数**。
 */
import type { ExpressionProfile } from '../types/expression.js';
/** 维度的形状种类。 */
export type DimensionKind = 'interval' | 'scalar' | 'selector';
/** 一条维度的完整规格:编号、正式键名、形状、以及**它自己的渲染方式**。 */
export interface DimensionSpec {
    /** 注入里的编号(1–6)。 */
    readonly index: 1 | 2 | 3 | 4 | 5 | 6;
    /** **正式键名** —— 逐字进入注入。 */
    readonly name: string;
    /** 形状种类。 */
    readonly kind: DimensionKind;
    /** 按本维的形状渲染**数值部分**(不含编号与名称)。 */
    readonly render: (profile: ExpressionProfile) => string;
}
/**
 * **正式键名与顺序的唯一来源**(六个维度,顺序即数组顺序)。
 * 出处:`变量定义` §3.1–§3.6。改动这里即改动整个注入形态。
 */
export declare const EXPRESSION_DIMENSIONS: readonly DimensionSpec[];
/** 维度个数(校验用:必须是六维)。 */
export declare const EXPRESSION_DIMENSION_COUNT: number;
/** 状态断面第一行:块名(不是对数值含义的解释)。 */
export declare const EXPRESSION_BLOCK_LABEL = "\u8868\u8FBE\u516D\u7EF4:";
/**
 * 把表达六维渲染成注入里的状态断面。
 *
 * 输出形如:
 * ```
 * 表达六维:
 * 1 句长=[0.2, 0.4]
 * 2 动作密度=0.4
 * …
 * 6 称呼=1
 * ```
 */
export declare function renderExpression(profile: ExpressionProfile): string;
