#!/usr/bin/env node
/**
 * 桌面启动器 —— 双击 `product/启动.bat` 后由它干活
 *
 * 做五件事：
 *   ① 认档案：`product/archives/index.json` 记着有几个档案、当前是第几个
 *   ② 找一个空闲端口（8099 起顺延）
 *   ③ 起后端 `product/app/dist/cli/serve.js`（用成品自带的 node），日志落 `product/state/logs/main.log`
 *   ④ 等 `/health` 通（最多 20 秒；不通就打印错误码 E-BACKEND-DOWN 并退出，不白屏）
 *   ⑤ 开一个**无地址栏、无标签页**的独立窗口（Edge/Chrome 的 `--app`），等窗口关掉后杀后端
 *
 * ## 一个档案一个对话窗口（双射）
 * 后端只读一个运行时目录 `product/app/runtime`。档案隔离用「换目录」实现：
 *   - 当前档案的运行时＝`product/app/runtime`（后端照旧认它，后端代码一字不改）；
 *   - 其余档案收在 `product/archives/<id>/`；
 *   - 切档案＝**停后端 → 把 runtime 收进 archives/<旧>、把 archives/<新> 摊进 runtime → 起后端**
 *     ⇒ 换进程后她记的、说过的、独自做过的事，全是那一份；不会串台。
 * 页面通过本进程的只读小口操作档案（`/__archives`／`/__switch`／`/__new`），
 * 后端呢？后端只认当前 runtime ⇒ 它天然只服务当前档案。
 *
 * ## 说明（为什么不直接用 Electron）
 *   `E:\AI\DeepSeek Harness.exe` 在安装目录之外**拒绝启动**（实测三次：目录形式／自写 asar／完整 1 GB 复制，
 *   一律 0x80000003 秒退且无输出）⇒ 借它的运行时这条路走不通。
 *   本启动器用系统 Edge（本机必有）的 `--app` 起独立窗口 —— 眼下可用；等真 Electron 到位只换「开窗口」这一段。
 */
import { execFile, spawn } from 'node:child_process';
import { cpSync, createWriteStream, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createServer as createHttpServer } from 'node:http';
import { createServer } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { withHandoffSessionId } from './archive-index.mjs';
import { moveToTrash, purgeExpired, restoreFromTrash, trashView } from './archive-trash.mjs';
import { archiveRuntimeOf, isMigrated, migrateToArchiveRoots, setCurrentArchive, switchRuntimeLink } from './archive-switch.mjs';
import { readRecentSessions, sessionKnownOf, sessionTitleOf } from './dsh-sessions.mjs';
import { allowedOriginsOf, blockedByOrigin, corsHeadersFor } from './control-origin.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));      // product/desktop
const PRODUCT = path.resolve(HERE, '..');                        // product
const RUNTIME = path.join(PRODUCT, 'app', 'runtime');            // 当前档案的运行时（后端只认这个）
const ARCHIVES = path.join(PRODUCT, 'archives');                 // 其余档案
const INDEX_FILE = path.join(ARCHIVES, 'index.json');
const STATE_DIR = path.join(PRODUCT, 'state');                   // 与档案无关的东西（日志、窗口配置）
const LOGS = path.join(STATE_DIR, 'logs');
const PROFILE = path.join(STATE_DIR, 'ui-profile');
const SERVE = path.join(PRODUCT, 'app', 'dist', 'cli', 'serve.js');
/** 档案目录标记（版本变更时靠它认旧件）。 */
const ARCHIVES_SCHEMA = 'xinyun-archives/v1';

const EDGE_CANDIDATES = [
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
];

const log = (message) => {
  const line = `[${new Date().toISOString()}] ${message}`;
  console.log(line);
  try { LOGS_STREAM?.write(line + '\n'); } catch { /* 日志写不进去也不影响启动 */ }
};
let LOGS_STREAM = null;

function fail(code, human, detail) {
  log(`[${code}] ${human}${detail === undefined ? '' : ` ｜ ${detail}`}`);
  console.error(`\n启动失败：${human}`);
  if (detail !== undefined) console.error(`细节：${detail}`);
  process.exit(3);
}

const freePort = (start) => new Promise((resolve, reject) => {
  const tryPort = (port) => {
    const server = createServer();
    server.once('error', () => (port >= start + 5 ? reject(new Error('没有空闲端口')) : tryPort(port + 1)));
    server.once('listening', () => server.close(() => resolve(port)));
    server.listen(port, '127.0.0.1');
  };
  tryPort(start);
});

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * **一次 PowerShell（异步；失败／超时 ⇒ `null`）**。
 * 为什么一律走 PowerShell 而不是直接 `spawn`：在这台机器上（Edge 158），
 * 由 node 直接 `spawn` 出来的 `--app` 窗口会停在「只有标题、页面空白」；
 * 同一个 exe、同一组参数，用 `Start-Process`（ShellExecute）起就正常（2026-11-25 三组对照实测）。
 * 另外这里**必须异步**：本进程同时当页面服务器，`spawnSync` 会把事件循环卡住几秒，浏览器取不到页面。
 */
const runPowerShell = (command, env = {}) => new Promise((resolve) => {
  const merged = { ...process.env, ...env };
  // Electron/Chromium 系：这两个变量会让内核退化成纯 node 或以异常方式附加控制台 ⇒ 一律不往下传。
  delete merged.ELECTRON_RUN_AS_NODE;
  delete merged.ELECTRON_NO_ATTACH_CONSOLE;
  // `windowsHide` 必须有：否则每开一次窗口都会在你屏幕上闪一个 PowerShell 黑窗。
  execFile('powershell', ['-NoProfile', '-NonInteractive', '-WindowStyle', 'Hidden', '-Command', command], { encoding: 'utf8', timeout: 20000, env: merged, windowsHide: true }, (error, stdout) => {
    resolve(error ? null : (stdout ?? ''));
  });
});

/* ══════════════════════════════════════════════════════════════════════════
 * 一、档案（product/archives/index.json ＋ 一档案一个目录）
 * ══════════════════════════════════════════════════════════════════════════ */

/** 档案名：第一个叫「她」，往后「她 2」「她 3」……（改名是后续的事，这里不发明花名）。 */
const nameOf = (n) => (n <= 1 ? '她' : `她 ${n}`);
/** 回收站口径用 unix 秒（与 `archive-trash.mjs` 一致）。 */
const nowSeconds = () => Math.floor(Date.now() / 1000);

const newId = () => `a-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

function readIndex() {
  if (!existsSync(INDEX_FILE)) return null;
  try {
    const parsed = JSON.parse(readFileSync(INDEX_FILE, 'utf8').replace(/^\uFEFF/u, ''));
    if (typeof parsed !== 'object' || parsed === null) return null;
    const current = typeof parsed.current === 'string' ? parsed.current : '';
    const list = Array.isArray(parsed.list) ? parsed.list.filter((item) => typeof item?.id === 'string') : [];
    if (current === '' || !list.some((item) => item.id === current)) return null;
    return { schema: ARCHIVES_SCHEMA, current, list };
  } catch {
    return null;
  }
}

function writeIndex(index) {
  mkdirSync(ARCHIVES, { recursive: true });
  const body = JSON.stringify({ schema: ARCHIVES_SCHEMA, current: index.current, list: index.list }, null, 2);
  writeFileSync(`${INDEX_FILE}.tmp`, body, 'utf8');
  renameSync(`${INDEX_FILE}.tmp`, INDEX_FILE);
}

/**
 * 档案的**运行时目录**（当前档案的目录**可能不存在**：它正以联接形式活在 `product/app/runtime`）。
 * 〔修〕每档案一个产品根：断面在 `archives/<id>/app/runtime/snapshot.json`，
 * 不是 `archives/<id>/snapshot.json`——写错这一层，非当前档案就全被当成「没建过档、没名字」。
 */
const dirOf = (id) => path.join(ARCHIVES, id, 'app', 'runtime');

/** 该档案此刻的运行时目录：当前档案问 `product/app/runtime`，其余问 `archives/<id>/app/runtime`。 */
const runtimeDirOf = (id, index) => (id === index.current ? RUNTIME : dirOf(id));

/** 该档案此刻有没有断面（＝建过档）。 */
function hasSnapshot(id, index) {
  return existsSync(path.join(runtimeDirOf(id, index), 'snapshot.json'));
}

/**
 * 认档案（第一次跑时把现有 runtime 认成「她」）：
 * 不搬任何东西——现存 runtime 就是第一份档案的运行时，先让它待在原地；
 * 等第一次切走时才收进 `archives/<id>/`。`ui-profile`／`logs` 与档案无关 ⇒ 搬到 `state/`。
 */
function ensureIndex() {
  mkdirSync(ARCHIVES, { recursive: true });
  mkdirSync(STATE_DIR, { recursive: true });
  mkdirSync(LOGS, { recursive: true });
  mkdirSync(PROFILE, { recursive: true });
  mkdirSync(RUNTIME, { recursive: true });
  for (const name of ['ui-profile', 'logs']) {
    const from = path.join(RUNTIME, name);
    const to = path.join(STATE_DIR, name);
    if (!existsSync(from) || existsSync(to)) continue;
    try { renameSync(from, to); log(`搬到 state/：${name}（与档案无关）`); } catch (error) { log(`搬 ${name} 失败（不影响使用）：${error.message}`); }
  }
  const existing = readIndex();
  if (existing !== null) return existing;
  const id = newId();
  const index = { schema: ARCHIVES_SCHEMA, current: id, list: [{ id, name: nameOf(1), createdAt: new Date().toISOString() }] };
  writeIndex(index);
  log(`认档案：${id}（${index.list[0].name}）`);
  return index;
}

/** 目录里的每一项搬走（不删目录本身）。 */
function moveChildren(from, to) {
  mkdirSync(to, { recursive: true });
  if (!existsSync(from)) return 0;
  let moved = 0;
  for (const name of readdirSync(from)) {
    const src = path.join(from, name);
    const dst = path.join(to, name);
    if (existsSync(dst)) rmSync(dst, { recursive: true, force: true });
    renameSync(src, dst);
    moved += 1;
  }
  return moved;
}

/* ══════════════════════════════════════════════════════════════════════════
 * 二、后端（起／停；切档案就是「停 → 换目录 → 起」）
 * ══════════════════════════════════════════════════════════════════════════ */

const TOKEN = `local-${Math.random().toString(36).slice(2, 10)}`;
mkdirSync(LOGS, { recursive: true });
mkdirSync(PROFILE, { recursive: true });
LOGS_STREAM = createWriteStream(path.join(LOGS, 'main.log'), { flags: 'a' });

/**
 * **单实例锁**：同一个 `state/` 只允许一个 `launch.mjs` 活着。
 *
 * 为什么要有：双击两次（或我自己重启时）会再起一套后端 ⇒ 两个窗口、两个端口、两个 `.dsh` 会话入口，
 * 而她只有一个。第二份在这里**直接退出**，不抢端口、不覆盖 `window-url.txt`。
 * 锁＝`state/launcher.lock`（写自己的 pid）；进程退出时删掉；pid 不在了就是上一轮的残锁，直接接管。
 */
const LOCK_FILE = path.join(STATE_DIR, 'launcher.lock');
const pidAlive = (pid) => {
  try { process.kill(pid, 0); return true; } catch { return false; }
};
function acquireSingleInstanceLock() {
  try {
    const prev = Number(readFileSync(LOCK_FILE, 'utf8').trim());
    if (Number.isInteger(prev) && prev > 0 && prev !== process.pid && pidAlive(prev)) {
      fail('E-ALREADY-RUNNING', '已经开着一个心云了（后台服务还在跑），不用再开第二个。', `pid=${prev}｜锁文件=${LOCK_FILE}`);
    }
  } catch { /* 没锁／读不出来 ⇒ 当作没在跑 */ }
  mkdirSync(STATE_DIR, { recursive: true });
  writeFileSync(LOCK_FILE, String(process.pid), 'utf8');
  const release = () => {
    try { if (Number(readFileSync(LOCK_FILE, 'utf8').trim()) === process.pid) rmSync(LOCK_FILE); } catch { /* 清不掉也不影响下次启动 */ }
  };
  process.on('exit', release);
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => { release(); process.exit(0); });
}
acquireSingleInstanceLock();

if (!existsSync(SERVE)) fail('E-BACKEND-MISSING', '安装目录不完整（后台服务的文件不在）。', SERVE);
const NODE = existsSync(path.join(HERE, 'runtime', 'node.exe'))
  ? path.join(HERE, 'runtime', 'node.exe')
  : process.execPath;

const PORT = await freePort(8099);
const base = `http://127.0.0.1:${PORT}`;

async function waitHealth(timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${base}/health`, { headers: { Authorization: `Bearer ${TOKEN}` } });
      if (res.ok) return true;
    } catch { /* 还没起来 */ }
    await sleep(400);
  }
  return false;
}

let backend = null;
/** 起后端并等它通（起不来直接判红：白屏比报错更糟）。 */
async function startBackend() {
  backend = spawn(NODE, [SERVE], {
    cwd: PRODUCT,
    env: { ...process.env, PRODUCT_PORT: String(PORT), PRODUCT_TOKEN: TOKEN, MEMORY_RUNTIME: process.env.MEMORY_RUNTIME ?? 'charter', PRODUCT_LAYERS_V1: process.env.PRODUCT_LAYERS_V1 ?? '1', XINYUN_CONTROL: `http://127.0.0.1:${UI_PORT}` },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  backend.stdout.on('data', (chunk) => LOGS_STREAM.write(chunk));
  backend.stderr.on('data', (chunk) => LOGS_STREAM.write(chunk));
  backend.on('exit', (code, signal) => log(`后端退出：code=${code} signal=${signal}`));
  if (!(await waitHealth(20000))) {
    fail('E-BACKEND-DOWN', '后台服务没有起来，所以这一页还没法用。请关掉窗口重新打开一次。', `见 ${path.join(LOGS, 'main.log')}`);
  }
}

/** 停后端（等它真的退出：Windows 上还占着运行时的文件就没法搬）。 */
async function stopBackend() {
  if (backend === null || backend.exitCode !== null) return;
  const current = backend;
  const exited = new Promise((resolve) => current.once('exit', resolve));
  try { current.kill(); } catch { /* 已经没了 */ }
  const done = await Promise.race([exited.then(() => true), sleep(8000).then(() => false)]);
  if (!done) {
    try { current.kill('SIGKILL'); } catch { /* 再试一次 */ }
    await Promise.race([exited, sleep(4000)]);
  }
}

/* 档案操作串行化：两次点击不许交叉搬目录。`switching` 让「后端中途死掉」那条兜底不在换档时误判。 */
let queue = Promise.resolve();
let switching = false;
const serial = (task) => {
  const run = queue.then(task, task);
  queue = run.then(() => undefined, () => undefined);
  const guarded = async () => {
    switching = true;
    try { return await run; } finally { switching = false; }
  };
  return guarded();
};

/**
 * 切到某档案。
 *
 * 〔D 方案·`docs/archive-switch-d.md`〕已迁移（`app/runtime` 是目录联接）⇒ **只换链接、不重启、不搬文件**：
 * 校验 → 换链接 → 写 index.json；后端下一轮读文件自然落在新档案里。
 * 没迁移过（还是真目录）⇒ 拒绝并如实说该先跑迁移脚本（不再走老的"搬目录＋重启"）。
 */
async function switchTo(target) {
  const index = readIndex() ?? ensureIndex();
  if (!index.list.some((item) => item.id === target)) throw new Error(`没有这个档案：${target}`);
  if (target === index.current) return index;
  if (!isMigrated(PRODUCT)) {
    throw new Error('还没迁移到「每档案一个产品根」⇒ 先跑 product/desktop/migrate-archives.mjs --apply（一次就好）');
  }
  const reading = switchRuntimeLink(PRODUCT, target);
  const next = { ...index, current: target, list: index.list.map((item) => (item.id === target ? { ...item, lastUsedAt: new Date().toISOString() } : item)) };
  setCurrentArchive(INDEX_FILE, target);
  log(`切档案：${target}（不重启；链接${reading.switched ? '已换' : '本来就指向它'} ⇒ ${reading.target}）`);
  return next;
}

/**
 * 新建一个空档案并切过去（空 runtime ⇒ 后端回「还没建档」⇒ 页面走建档流程）。
 * 〔D 方案〕不重启：给新档案建一个空 `app/runtime`，再把联指过去。
 */
async function createArchive(name) {
  const index = readIndex() ?? ensureIndex();
  if (!isMigrated(PRODUCT)) {
    throw new Error('还没迁移到「每档案一个产品根」⇒ 先跑 product/desktop/migrate-archives.mjs --apply（一次就好）');
  }
  const id = newId();
  mkdirSync(archiveRuntimeOf(PRODUCT, id), { recursive: true });
  /* 空名字＝还没建档：界面上显示「未命名」（占位符，不写进档案）；建完档由页面把她的名字写回 */
  const item = { id, name: typeof name === 'string' ? name.trim() : '', createdAt: new Date().toISOString() };
  const next = { ...index, current: id, list: [...index.list, item] };
  writeIndex(next);
  const reading = switchRuntimeLink(PRODUCT, id);
  setCurrentArchive(INDEX_FILE, id);
  log(`新建档案：${id}（${item.name}；不重启，链接${reading.switched ? '已换' : '本来就指向它'}）`);
  return next;
}

/* ══════════════════════════════════════════════════════════════════════════
 * 三、页面服务（只读静态 ＋ 三个档案小口）
 * ══════════════════════════════════════════════════════════════════════════ */

const entry = 'index.html';
const UI_DIR = path.join(PRODUCT, 'ui');
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };

const sendJson = (req, res, status, value) => {
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    // 〔一个软件〕页面由后端发，档案操作仍归启动器 ⇒ 页面对它是跨源。
    // 只回**本机页面自己的来源**（`control-origin.mjs`）；改前回 `*`，任意网页都能读/删档案。
    ...corsHeadersFor(req, allowedOrigins),
  });
  res.end(JSON.stringify(value));
};

/** 读 POST 的 JSON 体（最大 64 KB；读不出来 ⇒ `{}`）。 */
const readJsonBody = (req) => new Promise((resolve) => {
  let body = '';
  req.on('data', (chunk) => { body += chunk; if (body.length > 65536) req.destroy(); });
  req.on('end', () => { try { resolve(JSON.parse(body === '' ? '{}' : body)); } catch { resolve({}); } });
  req.on('error', () => resolve({}));
});

/**
 * 「她叫什么」「你叫什么」——**从库里镜像，不另存一份**。
 *
 * 所有者口径（2026-12-04）：「名字直接从数据库中名字的那一栏镜像过来。包括后续的很多东西，
 * 比如提示词的渲染什么的，都是直接从数据库要。」
 *
 * 读的顺序（前一个没有才看下一个，全没有 ⇒ null，由页面显示「未命名」）：
 *   ① `draft.json` 的 `archive.name`（建档库；提示词渲染读的也是这一份）
 *   ② `dead-archive.json` 的 `fields.name`（确认时封存的死档案）
 *   ③ 断面 `snapshot.json` 的 `character.archive.name`（断面是副本，只作旧档案兜底）
 * 索引 `archives/index.json` 里的 `name` **不参与显示**（它只是给人看的备注，不是事实来源）。
 */
function namesOf(runtimeDir) {
  const readJson = (file) => {
    try {
      return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/u, '')) : null;
    } catch {
      return null;
    }
  };
  const textOf = (value) => (typeof value === 'string' && value.trim() !== '' ? value.trim() : null);
  const draft = readJson(path.join(runtimeDir, 'draft.json'));
  const dead = readJson(path.join(runtimeDir, 'dead-archive.json'));
  const snapshot = readJson(path.join(runtimeDir, 'snapshot.json'));
  const archive = snapshot?.character?.archive;
  const herName = textOf(draft?.archive?.name) ?? textOf(dead?.fields?.name) ?? textOf(archive?.name);
  const userName = textOf(draft?.archive?.user_name) ?? textOf(dead?.fields?.user_name) ?? textOf(archive?.user_name);
  return { herName, userName };
}

/** 顶层读 JSON（不在／坏 ⇒ null）：`__rename` 同步身份文件时用。 */
const readJsonOrNull = (file) => {
  try {
    return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/u, '')) : null;
  } catch {
    return null;
  }
};

const snapshotPathOf = (id, index) => path.join(runtimeDirOf(id, index), 'snapshot.json');

const archivesView = () => {
  const index = readIndex() ?? ensureIndex();
  return {
    current: index.current,
    /* 〔所有者 2026-12-09〕删掉的档案先留 30 分钟：这里把它们连同「还剩几秒」一起交给页面。 */
    trash: trashView(ARCHIVES, nowSeconds()),
    list: index.list.map((item) => {
      const names = namesOf(runtimeDirOf(item.id, index));
      return {
        id: item.id,
        name: item.name,
        herName: names.herName,
        userName: names.userName,
        active: item.id === index.current,
        hasSnapshot: hasSnapshot(item.id, index),
        // 〔DECISIONS #81〕这个档案找人时送到哪个 DSH 会话（没配 ⇒ null；产品读它，见 adapters/handoff-wire.ts）
        handoffSessionId: typeof item.handoffSessionId === 'string' && item.handoffSessionId.trim() !== '' ? item.handoffSessionId.trim() : null,
        // 那个会话叫什么（给人看的一行；读不到 ⇒ 空串，界面退回「未命名」）
        handoffSessionTitle: typeof item.handoffSessionId === 'string' && item.handoffSessionId.trim() !== '' ? sessionTitleOf(item.handoffSessionId.trim()) : '',
      };
    }),
  };
};

const staticServer = createHttpServer(async (req, res) => {
  const url = new URL(req.url ?? '/', 'http://127.0.0.1');
  const clean = decodeURIComponent(url.pathname).replace(/^\/+/, '');
  /**
   * 〔修·新建档案不可用〕浏览器的 JSON POST 先发 `OPTIONS` 预检；原来没有这一支，
   * 预检落到文件服务里回 404、不带 CORS 头 ⇒ 页面看到 `Failed to fetch`。
   * 预检只在**鉴权/业务之前**回 204，不带任何数据。
   */
  // 〔安全〕来源闸：放行的只有本机页面自己（详见 `control-origin.mjs`）。
  // 改前预检无条件 204 + `ACAO: *` ⇒ 任意网站都能读档案列表、POST 删/切档案。
  if (blockedByOrigin(req, allowedOrigins)) {
    res.writeHead(403, { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' });
    res.end('cross-origin blocked');
    return;
  }
  if (req.method === 'OPTIONS') {
    res.writeHead(204, corsHeadersFor(req, allowedOrigins));
    res.end();
    return;
  }
  log(`页面请求：${req.method} /${clean}`);

  // 当前档案的断面在不在（页面靠它分「建档」还是「对话」；不看后端会话，重启也不分裂）
  // 顺带把「她叫什么」「你叫什么」给页面——UI 里的人称跟角色名字走，不写死「她」。
  if (clean === '__state') {
    const index = readIndex() ?? ensureIndex();
    const names = namesOf(RUNTIME);
    /* 时段也来自库：断面 `world.daypart`（与提示词里那句「现在：<时段>」同源，不另算一遍） */
    let daypart = null;
    try {
      const raw = JSON.parse(readFileSync(path.join(RUNTIME, 'snapshot.json'), 'utf8').replace(/^\uFEFF/u, ''));
      const value = raw?.world?.daypart;
      daypart = typeof value === 'string' && value.trim() !== '' ? value.trim() : null;
    } catch { daypart = null; }
    sendJson(req, res, 200, {
      snapshot: existsSync(path.join(RUNTIME, 'snapshot.json')),
      current: index.current,
      herName: names.herName,
      userName: names.userName,
      daypart,
    });
    return;
  }
  if (clean === '__archives') {
    purgeExpired({ archivesDir: ARCHIVES, nowSeconds: nowSeconds() });
    sendJson(req, res, 200, archivesView());
    return;
  }
  if (clean === '__switch') {
    if (req.method !== 'POST') { sendJson(req, res, 405, { ok: false, error: '只用 POST' }); return; }
    const body = await readJsonBody(req);
    const id = typeof body?.id === 'string' ? body.id : '';
    if (id === '') { sendJson(req, res, 400, { ok: false, error: '缺 id' }); return; }
    try {
      await serial(() => switchTo(id));
      log(`/__switch ⇒ ${id}`);
      sendJson(req, res, 200, { ok: true, ...archivesView() });
    } catch (error) { sendJson(req, res, 500, { ok: false, error: String(error?.message ?? error) }); }
    return;
  }
  if (clean === '__new') {
    if (req.method !== 'POST') { sendJson(req, res, 405, { ok: false, error: '只用 POST' }); return; }
    const body = await readJsonBody(req);
    try {
      await serial(() => createArchive(typeof body?.name === 'string' ? body.name : ''));
      log('/__new');
      sendJson(req, res, 200, { ok: true, ...archivesView() });
    } catch (error) { sendJson(req, res, 500, { ok: false, error: String(error?.message ?? error) }); }
    return;
  }
  /**
   * 〔所有者 2026-11-29：「再加上一个删除的选项」〕删档案。
   *
   * - 只从**列表里摘掉**、目录搬进 `archives/.trash/<id>/` 并记账：**保留 30 分钟可恢复**（`archive-trash.mjs`），
   *   过期才真删；旧实现那套 `.trash-<id>-<时间>` 只能人工挖，已废；
   * - 删的是当前档案 ⇒ 先切到另一个再摘（不重启，走 D 的联接切换）；
   * - **最后一个档案不许删**（删了产品连开机都没档案），回 400 说人话；
   * - 她问过的那位（`handoffSessionId`）跟着档案走，不在这里动。
   */
  if (clean === '__delete') {
    if (req.method !== 'POST') { sendJson(req, res, 405, { ok: false, error: '只用 POST' }); return; }
    const body = await readJsonBody(req);
    const id = typeof body?.id === 'string' ? body.id : '';
    if (id === '') { sendJson(req, res, 400, { ok: false, error: '缺 id' }); return; }
    try {
      const index = readIndex() ?? ensureIndex();
      if (!index.list.some((item) => item.id === id)) { sendJson(req, res, 404, { ok: false, error: '没有这个档案' }); return; }
      if (index.list.length <= 1) { sendJson(req, res, 400, { ok: false, error: '最后一个档案不能删（删了就没有能开机的地方了）' }); return; }
      if (id === index.current) {
        const next = index.list.find((item) => item.id !== id);
        await serial(() => switchTo(next.id));
      }
      const fresh = readIndex() ?? index;
      const removedName = (fresh.list.find((item) => item.id === id) ?? {}).name ?? '';
      writeIndex({ ...fresh, list: fresh.list.filter((item) => item.id !== id) });
      /* 〔2026-12-09〕不再改名进 `.trash-<id>-<时间>`（那等于不可恢复）：搬进 `.trash/<id>` 并记账，
       * 30 分钟内页面能一键恢复；过期由 `purgeExpired` 真删。 */
      purgeExpired({ archivesDir: ARCHIVES, nowSeconds: nowSeconds() });
      moveToTrash({ archivesDir: ARCHIVES, id, name: removedName, nowSeconds: nowSeconds() });
      log(`/__delete ⇒ ${id}（从列表摘掉；目录移入 archives/.trash/${id}，保留 30 分钟可恢复）`);
      sendJson(req, res, 200, { ok: true, ...archivesView() });
    } catch (error) { sendJson(req, res, 500, { ok: false, error: String(error?.message ?? error) }); }
    return;
  }
  /**
   * 〔所有者 2026-12-09〕**恢复刚删掉的档案**（30 分钟内）。
   * 目录从 `archives/.trash/<id>` 搬回 `archives/<id>`，索引按原名字重新登记；当前位空着就指过去。
   * 过期了 ⇒ 404 说人话。
   */
  if (clean === '__restore') {
    if (req.method !== 'POST') { sendJson(req, res, 405, { ok: false, error: '只用 POST' }); return; }
    const body = await readJsonBody(req);
    const id = typeof body?.id === 'string' ? body.id : '';
    if (id === '') { sendJson(req, res, 400, { ok: false, error: '缺 id' }); return; }
    purgeExpired({ archivesDir: ARCHIVES, nowSeconds: nowSeconds() });
    try {
      const restored = restoreFromTrash({ archivesDir: ARCHIVES, id });
      if (restored === null) { sendJson(req, res, 404, { ok: false, error: '这条已经过期或不在回收站里了' }); return; }
      const index = readIndex() ?? ensureIndex();
      if (!index.list.some((item) => item.id === id)) {
        writeIndex({ ...index, list: [...index.list, { id, name: restored.name || '', createdAt: new Date(restored.deletedAtEpochSeconds * 1000).toISOString() }] });
      }
      const fresh = readIndex() ?? index;
      if (!fresh.current) writeIndex({ ...fresh, current: id });
      log(`/__restore ⇒ ${id}（从 archives/.trash 搬回，重新登记）`);
      sendJson(req, res, 200, { ok: true, ...archivesView() });
    } catch (error) { sendJson(req, res, 500, { ok: false, error: String(error?.message ?? error) }); }
    return;
  }
  if (clean === '__rename') {
    if (req.method !== 'POST') { sendJson(req, res, 405, { ok: false, error: '只用 POST' }); return; }
    const body = await readJsonBody(req);
    const id = typeof body?.id === 'string' ? body.id : '';
    const name = typeof body?.name === 'string' ? body.name.trim() : '';
    if (id === '' || name === '') { sendJson(req, res, 400, { ok: false, error: '缺 id 或 name' }); return; }
    const index = readIndex() ?? ensureIndex();
    writeIndex({ ...index, list: index.list.map((item) => (item.id === id ? { ...item, name } : item)) });
    /* 〔2026-12-09 所有者〕「名字这样的改的要她同意，但是她同意了就要**立马动手同步**。」
     * 改前这里只动了列表标签（`archives/index.json`）：她自己的身份来源在
     * `draft.json:archive.name/self_claim` 与 `snapshot.json:character.archive` 上，
     * 提示词的【当前身份】正是从那两处读 ⇒ 只改标签，她下一轮还是旧名字（等于改了不生效）。
     * 这里把两处一起改掉；文件不在／坏了就照实记一行，不拦改名本身。 */
    try {
      const runtimeDir = runtimeDirOf(id, index);
      for (const [file, pick] of [['draft.json', (doc) => doc], ['snapshot.json', (doc) => (doc && typeof doc === 'object' ? doc.character : null)]]) {
        const full = path.join(runtimeDir, file);
        const doc = readJsonOrNull(full);
        const holder = doc === null ? null : pick(doc);
        if (holder === null || typeof holder !== 'object' || typeof holder.archive !== 'object' || holder.archive === null) continue;
        holder.archive.name = name;
        if (typeof holder.archive.self_claim === 'string' && holder.archive.self_claim !== '') holder.archive.self_claim = name;
        writeFileSync(full, `${JSON.stringify(doc, null, 2)}\n`, 'utf8');
      }
      log(`/__rename ⇒ ${id} 的档案名同步写进 draft/snapshot（她下一轮就知道自己叫什么）`);
    } catch (error) {
      log(`/__rename ⇒ ${id}（列表已改；身份文件同步失败：${String(error?.message ?? error)}）`);
    }
    sendJson(req, res, 200, { ok: true, ...archivesView() });
    return;
  }

  if (clean === '__sessions') {
    // 〔DECISIONS #81〕「她找谁」的候选：DSH 里最近的一批会话（读 `session_projcache`，按名字挑，不抄 id）。
    // 只读、有界（缺省 40 条）；`?limit=` 可调，夹在 1..200。
    const asked = Number(url.searchParams.get('limit'));
    const limit = Number.isInteger(asked) && asked > 0 ? Math.min(asked, 200) : 40;
    sendJson(req, res, 200, { ok: true, list: readRecentSessions({ limit }) });
    return;
  }
  if (clean === '__handoff') {
    // 〔DECISIONS #81〕**每档案指定自己的会话**（存 `archives/index.json` 的 `list[*].handoffSessionId`）。
    // - 换人＝改这里，不改代码；空串 ⇒ 删掉那个字段（＝这个档案不找人）；
    // - 只写档案配置这一个文件（动的是启动器自己的 `archives/index.json`，不碰 app 运行态、不碰写入口）。
    if (req.method !== 'POST') { sendJson(req, res, 405, { ok: false, error: '只用 POST' }); return; }
    const body = await readJsonBody(req);
    const id = typeof body?.id === 'string' ? body.id.trim() : '';
    const sessionId = typeof body?.sessionId === 'string' ? body.sessionId.trim() : '';
    if (id === '') { sendJson(req, res, 400, { ok: false, error: '缺 id' }); return; }
    // 绑之前先认一下：这个会话在 DSH 盘上存不存在（写错了会在第一次找人时才发现 ⇒ 这里先挡）。
    if (sessionId !== '' && !sessionKnownOf(sessionId)) {
      sendJson(req, res, 400, { ok: false, error: `DSH 里没有这个会话：${sessionId}` });
      return;
    }
    const index = readIndex() ?? ensureIndex();
    try {
      // 纯函数在 `./archive-index.mjs`（可单测）；找不到档案 ⇒ 抛 ⇒ 404，不留半截写入。
      writeIndex(withHandoffSessionId(index, id, sessionId));
    } catch (error) {
      sendJson(req, res, 404, { ok: false, error: String(error?.message ?? error) });
      return;
    }
    log(`/__handoff ⇒ 档案 ${id} 的会话：${sessionId === '' ? '（清空）' : sessionId}`);
    sendJson(req, res, 200, { ok: true, ...archivesView() });
    return;
  }

  const file = path.join(UI_DIR, clean === '' ? entry : clean);
  if (!file.startsWith(UI_DIR)) { res.writeHead(403).end(); return; }
  try {
    if (!statSync(file).isFile()) throw new Error('不是文件');
    const body = readFileSync(file);
    res.writeHead(200, { 'content-type': MIME[path.extname(file).toLowerCase()] ?? 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(body);
  } catch {
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('页面不在');
  }
});

const index0 = ensureIndex();
log(`档案：${index0.list.length} 个，当前＝${index0.current}（${index0.list.find((item) => item.id === index0.current)?.name ?? ''}）`);
/**
 * 〔D 方案〕启动时**自动迁移**（只做一次）：把 `app/runtime` 变成指向 `archives/<当前>/app/runtime`
 * 的目录联接。之后换档案只换链接，不重启、不搬文件。
 * 已经迁过 ⇒ 这一步什么都不做（幂等）；失败就如实抛，别拿半截状态起后端。
 */
try {
  const migration = migrateToArchiveRoots(PRODUCT);
  if (migration.migrated) {
    log(`迁移完成（D 布局）：app/runtime → ${migration.target}；备份 ${migration.backup}`);
  } else {
    log(`档案布局：已是「每档案一个产品根」（当前 ${migration.id}）`);
  }
} catch (error) {
  log(`迁移失败：${error instanceof Error ? error.message : String(error)}`);
  throw error;
}
log(`后端：${base}（node=${NODE}）`);
/**
 * 〔一个软件·所有者 2026-12-04〕**页面由后端自己发**：窗口直接开 `http://127.0.0.1:<后端端口>/`。
 * 启动器只剩「档案的建／切／删」这一个控制口（要动运行目录，只能它做），地址经 `XINYUN_CONTROL`
 * 交给后端注入页面 —— 页面本身只有一个源，不再有 `?api=` 第二端口。
 */
/* 〔2026-12-09 所有者〕删掉的档案只留 30 分钟：**开机先清一次过期回收站**（不必等页面来读列表）。 */
purgeExpired({ archivesDir: ARCHIVES, nowSeconds: nowSeconds() });

const UI_PORT = await freePort(PORT + 1);
// 本机只读调试口：用于自动化验收（DOM 层驱动），只绑 127.0.0.1、不对外开放
const DEBUG_PORT = await freePort(UI_PORT + 1);
/** 控制口的放行来源（页面在后端端口；控制口自己也放行）。UI_PORT 此时已确定。 */
const allowedOrigins = allowedOriginsOf({ backendPort: PORT, controlPort: UI_PORT });
await new Promise((resolve) => staticServer.listen(UI_PORT, '127.0.0.1', resolve));
const url = `${base}/`;
log(`窗口：${url}（后端 ${PORT}，档案控制口 ${UI_PORT}，调试口 ${DEBUG_PORT}）`);
await startBackend();

/* ── 把页面地址交给「启动宿主」，由它去开窗口 ──
 *
 * 为什么窗口不在这里开：同一份浏览器、同一组参数、同一个页面服务，实测两组结果不同 ——
 *   · 由 node（本进程）拉起 ⇒ 窗口在，但页面只取到 `app.html` 就不再取样式与 iframe（屏幕上一片空白）；
 *   · 由 shell（PowerShell / cmd）拉起 ⇒ 页面完整加载。
 * ⇒ 分工：本进程只管后端＋页面服务；`desktop/start.ps1` 拿到地址后自己开窗，
 *   窗口关掉之后它再反过来把本进程收掉（`窗口是否还开着` 也由它判：node 这边看不到窗口标题）。
 */
const WINDOW_URL_FILE = path.join(STATE_DIR, 'window-url.txt');
try {
  mkdirSync(STATE_DIR, { recursive: true });
  writeFileSync(WINDOW_URL_FILE, `${url}\n`, 'utf8');
  log(`地址已交给启动宿主：${WINDOW_URL_FILE}`);
} catch (error) {
  fail('E-WINDOW-MISSING', '没能把页面地址交给启动宿主。', String(error?.message ?? error));
}

let shuttingDown = false;
const shutdown = (why) => {
  if (shuttingDown) return;
  shuttingDown = true;
  log(`收尾：${why}`);
  try { backend?.kill(); } catch { /* 已经没了 */ }
  try { staticServer?.close(); } catch { /* 已经关了 */ }
  setTimeout(() => process.exit(0), 300);
};
process.on('SIGINT', () => shutdown('Ctrl-C'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

// 本进程就靠「服务在、后端在」活着；窗口的事由启动宿主负责，窗口关掉时它会结束本进程。
setInterval(() => {
  if (shuttingDown) return;
  if (backend !== null && backend.exitCode !== null) shutdown(`后端中途退出（code=${backend.exitCode}）`);
}, 3000);
