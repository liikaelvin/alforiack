/**
 * numeric.ts —— **数值层**与**轮内相位**的形状(纯类型)
 *
 * 出处:`team/spec-stage3.md` §1–§4(判定式)、§3(逐条公式与常数,含「已载 / 未载」)。
 *
 * 本文件是**纯类型**:没有 `const` / `function` / `class`,没有可求值语句。
 */
/**
 * **未定值**的统一表示。
 * ★ spec-stage3 §3 的**定量阻塞项**一律走 `undetermined` 分支 ——
 *   **不填默认值、不写占位数值**;`reason` 逐项给出「文档未载」的原因。
 */
export type Resolved<T> = {
    readonly status: 'resolved';
    readonly value: T;
} | {
    readonly status: 'undetermined';
    readonly reason: string;
};
/** 一条**未定输入**的登记(名 / 原因 / 出处)。 */
export interface UndeterminedInputSpec {
    /** 稳定 id(代码里引用它,而不是引用数值)。 */
    readonly id: string;
    /** 人类可读的名字。 */
    readonly name: string;
    /** **为什么未定**(逐字与 spec 的口径一致)。 */
    readonly reason: string;
    /** 出处(spec-stage3 §3 的行号 / 原文档章节)。 */
    readonly source: string;
}
/**
 * 情绪衰减的两种**离散化**写法(哪一个对应文档的「八步迭代」**文档未载** ⇒ 两种都实现)。
 * - `multiplicative`:`d_{n+1} = d_n · (1 − r)`(线性/几何式);
 * - `exponential`:`d_{n+1} = d_n · e^(−r)`(指数式)。
 */
export type DiscretizationVariant = 'multiplicative' | 'exponential';
/** 轮内相位编号(A–G;语义未载的相位只做**桩**)。 */
export type PhaseId = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G';
/** 一个相位的声明:`reads` / `writes` 是**显式输入**的边界(不许读别人"当前值")。 */
export interface PhaseSpec {
    readonly id: PhaseId;
    /** 标签(**只写已载语义**;未载者写「语义未载 ⇒ 桩」)。 */
    readonly label: string;
    /** 本相位读取的状态键(必须来自初始输入或**更早**相位的写入)。 */
    readonly reads: readonly string[];
    /** 本相位写入的状态键。 */
    readonly writes: readonly string[];
}
/** 相位进入 / 离开的排序证据(spec §2.2:顺序记录可查)。 */
export interface PhaseTraceEntry {
    readonly phase: PhaseId;
    /** 顺序号(进入)。 */
    readonly enter: number;
    /** 顺序号(离开)。 */
    readonly leave: number;
    /** 本相位结果的**确定性摘要**(同输入重跑应逐位相同)。 */
    readonly result: string;
    /** 本相位内部的子步顺序(D 内为 情绪→感情→派生→表达)。 */
    readonly substeps: readonly string[];
}
/** 一次轮内相位运行的结果。 */
export interface PhaseRunResult {
    /** 相位执行顺序。 */
    readonly order: readonly PhaseId[];
    /** D 的内部顺序(恒为 情绪 → 感情 → 派生 → 表达)。 */
    readonly dInternalOrder: readonly string[];
    readonly trace: readonly PhaseTraceEntry[];
    /** 顺序违约 / 隐式依赖等发现项(空＝未发现)。 */
    readonly findings: readonly string[];
}
/** 熔断乙的结果(spec §2.3:桩注入失败/超时 ⇒ 落点行为可观测)。 */
export interface FuseBOutcome<T> {
    /** 是否触发熔断。 */
    readonly tripped: boolean;
    /** 落点取值:触发时＝**基线**。 */
    readonly value: T;
    /** 是否用了基线(落点行为)。 */
    readonly usedBaseline: boolean;
    /** 触发原因(端口侧失败只有一种表示:reject)。 */
    readonly reason: string;
    /** 可观测事件(供测试断言)。 */
    readonly event: string;
}
