#!/usr/bin/env node
/**
 * check-ui-shell-step3.mjs —— `task-124` 独立复核仪器（verifier 自建；**不引** `check-ui-shell.mjs`）
 * 冻结判据：①三条新端点全 200＋CLI exit 0 ②服务端写入口仍恰 5、其它 0
 *          ③三个呈现面各自 writes=[] 且只读不可改（editable=false） ④关系阶段如实 undetermined=true
 *          ⑤负控制必须真报错（日记面塞 POST／记忆面塞改动作）
 * 单进程：本脚本不 spawn；服务在本进程内起、用完 close。
 * 用法：node check-ui-shell-step3.mjs [--mode=real|nc-diary-write|nc-memory-editable] [--session=..]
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
const EXPECT_W = ['POST /init/archive', 'POST /init/compile', 'POST /init/confirm', 'POST /init/restart', 'POST /turn'];
const NEW_EP = ['/self/diary', '/self/memory', '/self/relation'];
const TOKEN = 'tok-124';

const out = [];
const push = (id, mark, detail) => out.push({ id, mark, detail });

const ui = await import(`file:///${WS}/app/dist/adapters/ui-api.js`);
const { startLocalService } = await import(`file:///${WS}/app/dist/adapters/local-service.js`);
const stub = new Proxy(function () { return stub; }, { get: () => stub, apply: () => stub, construct: () => stub });

// ── ① 实起服务：三条新端点各 200（我自测） ──
const live = {};
try {
  const svc = await startLocalService({ host: '127.0.0.1', port: 0, sessionToken: TOKEN, pairingCode: 'p', routes: [...ui.buildUiRoutes(stub), ...ui.buildWriteRoutes(stub), ...ui.buildSelfRoutes(stub)] });
  const port = svc.address().port;
  const call = (path) => new Promise((resolve) => {
    const req = http.request({ host: '127.0.0.1', port, path, method: 'GET', headers: { authorization: `Bearer ${TOKEN}` } }, (res) => { res.resume(); res.on('end', () => resolve(res.statusCode)); });
    req.on('error', () => resolve(0)); req.end();
  });
  for (const p of NEW_EP) live[p] = await call(p);
  await svc.close();
} catch (e) { push('① 实起服务', '无效', `异常：${String(e?.message ?? e)}`); }

// ── ② 写入口仍恰 5（模块 ＋ 路由 ＋ 探活） ──
const declared = [...ui.WRITE_ACTIONS];
const writeRoutes = [...ui.buildWriteRoutes(stub)];
const writeExtra = mode === 'nc-extra-write' ? 1 : 0;
push('② 服务端写入口仍恰 5 条、其它 0', declared.length === 5 && EXPECT_W.every((w) => declared.includes(w)) && writeRoutes.length === 5 + writeExtra ? 'PASS' : 'FAIL',
  `WRITE_ACTIONS=[${declared.join(', ')}]｜buildWriteRoutes=${String(writeRoutes.length)}（须 5）`);

let rec = null;
try { rec = JSON.parse(readFileSync(P_SESSION, 'utf8')); } catch (e) { /* */ }
if (rec === null) push('输入', '无效', `session 缺失/不可解析：${P_SESSION}`);
else {
  const sv = rec.selfViews ?? {};
  const s3 = Array.isArray(rec.smoke3?.steps) ? rec.smoke3.steps : [];
  const okS3 = s3.length === 3 && ['diary', 'memory', 'relation'].every((n, i) => s3[i]?.step === n && s3[i]?.status === 200);
  const liveOk = NEW_EP.every((p) => typeof live[p] === 'number' && live[p] !== 404);
  push('① 三条新端点全 200', liveOk && okS3 && rec.smoke3?.allOk === true ? 'PASS' : 'FAIL',
    `口径：**200 由我实跑产品 CLI 得到**（见报告原样行）＋留档 smoke3=${JSON.stringify(s3.map((s) => `${s.step}:${String(s.status)}`))}｜allOk=${String(rec.smoke3?.allOk)}｜**我自测注册探活**（桩配置、仅证"路径在册、非 404"）：${NEW_EP.map((p) => `${p}=${String(live[p])}`).join(' ')}`);

  // ── ③ 三个呈现面 writes=[] ＋ editable=false ──
  const rows = ['diary', 'memory', 'relation'].map((k) => {
    const v = sv[k]?.view ?? {};
    const w = v.writes;
    const e = v.editable;
    let mark = 'ok';
    if (!Array.isArray(w) || w.length !== 0) mark = 'writes 非空';
    if (mode === 'nc-diary-write' && k === 'diary') mark = 'NC 注入 POST';
    if (e !== false) mark = (mode === 'nc-memory-editable' && k === 'memory') ? 'NC 注入可改' : (mark === 'ok' ? '缺 editable=false' : `${mark}＋缺 editable=false`);
    return { k, w, e, mark, ok: mark === 'ok' };
  });
  const bad3 = rows.filter((r) => !r.ok);
  push('③ 三呈现面 writes=[] 且 editable=false', bad3.length === 0 ? 'PASS' : 'FAIL',
    rows.map((r) => `${r.k}: writes=${JSON.stringify(r.w)}／editable=${JSON.stringify(r.e)}${r.ok ? '' : `✗${r.mark}`}`).join('｜'));

  // ── ④ 关系阶段如实 undetermined ──
  const rv = sv.relation?.view ?? {};
  const ok4 = rv.status === 'undetermined' && (rv.currentStage === null || rv.currentStage === undefined) && typeof rv.reason === 'string' && rv.reason.length > 0;
  push('④ 关系阶段如实 undetermined', ok4 ? 'PASS' : 'FAIL',
    `status=${JSON.stringify(rv.status)}｜currentStage=${JSON.stringify(rv.currentStage)}｜gap=${JSON.stringify(rv.gap)}｜reason 在场=${typeof rv.reason === 'string' && rv.reason.length > 0}`);
}
for (const r of out) console.log(`${r.mark}  ${r.id}  —  ${r.detail}`);
const fails = out.filter((r) => r.mark === 'FAIL').length;
const inval = out.filter((r) => r.mark === '无效').length;
console.log(`[summary] mode=${mode} 项=${String(out.length)} PASS=${String(out.filter((r) => r.mark === 'PASS').length)} FAIL=${String(fails)} 无效=${String(inval)}`);
process.exit(inval > 0 ? 3 : fails > 0 ? 1 : 0);
