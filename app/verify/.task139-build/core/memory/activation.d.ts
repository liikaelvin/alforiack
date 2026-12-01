/**
 * core/memory/activation.ts —— **激活值**(遗忘曲线 ＋ 使用增益)
 *
 * 出处:`team/spec-stage5.md` §2.1:激活值**随使用频率与近期性上升**(`记忆系统` L258);
 * **衰减依艾宾浩斯遗忘曲线**(L303);**超过阈值才会被检索**(L274)。
 *
 * ⚠️ **曲线参数(半衰期)与使用增益文档未载 ⇒ 由调用方传入**(测试输入);本文件**无默认值**。
 */
import type { MemoryConfig, MemoryEntry } from '../../types/memory.js';
/** 单条记忆在**给定时刻**的激活值:初值按半衰期衰减,再叠加使用增益。 */
export declare function activationAt(entry: Pick<MemoryEntry, 'createdAtEpochSeconds' | 'lastUsedAtEpochSeconds' | 'useCount' | 'activation'>, atEpochSeconds: number, config: Pick<MemoryConfig, 'halfLifeHours' | 'usageBoost'>): number;
/** 一次「使用」之后的新激活值(近期性刷新 ＋ 使用计数 +1)。 */
export declare function activationAfterUse(before: number, usageBoost: number): number;
