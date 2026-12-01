/**
 * core/memory/library.ts —— **记忆库**(写入 / 检索)
 *
 * 出处:`team/spec-stage5.md` §2.1(写入 → 推进 Δt → 同一次检索中出现在结果里)、§4(边界:日记不得成为记忆的写入边)。
 *
 * 纯函数式:库是**不可变数组**,每次写入返回新库;检索**不修改**库(「使用」由调用方显式调用 `markUsed`)。
 */
import { activationAt } from './activation.js';
/** 阈值的性质声明(必须随产出报出)。 */
export const THRESHOLD_KIND = '测试输入 · 非产品数值(文档只载「超阈值才被检索」的机制,未载阈值数值)';
/** 写入一条记忆(初始激活值取**统一初始激活值** —— 形状已载)。 */
export function writeMemory(library, inputs, config) {
    const entry = {
        id: inputs.id,
        text: inputs.text,
        createdAtEpochSeconds: inputs.atEpochSeconds,
        lastUsedAtEpochSeconds: inputs.atEpochSeconds,
        useCount: 0,
        activation: config.initialActivation,
    };
    return [...library, entry];
}
/** 记忆库条目数(边界判据用)。 */
export function memoryCount(library) {
    return library.length;
}
/**
 * **检索**:只召回**激活值 > 阈值**的条目(机制已载);
 * 排序按**激活值降序 → id 升序**(确定性,不依赖插入顺序之外的东西)。
 */
export function retrieve(library, atEpochSeconds, config) {
    const scored = library.map((entry) => ({ id: entry.id, activation: activationAt(entry, atEpochSeconds, config) }));
    const recalled = scored
        .filter((item) => item.activation > config.retrievalThreshold)
        .sort((left, right) => (right.activation - left.activation) || left.id.localeCompare(right.id));
    return {
        atEpochSeconds,
        recalled,
        considered: library.length,
        threshold: config.retrievalThreshold,
        thresholdKind: THRESHOLD_KIND,
    };
}
/** 显式「使用」若干条(刷新近期性 ＋ 使用计数);**不影响条目数**(边界判据)。 */
export function markUsed(library, ids, atEpochSeconds, usageBoost) {
    return library.map((entry) => ids.includes(entry.id)
        ? {
            ...entry,
            lastUsedAtEpochSeconds: atEpochSeconds,
            useCount: entry.useCount + 1,
            activation: entry.activation + usageBoost,
        }
        : entry);
}
/** 取某条的激活值(观测用)。 */
export function activationOf(library, id, atEpochSeconds, config) {
    const entry = library.find((item) => item.id === id);
    if (entry === undefined) {
        throw new Error(`记忆库中没有 ${id}`);
    }
    return activationAt(entry, atEpochSeconds, config);
}
