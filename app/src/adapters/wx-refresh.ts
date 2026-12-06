/**
 * adapters/wx-refresh.ts —— **抓取接在写入侧**：`/turn` 开头那一步 **refresh-if-stale**
 *
 * ## 为什么要有这个文件（R78 的病根）
 * R77 把 `/turn` 的世界行做成「每轮现算、只读盘、**不触网**」——呈现与抓取分离是对的，
 * 但分离之后**没有任何人负责抓**：`<cacheRoot>/wx-reality.json` 只有 `/app/open`／`/tick` 那条读数口会写，
 * 只跑 `/turn` 的产品实例上它永远是空的或停在旧值。本件把「写入侧的抓」补齐：
 *
 * ```
 * 读 wx-reality.json ⇒ 判两个 TTL ⇒（该抓才抓）⇒ syncOnce ⇒ writeWxRecord
 * ```
 *
 * ## 〔R80〕两个 TTL 分开（所有者裁定逐字：「天气15分钟，城市1小时。」）
 * R78 的判定是「天气过期（900 秒）**或**上一条没有 location」⇒ **一旦有 location 就永不再定位**
 * ⇒ 用户换城市后世界永远停在旧城市。R80 拆成两个**互相独立**的判定：
 *
 * | 判定 | 口径 | 阈值来源 |
 * |---|---|---|
 * | {@link shouldRefreshWeather} | 无记录／距上次观测 ≥ 天气 TTL | `app/data/wx-refresh.json:weatherTtlSeconds`（900） |
 * | {@link shouldRefreshLocation} | 无 location／距上次定位 ≥ 定位 TTL | `app/data/wx-refresh.json:locationTtlSeconds`（3600） |
 *
 * **两个数只来自数据件**（读口 `./wx-refresh-config.ts`）；本件与 `./weather-reality.ts` 里**没有**字面量 TTL。
 * 一次 `/turn` 可能只刷天气（不动 IP ⇒ 不打那个限速端点）、只刷定位、或两者都刷。
 * 注：**重新定位成功时天气一定跟着重抓一次**（天气是按经纬度取的，换了城市旧天气就不属于这个城市）；
 * 反过来「只刷天气、不动定位」才是常态（定位 1 小时、天气 15 分钟）。
 *
 * ## 〔R80〕城市变更当事件（不许静默改）
 * 新定位的 `city ≠ 旧 city` ⇒
 * a) 记录里写 `locationChangedAt` ＋ `previousCity`（`weather-reality.ts:WxRecord` 的新增可选键）；
 * b) **发一条事件** `{kind:'location-changed', from, to, at}` —— 走**既有事件入口**：
 *    入口的 `log` 事件流（`ui-api.ts` 的 `config.log ?? defaultSignalLog`，与 `createSignalBridge` 同一条），
 *    并原样回交读数 `readings.wxRefresh.event`（**事件原文**，不是转述）。
 *    为什么不塞进既有队列：`entry-pipeline.ts` 的甲案交付队列条目形状是 `{at,text,memoryId}`（没有 `kind`，
 *    且它由 `core/refresh.ts:settle` 在结算区间里产出，外部往队列里塞会改「结算」的语义）；
 *    `core/world/time-trace.ts` 的只增件是**固定五键**的链账本；`core/events.ts` 的信号清单是**19 条固定 id**。
 *    三者都不能装 `{kind,from,to,at}` 而不改它们的既有不变量 ⇒ 本单只用入口既有的 `log` 流，**不新造队列／文件／信号**。
 * c) 读数里出一格 `locationChanged = {from,to}`（窗口能看）。
 *
 * ## 〔R80〕定位失败**不覆盖**旧 location
 * `geolocateOnce` 返 `null` ⇒ 沿用上一条记录的 `location`（保留上次已知城市），只在读数 `gap`／记录的 `reason` 里留一行缺口。
 *
 * ## 口径（一律沿用既有件，本件一个数都不新造）
 * - **`observedAt` 只用自家钟**：`syncOnce` 取 `deps.clock.now().epochSeconds`，本件不碰；
 * - **失败永不抛**：`syncOnce` 本身不抛；写盘失败也只记 `writeError`／`gap`（`/turn` 不许 500）；
 * - **超时必填**：本件**不设默认值**（`weather-reality.ts` 文件头「数值纪律」第 3 条）——
 *   `refreshWxIfStale` 缺 `timeoutMs` 当场抛并点名；装配没给 ⇒ `/turn` 那一步记 gap、不抓（{@link refreshWxAtTurnStart}）。
 *
 * ## 分层（core 不触网）
 * 网络调用全在本目录（adapters）；`core/**` 里对这个文件**零 import**。
 */

import type { ClockSource } from '../ports/clock.js';
import type { WeatherName } from '../core/shared/weather.js';
import {
  GEO_ENDPOINT,
  WX_ENDPOINT_BASE,
  geolocateOnce,
  planRefresh,
  syncOnce,
  type WxFallback,
  type WxFetchText,
  type WxLocation,
  type WxRecord,
  type WxSource,
} from './weather-reality.js';
import { readWxRecord, writeWxRecord } from './weather-reality-store.js';
import { loadWxRefreshTtl, WX_REFRESH_TTL_FILE, type WxRefreshTtl } from './wx-refresh-config.js';
import { readWeatherSyncSetting, seedFallbackOf } from './ui-api-wx.js';

/** 抓取的两类请求计数（判据靠它证明「这一轮到底抓没抓、抓了几次」）。 */
export interface WxFetchCounts {
  /** IP 定位（限速端点）被调了几次。 */
  readonly geo: number;
  /** 天气端点被调了几次。 */
  readonly weather: number;
  readonly total: number;
}

/** 〔R80〕城市变更事件原文（`kind`／`from`／`to`／`at` 逐字照简报）。 */
export interface WxLocationEvent {
  readonly kind: 'location-changed';
  readonly from: string;
  readonly to: string;
  /** 发现变更的那一拍（自家钟，epoch 秒）。 */
  readonly at: number;
}

/** 装配给 `/turn` 的抓取配置（**不给 ⇒ 不抓**：门禁／旧装配保持零外网）。 */
export interface WxRefreshAssembly {
  /** 在途超时（毫秒）。**必填**：缺 ⇒ {@link refreshWxIfStale} 抛并点名，本层不发明默认值。 */
  readonly timeoutMs?: number;
  readonly fetchText?: WxFetchText;
  readonly endpointGeo?: string;
  readonly endpointWx?: string;
  /** 〔R80〕两个 TTL 的数据件路径（缺省＝`app/data/wx-refresh.json`；判据用沙盒时换它）。 */
  readonly ttlFile?: string;
}

/** `refreshWxIfStale` 的全部外部面（路径／钟／超时全由调用方给）。 */
export interface WxRefreshConfig extends WxRefreshAssembly {
  readonly clock: ClockSource;
  readonly cacheRoot: string;
  /** 状态文件（**只读**：回退时按本地种子给天气）。 */
  readonly statePath: string;
  /** 〔H76〕同步开关（缺省＝开，判定在 `ui-api-wx.ts:readWeatherSyncSetting`）。`false` ⇒ 零外网。 */
  readonly weatherSync?: boolean;
  readonly timeoutMs: number;
  /** 〔R80〕**事件出口**（入口的 `log` 流）；不给 ⇒ 事件只回读数（读数里能看，不静默）。 */
  readonly emitEvent?: (event: WxLocationEvent) => void;
  /** 〔R80〕已经读好的两个 TTL（判据用；不给 ⇒ 按 `ttlFile` 现读数据件）。 */
  readonly ttl?: WxRefreshTtl;
}

/** 一步刷新的读数（**键集固定**；没抓也返读数，`skipped` 写明为什么）。 */
export interface WxRefreshReading {
  /** 本拍**没抓**的可读原因（抓了就 `null`）。 */
  readonly skipped: string | null;
  readonly refreshed: boolean;
  /** 抓之前的 `observedAt`（没有记录 ⇒ `null`）。 */
  readonly observedAtBefore: number | null;
  /** 抓之后的 `observedAt`（＝自家钟；没抓 ⇒ 沿用旧值）。 */
  readonly observedAt: number | null;
  readonly source: WxSource | null;
  readonly weather: WeatherName | null;
  readonly location: WxLocation | null;
  /** 这一拍的 `location` 是**新打的**还是沿用上一条记录的（`'kept'`／`'fetched'`／`null`＝没有）。 */
  readonly locationFrom: 'kept' | 'fetched' | null;
  /** 〔R80〕两个判定各自的结果（**互相独立**：只刷天气时 `location=false`）。`null`＝这一拍根本判不出（装配没给／配置不全）。 */
  readonly due: { readonly weather: boolean | null; readonly location: boolean | null };
  /** 〔R80〕这一拍用的两个 TTL（值＋**来路**；读数里可核「不是写死的」）。`null`＝这一拍没读到数据件（不拿 0 顶）。 */
  readonly ttl: { readonly weatherSeconds: number | null; readonly locationSeconds: number | null; readonly path: string };
  /** 〔R80〕城市变更的窗口格：无变更 ⇒ `null`。 */
  readonly locationChanged: { readonly from: string; readonly to: string } | null;
  /** 〔R80〕发出去的那条事件原文（无变更 ⇒ `null`）。 */
  readonly event: WxLocationEvent | null;
  readonly fetches: WxFetchCounts;
  readonly path: string;
  /** 失败／回退的一行缺口（`/turn` 读数与日志都靠它）；没有 ⇒ `null`。 */
  readonly gap: string | null;
  readonly writeError: string | null;
  /** 记录自带的 `reason`（`source='推算'` 时的可读原因）。 */
  readonly reason: string | null;
}

function describe(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * **超时必填**（本件唯一一处会抛的地方，且抛在动手之前）。
 * 「缺就报缺，不许设默认」——简报与仓库都没有给数（`weather-reality.ts` 文件头「数值纪律」）。
 */
export function requireTimeoutMs(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    throw new Error(`现实同步（/turn 抓取）：timeoutMs 必填（收到 ${String(value)}）——简报与仓库都没有给数，本件不设默认值`);
  }
  return value;
}

/**
 * 〔R80〕**该不该刷天气**：无记录／距上次观测 ≥ 天气 TTL。
 * 阈值**必由调用方给**（唯一来路 `app/data/wx-refresh.json:weatherTtlSeconds`）⇒ 本函数只是 `planRefresh` 的具名别名，
 * 让「两个判定分开」在代码里各有一个名字（读数与报告都按这两个名字说话）。
 */
export function shouldRefreshWeather(prev: WxRecord | null, nowEpochSeconds: number, weatherTtlSeconds: number): boolean {
  return planRefresh(prev, nowEpochSeconds, weatherTtlSeconds);
}

/**
 * 〔R80〕**上一次定位是什么时候**：优先 `locationAt`（R80 起写的）；旧记录没有这个键 ⇒ 退回 `observedAt`
 * （当时那一拍的观测时刻就是唯一能追到的定位时刻，不造新值）。没有 location ⇒ `null`。
 */
export function locationAtOf(prev: WxRecord | null): number | null {
  if (prev === null || prev.location === null) return null;
  return prev.locationAt ?? prev.observedAt;
}

/** 〔R80〕**该不该重新定位**：无 location／距上次定位 ≥ 定位 TTL。 */
export function shouldRefreshLocation(prev: WxRecord | null, nowEpochSeconds: number, locationTtlSeconds: number): boolean {
  if (!Number.isFinite(locationTtlSeconds) || locationTtlSeconds <= 0) {
    throw new Error(`定位 TTL 必须由调用方给正整数（收到 ${String(locationTtlSeconds)}）：唯一来路 app/data/wx-refresh.json 的 locationTtlSeconds`);
  }
  const at = locationAtOf(prev);
  if (at === null) return true;
  return nowEpochSeconds - at >= locationTtlSeconds;
}

/**
 * 兼容口（R78 的读数脚本按这个名字断言「空／过期／无 location ⇒ 该抓」）：
 * ＝{@link shouldRefreshWeather} **或** {@link shouldRefreshLocation}。
 * `ttl` 不给 ⇒ 现读数据件（**不是**代码里的默认数）。
 */
export function needsRefresh(prev: WxRecord | null, nowEpochSeconds: number, ttl: WxRefreshTtl = loadWxRefreshTtl()): boolean {
  return shouldRefreshWeather(prev, nowEpochSeconds, ttl.weatherSeconds)
    || shouldRefreshLocation(prev, nowEpochSeconds, ttl.locationSeconds);
}

/** 包一层计数（**先记数再发**：发出去就计数，失败也算动过网络）。 */
function countingFetchOf(inner: WxFetchText | undefined, geoEndpoint: string, counts: { geo: number; weather: number }): WxFetchText {
  const send = inner ?? ((url: string, init?: { readonly signal?: unknown }) => fetch(url, init));
  return async (url, init) => {
    if (url === geoEndpoint) counts.geo += 1;
    else counts.weather += 1;
    return send(url, init);
  };
}

const EMPTY_COUNTS: WxFetchCounts = { geo: 0, weather: 0, total: 0 };

/** 这一拍的 TTL 读数格（没抓时也要能读到「用的是哪两个数、从哪来」）。 */
function ttlViewOf(ttl: WxRefreshTtl | null): WxRefreshReading['ttl'] {
  return {
    weatherSeconds: ttl === null ? null : ttl.weatherSeconds,
    locationSeconds: ttl === null ? null : ttl.locationSeconds,
    path: ttl === null ? WX_REFRESH_TTL_FILE : ttl.path,
  };
}

/** 一条「没抓」的读数（照旧把盘上现状原样带出）。 */
function notFetchedReading(input: {
  readonly skipped: string;
  readonly record: WxRecord | null;
  readonly path: string;
  readonly ttl: WxRefreshTtl | null;
  readonly due: { readonly weather: boolean | null; readonly location: boolean | null };
  readonly gap?: string | null;
}): WxRefreshReading {
  const { record } = input;
  return {
    skipped: input.skipped,
    refreshed: false,
    observedAtBefore: record?.observedAt ?? null,
    observedAt: record?.observedAt ?? null,
    source: record?.source ?? null,
    weather: record?.weather ?? null,
    location: record?.location ?? null,
    locationFrom: record?.location == null ? null : 'kept',
    due: input.due,
    ttl: ttlViewOf(input.ttl),
    locationChanged: null,
    event: null,
    fetches: EMPTY_COUNTS,
    path: input.path,
    gap: input.gap ?? null,
    writeError: null,
    reason: record?.reason ?? null,
  };
}

/**
 * **抓一次（若该抓）**：读旧记录 → 判两个 TTL →（定位到点才打定位端点）→ `syncOnce` → 判城市变更 → 写回。
 *
 * - **永不因网络失败而抛**：`syncOnce` 自己降级成 `source='推算'`＋`reason`；写盘失败记 `writeError`／`gap`；
 * - **定位失败不覆盖旧位置**：`geolocateOnce` 返 `null` ⇒ 沿用上一条的 `location`，`gap` 留一行；
 * - **只在一处抛**：`timeoutMs` 缺／非法（{@link requireTimeoutMs}）与 TTL 数据件缺／坏（`loadWxRefreshTtl`），都在动手之前。
 */
export async function refreshWxIfStale(config: WxRefreshConfig): Promise<WxRefreshReading> {
  const timeoutMs = requireTimeoutMs(config.timeoutMs);
  const ttl = config.ttl ?? loadWxRefreshTtl(config.ttlFile ?? WX_REFRESH_TTL_FILE);
  const started: { geo: number; weather: number } = { geo: 0, weather: 0 };
  const read = readWxRecord(config.cacheRoot);
  const path = read.path;
  const now = config.clock.now().epochSeconds;
  const before = read.record?.observedAt ?? null;
  const previousLocation = read.record?.location ?? null;
  const previousCity = previousLocation === null ? null : previousLocation.city;
  const sync = readWeatherSyncSetting(config);
  const due = {
    weather: shouldRefreshWeather(read.record, now, ttl.weatherSeconds),
    location: shouldRefreshLocation(read.record, now, ttl.locationSeconds),
  };
  if (!sync.enabled) {
    return notFetchedReading({
      skipped: `同步关闭（weatherSync=false）：不发起任何外网请求${sync.reason === null ? '' : `；${sync.reason}`}`,
      record: read.record, path, ttl, due,
    });
  }
  if (!due.weather && !due.location) {
    const locationAt = locationAtOf(read.record) ?? now;
    return notFetchedReading({
      // 措辞与 R78 的读数判据兼容（旧脚本断言的子串是「TTL 未到」）；两个数各写各的，一眼能看出是**两个** TTL。
      skipped: `TTL 未到（两个都未到：天气 ${String(now - (before ?? now))} 秒 < ${String(ttl.weatherSeconds)} 秒；定位 ${String(now - locationAt)} 秒 < ${String(ttl.locationSeconds)} 秒；且有 location）`,
      record: read.record, path, ttl, due,
    });
  }
  const fetchText = countingFetchOf(config.fetchText, config.endpointGeo ?? GEO_ENDPOINT, started);
  const fallback: () => WxFallback = seedFallbackOf(config.statePath);
  // ── 〔R80〕定位：**只有定位到点才打那个限速端点**；失败**不覆盖**旧 location ──
  let location: WxLocation | null = previousLocation;
  let locationFrom: 'kept' | 'fetched' | null = previousLocation === null ? null : 'kept';
  let locationGap: string | null = null;
  if (due.location) {
    const fetched = await geolocateOnce({
      fetchText,
      clock: config.clock,
      timeoutMs,
      endpointGeo: config.endpointGeo ?? GEO_ENDPOINT,
      endpointWx: config.endpointWx ?? WX_ENDPOINT_BASE,
      fallback,
    });
    if (fetched === null) {
      locationGap = `定位失败（IP 定位端点不可达或返回不合法）⇒ 保留上次已知城市：${previousCity ?? '（没有旧定位）'}`;
    } else {
      location = fetched;
      locationFrom = 'fetched';
    }
  }
  let record: WxRecord;
  try {
    record = await syncOnce(read.record, {
      fetchText,
      clock: config.clock,
      timeoutMs,
      endpointGeo: config.endpointGeo ?? GEO_ENDPOINT,
      endpointWx: config.endpointWx ?? WX_ENDPOINT_BASE,
      fallback,
      // 定位这一步已归本件（含「失败就沿用旧城市」）⇒ 告诉 `syncOnce` 别再打一次定位端点。
      location,
    });
  } catch (error) {
    const gap = [locationGap, `现实同步抓取失败（回退推算）：${describe(error)}`].filter((row): row is string => row !== null).join('；');
    return {
      skipped: null, refreshed: false, observedAtBefore: before, observedAt: before,
      source: read.record?.source ?? null, weather: read.record?.weather ?? null,
      location: read.record?.location ?? null, locationFrom: null,
      due, ttl: ttlViewOf(ttl), locationChanged: null, event: null,
      fetches: { ...started, total: started.geo + started.weather },
      path, gap, writeError: null, reason: read.record?.reason ?? null,
    };
  }
  // ── 〔R80〕城市变更**当事件**：新定位的 city ≠ 旧 city（旧 city 缺 ⇒ 不算变更：那是「第一次有了城市」） ──
  const nextCity = record.location === null ? null : record.location.city;
  const changed = locationFrom === 'fetched' && previousCity !== null && nextCity !== null && previousCity !== nextCity;
  const event: WxLocationEvent | null = changed ? { kind: 'location-changed', from: previousCity, to: nextCity, at: now } : null;
  const nextRecord: WxRecord = {
    ...record,
    // 定位时刻只在「这一拍真拿到定位」时推进；沿用旧定位 ⇒ 原样留着（旧记录没有就退回它的 observedAt）。
    ...(locationFrom === 'fetched'
      ? { locationAt: now }
      : read.record !== null && read.record.location !== null
        ? { locationAt: locationAtOf(read.record) ?? read.record.observedAt }
        : {}),
    ...(event === null ? {} : { locationChangedAt: now, previousCity: event.from }),
  };
  let writeError: string | null = null;
  try {
    writeWxRecord(config.cacheRoot, nextRecord);
  } catch (error) {
    writeError = describe(error);
  }
  if (event !== null) {
    try {
      config.emitEvent?.(event);
    } catch {
      // 事件出口（入口的 log）自己抛也不许把一拍带崩：事件原文仍在读数 `event` 里。
    }
  }
  const gap = [
    locationGap,
    nextRecord.source === '推算' ? `现实同步回退（source=推算）：${nextRecord.reason ?? '未给原因'}` : null,
    writeError === null ? null : `记录写盘失败（读数仍是本次抓到的）：${writeError}`,
  ].filter((row): row is string => row !== null).join('；');
  return {
    skipped: null,
    refreshed: true,
    observedAtBefore: before,
    observedAt: nextRecord.observedAt,
    source: nextRecord.source,
    weather: nextRecord.weather,
    location: nextRecord.location,
    locationFrom,
    due,
    ttl: ttlViewOf(ttl),
    locationChanged: event === null ? null : { from: event.from, to: event.to },
    event,
    fetches: { ...started, total: started.geo + started.weather },
    path,
    gap: gap === '' ? null : gap,
    writeError,
    reason: nextRecord.reason,
  };
}

/** `/turn` 装配侧的入参（`wxRefresh` **不给 ⇒ 不抓**：既有门禁／脚本保持零外网）。 */
export interface WxTurnRefreshDeps {
  readonly clock: ClockSource;
  readonly cacheRoot: string;
  readonly statePath: string;
  readonly weatherSync?: boolean;
  readonly wxRefresh?: WxRefreshAssembly;
  /** 〔R80〕**既有事件入口**：入口的 `log` 流（`ui-api.ts` 的 `config.log ?? defaultSignalLog`）。 */
  readonly log?: (line: string) => void;
}

/** 没抓（也没打算抓）时的一条读数：`skipped` 必须说清是「装配没给」还是「配置不全」。 */
function skippedReading(cacheRoot: string, note: string, ttl: WxRefreshTtl | null, due: { weather: boolean | null; location: boolean | null }): WxRefreshReading {
  const read = readWxRecord(cacheRoot);
  return notFetchedReading({ skipped: note, record: read.record, path: read.path, ttl, due });
}

/**
 * **`/turn` 开头那一步**（本件的产品调用点）：**永不抛**——装配没给／超时没配／数据件缺／抓取失败都只进读数与 `gap`，
 * 一轮对话照常（`/turn` 不许因为世界侧的网而 500）。
 */
export async function refreshWxAtTurnStart(deps: WxTurnRefreshDeps): Promise<WxRefreshReading> {
  if (deps.wxRefresh === undefined) {
    return skippedReading(deps.cacheRoot, '装配未给 wxRefresh：/turn 不抓（抓取入口仍是 /app/open 与 /tick 的读数口）', null, { weather: null, location: null });
  }
  try {
    const config: WxRefreshConfig = {
      clock: deps.clock,
      cacheRoot: deps.cacheRoot,
      statePath: deps.statePath,
      timeoutMs: requireTimeoutMs(deps.wxRefresh.timeoutMs),
      ...(deps.weatherSync === undefined ? {} : { weatherSync: deps.weatherSync }),
      ...(deps.wxRefresh.fetchText === undefined ? {} : { fetchText: deps.wxRefresh.fetchText }),
      ...(deps.wxRefresh.endpointGeo === undefined ? {} : { endpointGeo: deps.wxRefresh.endpointGeo }),
      ...(deps.wxRefresh.endpointWx === undefined ? {} : { endpointWx: deps.wxRefresh.endpointWx }),
      ...(deps.wxRefresh.ttlFile === undefined ? {} : { ttlFile: deps.wxRefresh.ttlFile }),
      // 〔R80〕事件走**入口既有的 `log` 流**（不新造队列／文件／信号）：一行原文，窗口与日志都能看。
      ...(deps.log === undefined ? {} : { emitEvent: (event: WxLocationEvent) => deps.log?.(`[wx] 城市变更事件 ${JSON.stringify(event)}`) }),
    };
    return await refreshWxIfStale(config);
  } catch (error) {
    return skippedReading(deps.cacheRoot, `配置不全 ⇒ 本拍不抓：${describe(error)}`, null, { weather: null, location: null });
  }
}
