/**
 * world.ts —— **世界系统**与**感知层**的形状(纯类型)
 *
 * 出处:`team/spec-stage4.md` §1(范围)、§2(三条可判定化)、§3(依赖与输入)、§4(双向无边)、§8(裁定补记)。
 *
 * ⚠️ **未转述的部分(不发明)**
 * - 锚点的「**七字段**＋三张表形状」:**名称未转述** ⇒ 本实现把锚点当**不透明值**,
 *   只使用其中**已载语义**的 `seed`(§3 第 2 条「种子 → 世界的映射」),其余原样回显;
 * - 世界状态的**字段级形状**未转述 ⇒ 只落**已载的四类**(时间/空间/天气/事件,§3 第 4 条);
 * - 感知层的「**六步**」细节未转述 ⇒ 只落附录 §8 相位 A 行所载的**三项产出**。
 *
 * 本文件是**纯类型**:没有 `const` / `function` / `class`,没有可求值语句。
 */
/** **锚点**:用户给定;**本实现只依赖 `seed`**,其余字段不透明回显。 */
export interface WorldAnchor {
    /** 种子(→ 世界的映射;§3 第 2 条)。 */
    readonly seed: string;
    /** 锚点的其余字段:**不透明**,原样回显(七字段的名称未转述 ⇒ 不解析)。 */
    readonly opaque: Readonly<Record<string, unknown>>;
}
/** 一个 tick 的产出。 */
export interface WorldTick {
    /** tick 序号(0 起)。 */
    readonly index: number;
    /** 该 tick 的时刻(Unix epoch 秒)。 */
    readonly atEpochSeconds: number;
    /** 该 tick 的天气取值。 */
    readonly weather: string;
    /** 该 tick 由种子独立抽出的随机事件(L322／L441)。 */
    readonly events: readonly string[];
}
/** 世界状态(四类:时间 / 空间 / 天气 / 事件)。 */
export interface WorldState {
    readonly time: {
        readonly epochSeconds: number;
    };
    readonly space: Readonly<Record<string, unknown>>;
    readonly weather: {
        readonly current: string;
        readonly history: readonly string[];
    };
    readonly events: readonly string[];
}
/** 一次世界推进的**留档**(逐字节可比较)。 */
export interface WorldRunRecord {
    readonly recordVersion: number;
    /** 锚点原文的 SHA-256(便于对齐输入)。 */
    readonly anchorSha256: string;
    readonly seed: string;
    /** **tick 时长(秒)** —— `tick = 1 小时` 是**已载产品契约**(spec §8.1),**非测试输入**。 */
    readonly tickSeconds: number;
    /** **观测窗口长度(tick 数)** —— **测试输入 · 非产品数值**(spec §8.1)。 */
    readonly windowTicks: number;
    /** 窗口声明(产出里写明所用窗口)。 */
    readonly windowDeclaration: string;
    /** 逐 tick 序列。 */
    readonly ticks: readonly WorldTick[];
    /** 窗口内天气取值集合(排序去重;判定「天气真的在变」用)。 */
    readonly weatherValueSet: readonly string[];
    /** **模型调用计数**(spec §2.1:必须出现在产出里;不可见即不通过)。 */
    readonly modelCallCount: number;
    /**
     * **零 token 的静态判定范围**(Lead 裁定 1:防后人按字面读)。
     * ＝**阶段 4 相关代码(world＋perception)**;字面全 `app/src` 会把阶段 1 既有的
     * `ports/llm` 引用误判为新增违规,并与「阶段 0–3 不得回退」冲突。
     */
    readonly zeroTokenScope: string;
    /**
     * **桩 · 形状未转述**(Lead 裁定 3):三处形状本轮**接受桩**,必须显式标注,并登记
     * 「**阶段 4 收尾前必补转述**」—— 否则核心形状会变成我们发明的。
     */
    readonly shapeStatus: {
        readonly worldStateFields: string;
        readonly perceptionSixSteps: string;
        readonly anchorSevenFields: string;
        readonly registeredAs: string;
    };
    /** 输入性质声明(测试输入标注)。 */
    readonly provenance: {
        readonly anchorKind: string;
        readonly windowKind: string;
        readonly notProductData: string;
    };
}
/** **感知层产出**(中性翻译者;附录 §8 相位 A 行所载的三项)。 */
export interface PerceptionObservation {
    /** 环境描述。 */
    readonly environment: string;
    /** 调制信号(感知层的调制;**不含情绪/感情判断**)。 */
    readonly modulation: Readonly<Record<string, unknown>>;
    /** 注意到的事件。 */
    readonly noticedEvents: readonly string[];
}
/** 依赖图快照(取证用;R-015)。 */
export interface ImportGraphSnapshot {
    readonly scannedRoot: string;
    readonly fileCount: number;
    readonly worldFiles: readonly string[];
    readonly perceptionFiles: readonly string[];
    readonly roleSideFiles: readonly string[];
    /** 世界 → 角色 的边(必须为 0)。 */
    readonly worldToRole: readonly string[];
    /** 角色 → 世界 的边(必须为 0)。 */
    readonly roleToWorld: readonly string[];
    /** 角色 → 模型端口/适配器 的边(**零 token** 的静态判据)。 */
    readonly roleToModel: readonly string[];
    readonly worldToModel: readonly string[];
}
