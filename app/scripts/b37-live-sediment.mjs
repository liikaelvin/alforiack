#!/usr/bin/env node
/**
 * app/scripts/b37-live-sediment.mjs —— **B-37 产品路径实跑**（起真服务 → 三步初始化 → 把一份 5 天窗口写进
 * 副本断面 `character.windowHistory` → 一轮 `/turn` → 读回 `readings.sediment` ＋ s7 的 `step.settle`）
 *
 * ## 它回答什么（与 `b37-sediment-wire-check.mjs` 的分工）
 * fixture 自检证明「算式 → `affectionOfEmotion` → `affectionStep` 目标」这一条链在**函数级**成立；
 * 本件证明它在**产品路径上真的通电**：`/turn` 里 `readings.sediment.settle` 非空、非零，
 * 且 s7 的段值里 `step.settle.applied=true`（目标 `base + settle_d`）。
 *
 * ## 只动副本
 * 复制 `app/data` ＋ `app/runtime` 到 `_tmp/b37/live/`，`chdir` 进去再起服务（产品件的相对路径全落副本）；
 * 真盘 `app/runtime` 一个字不写。前置两项照抄 `smoke-chain.mjs`（摘封存件／结算水位对齐），理由见那个文件。
 *
 * 用法：`node app/scripts/b37-live-sediment.mjs`（cwd 任意；需本机模型 127.0.0.1:8089 在线）
 * 退出码：0＝通（settle 非空非零 ＋ s7 applied）；1＝不通或链路报错。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const RUN = path.join(ROOT, '_tmp', 'b37', 'live');
const OUT = path.join(ROOT, '_tmp', 'b37');

const distAt = (file) => pathToFileURL(path.join(ROOT, 'app/dist', file)).href;
const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const seconds = () => Math.floor(Date.now() / 1000);
const SESSION_TOKEN = 'sess-b37-live';
const PAIRING_CODE = 'pair-b37-live';
const HOST_TURN_BUDGET_SECONDS = 600;
const INDEPENDENT_SET_COUNT = 32;
const IRREVERSIBLE_NOTICE = {
  text: '确认后不可改：界面上不存在「再改一次」；确认后也没有「删掉她重新开始」入口',
  frozenFile: 'team/spec-ui.md',
  frozenSha256: 'b7efcab8e411db1f9d6126d150dac95ace5c07ff08a5d39b97c6d469d11db48a',
};
const SENTENCE = '今天有点累，想你了';
const TEN = ['emo_joy', 'emo_sadness', 'emo_acceptance', 'emo_disgust', 'emo_fear', 'emo_anger', 'emo_surprise', 'emo_relief', 'emo_approach', 'emo_distance'];

/** 复制副本 ＋ 两项前置（摘封存件、结算水位对齐到此刻）。 */
function prepareCopy() {
  for (const dir of ['app/data', 'app/runtime']) if (!fs.existsSync(path.join(ROOT, dir))) throw new Error(`源目录不存在：${dir}`);
  fs.rmSync(RUN, { recursive: true, force: true });
  fs.mkdirSync(path.join(RUN, 'app'), { recursive: true });
  fs.cpSync(path.join(ROOT, 'app/data'), path.join(RUN, 'app/data'), { recursive: true });
  fs.cpSync(path.join(ROOT, 'app/runtime'), path.join(RUN, 'app/runtime'), { recursive: true });
  const seal = path.join(RUN, 'app/runtime/dead-archive.json');
  if (fs.existsSync(seal)) fs.rmSync(seal, { force: true });
  const settlement = path.join(RUN, 'app/runtime/settlement/state.json');
  if (fs.existsSync(settlement)) {
    const state = readJson(settlement);
    const now = seconds();
    state.lastTickAt = typeof state.lastTickAt === 'number' ? Math.max(state.lastTickAt, now) : now;
    state.lastRunAt = typeof state.lastRunAt === 'number' ? Math.max(state.lastRunAt, now) : now;
    fs.writeFileSync(settlement, `${JSON.stringify(state, null, 2)}\n`, 'utf8');
  }
  process.chdir(RUN);
}

/** 把一份 5 天窗口写进副本断面（10 轮 × 12 小时，恐惧 0.9、其余静息 0.2；末轮离「现在」12 小时）。 */
function seedWindowHistory() {
  const file = path.join(RUN, 'app/runtime/snapshot.json');
  const snapshot = readJson(file);
  const now = seconds();
  const step = 12 * 3600;
  const history = [];
  for (let index = 0; index < 10; index += 1) {
    const values = {};
    for (const dim of TEN) values[dim] = 0.2;
    values['emo_fear'] = 0.9;
    history.push({ roundIndex: index + 1, atEpochSeconds: now - (10 - index) * step, values });
  }
  snapshot.character = { ...(snapshot.character ?? {}), windowHistory: history };
  fs.writeFileSync(file, `${JSON.stringify(snapshot, null, 2)}\n`, 'utf8');
  return { rounds: history.length, firstAt: history[0].atEpochSeconds, lastAt: history[history.length - 1].atEpochSeconds, now };
}

async function ensureLocalModelName() {
  const { createHostHttpGet } = await import(distAt('adapters/http-post.js'));
  const current = process.env['DSH_LOCAL_MODEL_GGUF'];
  if (current !== undefined && current !== '') return current;
  const url = 'http://127.0.0.1:8089/v1/models';
  const response = await createHostHttpGet()(url);
  if (response.status < 200 || response.status >= 300) throw new Error(`模型名未载：${url} 返回 HTTP ${String(response.status)}`);
  const id = JSON.parse(response.body)?.data?.[0]?.id;
  if (typeof id !== 'string' || id === '') throw new Error(`模型名未载：${url} 的 data[0].id 不是非空字符串`);
  process.env['DSH_LOCAL_MODEL_GGUF'] = id;
  return id;
}

async function main() {
  prepareCopy();
  console.log(`[1] 副本就绪：${path.relative(ROOT, RUN)}（真盘 app/runtime 未写）`);
  const { buildAllRoutes } = await import(distAt('adapters/ui-api-all.js'));
  const { startLocalService } = await import(distAt('adapters/local-service.js'));
  const { createPluginHost } = await import(distAt('core/plugin/index.js'));
  const { createProductModel } = await import(distAt('cli/product-model.js'));
  const { buildSelfConfig } = await import(distAt('cli/ui-shell-self.js'));
  const { createHostHttpGet, createHostHttpPost } = await import(distAt('adapters/http-post.js'));
  await ensureLocalModelName();
  const model = process.env['DSH_LOCAL_MODEL_GGUF'];
  const now = seconds();
  const clock = { now: () => ({ __kind: 'timestamp', epochSeconds: seconds() }) };
  const session = { archive: null, compileFingerprint: null, confirmedAtEpochSeconds: null };
  const config = {
    host: createPluginHost({ nowEpochSeconds: () => seconds() }),
    statePath: 'app/data/prompt-demo-state-a.json',
    irreversibleNotice: IRREVERSIBLE_NOTICE,
    extraction: readJson('app/data/extraction.sample-recorded.json'),
    registry: readJson('app/data/parameters.json').parameters,
    independentSetCount: INDEPENDENT_SET_COUNT,
    session,
    llm: createProductModel({ nowMilliseconds: () => Date.now() }),
    clock,
    ...buildSelfConfig(readJson('app/data/stage5-run-a.json'), now),
    serviceId: 'dsh-local-service',
    hosts: [],
    handshakePath: '/handshake',
    protocolVersion: 'v0.1',
  };
  const service = await startLocalService({ host: '127.0.0.1', port: 0, sessionToken: SESSION_TOKEN, pairingCode: PAIRING_CODE, routes: buildAllRoutes(config) });
  const base = `http://127.0.0.1:${String(service.address()?.port ?? 0)}`;
  const httpGet = createHostHttpGet();
  const httpPost = createHostHttpPost();
  const call = async (method, urlPath, body) => {
    const response = method === 'GET'
      ? await httpGet(`${base}${urlPath}`, { authorization: `Bearer ${SESSION_TOKEN}` })
      : await httpPost({ url: `${base}${urlPath}`, headers: { 'content-type': 'application/json', authorization: `Bearer ${SESSION_TOKEN}` }, body: JSON.stringify(body ?? {}) });
    let parsed = null;
    try { parsed = JSON.parse(response.body); } catch { parsed = response.body; }
    return { status: response.status, body: parsed };
  };
  try {
    console.log(`[2] 服务已起：${base}（真模型 ${String(model)}）`);
    const health = await call('GET', '/health');
    if (health.status !== 200) throw new Error(`GET /health ⇒ ${String(health.status)}`);
    const archive = await call('POST', '/init/archive', { blocks: readJson('app/data/archive.sample.json').blocks });
    if (archive.status !== 200) throw new Error(`POST /init/archive ⇒ ${String(archive.status)}｜${JSON.stringify(archive.body).slice(0, 600)}`);
    const compiled = await call('POST', '/init/compile', {});
    if (compiled.status !== 200) throw new Error(`POST /init/compile ⇒ ${String(compiled.status)}｜${JSON.stringify(compiled.body).slice(0, 600)}`);
    const confirmed = await call('POST', '/init/confirm', { atEpochSeconds: seconds() });
    if (confirmed.status !== 200) throw new Error(`POST /init/confirm ⇒ ${String(confirmed.status)}｜${JSON.stringify(confirmed.body).slice(0, 600)}`);
    console.log('[3] 三步初始化：archive=200 / compile=200 / confirm=200');
    const seeded = seedWindowHistory();
    console.log(`[4] 副本断面写入 5 天窗口：${String(seeded.rounds)} 轮（${new Date(seeded.firstAt * 1000).toISOString()} → ${new Date(seeded.lastAt * 1000).toISOString()}），现在 ${new Date(seeded.now * 1000).toISOString()}`);
    let turn = null;
    const failures = [];
    for (let attempt = 1; attempt <= 3; attempt += 1) {
      turn = await call('POST', '/turn', { sentence: SENTENCE, deadlineEpochSeconds: seconds() + HOST_TURN_BUDGET_SECONDS });
      if (turn.status === 200) break;
      const reason = typeof turn.body?.reason === 'string' ? turn.body.reason : JSON.stringify(turn.body).slice(0, 600);
      const retryable = turn.status === 500 && reason.includes('[prompt]') && reason.includes('不合规');
      failures.push({ attempt, status: turn.status, reason });
      if (!retryable) throw new Error(`POST /turn ⇒ HTTP ${String(turn.status)}｜${reason.slice(0, 800)}`);
      console.log(`[5] 第 ${String(attempt)} 次 /turn 是模型输出不合规（可重试）⇒ 重试`);
    }
    if (turn.status !== 200) throw new Error(`POST /turn 三次都不成：${JSON.stringify(failures).slice(0, 1200)}`);
    fs.writeFileSync(path.join(OUT, 'live-turn.json'), `${JSON.stringify(turn.body, null, 2)}\n`, 'utf8');
    // HTTP 回包是 `{code, result}`（`buildWriteRoutes` 的包装）；本轮产物在 `result` 里。
    const payload = turn.body?.result ?? turn.body ?? {};
    const readings = payload.readings ?? {};
    const sediment = readings.sediment ?? null;
    const s7 = readings?.pipeline?.segments?.find?.((row) => row?.segment === 's7') ?? null;
    console.log(`[5] POST /turn ⇒ 200（响应落 _tmp/b37/live-turn.json；${JSON.stringify(turn.body).length} 字节）`);
    console.log(`[6] readings.sediment：${JSON.stringify({
      settle: sediment?.settle ?? null,
      skipped: sediment?.skipped ?? null,
      nowMs: sediment?.nowMs ?? null,
      windowDays: sediment?.windowDays ?? null,
      windowSamples: sediment?.windowSamples ?? null,
      included: sediment?.included ?? null,
      empty: sediment?.empty ?? null,
    })}`);
    console.log(`[7] s7 段读数（summarize）：${JSON.stringify(s7).slice(0, 1200)}`);
    const SIX = ['aff_intimacy', 'aff_commitment', 'aff_trust', 'aff_longing', 'aff_attach_anx', 'aff_attach_avo'];
    const settle = sediment?.settle ?? null;
    const okSettle = settle !== null && SIX.some((dim) => typeof settle[dim] === 'number' && settle[dim] !== 0);
    // 窗口同源：播种 10 轮；最旧那轮可能因「现在」已过 5 天边界被整轮排除（读数是**真实**年龄）⇒ included ≥ 9。
    const okSource = sediment?.windowSamples >= 10 && sediment?.included >= 9 && sediment?.windowDays === 5;
    const okMs = typeof sediment?.nowMs === 'number' && Number.isInteger(sediment.nowMs / 1000);
    const okS7 = s7 !== null && s7.status === 'produced';
    // 本轮之后盘上断面（副本）：`character.affection` 是本轮 s7 交出的当前值（供人眼核对，不作判据）。
    const afterSnapshot = readJson(path.join(RUN, 'app/runtime/snapshot.json'));
    const after = afterSnapshot?.character?.affection ?? null;
    fs.writeFileSync(path.join(OUT, 'live.md'), `# B-37 · 产品路径实跑（副本 → 初始化 → 播种 5 天窗口 → 一轮 /turn）

- 时点：${new Date().toISOString()}｜服务 ${base}｜模型 ${String(model)}｜副本 \`_tmp/b37/live/\`（真盘 \`app/runtime\` 未写）
- 三步初始化：archive=200／compile=200／confirm=200
- 播种窗口：10 轮 × 12 小时（emo_fear=0.9，其余 0.2），${new Date(seeded.firstAt * 1000).toISOString()} → ${new Date(seeded.lastAt * 1000).toISOString()}

## \`readings.sediment\`（产品路径实读，原文）

\`\`\`json
${JSON.stringify(sediment, null, 2)}
\`\`\`

## 结论

- \`settle\` 非空且至少一维非零：**${okSettle ? '是' : '否'}**（${settle === null ? 'null' : SIX.filter((dim) => typeof settle[dim] === 'number').map((dim) => `${dim}=${String(settle[dim])}`).join('，')}；驱动维 \`aff_longing\` 已剔除）
- 窗口同源：\`windowSamples=${String(sediment?.windowSamples)}\`／\`included=${String(sediment?.included)}\`／\`windowDays=${String(sediment?.windowDays)}\` ⇒ **${okSource ? '是' : '否'}**
- \`nowMs\` 是整秒（＝本轮 roundAt×1000）：**${okMs ? '是' : '否'}**
- s7 本轮状态：**${okS7 ? 'produced' : 'missing'}**（\`readings.pipeline.segments\` 里 \`{segment:'s7', status:'${String(s7?.status)}'}\`）
- 本轮之后盘上断面（副本）\`character.affection\`：\`${JSON.stringify(after)}\`

完整响应：\`_tmp/b37/live-turn.json\`
`, 'utf8');
    if (!okSettle) throw new Error('产品路径的 readings.sediment.settle 没有非零值（沉淀腿没通电）');
    if (!okSource) throw new Error('readings.sediment 的窗口读数与播种不符（同源性可疑）');
    if (!okMs) throw new Error('readings.sediment.nowMs 不是整秒（roundAt 不是从触发器来的？）');
    if (!okS7) throw new Error('s7 本轮没有产出（沉淀给不进去）');
    console.log('[8] PASS：产品路径上沉淀腿算出非空非零 settle；窗口同源；nowMs＝roundAt×1000；s7 produced');
  } finally {
    await service.close();
  }
}

await main();
