#!/usr/bin/env node
/**
 * app/scripts/check-snapshot.mjs —— **G5 断面完整性断言**（任一条红 ⇒ exit 1，并点名缺哪个字段）
 *
 * ## 它挡什么
 * 「断面缺一条输入，没人当场报」——`e2e2-s012` 实跑：初始化只产出骨架断面（无 `character`、`world` 缺 `at`），
 * 几步之后 `POST /turn` 才 500（`[derive/snapshot-view] 缺 at（epoch 秒）…`）。等到 `/turn` 才发现，
 * 现场已经离写入点很远了。本件把判据放在**断面文件本身**：对指定断面跑一遍派生视图，缺输入**立刻**红并点名。
 *
 * ## 判据（逐条带绝对路径；任一条红即 exit 1）
 * - **D1 文件可读**：断面存在且是合法 JSON（缺件／坏 JSON ⇒ 红，指名文件）。
 * - **D2 输入与状态齐**：`core/derive/slim.ts:INPUT_STATE_PATHS` 每一条都在文件里（清单取自产品件，
 *   本脚本**不另写一份**）；缺哪条就点名哪条（例：`character.emotion`）。
 * - **D3 派生视图算得出**：`deriveSnapshotView(inputsOfSnapshot(raw))` 必须不抛；抛了什么就照原文打印
 *   （该函数的报错自带字段名，如 `缺 at（epoch 秒）`／`断面世界输入缺 seed`）。
 * - **D4 派生叶子逐条有值**：`derivedLeafPaths(view)` 的每一条都不是 `undefined`／`null`；
 *   字符串非空白、数字有限（**不判非零**——`0` 可以是合法值，阈值不在此自定）。
 * - **D5（读数，不判红）**：盘上还剩几个派生块（`DERIVED_SNAPSHOT_BLOCKS`）。瘦身由写侧负责（`B2`），
 *   本件只报读数，不把「盘上有派生」当红——那属于别人的口径，不在此处改判。
 *
 * ## 指定的断面是哪几个
 * - 缺省：**真盘断面** `app/runtime/snapshot.json` ＋ **新建断面**（同一份判据跑两遍）。
 * - `--snapshot <file>`（可重复）：只查给定的文件，不再跑新建断面（`--fresh` 可显式要求也跑）。
 * - **新建断面怎么来**：在干净副本（只复制 `app/data`，`app/runtime` **空**）里从零走
 *   `POST /init/archive` → `/init/compile` → `/init/confirm`（起真服务、真装配 `buildAllRoutes`、真实墙钟；
 *   真模型口照产品件接上但初始化三步不调模型），确认之后**立刻**查副本里刚写下的那份断面。
 *   初始化请求体里的每一项都取自仓内既有件，**本脚本一个值都不新造**（来源逐项写在 `freshInputsOf()` 的注释里）。
 *
 * ## 负控制（`--neg-control`；证明判据**能红**，不是恒绿）
 * 以真盘断面为基线，在 `_tmp/f3c/neg/` 下逐条造**改了必红**的副本，用**与主流程同一个函数**（`checkFile`）跑：
 * - **NC-1 删 `at`** ⇒ 必须红，且失败原文里出现 `at`；
 * - **NC-2 删 `world.seed`** ⇒ 必须红，且点名 `seed`；
 * - **NC-3 删 `classId`** ⇒ 必须红，且点名 `classId`；
 * - **NC-4 删 `character.emotion`** ⇒ 必须红，且点名 `character.emotion`
 *   （这条只由 D2 抓得住——派生视图对缺 `emotion` 是容忍的 ⇒ 证明「输入与状态齐」是与 D3 分开的一道钩子）。
 * 四条都红 ⇒ 打印 `SNAPSHOT NEG CONTROL PASS` 且 exit 0；任一条没红 ⇒ 本件自身失效，exit 1。
 * 负控制只写 `_tmp/f3c/neg/`，**不碰真盘断面**。
 *
 * ## 写盘纪律
 * - 新建断面在**副本**里做（缺省 `_tmp/f3c/fresh-run`；`--run-dir` 可改），`process.chdir` 到副本后产品件的
 *   相对路径全落在副本；真实 `app/runtime/*` 只读（`app/dist` 按绝对路径 import）。
 * - 本脚本只在副本根、`_tmp/f3c/**`（`--json` 时）下写文件。
 *
 * ## 数的来源（不新造）
 * - 输入清单／派生块清单／派生叶子：全部来自 `app/dist/core/derive/**` 的既有导出，本件不抄口径。
 * - 初始化请求体：`app/data/archive.sample.json:blocks`（档案正文）／`app/data/archive.sample.json` 的各文本块
 *   （拼接成初始记忆散文）／真盘断面的 `classId`、`world.nature|civ|seed`、`character.archive`（6 项死档案）
 *   —— 见 `freshInputsOf()`。
 * - 超时／句柄：不设自定阈值；`--json` 只写读数文件。
 *
 * 用法（cwd 任意）：
 *   node app/scripts/check-snapshot.mjs                    # 真盘断面 + 新建断面
 *   node app/scripts/check-snapshot.mjs --snapshot <file>  # 指定断面（可重复）
 *   node app/scripts/check-snapshot.mjs --no-fresh         # 跳过新建断面
 *   node app/scripts/check-snapshot.mjs --run-dir <dir>    # 新建断面的副本目录
 *   node app/scripts/check-snapshot.mjs --neg-control      # 只跑负控制（NC-1..NC-4）
 *   node app/scripts/check-snapshot.mjs --json <file>      # 另外把读数写成 JSON
 * 退出码：0＝全部断面都过（负控模式下四条都真红）；1＝任一断面红，或本件自身失效。
 */
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const SELF = fileURLToPath(import.meta.url);
const dist = (file) => pathToFileURL(path.join(ROOT, 'app/dist', file)).href;
const argOf = (name, fallback = null) => {
  const at = process.argv.indexOf(`--${name}`);
  return at === -1 || process.argv[at + 1] === undefined ? fallback : process.argv[at + 1];
};
const argsOf = (name) => {
  const out = [];
  for (let i = 0; i < process.argv.length; i += 1) {
    if (process.argv[i] === `--${name}` && process.argv[i + 1] !== undefined) out.push(process.argv[i + 1]);
  }
  return out;
};
const hasFlag = (name) => process.argv.includes(`--${name}`);

/** 真盘断面（产品读口 `core/snapshot.ts:SNAPSHOT_FILE` 的相对路径，按仓根解析）。 */
const DISK_SNAPSHOT = 'app/runtime/snapshot.json';
const RUN_DIR = argOf('run-dir', '_tmp/f3c/fresh-run');
const RUN = path.resolve(ROOT, RUN_DIR);
const NEG_DIR = path.join(ROOT, '_tmp', 'f3c', 'neg');
const SESSION_TOKEN = 'sess-check-snapshot';
const PAIRING_CODE = 'pair-check-snapshot';
/** 会话窗口后的日志前缀（失败细节一律带 `[check-snapshot]`，便于从 gate 输出里捞）。 */
const TAG = '[check-snapshot]';

const absOf = (file) => (path.isAbsolute(file) ? file : path.resolve(ROOT, file));
const relOf = (file) => path.relative(ROOT, file).split(path.sep).join('/');
const readJson = (file) => JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/u, ''));
const sha256 = (file) => createHash('sha256').update(readFileSync(file)).digest('hex');
const errText = (error) => (error instanceof Error ? `${error.message}` : String(error));
const seconds = () => Math.floor(Date.now() / 1000);

/* ───────────────────────── 判据：对一份断面文件跑 D1–D5 ───────────────────────── */

/** 产品件的清单／函数（同一份口径，不另抄）：清单与算式都从这里来。 */
let SNAPSHOT_API = null;
async function snapshotApi() {
  if (SNAPSHOT_API === null) {
    const derive = await import(dist('core/derive/index.js'));
    SNAPSHOT_API = {
      deriveSnapshotView: derive.deriveSnapshotView,
      inputsOfSnapshot: derive.inputsOfSnapshot,
      derivedLeafPaths: derive.derivedLeafPaths,
      DERIVED_SNAPSHOT_BLOCKS: derive.DERIVED_SNAPSHOT_BLOCKS,
      INPUT_STATE_PATHS: derive.INPUT_STATE_PATHS,
      blockAt: derive.blockAt,
    };
  }
  return SNAPSHOT_API;
}

/**
 * 对**一份断面文件**跑 D1–D5，返回读数（不退出）。
 * `failures` 每条都以 `D<n> ` 开头并**点名**缺的字段／文件；`failures.length === 0` 才算这份断面过。
 */
async function checkFile(file, label) {
  const api = await snapshotApi();
  const abs = absOf(file);
  const out = {
    label, file: relOf(abs), sha256: null, ok: false,
    failures: [], missingInputs: [], deriveError: null,
    derivedLeaves: 0, invalidLeaves: [], derivedBlocksOnDisk: [],
  };
  // ── D1 文件可读 ──
  if (!existsSync(abs)) {
    out.failures.push(`D1 断面文件不存在：${relOf(abs)}`);
    return out;
  }
  let raw = null;
  try {
    raw = JSON.parse(readFileSync(abs, 'utf8').replace(/^\uFEFF/u, ''));
  } catch (error) {
    out.failures.push(`D1 断面不是合法 JSON：${relOf(abs)}｜${errText(error)}`);
    return out;
  }
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
    out.failures.push(`D1 断面不是 JSON 对象：${relOf(abs)}｜读到 ${raw === null ? 'null' : Array.isArray(raw) ? 'array' : typeof raw}`);
    return out;
  }
  out.sha256 = sha256(abs);

  // ── D2 输入与状态齐（清单＝产品件 `INPUT_STATE_PATHS`） ──
  out.missingInputs = api.INPUT_STATE_PATHS.filter((p) => api.blockAt(raw, p) === undefined);
  for (const p of out.missingInputs) out.failures.push(`D2 断面缺输入／状态：${p}（${relOf(abs)}）`);

  // ── D3 派生视图算得出 ──
  let view = null;
  try {
    view = api.deriveSnapshotView(api.inputsOfSnapshot(raw));
  } catch (error) {
    out.deriveError = errText(error);
    out.failures.push(`D3 派生视图算不出：${out.deriveError}（${relOf(abs)}）`);
  }

  // ── D4 派生叶子逐条有值 ──
  if (view !== null) {
    const leaves = api.derivedLeafPaths(view);
    out.derivedLeaves = leaves.length;
    for (const leaf of leaves) {
      const value = leaf.value;
      const bad = value === undefined || value === null
        || (typeof value === 'string' && value.trim() === '')
        || (typeof value === 'number' && !Number.isFinite(value))
        || (Array.isArray(value) && value.length === 0 && leaf.path !== 'pending');
      if (bad) out.invalidLeaves.push(`${leaf.path}=${JSON.stringify(value === undefined ? null : value)}`);
    }
    for (const item of out.invalidLeaves) out.failures.push(`D4 派生叶子无值：${item}（${relOf(abs)}）`);
  }

  // ── D5 读数（不判红）：盘上还剩几个派生块 ──
  out.derivedBlocksOnDisk = api.DERIVED_SNAPSHOT_BLOCKS.filter((p) => api.blockAt(raw, p) !== undefined);

  out.ok = out.failures.length === 0;
  return out;
}

/* ───────────────────────── 新建断面：干净副本里从零初始化 ───────────────────────── */

/**
 * 初始化请求体的每一项都来自**仓内既有件**（本脚本不造值）：
 * - `blocks`：`app/data/archive.sample.json:blocks`（样例档案；该数据件自述「只用于验证编译链与判定式」）；
 * - `prose`（初始记忆的材料）：同一数据件的各文本块按块序以空行拼接（只搬既有文本，不新写散文）；
 * - `preset.bits`／`world.nature|civ|seed`／`archive`（6 项死档案）：真盘断面 `app/runtime/snapshot.json` 的
 *   `classId`／`world.*`／`character.archive`（既有产品数据；缺则抛并点名，**不默认某一类、不编生日**）。
 */
function freshInputsOf(diskRaw) {
  const sample = readJson(path.join(ROOT, 'app/data/archive.sample.json'));
  const blocks = sample?.blocks;
  if (blocks === null || typeof blocks !== 'object') throw new Error(`初始化输入缺 blocks：${path.join(ROOT, 'app/data/archive.sample.json')} 没有 blocks`);
  const prose = Object.values(blocks).filter((v) => typeof v === 'string' && v.trim() !== '').join('\n\n');
  if (prose === '') throw new Error('初始化输入缺 prose：app/data/archive.sample.json 的 blocks 里没有可拼接的文本块');
  const lack = [];
  const classId = diskRaw?.classId;
  if (typeof classId !== 'string' || classId === '') lack.push('classId');
  const world = diskRaw?.world ?? {};
  for (const key of ['nature', 'civ', 'seed']) if (typeof world[key] !== 'string' || world[key] === '') lack.push(`world.${key}`);
  const deadArchive = diskRaw?.character?.archive;
  if (deadArchive === null || typeof deadArchive !== 'object' || Object.keys(deadArchive).length === 0) lack.push('character.archive');
  if (lack.length > 0) {
    throw new Error(`新建断面的初始化输入取不到：真盘断面 ${DISK_SNAPSHOT} 缺 ${lack.join('、')}（不默认某一类／不编生日；先把真盘断面修全再跑）`);
  }
  return {
    body: {
      blocks,
      preset: { bits: classId },
      archive: deadArchive,
      prose,
      world: { nature: world.nature, civ: world.civ, seed: world.seed },
    },
    sources: [
      { path: 'app/data/archive.sample.json', key: 'blocks（blocks 原文）／prose（各文本块空行拼接）' },
      { path: DISK_SNAPSHOT, key: 'classId／world.nature／world.civ／world.seed／character.archive' },
    ],
  };
}

/** 在干净副本（`app/data` 全量、`app/runtime` **空**）里从零走三步初始化，返回刚写下的断面路径。 */
async function freshSnapshot() {
  for (const dir of ['app/data']) {
    if (!existsSync(path.join(ROOT, dir))) throw new Error(`新建断面前置缺失：${path.join(ROOT, dir)}`);
  }
  const diskRaw = existsSync(path.resolve(ROOT, DISK_SNAPSHOT)) ? readJson(path.resolve(ROOT, DISK_SNAPSHOT)) : null;
  const inputs = freshInputsOf(diskRaw);

  rmSync(RUN, { recursive: true, force: true });
  mkdirSync(path.join(RUN, 'app'), { recursive: true });
  cpSync(path.join(ROOT, 'app/data'), path.join(RUN, 'app/data'), { recursive: true });
  mkdirSync(path.join(RUN, 'app/runtime'), { recursive: true }); // 空 runtime ＝ 从零（不带真盘断面）
  process.chdir(RUN);
  if (process.cwd() !== RUN) throw new Error(`chdir 到副本失败：cwd=${process.cwd()}，期望 ${RUN}`);

  const { buildAllRoutes } = await import(dist('adapters/ui-api-all.js'));
  const { startLocalService } = await import(dist('adapters/local-service.js'));
  const { createPluginHost } = await import(dist('core/plugin/index.js'));
  const { createProductModel } = await import(dist('cli/product-model.js'));
  const { buildSelfConfig } = await import(dist('cli/ui-shell-self.js'));
  const { createHostHttpPost } = await import(dist('adapters/http-post.js'));

  const now = seconds();
  const session = { archive: null, compileFingerprint: null, confirmedAtEpochSeconds: null };
  const config = {
    host: createPluginHost({ nowEpochSeconds: () => seconds() }),
    // 状态文件（`UiApiConfig.statePath`）：与 G1/G2 门禁同一取件（`app/data` 同形的既有数据件）。
    statePath: 'app/data/prompt-demo-state-a.json',
    irreversibleNotice: {
      text: '（门禁仅用于接线，不参与判据）',
      frozenFile: 'team/spec-ui.md',
      frozenSha256: 'b7efcab8e411db1f9d6126d150dac95ace5c07ff08a5d39b97c6d469d11db48a',
    },
    extraction: readJson(path.join(RUN, 'app/data/extraction.sample-recorded.json')),
    registry: readJson(path.join(RUN, 'app/data/parameters.json')).parameters,
    independentSetCount: 32,
    session,
    // 真模型口（产品件；懒建）。初始化三步**不调模型**，这里只是把产品装配接齐、不注入桩。
    llm: createProductModel({ nowMilliseconds: () => Date.now() }),
    clock: { now: () => ({ __kind: 'timestamp', epochSeconds: seconds() }) },
    ...buildSelfConfig(readJson(path.join(RUN, 'app/data/stage5-run-a.json')), now),
    serviceId: 'dsh-local-service',
    hosts: [],
    handshakePath: '/handshake',
    protocolVersion: 'v0.1',
  };
  const service = await startLocalService({
    host: '127.0.0.1', port: 0, sessionToken: SESSION_TOKEN, pairingCode: PAIRING_CODE, routes: buildAllRoutes(config),
  });
  const base = `http://127.0.0.1:${String(service.address()?.port ?? 0)}`;
  const post = createHostHttpPost();
  const call = async (p, body) => {
    const response = await post({
      url: `${base}${p}`,
      headers: { 'content-type': 'application/json', authorization: `Bearer ${SESSION_TOKEN}` },
      body: JSON.stringify(body ?? {}),
    });
    let parsed = null;
    try {
      parsed = JSON.parse(response.body);
    } catch {
      parsed = response.body;
    }
    return { status: response.status, body: parsed };
  };
  const steps = [];
  try {
    const archived = await call('/init/archive', inputs.body);
    steps.push({ step: '/init/archive', status: archived.status, body: archived.body });
    const compiled = await call('/init/compile', {});
    steps.push({ step: '/init/compile', status: compiled.status, body: compiled.body });
    const confirmed = await call('/init/confirm', { atEpochSeconds: seconds() });
    steps.push({ step: '/init/confirm', status: confirmed.status, body: confirmed.body });
  } finally {
    await service.close();
  }
  const red = steps.filter((s) => s.status !== 200);
  const snapshotFile = path.join(RUN, 'app/runtime', 'snapshot.json');
  return {
    snapshotFile,
    steps: steps.map((s) => ({ step: s.step, status: s.status })),
    initFailures: red.map((s) => `${s.step} -> HTTP ${String(s.status)}｜${JSON.stringify(s.body).slice(0, 800)}`),
    inputs: inputs.sources,
  };
}

/* ───────────────────────── 负控制 ───────────────────────── */

/** 一次负控用例：把真盘断面复制到 `_tmp/f3c/neg/`、按 `mutate` 改坏，再用**同一函数** `checkFile` 判。 */
async function negCase(id, label, mutate, token) {
  const base = path.resolve(ROOT, DISK_SNAPSHOT);
  const copy = JSON.parse(readFileSync(base, 'utf8').replace(/^\uFEFF/u, ''));
  mutate(copy);
  mkdirSync(NEG_DIR, { recursive: true });
  const file = path.join(NEG_DIR, `${id.toLowerCase()}.json`);
  writeFileSync(file, `${JSON.stringify(copy, null, 2)}\n`, 'utf8');
  const reading = await checkFile(file, `${id} ${label}`);
  const text = reading.failures.join(' ｜ ');
  const red = reading.ok === false && text.includes(token);
  return { id, label, red, token, ok: reading.ok, failures: reading.failures, file: relOf(file) };
}

async function negativeControl() {
  const base = path.resolve(ROOT, DISK_SNAPSHOT);
  if (!existsSync(base)) {
    process.stderr.write(`${TAG} 负控制前置缺失：真盘断面不存在 ${DISK_SNAPSHOT}\n`);
    return 1;
  }
  const cases = [
    ['NC-1', '删 at', (s) => { delete s.at; }, 'at'],
    ['NC-2', '删 world.seed', (s) => { if (typeof s.world === 'object') delete s.world.seed; }, 'seed'],
    ['NC-3', '删 classId', (s) => { delete s.classId; }, 'classId'],
    ['NC-4', '删 character.emotion', (s) => { if (typeof s.character === 'object') delete s.character.emotion; }, 'character.emotion'],
  ];
  const rows = [];
  let allRed = true;
  for (const [id, label, mutate, token] of cases) {
    const row = await negCase(id, label, mutate, token);
    rows.push(row);
    allRed = allRed && row.red;
    console.log(`${TAG} ${id} ${row.red ? 'RED-AS-EXPECTED' : 'UNEXPECTED'} ${label} ⇒ 失败原文须含「${token}」｜${row.failures.join(' ｜ ') || '（没红：判据不敏感）'}`);
  }
  console.log(`${TAG} 负控矩阵：${rows.map((r) => `${r.id}=${r.red ? 'ok' : 'BAD'}`).join(' ')}`);
  if (allRed) {
    console.log('SNAPSHOT NEG CONTROL PASS（四条负控都真红，且各自点名缺的字段）');
    return 0;
  }
  console.log('SNAPSHOT NEG CONTROL FAIL（有负控没红 ⇒ 判据不可信）');
  return 1;
}

/* ───────────────────────── 主流程 ───────────────────────── */

async function main() {
  if (hasFlag('neg-control')) return negativeControl();

  const explicit = argsOf('snapshot');
  const wantFresh = hasFlag('fresh') || (explicit.length === 0 && !hasFlag('no-fresh'));
  const readings = [];
  const freshMeta = [];

  console.log(`${TAG} root=${ROOT}`);
  console.log(`${TAG} 判据：D1 可读｜D2 输入与状态齐（清单=${relOf(path.join(ROOT, 'app/src/core/derive/slim.ts'))}:INPUT_STATE_PATHS）｜D3 派生视图算得出｜D4 派生叶子有值｜D5 盘上派生块（读数）`);

  const targets = explicit.length > 0 ? explicit.map((f) => ({ file: f, label: '指定断面' })) : [{ file: DISK_SNAPSHOT, label: '真盘断面' }];

  if (wantFresh) {
    console.log(`${TAG} 新建断面：干净副本 ${RUN_DIR}（app/data 全量、app/runtime 空）里从零走 archive→compile→confirm`);
    const fresh = await freshSnapshot();
    for (const line of fresh.initFailures) console.error(`${TAG} 新建断面初始化红：${line}`);
    freshMeta.push({ runDir: RUN_DIR, steps: fresh.steps, inputs: fresh.inputs, initFailures: fresh.initFailures });
    console.log(`${TAG} 新建断面三步：${fresh.steps.map((s) => `${s.step}=${String(s.status)}`).join('／')}`);
    targets.push({ file: fresh.snapshotFile, label: '新建断面', initFailures: fresh.initFailures });
  }

  for (const target of targets) {
    const reading = await checkFile(target.file, target.label);
    reading.initFailures = target.initFailures ?? [];
    readings.push(reading);
    const where = reading.sha256 === null ? `sha256 -` : `sha256 ${reading.sha256.slice(0, 16)}…`;
    console.log(`${TAG} ${reading.ok && reading.initFailures.length === 0 ? 'ok  ' : 'RED '} ${target.label}｜${reading.file}｜${where}｜派生叶子 ${String(reading.derivedLeaves)} 条｜缺输入 ${String(reading.missingInputs.length)} 条｜盘上派生块 ${String(reading.derivedBlocksOnDisk.length)} 个`);
    for (const failure of reading.failures) console.error(`${TAG}   ✗ ${failure}`);
    for (const line of reading.initFailures) console.error(`${TAG}   ✗ 初始化三步未全 200：${line}`);
  }

  const passed = readings.filter((r) => r.ok && r.initFailures.length === 0).length;
  const total = readings.length;
  const verdict = passed === total ? `SNAPSHOT PASS ${String(passed)}/${String(total)}` : `SNAPSHOT FAIL ${String(passed)}/${String(total)}`;

  const jsonPath = argOf('json', null);
  if (jsonPath !== null) {
    const abs = absOf(jsonPath);
    mkdirSync(path.dirname(abs), { recursive: true });
    writeFileSync(abs, `${JSON.stringify({
      instrument: { path: relOf(SELF), sha256: sha256(SELF) },
      run: relOf(RUN),
      verdict,
      readings,
      fresh: freshMeta,
    }, null, 2)}\n`, 'utf8');
    console.log(`${TAG} 读数：${relOf(abs)}（sha256 ${sha256(abs).slice(0, 16)}…）`);
  }

  console.log(verdict);
  return passed === total ? 0 : 1;
}

main().then((code) => {
  process.exit(code);
}).catch((error) => {
  process.stderr.write(`${TAG} FAIL｜抛错原文：\n${error instanceof Error ? `${error.message}\n${error.stack ?? ''}` : String(error)}\n`);
  process.exit(1);
});
