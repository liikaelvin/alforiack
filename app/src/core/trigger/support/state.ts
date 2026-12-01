/**
 * core/trigger/support/state.ts —— **触发器的状态格**（上次触发时刻 ＋ 去重键表）
 *
 * 「状态（上次触发时刻等）由触发器自持」——不进 main、不写缓存片区、不借宿主的持久层：
 * 触发器只认一个 `TriggerStateStore` 端口，写什么、写哪儿是装配的决定（内存／文件／真持久层都行）。
 * 不给 ⇒ 用内存格（进程内自持；重启后从空状态起——那一格的代价见 `support/dedupe.ts` 文件头）。
 */
import type { TriggerState } from '../types.js';

/** 状态端口：一次 `tick()` 读一次、写一次；`read()` 回 `null` 表示「还没存过」（不是错误）。 */
export interface TriggerStateStore {
  read(): TriggerState | null;
  write(state: TriggerState): void;
}

/** 内存状态格（缺省实现；`initial` 可指一份起始状态，测试塞它就够了）。 */
export function createMemoryStateStore(initial: TriggerState | null = null): TriggerStateStore {
  let held: TriggerState | null = initial;
  return {
    read: () => held,
    write: (state: TriggerState): void => {
      held = state;
    },
  };
}
