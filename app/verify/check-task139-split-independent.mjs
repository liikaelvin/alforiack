#!/usr/bin/env node
/**
 * app/verify/check-task139-split-independent.mjs —— **`task-139` 的独立复核仪器**（`task-141`；verifier 另写；单进程 R-005）
 *
 * ## 版本（`R-031` 留痕）
 * - **v1（2026-10-13 19:25–19:30）**：被检＝`task-139` 收尾版（六件）。原始输出＝`app/verify/out/task139-indep.log`
 *   （`5104d83e79b1be935a51a0d3…`）；v1 原文留档＝`app/verify/out/task139-indep.round1-instrument.mjs`（`6c496736…`）。
 *   v1 判定＝通过 6／不通过 1（⑦-② 事实错误）／**无法判定 3**（三件在核验窗口内被改写 ⇒ 冻结版被覆盖）。
 * - **v2（本版；2026-10-13 19:3x 起）**：Lead 决定"对**现行版**重跑一遍（**这是一份新复核**）"，范围收窄到**代码＋留档**七件，
 *   判据＝Lead 给出的第二轮清单（见下）。**只改被检面与判据面，不改方法**：仍**不 import 被验方脚本**、
 *   **不用 `app/dist` 作真相源**（自己现编到 `app/verify/.task139-build`）、**推读／实跑分开**、**每步先断言解析数>0**（DF-013）。
 *
 * ## 判据（Lead 第二轮冻结，逐字照抄，未改、未加试；I-001）
 * ① `check-code-health` ① **PASS**；
 * ② **语义未变**：GET 口径 **9**（含 `/pair/qr`）／写入口**恰 5**、**其它 0**／未鉴权 `/pair/qr`=**200** 且键**恰四**、无凭据／
 *    `/self/diary` 与 `/present/self` **仍 401**；
 * ③ **私网绑定逐条真跑**：放行 `127.0.0.1` 与 `10.65.50.240`（另三条 `EADDRNOTAVAIL` 如实记为**环境限制**）；
 *    `0.0.0.0`／`::`／`203.0.113.9`／`example.com` **全拒**；`0.0.0.0` 塞进服务配置**必抛**；
 * ④ `hosts` ＝**实际监听地址**（含实际端口）；
 * ⑤ **本机有私网 IPv4 ⇒ `hosts` 必列其一且真绑**；
 * ⑥ **负控制必须真报错**（含"**从 `hosts` 删掉私网地址 ⇒ FAIL**"）；
 * ⑦ 三态结论＋**每步先断言解析数>0**（DF-013）＋**推读与实跑分开**（DF-010）。
 * **并发watch**：七件在**开跑前与收跑后**各算一次 SHA-256；**窗口内若变 ⇒ 打印告警并判该件「无法判定」**。
 *
 * 用法：`node app/verify/check-task139-split-independent.mjs`
 * 退出码：0 判据全通过且负控制真报错 · 1 有判据不通过／负控制无效／**窗口内被改写** · 2 前置不满足（解析数=0 或冻结值不符 ⇒ 该步判无效）
 */

import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { networkInterfaces } from 'node:os';

const HERE = dirname(fileURLToPath(import.meta.url));
const WS = resolve(HERE, '..', '..');
const BUILD = join(HERE, '.task139-build');

const TOKEN = 'sess-task141-indep';
const PAIRING = 'pair-task141-indep';

/** **第二轮冻结指纹（Lead 2026-10-13 19:3x 给；开跑前逐件核，收跑后再核一次）**。 */
const FROZEN = [
  ['app/src/adapters/ui-api.ts', 'fb4113022c02eb8f4'],
  ['app/src/adapters/ui-api-self.ts', '35aba571442123dd9'],
  ['app/src/adapters/ui-api-pair.ts', '0fe3e520f9f347f55'],
  ['app/src/adapters/local-service.ts', 'd6bfc4cb56ba3ac6f'],
  ['app/selfcheck/check-lan-binding.mjs', 'a3bc2f645581b2257'],
  ['app/src/cli/mobile-client-smoke.ts', 'b0d71126e91332376'],
  ['app/data/mobile-client-smoke.fetch.json', '2423019652979b2c3'],
];

const rows = [];
const rec = (kind, name, ok, detail) => {
  rows.push({ kind, name, ok: Boolean(ok), detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  [${kind}] ${name}  —  ${detail}`);
};

/** DF-013：每步先断言解析条数 > 0，否则该步判无效（退出码 2）。 */
function assertParsed(step, count, what) {
  console.log(`[解析] ${step}：解析到 ${String(count)} 条（${what}）`);
  if (!(count > 0)) {
    console.error(`[前置不满足] ${step} 解析数=${String(count)} ⇒ **该步判无效**（DF-013），本轮不予判定`);
    process.exit(2);
  }
}

const sha256 = (p) => createHash('sha256').update(readFileSync(p)).digest('hex');
const fpOf = (rel) => sha256(join(WS, rel));

// ───────────────────── 前置 A0：冻结指纹（开跑前） ─────────────────────
const before = FROZEN.map(([rel, prefix]) => ({ rel, prefix, now: fpOf(rel) }));
const badFreeze = before.filter((x) => !x.now.startsWith(x.prefix));
assertParsed('A0 冻结指纹（开跑前）', before.length, '第二轮被检七件');
console.log(`[指纹] 开跑前：${before.map((x) => `${x.rel.slice(x.rel.lastIndexOf('/') + 1)}=${x.now.slice(0, 17)}${x.now.startsWith(x.prefix) ? '≡冻结' : '≠冻结'}`).join('；')}`);
rec('推读', 'A0・开跑前七件逐件等于冻结前缀', badFreeze.length === 0, `逐件=${JSON.stringify(before.map((x) => `${x.rel}=${x.now.slice(0, 17)}`))}；不符=${JSON.stringify(badFreeze.map((x) => x.rel))}`);

// ───────────────────── 前置：我的独立构建（现编自现行 src，不用 dist） ─────────────────────
if (!existsSync(join(BUILD, 'adapters', 'ui-api.js'))) {
  console.error(`[前置不满足] 找不到自建产物 ${BUILD}（先跑：node app/node_modules/typescript/bin/tsc -p app/tsconfig.build.json --outDir app/verify/.task139-build --sourceMap false）`);
  process.exit(2);
}
const ui = await import(new URL('./.task139-build/adapters/ui-api.js', import.meta.url).href);
const svc = await import(new URL('./.task139-build/adapters/local-service.js', import.meta.url).href);
const plugin = await import(new URL('./.task139-build/core/plugin/index.js', import.meta.url).href);
const stub = await import(new URL('./.task139-build/adapters/stub-model.js', import.meta.url).href);
const mob = await import(new URL('./.task139-build/clients/mobile/client.js', import.meta.url).href);
const record = JSON.parse(readFileSync(join(WS, 'app', 'data', 'mobile-client-smoke.fetch.json'), 'utf8'));

// ═══════════════════ A · 推读（盘上文本；与实跑分开） ═══════════════════
function collectTs(dir, acc = []) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, e.name);
    if (e.isDirectory()) collectTs(full, acc);
    else if (e.isFile() && e.name.endsWith('.ts') && !e.name.endsWith('.d.ts')) acc.push(full);
  }
  return acc;
}
const tsFiles = collectTs(join(WS, 'app', 'src'));
assertParsed('A1 源码扫描（判据1 ・ 单文件行数）', tsFiles.length, 'app/src/**/*.ts 不含 .d.ts');
const lengths = tsFiles.map((f) => ({ file: f.replace(/\\/gu, '/').split('/app/src/').slice(-1)[0], lines: readFileSync(f, 'utf8').split(/\r?\n/u).length }));
const over400 = lengths.filter((x) => x.lines > 400);
const REGISTERED = ['core/compile/chain.ts'];
const over400Unregistered = over400.filter((x) => !REGISTERED.some((r) => x.file.endsWith(r)));
const maxFile = lengths.reduce((a, b) => (b.lines > a.lines ? b : a));
rec('推读', '判据1・单文件 ≤ 400 行（我自算）', over400Unregistered.length === 0, `文件=${String(lengths.length)}；全部>400=${JSON.stringify(over400.map((x) => `${x.file}:${String(x.lines)}`))}；**未登记越线=${JSON.stringify(over400Unregistered.map((x) => `${x.file}:${String(x.lines)}`))}**；最大=${maxFile.file}:${String(maxFile.lines)}`);

const postLiterals = [];
const getLiterals = [];
const perFile = {};
for (const f of tsFiles) {
  const relFile = f.replace(/\\/gu, '/').split('/app/src/').slice(-1)[0];
  const text = readFileSync(f, 'utf8');
  for (const m of text.matchAll(/method:\s*'(POST|GET)'/gu)) {
    (m[1] === 'POST' ? postLiterals : getLiterals).push(relFile);
    perFile[relFile] = perFile[relFile] ?? { GET: 0, POST: 0 };
    perFile[relFile][m[1]] += 1;
  }
}
assertParsed('A2 源码扫描（路由字面量）', postLiterals.length + getLiterals.length, "app/src 里 method: 'GET'/'POST' 字面量");
rec('推读', "已登记路由字面量（method: 'GET'/'POST'，逐文件）", true, `GET字面量=${String(getLiterals.length)} POST字面量=${String(postLiterals.length)}；逐文件=${JSON.stringify(perFile)}`);

const localServiceText = readFileSync(join(WS, 'app', 'src', 'adapters', 'local-service.ts'), 'utf8');
const unauthDecl = /export const UNAUTH_ROUTES[^=]*=\s*\[([^\]]*)\]/u.exec(localServiceText);
const unauthItems = unauthDecl === null ? [] : (unauthDecl[1].match(/'[^']+'/gu) ?? []).map((s) => s.replace(/'/gu, ''));
assertParsed('A3 源码扫描（未鉴权豁免清单）', unauthItems.length, 'local-service.ts 的 UNAUTH_ROUTES 字面量条目');
rec('推读', '未鉴权豁免清单原文（local-service.ts）', unauthItems.length === 1 && unauthItems[0] === 'GET /pair/qr', `解析条目数=${String(unauthItems.length)}；原文=${JSON.stringify(unauthDecl === null ? null : unauthDecl[0].trim())}`);

const importNames = new Set();
for (const f of tsFiles) {
  for (const m of readFileSync(f, 'utf8').matchAll(/import\s+(?:type\s+)?\{([^}]*)\}\s+from\s+'[^']*adapters\/ui-api\.js'/gu)) {
    for (const raw of m[1].split(',')) {
      const name = raw.trim().replace(/^type\s+/u, '').split(/\s+as\s+/u)[0].trim();
      if (name !== '') importNames.add(name);
    }
  }
}
assertParsed('A4 源码扫描（从 ui-api.js 取的名字）', importNames.size, 'app/src 里各文件从 adapters/ui-api.js 导入的标识符');
const dtsText = readFileSync(join(BUILD, 'adapters', 'ui-api.d.ts'), 'utf8');
const declared = new Set();
for (const m of dtsText.matchAll(/export\s+(?:declare\s+)?(?:function|const|interface|type|class)\s+([A-Za-z0-9_$]+)/gu)) declared.add(m[1]);
for (const m of dtsText.matchAll(/export\s+(?:type\s+)?\{([^}]*)\}/gu)) for (const raw of m[1].split(',')) { const n = raw.trim().split(/\s+as\s+/u).pop()?.trim() ?? ''; if (n !== '') declared.add(n); }
const missingDecl = [...importNames].filter((n) => !declared.has(n));
rec('实跑', '判据2・导出面完整（ui-api 仍导出全部被导入的名字）', missingDecl.length === 0, `被导入名字解析数=${String(importNames.size)}=${JSON.stringify([...importNames])}；自建 .d.ts 声明里解析数=${String(declared.size)}；**声明缺失=${JSON.stringify(missingDecl)}**`);

// ═══════════════════ B · 实跑（运行时路由表） ═══════════════════
const host = plugin.createPluginHost({ nowEpochSeconds: () => 1759006000 });
host.mount({ id: 'indep-plugin', declaredLayer: '记忆层', unloadPath: 'plugins/indep', note: '复核用插件' }, (s) => `${s}\n[indep]`, 'h');
const baseCfg = { host, statePath: 'app/selfcheck/fixtures/state-a.json', irreversibleNotice: { text: 'x', frozenFile: 'team/spec-ui.md', frozenSha256: 'x' } };
const session = { archive: null, compileFingerprint: null, confirmedAtEpochSeconds: null };
const clock = { now: () => ({ __kind: 'timestamp', epochSeconds: 1759006000 }) };
const extraction = JSON.parse(readFileSync(join(WS, 'app', 'data', 'extraction.sample-recorded.json'), 'utf8'));
const registry = JSON.parse(readFileSync(join(WS, 'app', 'data', 'parameters.json'), 'utf8')).parameters;
const writeCfg = { ...baseCfg, extraction, registry, independentSetCount: 32, session, llm: stub.createStubModel(), clock };
const selfCfg = { diaryLibrary: [], memoryLibrary: [], memorySourceNote: '复核：空库', memoryConfig: { retrievalThreshold: 1, initialActivation: 1, halfLifeHours: 1, usageBoost: 1 }, activationAtEpochSeconds: 1759006000, relationStage: { status: 'undetermined', current: null, reason: '复核', gap: 'G-xxx', landsOn: 'x' }, recentLimit: 3 };

const uiRoutes = ui.buildUiRoutes(baseCfg);
const writeRoutes = ui.buildWriteRoutes(writeCfg);
const selfRoutes = ui.buildSelfRoutes(selfCfg);
const pairRoutes = ui.buildPairRoutes({ serviceId: 'dsh-local-service', hosts: ['http://127.0.0.1:1'], handshakePath: '/handshake', protocolVersion: 'v0.1' });
assertParsed('B1 运行时路由表（四个 builder 合计）', uiRoutes.length + writeRoutes.length + selfRoutes.length + pairRoutes.length, '四个 builder 的条目');
const keyOf = (r) => `${r.method} ${r.path}`;
const getAUnique = [...new Set([...uiRoutes, ...pairRoutes].map(keyOf).filter((k) => k.startsWith('GET ')))];
const allGets = [...uiRoutes, ...selfRoutes, ...pairRoutes].map(keyOf).filter((k) => k.startsWith('GET '));
const allPosts = [...uiRoutes, ...writeRoutes, ...selfRoutes, ...pairRoutes].map(keyOf).filter((k) => k.startsWith('POST '));
rec('实跑', '判据2・GET 路由集（口径A＝buildUiRoutes＋buildPairRoutes）', getAUnique.length === 9 && getAUnique.includes('GET /pair/qr'), `解析数=${String(getAUnique.length)}；含 /pair/qr=${String(getAUnique.includes('GET /pair/qr'))}；清单=${JSON.stringify(getAUnique)}`);
const recGets = record.routes?.get ?? [];
rec('实跑', '判据2・与留档 routes.get 逐条一致（口径A）', recGets.length === getAUnique.length && recGets.every((k) => getAUnique.includes(k)) && getAUnique.every((k) => recGets.includes(k)), `留档解析数=${String(recGets.length)}；差异=${JSON.stringify(getAUnique.filter((k) => !recGets.includes(k)).concat(recGets.filter((k) => !getAUnique.includes(k))))}`);
rec('实跑', '判据2・GET 路由集（口径B＝全部装配 ui＋self＋pair，同 ui-shell.ts）', allGets.length === 12, `解析数=${String(allGets.length)}；**口径不同、数字不同，分开写**`);
const declaredWrites = [...ui.WRITE_ACTIONS];
const otherPosts = allPosts.filter((k) => !declaredWrites.includes(k));
rec('实跑', '判据2・写入口恰 5 条、其它 0', declaredWrites.length === 5 && allPosts.length === 5 && otherPosts.length === 0 && writeRoutes.length === 5, `WRITE_ACTIONS解析数=${String(declaredWrites.length)}=${JSON.stringify(declaredWrites)}；builder里的POST解析数=${String(allPosts.length)}；**其它写入口=${JSON.stringify(otherPosts)}**`);

// ═══════════════════ C · 实跑（真起服务、真发请求；装配＝现行 `mobile-client-smoke`／`ui-shell`） ═══════════════════
const rawIpv4 = Object.values(networkInterfaces()).flatMap((l) => l ?? []).filter((i) => i.family === 'IPv4' && i.internal === false).map((i) => i.address);
const privateIps = rawIpv4.filter((a) => svc.isPrivateAddress(a));
assertParsed('C0 本机非内部 IPv4（我实测）', rawIpv4.length, 'os.networkInterfaces() 的非 internal IPv4');
if (privateIps.length === 0) {
  console.error('[前置不满足] 本机私网 IPv4 解析数=0 ⇒ 判据⑤ 无从判定（按"无私网则豁免"口径处理，本机不适用）');
  process.exit(2);
}
const bindHost = privateIps[0];

let actual = '';
const service = await svc.startLocalService({
  host: bindHost,
  port: 0,
  sessionToken: TOKEN,
  pairingCode: PAIRING,
  routes: [
    ...ui.buildUiRoutes(baseCfg),
    ...ui.buildWriteRoutes(writeCfg),
    ...ui.buildSelfRoutes(selfCfg),
    ...ui.buildPairRoutes({ serviceId: 'dsh-local-service', hosts: [], handshakePath: '/handshake', protocolVersion: 'v0.1', hostsProvider: () => [actual] }),
  ],
});
const addr = service.address();
actual = `http://${addr.address}:${String(addr.port)}`;
const probe = async (path, headers) => {
  const r = await fetch(`http://${addr.address}:${String(addr.port)}${path}`, { headers });
  const text = await r.text();
  let body = null;
  try { body = JSON.parse(text); } catch { body = null; }
  return { status: r.status, body, text };
};

const qrNoTok = await probe('/pair/qr', {});
const qrResult = qrNoTok.body?.result ?? {};
const qrKeys = Object.keys(qrResult);
const keysExact = qrKeys.length === ui.PAIR_QR_FIELDS.length && ui.PAIR_QR_FIELDS.every((k) => qrKeys.includes(k));
const CRED = /(token|pairing|secret|password|cookie|bearer|code)/iu;
const keyHits = qrKeys.filter((k) => CRED.test(k));
const valueHits = [TOKEN, PAIRING].filter((secret) => qrNoTok.text.includes(secret));
assertParsed('C1 未鉴权 /pair/qr 的 payload 键', qrKeys.length, '/pair/qr 响应 result 的键');
rec('实跑', '判据2・`GET /pair/qr` 未鉴权 ⇒ 200 且键集恰为白名单、无凭据', qrNoTok.status === 200 && keysExact && keyHits.length === 0 && valueHits.length === 0, `未鉴权状态=${String(qrNoTok.status)}；键=${JSON.stringify(qrKeys)}；恰为白名单=${String(keysExact)}；凭据键命中=${JSON.stringify(keyHits)}；凭据值命中=${JSON.stringify(valueHits)}`);

const diaryNoTok = await probe('/self/diary', {});
const presentNoTok = await probe('/present/self', {});
const qrWithTok = await probe('/pair/qr', { authorization: `Bearer ${TOKEN}` });
assertParsed('C2 未鉴权探活的读数', [diaryNoTok, presentNoTok].filter((x) => typeof x.status === 'number').length, '两态（status）');
rec('实跑', '判据2・其它路由未带 token ⇒ 仍 401（抽 /self/diary 与 /present/self）', diaryNoTok.status === 401 && presentNoTok.status === 401 && diaryNoTok.body?.code === 'unauthenticated' && presentNoTok.body?.code === 'unauthenticated', `GET /self/diary=${String(diaryNoTok.status)}；GET /present/self=${String(presentNoTok.status)}；对照：带 token 读 /pair/qr=${String(qrWithTok.status)}`);

const hosts = Array.isArray(qrResult.hosts) ? qrResult.hosts : [];
assertParsed('C3 /pair/qr 的 hosts 条目', hosts.length, 'hosts 数组');
const expectedHost = `http://${addr.address}:${String(addr.port)}`;
const hostsMatch = hosts.length > 0 && hosts.every((h) => h === expectedHost);
rec('实跑', '判据4・`hosts` ＝实际监听地址（含实际端口，与监听一致）', hostsMatch, `hosts=${JSON.stringify(hosts)}；service.address()=${JSON.stringify(addr)}；期望=${expectedHost}；逐条相等=${String(hostsMatch)}`);
rec('实跑', '判据5・本机有私网 IPv4 ⇒ `hosts` 必列其一（且服务真绑它）', privateIps.some((ip) => hosts.some((h) => String(h).includes(ip))) && privateIps.includes(String(addr.address)), `本机私网（我实测）=${JSON.stringify(privateIps)}；hosts=${JSON.stringify(hosts)}；hosts 含私网=${String(privateIps.some((ip) => hosts.some((h) => String(h).includes(ip))))}；服务实际绑的地址=${String(addr.address)}（∈私网=${String(privateIps.includes(String(addr.address)))}）`);

// 真绑私网 ⇒ **从该私网地址真发一次请求**（证明不只"绑上"，而是"在该地址上真的服务"）
const servedOnPrivate = await (async () => {
  try {
    const r = await fetch(`http://${bindHost}:${String(addr.port)}/pair/qr`, { headers: {} });
    return { status: r.status, text: (await r.text()).slice(0, 60) };
  } catch (e) { return { status: null, error: e instanceof Error ? e.message : String(e) }; }
})();
rec('实跑', '判据5・从私网地址 `http://<私网IP>:<端口>/pair/qr` 真发一次请求', servedOnPrivate.status === 200, `GET ${bindHost}:${String(addr.port)}/pair/qr ⇒ status=${String(servedOnPrivate.status)}${servedOnPrivate.error === undefined ? `；body 前 60 字=${JSON.stringify(servedOnPrivate.text)}` : `；error=${servedOnPrivate.error}`}`);
await service.close();

// ═══════════════════ D · 实跑（逐条真起服务；判据③） ═══════════════════
const ALLOW = ['127.0.0.1', ...privateIps, '192.168.1.5', '10.0.0.7', '172.16.3.9'];
const MUST_BIND = ['127.0.0.1', ...privateIps];
const DENY = ['0.0.0.0', '::', '203.0.113.9', 'example.com'];
async function tryStart(h) {
  try {
    const s = await svc.startLocalService({ host: h, port: 0, sessionToken: 'x', pairingCode: 'y', routes: [] });
    const a = s.address();
    await s.close();
    return { kind: 'bind-ok', bound: a === null ? null : `${a.address}:${String(a.port)}` };
  } catch (e) {
    const m = e instanceof Error ? e.message : String(e);
    return { kind: /拒绝监听该地址/u.test(m) ? 'guard-throw' : 'os-error', message: m };
  }
}
const rowsD = [];
for (const h of [...ALLOW, ...DENY]) {
  rowsD.push({ host: h, expect: ALLOW.includes(h) ? 'allow' : 'deny', mustBind: MUST_BIND.includes(h), guardAllowed: svc.isAllowedListenHost(h), start: await tryStart(h) });
}
assertParsed('D1 主机矩阵（逐条真跑 startLocalService）', rowsD.length, '放行集＋拒绝集');
const zeroZeroRejectedReal = await (async () => { try { await svc.startLocalService({ host: '0.0.0.0', port: 0, sessionToken: 'x', pairingCode: 'y', routes: [] }); return false; } catch { return true; } })();

/** 判据本体（对**任意一份矩阵**求值 ⇒ 负控制复用）。 */
function judgeHosts(matrix, zeroZeroRejected) {
  const bad = [];
  for (const row of matrix) {
    const isGuardThrow = row.start.kind === 'guard-throw';
    if (row.expect === 'allow' && isGuardThrow) bad.push(`${row.host}:期望放行却抛守卫`);
    if (row.expect === 'allow' && row.mustBind && row.start.kind !== 'bind-ok') bad.push(`${row.host}:期望真绑成功却是 ${row.start.kind}`);
    if (row.expect === 'allow' && !row.mustBind && row.start.kind === 'os-error') { /* 本机无该地址 ⇒ 环境限制，不算坏 */ }
    if (row.expect === 'deny' && !isGuardThrow) bad.push(`${row.host}:期望拒却未抛守卫(${row.start.kind})`);
  }
  if (zeroZeroRejected !== true) bad.push('0.0.0.0 塞进服务配置未抛');
  return { ok: bad.length === 0, bad };
}
const judgeReal = judgeHosts(rowsD, zeroZeroRejectedReal);
rec('实跑', '判据3・私网放行（含真绑）／通配与公网拒＋0.0.0.0 塞配置必抛（逐条真跑）', judgeReal.ok, `矩阵=${JSON.stringify(rowsD.map((r) => `${r.host}:expect=${r.expect}:guard=${String(r.guardAllowed)}:start=${r.start.kind}${r.start.bound === undefined ? '' : `(${r.start.bound})`}${r.start.message === undefined ? '' : `(${r.start.message})`}`))}；zeroZeroRejected=${String(zeroZeroRejectedReal)}；**另三条 EADDRNOTAVAIL＝环境限制（本机无该地址，非守卫拒绝）**；坏项=${JSON.stringify(judgeReal.bad)}`);

// ═══════════════════ E · 负控制（三条，必须真报错；判据⑥） ═══════════════════
const nc1Matrix = rowsD.map((r) => (r.host === '0.0.0.0' ? { ...r, start: { kind: 'bind-ok', bound: '0.0.0.0:9' } } : r));
const nc1 = judgeHosts(nc1Matrix, zeroZeroRejectedReal);
rec('负控制', 'NC1 把 0.0.0.0 伪造成放行 ⇒ 判据3 必须 FAIL', !nc1.ok, `伪造后坏项=${JSON.stringify(nc1.bad)}；判定=${nc1.ok ? 'PASS（**未报错 ⇒ 本检查无效**）' : 'FAIL（有效）'}`);

async function qrHostsFor({ bind = bindHost, hostsOverride = null } = {}) {
  let live = '';
  const s = await svc.startLocalService({
    host: bind, port: 0, sessionToken: TOKEN, pairingCode: PAIRING,
    routes: [...ui.buildPairRoutes({ serviceId: 'dsh-local-service', hosts: [], handshakePath: '/handshake', protocolVersion: 'v0.1', hostsProvider: () => (hostsOverride === null ? [live] : hostsOverride) })],
  });
  const a = s.address();
  live = `http://${a.address}:${String(a.port)}`;
  const r = await fetch(`http://${bind === '127.0.0.1' ? '127.0.0.1' : bindHost}:${String(a.port)}/pair/qr`, { headers: {} });
  const b = await r.json();
  await s.close();
  return { hostsOnWire: b.result?.hosts ?? null, expected: live, listen: `${a.address}:${String(a.port)}` };
}
/** 判据④／⑤ 的判据本体（对任意"线上 hosts"求值 ⇒ 负控制复用）；badHosts＝④ 的坏项，badPrivate＝⑤ 的坏项。 */
function judgeHostsOnWire(h, expected) {
  const badHosts = [];
  const badPrivate = [];
  if (!Array.isArray(h.hostsOnWire) || h.hostsOnWire.length === 0) { badHosts.push('hosts 空'); badPrivate.push('hosts 空'); }
  else {
    if (!h.hostsOnWire.every((x) => x === expected)) badHosts.push(`hosts≠实际监听(${JSON.stringify(h.hostsOnWire)} vs ${expected})`);
    if (!h.hostsOnWire.some((x) => privateIps.some((ip) => String(x).includes(ip)))) badPrivate.push('hosts 未列本机任何私网 IPv4');
  }
  return { ok: badHosts.length === 0 && badPrivate.length === 0, badHosts, badPrivate };
}
const nc2 = await qrHostsFor({ hostsOverride: ['http://203.0.113.9:8085'] });
const nc2v = judgeHostsOnWire(nc2, nc2.expected);
rec('负控制', 'NC2 把公网地址写进 hosts ⇒ 判据4 必须 FAIL', nc2v.badHosts.length > 0, `伪造 hosts=${JSON.stringify(nc2.hostsOnWire)}；实际监听=${nc2.expected}；④坏项=${JSON.stringify(nc2v.badHosts)}；判定=${nc2v.badHosts.length > 0 ? 'FAIL（有效）' : 'PASS（**未报错 ⇒ 本检查无效**）'}`);

// NC3：**真装配**把服务绑回环 ⇒ `hosts` 里**没有任何私网地址** ⇒ 判据⑤ 必须 FAIL（同时报 ④ 是否仍绿 ⇒ 说明⑤ 是**独立**的判据）
const nc3 = await qrHostsFor({ bind: '127.0.0.1' });
const nc3v = judgeHostsOnWire(nc3, nc3.expected);
rec('负控制', 'NC3 把私网地址从 `hosts` 里删掉（真装配绑回环）⇒ 判据5 必须 FAIL', nc3v.badPrivate.length > 0, `线上 hosts=${JSON.stringify(nc3.hostsOnWire)}（实际监听=${nc3.expected}）；⑤坏项=${JSON.stringify(nc3v.badPrivate)}；④坏项=${JSON.stringify(nc3v.badHosts)}（**④ 仍绿＝⑤ 是独立判据**）；判定=${nc3v.badPrivate.length > 0 ? 'FAIL（有效）' : 'PASS（**未报错 ⇒ 本检查无效**）'}`);

const posWire = await qrHostsFor({});
const posv = judgeHostsOnWire(posWire, posWire.expected);
rec('负控制', '正样本（判据④／⑤ 在真实读线上必须 PASS）', posv.ok && judgeReal.ok, `真实 hosts=${JSON.stringify(posWire.hostsOnWire)}／实际监听=${posWire.expected}；坏项=${JSON.stringify([...posv.badHosts, ...posv.badPrivate])}；判据3 真实矩阵=${judgeReal.ok ? 'PASS' : 'FAIL'}`);

// ═══════════════════ 收尾 A9：冻结指纹（收跑后；窗口内变动即告警） ═══════════════════
const after = FROZEN.map(([rel, prefix]) => ({ rel, prefix, now: fpOf(rel) }));
assertParsed('A9 冻结指纹（收跑后）', after.length, '第二轮被检七件');
const changed = after.filter((x, i) => x.now !== before[i].now);
console.log(`[指纹] 收跑后：${after.map((x) => `${x.rel.slice(x.rel.lastIndexOf('/') + 1)}=${x.now.slice(0, 17)}${x.now.startsWith(x.prefix) ? '≡冻结' : '≠冻结'}`).join('；')}`);
if (changed.length > 0) console.error(`[告警] **核验窗口内被改写**（⇒ 该件判「无法判定」，立刻报 Lead）：${changed.map((x) => `${x.rel}（${before.find((b) => b.rel === x.rel).now.slice(0, 17)} → ${x.now.slice(0, 17)}）`).join('；')}`);
rec('推读', 'A9・核验窗口内七件未变（否则该件判「无法判定」）', changed.length === 0, `变动=${JSON.stringify(changed.map((x) => x.rel))}；收跑后逐件=${JSON.stringify(after.map((x) => `${x.rel}=${x.now.slice(0, 17)}`))}`);

// ═══════════════════ 汇总 ═══════════════════
const judged = rows.filter((r) => r.kind === '推读' || r.kind === '实跑');
const failed = judged.filter((r) => !r.ok).length;
const ncOk = rows.filter((r) => r.kind === '负控制').every((r) => r.ok);
console.log(`[task139-indep] 判据：${String(judged.length - failed)}/${String(judged.length)} 通过；负控制（NC1/NC2/NC3/正样本）=${ncOk ? '4/4 真报错' : '**有负控制未报错 ⇒ 相关检查判无效**'}；越线=${JSON.stringify(over400Unregistered.map((x) => `${x.file}:${String(x.lines)}`))}；窗口内被改写=${JSON.stringify(changed.map((x) => x.rel))}`);
process.exitCode = failed === 0 && ncOk && changed.length === 0 ? 0 : 1;
