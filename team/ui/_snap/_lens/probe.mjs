// CDP driver: load a local html, set lens position, capture 4x crop of first .pill.
// usage: node probe.mjs <fileUrl> <lx> <ly> <outPng> [--hoverclass]
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const [fileUrl, lx, ly, outPng] = process.argv.slice(2);
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const PORT = 9333 + Math.floor(Math.random() * 200);
const udd = join(tmpdir(), 'lensprobe-' + Date.now());
mkdirSync(udd, { recursive: true });

const edge = spawn(EDGE, [
  '--headless=new',
  '--remote-debugging-port=' + PORT,
  '--user-data-dir=' + udd,
  '--no-first-run', '--no-default-browser-check',
  '--disable-extensions', '--hide-scrollbars',
  '--allow-file-access-from-files',
  '--enable-gpu-rasterization',
  '--ignore-gpu-blocklist',
  '--force-color-profile=srgb',
  'about:blank'
], { stdio: 'ignore' });

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

async function versions() {
  for (let i = 0; i < 120; i++) {
    try {
      const r = await fetch('http://127.0.0.1:' + PORT + '/json/version');
      if (r.ok) return await r.json();
    } catch {}
    await sleep(100);
  }
  throw new Error('edge devtools not reachable');
}

const v = await versions();
const ws = new WebSocket(v.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });

let id = 0;
const pending = new Map();
const events = [];
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) {
    const { res, rej } = pending.get(m.id);
    pending.delete(m.id);
    if (m.error) rej(new Error(JSON.stringify(m.error))); else res(m.result);
  } else if (m.method) events.push(m);
};
function send(method, params = {}, sessionId) {
  const mid = ++id;
  const payload = { id: mid, method, params };
  if (sessionId) payload.sessionId = sessionId;
  ws.send(JSON.stringify(payload));
  return new Promise((res, rej) => pending.set(mid, { res, rej }));
}

// attach to a page target
const { targetInfos } = await send('Target.getTargets');
let page = targetInfos.find(t => t.type === 'page');
if (!page) {
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  page = { targetId };
}
const { sessionId } = await send('Target.attachToTarget', { targetId: page.targetId, flatten: true });

await send('Page.enable', {}, sessionId);
await send('Runtime.enable', {}, sessionId);
await send('Emulation.setDeviceMetricsOverride',
  { width: 700, height: 1000, deviceScaleFactor: 4, mobile: false }, sessionId);
await send('Page.navigate', { url: fileUrl }, sessionId);
await sleep(1200);

const ev = async (expr) => {
  const r = await send('Runtime.evaluate',
    { expression: expr, returnByValue: true, awaitPromise: true }, sessionId);
  if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails));
  return r.result.value;
};

// freeze background drift + settle, then pin lens position and hover state
const info = await ev(`(() => {
  const s = document.createElement('style');
  s.textContent = '*,*::before,*::after{animation:none!important;transition:none!important}';
  document.head.appendChild(s);
  const pills = document.querySelectorAll('.pill');
  const p = pills[0];
  p.classList.add('fx-hover');
  p.style.setProperty('--lx', '${lx}');
  p.style.setProperty('--ly', '${ly}');
  void p.offsetWidth;
  const pr = p.getBoundingClientRect();
  const cs = getComputedStyle(p, '::before');
  return {
    pill: { x: pr.x, y: pr.y, w: pr.width, h: pr.height },
    before: { w: cs.width, h: cs.height, opacity: cs.opacity, bf: cs.backdropFilter || cs.webkitBackdropFilter, mask: cs.maskImage },
    pillCount: pills.length
  };
})()`);

await sleep(400);

// crop: pill plus 40px margin, so ghosting around the text is visible too
const pad = 40;
const clip = {
  x: Math.max(0, info.pill.x - pad),
  y: Math.max(0, info.pill.y - pad),
  width: info.pill.w + pad * 2,
  height: info.pill.h + pad * 2,
  scale: 1
};
const shot = await send('Page.captureScreenshot',
  { format: 'png', clip, captureBeyondViewport: true }, sessionId);
writeFileSync(outPng, Buffer.from(shot.data, 'base64'));

// full-page reference shot at top area
const full = await send('Page.captureScreenshot', { format: 'png' }, sessionId);
writeFileSync(outPng.replace(/\.png$/, '-full.png'), Buffer.from(full.data, 'base64'));

writeFileSync(outPng.replace(/\.png$/, '.json'), JSON.stringify({ info, clip }, null, 2));
console.log(JSON.stringify({ outPng, clip, info }));

ws.close();
edge.kill();
await sleep(300);
try { rmSync(udd, { recursive: true, force: true }); } catch {}
