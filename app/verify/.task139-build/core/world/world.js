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
import { createPrng } from './prng.js';
import { selectWeather } from './weather.js';
/** **tick 时长(秒)**:1 小时 —— **已载契约**(spec §8.1),非测试输入、非发明。 */
export const TICK_SECONDS = 3600;
/** **桩标注**(Lead 裁定 3):凡形状未转述处一律带这枚标签。 */
export const SHAPE_STUB = '桩 · 形状未转述';
/** 桩的登记名(Lead 裁定 3)。 */
export const SHAPE_STUB_REGISTERED_AS = '阶段 4 收尾前必补转述(Lead 裁定 3:用桩落地会让核心形状变成我们发明的)';
/** **零 token 的静态判定范围**(Lead 裁定 1;防后人按字面读)。 */
export const ZERO_TOKEN_SCOPE = '零 token 静态范围＝阶段 4 相关代码(app/src/core/world/** ＋ app/src/core/perception/**);' +
    '不含全 app/src 字面全集(那会把阶段 1 既有的 ports/llm 引用误判为新增违规,并与「阶段 0–3 不得回退」冲突)';
/** 窗口声明(产出里写明所用窗口与 tick 时长)。 */
export function windowDeclaration(windowTicks) {
    return `tick = ${TICK_SECONDS} 秒(= 1 小时,已载契约);观测窗口 = ${windowTicks} 个 tick(**测试输入 · 非产品数值**)`;
}
/** 推进一个 tick。 */
function advance(index, rng, inputs) {
    const weather = selectWeather(rng.nextFloat(), inputs.weatherWeights);
    const event = selectWeather(rng.nextFloat(), inputs.eventWeights);
    return {
        index,
        atEpochSeconds: inputs.initialEpochSeconds + (index + 1) * TICK_SECONDS,
        weather,
        events: [event],
    };
}
/** **跑一段观测窗口**:纯函数(同输入 ⇒ 逐字节同产出)。 */
export function runWorld(inputs) {
    if (!(inputs.windowTicks > 0)) {
        throw new Error(`观测窗口必须为正,收到 ${inputs.windowTicks}(R9:窗口由夹具指定,不得为空)`);
    }
    const rng = createPrng(inputs.anchor.seed);
    const ticks = [];
    for (let index = 0; index < inputs.windowTicks; index += 1) {
        ticks.push(advance(index, rng, inputs));
    }
    const weatherValueSet = [...new Set(ticks.map((tick) => tick.weather))].sort();
    return {
        recordVersion: 1,
        anchorSha256: inputs.anchorSha256,
        seed: inputs.anchor.seed,
        tickSeconds: TICK_SECONDS,
        windowTicks: inputs.windowTicks,
        windowDeclaration: windowDeclaration(inputs.windowTicks),
        ticks,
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
            windowKind: '测试输入 · 非产品数值(窗口长度未载 ⇒ 走夹具)',
            notProductData: '本产出的输入均为测试输入;世界预设库数值已挂起(触发=接入真实锚点)',
        },
    };
}
