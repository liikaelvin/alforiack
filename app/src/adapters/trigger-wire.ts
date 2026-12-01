/**
 * adapters/trigger-wire.ts —— **触发器的产品接线**（唯一时间源 ⇒ 带时间戳的请求 ⇒ main）〔B-29 ②〕
 *
 * ## 所有者确认的方案（逐字）
 * ```
 * 触发器  唯一时间源：读钟 ⇒ 判该发什么请求 ⇒ 发带时间戳的请求
 * ```
 * 本件是**接线**，不是实现：
 * - 读钟、判到期、去重全在 `core/trigger/trigger.ts`（`tick()` 里只有一处 `clock.now()`）；
 * - 请求 → 既有信号 → main 全在 `core/trigger/wire.ts:createTriggerRunner`（`at` 由触发器给）；
 * - 本件只做三件事：**建**（`createTrigger` ＋ `createTriggerRunner`）、**给状态格**（文件格，重启续得上）、
 *   把本次读到的那个时刻（`tick.at`）交回装配层——`app.open` 的 t2 与空闲判定用的**就是这一个数**
 *   （不再第二次读钟，于是 main 那条「`request.at` 给了就不读钟」的分支必然命中）。
 *
 * ## 接线位置（简报 ② 逐字）：`createWiredMain` 之后 ⇒ `createTriggerRunner`
 * 装配点（`adapters/ui-api-wired.ts:createSignalBridge`）在建好 main 之后立刻调本件；
 * 本件不 import 装配层、不 import main 的实现（只要一个 `TriggerSink` 结构口，`main.enqueue` 满足）。
 *
 * ## 谁敲这一拍（**不新增定时器**）
 * 没有定时器、没有自转循环：每次外部事件进桥（`/turn`、`/app/open`、`/app/close`、`/tick`）时敲一次
 * `tick()`，然后是既有的 `pump()`。于是「时间自己走」＝「有人在用」那一刻，与 #65「空闲的时候触发」同一条口径。
 *
 * ## 状态格
 * - 缺省落点 `app/runtime/signals/trigger-state.json`（与游标／seq 同一目录；**不是**缓存片区——
 *   `cache/*.json` 只许放 `schema:'cache-partition/v1'` 的片区，兄弟件会让 main 的过期清理当场抛）；
 * - 原子写（`.tmp`→`rename`）；坏 JSON ⇒ 抛（不静默从空状态起——那会让同一到期点重发）。
 */
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';

import type { ClockSource } from '../ports/clock.js';
import type { TriggerSink, WiredTriggerRow } from '../core/trigger/wire.js';
import { createTriggerRunner } from '../core/trigger/wire.js';
import { createTrigger } from '../core/trigger/trigger.js';
import { createRegistry } from '../core/trigger/support/registry.js';
import { readTriggerConfig } from '../core/trigger/support/config.js';
import { EMPTY_TRIGGER_STATE, TRIGGER_TASK_IDS, type TaskState, type TriggerState, type TriggerTaskId } from '../core/trigger/types.js';
import type { TriggerStateStore } from '../core/trigger/support/state.js';

/** 触发器状态格的产品落点（工作区根相对）。 */
export const TRIGGER_STATE_FILE = 'app/runtime/signals/trigger-state.json';

const isObj = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

/** 一格的形状校验（`lastAt` 数或 null、`seen` 字符串数组）；不合 ⇒ 抛（不补、不猜）。 */
function taskStateOf(id: TriggerTaskId, raw: unknown): TaskState {
  if (!isObj(raw)) throw new Error(`[trigger-wire] 状态格 ${id} 不是对象：${JSON.stringify(raw)}`);
  const lastAt = raw['lastAt'];
  if (!(lastAt === null || (typeof lastAt === 'number' && Number.isFinite(lastAt)))) {
    throw new Error(`[trigger-wire] 状态格 ${id}.lastAt 必须是有限数或 null：${JSON.stringify(lastAt)}`);
  }
  const seen = raw['seen'];
  if (!Array.isArray(seen) || seen.some((key) => typeof key !== 'string')) {
    throw new Error(`[trigger-wire] 状态格 ${id}.seen 必须是字符串数组：${JSON.stringify(seen)}`);
  }
  return { lastAt, seen: seen as readonly string[] };
}

/** 文件状态格：读一次／写一次，原子写（`.tmp`→`rename`）。文件不在 ⇒ `null`（＝还没存过）。 */
export function createFileStateStore(file: string = TRIGGER_STATE_FILE): TriggerStateStore {
  return {
    read: (): TriggerState | null => {
      if (!existsSync(file)) return null;
      const parsed: unknown = JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/u, ''));
      if (!isObj(parsed)) throw new Error(`[trigger-wire] 状态格文件不是对象：${file}`);
      const body = isObj(parsed['state']) ? parsed['state'] : parsed;
      const state = Object.fromEntries(TRIGGER_TASK_IDS.map((id) => [id, taskStateOf(id, body[id])])) as Record<TriggerTaskId, TaskState>;
      return state;
    },
    write: (state: TriggerState): void => {
      const dir = file.slice(0, Math.max(file.lastIndexOf('/'), file.lastIndexOf('\\')));
      if (dir !== '' && !existsSync(dir)) mkdirSync(dir, { recursive: true });
      const tmp = `${file}.tmp`;
      writeFileSync(tmp, `${JSON.stringify({ schema: 'trigger-state/1', state }, null, 2)}\n`, 'utf8');
      renameSync(tmp, file);
    },
  };
}

/** 本件的入参（钟——触发器唯一读它的地方；其余全是落点）。 */
export interface ProductTriggerConfig {
  /** 钟端口（触发器 `tick()` 里唯一读它一次；本件自己不读）。 */
  readonly clock: ClockSource;
  /** 状态格落点（缺省 {@link TRIGGER_STATE_FILE}）。 */
  readonly stateFile?: string;
  /** 数据件（缺省＝`app/data/trigger-config.json`，由 `readTriggerConfig()` 严格读）。 */
  readonly configFile?: string;
  readonly log?: (line: string) => void;
}

/** 一次闭环的读数（装配层拿 `at` 去喂 app.open 的 t2 与空闲判定）。 */
export interface TriggerFire {
  /** 本次读钟的结果（epoch 秒）——**这一拍唯一的时间**。 */
  readonly at: number;
  readonly rows: readonly WiredTriggerRow[];
  /** 本次被去重挡下的（同一到期点发过了；只留读数）。 */
  readonly deduped: readonly { readonly task: TriggerTaskId; readonly dedupeKey: string }[];
}

/** 产品触发器：`fire()` 一次＝读钟一次 ⇒ 到期请求 ⇒ 交 main。 */
export interface ProductTrigger {
  readonly fire: () => TriggerFire;
  /** 发出顺序（数据件 `order`；读数用）。 */
  readonly order: () => readonly TriggerTaskId[];
}

/**
 * **接线：`createTriggerRunner({trigger, registry, sink})`**（简报 ② 的原句）。
 * `sink` 就是建好之后的 `main`（`main.enqueue` 满足 `TriggerSink`）。
 */
export function createProductTrigger(sink: TriggerSink, config: ProductTriggerConfig): ProductTrigger {
  const prepared = readTriggerConfig(config.configFile);
  const registry = createRegistry(prepared);
  const trigger = createTrigger({
    clock: config.clock,
    config: prepared,
    store: createFileStateStore(config.stateFile ?? TRIGGER_STATE_FILE),
    registry,
  });
  // ★ 简报 ② 的接线点：createWiredMain 之后 ⇒ createTriggerRunner。
  const runner = createTriggerRunner({ trigger, registry, sink });
  return {
    order: () => trigger.order(),
    fire: () => {
      const result = runner.run();
      const log = config.log;
      if (log !== undefined) {
        const rows = result.rows.map((row) => `${row.task}→${row.carrier}@${String(row.at)}#${String(row.seq)}`).join('／');
        log(`[trigger] tick at=${String(result.tick.at)} 发出=${result.rows.length === 0 ? '（无）' : rows} 去重=${result.tick.deduped.length === 0 ? '（无）' : result.tick.deduped.map((row) => row.task).join('／')}`);
      }
      return { at: result.tick.at, rows: result.rows, deduped: result.tick.deduped };
    },
  };
}

/** 空状态的导出（自跑／判据要从「没发过」起时用它，不新造第二份）。 */
export { EMPTY_TRIGGER_STATE };
