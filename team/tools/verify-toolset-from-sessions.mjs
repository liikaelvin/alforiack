#!/usr/bin/env node
// verifier 独立重取：从会话原始日志（zstd-compressed jsonl）里取真用过的工具名。
// 只读，不写任何文件。用法： node verify-toolset-from-sessions.mjs <session.v4.jsonl.zstd> ...
import fs from 'node:fs';
import { zstdDecompressSync } from 'node:zlib';

const files = process.argv.slice(2);
for (const f of files) {
  const buf = zstdDecompressSync(fs.readFileSync(f));
  const text = buf.toString('utf8');
  const lines = text.split('\n').filter((l) => l.trim().length > 0);
  const names = new Map();
  let bad = 0;
  for (const l of lines) {
    let j;
    try { j = JSON.parse(l); } catch { bad++; continue; }
    const s = JSON.stringify(j);
    // 用「toolName」/「tool」/「name」三处字段名兜底扫描
    for (const m of s.matchAll(/"toolName"\s*:\s*"([^"]+)"/g)) names.set(m[1], (names.get(m[1]) ?? 0) + 1);
  }
  console.log('=== ' + f);
  console.log('  bytes=' + buf.length + ' lines=' + lines.length + ' badjson=' + bad + ' distinctToolNames=' + names.size);
  console.log('  NAMES=' + [...names.entries()].sort((a, b) => b[1] - a[1]).map(([n, c]) => n + ':' + c).join(','));
}
