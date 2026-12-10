#!/usr/bin/env node
/**
 * app/scripts/h190-encoder-wire-check.mjs —— H190「七数编码器接入情绪链路」的读数探针。
 *
 * 判据面（**真服务**只在探针自己起停的 `127.0.0.1:8093` 上；不调任何云端、不写产品态）：
 *   T1 端到端 ｜一句中文 ⇒ s5 产出七数（source='local'、d_acceptance=0、undetermined 含它）⇒ s6 九维推进
 *            ｜⇒ `emo_arousal=max(九维)` 与**手算**严格相等；s3 行／ctx.derived／result.emotion9 三处同一个数。
 *   T2 失败必报｜服务未启动（关闭端口、无预录回复）⇒ `runPipeline` reject；原文点名 s5／完整 URL／ECONNREFUSED。
 *   T3 延迟    ｜预热 5 句后 100 次**完整 HTTP 往返**（mean／p95／max 均须 ≤30ms）；负控制：max=30.001 的统计必须抛。
 *   T4 确定性 ｜同句两次响应**原始字节**逐字节相等（sha256）；重启服务后再打同句仍相等；负控制：改一位数字必须抛。
 *   T5 恒 0    ｜连续 20 句 `d_acceptance===0` 且 `undetermined` 精确 `['d_acceptance']`；负控制：假服务返 0.01 必须抛。
 *   T6 旧路    ｜无本地入口 ⇒ 旧 reply 走 `source='cloud'`；本地断＋有 reply ⇒ 走 cloud 且带 `fallbackReason`；
 *            ｜两者都无 ⇒ s5 missing；假服务坏形状（漏 undetermined）⇒ 客户端点名抛、s6 不推进。
 *
 * 用法：node app/scripts/h190-encoder-wire-check.mjs [--keep-service]
 * 退出码：0＝全 PASS；1＝有 FAIL；2＝环境缺件（模型／语料／dist）。
 * 前置：node app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
process.chdir(ROOT);
const dist = (p) => pathToFileURL(path.join(ROOT, 'app', 'dist', p)).href;
const PYTHON = process.env.DSH_PYTHON ?? 'python';
const PORT = Number(process.env.DSH_EMOTION_DELTA_PORT ?? '8093');
const BASE_URL = `http://127.0.0.1:${PORT}`;
const DEAD_URL = 'http://127.0.0.1:8099'; // 探针不监听这个端口（判据②）
const FAKE_PORT = 8098;
const KEEP = process.argv.includes('--keep-service');

for (const need of [path.join(ROOT, 'app', 'dist', 'core', 'appraisal-delta-local.js'), path.join(ROOT, 'app', 'scripts', 'emotion-delta-serve.py'), path.join(ROOT, '_models', 'emotion-delta-v2', 'head.safetensors')]) {
  if (!fs.existsSync(need)) { console.error(`MISSING ${need}`); process.exit(2); }
}

const results = [];
const check = (name, cond, detail) => {
  results.push({ name, ok: Boolean(cond) });
  console.log(`${cond ? 'PASS' : 'FAIL'} ${name}${detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`);
};
const reading = (name, value) => console.log(`READ ${name} ${JSON.stringify(value)}`);

const { runPipeline } = await import(dist('core/pipeline.js'));
const { inferAppraisalDeltaLocal, AppraisalDeltaLocalError } = await import(dist('core/appraisal-delta-local.js'));
const { EMOTION9_PERSISTENT, PULL_PAIRS } = await import(dist('core/emotion9.js'));
const { shapeOf } = await import(dist('core/perception/world-shape.js'));
const { NEUTRAL_EXPRESSION_BASELINE } = await import(dist('core/expression-derivation.js'));
const { TurnContext } = await import(dist('core/turn-context.js'));

// ── 夹具（全部读数据件；coeffs=1 **仅本探针夹具**，不是产品系数）────────────────────
const DATA = (file) => JSON.parse(fs.readFileSync(path.join(ROOT, 'app', 'data', file), 'utf8'));
const s4 = DATA('s4-defaults.json');
const resting = Object.fromEntries(s4.rows.filter((r) => r.classId === 'C1' && typeof r.paramId === 'string' && r.paramId.startsWith('emo_')).map((r) => [r.paramId, r.value]));
const coeffs = Object.fromEntries(EMOTION9_PERSISTENT.map((dim) => [dim, 1]));
const FIXTURE_DIR = path.join(ROOT, '_tmp', 'h190');
fs.mkdirSync(FIXTURE_DIR, { recursive: true });
const MEMORY_FILE = path.join(FIXTURE_DIR, 'memory.json');
fs.writeFileSync(MEMORY_FILE, JSON.stringify({ schema: 'memory-library/v1', entries: [] }), 'utf8');
const CLOCK = { now: () => ({ __kind: 'timestamp', epochSeconds: 1700000000 }) };
const SENTENCE = '你今天怎么这么晚才回我。';

function deps(extra = {}) {
  const ctx = new TurnContext(2, { sentence: SENTENCE, atEpochSeconds: 1700000000, what: `用户说：${SENTENCE}`, speaker: 'user', userName: '用户', weather: '晴', daypart: '清晨' }, 'h190-wire');
  return { clock: CLOCK, readSide: { memoryFile: MEMORY_FILE }, bandwidth: { memoryCandidates: 40 }, ctx, ...extra };
}
function snapOf(sentence = SENTENCE) {
  return {
    sentence,
    deadline: { __kind: 'timestamp', epochSeconds: 1700000600 },
    worldShape: { shape: shapeOf('山地', '孤居'), seed: 'h190-wire-check' },
    worldBlock: { section: '山里的清晨，门外的雾还没散。', weather: '晴' },
    state: { emotion: Object.fromEntries(EMOTION9_PERSISTENT.map((dim) => [dim, resting[dim]])), expression: NEUTRAL_EXPRESSION_BASELINE },
    emotion9: { state: { levels: Object.freeze({ ...resting }), instantSurprise: null }, coeffs },
  };
}
const handArousal = (delta) => {
  const levels = PULL_PAIRS.map(([key, dim]) => Math.min(1, Math.max(0, resting[dim] + delta[key] * 1)));
  return Math.max(...levels, ...(delta.surprise === null ? [] : [delta.surprise]));
};
const throws = async (fn) => { try { await fn(); return null; } catch (error) { return error; } };
const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const postRaw = async (text, base = BASE_URL) => {
  const response = await fetch(`${base}/infer`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text }) });
  return { status: response.status, body: await response.text() };
};

// ── 服务生命周期（探针自己起停；不依赖外部常驻进程）────────────────────────────────
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let child = null;
async function startService() {
  child = spawn(PYTHON, [path.join(ROOT, 'app', 'scripts', 'emotion-delta-serve.py')], {
    cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true,
    env: { ...process.env, DSH_EMOTION_DELTA_HOST: '127.0.0.1', DSH_EMOTION_DELTA_PORT: String(PORT) },
  });
  let stderr = '';
  child.stderr.on('data', (chunk) => { stderr += String(chunk); });
  for (let i = 0; i < 300; i += 1) {
    if (child.exitCode !== null) throw new Error(`服务启动即退出（code=${child.exitCode}）：${stderr.slice(-1200)}`);
    try {
      const probe = await postRaw('你好');
      if (probe.status === 200) return;
    } catch { /* 还没监听 */ }
    await sleep(200);
  }
  throw new Error(`服务在 60s 内未就绪：${stderr.slice(-1200)}`);
}
async function stopService() {
  if (child === null) return;
  const dying = child;
  child = null;
  dying.kill();
  for (let i = 0; i < 100 && dying.exitCode === null; i += 1) await sleep(50);
  if (dying.exitCode === null) dying.kill('SIGKILL');
  await sleep(200);
}
const cleanup = async () => { if (!KEEP) await stopService(); };

// ── 语料：H184 test 句（与 H184 延迟／确定性同一批句子）─────────────────────────────
const MIX = path.join(ROOT, '_tmp', 'h184', 'data', 'mixed.jsonl');
const SPLIT = path.join(ROOT, '_tmp', 'h184', 'data', 'split.json');
if (!fs.existsSync(MIX) || !fs.existsSync(SPLIT)) { console.error('MISSING _tmp/h184/data（mixed.jsonl／split.json）'); process.exit(2); }
const textById = new Map();
for (const line of fs.readFileSync(MIX, 'utf8').split('\n')) {
  if (line.trim() === '') continue;
  const row = JSON.parse(line);
  textById.set(row.id, row.text);
}
const TEST_SENTENCES = JSON.parse(fs.readFileSync(SPLIT, 'utf8')).test_ids.map((id) => textById.get(id)).filter((text) => typeof text === 'string');
if (TEST_SENTENCES.length < 105) { console.error(`TEST CORPUS TOO SMALL ${TEST_SENTENCES.length}`); process.exit(2); }

try {
  await startService();

  // ── T1 端到端：一句中文 ⇒ s5 七数 ⇒ s6 九维 ⇒ emo_arousal=max(九维) ──────────────
  const t1Deps = deps({ appraisalDeltaLocal: { baseUrl: BASE_URL, timeoutMs: 100 } });
  const run = await runPipeline(t1Deps, snapOf());
  const s5 = run.readings['s5']; const s6 = run.readings['s6']; const s3 = run.readings['s3'];
  const delta = s5.status === 'produced' ? s5.value.delta : undefined;
  reading('T1 句子', SENTENCE);
  reading('T1 s5', s5.status === 'produced' ? { delta: s5.value.delta, source: s5.value.source, undetermined: s5.value.undetermined, fallbackReason: s5.value.fallbackReason ?? null } : s5);
  check('T1 s5 产出且 source=local', s5.status === 'produced' && s5.value.source === 'local', s5.status === 'produced' ? s5.value.source : s5.missing);
  check('T1 七数恰好 7 键', delta !== undefined && ['d_joy', 'd_sadness', 'd_acceptance', 'd_disgust', 'd_fear', 'd_anger', 'surprise'].every((k) => k in delta) && Object.keys(delta).length === 7, delta === undefined ? null : Object.keys(delta));
  check('T1 d_acceptance=0 且 undetermined 含它', delta?.d_acceptance === 0 && Array.isArray(s5.value?.undetermined) && s5.value.undetermined.includes('d_acceptance'), { acc: delta?.d_acceptance, undetermined: s5.value?.undetermined });
  reading('T1 s6', s6.status === 'produced' ? { levels: s6.value.levels, instantSurprise: s6.value.instantSurprise, arousal: s6.value.arousal } : s6);
  check('T1 s6 产出九维', s6.status === 'produced', s6.status === 'produced' ? undefined : s6.missing);
  const hand = handArousal(delta);
  const s3Row = s3.status === 'produced' ? s3.value.find((row) => row.id === 'emo_arousal') : undefined;
  reading('T1 手算 max(八持续维＋当轮惊讶)', hand);
  reading('T1 读数三处', { s6_arousal: s6.value?.arousal, s3_emo_arousal: s3Row?.value, result_emotion9_arousal: run.emotion9?.arousal, ctx_derived: t1Deps.ctx.derived['emo_arousal'], ctx_arousal: t1Deps.ctx.arousal });
  check('T1 s6.arousal＝手算 max(九维)', s6.value?.arousal === hand, { s6: s6.value?.arousal, hand });
  check('T1 s3 的 emo_arousal 行＝同一个数', s3Row?.value === hand, s3Row);
  check('T1 result.emotion9.arousal＝同一个数', run.emotion9?.arousal === hand, run.emotion9?.arousal);
  check('T1 s6 的九维水平＝手算（六个推动维 × coeff=1，clamp 0–1）', delta !== undefined && PULL_PAIRS.every(([key, dim]) => s6.value?.levels[dim] === Math.min(1, Math.max(0, resting[dim] + delta[key] * 1))), s6.value?.levels);
  check('T1 ctx.derived.emo_arousal 与 ctx.arousal＝同一个数', t1Deps.ctx.derived['emo_arousal'] === hand && t1Deps.ctx.arousal === hand, { derived: t1Deps.ctx.derived['emo_arousal'], arousal: t1Deps.ctx.arousal });

  // ── T2 失败必报：关闭端口、无预录回复 ⇒ reject 且点名 ────────────────────────────
  const failure = await throws(() => runPipeline(deps({ appraisalDeltaLocal: { baseUrl: DEAD_URL, timeoutMs: 100 } }), snapOf()));
  const failureText = failure === null ? '(未抛)' : `${failure.name}: ${failure.message}`;
  reading('T2 错误原文', failureText);
  check('T2 服务未启动 ⇒ runPipeline reject', failure !== null);
  check('T2 错误类型＝AppraisalDeltaLocalError', failure instanceof AppraisalDeltaLocalError, failure?.name);
  check('T2 原文点名 s5／完整 infer URL／ECONNREFUSED', typeof failure?.message === 'string' && failure.message.includes('[s5]') && failure.message.includes(`${DEAD_URL}/infer`) && failure.message.includes('ECONNREFUSED'), failure?.message);

  // ── T3 延迟：100 次完整 HTTP 往返（客户端含校验）──────────────────────────────────
  for (let i = 0; i < 5; i += 1) await inferAppraisalDeltaLocal(TEST_SENTENCES[i], { baseUrl: BASE_URL, timeoutMs: 100 });
  const times = [];
  for (let i = 0; i < 100; i += 1) {
    const t0 = performance.now();
    await inferAppraisalDeltaLocal(TEST_SENTENCES[i], { baseUrl: BASE_URL, timeoutMs: 100 });
    times.push(performance.now() - t0);
  }
  const sorted = [...times].sort((a, b) => a - b);
  const stats = {
    n: times.length,
    mean: Number((times.reduce((a, b) => a + b, 0) / times.length).toFixed(3)),
    p50: Number(sorted[Math.floor(sorted.length / 2)].toFixed(3)),
    p95: Number(sorted[Math.ceil(sorted.length * 0.95) - 1].toFixed(3)),
    min: Number(sorted[0].toFixed(3)),
    max: Number(sorted[sorted.length - 1].toFixed(3)),
  };
  reading('T3 延迟（100 次完整 HTTP 往返，ms）', stats);
  const latencyFits = (s) => {
    if (![s.mean, s.p95, s.max].every((v) => v <= 30)) throw new Error(`延迟超标：mean=${s.mean} p95=${s.p95} max=${s.max}（阈值 30ms）`);
    return true;
  };
  check('T3 延迟 mean／p95／max 均 ≤30ms', latencyFits(stats), stats);
  check('T3 负控制：max=30.001 的统计必须抛', (() => { try { latencyFits({ ...stats, max: 30.001 }); return false; } catch { return true; } })());

  // ── T4 确定性：原始字节 sha256（两次＋重启后）────────────────────────────────────
  const target = TEST_SENTENCES[7];
  const a = await postRaw(target);
  const b = await postRaw(target);
  const hashA = sha256(a.body); const hashB = sha256(b.body);
  const sameBytes = (x, y) => {
    if (!x.equals(y)) throw new Error(`字节不等：${sha256(x)} vs ${sha256(y)}`);
    return true;
  };
  check('T4 同句两次响应逐字节相同', a.body === b.body && sameBytes(Buffer.from(a.body), Buffer.from(b.body)), { bytes: a.body.length });
  reading('T4 同句两次 sha256', { a: hashA, b: hashB, bytes: a.body.length });
  check('T4 负控制：改一位数字必须抛', (() => {
    const tampered = Buffer.from(b.body);
    const at = tampered.indexOf('0.'.charCodeAt(0));
    tampered[at + 2] = tampered[at + 2] === 0x39 ? 0x38 : tampered[at + 2] + 1;
    try { sameBytes(Buffer.from(a.body), tampered); return false; } catch { return true; }
  })());
  await stopService();
  await startService();
  const c = await postRaw(target);
  reading('T4 重启后同句 sha256', { c: sha256(c.body), equalToA: c.body === a.body });
  check('T4 重启服务后同句仍逐字节相同', c.body === a.body && sameBytes(Buffer.from(a.body), Buffer.from(c.body)));

  // ── T5 d_acceptance 恒 0：连续 20 句 ────────────────────────────────────────────
  const twenty = [];
  for (let i = 0; i < 20; i += 1) {
    const got = await inferAppraisalDeltaLocal(TEST_SENTENCES[i], { baseUrl: BASE_URL, timeoutMs: 100 });
    twenty.push({ i, sentence: TEST_SENTENCES[i], d_acceptance: got.delta.d_acceptance, undetermined: got.undetermined });
  }
  reading('T5 20 句读数', twenty.map((row) => ({ i: row.i, acc: row.d_acceptance, um: row.undetermined })));
  check('T5 20 句 d_acceptance 全 0', twenty.every((row) => row.d_acceptance === 0), twenty.map((row) => row.d_acceptance));
  check('T5 20 句 undetermined 精确 d_acceptance', twenty.every((row) => row.undetermined.length === 1 && row.undetermined[0] === 'd_acceptance'));

  // 假服务：坏响应（acceptance=0.01／漏 undetermined／坏形状）⇒ 客户端必须点名抛；负控制证明探针能红。
  const fake = http.createServer((request, response) => {
    let raw = '';
    request.on('data', (chunk) => { raw += String(chunk); });
    request.on('end', () => {
      const mode = fake.mode;
      const base = { d_joy: 0.1, d_sadness: -0.1, d_acceptance: 0, d_disgust: 0, d_fear: 0.05, d_anger: 0.02, surprise: 0.3 };
      const payload = mode === 'acceptance-nonzero' ? { ...base, d_acceptance: 0.01, undetermined: ['d_acceptance'] }
        : mode === 'missing-undetermined' ? base
          : { ...base, d_joy: 'NaN', undetermined: ['d_acceptance'] };
      response.writeHead(200, { 'content-type': 'application/json' });
      response.end(JSON.stringify(payload));
    });
  });
  fake.mode = 'acceptance-nonzero';
  await new Promise((resolve) => fake.listen(FAKE_PORT, '127.0.0.1', resolve));
  const fakeUrl = `http://127.0.0.1:${FAKE_PORT}`;
  const negAcc = await throws(() => inferAppraisalDeltaLocal(SENTENCE, { baseUrl: fakeUrl, timeoutMs: 100 }));
  reading('T5 负控制：acceptance=0.01 假响应的错误原文', negAcc === null ? '(未抛)' : negAcc.message);
  check('T5 负控制：acceptance 非 0 ⇒ 客户端点名抛', negAcc instanceof AppraisalDeltaLocalError && negAcc.message.includes('d_acceptance'));
  fake.mode = 'missing-undetermined';
  const negUm = await throws(() => inferAppraisalDeltaLocal(SENTENCE, { baseUrl: fakeUrl, timeoutMs: 100 }));
  reading('T6 负控制：漏 undetermined 假响应的错误原文', negUm === null ? '(未抛)' : negUm.message);
  check('T6 负控制：漏 undetermined ⇒ 客户端点名抛', negUm instanceof AppraisalDeltaLocalError && negUm.message.includes('undetermined'));
  fake.mode = 'bad-shape';
  const negShape = await throws(() => inferAppraisalDeltaLocal(SENTENCE, { baseUrl: fakeUrl, timeoutMs: 100 }));
  check('T6 负控制：坏形状（非数）⇒ 客户端点名抛', negShape instanceof AppraisalDeltaLocalError && negShape.message.includes('d_joy'), negShape?.message);
  const runFake = await throws(() => runPipeline(deps({ appraisalDeltaLocal: { baseUrl: fakeUrl, timeoutMs: 100 } }), snapOf()));
  check('T6 负控制：坏形状下 s5 不静默、整轮 reject（s6 不推进）', runFake !== null, runFake?.message);
  await new Promise((resolve) => fake.close(resolve));

  // ── T6 旧路不破：云端分支仍在，且能区分「本地/云端」──────────────────────────────
  const CLOUD_REPLY = '{"d_joy":0.2,"d_sadness":-0.1,"d_acceptance":0.1,"d_disgust":0,"d_fear":0.15,"d_anger":0.05,"surprise":0.6}';
  const runCloud = await runPipeline(deps({ appraisalDelta: { reply: CLOUD_REPLY } }), snapOf());
  const s5Cloud = runCloud.readings['s5'];
  reading('T6 旧路（无本地入口）s5', s5Cloud.status === 'produced' ? { source: s5Cloud.value.source, delta: s5Cloud.value.delta, undetermined: s5Cloud.value.undetermined } : s5Cloud);
  check('T6 旧 reply 走 source=cloud', s5Cloud.status === 'produced' && s5Cloud.value.source === 'cloud', s5Cloud.status === 'produced' ? s5Cloud.value.source : s5Cloud.missing);
  check('T6 旧 reply 的 d_acceptance 也被政策置 0（0.1 ⇒ 0）', s5Cloud.value?.delta?.d_acceptance === 0, s5Cloud.value?.delta?.d_acceptance);
  const runFallback = await runPipeline(deps({ appraisalDeltaLocal: { baseUrl: DEAD_URL, timeoutMs: 100 }, appraisalDelta: { reply: CLOUD_REPLY } }), snapOf());
  const s5Fallback = runFallback.readings['s5'];
  reading('T6 本地断＋有预录 reply 的 s5', s5Fallback.status === 'produced' ? { source: s5Fallback.value.source, fallbackReason: s5Fallback.value.fallbackReason } : s5Fallback);
  check('T6 本地断⇒回退 cloud 且记录 fallbackReason', s5Fallback.status === 'produced' && s5Fallback.value.source === 'cloud' && typeof s5Fallback.value.fallbackReason === 'string' && s5Fallback.value.fallbackReason.includes('AppraisalDeltaLocalError'), s5Fallback.value?.fallbackReason);
  const runNoSource = await runPipeline(deps(), snapOf());
  const s5None = runNoSource.readings['s5'];
  reading('T6 两者都无的 s5', s5None);
  check('T6 本地入口与旧 reply 都无 ⇒ s5 记 missing（不补 0）', s5None.status === 'missing', s5None.status === 'missing' ? s5None.missing : s5None.value);
} finally {
  await cleanup();
}

const failed = results.filter((row) => !row.ok);
console.log(`\nH190 编码器接入：${results.length - failed.length}/${results.length} PASS`);
if (failed.length > 0) { console.log(`FAILED: ${failed.map((row) => row.name).join(' | ')}`); process.exit(1); }
console.log('H190 PASS');
