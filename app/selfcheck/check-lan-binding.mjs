#!/usr/bin/env node
/**
 * app/selfcheck/check-lan-binding.mjs —— **私网可达性（LAN）与 C5 守卫的机检**（`task-139`；单进程；R-005）
 *
 * ## 判据（动手前冻结；每步先断言解析数 >0，否则该步判无效 —— `DF-013`）
 * ① **私网地址放行**：`127.0.0.1`／`192.168.1.5`／`10.0.0.7`／`172.16.3.9` 逐条 `allowed=true`；
 * ② **`0.0.0.0`／`::`／公网地址拒绝**：逐条 `allowed=false`，且**把 `0.0.0.0` 塞进服务配置必须抛**（读数 `zeroZeroRejected=true`）；
 * ③ **`/pair/qr` 的 `hosts` ＝实际监听地址**（含实际端口；`hosts[0]` 里能对出 `:<port>`）；
 * ④ **未鉴权读 `/pair/qr` ⇒ 200**，且 **payload 键仍只在白名单四键内**（不因本单放宽）。
 *
 * ## 判据追加（`B11`；**只加不改**：①–⑤ 原文未动）
 * ⑥ **枚举多网卡**：一个主机存在多个候选地址（**链路本地／公网／私网混存**）时，
 *    选出的监听地址**必须落在私网集合里**（且不得是 `0.0.0.0`／`::`／公网）。
 *    判定**调服务侧同源实现**（`dist/adapters/local-service.js` 的 `isPrivateAddress`／`isAllowedListenHost`／`PRIVATE_PREFIXES`），
 *    **不另写一套前缀表**；选地址口径＝`src/cli/mobile-client-smoke.ts` L95–96（非 internal 的 IPv4 且私网 ⇒ 取第一条，否则回环）。
 * ⑦ **token 过期行为**：① 未过期 ⇒ `load()` 取得到；② 已过期 ⇒ `load()` 返回 `null` **且存储已被清掉**
 *    （探测＝**把时刻回拨到过期之前再取一次**：没清掉就该取回 token，清掉了仍是 `null`）；
 *    ③ **过期时长策略未载** ⇒ 本件**不设任何默认时长**，只核现状（`expiresAtEpochSeconds=null` ＝ 不过期）。
 *    加 `--with-file-store`（且 `_tmp/b11-bak/` 存在）时另核**文件实现**：过期后**盘上文件已被删**。
 *
 * ## 负控制（七条，必须真报错）
 * - **NC1** 把 `0.0.0.0` 的读数伪造成 `allowed=true` ⇒ ② **FAIL**；
 * - **NC2** 把**公网地址写进 `hosts`**（伪造留档）⇒ ③ **FAIL**（与"实际监听"对不上）；
 * - **NC4**（`B11`）选地址时**不按私网筛**（取第一条非 internal 的 IPv4）⇒ ⑥ **FAIL**；
 * - **NC5**（`B11`）把**选出的监听地址换成公网地址**（伪造留档）⇒ ⑥ **FAIL**；
 * - **NC6**（`B11`）把**过期判定反过来**（过期反而取到）⇒ ⑦ **FAIL**；
 * - **NC7**（`B11`）**过期但不清**（返回 `null` 却把值留着）⇒ ⑦ **FAIL**。
 *
 * 用法：`node app/selfcheck/check-lan-binding.mjs [--record <留档.json>] [--with-file-store] [--nc-report]`
 * 退出码：0 通过 · 1 有断言不通过 · 2 前置不满足。
 */

import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

// ── `B11`：**口径同源**。私网判定／监听白名单／token 存储**一律调服务侧既有实现**，本件不另写前缀表、不改语义。
let isPrivateAddress;
let isAllowedListenHost;
let createMemoryTokenStore;
let createFileTokenStore;
try {
  ({ isPrivateAddress, isAllowedListenHost } = await import(new URL('../dist/adapters/local-service.js', import.meta.url).href));
  ({ createMemoryTokenStore, createFileTokenStore } = await import(new URL('../dist/clients/mobile/token-store.js', import.meta.url).href));
} catch (error) {
  console.error(`[check-lan-binding] 前置不满足：读不到实现模块（先跑 tsc -p app/tsconfig.build.json 让 app/dist/ 是新的一版）：${String(error.message)}`);
  process.exit(2);
}

/** 测试基准时刻（**只是一次固定读数用的"此刻"，不是过期时长**——时长策略未载，本件不设默认时长）。 */
const NOW_EPOCH_SECONDS = 1_700_000_000;
const WITH_FILE_STORE = process.argv.includes('--with-file-store');

/**
 * **选地址口径**（与 `src/cli/mobile-client-smoke.ts` L95–96 同源）：
 * 非 `internal` 的 IPv4 且 `isPrivateAddress` ⇒ 取第一条；一条都没有 ⇒ 回环。
 */
function pickListenHost(interfaces, isPrivate) {
  const hit = interfaces.filter((item) => item?.internal !== true && item?.family === 'IPv4' && isPrivate(String(item?.address)));
  return hit.length > 0 ? String(hit[0].address) : '127.0.0.1';
}

const recordPath =
  process.argv.indexOf('--record') === -1
    ? fileURLToPath(new URL('../data/mobile-client-smoke.fetch.json', import.meta.url))
    : process.argv[process.argv.indexOf('--record') + 1];

const PAIR_QR_FIELDS = ['serviceId', 'hosts', 'handshakePath', 'protocolVersion'];
const PRIVATE_HOSTS = ['127.0.0.1', '192.168.1.5', '10.0.0.7', '172.16.3.9'];
const DENY_HOSTS = ['0.0.0.0', '::', '203.0.113.9', 'example.com'];

let record;
try {
  record = JSON.parse(readFileSync(recordPath, 'utf8'));
} catch (error) {
  console.error(`[check-lan-binding] 前置不满足：读不到留档 ${recordPath}（先跑 mobile-client-smoke --transport fetch）：${String(error.message)}`);
  process.exit(2);
}

const isPrivateLike = (host) => PRIVATE_HOSTS.includes(host) || /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/u.test(host) || /^127\./u.test(host);

/** 判据本体（对**任意一份留档**求值 ⇒ 负控制复用）。`opts` 只给负控制换实现用（默认＝同源实现）。 */
function evaluate(rec, opts = {}) {
  const out = [];
  const push = (name, ok, detail) => out.push({ name, ok: Boolean(ok), detail });
  const isPrivate = opts.isPrivate ?? isPrivateAddress;
  const pick = opts.pick ?? ((list) => pickListenHost(list, isPrivate));
  const lan = rec?.lanBinding ?? {};
  const probes = Array.isArray(lan.hostProbes) ? lan.hostProbes : [];

  // ① 私网放行
  const privateRows = probes.filter((row) => PRIVATE_HOSTS.includes(row.host));
  const privateOk = privateRows.length === PRIVATE_HOSTS.length && privateRows.every((row) => row.allowed === true);
  push('① 私网地址放行（127.0.0.1／192.168.1.5／10.0.0.7／172.16.3.9 逐条 true）', privateOk, `私网条=${String(privateRows.length)};逐条=${JSON.stringify(privateRows.map((row) => `${row.host}=${String(row.allowed)}`))}`);

  // ② 公网／通配拒绝 ＋ 0.0.0.0 塞进配置必须抛
  const denyRows = probes.filter((row) => DENY_HOSTS.includes(row.host));
  const denyOk = denyRows.length === DENY_HOSTS.length && denyRows.every((row) => row.allowed === false);
  push('② `0.0.0.0`／`::`／公网地址拒绝 ＋ `0.0.0.0` 塞进配置必须抛', denyOk && lan.zeroZeroRejected === true, `拒绝条=${JSON.stringify(denyRows.map((row) => `${row.host}=${String(row.allowed)}`))};0.0.0.0 配置被拒=${String(lan.zeroZeroRejected)}`);

  // ③ hosts ＝ 实际监听地址
  const hosts = Array.isArray(lan.pairQrHosts) ? lan.pairQrHosts : [];
  const actualPort = lan?.actualListen?.port;
  const hostsMatch = lan.pairQrHostsMatchActual === true && hosts.length > 0 && typeof actualPort === 'number' && hosts.every((host) => String(host).includes(`:${String(actualPort)}`)) && hosts.every((host) => isPrivateLike(String(host).replace(/^https?:\/\//u, '').split(':')[0]));
  push('③ `/pair/qr` 的 `hosts` ＝实际监听地址（含实际端口，且私网形态）', hostsMatch, `hosts=${JSON.stringify(hosts)};实际端口=${String(actualPort)};一致=${String(lan.pairQrHostsMatchActual)}`);

  // ④ 未鉴权读它 ⇒ 200 且键仍只在白名单内
  const keys = Array.isArray(lan.pairQrKeysWhileUnauth) ? lan.pairQrKeysWhileUnauth : [];
  const keysWhitelisted = keys.length === PAIR_QR_FIELDS.length && keys.every((key) => PAIR_QR_FIELDS.includes(key));
  push('④ 未鉴权读 `/pair/qr` ⇒ 200 且 payload 键仍只在白名单四键内', rec?.unauth?.pairQrStatus === 200 && keysWhitelisted, `未鉴权状态=${String(rec?.unauth?.pairQrStatus)};键=${JSON.stringify(keys)}`);

  // ⑤（task-144）**本机有私网 IPv4 ⇒ `hosts` 必须至少列它之一**（且服务要真绑它）
  const privateOnHost = Array.isArray(lan.privateIpsOnHost) ? lan.privateIpsOnHost : [];
  const hostsText = hosts.map((host) => String(host));
  const hostsHasPrivate = privateOnHost.length === 0 ? true : privateOnHost.some((ip) => hostsText.some((host) => host.includes(String(ip))));
  const boundOk = privateOnHost.length === 0 ? true : lan.boundToPrivate === true;
  push('⑤ 本机有私网 IPv4 ⇒ `hosts` 至少列它之一（且服务真绑了它）', hostsHasPrivate && boundOk, `本机私网=${JSON.stringify(privateOnHost)};hosts=${JSON.stringify(hostsText)};真绑私网=${String(lan.boundToPrivate)}`);

  // ⑥（`B11`）**枚举多网卡**：多候选地址（链路本地／公网／私网混存）⇒ 选出的监听地址必须落在**私网集合**里。
  //    候选集＝留档里的**真实网卡读数** `rawInterfaces`（本机实况含链路本地 `fe80::`／Teredo 隧道公网地址／私网 IPv4／环回）；
  //    另**注入一份含公网地址的候选集**（§要求：含公网地址也必须选不出它）。判定与选地址**都调同源实现**。
  const ifaces = Array.isArray(lan.rawInterfaces) ? lan.rawInterfaces : [];
  const candidates = ifaces.map((item) => String(item?.address));
  const nonPrivateCandidates = candidates.filter((address) => !isPrivate(address));
  const selected = pick(ifaces);
  const injected = [
    { name: 'WLAN', address: 'fe80::d357:f604:1250:985b', family: 'IPv6', internal: false },
    { name: 'Teredo Tunneling Pseudo-Interface', address: '2001:0:14c9:d502:1c52:2ff2:8738:ec3d', family: 'IPv6', internal: false },
    { name: 'Ethernet', address: '203.0.113.9', family: 'IPv4', internal: false },
    { name: 'WLAN', address: '10.65.50.240', family: 'IPv4', internal: false },
    { name: 'Loopback Pseudo-Interface 1', address: '127.0.0.1', family: 'IPv4', internal: true },
  ];
  const injectedSelected = pick(injected);
  const candidatesMixed = candidates.length >= 2 && nonPrivateCandidates.length >= 1 && nonPrivateCandidates.length < candidates.length;
  const selectedOk = isPrivate(selected) === true && selected !== '0.0.0.0' && selected !== '::' && isAllowedListenHost(selected) === true;
  const injectedOk = isPrivate(injectedSelected) === true && injectedSelected !== '203.0.113.9' && injectedSelected !== '0.0.0.0' && injectedSelected !== '::' && isAllowedListenHost(injectedSelected) === true;
  const actualAddr = String(lan?.actualListen?.address ?? '');
  const actualOk = actualAddr !== '' && isPrivate(actualAddr) === true && actualAddr !== '0.0.0.0' && actualAddr !== '::';
  push('⑥ **枚举多网卡**：多候选地址（链路本地／公网／私网混存）时选出的监听地址必须落在私网集合里（且非 `0.0.0.0`／`::`／公网）', candidatesMixed && selectedOk && injectedOk && actualOk, `候选=${JSON.stringify(candidates)};其中非私网=${JSON.stringify(nonPrivateCandidates)};选出=${selected};注入样本选出=${injectedSelected};实际监听=${actualAddr};判定实现=dist/adapters/local-service.js 的 isPrivateAddress／isAllowedListenHost`);

  return out;
}

/**
 * ⑦（`B11`）**token 过期行为**三条。`makeStore` 可换 ⇒ 负控制复用（把判定反过来／过期但不清）。
 * **不设任何默认时长**：只核 `token-store.ts` 既有口径（`expiresAtEpochSeconds=null` ＝ 不过期）。
 */
function assertTokenExpiry(makeStore) {
  const out = [];
  const push = (name, ok, detail) => out.push({ name, ok: Boolean(ok), detail });
  const now = NOW_EPOCH_SECONDS;

  // ① 未过期 ⇒ 能取到（顺带核 `null` ＝ 不过期这一条**现状**）
  const liveStore = makeStore();
  liveStore.save({ token: 'valid-token', expiresAtEpochSeconds: now + 1 });
  const live = liveStore.load(now);
  const foreverStore = makeStore();
  foreverStore.save({ token: 'never-expires', expiresAtEpochSeconds: null });
  const forever = foreverStore.load(now);
  push('⑦-① token **未过期** ⇒ `load()` 能取到（`expiresAtEpochSeconds=null` ＝ 不过期 ⇒ 亦取得到）', live !== null && live.token === 'valid-token' && forever !== null && forever.token === 'never-expires', `未过期取到=${live === null ? 'null' : live.token};不过期取到=${forever === null ? 'null' : forever.token}`);

  // ② 已过期 ⇒ `null` **且存储已被清掉**。「已清掉」的探测＝**把时刻回拨到过期之前再取一次**：
  //    没清掉就该取回 token，清掉了仍是 `null`（对内存实现＝内部置空；对文件实现＝盘上文件已删）。
  const expiredStore = makeStore();
  expiredStore.save({ token: 'expired-token', expiresAtEpochSeconds: now - 1 });
  const afterExpiry = expiredStore.load(now);
  const rewound = expiredStore.load(now - 2);
  const boundaryStore = makeStore();
  boundaryStore.save({ token: 'boundary-token', expiresAtEpochSeconds: now });
  const atBoundary = boundaryStore.load(now); // 现行口径 `now >= expiresAt` ⇒ 边界算过期
  push('⑦-② token **已过期** ⇒ `load()` 返回 `null` **且存储已被清掉**（回拨时刻再取仍为 `null`；`now === expiresAt` 亦按过期）', afterExpiry === null && rewound === null && atBoundary === null, `到期后取=${afterExpiry === null ? 'null' : '有值'};回拨再取=${rewound === null ? 'null' : '有值（⇒ 没清掉）'};边界 now===expiresAt=${atBoundary === null ? 'null' : '有值'}`);

  return out;
}

/** ⑦-b（`--with-file-store`）**文件实现**：过期后 `load()` 返回 `null` 且**盘上文件已被删**（真落盘 ⇒ 默认不跑，保持本件「无写操作」）。 */
function assertFileStoreExpiry() {
  const name = '⑦-b 文件实现：**过期后 `load()` 返回 `null` 且盘上文件已被删**';
  const dir = fileURLToPath(new URL('../../_tmp/b11-bak/', import.meta.url));
  if (!WITH_FILE_STORE) {
    return [{ name, ok: true, skipped: true, detail: `未加 \`--with-file-store\` ⇒ 跳过（默认不落盘，保持总闸「只读」口径；加该开关且 ${dir} 存在时真跑）` }];
  }
  if (!existsSync(dir)) {
    return [{ name, ok: true, skipped: true, detail: `目录不存在 ⇒ 跳过（先建 ${dir}）` }];
  }
  const path = join(dir, 'token-store-expiry-probe.json');
  const store = createFileTokenStore(path);
  store.save({ token: 'file-valid', expiresAtEpochSeconds: NOW_EPOCH_SECONDS + 1 });
  const live = store.load(NOW_EPOCH_SECONDS);
  const landed = existsSync(path);
  store.save({ token: 'file-expired', expiresAtEpochSeconds: NOW_EPOCH_SECONDS - 1 });
  const afterExpiry = store.load(NOW_EPOCH_SECONDS);
  const stillOnDisk = existsSync(path);
  return [{ name, ok: live !== null && live.token === 'file-valid' && landed && afterExpiry === null && stillOnDisk === false, detail: `未过期取到=${live === null ? 'null' : live.token};落盘=${String(landed)};过期取到=${afterExpiry === null ? 'null' : '有值'};盘上仍在=${String(stillOnDisk)}` }];
}

/** **负控制专用**：把**过期判定反过来**（过期反而取到、且不清）⇒ ⑦ 必须报错。 */
function createInvertedExpiryStore() {
  let current = null;
  return {
    save: (value) => {
      current = value;
    },
    load: (nowEpochSeconds) => {
      if (current === null) return null;
      const isExpired = current.expiresAtEpochSeconds !== null && nowEpochSeconds >= current.expiresAtEpochSeconds;
      return isExpired ? current : null; // **反过来**：过期反而取到
    },
    clear: () => {
      current = null;
    },
  };
}

/** **负控制专用**：过期返回 `null` **但不清**（留着值）⇒ ⑦ 的"已被清掉"必须报错。 */
function createNoClearExpiryStore() {
  let current = null;
  return {
    save: (value) => {
      current = value;
    },
    load: (nowEpochSeconds) => {
      if (current === null) return null;
      const isExpired = current.expiresAtEpochSeconds !== null && nowEpochSeconds >= current.expiresAtEpochSeconds;
      return isExpired ? null : current; // 返回 null，**但 current 留着**
    },
    clear: () => {
      current = null;
    },
  };
}

const real = [...evaluate(record), ...assertTokenExpiry(createMemoryTokenStore), ...assertFileStoreExpiry()];

// ─────────── 负控制（七条；后四条为 `B11` 新增） ───────────
// NC1：把 0.0.0.0 伪造成"放行" ⇒ ② FAIL
const nc1 = evaluate({ ...record, lanBinding: { ...record.lanBinding, hostProbes: (record.lanBinding?.hostProbes ?? []).map((row) => (row.host === '0.0.0.0' ? { ...row, allowed: true } : row)) } });
const nc1Fails = nc1.some((r) => !r.ok);
// NC2：把公网地址写进 hosts ⇒ ③ FAIL
const nc2 = evaluate({ ...record, lanBinding: { ...record.lanBinding, pairQrHosts: ['http://203.0.113.9:8085'] } });
const nc2Fails = nc2.some((r) => !r.ok);
// NC3（task-144）：把**私网地址从 hosts 里删掉** ⇒ ⑤ 必须 FAIL
const nc3 = evaluate({ ...record, lanBinding: { ...record.lanBinding, pairQrHosts: (record.lanBinding?.pairQrHosts ?? []).filter((host) => !String(host).includes('10.65.')) , boundToPrivate: true } });
const nc3Fails = nc3.some((r) => !r.ok);
// NC4（`B11`）：选地址时**不按私网筛**（取第一条非 internal 的 IPv4）⇒ ⑥ 必须 FAIL
//     （真网卡上只有一条非 internal IPv4 ⇒ 靠 ⑥ 里那份**含公网地址的注入候选集**把差异逼出来）
const naivePick = (list) => {
  const hit = list.filter((item) => item?.internal !== true && item?.family === 'IPv4');
  return hit.length > 0 ? String(hit[0].address) : '127.0.0.1';
};
const nc4 = evaluate(record, { pick: naivePick });
const nc4Fails = nc4.some((r) => r.name.startsWith('⑥') && !r.ok);
// NC5（`B11`）：把**选出的监听地址换成公网地址**（伪造留档）⇒ ⑥ 必须 FAIL
const nc5 = evaluate({ ...record, lanBinding: { ...record.lanBinding, actualListen: { ...(record.lanBinding?.actualListen ?? {}), address: '203.0.113.9' } } });
const nc5Fails = nc5.some((r) => r.name.startsWith('⑥') && !r.ok);
// NC6（`B11`）：把**过期判定反过来**（过期反而取到）⇒ ⑦ 必须 FAIL
const nc6 = assertTokenExpiry(createInvertedExpiryStore);
const nc6Fails = nc6.some((r) => r.name.startsWith('⑦') && !r.ok);
// NC7（`B11`）：**过期但不清**（返回 null 却留着值）⇒ ⑦ 必须 FAIL
const nc7 = assertTokenExpiry(createNoClearExpiryStore);
const nc7Fails = nc7.some((r) => r.name.startsWith('⑦') && !r.ok);

const ncList = [
  [nc1Fails, nc1, '把 0.0.0.0 伪造成放行'],
  [nc2Fails, nc2, '把公网地址写进 hosts'],
  [nc3Fails, nc3, '把私网地址从 hosts 删掉'],
  [nc4Fails, nc4, '选地址不按私网筛（NC4 ⇒ ⑥ 报错）'],
  [nc5Fails, nc5, '把选出的监听地址换成公网（NC5 ⇒ ⑥ 报错）'],
  [nc6Fails, nc6, '把过期判定反过来（NC6 ⇒ ⑦ 报错）'],
  [nc7Fails, nc7, '过期但不清（NC7 ⇒ ⑦ 报错）'],
];

for (const r of real) {
  if (r.skipped === true) console.log(`SKIP  ${r.name}  —  ${r.detail}`);
  else console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}  —  ${r.detail}`);
}
const counted = real.filter((r) => r.skipped !== true);
console.log(`[check-lan-binding] 判据：${String(counted.filter((r) => r.ok).length)}/${String(counted.length)} 通过（跳过 ${String(real.length - counted.length)} 条）`);
console.log(`[check-lan-binding] 负控制：${ncList.map(([fails, , label]) => `${label} ⇒ ${fails ? 'FAIL（有效）' : '**未报出 ⇒ 无效**'}`).join('；')}`);
// `--nc-report`：把每条负控制**真正报出来的那行 FAIL** 原样打出来（留"负控制真报错"的证据用；不带该开关时输出与原先一致）。
if (process.argv.includes('--nc-report')) {
  for (const [fails, rows, label] of ncList) {
    if (!fails) continue;
    for (const row of rows.filter((item) => item.skipped !== true && !item.ok)) {
      console.log(`FAIL  [负控制：${label}] ${row.name}  —  ${row.detail}`);
    }
  }
}
console.log(`[check-lan-binding] 被检留档=${recordPath}`);

const failed = counted.filter((r) => !r.ok).length;
process.exitCode = failed === 0 && ncList.every(([fails]) => fails) ? 0 : 1;
