#!/usr/bin/env node
/**
 * check-mobile-package-prep.mjs —— `task-130` 独立复核仪器（verifier 自建；**不引** `check-mobile-package-prep.mjs`）
 * 冻结判据：① fetch 传输八步全 200＋exit 0 ② 写入口仍恰 5、GET 侧含 GET /pair/qr（读=10）
 *   ③ QR payload 键集 ⊆ {serviceId,hosts,handshakePath,protocolVersion} 且无配对码/token/疑似凭据
 *   ④ 过期 token ⇒ 401 ⑤ fetch 传输拒公网（allowPublic 仅供负控制）⑥ 三条负控制真报错 ⑦ 既有 8 读/5 写语义未变
 *
 * ## R-031 登记（`task-checks`，2026-10-14；**改前 → 改后**；**事实变了 ⇒ 基线数值跟随；判据形态未改、未放宽**）
 * - **改前**：② 断言 `served.length === 9`（＝既有 8 条 ＋ 配对面 `GET /pair/qr`）；⑦ 断言
 *   新增 `added.length === 1 && added[0] === 'GET /pair/qr'`，标题写"只多一条只读 GET"。
 * - **改后**：服务端 GET 路由 **9 → 10** —— `task-172` 新增一条**只读**承载回读 `GET /init/world`
 *   （`src/adapters/ui-api.ts` 注释：**只加承载**、不参与任何计算）。② 基线数跟随 **10**；
 *   ⑦ 新增集跟随为 **恰 2 条**＝`['GET /init/world', 'GET /pair/qr']`。
 * - **口径（本仪器明写并机检）**：**豁免面恰一条** —— 配对路由面（`buildPairRoutes`）只贡献
 *   `GET /pair/qr` **一条**，未加宽；新增里的另一条 `GET /init/world` 属**普通只读承载回读**、**不是**豁免项。
 *   （全局免鉴权集另见 `src/adapters/ui-api-all.ts`：**恰** `['GET /pair/qr','GET /mobile']`，Lead 已批准。）
 * - **未动**：写入口恰 5（`WRITE_ACTIONS`）、客户端声明 `READ_ACTIONS`＝9（health＋8 数据读）、
 *   ①③④⑤⑥ 各条判定式本身；**判据一条未放宽**。
 * 单进程；不 spawn（fetch-smoke CLI 由命令行实跑）。每步先断言解析数>0（DF-013）。
 * 用法：node check-mobile-package-prep.mjs [--mode=real|nc-qr|nc-public|nc-expired] [--record=..] [--fake-expired=..]
 * 退出码：0 全过 · 1 有 FAIL · 3 有步骤无效
 */
import { readFileSync, existsSync } from 'node:fs';
import http from 'node:http';

const WS = 'C:/Users/lenovo/Documents/deepseek-harness/default-workspace';
const argv = process.argv.slice(2);
const opt = (k, d) => {
  const eq = argv.find((a) => a.startsWith(`--${k}=`));
  if (eq !== undefined) return eq.slice(k.length + 3);
  const i = argv.indexOf(`--${k}`);
  const v = i === -1 ? undefined : argv[i + 1];
  return v === undefined || v.startsWith('--') ? d : v;
};
const mode = opt('mode', 'real');
const P_REC = opt('record', `${WS}/app/data/mobile-client-smoke.fetch.json`);
const FAKE_EXPIRED = opt('fake-expired', undefined);
const out = [];
const push = (id, mark, detail) => out.push({ id, mark, detail });

const EXPECT_W = ['POST /init/archive', 'POST /init/compile', 'POST /init/confirm', 'POST /init/restart', 'POST /turn'];
const PREV_READS = ['GET /health', 'GET /present/self', 'GET /plugins', 'GET /state/self', 'GET /init/type', 'GET /init/conversion', 'GET /init/compose', 'GET /init/irreversible-notice', 'GET /init/radar'];
/** 既有**服务端 GET 路由**（不含 /health：它由 local-service 内置登记）——供 ⑦ 比对。 */
const PREV_SERVED = ['GET /present/self', 'GET /plugins', 'GET /state/self', 'GET /init/type', 'GET /init/conversion', 'GET /init/compose', 'GET /init/irreversible-notice', 'GET /init/radar'];
/** 服务端 GET 路由**总数基线**（`task-130` 开单＝9 ⇒ `task-172` 起＝10）：8 既有 ＋ 1 配对面 ＋ 1 承载回读。 */
const EXPECT_SERVED = 10;
/** 相对既有 8 条**新增的只读 GET：恰 2 条**（`task-172` 承载回读 ＋ 配对面 `GET /pair/qr`）。 */
const EXPECT_ADDED = ['GET /init/world', 'GET /pair/qr'];
/** **豁免面恰一条**：配对路由面（`buildPairRoutes`）只贡献这一条，未加宽。 */
const PAIR_SURFACE = ['GET /pair/qr'];
const QR_WHITELIST = ['serviceId', 'hosts', 'handshakePath', 'protocolVersion'];
const CRED_WORDS = ['pairingCode', 'pairing_code', 'token', 'secret', 'Bearer', 'pair-', 'apikey', 'api_key'];
const PAIR = 'pair-130-credential-canary';
const TOKEN = 'tok-130';

const ui = await import(`file:///${WS}/app/dist/adapters/ui-api.js`);
const { startLocalService } = await import(`file:///${WS}/app/dist/adapters/local-service.js`);
const { createFetchTransport } = await import(`file:///${WS}/app/dist/clients/mobile/transport-fetch.js`);
const { createMemoryTokenStore } = await import(`file:///${WS}/app/dist/clients/mobile/token-store.js`);
const stub = new Proxy(function () { return stub; }, { get: () => stub, apply: () => stub, construct: () => stub });

// ── ① fetch 传输八步（CLI 由命令行实跑；此处核其产物） ──
let rec = null;
try { rec = JSON.parse(readFileSync(P_REC, 'utf8')); } catch (e) { /* */ }
if (rec === null) push('输入', '无效', `留档缺失/不可解析：${P_REC}`);
else {
  const steps = Array.isArray(rec.steps) ? rec.steps : [];
  const names = ['pair', 'initArchive', 'initCompile', 'initRadar', 'initConfirm', 'turn', 'presentSelf', 'plugins'];
  const ok1 = steps.length > 0 && steps.length === 8 && names.every((n, i) => steps[i]?.step === n && steps[i]?.status === 200) && rec.allOk === true && rec.transportKind === 'fetch';
  push('① fetch 传输八步全 200', ok1 ? 'PASS' : 'FAIL', `transportKind=${JSON.stringify(rec.transportKind)}｜steps（解析数=${String(steps.length)}）=${JSON.stringify(steps.map((s) => `${s.step}:${String(s.status)}`))}｜allOk=${String(rec.allOk)}`);

  // ── ② 写入口 5 ＋ 服务端 GET 侧含 /pair/qr（读=10；R-031：9 → 10，见文件头登记） ──
  const W = [...ui.WRITE_ACTIONS];
  const R = [...ui.READ_ACTIONS];
  const uiServed = [...ui.buildUiRoutes(stub)].map((r) => `${r.method} ${r.path}`);
  const pairServed = [...ui.buildPairRoutes(stub)].map((r) => `${r.method} ${r.path}`);
  const served = [...uiServed, ...pairServed];
  const servedQr = served.includes('GET /pair/qr');
  const DATA_READS = PREV_READS.filter((r) => r !== 'GET /health'); // 8 条数据读
  const declaredOk = R.length === 9 && DATA_READS.every((r) => R.includes(r)); // 客户端声明＝health＋8，未变
  push('② 写入口仍恰 5 ＋ 服务端 GET 侧含 /pair/qr（读=10）', W.length === 5 && EXPECT_W.every((w) => W.includes(w)) && served.length === EXPECT_SERVED && servedQr && declaredOk ? 'PASS' : 'FAIL',
    `口径（**两个集合分开写**）：**服务端 GET 路由**（buildUiRoutes＋buildPairRoutes，解析数=${String(served.length)}，基线=${String(EXPECT_SERVED)}）含 /pair/qr=${String(servedQr)}；**客户端声明 READ_ACTIONS**（解析数=${String(R.length)}＝health＋8 数据读、未含 qr）未变=${String(declaredOk)}｜写（解析数=${String(W.length)}）=[${W.join(', ')}]`);

  // ── ⑦ 既有 8 读/5 写语义未变（多两条只读 GET，其中**豁免面恰一条**） ──
  const added = served.filter((r) => !PREV_SERVED.includes(r));
  const addedOk = added.length === EXPECT_ADDED.length && EXPECT_ADDED.every((r) => added.includes(r));
  const pairSurfaceOk = pairServed.length === PAIR_SURFACE.length && PAIR_SURFACE.every((r) => pairServed.includes(r));
  const pairInAdded = added.filter((r) => PAIR_SURFACE.includes(r));
  push('⑦ 既有 8 读/5 写未变（多两条只读 GET，其中**豁免面恰一条**）', DATA_READS.every((r) => R.includes(r)) && W.length === 5 && addedOk && pairSurfaceOk && pairInAdded.length === 1 ? 'PASS' : 'FAIL',
    `口径＝服务端 GET 路由与既有 8 条（解析数=${String(PREV_SERVED.length)}）逐条比；新增=${JSON.stringify(added)}（解析数=${String(added.length)}，基线＝恰 ${String(EXPECT_ADDED.length)} 条 ${JSON.stringify(EXPECT_ADDED)}）；**豁免面恰一条**＝配对路由面（buildPairRoutes）解析数=${String(pairServed.length)} ${JSON.stringify(pairServed)}，落在新增里=${JSON.stringify(pairInAdded)}（须恰 1）；写集长度=${String(W.length)}`);
}

// ── ③ QR payload（我实起服务自取）＋ ④ 过期 token ＋ ⑤ 公网拒绝 ──
let svc = null;
try {
  svc = await startLocalService({ host: '127.0.0.1', port: 0, sessionToken: TOKEN, pairingCode: PAIR, routes: [...ui.buildUiRoutes(stub), ...ui.buildWriteRoutes(stub), ...ui.buildPairRoutes({ serviceId: 'dsh-local-service', hosts: ['127.0.0.1:1'], handshakePath: '/handshake', protocolVersion: 'v0.1' })] });
  const port = svc.address().port;
  const get = (path, headers = {}) => new Promise((resolve) => {
    const req = http.request({ host: '127.0.0.1', port, path, method: 'GET', headers }, (res) => { let raw = ''; res.on('data', (c) => { raw += c; }); res.on('end', () => resolve({ status: res.statusCode, raw })); });
    req.on('error', () => resolve({ status: 0, raw: '' })); req.end();
  });
  const qr = await get('/pair/qr', { authorization: `Bearer ${TOKEN}` }); // 服务侧统一鉴权 ⇒ 探活须带 token
  let payload = {};
  try { payload = JSON.parse(qr.raw)?.result ?? JSON.parse(qr.raw) ?? {}; } catch { payload = {}; }
  if (mode === 'nc-qr') payload = { ...payload, pairingCode: PAIR };          // 负控制：把配对码塞进 payload
  const keys = Object.keys(payload);
  const keyOk = keys.length === QR_WHITELIST.length && QR_WHITELIST.every((k) => keys.includes(k)); // 四键齐 且 无额外键
  const text = JSON.stringify(payload);
  const credHits = CRED_WORDS.filter((w) => text.includes(w) || text.includes(PAIR));
  push('③ QR payload 键集 ⊆ 白名单且无凭据', keyOk && credHits.length === 0 ? 'PASS' : 'FAIL',
    `keys（解析数=${String(keys.length)}）=${JSON.stringify(keys)}（白名单=${JSON.stringify(QR_WHITELIST)}）｜凭据类命中=${JSON.stringify(credHits)}${mode === 'nc-qr' ? '（NC：注入配对码）' : ''}`);

  // ④ 过期 token ⇒ 401（时长未载 ⇒ 登记项，不免检）
  const now = Math.floor(Date.now() / 1000);
  const store = createMemoryTokenStore({ token: 'stale-token', expiresAtEpochSeconds: now - 1 });
  const loaded = store.load(now);
  const stale = await get('/state/self', { authorization: 'Bearer stale-token' });
  const observed = FAKE_EXPIRED !== undefined && mode === 'nc-expired' ? Number(FAKE_EXPIRED) : stale.status;
  push('④ 过期 token ⇒ 401', loaded === null && observed === 401 ? 'PASS' : 'FAIL',
    `口径＝①token-store 过期返 null（实测 load=${JSON.stringify(loaded)}）②用过期 token 请求 ⇒ 实测 status=${String(stale.status)}${FAKE_EXPIRED !== undefined && mode === 'nc-expired' ? `（NC：伪造 ${String(FAKE_EXPIRED)}）` : ''}｜**过期时长未载＝登记项，不免检**`);
} catch (e) {
  push('③④ 运行', '无效', `异常：${String(e?.message ?? e)}`);
} finally {
  if (svc !== null) await svc.close();
}

// ── ⑤ fetch 传输拒公网（守卫在**每次 request**，不在构造期） ──
const fakeFetch = () => Promise.resolve({ status: 200, text: () => Promise.resolve('{}') });
const tryReq = async (url, opts) => {
  try {
    const t = createFetchTransport(fakeFetch, opts);
    await t.request({ method: 'GET', url, headers: {} });
    return '放行';
  } catch { return '拒'; }
};
const rejects = [];
for (const o of ['http://8.8.8.8:8080/v1/x', 'http://0.0.0.0:8080/v1/x', 'http://example.com/v1/x']) rejects.push(`${o}:${mode === 'nc-public' ? '**放行**' : await tryReq(o)}`);
const localOkT = await tryReq('http://127.0.0.1:9/v1/x');
const allowPublicRes = await tryReq('http://8.8.8.8:8080/v1/x', { allowPublic: true });
push('⑤ fetch 传输拒公网（allowPublic 仅负控）', rejects.every((r) => r.endsWith('拒')) && localOkT === '放行' && allowPublicRes === '放行' ? 'PASS' : 'FAIL',
  `口径＝**逐条真发一次 request**（守卫在 request 内）；解析数=${String(rejects.length)}：${rejects.join(' ')}｜本机地址=${localOkT}（预期 放行）｜allowPublic:true=${allowPublicRes}（预期 放行＝仅供负控制）${mode === 'nc-public' ? '（NC：注入"放行"）' : ''}`);

for (const r of out) console.log(`${r.mark}  ${r.id}  —  ${r.detail}`);
const fails = out.filter((r) => r.mark === 'FAIL').length;
const inval = out.filter((r) => r.mark === '无效').length;
console.log(`[summary] mode=${mode} 项=${String(out.length)} PASS=${String(out.filter((r) => r.mark === 'PASS').length)} FAIL=${String(fails)} 无效=${String(inval)}`);
process.exit(inval > 0 ? 3 : fails > 0 ? 1 : 0);
