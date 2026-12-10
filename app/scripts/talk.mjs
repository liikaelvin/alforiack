#!/usr/bin/env node
/**
 * 终端里跟她说话（不需要浏览器）—— v3：建档四步 ＋ 按字段判成败
 *
 * 起服务（另一个终端）：
 *   cd product && PRODUCT_PORT=8124 PRODUCT_TOKEN=product-local-token node app/dist/cli/serve.js
 *
 * 用法：
 *   node app/scripts/talk.mjs --create        # 样例人格＋样例世界建档（四步），再说话
 *   node app/scripts/talk.mjs                 # 已建档，直接说话
 *   node app/scripts/talk.mjs --port 8124 --token xxx
 *   node app/scripts/talk.mjs --create --blocks app/data/archive.sample.json
 *
 * 纪律：
 * - **不只看 HTTP 200**：`/init/confirm` 会 200 但字段里写 `completed:false`；本脚本按字段判成败。
 * - 不造断面、不编回复；缺什么就把后端原话打出来。
 */
import { createInterface } from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { SAMPLE_AXES, SAMPLE_IDENTITY, SAMPLE_WORLD } from './sample-character.mjs';

const argOf = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 && process.argv[i + 1] !== undefined ? process.argv[i + 1] : fallback;
};
const has = (name) => process.argv.includes(`--${name}`);

const PORT = argOf('port', process.env.PRODUCT_PORT ?? '8124');
const TOKEN = argOf('token', process.env.PRODUCT_TOKEN ?? 'product-local-token');
const BASE = argOf('api', `http://127.0.0.1:${PORT}`);
const BLOCKS_FILE = argOf('blocks', 'app/data/archive.sample.json');
const AUTH = { Authorization: `Bearer ${TOKEN}`, 'content-type': 'application/json' };

async function call(pathName, init) {
  const res = await fetch(`${BASE}${pathName}`, { ...init, headers: { ...AUTH, ...(init?.headers ?? {}) } });
  const text = await res.text();
  let body;
  try { body = JSON.parse(text); } catch { body = text; }
  return { status: res.status, body };
}
const brief = (body, n = 360) => (typeof body === 'string' ? body : JSON.stringify(body)).slice(0, n);

async function health() {
  const r = await call('/health');
  if (r.status !== 200) { console.error(`后端不可用：${BASE}/health ⇒ ${r.status} ${brief(r.body)}`); process.exit(2); }
  console.log(`后端 OK：${BASE}`);
}

async function createArchive() {
  const sample = JSON.parse(await readFile(path.resolve(BLOCKS_FILE), 'utf8'));
  const blocks = sample.blocks ?? sample;
  const prose = typeof sample.prose === 'string' ? sample.prose : '（样例档案，无散文）';
  console.log(`建档：档案 ${BLOCKS_FILE}（${Object.keys(blocks).length} 区块）｜世界 ${SAMPLE_WORLD.nature}×${SAMPLE_WORLD.civ}`);

  const a = await call('/init/archive', { method: 'POST', body: JSON.stringify({ blocks, world: SAMPLE_WORLD }) });
  console.log(`  ① /init/archive ⇒ ${a.status}${a.status >= 400 ? ` ${brief(a.body)}` : ''}`);
  if (a.status >= 400) return false;
  const worldCheck = a.body?.result?.world;
  if (worldCheck && worldCheck.ok === false) { console.log(`  世界两维没过：${brief(worldCheck)}`); return false; }

  const p = await call('/init/profile', { method: 'POST', body: JSON.stringify({ ...SAMPLE_IDENTITY, blocks, axes: SAMPLE_AXES }) });
  console.log(`  ② /init/profile ⇒ ${p.status}${p.status >= 400 ? ` ${brief(p.body)}` : ''}`);
  if (p.status >= 400) return false;

  const c = await call('/init/compile', { method: 'POST', body: JSON.stringify({ blocks }) });
  console.log(`  ③ /init/compile ⇒ ${c.status}${c.status >= 400 ? ` ${brief(c.body)}` : ''}`);

  const cf = await call('/init/confirm', { method: 'POST', body: JSON.stringify({ blocks, archive: blocks, prose, world: SAMPLE_WORLD }) });
  console.log(`  ④ /init/confirm ⇒ ${cf.status}`);
  if (cf.status >= 400) { console.log(`     ${brief(cf.body)}`); return false; }
  const snap = cf.body?.result?.initSnapshot;
  if (snap && snap.completed === false) { console.log(`     ⚠ 200 但断面没成型：${brief(snap, 300)}`); return false; }

  const st = await call('/init/state');
  const confirmed = st.body?.result?.confirmed;
  const paramsPresent = st.body?.result?.initParams?.present;
  console.log(`  /init/state ⇒ confirmed=${confirmed} ／ initParams.present=${paramsPresent}`);
  return Boolean(confirmed) && paramsPresent !== false;
}

async function turn(text) {
  const r = await call('/turn', {
    method: 'POST',
    body: JSON.stringify({ sentence: text, deadlineEpochSeconds: Math.floor(Date.now() / 1000) + 120 }),
  });
  if (r.status !== 200) { console.log(`[${r.status}] ${brief(r.body)}`); return null; }
  const body = r.body ?? {};
  const inner = body.result ?? body;
  if (inner?.code === 'not-initialized') {
    console.log(`（还没建档）${inner.reason ?? ''}`);
    console.log('  ⇒ 加 --create 用样例档案建一次档。');
    return null;
  }
  for (const value of [inner?.reply, inner?.text, inner?.say, body.reply, body.text]) {
    if (typeof value === 'string' && value.trim() !== '') return value.trim();
  }
  console.log(`（这一轮没有话：${brief(body)}）`);
  return null;
}

await health();
if (has('create')) {
  const ok = await createArchive();
  if (!ok) { console.error('建档没走完，退出（不伪造断面）。'); process.exit(3); }
  console.log('建档通过。');
}

const rl = createInterface({ input, output });
console.log('开始说话（空行退出）：');
for (;;) {
  let line;
  try { line = await rl.question('你 › '); } catch { break; }
  if (line === undefined || line.trim() === '') break;
  const reply = await turn(line.trim());
  if (reply !== null) console.log(`她 ‹ ${reply}`);
}
rl.close();
console.log('（结束）');
