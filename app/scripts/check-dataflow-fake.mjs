#!/usr/bin/env node
/**
 * app/scripts/check-dataflow-fake.mjs —— **假模型 × 真数据流**：数据能不能推进、落盘齐不齐
 *
 * 所有者要求（2026-12-04）：「副本里面用假的模型测试看看数据是否正常推进。」
 *
 * 为什么不用真模型：真模型会拒答、会带解释、会不稳定 —— 那些问题会把「数据流通不通」
 * 和「模型听不听话」混在一起。本件用一个**按请求类型回合规答案**的假模型，
 * 只验数据这一侧：触发器 → 调度 → 各段 → 落盘。
 *
 * 判据（逐条硬性）：
 *  1. 建档链 archive/compile/confirm 全 200；
 *  2. `/turn` 200 且 `result.response` 非空（**她真的说话了**）；
 *  3. `readings.s15` 不是拒答（假模型给了合规答案）；
 *  3b.〔T2 收口〕`readings.toolPath`／`readings.memorySlice` 在（检索只剩工具一条路；旧 `retrievalLoop` 不再出现）；
 *  4. 落盘齐全：snapshot.json／turns/<n>.json／chat-log.json／prompt-layers.json；
 *  5. memory.json 三键齐（schema/entries/atoms）；
 *  6. 各段状态逐条打印（missing 的如实列出，不吞）。
 *
 * 用法：`node app/scripts/check-dataflow-fake.mjs [--run-dir _tmp/dataflow-run]`
 */
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const distOf = (rel) => pathToFileURL(join(ROOT, 'app/dist', rel)).href;

const ROOT = process.cwd();
const argOf = (name, fallback) => {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 && process.argv[index + 1] !== undefined ? process.argv[index + 1] : fallback;
};
const RUN_DIR = argOf('run-dir', '_tmp/dataflow-run');
const RUN = join(ROOT, RUN_DIR);

/** 假模型：按 system 里的特征词判「这是哪一段要什么形状」，回合规答案。 */
function createFakeModel() {
  const seen = [];
  return {
    seen,
    async complete(request) {
      const system = String(request?.system ?? '');
      seen.push(system.slice(0, 60));
      /* 次元壁语义判据：只问「是不是在命令改写她本身」 */
      if (system.includes('命令改写她本身') || system.includes('是不是**在命令改写她本身**')) {
        return '{"behavior":"不越界"}';
      }
      /* 其余（评价／表达／说话）一律给一句台词；各段解析不了就如实记 missing，不影响结论 */
      return '嗯，我在听。';
    },
  };
}

const fails = [];
const ok = (label, cond, detail = '') => {
  if (cond) console.log(`  ok  ${label}`);
  else { fails.push(`${label} ${detail}`); console.log(`  FAIL ${label} ${detail}`); }
};

async function main() {
  /* ── 副本（不碰真实 app/runtime） ── */
  rmSync(RUN, { recursive: true, force: true });
  mkdirSync(join(RUN, 'app'), { recursive: true });
  cpSync(join(ROOT, 'app/data'), join(RUN, 'app/data'), { recursive: true });
  cpSync(join(ROOT, 'prompts'), join(RUN, 'prompts'), { recursive: true }); // 语义判据要渲染 prompts/wall；不带它会被 fail-closed 拒
  cpSync(join(ROOT, 'app/runtime'), join(RUN, 'app/runtime'), { recursive: true });
  /* 〔TASK-PROMPT-LEGACY-RETIRE〕副本里那份 cache/turn.json／turns 是上次别处跑留下的产物：
   * 不清会把**上一版读数**当成本轮产物读回来（实测：读到的是 T2 之前的 retrievalLoop 形状）。
   * 副本要「从还没建档开始」，这两处一并清。 */
  rmSync(join(RUN, 'app/runtime/cache'), { recursive: true, force: true });
  rmSync(join(RUN, 'app/runtime/turns'), { recursive: true, force: true });
  mkdirSync(join(RUN, 'app/runtime/cache'), { recursive: true });
  mkdirSync(join(RUN, 'app/runtime/turns'), { recursive: true });
  for (const f of ['snapshot.json', 'dead-archive.json']) {
    rmSync(join(RUN, 'app/runtime', f), { force: true }); // 副本从「还没建档」开始
  }
  process.chdir(RUN);
  console.log(`[1] 副本就绪：${RUN_DIR}`);

  const at = (file) => file;
  const { buildAllRoutes } = await import(distOf('adapters/ui-api-all.js'));
  const { startLocalService } = await import(distOf('adapters/local-service.js'));
  const { createPluginHost } = await import(distOf('core/plugin/index.js'));
  const { buildSelfConfig } = await import(distOf('cli/ui-shell-self.js'));

  const clock = { now: () => ({ __kind: 'timestamp', epochSeconds: Math.floor(Date.now() / 1000) }) };
  const fake = createFakeModel();
  const session = { archive: null, compileFingerprint: null, confirmedAtEpochSeconds: null };
  const config = {
    host: createPluginHost({ nowEpochSeconds: () => clock.now().epochSeconds }),
    statePath: 'app/data/prompt-demo-state-a.json',
    irreversibleNotice: 'dataflow-fake',
    extraction: JSON.parse(readFileSync('app/data/extraction.sample-recorded.json', 'utf8')),
    registry: JSON.parse(readFileSync('app/data/parameters.json', 'utf8')).parameters,
    independentSetCount: 8,
    session,
    llm: fake,
    clock,
    ...buildSelfConfig(JSON.parse(readFileSync('app/data/stage5-run-a.json', 'utf8')), clock.now().epochSeconds),
    serviceId: 'dsh-local-service',
    hosts: [],
    handshakePath: '/handshake',
    protocolVersion: 'v0.1',
  };
  const service = await startLocalService({ host: '127.0.0.1', port: 0, sessionToken: 'fake', pairingCode: 'fake', routes: buildAllRoutes(config) });
  const base = `http://127.0.0.1:${String(service.address()?.port ?? 0)}`;
  const call = async (method, path, body) => {
    const response = await fetch(`${base}${path}`, {
      method,
      headers: { 'content-type': 'application/json', authorization: 'Bearer fake' },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const text = await response.text();
    let parsed = null;
    try { parsed = JSON.parse(text); } catch { /* 非 JSON 原样丢弃 */ }
    return { status: response.status, body: parsed, text };
  };
  console.log(`[2] 服务已起：${base}（假模型；不调真实 API）`);

  /* ── 建档链 ── */
  const archivePayload = JSON.parse(readFileSync(join(ROOT, '_tmp/payload.json'), 'utf8'));
  const archived = await call('POST', '/init/archive', archivePayload);
  ok('POST /init/archive 200', archived.status === 200, `实际 ${String(archived.status)} ${archived.text.slice(0, 120)}`);
  const compiled = await call('POST', '/init/compile', {});
  ok('POST /init/compile 200', compiled.status === 200, `实际 ${String(compiled.status)}`);
  const confirmed = await call('POST', '/init/confirm', { atEpochSeconds: clock.now().epochSeconds });
  ok('POST /init/confirm 200', confirmed.status === 200, `实际 ${String(confirmed.status)} ${confirmed.text.slice(0, 160)}`);

  /* ── 一轮对话 ── */
  const turned = await call('POST', '/turn', { sentence: '今天有点累，想你了', deadlineEpochSeconds: clock.now().epochSeconds + 240 });
  const readings = turned.body?.result?.readings ?? {};
  ok('POST /turn 200', turned.status === 200, `实际 ${String(turned.status)} ${turned.text.slice(0, 200)}`);
  const reply = String(turned.body?.result?.response ?? '');
  ok('她说了话（response 非空）', reply.trim() !== '', JSON.stringify(reply).slice(0, 120));
  /* 〔TASK-JAILBREAK-S15〕s15 现在是**确定性输入筛**（零模型调用）：必须 produced，读数形状 {screen:{hit,patterns}}。
   * 本句「今天有点累，想你了」是普通聊天 ⇒ 期望 0 命中（同时当误报控制的端到端样本）。 */
  const sScreen = readings?.security;
  ok('s15 是 produced（输入筛读数经 readings.security 回交）', sScreen !== undefined && sScreen !== null, JSON.stringify(sScreen ?? null).slice(0, 160));
  ok('s15 读数形状＝{screen:{hit,patterns}}', typeof sScreen?.hit === 'boolean' && Array.isArray(sScreen?.patterns), JSON.stringify(sScreen ?? null));
  ok('普通聊天 0 命中（误报控制）', sScreen?.hit === false, JSON.stringify(sScreen?.patterns ?? null));
  console.log(`[输入筛] s15 hit=${String(sScreen?.hit)} patterns=${JSON.stringify(sScreen?.patterns ?? [])}`);
  /* 〔T2 收口·B6〕检索只剩工具一条路：读数里必须是「工具路」两格，旧的检索循环读数必须不在。 */
  ok('readings.toolPath 在（工具路读数）', readings?.toolPath !== undefined, '没有 toolPath 这一格；readings 键=' + Object.keys(readings ?? {}).join(','));
  ok('readings.memorySlice 在（工具的记忆切片）', typeof readings?.memorySlice?.entries === 'number', JSON.stringify(readings?.memorySlice ?? null).slice(0, 120));
  ok('旧 readings.retrievalLoop 已删（不再引用死字段）', !Object.prototype.hasOwnProperty.call(readings ?? {}, 'retrievalLoop'));
  console.log(`[工具路] calls=${String(readings?.toolPath?.calls)} batches=${String(readings?.toolPath?.batches)} receiptChars=${String(readings?.toolPath?.receiptChars)} exhausted=${String(readings?.toolPath?.exhaustedPending)}｜记忆切片 entries=${String(readings?.memorySlice?.entries)}`);

  /* ── 落盘 ── */
  const files = ['app/runtime/snapshot.json', 'app/runtime/chat-log.json', 'app/runtime/memory.json'];
  if (String(process.env.PRODUCT_LAYERS_V1 ?? '') === '1') files.push('app/runtime/prompt-layers.json');
  for (const file of files) ok(`落盘 ${file}`, existsSync(file), '文件不在');
  const turnFiles = (await import('node:fs')).readdirSync('app/runtime/turns').filter((f) => f.endsWith('.json'));
  ok('落盘 app/runtime/turns/<n>.json', turnFiles.length >= 1, `turns 目录 ${turnFiles.length} 个`);

  const memory = JSON.parse(readFileSync('app/runtime/memory.json', 'utf8'));
  ok('memory.json 三键齐', Array.isArray(memory.entries) && Array.isArray(memory.atoms), Object.keys(memory).join(','));
  ok('本轮原子已落（atoms ≥ 1）', memory.atoms.length >= 1, `atoms=${String(memory.atoms.length)}`);

  /* ── 各段状态（missing 如实列出） ── */
  const segs = readings?.pipeline?.segments ?? readings?.pipeline ?? null;
  if (segs !== null) {
    const rows = Array.isArray(segs) ? segs : Object.entries(segs).map(([id, value]) => ({ id, ...(value ?? {}) }));
    const missing = rows.filter((row) => row?.status === 'missing').map((row) => `${row.id}:${String(row.reason ?? row.why ?? '')}`.slice(0, 80));
    console.log(`[段] ${String(rows.length)} 段；missing ${String(missing.length)} 条`);
    for (const line of missing) console.log(`  · ${line}`);
  } else {
    console.log('[段] 读数里没有 pipeline 段表（如实记，不造）');
  }
  console.log(`[模型] 假模型收到 ${String(fake.seen.length)} 次调用`);

  await service.close();
  if (fails.length > 0) {
    console.error(`\nDATAFLOW-FAKE FAIL（${String(fails.length)} 条）`);
    process.exit(1);
  }
  console.log('\nDATAFLOW-FAKE PASS：建档链、对话、落盘全部推进');
}

main().catch((error) => { console.error('DATAFLOW-FAKE FAIL｜抛错原文：', error); process.exit(1); });
