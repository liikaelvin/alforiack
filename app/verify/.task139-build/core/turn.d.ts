/**
 * core/turn.ts —— **最小闭环编排**(核心侧)
 *
 * 一句话进来 → 注入 → 一次模型调用 → 一句话出去(`team/spec-stage1.md` §1)。
 *
 * 用到的端口:`Llm`(一次调用;异步;失败只有一种表示 = reject)与 `ClockSource`
 * (算截止时刻;core 定策略、适配器执行)—— 见 `team/spec-stage1.md` §3。
 * **不用**:定时端口(阶段 1 无按点任务)、存储端口(状态从文件读属宿主侧动作)。
 *
 * ★ 零真实定时器、零轮次计数:本文件的全部时间输入都来自 `ClockSource.now()` 与
 *   宿主给定的**绝对时刻**(`TurnInput.deadline`)。
 */
import { DeltaT } from './time.js';
import type { ClockSource } from '../ports/clock.js';
import type { Llm } from '../ports/llm.js';
import type { ArchiveInput, Injection, StateInput } from '../types/injection.js';
import type { LlmRequest } from '../types/llm.js';
import type { Timestamp } from '../types/time.js';
/** 一次闭环的输入(两份输入 + 一句话 + 约束 + 宿主给的截止时刻)。 */
export interface TurnInput {
    /** 档案(人设) —— 第一份输入。 */
    readonly archive: ArchiveInput;
    /** 状态 —— 第二份输入(只变这一块,即可让注入不同)。 */
    readonly state: StateInput;
    /** 进来说的那一句话。 */
    readonly sentence: string;
    /** 约束(如「只输出台词」)。spec §2:三次实验用**同一约束**。 */
    readonly constraint: string;
    /**
     * **截止时刻(绝对时刻,由宿主给定)。**
     *
     * 为什么不收「秒数」:超时秒数**文档未载** ⇒ **不发明默认值**
     * (`team/spec-stage1.md` §5 第 1 条);而核心侧的一贯口径是
     * 「策略以**数据形式(绝对时刻)**下传」(`team/spec-stage0.md` §5 模型端口行)。
     * ⇒ 宿主给绝对时刻,core 由**两个时刻相减**得出预算(时间契约 B2 的唯一路径)。
     */
    readonly deadline: Timestamp;
}
/** 闭环依赖的两个端口(由宿主注入;core 只认接口,不认实现)。 */
export interface TurnDeps {
    /** 模型端口(阶段 1 由桩实现)。 */
    readonly llm: Llm;
    /** 时钟端口(阶段 1 由固定时钟实现;不读真实时间)。 */
    readonly clock: ClockSource;
}
/** 一次闭环的结果(把注入、请求、回答都留在外面,便于判定 A/B/D 取证)。 */
export interface TurnResult {
    /** 起始时刻(来自时钟端口)。 */
    readonly startedAt: Timestamp;
    /** 截止时刻(宿主给定,原样下传给模型端口)。 */
    readonly deadline: Timestamp;
    /** 预算 = 截止时刻 − 起始时刻(**由两时刻相减得出**)。 */
    readonly budget: DeltaT;
    /** 送给模型的注入内容。 */
    readonly injection: Injection;
    /** 实际下传给模型端口的请求。 */
    readonly request: LlmRequest;
    /** 模型侧的回答(阶段 1 来自桩)。 */
    readonly response: string;
}
/** 跑一次完整闭环。 */
export declare function runTurn(deps: TurnDeps, input: TurnInput): Promise<TurnResult>;
