#!/usr/bin/env node
/**
 * app/scripts/h74-wx-check.mjs —— **H74 天气现实同步**的判据（单进程；末行 `WX PASS`／`WX FAIL`）
 *
 * ## 判据（全部可跑；任一红 ⇒ exit 1）
 * - **C1 真抓（真网络）**：`readWeatherReality` 真调 ip-api ＋ open-meteo ⇒ `source='现实'`，
 *   `observedAt` ＝注入钟、`weather` ∈ 七名、`code` 是整数、`temperatureC` 是数、`location.city` 非空；
 *   记录落到 `_tmp/h74/wx-cache/`，回读**逐字相等**。天气本身不可复现 ⇒ 不判固定值。
 * - **C2 断网负控制**：同一个读数口注入 `fetchText = reject(ENOTFOUND)` ⇒ **`source='推算'`、`reason` 非空、
 *   `observedAt` 仍是注入钟、全程不抛**；落盘件回读也是 `推算`。
 * - **C3 时间不取自 API**：① 静态——`dist/adapters/weather-reality.js`（去注释后）**没有**任何读 `time`／`interval`
 *   属性的取值路径；② 动态——伪造响应里 `current.time='2026-01-01T00:00'`，记录 `observedAt` 必须等于注入钟
 *   且**不等于**该串换算出的秒数。
 * - **C4 映射覆盖**：`assertMapCoversDomain()` 真跑；抽查 0／3／45／61／75／95；越界（123）与 WMO 未定义码（4）
 *   **都必须真抛**（不兜底）。
 * - **C5 TTL 与落盘**：`planRefresh` 899 秒不抓／900 秒抓；`writeWxRecord`→`readWxRecord` 逐字相等。
 * - **C6 入口转调**：`weatherRealityBlockOf` 对抛错的读数口**不抛**（降级为 `推算`）；`/app/open`／`/app/close`／
 *   `/tick` 三条路由的条数与路径不变（`check-routes.mjs` R2 的前提）。
 *
 * ## 写盘纪律
 * 一律写 `_tmp/h74/**`（工作区根下）；**不写** `app/runtime/**`、不写 `app/data/**`、不改 `app/dist/**`。
 * 用法：`node app/scripts/h74-wx-check.mjs`（cwd 任意；路径由脚本自身位置推出）
 * 退出码：0＝全绿；1＝任一条红。
 */

import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const dist = (path) => new URL(`../dist/${path}`, import.meta.url).href;
const TMP = join(ROOT, '_tmp', 'h74');

const results = [];
const check = (name, ok, reading) => {
  results.push({ name, ok: Boolean(ok), reading });
  console.log(`${ok ? 'PASS' : '**FAIL**'} ${name} —— ${reading}`);
};

const SEVEN = ['晴', '多云', '雨', '雾', '雪', '风暴', '阴'];
const seconds = () => Math.floor(Date.now() / 1000);
const clockAt = (epochSeconds) => ({ now: () => ({ __kind: 'timestamp', epochSeconds }) });

function freshDir(name) {
  const dir = join(TMP, name);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  return dir;
}

function stateFile() {
  mkdirSync(TMP, { recursive: true });
  const path = join(TMP, 'state-wx.json');
  const world = { nature: '山地', civ: '城市', seed: 'h74-wx-seed', seedSource: 'user', description: '' };
  writeFileSync(path, `${JSON.stringify({ expression: {}, emotion: {}, world }, null, 2)}\n`, 'utf8');
  return path;
}

const map = await import(dist('adapters/wmo-weather-map.js'));
const wx = await import(dist('adapters/weather-reality.js'));
const store = await import(dist('adapters/weather-reality-store.js'));
const readout = await import(dist('adapters/ui-api-wx.js'));
const wired = await import(dist('adapters/ui-api-wired.js'));

/* ── C1 真抓（真网络；读数如实打印） ───────────────────────────────────────── */
const realClock = seconds();
const realDir = freshDir('wx-cache');
let realReadout = null;
try {
  realReadout = await readout.readWeatherReality({ clock: clockAt(realClock), cacheRoot: realDir, statePath: stateFile(), timeoutMs: 8000 });
} catch (error) {
  realReadout = { source: `THREW:${error.message}` };
}
const realOk = realReadout.source === '现实'
  && realReadout.observedAt === realClock
  && SEVEN.includes(realReadout.weather)
  && Number.isInteger(realReadout.code)
  && typeof realReadout.temperatureC === 'number'
  && typeof realReadout.location?.city === 'string' && realReadout.location.city !== '';
check('C1 真抓（ip-api ＋ open-meteo）', realOk,
  `source=${String(realReadout.source)} observedAt=${String(realReadout.observedAt)}(钟=${realClock}) city=${String(realReadout.location?.city)} `
  + `lat=${String(realReadout.location?.lat)} lon=${String(realReadout.location?.lon)} code=${String(realReadout.code)} `
  + `weather=${String(realReadout.weather)} temperatureC=${String(realReadout.temperatureC)} reason=${String(realReadout.reason)}`);

const realBack = store.readWxRecord(realDir);
check('C1b 落盘并回读（wx-reality.json）', realBack.present
  && JSON.stringify(realBack.record) === JSON.stringify({
    version: wx.WX_RECORD_VERSION, source: realReadout.source, observedAt: realReadout.observedAt,
    location: realReadout.location, code: realReadout.code, weather: realReadout.weather,
    temperatureC: realReadout.temperatureC, reason: realReadout.reason,
  }), `path=${realBack.path} present=${String(realBack.present)} reason=${String(realBack.reason)}`);

/* ── C2 断网负控制：同一读数口，取件口恒拒绝 ─────────────────────────────── */
const offlineClock = 1700000000;
const offlineDir = freshDir('wx-offline');
const offlineFetch = () => Promise.reject(new Error('getaddrinfo ENOTFOUND ip-api.com'));
const offline = await readout.readWeatherReality({
  clock: clockAt(offlineClock), cacheRoot: offlineDir, statePath: stateFile(), timeoutMs: 8000, fetchText: offlineFetch,
});
const offlineBack = store.readWxRecord(offlineDir);
check('C2 断网负控制（source=推算、不抛）', offline.source === '推算'
  && offline.observedAt === offlineClock
  && typeof offline.reason === 'string' && offline.reason !== ''
  && offlineBack.present && offlineBack.record?.source === '推算',
  `source=${String(offline.source)} observedAt=${String(offline.observedAt)} weather=${String(offline.weather)} reason=${String(offline.reason)} 落盘source=${String(offlineBack.record?.source)}`);

/* ── C3 时间不取自 API ─────────────────────────────────────────────────── */
const stripComments = (text) => text.replace(/\/\*[\s\S]*?\*\//gu, '').replace(/^\s*\/\/.*$/gmu, '');
const wxJs = stripComments(readFileSync(new URL('../dist/adapters/weather-reality.js', import.meta.url), 'utf8'));
const timeAccess = /\.time\b|\[\s*['"]time['"]\s*\]|\[\s*['"]interval['"]\s*\]/gu.exec(wxJs);
const apiTime = '2026-01-01T00:00';
const apiTimeSeconds = Math.floor(Date.parse(`${apiTime}:00Z`) / 1000);
const fakeFetch = async (url) => (url.includes('ip-api')
  ? { status: 200, text: async () => JSON.stringify({ status: 'success', city: 'X', regionName: 'Y', timezone: 'Z', lat: 1.5, lon: 2.5 }) }
  : { status: 200, text: async () => JSON.stringify({ current: { time: apiTime, interval: 900, weather_code: 61, temperature_2m: 12.5 } }) });
const fakeClock = 1700000000;
const fake = await wx.syncOnce(null, {
  fetchText: fakeFetch, clock: clockAt(fakeClock), timeoutMs: 1000,
  endpointGeo: 'http://ip-api.test/json', endpointWx: 'https://api.open-meteo.test/forecast',
  fallback: () => ({ weather: null, reason: '判据不带本地种子' }),
});
check('C3 时间不取自 API（静态＋动态）', timeAccess === null && fake.observedAt === fakeClock && fake.observedAt !== apiTimeSeconds,
  `静态：读 time/interval 的取值路径=${timeAccess === null ? '0' : timeAccess[0]};动态：observedAt=${String(fake.observedAt)} 注入钟=${fakeClock} API的time换算=${String(apiTimeSeconds)}`);

/* ── C4 映射覆盖与不兜底 ───────────────────────────────────────────────── */
let mapError = '（没抛）';
try {
  map.assertMapCoversDomain();
  mapError = '';
} catch (error) {
  mapError = error.message;
}
const spot = [0, 3, 45, 61, 75, 95].map((code) => `${String(code)}→${map.weatherOfCode(code)}`).join(' ');
const throwsOf = (code) => {
  try {
    map.weatherOfCode(code);
    return false;
  } catch {
    return true;
  }
};
check('C4 映射表（域闭合／越界与未定义码真抛）', mapError === '' && throwsOf(123) && throwsOf(4)
  && map.weatherOfCode(0) === '晴' && map.weatherOfCode(61) === '雨' && map.weatherOfCode(95) === '风暴',
  `覆盖自检=${mapError === '' ? '通过' : mapError};抽查 ${spot};越界123抛=${String(throwsOf(123))};未定义4抛=${String(throwsOf(4))};已定义码=${String(map.WMO_DEFINED_CODES.length)}个`);

/* ── C5 TTL 与落盘逐字 ─────────────────────────────────────────────────── */
const prev = fake;
const ttlOk = wx.planRefresh(null, fakeClock) === true
  && wx.planRefresh(prev, prev.observedAt + 899) === false
  && wx.planRefresh(prev, prev.observedAt + 900) === true;
const ttlDir = freshDir('wx-store');
store.writeWxRecord(ttlDir, prev);
const roundTrip = store.readWxRecord(ttlDir);
check('C5 TTL（899 不抓／900 抓）＋落盘逐字相等', ttlOk && roundTrip.present && JSON.stringify(roundTrip.record) === JSON.stringify(prev),
  `planRefresh(null)=true；+899=${String(wx.planRefresh(prev, prev.observedAt + 899))}；+900=${String(wx.planRefresh(prev, prev.observedAt + 900))}；回读=${String(roundTrip.present)}`);

/* ── C6 入口转调（不抛／路由条数不变） ──────────────────────────────────── */
const degraded = await wired.weatherRealityBlockOf(() => { throw new Error('判据桩：读数口抛错'); });
const routes = wired.buildSignalRoutes({
  clock: clockAt(seconds()),
  dialogue: async () => ({ text: '判据桩', segments: [], missing: [] }),
  weatherReality: () => ({ source: '现实', observedAt: 1, weather: '晴' }),
});
const routeKeys = routes.map((route) => `${route.method} ${route.path}`).join(',');
const wiredJs = readFileSync(new URL('../dist/adapters/ui-api-wired-routes.js', import.meta.url), 'utf8');
const shellJs = readFileSync(new URL('../dist/cli/ui-shell.js', import.meta.url), 'utf8');
const wiredOk = wiredJs.includes('weatherRealityBlockOf') && wiredJs.includes('config.weatherReality')
  && shellJs.includes('weatherRealityEnabled: true');
check('C6 入口转调（读数口抛错 ⇒ 降级推算；三条路由不变）',
  degraded.source === '推算' && routes.length === 3 && routeKeys === 'GET /app/open,GET /app/close,GET /tick' && wiredOk,
  `降级读数 source=${String(degraded.source)}；路由=${routeKeys}；接线（ui-api-wired 转调＋ui-shell 开启）=${String(wiredOk)}`);

const failed = results.filter((item) => !item.ok);
console.log(`[h74-wx] ${String(results.length - failed.length)}/${String(results.length)} PASS`);
console.log(failed.length === 0 ? 'WX PASS' : `WX FAIL（${failed.map((item) => item.name).join('；')}）`);
process.exit(failed.length === 0 ? 0 : 1);
