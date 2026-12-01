#!/usr/bin/env node
/**
 * app/scripts/check-ui.mjs —— **UI 判据**（`t-mx1p6yga-7rcpbx` 第 ③ 步：UI 坏了门禁要红）
 *
 * 背景（所有者 2026-11-29）：「前端后端好像是割裂的，感觉都是单独写的」；而 gate S1–S6 全查后端，
 * **没有一条真的跑页面** ⇒ 页面白屏、按钮点不动、气泡不出来，只能靠人双击发现。
 *
 * ## 它做什么（不碰真产品、不写真实运行态）
 * ```
 * ① 起一个**静态页服务**（读 product/ui，只读）
 * ② 起一个**桩 API**（只回页面首屏需要的几条：/chat/log、/init/state、/absence/traces；外加 __state/__archives）
 * ③ 用系统 Edge/Chrome 的 **headless --dump-dom** 打开页面（给虚拟时间让 JS 跑完）
 * ④ 断四个探针：
 *    P1 chat 页首屏：他说的那句＋她说的那句都在（说明 /chat/log → 气泡这条路通）
 *    P2 DSH 折叠条：出现 `DSH 智能体已回复`，且**不出现**裸的 `[[msg]]`
 *    P3 外壳页：档案栏出现 `⋯`（“选择接入的 DSH 会话”入口），不再出现旧的「找人」字样
 *    P4 桩 API 真被调用过（页面没有连错端口／路径）
 * ```
 *
 * ## 跑法
 * ```
 * <node> app/scripts/check-ui.mjs            # 末行 UI CHECK PASS / FAIL
 * <node> app/scripts/check-ui.mjs --keep     # 保留临时目录（排查用）
 * ```
 * 找不到浏览器 ⇒ **判红并点名**（不是静默 SKIP：UI 判据不能靠“没测”冒充通过）。
 */
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createServer as createNetServer } from 'node:net';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';

const ROOT = process.cwd();
const UI_DIR = path.join(ROOT, 'product', 'ui');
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

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
};

/** 桩 API：只回页面首屏要的那几条（形状照 `core/ui-contract.ts`）。 */
function startStubApi() {
  const hits = [];
  const server = createServer((req, res) => {
    // 页面在另一个端口（静态页服务）⇒ 必须给 CORS，否则页面的 fetch 会被浏览器拦成 “Failed to fetch”。
    // 真实产品（`local-service`）本来就带这几个头；桩要照抄，不然判据测的是桩的缺陷。
    res.setHeader('access-control-allow-origin', '*');
    res.setHeader('access-control-allow-headers', 'authorization,content-type');
    res.setHeader('access-control-allow-methods', 'GET,POST,PUT,OPTIONS');
    if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }
    const url = new URL(req.url ?? '/', 'http://127.0.0.1');
    hits.push(url.pathname);
    if (process.env.UI_CHECK_VERBOSE) console.log(`[stub] ${req.method} ${url.pathname}`);
    const send = (value) => {
      res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
      res.end(JSON.stringify(value));
    };
    if (url.pathname === '/chat/log') {
      send({ code: 'ok', result: {
        lines: [
          { at: Math.floor(Date.now() / 1000) - 60, who: 'user', text: '你好' },
          { at: Math.floor(Date.now() / 1000) - 50, who: 'her', text: '在。' },
          { at: Math.floor(Date.now() / 1000) - 40, who: 'teacher', text: '四份日志按日期排好了。' },
        ],
        gaps: [],
        source: 'stub',
        handoffPending: null,
      } });
      return;
    }
    if (url.pathname === '/init/state') { send({ code: 'ok', result: { confirmed: true } }); return; }
    if (url.pathname === '/absence/traces') { send({ code: 'ok', result: { traces: [] } }); return; }
    // 〔所有者报的症状〕「发完消息：我的输入框没了」⇒ 桩返回一条正常回复，
    // 让探针能验证“发完一句之后输入框还在不在”。
    if (url.pathname === '/turn') {
      send({ code: 'ok', result: { response: '好，我在。', messages: ['好，我在。'] } });
      return;
    }
    if (url.pathname === '/turn/events') {
      // 真产品连上 SSE 后会推阶段帧；桩什么都不推会让页面一直等“第一帧”，
      // 测出来的就不是真问题——而“把发送挂在第一帧上”本身也是这次要修的坏味道。
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' });
      res.write(`data: ${JSON.stringify({ type: 'block', block: { kind: 'phase', phase: 'thinking' } })}\n\n`);
      res.end();
      return;
    }
    send({ code: 'ok', result: {} });
  });
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port, hits }));
  });
}

/** 静态页服务（只读 product/ui；`__state`／`__archives` 由它回最小桩）。 */
function startStaticUi() {
  const hits = [];
  const server = createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://127.0.0.1');
    hits.push(url.pathname);
    const clean = decodeURIComponent(url.pathname).replace(/^\/+/, '');
    if (clean === '__state') {
      res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ snapshot: true, herName: '蓝安安', userName: '你' }));
      return;
    }
    if (clean === '__archives') {
      res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ current: 'a-1', list: [{ id: 'a-1', name: '她', herName: '蓝安安', active: true, hasSnapshot: true, handoffSessionId: 'session-stub', handoffSessionTitle: 'teacher' }] }));
      return;
    }
    const file = path.join(UI_DIR, clean === '' ? 'app.html' : clean);
    if (!file.startsWith(UI_DIR)) { res.writeHead(403).end(); return; }
    try {
      if (!statSync(file).isFile()) throw new Error('不是文件');
      const body = readFileSync(file);
      res.writeHead(200, { 'content-type': MIME[path.extname(file).toLowerCase()] ?? 'application/octet-stream', 'cache-control': 'no-store' });
      res.end(body);
    } catch {
      res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('not found');
    }
  });
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port, hits }));
  });
}

/** 只看“渲染出来的”文本：把 `<script>` 整段去掉（脚本里的模板字面量不算页面内容）。 */
const visibleTextOf = (dom) => dom.replace(/<script[\s\S]*?<\/script>/gu, '');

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

/**
 * 用 **CDP** 打开页面并取回渲染后的 DOM（不靠 stdout 管道、不靠 PowerShell 引号）。
 *
 * 为什么不用 `--dump-dom`：本机 Edge 在 Windows 上会把自己从父进程管道里脱开——node 的
 * `spawn`／`spawnSync` 一个字节都收不到，`cmd > file` 也不稳（实测 status=1、文件空）。
 * CDP 走 WebSocket，DOM 由 `Runtime.evaluate` 直接回给我们，稳。
 */
async function dumpDom(browser, url, profileDir, tag = 'page', action = null) {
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
  if (version === null) { try { child.kill(); } catch { /* 已退 */ } return { dom: '', reason: 'CDP 没起来（30 秒）' }; }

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
    // 页面自己的首屏取数是异步的（/chat/log＋轮询）⇒ 给它一段时间，再取 DOM。
    await sleep(4000);
    // 可选动作（例如“发一句话”）：执行完再等一会儿，让异步回复落地。
    if (action !== null) {
      const acted = await call('Runtime.evaluate', { expression: action, returnByValue: true, awaitPromise: true });
      if (acted?.exceptionDetails !== undefined) reason = `action 抛错：${String(acted.exceptionDetails.text ?? '')}`;
      await sleep(3000);
    }
    const evaluated = await call('Runtime.evaluate', {
      expression: 'document.documentElement.outerHTML',
      returnByValue: true,
      awaitPromise: false,
    });
    dom = typeof evaluated?.result?.value === 'string' ? evaluated.result.value : '';
    // 首屏怎么没出来：把页面的“现场”问一遍（气泡数、提示语、可见文本前 120 字、外加一次页面内 fetch）
    const probe = await call('Runtime.evaluate', {
      expression: `(async () => {
        const api = new URLSearchParams(location.search).get('api');
        let fetched = 'n/a';
        try {
          const res = await fetch(api + '/chat/log');
          const json = await res.json();
          fetched = JSON.stringify({ status: res.status, code: json.code, lines: (json.result && json.result.lines || []).length });
        } catch (error) { fetched = 'ERR ' + (error && error.message ? error.message : String(error)); }
        return JSON.stringify({
          rows: (document.getElementById('stream') || { children: [] }).children.length,
          hint: (document.getElementById('hint') || {}).textContent || '',
          folded: Boolean(document.getElementById('composer') && document.getElementById('composer').classList.contains('folded')),
          sendBox: (() => { const r = document.getElementById('send')?.getBoundingClientRect(); return r ? { x: Math.round(r.x), y: Math.round(r.y) } : null; })(),
          sayBox: (() => { const r = document.getElementById('say')?.getBoundingClientRect(); return r ? { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width) } : null; })(),
          text: (document.body.innerText || '').slice(0, 120),
          fetched,
        });
      })()`,
      returnByValue: true,
      awaitPromise: true,
    });
    reason = [errors.join('｜'), String(probe?.result?.value ?? ''), reason].filter((one) => one !== '').join('｜');
    try { state = JSON.parse(String(probe?.result?.value ?? '')); } catch { state = null; }
  } catch (error) {
    reason = error instanceof Error ? error.message : String(error);
  } finally {
    // 留一份 DOM 供排查（每次覆盖；不影响判据）
    try { writeFileSync(path.join(ROOT, '_tmp', `ui-dom-${tag}.html`), dom, 'utf8'); } catch { /* 写不了算了 */ }    // 关浏览器：**不等回执**（ws 一关，未决的 call 永远等不到）——只发一声 Browser.close，再兜底杀进程。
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

const api = await startStubApi();
const ui = await startStaticUi();
const profile = path.join(ROOT, '_tmp', `check-ui-profile-${String(process.pid)}`);
const browser = findBrowser();
const apiBase = `http://127.0.0.1:${String(api.port)}`;
const uiBase = `http://127.0.0.1:${String(ui.port)}`;

try {
  console.log('\n① 浏览器');
  check('找到本机浏览器（Edge／Chrome）', browser !== null, browser ?? '都没找到 ⇒ UI 判据不能假装通过');

  if (browser !== null) {
    console.log('\n② chat 页首屏（/chat/log → 气泡）');
    const chat = await dumpDom(browser, `${uiBase}/chat.html?api=${encodeURIComponent(apiBase)}&token=ui-check`, profile, 'chat');
    check('页面渲染出来了（DOM 非空）', chat.dom.length > 500, `len=${String(chat.dom.length)}${chat.reason === undefined ? '' : ` reason=${chat.reason}`}`);
    const chatVisible = visibleTextOf(chat.dom);
    check('P1 他那句在', chatVisible.includes('你好'), `staticHits=${ui.hits.slice(0, 8).join(',')}`);
    check('P1 她那句在', chatVisible.includes('在。'));
    // P2 不能只看文本：`DSH 智能体已回复` 也出现在 CSS 注释里（上一轮就是这么误判成绿的）。
    check('P2 DSH 折叠条是**真的画出来**的（DOM 元素）', chat.dom.includes('class="teacher-fold"'), (chat.reason ?? '').slice(0, 200));
    check('P2 没有裸的 [[msg]] 记号', !chatVisible.includes('[[msg]]'));
    check('P4 页面真的调了桩 API 的 /chat/log', api.hits.includes('/chat/log'), api.hits.slice(0, 8).join(','));

    console.log('\n②b 发一句之后（所有者报的症状：**输入框没了**）');
    const after = await dumpDom(browser, `${uiBase}/chat.html?api=${encodeURIComponent(apiBase)}&token=ui-check`, profile, 'after-send', `(async () => {
      const say = document.getElementById('say');
      say.value = '在吗';
      document.getElementById('composer').dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
      return 'sent';
    })()`);
    const afterVisible = visibleTextOf(after.dom);
    check('P5 她的回复出来了', afterVisible.includes('好，我在。'), `hits=${api.hits.slice(0, 10).join(',')}｜${(after.reason ?? '').slice(0, 120)}`);
    check('P5 **输入框还在**（发完之后没被折起来）', !String(after.reason ?? '').includes('"folded":true'), (after.reason ?? '').slice(0, 160));
    check('P5 提示语**只在异常时才有**（正常发完是空的）', after.state !== null && String(after.state.hint ?? '') === '', JSON.stringify(after.state));
    // 〔所有者 2026-11-29〕发送按钮挪到右边（照 DSH 对话框）：按钮要在输入框同一行、且在它右侧。
    // 用真实布局坐标断，不看类名（类名对、位置错也算坏）。
    const sendBox = after.state === null ? null : after.state.sendBox;
    const sayBox = after.state === null ? null : after.state.sayBox;
    const sameRow = sendBox !== null && sayBox !== null && Math.abs(sendBox.y - sayBox.y) < 60;
    const onRight = sendBox !== null && sayBox !== null && sendBox.x > sayBox.x + sayBox.w - 10;
    check('P6 发送按钮在输入框右边、同一行', sameRow && onRight, JSON.stringify({ sendBox, sayBox }));

    console.log('\n③ 外壳页（档案栏入口）');
    const shell = await dumpDom(browser, `${uiBase}/app.html?api=${encodeURIComponent(apiBase)}&token=ui-check`, profile, 'shell');
    check('外壳页渲染出来了', shell.dom.length > 500, `len=${String(shell.dom.length)}${shell.reason === undefined ? '' : ` reason=${shell.reason}`}`);
    check('P3 档案栏有「⋯」入口', shell.dom.includes('⋯'));
    check('P3 不再出现旧的「找人」字样', !shell.dom.includes('>找人<'));
    // 〔所有者 2026-11-29〕日志与删除都收进「⋯」面板
    check('P7 「⋯」面板里有「看日志」', shell.dom.includes('看日志'));
    check('P7 「⋯」面板里有「删除这个档案」', shell.dom.includes('删除这个档案'));
    check('P7 聊天页右下角不再有 ⓘ 日志按钮', !chat.dom.includes('id="open-logs"'));
  }
} finally {
  api.server.close();
  ui.server.close();
  if (!KEEP) {
    try { spawnSync('powershell', ['-NoProfile', '-Command', `Remove-Item -Recurse -Force '${profile.replace(/'/g, "''")}' -ErrorAction SilentlyContinue`], { windowsHide: true }); } catch { /* 清不掉也没关系 */ }
  }
}

console.log(`\nRESULT: ${bad === 0 ? 'UI CHECK PASS' : `UI CHECK FAIL(${String(bad)})`}`);
process.exitCode = bad === 0 ? 0 : 1;
