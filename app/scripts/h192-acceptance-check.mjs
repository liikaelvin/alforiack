#!/usr/bin/env node
/**
 * app/scripts/h192-acceptance-check.mjs —— H192「接纳改为关系向度」的读数探针。
 *
 * 判据面（**全部是本探针自己起停的本机服务**；不调云端、不写产品态）：
 *   T1 六键    ｜真服务（`emotion-delta-serve.py`）对「食堂难吃」返回**恰好六键**（五 Δ ＋ surprise），
 *             ｜客户端 `inferAppraisalDeltaLocal` 收下；负控制①：响应含 `d_acceptance` ⇒ 抛错点名；
 *             ｜负控制②：缺任一必需键（`d_fear`）⇒ 抛错点名。
 *   T2 单调性  ｜给定固定情绪，`aff_intimacy` 0→1 五点：接纳**单调不减**（贴五点读数）。
 *   T3 抑制    ｜`emo_anger` 0→1 五点（其余固定）：接纳**单调不增**（贴五点读数）。
 *   T4 端到端  ｜「食堂难吃」⇒ 六数 ⇒ 九维（接纳由 `acceptanceOf` 式子）⇒ `emo_arousal = max(恐惧,怒,惊讶)`
 *             ｜与手算严格相等（贴读数）。
 *   T5 旧服务  ｜旧七键服务（含 `d_acceptance` ＋ `undetermined`）⇒ 客户端**报错而非静默通过**（贴原文）。
 *   T6 缺键    ｜`acceptanceOf` 缺感情键 ⇒ 抛错点名（不按 0 顶）。
 *
 * 用法：node app/scripts/h192-acceptance-check.mjs
 * 退出码：0＝全 PASS；1＝有 FAIL；2＝环境缺件（模型／dist／python）。
 * 前置：node app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
process.chdir(ROOT);
const dist = (p) => pathToFileURL(path.join(ROOT, 'app', 'dist', p)).href;
const PYTHON = process.env.DSH_PYTHON ?? 'python';
const REAL_PORT = 8096;
const FAKE_PORT = 8097;
const SENTENCE = '食堂难吃';

for (const need of [
  path.join(ROOT, 'app', 'dist', 'core', 'appraisal-delta-local.js'),
  path.join(ROOT, 'app', 'dist', 'core', 'emotion9.js'),
  path.join(ROOT, 'app', 'scripts', 'emotion-delta-serve.py'),
  path.join(ROOT, '_models', 'emotion-delta-v2', 'head.safetensors'),
]) {
  if (!fs.existsSync(need)) { console.error(`MISSING ${need}`); process.exit(2); }
}

const results = [];
const check = (name, cond, detail) => {
  results.push({ name, ok: Boolean(cond) });
  console.log(`${cond ? 'PASS' : 'FAIL'} ${name}${detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`);
};
const reading = (name, value) => console.log(`READ ${name} ${JSON.stringify(value)}`);

const { inferAppraisalDeltaLocal, AppraisalDeltaLocalError } = await import(dist('core/appraisal-delta-local.js'));
const { parseAppraisalDelta, APPRAISAL_DELTA_DIMS, SURPRISE_KEY } = await import(dist('core/appraisal-delta.js'));
const { EMOTION9_PERSISTENT, applyDelta, arousalOf, acceptanceOf, ACCEPTANCE_COEFFS, PULL_PAIRS } = await import(dist('core/emotion9.js'));

// ── 夹具 ──────────────────────────────────────────────────────────────────────
const s4 = JSON.parse(fs.readFileSync(path.join(ROOT, 'app', 'data', 's4-defaults.json'), 'utf8'));
const resting = Object.fromEntries(s4.rows
  .filter((r) => r.classId === 'C1' && typeof r.paramId === 'string' && r.paramId.startsWith('emo_'))
  .map((r) => [r.paramId, r.value]));
const coeffs = Object.fromEntries(EMOTION9_PERSISTENT.map((dim) => [dim, 1])); // 夹具系数＝1（不是产品系数）
const AFF = Object.freeze({ aff_intimacy: 0.4, aff_trust: 0.6, aff_commitment: 0.2, aff_longing: 0.1, aff_attach_anx: 0.3, aff_attach_avo: 0.2 });
const LEVELS_FIXED = Object.freeze({ ...resting, emo_joy: 0.5, emo_anger: 0.2 });

// ── 假服务（负控制用：可控响应体）──────────────────────────────────────────────
const fakeBody = { current: null };
const fake = http.createServer((req, res) => {
  let body = '';
  req.on('data', (c) => { body += c; });
  req.on('end', () => {
    const payload = JSON.stringify(fakeBody.current ?? {});
    res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'content-length': Buffer.byteLength(payload) });
    res.end(payload);
  });
});
await new Promise((resolve) => fake.listen(FAKE_PORT, '127.0.0.1', resolve));

// ── 真服务（emotion-delta-serve.py，本机 8096）─────────────────────────────────
const real = spawn(PYTHON, [path.join(ROOT, 'app', 'scripts', 'emotion-delta-serve.py')], {
  cwd: ROOT,
  env: { ...process.env, DSH_EMOTION_DELTA_PORT: String(REAL_PORT) },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let realErr = '';
real.stderr.on('data', (c) => { realErr += c; });
const realExit = new Promise((resolve) => real.on('exit', (code) => resolve(code)));
async function waitReady(timeoutMs = 120000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (real.exitCode !== null) return false;
    try {
      const r = await fetch(`http://127.0.0.1:${REAL_PORT}/infer`, {
        method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: SENTENCE }), signal: AbortSignal.timeout(500),
      });
      if (r.status === 200) return true;
    } catch { /* 还没起 */ }
    await new Promise((r) => setTimeout(r, 400));
  }
  return false;
}

let okEnv = true;
try {
  if (!(await waitReady())) { okEnv = false; console.error(`REAL SERVICE NOT READY\n${realErr.slice(-800)}`); }
} catch (error) {
  okEnv = false; console.error(`REAL SERVICE FAILED: ${error}`);
}

try {
  if (okEnv) {
    // ── T1 真服务六键 ─────────────────────────────────────────────────────────
    const raw = await (await fetch(`http://127.0.0.1:${REAL_PORT}/infer`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: SENTENCE }),
    })).json();
    reading('T1.raw', raw);
    const want = [...APPRAISAL_DELTA_DIMS, SURPRISE_KEY];
    check('T1 真服务恰好六键（五 Δ ＋ surprise）', JSON.stringify(Object.keys(raw)) === JSON.stringify(want), Object.keys(raw));
    check('T1 响应不含 d_acceptance', !('d_acceptance' in raw) && !('undetermined' in raw));
    const local = await inferAppraisalDeltaLocal(SENTENCE, { baseUrl: `http://127.0.0.1:${REAL_PORT}`, timeoutMs: 2000 });
    const six = local.delta;
    reading('T1.delta', six);

    // 负控制①：响应含 d_acceptance ⇒ 抛错点名
    fakeBody.current = { ...raw, d_acceptance: 0 };
    let e1 = null;
    try { await inferAppraisalDeltaLocal(SENTENCE, { baseUrl: `http://127.0.0.1:${FAKE_PORT}` }); } catch (error) { e1 = error; }
    check('T1-N1 含 d_acceptance ⇒ 抛 AppraisalDeltaLocalError', e1 instanceof AppraisalDeltaLocalError, e1?.name);
    check('T1-N1 错误点名 d_acceptance', e1 !== null && String(e1.message).includes('d_acceptance'), e1?.message);
    // 负控制②：缺 d_fear ⇒ 抛错点名
    const { d_fear, ...missingFear } = raw;
    fakeBody.current = missingFear;
    let e2 = null;
    try { await inferAppraisalDeltaLocal(SENTENCE, { baseUrl: `http://127.0.0.1:${FAKE_PORT}` }); } catch (error) { e2 = error; }
    check('T1-N2 缺 d_fear ⇒ 抛错并点名', e2 instanceof AppraisalDeltaLocalError && String(e2.message).includes('d_fear'), e2?.message);

    // 解析器同一口径（旧回复混入 / 缺键）
    let p1 = null;
    try { parseAppraisalDelta(JSON.stringify({ ...raw, d_acceptance: 0 })); } catch (error) { p1 = error; }
    check('T1-N1b 解析器：含 d_acceptance ⇒ 抛错点名', p1 !== null && String(p1.message).includes('d_acceptance'), p1?.message);
    let p2 = null;
    try { parseAppraisalDelta(JSON.stringify(missingFear)); } catch (error) { p2 = error; }
    check('T1-N2b 解析器：缺 d_fear ⇒ 抛错点名', p2 !== null && String(p2.message).includes('d_fear'), p2?.message);

    // ── T2 单调性：aff_intimacy 0→1 ───────────────────────────────────────────
    const five = [0, 0.25, 0.5, 0.75, 1];
    const t2 = five.map((v) => ({ aff_intimacy: v, acceptance: acceptanceOf({ affection: { ...AFF, aff_intimacy: v }, levels: LEVELS_FIXED }) }));
    reading('T2.intimacy→acceptance', t2);
    const t2mono = t2.every((row, i) => i === 0 || row.acceptance >= t2[i - 1].acceptance);
    check('T2 aff_intimacy 0→1 时接纳单调不减', t2mono, t2.map((r) => r.acceptance));
    check('T2 值域 [0,1]', t2.every((r) => r.acceptance >= 0 && r.acceptance <= 1));

    // ── T3 抑制性负控制：emo_anger 0→1 ───────────────────────────────────────
    const t3 = five.map((v) => ({ emo_anger: v, acceptance: acceptanceOf({ affection: AFF, levels: { ...resting, emo_joy: 0.5, emo_anger: v } }) }));
    reading('T3.anger→acceptance', t3);
    const t3mono = t3.every((row, i) => i === 0 || row.acceptance <= t3[i - 1].acceptance);
    check('T3 emo_anger 0→1 时接纳单调不增', t3mono, t3.map((r) => r.acceptance));

    // ── T4 端到端：六数 ⇒ 九维（接纳由公式）⇒ 唤醒 max(恐惧,怒,惊讶) ────────
    const state0 = { levels: Object.freeze({ ...resting }), instantSurprise: null };
    const stepped = applyDelta(state0, six, coeffs);
    const acc = acceptanceOf({ affection: AFF, levels: stepped.levels });
    const nine = { ...stepped.levels, emo_acceptance: acc };
    const arousal = arousalOf(stepped);
    const hand = Math.max(stepped.levels.emo_fear, stepped.levels.emo_anger, stepped.instantSurprise ?? -Infinity);
    reading('T4.nine', nine);
    reading('T4.acceptance', { value: acc, formula: '0.5·aff_intimacy + 0.3·aff_trust + 0.2·(emo_joy − emo_anger)', coeffs: ACCEPTANCE_COEFFS });
    reading('T4.instantSurprise', stepped.instantSurprise);
    reading('T4.emo_arousal', { got: arousal, hand, parts: { fear: stepped.levels.emo_fear, anger: stepped.levels.emo_anger, surprise: stepped.instantSurprise } });
    check('T4 emo_arousal = max(恐惧,怒,惊讶)（与手算严格相等）', Object.is(arousal, hand), { arousal, hand });
    check('T4 接纳在 [0,1] 且由公式给出', acc >= 0 && acc <= 1);
    check('T4 九维里无 d_acceptance 配对（接纳不拉动）', PULL_PAIRS.every(([d]) => d !== 'd_acceptance') && !PULL_PAIRS.some(([, dim]) => dim === 'emo_acceptance'));
    check('T4 趋近/疏离仍无式子来源（本单只登记）', PULL_PAIRS.every(([, dim]) => dim !== 'emo_approach' && dim !== 'emo_distance'));

    // ── T5 旧七键服务 ⇒ 报错而非静默通过 ─────────────────────────────────────
    fakeBody.current = { ...raw, d_acceptance: 0, undetermined: ['d_acceptance'] };
    let old7 = null;
    try { await inferAppraisalDeltaLocal(SENTENCE, { baseUrl: `http://127.0.0.1:${FAKE_PORT}` }); } catch (error) { old7 = error; }
    check('T5 旧七键服务 ⇒ 客户端抛错（不静默通过）', old7 instanceof AppraisalDeltaLocalError, old7?.name);
    reading('T5.old7.error', old7?.message);

    // ── T6 acceptanceOf 缺键 ⇒ 抛错点名 ─────────────────────────────────────
    let miss = null;
    try { acceptanceOf({ affection: { aff_intimacy: 0.4 }, levels: LEVELS_FIXED }); } catch (error) { miss = error; }
    check('T6 感情层缺 aff_trust ⇒ 抛错点名（不按 0 顶）', miss !== null && String(miss.message).includes('aff_trust'), miss?.message);
  }
} finally {
  real.kill();
  await Promise.race([realExit, new Promise((r) => setTimeout(r, 10000))]);
  fake.close();
}

if (!okEnv) process.exit(2);
const failed = results.filter((r) => !r.ok);
console.log(`\nH192 probe: ${results.length - failed.length}/${results.length} PASS${failed.length === 0 ? ' ALL PASS' : ` FAIL: ${failed.map((r) => r.name).join(' | ')}`}`);
process.exit(failed.length === 0 ? 0 : 1);
