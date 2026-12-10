/**
 * core/trigger/index.ts —— 触发器批的**唯一导出面**（装配点只从这里取）
 *
 * 三层照话分（简报 §一）：
 * 1. **触发器**（`./trigger.ts`）：唯一读墙钟、唯一产 `{task, at, payload}`；
 * 2. **支持库**（`./support/**`）：登记器／时钟注入／去重／显式顺序／数据件读口／状态格；
 * 3. **接线**（`./wire.ts`）：请求 → 既有信号 → `main.enqueue`（`at` 由触发器给，main 不读钟）。
 *
 * 不在此处再导出 main 的任何东西（接线只要一个结构口，装配点在 `core/main.ts` 那侧）。
 */
export {
  TRIGGER_TASK_IDS,
  EMPTY_TRIGGER_STATE,
  isTriggerTaskId,
  type TaskState,
  type TriggerRequest,
  type TriggerState,
  type TriggerTaskId,
  type TriggerTaskSpec,
  type TriggerTick,
} from './types.js';

export { createTrigger, TRIGGER_TASKS, type Trigger, type TriggerOptions } from './trigger.js';

export { systemClock, fixedClock } from './support/clock.js';
export {
  TRIGGER_CONFIG_FILE,
  TRIGGER_CONFIG_SCHEMA,
  parseTriggerConfig,
  readTriggerConfig,
  taskConfigOf,
  type TriggerConfig,
  type TriggerTaskConfig,
} from './support/config.js';
export { alreadyFired, dedupeKeyOf, remember } from './support/dedupe.js';
export { inDeclaredOrder, type OrderedRegistry } from './support/order.js';
export { TRIGGER_TASK_FACTORIES, createRegistry, type TriggerRegistry } from './support/registry.js';
export { createMemoryStateStore, type TriggerStateStore } from './support/state.js';

export { createTriggerRunner, wireRequests, type TriggerRunner, type TriggerSink, type WiredTriggerRow } from './wire.js';
