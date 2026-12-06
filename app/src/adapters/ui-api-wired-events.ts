/**
 * adapters/ui-api-wired-events.ts —— 外部事件→信号折法、默认信号日志、JSON 往返与盘上缓存端口。
 *
 * 从 `ui-api-wired.ts` 按职责拆出：本件只有「入口外部事件」与「main 的缓存端口」两组小件，
 * 不含任何装配（装配见 `ui-api-wired-signal-bridge.ts`）。判定与字面值与原文逐字相同。
 */

import { stderr } from 'node:process';

import { isSignalId, type SignalId } from '../core/events.js';
import { entryOf } from '../core/cache/types.js';
import { openPartition, readPartition } from '../core/cache/partition.js';
import type { CachePort } from '../core/main.js';
import { MAIN_CACHE_ROOT } from './ui-api-wired-constants.js';
/**
 * 四个**外部事件**（产品入口上能观测到的动作名）。
 *
 * ⚠️ `tick` **不是** `SIGNAL_IDS` 的元素、也**不是** `core/main.ts:TRIGGER_SIGNAL_IDS` 的名字：
 *    `tick` 折到既有信号 `s14.time`（`EVENT_SIGNALS`）；其余三条（`user.said`／`app.open`／`app.close`）
 * 〔H39·FA〕`tick` 在这里**只是个外部事件名**（宿主按它发请求 / 判据按 `GET /tick` 探测），其语义是
 *    **心跳档的一拍**（时间节拍）。代码内的档位／驱动／函数名一律叫 `beat`；事件名沿用旧契约，改名要动
 *    `app/scripts/check-routes.mjs`／`check-wiring.ts`（写域外）⇒ 已登记为待归属。
 *    是触发器名，直接走 `WiredMain.trigger()`（承载信号与折法归 `core/main.ts:TRIGGER_CARRIER`，本件不另立表）。
 */
export const EXTERNAL_EVENTS = ['user.said', 'app.open', 'app.close', 'tick'] as const;
export type ExternalEvent = (typeof EXTERNAL_EVENTS)[number];

/** 外部事件 → 既有信号（**只给不是触发器名的那些**；已收窄的触发器名走 `trigger()`，不经本表）。 */
export const EVENT_SIGNALS: Readonly<Record<ExternalEvent, SignalId>> = {
  'user.said': 'turn.open',
  'app.open': 'turn.open',
  'app.close': 'turn.close',
  tick: 's14.time',
};

/** 外部事件 → 信号 id：清单里若有同名信号**优先用它**（本函数不另立清单）。 */
export function signalForEvent(event: string): SignalId {
  if (isSignalId(event)) return event;
  const mapped = (EVENT_SIGNALS as Readonly<Record<string, SignalId | undefined>>)[event];
  if (mapped === undefined) throw new Error(`未知外部事件：${JSON.stringify(event)}（可用：${EXTERNAL_EVENTS.join('／')}）`);
  return mapped;
}

/** 默认信号日志：写标准错误（服务进程的日志流）；CLI 显式传 `stdout`。 */
export const defaultSignalLog = (line: string): void => { stderr.write(`${line}\n`); };

/** 一次 JSON 往返（缓存条目本来就是 JSON；两条路拿到的形状由此**同一个来源**）。 */
export const roundTripData = (value: unknown): Record<string, unknown> => JSON.parse(JSON.stringify(value)) as Record<string, unknown>;

/**
 * **盘上缓存端口**（`core/main.ts` 的 `CachePort` 实现）：
 * - 读＝该片区**最新一条**条目的 `data`（片区文件不存在 ⇒ `null`，**不是** `{}`）；
 * - 写＝**追加**一条条目：`{trace, owner, created, data}`，`created`＝本条信号的时刻 `trace.at`（**不另读钟**）。
 * 过期丢弃（>7 天）不在这里做——本端口不实现 `expire` ⇒ `core/main.ts` 按它的口径**自扫**（`via='main-disk'`）。
 */
export function createDiskCachePort(root: string = MAIN_CACHE_ROOT): CachePort {
  return {
    read: (owner) => {
      const all = readPartition(root, owner);
      const last = all.length === 0 ? null : all[all.length - 1];
      return last === null ? null : (last.data as Readonly<Record<string, unknown>>);
    },
    write: (owner, data, trace) => {
      openPartition(root, owner).put(entryOf({ trigger: trace.trigger, at: trace.at, seq: trace.seq, owner, created: trace.at, data }));
    },
  };
}
