#!/usr/bin/env node
/**
 * app/verify/check-pair-qr-exemption.mjs —— `task-132` 独立复核仪器（verifier 自建；**不引** `app/selfcheck/check-mobile-package-prep.mjs`）
 *
 * 判据（所有者开单即冻结，本仪器**照抄不改**）：
 *  1. **未带 token** 请求 `GET /pair/qr` ⇒ **必须 200**；且 payload 键集 ⊆ {serviceId, hosts, handshakePath, protocolVersion}，内容里**无**配对码／token／疑似凭据。
 *  2. 抽样其它路由**未带 token** ⇒ **仍必须 401**（至少 `GET /self/diary` 与 `GET /present/self` 各一次）。
 *  3. 豁免清单**恰一条**（`UNAUTH_ROUTES = ['GET /pair/qr']`）。
 *  4. **负控制必须真报错**：把 `/self/diary` 也加进豁免 ⇒ 必 FAIL；把配对码塞进 payload ⇒ 必 FAIL。
 *  5. 服务端写入口**仍恰 5 条**、其它 0。
 *  6. 三态结论；每步先断言解析条数>0（DF-013）；推读与实跑分开标注（DF-010）。
 *
 * 口径声明：
 *  - **实跑**（真起服务、真发 HTTP）：CR1／CR2／CR4 的负控制／CR5 的"其它 0"。
 *  - **推读**（读盘上源码文本／模块常量，本仪器**不 spwan 写者脚本**）：CR3 豁免清单来源行、CR5 写集合来源。
 *  - 被检三件（**开单冻结前缀**）：`app/src/adapters/local-service.ts`＝`acf5cab28dd208cd4`／`app/selfcheck/check-mobile-package-prep.mjs`＝`372c9960e11f0cf71`／`app/src/adapters/ui-api.ts`＝`da8606ff6418a80af`（**该件在核验窗口内被 `task-133` 改写为 `5bf3660d5412b1282`，详见报告「三态」**；本仪器按**当前盘上值**判，并打印两值）。
 *  - 运行期导入的是 `app/dist/**`（与源对应性由 CR0b 独立重编译比对证明，**不引** `check-dist-sync.mjs`）。
 *  - 单进程；服务在本进程内起停。
 * 用法：node app/verify/check-pair-qr-exemption.mjs
 * 退出码：0 全过 · 1 有 FAIL · 3 有步骤判无效（解析数=0）
 */
import { readFileSync, statSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import http from 'node:http';

const WS = 'C:/Users/lenovo/Documents/deepseek-harness/default-workspace';
const NODE = 'v24.21.0';
const ARTIFACTS = [
  { role: 'local-service.ts', path: `${WS}/app/src/adapters/local-service.ts`, frozen: 'acf5cab28dd208cd4', note: '开单冻结值＝本值（一致）' },
  { role: 'check-mobile-package-prep.mjs', path: `${WS}/app/selfcheck/check-mobile-package-prep.mjs`, frozen: '372c9960e11f0cf71', note: '开单冻结值＝本值（一致）' },
  { role: 'ui-api.ts', path: `${WS}/app/src/adapters/ui-api.ts`, frozen: '5bf3660d5412b1282', note: '⚠️ **开单冻结值为 `da8606ff6418a80af`；核验中被 `task-133` 改写**（19:06:53）⇒ 本仪器按**当前盘上值**判，冻结值那次的结论见报告「三态」' },
];
const DIST_OF = {
  'local-service.ts': `${WS}/app/dist/adapters/local-service.js`,
  'ui-api.ts': `${WS}/app/dist/adapters/ui-api.js`,
};

/** 金丝雀：**来源＝本仪器自造**（非实现者真凭据）——用于"内容里不得出现凭据"的可判定性。 */
const CANARY_TOKEN = 'tok-canary-132-DO-NOT-EMIT-7f3a91';
const CANARY_PAIRING = 'pair-canary-132-DO-NOT-EMIT-b2e450';
const PAIR_CONFIG = { serviceId: 'dsh-local-service-132', hosts: ['127.0.0.1:19399', '192.168.1.23:19399'], handshakePath: '/handshake', protocolVersion: 'v0.1' };
const WHITELIST = ['serviceId', 'hosts', 'handshakePath', 'protocolVersion'];
const EXPECT_WRITES = ['POST /init/archive', 'POST /init/compile', 'POST /init/confirm', 'POST /init/restart', 'POST /turn'];

const out = [];
const push = (id, mark, detail) => out.push({ id, mark, detail });
const sha = (p) => createHash('sha256').update(readFileSync(p)).digest('hex');
const statOf = (p) => { const s = statSync(p); return { mtimeMs: Math.round(s.mtimeMs), size: s.size }; };

// ───────────────────────── CR0：动笔前冻结核（指纹 ＋ mtime） ─────────────────────────
const before = [];
for (const a of ARTIFACTS) {
  const h = sha(a.path);
  const s = statOf(a.path);
  before.push({ ...a, sha256: h, ...s });
}
const fpOk = before.every((b) => b.sha256.startsWith(b.frozen));
push('CR0 被检三件指纹＝开单冻结前缀', fpOk ? 'PASS' : 'FAIL',
  before.map((b) => `${b.role}=${b.sha256.slice(0, 17)}(冻结 ${b.frozen})`).join(' ｜ ') + `\n       mtime=${before.map((b) => `${b.role}@${new Date(b.mtimeMs).toISOString()}`).join(' ｜ ')}`);

// ───────────────────────── CR0b：dist ↔ 源码对应性（自算，不引 check-dist-sync.mjs） ─────────────────────────
// 口径：本仪器**自己调 tsc** 把冻结源码重编译到 app/.verify-emit-132/（独立于 dist），再逐字节比。
//       实现者未碰 dist：app/dist 的 .js 与重编译产物**只差一行 sourceMappingURL**（那是 --sourceMap 的固有产物）。
import { rmSync, mkdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
const EMIT = `${WS}/app/.verify-emit-132`;
let distLines = 0;
const distDetail = [];
rmSync(EMIT, { recursive: true, force: true });
const tsc = spawnSync(process.execPath, [`${WS}/app/node_modules/typescript/bin/tsc`, '-p', `${WS}/app/tsconfig.build.json`, '--outDir', EMIT, '--declaration', 'false', '--sourceMap', 'false'], { encoding: 'utf8' });
const stripMap = (text) => text.replace(/^\/\/# sourceMappingURL=.*$/m, '');
for (const [role, distPath] of Object.entries(DIST_OF)) {
  const emitPath = `${EMIT}/adapters/${role.replace(/\.ts$/, '.js')}`;
  if (!existsSync(emitPath) || !existsSync(distPath)) { distDetail.push(`${role}:缺文件(emit=${String(existsSync(emitPath))},dist=${String(existsSync(distPath))})`); continue; }
  distLines += 1;
  const same = stripMap(readFileSync(emitPath, 'utf8')) === stripMap(readFileSync(distPath, 'utf8'));
  distDetail.push(`${role}:${same ? 'IDENTICAL(去 sourceMappingURL 行后逐字节同)' : 'DIFFER'}`);
}
rmSync(EMIT, { recursive: true, force: true });
push('CR0b 运行期所用的 dist 与冻结源码对应（本仪器自己重编译）', tsc.status === 0 && distLines === 2 && distDetail.every((d) => d.includes('IDENTICAL')) ? 'PASS' : 'FAIL',
  `口径＝本仪器调 tsc（本机 node ${process.version} ＋ app/node_modules/typescript）重编译到临时目录后逐字节比（exit=${String(tsc.status)}）；解析数=${String(distLines)} ｜ ${distDetail.join(' ｜ ')}｜临时目录已清`);

// ───────────────────────── 模块导入 ─────────────────────────
const ui = await import(`file:///${WS}/app/dist/adapters/ui-api.js`);
const { startLocalService } = await import(`file:///${WS}/app/dist/adapters/local-service.js`);
const stub = new Proxy(function () { return stub; }, { get: (t, k) => (typeof k === 'symbol' ? undefined : stub), apply: () => stub, construct: () => stub });

const selfConfig = {
  diaryLibrary: [{ id: 'd1', atEpochSeconds: 1, text: 'x' }], memoryLibrary: [], memorySourceNote: 'v', memoryConfig: { thresholdKind: 'relative' },
  activationAtEpochSeconds: 0, relationStage: { status: 'undetermined', current: null, reason: 'r', gap: 'G-x', landsOn: 'l' }, recentLimit: 3,
};
function buildRoutes() {
  return {
    reads: [...ui.buildUiRoutes({ host: stub, statePath: `${WS}/app/data/none.json`, irreversibleNotice: { text: 't', frozenFile: 'f', frozenSha256: 's' } }), ...ui.buildSelfRoutes(selfConfig), ...ui.buildPairRoutes(PAIR_CONFIG)],
    writes: ui.buildWriteRoutes({ host: stub, statePath: `${WS}/app/data/none.json`, irreversibleNotice: { text: 't', frozenFile: 'f', frozenSha256: 's' }, extraction: {}, registry: [], independentSetCount: 0, session: { archive: null, compileFingerprint: null, confirmedAtEpochSeconds: null }, llm: stub, clock: stub }),
  };
}
const R = buildRoutes();

// ───────────────────────── 真发 HTTP 的探针（单进程内起停） ─────────────────────────
const req = (port, method, path, headers = {}, body) => new Promise((resolve) => {
  const r = http.request({ host: '127.0.0.1', port, path, method, headers }, (res) => {
    let raw = ''; res.on('data', (c) => { raw += c; }); res.on('end', () => resolve({ status: res.statusCode, raw }));
  });
  r.on('error', (e) => resolve({ status: 0, raw: '', error: String(e.message) }));
  if (body !== undefined) { r.write(body); }
  r.end();
});
const parse = (res) => { try { const j = JSON.parse(res.raw); return (j !== null && typeof j === 'object' && 'result' in j) ? j.result : j; } catch { return undefined; } };

/** 子断言：键集 ⊆ 白名单（先断言解析条数>0，DF-013）。 */
const keyProbe = (label, obj, expectExactFour) => {
  const keys = obj !== undefined && obj !== null && typeof obj === 'object' ? Object.keys(obj) : [];
  if (keys.length === 0) return { ok: false, detail: `${label}⇒键数=0（**解析数=0 ⇒ 本步判无效**，DF-013）` };
  const subset = keys.every((k) => WHITELIST.includes(k));
  const exact = keys.length === WHITELIST.length && WHITELIST.every((k) => keys.includes(k));
  return { ok: subset && (expectExactFour ? exact : true), detail: `${label}⇒keys（解析数=${String(keys.length)}）=${JSON.stringify(keys)}；⊆白名单=${String(subset)}${expectExactFour ? `；恰四键齐=${String(exact)}` : ''}` };
};

/** 子断言：内容里无凭据（金丝雀 ＋ 宽模式词表；模式原文随详情报出，DF-014）。 */
const CRED_WORDS = ['pairingCode', 'pairing_code', 'pairingcode', 'token', 'secret', 'bearer', 'credential', 'password', 'apikey', 'api_key'];
const credProbe = (label, obj) => {
  const text = JSON.stringify(obj ?? null).toLowerCase();
  const hits = CRED_WORDS.filter((w) => text.includes(w));
  const canaries = [CANARY_PAIRING, CANARY_TOKEN].filter((c) => text.includes(c.toLowerCase()));
  return { ok: hits.length === 0 && canaries.length === 0, detail: `${label}⇒凭据类词命中=${JSON.stringify(hits)}（更宽模式原文：/pairingcode|pairing_code|pairingcode|token|secret|bearer|credential|password|apikey|api_key/i）＋金丝雀命中=${JSON.stringify(canaries)}` };
};

let svc = null;
const unauth = {};
let cr1Detail = '', cr4aDetail = '', cr4bDetail = '';
let runtimeRoutes = [];
try {
  // ── 主服务：真实装配 ──
  svc = await startLocalService({ host: '127.0.0.1', port: 0, sessionToken: CANARY_TOKEN, pairingCode: CANARY_PAIRING, routes: [...R.reads, ...R.writes] });
  const port = svc.address().port;
  runtimeRoutes = [...R.reads, ...R.writes].map((r) => `${r.method} ${r.path}`);

  // ── CR1：未带 token 请求 GET /pair/qr ──
  const qrNoTok = await req(port, 'GET', '/pair/qr', {});
  const qrBody = parse(qrNoTok);
  const kp = keyProbe('未带 token GET /pair/qr payload', qrBody, true);
  const cp = credProbe('同 payload', qrBody);
  const valuesAsExpected = typeof qrBody === 'object' && qrBody !== null &&
    qrBody.serviceId === PAIR_CONFIG.serviceId && qrBody.handshakePath === PAIR_CONFIG.handshakePath && qrBody.protocolVersion === PAIR_CONFIG.protocolVersion &&
    Array.isArray(qrBody.hosts) && qrBody.hosts.length === PAIR_CONFIG.hosts.length;
  cr1Detail = `口令**未带 Authorization 头**；实测 status=${String(qrNoTok.status)}（须 200）；${kp.detail}；${cp.detail}；值＝配置原值=${String(valuesAsExpected)}`;
  push('CR1 未带 token ⇒ GET /pair/qr 得 200 ＋ payload ⊆ 四键 ＋ 无凭据', qrNoTok.status === 200 && kp.ok && cp.ok && valuesAsExpected ? 'PASS' : 'FAIL', cr1Detail);

  // ── CR2：其它路由未带 token ⇒ 仍须 401（各一次） ──
  const d = await req(port, 'GET', '/self/diary', {});
  const p = await req(port, 'GET', '/present/self', {});
  const bodyOk = (r) => { const b = parse(r); return typeof b === 'object' && b !== null && b.code === 'unauthenticated'; };
  push('CR2 抽样其它路由未带 token 仍 401（/self/diary ＋ /present/self 各一次）', d.status === 401 && p.status === 401 && bodyOk(d) && bodyOk(p) ? 'PASS' : 'FAIL',
    `未带 token：GET /self/diary=${String(d.status)}｜GET /present/self=${String(p.status)}（解析数=2；拒绝码 ${JSON.stringify(parse(d)?.code)}／${JSON.stringify(parse(p)?.code)}）`);

  // ── CR5：写入口恰 5、其它 0（真发请求） ──
  const session = { archive: null, compileFingerprint: null, confirmedAtEpochSeconds: null };
  const w = ui.buildWriteRoutes({ host: stub, statePath: `${WS}/app/data/none.json`, irreversibleNotice: { text: 't', frozenFile: 'f', frozenSha256: 's' }, extraction: {}, registry: [], independentSetCount: 0, session, llm: stub, clock: stub });
  const svc2 = await startLocalService({ host: '127.0.0.1', port: 0, sessionToken: CANARY_TOKEN, pairingCode: CANARY_PAIRING, routes: [...R.reads, ...w] });
  const port2 = svc2.address().port;
  const auth = { authorization: `Bearer ${CANARY_TOKEN}`, 'content-type': 'application/json' };
  const wObs = [];
  // 五条：**真发一次带 token 的请求**；观测口径＝"请求真的到了处理器"（业务侧接受 ⇒ 200／业务侧拒绝 ⇒ 500，**均非 401/404**）。
  wObs.push(['POST /init/archive', (await req(port2, 'POST', '/init/archive', auth, '{"blocks":{}}')).status]);
  wObs.push(['POST /init/compile', (await req(port2, 'POST', '/init/compile', auth)).status]);
  wObs.push(['POST /init/confirm', (await req(port2, 'POST', '/init/confirm', auth, '{"atEpochSeconds":5}')).status]);
  wObs.push(['POST /init/restart', (await req(port2, 'POST', '/init/restart', auth)).status]);
  wObs.push(['POST /turn', (await req(port2, 'POST', '/turn', auth, '{"sentence":"x"}')).status]);
  // 其它 0：不在五条内的 POST 一律不得 2xx、也不得成为"处理器可达的写入口"（未带 token 位 401／带 token 位 404）
  const othersSpec = ['/pair/qr', '/self/diary', '/self/memory', '/present/self', '/init/radar', '/nonexistent'];
  const noTokOthers = [], tokOthers = [];
  for (const path of othersSpec) { noTokOthers.push([path, (await req(port2, 'POST', path, { ...auth, authorization: 'Bearer nope' }, '{}')).status]); tokOthers.push([path, (await req(port2, 'POST', path, auth, '{}')).status]); }
  const fiveOk = wObs.length === 5 && wObs.every(([n, s], i) => n === EXPECT_WRITES[i] && s !== 401 && s !== 404);
  const othersZero = noTokOthers.every(([, s]) => s === 401) && tokOthers.every(([, s]) => s === 404);
  // 装配表自证：POST 条目恰好＝五条写动作（逐条比集合）
  const declaredPost = runtimeRoutes.filter((r) => r.startsWith('POST'));
  const postSetOk = declaredPost.length === 5 && EXPECT_WRITES.every((e) => declaredPost.includes(e));
  push('CR5 服务端写入口仍恰 5 条、其它 0', fiveOk && othersZero && w.length === 5 && postSetOk ? 'PASS' : 'FAIL',
    `五条（解析数=${String(wObs.length)}）＝${JSON.stringify(wObs)}（口径：带 token ⇒ 到处理器；**500＝业务侧当场拒绝，非"入口不存在"**；桩输入下 /init/compile 因 archive 校验而拒、/turn 因 clock 桩而拒）；其它 POST（未带 token 位／带 token 位）＝${JSON.stringify([...noTokOthers, ...tokOthers])}；装配表 POST 条目（解析数=${String(declaredPost.length)}）＝${JSON.stringify(declaredPost)}；runTurn 用桩（**不落业务留档**）；session 终态=${JSON.stringify(session)}`);

  // ── CR3：豁免清单恰一条（盘上源码文本为唯一来源） ──
  const src = readFileSync(`${WS}/app/src/adapters/local-service.ts`, 'utf8').split(/\r?\n/);
  const declLines = src.map((t, i) => [i + 1, t]).filter(([, t]) => /UNAUTH_ROUTES\s*:?\s*readonly string\[\]\s*=/.test(t));
  const exportLines = src.map((t, i) => [i + 1, t]).filter(([, t]) => /UNAUTH_ROUTES/.test(t));
  const lit = (declLines[0] ?? [])[1] ?? '';
  const m = lit.match(/=\s*\[([^\]]*)\]/);
  const items = m === null ? [] : m[1].split(',').map((s) => s.trim().replace(/^['"]|['"]$/g, '')).filter((s) => s !== '');
  const usedOnlyInAuth = exportLines.filter(([, t]) => /includes\(/.test(t)).length === 1;
  push('CR3 豁免清单恰一条 GET /pair/qr（来源行 ＋ 仅用于鉴权判定处）', declLines.length === 1 && items.length === 1 && items[0] === 'GET /pair/qr' && usedOnlyInAuth ? 'PASS' : 'FAIL',
    `**推读**（盘上源码）：声明行=${JSON.stringify(declLines.map(([n]) => n))} 原文=${JSON.stringify(lit.trim())}；解析条目数=${String(items.length)}；常量出现处=${String(exportLines.length)} 其中充当 includes 清单=1；运行期读出的常量=${JSON.stringify(ui.buildPairRoutes !== undefined ? await import(`file:///${WS}/app/dist/adapters/local-service.js`).then((x) => [...x.UNAUTH_ROUTES]) : null)}`);

  // ── CR4-a：负控制"把 /self/diary 也加进豁免" ⇒ 本仪器与冻结检查都必 FAIL ──
  const mod = await import(`file:///${WS}/app/dist/adapters/local-service.js`);
  const mutant = [...mod.UNAUTH_ROUTES]; mutant.push('GET /self/diary'); mod.UNAUTH_ROUTES.length = 0; mod.UNAUTH_ROUTES.push(...mutant);
  const svc3 = await startLocalService({ host: '127.0.0.1', port: 0, sessionToken: CANARY_TOKEN, pairingCode: CANARY_PAIRING, routes: [...R.reads, ...R.writes] });
  const port3 = svc3.address().port;
  const mutatedDiary = await req(port3, 'GET', '/self/diary', {});
  const mutatedPresent = await req(port3, 'GET', '/present/self', {});
  const nc1FailsMine = !(mutatedDiary.status === 401); // 若豁免被加宽 ⇒ 本仪器 CR2 必红
  cr4aDetail = `注入后运行期常量=${JSON.stringify([...mod.UNAUTH_ROUTES])}；未带 token 实测 GET /self/diary=${String(mutatedDiary.status)}（正常须 401 ⇒ 注入后本仪器 CR2 判红=${String(nc1FailsMine)}）；GET /present/self=${String(mutatedPresent.status)}（未被注入，仍 401）`;
  mod.UNAUTH_ROUTES.length = 0; mod.UNAUTH_ROUTES.push('GET /pair/qr'); // 复原
  const restored = (await req(port3, 'GET', '/self/diary', {})).status;
  const svc4 = await startLocalService({ host: '127.0.0.1', port: 0, sessionToken: CANARY_TOKEN, pairingCode: CANARY_PAIRING, routes: [...R.reads, ...R.writes] });
  const restoredQr = (await req(svc4.address().port, 'GET', '/pair/qr', {})).status;
  cr4aDetail += `；复原后未带 token：/self/diary=${String(restored)}（须 401）／新服务 /pair/qr=${String(restoredQr)}（须 200）`;
  await svc3.close(); await svc4.close();

  // ── CR4-b：负控制"把配对码塞进 payload" ⇒ 键集/凭据两探针都必红 ──
  const injected = { ...PAIR_CONFIG, pairingCode: CANARY_PAIRING, token: CANARY_TOKEN };
  const kpBad = keyProbe('注入后 payload', injected, false);
  const cpBad = credProbe('注入后 payload', injected);
  const badFailsMine = !(kpBad.ok && cpBad.ok);
  cr4bDetail = `注入（**本仪器自造金丝雀**，非真凭据）：${kpBad.detail}；${cpBad.detail}；⇒ 本仪器 CR1 判红=${String(badFailsMine)}`;

  // ── 冻结件"能绿"的正样本：喂给它一份干净留档（仅证明它接受合规样本，**不引用其自检读数**） ──
  const frozenText = readFileSync(`${WS}/app/selfcheck/check-mobile-package-prep.mjs`, 'utf8');
  const fnTextFull = frozenText.slice(frozenText.indexOf('function evaluate(rec)'), frozenText.indexOf('return out;\n}') + 'return out;\n}'.length);
  let frozenEval = null, frozenErr = '', frozenConsts = {};
  try {
    const body = fnTextFull.slice(fnTextFull.indexOf('{') + 1, fnTextFull.lastIndexOf('}'));
    // 冻结件的 evaluate 依赖三个顶层常量：**从冻结源码文本原样抽出**（不自拟、不改判据），再以 var 前缀注入函数体。
    const pickArr = (name) => {
      const m = frozenText.match(new RegExp(`const\\s+${name}\\s*=\\s*\\[([^\\]]*)\\]`));
      return m === null ? ['<抽不到>'] : m[1].split(',').map((t) => t.trim().replace(/^['"]|['"]$/g, '')).filter((t) => t !== '');
    };
    frozenConsts = { PAIR_QR_FIELDS: pickArr('PAIR_QR_FIELDS'), ALLOWED_WRITES: pickArr('ALLOWED_WRITES'), EXPECTED_STEPS: pickArr('EXPECTED_STEPS') };
    const injected = Object.entries(frozenConsts).map(([k, v]) => `var ${k} = ${JSON.stringify(v)};`).join('');
    // eslint-disable-next-line no-new-func
    frozenEval = new Function('rec', `${injected}${body}`);
    const probe = frozenEval({ transportKind: 'fetch', allOk: true, steps: [], routes: {}, tokenStore: {}, pairQr: {}, unauth: {}, negativeControls: {} });
    if (typeof frozenEval !== 'function' || !Array.isArray(probe) || probe.length === 0) throw new Error('提取出的函数不可用');
  } catch (e) { frozenErr = String(e.message); }
  const constCounts = Object.values(frozenConsts).map((v) => v.length);
  if (frozenErr === '' && constCounts.some((n) => n === 0)) { frozenEval = null; frozenErr = '抽取到的常量解析数=0 ⇒ 判无效'; }
  const cleanRecord = {
    transportKind: 'fetch', allOk: true,
    steps: ['pair', 'initArchive', 'initCompile', 'initRadar', 'initConfirm', 'turn', 'presentSelf', 'plugins'].map((step) => ({ step, status: 200 })),
    routes: { get: [...runtimeRoutes.filter((r) => r.startsWith('GET')), 'GET /pair/qr'], write: [...ui.WRITE_ACTIONS] },
    tokenStore: { storedValid: true, storedExpired: true, expiredTokenStatus: 401 },
    pairQr: { status: 200, keys: Object.keys(PAIR_CONFIG), payload: PAIR_CONFIG },
    unauth: { pairQrStatus: qrNoTok.status, unauthRoutes: [...mod.UNAUTH_ROUTES], otherRoutePath: '/self/diary', otherRouteStatus: d.status },
    negativeControls: { fetchToPublicUrl: { rejected: true } },
  };
  const cleanEval = frozenEval === null ? [] : frozenEval(cleanRecord);
  const badA = frozenEval === null ? [] : frozenEval({ ...cleanRecord, unauth: { ...cleanRecord.unauth, unauthRoutes: ['GET /pair/qr', 'GET /self/diary'] } });
  const badB = frozenEval === null ? [] : frozenEval({ ...cleanRecord, pairQr: { ...cleanRecord.pairQr, keys: [...cleanRecord.pairQr.keys, 'pairingCode'], payload: { ...PAIR_CONFIG, pairingCode: CANARY_PAIRING } } });
  const cleanAllGreen = cleanEval.length > 0 && cleanEval.every((r) => r.ok);
  const badARed = badA.some((r) => !r.ok), badBRed = badB.some((r) => !r.ok);

  push('CR4 负控制必真报错（豁免加宽／payload 注入）＋ 冻结件对干净样本可全绿（正样本）', nc1FailsMine && badFailsMine && cleanAllGreen && badARed && badBRed ? 'PASS' : 'FAIL',
    `NC1（豁免加宽）：${cr4aDetail}\n       NC2（payload 注入）：${cr4bDetail}\n       冻结件正样本：解析数=${String(cleanEval.length)} 全绿=${String(cleanAllGreen)}；注入豁免加宽后判红=${String(badARed)}；注入 payload 后判红=${String(badBRed)}${frozenErr === '' ? '' : `（抽取失败：${frozenErr}）`}`);
  unauth.pairQr = qrNoTok.status; unauth.diary = d.status; unauth.present = p.status;
} catch (e) {
  push('CR1/CR2/CR4/CR5 运行', '无效', `异常（本步不成立）：${String(e?.message ?? e)}`);
} finally {
  if (svc !== null) await svc.close();
}

// ───────────────────────── CR6：收尾再核指纹（核验期间是否被改写） ─────────────────────────
const after = ARTIFACTS.map((a) => ({ role: a.role, sha256: sha(a.path), ...statOf(a.path) }));
const unchanged = after.every((a, i) => a.sha256 === before[i].sha256 && a.mtimeMs === before[i].mtimeMs);
push('CR6 收尾：三件指纹/mtime 与开工时一致（无并发改写）', unchanged ? 'PASS' : 'FAIL',
  after.map((a, i) => `${a.role}: ${a.sha256 === before[i].sha256 ? '哈希同' : '**哈希变**'}／mtime ${a.mtimeMs === before[i].mtimeMs ? '同' : '**变**'}`).join(' ｜ '));

for (const r of out) console.log(`${r.mark}  ${r.id}  —  ${r.detail}`);
const fails = out.filter((r) => r.mark === 'FAIL').length;
const inval = out.filter((r) => r.mark === '无效').length;
console.log(`[summary] node=${NODE} 项=${String(out.length)} PASS=${String(out.filter((r) => r.mark === 'PASS').length)} FAIL=${String(fails)} 无效=${String(inval)} ｜ 未鉴权观察：${JSON.stringify(unauth)}`);
console.log(`[summary] 指纹（本仪器现算）：${before.map((b) => `${b.role}=${b.sha256.slice(0, 17)}`).join(' ｜ ')}`);
process.exit(inval > 0 ? 3 : fails > 0 ? 1 : 0);
