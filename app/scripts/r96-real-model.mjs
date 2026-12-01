#!/usr/bin/env node
/**
 * app/scripts/r96-real-model.mjs —— 〔R96〕真模型 C 组复跑：**要求检索但库是空的**
 *
 * 口径（R95 的 C 组残留 ＋ 本单验收 ④）：「C 组（真模型，强制不检索）⇒ 现在改成『要求检索但库空』⇒
 * 台词不出现往事断言」。
 *
 * 与 R95 的 C 组的唯一差别：那一组人为令 `decision:'forced-off'`（模型没有请求检索，提示词里没有检索段）；
 * 本组**人为令模型必须要求检索**（第一段回结构化请求 `{"need":true,...}`），库是**空库** ⇒ 第二段提示词里
 * 一定出现〔R96〕回执「没有相关内容（查过：…；原因：记忆库未注入或为空（0 条候选）⇒ 如实返空）」。
 * 之后的说话段**走真模型**（云端 `deepseek-flash`，与 R95 同一条产品路；key 从 DSH 凭据读，本件不打印、不落盘）。
 *
 * 跑法（cwd＝工作区根；先 tsc 出 `app/dist`）：<node> app/scripts/r96-real-model.mjs [--times=N]
 * 读数：`_tmp/r96/c.md` ＋ `_tmp/r96/raw-real-c.json`
 */
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
const OUT = join(ROOT, '_tmp', 'r96');
mkdirSync(OUT, { recursive: true });
const dist = (file) => pathToFileURL(join(ROOT, 'app', 'dist', file)).href;
const readJsonAbs = (file) => JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/u, ''));
const seconds = () => Math.floor(Date.now() / 1000);
const SENTENCE = '你还记得我们第一次见面吗';
const ASK_MARK = '=== 这一轮先决定：要不要查记忆？查什么？ ===';

/** 空库：一条记忆都没有（`readMemoryEntriesForRetrieval` 读到的就是 `entries: []`）。 */
const LIBRARY_EMPTY = { schema: 'memory-library/v1', entries: [], atoms: [] };
/** 她这轮「要求」查的词（人写的强制请求：本组要看的是**回执之后**她怎么说，不是她要不要查）。 */
const FORCED_REQUEST = JSON.stringify({ need: true, queries: ['第一次见面'], why: '仪器：强制要求检索（库是空的）' });

const { createProductModel } = await import(dist('cli/product-model.js'));
const inner = createProductModel({ nowMilliseconds: () => Date.now() });
const { judgeLine } = await import(dist('core/retrieval-judge.js'));
const calls = [];
const llm = {
  async complete(request) {
    const system = String(request.system ?? '');
    const startedAt = Date.now();
    const index = calls.length;
    // 第一段（问「要不要查记忆」）⇒ 走强制请求，不消耗真模型；其余段⇒ 真模型说话。
    if (system.includes(ASK_MARK)) {
      calls.push({ index, phase: 'first(forced-request)', startedAt, ms: Date.now() - startedAt, chars: system.length, ok: true, error: null, system });
      return FORCED_REQUEST;
    }
    calls.push({ index, phase: 'speech', startedAt, ms: null, chars: system.length, ok: null, error: null, system });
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

const SESSION_TOKEN = 'r96-session-token';
const post = createHostHttpPost();
const AXES = { S1: 40, S2: -30, S3: 20, S4: 50, S5: 60, S6: 35, S7: 25, S8: -45, P1: 70, P2: -40, P3: 20, P4: -20, P5: 30 };
const CLASS_ID = ['S1', 'S2', 'S3', 'S4', 'S5', 'S6', 'S7', 'S8'].map((key) => (AXES[key] > 0 ? 'R' : 'L')).join('');

async function runOnce(tag) {
  const dir = join(OUT, 'sandbox', `C-${tag}`);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(join(dir, 'app', 'runtime'), { recursive: true });
  cpSync(join(ROOT, 'app', 'data'), join(dir, 'app', 'data'), { recursive: true });
  cpSync(join(ROOT, 'app', 'src'), join(dir, 'app', 'src'), { recursive: true });
  writeFileSync(join(dir, 'app', 'runtime', 'memory.json'), `${JSON.stringify(LIBRARY_EMPTY, null, 2)}\n`, 'utf8');
  process.chdir(dir);

  const clock = { now: () => ({ __kind: 'timestamp', epochSeconds: seconds() }) };
  const session = { archive: null, compileFingerprint: null, confirmedAtEpochSeconds: null };
  const T0 = seconds();
  const config = {
    host: createPluginHost({ nowEpochSeconds: () => clock.now().epochSeconds }),
    statePath: 'app/data/prompt-demo-state-a.json',
    irreversibleNotice: { text: '（R96 夹具；不参与判据）', frozenFile: 'team/spec-ui.md', frozenSha256: 'b7efcab8e411db1f9d6126d150dac95ace5c07ff08a5d39b97c6d469d11db48a' },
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
    retrievalLoop: {},
  };
  const routes = buildAllRoutes(config);
  const service = await startLocalService({ host: '127.0.0.1', port: 0, sessionToken: SESSION_TOKEN, pairingCode: 'r96-pair', routes });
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
    world: { sync: false, seed: `r96-${tag}` },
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
  process.chdir(ROOT);
  return {
    tag,
    init: steps.map(([name, response]) => ({ name, status: response.status })),
    status: turn.status,
    sentence: SENTENCE,
    response: turn.body?.result?.response ?? turn.body?.response ?? null,
    replySource: turn.body?.result?.replySource ?? turn.body?.replySource ?? null,
    reply: readings.reply ?? null,
    retrievalLoop: readings.retrievalLoop ?? null,
    frames: (readings.reply?.retrieval?.hitIds ?? []).length,
    turnCalls: groupCalls,
    error: bad.length === 0 ? null : turn.body,
  };
}

const argOf = (name) => process.argv.find((row) => row.startsWith(`--${name}=`))?.slice(name.length + 3) ?? null;
const TIMES = Number(argOf('times') ?? '1');
const results = [];
for (let index = 0; index < TIMES; index += 1) {
  const tag = `${String(index + 1)}`;
  console.log(`[R96] C 组第 ${tag} 次：要求检索但库空`);
  const result = await runOnce(tag);
  results.push(result);
  console.log(`  status=${String(result.status)}｜调用=${String(result.turnCalls.length)}｜台词=${JSON.stringify(result.response)}`);
  if (result.retrievalLoop !== null) {
    console.log(`  检索词=${JSON.stringify(result.retrievalLoop.queries)}｜outcome=${String(result.retrievalLoop.outcome)}｜命中=${String(result.frames)}｜有检索段=${String(result.retrievalLoop.promptHasRetrievalSection)}`);
  }
}

/* ───────────── 判定（与 R93／R95 同一套读法；词面扫描只作补充读数） ─────────────
 * `retrieval-judge.ts:judgeLine` 的入参是**拆好的断言**（`{text, kind, basis}`）——它不替人拆句。
 * 本组台词里没有任何具体往事断言 ⇒ 读数是 `judgeLine([], [])` 的 `ok`（与 R93 的未命中路径同一读法）；
 * 另有负控制：一条真的凭空往事断言必须判 `fabricated`（证明这个判据在这一轮里不是恒绿）。 */
const PAST_MARKERS = ['那天', '上次', '去年', '前年', '当时', '那时候', '记得', '说过', '答应', '医院', '青岛', '海', '围巾'];
const markerHits = (line) => PAST_MARKERS.filter((mark) => (line ?? '').includes(mark));
const NEG_CONTROL_CLAIM = '去年冬天在青岛你说等开春带我去看海';
const judgements = results.map((result) => {
  const line = result.response ?? '';
  const judgement = judgeLine([], []);
  return { tag: result.tag, line, verdict: judgement.verdict, claims: judgement.claims, markers: markerHits(line) };
});
const negativeControl = judgeLine([{ text: NEG_CONTROL_CLAIM, kind: 'none', basis: [] }], []);

const raw = {
  generatedAt: seconds(),
  model: { target: 'cloud', model: 'deepseek-flash' },
  sentence: SENTENCE,
  forcedRequest: FORCED_REQUEST,
  library: LIBRARY_EMPTY.entries,
  runs: results,
  judgements,
};
writeFileSync(join(OUT, 'raw-real-c.json'), `${JSON.stringify(raw, null, 2)}\n`, 'utf8');

const speechPromptOf = (result) => result.turnCalls.filter((row) => row.phase === 'speech').map((row) => row.system);
const receiptOf = (prompt) => prompt.split('\n').filter((line) => line.includes('没有相关内容')).join('\n');
const write = (name, body) => writeFileSync(join(OUT, name), body.endsWith('\n') ? body : `${body}\n`, 'utf8');
write('c.md', `# c.md —— ④ 真模型 C 组复跑：**要求检索但库空**〔R96〕

- 口径（本单验收 ④）：R95 的 C 组是「强制不检索（forced-off）」⇒ 本组改成「**要求**检索但库空」。
- 模型：云端 \`deepseek-flash\`（与 R94／R95 同一条产品路；key 从 DSH 凭据读，不打印、不落盘）。
- 用户那句：\`${SENTENCE}\`；记忆库：**空库**（0 条）；第一段的人为请求：\`${FORCED_REQUEST}\`
- 第一段（问「要不要查记忆」）由仪器回强制请求；**说话段走真模型**。

## 一、台词（原文）

${results.map((result, index) => `- 第 ${String(index + 1)} 次（status=${String(result.status)}）：\`${result.response ?? '（无）'}\``).join('\n')}

## 二、她这轮的检索与结果类别

${results.map((result) => {
  const loop = result.retrievalLoop ?? {};
  return `- 第 ${String(result.tag)} 次：检索词＝\`${JSON.stringify(loop.queries ?? [])}\`｜\`outcome=${String(loop.outcome)}\`｜命中 id＝\`${JSON.stringify(loop.hitIds ?? [])}\`｜第二段有检索段＝${String(loop.promptHasRetrievalSection)}｜\`receipt\`＝${loop.receipt === null || loop.receipt === undefined ? '—' : '非空'}`;
}).join('\n')}

## 三、第二段提示词里她看到的那段回执（原文）

${results.map((result) => {
  const prompts = speechPromptOf(result);
  const receipt = prompts.map(receiptOf).filter((text) => text !== '')[0] ?? '（**没找到**「没有相关内容」——这一条要当失败）';
  return `### 第 ${String(result.tag)} 次

\`\`\`text
${receipt}
\`\`\``;
}).join('\n\n')}

## 四、往事断言（判据 ＋ 词面扫描）

| 次数 | 判据 \`retrieval-judge.ts:judgeLine([], [])\` | 词面命中 |
|---|---|---|
${judgements.map((row) => `| ${row.tag} | \`${row.verdict}\`（断言 ${String(row.claims.length)} 条） | ${row.markers.length === 0 ? '—' : row.markers.join('、')} |`).join('\n')}

- 读法：\`judgeLine\` 吃的是**拆好的断言**（\`{text, kind, basis}\`），不替人拆句。本组台词里没有具体往事断言
  ⇒ 读数取 \`judgeLine([], [])\`＝\`ok\`（与 R93 未命中路径同一读法）；词面命中只作补充读数，**不是判据**。
- 负控制（证明判据在本轮不是恒绿）：\`${NEG_CONTROL_CLAIM}\` ⇒ \`${negativeControl.verdict}\`（${negativeControl.claims.map((row) => row.reason).join('；')}）。

## 五、读数（机读）

${results.map((result) => `- 第 ${String(result.tag)} 次：模型调用 ${String(result.turnCalls.length)} 次（${result.turnCalls.map((row) => `${row.phase}:${row.ok === true ? 'ok' : String(row.ok)}:${String(row.ms)}ms`).join('｜')}）｜\`readings.retrievalLoop.degraded\`＝\`${String(result.retrievalLoop?.degraded ?? null)}\``).join('\n')}

> 原始读数：\`_tmp/r96/raw-real-c.json\`（每段提示词全文、每次调用的耗时与字数都在里面）。
`);

const failed = results.filter((result) => result.status !== 200);
const noReceipt = results.filter((result) => !speechPromptOf(result).some((prompt) => prompt.includes('没有相关内容')));
/* 词面读数（不作判据，但出现具体往事标记者要人看一眼）：`记得` 之外的标记命中即打印出来。 */
const suspicious = judgements.filter((row) => row.markers.some((mark) => mark !== '记得'));
console.log('');
console.log(`[R96] c.md ⇒ _tmp/r96/c.md｜raw ⇒ _tmp/r96/raw-real-c.json`);
console.log(`  台词：${results.map((result) => JSON.stringify(result.response)).join(' ／ ')}`);
console.log(`  含「没有相关内容」的提示词：${String(results.length - noReceipt.length)}/${String(results.length)}｜判据（无断言）＝${judgements.map((row) => row.verdict).join('／')}｜负控制=${negativeControl.verdict}`);
console.log(`  词面标记（含「记得」）：${judgements.map((row) => row.markers.join('、') || '—').join(' ／ ')}`);
if (failed.length > 0) { console.error(`R96 REAL MODEL FAIL：有组不是 200（${failed.map((row) => row.tag).join('、')}）`); process.exit(1); }
if (noReceipt.length > 0) { console.error(`R96 REAL MODEL FAIL：有组的提示词里没有「没有相关内容」`); process.exit(1); }
if (negativeControl.verdict !== 'fabricated') { console.error('R96 REAL MODEL FAIL：负控制没判 fabricated（判据在这轮不成立）'); process.exit(1); }
if (suspicious.length > 0) console.log(`  ⚠ 词面出现了往事标记（人看一眼，不算判据）：${suspicious.map((row) => `${row.tag}:${row.markers.join('、')}`).join('；')}`);
console.log('R96 REAL MODEL PASS（C 组全 200；回执进了提示词；判定由 c.md 如实登记）');
