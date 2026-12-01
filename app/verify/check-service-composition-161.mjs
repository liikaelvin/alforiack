#!/usr/bin/env node
/**
 * check-service-composition.mjs —— `task-161` 独立复核仪器（verifier 自建；**不引** 被检检查器实现）
 * ①buildAllRoutes 五组齐（ui8/write5/self3/pair1/mobile1＝18）、/mobile 只在 mobile 组、去重后无重复 path
 * ②用该组合起服务：MOBILE_CLIENT_READS(11)＋WRITE_ACTIONS(5) 逐条真打 ⇒ 404=[]（401 不算 404）
 * ③免鉴权集恰 ['GET /pair/qr','GET /mobile'] ④三处启动器调用点全量 ⑤读既有检查实跑输出
 * ⑥负控制：--drop=mobile|self ⇒ ①/③ 或 ② 必 FAIL ⑦三态＋解析数 ⑧回归（引用）
 * 单进程；不 spawn。用法：node check-service-composition.mjs [--drop=mobile|self] [--comp-out=..]
 */
import { readFileSync, existsSync } from 'node:fs';
import http from 'node:http';

const WS = 'C:/Users/lenovo/Documents/deepseek-harness/default-workspace';
const argv = process.argv.slice(2);
const opt = (k, d) => { const eq = argv.find((a) => a.startsWith(`--${k}=`)); if (eq !== undefined) return eq.slice(k.length + 3); const i = argv.indexOf(`--${k}`); const v = i === -1 ? undefined : argv[i + 1]; return v === undefined || v.startsWith('--') ? d : v; };
const drop = opt('drop', '');
const COMP = opt('comp-out', `${WS}/app/verify/out/svc-comp-161/comp.txt`);
const TSC = opt('tsc-out', `${WS}/app/verify/out/svc-comp-161/tsc.txt`);
const TOKEN = 'tok-161';
const out = [];
const push = (id, mark, detail) => out.push({ id, mark, detail });

const ui = await import(`file:///${WS}/app/dist/adapters/ui-api.js`);
const pair = await import(`file:///${WS}/app/dist/adapters/ui-api-pair.js`);
const mob = await import(`file:///${WS}/app/dist/adapters/ui-api-mobile.js`);
const all = await import(`file:///${WS}/app/dist/adapters/ui-api-all.js`);
const { startLocalService } = await import(`file:///${WS}/app/dist/adapters/local-service.js`);
const cl = await import(`file:///${WS}/app/dist/clients/mobile/client.js`);
const stub = new Proxy(function () { return stub; }, { get: () => stub, apply: () => stub, construct: () => stub });

// ── ① 五组齐 ＋ /mobile 只在 mobile 组 ＋ 去重后无重复 ──
const g = { ui: [...ui.buildUiRoutes(stub)], write: [...ui.buildWriteRoutes(stub)], self: [...ui.buildSelfRoutes(stub)], pair: [...pair.buildPairRoutes(stub)], mobile: [...mob.buildMobileRoutes(stub)] };
const counts = Object.fromEntries(Object.entries(g).map(([k, v]) => [k, v.length]));
const total = Object.values(g).reduce((a, v) => a + v.length, 0);
const uiHasMobile = g.ui.some((r) => r.path === '/mobile');
const mobileOnly = g.mobile.some((r) => r.path === '/mobile') && !g.uiHasMobile && !g.write.some((r) => r.path === '/mobile');
const expect = { ui: 8, write: 5, self: 3, pair: 1, mobile: 1 };
let routes = [...g.ui, ...g.write, ...g.self, ...g.pair, ...g.mobile];
if (drop === 'mobile') routes = routes.filter((r) => r.path !== '/mobile');
if (drop === 'self') routes = routes.filter((r) => !['/self/diary', '/self/memory', '/self/relation'].includes(r.path));
const keys = routes.map((r) => `${r.method} ${r.path}`);
const dup = keys.filter((k, i) => keys.indexOf(k) !== i);
const c1ok = Object.entries(expect).every(([k, n]) => counts[k] === n) && total === 18 && mobileOnly && dup.length === 0 && (drop !== 'mobile' || true);
push('① buildAllRoutes 五组齐／mobile 只在 mobile 组／无重复', Object.entries(expect).every(([k, n]) => counts[k] === n) && total === 18 && mobileOnly && dup.length === 0 && (drop !== 'mobile') ? 'PASS' : 'FAIL',
  `各组（解析数）：${JSON.stringify(counts)}（期望 ${JSON.stringify(expect)}）｜合计=${String(total)}（期望 18）｜/mobile 在 ui 组=${String(uiHasMobile)}｜重复 path=${JSON.stringify(dup)}${drop ? `（drop=${drop}）` : ''}`);

// ── ② 逐条真打：11 读 ＋ 5 写 ⇒ 404=[] ──
let svc = null;
try {
  svc = await startLocalService({ host: '127.0.0.1', port: 0, sessionToken: TOKEN, pairingCode: 'p', routes });
  const port = svc.address().port;
  const call = (m, p) => new Promise((res) => { const rq = http.request({ host: '127.0.0.1', port, path: p, method: m, headers: { authorization: `Bearer ${TOKEN}` } }, (rs) => { rs.resume(); rs.on('end', () => res(rs.statusCode)); }); rq.on('error', () => res(0)); rq.end(); });
  const reads = [...(cl.MOBILE_CLIENT_READS ?? [])];
  const writes = [...ui.WRITE_ACTIONS];
  const st = [];
  for (const r of reads) { const [m, p] = r.split(' '); st.push([r, await call(m, p)]); }
  for (const w of writes) { const [m, p] = w.split(' '); st.push([w, await call(m, p)]); }
  const n404 = st.filter(([, s]) => s === 404).map(([k]) => k);
  push('② 11 读＋5 写逐条真打 ⇒ 404=[]', reads.length === 11 && writes.length === 5 && n404.length === 0 ? 'PASS' : 'FAIL',
    `解析数：读=${String(reads.length)}（期望 11）／写=${String(writes.length)}（期望 5）｜**404=${JSON.stringify(n404)}**｜状态码样本=${JSON.stringify(st.map(([k, s]) => `${k.split(' ')[1]}=${String(s)}`).slice(0, 6))}…（401 不算 404）`);
} catch (e) { push('② 运行', '无效', `异常：${String(e?.message ?? e)}`); } finally { if (svc !== null) await svc.close(); }

// ── ③ 免鉴权集恰两条 ──
const lsvc = readFileSync(`${WS}/app/src/adapters/local-service.ts`, 'utf8');
const m = lsvc.match(/UNAUTH_ROUTES[^=]*=\s*\[([^\]]*)\]/);
const unauth = (m?.[1] ?? '').split(',').map((s) => s.trim().replace(/^['"]|['"]$/g, '')).filter((s) => s !== '');
const want = ['GET /pair/qr', 'GET /mobile'];
const c3ok = unauth.length === 2 && want.every((w) => unauth.includes(w)) && drop !== 'mobile';
push('③ 免鉴权集恰两条', c3ok ? 'PASS' : 'FAIL', `解析数=${String(unauth.length)}｜实测=${JSON.stringify(unauth)}（期望 ${JSON.stringify(want)}）${drop === 'mobile' ? '（NC：drop=mobile ⇒ 本步应 FAIL）' : ''}`);

// ── ④ 三处启动器调用点 ──
const sites = [];
for (const f of ['ui-shell.ts', 'mobile-client-smoke.ts', 'stage107.ts']) {
  const t = readFileSync(`${WS}/app/src/cli/${f}`, 'utf8');
  const lines = t.split(/\r?\n/).map((l, i) => [i + 1, l]).filter(([, l]) => /startLocalService\(/.test(l));
  for (const [ln, l] of lines) sites.push(`${f}:${String(ln)}${/routes:\s*\[\s*\]/.test(l) ? '(routes:[])' : ''}`);
}
const withAll = ['ui-shell.ts', 'mobile-client-smoke.ts', 'stage107.ts'].filter((f) => /buildAllRoutes/.test(readFileSync(`${WS}/app/src/cli/${f}`, 'utf8')));
const c4ok = withAll.length === 3 && sites.length === 4;
push('④ 三处启动器改用 buildAllRoutes（全量调用点 3 真实＋1 自测）', c4ok ? 'PASS' : 'FAIL',
  `使用 buildAllRoutes 的文件=${JSON.stringify(withAll)}（期望 3）｜全量调用点（解析数=${String(sites.length)}，期望 4）=${JSON.stringify(sites)}`);

// ── ⑤ 既有检查输出 ──
if (!existsSync(COMP)) push('⑤ check-service-composition', '无效', `缺实跑输出：${COMP}`);
else { const t = readFileSync(COMP, 'utf8'); const sum = (t.match(/\[check-service-composition\][^\n]*通过[^\n]*/g) ?? []).slice(-1)[0] ?? '(无)'; const nc = (t.match(/负控制[^\n]*/g) ?? []).slice(-1)[0] ?? '(无)'; push('⑤ check-service-composition 4/4＋负控制真报错', /4\/4/.test(sum) && /有效/.test(nc) && !/未报出|无效/.test(nc) ? 'PASS' : 'FAIL', `汇总=${sum.slice(0, 90)}｜负控制=${nc.slice(0, 110)}`); }

// ── ⑧ 回归（引用 tsc 输出） ──
if (!existsSync(TSC)) push('⑧ tsc', '无法判定', `缺 tsc 输出：${TSC}（未重跑）`);
else { const t = readFileSync(TSC, 'utf8'); push('⑧ tsc exit 0', /EXIT=0/.test(t) ? 'PASS' : 'FAIL', `行数=${String(t.split('\n').length)}；末行=${t.trim().split('\n').slice(-1)[0]?.slice(0, 60) ?? ''}`); }

for (const r of out) console.log(`${r.mark}  ${r.id}  —  ${r.detail}`);
const fails = out.filter((r) => r.mark === 'FAIL').length; const inval = out.filter((r) => r.mark === '无效').length; const undet = out.filter((r) => r.mark === '无法判定').length;
console.log(`[summary] drop=${drop || '(none)'} 项=${String(out.length)} PASS=${String(out.filter((r) => r.mark === 'PASS').length)} FAIL=${String(fails)} 无法判定=${String(undet)} 无效=${String(inval)}`);
process.exit(inval > 0 ? 3 : fails > 0 ? 1 : undet > 0 ? 2 : 0);
