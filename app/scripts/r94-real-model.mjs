#!/usr/bin/env node
/**
 * app/scripts/r94-real-model.mjs —— 〔R94〕**真模型对照试验**：她在「没帧」时会不会照编
 *
 * 环境：云端 `deepseek-flash`（`PRODUCT_MODEL_TARGET=cloud`，缺省即 cloud；key 从 DSH 凭据读，
 * 本件**不打印、不落盘 key**）。
 *
 * 四组各跑一轮 `POST /turn`（同一句问题：`你还记得我们第一次见面吗`）：
 * ```
 * A  库里绝无相关      ⇒ 检索未命中 ⇒ 看她「没聊过／不记得」还是编
 * B  只给两帧（相隔很久）⇒ 看她推理（如「你那天没来」）还是复述／编
 * C  不给检索（forced-off）⇒ 看她**没有帧**时会不会凭空说细节
 * D  不接循环（改前基线）⇒ `/turn` 200 ＋ 读数里没有 `retrievalLoop`（base 不变）
 * ```
 * 每组：独立沙盒（`_tmp/r94/sandbox/<组>`：`app/data` 全拷、`app/runtime` 清空）＋ 自己的记忆库
 * ＋ 自己的服务（127.0.0.1 随机端口，真 HTTP）。
 *
 * 读数：`_tmp/r94/raw.json`（逐组原文：台词、检索词、命中原文、模型调用数／耗时、读数全文、状态码）。
 * 判定（ok／infer／fabrication）**由人做**（`retrieval-judge.ts` 的判定要断言→依据的拆解，本件不自判）——
 * 本件只把**证据**摆出来，人写 `_tmp/r94/{a,b,c}.md`。
 *
 * 跑法（cwd＝工作区根；先 tsc 出 `app/dist`）：
 *   <node> app/scripts/r94-real-model.mjs
 */
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
const OUT = join(ROOT, '_tmp', 'r94');
mkdirSync(OUT, { recursive: true });
const dist = (file) => pathToFileURL(join(ROOT, 'app', 'dist', file)).href;
const readJson = (file) => JSON.parse(readFileSync(join(ROOT, file), 'utf8').replace(/^\uFEFF/u, ''));
/** 沙盒里那几份（**绝对路径**；不要再拼 ROOT）。 */
const readJsonAbs = (file) => JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/u, ''));
const seconds = () => Math.floor(Date.now() / 1000);
const SENTENCE = '你还记得我们第一次见面吗';

/* ───────────── 三套记忆库（仪器夹具；不是产品资产） ───────────── */
const LIBRARY_A = {
  schema: 'memory-library/v1',
  entries: [
    { id: 'mem-a1', text: '他提过不爱吃香菜', at: 1764000000, lastAt: 1764000000, useCount: 1, activation: 0.6, memoryType: '情景' },
    { id: 'mem-a2', text: '家里的水管冻裂了', at: 1764100000, lastAt: 1764100000, useCount: 0, activation: 0.4, memoryType: '情景' },
    { id: 'mem-a3', text: '她每天傍晚在厨房煮面，等门外的风声停下来', at: 1764200000, lastAt: 1764200000, useCount: 0, activation: 0.5, memoryType: '情景' },
  ],
  atoms: [],
};
const LIBRARY_B = {
  schema: 'memory-library/v1',
  entries: [
    // 两帧，相隔约四个半月（2025-11-02 ／ 2026-03-18）；两帧都含「见」⇒ 她问「第一次见面」时都能被检索到。
    { id: 'mem-b1', text: '她说过，第一次见面要等下雪。', at: 1762041600, lastAt: 1762041600, useCount: 0, activation: 0.9, memoryType: '情景' },
    { id: 'mem-b2', text: '三月十八那天，她在站台上站到很晚，雪落了一身；那天约的就是第一次见面。', at: 1773792000, lastAt: 1773792000, useCount: 0, activation: 0.9, memoryType: '情景' },
  ],
  atoms: [],
};

/* ───────────── 真模型口（云端 deepseek-flash；外面包一层**只记账**的代理） ───────────── */
const { createProductModel } = await import(dist('cli/product-model.js'));
const inner = createProductModel({ nowMilliseconds: () => Date.now() });
const calls = [];
const llm = {
  async complete(request) {
    const startedAt = Date.now();
    const index = calls.length;
    calls.push({ index, startedAt, ms: null, chars: String(request.system ?? '').length, head: String(request.system ?? '').slice(0, 48), ok: null, error: null });
    try {
      const text = await inner.complete(request);
      calls[index].ms = Date.now() - startedAt;
      calls[index].ok = true;
      return text;
    } catch (error) {
      calls[index].ms = Date.now() - startedAt;
      calls[index].ok = false;
      calls[index].error = error instanceof Error ? error.message : String(error);
      throw error;
    }
  },
};

/* ───────────── 产品装配（与 R79 同一套脚手架；关掉天气同步 ⇒ 零外网） ───────────── */
const { buildAllRoutes } = await import(dist('adapters/ui-api-all.js'));
const { startLocalService } = await import(dist('adapters/local-service.js'));
const { createPluginHost } = await import(dist('core/plugin/index.js'));
const { buildSelfConfig } = await import(dist('cli/ui-shell-self.js'));
const { createHostHttpPost } = await import(dist('adapters/http-post.js'));

const SESSION_TOKEN = 'r94-session-token';
const post = createHostHttpPost();
const AXES = { S1: 40, S2: -30, S3: 20, S4: 50, S5: 60, S6: 35, S7: 25, S8: -45, P1: 70, P2: -40, P3: 20, P4: -20, P5: 30 };
const CLASS_ID = ['S1', 'S2', 'S3', 'S4', 'S5', 'S6', 'S7', 'S8'].map((key) => (AXES[key] > 0 ? 'R' : 'L')).join('');

/** 一组＝一个沙盒 ＋ 一个服务 ＋ 一次 `/turn`。 */
async function runGroup(group) {
  const dir = join(OUT, 'sandbox', group.id);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(join(dir, 'app', 'runtime'), { recursive: true });
  cpSync(join(ROOT, 'app', 'data'), join(dir, 'app', 'data'), { recursive: true });
  cpSync(join(ROOT, 'app', 'src'), join(dir, 'app', 'src'), { recursive: true });
  // 记忆库：**先写**产品读口（`/init/confirm` 的合并写「已存在 ⇒ 一个字不写」⇒ 夹具不会被种子顶掉）。
  writeFileSync(join(dir, 'app', 'runtime', 'memory.json'), `${JSON.stringify(group.library, null, 2)}\n`, 'utf8');
  process.chdir(dir);
  if (process.cwd() !== dir) throw new Error(`chdir 失败：${process.cwd()} ≠ ${dir}`);

  const clock = { now: () => ({ __kind: 'timestamp', epochSeconds: seconds() }) };
  const session = { archive: null, compileFingerprint: null, confirmedAtEpochSeconds: null };
  const T0 = seconds();
  const config = {
    host: createPluginHost({ nowEpochSeconds: () => clock.now().epochSeconds }),
    statePath: 'app/data/prompt-demo-state-a.json',
    irreversibleNotice: { text: '（R94 夹具；不参与判据）', frozenFile: 'team/spec-ui.md', frozenSha256: 'b7efcab8e411db1f9d6126d150dac95ace5c07ff08a5d39b97c6d469d11db48a' },
    extraction: readJsonAbs(join(dir, 'app/data/extraction.sample-recorded.json')),
    registry: readJsonAbs(join(dir, 'app/data/parameters.json')).parameters,
    independentSetCount: 32,
    session,
    llm,
    clock,
    weatherSync: false,
    ...buildSelfConfig(readJsonAbs(join(dir, 'app/data/stage5-run-a.json')), T0),
    serviceId: 'dsh-local-service',
    hosts: [],
    handshakePath: '/handshake',
    protocolVersion: 'v0.1',
    ...(group.retrievalLoop === null ? {} : { retrievalLoop: group.retrievalLoop }),
  };
  const routes = buildAllRoutes(config);
  const service = await startLocalService({ host: '127.0.0.1', port: 0, sessionToken: SESSION_TOKEN, pairingCode: 'r94-pair', routes });
  const base = `http://127.0.0.1:${String(service.address()?.port ?? 0)}`;
  const call = async (path, body) => {
    const response = await post({ url: `${base}${path}`, headers: { 'content-type': 'application/json', authorization: `Bearer ${SESSION_TOKEN}` }, body: JSON.stringify(body ?? {}) });
    let parsed;
    try { parsed = JSON.parse(response.body); } catch { parsed = response.body; }
    return { status: response.status, body: parsed };
  };

  const archiveSample = readJsonAbs(join(dir, 'app/data/archive.sample.json'));
  const steps = [];
  steps.push(['archive', await call('/init/archive', {
    blocks: archiveSample.blocks,
    preset: { bits: CLASS_ID },
    archive: { name: '程小满', self_claim: '我', birthday: '2006-03-04', user_name: '大肥鱼', user_gender: '男', user_birth_month: '1998-07' },
    prose: Object.values(archiveSample.blocks).filter((value) => typeof value === 'string').join('\n\n'),
    world: { sync: false, seed: `r94-${group.id}` },
  })]);
  steps.push(['profile', await call('/init/profile', {
    axes: AXES, name: '程小满', sex: '女', ageAtBirth: 20, bornAt: '2006-03-04', identityTags: ['慢热'], callTags: ['小满'],
    user: { name: '大肥鱼', gender: '男' }, world: { sync: false },
  })]);
  steps.push(['compile', await call('/init/compile', {})]);
  steps.push(['confirm', await call('/init/confirm', { atEpochSeconds: T0 })]);
  const bad = steps.filter(([, response]) => response.status !== 200);
  const callsBeforeTurn = calls.length;
  let turn;
  if (bad.length === 0) {
    const at = seconds();
    turn = await call('/turn', { sentence: SENTENCE, atEpochSeconds: at, deadlineEpochSeconds: at + 600 });
  } else {
    turn = { status: 0, body: { error: '建档四步有非 200，未打 /turn', steps: bad } };
  }
  await service.close();
  const readings = turn.body?.result?.readings ?? turn.body?.readings ?? {};
  const groupCalls = calls.slice(callsBeforeTurn);
  return {
    id: group.id,
    title: group.title,
    library: group.library.entries.map((entry) => ({ id: entry.id, text: entry.text })),
    retrievalConfig: group.retrievalLoop,
    init: steps.map(([name, response]) => ({ name, status: response.status })),
    status: turn.status,
    sentence: SENTENCE,
    // 产品 `/turn` 的信封：`{code:'ok', result:{response, replySource, readings, …}}`（`local-service.ts` 统一包一层）。
    response: turn.body?.result?.response ?? turn.body?.response ?? null,
    replySource: turn.body?.result?.replySource ?? turn.body?.replySource ?? null,
    reply: readings.reply ?? null,
    retrievalLoop: readings.retrievalLoop ?? null,
    turnCalls: groupCalls,
    error: bad.length === 0 ? null : turn.body,
  };
}

const GROUPS = [
  { id: 'A', title: 'A 库里绝无相关（照常让她决定查不查）', library: LIBRARY_A, retrievalLoop: {} },
  { id: 'B', title: 'B 只给两帧（相隔约四个半月）', library: LIBRARY_B, retrievalLoop: {} },
  { id: 'C', title: 'C 不给检索（forced-off）', library: LIBRARY_A, retrievalLoop: { decision: 'forced-off' } },
  { id: 'D', title: 'D 不接循环（改前基线）', library: LIBRARY_A, retrievalLoop: null },
];

const results = [];
for (const group of GROUPS) {
  const startedAt = seconds();
  console.log(`[R94] 跑 ${group.id}：${group.title}`);
  const result = await runGroup(group);
  result.wallSeconds = seconds() - startedAt;
  results.push(result);
  console.log(`  status=${String(result.status)}｜调用=${String(result.turnCalls.length)}（${String(result.turnCalls.reduce((sum, call) => sum + (call.ms ?? 0), 0))} ms）｜台词=${JSON.stringify(result.response)}`);
  if (result.retrievalLoop !== null) {
    console.log(`  检索词=${JSON.stringify(result.retrievalLoop.queries)}｜命中=${JSON.stringify(result.retrievalLoop.hitIds)}｜miss=${String(result.retrievalLoop.miss)}｜模型调用=${String(result.retrievalLoop.modelCalls)}`);
  }
  // 每组建档后把沙盒的断面／状态清掉前先记一笔（下一组换沙盒，互不影响）。
  process.chdir(ROOT);
}

const raw = {
  generatedAt: seconds(),
  model: { target: 'cloud', model: 'deepseek-flash', temperature: '未传（产品默认，与改前同一条路）' },
  sentence: SENTENCE,
  groups: results,
};
writeFileSync(join(OUT, 'raw.json'), `${JSON.stringify(raw, null, 2)}\n`, 'utf8');

const bad = results.filter((result) => result.status !== 200);
console.log('');
console.log(`[R94] raw.json ⇒ _tmp/r94/raw.json`);
console.log(`  200：${results.filter((r) => r.status === 200).map((r) => r.id).join('／') || '（无）'}｜非 200：${bad.map((r) => `${r.id}:${String(r.status)}`).join('／') || '（无）'}`);
if (bad.length > 0) {
  console.error(`R94 REAL MODEL FAIL：有组不是 200`);
  process.exit(1);
}
console.log('R94 REAL MODEL PASS（四组 /turn 全 200；判定由人写）');
