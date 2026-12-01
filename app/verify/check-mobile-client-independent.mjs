#!/usr/bin/env node
/**
 * check-mobile-client-independent.mjs —— `task-119` 独立复核仪器（verifier 自建；**不引** `check-mobile-client.mjs`）
 * 冻结判据：①端到端八步全 200＋CLI exit 0 ②客户端只声明 5 条写入口、其它 0
 *          ③呈现视图 writes=[] ④无 token ⇒ 401；公网 baseUrl ⇒ 被客户端拒绝
 *          ⑤负控制必须真报错（多一条写入口／伪造"去 token=200"）
 * 单进程：本脚本不 spawn；服务由本进程内 `startLocalService()` 起、用完 close；客户端由本进程内 `createMobileClient()` 造。
 * 用法：node check-mobile-client-independent.mjs [--mode=real|nc-extra-write|nc-fake-401] [--record=..]
 *       [--extra-write=..] [--fake-no-token=..]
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
const P_REC = opt('record', `${WS}/app/data/mobile-client-smoke.json`);
const EXTRA = opt('extra-write', undefined);
const FAKE_401 = opt('fake-no-token', undefined);

const out = [];
const push = (id, mark, detail) => out.push({ id, mark, detail });
const EXPECT_W = ['POST /init/archive', 'POST /init/compile', 'POST /init/confirm', 'POST /init/restart', 'POST /turn'];
const EXPECT_STEPS = ['pair', 'initArchive', 'initCompile', 'initRadar', 'initConfirm', 'turn', 'presentSelf', 'plugins'];
const TOKEN = 'tok-119';
const PAIR = 'pair-119';

const client = await import(`file:///${WS}/app/dist/clients/mobile/client.js`);
const ui = await import(`file:///${WS}/app/dist/adapters/ui-api.js`);
const { startLocalService } = await import(`file:///${WS}/app/dist/adapters/local-service.js`);
const stub = new Proxy(function () { return stub; }, { get: () => stub, apply: () => stub, construct: () => stub });
// 注入传输（形状＝MobileTransport.request({method,url,headers,body}) ⇒ {status, body}）
const transport = { request: ({ method, url, headers, body }) => new Promise((resolve) => {
  const req = http.request(url, { method, headers }, (res) => { let raw = ''; res.on('data', (c) => { raw += c; }); res.on('end', () => resolve({ status: res.statusCode, body: raw })); });
  req.on('error', () => resolve({ status: 0, body: '' })); if (body !== undefined) req.write(body); req.end();
}) };

// ── ① smoke 记录（CLI 由外部命令行实跑，见报告） ──
let rec = null;
try { rec = JSON.parse(readFileSync(P_REC, 'utf8')); } catch (e) { push('输入', '无效', `留档缺失/不可解析：${P_REC}`); }
if (rec !== null) {
  const steps = Array.isArray(rec.steps) ? rec.steps : [];
  const ok = steps.length === 8 && EXPECT_STEPS.every((n, i) => steps[i]?.step === n && steps[i]?.status === 200) && rec.allOk === true;
  push('① 端到端八步全 200', ok ? 'PASS' : 'FAIL', `steps=${JSON.stringify(steps.map((s) => `${s.step}:${String(s.status)}`))}｜allOk=${String(rec.allOk)}`);

  // ── ② 客户端声明写入口恰 5 ──
  const declared = [...(rec.clientActions?.writes ?? [])];
  const withExtra = EXTRA !== undefined && mode === 'nc-extra-write' ? [...declared, EXTRA] : declared;
  const classify = withExtra.map((w) => /^POST \/init\/(archive|compile|confirm|restart)$/.test(w) ? '初始化流程' : w === 'POST /turn' ? '一轮对话' : '**无法归类**');
  const modWrites = [...client.MOBILE_CLIENT_WRITES];
  const others = rec.clientActions?.others ?? 0;
  const ok2 = withExtra.length === 5 && EXPECT_W.every((w) => withExtra.includes(w)) && classify.every((c) => c !== '**无法归类**')
    && modWrites.length === 5 && EXPECT_W.every((w) => modWrites.includes(w)) && Number(others) === 0;
  push('② 客户端只声明 5 条写入口、其它 0', ok2 ? 'PASS' : 'FAIL',
    `留档声明=[${withExtra.join(', ')}]｜模块 MOBILE_CLIENT_WRITES=[${modWrites.join(', ')}]｜归类=${JSON.stringify(classify)}｜其它=${String(others)}｜NC=${mode === 'nc-extra-write' ? '注入多一条' : '无'}`);

  // ── ③ 呈现视图 writes=[] ──
  const pvW = rec.presentView?.writes;
  const ok3 = Array.isArray(pvW) && pvW.length === 0;
  push('③ 呈现视图 writes=[]', ok3 ? 'PASS' : 'FAIL', `presentView.writes=${JSON.stringify(pvW)}（须空数组）`);
}

// ── ④ 实起服务：无 token ⇒ 401；公网 baseUrl ⇒ 客户端拒绝 ──
let svc = null;
try {
  svc = await startLocalService({ host: '127.0.0.1', port: 0, sessionToken: TOKEN, pairingCode: PAIR, routes: [...ui.buildUiRoutes(stub), ...ui.buildWriteRoutes(stub)] });
  const base = `http://127.0.0.1:${String(svc.address().port)}`;
  // (a) 不配对 ⇒ 客户端无 token ⇒ 读接口必须 401
  const c1 = client.createMobileClient({ baseUrl: base, transport });
  const r1 = await c1.presentSelf();
  const observed = FAKE_401 !== undefined && mode === 'nc-fake-401' ? Number(FAKE_401) : r1.status;
  push('④-a 无 token ⇒ 401', observed === 401 ? 'PASS' : 'FAIL', `口径＝不调用 pair() 直接读 presentSelf；实测 status=${String(r1.status)}${FAKE_401 !== undefined && mode === 'nc-fake-401' ? `（NC：注入伪造读数 ${String(FAKE_401)}）` : ''}｜客户端 token()=${String(c1.token())}`);
  // (b) 公网/通配 baseUrl ⇒ 客户端拒绝（构造期抛错）
  const rejects = [];
  for (const b of ['http://8.8.8.8:8080', 'http://0.0.0.0:8080', 'http://example.com']) {
    let threw = false;
    try { client.createMobileClient({ baseUrl: b, transport }); } catch { threw = true; }
    rejects.push(`${b}:${threw ? '拒' : '**放行**'}`);
  }
  const localOk = client.isLocalOrPrivateBaseUrl(base) === true;
  push('④-b 公网 baseUrl 被拒', rejects.every((r) => r.endsWith('拒')) && localOk ? 'PASS' : 'FAIL',
    `原样：${rejects.join(' ')}｜本机 baseUrl 被接受=${String(localOk)}｜留档 baseUrlGuard=${JSON.stringify(rec?.baseUrlGuard ?? null)}`);
} catch (e) {
  push('④ 运行', '无效', `异常：${String(e?.message ?? e)}`);
} finally {
  if (svc !== null) await svc.close();
}

for (const r of out) console.log(`${r.mark}  ${r.id}  —  ${r.detail}`);
const fails = out.filter((r) => r.mark === 'FAIL').length;
const inval = out.filter((r) => r.mark === '无效').length;
console.log(`[summary] mode=${mode} 项=${String(out.length)} PASS=${String(out.filter((r) => r.mark === 'PASS').length)} FAIL=${String(fails)} 无效=${String(inval)}`);
process.exit(inval > 0 ? 3 : fails > 0 ? 1 : 0);
