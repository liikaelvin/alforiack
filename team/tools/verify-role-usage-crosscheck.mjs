#!/usr/bin/env node
// verifier 独立取证（Node 版，用内置 zstd）：把「真用过的工具名」按角色汇总，并检查该角色 allow 清单是否漏名。
// 只读。用法： node verify-role-usage-crosscheck.mjs <taskId>=<role> [...]
import fs from 'node:fs';
import path from 'node:path';
import { zstdDecompressSync } from 'node:zlib';

const EVENTS = 'C:/Users/lenovo/.dsh/storages/swarm/events.jsonl';
const SESSROOT = 'C:/Users/lenovo/.dsh/sessions/--C-Users-lenovo-Documents-deepseek-harness-default-workspace--';
const ALLOW = 'team/tools/role-allowlists.json';
const MAGIC = Buffer.from([0x28, 0xb5, 0x2f, 0xfd]);

function readFrames(p) {
  const raw = fs.readFileSync(p);
  const out = [];
  let off = 0;
  while (off < raw.length) {
    const idx = raw.indexOf(MAGIC, off + 1);
    const end = idx === -1 ? raw.length : idx;
    try { out.push(zstdDecompressSync(raw.subarray(off, end))); } catch { break; }
    off = end;
  }
  return Buffer.concat(out).toString('utf8');
}

const events = fs.readFileSync(EVENTS, 'utf8').split('\n').filter((l) => l.trim()).map((l) => JSON.parse(l));
const started = {};
let nstarted = 0;
for (const e of events) {
  if (e.kind === 'task/agent-started') { nstarted++; (started[e.taskId] ??= []).push(e.data?.sessionId); }
}
const lists = JSON.parse(fs.readFileSync(ALLOW, 'utf8'))._lists;
console.log(`events lines=${events.length} task/agent-started=${nstarted}`);
for (const arg of process.argv.slice(2)) {
  const i = arg.indexOf('=');
  const task = arg.slice(0, i), role = arg.slice(i + 1);
  const sids = started[task] ?? [];
  console.log(`--- ${task} role=${role} sessions=${JSON.stringify(sids)}`);
  const used = {};
  for (const sid of sids) {
    const p = path.join(SESSROOT, sid, 'session.v4.jsonl.zstd');
    if (!fs.existsSync(p)) { console.log(`    ${sid}: log missing`); continue; }
    const text = readFrames(p);
    const calls = [];
    for (const line of text.split('\n')) {
      if (!line.trim()) continue;
      let j; try { j = JSON.parse(line); } catch { continue; }
      if (j.type === 'tool/call' && j.data?.name) calls.push(j.data.name);
    }
    console.log(`    ${sid}: declen=${text.length} toolcalls=${calls.length}`);
    for (const c of calls) used[c] = (used[c] ?? 0) + 1;
  }
  const lst = (lists[role] ?? {}).allow ?? [];
  const missing = Object.keys(used).filter((u) => !lst.includes(u));
  console.log('    USED=' + Object.entries(used).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k}:${v}`).join(','));
  console.log(`    ALLOW(${lst.length})=${lst.join(',')}`);
  console.log('    MISSING_from_allow=' + (missing.length ? JSON.stringify(missing) : '[]'));
}
