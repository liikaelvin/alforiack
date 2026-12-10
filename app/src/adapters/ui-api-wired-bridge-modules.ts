/**
 * adapters/ui-api-wired-bridge-modules.ts —— 建桥时登记哪些入口模块：
 * 入口自己的模块（`config.module`／`config.modules`）＋ B-29 的 ③ 自主行动／⑤ 空白结算／⑦ 作息留痕，
 * 以及模块写口（`SignalModulePorts`）到 `main.io` 的后接。
 *
 * 从 `ui-api-wired.ts` 的 `createSignalBridge` 内联段按职责拆出；登记顺序与原文一致
 * （入口模块 → 附加模块 → B-29 三只；lifecycle 等触发器批仍由 `createWiredMain` 先登记）。
 */

import { createProductBlankModule } from './blank-wire.js';
import { recordScheduleAction } from './absence-wire.js';
import { createScheduleActionModule } from '../core/modules/schedule-action.js';
import { createIdleCycleModule } from '../core/modules/idle-cycle.js';
import { AUTONOMOUS_SPEECH_ENABLED } from '../core/autonomous.js';
import { localDayKeyOf } from '../core/idle/behaviors.js';
import { diariesTodayOf, rateMemoryOf, readIdleReviewBlocks, readSelfActBehaviorConfig, selfActGateOf, writeIdleDiary, writeIdleMessages } from './idle-wire.js';
import { readDerivedSnapshot } from '../core/derive/derived-read.js';
import { SNAPSHOT_FILE } from '../core/snapshot.js';
import type { JobRunner, JobRunnerKey, TriggerModuleSpec, TriggerWiringOptions, WiredMain } from '../core/main.js';
import type { SignalModuleContext, SignalBridgeConfig, SignalModulePorts, SignalModuleSpec } from './ui-api-wired-bridge-types.js';
import { CREED_PENDING_FILE, TIDY_BOUNDARY_FILE } from './ui-api-wired-turn-post.js';
import { PRODUCT_DIARY_DIR, PRODUCT_MEMORY_FILE, PRODUCT_TURNS_DIR } from './ui-api-wired-constants.js';

/** 入口模块 → 触发器批的模块形状（`on[]` 里的名字按 `core/main.ts:carrierOfSignal` 折到承载信号）。 */
export function asTriggerModule(spec: SignalModuleSpec, portsOf: () => SignalModulePorts | null): TriggerModuleSpec {
  return {
    id: spec.id,
    on: [...spec.on],
    requires: [],
    provides: [],
    handle: async ({ signal, now }) => {
      // 〔量速〕不是这一拍的活 ⇒ 原样交空（不写片区、不出话、不调模型）
      if (spec.matches !== undefined && !spec.matches(signal)) return { patch: [], emits: [] };
      const ports = portsOf();
      const context: SignalModuleContext = { signal, now, ...(ports === null ? {} : { ports }) };
      return { patch: [{ owner: spec.id, data: await spec.run(context) }], emits: [] };
    },
  };
}

/** 模块写口到 `main.io` 的后接：main 未建好 ⇒ `portsOf()` 返回 `null`（模块须如实抛，不静默跳过）。 */
export interface ModulePortsRef {
  readonly portsOf: () => SignalModulePorts | null;
  connect(io: WiredMain['io']): void;
}

/**
 * 〔turn.post〕**模块写口**（后接：main 建好立刻接上）：
 * 模块（整理那一拍）要落断面，而落盘只许走 `main.io` 这一处 ⇒ 把那个口转交出去，不新开写入口。
 */
export function modulePortsOf(): ModulePortsRef {
  let moduleIoRef: WiredMain['io'] | null = null;
  return {
    portsOf: () => {
      const io = moduleIoRef;
      if (io === null) return null;
      return {
        writeSnapshot: (path: string, text: string) => io.writeText('snapshot', path, text),
        writeTidyBoundary: (text: string) => io.writeText('state', TIDY_BOUNDARY_FILE, text),
        // 〔creed.post〕同一个 `state` 类写口、同一个 `main.io`：只多一个落点（既有 `state/` 目录），
        // 不开第二条写盘链、不加写动作。
        writeCreedPending: (text: string) => io.writeText('state', CREED_PENDING_FILE, text),
      };
    },
    connect: (io) => { moduleIoRef = io; },
  };
}

/**
 * ── 〔B-29〕**主链装配（八处接线里的 ③⑤⑦ ＋ ②）** ────────────────────────────────────────
 * 纪律：三只处理器**登记进同一个分派表**（`triggers.extra`；不另起第二份装配、不改 main 的登记口径）。
 */
export function b29ExtraOf(
  config: SignalBridgeConfig,
  selfActValue: TriggerWiringOptions['selfAct'],
): TriggerModuleSpec[] {
  const b29Extra: TriggerModuleSpec[] = [];
  // ⑤ 空窗记账（〔TASK-OFFLINE-GAP-ABSENCE〕不补演）：`settleBlank` 注册成 `world.blank.*` 的处理器，
  //   两条通知齐了按天记「当天没有对话内容，对方不在」。
  b29Extra.push(createProductBlankModule({ ...(config.blank ?? {}), ...(config.log === undefined ? {} : { log: config.log }) }));
  // ⑦ 作息事件 ⇒ 动作留痕：`world.sleep`／`world.wake` 的处理器（写口＝既有 `recordScheduleAction`）。
  b29Extra.push(createScheduleActionModule({
    record: ({ signalId, at }) => recordScheduleAction({
      signalId,
      at,
      memoryFile: config.idle?.memoryFile ?? PRODUCT_MEMORY_FILE,
    }),
  }));
  // ③ 自主行动：`turn.open` 上的 `self-act` 请求 ⇒ **状态腿判时机**（无固定间隔）＋ `runIdleCycle`（上限＝候选数）。
  const idle = idleCycleExtraOf(config, selfActValue);
  if (idle !== null) b29Extra.push(idle);
  return b29Extra;
}

/** ③ 自主行动的处理器；接线没就绪／行为条件读不到 ⇒ 不登记并如实记原因（返回 `null`，不拿固定间隔顶）。 */
function idleCycleExtraOf(
  config: SignalBridgeConfig,
  selfActValue: TriggerWiringOptions['selfAct'],
): TriggerModuleSpec | null {
  const idle = config.idle ?? {};
  const turnsDir = idle.turnsDir ?? PRODUCT_TURNS_DIR;
  const diaryDir = idle.diaryDir ?? PRODUCT_DIARY_DIR;
  const memoryFile = idle.memoryFile ?? PRODUCT_MEMORY_FILE;
  const cognitionFile = idle.cognitionFile ?? 'app/runtime/cognition.json';
  /** 轮档切片（断面四样：情绪水平／派生量／天气／时段；缺就是缺——写盘时会点名，不按 0 顶）。 */
  const sliceOf = () => {
    const read = readDerivedSnapshot(SNAPSHOT_FILE, config.clock);
    const emotion = (read.snapshot.character.emotion ?? {}) as unknown as Readonly<Record<string, number>>;
    const derived = (read.snapshot.character.derived ?? {}) as unknown as Readonly<Record<string, number>>;
    return { emotion, derived, weather: read.snapshot.world.weather ?? null, daypart: read.snapshot.world.daypart ?? null };
  };
  // 时机来源＝`selfAct` 那份接线（config／snapshot／topics）；它没接上 ⇒ 就**不登记**这个模块（不静默半接线）。
  if (selfActValue === false || selfActValue === undefined) {
    config.log?.('[main] 自主行动模块不登记：selfAct 接线未就绪（原因见 wiring.selfAct.reason；不拿固定间隔顶替）');
    return null;
  }
  if (!AUTONOMOUS_SPEECH_ENABLED) {
    config.log?.('[main] 自主说话停用（所有者 2026-12-07）⇒ 不登记 idle-cycle');
    return null;
  }
  try {
    const behaviorConfig = readSelfActBehaviorConfig();
    return createIdleCycleModule({
      // 时机：两条腿（时间腿／情绪腿）＋ 闸门；**没有秒数**（DECISIONS #70③「不要固定间隔」）。
      selfActGate: selfActGateOf({
        snapshot: selfActValue.snapshot,
        memory: () => rateMemoryOf(memoryFile),
        config: selfActValue.config,
        axes: selfActValue.axes,
      }),
      behaviors: behaviorConfig,
      // 今天写过几篇日记（判据＝当天那份 `<dayKey>.md`；数不出来就抛，不按 0 顶）
      diariesToday: (at) => diariesTodayOf({ at, config: behaviorConfig, diaryDir }),
      ...(idle.ask === undefined ? {} : { ask: idle.ask }),
      ...(idle.speech === undefined ? {} : { speech: idle.speech }),
      ...(idle.materials === undefined
        ? { materials: () => readIdleReviewBlocks({ cognitionFile, memoryFile, diaryDir }).map((block) => `【${block.title}】\n${block.text}`).join('\n\n') }
        : { materials: idle.materials }),
      perform: async (reply, at) => {
        // 她要「说」⇒ 走既有轮档写口（`origin:'idle'` 由 `idleTurnRecordOf` 打）；她要「写日记」⇒ 走既有日记写口。
        if (reply.action === 'message') {
          writeIdleMessages({ messages: reply.messages, turnsDir, atEpochSeconds: at, slice: sliceOf() });
          return;
        }
        if (reply.action === 'diary') {
          // 日键与「每天最多一篇」的判据**同一个口径**（当地日键，偏移来自 self-act-config.json），
          // 不另用 UTC 日——否则跨日的两篇会互相看不见。
          const dayNumber = localDayKeyOf(at, behaviorConfig.diary.dayOffsetHours);
          const dayKey = new Date(dayNumber * 86_400_000).toISOString().slice(0, 10);
          await writeIdleDiary({ dayKey, text: reply.diary, fresh: [], memoryFile, diaryDir, dayEndSeconds: at });
        }
      },
    });
  } catch (error) {
    // 行为条件读不到（数据件缺／坏）⇒ 不登记并如实记原因（不拿默认值顶、不假装跑得起来）。
    config.log?.(`[main] 自主行动模块不登记：${error instanceof Error ? error.message : String(error)}`);
    return null;
  }
}

/** 建桥的 `triggers` 七键（`lifecycle` 第一；入口模块与 B-29 三只都进同一个 `extra`）。 */
export function triggersOf(input: {
  readonly config: SignalBridgeConfig;
  readonly spec: SignalModuleSpec | undefined;
  readonly modulePortsOf: () => SignalModulePorts | null;
  readonly b29Extra: readonly TriggerModuleSpec[];
  readonly selfActValue: TriggerWiringOptions['selfAct'];
  readonly jobRunners: Partial<Record<JobRunnerKey, JobRunner>>;
}): TriggerWiringOptions {
  return {
    lifecycle: true,
    hibernate: {
      ...(input.config.worldDeadlineEpochSeconds === undefined ? {} : { replyDeadlineEpochSeconds: input.config.worldDeadlineEpochSeconds }),
    },
    dialogue: { compose: input.config.dialogue },
    selfAct: input.selfActValue,
    diary: {},
    extra: [
      ...(input.spec === undefined ? [] : [asTriggerModule(input.spec, input.modulePortsOf)]),
      ...(input.config.modules ?? []).map((extra) => asTriggerModule(extra, input.modulePortsOf)),
      ...input.b29Extra,
    ],
    // `S2`：**不再是空表**——调度器四件＋结算五件；收据里出现 `unrun` 就说明这里漏了键。
    jobRunners: input.jobRunners,
  };
}
