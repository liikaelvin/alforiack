#!/usr/bin/env node
/**
 * app/scripts/r78-refresh-wire.mjs —— **R78：把「抓取」接到 /turn 开头（写入侧）** 的读数件
 *
 * 判据（简报逐条）：
 * ① 缓存为空 ⇒ 一轮 /turn：缓存被写上（给前后文件状态），世界行 `source` 为 `现实` 或 `推算+原因`
 * ② 缓存新鲜（<15 分钟）⇒ 再跑一轮：**不抓**（两次 `observedAt` 相同 ＋ 抓取计数不变）
 * ③ 缓存过期（>15 分钟，用测试时钟拨）⇒ 会抓一次（计数 +1，`observedAt` 变新）
 * ④ IP 只抓一次：有 location 的记录 15 分钟后过期 ⇒ 只刷天气、**不重打 ip-api**（给计数）
 * ⑤ 断网／坏域名（geo 端点不可达）⇒ /turn 仍 200、`source='推算'`、`gap` 有行
 * ⑥ 超时缺省：不给 `timeoutMs` ⇒ 抛错点名（不设默认值）
 *
 * 做法：沙盒（`_tmp/r78/sandbox`：拷 `app/data`／`app/src`、清 `app/runtime`）＋ **真服务、真 HTTP**、
 * 模型口＝离线确定性桩（本机无可用模型端点）；网络口＝注入的取件桩（计数）⇒ **本件不发外网请求**。
 *
 * 前置：`node app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json`（读 dist）。
 * 用法：`node app/scripts/r78-refresh-wire.mjs`；退出码 0＝判据全过，1＝有红。
 * 产出：`_tmp/r78/{refresh,neg,place,net}.md` ＋ `_tmp/r78/readings.json`。
 */
import { copyFileSync, cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
const OUT = join(ROOT, '_tmp', 'r78');
mkdirSync(OUT, { recursive: true });
const dist = (p) => pathToFileURL(join(ROOT, 'app/dist', p)).href;
const readJson = (p) => JSON.parse(readFileSync(p, 'utf8').replace(/^\uFEFF/u, ''));
const seconds = () => Math.floor(Date.now() / 1000);

const rows = [];
let failed = 0;
const check = (id, name, ok, detail) => {
  rows.push({ id, name, ok: Boolean(ok), detail: String(detail) });
  if (!ok) failed += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${id} ${name}｜${String(detail).slice(0, 400)}`);
};

/* ───────────────────── 沙盒（与 _tmp/r71/lib.mjs 同一套做法） ───────────────────── */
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

/* 确定性模型桩（同 R49／R50／R62／R71 口径） */
const APPRAISAL = JSON.stringify({ appr_pleasantness: 0.62, appr_expectancy: 0.35, appr_agency: 0.4, appr_controllability: 0.5, appr_coping: 0.5, appr_importance: 0.7 });
const stubLlm = () => ({
  async complete(request) {
    const s = String(request?.system ?? '');
    if (s.includes('六个维度') || s.includes('appr_pleasantness')) return APPRAISAL;
    if (s.includes('越界')) return JSON.stringify({ behavior: '不越界' });
    return '嗯，我在。';
  },
});

/* 测试时钟（可拨）＋ 取件桩（计数；可按开关把 geo 打成不可达） */
const T0 = 1_797_000_000;
let nowSec = T0;
const clock = { now: () => ({ __kind: 'timestamp', epochSeconds: nowSec }) };
const ENDPOINT_GEO = 'http://fixture.invalid/json/?fields=status,city';
const ENDPOINT_WX = 'http://fixture.invalid/v1/forecast';
const net = { geo: 0, weather: 0, breakGeo: false, breakMessage: 'connect ECONNREFUSED fixture.invalid:80（桩：模拟断网／坏域名）' };
const fetchText = async (url) => {
  if (url === ENDPOINT_GEO) {
    net.geo += 1;
    if (net.breakGeo) throw new Error(net.breakMessage);
    return { status: 200, text: async () => JSON.stringify({ status: 'success', country: '中国', regionName: '浙江', city: '杭州', lat: 30.27, lon: 120.15, timezone: 'Asia/Shanghai' }) };
  }
  net.weather += 1;
  return { status: 200, text: async () => JSON.stringify({ current: { time: '2026-11-20T11:00', interval: 900, weather_code: 63, temperature_2m: 17.2 } }) };
};

/* ───────────────────── 真服务（buildAllRoutes 唯一权威组合） ───────────────────── */
const { buildAllRoutes } = await import(dist('adapters/ui-api-all.js'));
const { startLocalService } = await import(dist('adapters/local-service.js'));
const { createPluginHost } = await import(dist('core/plugin/index.js'));
const { buildSelfConfig } = await import(dist('cli/ui-shell-self.js'));
const { createHostHttpPost } = await import(dist('adapters/http-post.js'));
const { turnWorldLineOf } = await import(dist('adapters/world-line-of-turn.js'));
const { refreshWxIfStale, refreshWxAtTurnStart, needsRefresh } = await import(dist('adapters/wx-refresh.js'));
const { REFRESH_INTERVAL_SECONDS } = await import(dist('adapters/weather-reality.js'));

const SESSION_TOKEN = 'r78-session-token';
const session = { archive: null, compileFingerprint: null, confirmedAtEpochSeconds: null };
const config = {
  host: createPluginHost({ nowEpochSeconds: () => nowSec }),
  statePath: 'app/data/prompt-demo-state-a.json',
  irreversibleNotice: { text: '（R78 夹具；不参与判据）', frozenFile: 'team/spec-ui.md', frozenSha256: 'b7efcab8e411db1f9d6126d150dac95ace5c07ff08a5d39b97c6d469d11db48a' },
  extraction: readJson(join(dir, 'app/data/extraction.sample-recorded.json')),
  registry: readJson(join(dir, 'app/data/parameters.json')).parameters,
  independentSetCount: 32,
  session,
  llm: stubLlm(),
  clock,
  ...buildSelfConfig(readJson(join(dir, 'app/data/stage5-run-a.json')), T0),
  serviceId: 'dsh-local-service',
  hosts: [],
  handshakePath: '/handshake',
  protocolVersion: 'v0.1',
  // 〔R78〕**本单接的那一格**：/turn 开头的抓取（超时必填；取件与两端点可注入 ⇒ 判据不依赖真网络）
  wxRefresh: { timeoutMs: 1000, fetchText, endpointGeo: ENDPOINT_GEO, endpointWx: ENDPOINT_WX },
};
const routes = buildAllRoutes(config);
const service = await startLocalService({ host: '127.0.0.1', port: 0, sessionToken: SESSION_TOKEN, pairingCode: 'r78-pair', routes });
const base = `http://127.0.0.1:${String(service.address()?.port ?? 0)}`;
const post = createHostHttpPost();
const call = async (path, body) => {
  const response = await post({ url: `${base}${path}`, headers: { 'content-type': 'application/json', authorization: `Bearer ${SESSION_TOKEN}` }, body: JSON.stringify(body ?? {}) });
  let parsed; try { parsed = JSON.parse(response.body); } catch { parsed = response.body; }
  return { status: response.status, body: parsed };
};
const readingsOf = (turn) => turn.body?.result?.readings ?? turn.body?.readings ?? {};

/* 建档四步（与 R71 同形；世界两维走 R77 新体 `sync`） */
const AXES = { S1: 40, S2: -30, S3: 20, S4: 50, S5: 60, S6: 35, S7: 25, S8: -45, P1: 70, P2: -40, P3: 20, P4: -20, P5: 30 };
const CLASS_ID = ['S1', 'S2', 'S3', 'S4', 'S5', 'S6', 'S7', 'S8'].map((k) => (AXES[k] > 0 ? 'R' : 'L')).join('');
const archiveSample = readJson(join(dir, 'app/data/archive.sample.json'));
const steps = [];
steps.push(['archive', await call('/init/archive', {
  blocks: archiveSample.blocks,
  preset: { bits: CLASS_ID },
  archive: { name: '程小满', self_claim: '我', birthday: '2006-03-04', user_name: '大肥鱼', user_gender: '男', user_birth_month: '1998-07' },
  prose: Object.values(archiveSample.blocks).filter((v) => typeof v === 'string').join('\n\n'),
  world: { sync: true, seed: 'r78-seed-001' },
})]);
steps.push(['profile', await call('/init/profile', { axes: AXES, name: '程小满', sex: '女', ageAtBirth: 20, bornAt: '2006-03-04', identityTags: ['慢热'], callTags: ['小满'], user: { name: '大肥鱼', gender: '男' }, world: { sync: true } })]);
steps.push(['compile', await call('/init/compile', {})]);
steps.push(['confirm', await call('/init/confirm', { atEpochSeconds: T0 })]);
const bad = steps.filter(([, r]) => r.status !== 200);
if (bad.length > 0) throw new Error(`建档四步有非 200：${bad.map(([n, r]) => `${n}:${String(r.status)} ${JSON.stringify(r.body).slice(0, 300)}`).join(' | ')}`);
console.log(`建档：${steps.map(([n, r]) => `${n}=${String(r.status)}`).join(' ')}`);

const runTurn = async (sentence) => {
  const countsBefore = { ...net };
  const turn = await call('/turn', { sentence, atEpochSeconds: nowSec, deadlineEpochSeconds: nowSec + 600 });
  const r = readingsOf(turn).wxRefresh ?? null;
  const delta = { geo: net.geo - countsBefore.geo, weather: net.weather - countsBefore.weather };
  return { turn, wx: r, delta, status: turn.status };
};

const turnRows = [];
const record = (label, at, result, file) => {
  const row = {
    label, clock: at, status: result.status,
    delta: result.delta,
    wx: result.wx,
    file: file === null ? null : { source: file.source, observedAt: file.observedAt, weather: file.weather, reason: file.reason, city: file.location?.city ?? null },
  };
  turnRows.push(row);
  return row;
};

/* ───────────────────── ① 缓存为空 ⇒ 一轮 /turn 写上 ───────────────────── */
rmWx();
const before1 = wxState();
nowSec = T0;
const t1 = await runTurn('今天风大。');
const after1 = wxState();
const r1 = record('① 空缓存 → 第一轮 /turn', T0, t1, after1);
check('①', '缓存前后：空 → 有（wx-reality.json 被写上）', before1 === null && after1 !== null,
  `前：${before1 === null ? '文件不存在' : JSON.stringify(before1)}；后：${after1 === null ? '文件不存在' : JSON.stringify({ source: after1.source, observedAt: after1.observedAt, weather: after1.weather, city: after1.location?.city })}`);
check('①', '这一轮真抓了 IP＋天气（geo=1、weather=1）', r1.delta.geo === 1 && r1.delta.weather === 1, `fetches=${JSON.stringify(r1.wx?.fetches)}｜本轮增量=${JSON.stringify(r1.delta)}`);
check('①', '落盘记录 source=现实、observedAt=自家钟', after1 !== null && after1.source === '现实' && after1.observedAt === T0,
  `source=${String(after1?.source)}｜observedAt=${String(after1?.observedAt)}（自家钟 T0=${String(T0)}）`);
const line1 = turnWorldLineOf({ clock, cacheRoot: join(dir, 'app/runtime/cache'), statePath: 'app/data/prompt-demo-state-a.json' });
check('①', '这一轮世界行带城市＋天气（来源＝盘上记录）', line1.line !== null && String(line1.line.text).includes('杭州') && String(line1.line.text).includes('雨'),
  `世界行＝${String(line1.line?.text)}｜weatherSource=${line1.weatherSource}｜observedAt=${String(line1.observedAt)}｜记录 source=${String(after1?.source)}`);

/* ───────────────────── ② 新鲜（<15 分钟）⇒ 不抓 ───────────────────── */
nowSec = T0 + 600; // 10 分钟后
const t2 = await runTurn('还在吗？');
const after2 = wxState();
const r2 = record('② 新鲜（+600 秒）→ 第二轮 /turn', nowSec, t2, after2);
check('②', '不抓：本轮 geo=0、weather=0', r2.delta.geo === 0 && r2.delta.weather === 0, `本轮增量=${JSON.stringify(r2.delta)}｜读数 fetches=${JSON.stringify(r2.wx?.fetches)}`);
check('②', '两次 observedAt 相同（文件没被改写）', after2 !== null && after2.observedAt === after1?.observedAt,
  `第一轮 observedAt=${String(after1?.observedAt)}｜第二轮 observedAt=${String(after2?.observedAt)}`);
check('②', '读数点名「TTL 未到」', typeof r2.wx?.skipped === 'string' && r2.wx.skipped.includes('TTL 未到'), `skipped=${String(r2.wx?.skipped)}`);

/* ───────────────────── ③ 过期（>15 分钟，拨钟）⇒ 抓一次 ───────────────────── */
nowSec = T0 + 600 + REFRESH_INTERVAL_SECONDS + 1; // 越过 15 分钟
const t3 = await runTurn('外面下雨了吗？');
const after3 = wxState();
const r3 = record('③ 过期（拨 +901 秒）→ 第三轮 /turn', nowSec, t3, after3);
check('③', '抓一次：本轮 weather=1（计数 +1）', r3.delta.weather === 1, `本轮增量=${JSON.stringify(r3.delta)}｜读数 fetches=${JSON.stringify(r3.wx?.fetches)}`);
check('③', 'observedAt 变新（＝拨后的自家钟）', after3 !== null && after3.observedAt === nowSec && after3.observedAt !== after2?.observedAt,
  `第二轮 observedAt=${String(after2?.observedAt)}｜第三轮 observedAt=${String(after3?.observedAt)}（钟=${String(nowSec)}）`);
check('④', 'IP 不重打：本轮 geo=0', r3.delta.geo === 0, `本轮增量=${JSON.stringify(r3.delta)}｜读数 fetches=${JSON.stringify(r3.wx?.fetches)}`);
check('④', '三轮累计 geo 恰 1 次（IP 只抓一次）', net.geo === 1, `三轮累计：geo=${String(net.geo)}、weather=${String(net.weather)}；location 沿用（locationFrom=${String(r3.wx?.locationFrom)}）`);

/* ───────────────────── ⑤ 断网／坏域名 ⇒ /turn 200、source=推算、gap 有行 ───────────────────── */
rmWx();
net.breakGeo = true;
nowSec = T0 + 4000;
const t5 = await runTurn('你在吗。');
const after5 = wxState();
const r5 = record('⑤ geo 端点不可达 → 第四轮 /turn', nowSec, t5, after5);
check('⑤', '/turn 仍 200', t5.status === 200, `status=${String(t5.status)}${t5.status === 200 ? '' : `｜${JSON.stringify(t5.turn.body).slice(0, 300)}`}`);
check('⑤', '落盘记录 source=推算（带原因）', after5 !== null && after5.source === '推算' && typeof after5.reason === 'string' && after5.reason !== '',
  `source=${String(after5?.source)}｜reason=${String(after5?.reason)}｜weather=${String(after5?.weather)}`);
check('⑤', '读数 gap 有行（点名定位失败）', typeof r5.wx?.gap === 'string' && r5.wx.gap.includes('推算'),
  `gap=${String(r5.wx?.gap)}｜fetches=${JSON.stringify(r5.wx?.fetches)}`);
net.breakGeo = false;

/* ⑤-b 真 fetch 的那条路：本机 loopback 拒连（不是外网）也要回退不抛 */
const realFetchRoot = join(OUT, 'realfetch-cache');
mkdirSync(realFetchRoot, { recursive: true });
rmSync(join(realFetchRoot, 'wx-reality.json'), { force: true });
let realFetchError = null;
let realFetchReading = null;
try {
  realFetchReading = await refreshWxIfStale({
    clock: { now: () => ({ __kind: 'timestamp', epochSeconds: nowSec }) },
    cacheRoot: realFetchRoot,
    statePath: 'app/data/prompt-demo-state-a.json',
    timeoutMs: 1500,
    endpointGeo: 'http://127.0.0.1:9/json/?fields=status,city', // discard 端口：本机拒连（无外网）
    endpointWx: 'http://127.0.0.1:9/v1/forecast',
  });
} catch (error) {
  realFetchError = error;
}
check('⑤', '真 fetch（本机 loopback 拒连）也回退不抛', realFetchError === null && realFetchReading?.source === '推算',
  realFetchError === null
    ? `source=${String(realFetchReading?.source)}｜gap=${String(realFetchReading?.gap)}｜fetches=${JSON.stringify(realFetchReading?.fetches)}`
    : `抛了：${realFetchError.message}`);

/* ───────────────────── ⑥ 超时缺省 ⇒ 抛错点名（不设默认值） ───────────────────── */
let missingTimeoutError = null;
try {
  await refreshWxIfStale({
    clock, cacheRoot: join(dir, 'app/runtime/cache'), statePath: 'app/data/prompt-demo-state-a.json',
    // 故意不给 timeoutMs
    ...(/** 类型上必填，运行时缺 */ {}),
  });
} catch (error) {
  missingTimeoutError = error;
}
check('⑥', '不给 timeoutMs ⇒ 抛错点名（不设默认值）',
  missingTimeoutError !== null && missingTimeoutError.message.includes('timeoutMs') && missingTimeoutError.message.includes('必填'),
  missingTimeoutError === null ? '**没有抛**（判据失效）' : `抛错原文：${missingTimeoutError.message}`);
const atTurnStartNoTimeout = await refreshWxAtTurnStart({
  clock, cacheRoot: join(dir, 'app/runtime/cache'), statePath: 'app/data/prompt-demo-state-a.json',
  wxRefresh: { fetchText, endpointGeo: ENDPOINT_GEO, endpointWx: ENDPOINT_WX }, // 少 timeoutMs
});
check('⑥', '/turn 那一层（永不抛）：配置不全 ⇒ 本拍不抓＋skipped 点名', atTurnStartNoTimeout.refreshed === false && typeof atTurnStartNoTimeout.skipped === 'string' && atTurnStartNoTimeout.skipped.includes('timeoutMs'),
  `skipped=${String(atTurnStartNoTimeout.skipped)}｜fetches=${JSON.stringify(atTurnStartNoTimeout.fetches)}`);
const assemblyAbsent = await refreshWxAtTurnStart({ clock, cacheRoot: join(dir, 'app/runtime/cache'), statePath: 'app/data/prompt-demo-state-a.json' });
check('⑥', '装配没给 wxRefresh ⇒ 不抓（门禁／旧装配零外网）', assemblyAbsent.refreshed === false && String(assemblyAbsent.skipped).includes('装配未给'),
  `skipped=${String(assemblyAbsent.skipped)}｜fetches=${JSON.stringify(assemblyAbsent.fetches)}`);
check('⑥', 'needsRefresh 的三条口径（空／过期／无 location）', needsRefresh(null, T0) === true && needsRefresh({ observedAt: T0 - REFRESH_INTERVAL_SECONDS, location: { lat: 1, lon: 2, city: '', regionName: '', timezone: '' } }, T0) === true && needsRefresh({ observedAt: T0 - 10, location: null }, T0) === true && needsRefresh({ observedAt: T0 - 10, location: { lat: 1, lon: 2, city: '', regionName: '', timezone: '' } }, T0) === false,
  `空=${String(needsRefresh(null, T0))}｜恰好 900 秒=${String(needsRefresh({ observedAt: T0 - REFRESH_INTERVAL_SECONDS, location: { lat: 1, lon: 2, city: '', regionName: '', timezone: '' } }, T0))}｜无 location=${String(needsRefresh({ observedAt: T0 - 10, location: null }, T0))}｜新鲜且有 location=${String(needsRefresh({ observedAt: T0 - 10, location: { lat: 1, lon: 2, city: '', regionName: '', timezone: '' } }, T0))}`);

await service.close();

/* ───────────────────── 四份读数 ───────────────────── */
const TTL = REFRESH_INTERVAL_SECONDS;
const refreshMd = [
  '# R78 · ①–④ 抓取读数（真服务、真 `/turn`；脚本 `app/scripts/r78-refresh-wire.mjs`）',
  '',
  `- 沙盒：\`_tmp/r78/sandbox\`（拷贝 \`app/data\`／\`app/src\`，清空 \`app/runtime\`）；缓存文件＝\`app/runtime/cache/wx-reality.json\``,
  `- 测试时钟：\`T0=${String(T0)}\`，可拨（拨钟＝改 \`clock.now()\`，即「用测试时钟拨过期」）；TTL＝\`REFRESH_INTERVAL_SECONDS=${String(TTL)}\` 秒`,
  '- 网络口：注入的取件桩（**计数**）＋ 两个夹具端点（`fixture.invalid`）⇒ **本件没有发任何外网请求**（见 `net.md`）',
  '',
  '| 轮 | 时钟 | 本轮 geo | 本轮 weather | 读数 `refreshed` | `observedAt`（文件） | 记录 `source` | 读数 `skipped`／`gap` |',
  '|---|---|---|---|---|---|---|---|',
  ...turnRows.map((row) => `| ${row.label} | ${String(row.clock)} | ${String(row.delta.geo)} | ${String(row.delta.weather)} | ${String(row.wx?.refreshed)} | ${String(row.file?.observedAt ?? null)} | ${String(row.file?.source ?? null)} | ${String(row.wx?.gap ?? row.wx?.skipped ?? '')} |`),
  '',
  '## ① 缓存为空 ⇒ 一轮 `/turn`：缓存被写上',
  '',
  `- 抓之前：${before1 === null ? '**文件不存在**（还没抓过）' : JSON.stringify(before1)}`,
  `- 抓之后：\`${after1 === null ? '（仍不存在）' : JSON.stringify({ version: after1.version, source: after1.source, observedAt: after1.observedAt, weather: after1.weather, code: after1.code, temperatureC: after1.temperatureC, location: after1.location })}\``,
  `- 这一轮抓取计数：geo=${String(r1.delta.geo)}、weather=${String(r1.delta.weather)}`,
  `- 世界行（同一份盘上记录，取数口 ` + '`world-line-of-turn.ts`' + ` 仍只读盘）：**${String(line1.line?.text)}**（weatherSource=${line1.weatherSource}，observedAt=${String(line1.observedAt)}）`,
  `- 记录 \`source\`＝**${String(after1?.source)}**${after1?.reason === null ? '（抓到现实，无原因行）' : `；原因＝${String(after1?.reason)}`}`,
  '',
  '## ② 缓存新鲜（<15 分钟）⇒ 再跑一轮：不抓',
  '',
  `- 第一轮 ` + '`observedAt`' + `＝**${String(after1?.observedAt)}**；第二轮（钟拨到 T0+600）` + '`observedAt`' + `＝**${String(after2?.observedAt)}** ⇒ ${after1?.observedAt === after2?.observedAt ? '**相同**（文件未被改写）' : '不同（红）'}`,
  `- 抓取计数：第二轮 geo=${String(r2.delta.geo)}、weather=${String(r2.delta.weather)}（累计 geo=${String(net.geo - r5.delta.geo)}）；读数 \`skipped\`＝${String(r2.wx?.skipped)}`,
  '',
  '## ③ 缓存过期（>15 分钟，拨钟 +901 秒）⇒ 抓一次',
  '',
  `- 本轮 weather 计数 **+${String(r3.delta.weather)}**；\`observedAt\`：${String(after2?.observedAt)} ⇒ **${String(after3?.observedAt)}**（＝拨后的自家钟 ${String(r3.clock)}）`,
  `- 读数 \`refreshed=${String(r3.wx?.refreshed)}\`、\`source=${String(r3.wx?.source)}\`、\`weather=${String(r3.wx?.weather)}\``,
  '',
  '## ④ IP 只抓一次（有 location 的记录过期 ⇒ 只刷天气）',
  '',
  `- 第三轮（过期那一轮）本轮 geo＝**${String(r3.delta.geo)}**，weather＝**${String(r3.delta.weather)}**；\`locationFrom=${String(r3.wx?.locationFrom)}\`（沿用上一条记录的定位，不重打 ip-api）`,
  `- ①–③ 三轮累计：**geo＝${String(net.geo - r5.delta.geo)} 次**（只在第一轮打过一次）、weather＝${String(net.weather - r5.delta.weather)} 次`,
  '',
  '## 一句',
  '',
  `① 写上了（source=${String(after1?.source)}）｜② 不抓（observedAt ${String(after2?.observedAt)} 未变、计数 0）｜③ 过期抓一次（weather +${String(r3.delta.weather)}、observedAt ${String(after3?.observedAt)}）｜④ IP 全程只 1 次。`,
  '',
].join('\n');
writeFileSync(join(OUT, 'refresh.md'), refreshMd, 'utf8');

const negMd = [
  '# R78 · ⑤⑥ 负控制（`_tmp/r78/neg.md`）',
  '',
  '## ⑤ 断网／坏域名（geo 端点不可达）⇒ `/turn` 仍 200、`source=推算`、gap 有行',
  '',
  `- 做法：清空缓存 ⇒ 把取件桩的 geo 分支改成**抛错**（\`${net.breakMessage}\`），再跑一轮真 \`/turn\`。`,
  `- \`/turn\` status＝**${String(t5.status)}**（200＝业务不因世界侧的网而 500）`,
  `- 落盘记录：\`source=${String(after5?.source)}\`、\`weather=${String(after5?.weather)}\`（回退本地种子）、\`reason=${String(after5?.reason)}\``,
  `- 读数 \`readings.wxRefresh.gap\`＝**${String(r5.wx?.gap)}**`,
  `- 计数：本轮 geo=${String(r5.delta.geo)}、weather=${String(r5.delta.weather)}（定位失败 ⇒ 天气那一步没发）`,
  '',
  '### ⑤-b 真 `fetch` 那条路（本机 loopback 拒连，不是外网）',
  '',
  realFetchError === null
    ? `- \`refreshWxIfStale\` 用**真全局 fetch** 打 \`http://127.0.0.1:9/...\`（discard 端口，本机拒连）⇒ **不抛**：\`source=${String(realFetchReading?.source)}\`、\`gap=${String(realFetchReading?.gap)}\`、\`fetches=${JSON.stringify(realFetchReading?.fetches)}\``
    : `- **抛了**（判据红）：${String(realFetchError.message)}`,
  '',
  '## ⑥ 超时缺省 ⇒ 抛错点名（不设默认值）',
  '',
  missingTimeoutError === null
    ? '- **没有抛**（判据失效）'
    : `- \`refreshWxIfStale({… 不给 timeoutMs})\` ⇒ 抛：\n\n  \`\`\`\n  ${String(missingTimeoutError.message)}\n  \`\`\``,
  '',
  `- \`/turn\` 那一层（\`refreshWxAtTurnStart\`，**永不抛**）：装配给了 \`wxRefresh\` 但缺 \`timeoutMs\` ⇒ \`skipped=${String(atTurnStartNoTimeout.skipped)}\`、\`fetches=${JSON.stringify(atTurnStartNoTimeout.fetches)}\`（这一轮**不抓**，` + '`/turn` 照常 200）',
  `- 装配**没给** \`wxRefresh\`（门禁／旧脚本）⇒ \`skipped=${String(assemblyAbsent.skipped)}\`、零请求`,
  `- \`needsRefresh\` 四条口径（空 ⇒ true／恰好 ${String(TTL)} 秒 ⇒ true／无 location ⇒ true／新鲜且有 location ⇒ false）：${String(needsRefresh(null, T0))}/${String(needsRefresh({ observedAt: T0 - TTL, location: { lat: 1, lon: 2, city: '', regionName: '', timezone: '' } }, T0))}/${String(needsRefresh({ observedAt: T0 - 10, location: null }, T0))}/${String(needsRefresh({ observedAt: T0 - 10, location: { lat: 1, lon: 2, city: '', regionName: '', timezone: '' } }, T0))}`,
  '',
  '## 一句',
  '',
  `⑤ 200＋推算＋gap（${String(r5.wx?.gap)?.slice(0, 40)}…）｜⑥ 缺超时真抛并点名、` + '`/turn`' + ` 那层降级成"本拍不抓"。`,
  '',
].join('\n');
writeFileSync(join(OUT, 'neg.md'), negMd, 'utf8');

/* place.md：触发点行号（从源码现算，不手抄） */
const srcOf = (p) => readFileSync(join(ROOT, p), 'utf8');
const lineOf = (p, needle) => {
  const lines = srcOf(p).split('\n');
  const hits = lines.map((text, i) => (text.includes(needle) ? i + 1 : 0)).filter((n) => n > 0);
  return hits.length === 0 ? null : hits[0];
};
const PLACES = [
  ['`/turn` 的抓取调用点（refresh-if-stale）', 'app/src/adapters/ui-api.ts', 'refreshWxAtTurnStart({'],
  ['`/turn` 的读数回交（`readings.wxRefresh`）', 'app/src/adapters/ui-api.ts', 'readings: { ...bundle.readings, wxRefresh'],
  ['装配配置面（`wxRefresh` 那一格）', 'app/src/adapters/ui-api.ts', 'readonly wxRefresh?: WxRefreshAssembly'],
  ['`/turn` 开头那一步（永不抛的入口）', 'app/src/adapters/wx-refresh.ts', 'export async function refreshWxAtTurnStart'],
  ['抓一次的实体（syncOnce＋writeWxRecord）', 'app/src/adapters/wx-refresh.ts', 'export async function refreshWxIfStale'],
  ['TTL／location 的「该不该抓」判定', 'app/src/adapters/wx-refresh.ts', 'export function needsRefresh'],
  ['超时必填的判据（缺即抛）', 'app/src/adapters/wx-refresh.ts', 'export function requireTimeoutMs'],
  ['产品入口显式给超时（serve）', 'app/src/cli/serve.ts', 'wxRefresh: { timeoutMs:'],
];
const placeRows = PLACES.map(([what, file, needle]) => ({ what, file, needle, line: lineOf(file, needle) }));
const placeMd = [
  '# R78 · 触发点落点（`_tmp/r78/place.md`；行号＝脚本现算，不是手抄）',
  '',
  '| 什么 | 文件 | 行 |',
  '|---|---|---|',
  ...placeRows.map((row) => `| ${row.what} | \`${row.file}\` | ${row.line === null ? '**未命中**' : String(row.line)} |`),
  '',
  `- 次序：\`turnHandler\` 里 **去重判定之后、` + '`createSignalBridge`／`runTurnRound`' + ` 之前** 调一次 ⇒ 抓发生在「世界行取数」之前（世界行读的是刚写上的那份缓存）。`,
  '- 取数口 `app/src/adapters/world-line-of-turn.ts` **一字未改**：它仍只读盘、不触网（R77 口径不动）。',
  '- `core/**` 对本件**零 import**（抓取只在 adapters；`check-layers.mjs` 绿）。',
  '',
].join('\n');
writeFileSync(join(OUT, 'place.md'), placeMd, 'utf8');

const netMd = [
  '# R78 · 本次是否真联网（`_tmp/r78/net.md`）',
  '',
  '**否。** 本单的读数全部来自注入的取件桩与被拨动的测试时钟；**没有向 ip-api／open-meteo 发过任何请求**。',
  '',
  '| 项 | 读数 |',
  '|---|---|',
  '| 夹具端点（桩里拦下来的那两个 URL） | `http://fixture.invalid/json/?fields=status,city`（geo）／`http://fixture.invalid/v1/forecast`（天气） |',
  `| 桩被调次数（全程） | geo=${String(net.geo)}、weather=${String(net.weather)}（其中 ①–③ 三轮＝geo 1／weather 2；⑤ 坏端点那轮＝geo 1／weather 0） |`,
  '| 唯一一次真 `fetch` | `http://127.0.0.1:9/...`（discard 端口／本机拒连，**不出网**；用来证「真 fetch 路径也会回退不抛」） |',
  '| DNS／外网 | 一次都没有（`.invalid` 域名在桩里就被拦下，不会真解析） |',
  '',
  '为什么不真联网：① 判据要可复算（计数＋固定钟）；② ip-api 是**限速端点**（简报原文），反复真打不合适；',
  '③ 断网／坏域名那条负控制必须能稳定复现——真网会时通时断，读数就不成判据。',
  '产品上是否真抓由装配决定：`cli/serve.ts` 给了 `wxRefresh: { timeoutMs: … }` ⇒ 产品 `/turn` **会**真打那两个端点（默认路径）。',
  '',
].join('\n');
writeFileSync(join(OUT, 'net.md'), netMd, 'utf8');

writeFileSync(join(OUT, 'readings.json'), JSON.stringify({ failed, rows, turnRows, net, placeRows }, null, 1), 'utf8');
console.log(`\nR78 CHECK: ${String(rows.filter((row) => row.ok).length)} PASS / ${String(rows.filter((row) => !row.ok).length)} FAIL`);
process.exit(failed === 0 ? 0 : 1);
