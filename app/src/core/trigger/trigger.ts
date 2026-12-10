/**
 * core/trigger/trigger.ts —— **触发器本体**：唯一读墙钟、唯一产带时间戳请求的地方
 *
 * ## 一件事
 * `tick()`：**读一次钟** → 按数据件的 `order` 逐类判到期 → 到期且这个到期点没发过 ⇒ 产一条
 * `{ task, at, payload, dedupeKey }`。`at` 就是那一次读钟的结果（本件之外没有第二份时间）。
 *
 * ## 为什么这样切
 * - **唯一时间源**：`clock.now()` 在本件只出现一次（`tick` 的第一行）；五类任务的 `request()` 结构上
 *   **拿不到 `at`**（只回 `payload`），所以「谁都能读钟」这条缝在类型上就封了。
 * - **main 不读钟**：请求出本件时已带 `at`；进 main 只需 `enqueue({id, trigger, at, payload})`，
 *   main 那一条「`request.at` 给了就不读钟」的分支因此必然命中（见 `wire.ts`）。
 * - **顺序显式**：发出顺序只认 `support/order.ts` + 数据件的 `order`，与本件里 spec 的书写先后无关。
 * - **去重**：`support/dedupe.ts` 按 `task@到期点` 查/记；同一到期点连拨两次钟只出一条。
 *
 * ## 不做什么
 * 不翻信号（`wire.ts`）、不调模型、不写盘、不判业务（该不该开口／整理内容全在下游）。
 * 一次 `tick()` 不排任何异步、不 await：它是同步纯算术（除了那一次读钟与一次状态读写）。
 */
import type { ClockSource } from '../../ports/clock.js';
import { readTriggerConfig, type TriggerConfig } from './support/config.js';
import { alreadyFired, remember } from './support/dedupe.js';
import { inDeclaredOrder } from './support/order.js';
import { createRegistry, type TriggerRegistry } from './support/registry.js';
import { createMemoryStateStore, type TriggerStateStore } from './support/state.js';
import {
  EMPTY_TRIGGER_STATE,
  TRIGGER_TASK_IDS,
  type TaskState,
  type TriggerRequest,
  type TriggerState,
  type TriggerTaskId,
  type TriggerTaskSpec,
  type TriggerTick,
} from './types.js';

export interface TriggerOptions {
  /** 钟端口：**本件唯一读它的地方**（缺 ⇒ 抛，不自己造一只真钟）。 */
  readonly clock: ClockSource;
  /** 数据件（已读好的）；不给 ⇒ 读 `app/data/trigger-config.json`。 */
  readonly config?: TriggerConfig;
  /** 状态格；不给 ⇒ 内存格（进程内自持）。 */
  readonly store?: TriggerStateStore;
  /** 登记器；不给 ⇒ 按数据件现造（五类一处声明在 `support/registry.ts`）。 */
  readonly registry?: TriggerRegistry;
}

export interface Trigger {
  /** 本件认出的事件名——**发出顺序**（数据件 `order`）；报告与判据读这一格。 */
  readonly order: () => readonly TriggerTaskId[];
  /** 当前状态（读一次；判据用）。 */
  readonly state: () => TriggerState;
  /** 一次节拍：读一次钟，产 0..5 条带时间戳的请求。 */
  readonly tick: () => TriggerTick;
}

const stateOf = (state: TriggerState, id: TriggerTaskId): TaskState => state[id] ?? { lastAt: null, seen: [] };

/** 造一只触发器。数值全部来自数据件；本件不含任何阈值。 */
export function createTrigger(options: TriggerOptions): Trigger {
  if (options.clock === undefined) throw new Error('触发器必须给钟端口（clock）：时间戳只有触发器能写，但钟要靠装配注入');
  const config = options.config ?? readTriggerConfig();
  const registry = options.registry ?? createRegistry(config);
  const store = options.store ?? createMemoryStateStore(null);
  const ordered: readonly TriggerTaskSpec[] = inDeclaredOrder(registry, config.order);

  return {
    order: () => ordered.map((spec) => spec.id),
    state: () => store.read() ?? EMPTY_TRIGGER_STATE,
    tick: (): TriggerTick => {
      // ★ 唯一读钟处：一次 tick 只读一次，五类任务共用这个数。
      const at = options.clock.now().epochSeconds;
      const previous = store.read() ?? EMPTY_TRIGGER_STATE;
      const next: Record<TriggerTaskId, TaskState> = { ...EMPTY_TRIGGER_STATE };
      const requests: TriggerRequest[] = [];
      const deduped: { task: TriggerTaskId; dedupeKey: string }[] = [];
      for (const spec of ordered) {
        const before = stateOf(previous, spec.id);
        let after = before;
        if (spec.isDue(before, at)) {
          const key = spec.dedupeKey(before, at);
          if (alreadyFired(before, key)) {
            // 同一到期点发过了（连拨钟／状态丢失后的重放）⇒ 只记读数，不产请求；`lastAt` 照样前推。
            deduped.push({ task: spec.id, dedupeKey: key });
            after = { lastAt: at, seen: before.seen };
          } else {
            requests.push({ task: spec.id, at, payload: spec.request(before, at), dedupeKey: key });
            after = { lastAt: at, seen: remember(before, key, config.seenLimit) };
          }
        }
        next[spec.id] = after;
      }
      store.write(next);
      return { at, requests, deduped };
    },
  };
}

/** 五类任务 id（简报顺序；发出顺序取 {@link Trigger.order}）。 */
export const TRIGGER_TASKS: readonly TriggerTaskId[] = TRIGGER_TASK_IDS;
