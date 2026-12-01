/**
 * core/world/world.ts —— **世界系统**(环境侧;纯代码、纯函数)
 *
 * 出处:`team/spec-stage4.md` §1(范围)、§2.2(天气真的在变)、§2.3(离线可精确重放)、§8.1(tick 时长)。
 *
 * ## 硬约束
 * - **`tick = 1 小时`** 是**已载产品契约**(spec §8.1) ⇒ `TICK_SECONDS = 3600`,**不是测试输入**;
 *   **观测窗口长度未载** ⇒ 由夹具传入并在产出中声明(spec §8.1);
 * - **世界不判断、不记录角色**(spec §1) ⇒ 本文件**不导入任何角色侧模块**,
 *   也**不读取情绪/感情/记忆**(静态可查:见 `app/selfcheck/import-graph.mjs`);
 * - **零真实时钟**:时间从锚点/夹具给定的初始时刻起,按 tick 累加(不读 `Date.now`)。
 */
import type { WeatherWeight } from './weather.js';
import type { WorldAnchor, WorldRunRecord } from '../../types/world.js';
/** **tick 时长(秒)**:1 小时 —— **已载契约**(spec §8.1),非测试输入、非发明。 */
export declare const TICK_SECONDS = 3600;
/** **桩标注**(Lead 裁定 3):凡形状未转述处一律带这枚标签。 */
export declare const SHAPE_STUB = "\u6869 \u00B7 \u5F62\u72B6\u672A\u8F6C\u8FF0";
/** 桩的登记名(Lead 裁定 3)。 */
export declare const SHAPE_STUB_REGISTERED_AS = "\u9636\u6BB5 4 \u6536\u5C3E\u524D\u5FC5\u8865\u8F6C\u8FF0(Lead \u88C1\u5B9A 3:\u7528\u6869\u843D\u5730\u4F1A\u8BA9\u6838\u5FC3\u5F62\u72B6\u53D8\u6210\u6211\u4EEC\u53D1\u660E\u7684)";
/** **零 token 的静态判定范围**(Lead 裁定 1;防后人按字面读)。 */
export declare const ZERO_TOKEN_SCOPE: string;
/** 事件类别(由种子逐 tick 独立抽取;**权重同样属预设库 ⇒ 由调用方给**)。 */
export interface WorldRunInputs {
    readonly anchor: WorldAnchor;
    /** **测试输入 · 非产品数值**:观测窗口长度(tick 数)。 */
    readonly windowTicks: number;
    /** 初始时刻(Unix epoch 秒;由锚点/夹具给,**不读真实时钟**)。 */
    readonly initialEpochSeconds: number;
    /** 天气权重(**预设库内容 ⇒ 挂起**;此处由夹具传入)。 */
    readonly weatherWeights: readonly WeatherWeight[];
    /** 事件权重(同上)。 */
    readonly eventWeights: readonly WeatherWeight[];
    /** 锚点原文的 SHA-256(便于对齐输入)。 */
    readonly anchorSha256: string;
    /** 模型调用计数(由调用方探针给出;spec §2.1 要求它**出现在产出里**)。 */
    readonly modelCallCount: number;
}
/** 窗口声明(产出里写明所用窗口与 tick 时长)。 */
export declare function windowDeclaration(windowTicks: number): string;
/** **跑一段观测窗口**:纯函数(同输入 ⇒ 逐字节同产出)。 */
export declare function runWorld(inputs: WorldRunInputs): WorldRunRecord;
