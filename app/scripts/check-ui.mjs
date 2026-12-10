#!/usr/bin/env node
/**
 * app/scripts/check-ui.mjs —— **UI 判据**（`t-mx1p6yga-7rcpbx` 第 ③ 步：UI 坏了门禁要红）
 *
 * 背景（所有者 2026-11-29）：「前端后端好像是割裂的，感觉都是单独写的」；而 gate S1–S6 全查后端，
 * **没有一条真的跑页面** ⇒ 页面白屏、按钮点不动、气泡不出来，只能靠人双击发现。
 *
 * 〔2026-12-06 重写：判据改打新壳〕12-05 UI 壳重写后 `product/ui/` 只剩 `index.html`＋`app.js`
 * （**没有 `app.html`／`chat.html`**；入口只有 `index.html`，它只挂 `api.js`＋`app.js`）。
 * 旧脚本还在打 `/chat.html`、`/app.html` ⇒ 恒 `FAIL(10)`，红项与 UI 本身无关。
 * 本版只换“打哪儿”：**CDP 机制原样保留**（Windows 上验证过），探针按新壳重写。
 *
 * ## 它做什么（不碰真产品、不写真实运行态）
 * ```
 * ① 起**一个** HTTP 服务：静态页（读 product/ui，只读）＋桩 API（同源；不再有第二个端口／CORS／?api=）
 * ② 静态服务在 index.html 的 <script src="api.js"> 之前注入 window.__XINYUN__：
 *    · 默认页          {control:'', base:'', token:'ui-check'} ⇒ hasControl=false ⇒ hydrate 走 /init/state 分支
 *    · ?control=1      {control:'<同源>', base:'', token:'ui-check'} ⇒ hasControl=true ⇒ 走 /__state＋/__archives
 *      （档案侧栏只有 control 非空这条分支才画得出来）
 *    **注入只在桩服务里做，team/ui/index.html 一字不改。**
 * ③ 用系统 Edge/Chrome 的 **headless ＋ CDP** 打开页面取 DOM（见下方“为什么不用 --dump-dom”）
 * ④ 断：
 *    P1 首屏气泡：/chat/log 的用户「你好」＋她「在。」都在 #messages 的 .msg 里
 *    P2 原始记号语义：含 `[[msg]]` 的原始行**不被吞**、页面不画旧折叠条（语义变化见下一条注释）
 *    P3 档案栏：?control=1 下 aside.sidebar／.archive-list／#new-archive 都在
 *    P4 桩 API 真被调用（/chat/log、/ui/prefs、/init/state 命中非空）
 *    P5 发一句之后：她的回复出现、#composer 还在且已清空、没有折叠
 *    P6 发送按钮在输入框右边、同一行（getBoundingClientRect 坐标，不看类名）
 *    P7 点 #gear 打开设置弹窗（.modal-root .modal 且含「设置」）
 *    NC 负控制：把桩口改错（base=/__no_api）再跑同一探针 ⇒ 页面拿不到对话，P1 必须红
 * ```
 *
 * ## P2 的语义变化（重要，别按旧判据读）
 * 旧壳把 `[[msg]]` 收进「DSH 智能体已回复」折叠条，所以旧判据断「页面上不出现裸 `[[msg]]`」。
 * 新壳（12-05 重写）**没有折叠逻辑**：/chat/log 的行原样上屏（`esc()` 后按文本画）。
 * 因此这一条不再断“页面里没有 `[[msg]]`”（那会恒红，而且现在不是页面职责），改断**同一语义的另一半**：
 *   ① 原始行**不吞消息**（记号前后的字都要在）—— 防“又长出折叠逻辑、把内容藏起来”；
 *   ② 页面**不生成折叠条**（旧 `.teacher-fold` 结构不存在）。
 * 「记号不外泄」的防线已上移到后端 `splitMessages`（`app/src/core/multi-message.ts`：拆条后正文不留记号）。
 * 裸记号读数仍会打印（`裸记号=N`），只作读数、不判红。
 *
 * ## 跑法
 * ```
 * <node> app/scripts/check-ui.mjs            # 末行 UI CHECK PASS / FAIL(n)
 * <node> app/scripts/check-ui.mjs --keep     # 保留临时目录（排查用）
 * ```
 * 找不到浏览器 ⇒ **判红并点名**（不是静默 SKIP：UI 判据不能靠“没测”冒充通过）。
 */
import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createServer as createNetServer } from 'node:net';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';

const ROOT = process.cwd();
const UI_DIR = path.join(ROOT, 'product', 'ui');
const TMP_DIR = path.join(ROOT, '_tmp');
const KEEP = process.argv.includes('--keep');

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const freePort = () => new Promise((resolve, reject) => {
  const server = createNetServer();
  server.once('error', reject);
  server.listen(0, '127.0.0.1', () => {
    const { port } = server.address();
    server.close(() => resolve(port));
  });
});

let bad = 0;
const check = (name, ok, detail = '') => {
  console.log(`  ${ok ? 'OK ' : 'RED'} ${name}${detail === '' ? '' : `｜${detail}`}`);
  if (!ok) bad += 1;
};
/** 负控制的“预期红”：只打印、不计入 bad（它证明的是“同一探针在坏桩口下确实会红”）。 */
const expectRed = (name, isRed, detail = '') => {
  console.log(`  ${isRed ? 'RED(预期)' : 'OK(意外)'} ${name}${detail === '' ? '' : `｜${detail}`}`);
};

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
};

/* ── 桩数据（形状照新壳 app.js 的调用：prefs／initState／state／archives／chatLog／turn） ── */

/** `[[msg]]` 原始行：旧壳会折叠；新壳无折叠 ⇒ 这一行用来断“不吞消息”。 */
const RAW_MARKER_LINE = '我先想想。[[msg]]四份日志按日期排好了。';

const CHAT_LINES = [
  { at: Math.floor(Date.now() / 1000) - 60, who: 'user', text: '你好' },
  { at: Math.floor(Date.now() / 1000) - 50, who: 'her', text: '在。' },
  { at: Math.floor(Date.now() / 1000) - 40, who: 'her', text: RAW_MARKER_LINE },
];

/**
 * **一个** HTTP 服务：同源静态页 ＋ 桩 API。
 *
 * 为什么合成一个：新壳 `api.js` 读 `__XINYUN__.base`，不传就同源；同源就不需要 CORS，
 * 也不再需要旧脚本的 `?api=` 参数——判据少一个“桩自己配错跨域”的假红。
 *
 * `index.html` 的注入只发生在这里：
 *   - 默认 `control:''` ⇒ `api.hasControl=false` ⇒ 走 `/init/state`（P4 要它被命中，就不能全程开 control）；
 *   - `?control=1`   ⇒ `control:<同源>` ⇒ 走 `/__state＋/__archives`（P3 的档案侧栏）。
 *
 * `?broken=1` ⇒ `base:'/__no_api'`（桩口改错）——负控制专用：页面还在，但一条数据都拿不到。
 */
function startServer() {
  const hits = [];
  const server = createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://127.0.0.1');
    const pathname = decodeURIComponent(url.pathname);
    hits.push(pathname);
    if (process.env.UI_CHECK_VERBOSE) console.log(`[stub] ${req.method} ${pathname}`);
    const sendJson = (value, status = 200) => {
      res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
      res.end(JSON.stringify(value));
    };
    const origin = `http://127.0.0.1:${String(server.address().port)}`;

    /* ── 桩 API（同源，不用 CORS） ── */
    if (pathname === '/chat/log') {
      sendJson({ code: 'ok', result: { lines: CHAT_LINES, gaps: [], source: 'stub', handoffPending: null } });
      return;
    }
    if (pathname === '/ui/prefs') {
      // legal＋model 都给：不然新壳停在「声明」或「模型配置」屏，根本到不了 chat 页。
      sendJson({ code: 'ok', result: {
        legal: true,
        coachSeen: true,
        experienceProgram: false,
        model: { model: 'stub-model', baseUrl: 'http://127.0.0.1/stub', reasoning: '默认', hasKey: true },
      } });
      return;
    }
    if (pathname === '/init/state') { sendJson({ code: 'ok', result: { confirmed: true } }); return; }
    if (pathname === '/absence/traces') { sendJson({ code: 'ok', result: { traces: [] } }); return; }
    // 发一句之后：新壳 submit() 一次 POST /turn，回她的台词（result.response）。
    if (pathname === '/turn') {
      sendJson({ code: 'ok', result: { response: '好，我在。', messages: ['好，我在。'] } });
      return;
    }
    if (pathname === '/ui/model-status') { sendJson({ code: 'ok', result: { configured: true, model: 'stub-model' } }); return; }
    if (pathname === '/ui/world-now') { sendJson({ code: 'ok', result: { city: '杭州', weather: '晴', daypart: '' } }); return; }

    /* ── 启动器控制口（api.control 不过 code 信封） ── */
    if (pathname === '/__state') { sendJson({ snapshot: true, daypart: '', current: 'a-1' }); return; }
    if (pathname === '/__archives') {
      sendJson({ current: 'a-1', list: [
        { id: 'a-1', name: '她', herName: '蓝安安', userName: '你', hasSnapshot: true, handoffSessionId: 'session-stub', handoffSessionTitle: 'teacher' },
      ] });
      return;
    }
    if (pathname === '/__sessions') { sendJson({ list: [] }); return; }

    /* ── 静态页（只读 product/ui；index.html 现场注入 __XINYUN__） ── */
    const clean = pathname.replace(/^\/+/u, '') === '' ? 'index.html' : pathname.replace(/^\/+/u, '');
    const file = path.normalize(path.join(UI_DIR, clean));
    if (file !== UI_DIR && !file.startsWith(UI_DIR + path.sep)) { res.writeHead(403).end('forbidden'); return; }
    try {
      if (!statSync(file).isFile()) throw new Error('不是文件');
      let body = readFileSync(file);
      if (clean === 'index.html') {
        const broken = url.searchParams.get('broken') === '1';
        const withControl = url.searchParams.get('control') === '1';
        const cfg = {
          control: withControl ? origin : '',
          base: broken ? '/__no_api' : '',
          token: 'ui-check',
        };
        body = injectBoot(body.toString('utf8'), cfg);
      }
      res.writeHead(200, {
        'content-type': MIME[path.extname(file).toLowerCase()] ?? 'application/octet-stream',
        'cache-control': 'no-store',
      });
      res.end(body);
    } catch {
      res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('not found');
    }
  });
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve({ server, hits }));
  });
}

/** 在 `<script src="api.js">` 之前插启动配置；找不到锚就退到 `</head>`（不静默丢）。 */
function injectBoot(html, cfg) {
  const tag = `<script>window.__XINYUN__=${JSON.stringify(cfg)}</script>`;
  const anchor = '<script src="api.js"></script>';
  if (html.includes(anchor)) return html.replace(anchor, `${tag}${anchor}`);
  return html.replace('</head>', `${tag}</head>`);
}

/** 找浏览器（本机必有 Edge；Chrome 兜底）。找不到 ⇒ `null`（调用方判红）。 */
function findBrowser() {
  const candidates = [
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  ];
  return candidates.find((one) => existsSync(one)) ?? null;
}

/** 页面内读数：只读 DOM／布局，不改状态（动作由调用方另给）。 */
const PAGE_PROBE = `(() => {
  const msgs = Array.from(document.querySelectorAll('#messages .msg'));
  const box = (sel) => {
    const el = document.querySelector(sel);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), right: Math.round(r.right) };
  };
  const modal = document.querySelector('.modal-root .modal');
  const screen = document.querySelector('#app > *');
  return JSON.stringify({
    msgCount: msgs.length,
    msgs: msgs.map((el) => (el.textContent || '').trim()).slice(0, 10),
    composer: document.getElementById('composer') !== null,
    composerValue: document.getElementById('composer') ? document.getElementById('composer').value : null,
    send: box('#send'),
    input: box('#composer'),
    sidebar: document.querySelector('aside.sidebar') !== null,
    archiveList: document.querySelector('.archive-list') !== null,
    newArchive: document.getElementById('new-archive') !== null,
    modalRoot: document.querySelector('.modal-root') !== null,
    modalText: modal ? (modal.textContent || '').slice(0, 160) : '',
    screen: screen ? (screen.className || '') : '',
    body: (document.body.innerText || '').slice(0, 200),
  });
})()`;

/**
 * 用 **CDP** 打开页面并取回渲染后的 DOM（不靠 stdout 管道、不靠 PowerShell 引号）。
 *
 * 为什么不用 `--dump-dom`：本机 Edge 在 Windows 上会把自己从父进程管道里脱开——node 的
 * `spawn`／`spawnSync` 一个字节都收不到，`cmd > file` 也不稳（实测 status=1、文件空）。
 * CDP 走 WebSocket，DOM 由 `Runtime.evaluate` 直接回给我们，稳。
 */
async function dumpDom(browser, url, profileDir, tag = 'page', action = null, actionWait = 2500) {
  const port = await freePort();
  // 每次一个独立 profile（同一 profile 连续开两次会互相锁）；再给一组无沙箱/无 GPU 的开关（headless 在部分机器上默认崩）。
  const uniqueProfile = `${profileDir}-${String(Date.now()).slice(-6)}-${String(Math.random()).slice(2, 6)}`;
  const child = spawn(browser, [
    '--headless=new',
    '--disable-gpu',
    '--no-sandbox',
    '--disable-dev-shm-usage',
    '--no-first-run',
    '--no-default-browser-check',
    '--window-size=1280,900',
    `--remote-debugging-port=${String(port)}`,
    `--user-data-dir=${uniqueProfile}`,
    'about:blank',
  ], { windowsHide: true, stdio: 'ignore' });

  const base = `http://127.0.0.1:${String(port)}`;
  const deadline = Date.now() + 30000;
  let version = null;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${base}/json/version`);
      if (res.ok) { version = await res.json(); break; }
    } catch { /* 还没起来 */ }
    await sleep(250);
  }
  if (version === null) { try { child.kill(); } catch { /* 已退 */ } return { dom: '', reason: 'CDP 没起来（30 秒）', state: null }; }

  const targetRes = await fetch(`${base}/json/new?${encodeURIComponent('about:blank')}`, { method: 'PUT' });
  const target = await targetRes.json();
  const wsUrl = target.webSocketDebuggerUrl;
  const ws = new WebSocket(wsUrl);
  const pending = new Map();
  const errors = [];
  let nextId = 1;
  const call = (method, params = {}, timeoutMs = 15000) => new Promise((resolve, reject) => {
    const id = nextId;
    nextId += 1;
    const timer = setTimeout(() => { pending.delete(id); reject(new Error(`${method} 超时（${String(timeoutMs)}ms）`)); }, timeoutMs);
    pending.set(id, {
      resolve: (value) => { clearTimeout(timer); resolve(value); },
      reject: (error) => { clearTimeout(timer); reject(error); },
    });
    try { ws.send(JSON.stringify({ id, method, params })); } catch (error) { clearTimeout(timer); pending.delete(id); reject(error); }
  });
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve, { once: true });
    ws.addEventListener('error', () => reject(new Error('ws 连不上')), { once: true });
  });
  ws.addEventListener('message', (event) => {
    let msg = null;
    try { msg = JSON.parse(String(event.data)); } catch { return; }
    if (msg.method === 'Runtime.exceptionThrown') {
      const detail = msg.params?.exceptionDetails ?? {};
      errors.push(`exception: ${String(detail.text ?? '')} ${String(detail.exception?.description ?? '').slice(0, 200)}`);
      return;
    }
    if (msg.method === 'Runtime.consoleAPICalled' && msg.params?.type === 'error') {
      errors.push(`console.error: ${(msg.params.args ?? []).map((one) => String(one.value ?? one.description ?? '')).join(' ').slice(0, 200)}`);
      return;
    }
    if (msg.method === 'Network.loadingFailed') {
      errors.push(`net-fail: ${String(msg.params?.errorText ?? '')} ${String(msg.params?.type ?? '')}`);
      return;
    }
    if (msg.method === 'Network.responseReceived' && String(msg.params?.response?.url ?? '').includes('/turn')) {
      errors.push(`net-turn: ${String(msg.params?.response?.status ?? '')}`);
      return;
    }
    const slot = msg.id === undefined ? undefined : pending.get(msg.id);
    if (slot === undefined) return;
    pending.delete(msg.id);
    if (msg.error === undefined) slot.resolve(msg.result);
    else slot.reject(new Error(JSON.stringify(msg.error)));
  });

  let dom = '';
  let state = null;
  let reason = errors.length > 0 ? errors.join('｜') : '';
  try {
    await call('Page.enable');
    await call('Runtime.enable');
    await call('Log.enable');
    await call('Network.enable');
    // 先挂监听、再导航：页面加载期的异常才抓得到（先开 URL 再连会把早期错误全丢掉）。
    await call('Page.navigate', { url });
    // 页面自己的首屏取数是异步的（prefs → init/state → chat/log，外加一轮 world-now）⇒ 给它一段时间，再取 DOM。
    await sleep(4000);
    // 可选动作（例如“发一句话”“点设置”）：执行完再等一会儿，让异步回复／弹窗落地。
    if (action !== null) {
      const acted = await call('Runtime.evaluate', { expression: action, returnByValue: true, awaitPromise: true });
      if (acted?.exceptionDetails !== undefined) reason = `action 抛错：${String(acted.exceptionDetails.text ?? '')}`;
      await sleep(actionWait);
    }
    const evaluated = await call('Runtime.evaluate', {
      expression: 'document.documentElement.outerHTML',
      returnByValue: true,
      awaitPromise: false,
    });
    dom = typeof evaluated?.result?.value === 'string' ? evaluated.result.value : '';
    const probe = await call('Runtime.evaluate', {
      expression: PAGE_PROBE,
      returnByValue: true,
      awaitPromise: true,
    });
    const rawProbe = String(probe?.result?.value ?? '');
    try { state = JSON.parse(rawProbe); } catch { state = null; }
    reason = [errors.join('｜'), rawProbe.slice(0, 600)].filter((one) => one !== '').join('｜');
  } catch (error) {
    reason = error instanceof Error ? error.message : String(error);
  } finally {
    // 留一份 DOM 供排查（每次覆盖；不影响判据）
    try {
      mkdirSync(TMP_DIR, { recursive: true });
      writeFileSync(path.join(TMP_DIR, `ui-dom-${tag}.html`), dom, 'utf8');
    } catch { /* 写不了算了 */ }
    // 关浏览器：**不等回执**（ws 一关，未决的 call 永远等不到）——只发一声 Browser.close，再兜底杀进程。
    try { ws.send(JSON.stringify({ id: nextId, method: 'Browser.close', params: {} })); } catch { /* 已关 */ }
    try { ws.close(); } catch { /* 已关 */ }
    try { child.kill(); } catch { /* 已退 */ }
    // 〔2026-11-29 真机事故〕Edge 会**从父进程脱开**，`child.kill()`／taskkill 父 pid 抓不到它的
    // 渲染/GPU/utility 子进程 ⇒ 一堆 headless 实例留在后台吃 CPU，主人会觉得“任务栏卡死”。
    // 这里按**命令行里的 profile 路径**把它们一网打尽（不动主人自己开的 Edge）。
    try {
      const ps = `Get-CimInstance Win32_Process -Filter "Name='msedge.exe'" | Where-Object { $_.CommandLine -like '*${uniqueProfile.replace(/'/gu, "''")}*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }`;
      spawnSync('powershell', ['-NoProfile', '-Command', ps], { windowsHide: true, stdio: 'ignore', timeout: 20000 });
    } catch { /* 收不掉也不影响判据 */ }
    try {
      spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' });
    } catch { /* 收不掉也不影响判据 */ }
    await sleep(300);
  }
  return { dom, reason, state };
}

const countOf = (text, needle) => String(text).split(needle).length - 1;

/* ── 主流程 ── */

const server = await startServer();
const origin = `http://127.0.0.1:${String(server.server.address().port)}`;
const profile = path.join(TMP_DIR, `check-ui-profile-${String(process.pid)}`);
const browser = findBrowser();

try {
  console.log('\n① 浏览器');
  check('找到本机浏览器（Edge／Chrome）', browser !== null, browser ?? '都没找到 ⇒ UI 判据不能假装通过');

  if (browser !== null) {
    console.log('\n② 首屏（无启动器分支：prefs → init/state → chat/log）');
    const base_ = await dumpDom(browser, `${origin}/index.html`, profile, 'chat');
    const bs = base_.state ?? {};
    const msgText = (bs.msgs ?? []).join('｜');
    check('页面渲染出来了（DOM 非空）', base_.dom.length > 500, `len=${String(base_.dom.length)}`);
    check('P1 首屏出气泡（#messages 里 .msg ≥ 2）', (bs.msgCount ?? 0) >= 2, `msgCount=${String(bs.msgCount)}`);
    check('P1 他那句「你好」在气泡里', msgText.includes('你好'), `msgs=${msgText.slice(0, 120)}`);
    check('P1 她那句「在。」在气泡里', msgText.includes('在。'));

    // 〔语义变化〕旧壳折叠 `[[msg]]`；新壳无折叠逻辑 ⇒ 见文件头 P2 注释：改断“不吞消息＋无折叠条”。
    check('P2 新壳不做折叠：含 [[msg]] 的原始行不吞消息（裸记号按纯文本上屏；语义变化见注释）',
      msgText.includes('我先想想') && msgText.includes('四份日志按日期排好了'),
      `裸记号=${String(countOf(msgText, '[[msg]]'))}｜msgs=${msgText.slice(0, 100)}`);
    check('P2 页面不画旧折叠条（无 teacher-fold／folded 结构）',
      !/teacher-fold/u.test(base_.dom) && !/class="[^"]*\bfolded\b/u.test(base_.dom),
      `msgCount=${String(bs.msgCount)}`);

    check('P4 桩 API 真被调用（/chat/log、/ui/prefs、/init/state 命中非空）',
      server.hits.includes('/chat/log') && server.hits.includes('/ui/prefs') && server.hits.includes('/init/state'),
      server.hits.slice(0, 10).join(','));

    const sendBox = bs.send ?? null;
    const inputBox = bs.input ?? null;
    const sameRow = sendBox !== null && inputBox !== null && Math.abs(sendBox.y - inputBox.y) < 40;
    const onRight = sendBox !== null && inputBox !== null && sendBox.x > inputBox.x + inputBox.w - 10;
    check('P6 发送按钮在输入框右边、同一行（坐标）', sameRow && onRight, JSON.stringify({ send: sendBox, input: inputBox }));

    console.log('\n③ 发一句之后（所有者报的症状：**输入框没了**）');
    const after = await dumpDom(browser, `${origin}/index.html`, profile, 'after-send', `(() => {
      const composer = document.getElementById('composer');
      if (!composer) return 'no-composer';
      composer.value = '在吗';
      const send = document.getElementById('send');
      if (!send) return 'no-send';
      send.click();
      return 'sent';
    })()`, 3000);
    const as = after.state ?? {};
    const afterText = (as.msgs ?? []).join('｜');
    check('P5 她的回复「好，我在。」出现', afterText.includes('好，我在。'), `msgs=${afterText.slice(0, 120)}`);
    check('P5 发完之后 #composer 还在、且已清空', as.composer === true && as.composerValue === '',
      JSON.stringify({ composer: as.composer, value: as.composerValue }));
    check('P5 没有折叠（输入框仍在布局里）',
      !/class="[^"]*\bfolded\b/u.test(after.dom) && (as.input === null || as.input.h > 0),
      JSON.stringify({ folded: /class="[^"]*\bfolded\b/u.test(after.dom), input: as.input }));

    console.log('\n④ 档案模式（注入 __XINYUN__.control ⇒ /__state＋/__archives ⇒ 侧栏）');
    const archive = await dumpDom(browser, `${origin}/index.html?control=1`, profile, 'archive');
    const ars = archive.state ?? {};
    check('P3 档案栏 aside.sidebar 出现', ars.sidebar === true && /<aside[^>]*class="[^"]*\bsidebar\b/u.test(archive.dom),
      `sidebar=${String(ars.sidebar)}`);
    check('P3 档案列表 .archive-list 出现', ars.archiveList === true && /class="[^"]*\barchive-list\b/u.test(archive.dom),
      `archiveList=${String(ars.archiveList)}`);
    check('P3 新建档案入口 #new-archive 出现', ars.newArchive === true, `newArchive=${String(ars.newArchive)}`);
    // 负控制（正向对照）：默认页没注入 control ⇒ 侧栏本来就不该有；否则上面三条是“白给的绿”。
    check('P3 对照：默认页（无 __XINYUN__.control）没有侧栏', bs.sidebar === false && bs.archiveList === false,
      `sidebar=${String(bs.sidebar)}｜archiveList=${String(bs.archiveList)}`);

    console.log('\n⑤ 设置入口（#gear → .modal-root .modal）');
    const gear = await dumpDom(browser, `${origin}/index.html`, profile, 'settings', `(() => {
      const gear = document.getElementById('gear');
      if (!gear) return 'no-gear';
      gear.click();
      return 'clicked';
    })()`, 1200);
    const gs = gear.state ?? {};
    check('P7 点 #gear 打开设置弹窗（.modal-root .modal 且含「设置」）',
      gs.modalRoot === true && String(gs.modalText).includes('设置'),
      `modalRoot=${String(gs.modalRoot)}｜${String(gs.modalText).replace(/\s+/gu, ' ').slice(0, 60)}`);

    console.log('\n⑥ 负控制（桩口改错：base=/__no_api ⇒ 同一探针必须红）');
    const broken = await dumpDom(browser, `${origin}/index.html?broken=1`, profile, 'negative-control');
    const brs = broken.state ?? {};
    const brokenChatSeen = (brs.msgCount ?? 0) > 0 || broken.dom.includes('你好') || broken.dom.includes('在。');
    expectRed('负控制·P1（错误桩口下，页面拿不到对话 ⇒ 判据应红）', !brokenChatSeen,
      `msgCount=${String(brs.msgCount)}｜screen=${String(brs.screen)}｜len=${String(broken.dom.length)}`);
    check('NC 负控制成立：错桩口下 P1 确实为红（不是绿）', !brokenChatSeen && broken.dom.length > 200,
      `chatSeen=${String(brokenChatSeen)}｜hits=${server.hits.filter((one) => one.startsWith('/__no_api')).slice(0, 4).join(',')}`);
  }
} finally {
  server.server.close();
  if (!KEEP) {
    try {
      spawnSync('powershell', ['-NoProfile', '-Command', `Remove-Item -Recurse -Force '${profile.replace(/'/g, "''")}*' -ErrorAction SilentlyContinue`], { windowsHide: true });
    } catch { /* 清不掉也没关系 */ }
  }
}

console.log(`\nRESULT: ${bad === 0 ? 'UI CHECK PASS' : `UI CHECK FAIL(${String(bad)})`}`);
process.exitCode = bad === 0 ? 0 : 1;
