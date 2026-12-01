#!/usr/bin/env node
/**
 * check-ui-shell-task114.mjs —— `task-115` 独立复核仪器（verifier 自建；**不引** `check-ui-shell.mjs`）
 * 冻结判据：① 两步 smoke 全 200（五步＋四步）② 写入口恰 5 条且可归类、其它 0
 *          ③ 呈现面不含任何写入口 ④ 负控制必须真报错（删不可逆提示／塞越权写入口／往呈现面塞写入口）
 * 单进程：本脚本不 spawn；服务由本进程内 `startLocalService()` 起、探完 close。
 * 用法：node check-ui-shell-task114.mjs [--mode=real|nc-extra-write|nc-present-write] [--session=..] [--view=..]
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
const EXPECT_W = ['POST /init/archive', 'POST /init/compile', 'POST /init/confirm', 'POST /init/restart', 'POST /turn'];
const EXPECT_S1 = ['handshake', 'archive', 'compile', 'radar', 'confirm'];
const EXPECT_S2 = ['handshake', 'turn', 'present', 'plugins'];
const TOKEN = 'tok-115';

const ui = await import(`file:///${WS}/app/dist/adapters/ui-api.js`);
const { startLocalService } = await import(`file:///${WS}/app/dist/adapters/local-service.js`);
const stub = new Proxy(function () { return stub; }, { get: () => stub, apply: () => stub, construct: () => stub });

// ── ② 写入口集 ──
const declared = [...ui.WRITE_ACTIONS];
const actualWrites = mode === 'nc-extra-write' ? [...declared, 'POST /plan/edit'] : declared;
const writeRoutes = [...ui.buildWriteRoutes(stub)];
if (mode === 'nc-extra-write') writeRoutes.push({ method: 'POST', path: '/plan/edit', handler: () => ({}) });
const readRoutes = [...ui.buildUiRoutes(stub)];
let probeOk = false; let probeDetail = '';
try {
  const svc = await startLocalService({ host: '127.0.0.1', port: 0, sessionToken: TOKEN, pairingCode: 'p', routes: [...readRoutes, ...writeRoutes] });
  const port = svc.address().port;
  const call = (path, method) => new Promise((resolve) => {
    const req = http.request({ host: '127.0.0.1', port, path, method, headers: { authorization: `Bearer ${TOKEN}` } }, (res) => { res.resume(); res.on('end', () => resolve(res.statusCode)); });
    req.on('error', () => resolve(0)); req.end();
  });
  const st = [];
  for (const w of EXPECT_W) { const [, p] = w.split(' '); st.push(`${p}=${String(await call(p, 'POST'))}`); }
  const extra = await call('/plan/edit', 'POST');
  await svc.close();
  probeOk = st.every((s) => !s.endsWith('=404')) && extra === 404;
  probeDetail = `5 条探活：${st.join(' ')}｜未声明 POST /plan/edit=${String(extra)}（须 404）`;
} catch (e) { probeDetail = `探活异常：${String(e?.message ?? e)}`; }
const classify = actualWrites.map((w) => /^POST \/init\/(archive|compile|confirm|restart)$/.test(w) ? '初始化流程' : w === 'POST /turn' ? '一轮对话' : '**无法归类**');
push('② 写入口恰 5 条且可归类、其它 0', declared.length === 5 && EXPECT_W.every((w) => declared.includes(w)) && classify.every((c) => c !== '**无法归类**') && writeRoutes.length === 5 && probeOk ? 'PASS' : 'FAIL',
  `声明=[${actualWrites.join(', ')}]｜归类=${JSON.stringify(classify)}｜builder 路由数=${String(writeRoutes.length)}｜${probeDetail}`);

let session = null;
try { session = JSON.parse(readFileSync(P_SESSION, 'utf8')); } catch (e) { /* */ }
const view = existsSync(P_VIEW) ? readFileSync(P_VIEW, 'utf8') : '';
if (session === null) push('输入', '无效', `session 缺失/不可解析：${P_SESSION}`);
else if (view === '') push('输入', '无效', `view 缺失：${P_VIEW} ⇒ ①③④-a 判无效（不得静默通过）`);

if (session !== null && view !== '') {
  // ── ① 两步 smoke ──
  const s1 = Array.isArray(session.smoke?.steps) ? session.smoke.steps : [];
  const s2 = Array.isArray(session.smoke2?.steps) ? session.smoke2.steps : [];
  const ok1 = s1.length === 5 && EXPECT_S1.every((n, i) => s1[i]?.step === n && s1[i]?.status === 200);
  const ok2 = s2.length === 4 && EXPECT_S2.every((n, i) => s2[i]?.step === n && s2[i]?.status === 200);
  push('① 两步 smoke 全 200', ok1 && ok2 && session.smoke.allOk === true && session.smoke2.allOk === true ? 'PASS' : 'FAIL',
    `五步=${s1.map((x) => `${x.step}:${String(x.status)}`).join(',')}｜四步=${s2.map((x) => `${x.step}:${String(x.status)}`).join(',')}`);

  // ── ③ 呈现面不含写入口 ──
  const psWrites = Array.isArray(session.presentSurface?.writes) ? session.presentSurface.writes : ['<缺失>'];
  const writeMarks = ['POST', 'onclick', 'method=', 'setter', 'mutat'].map((p) => [p, (view.match(new RegExp(p, 'gi')) ?? []).length]);
  const writePathInView = EXPECT_W.some((w) => view.includes(w.split(' ')[1]));
  const reads = Array.isArray(session.actions?.reads) ? session.actions.reads : [];
  const others = session.actions?.others ?? session.actions?.estimatedOthers ?? 0;
  const ok3 = psWrites.length === 0 && writeMarks.every(([, n]) => n === 0) && !writePathInView && reads.length === 9 && reads.every((r) => r.startsWith('GET ')) && Number(others) === 0;
  push('③ 呈现面不含任何写入口', ok3 ? 'PASS' : 'FAIL',
    `presentSurface.writes=${JSON.stringify(psWrites)}（须空）｜view 写标记=${JSON.stringify(writeMarks)}｜view 含写路径=${String(writePathInView)}｜actions.reads=${String(reads.length)} 且全 GET=${String(reads.every((r) => r.startsWith('GET ')))}｜actions.others=${String(others)}`);

  // ── ④-a 不可逆提示在场（NC-b 删之则 FAIL） ──
  const notice = JSON.stringify(session.confirmPage?.irreversibleNotice ?? '');
  const v8read = JSON.stringify((session.requiredItems ?? []).find((i) => i.id === 'V8')?.reading ?? '');
  const noticeOk = /不可逆|确认后不可改/.test(notice) && /不可逆|确认后不可改/.test(v8read) && /不可逆|确认后不可改/.test(view);
  push('④-a 不可逆提示在场（V8）', noticeOk ? 'PASS' : 'FAIL',
    `confirmPage 命中=${/不可逆|确认后不可改/.test(notice)}｜requiredItems[V8] 命中=${/不可逆|确认后不可改/.test(v8read)}｜view 命中=${/不可逆|确认后不可改/.test(view)}`);
}
for (const r of out) console.log(`${r.mark}  ${r.id}  —  ${r.detail}`);
const fails = out.filter((r) => r.mark === 'FAIL').length;
const inval = out.filter((r) => r.mark === '无效').length;
console.log(`[summary] mode=${mode} 项=${String(out.length)} PASS=${String(out.filter((r) => r.mark === 'PASS').length)} FAIL=${String(fails)} 无效=${String(inval)}`);
process.exit(inval > 0 ? 3 : fails > 0 ? 1 : 0);
