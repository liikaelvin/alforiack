/**
 * cli/ui-shell-self.ts —— PC 端壳的**「她自己的东西」呈现配置**（自 `cli/ui-shell.ts` 按职责分出；纯函数，无副作用）
 *
 * 拆分口径（`fix-lines`，400 行红线）：`task-122` 那三件**只读**呈现（日记／长期记忆／关系阶段）的
 * **配置与文案**搬出来；壳只把**已经读到的留档**（`stage5-run-a.json`）与时刻传进来。
 * 返回对象与拆分前**逐键相同**。⚠️ 「关系阶段判不了」的理由**照原样**：`Q-011`／`G-012`（**本文件不新增结论**）。
 */

// 配置的形状＝适配层的既有契约（**本文件不新造形状**；改写前那两处 `as never` 原样保留）。
import type { SelfViewConfig } from '../adapters/ui-api.js';

/** `stage5-run-a.json` 里本件用到的两个键（其余键本件不读）。 */export interface Stage5Record {
  readonly diary?: readonly unknown[];
  readonly memoryConfig?: Record<string, unknown>;
}

/** 三件只读呈现的配置（**呈现面写入口＝0**；记忆库**无留档** ⇒ 条目为空、不自拟）。 */
export function buildSelfConfig(stage5: Stage5Record, nowEpochSeconds: number): SelfViewConfig {
  return {
    diaryLibrary: (stage5.diary ?? []) as never,
    memoryLibrary: [] as never,
    memorySourceNote: '本机**无记忆库留档**（`app/data/**` 里没有记忆库文件；`stage5-run-a.json` 只有计数/激活读数，不是库）⇒ 条目为空、**不自拟**',
    memoryConfig: (stage5.memoryConfig ?? { initialActivation: 1, retrievalThreshold: 0.5, activationDecayExponent: 1, usageBoost: 1 }) as never,
    activationAtEpochSeconds: nowEpochSeconds,
    relationStage: {
      status: 'undetermined' as const,
      current: null,
      reason: '关系阶段＝「当前分区」需要 stageAxes（轴取值）与 stageBoundaries（三轴边界）⇒ 前者属 **Q-011 未定**、后者属 **G-012 未载** ⇒ **判不了**',
      gap: 'Q-011 / G-012',
      landsOn: 'core/numeric/eight-steps.ts ratchetStage(L167)',
    },
    recentLimit: 5,
  };
}
