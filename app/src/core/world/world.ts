/**
 * core/world/world.ts —— **世界系统**(环境侧;纯代码、纯函数)
 *
 * 出处:`team/spec-stage4.md` §1(范围)、§2.2(天气真的在变)、§2.3(离线可精确重放)。
 *
 * ## 原为 tick、现为事件驱动（2026-10-15 所有者裁定）
 * 旧口径(本文件旧 L7／L11／L20／L64):**`tick = 1 小时`** 是已载产品契约 ⇒ `TICK_SECONDS = 3600`,
 * 时间从初始时刻起**按 tick 累加**,「观测窗口＝N 个 tick」。
 * 裁定后:**tick 的概念删掉**(`app/reports/rebuild-blueprint.md` §5 第 2 条)——
 * - 窗口改由**事件到达的真实时刻序列**(`eventEpochSeconds`,由事件入口给)声明;
 * - 每次观察带**真实 `Δt`** = 本事件时刻 − 上次结算时刻,走 `lastAppliedAnchor`(只增);
 * - **无事件时不计算**:本文件没有任何自走路径,窗口为空即拒绝(R9),
 *   没有「到点自己跑一格」这回事。
 *
 * ## ★ 2026-10-16 所有者裁定（「**所有时间严格与现实同步**」）
 * 随机子流由**事件自己的真实时刻**派生（`createPrngForStep(seed, event.atEpochSeconds, 域)`），
 * **不再用一条连续流**——后者让天气由**事件到达次序**决定，而资产是「天气由**时间**决定，
 * 不由调用顺序决定」（`世界系统.md` L410／L415／L420）。段序号 k 即真实时刻，**无格子宽度**。
 *
 * ## 硬约束
 * - **世界不判断、不记录角色**(spec §1) ⇒ 本文件**不导入任何角色侧模块**
 *   (包括 `core/event/**`、`core/time.ts` —— 它们在 `app/selfcheck/lib/import-graph.mjs` 里属角色侧),
 *   也**不读取情绪/感情/记忆**(静态可查:见 `app/selfcheck/import-graph.mjs`);
 * - **零真实时钟**:本文件**不读** `Date.now`，也**不自己算 `Δt`** ——
 *   时刻与 `Δt` 都由**事件入口**算好后**传进来**(纯函数:同输入 ⇒ 同产出)。
 */

import { createPrngForStep } from './prng.js';
import { assertWeatherVocabulary, selectWeather } from './weather.js';
import type { WeatherWeight } from './weather.js';
import type { WorldAnchor, WorldEventInput, WorldObservation, WorldRunRecord } from '../../types/world.js';

/** **桩标注**(Lead 裁定 3):凡形状未转述处一律带这枚标签。 */
export const SHAPE_STUB = '桩 · 形状未转述';

/** 桩的登记名(Lead 裁定 3)。 */
export const SHAPE_STUB_REGISTERED_AS = '阶段 4 收尾前必补转述(Lead 裁定 3:用桩落地会让核心形状变成我们发明的)';

/** **零 token 的静态判定范围**(Lead 裁定 1;防后人按字面读)。 */
export const ZERO_TOKEN_SCOPE =
  '零 token 静态范围＝阶段 4 相关代码(app/src/core/world/** ＋ app/src/core/perception/**);' +
  '不含全 app/src 字面全集(那会把阶段 1 既有的 ports/llm 引用误判为新增违规,并与「阶段 0–3 不得回退」冲突)';

/** 一次世界推进的输入(事件驱动;**权重同样属预设库 ⇒ 由调用方给**)。 */
export interface WorldRunInputs {
  readonly anchor: WorldAnchor;
  /**
   * **事件序列**(每个事件带自己的真实时刻与 `Δt`；**测试输入 · 非产品数值**)。
   *
   * 原为 `windowTicks`(窗口长度＝多少个 tick)——**该口径已删**(2026-10-15 所有者裁定);
   * `Δt` 由**事件入口**的锚点链算好(`core/event/anchor.ts` 的 `advanceEventChain`),
   * 世界侧**只校验、不重算**(不制造第二个换算入口)。
   */
  readonly events: readonly WorldEventInput[];
  /** 天气权重(**预设库内容 ⇒ 挂起**;此处由夹具传入)。 */
  readonly weatherWeights: readonly WeatherWeight[];
  /** 事件权重(同上)。 */
  readonly eventWeights: readonly WeatherWeight[];
  /** 锚点原文的 SHA-256(便于对齐输入)。 */
  readonly anchorSha256: string;
  /** 模型调用计数(由调用方探针给出;spec §2.1 要求它**出现在产出里**)。 */
  readonly modelCallCount: number;
}

/** 窗口声明(产出里写明所用窗口;事件驱动口径)。 */
export function windowDeclaration(eventCount: number, elapsedWindowSeconds: number): string {
  return (
    `事件驱动(2026-10-15 所有者裁定:tick 已删);事件条数 = ${String(eventCount)}` +
    `(**测试输入 · 非产品数值**);窗口总 Δt = ${String(elapsedWindowSeconds)} 秒(末个事件时刻 − 初始锚点时刻)`
  );
}

/** 校验事件序列:非空(R9)、时刻只增、`Δt` 非负(倒流即拒绝,不自行补数)。 */
function assertEvents(events: readonly WorldEventInput[]): void {
  if (events.length === 0) {
    throw new Error('事件序列不得为空(R9:窗口由事件入口/夹具指定,不得为空)');
  }
  let previous = -Infinity;
  for (const [index, event] of events.entries()) {
    if (!Number.isFinite(event.atEpochSeconds)) throw new Error(`事件时刻[${String(index)}]必须是有限数`);
    if (!Number.isFinite(event.elapsedSeconds) || event.elapsedSeconds < 0) {
      throw new Error(`事件[${String(index)}]的 Δt 必须是非负有限数(收到 ${String(event.elapsedSeconds)})`);
    }
    if (event.atEpochSeconds < previous) {
      throw new Error(`事件时刻必须只增:事件[${String(index)}]=${String(event.atEpochSeconds)} 早于上次 ${String(previous)}(不自行倒扣)`);
    }
    previous = event.atEpochSeconds;
  }
}

/** **推进到一个事件**:产出该事件时刻的一格观察(时刻与 `Δt` 都是入口给的,本层不重算)。 */
function advanceToEvent(index: number, event: WorldEventInput, inputs: WorldRunInputs): WorldObservation {
  // 「集合不许增删」(`世界标签库.md` L13)**挂在调用链上**:天气侧先跑类别守卫,再抽;
  // 事件表**不受**该守卫约束(它不是天气)。
  assertWeatherVocabulary(inputs.weatherWeights);
  // ★ 2026-10-16 所有者裁定「所有时间严格与现实同步」:原写法用**一条连续 PRNG 流**
  //   (`createPrng(anchor.seed)`),第 k 个输出取决于**前 k 次调用** ⇒ 天气由**事件到达次序**
  //   决定(`design-diff-world.md` #9 的偏差),而资产是「天气由 **时间** 决定,不由调用顺序决定」。
  //   ⇒ 改为**按段派生子流**:段序号 k ＝ **事件自己的真实时刻**(入口给,不在此处造)——
  //     零自走节拍、零「每小时一格」的格子宽度(格子即被删的 tick 口径),同一个时刻恒得同一结果。
  const step = event.atEpochSeconds;
  const weather = selectWeather(createPrngForStep(inputs.anchor.seed, step, 'wx').nextFloat(), inputs.weatherWeights);
  const picked = selectWeather(createPrngForStep(inputs.anchor.seed, step, 'ev').nextFloat(), inputs.eventWeights);
  return {
    index,
    atEpochSeconds: event.atEpochSeconds,
    elapsedSeconds: event.elapsedSeconds,
    weather,
    events: [picked],
  };
}

/** **结算一段事件窗口**:纯函数(同输入 ⇒ 逐字节同产出)。 */
export function runWorld(inputs: WorldRunInputs): WorldRunRecord {
  assertEvents(inputs.events);
  const observations: WorldObservation[] = [];
  for (const [index, event] of inputs.events.entries()) {
    observations.push(advanceToEvent(index, event, inputs));
  }
  const weatherValueSet = [...new Set(observations.map((item) => item.weather))].sort();
  const last = observations[observations.length - 1];
  const firstAt = observations[0].atEpochSeconds - observations[0].elapsedSeconds;
  const elapsedWindowSeconds = last.atEpochSeconds - firstAt;
  return {
    recordVersion: 1,
    anchorSha256: inputs.anchorSha256,
    seed: inputs.anchor.seed,
    elapsedWindowSeconds,
    eventCount: inputs.events.length,
    windowDeclaration: windowDeclaration(inputs.events.length, elapsedWindowSeconds),
    observations,
    weatherValueSet,
    modelCallCount: inputs.modelCallCount,
    zeroTokenScope: ZERO_TOKEN_SCOPE,
    shapeStatus: {
      worldStateFields: SHAPE_STUB,
      perceptionSixSteps: SHAPE_STUB,
      anchorSevenFields: SHAPE_STUB,
      registeredAs: SHAPE_STUB_REGISTERED_AS,
    },
    provenance: {
      anchorKind: '团队构造物 · 测试输入(最小默认锚点;**不是产品数据**,不得当真实世界数据)',
      windowKind: '测试输入 · 非产品数值(事件时刻未载 ⇒ 走夹具/事件入口)',
      notProductData: '本产出的输入均为测试输入;世界预设库数值已挂起(触发=接入真实锚点)',
    },
  };
}
