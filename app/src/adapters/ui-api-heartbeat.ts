/**
 * adapters/ui-api-heartbeat.ts —— **`GET /heartbeat`**：页面可见循环的**唯一服务端口**（`w-hb`）
 *
 * 口径：本批硬口径「**心跳只在页面可见时跳**；不可见即停；**恢复可见立即结算一次**」
 * ＋「结算与判断不调模型；只有真开口那一刻才调」＋「**不新增写入口**」。
 *
 * 三条说明：
 * 1. **它不是写入口**：服务端写入口仍恰 5 条（`WRITE_ACTIONS` 一字未动）——本路由是 `GET`，与
 *    `rate-wire` 的 `GET /proactive` 同形。
 * 2. **它不自己跳**：没有定时器、没有循环。页面每次决定「该跳了」才打一次；间隔由
 *    `core/heartbeat.ts` 的 `nextIntervalMs`（经 `heartbeat-gate.ts`）算出，页面照着排下一次。
 * 3. **不可见时不结算**：`visible=0` 直接回「不跳」（不读断面、不算率、不发信号、不写盘）。
 *
 * ## 触发器口径（〔H42·V4〕**已并入 main，不再是第二执行器**）
 * 改前（H39 及之前）：本路由**不走 main**——不 `enqueue`、不 `pump`，整跳无 `seq`；结算与断面落盘都在 main
 * 之外（`runHeartbeatBeat`→`settleAtEntry`／`writeSnapshot`）。审计 `h39-A.md:16-19` 据此点名它是
 * 「第三条不经过 main 的入口」，H39 只把它登记成常量 `SECOND_EXECUTOR_ROUTES`（登记≠收归，`h39-V.md:19`）。
 *
 * 改后：本路由**只做两件不写盘的事**——
 * 1. 算出可见性闸（`heartbeatStep`：跳不跳／下一拍多久，纯函数）；
 * 2. 把这一拍翻成 `s14.time` 信号交给 `config.runBeat`（＝`createSignalBridge(...).run`：`enqueue` → `pump`），
 *    再把 main 端模块 `heartbeat-beat` 的**回执**读回来当 `beat` 字段回给页面。
 * ⇒ 这一拍在 `PumpReport.processed[].seq` 里看得见；结算／开口／断面写回全在 pump 派发的模块里跑，
 *   断面经 `main.io.writeText('snapshot', …)` 落盘（`core/modules/heartbeat-beat.ts`）。
 * **没有第二条执行路**：`runBeat` 没给 ⇒ 建路由时当场抛（不退回「入口自己结算」的旧路）。
 *
 * ## 读钟（〔H39·FA·A③〕一拍只读一次）
 * 本件读**一次**钟：同一个 `now` 用来算闸，也放进信号载荷（`payload.at`）交给模块 ⇒ 结算与写回用的是
 * 同一个「现在」。模块不再读钟（见 `core/modules/heartbeat-beat.ts:beatAtOf`）。
 */
import { existsSync, readFileSync } from 'node:fs';

import { assertHeartbeatConfig, type HeartbeatConfig } from '../core/heartbeat.js';
import { HEARTBEAT_BEAT_MODULE_ID } from '../core/modules/heartbeat-beat.js';
import type { ClockSource } from '../ports/clock.js';
import type { Timestamp } from '../types/time.js';
import { heartbeatStep, type HeartbeatGateState, type HeartbeatStep, type HeartbeatTrigger } from './heartbeat-gate.js';
import { readHeartbeatReading, type HeartbeatBeatDeps } from './heartbeat-tick.js';
import type { ServiceRoute } from './local-service.js';
import { PROACTIVE_CONFIG_FILE } from './proactive-refresh.js';
import type { BridgeRun } from './ui-api-wired.js';
import { AUTONOMOUS_SPEECH_ENABLED, AUTONOMOUS_SPEECH_OFF_NOTE } from '../core/autonomous.js';

/** 该路由的挂载路径（页面按它轮转；与 `GET /proactive` 并列，不改其语义）。 */
export const HEARTBEAT_PATH = '/heartbeat';

/** 交给 main 的一拍（`at`＝本件唯一一次读钟的读数；`deadlineEpochSeconds`＝开口那一路的截止时刻）。 */
export interface HeartbeatRunInput {
  readonly at: number;
  readonly trigger: HeartbeatTrigger;
  readonly deadlineEpochSeconds: number | null;
}

export interface HeartbeatRouteConfig {
  readonly clock: ClockSource;
  readonly snapshotFile?: string;
  readonly refreshConfigFile?: string;
  readonly heartbeatConfigFile?: string;
  readonly memoryFile?: string;
  /**
   * **一拍经 main 跑的出口**（装配给；`adapters/ui-api-all.ts` 用 `createSignalBridge(...).run` 包成这一格）。
   * 不给 ⇒ 本函数当场抛：本路由**没有**「入口自己结算」的第二条路（旧路已在 H42·V4 删除）。
   */
  readonly runBeat: (input: HeartbeatRunInput) => Promise<BridgeRun>;
}

const json = (value: unknown): unknown => JSON.parse(JSON.stringify(value));

/** 配置面：`heartbeat` 一节的**唯一**数值源是 `app/data/proactive-config.json`；缺节 ⇒ 抛（不补默认档位）。 */
export function readHeartbeatConfig(file: string = PROACTIVE_CONFIG_FILE): HeartbeatConfig {
  if (!existsSync(file)) throw new Error(`心跳缺配置（不补默认值）：${file}`);
  const raw = JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/u, '')) as { heartbeat?: HeartbeatConfig };
  if (raw.heartbeat === undefined) throw new Error(`配置缺 heartbeat 节（不补默认档位）：${file}`);
  assertHeartbeatConfig(raw.heartbeat);
  return raw.heartbeat;
}

/** 一拍的对外读数（页面只认 `intervalMs`／`beat`，其余供诊断）。 */
const view = (step: HeartbeatStep): unknown => json({
  visible: step.state.visible, beat: step.beat, armed: step.armed,
  intervalMs: step.intervalMs, targetMs: step.targetMs, changed: step.changed, reason: step.reason,
});

/** 页面给的截止时刻（口径同 `talk()`：由本机墙钟给）；没给 ⇒ `undefined`（开口那一路会如实说缺）。 */
const deadlineOf = (query: Readonly<Record<string, string>>): Timestamp | undefined => {
  const raw = query['deadlineEpochSeconds'];
  if (raw === undefined || raw === '') return undefined;
  const value = Number(raw);
  if (!Number.isFinite(value)) throw new Error(`deadlineEpochSeconds 非数：${raw}（不补默认值）`);
  return { __kind: 'timestamp', epochSeconds: value };
};

/** **`GET /heartbeat?visible=1|0&trigger=enter|fire[&deadlineEpochSeconds=…]`**。 */
export function buildHeartbeatRoutes(config: HeartbeatRouteConfig): readonly ServiceRoute[] {
  if (typeof config.runBeat !== 'function') {
    throw new Error(`${HEARTBEAT_PATH} 缺装配给的拍执行口（runBeat）：本路由只把请求翻成信号交给 main，没有第二条执行路`);
  }
  let previous: HeartbeatGateState | null = null;
  /** 读分档入参的依赖：**钟读数 `at` 由 handler 读一次后传进来**（本函数不读钟）。 */
  const readingDeps = (at: number): HeartbeatBeatDeps => ({
    clock: config.clock,
    at,
    ...(config.snapshotFile === undefined ? {} : { snapshotFile: config.snapshotFile }),
    ...(config.refreshConfigFile === undefined ? {} : { refreshConfigFile: config.refreshConfigFile }),
    ...(config.heartbeatConfigFile === undefined ? {} : { heartbeatConfigFile: config.heartbeatConfigFile }),
    ...(config.memoryFile === undefined ? {} : { memoryFile: config.memoryFile }),
  });
  return [{
    method: 'GET',
    path: HEARTBEAT_PATH,
    handler: async (request) => {
      if (!AUTONOMOUS_SPEECH_ENABLED) {
        return json({ disabled: true, note: AUTONOMOUS_SPEECH_OFF_NOTE, heartbeat: null, beat: null, signal: null });
      }
      const trigger: HeartbeatTrigger = request.query['trigger'] === 'fire' ? 'fire' : 'enter';
      const heartbeat = readHeartbeatConfig(config.heartbeatConfigFile);
      if (request.query['visible'] !== '1') {
        const step = heartbeatStep(previous, { visible: false, trigger }, heartbeat);
        previous = step.state;
        return json({ note: '页面不可见 ⇒ 不跳（不结算、不排下一拍）', heartbeat: view(step), beat: null });
      }
      // 〔H39·FA·A③〕**本拍唯一一次读钟**：闸、载荷、结算、写回都用这一个 `now`。
      const now = config.clock.now().epochSeconds;
      const reading = readHeartbeatReading(readingDeps(now));
      const step = heartbeatStep(previous, { visible: true, trigger, arousal: reading.arousal, rate: reading.rate, now: reading.now }, heartbeat);
      previous = step.state;
      const deadline = deadlineOf(request.query);
      // 〔H42·V4〕**这一拍交给 main**：翻成 `s14.time` → `pump()` → 模块 `heartbeat-beat` 处理。
      const run = await config.runBeat({
        at: now,
        trigger,
        deadlineEpochSeconds: deadline === undefined ? null : deadline.epochSeconds,
      });
      if (run.error !== null) {
        // 不吞：pump 折成 `stopped='error'` 的原因原样上抛 ⇒ 入口 500（审计要求「失败不许静默 200」）。
        throw new Error(`心跳一拍经 main 失败（游标未前移）：${run.error}`);
      }
      const beat = run.readouts[HEARTBEAT_BEAT_MODULE_ID] ?? null;
      if (beat === null) {
        // 装配缺这一格 ⇒ **点名**并 500，绝不假装「这一拍跳了但什么都没记」。
        throw new Error(`心跳一拍没有落到 main 端模块「${HEARTBEAT_BEAT_MODULE_ID}」的片区（装配缺这一格：createWiredMain 的 timeStep 端口或模块登记）⇒ 不假装跳过`);
      }
      return json({
        note: '页面可见 ⇒ 跳一拍（经 main：结算 → 判断 → 有 proactive_cross 才开口 → 甲案交付 → 断面经 main.io 写回）',
        heartbeat: view(step),
        reading,
        beat,
        signal: {
          path: 'wired-main:pump',
          seq: run.seq,
          steps: run.steps.map((item) => ({ seq: item.seq, id: item.id, modules: [...item.modules], wrote: item.wrote })),
        },
      });
    },
  }];
}
