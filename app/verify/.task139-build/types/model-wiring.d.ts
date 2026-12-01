/**
 * model-wiring.ts —— **模型接线**的形状(阶段 6;纯类型)
 *
 * 出处:`team/spec-stage6.md` §1(范围)、§2(延迟与成本的可判定化)、§5(熔断乙真触发判据)、§8(C1–C6)。
 *
 * 本文件是**纯类型**:没有 `const` / `function` / `class`,没有可求值语句。
 */
/** **毫秒级墙钟来源**:由**适配层**注入(核心不读真实时钟、不含定时器)。 */
export interface MillisecondSource {
    nowMilliseconds(): number;
}
/** 一次接线的调用输入。 */
export interface WiringCallInput {
    readonly id: string;
    /** 注入内容 ＋ 用户消息 ＋ **绝对截止时刻**(策略以数据形式下传)。 */
    readonly request: {
        readonly system: string;
        readonly user: string;
        readonly deadlineEpochSeconds: number;
    };
}
/** **每次调用的读数**(§2:起止时刻与 token 计数逐次记)。 */
export interface CallRecord {
    readonly id: string;
    /** 端到端延迟(发起→拿到结果;毫秒)。 */
    readonly latencyMs: number;
    /** 输入 token 数;**取不到时为 `null`**(不得估算)。 */
    readonly inputTokens: number | null;
    readonly outputTokens: number | null;
    /** 端口侧是否失败(**只看端口失败表示**,不看生成文本内容)。 */
    readonly failed: boolean;
    /** 失败原因(端口侧给出的表示;成功为空串)。 */
    readonly failureReason: string;
    /** 是否因失败退到基线(熔断乙落点)。 */
    readonly usedBaseline: boolean;
}
/** **阈值集合**(文档未载 ⇒ 只能来自夹具或裁定;`null` ＝ 该套未落)。 */
export interface WiringThresholds {
    /**
     * **判定式包含哪几项**(Lead 裁定):
     * - `latency-only`:**本地那套** —— 只判延迟(本地**不产生成本**,这是**事实**,不是"阈值未载");
     * - `latency-and-cost`:**API 那套** —— 延迟 ＋ 成本。
     */
    readonly criteria: 'latency-only' | 'latency-and-cost';
    /** p95 延迟上限(毫秒)。 */
    readonly p95LatencyMsMax: number;
    /** 每次调用 token 上限;`latency-and-cost` 下未载时为 `null` ⇒ 该项只能判「无法判定」。 */
    readonly tokensPerCallMax: number | null;
    /** 性质声明(必须写明来源)。 */
    readonly kind: string;
}
/** 汇总读数 ＋ 判定(§8 C1/C2)。 */
export interface WiringReadings {
    readonly n: number;
    readonly calls: readonly CallRecord[];
    readonly failureCount: number;
    readonly baselineFallbacks: readonly string[];
    /** p50 / p95 延迟(毫秒;最近秩法,确定性)。 */
    readonly p50LatencyMs: number;
    readonly p95LatencyMs: number;
    readonly totalInputTokens: number;
    readonly totalOutputTokens: number;
    /** token 读数是否齐全(任一为 `null` ⇒ 不齐)。 */
    readonly tokenReadingsComplete: boolean;
    readonly verdict: {
        /** **`无法判定`** ＝ 未给阈值(§2:此时只能报读数,不得宣布"可接受")。 */
        readonly status: '通过' | '不通过' | '无法判定';
        readonly reasons: readonly string[];
        readonly thresholds: WiringThresholds | null;
    };
}
/** 两个模型来源的接线状态(§3／§4)。 */
export interface SourceWiringStatus {
    readonly source: 'local-llama-cpp' | 'remote-api';
    /** 是否可在本环境接线并执行。 */
    readonly executable: boolean;
    /** **已核实的事实读数**(不是阈值;须标出处)。 */
    readonly facts?: readonly string[];
    /** **待前置／待裁**的原因(逐条;不得用推断补齐)。 */
    readonly pending: readonly string[];
}
