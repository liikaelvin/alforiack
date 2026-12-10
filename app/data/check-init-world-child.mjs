#!/usr/bin/env node
/**
 * app/data/check-init-world-child.mjs —— **`check-init-world` 的"真重启"子进程**（`task-177`；R-005 例外：本文件是**被 spawn 的**那一侧）
 *
 * ## 它干什么（一个进程只干一件事，干完打印一行 JSON 就退）
 * 起一次**真服务**（`buildAllRoutes` ＋ `startLocalService`，进程内 HTTP），按参数做一步：
 * - `do=confirm`：写档案（带 `[nature,civ]`）→ **`POST /init/confirm`**（＝世界两维**落盘**的那一刻）→ 编译取指纹 → 退。
 * - `do=readback`：**什么都不写**，只 `GET /init/world` 读回 → 编译取指纹 → 退。
 *   ⚠️ 这一步**没有任何内存会话**（新进程、`session.world` 未设）⇒ 读到的一律来自**盘上状态文件**。
 * - `do=refuse`：写档案时故意缺一维／给非法值 ⇒ **必须被服务端拒**（非 200 ＋ 原因可见）→ 退。
 *
 * ## 为什么要跨进程
 * 「重启后仍能读回」只有**换一个进程**才算数（同进程内读回可能只是内存会话）。
 * 子进程的读数由父检查（`check-init-world.mjs`）收集后**当判据**用。
 *
 * 用法（父检查传参；**不给人手跑**）：
 * `<node> app/data/check-init-world-child.mjs --state <state.json> --do <confirm|readback|refuse> [--nature X --civ Y] [--bad <missing-nature|missing-civ|missing-both|illegal-value>]`
 * 退出码：0 跑完（**结论在 stdout 的 JSON 里**） · 1 跑不完（读不到输入／服务起不来）。
 */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = fileURLToPath(new URL('.', import.meta.url));
const APP = join(HERE, '..');
const ROOT = join(APP, '..');

const argOf = (name, fallback) => {
  const index = process.argv.indexOf(`--${name}`);
  return index === -1 || process.argv[index + 1] === undefined ? fallback : process.argv[index + 1];
};

const statePath = argOf('state', '');
const doWhat = argOf('do', 'readback');
const nature = argOf('nature', '高纬');
const civ = argOf('civ', '府邸');
const bad = argOf('bad', '');
const TOKEN = 'sess-init-world-restart';
const CODE = 'pair-init-world-restart';
const NOW = 1759015000;

/** 与既有活链路同口径的**固定测试输入**（不是产品数值）。 */
const readJson = (rel) => JSON.parse(readFileSync(join(ROOT, rel), 'utf8'));

async function main() {
  const { buildAllRoutes } = await import(new URL('../dist/adapters/ui-api-all.js', import.meta.url).href);
  const { startLocalService } = await import(new URL('../dist/adapters/local-service.js', import.meta.url).href);
  const { createPluginHost } = await import(new URL('../dist/core/plugin/index.js', import.meta.url).href);
  const { createStubModel } = await import(new URL('../dist/adapters/stub-model.js', import.meta.url).href);

  const session = { archive: null, compileFingerprint: null, confirmedAtEpochSeconds: null };
  const service = await startLocalService({
    host: '127.0.0.1',
    port: 0,
    sessionToken: TOKEN,
    pairingCode: CODE,
    routes: buildAllRoutes({
      host: createPluginHost({ nowEpochSeconds: () => NOW }),
      statePath,
      irreversibleNotice: { text: '（子进程用）确认后不可改', frozenFile: 'team/spec-ui.md', frozenSha256: 'child' },
      session,
      extraction: readJson('app/data/extraction.sample-recorded.json'),
      registry: readJson('app/data/parameters.json').parameters,
      independentSetCount: 32,
      llm: createStubModel(),
      clock: { now: () => ({ __kind: 'timestamp', epochSeconds: NOW }) },
      serviceId: 'dsh-local-service',
      hosts: [],
      handshakePath: '/handshake',
      protocolVersion: 'v0.1',
      diaryLibrary: [],
      memoryLibrary: [],
      memorySourceNote: '（子进程用）不读记忆库',
      memoryConfig: { initialActivation: 1, retrievalThreshold: 0, halfLifeHours: 24, usageBoost: 1 },
      activationAtEpochSeconds: NOW,
      relationStage: { status: 'undetermined', current: null, reason: '（子进程用）', gap: '-', landsOn: '-' },
      recentLimit: 5,
    }),
  });
  const base = `http://127.0.0.1:${String(service.address()?.port ?? 0)}`;
  const headers = { 'content-type': 'application/json', authorization: `Bearer ${TOKEN}` };
  const blocks = readJson('app/data/archive.sample.json').blocks;
  const post = async (path, body) => {
    const response = await fetch(`${base}${path}`, { method: 'POST', headers, body: JSON.stringify(body) });
    const text = await response.text();
    let parsed = null;
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = null;
    }
    return { status: response.status, parsed, text };
  };
  const get = async (path) => {
    const response = await fetch(`${base}${path}`, { headers: { authorization: `Bearer ${TOKEN}` } });
    const text = await response.text();
    let parsed = null;
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = null;
    }
    return { status: response.status, parsed };
  };
  /** 信封：`{code:'ok', result:{...}}`（`local-service.ts`）；失败：`{code, reason}` —— `code` 可能是业务细分码（`task-182`）。 */
  const resultOf = (call) => call?.parsed?.result ?? null;

  const out = { do: doWhat, statePath, wroteNatures: null };
  if (doWhat === 'refuse') {
    // `task-182`／A3：`missing-both` **显式**成一路（两维都缺 ⇒ `world-required-both`；不再靠 else 兜）。
    const candidate =
      bad === 'missing-nature'
        ? { nature: null, civ, description: '' }
        : bad === 'missing-civ'
          ? { nature, civ: null, description: '' }
          : bad === 'missing-both'
            ? { nature: null, civ: null, description: '' }
            : { nature, civ, description: '' };
    const attempted = await post('/init/archive', { blocks, world: candidate });
    out.attemptedStatus = attempted.status;
    // 失败信封＝`{code, reason}`（`local-service.ts` 的 `catch`）；`code` 可以是**业务细分码**
    // （`task-182`：世界门拒绝时＝`world-required-*`），认不出时才是 `handler-failed` ⇒ 原因在**顶层**，不在 `result` 里。
    out.attemptedCode = String(attempted.parsed?.code ?? '');
    out.attemptedReason = String(attempted.parsed?.reason ?? '').slice(0, 200);
    out.attemptedRawCode = attempted.parsed?.code ?? null;
    /** **HTTP 响应体原样**（截断）——留给父检查核"细分码真的在**响应体**里"（`task-182`）。 */
    out.attemptedBody = String(attempted.text ?? '').slice(0, 400);
  } else if (doWhat === 'confirm') {
    const wrote = await post('/init/archive', { blocks, world: { nature, civ, description: '（真重启子进程）' } });
    out.wroteNatures = wrote.status;
    const confirmed = await post('/init/confirm', { atEpochSeconds: NOW });
    out.confirmStatus = confirmed.status;
    out.persisted = resultOf(confirmed)?.worldPersisted ?? null;
    out.confirmEcho = resultOf(confirmed)?.world ?? null;
    const readBack = await get('/init/world');
    out.readBackStatus = readBack.status;
    out.readBackStored = resultOf(readBack)?.stored ?? null;
    out.readBackSource = resultOf(readBack)?.source ?? null;
    out.readBackWorld = resultOf(readBack)?.world ?? null;
  } else {
    // ⚠️ 编译需要**会话里有档案**（`/init/compile` 会拒"尚未写档案"）⇒ 先走既有那条写档案。
    //    本步**只写档案、不确认** ⇒ **不落盘世界两维**（落盘只在 `/init/confirm` 那一刻）。
    //    于是"同一份状态文件、带／不带 world 块"两次编译的指纹可比，且世界那两维**不在盘上被改过**。
    out.wroteNatures = (await post('/init/archive', { blocks })).status;
    const readBack = await get('/init/world');
    out.readBackStatus = readBack.status;
    out.readBackStored = resultOf(readBack)?.stored ?? null;
    out.readBackSource = resultOf(readBack)?.source ?? null;
    out.readBackWorld = resultOf(readBack)?.world ?? null;
    out.note = resultOf(readBack)?.note ?? null;
  }
  // 指纹：`compileChain` **不吃**状态文件 ⇒ 这份读数应与"不含 world 的状态文件"那一次**逐字相同**。
  const compiled = await post('/init/compile', {});
  out.compileStatus = compiled.status;
  out.fingerprint = resultOf(compiled)?.fingerprint ?? null;
  await service.close();
  return out;
}

try {
  const out = await main();
  process.stdout.write(`${JSON.stringify(out)}\n`);
  process.exit(0);
} catch (error) {
  process.stdout.write(`${JSON.stringify({ error: String(error?.message ?? error).slice(0, 300) })}\n`);
  process.exit(1);
}
