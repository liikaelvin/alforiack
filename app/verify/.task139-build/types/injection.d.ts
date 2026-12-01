/**
 * injection.ts —— 注入 / 断面的**形状**(纯类型)
 *
 * 出处:`team/spec-stage1.md` §1(档案与状态是**两份输入**)、§2(已定的注入内容:
 * **注入表达六维有效、注入情绪无效**)。
 *
 * 本文件是**纯类型**:没有 `const` / `function` / `class`,没有可求值语句。
 */
import type { ExpressionProfile } from './expression.js';
/** **档案(人设)** —— 宿主从文件读入的第一份输入。 */
export interface ArchiveInput {
    /**
     * 人设文本。
     * 阶段 1 的最小字段集(spec §5 第 5 条:状态文件的字段集**不阻塞**;档案同理)。
     */
    readonly persona: string;
}
/**
 * **状态** —— 宿主从文件读入的第二份输入。
 *
 * ★ spec §1:同一人设、同一句话、同一约束,**只变状态注入那一块** ⇒ 所以本形状里
 * 只放「会进注入的那一块」与「明确不进注入的那一块」。
 */
export interface StateInput {
    /**
     * **表达六维**(按 spec §2 三次对照实验的结论:注入**有效**)。
     * ★ 形状由 `./expression.js` 给死:句长是**区间**、称呼是**三路选择器**、
     *   其余四个是**标量** —— 三者不是同一种数(task-22 要点 3)。
     * 正式键名与顺序在 `../core/expression.js` 的有序表里(注入时逐字生成)。
     */
    readonly expression: ExpressionProfile;
    /**
     * **情绪**(按同一结论:注入**无效**)。
     * ⇒ 它**不进注入**:若状态文件带了它,组装器必须把它记进 `excluded`,
     *   而**不得**拼进提示词(`team/spec-stage1.md` §2)。
     */
    readonly emotion?: Readonly<Record<string, number>>;
}
/** 注入的各断面**分开存**:判定 A 做逐字 diff 时可定位差异来自哪一段。 */
export interface InjectionSections {
    /** 档案(人设)断面。 */
    readonly archive: string;
    /** 状态断面 —— 唯一允许随状态变化的断面。 */
    readonly expression: string;
    /** 约束断面(如「只输出台词」)。 */
    readonly constraint: string;
}
/** **送给模型的注入内容**(spec §2 判定 A 的对象:可逐字 diff)。 */
export interface Injection {
    /** 各断面。 */
    readonly sections: InjectionSections;
    /** **未进入注入**的输入段(目前只有情绪),显式记录以便核对「注入情绪无效」这条口径。 */
    readonly excluded: readonly string[];
    /** 完整文本 = 各断面按**固定顺序**拼接(顺序不随输入变,保证「其余条件全同」)。 */
    readonly text: string;
}
