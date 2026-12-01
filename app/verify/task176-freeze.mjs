// task-176 独立复核仪器 · 冻结集快照（R-015）
// 用法：node app/verify/task176-freeze.mjs [open|close]
// 只读；不写任何被检产物目录。口径＝sha256 hex（全量 + 前 16 位）、字节数、mtime(ISO)。
import { createHash } from 'node:crypto';
import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const TAG = process.argv[2] ?? 'open';
const ROOT = process.cwd();

// 20 件冻结集（task-176 描述 A∪B∪C∪D）
const SET = [
  ['A', 'app/src/core/compile/world.ts'],
  ['A', 'app/src/core/compile/index.ts'],
  ['A', 'app/src/core/compile/param-ranges.ts'],
  ['A', 'app/src/core/compile/scope.ts'],
  ['A', 'app/selfcheck/check-param-ranges.mjs'],
  ['A', 'phone/out/rolesim-v0-debug.apk'],
  ['A', 'app/src/core/compile/chain.ts'],
  ['A', 'app/data/parameters.json'],
  ['A', 'app/src/adapters/ui-api-mobile.ts'],
  ['A', 'app/src/cli/ui-shell.ts'],
  ['A', 'app/selfcheck/check-init-world.mjs'],
  ['B', 'app/data/stage97-q004.json'],
  ['B', 'app/selfcheck/check-compile-chain.mjs'],
  ['B', 'app/selfcheck/check-q004.mjs'],
  ['B', 'app/data/ui-shell-session.json'],
  ['B', 'app/data/ui-shell-view.html'],
  ['B', 'app/data/code-health.json'],
  ['C', 'app/data/values-g012-approved.json'],
  ['D', 'app/data/README.md'],
  ['D', 'app/data/poststage-d3-status.json'],
];

const sha = (p) => createHash('sha256').update(readFileSync(p)).digest('hex');
const parsed = [];
console.log(`[task-176·${TAG}] 冻结集快照 @ ${new Date().toISOString()} (sha256 全量) | 组 | 字节 | mtime`);
for (const [grp, rel] of SET) {
  const abs = join(ROOT, rel);
  try {
    const h = sha(abs);
    const st = statSync(abs);
    parsed.push(rel);
    console.log(`${TAG}\t${grp}\t${rel}\t${h}\t${st.size}\t${st.mtime.toISOString()}`);
  } catch {
    console.log(`${TAG}\t${grp}\t${rel}\tMISSING`);
  }
}
console.log(`[断言] 解析数=${parsed.length}/${SET.length}（DF-013：>0 且应等于 20）`);

// APK 载荷条目（整包不可复现 ⇒ 以解压后条目为准）
console.log('[APK 载荷条目]');
try {
  const buf = readFileSync(join(ROOT, 'phone/out/rolesim-v0-debug.apk'));
  let eocd = -1;
  for (let i = buf.length - 22; i >= 0 && i > buf.length - 66000; i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  const n = buf.readUInt16LE(eocd + 10);
  let off = buf.readUInt32LE(eocd + 16);
  for (let k = 0; k < n; k++) {
    const method = buf.readUInt16LE(off + 10);
    const csize = buf.readUInt32LE(off + 20);
    const usize = buf.readUInt32LE(off + 24);
    const nlen = buf.readUInt16LE(off + 28);
    const elen = buf.readUInt16LE(off + 30);
    const clen = buf.readUInt16LE(off + 32);
    const lho = buf.readUInt32LE(off + 42);
    const name = buf.slice(off + 46, off + 46 + nlen).toString('utf8');
    const lnlen = buf.readUInt16LE(lho + 26);
    const lelen = buf.readUInt16LE(lho + 28);
    const d0 = lho + 30 + lnlen + lelen;
    const comp = buf.slice(d0, d0 + csize);
    console.log(`APK\t${name}\t${createHash('sha256').update(comp).digest('hex').slice(0, 16)}\tm${method}\t${csize}/${usize}`);
    off += 46 + nlen + elen + clen;
  }
} catch (e) {
  console.log('APK 解析失败: ' + e.message);
}
