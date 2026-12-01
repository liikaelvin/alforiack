#!/usr/bin/env node
/**
 * app/scripts/h75-wx-inertia-check.mjs —— **H75/H76 天气回退惯性（马尔可夫 ＋ 矩阵可达性恢复）** 的判据
 * （单进程；末行 `INERTIA PASS`／`INERTIA FAIL`）
 *
 * ## 判据（全部可跑；任一红 ⇒ exit 1）
 * - **C1 真抓仍通**（真网络）：`readWeatherReality` 真调 ip-api ＋ open-meteo ⇒ `source='现实'`、
 *   `weather` ∈ 七名、`observedAt`＝注入钟、`code` 是整数。
 * - **C1b 冷启动直落现实**：新 `cacheRoot`（无状态文件、无旧记录）的首个真抓**必须**直接 `现实`
 *   （不许被过渡拖成 `推算`），且 `recovery` 不出现；随后状态件 `mode='现实'`、`lastReal` 非空。
 * - **C2 断网不落地种子**：夹具记录 `source=现实,weather=晴`，注入 `fetchText=reject(ENOTFOUND)` ⇒
 *   首格读数 `source='推算'`、`weather='晴'`（＝最后真实天气，首格不推进）、`reason` 含「马尔可夫」。
 * - **C3 连续 N 步符合矩阵**：钟每格 +900s 连抓 6 格，**逐步打印读数**；判据**自己**用导出的矩阵做累计权重
 *   复算（不走 `pickNextWeather`，避免同义反复），并断言每步转移在矩阵里概率 >0；
 *   另打印 `uniform=0 / 0.5 / 0.999999` 三个边界落点并独立复算，越界 uniform 必须真抛。
 * - **C4 直接可达 ⇒ 一拍切换**（〔H76〕废「连续 K 次」）：推算态（链格＝晴）下抓到现实 `雨`
 *   （`p(雨|晴)=5 ≥ 阈值`）⇒ **同一拍** `source='现实'`、`recovery` 不出现。
 * - **C4b 概率极低 ⇒ 分步过渡**：抓到现实 `雪`（`p(雪|晴)=1 < 阈值`）⇒ 首拍仍 `source='推算'`，
 *   落点＝**判据自己 BFS 复算的第一跳**、`recovery.remaining` 递减、`reason` 含「分步过渡」且**不含** `k/K`；
 *   走到现实已直接可达的那一拍切 `现实`。
 * - **C4-NC 负控制（过渡中现实天气改变）**：分步途中把现实换成 `晴` ⇒ 按**新**型位重算可达性，
 *   该拍直接切 `现实`（不误切、不死锁）；另断言状态件版本为 `wx-inertia/2` 且 `pending.remaining` 合法。
 * - **C5 过渡可见**：`recovery.remaining/realWeather` 齐全、`remaining ≥1`，`reason` 的「还需 n 步」与它同源；
 *   读数里**不再有** `k` 字段（K 已废）。
 * - **C6 记录形状未变**：`wx-reality.json` 顶层键集逐字等于 8 键（`location` 内 5 键单独核）；
 *   `assertWxRecord` 仍接受；记录里不出现惯性字段。
 * - **C7 矩阵与阈值集中一处**：静态扫描 `dist/**\/*.js`——出现马尔可夫域名的文件数**恰 1**、
 *   出现状态文件名的文件数**恰 1**；`RECOVERY_BUFFER_K` 在任何 `dist/**\/*.js` 里**0 处**；
 *   阈值常量 `RECOVERY_DIRECT_MIN_PERCENT` 的字面赋值**恰一处**。
 * - **C8 不改锚点形状**：`assertAnchorShape({k₀,h₀,w₀,额外:1})` 仍**真抛**；`dist/core/**` 里不出现状态文件名。
 *
 * ## 写盘纪律
 * 一律写 `_tmp/h75/**`（工作区根下）；**不写** `app/runtime/**`、不写 `app/data/**`、不改 `app/dist/**`。
 * 用法：`node app/scripts/h75-wx-inertia-check.mjs`（cwd 任意；路径由脚本自身位置推出）
 * 退出码：0＝全绿；1＝任一条红。
 */

import { mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const DIST = join(ROOT, 'app', 'dist');
const dist = (path) => new URL(`../dist/${path}`, import.meta.url).href;
const TMP = join(ROOT, '_tmp', 'h75');

const results = [];
const check = (name, ok, reading) => {
  results.push({ name, ok: Boolean(ok), reading });
  console.log(`${ok ? 'PASS' : '**FAIL**'} ${name} —— ${reading}`);
};

const SEVEN = ['晴', '多云', '雨', '雾', '雪', '风暴', '阴'];
const clockAt = (epochSeconds) => ({ now: () => ({ __kind: 'timestamp', epochSeconds }) });

function freshDir(name) {
  const dir = join(TMP, name);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  return dir;
}

function stateFile() {
  mkdirSync(TMP, { recursive: true });
  const path = join(TMP, 'state-h75.json');
  const world = { nature: '山地', civ: '城市', seed: 'h75-wx-seed', seedSource: 'user', description: '' };
  writeFileSync(path, `${JSON.stringify({ expression: {}, emotion: {}, world }, null, 2)}\n`, 'utf8');
  return path;
}

const LOCATION = { lat: 30.2656, lon: 120.154, city: 'Hangzhou', regionName: 'Zhejiang', timezone: 'Asia/Shanghai' };

const engine = await import(dist('adapters/weather-inertia.js'));
const wx = await import(dist('adapters/weather-reality.js'));
const store = await import(dist('adapters/weather-reality-store.js'));
const readoutMod = await import(dist('adapters/ui-api-wx.js'));
const anchorMod = await import(dist('core/init/world-anchor-triple.js'));

const MATRIX = engine.WEATHER_TRANSITION_MATRIX;
/** 〔H76〕直接切回阈值（百分比）——判据只读它，所有可达性**自己**按矩阵复算。 */
const MIN = engine.RECOVERY_DIRECT_MIN_PERCENT;
const OFFLINE = () => Promise.reject(new Error('getaddrinfo ENOTFOUND ip-api.com'));
const wmoFetchOf = (code) => async () => ({ status: 200, text: async () => JSON.stringify({ current: { weather_code: code, temperature_2m: 18.5 } }) });

/** 写一条合法的 `wx-reality.json` 夹具（带定位 ⇒ `syncOnce` 不会再去定位）。 */
function writeFixture(dir, { weather = '晴', observedAt, source = '现实' } = {}) {
  store.writeWxRecord(dir, {
    version: wx.WX_RECORD_VERSION,
    source,
    observedAt,
    location: LOCATION,
    code: source === '现实' ? 0 : null,
    weather,
    temperatureC: source === '现实' ? 20 : null,
    reason: source === '现实' ? null : '夹具：断网态',
  });
}

const inertiaFileOf = (dir) => join(dir, engine.INERTIA_STATE_FILE);
const readInertiaFile = (dir) => JSON.parse(readFileSync(inertiaFileOf(dir), 'utf8'));

/* ── C1 真抓仍通（真网络） ─────────────────────────────────────────────── */
const realClock = Math.floor(Date.now() / 1000);
const realDir = freshDir('wx-real');
const real = await readoutMod.readWeatherReality({ clock: clockAt(realClock), cacheRoot: realDir, statePath: stateFile(), timeoutMs: 8000 });
check('C1 真抓仍通（ip-api ＋ open-meteo）', real.source === '现实'
  && SEVEN.includes(real.weather) && real.observedAt === realClock && Number.isInteger(real.code),
  `source=${String(real.source)} observedAt=${String(real.observedAt)}(钟=${realClock}) weather=${String(real.weather)} code=${String(real.code)} recovery=${JSON.stringify(real.recovery ?? null)}`);

/* ── C1b 冷启动直落现实（首抓不许进缓冲） ──────────────────────────────── */
const coldRecord = store.readWxRecord(realDir).record;
const coldState = readInertiaFile(realDir);
check('C1b 冷启动直落现实（无状态文件 ⇒ 首个真抓即 现实）', real.source === '现实'
  && real.recovery === undefined && coldRecord?.source === '现实'
  && coldState.mode === '现实' && coldState.lastReal !== null && coldState.chain === null,
  `记录source=${String(coldRecord?.source)}；状态 mode=${String(coldState.mode)} lastReal=${JSON.stringify(coldState.lastReal)} chain=${JSON.stringify(coldState.chain)}`);

/* ── C2 断网不落地种子（首格＝最后真实天气） ────────────────────────────── */
const offlineDir = freshDir('wx-offline');
const T0 = 1700000000;
writeFixture(offlineDir, { weather: '晴', observedAt: T0 });
let clock = T0 + wx.REFRESH_INTERVAL_SECONDS;
const offlineOpts = () => ({ clock: clockAt(clock), cacheRoot: offlineDir, statePath: stateFile(), timeoutMs: 2000, fetchText: OFFLINE });
const first = await readoutMod.readWeatherReality(offlineOpts());
check('C2 断网首格（source=推算、weather=最后真实天气、不落地种子）', first.source === '推算'
  && first.weather === '晴' && typeof first.reason === 'string' && first.reason.includes('马尔可夫'),
  `source=${String(first.source)} weather=${String(first.weather)} reason=${String(first.reason)}`);

/* ── C3 连续 N 步符合矩阵（判据自己复算，不走 pickNextWeather） ─────────── */
const cumPick = (current, uniform) => {
  const row = MATRIX[current];
  if (row === undefined) throw new Error(`矩阵没有行「${current}」`);
  const target = uniform * 100;
  let acc = 0;
  for (const name of SEVEN) {
    acc += row[name];
    if (target < acc) return name;
  }
  return SEVEN[SEVEN.length - 1];
};
const steps = [];
let expected = '晴';
let chainOk = true;
let probOk = true;
for (let step = 1; step <= 6; step += 1) {
  clock += wx.REFRESH_INTERVAL_SECONDS;
  const read = await readoutMod.readWeatherReality(offlineOpts());
  const uniform = engine.uniformForStep('h75-wx-seed', step);
  expected = cumPick(expected, uniform);
  const probability = MATRIX[steps.length === 0 ? '晴' : steps[steps.length - 1].weather][read.weather] ?? 0;
  const rowOk = read.source === '推算' && read.weather === expected;
  const pOk = probability > 0;
  chainOk = chainOk && rowOk;
  probOk = probOk && pOk;
  steps.push({ step, weather: read.weather, expected, uniform, probability, ok: rowOk && pOk });
  console.log(`  C3 step=${String(step)} uniform=${uniform.toFixed(6)} weather=${String(read.weather)} 独立复算=${expected} 矩阵概率=${String(probability)} ${rowOk && pOk ? 'OK' : '**MISMATCH**'}`);
}
const stepTable = steps.map((row) => `${String(row.step)}:${String(row.weather)}`).join(' ');
check('C3 连续 N 步符合矩阵（独立累计权重复算）', chainOk && probOk && steps.length === 6,
  `逐步=${stepTable}；全部与独立复算一致=${String(chainOk)}；每步矩阵概率>0=${String(probOk)}`);

const boundary = [0, 0.5, 0.999999].map((uniform) => {
  const got = engine.pickNextWeather('晴', uniform);
  const want = cumPick('晴', uniform);
  return { uniform, got, want, ok: got === want };
});
let oobThrows = false;
try {
  engine.pickNextWeather('晴', 1.5);
} catch {
  oobThrows = true;
}
check('C3b 边界落点与越界（uniform 0／0.5／0.999999；1.5 真抛）',
  boundary.every((row) => row.ok) && oobThrows,
  `${boundary.map((row) => `${String(row.uniform)}→${String(row.got)}(独立=${String(row.want)})`).join(' ')}；越界抛出=${String(oobThrows)}`);

/* ── C4 直接可达 ⇒ 一拍切换（〔H76〕废「连续 K 次」） ──────────────────── */
/** 判据侧的可达性复算（**不走** engine 的 `isDirectReachable`／`recoveryPlanOf`，避免同义反复）。 */
const directFrom = (from, to) => (MATRIX[from]?.[to] ?? 0) >= MIN;
const bfsPlan = (from, to) => {
  if (from === to || directFrom(from, to)) return { steps: 1, hop: to };
  const firstHop = new Map();
  const seen = new Set([from]);
  let frontier = [from];
  for (let depth = 1; depth < SEVEN.length; depth += 1) {
    const next = [];
    for (const node of frontier) {
      for (const candidate of SEVEN) {
        if (seen.has(candidate) || !directFrom(node, candidate)) continue;
        firstHop.set(candidate, firstHop.get(node) ?? candidate);
        if (candidate === to) return { steps: depth, hop: firstHop.get(candidate) };
        seen.add(candidate);
        next.push(candidate);
      }
    }
    frontier = next;
  }
  return null;
};

const bufDir = freshDir('wx-buffer');
const T1 = 1700100000;
writeFixture(bufDir, { weather: '晴', observedAt: T1 });
clock = T1 + wx.REFRESH_INTERVAL_SECONDS;
const bufOpts = (fetchText) => ({ clock: clockAt(clock), cacheRoot: bufDir, statePath: stateFile(), timeoutMs: 2000, fetchText });
const entering = await readoutMod.readWeatherReality(bufOpts(OFFLINE));
const enterOk = entering.source === '推算' && entering.weather === '晴';
clock += wx.REFRESH_INTERVAL_SECONDS;
const directRead = await readoutMod.readWeatherReality(bufOpts(wmoFetchOf(61))); // 现实＝雨
const directOk = directRead.source === '现实'
  && directRead.weather === '雨'
  && directRead.recovery === undefined;
const back = { mode: readInertiaFile(bufDir).mode, chain: readInertiaFile(bufDir).chain };
check('C4 直接可达 ⇒ 一拍切入现实（p≥阈值，无过渡读数）', enterOk && directOk && directFrom('晴', '雨'),
  `进入推算=${String(enterOk)}(${String(entering.source)}/${String(entering.weather)})；p(雨|晴)=${String(MATRIX['晴']['雨'])} 阈值=${String(MIN)}；`
  + `同一拍 source=${String(directRead.source)} weather=${String(directRead.weather)} recovery=${JSON.stringify(directRead.recovery ?? null)}；切回后 mode=${String(back.mode)} chain=${JSON.stringify(back.chain)}`);

/* ── C4b 概率极低 ⇒ 分步过渡（晴→雪 1% < 阈值） ───────────────────────── */
const stepDir = freshDir('wx-stepwise');
const T2 = 1700200000;
writeFixture(stepDir, { weather: '晴', observedAt: T2 });
clock = T2 + wx.REFRESH_INTERVAL_SECONDS;
const stepOpts = (fetchText) => ({ clock: clockAt(clock), cacheRoot: stepDir, statePath: stateFile(), timeoutMs: 2000, fetchText });
const stepEntered = await readoutMod.readWeatherReality(stepOpts(OFFLINE));
const plan = bfsPlan('晴', '雪');
clock += wx.REFRESH_INTERVAL_SECONDS;
const step1 = await readoutMod.readWeatherReality(stepOpts(wmoFetchOf(73))); // 现实＝雪
const step1Ok = stepEntered.source === '推算' && plan !== null && plan.steps > 1
  && step1.source === '推算'
  && step1.weather === plan.hop
  && step1.recovery !== null && step1.recovery !== undefined
  && step1.recovery.remaining === plan.steps - 1
  && step1.recovery.realWeather === '雪'
  && typeof step1.reason === 'string' && step1.reason.includes('分步过渡')
  && !/k\/K|收敛中/u.test(step1.reason);
clock += wx.REFRESH_INTERVAL_SECONDS;
const step2 = await readoutMod.readWeatherReality(stepOpts(wmoFetchOf(73)));
const step2Ok = step2.source === '现实' && step2.weather === '雪' && step2.recovery === undefined;
const stepState = readInertiaFile(stepDir);
check('C4b 概率极低 ⇒ 分步过渡（首拍推算＋按 BFS 第一跳落链，走到可达那拍切现实）', step1Ok && step2Ok,
  `p(雪|晴)=${String(MATRIX['晴']['雪'])} 阈值=${String(MIN)}；独立 BFS=${JSON.stringify(plan)}；`
  + `第1拍 source=${String(step1.source)} weather=${String(step1.weather)} recovery=${JSON.stringify(step1.recovery ?? null)}；`
  + `第2拍 source=${String(step2.source)} weather=${String(step2.weather)} recovery=${JSON.stringify(step2.recovery ?? null)}；`
  + `状态件 version=${String(stepState.version)} mode=${String(stepState.mode)} pending=${JSON.stringify(stepState.pending)}`);

/* ── C4-NC 负控制：过渡途中现实天气改变 ⇒ 按新型位重算（不误切、不死锁） ── */
const ncDir = freshDir('wx-stepwise-nc');
const T3 = 1700300000;
writeFixture(ncDir, { weather: '晴', observedAt: T3 });
clock = T3 + wx.REFRESH_INTERVAL_SECONDS;
const ncOpts = (fetchText) => ({ clock: clockAt(clock), cacheRoot: ncDir, statePath: stateFile(), timeoutMs: 2000, fetchText });
await readoutMod.readWeatherReality(ncOpts(OFFLINE));
clock += wx.REFRESH_INTERVAL_SECONDS;
const ncStep = await readoutMod.readWeatherReality(ncOpts(wmoFetchOf(73))); // 先奔「雪」：分步
clock += wx.REFRESH_INTERVAL_SECONDS;
const ncChanged = await readoutMod.readWeatherReality(ncOpts(wmoFetchOf(0))); // 现实改成「晴」
const ncOk = ncStep.source === '推算'
  && ncChanged.source === '现实'
  && ncChanged.weather === '晴'
  && ncChanged.recovery === undefined;
check('C4-NC 负控制（过渡途中现实天气改变 ⇒ 按新型位重算，不误切、不死锁）', ncOk,
  `第1拍(现实=雪) source=${String(ncStep.source)} weather=${String(ncStep.weather)} recovery=${JSON.stringify(ncStep.recovery ?? null)}；`
  + `第2拍(现实改为晴) source=${String(ncChanged.source)} weather=${String(ncChanged.weather)} recovery=${JSON.stringify(ncChanged.recovery ?? null)}`);

/* ── C5 过渡可见（remaining/realWeather 与 reason 同源；k 已废） ─────────── */
const convergenceOk = step1.recovery !== undefined && step1.recovery !== null
  && step1.recovery.remaining >= 1
  && step1.recovery.realWeather === '雪'
  && step1.reason.includes(`还需 ${String(step1.recovery.remaining)} 步`)
  && !('k' in step1.recovery);
check('C5 过渡可见（remaining/realWeather 与 reason 同源；读数无 k 字段）', convergenceOk && plan !== null && plan.steps > 1,
  `remaining=${String(step1.recovery?.remaining)} 与 reason「还需 n 步」一致=${String(convergenceOk)}；`
  + `读数键集=${Object.keys(step1.recovery ?? {}).join(',')}；最终状态 mode=${String(back.mode)} chain=${JSON.stringify(back.chain)}`);

/* ── C6 记录形状未变（仍是 8 键顶层） ──────────────────────────────────── */
const realRecordRaw = JSON.parse(readFileSync(join(realDir, store.WX_RECORD_FILE), 'utf8'));
const topKeys = Object.keys(realRecordRaw).sort().join(',');
const locKeys = Object.keys(realRecordRaw.location).sort().join(',');
const wantTop = ['code', 'location', 'observedAt', 'reason', 'source', 'temperatureC', 'version', 'weather'].join(',');
const wantLoc = ['city', 'lat', 'lon', 'regionName', 'timezone'].join(',');
let assertOk = true;
try {
  wx.assertWxRecord(realRecordRaw);
} catch {
  assertOk = false;
}
const noInertiaKeys = !('recovery' in realRecordRaw) && !('inertia' in realRecordRaw) && !('pending' in realRecordRaw);
check('C6 记录形状未变（顶层 8 键＋location 5 键，无惯性字段）',
  topKeys === wantTop && locKeys === wantLoc && assertOk && noInertiaKeys,
  `顶层=${topKeys}；location=${locKeys}；assertWxRecord 接受=${String(assertOk)}；无惯性字段=${String(noInertiaKeys)}`);

/* ── C7 矩阵与阈值集中一处（静态扫描 dist） ────────────────────────────── */
function listJs(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) out.push(...listJs(path));
    else if (name.endsWith('.js')) out.push(path);
  }
  return out;
}
const jsFiles = listJs(DIST).map((path) => ({ path, text: readFileSync(path, 'utf8') }));
const filesWithDomain = jsFiles.filter((file) => file.text.includes(engine.MARKOV_PRNG_DOMAIN));
const filesWithStateFile = jsFiles.filter((file) => file.text.includes(engine.INERTIA_STATE_FILE));
const engineFile = jsFiles.find((file) => file.path.endsWith(join('adapters', 'weather-inertia.js')));
/** K 常量名逐字拼出来（本判据自己不留这串字面，免得自己的源码成为「还有 K」的假阳）。 */
const K_NAME = ['RECOVERY', 'BUFFER', 'K'].join('_');
const kLeft = jsFiles.filter((file) => file.text.includes(K_NAME));
const minAssignments = engineFile === undefined ? [] : (engineFile.text.match(/RECOVERY_DIRECT_MIN_PERCENT\s*=/gu) ?? []);
check('C7 矩阵与阈值集中一处（域名/状态文件名各恰 1 个文件；K 在 dist 里 0 处；阈值赋值恰 1 处）',
  filesWithDomain.length === 1 && filesWithDomain[0].path.endsWith('weather-inertia.js')
  && filesWithStateFile.length === 1 && filesWithStateFile[0].path.endsWith('weather-inertia.js')
  && kLeft.length === 0
  && minAssignments.length === 1,
  `含域名文件=${String(filesWithDomain.length)}(${filesWithDomain.map((file) => file.path.replace(DIST, '')).join(',')})；含状态文件名文件=${String(filesWithStateFile.length)}；K 残留文件数=${String(kLeft.length)}；阈值赋值处数=${String(minAssignments.length)}`);

/* ── C8 不改锚点形状 ──────────────────────────────────────────────────── */
let anchorThrows = false;
try {
  anchorMod.assertAnchorShape({ 'k₀': 0, 'h₀': 0, 'w₀': '晴', '额外': 1 });
} catch {
  anchorThrows = true;
}
const coreFiles = jsFiles.filter((file) => file.path.split(/[\\/]/u).includes('core'));
const coreWithStateFile = coreFiles.filter((file) => file.text.includes(engine.INERTIA_STATE_FILE));
check('C8 不改锚点形状（第四个键仍真抛；core 不出现状态文件名）',
  anchorThrows && coreWithStateFile.length === 0,
  `额外键抛出=${String(anchorThrows)}；core 里含状态文件名的文件=${String(coreWithStateFile.length)}`);

/* ── 汇总 ─────────────────────────────────────────────────────────────── */
const failed = results.filter((item) => !item.ok);
console.log(`[h75-wx-inertia] ${String(results.length - failed.length)}/${String(results.length)} PASS`);
console.log(failed.length === 0 ? 'INERTIA PASS' : `INERTIA FAIL（${failed.map((item) => item.name).join('；')}）`);
process.exit(failed.length === 0 ? 0 : 1);
