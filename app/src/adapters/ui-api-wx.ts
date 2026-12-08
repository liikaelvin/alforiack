/**
 * adapters/ui-api-wx.ts —— **现实同步的读数口**（`/app/open`／`/tick` 的 `weatherReality` 块由它产出）
 *
 * ## 它做什么（三件，都不抛）
 * 1. 读上一条记录（`<cacheRoot>/wx-reality.json`，见 `./weather-reality-store.ts`）；
 * 2. 按 TTL 判该不该抓（`planRefresh`：空或距上次 ≥900 秒）；该抓就 `syncOnce`（失败自动降级 `source='推算'`）；
 * 3. 抓完**写回**该记录，并把一份**读数**交给入口（`source`／`observedAt`／`weather`／`temperatureC`／`location`／
 *    `code`／`stale`／`reason`／`path`）。
 *
 * ## 为什么入口不能 500
 * `app/scripts/check-routes.mjs` 的 R4 是「零 500」；而网络是外部面（可能断、可能慢）⇒ 本件**任何分支都返读数**：
 * 读不到记录 ⇒ 照抓（抓不到就是 `推算`）；写盘失败 ⇒ 读数里带 `writeError`，不把 `/app/open` 带崩。
 *
 * ## 数值登记（**不自定**）
 * - 15 分钟＝`app/data/wx-refresh.json` 的 `weatherTtlSeconds`（〔R80〕**只来自数据件**；
 *   读口 `./wx-refresh-config.ts:loadWxRefreshTtl`；`weather-reality.ts:REFRESH_INTERVAL_SECONDS` 已不参与判定）；
 * - HTTP 超时 `PRODUCT_HTTP_TIMEOUT_MS`：**简报与仓库都没有给数**（`此处缺依据`）⇒ 本件给一个**产品暂定值**并在
 *   `app/reports/h74-weather-sync.md` §五 登记为「团队暂定·待所有者裁定」；调用方可经 `timeoutMs` 覆盖。
 *
 * ## H75 惯性裁决（断网回退走马尔可夫）／H76 恢复判据＋同步开关
 * `syncOnce` 之后加了一段**读数侧裁决**（不改 `./weather-reality.ts`：H74 的 C3 静态扫描它、C1b/C5 逐字比记录）：
 * - 抓到现实 ⇒ `absorbRealFetch`：稳态／冷启动**直接落地现实**（不变）；从推算回来按**矩阵可达性**判
 *   —— `p(现实|当前)` 不低于阈值 ⇒ **同一拍直接切**；概率极低 ⇒ 沿矩阵最短路径**分几步过渡**
 *   （记录改写为 `推算`＋链上天气，读数带 `recovery{remaining,realWeather}`、`reason` 写「分步过渡…还需 n 步」）；
 * - 没抓到（含定位失败）⇒ `applyOffline`：**不再把种子结果当落地值**，链以「最后一次真实天气」为初始态推进
 *   （无则退回种子天气；全无则 `weather:null`，不猜）。
 * 矩阵与阈值全仓只在一处：`./weather-inertia.ts`（**团队构造·文档未载·保底**）。
 *
 * ## 〔H76〕用户开关 `weatherSync`（默认**开**）
 * - `true`／缺省 ⇒ 现行为（照 `planRefresh`／`syncOnce` 走真网络）；
 * - `false` ⇒ **整条 `syncOnce` 不调用**、`planRefresh` 也不调 ⇒ IP／天气端点**一次都不发**，
 *   全走本地（马尔可夫／种子），落地记录强制 `source='推算'`、`code`／`temperatureC` 置 `null`，
 *   `reason` 以「同步关闭（本地推算）」开头，读数 `source='推算'`。
 * - 与装配开关 `weatherRealityEnabled`（`./ui-api-all.ts`，缺省**不挂** ⇒ 读数块整块不出现）是**两级门**，互不替代。
 */

import { initialWeather, weatherStaticWeights } from '../core/shared/weather.js';
import type { WeatherName } from '../core/shared/weather.js';
import type { ClockSource } from '../ports/clock.js';
import { rmSync } from 'node:fs';
import { join } from 'node:path';
import { readWorldShape } from './world-store.js';
import {
  absorbRealFetch,
  applyOffline,
  convergenceNoteOf,
  initialStateOf,
  readInertiaState,
  writeInertiaState,
  type InertiaState,
} from './weather-inertia.js';
import {
  GEO_ENDPOINT,
  WX_ENDPOINT_BASE,
  WX_RECORD_VERSION,
  planRefresh,
  syncOnce,
  type WxFallback,
  type WxFetchText,
  type WxLocation,
  type WxRecord,
  type WxSource,
} from './weather-reality.js';
import { loadWxRefreshTtl } from './wx-refresh-config.js';
import { WX_RECORD_FILE, readWxRecord, writeWxRecord } from './weather-reality-store.js';

/**
 * 入口一次取数的在途超时（毫秒）。**此处缺依据**：简报未给数，取值为团队暂定。
 * 〔2026-12-08〕4s → 8s：实测冷 TLS 握手＋换网络（关 VPN 后重连）常常超过 4s，
 * 会让天气那一次被判「断网」⇒ 界面显示「（推算）」。天气不是实时交互，等久一点比误报推算好。
 */
export const PRODUCT_HTTP_TIMEOUT_MS = 8000;

/** 读数口需要的配置（端点／取件／超时都可注入 ⇒ 判据不依赖真网络）。 */
export interface WeatherRealityConfig {
  readonly clock: ClockSource;
  /** 缓存根（产品传入 `MAIN_CACHE_ROOT`；判据指到 `_tmp/**`）。 */
  readonly cacheRoot: string;
  /** 状态文件路径（**只读**：仅用于断网时按本地种子推算天气）。 */
  readonly statePath: string;
  readonly timeoutMs?: number;
  readonly fetchText?: WxFetchText;
  readonly endpointGeo?: string;
  readonly endpointWx?: string;
  /**
   * 〔H76〕**用户开关**：是否同步现实天气。缺省 ⇒ {@link WEATHER_SYNC_DEFAULT}（＝开，见 {@link readWeatherSyncSetting}）。
   * `false` ⇒ 不调 `planRefresh`／`syncOnce`，IP／天气端点零请求，全走本地并标 `source='推算'`。
   * 非布尔值（配置写坏）⇒ 按缺省处理，并在读数 `reason` 里如实写明（不抛）。
   */
  readonly weatherSync?: boolean;
}

/**
 * 〔H76〕设置项 `weatherSync` 的**缺省值**：开（所有者口径「默认建议开」）。
 * 登记：本仓**没有设置子系统**（`app/src` 全树 `settings|Settings` 零命中），故「用户开关」落成
 * **配置字段**（先例＝装配期开关 `AllRoutesConfig.weatherRealityEnabled`）；「用户可持久编辑」不在本件能力内。
 */
export const WEATHER_SYNC_DEFAULT = true;

/** 〔H76〕设置项在配置里的键名（读数与文档共用这一处字面）。 */
export const WEATHER_SYNC_SETTING_KEY = 'weatherSync' as const;

/** 读 `weatherSync` 的结论：生效值 ＋ 来源（配置／缺省）＋ 写坏时的可读原因（不抛）。 */
export interface WeatherSyncSetting {
  readonly enabled: boolean;
  readonly source: 'config' | 'default';
  readonly reason: string | null;
}

/** 〔H76〕从配置读 `weatherSync`：布尔 ⇒ 照用；缺省／非布尔 ⇒ {@link WEATHER_SYNC_DEFAULT} ＋ 原因。 */
export function readWeatherSyncSetting(config: { readonly weatherSync?: unknown }): WeatherSyncSetting {
  const raw = config.weatherSync;
  if (raw === undefined || raw === null) {
    return { enabled: WEATHER_SYNC_DEFAULT, source: 'default', reason: null };
  }
  if (typeof raw === 'boolean') return { enabled: raw, source: 'config', reason: null };
  return {
    enabled: WEATHER_SYNC_DEFAULT,
    source: 'default',
    reason: `配置项 ${WEATHER_SYNC_SETTING_KEY}=${String(raw)} 不是布尔值，按缺省（${String(WEATHER_SYNC_DEFAULT)}）处理`,
  };
}

/** 分步过渡的读数（只在「概率极低 ⇒ 分几步」的过渡期出现；**不是**记录字段）。 */
export interface WeatherRecoveryView {
  /** 还需几步才切回现实（本拍之后）。 */
  readonly remaining: number;
  /** 正在过渡到的现实天气（这一拍抓到的那个）。 */
  readonly realWeather: WeatherName | null;
}

/** 交给入口的读数（键集固定；`null` ＝如实「没有」，不是 0／空串）。 */
export interface WeatherRealityReadout {
  readonly source: WxSource | null;
  /** **自己的钟**给的观测时刻（epoch 秒）；不是 open-meteo 的 `time`。 */
  readonly observedAt: number | null;
  readonly weather: WeatherName | null;
  readonly temperatureC: number | null;
  readonly location: WxLocation | null;
  readonly code: number | null;
  readonly stale: boolean;
  readonly refreshed: boolean;
  readonly reason: string | null;
  readonly path: string;
  readonly writeError?: string;
  /** 分步过渡进行中的读数（无过渡时不出现；`reason` 里的「还需 n 步」与它同源）。〔H76〕`k` 已废。 */
  readonly recovery?: WeatherRecoveryView | null;
}

function describe(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * 回退口径：**本地种子** ⇒ `initialWeather(seed, 静态概率表)`。
 * 种子取自状态文件的 `world` 块（`readWorldShape`）；没有种子 ⇒ `weather:null` ＋ 可读原因（**不猜**）。
 * 权重用资产的**静态概率**表（`世界系统.md` L454–460 的常数；预设权重仍挂起 ⇒ 这里不发明预设值）。
 */
export function seedFallbackOf(statePath: string): () => WxFallback {
  return () => {
    const world = readWorldShape(statePath);
    if (world.seed === null) {
      return { weather: null, reason: `本地种子不可用（${world.reason ?? '状态文件里没有 seed'}）` };
    }
    try {
      const weather = initialWeather(world.seed, weatherStaticWeights()) as WeatherName;
      return { weather, reason: `本地种子推算（seedSource=${world.seedSource ?? '未记'}；权重＝资产静态概率表）` };
    } catch (error) {
      return { weather: null, reason: `本地种子推算失败：${describe(error)}` };
    }
  };
}

/** 把一条记录翻成读数（`stale`＝这一拍没重抓）。 */
function readoutOfRecord(record: WxRecord | null, refreshed: boolean, path: string): WeatherRealityReadout {
  return {
    source: record?.source ?? null,
    observedAt: record?.observedAt ?? null,
    weather: record?.weather ?? null,
    temperatureC: record?.temperatureC ?? null,
    location: record?.location ?? null,
    code: record?.code ?? null,
    stale: !refreshed,
    refreshed,
    reason: record?.reason ?? null,
    path,
  };
}

/** 降级读数：连钟／读盘都出事时也返回一份「推算·无值」读数（**不抛**，入口不 500）。 */
function degradedReadout(config: WeatherRealityConfig, error: unknown): WeatherRealityReadout {
  let observedAt: number | null = null;
  try {
    observedAt = config.clock.now().epochSeconds;
  } catch {
    observedAt = null;
  }
  return {
    source: '推算',
    observedAt,
    weather: null,
    temperatureC: null,
    location: null,
    code: null,
    stale: true,
    refreshed: false,
    reason: `现实同步读数失败：${describe(error)}`,
    path: `${config.cacheRoot}/wx-reality.json`,
  };
}

/**
 * **惯性裁决**（H75／H76）：把一条记录翻成「对外生效的一条记录 ＋ 一份惯性状态 ＋（可选）分步读数」。
 * 纯函数（不读盘、不取钟）；`prev` 是上一拍的惯性状态（调用方已按「状态件 → 上一条记录 → 种子天气」补齐
 * 初始态），`seed` 是本地种子（`null` ⇒ 推进不了，链停在原地，**不用假种子**）。
 * `offlinePrefix`＝断网分支 `reason` 的开头（同步关闭时传「同步关闭（本地推算）」，不改别的口径）。
 */
function adjudicateInertia(
  record: WxRecord,
  prev: InertiaState,
  seed: string | null,
  offlinePrefix = '断网回退',
): { readonly record: WxRecord; readonly state: InertiaState; readonly recovery: WeatherRecoveryView | null } {
  const realWeather = record.source === '现实' ? record.weather : null;
  if (realWeather !== null) {
    const absorbed = absorbRealFetch(prev, { weather: realWeather, observedAt: record.observedAt });
    if (absorbed.recovered) {
      return { record, state: absorbed.state, recovery: null };
    }
    const chainWeather = absorbed.state.chain?.weather ?? null;
    const remaining = absorbed.state.pending?.remaining ?? 1;
    const note = convergenceNoteOf(absorbed.state) ?? `分步过渡：还需 ${String(remaining)} 步切回现实`;
    return {
      record: {
        ...record,
        source: '推算',
        weather: chainWeather,
        code: null,
        temperatureC: null,
        reason: `矩阵可达性：${note}；目标现实=${realWeather}；本拍停在 ${String(chainWeather)}，尚未切回`,
      },
      state: absorbed.state,
      recovery: { remaining, realWeather },
    };
  }
  // 没抓到：种子结果只作**初始态来源**，落地值由链给（不再直接落地种子结果）
  const base = prev;
  let next: InertiaState;
  if (seed === null && base.mode === '推算' && base.chain !== null) {
    next = { ...base, pending: null };
  } else {
    next = applyOffline(base, seed ?? '');
  }
  const chainWeather = next.chain?.weather ?? null;
  const step = next.chain?.step ?? null;
  const anchorNote =
    next.lastReal !== null
      ? `初始态＝最后真实天气 ${next.lastReal.weather}`
      : `初始态＝本地种子天气 ${String(chainWeather)}`;
  const stepNote =
    step === null
      ? `马尔可夫链未建立（没有最后真实天气，也没有本地种子）`
      : step === 0
        ? '马尔可夫链首格＝初始态（不推进）'
        : `马尔可夫第 ${String(step)} 步`;
  const seedNote = seed === null ? '；本地种子不可用，链停在原地' : '';
  return {
    record: {
      ...record,
      source: '推算',
      weather: chainWeather,
      code: null,
      temperatureC: null,
      /* 原始原因原样带上（改前被覆盖掉 ⇒ 只看到「断网回退」，看不出是超时、HTTP 几、还是 DNS） */
      reason: `${offlinePrefix}：${stepNote}；${anchorNote}${seedNote}；团队构造·文档未载·保底${record.reason === null ? '' : `；原始原因：${record.reason}`}`,
    },
    state: next,
    recovery: null,
  };
}

/** 〔H76〕同步关闭时的一条**本地记录**：`source=推算`、无网络字段、`reason` 写明开关（不触网）。 */
function localOnlyRecord(prev: WxRecord | null, now: number, note: string): WxRecord {
  return {
    version: WX_RECORD_VERSION,
    source: '推算',
    observedAt: now,
    // 定位是上一拍**已在本地盘上**的读数，不因关闭同步而丢失；关闭期间不会重新定位
    location: prev?.location ?? null,
    code: null,
    weather: null,
    temperatureC: null,
    reason: note,
  };
}

/** 真流程：读旧记录 →（开关开时）判 TTL → 抓 → **惯性裁决** → 写回（记录＋惯性状态）→ 返读数。 */
async function refreshAndRead(config: WeatherRealityConfig): Promise<WeatherRealityReadout> {
  const sync = readWeatherSyncSetting(config);
  const read = readWxRecord(config.cacheRoot);
  const now = config.clock.now().epochSeconds;
  let record: WxRecord;
  if (!sync.enabled) {
    // 〔H76〕开关关：**不调 `planRefresh`、不调 `syncOnce`** ⇒ IP／天气端点零请求，全走本地
    record = localOnlyRecord(read.record, now, `同步关闭（本地推算）：不发起任何外网请求${sync.reason === null ? '' : `；${sync.reason}`}`);
  } else {
    // 〔R80〕天气 TTL **只来自数据件**（`app/data/wx-refresh.json:weatherTtlSeconds`）：本行不再用代码里的字面量。
    // 数据件缺／坏 ⇒ `loadWxRefreshTtl` 抛 ⇒ `readWeatherReality` 的 catch 把它降级成读数（`/app/open` 不 500）。
    if (!planRefresh(read.record, now, loadWxRefreshTtl().weatherSeconds)) {
      return readoutOfRecord(read.record, false, read.path);
    }
    record = await syncOnce(read.record, {
      fetchText: config.fetchText ?? ((url, init) => fetch(url, init)),
      clock: config.clock,
      timeoutMs: config.timeoutMs ?? PRODUCT_HTTP_TIMEOUT_MS,
      endpointGeo: config.endpointGeo ?? GEO_ENDPOINT,
      endpointWx: config.endpointWx ?? WX_ENDPOINT_BASE,
      fallback: seedFallbackOf(config.statePath),
    });
  }
  const inertia = readInertiaState(config.cacheRoot);
  const seed = readWorldShape(config.statePath).seed;
  // 初始态的补齐次序：**状态件** → **上一条真实记录**（＝最后真实天气）→ **本地种子天气**（最后手段，不猜）
  const priorReal =
    read.record !== null && read.record.source === '现实' && read.record.weather !== null
      ? { weather: read.record.weather, observedAt: read.record.observedAt }
      : null;
  // 同步关闭时首拍没有状态件 ⇒ 退到上一条记录里的天气（本地盘上的，不是网络值）
  const anchorWeather = sync.enabled ? record.weather : (record.weather ?? read.record?.weather ?? null);
  const prevState = inertia.state ?? initialStateOf(priorReal, anchorWeather);
  const decision = adjudicateInertia(record, prevState, seed, sync.enabled ? '断网回退' : '同步关闭·本地推算');
  let writeError: string | undefined;
  try {
    writeWxRecord(config.cacheRoot, decision.record);
  } catch (error) {
    writeError = describe(error);
  }
  try {
    writeInertiaState(config.cacheRoot, decision.state);
  } catch (error) {
    writeError = writeError === undefined ? describe(error) : `${writeError}；${describe(error)}`;
  }
  const readout = readoutOfRecord(decision.record, true, read.path);
  const withRecovery: WeatherRealityReadout =
    decision.recovery === null ? readout : { ...readout, recovery: decision.recovery };
  return writeError === undefined ? withRecovery : { ...withRecovery, writeError };
}

/** 读一次（**永不抛**）：需要就抓一次并落盘，然后给出读数。 */
export async function readWeatherReality(config: WeatherRealityConfig): Promise<WeatherRealityReadout> {
  try {
    return await refreshAndRead(config);
  } catch (error) {
    return degradedReadout(config, error);
  }
}

/** 造一个可注入 `buildSignalRoutes` 的读数口（`/app/open`／`/tick` 的 `weatherReality` 块）。 */
export function createWeatherRealityReadout(config: WeatherRealityConfig): () => Promise<WeatherRealityReadout> {
  return async () => readWeatherReality(config);
}

/**
 * 〔2026-12-08 所有者〕**重新定位一次**：无视两个 TTL，重新 IP 定位并重抓天气。
 *
 * 为什么需要：定位记录被 `locationTtlSeconds`（1 小时）锁住，而「IP 从哪来」取决于用户此刻走哪条网络
 * （实测踩过：开着 VPN 点了同步 ⇒ 定位成香港 Kennedy Town；VPN 关掉后一小时内改不回来）。
 * 做法＝先删掉那条**派生缓存**（`wx-reality.json`）再走同一条读数链 ⇐ 不新增存储、不改 TTL 口径。
 */
export function createWeatherRealityRelocate(config: WeatherRealityConfig): () => Promise<WeatherRealityReadout> {
  return async () => {
    try {
      rmSync(join(config.cacheRoot, WX_RECORD_FILE), { force: true });
    } catch { /* 删不掉就让 TTL 照旧；读数里会带 stale／reason */ }
    return readWeatherReality(config);
  };
}
