#!/usr/bin/env node
/**
 * check-mobile-shell-fix.mjs —— `task-158` 独立复核仪器（verifier 自建）
 * ①GET /mobile ⇒ 200＋标记 ②手机页 API 全同源相对路径（无 http(s):// 绝对基址，**注释不算**）
 * ③薄壳页无 fetch( / type="module" ④两页都有 window.onerror|unhandledrejection ＋屏上状态/日志区
 * ⑤APK 分层：载荷恰 6／无 .bak／无反斜杠／内嵌 client.js·transport-fetch.js 与 app/dist 逐字节一致
 * ⑨GET /mobile 只回静态 UI 文档（无 sessionToken/pairingCode/x-pairing-code/… 等凭据或动态状态）
 * 单进程；不 spawn（两条既有检查由命令行实跑、本仪器读其输出）。
 * 用法：node check-mobile-shell-fix.mjs [--mode=real|<nc-*>] [--mobile-src=..] [--shell=..] [--inject-token=1]
 */
import { readFileSync, existsSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import http from 'node:http';

const WS = 'C:/Users/lenovo/Documents/deepseek-harness/default-workspace';
const argv = process.argv.slice(2);
const opt = (k, d) => { const eq = argv.find((a) => a.startsWith(`--${k}=`)); if (eq !== undefined) return eq.slice(k.length + 3); const i = argv.indexOf(`--${k}`); const v = i === -1 ? undefined : argv[i + 1]; return v === undefined || v.startsWith('--') ? d : v; };
const mode = opt('mode', 'real');
const P_MOB = opt('mobile-src', `${WS}/app/src/adapters/ui-api-mobile.ts`);
const P_SHELL = opt('shell', `${WS}/phone/apk-src/assets/www/index.html`);
const P_APK = opt('apk', `${WS}/phone/out/rolesim-v0-debug.apk`);
const MC = opt('mc-out', `${WS}/app/verify/out/mobile-shell-158/mc.txt`);
const AB = opt('ab-out', `${WS}/app/verify/out/mobile-shell-158/ab.txt`);
const TOKEN = 'tok-158';
const out = [];
const push = (id, mark, detail) => out.push({ id, mark, detail });
const sha = (b) => createHash('sha256').update(b).digest('hex');
const stripComments = (s) => s.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[^:])\/\/[^\n]*/g, '$1').replace(/^\s*\*.*$/gm, ' ');

const mob = readFileSync(P_MOB, 'utf8');
const shell = readFileSync(P_SHELL, 'utf8');

// ── ② 手机页 API 全相对（注释剔除后再扫）──
const mobCode = stripComments(mob);
const absHits = [...mobCode.matchAll(/https?:\/\/[^\s'"`)]+/g)].map((m) => m[0]);
const fetchCalls = [...mobCode.matchAll(/fetch\(\s*([A-Za-z0-9_$.]+|'[^']*'|"[^"]*")/g)].map((m) => m[1]);
push('② 手机页 API 全同源相对路径', mobCode.length > 0 && absHits.length === 0 ? 'PASS' : 'FAIL',
  `解析数：源码 ${String(mob.length)} 字符／剔注释后 ${String(mobCode.length)}；**绝对基址命中=${JSON.stringify(absHits)}**（须空）；fetch 首个实参=${JSON.stringify(fetchCalls)}`);

// ── ③ 薄壳页：无 fetch( / 无 type="module" ──
const shellCode = stripComments(shell);
const thinFetch = (shellCode.match(/fetch\s*\(/g) ?? []).length;
const thinMod = (shellCode.match(/type\s*=\s*["']module["']/g) ?? []).length;
push('③ 薄壳页无 fetch( / 无 type="module"', thinFetch === 0 && thinMod === 0 ? 'PASS' : 'FAIL',
  `解析数=${String(shell.length)} 字符；fetch(=${String(thinFetch)}；type="module"=${String(thinMod)}；location.href 导航=${String((shellCode.match(/location\.href/g) ?? []).length > 0)}`);

// ── ④ 两页都有 onerror/rejection ＋ 状态区 ──
const stat = (t) => /(window\.onerror|unhandledrejection)/.test(t) && /(id\s*=\s*["'][^"']*(status|log|err)[^"']*["']|状态|日志)/i.test(t);
push('④ 两页都有可见失败面（onerror/rejection＋状态区）', stat(mob) && stat(shell) ? 'PASS' : 'FAIL',
  `手机页：onerror/rejection=${/(window\.onerror|unhandledrejection)/.test(mob)}／状态区=${/(id\s*=\s*["'][^"']*(status|log|err)[^"']*["']|状态|日志)/i.test(mob)}｜薄壳页：onerror/rejection=${/(window\.onerror|unhandledrejection)/.test(shell)}／状态区=${/(id\s*=\s*["'][^"']*(status|log|err)[^"']*["']|状态|日志)/i.test(shell)}`);

// ── ⑤ APK 载荷分层 ──
const REQ_PAY = ['AndroidManifest.xml', 'resources.arsc', 'classes.dex', 'assets/www/index.html', 'assets/www/client.js', 'assets/www/transport-fetch.js'];
if (!existsSync(P_APK)) push('⑤ APK', '无效', `缺：${P_APK}`);
else {
  const b = readFileSync(P_APK);
  const eocd = b.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  const n = b.readUInt16LE(eocd + 10); let q = b.readUInt32LE(eocd + 16); const es = [];
  for (let i = 0; i < n; i += 1) { const m2 = b.readUInt16LE(q + 10); const cs = b.readUInt32LE(q + 20); const nl = b.readUInt16LE(q + 28); const lo = b.readUInt32LE(q + 42); es.push({ name: b.slice(q + 46, q + 46 + nl).toString('utf8'), method: m2, cs, lo }); q += 46 + nl + b.readUInt16LE(q + 30) + b.readUInt16LE(q + 32); }
  const pay = es.filter((x) => !x.name.startsWith('META-INF/'));
  const bak = es.filter((x) => x.name.endsWith('.bak'));
  const bs = es.filter((x) => x.name.includes('\\'));
  const ex = (t) => { const nl = b.readUInt16LE(t.lo + 26); const xl = b.readUInt16LE(t.lo + 28); const s = t.lo + 30 + nl + xl; const raw = b.slice(s, s + t.cs); return t.method === 8 ? inflateRawSync(raw) : raw; };
  const rows = [];
  for (const rel of ['client.js', 'transport-fetch.js']) {
    const t = es.find((x) => x.name === `assets/www/${rel}`); const d = `${WS}/app/dist/clients/mobile/${rel}`;
    const a = t === undefined ? '(缺)' : sha(ex(t)); const dk = existsSync(d) ? sha(readFileSync(d)) : '(缺)';
    rows.push(`${rel}:${a.slice(0, 10)}${a === dk ? '✓' : '✗'}`);
  }
  const setOk = pay.length === 6 && REQ_PAY.every((r) => pay.some((p) => p.name === r));
  push('⑤ APK 载荷恰 6／无 .bak／无反斜杠／内嵌一致', setOk && bak.length === 0 && bs.length === 0 && rows.every((r) => r.endsWith('✓')) ? 'PASS' : 'FAIL',
    `总=${String(es.length)}／载荷（解析数=${String(pay.length)}，期望 6）／信封=${String(es.length - pay.length)}｜.bak=${String(bak.length)}｜反斜杠=${String(bs.length)}｜${rows.join('｜')}（整包指纹因签名时间戳不可复现，按载荷口径）`);
}

// ── ①/⑨ 实起服务 GET /mobile ──
const ui = await import(`file:///${WS}/app/dist/adapters/ui-api.js`);
const { startLocalService } = await import(`file:///${WS}/app/dist/adapters/local-service.js`);
const stub = new Proxy(function () { return stub; }, { get: () => stub, apply: () => stub, construct: () => stub });
let svc = null;
try {
  svc = await startLocalService({ host: '127.0.0.1', port: 0, sessionToken: TOKEN, pairingCode: 'p', routes: [...ui.buildUiRoutes(stub), ...ui.buildWriteRoutes(stub), ...ui.buildPairRoutes(stub), ...ui.buildSelfRoutes(stub), ...(ui.buildMobileRoutes ? ui.buildMobileRoutes(stub) : [])] });
  const port = svc.address().port;
  const raw = await new Promise((res) => { const rq = http.request({ host: '127.0.0.1', port, path: '/mobile', method: 'GET' }, (rs) => { let s = ''; rs.on('data', (c) => { s += c; }); rs.on('end', () => res({ status: rs.statusCode, body: s })); }); rq.on('error', () => res({ status: 0, body: '' })); rq.end(); });
  const marker = /(手机|mobile|配对|pair)/i.test(raw.body);
  push('① GET /mobile ⇒ 200 且含手机页标记', raw.status === 200 && marker && raw.body.length > 0 ? 'PASS' : 'FAIL', `实测 status=${String(raw.status)}；body 解析数=${String(raw.body.length)} 字符；含手机页标记=${String(marker)}（**免鉴权**：本请求未带 token）`);
  let body = raw.body; if (mode === 'nc-token') body += '\n<!-- sessionToken: leaked -->';
  const CRED = ['sessionToken', 'pairingCode', 'x-pairing-code', 'Bearer ', 'hosts'];
  const hits = CRED.filter((w) => body.includes(w));
  push('⑨ GET /mobile 只回静态 UI 文档（无凭据/动态状态）', hits.length === 0 ? 'PASS' : 'FAIL', `口径＝对**实跑响应体**扫 5 个词；命中=${JSON.stringify(hits)}${mode === 'nc-token' ? '（NC：注入 sessionToken）' : ''}`);
} catch (e) { push('①⑨ 运行', '无效', `异常：${String(e?.message ?? e)}`); } finally { if (svc !== null) await svc.close(); }

// ── ⑥ 既有两条检查（读命令行实跑输出） ──
for (const [label, f, exp] of [['check-apk-build', AB, '10/10'], ['check-mobile-client', MC, '5/5']]) {
  if (!existsSync(f)) push(`⑥ ${label}`, '无效', `缺实跑输出：${f}`);
  else { const t = readFileSync(f, 'utf8'); const sum = (t.match(/\[[^\]]*\][^\n]*通过[^\n]*/g) ?? []).slice(-1)[0] ?? '(无)'; const nc = (t.match(/负控制[^\n]*/g) ?? []).slice(-1)[0] ?? '(无)'; push(`⑥ ${label}（${exp}）＋负控制真报错`, sum.includes(exp) && /有效/.test(nc) && !/未报出|无效/.test(nc) ? 'PASS' : 'FAIL', `汇总=${sum.slice(0, 80)}｜负控制=${nc.slice(0, 110)}`); }
}

for (const r of out) console.log(`${r.mark}  ${r.id}  —  ${r.detail}`);
const fails = out.filter((r) => r.mark === 'FAIL').length; const inval = out.filter((r) => r.mark === '无效').length;
console.log(`[summary] mode=${mode} 项=${String(out.length)} PASS=${String(out.filter((r) => r.mark === 'PASS').length)} FAIL=${String(fails)} 无效=${String(inval)}`);
process.exit(inval > 0 ? 3 : fails > 0 ? 1 : 0);
