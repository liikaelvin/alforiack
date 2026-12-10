#!/usr/bin/env node
/**
 * app/scripts/run-chain-sample.mjs —— **一轮样板的可重跑装配**（H39-E 仪器，收编自 `_tmp/h39E/run-chain.mjs`）
 *
 * 原件 `_tmp/h39E/run-chain.mjs`（sha256 前 12＝`83fc61e74b2f`），由 `_tmp/h39E/make-copy.mjs`
 * （＝`8ff42295f4a7`）从样板 `_tmp/h34c/run-cacheflow.mjs`（＝`982a9f51760a`）改四处得到：
 *   1) `cacheRoot` 落到 `_tmp/h39E/<RUN>/runtime/cache`  2) `runDir` 落到 `_tmp/h39E/<RUN>/run`
 *   3) 活墙钟改**固定钟**（`turns/9.json` 的 `input.atEpochSeconds`，盘上真数，不自拟）
 *   4) 读数写到 `_tmp/h39E/<RUN>/run.json`；另把 `main.io.entries()` 一并回交
 * 本件把「造副本＋改四处」改成**参数化**：落点由命令行给（`<outDir>`），钟由 `--wall` 选，
 * 所以不再需要 make-copy 那一步。除参数化外，装配与算式逐字保留（入参来源见 SOURCES）。
 *
 * ## 它做什么（＝H39-E 判据里的「算一遍」）
 *   1. 用盘上真数据件装配**一轮**的入参（`SOURCES` 逐项写来源，没有一项是脚本自拟的数值）；
 *   2. 起 `core/main.ts:createMain`，登记 `core/modules/turn-chain.ts:createTurnChainSpecs` 的 8 段＋链尾守卫
 *      （`on` 用 `carrierOfSignal('user.said')` 折成承载信号 `turn.open`，与产品装配同一折法）；
 *   3. 入队一条 `turn.open`，`pump()` 抽干；模块只交 patch，落盘走 main 的单写队列 → `<outDir>/runtime/cache/<段>.json`；
 *   4. 读回六个片区＋守卫片区，打印字节／条目数／`status`／`produced`，把 `main.io.entries()` 的副作用清单落盘。
 *
 * ## 〔H39·FE〕这个脚本就是 E 组「重算入口」的可执行口径
 * 判据「**同一 (上次锚点, now) 算两遍，`data` 指纹逐字相同**」的跑法（`core/main.ts` 文件头「重算口径」同文）：
 * - **同一 main 上不做原地重算**：`takeSeq` 发号、`pump` 丢掉 `seq <= cursor.seq` 的旧号、`advanceCursor` 只前移
 *   ⇒ 重放旧号在盘上什么都不会重生。重算＝**两条隔离装配**：本脚本一次只跑一遍，两遍＝两个不同的 `<outDir>`；
 * - **固定钟**：`clock.now()` 恒返同一 epoch 秒（缺省取 `app/runtime/turns/9.json` 的 `input.atEpochSeconds`）；
 *   `--wall` 才是活墙钟——那是对照实验（「不注固定钟的跑两遍必不同」），**不是**幂等判据；
 * - **`stepTrace: null`**：`steps.jsonl` 只能追加，重算不许往产品 trace 里多写一行；
 * - **落点隔离**：本脚本拒绝把 `<outDir>` 落在 `app/runtime` 下，也拒绝复用非空缓存目录（两遍必须是两份干净副本）；
 * - 比指纹用 `app/scripts/fingerprint.mjs <runA> <runB>`（`payload` 层＝去掉 `trace`／`created`）。
 *
 * ## 用法
 *   node app/scripts/run-chain-sample.mjs <outDir> [--wall] [--dist <构建目录>]
 *   `<outDir>` 相对路径按**工作区根**解析；必须不存在或是空目录（干净副本）。
 *   `--dist` 缺省＝`app/dist`（装配方给；§边界 里写了它的前提：**dist 须与 `app/src` 同步**）。
 * 退出码：0＝六片区非空且 `status=produced`；1＝有片区没产出或泵报错；2＝用法／装配前提不成立。
 *
 * ## 边界（如实登记）
 * 注入的端口（`appraise`／`compose`／`wallSemantic`）是**样板侧的确定性桩**，返回数一律来自盘上真数据
 * （见 `SOURCES`）；产品的 `adapters/ui-api-wired.ts` 不注入 `TurnChainPorts`，不在本件写域内。
 * 本件读 `app/dist`（或 `--dist` 给的那份）：**dist 须与 `app/src` 同步**（重建 dist 属装配方，本脚本不自建）。
 * ⚠️ 读的是哪份构建**必须写进报告**：`--dist` 指向一份临时构建时，读数属于那份构建，不是产品 `app/dist`。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'); // app/scripts → 工作区根

/* ── 构建目录（`--dist`；缺省＝产品 `app/dist`。它不是判据的一部分，只是「读哪份构建」的交代） ── */
const argv = process.argv.slice(2);
const WALL = argv.includes('--wall');
const distIndex = argv.indexOf('--dist');
const distArg = distIndex >= 0 ? argv[distIndex + 1] : undefined;
if (distIndex >= 0 && distArg === undefined) {
  console.error('--dist 需要跟一个目录');
  process.exit(2);
}
const DIST = path.resolve(ROOT, distArg ?? path.join('app', 'dist'));
// 位置参数＝`<outDir>`（只有一个；多给就报错，不猜哪个是要的）
const positional = argv.filter((item, index) => {
  if (item === '--wall' || item === '--dist') return false;
  if (distIndex >= 0 && index === distIndex + 1) return false;
  return true;
});
const outArg = positional[0];
if (positional.length > 1) {
  console.error(`多余的位置参数：${positional.slice(1).join(' ')}（用法：<outDir> [--wall] [--dist <构建目录>]）`);
  process.exit(2);
}
if (outArg === undefined) {
  console.error('用法：node app/scripts/run-chain-sample.mjs <outDir> [--wall] [--dist <构建目录>]（<outDir> 相对路径按工作区根解析）');
  process.exit(2);
}

const { createMain, carrierOfSignal } = await import(pathToUrl(path.join(DIST, 'core/main.js')));
const { createTurnChainSpecs } = await import(pathToUrl(path.join(DIST, 'core/modules/turn-chain.js')));
const { createDiskCachePort } = await import(pathToUrl(path.join(DIST, 'core/cache/disk-port.js')));
const { presetOf, restingOf } = await import(pathToUrl(path.join(DIST, 'core/init/preset-gen.js')));
const { emotionValues, loadEmotionKernelCoefficients } = await import(pathToUrl(path.join(DIST, 'core/numeric/appraisal-emotion.js')));
const { expressionBaselineFrom } = await import(pathToUrl(path.join(DIST, 'core/derive/expression-baseline.js')));
const { PARAM_RANGE_BANDS } = await import(pathToUrl(path.join(DIST, 'core/compile/param-ranges.js')));

function pathToUrl(p) { return new URL('file://' + p.replace(/\\/g, '/')); }
function readJson(rel) { return JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8')); }

/* ── 入参来源（逐项可查；没有一项是本脚本自拟的数） ───────────────────────────── */
const SOURCES = {
  sentence: 'app/runtime/turns/9.json → input.what（盘上一轮真实用户句）',
  appraisalDims: 'app/runtime/_backup/snapshot.preslim.20261022T203227.json → character.appraisal（盘上真实评价六维）',
  emotionCurrent: 'app/runtime/snapshot.json → character.emotion（盘上当前情绪十维）',
  emotionResting: 'presetOf(snapshot.classId) + restingOf(...)（preset-gen/v8 现算，非自拟）',
  emotionPush: 'emotionValues(appraisalDims, eval-emo-coefficients)（评价→情绪映射核，系数读 app/data/eval-emo-coefficients.json）',
  emotionBetaGainRate: 'app/data/approved-values-stage3.json → inertia.beta_emo／inertia.push_gain_k／emo.decay_rate.<dim>',
  emotionBounds: 'core/compile/param-ranges.ts:PARAM_RANGE_BANDS 的 emo_* 区间',
  expressionBaseline: 'expressionBaselineFrom(presetOf(classId).values, restingOf(classId).resting).profile（现算）',
  fixedClock: 'app/runtime/turns/9.json → input.atEpochSeconds（盘上真数；`--wall` 时才换成活墙钟）',
  wallCategory: '样板输入：本轮用户句的壁类别＝其它（二选一里的普通对话；类别本身来自调用方，不是模块缺省）',
  wallSemantic: '样板桩：judge 恒返「不越界」——产品实现由 adapters 注入（本件写域外，未改）',
  compose: '样板桩：返回 _tmp/g4/route-run/app/runtime/cache/turn.json 里真实一轮的回复文本',
};

/* ── 落点（参数化：一次一遍，两遍＝两个 outDir；`argv`／`outArg` 见文件头那一段） ────────── */
const OUT = path.resolve(ROOT, outArg);
const productRuntime = path.join(ROOT, 'app', 'runtime');
if (OUT === productRuntime || OUT.startsWith(productRuntime + path.sep)) {
  console.error(`拒绝写：<outDir> 落在产品运行态下（${OUT}）——重算必须是隔离副本，不污染 app/runtime`);
  process.exit(2);
}
const cacheRoot = path.join(OUT, 'runtime', 'cache');
if (fs.existsSync(cacheRoot)) {
  const stale = fs.readdirSync(cacheRoot).filter((name) => name.endsWith('.json'));
  if (stale.length > 0) {
    console.error(`拒绝复用：${cacheRoot} 里已有 ${String(stale.length)} 份片区（${stale.sort().join(',')}）——两遍必须是两份干净副本，换一个空目录`);
    process.exit(2);
  }
}
const cursorFile = path.join(OUT, 'run', 'cursor.json');
fs.mkdirSync(path.join(OUT, 'run'), { recursive: true });
fs.mkdirSync(cacheRoot, { recursive: true });

const snapshot = readJson('app/runtime/snapshot.json');
const backup = readJson('app/runtime/_backup/snapshot.preslim.20261022T203227.json');
const turn9 = readJson('app/runtime/turns/9.json');
const approved = readJson('app/data/approved-values-stage3.json');
const routeTurn = readJson('_tmp/g4/route-run/app/runtime/cache/turn.json');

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

const sentence = turn9.input.what;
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
  if (current[dim] === undefined) throw new Error(`snapshot.character.emotion 缺 ${dim}`);
  if (resting[dim] === undefined) throw new Error(`restingOf 缺 ${dim}`);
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

/* ── 装配：base main ＋ turn-chain 的 8 段＋守卫（on 折到承载信号） ──────────────── */
// 〔H39·FE〕固定钟：判据里的「同 now」。`--wall` ＝活墙钟对照（跑两遍必不同，不许当不幂等证据）
const FIXED_NOW = WALL ? Math.floor(Date.now() / 1000) : turn9.input.atEpochSeconds;
const clock = { now: () => ({ __kind: 'timestamp', epochSeconds: FIXED_NOW }) };
const cache = createDiskCachePort({ root: cacheRoot });
// 〔H39·FE〕`stepTrace: null`：`steps.jsonl` 只能追加，重算不许往 trace 面多写一行（见 core/main.ts 重算口径）
const main = createMain({ clock, cache, cacheRoot, cursorFile, stepTrace: null });

const ports = {
  // 样板桩（产品实现由 adapters 注入；本件写域外）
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

/* ── 读数：六片区 ＋ 上游读取证据 ─────────────────────────────────────────────── */
const SIX = ['wall', 'appraisal', 'emotion', 'expression', 'speech', 'turn-write'];
const partitions = SIX.map((owner) => {
  const file = path.join(cacheRoot, `${owner}.json`);
  const bytes = fs.statSync(file).size;
  const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
  const entry = raw.entries[raw.entries.length - 1];
  return {
    owner,
    file: path.relative(ROOT, file).replace(/\\/g, '/'),
    bytes,
    entries: raw.entries.length,
    seq: entry.trace.seq,
    trigger: entry.trace.trigger,
    status: entry.data.status,
    outKeys: entry.data.out === null ? [] : Object.keys(entry.data.out),
    gaps: entry.data.gaps,
  };
});

const guard = JSON.parse(fs.readFileSync(path.join(cacheRoot, 'turn-chain.json'), 'utf8'));
const guardEntry = guard.entries[guard.entries.length - 1];
const turnWrite = JSON.parse(fs.readFileSync(path.join(cacheRoot, 'turn-write.json'), 'utf8')).entries.at(-1).data;
const expression = JSON.parse(fs.readFileSync(path.join(cacheRoot, 'expression.json'), 'utf8')).entries.at(-1).data;

const io = main.io.entries();
const out = {
  sources: SOURCES,
  outDir: path.relative(ROOT, OUT).replace(/\\/g, '/'),
  fixedNow: FIXED_NOW,
  clockMode: WALL ? 'wall（对照实验，不是判据）' : 'fixed',
  pump: {
    stopped: report.stopped,
    error: report.error ?? null,
    processed: report.processed.map((item) => ({ seq: item.seq, signal: item.id, modules: item.modules, wrote: item.wrote })),
    sweeps: report.sweeps,
  },
  partitions,
  guard: {
    seq: guardEntry.data.seq,
    produced: guardEntry.data.produced,
    notProduced: guardEntry.data.notProduced,
    sixProduced: guardEntry.data.sixProduced,
    sixNotProduced: guardEntry.data.sixNotProduced,
    vacuous: guardEntry.data.vacuous,
    sixVacuous: guardEntry.data.sixVacuous,
  },
  upstreamReadEvidence: {
    expressionUpstreamKeys: expression.out.profile,
    turnWriteSections: turnWrite.out.sections,
    turnWriteWritebackSegments: Object.keys(turnWrite.out.writeback),
  },
  io,
  stepTrace: {
    // 〔H39·FE〕重算的 steps 落点读数：本件传 stepTrace:null ⇒ 不应出现任何 kind='step' 的落盘回执
    stepReceipts: io.filter((item) => item.kind === 'step').length,
  },
};
fs.writeFileSync(path.join(OUT, 'run.json'), `${JSON.stringify(out, null, 2)}\n`);
console.log(JSON.stringify(out, null, 2));

if (report.stopped === 'error') process.exit(1);
const bad = partitions.filter((item) => item.entries === 0 || item.status !== 'produced');
if (bad.length > 0) {
  console.error(`FAIL 非 produced 的片区：${bad.map((b) => b.owner + ':' + b.status).join('／')}`);
  process.exit(1);
}
if (out.stepTrace.stepReceipts !== 0) {
  console.error(`FAIL 重算往 steps 面写了 ${String(out.stepTrace.stepReceipts)} 行（应为 0：stepTrace 必须是 null）`);
  process.exit(1);
}
console.log(`CACHEFLOW PASS：六片区均非空且 status=produced（seq=${partitions[0].seq}／fixedNow=${FIXED_NOW}／outDir=${out.outDir}）`);
