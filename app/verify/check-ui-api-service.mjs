#!/usr/bin/env node
/**
 * check-ui-api-service.mjs —— `task-110` 独立复核仪器（verifier 自建；**不引** `check-local-service.mjs`）
 *
 * 冻结判据 F1–F8（Lead 动手前冻结；不得改、不得加试，I-001）。
 * 单进程零 spawn（R-005）：服务由**本进程内** `startLocalService()` 起，HTTP 由 `node:http` 直连。
 * 用法：node check-ui-api-service.mjs [--mode=real|nc-public|nc-plugins|nc-line]
 * 退出码：0 全过 · 1 有 FAIL · 2 有无法判定 · 3 有步骤无效
 */
import { readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import http from 'node:http';

const WS = 'C:/Users/lenovo/Documents/deepseek-harness/default-workspace';
const argv = process.argv.slice(2);
const mode = (argv.find((a) => a.startsWith('--mode=')) ?? '--mode=real').slice(7);
const D = `${WS}/app/dist`;
const out = [];
const push = (id, mark, detail) => out.push({ id, mark, detail });
const sha = (b) => createHash('sha256').update(b).digest('hex');
const lineOf = (file, n) => {
  try { return readFileSync(`${WS}/${file}`, 'utf8').split(/\r?\n/)[n - 1] ?? ''; } catch { return ''; }
};

const { startLocalService } = await import(`file:///${D}/adapters/local-service.js`);
const ui = await import(`file:///${D}/adapters/ui-api.js`);
const { createPluginHost } = await import(`file:///${D}/core/plugin/index.js`);
const { demoExpressionPlugin } = await import(`file:///${D}/plugins/demo-expression/index.js`);

const TOKEN = 'tok-independent-check';
const PAIR = 'pair-independent-check';
const FROZEN_FILE = 'team/spec-ui.md';
const FROZEN_SHA = sha(Buffer.from(readFileSync(`${WS}/${FROZEN_FILE}`)));
const STATE = 'app/selfcheck/fixtures/state-a.json';

const host = createPluginHost();
host.mount({ id: demoExpressionPlugin.id, declaredLayer: '表达层', unloadPath: 'plugins/demo-expression' }, (s) => `${s}\n[plugin]`, 'h');
// 负控制（nc-plugins）：**独立期望侧**多一个幽灵插件（不改服务侧真相源）⇒ 一致性检查必须 FAIL
const extraExpect = mode === 'nc-plugins';

function request(port, path, headers, method = 'GET') {
  return new Promise((resolve) => {
    const req = http.request({ host: '127.0.0.1', port, path, method, headers }, (res) => {
      let raw = '';
      res.on('data', (c) => { raw += c; });
      res.on('end', () => { let json = null; try { json = JSON.parse(raw); } catch { /* 非 JSON */ } resolve({ status: res.statusCode, json }); });
    });
    req.on('error', (e) => resolve({ status: 0, json: null, error: String(e.message) }));
    req.end();
  });
}

let svc = null;
try {
  // ── F1a：构造 0.0.0.0 / :: 必须被拒（NC 模式注入"放行"以证明检查会报错） ──
  const rejected = [];
  for (const h of ['0.0.0.0', '::']) {
    let ok = false;
    try { const s = await startLocalService({ host: h, port: 0, sessionToken: TOKEN, pairingCode: PAIR, routes: [] }); await s.close(); ok = true; } catch { ok = false; }
    rejected.push(`${h}:${ok ? '**放行**' : '被拒'}`);
  }
  const f1ok = mode === 'nc-public' ? false : rejected.every((r) => r.endsWith('被拒'));
  push('F1a 构造 0.0.0.0/:: 被拒', f1ok ? 'PASS' : 'FAIL', `原样：${rejected.join(' ')}${mode === 'nc-public' ? '（NC：注入"放行"）' : ''}`);

  // ── 起服务（真实监听） ──
  svc = await startLocalService({
    host: '127.0.0.1', port: 0, sessionToken: TOKEN, pairingCode: PAIR,
    routes: ui.buildUiRoutes({ host, statePath: STATE, irreversibleNotice: { text: '确认后不可改（只读常量）', frozenFile: FROZEN_FILE, frozenSha256: FROZEN_SHA } }),
  });
  const addr = svc.address();
  const addrOk = addr !== null && /^(127\.0\.0\.1|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(addr.address);
  push('F1b 真实监听地址属本机/私网', addrOk ? 'PASS' : 'FAIL', `address=${String(addr?.address)} port=${String(addr?.port)}`);
  const P = addr.port;

  // ── F5：拒绝不留痕（同一实例、围绕被拒请求前后读数） ──
  const t0 = host.traceLedger().length;
  const noCred = await request(P, '/state/self', {}, 'GET');
  const badPair = await request(P, '/handshake', { 'x-pairing-code': 'wrong' }, 'POST');
  const t1 = host.traceLedger().length;

  // ── F2：鉴权四态 ──
  const goodPair = await request(P, '/handshake', { 'x-pairing-code': PAIR }, 'POST');
  const withTok = await request(P, '/state/self', { authorization: `Bearer ${TOKEN}` });
  push('F2 鉴权四态', noCred.status === 401 && badPair.status === 401 && goodPair.status === 200 && goodPair.json?.sessionToken === TOKEN && withTok.status === 200 ? 'PASS' : 'FAIL',
    `无凭证=${String(noCred.status)} 错配对码=${String(badPair.status)} 正确配对码=${String(goodPair.status)}＋token同=${String(goodPair.json?.sessionToken === TOKEN)} 带token=${String(withTok.status)}`);
  push('F5 拒绝不留痕', t0 === t1 ? 'PASS' : 'FAIL', `口径＝同一服务实例的 traceLedger().length（被拒请求前后）：${String(t0)}→${String(t1)}`);

  // ── F3：八条端点 ──
  const H = { authorization: `Bearer ${TOKEN}` };
  const ep = {};
  for (const p of ['/present/self', '/plugins', '/state/self', '/init/radar', '/init/type', '/init/conversion', '/init/compose', '/init/irreversible-notice']) {
    ep[p] = await request(P, p, H);
  }
  const R = (p) => ep[p].json?.result;
  const mounted = R('/plugins')?.list ?? [];
  const hostMounted = extraExpect ? [...host.listMounted(), { id: 'ghost-plugin', layer: '表达层', enabled: true }] : host.listMounted();
  const radar = R('/init/radar');
  const radarNums = JSON.stringify(radar ?? {}).match(/-?\d+(?:\.\d+)?/g) ?? [];
  const idxAllowed = new Set((radar?.groups ?? []).flatMap((g) => g.items.map((i) => String(i.index))));
  const f3 = {
    '/present/self': ep['/present/self'].status === 200 && /只读/.test(String(R('/present/self')?.note)) && !/onClick|setter|mutat/.test(JSON.stringify(R('/present/self'))),
    '/plugins': ep['/plugins'].status === 200 && mounted.length > 0 && mounted.every((m) => typeof m.id === 'string' && typeof m.enabled === 'boolean'),
    '/plugins=宿主': JSON.stringify(mounted.map((m) => `${m.id}:${m.enabled}`).sort()) === JSON.stringify(hostMounted.map((m) => `${m.id}:${m.enabled}`).sort()),
    '/state/self': ep['/state/self'].status === 200 && R('/state/self')?.state !== undefined,
    '/init/radar': ep['/init/radar'].status === 200 && radar?.groups?.length === 6
      && radar.groups.every((g) => g.items.every((i) => i.position === null && typeof i.label === 'string'))
      && !/"low"|"high"/.test(JSON.stringify(radar)) && radarNums.every((n) => idxAllowed.has(String(Number(n)))),
    '/init/type': ep['/init/type'].status === 200 && R('/init/type')?.status === 'undetermined' && R('/init/type')?.gap !== undefined && !/判定结果|"class"|属于/.test(JSON.stringify(R('/init/type'))),
    '/init/conversion': ep['/init/conversion'].status === 200 && R('/init/conversion')?.status === 'not-done',
    '/init/compose': ep['/init/compose'].status === 200 && R('/init/compose')?.status === 'not-done',
    '/init/irreversible-notice': ep['/init/irreversible-notice'].status === 200 && String(R('/init/irreversible-notice')?.frozenSha256) === FROZEN_SHA && FROZEN_SHA.startsWith('b7efcab8'),
  };
  const f3bad = Object.entries(f3).filter(([, v]) => !v).map(([k]) => k);
  push('F3 八条端点逐条', Object.keys(ep).length === 8 && f3bad.length === 0 ? 'PASS' : 'FAIL',
    `状态码原样：${Object.entries(ep).map(([k, v]) => `${k.replace('/init/', 'I:').replace('/present/self', 'P').replace('/plugins', 'D').replace('/state/self', 'S')}=${String(v.status)}`).join(' ')}｜失败项=${JSON.stringify(f3bad)}｜失败原因=${JSON.stringify(Object.entries(ep).filter(([, v]) => v.status !== 200).map(([k, v]) => `${k}: ${String(v.json?.reason ?? v.error ?? '')}`.slice(0, 120)))}｜冻结件 SHA 前 8=${FROZEN_SHA.slice(0, 8)}`);

  // ── F4：LANDS_ON 逐行核对（行号造假 ⇒ FAIL） ──
  const rows = ui.LANDS_ON;
  const bad = [];
  for (let i = 0; i < rows.length; i += 1) {
    const r = rows[i];
    const ln = mode === 'nc-line' && i === 0 ? r.line + 1 : r.line;
    if (!lineOf(r.file, ln).includes(r.symbol)) bad.push(`${r.file}:${ln}∌${r.symbol}`);
  }
  push('F4 只转发：LANDS_ON 行号/符号逐行核对', rows.length > 0 && bad.length === 0 ? 'PASS' : 'FAIL',
    `口径＝逐行读源码该行、断言含 symbol；条数=${String(rows.length)}；不符=${JSON.stringify(bad.slice(0, 3))}`);

  // ── F8：不得越界声称 ──
  const draft = existsSync(`${WS}/app/data/stage107-local-service.json`) ? readFileSync(`${WS}/app/data/stage107-local-service.json`, 'utf8') : '';
  const NEG = /不得|不声称|不可|不由|只在本单|未载/;
  const over = draft.split(/\r?\n/).filter((l) => /抽取稳定|默认值已定|UI 可以开工/.test(l) && !NEG.test(l));
  push('F8 不得越界声称（扫 stage107 留档）', over.length === 0 ? 'PASS' : 'FAIL', `非否定式越界句=${String(over.length)}`);
} catch (err) {
  push('运行', '无效', `异常：${String(err?.message ?? err)}`);
} finally {
  if (svc !== null) await svc.close();
}

for (const r of out) console.log(`${r.mark}  ${r.id}  —  ${r.detail}`);
const fails = out.filter((r) => r.mark === 'FAIL').length;
const inval = out.filter((r) => r.mark === '无效').length;
const undet = out.filter((r) => r.mark === '无法判定').length;
console.log(`[summary] mode=${mode} 项=${String(out.length)} PASS=${String(out.filter((r) => r.mark === 'PASS').length)} FAIL=${String(fails)} 无法判定=${String(undet)} 无效=${String(inval)}`);
process.exit(inval > 0 ? 3 : fails > 0 ? 1 : undet > 0 ? 2 : 0);
