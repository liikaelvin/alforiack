/**
 * adapters/charter-wire.ts —— 〔B0〕**章程调度的接线口：默认落点 ＋ flag 闸 ＋ 组装调度器**
 *
 * ## 出处
 * `docs/plan-memory-v2-mainline.md` §二／§三／§五／§十：
 * - 「调度器随 `serve.js` 起停」→ 落点固定在 `app/runtime/charter-runs`（B4 才真起停，本批不接）；
 * - 纪律「默认 `MEMORY_RUNTIME=legacy`，新路径必须在 flag 后；旧路径逐字可跑」。
 *
 * ## 本批（B0）做到哪一步
 * - **只提供组装**：`createCharterWire()` 给一份「空能力表 ＋ 指向 `app/runtime/charter-runs` 的调度器」；
 * - **不注册任何能力、不改 `ui-api`/`serve`/`main`、不碰产品**（B0 的验收就是「无行为变化」）；
 * - flag 闸 `charterRuntimeEnabled()` **默认关**（`MEMORY_RUNTIME` 不是 `v2` 就是 legacy）。
 *
 * ## 为什么单独一份 wire
 * 章程调度要**一份进程级共享**的能力表（各批 wire 往同一个表里注册 `memory.pack` 之类），
 * 落点与时钟也只有一处该知道。放 `core/charter/**` 会把「产品路径」塞进核心；
 * 放 `charter-runtime.ts` 是 B4 的位置（常驻起停），本批不占。
 */

import { env } from 'node:process';

import { createCapabilityRegistry } from '../core/charter/registry.js';
import type { CharterCapabilityRegistry, CharterHandler } from '../core/charter/registry.js';
import { createCharterScheduler } from '../core/charter/scheduler.js';
import type { CharterScheduler } from '../core/charter/scheduler.js';
import { NODE_IO } from '../core/charter/atomic.js';
import type { CharterIo } from '../core/charter/atomic.js';

/** run 台账根目录（产品落点；测试用 `_tmp/**`，不许写这里）。 */
export const CHARTER_RUNS_DIR = 'app/runtime/charter-runs';

/** 新路径的 flag 值（其余值一律按 legacy 走）。 */
export const CHARTER_RUNTIME_FLAG = 'v2';

/**
 * 新路径开关：**默认关**（`MEMORY_RUNTIME` 不设或为 `legacy` ⇒ false）。
 * 只认 ``'v2'``；不猜 `'1'`／`'on'`／`'true'`（口径要窄，免得产品里悄悄双跑）。
 */
export function charterRuntimeEnabled(envTable: Readonly<Record<string, string | undefined>> = env): boolean {
  return envTable.MEMORY_RUNTIME === CHARTER_RUNTIME_FLAG;
}

/** 组装好的一套（能力表 ＋ 调度器 ＋ 落点）。 */
export interface CharterWire {
  readonly registry: CharterCapabilityRegistry;
  readonly scheduler: CharterScheduler;
  readonly runsDir: string;
  readonly io: CharterIo;
}

/** 组装选项（测试只换 `runsDir`／`io`／`now`／`sleep`）。 */
export interface CharterWireOptions {
  readonly runsDir?: string;
  readonly io?: CharterIo;
  readonly now?: () => number;
  readonly sleep?: (ms: number) => Promise<void>;
  readonly log?: (message: string) => void;
}

/** 建一套（不建目录、不读盘；B0 里**不注册任何能力**）。 */
export function createCharterWire(options: CharterWireOptions = {}): CharterWire {
  const runsDir = options.runsDir ?? CHARTER_RUNS_DIR;
  const io = options.io ?? NODE_IO;
  const registry = createCapabilityRegistry();
  const scheduler = createCharterScheduler({
    registry,
    runsDir,
    io,
    ...(options.now === undefined ? {} : { now: options.now }),
    ...(options.sleep === undefined ? {} : { sleep: options.sleep }),
    ...(options.log === undefined ? {} : { log: options.log }),
  });
  return { registry, scheduler, runsDir, io };
}

/**
 * 往一套 wire 的能力表里注册一个能力（B1+ 的 wire 用它挂 `memory.pack` 之类）。
 * 重名 ⇒ 抛（`registry.ts` 兜底，不静默覆盖）。
 */
export function registerCharterCapability(
  wire: CharterWire,
  capability: string,
  handler: CharterHandler,
): CharterWire {
  wire.registry.register(capability, handler);
  return wire;
}
