/**
 * core/memory/activation.ts —— **激活值**(遗忘曲线 ＋ 使用增益)
 *
 * 出处:`team/spec-stage5.md` §2.1:激活值**随使用频率与近期性上升**(`记忆系统` L258);
 * **衰减依艾宾浩斯遗忘曲线**(L303);**超过阈值才会被检索**(L274)。
 *
 * ⚠️ **曲线参数(半衰期)与使用增益文档未载 ⇒ 由调用方传入**(测试输入);本文件**无默认值**。
 */
/** 单条记忆在**给定时刻**的激活值:初值按半衰期衰减,再叠加使用增益。 */
export function activationAt(entry, atEpochSeconds, config) {
    if (!(config.halfLifeHours > 0)) {
        throw new Error(`半衰期必须为正,收到 ${config.halfLifeHours}(R9:遗忘曲线参数走夹具)`);
    }
    const base = entry.activation;
    const hoursSinceUse = Math.max(0, (atEpochSeconds - entry.lastUsedAtEpochSeconds) / 3600);
    const decayed = base * Math.pow(0.5, hoursSinceUse / config.halfLifeHours);
    return decayed + entry.useCount * config.usageBoost;
}
/** 一次「使用」之后的新激活值(近期性刷新 ＋ 使用计数 +1)。 */
export function activationAfterUse(before, usageBoost) {
    return before + usageBoost;
}
