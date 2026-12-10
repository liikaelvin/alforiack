#!/usr/bin/env node
/**
 * app/selfcheck/check-mobile-package-prep.mjs —— **手机端 v0.1「可打包化准备」的机检**（`task-129`；单进程；R-005）
 *
 * ## 判据（动手前冻结；每步先断言解析数 >0，否则该步判无效 —— `DF-013`）
 * ① **fetch 传输八步全 200**（`pair→initArchive→initCompile→initRadar→initConfirm→turn→presentSelf→plugins`）；
 * ② **写入口仍恰 5 条**，且 **`GET /pair/qr` 计入 GET 侧**；
 * ③ **token 过期后被拒**（构造过期时间 ⇒ 必须 **401**）；
 * ④ **`/pair/qr` 的 payload 只含白名单字段**（`serviceId／hosts／handshakePath／protocolVersion`）
 *    且**内容里不得出现配对码／token／疑似凭据串**（Lead 裁定：未鉴权读端点上回吐凭据＝把码公开给整个局域网）。
 *
 * ## 负控制（三条，必须真报错）
 * - **NC1** fetch 传输指向公网 ⇒ **必拒**（读数须 `rejected=true`；伪造成 `false` ⇒ 本检查 FAIL）；
 * - **NC2** token 过期**不校验** ⇒ 读数须 **401**（伪造成 `200` ⇒ 本检查 FAIL）；
 * - **NC3** **把配对码塞进 QR payload** ⇒ 本检查 **FAIL**。
 *
 * 用法：`node app/selfcheck/check-mobile-package-prep.mjs [--record <fetch 留档.json>]`
 * 退出码：0 通过 · 1 有断言不通过 · 2 前置不满足。
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const recordPath =
  process.argv.indexOf('--record') === -1
    ? fileURLToPath(new URL('../data/mobile-client-smoke.fetch.json', import.meta.url))
    : process.argv[process.argv.indexOf('--record') + 1];

/** 白名单（与 `adapters/ui-api.ts` 的 `PAIR_QR_FIELDS` 同源口径）。 */
const PAIR_QR_FIELDS = ['serviceId', 'hosts', 'handshakePath', 'protocolVersion'];
const ALLOWED_WRITES = ['POST /init/archive', 'POST /init/compile', 'POST /init/confirm', 'POST /init/restart', 'POST /turn'];
const EXPECTED_STEPS = ['pair', 'initArchive', 'initCompile', 'initRadar', 'initConfirm', 'turn', 'presentSelf', 'plugins'];

let record;
try {
  record = JSON.parse(readFileSync(recordPath, 'utf8'));
} catch (error) {
  console.error(`[check-mobile-package-prep] 前置不满足：读不到留档 ${recordPath}（先跑 mobile-client-smoke --transport fetch）：${String(error.message)}`);
  process.exit(2);
}

/** 判据本体（对**任意一份留档**求值 ⇒ 负控制复用）。 */
function evaluate(rec) {
  const out = [];
  const push = (name, ok, detail) => out.push({ name, ok: Boolean(ok), detail });

  // ① fetch 八步全 200（解析数>0）＋ **fetch 指向公网必须被拒**（判据的一部分，供 NC1 反证）
  const steps = Array.isArray(rec?.steps) ? rec.steps : [];
  const stepsOk = steps.length === EXPECTED_STEPS.length && EXPECTED_STEPS.every((name, index) => steps[index]?.step === name && steps[index]?.status === 200);
  const publicUrlRejected = rec?.negativeControls?.fetchToPublicUrl?.rejected === true;
  push('① fetch 传输八步全 200 ＋ fetch 指向公网必拒', rec?.transportKind === 'fetch' && rec?.allOk === true && stepsOk && publicUrlRejected, `transport=${String(rec?.transportKind)};steps=${JSON.stringify(steps)};公网被拒=${String(publicUrlRejected)}`);

  // ② 写入口 5 条 ＋ /pair/qr 在 GET 侧
  const routes = rec?.routes ?? {};
  const getRoutes = Array.isArray(routes.get) ? routes.get : [];
  const writeRoutes = Array.isArray(routes.write) ? routes.write : [];
  const writes5 = writeRoutes.length === 5 && writeRoutes.every((route) => ALLOWED_WRITES.includes(route));
  const pairQrIsGet = getRoutes.includes('GET /pair/qr');
  push('② 写入口仍恰 5 条（其它 0）＋ GET /pair/qr 计入 GET 侧', getRoutes.length > 0 && writes5 && pairQrIsGet, `get=${String(getRoutes.length)} 条（含 /pair/qr=${String(pairQrIsGet)}）;write=${JSON.stringify(writeRoutes)}`);

  // ③ token 过期后被拒
  const tokenStore = rec?.tokenStore ?? {};
  push('③ token 过期后被拒（构造过期时间 ⇒ 必须 401）', tokenStore.storedValid === true && tokenStore.storedExpired === true && tokenStore.expiredTokenStatus === 401, `有效可取=${String(tokenStore.storedValid)};过期取不到=${String(tokenStore.storedExpired)};过期token打服务=${String(tokenStore.expiredTokenStatus)}`);

  // ④ QR 白名单 ＋ 内容无凭据
  const qr = rec?.pairQr ?? {};
  const keys = Array.isArray(qr.keys) ? qr.keys : [];
  const keysWhitelisted = keys.length === PAIR_QR_FIELDS.length && keys.every((key) => PAIR_QR_FIELDS.includes(key));
  const payloadText = JSON.stringify(qr.payload ?? {});
  // **凭据痕迹**：配对码字样／token 键／长随机串（≥24 位且含大小写数字）
  const credentialTrace = /pair(?:ing)?[_-]?code|"token"|bearer\s+[A-Za-z0-9._-]{8,}|[A-Za-z0-9._-]{24,}/iu.test(payloadText);
  push('④ QR payload 只含白名单四字段 且 内容无配对码/token/疑似凭据', qr.status === 200 && keysWhitelisted && !credentialTrace, `keys=${JSON.stringify(keys)};键集合规=${String(keysWhitelisted)};凭据痕迹=${String(credentialTrace)}`);

  // ⑤（task-131）**未鉴权面**：`/pair/qr` 未带 token ⇒ **200**，且**豁免清单最小化**（恰一条）
  const unauth = rec?.unauth ?? {};
  const unauthRoutes = Array.isArray(unauth.unauthRoutes) ? unauth.unauthRoutes : ['<缺>'];
  push('⑤ `/pair/qr` 未带 token ⇒ 200，且豁免清单最小化（恰 `GET /pair/qr`）', unauth.pairQrStatus === 200 && unauthRoutes.length === 1 && unauthRoutes[0] === 'GET /pair/qr', `未鉴权 /pair/qr=${String(unauth.pairQrStatus)};豁免清单=${JSON.stringify(unauthRoutes)}`);

  // ⑥（task-131）**其它路由未带 token 仍必须 401**（豁免不得外溢）
  push('⑥ 其它路由未带 token 仍必须 401（豁免不外溢）', unauth.otherRouteStatus === 401, `${String(unauth.otherRoutePath)}=${String(unauth.otherRouteStatus)}`);

  return out;
}

const real = evaluate(record);

// ─────────── 负控制（三条） ───────────
// NC1：fetch 指向公网 ⇒ 必须"被拒"（伪造成没拒 ⇒ FAIL）
const nc1 = evaluate({ ...record, negativeControls: { ...record.negativeControls, fetchToPublicUrl: { ...(record.negativeControls?.fetchToPublicUrl ?? {}), rejected: false } } });
const nc1Fails = nc1.some((r) => !r.ok);
// NC2：token 过期不校验（伪造成 200）⇒ FAIL
const nc2 = evaluate({ ...record, tokenStore: { ...record.tokenStore, expiredTokenStatus: 200 } });
const nc2Fails = nc2.some((r) => !r.ok);
// NC3：把配对码塞进 QR payload ⇒ FAIL
const nc3 = evaluate({ ...record, pairQr: { ...record.pairQr, keys: [...(record.pairQr?.keys ?? []), 'pairingCode'], payload: { ...(record.pairQr?.payload ?? {}), pairingCode: 'pair-mobile-129' } } });
const nc3Fails = nc3.some((r) => !r.ok);
// NC4（task-131）：**把 `/self/diary` 也加进豁免清单** ⇒ 必须 FAIL（豁免面最小化）
const nc4 = evaluate({ ...record, unauth: { ...record.unauth, unauthRoutes: ['GET /pair/qr', 'GET /self/diary'] } });
const nc4Fails = nc4.some((r) => !r.ok);

for (const r of real) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}  —  ${r.detail}`);
console.log(`[check-mobile-package-prep] 判据：${String(real.filter((r) => r.ok).length)}/${String(real.length)} 通过`);
console.log(
  `[check-mobile-package-prep] 负控制：fetch 指向公网未被拒 ⇒ ${nc1Fails ? 'FAIL（有效）' : '**未报出 ⇒ 无效**'}；` +
    `token 过期伪造成 200 ⇒ ${nc2Fails ? 'FAIL（有效）' : '**未报出 ⇒ 无效**'}；` +
    `**把配对码塞进 QR** ⇒ ${nc3Fails ? 'FAIL（有效）' : '**未报出 ⇒ 无效**'}；` +
    `**把 /self/diary 也加进豁免清单** ⇒ ${nc4Fails ? 'FAIL（有效）' : '**未报出 ⇒ 无效**'}`,
);
console.log(`[check-mobile-package-prep] 被检留档=${recordPath}`);

const failed = real.filter((r) => !r.ok).length;
process.exitCode = failed === 0 && nc1Fails && nc2Fails && nc3Fails && nc4Fails ? 0 : 1;
