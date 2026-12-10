/**
 * core/trigger/support/config.ts —— **触发器的数据件读口**（阈值／顺序／承载信号全在这里，代码里没有第二份）
 *
 * ## 为什么所有数值都在数据件
 * 简报纪律：「到期判定与阈值全部进数据件（标团队构造·待确认）」。本件是唯一读口，
 * 五类任务的间隔／时点／时区偏移、`seenLimit`、发出顺序、承载信号，全取自
 * `app/data/trigger-config.json`；代码里**一条数值断言都没有**（缺字段／非数／非正数 ⇒ 抛，不补默认值）。
 *
 * ## 顺序为什么也进数据件
 * 「多任务同时到期 ⇒ 按声明顺序发出（显式，不靠注册顺序）」⇒ 顺序是一张**显式表**（`order`），
 * 不是 `tasks[]` 的数组先后、更不是 import 顺序。读入时校验它是五类任务的一个**排列**（缺项／重复／多余 ⇒ 抛）。
 *
 * ## 承载信号（不新造 id）
 * 每类任务的 `carrier` 必须是 `core/events.ts:SIGNAL_IDS` 里已有的 id；本件不提供任何缺省映射，
 * 写错即抛（带原串）。映射本身标「团队构造·待确认」，可一格一格改。
 */
import { existsSync, readFileSync } from 'node:fs';

import { isSignalId, type SignalId } from '../../events.js';
import { TRIGGER_TASK_IDS, isTriggerTaskId, type TriggerTaskId } from '../types.js';

/** 数据件路径（工作区根相对，与 `core/main.ts:CURSOR_FILE` 同一口径）。 */
export const TRIGGER_CONFIG_FILE = 'app/data/trigger-config.json';
/** 数据件版本（读时对不上 ⇒ 抛，不静默当新版读）。 */
export const TRIGGER_CONFIG_SCHEMA = 'trigger-config/1';

/** 一类任务的数据格。 */
export interface TriggerTaskConfig {
  readonly id: TriggerTaskId;
  /** 翻成哪条**既有**信号（`SIGNAL_IDS` 里的 id，不新造）。 */
  readonly carrier: SignalId;
  /** 数值出处（团队构造·待确认）。 */
  readonly provenance: string;
  readonly note: string;
  /** 阈值（键名归各任务的判定件；全部为有限数，正负由判定件自己再判）。 */
  readonly params: Readonly<Record<string, number>>;
}

/** 整份数据件（`ordered` 是已按 `order` 排好的任务表——发出顺序只认它）。 */
export interface TriggerConfig {
  readonly schema: typeof TRIGGER_CONFIG_SCHEMA;
  readonly provenance: string;
  /** 每格任务记住多少个去重键（尾截断）。 */
  readonly seenLimit: number;
  readonly order: readonly TriggerTaskId[];
  readonly tasks: readonly TriggerTaskConfig[];
  readonly ordered: readonly TriggerTaskConfig[];
}

const fail: (message: string) => never = (message) => {
  throw new Error(message);
};

/** 取一个有限数（缺键／非数 ⇒ 抛，消息带字段路径）。 */
function finiteOf(value: unknown, path: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) fail(`${path} 必须为有限数：${JSON.stringify(value) ?? 'undefined'}`);
  return value;
}

/** 取一个非空串。 */
function stringOf(value: unknown, path: string): string {
  if (typeof value !== 'string' || value.trim() === '') fail(`${path} 必须为非空串：${JSON.stringify(value) ?? 'undefined'}`);
  return value;
}

/** 参数字典：对象、键非空、值全是有限数（一个不合格即抛）。 */
function paramsOf(value: unknown, path: string): Readonly<Record<string, number>> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) fail(`${path} 必须是对象：${JSON.stringify(value) ?? 'undefined'}`);
  const params: Record<string, number> = {};
  for (const [key, raw] of Object.entries(value as Readonly<Record<string, unknown>>)) {
    if (key.trim() === '') fail(`${path} 里有空键`);
    params[key] = finiteOf(raw, `${path}.${key}`);
  }
  return params;
}

/** 读一类任务的数据格。 */
function taskOf(value: unknown, index: number): TriggerTaskConfig {
  const path = `tasks[${String(index)}]`;
  if (value === null || typeof value !== 'object' || Array.isArray(value)) fail(`${path} 必须是对象：${JSON.stringify(value) ?? 'undefined'}`);
  const box = value as Readonly<Record<string, unknown>>;
  const id = box['id'];
  if (!isTriggerTaskId(id)) fail(`${path}.id 不是五类任务之一：${JSON.stringify(id) ?? 'undefined'}（不新造任务）`);
  const carrier = box['carrier'];
  if (!isSignalId(carrier)) fail(`${path}.carrier 不在 SIGNAL_IDS：${JSON.stringify(carrier) ?? 'undefined'}（不新造信号 id）`);
  return {
    id,
    carrier,
    provenance: stringOf(box['provenance'], `${path}.provenance`),
    note: stringOf(box['note'], `${path}.note`),
    params: paramsOf(box['params'], `${path}.params`),
  };
}

/**
 * 校验并归一 `order`：必须是**五类任务的排列**（长度相等、无重复、无多余）。
 * 不排序、不补齐——顺序是一张显式表，读的时候只核对它是不是完整的表。
 */
function orderOf(value: unknown): readonly TriggerTaskId[] {
  if (!Array.isArray(value)) fail('order 必须是数组（五类任务的发出顺序，显式声明）');
  const order: TriggerTaskId[] = [];
  for (const [index, raw] of value.entries()) {
    if (!isTriggerTaskId(raw)) fail(`order[${String(index)}] 不是五类任务之一：${JSON.stringify(raw) ?? 'undefined'}`);
    if (order.includes(raw)) fail(`order[${String(index)}] 重复：${raw}（顺序表里一个任务只能出现一次）`);
    order.push(raw);
  }
  const missing = TRIGGER_TASK_IDS.filter((id) => !order.includes(id));
  if (missing.length > 0) fail(`order 缺项：${missing.join('、')}（五类任务都要在顺序表里显式出现）`);
  return order;
}

/** 把未知值读成 `TriggerConfig`（严格；就地校验，不做任何补救）。 */
export function parseTriggerConfig(parsed: unknown): TriggerConfig {
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) fail(`触发数据件必须是对象：${JSON.stringify(parsed) ?? 'undefined'}`);
  const box = parsed as Readonly<Record<string, unknown>>;
  if (box['schema'] !== TRIGGER_CONFIG_SCHEMA) fail(`触发数据件 schema 不是 ${TRIGGER_CONFIG_SCHEMA}：${JSON.stringify(box['schema']) ?? 'undefined'}`);
  const provenance = stringOf(box['provenance'], 'provenance');
  const seenLimit = finiteOf(box['seenLimit'], 'seenLimit');
  if (!Number.isInteger(seenLimit) || seenLimit <= 0) fail(`seenLimit 必须是正整数：${String(seenLimit)}（每格任务记多少个去重键）`);
  const order = orderOf(box['order']);
  const rawTasks = box['tasks'];
  if (!Array.isArray(rawTasks)) fail('tasks 必须是数组（五类任务各一格）');
  const tasks = rawTasks.map((item, index) => taskOf(item, index));
  for (const id of TRIGGER_TASK_IDS) {
    const hits = tasks.filter((task) => task.id === id);
    if (hits.length !== 1) fail(`tasks 里任务「${id}」必须恰好出现一次，实际 ${String(hits.length)} 次（登记不许缺、不许重）`);
  }
  if (tasks.length !== TRIGGER_TASK_IDS.length) fail(`tasks 里有登记器不认识的任务：${tasks.map((task) => task.id).join('、')}（五类之外不登记）`);
  const byId = new Map(tasks.map((task) => [task.id, task] as const));
  const ordered = order.map((id) => byId.get(id)!);
  return { schema: TRIGGER_CONFIG_SCHEMA, provenance, seenLimit, order, tasks, ordered };
}

/** 读数据件（缺文件／坏 JSON／不合格 ⇒ 抛，点名路径；不补默认值）。 */
export function readTriggerConfig(file: string = TRIGGER_CONFIG_FILE): TriggerConfig {
  if (!existsSync(file)) fail(`触发数据件缺失（不补默认阈值）：${file}`);
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/u, ''));
  } catch (error) {
    fail(`触发数据件不是合法 JSON（${file}）：${error instanceof Error ? error.message : String(error)}`);
  }
  return parseTriggerConfig(parsed);
}

/** 取某类任务的数据格（查无 ⇒ 抛；不从别处补）。 */
export function taskConfigOf(config: TriggerConfig, id: TriggerTaskId): TriggerTaskConfig {
  const found = config.tasks.find((task) => task.id === id);
  if (found === undefined) throw new Error(`数据件里没有任务「${id}」的数据格（不补默认值）`);
  return found;
}
