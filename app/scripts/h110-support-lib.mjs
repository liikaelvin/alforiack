#!/usr/bin/env node
/**
 * app/scripts/h110-support-lib.mjs —— **H110 支持库显式化仪器**（位点解析／两遍指纹／改前改后快照）
 *
 * ## 它为什么存在
 * 本单判据①「显式化前后同一轮 trace 逐字相同」在**步骤 trace 上不可能照字面成立**：
 * `main.ts` 的 `traceRow` 写 `ms`（`core/trace/step-trace.ts:73` 的 `readonly ms: number`）——
 * 改前是墙钟差值（天然抖动），〔B-18〕起是注入钟整秒差、〔B-30〕起 main 内不读钟 ⇒ 恒 `0`。
 * 故本件把判据①拆成三条**可分**读数（`ms` 仍不进比，第三档照旧去 `ms`）：
 *   - ①a 运行面字节：两遍 `run/{cursor.json,seq.json,time-trace.jsonl}` 逐字节相同（sha256 相同）；
 *   - ①b 片区 payload 指纹：同一算法（entries 去 `trace`／`created`）比两遍，`FILES=k DIFFERENT=0`；
 *     另有独立 CLI `app/scripts/fingerprint.mjs <A> <B>` 交叉核（本件不 import 它：那件是 CLI，import 即执行）；
 *   - ①c 步骤 trace 去 `ms` 投影：每行删 `ms` 后拼接的 sha256 两遍相同。
 *
 * ## 子命令（末行固定格式，供机检）
 * | 子命令 | 做什么 | 末行 |
 * |---|---|---|
 * | `anchors [--neg]` | 逐条在 `anchor.file` 里找 `anchor.text`（原样句子串） | `ANCHORS ok=N unresolved=M total=54 dup=K`；exit 0 仅当 `M===0`；`--neg` 第 7 条改一字，必须 `M>=1` 且 exit 1 |
 * | `round --turn-file <f> --out <dir> [--wall] [--dist <d>]` | 复刻 `run-chain-sample.mjs` 的装配（**拷贝改写，不修改原脚本**），输入件参数化；`stepTrace` 落 `<out>/run/steps.jsonl` | `ROUND PASS seq=… fixedNow=… out=…`；exit 0 |
 * | `snapshot --out <json> [--turn-file <f>]` | 取一次快照（改前／改后各一次）：`main.ts` sha／行数；`dist/core/main.js` 导出面；两张表的 JSON 值；`ioWrite(`／`enqueue(`／`register(` 调用点数；两遍隔离跑的 ①a／①c 读数＋①b 内联比对 | `SNAPSHOT wrote=<json>` |
 * | `compare --before <a> --after <b>` | 逐字段比两份快照（只含确定性项） | `COMPARE SAME n=<k>` exit 0；不同 ⇒ `COMPARE DIFFERS at=<key>` exit 1 |
 *
 * ## 边界（如实登记）
 * - **不改** `run-chain-sample.mjs`／`fingerprint.mjs`（共享仪器，跨 run 会被别人改）；本件只**拷贝**其装配算式；
 * - 读 `app/runtime/turns/<f>.json`（只读）与 `_tmp/g4/route-run/.../turn.json`（样板回复文本来源，同原脚本 `SOURCES`）；
 *   **不写** `app/runtime/**`；隔离副本一律落 `_tmp/h110/**`；
 * - 读的是 `app/dist`（可用 `--dist` 换）：**dist 须与 `app/src` 同步**（由 `tsc -p app/tsconfig.build.json` 负责）；
 * - `anchor.line` 是读数、不作判据（会随改动漂移）；唯一判据是「原样句能在文件里找到」。
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const NODE = process.execPath;

const sha = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const short = (hex) => hex.slice(0, 12);
const readJson = (rel) => JSON.parse(fs.readFileSync(path.isAbsolute(rel) ? rel : path.join(ROOT, rel), 'utf8'));
const pathToUrl = (p) => new URL(`file://${p.replace(/\\/g, '/')}`);
const argOf = (name, fallback = null) => {
  const at = process.argv.indexOf(`--${name}`);
  return at === -1 || process.argv[at + 1] === undefined ? fallback : process.argv[at + 1];
};
const hasFlag = (name) => process.argv.includes(`--${name}`);
const DIST = path.resolve(ROOT, argOf('dist', path.join('app', 'dist')));
const e = (value) => JSON.stringify(value);

/* ═══════════════════════════════ anchors ═══════════════════════════════ */

async function cmdAnchors() {
  const neg = hasFlag('neg');
  const catalog = await import(pathToUrl(path.join(DIST, 'core', 'support-catalog.js')));
  const rows = catalog.SUPPORT_ACTIONS.map((row, index) => ({ index, id: row.id, file: row.anchor.file, text: row.anchor.text, line: row.anchor.line }));
  if (neg) {
    // 负控：把第 7 条（1 基）的原样句改一个字 ⇒ 必须解不出来（证明本条判据不是恒绿）
    const victim = rows[6];
    victim.text = victim.text.replace(/\(/u, '（');
  }
  const cache = new Map();
  let ok = 0;
  let duplicate = 0;
  const misses = [];
  for (const row of rows) {
    const abs = path.resolve(ROOT, row.file);
    if (!cache.has(abs)) cache.set(abs, fs.existsSync(abs) ? fs.readFileSync(abs, 'utf8') : null);
    const source = cache.get(abs);
    if (source === null) { misses.push(`${row.id} 文件不存在：${row.file}`); continue; }
    const at = source.indexOf(row.text);
    if (at === -1) { misses.push(`${row.id} 未命中：${row.file}｜${row.text.slice(0, 60)}`); continue; }
    let hits = 0;
    let from = 0;
    for (;;) {
      const next = source.indexOf(row.text, from);
      if (next === -1) break;
      hits += 1;
      from = next + 1;
    }
    const line = source.slice(0, at).split('\n').length;
    if (hits > 1) duplicate += 1;
    ok += 1;
    if (hasFlag('verbose')) console.log(`  OK ${row.id} ${row.file}:${line}（目录记 ${row.line}${line === row.line ? '' : '：漂移'}）hits=${hits}`);
  }
  for (const miss of misses) console.log(`  MISS ${miss}`);
  console.log(`ANCHORS ok=${ok} unresolved=${misses.length} total=${rows.length} dup=${duplicate}`);
  return misses.length === 0 ? 0 : 1;
}

/* ═══════════════════════════════ round ═══════════════════════════════ */

/** 跑一轮隔离副本（装配算式拷自 `run-chain-sample.mjs`；只把输入件与 trace 落点参数化）。 */
async function runRound({ turnFile, out, wall, dist }) {
  const OUT = path.resolve(ROOT, out);
  const productRuntime = path.join(ROOT, 'app', 'runtime');
  if (OUT === productRuntime || OUT.startsWith(productRuntime + path.sep)) {
    throw new Error(`拒绝写：<out> 落在产品运行态下（${OUT}）——重算必须是隔离副本`);
  }
  const cacheRoot = path.join(OUT, 'runtime', 'cache');
  if (fs.existsSync(cacheRoot)) {
    const stale = fs.readdirSync(cacheRoot).filter((name) => name.endsWith('.json'));
    if (stale.length > 0) throw new Error(`拒绝复用：${cacheRoot} 里已有 ${String(stale.length)} 份片区——两遍必须是两份干净副本`);
  }
  const cursorFile = path.join(OUT, 'run', 'cursor.json');
  fs.mkdirSync(path.join(OUT, 'run'), { recursive: true });
  fs.mkdirSync(cacheRoot, { recursive: true });

  const turn = readJson(turnFile);
  const snapshot = readJson('app/runtime/snapshot.json');
  const backup = readJson('app/runtime/_backup/snapshot.preslim.20261022T203227.json');
  const approved = readJson('app/data/approved-values-stage3.json');
  const routeTurn = readJson('_tmp/g4/route-run/app/runtime/cache/turn.json');

  const { createMain, carrierOfSignal } = await import(pathToUrl(path.join(dist, 'core/main.js')));
  const { createTurnChainSpecs } = await import(pathToUrl(path.join(dist, 'core/modules/turn-chain.js')));
  const { createDiskCachePort } = await import(pathToUrl(path.join(dist, 'core/cache/disk-port.js')));
  const { presetOf, restingOf } = await import(pathToUrl(path.join(dist, 'core/init/preset-gen.js')));
  const { emotionValues, loadEmotionKernelCoefficients } = await import(pathToUrl(path.join(dist, 'core/numeric/appraisal-emotion.js')));
  const { expressionBaselineFrom } = await import(pathToUrl(path.join(dist, 'core/derive/expression-baseline.js')));
  const { PARAM_RANGE_BANDS } = await import(pathToUrl(path.join(dist, 'core/compile/param-ranges.js')));
  const { createStepTrace } = await import(pathToUrl(path.join(dist, 'core/trace/step-trace.js')));

  const approvedValue = (id) => {
    const row = approved.values.find((item) => item.id === id);
    if (row === undefined) throw new Error(`approved-values-stage3.json 缺 ${id}（不补默认值）`);
    return row.value;
  };
  const bandOf = (id) => {
    const band = PARAM_RANGE_BANDS.find((item) => item.id === id);
    if (band === undefined) throw new Error(`PARAM_RANGE_BANDS 缺 ${id}（不补端点）`);
    return [band.low, band.high];
  };

  const sentence = turn.input.what;
  const appraisalDims = backup.character.appraisal;
  const resting = restingOf([...snapshot.classId]).resting;
  const current = snapshot.character.emotion;
  const coefficients = loadEmotionKernelCoefficients();
  const pushReadout = emotionValues(appraisalDims, coefficients);
  const beta = approvedValue('inertia.beta_emo');
  const gain = approvedValue('inertia.push_gain_k');

  const emotionDims = {};
  for (const [dim, readout] of Object.entries(pushReadout)) {
    if (readout.status !== 'resolved') throw new Error(`评价→情绪推动量未定：${dim}（${readout.reason}）`);
    emotionDims[dim] = {
      s: readout.value,
      current: current[dim],
      resting: resting[dim],
      bounds: bandOf(dim),
      beta,
      gain,
      rate: approvedValue(`emo.decay_rate.${dim}`),
    };
  }
  const baseline = expressionBaselineFrom(presetOf([...snapshot.classId]).values, resting).profile;
  const lastTurn = routeTurn.entries[routeTurn.entries.length - 1];
  const replyText = lastTurn.data.reply.text;

  // 固定钟缺省取输入件自己的 atEpochSeconds；`--wall` 是**对照实验**（两遍必不同，不许当不幂等证据）
  const FIXED_NOW = wall ? Math.floor(Date.now() / 1000) : turn.input.atEpochSeconds;
  const clock = { now: () => ({ __kind: 'timestamp', epochSeconds: FIXED_NOW }) };
  const cache = createDiskCachePort({ root: cacheRoot });
  const stepTraceFile = path.join(OUT, 'run', 'steps.jsonl');
  const main = createMain({ clock, cache, cacheRoot, cursorFile, stepTrace: createStepTrace({ file: stepTraceFile }) });

  const ports = {
    wallSemantic: { judge: async () => '不越界' },
    appraise: async () => ({ ...appraisalDims }),
    compose: async () => ({ text: replyText }),
  };
  for (const spec of createTurnChainSpecs({ ports })) {
    main.register({ ...spec, on: spec.on.map((name) => carrierOfSignal(name)) });
  }

  const payload = {
    sentence,
    event: 'user.said',
    turnSegments: {
      wall: { category: '其它' },
      emotion: { emotionDims },
      expression: { baseline, apprImportance: appraisalDims.appr_importance },
    },
  };
  // 〔B-30〕这一轮的时刻由本脚本给（main 不读钟）：`FIXED_NOW` 就是它的「现在」。
  const roundAt = FIXED_NOW;
  main.enqueue({ id: 'turn.open', trigger: 'user.said', payload, roundAt });
  const report = await main.pump({ roundAt });

  const SIX = ['wall', 'appraisal', 'emotion', 'expression', 'speech', 'turn-write'];
  const partitions = SIX.map((owner) => {
    const raw = readJson(path.join(cacheRoot, `${owner}.json`));
    const row = raw.entries[raw.entries.length - 1];
    return { owner, entries: raw.entries.length, seq: row.trace.seq, status: row.data.status };
  });
  const bad = partitions.filter((item) => item.entries === 0 || item.status !== 'produced');
  return { report, partitions, bad, fixedNow: FIXED_NOW, out: path.relative(ROOT, OUT).replace(/\\/g, '/'), stepTraceFile, cacheRoot, cursorFile };
}

async function cmdRound() {
  const turnFile = argOf('turn-file', 'app/runtime/turns/7.json');
  const out = argOf('out');
  if (out === null) { console.error('用法：round --turn-file <f> --out <dir> [--wall] [--dist <d>]'); return 2; }
  const result = await runRound({ turnFile, out, wall: hasFlag('wall'), dist: DIST });
  if (result.report.stopped === 'error') { console.error(`ROUND FAIL stopped=error error=${result.report.error}`); return 1; }
  if (result.bad.length > 0) { console.error(`ROUND FAIL 非 produced 的片区：${result.bad.map((b) => `${b.owner}:${b.status}`).join('／')}`); return 1; }
  console.log(`ROUND PASS seq=${result.partitions[0].seq} fixedNow=${result.fixedNow} out=${result.out}`);
  return 0;
}

/* ═══════════════════════════════ 指纹算法（与 fingerprint.mjs 同法内联） ═══════════════════════════════ */

function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (value !== null && typeof value === 'object') {
    const out = {};
    for (const key of Object.keys(value).sort()) out[key] = canonical(value[key]);
    return out;
  }
  return value;
}

function payloadOfFile(file) {
  const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
  return parsed.entries.map((entry) => {
    const copy = { ...entry };
    delete copy.trace;
    delete copy.created;
    return copy;
  });
}

/** 两个副本的片区 payload 比对（返回 FILES／DIFFERENT，算法同 `fingerprint.mjs`）。 */
function comparePayloads(dirA, dirB) {
  const cacheOf = (dir) => path.join(ROOT, dir, 'runtime', 'cache');
  const namesA = fs.readdirSync(cacheOf(dirA)).filter((n) => n.endsWith('.json')).sort();
  const namesB = fs.readdirSync(cacheOf(dirB)).filter((n) => n.endsWith('.json')).sort();
  let different = 0;
  if (namesA.join(',') !== namesB.join(',')) different = Math.max(namesA.length, namesB.length);
  for (const name of namesA.filter((n) => namesB.includes(n))) {
    const a = sha(JSON.stringify(canonical(payloadOfFile(path.join(cacheOf(dirA), name)))));
    const b = sha(JSON.stringify(canonical(payloadOfFile(path.join(cacheOf(dirB), name)))));
    if (a !== b) different += 1;
  }
  return { files: namesA.length, different };
}

/** `steps.jsonl` 去 `ms` 投影的 sha256（每行删 `ms` 键后按原序拼接）。 */
function stepsProjectionSha(file) {
  if (!fs.existsSync(file)) return null;
  const lines = fs.readFileSync(file, 'utf8').split('\n').filter((line) => line !== '');
  const projected = lines.map((line) => {
    const row = JSON.parse(line);
    delete row.ms;
    return JSON.stringify(row);
  });
  return sha(`${projected.join('\n')}\n`);
}

function bytesOfRun(runDir) {
  const out = {};
  for (const name of ['cursor.json', 'seq.json', 'time-trace.jsonl']) {
    const file = path.join(ROOT, runDir, 'run', name);
    out[name] = fs.existsSync(file) ? sha(fs.readFileSync(file)) : null;
  }
  return out;
}

/* ═══════════════════════════════ snapshot ═══════════════════════════════ */

async function cmdSnapshot() {
  const out = argOf('out');
  if (out === null) { console.error('用法：snapshot --out <json> [--turn-file <f>] [--dist <d>]'); return 2; }
  const turnFile = argOf('turn-file', 'app/runtime/turns/7.json');
  const mainPath = path.join(ROOT, 'app', 'src', 'core', 'main.ts');
  const mainSource = fs.readFileSync(mainPath, 'utf8');
  const countOf = (token) => mainSource.split(token).length - 1;

  const mod = await import(pathToUrl(path.join(DIST, 'core', 'main.js')));
  const exportNames = Object.keys(mod).sort().map((name) => `${name}:${typeof mod[name]}`);
  const catalog = await import(pathToUrl(path.join(DIST, 'core', 'support-catalog.js')));

  // 两遍隔离副本（每次先清干净，避免「复用旧片区」把两遍混成一遍）
  const runs = { A: '_tmp/h110/runA', B: '_tmp/h110/runB' };
  for (const [key, dir] of Object.entries(runs)) {
    fs.rmSync(path.join(ROOT, dir), { recursive: true, force: true });
    const result = await runRound({ turnFile, out: dir, wall: false, dist: DIST });
    if (result.report.stopped === 'error') throw new Error(`run${key} 泵报错：${result.report.error}`);
    if (result.bad.length > 0) throw new Error(`run${key} 有片区非 produced：${result.bad.map((b) => b.owner).join('/')}`);
  }
  const bytesA = bytesOfRun(runs.A);
  const bytesB = bytesOfRun(runs.B);
  const payload = comparePayloads(runs.A, runs.B);
  const stepsA = stepsProjectionSha(path.join(ROOT, runs.A, 'run', 'steps.jsonl'));
  const stepsB = stepsProjectionSha(path.join(ROOT, runs.B, 'run', 'steps.jsonl'));

  const snapshot = {
    dist: path.relative(ROOT, DIST).replace(/\\/g, '/'),
    turnFile,
    mainSha: sha(mainSource),
    mainLines: mainSource.split('\n').length - 1,
    exportCount: exportNames.length,
    exportNames,
    triggerSignalIds: JSON.stringify(mod.TRIGGER_SIGNAL_IDS),
    triggerWiringKeys: JSON.stringify(mod.TRIGGER_WIRING_KEYS),
    catalogTotal: catalog.SUPPORT_ENTRY_COUNT.total,
    catalogClasses: {
      dispatch: catalog.SUPPORT_ENTRY_COUNT.dispatch,
      persist: catalog.SUPPORT_ENTRY_COUNT.persist,
      lifecycle: catalog.SUPPORT_ENTRY_COUNT.lifecycle,
      validate: catalog.SUPPORT_ENTRY_COUNT.validate,
    },
    callSites: { ioWrite: countOf('ioWrite('), enqueue: countOf('enqueue('), register: countOf('register(') },
    runBytes: {
      'cursor.json': `${short(bytesA['cursor.json'])}/${short(bytesB['cursor.json'])}`,
      'seq.json': `${short(bytesA['seq.json'])}/${short(bytesB['seq.json'])}`,
      'time-trace.jsonl': `${short(bytesA['time-trace.jsonl'])}/${short(bytesB['time-trace.jsonl'])}`,
      same: JSON.stringify(bytesA) === JSON.stringify(bytesB),
    },
    payload,
    stepsProjection: { A: stepsA === null ? null : short(stepsA), B: stepsB === null ? null : short(stepsB), same: stepsA === stepsB },
  };
  fs.mkdirSync(path.dirname(path.resolve(ROOT, out)), { recursive: true });
  fs.writeFileSync(path.resolve(ROOT, out), `${JSON.stringify(snapshot, null, 2)}\n`);
  console.log(`SNAPSHOT wrote=${out}`);
  return 0;
}

/* ═══════════════════════════════ compare ═══════════════════════════════ */

/**
 * **不参与比对**的两格：`mainSha`／`mainLines` 是「源文件自己的身份证」——本单的改动就是搬字面表，
 * 这两格**必然**变，拿它判「行为未变」等于拿题面判答案。行为面另有 10 格（导出面／两张表的值／
 * 调用点数／运行面字节／片区 payload／步骤 trace 投影），逐格比。
 */
const IDENTITY_KEYS = ['mainSha', 'mainLines'];

function compare(before, after) {
  const keys = [...new Set([...Object.keys(before), ...Object.keys(after)])].filter((key) => !IDENTITY_KEYS.includes(key)).sort();
  for (const key of keys) {
    if (JSON.stringify(before[key]) !== JSON.stringify(after[key])) return { key, before: before[key], after: after[key], keys };
  }
  return { key: null, keys };
}

function cmdCompare() {
  const beforeFile = argOf('before');
  const afterFile = argOf('after');
  if (beforeFile === null || afterFile === null) {
    console.error('用法：compare --before <a.json> --after <b.json>');
    return 2;
  }
  const before = readJson(beforeFile);
  const after = readJson(afterFile);
  const result = compare(before, after);
  if (result.key !== null) {
    console.log(`COMPARE DIFFERS at=${result.key}`);
    console.log(`  before=${e(result.before).slice(0, 400)}`);
    console.log(`  after =${e(result.after).slice(0, 400)}`);
    return 1;
  }
  console.log(`COMPARE skipped=${IDENTITY_KEYS.join(',')}（源文件身份证：改动前后必然不同，不作行为判据）`);
  console.log(`COMPARE SAME n=${result.keys.length}`);
  return 0;
}

/* ═══════════════════════════════ main ═══════════════════════════════ */

const command = process.argv[2];
const table = { anchors: cmdAnchors, round: cmdRound, snapshot: cmdSnapshot, compare: cmdCompare };
const handler = table[command];
if (handler === undefined) {
  console.error(`用法：${path.basename(NODE)} app/scripts/h110-support-lib.mjs <anchors|round|snapshot|compare> [选项]`);
  console.error('  anchors [--neg] [--verbose]');
  console.error('  round --turn-file <f> --out <dir> [--wall] [--dist <d>]');
  console.error('  snapshot --out <json> [--turn-file <f>] [--dist <d>]');
  console.error('  compare --before <a.json> --after <b.json>');
  process.exit(2);
}
try {
  process.exit(await handler());
} catch (error) {
  console.error(`H110 INSTRUMENT FAIL ${error instanceof Error ? error.stack ?? error.message : String(error)}`);
  process.exit(1);
}
