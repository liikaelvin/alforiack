#!/usr/bin/env node
/**
 * check-ui-shell-independent.mjs —— `task-113` 独立复核仪器（verifier 自建；**不引** `check-ui-shell.mjs`）
 * 判据（Lead 动手前冻结，不得改/加试）：
 *  ① 全链路 smoke（握手→建档→编译→雷达图→确认）产物在场；
 *  ② 写入口集**恰 5 条**且各能归入"初始化流程"或"一轮对话"（声明面 ＋ **实起服务探活**）；
 *  ③ 必答项 V1–V8 逐条在场（session 键 ＋ view 标签）；
 *  ④ 负控制必须真报错：删不可逆提示 ⇒ FAIL；塞越权写入口 ⇒ FAIL（不报错则该检查判无效）。
 * 单进程：本脚本**不 spawn**；服务由本进程内 `startLocalService()` 起（探活后关闭）。
 * 用法：node check-ui-shell-independent.mjs [--mode=real|nc-no-notice|nc-extra-write] [--session=..] [--view=..]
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
const P_SESSION = opt('session', `${WS}/app/data/ui-shell-session.json`);
const P_VIEW = opt('view', `${WS}/app/data/ui-shell-view.html`);

const out = [];
const push = (id, mark, detail) => out.push({ id, mark, detail });

const ui = await import(`file:///${WS}/app/dist/adapters/ui-api.js`);
const { startLocalService } = await import(`file:///${WS}/app/dist/adapters/local-service.js`);
const EXPECTED_WRITES = ['POST /init/archive', 'POST /init/compile', 'POST /init/confirm', 'POST /init/restart', 'POST /turn'];
const TOKEN = 'tok-113';

// 万能桩配置（只用于**造路由表**，不执行任何 handler 语义）
const stub = new Proxy(function () { return stub; }, { get: () => stub, apply: () => stub, construct: () => stub });

const declared = [...ui.WRITE_ACTIONS];
const actualWrites = mode === 'nc-extra-write' ? [...declared, 'POST /plan/edit'] : declared;
const writeRoutes = [...ui.buildWriteRoutes(stub)];
if (mode === 'nc-extra-write') writeRoutes.push({ method: 'POST', path: '/plan/edit', handler: () => ({}) });
const readRoutes = [...ui.buildUiRoutes(stub)];
const routeKeys = writeRoutes.map((r) => `${r.method} ${r.path}`);
const readMethods = [...new Set(readRoutes.map((r) => r.method))];
const sameSet = actualWrites.length === 5 && EXPECTED_WRITES.every((w) => actualWrites.includes(w));
const classify = actualWrites.map((w) => /^POST \/init\/(archive|compile|confirm|restart)$/.test(w) ? '初始化流程' : w === 'POST /turn' ? '一轮对话' : '**无法归类**');

// ── 实起服务探活（② 的机检：5 条在、第 6 条 POST 必须 404） ──
let probeDetail = '';
let probeOk = false;
try {
  const svc = await startLocalService({ host: '127.0.0.1', port: 0, sessionToken: TOKEN, pairingCode: 'p', routes: [...readRoutes, ...writeRoutes] });
  const port = svc.address().port;
  const call = (path, method) => new Promise((resolve) => {
    const req = http.request({ host: '127.0.0.1', port, path, method, headers: { authorization: `Bearer ${TOKEN}` } }, (res) => { res.resume(); res.on('end', () => resolve(res.statusCode)); });
    req.on('error', () => resolve(0)); req.end();
  });
  const st = [];
  for (const w of EXPECTED_WRITES) { const [, p] = w.split(' '); st.push(`${p}=${String(await call(p, 'POST'))}`); }
  const extra = await call('/plan/edit', 'POST');
  await svc.close();
  probeOk = st.every((s) => !s.endsWith('=404')) && extra === 404;
  probeDetail = `5 条探活：${st.join(' ')}｜未声明的 POST /plan/edit=${String(extra)}（须 404）`;
} catch (e) { probeDetail = `探活异常：${String(e?.message ?? e)}`; }
push('② 写入口恰 5 条且可归类', sameSet && classify.every((c) => c !== '**无法归类**') && routeKeys.length === 5 && readMethods.every((m) => m === 'GET') && probeOk ? 'PASS' : 'FAIL',
  `声明=[${actualWrites.join(', ')}]｜归类=${JSON.stringify(classify)}｜builder 路由数=${String(routeKeys.length)}｜读侧方法=${JSON.stringify(readMethods)}｜${probeDetail}`);

// ── ③ / ④-a / ① ──
let session = null;
try { session = JSON.parse(readFileSync(P_SESSION, 'utf8')); } catch (e) { push('③ 输入', '无效', `session 不可解析：${String(e.message)}`); }
const view = existsSync(P_VIEW) ? readFileSync(P_VIEW, 'utf8') : '';
if (session === null) push('③ 输入', '无效', `session 不可解析或缺失：${P_SESSION}`);
else if (view === '') push('③ 输入', '无效', `view 缺失：${P_VIEW} ⇒ ③/④-a/① 判无效（不得静默通过）`);
if (session !== null && view !== '') {
  const keys = ['V1', 'V2', 'V3', 'V4', 'V5', 'V6', 'V7', 'V8'];
  // 口径：V1–V8 的落点＝session.requiredItems[{id,what,reading}] ＋ session.requiredPresent 计数 ＋ view 内标签
  const items = Array.isArray(session.requiredItems) ? session.requiredItems : [];
  const ids = items.map((i) => i.id);
  const missId = keys.filter((k) => !ids.includes(k));
  const thin = items.filter((i) => typeof i.what !== 'string' || i.what.length < 2 || i.reading === undefined).map((i) => i.id);
  const cnt = session.requiredPresent;
  const missLabel = keys.filter((k) => !new RegExp(`${k}[\\s　]`).test(view));
  push('③ 必答项 V1–V8 逐条在场', missId.length === 0 && thin.length === 0 && cnt === 8 && missLabel.length === 0 ? 'PASS' : 'FAIL',
    `口径＝requiredItems 覆盖 V1–V8（各含 what＋reading）＋ requiredPresent＝8 ＋ view 标签 8；条数=${String(items.length)}；缺 id=${JSON.stringify(missId)}｜缺 what/reading=${JSON.stringify(thin)}｜requiredPresent=${String(cnt)}｜缺标签=${JSON.stringify(missLabel)}`);
  const notice = JSON.stringify(session.confirmPage?.irreversibleNotice ?? '');
  const v8read = JSON.stringify(items.find((i) => i.id === 'V8')?.reading ?? '');
  const noticeOk = /不可逆|确认后不可改/.test(notice) && /不可逆|确认后不可改/.test(v8read) && /不可逆|确认后不可改/.test(view);
  push('④-a 不可逆提示在场（V8）', noticeOk ? 'PASS' : 'FAIL',
    `confirmPage.irreversibleNotice 命中=${/不可逆|确认后不可改/.test(notice)}｜requiredItems[V8].reading 命中=${/不可逆|确认后不可改/.test(v8read)}｜view 命中=${/不可逆|确认后不可改/.test(view)}`);
  const smoke = session.smoke ?? {};
  const steps = Array.isArray(smoke.steps) ? smoke.steps : [];
  const need = ['handshake', 'archive', 'compile', 'radar', 'confirm'];
  const have = need.filter((n) => JSON.stringify(smoke).includes(n));
  push('① 全链路 smoke 产物（handshake/archive/compile/radar/confirm）', (smoke.ok === true || smoke.allOk === true) && have.length === 5 ? 'PASS' : 'FAIL',
    `smoke.allOk=${String(smoke.allOk)}／smoke.ok=${String(smoke.ok)}；步骤命中=${JSON.stringify(have)}／5；steps 数=${String(steps.length)}`);
}
for (const r of out) console.log(`${r.mark}  ${r.id}  —  ${r.detail}`);
const fails = out.filter((r) => r.mark === 'FAIL').length;
const inval = out.filter((r) => r.mark === '无效').length;
console.log(`[summary] mode=${mode} 项=${String(out.length)} PASS=${String(out.filter((r) => r.mark === 'PASS').length)} FAIL=${String(fails)} 无效=${String(inval)}`);
process.exit(inval > 0 ? 3 : fails > 0 ? 1 : 0);
