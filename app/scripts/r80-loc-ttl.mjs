#!/usr/bin/env node
/**
 * app/scripts/r80-loc-ttl.mjs —— **R80：两个 TTL 分开 ＋ 城市变更当事件** 的读数件
 *
 * 判据（简报逐条）：
 * ① 无记录 ⇒ 一轮 /turn：geo=1、weather=1
 * ② 5 秒后再一轮 ⇒ geo=0、weather=0
 * ③ 拨到「天气过期、定位未过期」⇒ geo=0、weather=1（关键：只刷天气，不打限速端点）
 * ④ 拨到「两个都过期」⇒ geo=1、weather=1
 * ⑤ 城市变更（夹具第二次返回不同 city）⇒ 事件被发出（给原文）、读数出 `locationChanged`、旧城市进 `previousCity`
 * ⑥ 定位失败 ⇒ 旧 city 保留、gap 有行、/turn 200
 * ⑦（负控制）两个 TTL **真来自数据件**：换一份 ttlFile（30s／60s）⇒ 判定随它变（不是代码里的字面量）
 * ⑧（负控制）数据件缺 ⇒ 不抓＋`skipped` 点名（不设代码默认值）
 *
 * 做法：沙盒（`_tmp/r80/sandbox`：拷 `app/data`／`app/src`、清 `app/runtime`）＋ **真服务、真 HTTP**；
 * 模型口＝离线确定性桩；网络口＝注入的取件桩（计数、可按开关返回别的城市／抛错）⇒ **本件不发外网请求**。
 *
 * 前置：`node app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json`（读 dist）。
 * 用法：`node app/scripts/r80-loc-ttl.mjs`；退出码 0＝判据全过，1＝有红。
 * 产出：`_tmp/r80/{ttl,event,neg,cfg}.md` ＋ `_tmp/r80/readings.json`。
 */
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
const OUT = join(ROOT, '_tmp', 'r80');
mkdirSync(OUT, { recursive: true });
const dist = (p) => pathToFileURL(join(ROOT, 'app/dist', p)).href;
const readJson = (p) => JSON.parse(readFileSync(p, 'utf8').replace(/^\uFEFF/u, ''));

const rows = [];
let failed = 0;
const check = (id, name, ok, detail) => {
  rows.push({ id, name, ok: Boolean(ok), detail: String(detail) });
  if (!ok) failed += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${id} ${name}｜${String(detail).slice(0, 500)}`);
};

/* ───────────────────── 沙盒 ───────────────────── */
const dir = join(OUT, 'sandbox');
rmSync(dir, { recursive: true, force: true });
mkdirSync(join(dir, 'app/runtime/cache'), { recursive: true });
cpSync(join(ROOT, 'app/data'), join(dir, 'app/data'), { recursive: true });
cpSync(join(ROOT, 'app/src'), join(dir, 'app/src'), { recursive: true });
process.chdir(dir);
if (process.cwd() !== dir) throw new Error(`chdir 失败：${process.cwd()} ≠ ${dir}`);
const WX_FILE = join(dir, 'app/runtime/cache/wx-reality.json');
const wxState = () => (existsSync(WX_FILE) ? readJson(WX_FILE) : null);
const rmWx = () => rmSync(WX_FILE, { force: true });
/** 数据件里的两个 TTL（**从数据件读**，脚本自己也只读这一份）。 */
const TTL_FILE = join(dir, 'app/data/wx-refresh.json');
const TTL = readJson(TTL_FILE);
const TTL_WEATHER = TTL.weatherTtlSeconds;
const TTL_LOCATION = TTL.locationTtlSeconds;

/* 确定性模型桩 */
const APPRAISAL = JSON.stringify({ appr_pleasantness: 0.62, appr_expectancy: 0.35, appr_agency: 0.4, appr_controllability: 0.5, appr_coping: 0.5, appr_importance: 0.7 });
const stubLlm = () => ({
  async complete(request) {
    const s = String(request?.system ?? '');
    if (s.includes('六个维度') || s.includes('appr_pleasantness')) return APPRAISAL;
    if (s.includes('越界')) return JSON.stringify({ behavior: '不越界' });
    return '嗯，我在。';
  },
});

/* 测试时钟（可拨）＋ 取件桩（计数；城市可换、geo 可打断） */
const T0 = 1_797_000_000;
let nowSec = T0;
const clock = { now: () => ({ __kind: 'timestamp', epochSeconds: nowSec }) };
/** 只给「直接打判据函数」那种探针用的固定钟（不动主时钟 `nowSec`）。 */
const altClockOf = (at) => ({ now: () => ({ __kind: 'timestamp', epochSeconds: at }) });
const ENDPOINT_GEO = 'http://fixture.invalid/json/?fields=status,city';
const ENDPOINT_WX = 'http://fixture.invalid/v1/forecast';
const net = { geo: 0, weather: 0, geoCity: '杭州', breakGeo: false, breakMessage: 'connect ECONNREFUSED fixture.invalid:80（桩：模拟断网／坏域名）' };
const fetchText = async (url) => {
  if (url === ENDPOINT_GEO) {
    net.geo += 1;
    if (net.breakGeo) throw new Error(net.breakMessage);
    return { status: 200, text: async () => JSON.stringify({ status: 'success', country: '中国', regionName: '浙江', city: net.geoCity, lat: 30.27, lon: 120.15, timezone: 'Asia/Shanghai' }) };
  }
  net.weather += 1;
  return { status: 200, text: async () => JSON.stringify({ current: { time: '2026-11-20T11:00', interval: 900, weather_code: 63, temperature_2m: 17.2 } }) };
};

/* ───────────────────── 真服务 ───────────────────── */
const { buildAllRoutes } = await import(dist('adapters/ui-api-all.js'));
const { startLocalService } = await import(dist('adapters/local-service.js'));
const { createPluginHost } = await import(dist('core/plugin/index.js'));
const { buildSelfConfig } = await import(dist('cli/ui-shell-self.js'));
const { createHostHttpPost } = await import(dist('adapters/http-post.js'));
const { turnWorldLineOf } = await import(dist('adapters/world-line-of-turn.js'));
const { refreshWxIfStale, needsRefresh, shouldRefreshWeather, shouldRefreshLocation } = await import(dist('adapters/wx-refresh.js'));

const SESSION_TOKEN = 'r80-session-token';
const logLines = [];
const session = { archive: null, compileFingerprint: null, confirmedAtEpochSeconds: null };
const config = {
  host: createPluginHost({ nowEpochSeconds: () => nowSec }),
  statePath: 'app/data/prompt-demo-state-a.json',
  irreversibleNotice: { text: '（R80 夹具；不参与判据）', frozenFile: 'team/spec-ui.md', frozenSha256: 'b7efcab8e411db1f9d6126d150dac95ace5c07ff08a5d39b97c6d469d11db48a' },
  extraction: readJson(join(dir, 'app/data/extraction.sample-recorded.json')),
  registry: readJson(join(dir, 'app/data/parameters.json')).parameters,
  independentSetCount: 32,
  session,
  llm: stubLlm(),
  clock,
  // 〔R80〕事件走**入口既有的 log 流**：这里把它接进数组，读数里给事件原文（与产品 `defaultSignalLog` 同一条）。
  log: (line) => { logLines.push(String(line)); if (process.env.R80_TRACE === '1') console.log(`  [log] ${String(line).slice(0, 200)}`); },
  ...buildSelfConfig(readJson(join(dir, 'app/data/stage5-run-a.json')), T0),
  serviceId: 'dsh-local-service',
  hosts: [],
  handshakePath: '/handshake',
  protocolVersion: 'v0.1',
  wxRefresh: { timeoutMs: 1000, fetchText, endpointGeo: ENDPOINT_GEO, endpointWx: ENDPOINT_WX },
};
const routes = buildAllRoutes(config);
const service = await startLocalService({ host: '127.0.0.1', port: 0, sessionToken: SESSION_TOKEN, pairingCode: 'r80-pair', routes });
const base = `http://127.0.0.1:${String(service.address()?.port ?? 0)}`;
const post = createHostHttpPost();
const callRaw = async (path, body) => {
  const response = await post({ url: `${base}${path}`, headers: { 'content-type': 'application/json', authorization: `Bearer ${SESSION_TOKEN}` }, body: JSON.stringify(body ?? {}) });
  let parsed; try { parsed = JSON.parse(response.body); } catch { parsed = response.body; }
  return { status: response.status, body: parsed };
};
// 判据件**不许挂死**（挂死＝看不见的失败）：每次 HTTP 调用有上限（默认 90 秒；`R80_HTTP_TIMEOUT_MS` 可放宽），超时当场抛并点名路径。
const HTTP_GUARD_MS = Number(process.env.R80_HTTP_TIMEOUT_MS ?? 90_000);
const call = async (path, body) => {
  const startedAt = Date.now();
  let timer;
  const guard = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`HTTP 调用超时（${String(HTTP_GUARD_MS)} 毫秒）：${path}`)), HTTP_GUARD_MS);
  });
  try {
    const result = await Promise.race([callRaw(path, body), guard]);
    console.log(`… ${path} 用时 ${String(Date.now() - startedAt)} 毫秒`);
    return result;
  } finally {
    clearTimeout(timer);
  }
};
const readingsOf = (turn) => turn.body?.result?.readings ?? turn.body?.readings ?? {};
/* 建档四步（与 R71／R78 同形） */
const AXES = { S1: 40, S2: -30, S3: 20, S4: 50, S5: 60, S6: 35, S7: 25, S8: -45, P1: 70, P2: -40, P3: 20, P4: -20, P5: 30 };
const CLASS_ID = ['S1', 'S2', 'S3', 'S4', 'S5', 'S6', 'S7', 'S8'].map((k) => (AXES[k] > 0 ? 'R' : 'L')).join('');
const archiveSample = readJson(join(dir, 'app/data/archive.sample.json'));
const steps = [];
steps.push(['archive', await call('/init/archive', {
  blocks: archiveSample.blocks,
  preset: { bits: CLASS_ID },
  archive: { name: '程小满', self_claim: '我', birthday: '2006-03-04', user_name: '大肥鱼', user_gender: '男', user_birth_month: '1998-07' },
  prose: Object.values(archiveSample.blocks).filter((v) => typeof v === 'string').join('\n\n'),
  world: { sync: true, seed: 'r80-seed-001' },
})]);
steps.push(['profile', await call('/init/profile', { axes: AXES, name: '程小满', sex: '女', ageAtBirth: 20, bornAt: '2006-03-04', identityTags: ['慢热'], callTags: ['小满'], user: { name: '大肥鱼', gender: '男' }, world: { sync: true } })]);
steps.push(['compile', await call('/init/compile', {})]);
steps.push(['confirm', await call('/init/confirm', { atEpochSeconds: T0 })]);
const bad = steps.filter(([, r]) => r.status !== 200);
if (bad.length > 0) throw new Error(`建档四步有非 200：${bad.map(([n, r]) => `${n}:${String(r.status)} ${JSON.stringify(r.body).slice(0, 300)}`).join(' | ')}`);
console.log(`建档：${steps.map(([n, r]) => `${n}=${String(r.status)}`).join(' ')}`);

const runTurn = async (sentence) => {
  const countsBefore = { geo: net.geo, weather: net.weather };
  const logsBefore = logLines.length;
  const turn = await call('/turn', { sentence, atEpochSeconds: nowSec, deadlineEpochSeconds: nowSec + 600 });
  const readings = readingsOf(turn);
  const wx = readings.wxRefresh ?? null;
  return {
    turn, wx, status: turn.status,
    delta: { geo: net.geo - countsBefore.geo, weather: net.weather - countsBefore.weather },
    logs: logLines.slice(logsBefore),
    city: turnWorldLineOf({ clock, cacheRoot: join(dir, 'app/runtime/cache'), statePath: 'app/data/prompt-demo-state-a.json' }).line,
  };
};

const turnRows = [];
const record = (label, result) => {
  const file = wxState();
  const row = {
    label, clock: nowSec, status: result.status, delta: result.delta, wx: result.wx,
    due: result.wx?.due ?? null,
    ttl: result.wx?.ttl ?? null,
    skipped: result.wx?.skipped ?? null,
    gap: result.wx?.gap ?? null,
    locationChanged: result.wx?.locationChanged ?? null,
    event: result.wx?.event ?? null,
    file: file === null ? null : {
      source: file.source, observedAt: file.observedAt, weather: file.weather,
      city: file.location?.city ?? null, locationAt: file.locationAt ?? null,
      locationChangedAt: file.locationChangedAt ?? null, previousCity: file.previousCity ?? null,
    },
    worldLine: result.city === null ? null : String(result.city?.text ?? ''),
    logs: result.logs,
  };
  turnRows.push(row);
  return row;
};

/* ───────────────────── ① 无记录 ⇒ geo=1、weather=1 ───────────────────── */
rmWx();
nowSec = T0;
const r1 = record('① 无记录 → 第一轮 /turn', await runTurn('今天风大。'));
check('①', '无记录 ⇒ 本轮 geo=1、weather=1', r1.delta.geo === 1 && r1.delta.weather === 1,
  `本轮增量=${JSON.stringify(r1.delta)}｜读数 fetches=${JSON.stringify(r1.wx?.fetches)}`);
check('①', '落盘记录：city=杭州、source=现实、locationAt=自家钟', r1.file !== null && r1.file.city === '杭州' && r1.file.source === '现实' && r1.file.locationAt === T0,
  `记录=${JSON.stringify(r1.file)}`);
check('①', '读数带两个 TTL 的值与来路（来自数据件）',
  r1.wx?.ttl?.weatherSeconds === TTL_WEATHER && r1.wx?.ttl?.locationSeconds === TTL_LOCATION && r1.wx?.ttl?.path === 'app/data/wx-refresh.json',
  `ttl=${JSON.stringify(r1.wx?.ttl)}｜due=${JSON.stringify(r1.wx?.due)}`);

/* ───────────────────── ② +5 秒 ⇒ geo=0、weather=0 ───────────────────── */
nowSec = T0 + 5;
const r2 = record('② +5 秒 → 第二轮 /turn', await runTurn('还在吗？'));
check('②', '两个 TTL 都没到 ⇒ 本轮 geo=0、weather=0', r2.delta.geo === 0 && r2.delta.weather === 0,
  `本轮增量=${JSON.stringify(r2.delta)}｜读数 fetches=${JSON.stringify(r2.wx?.fetches)}｜skipped=${String(r2.wx?.skipped)}`);
check('②', 'due={weather:false,location:false}、observedAt 未变', r2.wx?.due?.weather === false && r2.wx?.due?.location === false && r2.file?.observedAt === T0,
  `due=${JSON.stringify(r2.wx?.due)}｜文件 observedAt=${String(r2.file?.observedAt)}（第一轮 ${String(r1.file?.observedAt)}）`);

/* ───────────────────── ③ 天气过期、定位未过期 ⇒ geo=0、weather=1 ───────────────────── */
// 简报写「拨 10 分钟」；但天气 TTL＝900 秒（15 分钟）⇒ 600 秒**不会**让天气过期。
// 这笔算术出入**当场量一遍**（所谓 10 分钟到底发生什么）：只打同一个判据函数、同一份盘上记录，**不跑 /turn**
// （为什么不跑：拨钟跨度越大，世界泵的 `jobs.beat` 要补的拍越多——④ 那轮已是 487 拍；多插一轮 /turn 会把泵拖死，
//   而这里要量的只是「两个 TTL 各自到没到点」，与泵无关）。
const T_10MIN = T0 + 10 * 60;
const before10 = { geo: net.geo, weather: net.weather };
const probe10 = await refreshWxIfStale({
  clock: altClockOf(T_10MIN), cacheRoot: join(dir, 'app/runtime/cache'), statePath: 'app/data/prompt-demo-state-a.json',
  timeoutMs: 1000, fetchText, endpointGeo: ENDPOINT_GEO, endpointWx: ENDPOINT_WX,
});
const delta10 = { geo: net.geo - before10.geo, weather: net.weather - before10.weather };
const r3a = { label: '③0 「拨 10 分钟」实测（600 秒 < 天气 900 秒）', clock: T_10MIN, delta: delta10, wx: probe10, due: probe10.due, file: {
  city: probe10.location?.city ?? null, observedAt: probe10.observedAt, locationAt: (wxState() ?? {}).locationAt ?? null,
}, skipped: probe10.skipped, gap: probe10.gap };
check('③0', '简报「拨 10 分钟」实测：两个 TTL 都未到 ⇒ geo=0、weather=0（600 < 900）',
  delta10.geo === 0 && delta10.weather === 0 && probe10.due.weather === false && probe10.due.location === false,
  `本轮增量=${JSON.stringify(delta10)}｜due=${JSON.stringify(probe10.due)}｜skipped=${String(probe10.skipped)}`);
// 判据的**意图**是「天气过期、定位未过期」⇒ 起点＝上一轮观察点 T0，拨到 T0+901（越过天气 TTL 1 秒，仍远小于定位 TTL 3600 秒）。
const T3 = T0 + TTL_WEATHER + 1;
nowSec = T3;
const r3 = record('③ 只刷天气（天气过期、定位未过期）', await runTurn('外面下雨了吗？'));
check('③', '关键：天气过期而定位未过期 ⇒ geo=0、weather=1', r3.delta.geo === 0 && r3.delta.weather === 1,
  `本轮增量=${JSON.stringify(r3.delta)}｜due=${JSON.stringify(r3.wx?.due)}｜fetches=${JSON.stringify(r3.wx?.fetches)}`);
check('③', '定位沿用（locationFrom=kept、city 未变、locationAt 未推进）', r3.wx?.locationFrom === 'kept' && r3.file?.city === '杭州' && r3.file?.locationAt === T0,
  `locationFrom=${String(r3.wx?.locationFrom)}｜记录=${JSON.stringify(r3.file)}`);
check('③', '累计 geo 仍恰 1 次（限速端点没被重复打）', net.geo === 1, `累计 geo=${String(net.geo)}、weather=${String(net.weather)}`);

/* ───────────────────── ④ 两个都过期 ⇒ geo=1、weather=1 ───────────────────── */
// 「拨 65 分钟」＝距上一次观察（T3）再 +3900 秒 ⇒ 天气 3900 ≥ 900、定位（自 T0）4801 ≥ 3600。
const T4 = T3 + 65 * 60;
nowSec = T4;
const r4 = record('④ 两个都过期（拨 65 分钟）', await runTurn('天黑了吗？'));
check('④', '两个都过期 ⇒ geo=1、weather=1', r4.delta.geo === 1 && r4.delta.weather === 1,
  `本轮增量=${JSON.stringify(r4.delta)}｜due=${JSON.stringify(r4.wx?.due)}｜fetches=${JSON.stringify(r4.wx?.fetches)}`);
check('④', '重新定位成功 ⇒ locationAt 推进到这一拍（同城 ⇒ 无事件）', r4.file?.locationAt === T4 && r4.wx?.locationChanged === null && r4.wx?.event === null,
  `locationAt=${String(r4.file?.locationAt)}（钟 ${String(T4)}）｜locationChanged=${JSON.stringify(r4.wx?.locationChanged)}`);

/* ───────────────────── ⑤ 城市变更 ⇒ 事件 ＋ locationChanged ＋ previousCity ───────────────────── */
net.geoCity = '宁波';
const T5 = T4 + TTL_LOCATION + 1; // 定位到点（weather 必然也到点）
nowSec = T5;
const r5 = record('⑤ 城市变更（杭州 → 宁波）', await runTurn('你那边怎么样？'));
const event = r5.wx?.event ?? null;
check('⑤', '事件被发出：kind/from/to/at 逐字', event !== null && event.kind === 'location-changed' && event.from === '杭州' && event.to === '宁波' && event.at === T5,
  `事件原文=${JSON.stringify(event)}｜读数 event=${JSON.stringify(r5.wx?.event)}`);
check('⑤', '事件走既有 log 流（入口 `log`，一行原文）',
  r5.logs.some((line) => line.includes('location-changed') && line.includes('杭州') && line.includes('宁波')),
  `本轮 log 里的事件行=${JSON.stringify(r5.logs.filter((line) => line.includes('location-changed')))}`);
check('⑤', '读数出 locationChanged={from,to}', r5.wx?.locationChanged?.from === '杭州' && r5.wx?.locationChanged?.to === '宁波',
  `locationChanged=${JSON.stringify(r5.wx?.locationChanged)}`);
check('⑤', '记录：previousCity=杭州、locationChangedAt=这一拍、city=宁波', r5.file?.previousCity === '杭州' && r5.file?.locationChangedAt === T5 && r5.file?.city === '宁波',
  `记录=${JSON.stringify(r5.file)}`);
check('⑤', '世界行跟着换城市（窗口可见）', String(r5.worldLine ?? '').includes('宁波'),
  `世界行=${String(r5.worldLine)}`);

/* ───────────────────── ⑥ 定位失败 ⇒ 旧 city 保留、gap 有行、/turn 200 ───────────────────── */
rmSync(join(dir, 'app/runtime/cache/wx-inertia.json'), { force: true });
net.breakGeo = true;
const T6 = T5 + TTL_LOCATION + 1;
nowSec = T6;
console.log(`… ⑥ 拨到 ${String(T6)}、geo 端点打断，跑 /turn`);
const r6 = record('⑥ 定位失败（geo 端点不可达）', await runTurn('你在吗。'));
console.log('… ⑥ /turn 返回');
check('⑥', '/turn 仍 200（业务不因世界侧的网而 500）', r6.status === 200, `status=${String(r6.status)}`);
check('⑥', '旧 city 保留（宁波），不被覆盖、不写成 null、locationAt 不推进',
  r6.file?.city === '宁波' && r6.file?.locationAt === T5,
  `记录 location.city=${String(r6.file?.city)}｜locationAt=${String(r6.file?.locationAt)}（上一拍 ${String(T5)}）｜source=${String(r6.file?.source)}`);
check('⑥', '读数 gap 有行（点名定位失败＋保留的城市）', typeof r6.gap === 'string' && r6.gap.includes('定位失败') && r6.gap.includes('宁波'),
  `gap=${String(r6.gap)}`);
check('⑥', '定位失败当拍没有事件（city 没变）', r6.event === null && r6.locationChanged === null,
  `event=${JSON.stringify(r6.event)}｜locationChanged=${JSON.stringify(r6.locationChanged)}`);
net.breakGeo = false;

await service.close();

/* ───────────────────── ⑦ 负控制：TTL 真来自数据件（换一份 ttlFile 判定就变） ───────────────────── */
const altTtlFile = join(OUT, 'alt-wx-refresh.json');
writeFileSync(altTtlFile, JSON.stringify({
  version: 'wx-refresh/1',
  weatherTtlSeconds: 30, locationTtlSeconds: 60,
  _meta: { ownerRuling: '（负控制夹具：故意把两个 TTL 换成 30/60，证明判定跟着数据件走）' },
}, null, 1), 'utf8');
const altRoot = join(OUT, 'alt-cache');
rmSync(altRoot, { recursive: true, force: true });
mkdirSync(altRoot, { recursive: true });
const altClock = (at) => ({ now: () => ({ __kind: 'timestamp', epochSeconds: at }) });
const altNet = { geo: 0, weather: 0 };
const altFetch = async (url) => {
  if (url === ENDPOINT_GEO) { altNet.geo += 1; return { status: 200, text: async () => JSON.stringify({ status: 'success', city: '杭州', regionName: '浙江', lat: 30.27, lon: 120.15, timezone: 'Asia/Shanghai' }) }; }
  altNet.weather += 1;
  return { status: 200, text: async () => JSON.stringify({ current: { weather_code: 63, temperature_2m: 17.2 } }) };
};
const altCall = async (at, root) => refreshWxIfStale({
  clock: altClock(at), cacheRoot: root, statePath: 'app/data/prompt-demo-state-a.json',
  timeoutMs: 1000, fetchText: altFetch, endpointGeo: ENDPOINT_GEO, endpointWx: ENDPOINT_WX, ttlFile: altTtlFile,
});
const a1 = await altCall(T0, altRoot);
const c2 = { geo: altNet.geo, weather: altNet.weather };
const a2 = await altCall(T0 + 31, altRoot);   // > 30 ⇒ 只刷天气
const d2 = { geo: altNet.geo - c2.geo, weather: altNet.weather - c2.weather };
const c3 = { geo: altNet.geo, weather: altNet.weather };
const a3 = await altCall(T0 + 31 + 30, altRoot); // 距上次定位 61 秒 > 60、距天气 30 秒 ⇒ 两个都刷
const d3 = { geo: altNet.geo - c3.geo, weather: altNet.weather - c3.weather };
check('⑦', '换 ttlFile=30/60 ⇒ 31 秒时只刷天气（weather=1、geo=0）',
  d2.weather === 1 && d2.geo === 0 && a2.due.location === false,
  `a2: due=${JSON.stringify(a2.due)}、ttl=${JSON.stringify(a2.ttl)}、本轮增量=${JSON.stringify(d2)}、读数 fetches=${JSON.stringify(a2.fetches)}`);
check('⑦', '距上次定位 61 秒 > 60 ⇒ 两个都刷（geo=1、weather=1）',
  d3.geo === 1 && d3.weather === 1,
  `a3: due=${JSON.stringify(a3.due)}、本轮增量=${JSON.stringify(d3)}、读数 fetches=${JSON.stringify(a3.fetches)}；三轮累计 geo=${String(altNet.geo)}、weather=${String(altNet.weather)}`);

/* ───────────────────── ⑧ 负控制：数据件缺 ⇒ 不抓＋skipped 点名 ───────────────────── */
const { refreshWxAtTurnStart } = await import(dist('adapters/wx-refresh.js'));
const missingTtl = await refreshWxAtTurnStart({
  clock: altClock(T0), cacheRoot: altRoot, statePath: 'app/data/prompt-demo-state-a.json',
  wxRefresh: { timeoutMs: 1000, fetchText: altFetch, endpointGeo: ENDPOINT_GEO, endpointWx: ENDPOINT_WX, ttlFile: join(OUT, 'no-such-wx-refresh.json') },
});
check('⑧', '数据件缺 ⇒ 本拍不抓＋skipped 点名（不拿代码默认值顶）',
  missingTtl.refreshed === false && typeof missingTtl.skipped === 'string' && missingTtl.skipped.includes('不存在') && missingTtl.ttl.weatherSeconds === null,
  `skipped=${String(missingTtl.skipped)}｜ttl=${JSON.stringify(missingTtl.ttl)}`);
check('⑧', '两个判定函数是分开的两个口（同名导出＝各判一条）',
  shouldRefreshWeather(null, T0, TTL_WEATHER) === true && shouldRefreshLocation({ observedAt: T0, locationAt: T0 - TTL_WEATHER - 1, location: { lat: 1, lon: 2, city: 'A', regionName: '', timezone: '' }, version: 'wx-reality/1', source: '现实', code: 0, weather: '晴', temperatureC: 1, reason: null }, T0, TTL_LOCATION) === false,
  `shouldRefreshWeather(null)=${String(shouldRefreshWeather(null, T0, TTL_WEATHER))}｜shouldRefreshLocation(定位 901 秒前, ttl=${String(TTL_LOCATION)})=${String(shouldRefreshLocation({ observedAt: T0, locationAt: T0 - TTL_WEATHER - 1, location: { lat: 1, lon: 2, city: 'A', regionName: '', timezone: '' }, version: 'wx-reality/1', source: '现实', code: 0, weather: '晴', temperatureC: 1, reason: null }, T0, TTL_LOCATION))}`);
check('⑧', 'needsRefresh 兼容口＝两条之或（旧读数脚本口径不变）',
  needsRefresh(null, T0) === true && needsRefresh({ observedAt: T0 - TTL_WEATHER, location: { lat: 1, lon: 2, city: '', regionName: '', timezone: '' } }, T0) === true && needsRefresh({ observedAt: T0 - 10, location: null }, T0) === true && needsRefresh({ observedAt: T0 - 10, location: { lat: 1, lon: 2, city: '', regionName: '', timezone: '' } }, T0) === false,
  `空/恰好天气 TTL/无 location/新鲜且有 location = ${String(needsRefresh(null, T0))}/${String(needsRefresh({ observedAt: T0 - TTL_WEATHER, location: { lat: 1, lon: 2, city: '', regionName: '', timezone: '' } }, T0))}/${String(needsRefresh({ observedAt: T0 - 10, location: null }, T0))}/${String(needsRefresh({ observedAt: T0 - 10, location: { lat: 1, lon: 2, city: '', regionName: '', timezone: '' } }, T0))}`);

/* ───────────────────── 四份读数 ───────────────────── */
const fmt = (row) => `| ${row.label} | ${String(row.clock)} | **${String(row.delta.geo)}** | **${String(row.delta.weather)}** | ${JSON.stringify(row.due)} | ${String(row.file?.city ?? '—')} | ${String(row.file?.observedAt ?? '—')} | ${String(row.file?.locationAt ?? '—')} | ${String(row.gap ?? row.skipped ?? '')} |`;
const ttlMd = [
  '# R80 · ①–④ 两个 TTL 的四组计数（真服务、真 `/turn`；脚本 `app/scripts/r80-loc-ttl.mjs`）',
  '',
  `- 沙盒：\`_tmp/r80/sandbox\`（拷 \`app/data\`／\`app/src\`、清 \`app/runtime\`）；缓存文件＝\`app/runtime/cache/wx-reality.json\``,
  `- 测试时钟：\`T0=${String(T0)}\`，可拨（拨钟＝改 \`clock.now()\`）；两个 TTL **从数据件读**：天气 \`${String(TTL_WEATHER)}\` 秒、定位 \`${String(TTL_LOCATION)}\` 秒（\`app/data/wx-refresh.json\`）`,
  '- 网络口：注入的取件桩（**计数**）＋两个夹具端点（`fixture.invalid`）⇒ 本件没有发任何外网请求',
  '',
  '| 轮 | 时钟 | 本轮 geo | 本轮 weather | 读数 `due` | 记录 city | 记录 observedAt | 记录 locationAt | `gap`／`skipped` |',
  '|---|---|---|---|---|---|---|---|---|',
  ...[r1, r2, r3a, r3, r4].map(fmt),
  '',
  '## ① 无记录 ⇒ 一轮 `/turn`',
  '',
  `- 抓取计数：geo=**${String(r1.delta.geo)}**、weather=**${String(r1.delta.weather)}**（读数 \`fetches=${JSON.stringify(r1.wx?.fetches)}\`）`,
  `- 记录：\`city=${String(r1.file?.city)}\`、\`source=${String(r1.file?.source)}\`、\`locationAt=${String(r1.file?.locationAt)}\`（＝自家钟 ${String(T0)}）、\`locationChangedAt=${String(r1.file?.locationChangedAt)}\``,
  `- 读数 \`ttl=${JSON.stringify(r1.wx?.ttl)}\`、\`due=${JSON.stringify(r1.wx?.due)}\``,
  '',
  '## ② +5 秒 ⇒ 不抓',
  '',
  `- 计数：geo=**${String(r2.delta.geo)}**、weather=**${String(r2.delta.weather)}**；\`due=${JSON.stringify(r2.wx?.due)}\`、\`skipped=${String(r2.wx?.skipped)}\``,
  `- 文件 \`observedAt\`：${String(r1.file?.observedAt)} → **${String(r2.file?.observedAt)}**（未改写）`,
  '',
  '## ③0 简报「拨 10 分钟」当场量一遍（算术出入，如实登记）',
  '',
  `- 时钟 \`T0+600\`＝${String(T_10MIN)}；天气 TTL＝\`${String(TTL_WEATHER)}\` 秒＝15 分钟 ⇒ **600 秒没到点**`,
  `- 计数：geo=**${String(r3a.delta.geo)}**、weather=**${String(r3a.delta.weather)}**；\`due=${JSON.stringify(r3a.wx?.due)}\`、\`skipped=${String(r3a.wx?.skipped)}\``,
  '- 结论：简报 ③ 的「拨 10 分钟」与其括号里的「天气过期」不自洽（10 分钟 < 15 分钟）。判据要的是**意图**（天气过期、定位未过期）⇒ 见下面的 ③（拨 `900+1` 秒）。',
  '',
  '## ③ 天气过期、定位未过期 ⇒ **只刷天气**',
  '',
  `- 时钟 \`T0+${String(TTL_WEATHER + 1)}\`＝${String(T3)}（越过天气 TTL \`${String(TTL_WEATHER)}\` 秒 1 秒；距上次定位仍 ${String(TTL_WEATHER + 1)} 秒 < 定位 TTL \`${String(TTL_LOCATION)}\` 秒）`,
  `- 计数：geo=**${String(r3.delta.geo)}**、weather=**${String(r3.delta.weather)}**；\`due=${JSON.stringify(r3.wx?.due)}\`、\`locationFrom=${String(r3.wx?.locationFrom)}\``,
  `- 累计：geo=**${String(net.geo)} 次**（限速端点全程只打了一次）；\`locationAt\` 仍 ${String(r3.file?.locationAt)}`,
  `- 简报此处写「拨 10 分钟」；但天气 TTL＝900 秒（15 分钟）⇒ 600 秒**不会**让天气过期（实测见 ③0：geo=0、weather=0）。本读数按**判据的意图**落（天气过期、定位未过期）＝拨 \`900+1\` 秒，并在 \`cfg.md\` 登记这处算术。`,
  '',
  '## ④ 两个都过期（拨 65 分钟）',
  '',
  `- 时钟 \`T3+3900\`＝${String(T4)}：天气距上次 ${String(65 * 60)} 秒 ≥ ${String(TTL_WEATHER)}、定位距上次 ${String(T4 - T0)} 秒 ≥ ${String(TTL_LOCATION)}`,
  `- 计数：geo=**${String(r4.delta.geo)}**、weather=**${String(r4.delta.weather)}**；\`due=${JSON.stringify(r4.wx?.due)}\`；\`locationAt\` ${String(r3.file?.locationAt)} → **${String(r4.file?.locationAt)}**`,
  `- 同城 ⇒ 无事件：\`locationChanged=${JSON.stringify(r4.wx?.locationChanged)}\``,
  '',
  '## 一句',
  '',
  `① geo=${String(r1.delta.geo)}/weather=${String(r1.delta.weather)}｜② geo=${String(r2.delta.geo)}/weather=${String(r2.delta.weather)}｜③0（10 分钟）geo=${String(r3a.delta.geo)}/weather=${String(r3a.delta.weather)}｜③（900+1 秒）geo=${String(r3.delta.geo)}/weather=${String(r3.delta.weather)}（只刷天气）｜④ geo=${String(r4.delta.geo)}/weather=${String(r4.delta.weather)} —— 两个 TTL 独立，各自到点各自刷。`,
  '',
].join('\n');
writeFileSync(join(OUT, 'ttl.md'), ttlMd, 'utf8');

const eventMd = [
  '# R80 · ⑤ 城市变更当事件（`_tmp/r80/event.md`）',
  '',
  '## 事件原文（这一次 `/turn` 真发出去的那一条）',
  '',
  '```json',
  JSON.stringify(r5.wx?.event ?? null),
  '```',
  '',
  `- 发出去的时刻：\`${String(T5)}\`（自家钟）；从 **杭州** → **宁波**（夹具第二次定位返回不同 city）`,
  `- **走既有事件入口**：入口的 \`log\` 流（\`ui-api.ts\` 的 \`config.log ?? defaultSignalLog\`，与 \`createSignalBridge\` 同一条）。本轮 log 里的事件行：`,
  '',
  '```',
  ...r5.logs.filter((line) => line.includes('location-changed')),
  '```',
  '',
  '## 读数（窗口能看的那一格）',
  '',
  '```json',
  JSON.stringify(r5.wx?.locationChanged ?? null),
  '```',
  '',
  `- 同时回交读数 \`event\`（事件原文，不转述）：\`${JSON.stringify(r5.wx?.event ?? null)}\``,
  `- 本拍抓取计数：geo=**${String(r5.delta.geo)}**、weather=**${String(r5.delta.weather)}**；\`due=${JSON.stringify(r5.wx?.due)}\``,
  '',
  '## 记录（旧城市没被静默丢掉）',
  '',
  '```json',
  JSON.stringify(r5.file, null, 1),
  '```',
  '',
  `- \`previousCity=${String(r5.file?.previousCity)}\`、\`locationChangedAt=${String(r5.file?.locationChangedAt)}\`、\`city=${String(r5.file?.city)}\``,
  `- 世界行（同一份盘上记录现算，取数口仍只读盘）：**${String(r5.worldLine)}**`,
  '',
  '## 一句',
  '',
  `⑤ 事件原文 \`{"kind":"location-changed","from":"杭州","to":"宁波","at":${String(T5)}}\`｜读数 \`locationChanged\` 出格｜记录 \`previousCity=杭州\`。`,
  '',
].join('\n');
writeFileSync(join(OUT, 'event.md'), eventMd, 'utf8');

const negMd = [
  '# R80 · ⑥⑦⑧ 负控制（`_tmp/r80/neg.md`）',
  '',
  '## ⑥ 定位失败 ⇒ 旧 city 保留、gap 有行、`/turn` 200',
  '',
  `- 做法：\`net.breakGeo=true\`（geo 分支抛 \`${net.breakMessage}\`），把钟拨到定位到点（\`${String(T6)}\`）。`,
  `- \`/turn\` status＝**${String(r6.status)}**（业务不因世界侧的网而 500）`,
  `- 记录 \`location.city\`＝**${String(r6.file?.city)}**（沿用上一拍的宁波，**没被覆盖成 null／空**）、\`locationAt=${String(r6.file?.locationAt)}\`（定位失败不推进）`,
  `- 读数 \`gap\`＝**${String(r6.gap)}**`,
  `- 本拍计数：geo=${String(r6.delta.geo)}、weather=${String(r6.delta.weather)}（天气照旧用**保留的城市**的经纬度取）`,
  `- 当拍无事件：\`event=${JSON.stringify(r6.event)}\`（city 没变 ⇒ 不该发变更事件）`,
  '',
  '## ⑦ 负控制：两个 TTL 真来自数据件（换一份 `ttlFile` 判定就变）',
  '',
  `- 夹具数据件 \`_tmp/r80/alt-wx-refresh.json\`：\`weatherTtlSeconds=30\`、\`locationTtlSeconds=60\`（与产品那份 900／3600 不同）`,
  `- \`T0+31\`：\`due=${JSON.stringify(a2.due)}\`、\`ttl=${JSON.stringify(a2.ttl)}\` ⇒ **只刷天气**（weather+1、geo+0）`,
  `- \`T0+61\`：\`due=${JSON.stringify(a3.due)}\` ⇒ **两个都刷**（geo+1、weather+1）；累计 geo=${String(altNet.geo)}、weather=${String(altNet.weather)}`,
  `- 判据：同一个函数、同一份代码，**只换数据件**，判定就跟着变 ⇒ 两个 TTL 不是写死在代码里的。`,
  '',
  '## ⑧ 数据件缺 ⇒ 本拍不抓＋`skipped` 点名（不拿默认值顶）',
  '',
  `- \`ttlFile=_tmp/r80/no-such-wx-refresh.json\` ⇒ \`refreshed=${String(missingTtl.refreshed)}\`、\`skipped=${String(missingTtl.skipped)}\`、\`ttl=${JSON.stringify(missingTtl.ttl)}\`（\`null\` 不是 0）`,
  `- 两个判定是分开的两个导出口：\`shouldRefreshWeather\`／\`shouldRefreshLocation\`（各判一条，互不覆盖）`,
  `- 兼容口 \`needsRefresh\`＝两条之或（R78 读数脚本的四条口径照旧成立）：${rows.filter((row) => row.id === '⑧').map((row) => row.detail).join(' ／ ')}`,
  '',
].join('\n');
writeFileSync(join(OUT, 'neg.md'), negMd, 'utf8');

/* cfg.md：两个 TTL 的落点（行号从源码现算，不手抄） */
const srcOf = (p) => readFileSync(join(ROOT, p), 'utf8');
const lineOf = (p, needle) => {
  const lines = srcOf(p).split('\n');
  const hits = lines.map((text, i) => (text.includes(needle) ? i + 1 : 0)).filter((n) => n > 0);
  return hits.length === 0 ? null : hits[0];
};
const PLACES = [
  ['**天气 TTL 的值**（数据件，唯一落点）', 'app/data/wx-refresh.json', '"weatherTtlSeconds"'],
  ['**定位 TTL 的值**（数据件，唯一落点）', 'app/data/wx-refresh.json', '"locationTtlSeconds"'],
  ['所有者裁定逐字引用（`_meta.ownerRuling`）', 'app/data/wx-refresh.json', '"ownerRuling"'],
  ['两个 TTL 的**唯一读取口**', 'app/src/adapters/wx-refresh-config.ts', 'export function loadWxRefreshTtl'],
  ['`/turn` 判定：天气', 'app/src/adapters/wx-refresh.ts', 'export function shouldRefreshWeather'],
  ['`/turn` 判定：定位', 'app/src/adapters/wx-refresh.ts', 'export function shouldRefreshLocation'],
  ['城市变更事件原文的形状', 'app/src/adapters/wx-refresh.ts', "kind: 'location-changed'"],
  ['事件出口（入口既有 log 流）', 'app/src/adapters/wx-refresh.ts', 'emitEvent: (event: WxLocationEvent)'],
  ['读数 `locationChanged`／`event` 回交', 'app/src/adapters/ui-api.ts', 'readings: { ...bundle.readings, wxRefresh'],
  ['`/app/open` 那条路的天气 TTL 也读数据件', 'app/src/adapters/ui-api-wx.ts', 'loadWxRefreshTtl().weatherSeconds'],
  ['历史常量（已不参与判定）', 'app/src/adapters/weather-reality.ts', 'export const REFRESH_INTERVAL_SECONDS'],
];
const placeRows = PLACES.map(([what, file, needle]) => ({ what, file, needle, line: lineOf(file, needle) }));
const cfgMd = [
  '# R80 · 两个 TTL 的落点与引用（`_tmp/r80/cfg.md`）',
  '',
  '**落点＝`app/data/wx-refresh.json`**（新数据件；与 `app/data/refresh-config.json`／`window-lines.json` 同类：配置常量进 `app/data`，不进缓存目录）。',
  '',
  '```json',
  JSON.stringify({ version: TTL.version, weatherTtlSeconds: TTL_WEATHER, locationTtlSeconds: TTL_LOCATION, _meta: TTL._meta }, null, 1),
  '```',
  '',
  '| 什么 | 文件 | 行 |',
  '|---|---|---|',
  ...placeRows.map((row) => `| ${row.what} | \`${row.file}\` | ${row.line === null ? '**未命中**' : String(row.line)} |`),
  '',
  '## 一句话口径',
  '- **天气 TTL＝900 秒**（所有者裁定「天气15分钟」，R78 起未变；R80 把数从代码搬到数据件）；',
  '- **定位 TTL＝3600 秒**（所有者裁定「城市1小时」，R80 新增）；',
  `- 两个判定互相独立：\`shouldRefreshWeather\`（无记录／距上次观测 ≥ ${String(TTL_WEATHER)} 秒）、\`shouldRefreshLocation\`（无 location／距上次定位 ≥ ${String(TTL_LOCATION)} 秒）；`,
  '- 代码里**没有**这两个数的字面量：唯一读取口 `loadWxRefreshTtl`，两条产品路（`/turn` 抓取、`/app/open` 读数口）都读它；',
  `- \`weather-reality.ts:REFRESH_INTERVAL_SECONDS = 900\` 仍导出，但**不参与任何判定**（只为 R78／R79 两份读数的旧脚本按名字引用而保留；\`app/src\` 内零调用点）。`,
  '',
  '## 与简报的一处算术出入（如实登记）',
  '- 简报 ③ 写「拨 10 分钟（天气过期、定位未过期）」；天气 TTL＝**900 秒**（15 分钟）⇒ 600 秒**不会**让天气过期。',
  `- 这笔算术**当场量过**（\`ttl.md\` 的 ③0）：拨到 \`T0+600\` ⇒ geo=**${String(r3a.delta.geo)}**、weather=**${String(r3a.delta.weather)}**（两个都未到点，\`due=${JSON.stringify(r3a.wx?.due)}\`）。`,
  '- 本读数另按**判据的意图**落一条（\`ttl.md\` 的 ③）：**900+1 秒**（越过天气 TTL 1 秒，仍远小于定位 TTL 3600 秒）⇒ geo=0、weather=1（只刷天气、不打限速端点）；',
  '- 简报 ④「拨 65 分钟」按**距上一次观察**再 +3900 秒实现（天气、定位两条都越过各自的 TTL）。',
  '',
].join('\n');
writeFileSync(join(OUT, 'cfg.md'), cfgMd, 'utf8');

writeFileSync(join(OUT, 'readings.json'), JSON.stringify({ failed, rows, turnRows, net, placeRows, ttl: TTL }, null, 1), 'utf8');
console.log(`\nR80 CHECK: ${String(rows.filter((row) => row.ok).length)} PASS / ${String(rows.filter((row) => !row.ok).length)} FAIL`);
process.exit(failed === 0 ? 0 : 1);
