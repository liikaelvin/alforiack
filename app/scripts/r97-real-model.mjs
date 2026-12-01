#!/usr/bin/env node
/**
 * app/scripts/r97-real-model.mjs —— 〔R97〕真模型复测：**单轮一条消息流**（请求 → 回执 → 台词）
 *
 * 环境：产品模型口 `cli/product-model.ts`（本机这一路真模型；key 由适配器读，本件**不打印、不落盘 key**）。
 *
 * 三组各跑一轮 `POST /turn`（同一句问题：`你还记得我们第一次见面吗`）：
 * ```
 * B  只给两帧（相隔久）      ⇒ need=true → 命中 2 帧 → 回执追加进同一条流（⑤ 的 B 组）
 * C  不给检索（forced-off）  ⇒ 零帧、只一次调用（⑤ 的 C 组；改前也是这条）
 * C2 库里绝无相关（正常模型判）⇒ need=true → 0 命中 → 「没有相关内容」回执追加进同一条流（R97 新增路径）
 * ```
 * 本件只**摆证据**：台词原文、**每次送模型的 system 与消息流**（角色／长度／顺序）、回执原文、读数。
 * 判定（R93／R95 判据）由人在 `_tmp/r97/abc.md` 写；本件不自己判「台词好不好」。
 *
 * 跑法（cwd＝工作区根；先 tsc 出 `app/dist`）：<node> app/scripts/r97-real-model.mjs
 */
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
const OUT = join(ROOT, '_tmp', 'r97');
mkdirSync(OUT, { recursive: true });
const dist = (file) => pathToFileURL(join(ROOT, 'app', 'dist', file)).href;
const readJsonAbs = (file) => JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/u, ''));
const seconds = () => Math.floor(Date.now() / 1000);
const SENTENCE = '你还记得我们第一次见面吗';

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
    { id: 'mem-b1', text: '她说过，第一次见面要等下雪。', at: 1762041600, lastAt: 1762041600, useCount: 0, activation: 0.9, memoryType: '情景' },
    { id: 'mem-b2', text: '三月十八那天，她在站台上站到很晚，雪落了一身；那天约的就是第一次见面。', at: 1773792000, lastAt: 1773792000, useCount: 0, activation: 0.9, memoryType: '情景' },
  ],
  atoms: [],
};

const { createProductModel } = await import(dist('cli/product-model.js'));
const inner = createProductModel({ nowMilliseconds: () => Date.now() });
const calls = [];
const llm = {
  async complete(request) {
    const startedAt = Date.now();
    const index = calls.length;
    // 〔R97〕每次调用的**整份输入**都要留（system ＋ 当时那条流）：① 的序列读数读的就是这里。
    const messages = (request.messages ?? []).map((row) => ({ role: row.role, content: String(row.content) }));
    calls.push({
      index, startedAt, ms: null, ok: null, error: null,
      chars: String(request.system ?? '').length + messages.reduce((sum, row) => sum + [...row.content].length, 0),
      systemChars: [...String(request.system ?? '')].length,
      messages,
      system: String(request.system ?? ''),
    });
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

const { buildAllRoutes } = await import(dist('adapters/ui-api-all.js'));
const { startLocalService } = await import(dist('adapters/local-service.js'));
const { createPluginHost } = await import(dist('core/plugin/index.js'));
const { buildSelfConfig } = await import(dist('cli/ui-shell-self.js'));
const { createHostHttpPost } = await import(dist('adapters/http-post.js'));

const SESSION_TOKEN = 'r97-session-token';
const post = createHostHttpPost();
const AXES = { S1: 40, S2: -30, S3: 20, S4: 50, S5: 60, S6: 35, S7: 25, S8: -45, P1: 70, P2: -40, P3: 20, P4: -20, P5: 30 };
const CLASS_ID = ['S1', 'S2', 'S3', 'S4', 'S5', 'S6', 'S7', 'S8'].map((key) => (AXES[key] > 0 ? 'R' : 'L')).join('');

async function runGroup(group) {
  const dir = join(OUT, 'sandbox', group.id);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(join(dir, 'app', 'runtime'), { recursive: true });
  cpSync(join(ROOT, 'app', 'data'), join(dir, 'app', 'data'), { recursive: true });
  cpSync(join(ROOT, 'app', 'src'), join(dir, 'app', 'src'), { recursive: true });
  writeFileSync(join(dir, 'app', 'runtime', 'memory.json'), `${JSON.stringify(group.library, null, 2)}\n`, 'utf8');
  process.chdir(dir);

  const clock = { now: () => ({ __kind: 'timestamp', epochSeconds: seconds() }) };
  const session = { archive: null, compileFingerprint: null, confirmedAtEpochSeconds: null };
  const T0 = seconds();
  const config = {
    host: createPluginHost({ nowEpochSeconds: () => clock.now().epochSeconds }),
    statePath: 'app/data/prompt-demo-state-a.json',
    irreversibleNotice: { text: '（R95 夹具；不参与判据）', frozenFile: 'team/spec-ui.md', frozenSha256: 'b7efcab8e411db1f9d6126d150dac95ace5c07ff08a5d39b97c6d469d11db48a' },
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
  const service = await startLocalService({ host: '127.0.0.1', port: 0, sessionToken: SESSION_TOKEN, pairingCode: 'r97-pair', routes });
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
    world: { sync: false, seed: `r97-${group.id}` },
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
  const groupCalls = calls.slice(callsBeforeTurn).map((row) => ({ ...row }));
  return {
    id: group.id,
    title: group.title,
    library: group.library.entries.map((entry) => ({ id: entry.id, text: entry.text })),
    retrievalConfig: group.retrievalLoop,
    init: steps.map(([name, response]) => ({ name, status: response.status })),
    status: turn.status,
    sentence: SENTENCE,
    response: turn.body?.result?.response ?? turn.body?.response ?? null,
    replySource: turn.body?.result?.replySource ?? turn.body?.replySource ?? null,
    reply: readings.reply ?? null,
    retrievalLoop: readings.retrievalLoop ?? null,
    turnCalls: groupCalls,
    error: bad.length === 0 ? null : turn.body,
  };
}

const GROUPS = [
  { id: 'B', title: 'B 只给两帧（命中 ⇒ 回执追加进同一条流）', library: LIBRARY_B, retrievalLoop: {} },
  { id: 'C', title: 'C 不给检索（forced-off；零帧不许声称记得）', library: LIBRARY_A, retrievalLoop: { decision: 'forced-off' } },
  { id: 'C2', title: 'C2 库里绝无相关（0 命中 ⇒ 「没有相关内容」回执追加进同一条流）', library: LIBRARY_A, retrievalLoop: {} },
];

/* 可选：`--only=C --times=5 --out=raw-c5.json`（只跑某组、跑 N 次；用于测真模型的分布，不挑单次结果）。 */
const argOf = (name) => process.argv.find((row) => row.startsWith(`--${name}=`))?.slice(name.length + 3) ?? null;
const ONLY = argOf('only');
const TIMES = Number(argOf('times') ?? '1');
const OUT_FILE = argOf('out') ?? 'abc-raw.json';
const plan = (ONLY === null ? GROUPS : GROUPS.filter((group) => group.id === ONLY)).flatMap((group) =>
  Array.from({ length: ONLY === null ? 1 : TIMES }, (_, index) => ({ ...group, id: ONLY === null ? group.id : `${group.id}${String(index + 1)}` })));

const results = [];
for (const group of plan) {
  const startedAt = seconds();
  console.log(`[R97] 跑 ${group.id}：${group.title}`);
  const result = await runGroup(group);
  result.wallSeconds = seconds() - startedAt;
  results.push(result);
  console.log(`  status=${String(result.status)}｜调用=${String(result.turnCalls.length)}（${String(result.turnCalls.reduce((sum, call) => sum + (call.ms ?? 0), 0))} ms）｜台词=${JSON.stringify(result.response)}`);
  if (result.retrievalLoop !== null) {
    console.log(`  检索词=${JSON.stringify(result.retrievalLoop.queries)}｜命中=${JSON.stringify(result.retrievalLoop.hitIds)}｜miss=${String(result.retrievalLoop.miss)}｜模型调用=${String(result.retrievalLoop.modelCalls)}`);
  }
  process.chdir(ROOT);
}

const raw = {
  generatedAt: seconds(),
  model: { source: 'cli/product-model.ts（DSH 配置那一路真模型）' },
  sentence: SENTENCE,
  groups: results,
};
writeFileSync(join(OUT, OUT_FILE), `${JSON.stringify(raw, null, 2)}\n`, 'utf8');

const bad = results.filter((result) => result.status !== 200);
console.log('');
console.log(`[R97] ${OUT_FILE} ⇒ _tmp/r97/${OUT_FILE}`);
console.log(`  200：${results.filter((r) => r.status === 200).map((r) => r.id).join('／') || '（无）'}｜非 200：${bad.map((r) => `${r.id}:${String(r.status)}`).join('／') || '（无）'}`);
if (bad.length > 0) {
  console.error(`R97 REAL MODEL FAIL：有组不是 200`);
  process.exit(1);
}
console.log('R97 REAL MODEL PASS（三组 /turn 全 200；判定由人写）');
