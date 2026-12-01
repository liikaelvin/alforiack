#!/usr/bin/env node
/**
 * sidecar-unicode.mjs —— 独立验证：消息模式投中文（`WM_CHAR` 给 Chromium 渲染子窗口）
 *
 * 背景：`E:\local-ai\dsh-independent-input\sidecar.ps1` 的 `PostText` 原来把 `WM_CHAR` 投给**顶层窗口**，
 * Chromium 会把中文码点按单字节解 ⇒ 输入成「（颓NaSI谙谱」这种乱码。修法：找 `Chrome_RenderWidgetHostHWND`
 * 子窗口再投。
 *
 * 本件不改产品、不碰 DSH 插件：**独立起一个 Edge 窗口**（页面里一个 textarea）→ 把请求喂给 sidecar 的
 * stdin（同一份 JSON 协议）→ 用 CDP 读 textarea 的 value，判断中文是否原样落进去。
 *
 * ```
 * <node> product/desktop/_check/sidecar-unicode.mjs
 * ```
 */
import { spawn, spawnSync } from 'node:child_process';
import { createServer } from 'node:net';
import { existsSync } from 'node:fs';

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const SIDECAR = 'E:\\local-ai\\dsh-independent-input\\sidecar.ps1';
const WANT = '我在修一条通道，等下再试。';

if (!existsSync(SIDECAR)) { console.log('FAIL sidecar 不在：' + SIDECAR); process.exit(1); }
if (!existsSync(EDGE)) { console.log('FAIL Edge 不在：' + EDGE); process.exit(1); }

const freePort = () => new Promise((resolve, reject) => {
  const s = createServer();
  s.once('error', reject);
  s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => resolve(port)); });
});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const port = await freePort();
const page = 'data:text/html,' + encodeURIComponent('<meta charset="utf-8"><textarea id="t" style="width:40rem;height:10rem"></textarea>');
const browser = spawn(EDGE, [
  `--app=${page}`,
  '--no-first-run',
  '--no-default-browser-check',
  `--remote-debugging-port=${String(port)}`,
  `--user-data-dir=${process.cwd()}\\product\\_tmp-sidecar-profile`,
], { windowsHide: false, stdio: 'ignore' });

/** 起 sidecar（Windows PowerShell，STA），返回 send(line) 与退出清理。 */
function startSidecar() {
  const child = spawn('powershell', ['-STA', '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', SIDECAR], { stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true });
  let buf = '';
  const waiters = [];
  child.stdout.on('data', (chunk) => {
    buf += String(chunk);
    let idx;
    while ((idx = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, idx).trim(); buf = buf.slice(idx + 1);
      if (line === '') continue;
      let parsed = null;
      try { parsed = JSON.parse(line); } catch { parsed = { raw: line }; }
      const waiter = waiters.shift();
      if (waiter) waiter(parsed);
    }
  });
  child.stderr.on('data', () => { /* 启动噪声忽略 */ });
  return {
    send: (obj) => new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('sidecar 10s 无响应')), 10000);
      waiters.push((v) => { clearTimeout(timer); resolve(v); });
      child.stdin.write(JSON.stringify(obj) + '\n');
    }),
    kill: () => { try { child.stdin.end(); } catch {} try { child.kill(); } catch {} },
  };
}

const base = `http://127.0.0.1:${String(port)}`;
let ws = null;
try {
  // 等浏览器起来
  let version = null;
  for (let i = 0; i < 60 && version === null; i += 1) {
    try { const r = await fetch(`${base}/json/version`); if (r.ok) version = await r.json(); } catch {}
    await sleep(250);
  }
  if (version === null) { console.log('FAIL Edge 的 CDP 没起来'); process.exit(1); }

  const list = await (await fetch(`${base}/json/list`)).json();
  const target = list.find((item) => item.type === 'page');
  if (!target) { console.log('FAIL 没有页面目标'); process.exit(1); }

  // 取窗口句柄（sidecar 要 hwnd 才肯投字）
  const hwndOut = spawnSync('powershell', ['-NoProfile', '-Command',
    "(Get-Process msedge -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne 0 -and $_.MainWindowTitle -ne '' } | Select-Object -First 1).MainWindowHandle"],
  { encoding: 'utf8' });
  const hwnd = Number(String(hwndOut.stdout).trim());
  if (!Number.isFinite(hwnd) || hwnd === 0) { console.log('FAIL 没拿到 Edge 窗口句柄'); process.exit(1); }

  // 让 textarea 拿到焦点（页面内 focus；不抢系统焦点）
  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.addEventListener('open', resolve, { once: true }); ws.addEventListener('error', () => reject(new Error('ws')), { once: true }); });
  let nextId = 1;
  const call = (method, params = {}) => new Promise((resolve, reject) => {
    const id = nextId; nextId += 1;
    const onMessage = (event) => {
      let msg = null; try { msg = JSON.parse(String(event.data)); } catch { return; }
      if (msg.id !== id) return;
      ws.removeEventListener('message', onMessage);
      if (msg.error) reject(new Error(JSON.stringify(msg.error))); else resolve(msg.result);
    };
    ws.addEventListener('message', onMessage);
    ws.send(JSON.stringify({ id, method, params }));
  });
  await call('Runtime.enable');
  await call('Runtime.evaluate', { expression: 'document.getElementById("t").focus(); document.getElementById("t").value = "";' });

  const sidecar = startSidecar();
  try {
    await sleep(1500);
    const reply = await sidecar.send({ id: 'sidecar-unicode', action: 'type', hwnd, text: WANT, replace: true, mode: 'message' });
    await sleep(500);
    const got = await call('Runtime.evaluate', { expression: 'document.getElementById("t").value', returnByValue: true });
    const value = String(got?.result?.value ?? '');
    console.log('sidecar 回执：' + JSON.stringify(reply).slice(0, 200));
    console.log('textarea 实际内容：' + JSON.stringify(value));
    const ok = value === WANT;
    console.log(ok ? 'RESULT: SIDECAR UNICODE PASS' : 'RESULT: SIDECAR UNICODE FAIL');
    process.exitCode = ok ? 0 : 1;
  } finally {
    sidecar.kill();
  }
} catch (error) {
  console.log('FAIL ' + (error instanceof Error ? error.message : String(error)));
  process.exitCode = 1;
} finally {
  try { ws?.close(); } catch {}
  try { spawnSync('taskkill', ['/PID', String(browser.pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' }); } catch {}
}
