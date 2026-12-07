/**
 * adapters/blank-wire.ts —— **空白结算的装配侧**（`settleBlank` 的写口）〔B-29 ⑤〕
 *
 * 〔TASK-OFFLINE-GAP-ABSENCE〕空窗不再补演：两条通知齐了只记「当天没有对话内容，对方不在。」
 * - `core/modules/blank.ts` 是处理器（攒通知 → 调 `settleBlank` → 逐天交写口），**零 I/O**；
 * - 本件只做两件事：读 `lifecycle-params.json`（`daySeconds`／`blankGapCoarsenDays`），
 *   以及把「一天缺席」接到**既有写口** `absence-wire.appendAbsenceAction`（`kind:'action'`，同一份 `memory.json`）。
 *
 * 不新增写入口：缺席记录和「写了日记。」「去睡觉了。」走同一个 `appendAbsenceAction`（同一支 `writeMemoryEntries`）。
 * 写不进去 ⇒ 回 `written:false` ＋ 原因（区块读数里看得见；不静默当写成了）。
 */
import { loadLifecycleParams, LIFECYCLE_PARAMS_FILE } from '../core/hibernate.js';
import type { LifecycleParams } from '../core/hibernate.js';
import { createBlankModule, type AbsenceDayReceipt, type BlankModuleDeps } from '../core/modules/blank.js';
import type { AbsenceDay } from '../core/absence/gap.js';
import type { RegisteredModule } from '../core/main.js';
import { appendAbsenceAction } from './absence-wire.js';

/** 注入配置（全部可选；缺省＝产品落点）。 */
export interface BlankWiringConfig {
  /** 参数件路径（缺省＝`app/data/lifecycle-params.json`，由 `core/hibernate.loadLifecycleParams` 读）。 */
  readonly paramsFile?: string;
  /** 记忆库落点（缺省＝`adapters/absence-wire.ts:ABSENCE_MEMORY_FILE`）。 */
  readonly memoryFile?: string;
}

/**
 * **写一天缺席**：走既有动作留痕写口（`kind:'action'`、`text`＝「当天没有对话内容，对方不在。」）。
 * 幂等由写口负责（同一动作同一刻只一条）；本件只把回执翻成三格。
 */
export function recordAbsenceDay(day: AbsenceDay, memoryFile?: string): AbsenceDayReceipt {
  try {
    const receipt = appendAbsenceAction({ action: 'absence', at: day.at, origin: 'world', ...(memoryFile === undefined ? {} : { memoryFile }) });
    return { at: day.at, written: true, reason: `已落盘（${receipt.landed === 'added' ? '新增' : '同一刻已有一条，不重记'}）：${day.text}` };
  } catch (error) {
    return { at: day.at, written: false, reason: `没写成：${error instanceof Error ? error.message : String(error)}` };
  }
}

/** 产品装配：参数件 ＋ 写口（缺参数件 ⇒ `loadLifecycleParams` 真抛，不兜默认值）。 */
export function createProductBlankModule(config: BlankWiringConfig = {}): RegisteredModule {
  const params: LifecycleParams = loadLifecycleParams(config.paramsFile ?? LIFECYCLE_PARAMS_FILE);
  const deps: BlankModuleDeps = {
    params,
    recordDay: (day) => recordAbsenceDay(day, config.memoryFile),
  };
  return createBlankModule(deps);
}
