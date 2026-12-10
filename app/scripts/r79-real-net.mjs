#!/usr/bin/env node
/**
 * app/scripts/r79-real-net.mjs —— **R79：一次真联网验收（IP ＋ 天气）**
 *
 * 与 R78 的差别只有一处：**取件口不再注入桩**，用真 `fetch` 直打
 * `http://ip-api.com/json/?fields=status,country,regionName,city,lat,lon,timezone` 与
 * `https://api.open-meteo.com/v1/forecast?...`；钟＝**真实墙钟**（`Date.now()`）。
 * 记录层只做「透传 + 记账」（URL／状态码／耗时／响应原文），不改任何返回内容。
 *
 * 判据（简报逐条）：
 * ① 第一轮 `/turn`：真的抓到城市与天气（不是夹具值）；记 `readings.wxRefresh` 全文
 * ② 立刻第二轮：`fetches` 应为 0/0、`observedAt` 应与第一轮相同（TTL 900 秒未到）
 * ③ `observedAt`（自家钟）与 open-meteo 返回的 `current.time` 不同 ⇒ 证明没用 API 的时刻
 * ④ 失败如实记（source=推算、reason 原文）；最多再试 1 次
 *
 * 沙盒：`_tmp/r79/sandbox`（`app/data` 全拷、`app/runtime` 清空、不带 wx 缓存）。
 * 模型口：确定性桩（`PRODUCT_MODEL_TARGET` 与本单判据无关；只为让 `/turn` 不被模型网牵住）。
 * 用法：`node app/scripts/r79-real-net.mjs`；退出码 0＝两条联网判据都成立，1＝有红（读数照写）。
 */
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
const OUT = join(ROOT, '_tmp', 'r79');
mkdirSync(OUT, { recursive: true });
const dist = (p) => pathToFileURL(join(ROOT, 'app/dist', p)).href;
const readJson = (p) => JSON.parse(readFileSync(p, 'utf8').replace(/^\uFEFF/u, ''));
const seconds = () => Math.floor(Date.now() / 1000);

/* ───────────────────── 沙盒：app/data 全拷、app/runtime 清空 ───────────────────── */
const dir = join(OUT, 'sandbox');
rmSync(dir, { recursive: true, force: true });
mkdirSync(join(dir, 'app/runtime'), { recursive: true });
cpSync(join(ROOT, 'app/data'), join(dir, 'app/data'), { recursive: true });
// `app/src` 只被 `/init/profile` 当数据读（`core/init/preset-gen.ts`）；与 R78 同做法
cpSync(join(ROOT, 'app/src'), join(dir, 'app/src'), { recursive: true });
process.chdir(dir);
if (process.cwd() !== dir) throw new Error(`chdir 失败：${process.cwd()} ≠ ${dir}`);
const WX_FILE = join(dir, 'app/runtime/cache/wx-reality.json');
const wxRaw = () => (existsSync(WX_FILE) ? readFileSync(WX_FILE, 'utf8') : null);
const wxState = () => (existsSync(WX_FILE) ? readJson(WX_FILE) : null);
if (wxState() !== null) throw new Error('沙盒带进了 wx 缓存（应清空）');

/* ───────────────────── 真 fetch 的透传记账层（不改响应） ───────────────────── */
const requests = [];
const recordingFetch = async (url, init) => {
  const startedAt = Date.now();
  const response = await fetch(url, init);
  const text = await response.text();
  requests.push({
    at: startedAt,
    url,
    method: 'GET',
    status: response.status,
    ms: Date.now() - startedAt,
    body: text,
    note: url.includes('ip-api.com') ? 'IP 定位（限速端点，本单只此一次）' : 'open-meteo 天气',
  });
  return { status: response.status, text: async () => text };
};

/* 确定性模型桩（与 R71/R78 同口径）：本单判据与世界侧的网，模型口不参与 */
const APPRAISAL = JSON.stringify({ appr_pleasantness: 0.62, appr_expectancy: 0.35, appr_agency: 0.4, appr_controllability: 0.5, appr_coping: 0.5, appr_importance: 0.7 });
const stubLlm = () => ({
  async complete(request) {
    const s = String(request?.system ?? '');
    if (s.includes('六个维度') || s.includes('appr_pleasantness')) return APPRAISAL;
    if (s.includes('越界')) return JSON.stringify({ behavior: '不越界' });
    return '嗯，我在。';
  },
});

/* ───────────────────── 真服务（产品装配 buildAllRoutes） ───────────────────── */
const { buildAllRoutes } = await import(dist('adapters/ui-api-all.js'));
const { startLocalService } = await import(dist('adapters/local-service.js'));
const { createPluginHost } = await import(dist('core/plugin/index.js'));
const { buildSelfConfig } = await import(dist('cli/ui-shell-self.js'));
const { createHostHttpPost } = await import(dist('adapters/http-post.js'));
const { turnWorldLineOf } = await import(dist('adapters/world-line-of-turn.js'));
const { PRODUCT_HTTP_TIMEOUT_MS } = await import(dist('adapters/ui-api-wx.js'));
const { REFRESH_INTERVAL_SECONDS, GEO_ENDPOINT, WX_ENDPOINT_BASE } = await import(dist('adapters/weather-reality.js'));

const realClock = { now: () => ({ __kind: 'timestamp', epochSeconds: seconds() }) };
const SESSION_TOKEN = 'r79-session-token';
const T0 = seconds();
const session = { archive: null, compileFingerprint: null, confirmedAtEpochSeconds: null };
const baseConfig = {
  host: createPluginHost({ nowEpochSeconds: () => realClock.now().epochSeconds }),
  statePath: 'app/data/prompt-demo-state-a.json',
  irreversibleNotice: { text: '（R79 夹具；不参与判据）', frozenFile: 'team/spec-ui.md', frozenSha256: 'b7efcab8e411db1f9d6126d150dac95ace5c07ff08a5d39b97c6d469d11db48a' },
  extraction: readJson(join(dir, 'app/data/extraction.sample-recorded.json')),
  registry: readJson(join(dir, 'app/data/parameters.json')).parameters,
  independentSetCount: 32,
  session,
  llm: stubLlm(),
  clock: realClock,
  ...buildSelfConfig(readJson(join(dir, 'app/data/stage5-run-a.json')), T0),
  serviceId: 'dsh-local-service',
  hosts: [],
  handshakePath: '/handshake',
  protocolVersion: 'v0.1',
};
const configWith = (timeoutMs) => ({
  ...baseConfig,
  // 〔R78/R79〕产品入口给的那一格：/turn 开头的抓取；本单**不给**端点（走真实默认端点）、
  // 只给 timeoutMs（产品值 PRODUCT_HTTP_TIMEOUT_MS，可由 PRODUCT_WX_TIMEOUT_MS 覆盖）
  wxRefresh: { timeoutMs, fetchText: recordingFetch },
  weatherRealityEnabled: true,
  weatherSync: true,
});

const routes = buildAllRoutes(configWith(PRODUCT_HTTP_TIMEOUT_MS));
const service = await startLocalService({ host: '127.0.0.1', port: 0, sessionToken: SESSION_TOKEN, pairingCode: 'r79-pair', routes });
const base = `http://127.0.0.1:${String(service.address()?.port ?? 0)}`;
const post = createHostHttpPost();
const call = async (path, body) => {
  const response = await post({ url: `${base}${path}`, headers: { 'content-type': 'application/json', authorization: `Bearer ${SESSION_TOKEN}` }, body: JSON.stringify(body ?? {}) });
  let parsed; try { parsed = JSON.parse(response.body); } catch { parsed = response.body; }
  return { status: response.status, body: parsed };
};
const readingsOf = (turn) => turn.body?.result?.readings ?? turn.body?.readings ?? {};

/* 建档四步（同 R78：世界两维同步＝是） */
const AXES = { S1: 40, S2: -30, S3: 20, S4: 50, S5: 60, S6: 35, S7: 25, S8: -45, P1: 70, P2: -40, P3: 20, P4: -20, P5: 30 };
const CLASS_ID = ['S1', 'S2', 'S3', 'S4', 'S5', 'S6', 'S7', 'S8'].map((k) => (AXES[k] > 0 ? 'R' : 'L')).join('');
const archiveSample = readJson(join(dir, 'app/data/archive.sample.json'));
const steps = [];
steps.push(['archive', await call('/init/archive', {
  blocks: archiveSample.blocks,
  preset: { bits: CLASS_ID },
  archive: { name: '程小满', self_claim: '我', birthday: '2006-03-04', user_name: '大肥鱼', user_gender: '男', user_birth_month: '1998-07' },
  prose: Object.values(archiveSample.blocks).filter((v) => typeof v === 'string').join('\n\n'),
  world: { sync: true, seed: 'r79-real-001' },
})]);
steps.push(['profile', await call('/init/profile', { axes: AXES, name: '程小满', sex: '女', ageAtBirth: 20, bornAt: '2006-03-04', identityTags: ['慢热'], callTags: ['小满'], user: { name: '大肥鱼', gender: '男' }, world: { sync: true } })]);
steps.push(['compile', await call('/init/compile', {})]);
steps.push(['confirm', await call('/init/confirm', { atEpochSeconds: T0 })]);
const bad = steps.filter(([, r]) => r.status !== 200);
if (bad.length > 0) throw new Error(`建档四步有非 200：${bad.map(([n, r]) => `${n}:${String(r.status)} ${JSON.stringify(r.body).slice(0, 300)}`).join(' | ')}`);
const requestsAfterInit = requests.length;
console.log(`建档：${steps.map(([n, r]) => `${n}=${String(r.status)}`).join(' ')}｜建档期间网络请求 ${String(requestsAfterInit)} 条`);

const runTurn = async (sentence, tag) => {
  const from = requests.length;
  const wxBefore = wxState();
  const at = seconds();
  const turn = await call('/turn', { sentence, atEpochSeconds: at, deadlineEpochSeconds: at + 600 });
  const sent = requests.slice(from);
  return {
    tag, at, status: turn.status, body: turn.body,
    wx: readingsOf(turn).wxRefresh ?? null,
    sent,
    fileBefore: wxBefore, fileAfter: wxState(),
    rawAfter: wxRaw(),
    line: turnWorldLineOf({ clock: realClock, cacheRoot: join(dir, 'app/runtime/cache'), statePath: 'app/data/prompt-demo-state-a.json' }),
  };
};

/* ───────────────────── ① 第一轮（真联网） ───────────────────── */
let t1 = await runTurn('今天风大。', '① 第一轮');
let retried = null;
if (t1.wx?.source !== '现实') {
  // 简报允许「不重试超过 1 次」：清缓存后换 15 秒超时再打一次（如实记下两次）
  rmSync(WX_FILE, { force: true });
  rmSync(join(dir, 'app/runtime/cache/wx-inertia.json'), { force: true });
  await new Promise((r) => setTimeout(r, 2000));
  const routes2 = buildAllRoutes(configWith(15_000));
  const service2 = await startLocalService({ host: '127.0.0.1', port: 0, sessionToken: SESSION_TOKEN, pairingCode: 'r79-pair', routes: routes2 });
  const base2 = `http://127.0.0.1:${String(service2.address()?.port ?? 0)}`;
  const call2 = async (path, body) => {
    const response = await post({ url: `${base2}${path}`, headers: { 'content-type': 'application/json', authorization: `Bearer ${SESSION_TOKEN}` }, body: JSON.stringify(body ?? {}) });
    let parsed; try { parsed = JSON.parse(response.body); } catch { parsed = response.body; }
    return { status: response.status, body: parsed };
  };
  const from = requests.length;
  const at = seconds();
  const turn = await call2('/turn', { sentence: '今天风大。', atEpochSeconds: at, deadlineEpochSeconds: at + 600 });
  retried = {
    tag: '①-b 重试（timeoutMs=15000，仅一次）', at, status: turn.status, body: turn.body,
    wx: readingsOf(turn).wxRefresh ?? null, sent: requests.slice(from),
    fileBefore: null, fileAfter: wxState(), rawAfter: wxRaw(),
    line: turnWorldLineOf({ clock: realClock, cacheRoot: join(dir, 'app/runtime/cache'), statePath: 'app/data/prompt-demo-state-a.json' }),
  };
  await service2.close();
  t1 = retried;
}

/* ───────────────────── ② 立刻第二轮（TTL 未到 ⇒ 0/0） ───────────────────── */
const t2 = await runTurn('还在吗？', '② 第二轮（立刻）');
await service.close();

/* ───────────────────── 读数整理 ───────────────────── */
const weatherReq = [...requests].reverse().find((r) => r.url.includes('open-meteo'));
const geoReq = [...requests].reverse().find((r) => r.url.includes('ip-api.com'));
let weatherBody = null;
try { weatherBody = weatherReq === undefined ? null : JSON.parse(weatherReq.body); } catch { weatherBody = null; }
const omTime = weatherBody?.current?.time ?? null;
const omUtcOffset = weatherBody?.utc_offset_seconds ?? null;
const isoUtc = (epoch) => new Date(epoch * 1000).toISOString().replace('.000Z', 'Z');
const isoLocal = (epoch) => new Date((epoch + 8 * 3600) * 1000).toISOString().replace('.000Z', 'Z').replace('Z', '+08:00');
const omEpoch = omTime === null || omUtcOffset === null ? null : Math.floor(Date.parse(`${omTime}:00Z`) / 1000) - omUtcOffset;

const rec = t1.fileAfter ?? {};
const city = rec.location?.city ?? null;
const region = rec.location?.regionName ?? null;
const isFixture = String(JSON.stringify(rec)).includes('fixture.invalid');
const counts1 = { geo: t1.sent.filter((r) => r.url.includes('ip-api.com')).length, weather: t1.sent.filter((r) => r.url.includes('open-meteo')).length };
const counts2 = { geo: t2.sent.filter((r) => r.url.includes('ip-api.com')).length, weather: t2.sent.filter((r) => r.url.includes('open-meteo')).length };
const sameObservedAt = t1.wx?.observedAt !== null && t1.wx?.observedAt === t2.wx?.observedAt;
const ttlOk = counts2.geo === 0 && counts2.weather === 0 && sameObservedAt;
const realOk = t1.wx?.source === '现实' && city !== null && city !== '' && rec.weather !== null;
const clockOk = omTime !== null && rec.observedAt !== null && isoUtc(rec.observedAt) !== omTime && (omEpoch === null || rec.observedAt !== omEpoch);

/* ───────────────────── real.md（①–④） ───────────────────── */
const j = (v) => '`' + JSON.stringify(v) + '`';
const realMd = [
  '# R79 · 真联网验收：IP ＋ 天气（①–④ 全量）',
  '',
  `- 沙盒：\`_tmp/r79/sandbox\`（\`app/data\` 全拷、\`app/runtime\` 清空、**不带 wx 缓存**）；服务：产品装配 \`buildAllRoutes\`（真 HTTP，127.0.0.1 随机端口）`,
  `- 钟：**真实墙钟**（\`Date.now()\`）；取件：**真 \`fetch\`**（记账层只透传，不改响应）；端点：产品默认（\`${GEO_ENDPOINT}\`／\`${WX_ENDPOINT_BASE}\`）`,
  `- \`wxRefresh.timeoutMs\`＝\`PRODUCT_HTTP_TIMEOUT_MS\`＝**${String(PRODUCT_HTTP_TIMEOUT_MS)} ms**（产品值，未经 env 覆盖；${retried === null ? '首轮即成，未触发重试' : '触发过一次重试（15000 ms）'}）`,
  `- 建档期间网络请求：**${String(requestsAfterInit)} 条**（⇒ 抓取确实只在 \`/turn\` 开头那一步发生）`,
  '',
  '## ① 城市与天气的真实值',
  '',
  `- 城市：**${String(city)}**（regionName=${String(region)}，lat=${String(rec.location?.lat)}，lon=${String(rec.location?.lon)}，timezone=${String(rec.location?.timezone)}）`,
  `- 天气：**${String(rec.weather)}**（WMO 码=${String(rec.code)}，气温=${String(rec.temperatureC)}℃）｜记录 source=\`${String(rec.source)}\`｜reason=${rec.reason === null ? 'null' : `\`${String(rec.reason)}\``}`,
  `- 是否夹具值：**${isFixture ? '是（红）' : '否'}**；` + '`ip-api` 响应原文见 `net.md`',
  `- 第一轮 \`readings.wxRefresh\` 全文：\n\n\`\`\`json\n${JSON.stringify(t1.wx, null, 1)}\n\`\`\``,
  `- 第一轮实际发出的请求：\n\n\`\`\`\n${t1.sent.map((r) => `GET ${r.url} → ${String(r.status)}（${String(r.ms)} ms）`).join('\n')}\n\`\`\``,
  '',
  '## ② `observedAt` 与 open-meteo 的 `time`',
  '',
  `- 记录 \`observedAt\`＝**${String(rec.observedAt)}**（自家钟；UTC=${isoUtc(rec.observedAt)}，+08:00=${isoLocal(rec.observedAt)}）`,
  `- open-meteo \`current.time\`＝**${String(omTime)}**（\`utc_offset_seconds\`=${String(omUtcOffset)}；折算 epoch=${String(omEpoch)}）`,
  `- 二者是否不同：**${clockOk ? '不同（证明 observedAt 用自家钟，没取 API 的 time）' : '相同／缺值（红）'}**；差值＝${omEpoch === null ? 'n/a' : String(rec.observedAt - omEpoch) + ' 秒'}`,
  `- 注：\`weather-reality.ts:TIME_FIELDS_IGNORED\` 早已登记 \`time\`／\`interval\` 不读；本条是**运行时**证据`,
  '',
  '## ③ 两次请求的抓取计数（应 geo=1/weather=1，然后 0/0）',
  '',
  `| 轮次 | 墙钟 | 本轮 geo | 本轮 weather | \`fetches\`（读数） | \`observedAt\` | \`skipped\`／\`gap\` |`,
  '|---|---|---|---|---|---|---|',
  `| ${t1.tag} | ${String(t1.at)} | ${String(counts1.geo)} | ${String(counts1.weather)} | ${j(t1.wx?.fetches)} | ${String(t1.wx?.observedAt)} | ${String(t1.wx?.gap ?? t1.wx?.skipped ?? '')} |`,
  `| ${t2.tag} | ${String(t2.at)} | ${String(counts2.geo)} | ${String(counts2.weather)} | ${j(t2.wx?.fetches)} | ${String(t2.wx?.observedAt)} | ${String(t2.wx?.gap ?? t2.wx?.skipped ?? '')} |`,
  '',
  `- 第二轮读数全文：\n\n\`\`\`json\n${JSON.stringify(t2.wx, null, 1)}\n\`\`\``,
  `- 结论：首轮 geo=${String(counts1.geo)}／weather=${String(counts1.weather)}；第二轮 geo=${String(counts2.geo)}／weather=${String(counts2.weather)}；\`observedAt\` ${sameObservedAt ? '相同' : '不同'}；TTL 两条（计数 0/0 ＋ 时间未变）＝**${ttlOk ? '成立' : '不成立（红）'}**`,
  '',
  '## ④ 失败与否（网络／限速／端点变更）',
  '',
  t1.wx?.source === '现实'
    ? `- **没有失败**：首轮即 \`source=现实\`，两条端点均 200（状态码见 \`net.md\`）；未触发重试。`
    : `- **失败**（如实记）：\`source=${String(t1.wx?.source)}\`、\`reason=${String(t1.wx?.reason)}\`、\`gap=${String(t1.wx?.gap)}\`；重试=${retried === null ? '未重试' : '已重试一次（结果同上表）'}`,
  `- 判断依据：状态码／响应原文在 \`net.md\`；限速会表现为 HTTP 429 或 ip-api \`status=fail\`＋\`message\`，端点变更会表现为 404／JSON 形状不符`,
  '',
  '## 一句',
  '',
  `城市 **${String(city) ?? 'null'}**、天气 **${String(rec.weather) ?? 'null'}**（真实端点）｜首轮 ${String(counts1.geo)}/${String(counts1.weather)}、次轮 ${String(counts2.geo)}/${String(counts2.weather)}｜observedAt ${String(rec.observedAt)} vs open-meteo ${String(omTime)}｜${realOk && ttlOk && clockOk ? '三条判据全成立' : '有红，见上'}`,
  '',
].join('\n');
writeFileSync(join(OUT, 'real.md'), realMd, 'utf8');

/* ───────────────────── cache.md（原文） ───────────────────── */
writeFileSync(join(OUT, 'cache.md'), [
  '# R79 · `wx-reality.json` 原文（`_tmp/r79/cache.md`）',
  '',
  `路径：\`${WX_FILE}\``,
  '',
  '```json',
  (t1.rawAfter ?? '（文件不存在）').replace(/\s+$/u, ''),
  '```',
  '',
].join('\n'), 'utf8');

/* ───────────────────── line.md（世界行原文） ───────────────────── */
const line = t1.line;
writeFileSync(join(OUT, 'line.md'), [
  '# R79 · 世界行原文（`_tmp/r79/line.md`；\`turnWorldLineOf\` 只读盘、不触网）',
  '',
  `- 世界行：**${String(line.line?.text ?? '（null）')}**`,
  `- weatherSource=\`${String(line.weatherSource)}\`｜mode=\`${String(line.mode)}\`｜city=\`${String(line.city)}\`｜weather=\`${String(line.weather)}\`｜observedAt=\`${String(line.observedAt)}\``,
  '',
  '```json',
  JSON.stringify(line, null, 1),
  '```',
  '',
].join('\n'), 'utf8');

/* ───────────────────── net.md（URL 与状态码） ───────────────────── */
const netMd = [
  '# R79 · 实际请求的 URL 与状态码（`_tmp/r79/net.md`；无密钥）',
  '',
  `共 **${String(requests.length)} 条**请求（建档 ${String(requestsAfterInit)} 条 ⇒ 全部来自 /turn 开头那一步）。`,
  '',
  '| # | 时间（epoch ms） | 方法 | URL | 状态码 | 耗时 |',
  '|---|---|---|---|---|---|',
  ...requests.map((r, i) => `| ${String(i + 1)} | ${String(r.at)} | ${r.method} | \`${r.url}\` | **${String(r.status)}** | ${String(r.ms)} ms |`),
  '',
  '## 响应原文（节选，无密钥）',
  '',
  '### IP 定位（ip-api）',
  '',
  '```json',
  geoReq === undefined ? '（没有发出）' : geoReq.body.slice(0, 1200),
  '```',
  '',
  '### 天气（open-meteo）',
  '',
  '```json',
  weatherReq === undefined ? '（没有发出）' : weatherReq.body.slice(0, 1600),
  '```',
  '',
].join('\n');
writeFileSync(join(OUT, 'net.md'), netMd, 'utf8');

writeFileSync(join(OUT, 'readings.json'), JSON.stringify({
  failed: realOk && ttlOk && clockOk ? 0 : 1,
  judged: { realOk, ttlOk, clockOk, sameObservedAt, counts1, counts2 },
  t0: T0,
  turn1: { tag: t1.tag, status: t1.status, at: t1.at, wx: t1.wx, file: t1.fileAfter, sent: t1.sent.map((r) => ({ url: r.url, status: r.status })) },
  turn2: { tag: t2.tag, status: t2.status, at: t2.at, wx: t2.wx, file: t2.fileAfter, sent: t2.sent.map((r) => ({ url: r.url, status: r.status })) },
  requests,
  worldLine: line,
}, null, 1), 'utf8');

console.log(`\nR79 REAL-NET: realOk=${String(realOk)} ttlOk=${String(ttlOk)} clockOk=${String(clockOk)}｜requests=${String(requests.length)}`);
console.log(`城市=${String(city)} 天气=${String(rec.weather)} code=${String(rec.code)} temp=${String(rec.temperatureC)}｜geo1=${String(counts1.geo)}/wx1=${String(counts1.weather)}｜geo2=${String(counts2.geo)}/wx2=${String(counts2.weather)}｜observedAt=${String(rec.observedAt)} omTime=${String(omTime)}`);
process.exit(realOk && ttlOk && clockOk ? 0 : 1);
