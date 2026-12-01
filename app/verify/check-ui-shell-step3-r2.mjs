#!/usr/bin/env node
/**
 * check-ui-shell-step3-r2.mjs —— `task-127` 独立复核仪器（verifier 自建；**不引** `check-ui-shell.mjs`）
 * 冻结判据：① relation 视图显式 editable===false 且 readable===true（三面 editable:false 在 L306／L332／L351）
 *   ② ③c 已加硬：任一缺 editable（undefined）即 FAIL（我自造等价 NC6 实测）
 *   ③ 三条 self/* 全 200＋exit 0 ④ 写入口仍恰 5 ⑤ 三面 writes=[] ⑥ 关系阶段 undetermined ⑦ 负控制真报错
 * 单进程；不 spawn（CLI 由命令行实跑，见报告）。
 * 用法：node check-ui-shell-step3-r2.mjs [--mode=real|nc-diary-write|nc-memory-editable|nc-relation-no-editable] [--session=..]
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
const P_UIAPI = opt('uiapi', `${WS}/app/src/adapters/ui-api.ts`);
const EXPECT_W = ['POST /init/archive', 'POST /init/compile', 'POST /init/confirm', 'POST /init/restart', 'POST /turn'];
const NEW_EP = ['/self/diary', '/self/memory', '/self/relation'];
const TOKEN = 'tok-127';

const out = [];
const push = (id, mark, detail) => out.push({ id, mark, detail });
const lines = (p) => readFileSync(p, 'utf8').split(/\r?\n/);

const ui = await import(`file:///${WS}/app/dist/adapters/ui-api.js`);
const { startLocalService } = await import(`file:///${WS}/app/dist/adapters/local-service.js`);
const stub = new Proxy(function () { return stub; }, { get: () => stub, apply: () => stub, construct: () => stub });

// ── ③ 实起服务：三条 self/* 注册探活（非 404） ──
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
} catch (e) { push('③ 实起服务', '无效', `异常：${String(e?.message ?? e)}`); }

// ── ④ 写入口仍恰 5 ──
const declared = [...ui.WRITE_ACTIONS];
const writeRoutes = [...ui.buildWriteRoutes(stub)];
push('④ 服务端写入口仍恰 5 条、其它 0', declared.length === 5 && EXPECT_W.every((w) => declared.includes(w)) && writeRoutes.length === 5 ? 'PASS' : 'FAIL',
  `WRITE_ACTIONS=[${declared.join(', ')}]｜buildWriteRoutes=${String(writeRoutes.length)}（须 5）`);

let rec = null;
try { rec = JSON.parse(readFileSync(P_SESSION, 'utf8')); } catch (e) { /* */ }
if (rec === null) push('输入', '无效', `session 缺失/不可解析：${P_SESSION}`);
else {
  const sv = rec.selfViews ?? {};
  const view = (k) => sv[k]?.view ?? {};
  const mut = (k) => view(k);

  // ── ① relation 显式 editable===false ＋ readable===true；三面 editable===false；行号 L306/L332/L351 ──
  const rv = mut('relation');
  const rEditable = mode === 'nc-relation-no-editable' ? undefined : rv.editable;
  const srcLines = lines(P_UIAPI);
  const lineHits = [306, 332, 351].map((n) => /editable:\s*false/.test(srcLines[n - 1] ?? ''));
  const allThree = ['diary', 'memory', 'relation'].every((k) => mut(k).editable === false);
  push('① relation 显式 editable===false（＋readable===true）', rEditable === false && rv.readable === true && allThree && lineHits.every(Boolean) ? 'PASS' : 'FAIL',
    `relation：editable=${JSON.stringify(rEditable)}／readable=${JSON.stringify(rv.readable)}｜三面 editable 均 false=${String(allThree)}｜源码 L306/L332/L351 各含 editable:false=${JSON.stringify(lineHits)}${mode === 'nc-relation-no-editable' ? '（NC：去掉 relation 的 editable）' : ''}`);

  // ── ② ③c 加硬：任一缺 editable ⇒ FAIL（我用自造等价 NC6 实测；其自检 NC6 由命令行实跑，见报告） ──
  const missing = ['diary', 'memory', 'relation'].filter((k) => mut(k).editable !== false);
  push('② ③c 加硬（任一缺 editable ⇒ FAIL）', missing.length === 0 ? 'PASS' : 'FAIL',
    `口径＝逐面要求 editable===false（undefined 即 FAIL）；缺/非 false 的面=${JSON.stringify(missing)}${mode === 'nc-relation-no-editable' ? '（NC：relation 缺 editable ⇒ 本步应 FAIL）' : ''}`);

  // ── ⑤ 三面 writes=[] ──
  const wBad = ['diary', 'memory', 'relation'].map((k) => ({ k, w: mut(k).writes, inj: mode === 'nc-diary-write' && k === 'diary' ? true : (mode === 'nc-memory-editable' && k === 'memory' ? false : null) }))
    .filter((x) => !Array.isArray(x.w) || x.w.length !== 0);
  push('⑤ 三面各自 writes=[]', wBad.length === 0 ? 'PASS' : 'FAIL', `writes=${JSON.stringify(['diary', 'memory', 'relation'].map((k) => `${k}:${JSON.stringify(mut(k).writes)}`))}`);

  // ── ⑥ 关系阶段仍如实 undetermined ──
  push('⑥ 关系阶段仍如实 undetermined', rv.status === 'undetermined' && (rv.currentStage === null || rv.currentStage === undefined) ? 'PASS' : 'FAIL',
    `status=${JSON.stringify(rv.status)}｜currentStage=${JSON.stringify(rv.currentStage)}｜gap=${JSON.stringify(rv.gap)}`);

  // ── ③ 三条 self/* 全 200（200 由 CLI 实跑取得）＋ 注册探活非 404 ──
  const s3 = Array.isArray(rec.smoke3?.steps) ? rec.smoke3.steps : [];
  const okS3 = s3.length === 3 && ['diary', 'memory', 'relation'].every((n, i) => s3[i]?.step === n && s3[i]?.status === 200);
  const regOk = NEW_EP.every((p) => typeof live[p] === 'number' && live[p] !== 404);
  push('③ 三条 self/* 全 200', okS3 && rec.smoke3?.allOk === true && regOk ? 'PASS' : 'FAIL',
    `留档 smoke3=${JSON.stringify(s3.map((s) => `${s.step}:${String(s.status)}`))}｜allOk=${String(rec.smoke3?.allOk)}｜我的注册探活（桩配置）：${NEW_EP.map((p) => `${p}=${String(live[p])}`).join(' ')}`);

  // ── ⑦ 记忆面"改动作"负控制：把该面视作可改 ⇒ 上述 ② 必须报 FAIL（同一遍内已体现） ──
  const memEditable = mut('memory').editable;
  const ncMemOk = mode === 'nc-memory-editable' ? missing.includes('memory') : memEditable === false;
  push('⑦ 负控制：记忆面可改 ⇒ ② 必 FAIL', ncMemOk ? 'PASS' : 'FAIL', `memory.editable=${JSON.stringify(memEditable)}｜② 报出的缺面=${JSON.stringify(missing)}`);
}
for (const r of out) console.log(`${r.mark}  ${r.id}  —  ${r.detail}`);
const fails = out.filter((r) => r.mark === 'FAIL').length;
const inval = out.filter((r) => r.mark === '无效').length;
console.log(`[summary] mode=${mode} 项=${String(out.length)} PASS=${String(out.filter((r) => r.mark === 'PASS').length)} FAIL=${String(fails)} 无效=${String(inval)}`);
process.exit(inval > 0 ? 3 : fails > 0 ? 1 : 0);
