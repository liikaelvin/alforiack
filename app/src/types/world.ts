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

/**
 * **一个事件给世界的输入**（事件驱动）。
 *
 * ⚠️ 为什么 `Δt` 是**输入**而不是世界自己算：世界侧**不许 import 角色侧/核心时间模块**
 * （`spec-stage4` §4「双向无边」；`app/selfcheck/lib/import-graph.mjs` 把 `core/event/**` 归为角色侧）
 * ⇒ `Δt` 由**事件入口**用唯一换算入口 `DeltaT.between` 算好，**原样传进来**。
 */
export interface WorldEventInput {
  /** 事件到达的真实时刻(Unix epoch 秒)。 */
  readonly atEpochSeconds: number;
  /** **与上次结算的差** `Δt`(秒;由事件入口的锚点链给出,世界只校验不重算)。 */
  readonly elapsedSeconds: number;
}

/**
 * **一次事件到达时的世界观察**。
 *
 * 原为 tick、现为事件驱动（2026-10-15 所有者裁定）:观察不再是「每小时一格」，
 * 而是**事件到达**时的一格，且带**真实 `Δt`**（与上次结算的差）。
 */
export interface WorldObservation {
  /** 事件序号（0 起；＝事件到达次序，不是自走计数）。 */
  readonly index: number;
  /** 该事件的时刻(Unix epoch 秒;由事件入口给)。 */
  readonly atEpochSeconds: number;
  /** **与上次结算的差** `Δt = 本事件时刻 − 上次结算时刻`(秒;事件驱动,非等距节拍)。 */
  readonly elapsedSeconds: number;
  /** 该事件的天气取值。 */
  readonly weather: string;
  /** 该事件由种子独立抽出的随机事件(L322／L441)。 */
  readonly events: readonly string[];
}

/** 世界状态(四类:时间 / 空间 / 天气 / 事件)。 */
export interface WorldState {
  readonly time: { readonly epochSeconds: number };
  readonly space: Readonly<Record<string, unknown>>;
  readonly weather: { readonly current: string; readonly history: readonly string[] };
  readonly events: readonly string[];
}

/** 一次世界推进的**留档**(逐字节可比较)。 */
export interface WorldRunRecord {
  readonly recordVersion: number;
  /** 锚点原文的 SHA-256(便于对齐输入)。 */
  readonly anchorSha256: string;
  readonly seed: string;
  /**
   * **事件窗口的总 `Δt`(秒)** —— 末个事件时刻 − 初始锚点时刻。
   *
   * 原为 `tickSeconds`(= 3600 的已载契约):**该契约已删**(2026-10-15 所有者裁定)⇒ 
   * 窗口由**事件时刻序列**声明,不再由「一格多少秒」声明。
   */
  readonly elapsedWindowSeconds: number;
  /** **事件条数** —— **测试输入 · 非产品数值**(spec §8.1;事件时刻由事件入口／夹具给)。 */
  readonly eventCount: number;
  /** 窗口声明(产出里写明所用窗口)。 */
  readonly windowDeclaration: string;
  /** 逐事件观察序列(事件驱动)。 */
  readonly observations: readonly WorldObservation[];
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
