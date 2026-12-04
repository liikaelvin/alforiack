#!/usr/bin/env node
/**
 * app/scripts/ui-drive.mjs —— **UI 一条命令验收**（把页面点一遍，不需要人盯）
 *
 * 默认走**成品自带内核**（`product/desktop/kernel/electron.exe` + `main.cjs`），
 * 和用户双击 `启动.bat` 看到的是同一个窗口、同一个引擎 —— 不是另找一个浏览器去模拟。
 * 内核缺文件（或加了 `--no-kernel`）才退回系统 Edge/Chrome 的无头模式。
 *
 * 它做的事（顺序固定）：
 *   1. 起窗口：内核模式用 `XINYUN_DEBUG_PORT=<port>` 打开 CDP（内核本来就有这个验收口），
 *      并用 `XINYUN_USER_DATA=<临时目录>` 隔离 profile（每次从「没同意过声明」开始）；
 *   2. 连 CDP，按页面真实结构点：声明 → 模型 → 欢迎 → 六步建档 → 对话；
 *   3. 每步截图到 `--out`（缺省 `_tmp/ui-shots/`），最后写 `report.json`；
 *   4. 收掉窗口；任一步失败 ⇒ 退出码非 0。
 *
 * 用法（先在别处起好后端）：
 *   node app/scripts/ui-drive.mjs --url http://127.0.0.1:8127/
 *   node app/scripts/ui-drive.mjs --url http://127.0.0.1:8099/ --out _tmp/ui-shots-prod --no-kernel
 *
 * 注意：内核模式会**真的弹一下窗口**（那是真窗口，不是无头）；它也会真的建档
 * （当前档案没有快照时才走六步）——跑在成品上等于新建一个档案，跑沙箱最安全。
 */

import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..', '..');

const argOf = (name, fallback) => {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 && process.argv[index + 1] !== undefined ? process.argv[index + 1] : fallback;
};
const hasFlag = (name) => process.argv.includes(`--${name}`);

const PAGE = argOf('url', 'http://127.0.0.1:8127/');
const OUT = resolve(ROOT, argOf('out', '_tmp/ui-shots'));
const PORT_HINT = Number(argOf('cdp-port', '0'));
const EDGE_OVERRIDE = argOf('edge', '');
const KERNEL_OVERRIDE = argOf('kernel', '');
const FORCE_HEADLESS = hasFlag('no-kernel');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const EDGE_CANDIDATES = [
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
];

/** 内核在哪：先用成品源码目录（改了立刻生效），再用装到本机的那份。 */
function findKernel() {
  const candidates = [];
  if (KERNEL_OVERRIDE !== '') candidates.push(KERNEL_OVERRIDE);
  const local = process.env.LOCALAPPDATA;
  if (typeof local === 'string' && local !== '') candidates.push(join(local, 'XinyunKernel'));
  candidates.push(join(ROOT, 'product', 'desktop', 'kernel'));
  for (const dir of candidates) {
    const exe = join(dir, 'electron.exe');
    const main = join(dir, 'main.cjs');
    if (existsSync(exe) && existsSync(main)) return { exe, main };
  }
  return null;
}

function findBrowser() {
  if (EDGE_OVERRIDE !== '' && existsSync(EDGE_OVERRIDE)) return EDGE_OVERRIDE;
  for (const candidate of EDGE_CANDIDATES) if (existsSync(candidate)) return candidate;
  throw new Error('没找到 Edge/Chrome：用 --edge 指定可执行文件');
}

let child = null;
let profileDir = null;
let cdpPort = 0;
let mode = 'kernel';
/** 失败时留着的那条连接（main 里赋值；失败报告靠它截图）。 */
let session = null;

/** 端口被占（上一轮残留的窗口）就换下一个：连上去的必须是**这一轮**开的那只。 */
async function freeCdpPort() {
  const start = PORT_HINT > 0 ? PORT_HINT : 9333;
  for (let port = start; port < start + 20; port += 1) {
    try {
      await fetch(`http://127.0.0.1:${String(port)}/json/version`, { signal: AbortSignal.timeout(300) });
      continue; // 有人应答 ⇒ 被占
    } catch { /* 没人应答 ⇒ 大概率空着 */ }
    return port;
  }
  throw new Error('找不到空闲的 CDP 端口');
}

function startKernel(kernel, url, port) {
  profileDir = mkdtempSync(join(tmpdir(), 'xinyun-ui-drive-'));
  const env = { ...process.env, XINYUN_DEBUG_PORT: String(port), XINYUN_USER_DATA: profileDir };
  /* 宿主是 Electron 起的 node（ELECTRON_RUN_AS_NODE=1）：不清掉这两个变量，内核会退化成纯 node 起不来 */
  delete env.ELECTRON_RUN_AS_NODE;
  delete env.ELECTRON_NO_ATTACH_CONSOLE;
  child = spawn(kernel.exe, [kernel.main, url], { env, stdio: 'ignore', windowsHide: false });
}

function startHeadless(url, port) {
  profileDir = mkdtempSync(join(tmpdir(), 'xinyun-ui-drive-'));
  child = spawn(findBrowser(), [
    '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
    `--remote-debugging-port=${String(port)}`,
    `--user-data-dir=${profileDir}`,
    '--window-size=1440,900',
    url,
  ], { stdio: 'ignore', windowsHide: true });
}

async function connect() {
  for (let i = 0; i < 80; i += 1) {
    try {
      const targets = await (await fetch(`http://127.0.0.1:${String(cdpPort)}/json/list`)).json();
      const target = targets.find((t) => t.type === 'page' && t.url.startsWith(PAGE.replace(/\/$/, '')));
      if (target) return target;
    } catch { /* 还没起来 */ }
    await sleep(500);
  }
  throw new Error('连不上窗口的调试口（CDP）：内核/浏览器可能没起来');
}

/** 收尾：窗口先停，profile 删不掉也不许把这一轮判红。 */
async function cleanup() {
  try { if (child) child.kill(); } catch { /* 已经没了 */ }
  await sleep(800);
  if (profileDir !== null) {
    for (let i = 0; i < 3; i += 1) {
      try { rmSync(profileDir, { recursive: true, force: true }); break; } catch { await sleep(400); }
    }
  }
}

async function main() {
  mkdirSync(OUT, { recursive: true });
  const kernel = FORCE_HEADLESS ? null : findKernel();
  mode = kernel === null ? 'headless' : 'kernel';
  cdpPort = await freeCdpPort();
  if (kernel === null) startHeadless(PAGE, cdpPort);
  else startKernel(kernel, PAGE, cdpPort);
  console.log(`[ui-drive] 模式=${mode} 端口=${String(cdpPort)} 地址=${PAGE}`);

  const target = await connect();
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });

  let nextId = 0;
  const pending = new Map();
  const logs = [];
  ws.onmessage = (event) => {
    const message = JSON.parse(event.data);
    if (message.id && pending.has(message.id)) { pending.get(message.id)(message); pending.delete(message.id); return; }
    if (message.method === 'Runtime.consoleAPICalled') logs.push(['console', message.params.type, (message.params.args || []).map((a) => a.value).join(' ')]);
    if (message.method === 'Runtime.exceptionThrown') logs.push(['exception', message.params.exceptionDetails.text]);
  };
  const send = (method, params) => new Promise((res) => {
    const id = ++nextId;
    pending.set(id, res);
    ws.send(JSON.stringify({ id, method, params }));
  });
  const evaluate = async (expression) => {
    const reply = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (reply.result && reply.result.exceptionDetails) throw new Error('页面里报错: ' + JSON.stringify(reply.result.exceptionDetails).slice(0, 400));
    return reply.result && reply.result.result ? reply.result.result.value : undefined;
  };
  await send('Runtime.enable');
  await send('Page.enable');
  session = { send, evaluate };
  /* 每次都从同一个干净地址开始（上一轮可能停在半路） */
  await send('Page.navigate', { url: PAGE });
  await sleep(2500);

  const shot = async (name) => {
    const reply = await send('Page.captureScreenshot', { format: 'png' });
    writeFileSync(join(OUT, `${name}.png`), Buffer.from(reply.result.data, 'base64'));
  };
  const waitFor = async (selector, timeout = 20000) => {
    const deadline = Date.now() + timeout;
    while (Date.now() < deadline) {
      if (await evaluate(`!!document.querySelector(${JSON.stringify(selector)})`)) return true;
      await sleep(250);
    }
    return false;
  };
  const click = async (selector) => {
    const ok = await evaluate(`(function(){var el=document.querySelector(${JSON.stringify(selector)}); if(!el) return false; el.click(); return true;})()`);
    if (!ok) throw new Error('点不到 ' + selector);
    await sleep(250);
  };
  const fill = async (selector, value, event = 'input') => {
    const ok = await evaluate(`(function(){var el=document.querySelector(${JSON.stringify(selector)}); if(!el) return false; el.value=${JSON.stringify(value)}; el.dispatchEvent(new Event('${event}',{bubbles:true})); return true;})()`);
    if (!ok) throw new Error('填不了 ' + selector);
    await sleep(120);
  };
  const report = { mode, url: PAGE, steps: [], logs };

  /* 已是聊天页（有快照）⇒ 直接验对话；否则走一遍首次流程 */
  /* 先过「声明」「模型」两屏（临时 profile 里没有同意记录）；**之后**才判要不要走六步：
   * 已建档（有断面）⇒ 点完模型屏直接进对话；没建档 ⇒ 才出现欢迎屏与六步。 */
  if (await waitFor('#legal-check', 8000)) {
    await shot('01-legal');
    await click('#legal-check');
    await click('#legal-next');
  }
  if (await waitFor('#use-dsh', 6000)) {
    await shot('02-model');
    await click('#use-dsh');
    await sleep(600);
  }
  const alreadyChat = await waitFor('.chat-shell', 25000);

  if (!alreadyChat) {
    if (await waitFor('#welcome-next', 6000)) {
      await shot('03-welcome');
      await click('#welcome-next');
    }
    if (!(await waitFor('[data-field="name"]', 10000))) throw new Error('没到建档第 1 步');
    await fill('[data-field="name"]', '验收');
    await click('[data-sex="女"]');
    await fill('[data-field="age"]', '20');
    await click('[data-step="2"]');
    await waitFor('[data-field="userName"]', 5000);
    await fill('[data-field="userName"]', '验收员');
    await click('[data-user-sex="男"]');
    await click('[data-step="3"]');
    await waitFor('[data-sync]', 5000);
    await click('[data-sync="off"]');
    await fill('#nature-select', '山地', 'change');
    await fill('#culture-select', '城市', 'change');
    await click('[data-step="4"]');
    await waitFor('[data-range]', 5000);
    await evaluate(`(function(){
      var nodes=[].slice.call(document.querySelectorAll('[data-range]'));
      nodes.forEach(function(el,i){ el.value = (i%2===0 ? 2 : -2); el.dispatchEvent(new Event('input',{bubbles:true})); });
      return nodes.length;
    })()`);
    await shot('04-step4');
    await click('[data-step="5"]');
    await waitFor('#prose', 5000);
    await fill('#prose', '验收用：她住山里。');
    await click('[data-step="6"]');
    await waitFor('.confirm-list', 5000);
    await shot('05-confirm');
    await click('#step-next');
    if (!(await waitFor('.chat-shell', 120000))) throw new Error('建档没走完（没进对话页）');
    report.steps.push(['建档完成', true]);
  }

  await shot('06-chat');
  const before = await evaluate('document.querySelectorAll(".msg").length');
  report.steps.push(['进入时消息条数', before]);
  await fill('#composer', '验收：你在吗？');
  await click('#send');
  {
    const deadline = Date.now() + 300000;
    while (Date.now() < deadline) {
      const count = await evaluate('document.querySelectorAll(".msg").length');
      const typing = await evaluate('!!document.querySelector(".typing")');
      if (count > before && !typing) break;
      await sleep(1500);
    }
  }
  const after = await evaluate('document.querySelectorAll(".msg").length');
  report.steps.push(['发送后消息条数', after]);
  report.steps.push(['她最后一句', await evaluate('(function(){var m=document.querySelectorAll(".msg");var last=m[m.length-1];if(!last) return "";var lines=(last.innerText||"").split("\\n");return lines.slice(1).join("\\n").slice(0,240);})()')]);
  await shot('07-reply');
  writeFileSync(join(OUT, 'report.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
  ws.close();
  if (after <= before) throw new Error('发送后没有新消息（对话没通）');
}

main()
  .then(async () => { await cleanup(); process.exit(0); })
  .catch(async (error) => {
    console.error('UI-DRIVE-FAIL', error.message);
    /* 失败也留一张图 + 一段可见文字：白屏还是停在某屏，一眼能看 */
    if (session !== null) {
      try {
        const reply = await session.send('Page.captureScreenshot', { format: 'png' });
        writeFileSync(join(OUT, '99-fail.png'), Buffer.from(reply.result.data, 'base64'));
        const text = await session.evaluate('(document.body.innerText||"").slice(0,400)');
        console.error('失败现场文字：' + JSON.stringify(text));
      } catch { /* 连不上就算了 */ }
    }
    await cleanup();
    process.exit(1);
  });

