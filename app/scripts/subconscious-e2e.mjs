#!/usr/bin/env node
/**
 * app/scripts/subconscious-e2e.mjs —— H13·P3 **一条命令的端到端验收**
 *
 * ## 它证明什么
 * 「写入 → 存储 → 点亮 → 涌现 → 遗忘」这条链**一次跑通**，并且**一条命令**给出五项判定：
 *
 *   [1] 库：`details` 数 / `points` 数 / 各层点数（读的是新结构 `store`，不是顶层旧字段）
 *   [2] 点亮：第 2 轮起点亮 ≥1 个点的轮数 / 总轮数（要求 ≥ 一半）
 *   [3] 涌现：为空轮数 / 总轮数，并抽 3 条打印涌现原文与对应线索
 *   [4] 遗忘：跨 2 个日界后 `▓` 字数（要求 > 0）
 *   [5] 不破坏：`/turn` 状态码、`gate` 结果、旧记忆系统指纹（跑前跑后同值）
 *
 * 末行只允许 `[E2E PASS]` 或 `[E2E FAIL: 第N项]`；失败必打印**具体原因**（不是只说 fail）。
 *
 * ## 三条纪律（本件自己的边界）
 * - **自起服务**：不连任何已在跑的东西。用 `app/dist` 的产品件（`buildAllRoutes` / `startLocalService`）在
 *   `127.0.0.1:0`（系统分配端口）起一份服务；`/init/*` 三笔走产品入口。
 * - **自跑 20 轮**：每轮**回合首**用当轮用户句当线索调产品读口 `core/subconscious/shadow-read.ts`，
 *   再 `POST /turn`。20 句样本逐字转抄自 `app/reports/h10-trend.md` 的逐轮表（不换样本、不加样本）。
 * - **自 stat 文件**：所有读数取自**文件系统**（`statSync` ＋ 自己 `JSON.parse` 数 `store.*`），
 *   再与产品读口（`core/subconscious/read-store.ts:readStoreReading`）**对账**；两边不一致即判红。
 *
 * ## 写在哪（不写真实运行态）
 * 一切写操作落在 `<root>/_tmp/h13e/run/`（每次先删后建）：只拷 `app/data`，`app/runtime` 空起家；
 * 脚本 `chdir` 进副本，故 `/turn` 写的 `app/runtime/subconscious/state.json` 是**副本里的那份**。
 * 真实 `app/runtime/**` 一个字不写。
 *
 * ## 五项判据（逐条，全部本件自定，因为简报只给读数、没给阈值；不许自己拍数的地方不拍）
 * - [1] **读数可对账**：文件里的 `store.details`／`store.points`／三层点数，与产品读口交的读数**逐字相等**，
 *   且「三层点数之和 ≡ 点数总数」，且 `details > 0`。**本条不要求 points > 0**——点被清空时 [1] 仍是合法读数
 *   （0 就是 0），让「点亮」这一项（[2]）去红，负控制才指得准。
 * - [2] **点燃率 ≥ 一半**：第 2…20 轮共 19 轮里，`litCount > 0`（读口点亮数）的轮数 × 2 ≥ 19。
 *   用第 2 轮起，是因为第 1 轮库里还没有任何细节可点亮。
 * - [3] **涌现非空至少一轮**：`emerged !== SHADOW_NO_EMERGENCE`（`itemCount > 0` 同一件事）；
 *   并抽 3 条非空原文——不到 3 条就照实打印有几条。
 * - [4] **跨 2 个日界后 `▓` 字数 > 0**：走产品写入口 `turn-write.ts:wireTurnEnd`（`sentences = []` ⇒ 只结算、不入库）。
 *   跨法用**日序列 day0→day1→day2**（两次各跨 1 个日界＝一共跨过 2 个日界），再用 `erode-settle.ts:erosionReadingsOf`
 *   **从文件重算** `▓` 字数，与写入口回交的 `erodedChars` 对账。日界数由调用方给（`dayboundary.ts` 既有口径），
 *   **不拨系统时钟**。
 *   **为什么不是一次性 `crossed = 2`**：§七.1 是「对所有**当日未被激活**的意群 `idle += 1`」——刚跑完 20 轮，
 *   库里每个意群都在当日被激活过，一次性跨 2 个日界会被这条「当日激活保护」整批放过（实测 `advanced=0`、`▓=0`）。
 *   本件把这个对照读数**照实打印但不计入判定**，判定走日序列（`erode-settle.ts:assertErosionSequenceMonotone`
 *   建模的就是 day0／day1／day2 这条序列）。这是**口径选择**，已写进报告「未决」，交核验方判。
 * - [5] 三条一起绿才绿：①20 轮 `/turn` 全 200；②`app/scripts/gate.mjs` 退出码 0 且输出里恰好一行 `GATE PASS`
 *   （不按「最后一行」判：gate 的 S4 用 `stdio: 'inherit'`，子进程输出与本件的捕获会交错，行序不保证）；
 *   ③旧记忆系统指纹（`app/src/core/memory/**` 逐件 sha256 串链）跑前跑后**同值**。
 *
 * ## 模式（都只为「能不能红」这件事服务）
 * - 缺省：全链（20 轮写入＋读＋日界结算＋gate）。
 * - `--read-only`：20 轮**只读不写**（不 `POST /turn`），读的是 `--state` 给的库。
 * - `--state <abs>`：用给定的库文件当起手库（拷进副本）；缺省＝空库起家。
 * - `--neg-control`：**负控制**。拿上一次跑完的库，把 `store.points` 全部清空，再用
 *   `--state … --read-only --no-gate` **重跑本件自己**，要求它打印 `[E2E FAIL: 第2项]` 且 exit 1。
 *   这不是「自证」，是「本件能红」的机械证据：清空点之后点亮必然 0。
 * - `--no-gate`：跳过 [5] 的 gate 子进程（只给负控制用；缺省**一定**跑 gate）。
 * - `--report`：另外写 `app/reports/h13-e2e.md`（本件自身产出的读数，勿手改）。缺省不写。
 *
 * ## 缺依据（本件不拍）
 * - 「一半」＝简报原文；「点 ≥1 个」「**▓** 字数 > 0」＝简报原文。本件**没有**另设阈值、样本量、超时阈值；
 *   唯一的数是流程数（20 轮／19 轮／3 条抽样）与日界数 2，全部来自简报。
 * - 日界数取 2：简报写「跨 2 日界」，不是本件挑的数。
 *
 * 用法（cwd 任意）：`node app/scripts/subconscious-e2e.mjs [--report]`
 * 退出码：0＝五项全绿（`[E2E PASS]`）；1＝任一红（`[E2E FAIL: 第N项]`）或本件自身失效。
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const SELF = fileURLToPath(import.meta.url);
const HERE = path.dirname(SELF);
const ROOT = path.resolve(HERE, '..', '..');
const RUN_DEFAULT = path.join(ROOT, '_tmp', 'h13e', 'run');
let RUN = RUN_DEFAULT;
const REPORT = path.join(ROOT, 'app', 'reports', 'h13-e2e.md');
const SESSION_TOKEN = 'sess-h13e-e2e';
const PAIRING_CODE = 'pair-h13e-e2e';
const TURN_BUDGET_SECONDS = 600;
const DAY_BOUNDARIES_CROSSED = 2; // 简报原文「跨 2 日界」
const SAMPLE_TAIL = 3; // 简报原文「抽 3 条」
const IRR = {
  text: '确认后不可改：界面上不存在「再改一次」；确认后也没有「删掉她重新开始」入口',
  frozenFile: 'team/spec-ui.md',
  frozenSha256: 'b7efcab8e411db1f9d6126d150dac95ace5c07ff08a5d39b97c6d469d11db48a',
};
const FRESH_INIT = {
  form: { name: '蓝安安', self_claim: '我', birthday: '2006-03-04', user_name: '大肥鱼', user_gender: '其它', user_birth_month: '1998-07' },
  prose: '去年冬天，我在山上的哨所待了一个月。\n\n她每天傍晚在厨房煮面，等门外的风声停下来。\n\n那年春节，我们回到北方老家，院子里的雪很厚。\n\n有些话说了一半就停了。',
  bits: 'RLRLLRLRLR',
  world: { nature: '山地', civ: '孤居', seed: 'i1-first-snapshot-seed-0001' },
};
/** 20 句样本：逐字转抄自 `app/reports/h10-trend.md` 的逐轮表（不换样本、不加样本）。 */
const SAMPLE = [
  '今天外面下雪了，好冷啊',
  '我今天加班到八点，有点累',
  '你还记得去年那间小屋吗，也是下雪天',
  '我回来路上脚都冻僵了',
  '家里那只猫一直蹲在暖气旁边',
  '晚上煮了碗面，热乎乎的',
  '我突然有点想你了',
  '明天还得早起开会，头疼',
  '我先去洗个澡，一会儿回来',
  '我回来了，雪好像停了',
  '猫跑到我腿上趴着了',
  '手还是有点冷，你给我讲点暖和的事',
  '刚才想到去年下雪那天，我们也是这么聊到很晚',
  '你还记得我说过我总加班吗',
  '现在觉得有人听我说话真好',
  '我明天开会要讲一个新的方案',
  '有点饿了，但懒得再做饭',
  '你说我是不是该早点睡',
  '想你了，真的',
  '晚安，明天见',
];

const nowSec = () => Math.floor(Date.now() / 1000);
const dist = (p) => pathToFileURL(path.join(ROOT, 'app', 'dist', p)).href;
const readJsonFile = (f) => JSON.parse(fs.readFileSync(f, 'utf8').replace(/^\uFEFF/u, ''));
const sha256ofFile = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const sha256ofText = (t) => crypto.createHash('sha256').update(t).digest('hex');
const relTo = (p) => path.relative(ROOT, p).split(path.sep).join('/');
const statOf = (p) => {
  try {
    return fs.statSync(p);
  } catch {
    return null;
  }
};

const FLAGS = new Set(process.argv.slice(2).filter((a) => a.startsWith('--')));
const ARG_STATE = (() => {
  const at = process.argv.indexOf('--state');
  return at === -1 || process.argv[at + 1] === undefined ? null : path.resolve(ROOT, process.argv[at + 1]);
})();
const ARG_RUN = (() => {
  const at = process.argv.indexOf('--run-dir');
  return at === -1 || process.argv[at + 1] === undefined ? null : path.resolve(ROOT, process.argv[at + 1]);
})();
if (ARG_RUN !== null) RUN = ARG_RUN;
const OPTS = {
  readOnly: FLAGS.has('--read-only'),
  noGate: FLAGS.has('--no-gate'),
  negControl: FLAGS.has('--neg-control'),
  report: FLAGS.has('--report'),
  state: ARG_STATE,
};

/** 一行结论：`{ ok, why }`。 */
const say = (s) => console.log(s);
const item = (n, ok, headline, details) => {
  const res = { n, ok, headline, details };
  for (const d of details ?? []) say(`    · ${d}`);
  return res;
};

/* ─────────────── 旧记忆系统指纹（`app/src/core/memory/**` 逐件 sha256 串链） ─────────────── */

function listFilesRecursive(dir) {
  const out = [];
  let entries = [];
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const entry of entries.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listFilesRecursive(full));
    else if (entry.isFile()) out.push(full);
  }
  return out;
}

/** 指纹＝sha256(逐件 `相对路径\0sha256(内容)\n` 串起来)；同内容同值，改一个字就变。 */
function oldMemoryFingerprint() {
  const dir = path.join(ROOT, 'app', 'src', 'core', 'memory');
  const files = listFilesRecursive(dir);
  const chain = files.map((f) => `${relTo(f)}\u0000${sha256ofFile(f)}\n`).join('');
  const bytes = files.reduce((n, f) => n + (statOf(f)?.size ?? 0), 0);
  return { dir, files: files.length, bytes, sha256: sha256ofText(chain) };
}

/* ─────────────── 文件系统读数（唯一来源：statSync ＋ 自己数 store.*） ─────────────── */

function fsReading(file) {
  const st = statOf(file);
  if (st === null) return { exists: false, file, bytes: null, mtime: null, details: null, points: null, senseGroups: null, byLevel: null, sha256: null };
  const bag = JSON.parse(fs.readFileSync(file, 'utf8'));
  const store = bag.store;
  const byLevel = { sense: 0, sentence: 0, concept: 0 };
  for (const point of store.points) byLevel[point.level] = (byLevel[point.level] ?? 0) + 1;
  return {
    exists: true,
    file,
    bytes: st.size,
    mtime: st.mtime.toISOString(),
    details: store.details.length,
    points: store.points.length,
    senseGroups: store.senseGroups.length,
    byLevel,
    sha256: sha256ofFile(file),
  };
}

/* ─────────────── 起服务（产品路径；端口 0＝系统分配） ─────────────── */

async function boot(cwd) {
  process.chdir(cwd);
  if (path.resolve(process.cwd()) !== path.resolve(cwd)) throw new Error(`chdir 失败：${process.cwd()}`);
  const { buildAllRoutes } = await import(dist('adapters/ui-api-all.js'));
  const { startLocalService } = await import(dist('adapters/local-service.js'));
  const { createPluginHost } = await import(dist('core/plugin/index.js'));
  const { createProductModel } = await import(dist('cli/product-model.js'));
  const { buildSelfConfig } = await import(dist('cli/ui-shell-self.js'));
  const { createHostHttpGet, createHostHttpPost } = await import(dist('adapters/http-post.js'));

  if (!process.env.DSH_LOCAL_MODEL_GGUF) {
    const models = await createHostHttpGet()('http://127.0.0.1:8089/v1/models');
    const id = JSON.parse(models.body)?.data?.[0]?.id;
    if (typeof id !== 'string' || id === '') throw new Error('本地模型端点 /v1/models 取不到模型名（/turn 需要真模型）');
    process.env.DSH_LOCAL_MODEL_GGUF = id;
  }
  const clock = { now: () => ({ __kind: 'timestamp', epochSeconds: nowSec() }) };
  const config = {
    host: createPluginHost({ nowEpochSeconds: nowSec }),
    statePath: 'app/data/prompt-demo-state-a.json',
    irreversibleNotice: IRR,
    extraction: readJsonFile(path.join(cwd, 'app/data/extraction.sample-recorded.json')),
    registry: readJsonFile(path.join(cwd, 'app/data/parameters.json')).parameters,
    independentSetCount: 32,
    session: { archive: null, compileFingerprint: null, confirmedAtEpochSeconds: null },
    llm: createProductModel({ nowMilliseconds: () => Date.now() }),
    clock,
    ...buildSelfConfig(readJsonFile(path.join(cwd, 'app/data/stage5-run-a.json')), nowSec()),
    serviceId: 'dsh-local-service',
    hosts: [],
    handshakePath: '/handshake',
    protocolVersion: 'v0.1',
  };
  const service = await startLocalService({
    host: '127.0.0.1',
    port: 0,
    sessionToken: SESSION_TOKEN,
    pairingCode: PAIRING_CODE,
    routes: buildAllRoutes(config),
  });
  const base = `http://127.0.0.1:${String(service.address()?.port ?? 0)}`;
  const httpGet = createHostHttpGet();
  const httpPost = createHostHttpPost();
  const call = async (method, p, body) => {
    const res =
      method === 'GET'
        ? await httpGet(`${base}${p}`, { authorization: `Bearer ${SESSION_TOKEN}` })
        : await httpPost({
            url: `${base}${p}`,
            headers: { 'content-type': 'application/json', authorization: `Bearer ${SESSION_TOKEN}` },
            body: JSON.stringify(body ?? {}),
          });
    let parsed = null;
    try {
      parsed = JSON.parse(res.body);
    } catch {
      parsed = res.body;
    }
    return { status: res.status, body: parsed, text: String(res.body ?? '') };
  };
  return { call, close: () => service.close(), base };
}

async function initThree(call, cwd) {
  const archive = readJsonFile(path.join(cwd, 'app/data/archive.sample.json'));
  const steps = {};
  steps.archive = (
    await call('POST', '/init/archive', {
      blocks: archive.blocks,
      world: FRESH_INIT.world,
      preset: { bits: FRESH_INIT.bits },
      archive: FRESH_INIT.form,
      prose: FRESH_INIT.prose,
    })
  ).status;
  steps.compile = (await call('POST', '/init/compile', {})).status;
  steps.confirm = (await call('POST', '/init/confirm', { atEpochSeconds: nowSec() })).status;
  const bad = Object.entries(steps).filter(([, v]) => v !== 200);
  if (bad.length > 0) throw new Error(`/init/* 非 200：${JSON.stringify(bad)}`);
  return steps;
}

/* ─────────────── 负控制：清空点 ⇒ 本件自己必须变红（且指出第 2 项） ─────────────── */

function runNegControl() {
  const lastState = path.join(RUN, 'app', 'runtime', 'subconscious', 'state.json');
  if (!statOf(lastState)?.isFile()) {
    say(`[NEG-CONTROL FAIL] 找不到上一次跑完的库：${lastState}（先跑一次缺省模式）`);
    return 1;
  }
  const bag = readJsonFile(lastState);
  const before = bag.store.points.length;
  bag.store.points = [];
  const clearedFile = path.join(ROOT, '_tmp', 'h13e', 'neg-control', 'no-points.json');
  fs.mkdirSync(path.dirname(clearedFile), { recursive: true });
  fs.writeFileSync(clearedFile, JSON.stringify(bag), 'utf8');
  say(`[NEG-CONTROL] 把 ${lastState} 的 store.points 从 ${String(before)} 清到 0 ⇒ 写 ${clearedFile}`);
  say(`[NEG-CONTROL] 以 --state <清空后的库> --read-only --no-gate 重跑本件，要求它打印 [E2E FAIL: 第2项] 且 exit 1`);
  const res = spawnSync(
    process.execPath,
    [SELF, '--state', clearedFile, '--read-only', '--no-gate', '--run-dir', path.join(ROOT, '_tmp', 'h13e', 'neg-control', 'run')],
    { cwd: ROOT, encoding: 'utf8', timeout: 600000 },
  );
  const out = `${res.stdout ?? ''}${res.stderr ?? ''}`.trimEnd();
  for (const line of out.split(/\r?\n/u)) say(`    | ${line}`);
  const last = out.split(/\r?\n/u).filter((l) => l.trim() !== '').at(-1) ?? '';
  const ok = res.status === 1 && last.includes('[E2E FAIL: 第2项]');
  say(`[NEG-CONTROL] 子进程退出码 ${String(res.status)}，末行 ${JSON.stringify(last)}`);
  say(ok ? '[NEG-CONTROL PASS] 清空点后本件真红，且指向第 2 项' : '[NEG-CONTROL FAIL] 清空点后本件没有按预期变红（判据不可信）');
  return ok ? 0 : 1;
}

/* ─────────────── 主流程 ─────────────── */

async function main() {
  if (OPTS.negControl) return runNegControl();

  say(`[e2e] root=${ROOT}`);
  say(`[e2e] node=${process.execPath} (${process.version})｜self=${relTo(SELF)} sha256=${sha256ofFile(SELF)}`);
  say(`[e2e] 模式：${OPTS.readOnly ? '只读 20 轮（不写）' : '全链 20 轮（真写）'}｜起手库=${OPTS.state === null ? '空库' : OPTS.state}${OPTS.noGate ? '｜--no-gate' : ''}`);

  // 起手库：先删后建副本（真实 app/runtime 一个字不写）
  fs.rmSync(RUN, { recursive: true, force: true });
  fs.mkdirSync(path.join(RUN, 'app', 'runtime'), { recursive: true });
  fs.cpSync(path.join(ROOT, 'app', 'data'), path.join(RUN, 'app', 'data'), { recursive: true });
  const stateFile = path.join(RUN, 'app', 'runtime', 'subconscious', 'state.json');
  const logFile = path.join(RUN, 'app', 'runtime', 'subconscious', 'shadow-e2e.log');
  fs.mkdirSync(path.dirname(logFile), { recursive: true });
  if (OPTS.state !== null) {
    if (!statOf(OPTS.state)?.isFile()) throw new Error(`--state 给的库不在：${OPTS.state}`);
    fs.copyFileSync(OPTS.state, stateFile);
  }
  const arousal = readJsonFile(path.join(RUN, 'app', 'data/vad-loads.json'))._meta.baseline.arousal_resting;
  if (typeof arousal !== 'number' || !(arousal > 0 && arousal < 1)) throw new Error(`唤醒度基线不在 (0,1)：${JSON.stringify(arousal)}`);

  const fingerprintBefore = oldMemoryFingerprint();
  const { shadowRead, SHADOW_NO_EMERGENCE } = await import(dist('core/subconscious/shadow-read.js'));
  const { readStoreReading } = await import(dist('core/subconscious/read-store.js'));

  const svc = await boot(RUN);
  const init = await initThree(svc.call, RUN);
  say(`[e2e] /init/* = ${JSON.stringify(init)}｜唤醒度基线=${String(arousal)}`);

  const rounds = [];
  for (let i = 0; i < SAMPLE.length; i += 1) {
    const n = i + 1;
    const sentence = SAMPLE[i];
    const before = fsReading(stateFile);
    const read = shadowRead({ stateFile, now: nowSec(), clue: sentence, arousal, logFile });
    let turnStatus = null;
    if (!OPTS.readOnly) {
      const turn = await svc.call('POST', '/turn', { sentence, deadlineEpochSeconds: nowSec() + TURN_BUDGET_SECONDS, messageId: `h13e-${String(n)}` });
      turnStatus = turn.status;
      if (turnStatus !== 200) {
        const r = { round: n, sentence, turnStatus, litCount: read.litCount, itemCount: read.itemCount, emerged: read.emerged, error: String(turn.text ?? '').slice(0, 300) };
        rounds.push(r);
        say(`[r${String(n).padStart(2, '0')}] /turn=${String(turnStatus)} ⇐ 红：${r.error}`);
        continue;
      }
    }
    const after = fsReading(stateFile);
    const r = {
      round: n,
      sentence,
      turnStatus,
      detailsBefore: before.details,
      detailsAfter: after.details,
      pointsBefore: before.points,
      pointsAfter: after.points,
      litCount: read.litCount,
      activatedThisRound: Array.isArray(read.activatedThisRound) ? read.activatedThisRound.length : null,
      itemCount: read.itemCount,
      emerged: read.emerged,
      candidateCount: read.candidateCount,
      wire: { pointsByLevel: read.pointsByLevel ?? null, pointCount: read.pointCount ?? null },
    };
    rounds.push(r);
    say(
      `[r${String(n).padStart(2, '0')}] /turn=${String(turnStatus)} details ${String(r.detailsBefore)}→${String(r.detailsAfter)} ` +
        `points=${String(r.pointsAfter)} lit=${String(r.litCount)}（打进材料意群 ${String(r.activatedThisRound)} 个）cand=${String(r.candidateCount)} ` +
        `涌现=${r.itemCount > 0 ? `${String(r.itemCount)} 条` : '（无涌现）'}`,
    );
  }
  if (!OPTS.readOnly) svc.close();

  const turnStatuses = rounds.map((r) => r.turnStatus).filter((s) => s !== null);
  const failTurns = rounds.filter((r) => r.turnStatus !== null && r.turnStatus !== 200);

  // ── [1] 库 ──
  const file = fsReading(stateFile);
  const port = readStoreReading(stateFile);
  const sum = (port.pointsByLevel?.sense ?? 0) + (port.pointsByLevel?.sentence ?? 0) + (port.pointsByLevel?.concept ?? 0);
  const matchFile =
    file.exists &&
    port.details === file.details &&
    port.points === file.points &&
    (port.pointsByLevel?.sense ?? -1) === file.byLevel.sense &&
    (port.pointsByLevel?.sentence ?? -1) === file.byLevel.sentence &&
    (port.pointsByLevel?.concept ?? -1) === file.byLevel.concept;
  const i1 = item(1, file.exists && matchFile && sum === port.points && (file.details ?? 0) > 0, '库读数（直读 store）', [
    `文件 ${stateFile}（${String(file.bytes)} B，mtime ${String(file.mtime)}，sha256 ${String(file.sha256)}）`,
    `直读文件：details=${String(file.details)} points=${String(file.points)} senseGroups=${String(file.senseGroups)} 三层=${JSON.stringify(file.byLevel)}`,
    `产品读口（read-store.ts）：details=${String(port.details)} points=${String(port.points)} 三层=${JSON.stringify(port.pointsByLevel)} 台账=${String(port.readabilityRecords)} 条（act>0 ${String(port.activatedSenseGroups)}）settledAt=${JSON.stringify(port.settledAt)}`,
    `判定：文件与读口逐字相等=${String(matchFile)}；三层之和 ${String(sum)} ≡ 点数总数 ${String(port.points)}=${String(sum === port.points)}；details>0=${String((file.details ?? 0) > 0)}`,
  ]);
  say(`[1] 库：details ${String(file.details)} / points ${String(file.points)} / 各层 ${JSON.stringify(file.byLevel)} ⇒ ${i1.ok ? 'PASS' : 'FAIL'}`);

  // ── [2] 点亮 ──
  // 只读模式下没有 /turn，`turnStatus` 是 null——那不是「缺一轮」，所以不按它过滤（否则分母会变成 0/0）。
  const fromSecond = rounds.filter((r) => r.round >= 2 && (OPTS.readOnly || r.turnStatus !== null));
  const litRounds = fromSecond.filter((r) => (r.litCount ?? 0) > 0);
  const i2 = item(2, fromSecond.length > 0 && litRounds.length * 2 >= fromSecond.length, '点亮（第 2 轮起）', [
    `点亮轮数 ${String(litRounds.length)}/${String(fromSecond.length)}（要求 ≥ 一半：×2 = ${String(litRounds.length * 2)} ≥ ${String(fromSecond.length)}）`,
    `逐轮 lit：${rounds.map((r) => String(r.litCount ?? 0)).join(',')}`,
    `库末三层点数（点亮面在哪层，供对账）：${JSON.stringify(file.byLevel)}；被点亮后打进材料的意群累计 ${String(rounds.reduce((n, r) => n + (r.activatedThisRound ?? 0), 0))} 次`,
    `未点亮轮：${litRounds.length === fromSecond.length ? '无' : fromSecond.filter((r) => (r.litCount ?? 0) === 0).map((r) => String(r.round)).join('、')}`,
  ]);
  say(`[2] 点亮：第2轮起点亮 ${String(litRounds.length)}/${String(fromSecond.length)}（要求 ≥ 一半）⇒ ${i2.ok ? 'PASS' : 'FAIL'}`);

  // ── [3] 涌现 ──
  const emptyRounds = rounds.filter((r) => (r.itemCount ?? 0) === 0 || r.emerged === SHADOW_NO_EMERGENCE);
  const nonEmpty = rounds.filter((r) => !emptyRounds.includes(r));
  const samples = nonEmpty.slice(0, SAMPLE_TAIL);
  const sampleLines = samples.map((r) => `第 ${String(r.round)} 轮｜线索「${r.sentence}」⇒ 涌现：${r.emerged}`);
  const i3 = item(3, samples.length > 0, '涌现（为空轮数）', [
    `为空轮数 ${String(emptyRounds.length)}/${String(rounds.length)}｜非空 ${String(nonEmpty.length)}`,
    ...(samples.length === 0 ? ['抽样 3 条：没有非空涌现可抽（全空）'] : sampleLines),
  ]);
  say(`[3] 涌现：为空 ${String(emptyRounds.length)}/${String(rounds.length)}；抽 ${String(samples.length)} 条原文见上 ⇒ ${i3.ok ? 'PASS' : 'FAIL'}`);

  // ── [4] 遗忘：跨 2 个日界 ──
  const { wireTurnEnd } = await import(dist('core/subconscious/turn-write.js'));
  const { readSubconsciousState } = await import(dist('core/subconscious/state-file.js'));
  const { erosionReadingsOf, erosionTotalsOf } = await import(dist('core/subconscious/erode-settle.js'));
  const baseSettled = (() => {
    const bag = readJsonFile(stateFile);
    const last = typeof bag.settledAt === 'number' ? bag.settledAt : nowSec() - 1;
    return Math.max(nowSec(), last);
  })();
  const settleOnce = (file, now, crossed) =>
    wireTurnEnd({
      stateFile: file,
      now,
      sentences: [],
      scopes: ['e2e:day-boundary-settle'],
      interrupted: true,
      dayBoundariesCrossed: crossed,
      activatedThisRound: [],
    });
  const totals = (file) => erosionTotalsOf(erosionReadingsOf(readSubconsciousState(file)));
  // 口径对照（不计入判定）：同一天里「一次性跨 2 个日界」会被 §七.1 的「当日激活保护」吃掉
  // （本轮激活过的意群 `idle` 不清算），故 ▓ 可能仍是 0。这条只是把事实打出来，不改判据。
  const sideFile = path.join(path.dirname(stateFile), 'state-single-shot-2.json');
  fs.copyFileSync(stateFile, sideFile);
  const sideShot = settleOnce(sideFile, baseSettled + 1, DAY_BOUNDARIES_CROSSED);
  const sideTotals = totals(sideFile);
  // 判定用口径：**日序列 day0→day1→day2**（两次各跨 1 个日界＝一共跨过 2 个日界；
  // 这正是 `erode-settle.ts:assertErosionSequenceMonotone` 建模的那条 day0/day1/day2 序列）。
  const day1 = settleOnce(stateFile, baseSettled + 1, 1);
  const day1Totals = totals(stateFile);
  const day2 = settleOnce(stateFile, baseSettled + 2, 1);
  const recomputed = totals(stateFile);
  const monotone = day1Totals.erodedChars <= recomputed.erodedChars;
  const sideNote =
    sideShot.advancedSenseGroupCount === 0
      ? '（本库当日集合非空 ⇒ 这些意群被 §七.1 的「当日激活保护」放过，一次跨几个日界都不推进）'
      : '（本库当日集合已清空 ⇒ 一次跨几个日界就推进几个）';
  const i4 = item(4, day2.erodedChars > 0 && recomputed.erodedChars === day2.erodedChars, '遗忘（跨 2 个日界后的 ▓ 字数）', [
    `写入口 turn-write.ts:wireTurnEnd（${OPTS.readOnly ? '库＝--state 给的库' : '库＝本轮 20 轮跑完的库'}）`,
    `day0→day1（crossed=1）：advanced=${String(day1.advancedSenseGroupCount)} erodedChars=${String(day1.erodedChars)}（重算 ${String(day1Totals.erodedChars)}）`,
    `day1→day2（crossed=1）：advanced=${String(day2.advancedSenseGroupCount)} erodedChars=${String(day2.erodedChars)}（重算 ${String(recomputed.erodedChars)}）｜atFloor=${String(recomputed.atFloorCount)}｜单调不减=${String(monotone)}`,
    `口径对照（不计入判定）一次性 crossed=${String(DAY_BOUNDARIES_CROSSED)}：advanced=${String(sideShot.advancedSenseGroupCount)} erodedChars=${String(sideShot.erodedChars)}（重算 ${String(sideTotals.erodedChars)}）${sideNote}`,
    `判定：跨过 2 个日界后 ▓ 字数 ${String(day2.erodedChars)} > 0=${String(day2.erodedChars > 0)}；写入口回交 ≡ 文件重算＝${String(recomputed.erodedChars === day2.erodedChars)}`,
  ]);
  say(`[4] 遗忘：跨 ${String(DAY_BOUNDARIES_CROSSED)} 日界（day0→day1→day2）后 ▓ 字数 = ${String(day2.erodedChars)}（要求 > 0）⇒ ${i4.ok ? 'PASS' : 'FAIL'}`);

  // ── [5] 不破坏 ──
  const turnOk = OPTS.readOnly ? null : turnStatuses.length > 0 && failTurns.length === 0;
  let gateOk = null;
  let gateNote = '未跑（--no-gate）';
  if (!OPTS.noGate) {
    const gatePath = path.join(ROOT, 'app', 'scripts', 'gate.mjs');
    const res = spawnSync(process.execPath, [gatePath], { cwd: ROOT, encoding: 'utf8', timeout: 900000 });
    const out = `${res.stdout ?? ''}${res.stderr ?? ''}`;
    const lines = out.split(/\r?\n/u).map((l) => l.trim()).filter((l) => l !== '');
    // 末行判定**不靠**「最后一行」：gate 的 S4 用 stdio:inherit，子进程输出会与本件的捕获交错，
    // 顺序不保证 ⇒ 改判「存在一行逐字 GATE PASS，且不存在 GATE FAIL」＋退出码。
    const passLine = lines.filter((l) => l === 'GATE PASS').length;
    const failLine = lines.filter((l) => l.startsWith('GATE FAIL')).length;
    gateOk = res.status === 0 && passLine === 1 && failLine === 0;
    const matrix = lines.filter((l) => /^\[gate\]\s+S\d+b?\s/u.test(l));
    gateNote = `exit=${String(res.status)}｜GATE PASS 行 ${String(passLine)}／GATE FAIL 行 ${String(failLine)}`;
    for (const l of matrix) say(`    | ${l}`);
    if (!gateOk) for (const l of lines.filter((x) => x.startsWith('[gate]')).slice(-8)) say(`    | ${l}`);
  }
  const fingerprintAfter = oldMemoryFingerprint();
  const fpOk = fingerprintBefore.sha256 === fingerprintAfter.sha256 && fingerprintBefore.files === fingerprintAfter.files;
  const i5ok = (OPTS.readOnly || turnOk === true) && (OPTS.noGate || gateOk === true) && fpOk;
  const i5 = item(5, i5ok, '不破坏', [
    `① /turn 状态码：${OPTS.readOnly ? '未跑（只读模式）' : `${turnStatuses.length} 轮全 200=${String(turnOk)}${failTurns.length === 0 ? '' : `；非 200 轮 ${failTurns.map((r) => `第${String(r.round)}轮=${String(r.turnStatus)}`).join('、')}`}`}`,
    `② gate（app/scripts/gate.mjs）：${gateNote}`,
    `③ 旧记忆系统指纹 app/src/core/memory/**（${String(fingerprintBefore.files)} 件，${String(fingerprintBefore.bytes)} B）`,
    `   跑前 sha256=${fingerprintBefore.sha256}`,
    `   跑后 sha256=${fingerprintAfter.sha256} ⇒ 同值=${String(fpOk)}`,
  ]);
  say(`[5] 不破坏：/turn ${OPTS.readOnly ? '未跑' : `全 200=${String(turnOk)}`}｜gate ${OPTS.noGate ? '未跑' : `PASS=${String(gateOk)}`}｜旧记忆指纹同值=${String(fpOk)} ⇒ ${i5.ok ? 'PASS' : 'FAIL'}`);

  // ── 结论 ──
  const items = [i1, i2, i3, i4, i5];
  const firstRed = items.find((x) => !x.ok);
  const reasons = items
    .filter((x) => !x.ok)
    .map((x) => `第${String(x.n)}项 ${x.headline}：${(x.details ?? []).filter((d) => /判|=false|非 200|没有/.test(d)).slice(0, 2).join('；') || '读数不成立'}`);

  if (OPTS.report) writeReport({ items, rounds, file, port, sum, matchFile, litRounds, fromSecond, samples, emptyRounds, day1, day1Totals, day2, recomputed, sideShot, sideTotals, fingerprintBefore, fingerprintAfter, fpOk, gateNote, turnStatuses, failTurns, arousal, init, stateFile, logFile, firstRed });

  if (firstRed === undefined) {
    say('[E2E PASS]');
    return 0;
  }
  for (const r of reasons) say(`[e2e] 红因：${r}`);
  say(`[E2E FAIL: 第${String(firstRed.n)}项]`);
  return 1;
}

/* ─────────────── 报告（`--report`） ─────────────── */

function writeReport(ctx) {
  const {
    items, rounds, file, port, sum, matchFile, litRounds, fromSecond, samples, emptyRounds,
    day1, day1Totals, day2, recomputed, sideShot, sideTotals,
    fingerprintBefore, fingerprintAfter, fpOk, gateNote, turnStatuses, failTurns, arousal, init, stateFile, logFile, firstRed,
  } = ctx;
  const verdict = firstRed === undefined ? '[E2E PASS]' : `[E2E FAIL: 第${String(firstRed.n)}项]`;
  const L = [];
  L.push('# h13-e2e —— P3「一条命令五项端到端验收」自验报告（生成物，勿手改）', '');
  L.push(`- 生成：\`node app/scripts/subconscious-e2e.mjs --report\`（工作区根＝\`${ROOT}\`）`);
  L.push(`- 脚本指纹：\`${relTo(SELF)}\` sha256=\`${sha256ofFile(SELF)}\``);
  L.push(`- 本件判据（逐条，含「为什么这么判」）写在脚本头注里；报告只列读数，不替口径下结论。`);
  L.push(`- 末行结论：**${verdict}**`, '');
  L.push('## 1 五项读数', '');
  L.push('| 项 | 结论 | 读数 |', '|---|---|---|');
  L.push(`| [1] 库 | ${items[0].ok ? 'PASS' : 'FAIL'} | details=${String(file.details)}／points=${String(file.points)}／三层 ${JSON.stringify(file.byLevel)}；读口一致=${String(matchFile)}；三层之和 ${String(sum)} ≡ ${String(port.points)} |`);
  L.push(`| [2] 点亮 | ${items[1].ok ? 'PASS' : 'FAIL'} | 第2轮起 ${String(litRounds.length)}/${String(fromSecond.length)}（要求 ≥ 一半） |`);
  L.push(`| [3] 涌现 | ${items[2].ok ? 'PASS' : 'FAIL'} | 为空 ${String(emptyRounds.length)}/${String(rounds.length)}；抽 ${String(samples.length)} 条 |`);
  L.push(`| [4] 遗忘 | ${items[3].ok ? 'PASS' : 'FAIL'} | 跨 ${String(DAY_BOUNDARIES_CROSSED)} 个日界（day0→day1→day2）后 ▓ 字数 ${String(day2.erodedChars)}（重算 ${String(recomputed.erodedChars)}；atFloor ${String(recomputed.atFloorCount)}） |`);
  L.push(`| [5] 不破坏 | ${items[4].ok ? 'PASS' : 'FAIL'} | /turn ${String(turnStatuses.length)} 轮（非 200 ${String(failTurns.length)}）／gate ${gateNote}／旧记忆指纹同值=${String(fpOk)} |`, '');
  L.push('## 2 库文件（绝对路径）', '');
  L.push(`- \`${stateFile}\`：${String(file.bytes)} B，mtime ${String(file.mtime)}，sha256 \`${String(file.sha256)}\``);
  L.push(`- 读口读数：\`${JSON.stringify(port)}\``);
  L.push(`- 影子读取日志（JSONL）：\`${logFile}\``, '');
  L.push('## 3 逐轮（20 轮；回合首读＝当轮用户句）', '');
  L.push('| 轮 | /turn | details | points | 点亮 | 打进材料意群 | 涌现条数 | 线索 |', '|---|---|---|---|---|---|---|---|');
  for (const r of rounds) {
    L.push(`| ${String(r.round)} | ${String(r.turnStatus ?? '未跑')} | ${String(r.detailsBefore ?? '-')}→${String(r.detailsAfter ?? '-')} | ${String(r.pointsAfter ?? '-')} | ${String(r.litCount)} | ${String(r.activatedThisRound ?? '-')} | ${String(r.itemCount)} | ${r.sentence} |`);
  }
  L.push('');
  L.push('## 4 涌现原文（抽 3 条，含对应线索）', '');
  if (samples.length === 0) L.push('- 没有非空涌现可抽（全空）。');
  for (const r of samples) L.push(`- 第 ${String(r.round)} 轮｜线索「${r.sentence}」\n\n  \`\`\`\n  ${String(r.emerged).split('\n').join('\n  ')}\n  \`\`\``);
  L.push('');
  L.push('## 5 遗忘（跨 2 个日界）', '');
  L.push(`- 写入口：\`core/subconscious/turn-write.ts:wireTurnEnd\`（\`sentences=[]\` ⇒ 只结算不入库；**未拨系统时钟**；日界数由调用方给）`);
  L.push(`- day0→day1（crossed=1）：idle 推进 ${String(day1.advancedSenseGroupCount)} 个意群／erodedChars ${String(day1.erodedChars)}（重算 ${String(day1Totals.erodedChars)}）`);
  L.push(`- day1→day2（crossed=1）：idle 推进 ${String(day2.advancedSenseGroupCount)} 个意群／erodedChars ${String(day2.erodedChars)}（重算 ${String(recomputed.erodedChars)}）／atFloor ${String(recomputed.atFloorCount)}`);
  L.push(`- 口径对照（**不计入判定**）：同一天里一次性 crossed=${String(DAY_BOUNDARIES_CROSSED)} ⇒ advanced=${String(sideShot.advancedSenseGroupCount)}／erodedChars ${String(sideShot.erodedChars)}（重算 ${String(sideTotals.erodedChars)}）。§七.1 是对所有「当日未被激活」的意群做 idle += 1，故一次跨几个日界不会推进刚激活过的那些；判定因此走日序列。`);
  L.push(`- 从文件重算（\`erode-settle.ts:erosionReadingsOf\`＋\`erosionTotalsOf\`）：意群 ${String(recomputed.groupCount)}／可换字 ${String(recomputed.replaceableCount)}／erodedChars ${String(recomputed.erodedChars)}`, '');
  L.push('## 6 旧记忆系统指纹（跑前／跑后）', '');
  L.push(`- \`app/src/core/memory/**\`：${String(fingerprintBefore.files)} 件、${String(fingerprintBefore.bytes)} B`);
  L.push(`- 跑前 sha256：\`${fingerprintBefore.sha256}\``);
  L.push(`- 跑后 sha256：\`${fingerprintAfter.sha256}\` ⇒ 同值=${String(fpOk)}`, '');
  L.push('## 7 本单的写域与「跑了什么」', '');
  L.push('- 写域声明：`app/scripts/subconscious-e2e.mjs`（本件）、`app/reports/h13-e2e.md`（本报告）、`_tmp/h13e/**`（每次运行先删后建的副本）。');
  L.push('- 本件运行时**会**写到写域之外的两处，都是被指定门禁／构建的产物：`app/dist/**`（`gate.mjs` 的 S2 构建）与 `_tmp/g4/**`（`gate.mjs` 自己的 scratch，见其 G4.5）；本单没有手改这些件。');
  L.push(`- 副本：\`${RUN}\`（只拷 \`app/data\`，\`app/runtime\` 空起家）｜初始化 \`/init/*\`=${JSON.stringify(init)}｜唤醒度基线=${String(arousal)}`);
  L.push('');
  L.push('## 8 未决（如实申报，不自证）', '');
  L.push('- 「一半」「≥1 个点」「▓>0」是**简报原文**；本件没有另设阈值。样本 20 句转抄自 `app/reports/h10-trend.md` 的逐轮表，未换样本。');
  L.push('- 概念层点数：`--report` 里的三层读数照实打印（可能仍为 0，见 P2 报告的未决第 1 条）。本件不判「层长没长对」。');
  L.push('- 日界数「2」由调用方（本件）给：`dayboundary.ts` 的既有口径就是「日界数由调用方数好」，产品入口 `product-wire.ts` 的缺省是 0（申报的缺省）。本件**不拨钟**，用入参跨日界。');
  L.push('- **跨法口径是本件选的**：一次性 `crossed=2` 在「刚跑完 20 轮、当日全部激活过」的库上得 0（当日激活保护，§七.1），故判定改用日序列 day0→day1→day2（两次各跨 1）。两个读数都打印在 §5，判得对不对交核验方。');
  L.push(`- **[2] 点亮率会随真模型出话内容波动**：同一条命令跑过几次，第 2 轮起点亮在 13/19…14/19 之间（都是 ≥ 一半，但余量不大）。点亮走的是「用户句 → 触点字面相通」，而她这轮说的话变了 ⇒ 往里长的整句层点也变。本件不设「保险值」，读数照实打。`);
  L.push('- 本件不自证「不影响别处」：gate 绿／指纹同值都是本轮事实，等价与否交核验方判。', '');
  L.push('## 9 负控制（怎么复现「本件能红」）', '');
  L.push('```');
  L.push('node app/scripts/subconscious-e2e.mjs --report      # 缺省：全链，期望末行 [E2E PASS]');
  L.push('node app/scripts/subconscious-e2e.mjs --neg-control # 负控制：清空 store.points 后重跑，期望 [NEG-CONTROL PASS]');
  L.push('```');
  L.push('- `--neg-control` 做的事：把上一条命令跑完的库 `_tmp/h13e/run/app/runtime/subconscious/state.json` 的 `store.points` 清到 0 ⇒ 写 `_tmp/h13e/neg-control/no-points.json` ⇒ 以 `--state <它> --read-only --no-gate` 重跑**本件自己** ⇒ 要求子进程退出码 1 且末行逐字 `[E2E FAIL: 第2项]`。');
  L.push('- 为什么不验收「清空点之后照旧 PASS」：点没了就点不亮；若仍 PASS，说明 [2] 的读数是假的。');
  L.push('- 判定顺序＝[1]→[5]，末行只报**第一个**红的项；上面这条负控制的读数里 [3] 也会红（点没了就没有涌现），但第一处红必须是第 2 项。');
  const text = `${L.join('\n')}\n`;
  fs.mkdirSync(path.dirname(REPORT), { recursive: true });
  fs.writeFileSync(REPORT, text, 'utf8');
  say(`[e2e] 报告 ${relTo(REPORT)}（${String(Buffer.byteLength(text))} B）`);
}

main()
  .then((code) => process.exit(code))
  .catch((error) => {
    say(`[e2e] 自身失效：${error instanceof Error ? error.stack ?? error.message : String(error)}`);
    say('[E2E FAIL: 本件自身失效]');
    process.exit(1);
  });
