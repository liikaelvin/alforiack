/**
 * adapters/weather-reality.ts —— **天气与现实同步**：IP 定位 → 抓 open-meteo → 七名之一 ＋ `source`／`observedAt`
 *
 * ## 所有者裁定（本件的口径来源，逐条落在这里）
 * 1. **上线时 IP 定位一次并缓存**：`http://ip-api.com/json/?fields=status,country,regionName,city,lat,lon,timezone`
 *    （实测可用）；只在「上一条记录还没有 `location`」时才调 ⇒ 不是每拍都打这个限速端点。
 * 2. **每 15 分钟抓一次**：`https://api.open-meteo.com/v1/forecast?...current=weather_code,temperature_2m`；
 *    是否该抓由 {@link planRefresh} 判（**拉取式 TTL**，不起定时器——仓内纪律：世界侧 `scheduleAt` 调用点＝0）。
 * 3. **时间一律用自己的钟**：`observedAt` **只**取 `deps.clock.now().epochSeconds`（`ports/clock.ts`）。
 *    ★ **不取 API 的 `time` 字段**：open-meteo 的 `current.time` 是**15 分钟段的起点**（所有者裁定原话），
 *    拿它当观测时刻会**系统性偏早**。本件的解析只读 `current.weather_code`／`current.temperature_2m`；
 *    `time`／`interval` 两个字段登记在 {@link TIME_FIELDS_IGNORED}，供静态判据核「没读」。
 * 4. **失败／超时 ⇒ 回退本地种子并标 `source='推算'`**：`syncOnce` **永不抛**，失败时返回
 *    `{source:'推算', reason:<可读原因>}`；本地种子那一步由调用方经 `deps.fallback` 注入（本件不读状态文件）。
 *
 * ## 落点（结构，不是锚点三元组）
 * 记录形状见 {@link WxRecord}：**明确不含** `k₀`／`h₀`／`w₀`。原因：`core/init/world-anchor-triple.ts:36`
 * 的 `assertAnchorShape` 对第四个键**真抛**（锚点只许三字段）⇒ 现实同步是锚点的**兄弟件**，不是锚点的第四个字段。
 *
 * ## 数值纪律
 * - `REFRESH_INTERVAL_SECONDS = 900`：**所有者裁定「每 15 分钟」**（简报原话），不是本件自定。
 * - HTTP 超时 `timeoutMs`：**简报与仓库都没有给数** ⇒ 本件**必填、不设默认值**，由调用方给并登记（报告 §五）。
 */

import type { ClockSource } from '../ports/clock.js';
import type { WeatherName } from '../core/shared/weather.js';
import { weatherOfCode } from './wmo-weather-map.js';

/** 记录的版本号（写盘件自描述；读侧认不得就如实说"没有"）。 */
export const WX_RECORD_VERSION = 'wx-reality/1';

/** `source` 的三种取值：现实（抓到了）／推算（回退）／人工（预留位，本单不产生）。 */
export const WX_SOURCES = ['现实', '推算', '人工'] as const;
export type WxSource = (typeof WX_SOURCES)[number];

/** 所有者给的 IP 定位端点（逐字；`fields=` 决定返回哪几列）。 */
export const GEO_ENDPOINT = 'http://ip-api.com/json/?fields=status,country,regionName,city,lat,lon,timezone';

/** 所有者给的天气端点**基址**（纬度／经度按定位结果拼；`current=` 决定拿哪几列）。 */
export const WX_ENDPOINT_BASE = 'https://api.open-meteo.com/v1/forecast';

/**
 * 〔R80〕**历史常量**：15 分钟＝900 秒。产品路径**不再用它判任何事**——两个 TTL 的权威来源是
 * `app/data/wx-refresh.json`（读口 `./wx-refresh-config.ts:loadWxRefreshTtl`）。
 * 保留导出只是为了让 R78／R79 那两份**既有读数脚本**还能跑（它们按名字引用这个数）。
 */
export const REFRESH_INTERVAL_SECONDS = 900;

/** **不读**的响应字段（静态判据用它核「没取 API 的时刻」）；不进记录、不进计算。 */
export const TIME_FIELDS_IGNORED = ['time', 'interval'] as const;

/** 一次定位的结果（拿不到就是 `null`，不猜坐标）。 */
export interface WxLocation {
  readonly lat: number;
  readonly lon: number;
  readonly city: string;
  readonly regionName: string;
  readonly timezone: string;
}

/** 现实同步的**一条记录**（落 `wx-reality.json`；兄弟件，不含锚点三元组）。 */
export interface WxRecord {
  readonly version: string;
  readonly source: WxSource;
  /** **自己的钟**给的观测时刻（epoch 秒）——不是 API 的 `time`。 */
  readonly observedAt: number;
  readonly location: WxLocation | null;
  /**
   * 〔R80〕**上一次定位成功的时刻**（epoch 秒，自家钟）。定位 TTL 拿它判；
   * 旧记录（R78 及以前）没有这个键 ⇒ 读侧退回 `observedAt`（`./wx-refresh.ts:locationAtOf`，唯一可用的时刻，不造值）。
   */
  readonly locationAt?: number;
  /** 〔R80〕**城市变过的那一拍**（epoch 秒，自家钟）：`新 city ≠ 旧 city` 才写这个键。 */
  readonly locationChangedAt?: number;
  /** 〔R80〕变之前的城市（与 `locationChangedAt` 成对；有了才写）。 */
  readonly previousCity?: string | null;
  /** WMO 4677 的 `weather_code`（没抓到 ⇒ `null`）。 */
  readonly code: number | null;
  readonly weather: WeatherName | null;
  readonly temperatureC: number | null;
  /** `source!=='现实'` 时的可读原因（`现实` 时为 `null`）。 */
  readonly reason: string | null;
}

/** HTTP 响应（只声明用到的形状；`fetch` 的全局声明见 `./node-builtins.d.ts`）。 */
export interface WxHttpResponse {
  readonly status: number;
  readonly text: () => Promise<string>;
}

/** 注入的取件口（生产＝Node 全局 `fetch`；判据可注入拒绝／伪造响应）。 */
export type WxFetchText = (url: string, init?: { readonly signal?: unknown }) => Promise<WxHttpResponse>;

/** 回退口径的产出：本地种子算出的天气（算不出 ⇒ `null`）＋可读原因。 */
export interface WxFallback {
  readonly weather: WeatherName | null;
  readonly reason: string;
}

/** `syncOnce` 的全部外部面（一律注入，本件不自己找端点／不自己取钟）。 */
export interface WxRealityDeps {
  readonly fetchText: WxFetchText;
  readonly clock: ClockSource;
  /** 在途超时（毫秒）。**必填**：简报未给数 ⇒ 本件不发明默认值。 */
  readonly timeoutMs: number;
  readonly endpointGeo: string;
  readonly endpointWx: string;
  /** 回退：断网时由调用方按本地种子给出天气（本件不读状态文件）。 */
  readonly fallback: () => WxFallback;
  /**
   * 〔R80〕**本拍已经解析好的定位**（含 `null`＝本拍定位失败／没有旧定位）。
   * - **给了这个键**（哪怕是 `null`）⇒ 定位这一步**归调用方**，本件**不再打**那个限速端点
   *   （`./wx-refresh.ts` 要自己按「定位 TTL」决定打不打、失败时保留旧城市、并判城市变更）；
   * - **不给** ⇒ 老行为原样（上一条没有 `location` 才定位一次）。
   */
  readonly location?: WxLocation | null;
}

/** 把异常翻成可读原因（不吞类型信息）。 */
function describe(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** 天气端点的完整 URL（基址＋定位经纬度＋`current` 两列）。 */
export function wxUrlFor(location: WxLocation, endpointBase: string = WX_ENDPOINT_BASE): string {
  const lat = String(location.lat);
  const lon = String(location.lon);
  return `${endpointBase}?latitude=${lat}&longitude=${lon}&current=weather_code,temperature_2m`;
}

/**
 * 取一次 JSON（**带在途超时**）。非 200 ⇒ 抛；不是合法 JSON ⇒ 抛。
 * 超时用 `AbortSignal.timeout(timeoutMs)`（值由调用方给，见文件头「数值纪律」）。
 */
async function getJson(deps: WxRealityDeps, url: string): Promise<unknown> {
  const response = await deps.fetchText(url, { signal: AbortSignal.timeout(deps.timeoutMs) });
  if (response.status !== 200) throw new Error(`HTTP ${String(response.status)}（${url}）`);
  const text = await response.text();
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new Error(`响应不是合法 JSON（${url}）：${text.slice(0, 120)}`);
  }
}

/** 解析 ip-api 的返回（只认 `status==='success'` 且经纬度是有限数；否则 `null`，**不猜**）。 */
export function parseGeo(payload: unknown): WxLocation | null {
  if (!isRecord(payload)) return null;
  if (payload['status'] !== 'success') return null;
  const lat = payload['lat'];
  const lon = payload['lon'];
  if (typeof lat !== 'number' || !Number.isFinite(lat)) return null;
  if (typeof lon !== 'number' || !Number.isFinite(lon)) return null;
  const str = (key: string): string => (typeof payload[key] === 'string' ? (payload[key] as string) : '');
  return { lat, lon, city: str('city'), regionName: str('regionName'), timezone: str('timezone') };
}

/**
 * 解析 open-meteo 的 `current` 块：**只读 `weather_code` 与 `temperature_2m`**。
 * ★ 不读 `current.time`（它是 15 分钟段起点）／不读 `interval`（见 {@link TIME_FIELDS_IGNORED}）。
 */
export function parseCurrent(payload: unknown): { readonly code: number; readonly temperatureC: number | null } {
  if (!isRecord(payload)) throw new Error('天气响应不是 JSON 对象');
  const current = payload['current'];
  if (!isRecord(current)) throw new Error('天气响应缺 current 块（请求里应带 current=weather_code,temperature_2m）');
  const code = current['weather_code'];
  if (typeof code !== 'number' || !Number.isInteger(code)) {
    throw new Error(`current.weather_code 不是整数，收到 ${String(code)}`);
  }
  const rawTemp = current['temperature_2m'];
  const temperatureC = typeof rawTemp === 'number' && Number.isFinite(rawTemp) ? rawTemp : null;
  return { code, temperatureC };
}

/** IP 定位一次。失败**不抛**（返 `null`）——定位拿不到就是拿不到，不用本机时区／坐标顶。 */
export async function geolocateOnce(deps: WxRealityDeps): Promise<WxLocation | null> {
  try {
    const payload = await getJson(deps, deps.endpointGeo);
    return parseGeo(payload);
  } catch {
    return null;
  }
}

/**
 * 这一拍该不该**刷天气**：**上一条为空**，或**距上次观测 ≥ `ttlSeconds`**。
 * 〔R80〕阈值**必须由调用方给**（唯一来路 `app/data/wx-refresh.json` 的 `weatherTtlSeconds`）——
 * 本件不再自持默认数（`REFRESH_INTERVAL_SECONDS` 只为旧读数脚本保留，不参与判定）。
 */
export function planRefresh(prev: WxRecord | null, nowEpochSeconds: number, ttlSeconds: number): boolean {
  if (!Number.isFinite(ttlSeconds) || ttlSeconds <= 0) {
    throw new Error(`天气 TTL 必须由调用方给正整数（收到 ${String(ttlSeconds)}）：唯一来路 app/data/wx-refresh.json 的 weatherTtlSeconds`);
  }
  if (prev === null) return true;
  return nowEpochSeconds - prev.observedAt >= ttlSeconds;
}

/** 造一条 `推算` 记录（回退的唯一出口；`fallback` 自己抛也不让它把入口带崩）。 */
function fallbackRecord(
  deps: WxRealityDeps,
  observedAt: number,
  location: WxLocation | null,
  reason: string,
): WxRecord {
  let weather: WeatherName | null = null;
  let seedReason = '';
  try {
    const fallback = deps.fallback();
    weather = fallback.weather;
    seedReason = fallback.reason;
  } catch (error) {
    seedReason = `本地种子回退失败：${describe(error)}`;
  }
  const tail = seedReason === '' ? '' : `；${seedReason}`;
  return {
    version: WX_RECORD_VERSION,
    source: '推算',
    observedAt,
    location,
    code: null,
    weather,
    temperatureC: null,
    reason: `${reason}${tail}`,
  };
}

/**
 * **抓一次**（永不抛）：定位（仅在上一条没有定位时）→ 取 `current` 两列 → 映射成七名之一。
 * - 成功 ⇒ `source='现实'`，`observedAt = deps.clock.now()`（**不是** API 的 `time`）；
 * - 任一环节失败／超时／码未定义 ⇒ `source='推算'` ＋ `reason`（并带本地种子给的天气，若调用方能给出）。
 */
export async function syncOnce(prev: WxRecord | null, deps: WxRealityDeps): Promise<WxRecord> {
  const observedAt = deps.clock.now().epochSeconds;
  // 〔R80〕定位这一步：调用方给了 `location` 键（含 null）就**归它**，本件一个请求都不发（见 `WxRealityDeps.location`）。
  const location = deps.location !== undefined ? deps.location : prev?.location ?? (await geolocateOnce(deps));
  if (location === null) {
    return fallbackRecord(deps, observedAt, null, 'IP 定位失败（端点不通／status≠success／经纬度非有限数）');
  }
  try {
    const payload = await getJson(deps, wxUrlFor(location, deps.endpointWx));
    const current = parseCurrent(payload);
    const weather = weatherOfCode(current.code);
    return {
      version: WX_RECORD_VERSION,
      source: '现实',
      observedAt,
      location,
      code: current.code,
      weather,
      temperatureC: current.temperatureC,
      reason: null,
    };
  } catch (error) {
    return fallbackRecord(deps, observedAt, location, `天气抓取失败：${describe(error)}`);
  }
}

/** 校验一条记录的形状（读盘侧用；不合法**真抛**，由读侧翻成 `present:false`＋原因）。 */
export function assertWxRecord(value: unknown): WxRecord {
  if (!isRecord(value)) throw new Error('记录不是 JSON 对象');
  if (value['version'] !== WX_RECORD_VERSION) throw new Error(`版本不是 ${WX_RECORD_VERSION}：${String(value['version'])}`);
  const source = value['source'];
  if (typeof source !== 'string' || !(WX_SOURCES as readonly string[]).includes(source)) {
    throw new Error(`source 不在 ${WX_SOURCES.join('／')} 之内：${String(source)}`);
  }
  const observedAt = value['observedAt'];
  if (typeof observedAt !== 'number' || !Number.isInteger(observedAt)) throw new Error(`observedAt 不是整数秒：${String(observedAt)}`);
  const weather = value['weather'];
  if (weather !== null && typeof weather !== 'string') throw new Error('weather 既不是 null 也不是字符串');
  const code = value['code'];
  if (code !== null && (typeof code !== 'number' || !Number.isInteger(code))) throw new Error('code 既不是 null 也不是整数');
  const temperatureC = value['temperatureC'];
  if (temperatureC !== null && (typeof temperatureC !== 'number' || !Number.isFinite(temperatureC))) {
    throw new Error('temperatureC 既不是 null 也不是有限数');
  }
  const location = value['location'];
  if (location !== null && parseGeo({ status: 'success', ...(isRecord(location) ? location : {}) }) === null) {
    throw new Error('location 既不是 null，也不是含有限经纬度的块');
  }
  const reason = value['reason'];
  if (reason !== null && typeof reason !== 'string') throw new Error('reason 既不是 null 也不是字符串');
  // 〔R80〕三个可选键（只有 R80 起才写；旧记录没有它们也合法 ⇒ `undefined` 放行，写了就必须对）
  const locationAt = value['locationAt'];
  if (locationAt !== undefined && (typeof locationAt !== 'number' || !Number.isInteger(locationAt))) {
    throw new Error(`locationAt 若在，必须是整数秒：${String(locationAt)}`);
  }
  const locationChangedAt = value['locationChangedAt'];
  if (locationChangedAt !== undefined && (typeof locationChangedAt !== 'number' || !Number.isInteger(locationChangedAt))) {
    throw new Error(`locationChangedAt 若在，必须是整数秒：${String(locationChangedAt)}`);
  }
  const previousCity = value['previousCity'];
  if (previousCity !== undefined && previousCity !== null && typeof previousCity !== 'string') {
    throw new Error('previousCity 若是给了，必须是字符串或 null');
  }
  if (locationChangedAt !== undefined && previousCity === undefined) {
    throw new Error('locationChangedAt 与 previousCity 必须成对出现（城市变更要留下旧城市）');
  }
  return value as unknown as WxRecord;
}
