/**
 * core/numeric/dynamics.ts —— **惯性 β 的规律**(附录 §3)＋**冲击 θ/C 的形状**(附录 §4)
 *
 * 出处:`team/spec-stage3-appendix.md` §3(源 `派生量与动力学` §7.1–7.3 L566–633)、
 * §4(源 §八 L634–702;`参数清单` #92 L301)。
 *
 * ## 附录 §3 的必须满足项(本文件逐条落位)
 * ① **惯性不是第三个参数,是一条规律**:推动永远比看起来小;
 * ② 它**同时出现在两个通道**:连续＝乘 `g(d)`(位移越大推动越弱)、离散＝封顶 `C`;
 * ③ `g(d)` **全层通用**(情绪层与感情层都用);④ **软／硬分工**:`g(d)`＝软,钳制＝硬;
 * ⑤ **分层的是参数 β,不是机制**。
 *
 * ## 附录 §4 的必须满足项
 * ① 封顶 `C`:离散通道上「再大的事,单次冲击最多 **3 档**」;
 * ② **阈值随状态下移**(焦虑升高则下移);③ **`θ_min` 必须存在**;④ 具体值属定值(已批准)。
 *
 * ## ★ `g(d)` 的形状**已载**(回查更正):`g(d) = 1 / (1 + β·d)`
 * 出处:`派生量与动力学` **L390 ／ L608**(经档案官回查)。⇒ **直连实现**;
 * **未载的只是 `β` 的取值**,而 β 已在值提案 ③ 档批准(`β_emo = 0.5` / `β_aff = 0.2`)。
 *
 * ⚠️ 本文件里凡判「未载」者一律标**「待回查确认」**(不是定论)——
 *    依据:Lead 口径,**「文档未载」的判断先标待回查,由档案官回查通过后才成立**。
 */
import { undetermined, undeterminedBecause, undeterminedWithReason } from './undetermined.js';
/** 单次冲击的**档数上限**(附录 §4 第 1 条:最多 3 档)。 */
export const IMPACT_MAX_STEPS = 3;
/**
 * **惯性软约束** `g(d) = 1 / (1 + β·d)`(**形状已载**:`派生量与动力学` L390／L608)。
 * 位移越大 ⇒ `g` 越小 ⇒ **推动越弱**(软约束;硬的那一半是钳制)。
 */
export function softConstraint(displacement, beta) {
    return 1 / (1 + beta * displacement);
}
/**
 * 惯性推动量:连续通道 `推动 = 原始推动 × k × g(d)`,其中 `g(d) = 1/(1+β·d)`。
 * - `β` 未提供 ⇒ **未定**(β 的**取值**来自已批准数值,由调用方传入);
 * - `gain`(k)未提供 ⇒ 未定。
 */
export function inertiaPush(rawPush, displacement, beta, gain) {
    if (typeof beta !== 'number' || !Number.isFinite(beta)) {
        return undetermined('inertia.beta_emo');
    }
    if (typeof gain !== 'number' || !Number.isFinite(gain)) {
        return undetermined('inertia.push_gain_k');
    }
    return { status: 'resolved', value: rawPush * gain * softConstraint(displacement, beta) };
}
/**
 * 感情连续通道的一步:`s·k·g(d) − d·r`(附录 §1 第 5 步的连续式;g 已载)。
 * `s`＝推动源(`rawPush`)、`d`＝位移、`r`＝衰减/回归速率、`β`＝分层参数、`k`＝增益。
 */
export function affectionContinuousStep(inputs) {
    const push = inertiaPush(inputs.s, inputs.d, inputs.beta, inputs.gain);
    if (push.status === 'undetermined') {
        return undeterminedWithReason(push.reason);
    }
    if (typeof inputs.rate !== 'number' || !Number.isFinite(inputs.rate)) {
        return undetermined('aff.drift_coefficient');
    }
    return { status: 'resolved', value: push.value - inputs.d * inputs.rate };
}
/**
 * 离散通道的**档数**封顶:**单次冲击最多 3 档**(附录 §4 第 1 条)。
 * ⚠️ **与 `C` 不是同一单位**:`C` 是**归一化幅度上限**(见 `capImpactMagnitude`)——
 *    上一版把两者混在一个 `min` 里是**单位错误**,已改正。
 */
export function capImpactSteps(steps) {
    if (!Number.isFinite(steps) || steps < 0) {
        return undeterminedBecause(`冲击档数非法:${String(steps)}`);
    }
    return { status: 'resolved', value: Math.min(steps, IMPACT_MAX_STEPS) };
}
/** 离散通道的**幅度**封顶:`min(值, C)`(`C` 已批准＝1.00 归一化上限)。 */
export function capImpactMagnitude(value, capC) {
    if (typeof capC !== 'number' || !Number.isFinite(capC)) {
        return undetermined('impact.cap_c');
    }
    if (!Number.isFinite(value)) {
        return undeterminedBecause(`冲击幅度非法:${String(value)}`);
    }
    return { status: 'resolved', value: Math.min(value, capC) };
}
/**
 * 阈值随状态**下移**:返回值必须落在 `[θ_min, θ_base]` 内,且**对焦虑非增**。
 * 下移的具体形状未载 ⇒ 由调用方注入 `shift`(焦虑 → 下移量),本函数只**守边界**。
 */
export function thresholdUnderAnxiety(thetaBase, thetaMin, anxiety, shift) {
    if (typeof thetaBase !== 'number' || typeof thetaMin !== 'number') {
        return undetermined('impact.theta');
    }
    if (shift === null || shift === undefined) {
        return undeterminedBecause('阈值下移的**形状**未载(文档只给「焦虑升高则下移」与「必须有下限」)⇒ 由调用方注入');
    }
    const attacked = thetaBase - shift(anxiety);
    const clamped = Math.min(Math.max(attacked, thetaMin), thetaBase);
    return { status: 'resolved', value: clamped };
}
/** 冲击是否成立:强度 ≥ 当前阈值。 */
export function isImpact(intensity, threshold) {
    return intensity >= threshold;
}
