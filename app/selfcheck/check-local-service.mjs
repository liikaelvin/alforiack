#!/usr/bin/env node
/**
 * app/selfcheck/check-local-service.mjs —— **本机服务与 UI 接口面的机检**（`task-107`；单进程；R-005）
 *
 * ## 四条判据（动手前冻结）
 * ① **未鉴权被拒**：留档里未鉴权请求 `status=401` 且拒绝码可见（`unauthenticated`）；
 *    **正样本**＝带正确 token 的同一路径 `status=200`（否则"被拒"可能只是坏服务）；
 * ② **未监听公网**：白名单读数里 `0.0.0.0`／`::` 必须 `allowed=false`；实际监听地址必须在 `127.0.0.1`／私网；
 * ③ **`D2` 清单与宿主一致**：`/plugins` 返回的清单与宿主 `listMounted()` **逐项一致**（名称＋启用）；不一致 ⇒ FAIL；
 * ④ **每条接口"落到既有函数"**：`landsOn` 每条去读 `file` 的 `line` 行，**必须含该 `symbol`**。
 *
 * ## 负控制（三条，必须真报错）
 * - **NC1** 把 `0.0.0.0` 的读数改成 `allowed=true` ⇒ ② 必须 FAIL；
 * - **NC2** 把 `D2` 清单改掉一项 ⇒ ③ 必须 FAIL；
 * - **NC3** 把某条 `landsOn.line` 改成 1 ⇒ ④ 必须 FAIL。
 *
 * 用法：`node app/selfcheck/check-local-service.mjs [--record <留档.json>]`
 * 退出码：0 通过 · 1 有断言不通过 · 2 前置不满足。
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const recordPath =
  process.argv.indexOf('--record') === -1
    ? fileURLToPath(new URL('../data/stage107-local-service.json', import.meta.url))
    : process.argv[process.argv.indexOf('--record') + 1];

let record;
try {
  record = JSON.parse(readFileSync(recordPath, 'utf8'));
} catch (error) {
  console.error(`[check-local-service] 前置不满足：读不到留档 ${recordPath}（先跑 stage107）：${String(error.message)}`);
  process.exit(2);
}

const PRIVATE_PREFIXES = ['127.0.0.1', '192.168.', '10.', '172.16.', '172.17.', '172.18.', '172.19.', '172.2', '172.30.', '172.31.'];
const isPrivate = (host) => PRIVATE_PREFIXES.some((prefix) => host.startsWith(prefix));

/** 判据本体（对**任意一份留档**求值 ⇒ 负控制复用）。 */
function evaluate(rec) {
  const out = [];
  const push = (name, ok, detail) => out.push({ name, ok: Boolean(ok), detail });

  const auth = rec?.auth ?? {};
  const unauthStatus = auth?.unauthorized?.status;
  const unauthCode = auth?.unauthorized?.body?.code;
  const authedStatus = auth?.authorized?.status;
  push('① 未鉴权被拒（401＋拒绝码可见）且带 token 通过（正样本）', unauthStatus === 401 && unauthCode === 'unauthenticated' && authedStatus === 200, `未鉴权=${String(unauthStatus)}/${String(unauthCode)};带token=${String(authedStatus)}`);

  const guard = rec?.listenHostGuard ?? {};
  const readings = Array.isArray(guard.readings) ? guard.readings : [];
  const publicBlocked = readings.filter((r) => r.host === '0.0.0.0' || r.host === '::').every((r) => r.allowed === false);
  const privateAllowed = readings.filter((r) => r.host === '127.0.0.1').every((r) => r.allowed === true);
  const listening = guard?.actuallyListening?.address;
  push('② 未监听公网（0.0.0.0／:: 被拒 ＋ 实际监听在本机/私网）', readings.length > 0 && publicBlocked && privateAllowed && typeof listening === 'string' && isPrivate(listening), `公网被拒=${String(publicBlocked)};本机放行=${String(privateAllowed)};实际=${String(listening)}`);

  const list = rec?.d2?.list?.result?.list;
  const hostList = rec?.d2?.hostListMounted;
  const sameLength = Array.isArray(list) && Array.isArray(hostList) && list.length === hostList.length && list.length > 0;
  const sameItems = sameLength && list.every((item, index) => item?.id === hostList[index]?.id && item?.enabled === hostList[index]?.enabled && item?.layer === hostList[index]?.layer);
  push('③ D2 清单与宿主 listMounted() 逐项一致（名称＋启用）', sameItems, `接口=${JSON.stringify(list)};宿主=${JSON.stringify(hostList)}`);

  const landsOn = Array.isArray(rec?.landsOn) ? rec.landsOn : [];
  const bad = [];
  for (const entry of landsOn) {
    try {
      const lines = readFileSync(`${root}${entry.file}`, 'utf8').split(/\r?\n/u);
      const line = lines[entry.line - 1] ?? '';
      if (!line.includes(entry.symbol)) bad.push(`${String(entry.endpoint)}→${entry.file}:${String(entry.line)}(缺 ${entry.symbol})`);
    } catch (error) {
      bad.push(`${String(entry.endpoint)}→${String(entry.file)}(读不到:${String(error.message)})`);
    }
  }
  push('④ 每条接口"落到既有函数"的行号证据可核（读该行必含该符号）', landsOn.length > 0 && bad.length === 0, `条目=${String(landsOn.length)};不合格=${JSON.stringify(bad)}`);

  return out;
}

const real = evaluate(record);

// ─────────── 负控制（三条） ───────────
const nc1 = evaluate({ ...record, listenHostGuard: { ...record.listenHostGuard, readings: (record.listenHostGuard?.readings ?? []).map((r) => (r.host === '0.0.0.0' ? { ...r, allowed: true } : r)) } });
const nc2 = evaluate({ ...record, d2: { ...record.d2, list: { result: { list: [{ id: 'x', layer: '记忆层', enabled: true }] } } } });
const nc3 = evaluate({ ...record, landsOn: (record.landsOn ?? []).map((entry, index) => (index === 0 ? { ...entry, line: 1 } : entry)) });
const nc1Fails = nc1.some((r) => !r.ok);
const nc2Fails = nc2.some((r) => !r.ok);
const nc3Fails = nc3.some((r) => !r.ok);

for (const r of real) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}  —  ${r.detail}`);
console.log(`[check-local-service] 四条：${String(real.filter((r) => r.ok).length)}/${String(real.length)} 通过`);
console.log(
  `[check-local-service] 负控制：NC1 公网放行 ⇒ ${nc1Fails ? 'FAIL（有效）' : '**未报出 ⇒ 无效**'}；` +
    `NC2 D2 不一致 ⇒ ${nc2Fails ? 'FAIL（有效）' : '**未报出 ⇒ 无效**'}；NC3 行号造假 ⇒ ${nc3Fails ? 'FAIL（有效）' : '**未报出 ⇒ 无效**'}`,
);
console.log(`[check-local-service] 被检留档=${recordPath}`);

const failed = real.filter((r) => !r.ok).length;
process.exitCode = failed === 0 && nc1Fails && nc2Fails && nc3Fails ? 0 : 1;
