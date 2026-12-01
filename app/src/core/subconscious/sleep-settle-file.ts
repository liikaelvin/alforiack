/**
 * core/subconscious/sleep-settle-file.ts —— H96·sd「长睡眠结算」的**落盘封装**
 *
 * ## 它补的是什么
 * `sleep-settle.ts:settleSleep` 是纯函数（不读盘／不写盘）。结算链（`core/modules/due-settlement.ts`）
 * 需要一个「读状态 → 结算 → 原子写回」的一步，且**不能**让模块层自己碰 `node:fs` 写口。
 * 本件就是那一步，**体例逐字照** `core/subconscious/erode-settle.ts:settleDayBoundaryFile`：
 * `readSubconsciousState` → `settleSleep` → `writeSubconsciousStateAtomic` → 回交 `{...result, stateFile}`。
 *
 * ## 纪律（与 `erode-settle.ts` 同一条）
 * - **不另写落盘**：唯一实现是 `state-file.ts:writeSubconsciousStateAtomic`（`.tmp` → `rename` → 回读）；
 *   它走注入的 `SubconsciousIo`（`installSubconsciousIo`），本件不 import `node:fs`。
 * - **不重写判据**：够不够长、段表、第三层两格，全在 `sleep-settle.ts` 里（缺注入即抛，本件不 catch）。
 * - **不做幂等**：「这一次唤醒结算过没有」是结算账本的事（`due-settlement.ts` 的 `sleepSettledWokeAt`）；
 *   本件只按调用方给的一次睡眠跑一遍（同一份输入两遍 ⇒ 判据各自幂等，见 `sleep-settle.ts`）。
 * - **不改 schema**：状态文件仍是 4 键（`state-file.ts:STATE_KEYS`）；本件不新增键、不写「已结算」标记。
 */

import { readSubconsciousState, writeSubconsciousStateAtomic } from './state-file.js';
import { settleSleep, type SleepSettleInject, type SleepSettleResult } from './sleep-settle.js';

/** 统一抛法（同仓风格：前缀标模块，不兜底）。 */
function fail(message: string): never {
  throw new Error(`[subconscious] ${message}`);
}

/** 落盘版结算的入参（`state` 由本件从 `stateFile` 读，不由调用方给）。 */
export interface SleepSettleFileRequest {
  /** 结算时刻（绝对秒；调用方给，本件不读钟）。 */
  readonly now: number;
  /** 本次睡眠已过秒数（`wokeAt − fallAsleepAt`；调用方算，本件不猜）。 */
  readonly asleepSeconds: number;
  /** 段表＋长睡眠判据＋第三层两格的注入体（缺／非法 ⇒ `sleep-settle.ts` 抛并点名）。 */
  readonly inject: SleepSettleInject;
}

/**
 * **落盘版长睡眠结算**：读状态（不在 ⇒ 空状态）→ `settleSleep` → 原子写回同一个文件。
 * 写失败 ⇒ 抛（`writeSubconsciousStateAtomic` 的唯一实现，失败时目标文件不动）。
 */
export function settleSleepFile(
  stateFile: string,
  request: SleepSettleFileRequest,
): SleepSettleResult & { readonly stateFile: string } {
  if (typeof stateFile !== 'string' || stateFile === '') {
    fail(`长睡眠结算.stateFile 须为非空串：${JSON.stringify(stateFile)}`);
  }
  if (typeof request !== 'object' || request === null) {
    fail(`长睡眠结算入参须为对象：${JSON.stringify(request)}`);
  }
  const current = readSubconsciousState(stateFile);
  const result = settleSleep({
    state: current,
    now: request.now,
    asleepSeconds: request.asleepSeconds,
    inject: request.inject,
  });
  writeSubconsciousStateAtomic(stateFile, result.state);
  return Object.freeze({ ...result, stateFile });
}
