/**
 * adapters/ui-api-wired-routes.ts —— 三条生命周期路由（`GET /app/open`／`GET /app/close`／`GET /tick`）：
 * 把请求翻成信号交给**同一个** `createSignalBridge` 装配，再把接线读数随响应回交。
 *
 * 从 `ui-api-wired.ts` 按职责拆出：路由表／handler／`weatherReality` 转调与响应块；
 * 方法、路径、顺序、错误降级与文案逐字未改（**仍是三条 `GET`，不动 `WRITE_ACTIONS`**）。
 */

import { DIALOGUE_MODULE_ID, SELF_ACT_MODULE_ID, TIME_STEP_MODULE_ID, type DialogueCompose, type WiredMain } from '../core/main.js';
import type { ClockSource } from '../ports/clock.js';
import { turnLandingReadout } from '../core/trace-store.js';
import { defaultSignalLog, type ExternalEvent } from './ui-api-wired-events.js';
import { createSignalBridge } from './ui-api-wired-signal-bridge.js';
import type { SignalBridge } from './ui-api-wired-bridge-types.js';
import type { SelfActInjection } from './ui-api-wired-self-act.js';
import type { ServiceRequest, ServiceRoute } from './local-service.js';

export interface SignalRouteConfig {
  readonly clock: ClockSource;
  readonly log?: (line: string) => void;
  /** 世界消息的出话体（见 `SignalBridgeConfig.dialogue`）；本组路由**必须**有它，否则装配建不起来。 */
  readonly dialogue: DialogueCompose;
  /** 缓存片区根（缺省＝`MAIN_CACHE_ROOT`；与 `/turn` 那一路共用同一个根，自测时可指到别处）。 */
  readonly cacheRoot?: string;
  /** `R3`：自主行动的来源（缺省＝按真实数据件装；`false` ＝明确关掉，读数写清）。 */
  readonly selfAct?: SelfActInjection | false;
  /** `S2`：到期结算账本根（装配侧缺省＝`PRODUCT_SETTLEMENT_ROOT`；自跑／门禁指到 `_tmp/**`）。 */
  readonly settlementRoot?: string;
  /**
   * 〔H74〕**现实同步读数口**（可选）。给 ⇒ `/app/open`／`/tick` 的响应体多一块 `weatherReality`；
   * 不给 ⇒ 响应**逐字不变**（`check-routes.mjs` 自搓配置、不给这一格 ⇒ 门禁**不触网**）。
   * 产出形状与降级口径由 `./ui-api-wx.ts` 负责；本层只转调、不判天气、不造数值。
   */
  readonly weatherReality?: () => unknown;
}

/** 〔H74〕转调现实同步读数口：**读数口的失败不换 500**（`check-routes` R4「零 500」）⇒ 降级为一块「推算」读数。 */
export async function weatherRealityBlockOf(readout: () => unknown): Promise<unknown> {
  try {
    return await readout();
  } catch (error) {
    return { source: '推算', reason: `现实同步读数失败：${error instanceof Error ? error.message : String(error)}` };
  }
}

/** 响应里的 `wiring` 块（**来自 `createWiredMain`，不是本层另写一张表**）。 */
function signalRouteWiringOf(
  wiring: ReturnType<WiredMain['wiring']>,
  bridge: SignalBridge,
): Record<string, unknown> {
  return {
    worldReply: wiring.worldReply,
    triggerKeys: [...wiring.triggerKeys],
    missingTriggerKeys: [...wiring.missingTriggerKeys],
    unlistedTriggerKeys: [...wiring.unlistedTriggerKeys],
    /** `R3`：自主行动这一路挂没挂、为什么、几条料（`registered:false` 时 `reason` 点名缺哪一格）。 */
    selfAct: bridge.selfAct,
    /**
     * `S2`：**`jobRunners` 的键**（空表＝`h26` P0-1 的旧病；现在应是调度器四件＋结算五件）
     * ＋结算账本的落点与状态（`lastSettledDay`／`sleep`／`heartbeat`）——到期结算跑没跑在这里读得到。
     */
    jobRunners: Object.keys(bridge.settlement.jobRunners),
    settlement: {
      root: bridge.settlement.root,
      stateFile: bridge.settlement.stateFile,
      state: bridge.settlement.state(),
      /** 〔H35·F2〕九格注入的来源表（`config`／`product-constant`／`data-file`／`impl`）——缺格时建桥就抛，到不了这里。 */
      injections: [...bridge.settlementWiring],
      /** 〔H35·F1／F2〕main 的五类落点实际路径（`io.paths()` 由注入根拼出，核验不用猜写哪）。 */
      ioPaths: bridge.main.io.paths(),
    },
    /**
     * 〔H35·F3〕**轮档落盘归属读数**（`core/trace-store.ts` 的模块级台账，不是本层另记一份）：
     * `installed`／`policy` 读装配款；`landedByMain`／`landedByLegacy` 读「轮档交给 main 落了几轮／
     * 还有几轮走旧写口」——产品路径上后者恒 0，`POST /turn` 之后 `GET /tick` 就能看到这两个数涨。
     */
    turnLanding: turnLandingReadout(),
    /**
     * 〔H35·F3〕**这条桥的 main 已排空的落盘收据**（`kind='turn'` 即轮档由 main 写出）。
     * 生命周期路由的桥与 `/turn` 的桥不是同一个实例 ⇒ 这里只看得到本桥自己的收据。
     */
    ioEntries: [...bridge.main.io.entries()],
  };
}

/** 一条生命周期路由的 handler：建桥 → 跑一次外部事件 → 回交 `note`／`weatherReality`／`run`／`wiring`。 */
async function signalRouteHandlerOf(input: {
  readonly entry: { readonly event: ExternalEvent; readonly note: string };
  readonly config: SignalRouteConfig;
  readonly log: (line: string) => void;
  readonly json: (value: unknown) => unknown;
  readonly request: ServiceRequest;
}): Promise<unknown> {
  const { entry, config, log, request } = input;
  const lastSeenAt = Number(request.query['lastSeenAt']);
  const deadline = Number(request.query['deadlineEpochSeconds']);
  const hasDeadline = Number.isFinite(deadline) && deadline > 0;
  // `S2`：`weekStartDay` 由**宿主**给（数据件无登记）⇒ 不给就照实记「缺这一格」，不发明周起始。
  const weekStartRaw = Number(request.query['weekStartDay']);
  const hasWeekStart = Number.isInteger(weekStartRaw) && weekStartRaw >= 0 && weekStartRaw <= 6;
  const bridge = createSignalBridge({
    clock: config.clock,
    log,
    dialogue: config.dialogue,
    // `X3`（`M11`）：`/tick` 也要把时间步片区读回来——「这一拍做了什么／为什么没做」在响应里看得见。
    // `R3`：`self-act` 片区也读回——「自主行动这一拍判了什么／为什么没开口（无料可提等）」在响应里看得见。
    readouts: [DIALOGUE_MODULE_ID, TIME_STEP_MODULE_ID, SELF_ACT_MODULE_ID],
    ...(config.cacheRoot === undefined ? {} : { cacheRoot: config.cacheRoot }),
    ...(config.settlementRoot === undefined ? {} : { settlementRoot: config.settlementRoot }),
    ...(hasDeadline ? { worldDeadlineEpochSeconds: deadline } : {}),
    ...(hasWeekStart ? { weekStartDay: weekStartRaw } : {}),
    ...(config.selfAct === undefined ? {} : { selfAct: config.selfAct }),
  });
  const run = await bridge.run({
    event: entry.event,
    payload: entry.event === 'app.open' && Number.isFinite(lastSeenAt) ? { lastSeenAt } : {},
  });
  const wiring = bridge.main.wiring();
  // 〔H74〕现实同步读数（只在装配给了 `weatherReality` 时出现；不给 ⇒ 响应体逐字不变）。
  const weatherReality = config.weatherReality === undefined ? undefined : await weatherRealityBlockOf(config.weatherReality);
  return input.json({
    note: entry.note,
    ...(weatherReality === undefined ? {} : { weatherReality }),
    ...run,
    wiring: signalRouteWiringOf(wiring, bridge),
  });
}

/**
 * **生命周期事件的入口**（`GET /app/open`／`GET /app/close`／`GET /tick`）：把请求翻成信号交给
 * **同一个** `createWiredMain` 装配去处理。
 * - 三条都是 `GET`：**不动 `WRITE_ACTIONS`**（仍恰 5 条），也不新增业务落盘；
 * - `/app/open` 可带宿主给的 `lastSeenAt`（离线判定用）与 `deadlineEpochSeconds`（世界消息进对话链的截止时刻）；
 *   两者**都不给默认值**（缺 ⇒ 该链路按缺项如实报错或如实不判入睡）；
 * - **世界消息的回应随响应回交**：`dialogueListeners`／`worldReply` 两块直接来自 `WiredMain.wiring()` 与片区
 *   `dialogue` 的读回 —— 「世界说了话 ⇒ 有人接吗」在真实入口上看得见，而不是只在报告里。
 * - **`X2` 键集读数也随响应回交**：`wiring.triggerKeys`／`missingTriggerKeys`／`unlistedTriggerKeys`
 *   直接来自 `WiredMain.wiring()`——「这套装配该交代哪几个键、实际没交代哪几个」在真实入口上看得见。
 */
export function buildSignalRoutes(config: SignalRouteConfig): readonly ServiceRoute[] {
  const json = (value: unknown): unknown => JSON.parse(JSON.stringify(value));
  const log = config.log ?? defaultSignalLog;
  const entries: readonly { readonly method: 'GET'; readonly path: string; readonly event: ExternalEvent; readonly note: string }[] = [
    { method: 'GET', path: '/app/open', event: 'app.open', note: 'app.open＝打开应用（开一轮＋启动回溯：可能产出入睡／复苏两条世界消息，经同一装配进对话链）' },
    { method: 'GET', path: '/app/close', event: 'app.close', note: 'app.close＝关掉应用（收一轮；hibernate 只保存最后在场）' },
    // 〔H39·FA〕**路由名与事件名保留 `tick`**：它们是外部契约（判据 `app/scripts/check-routes.mjs:122` 的探测表、
    // `check-wiring.ts` 的 P4／P5 都以 `GET /tick` 为键，改判据不在本单写域）⇒ 改名登记为待归属。
    // 语义注明：这是**心跳档的一拍**（时间节拍，**不是**定时器），折到既有信号 `s14.time`。
    { method: 'GET', path: '/tick', event: 'tick', note: '心跳档一拍（时间节拍；折到既有信号 s14.time。路由名／事件名沿用旧契约）' },
  ];
  return entries.map((entry) => ({
    method: entry.method,
    path: entry.path,
    handler: (request: ServiceRequest) => signalRouteHandlerOf({ entry, config, log, json, request }),
  }));
}
