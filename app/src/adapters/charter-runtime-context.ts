/**
 * adapters/charter-runtime-context.ts —— 常驻 runtime 的内部状态（能力表、队列、台账读数、依赖账）与初始装配
 *
 * 只建一次：wire ＋ 常驻能力表（B1 写链 3 ＋ 三条链 5 ＋ maintain 2）＋ 内存队列与计数。
 * 起停／入队／续跑／记账都在各自的件里，拿这个状态对象干活（本件不做任何判定）。
 */

import { NODE_IO } from '../core/charter/index.js';
import type { CharterIo } from '../core/charter/index.js';
import { CHARTER_RUNS_DIR, createCharterWire } from './charter-wire.js';
import type { CharterWire } from './charter-wire.js';
import {
  registerMemoryBeliefCapabilities,
  registerMemoryExpectationCapabilities,
  registerMemoryMaintainCapabilities,
  registerMemoryTidyCapabilities,
} from './charter-memory-tidy-wire.js';
import { MEMORY_BELIEF_CHARTER_ID } from '../core/charter/memory-belief.js';
import { MEMORY_EXPECTATION_CHARTER_ID } from '../core/charter/memory-expectation.js';
import { MEMORY_MAINTAIN_CHARTER_ID } from '../core/charter/memory-maintain.js';
import { MEMORY_TIDY_CHARTER_ID } from '../core/charter/memory-tidy.js';
import { MEMORY_WRITE_CHARTER_ID } from '../core/charter/memory-write.js';
import { registerMemoryWriteCapabilities } from './charter-memory-write-wire.js';
import type {
  CharterRoundBlockReading,
  CharterRuntimeBeliefJob,
  CharterRuntimeJob,
  CharterRuntimeOptions,
  CharterRuntimeOutcome,
} from './charter-runtime-jobs.js';

/** 一轮三条链的依赖账（内存里那张表；续跑时从三份台账现读重建）。 */
export interface RuntimeRound {
  readonly runIds: { readonly peg: string; readonly expectation: string; readonly belief: string };
  readonly beliefJob: CharterRuntimeBeliefJob;
  readonly remaining: Set<'memory-tidy' | 'memory-expectation'>;
  beliefEnqueued: boolean;
}

/** 一份常驻 runtime 的全部可变状态（字段名与改前闭包里的变量一一对应）。 */
export interface RuntimeState {
  readonly runsDir: string;
  readonly io: CharterIo;
  readonly now: () => number;
  readonly log: (message: string) => void;
  readonly options: CharterRuntimeOptions;
  readonly base: CharterWire;
  readonly charters: readonly string[];
  readonly queue: CharterRuntimeJob[];
  readonly outcomes: CharterRuntimeOutcome[];
  running: boolean;
  pumping: boolean;
  inFlight: string | null;
  completed: number;
  failed: number;
  resumed: readonly string[];
  resumeSkipped: readonly string[];
  maintenanceTimer: { unref?: () => void } | null;
  readonly idleWaiters: (() => void)[];
  readonly roundBlocks: Map<string, CharterRoundBlockReading>;
  readonly rounds: Map<string, RuntimeRound>;
  readonly roundIdOfRun: Map<string, string>;
}

/** 建一份 runtime 状态（不建目录、不读盘；第一次写台账时调度器自己落盘）。 */
export function createRuntimeState(options: CharterRuntimeOptions = {}): RuntimeState {
  const runsDir = options.runsDir ?? CHARTER_RUNS_DIR;
  const io = options.io ?? NODE_IO;
  const now = options.now ?? ((): number => Date.now());
  const log = options.log ?? ((): void => { /* 缺省不记 */ });

  // ① 能力表常驻：B1 的 3 个 ＋ B5b 的三条链 5 个 ＋ maintain 2 个（注册一次；重名会抛，不静默覆盖）。
  const base = createCharterWire({
    runsDir,
    io,
    now,
    ...(options.sleep === undefined ? {} : { sleep: options.sleep }),
    log,
  });
  registerMemoryWriteCapabilities(base, {
    io,
    now,
    ...(options.tokensOf === undefined ? {} : { tokensOf: options.tokensOf }),
  });
  const llmHandlers = {
    io,
    now,
    ...(options.llm === undefined ? {} : { llm: options.llm }),
  };
  registerMemoryTidyCapabilities(base, llmHandlers);
  registerMemoryExpectationCapabilities(base, llmHandlers);
  registerMemoryBeliefCapabilities(base, llmHandlers);
  registerMemoryMaintainCapabilities(base, { io, now });

  const charters = Object.freeze([
    MEMORY_WRITE_CHARTER_ID,
    MEMORY_TIDY_CHARTER_ID,
    MEMORY_EXPECTATION_CHARTER_ID,
    MEMORY_BELIEF_CHARTER_ID,
    MEMORY_MAINTAIN_CHARTER_ID,
  ] as readonly string[]);

  return {
    runsDir,
    io,
    now,
    log,
    options,
    base,
    charters,
    queue: [],
    outcomes: [],
    running: false,
    pumping: false,
    inFlight: null,
    completed: 0,
    failed: 0,
    resumed: Object.freeze([]),
    resumeSkipped: Object.freeze([]),
    maintenanceTimer: null,
    idleWaiters: [],
    roundBlocks: new Map<string, CharterRoundBlockReading>(),
    rounds: new Map<string, RuntimeRound>(),
    roundIdOfRun: new Map<string, string>(),
  };
}
