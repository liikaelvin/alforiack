#!/usr/bin/env node
/**
 * app/selfcheck/check-service-composition.mjs —— **"声明的读/写面必须真的挂载"**（`task-159`；单进程）
 *
 * ## 为什么要有这条检查
 * `task-159` 撞出一个**产品级组合缺陷**：各启动器挂载的路由集不一致 ⇒
 * **同一份客户端在不同"服务组合"下会 404**（实测 `/self/diary` = `404 未暴露的路径`），
 * 而当时的机检**只读声明、不发真实请求**，看不出来。⇒ 本检查**用唯一权威组合起服务，逐条真打**。
 *
 * ## 判据（每步先断言解析数 >0，否则该步判无效 —— `DF-013`）
 * ① 用 `buildAllRoutes` 起的服务：`MOBILE_CLIENT_READS`（**11 条**）**逐条真打** ⇒ **无一 404**（**401 不算 404**）；
 * ② `WRITE_ACTIONS`（**5 条**）**逐条真打** ⇒ **无一 404**（未带 token ⇒ 401 也算"已挂载"）；
 * ③ **免鉴权集恰为** `['GET /pair/qr','GET /mobile']`（**加第三条必须走裁定**）；
 * ④ 五组各自**非空**（ui／write／self／pair／mobile 都真挂上）。
 *
 * ## 两条负控制（必须真报错）
 * - **NC1** 故意**不挂 `buildSelfRoutes`** ⇒ ① 出现 404 ⇒ 本检查 **FAIL**；
 * - **NC2** 把 `/health` **也加进免鉴权**（伪造读数）⇒ ③ **FAIL**。
 *
 * 用法：`node app/selfcheck/check-service-composition.mjs`
 * 退出码：0 通过 · 1 有断言不通过 · 2 前置不满足。
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('../../', import.meta.url));

const { buildAllRoutes } = await import(new URL('../dist/adapters/ui-api-all.js', import.meta.url).href);
const { startLocalService, UNAUTH_ROUTES } = await import(new URL('../dist/adapters/local-service.js', import.meta.url).href);
const { createPluginHost } = await import(new URL('../dist/core/plugin/index.js', import.meta.url).href);
const { createStubModel } = await import(new URL('../dist/adapters/stub-model.js', import.meta.url).href);
const { MOBILE_CLIENT_READS, MOBILE_CLIENT_WRITES } = await import(new URL('../dist/clients/mobile/client.js', import.meta.url).href);
const { WRITE_ACTIONS } = await import(new URL('../dist/adapters/ui-api.js', import.meta.url).href);

const NOW = 1759008000;
const TOKEN = 'sess-composition';
const CODE = 'pair-composition';

const baseConfig = {
  host: createPluginHost({ nowEpochSeconds: () => NOW }),
  statePath: join(root, 'app/selfcheck/fixtures/state-a.json'),
  irreversibleNotice: { text: '（测试）确认后不可改', frozenFile: 'team/spec-ui.md', frozenSha256: 'test' },
  extraction: JSON.parse(readFileSync(join(root, 'app/data/extraction.sample-recorded.json'), 'utf8')),
  registry: JSON.parse(readFileSync(join(root, 'app/data/parameters.json'), 'utf8')).parameters,
  independentSetCount: 32,
  session: { archive: null, compileFingerprint: null, confirmedAtEpochSeconds: null },
  llm: createStubModel(),
  clock: { now: () => ({ __kind: 'timestamp', epochSeconds: NOW }) },
  diaryLibrary: [],
  memoryLibrary: [],
  memorySourceNote: '（测试）不读记忆库',
  memoryConfig: { initialActivation: 1, retrievalThreshold: 0, halfLifeHours: 24, usageBoost: 1 },
  activationAtEpochSeconds: NOW,
  relationStage: { status: 'undetermined', current: null, reason: 'Q-011／G-012 未定', gap: 'Q-011 / G-012', landsOn: 'test' },
  recentLimit: 5,
  serviceId: 'dsh-local-service',
  hosts: [],
  handshakePath: '/handshake',
  protocolVersion: 'v0.1',
};

/** 起一次服务，逐条真打（返回读数；**不抛**，便于负控制复用）。 */
async function probe(routes, unauthRoutesOverride) {
  const service = await startLocalService({ host: '127.0.0.1', port: 0, sessionToken: TOKEN, pairingCode: CODE, routes: [...routes] });
  const base = `http://127.0.0.1:${String(service.address()?.port ?? 0)}`;
  const call = async (method, path, auth) => {
    const headers = method === 'POST' ? { 'content-type': 'application/json', ...(auth ? { authorization: `Bearer ${TOKEN}` } : {}) } : auth ? { authorization: `Bearer ${TOKEN}` } : {};
    const response = await fetch(`${base}${path}`, { method, headers, ...(method === 'POST' ? { body: '{}' } : {}) });
    return response.status;
  };
  const readStatuses = [];
  for (const entry of MOBILE_CLIENT_READS) {
    const [method, path] = entry.split(' ');
    readStatuses.push({ entry, status: await call(method, path, true) });
  }
  const writeStatuses = [];
  for (const entry of WRITE_ACTIONS) {
    const [method, path] = entry.split(' ');
    writeStatuses.push({ entry, status: await call(method, path, true) });
  }
  // 免鉴权集：不带 token 逐条试（只有 `/pair/qr` 与 `/mobile` 应 200，其余应 401）
  // ⚠️ 必须把**声明为免鉴权的那两条**也纳入探测（它们**不在** `MOBILE_CLIENT_READS` 里，
  //    否则会得出"实测只有 /pair/qr"的假读数）。
  const unauthProbe = [];
  for (const entry of [...new Set([...MOBILE_CLIENT_READS, ...WRITE_ACTIONS, ...UNAUTH_ROUTES])]) {
    const [method, path] = entry.split(' ');
    if (method !== 'GET') continue;
    unauthProbe.push({ entry, status: await call('GET', path, false) });
  }
  await service.close();
  const actualUnauth = unauthProbe.filter((item) => item.status === 200).map((item) => item.entry);
  return { readStatuses, writeStatuses, unauthProbe, actualUnauth, declaredUnauth: unauthRoutesOverride ?? [...UNAUTH_ROUTES] };
}

/** 判据本体（对**任意一份读数**求值 ⇒ 负控制复用）。 */
export function evaluate(reading) {
  const out = [];
  const push = (name, ok, detail) => out.push({ name, ok: Boolean(ok), detail });

  const notFoundReads = reading.readStatuses.filter((item) => item.status === 404);
  push('① `MOBILE_CLIENT_READS` 逐条真打 ⇒ 无一 404（401 不算 404）', reading.readStatuses.length === 11 && notFoundReads.length === 0, `条数=${String(reading.readStatuses.length)};404=${JSON.stringify(notFoundReads)}`);
  const notFoundWrites = reading.writeStatuses.filter((item) => item.status === 404);
  push('② `WRITE_ACTIONS` 逐条真打 ⇒ 无一 404', reading.writeStatuses.length === 5 && notFoundWrites.length === 0, `条数=${String(reading.writeStatuses.length)};404=${JSON.stringify(notFoundWrites)}`);
  const expected = ['GET /pair/qr', 'GET /mobile'];
  const actual = [...reading.actualUnauth].sort();
  push('③ 免鉴权集恰为 [GET /pair/qr, GET /mobile]（加第三条须走裁定）', actual.length === expected.length && expected.every((item) => actual.includes(item)), `实测=${JSON.stringify(actual)};声明=${JSON.stringify(reading.declaredUnauth)}`);
  const groups = reading.groupCounts ?? {};
  push('④ 五组各自非空（ui／write／self／pair／mobile）', ['ui', 'write', 'self', 'pair', 'mobile'].every((group) => (groups[group] ?? 0) > 0), `逐组=${JSON.stringify(groups)}`);
  return out;
}

// ── 正样本：唯一权威组合 ──────────────────────────────────────────────────────
const allRoutes = buildAllRoutes(baseConfig);
const groupCounts = {
  ui: allRoutes.filter((route) => route.method === 'GET' && !route.path.startsWith('/self') && route.path !== '/pair/qr' && route.path !== '/mobile').length,
  write: allRoutes.filter((route) => route.method === 'POST').length,
  self: allRoutes.filter((route) => route.path.startsWith('/self')).length,
  pair: allRoutes.filter((route) => route.path === '/pair/qr').length,
  mobile: allRoutes.filter((route) => route.path === '/mobile').length,
};
if (allRoutes.length === 0) {
  console.error('[check-service-composition] 前置不满足：组合解析到 0 条路由 ⇒ 本轮判定无效（DF-013）');
  process.exit(2);
}
const reading = { ...(await probe(allRoutes)), groupCounts };
const real = evaluate(reading);

// ── 负控制 ───────────────────────────────────────────────────────────────────
// NC1：**不挂 self 组** ⇒ ① 必现 404 ⇒ FAIL
const withoutSelf = allRoutes.filter((route) => !route.path.startsWith('/self'));
const nc1 = evaluate({ ...(await probe(withoutSelf)), groupCounts });
const nc1Fails = nc1.some((row) => !row.ok);
// NC2：把 `/health` 也加进免鉴权（伪造读数）⇒ ③ FAIL
const nc2 = evaluate({ ...reading, actualUnauth: [...reading.actualUnauth, 'GET /health'] });
const nc2Fails = nc2.some((row) => !row.ok);

for (const row of real) console.log(`${row.ok ? 'PASS' : 'FAIL'}  ${row.name}  —  ${row.detail}`);
console.log(`[check-service-composition] 判据：${String(real.filter((r) => r.ok).length)}/${String(real.length)} 通过；组合路由=${String(allRoutes.length)} 条`);
console.log(`[check-service-composition] 负控制：不挂 self 组 ⇒ ${nc1Fails ? 'FAIL（有效）' : '**未报出 ⇒ 无效**'}；把 /health 加进免鉴权 ⇒ ${nc2Fails ? 'FAIL（有效）' : '**未报出 ⇒ 无效**'}`);

const failed = real.filter((r) => !r.ok).length;
process.exitCode = failed === 0 && nc1Fails && nc2Fails ? 0 : 1;
