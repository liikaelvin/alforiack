// task-171 独立复核仪器：冻结指纹复算（R-015）
// 用法: node app/verify/task171-fp.mjs
// 只读；不写任何被检产物目录。
import { createHash } from 'node:crypto';
import { readFileSync, statSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

const ROOT = process.cwd();
const NODE = process.execPath;

const FILES = [
  ['world.ts(core/compile)', 'app/src/core/compile/world.ts'],
  ['world.ts(core/world)', 'app/src/core/world/world.ts'],
  ['world.ts(cli)', 'app/src/cli/world.ts'],
  ['world.ts(types)', 'app/src/types/world.ts'],
  ['compile/index.ts', 'app/src/core/compile/index.ts'],
  ['param-ranges.ts', 'app/src/core/compile/param-ranges.ts'],
  ['scope.ts', 'app/src/core/compile/scope.ts'],
  ['chain.ts', 'app/src/core/compile/chain.ts'],
  ['ui-api-mobile.ts', 'app/src/adapters/ui-api-mobile.ts'],
  ['ui-shell.ts', 'app/src/cli/ui-shell.ts'],
  ['parameters.json', 'app/data/parameters.json'],
  ['check-init-world.mjs', 'app/selfcheck/check-init-world.mjs'],
  ['check-param-ranges.mjs', 'app/verify/check-param-ranges.mjs'],
  ['check-stage101.mjs', 'app/verify/check-stage101.mjs'],
  ['phone/out/rolesim-v0-debug.apk', 'phone/out/rolesim-v0-debug.apk'],
];

function sha256(p) {
  return createHash('sha256').update(readFileSync(p)).digest('hex');
}

const parsed = [];
console.log('== 冻结指纹复算（口径：sha256 hex 前 16 位；R-015）==');
for (const [label, rel] of FILES) {
  const abs = join(ROOT, rel);
  try {
    const st = statSync(abs);
    const h = sha256(abs);
    parsed.push(label);
    console.log(
      [
        label.padEnd(30),
        h.slice(0, 16),
        String(st.size).padStart(9),
        'B',
        st.mtime.toISOString(),
        rel,
      ].join(' '),
    );
  } catch (e) {
    console.log([label.padEnd(30), 'MISSING', rel].join(' '));
  }
}
console.log(`[断言] 解析数=${parsed.length}（DF-013：>0）`);

// APK 载荷条目指纹（整包不可复现 ⇒ 以解压后载荷条目为准）
const apk = join(ROOT, 'phone/out/rolesim-v0-debug.apk');
console.log('== APK 载荷条目 ==');
try {
  // 纯 JS 解析 zip 中央目录（不经外部程序）
  const buf = readFileSync(apk);
  let eocd = -1;
  for (let i = buf.length - 22; i >= 0 && i > buf.length - 66000; i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('no EOCD');
  const n = buf.readUInt16LE(eocd + 10);
  let off = buf.readUInt32LE(eocd + 16);
  const entries = [];
  for (let k = 0; k < n; k++) {
    if (buf.readUInt32LE(off) !== 0x02014b50) throw new Error('bad CDH@' + off);
    const method = buf.readUInt16LE(off + 10);
    const csize = buf.readUInt32LE(off + 20);
    const usize = buf.readUInt32LE(off + 24);
    const nlen = buf.readUInt16LE(off + 28);
    const elen = buf.readUInt16LE(off + 30);
    const clen = buf.readUInt16LE(off + 32);
    const lho = buf.readUInt32LE(off + 42);
    const name = buf.slice(off + 46, off + 46 + nlen).toString('utf8');
    // 取本地头之后的压缩数据原始字节
    const lnlen = buf.readUInt16LE(lho + 26);
    const lelen = buf.readUInt16LE(lho + 28);
    const dataStart = lho + 30 + lnlen + lelen;
    const comp = buf.slice(dataStart, dataStart + csize);
    entries.push({ name, method, csize, usize, sha: createHash('sha256').update(comp).digest('hex').slice(0, 16) });
    off += 46 + nlen + elen + clen;
  }
  for (const e of entries) {
    console.log([e.name.padEnd(56), e.sha, 'm' + e.method, e.csize + '/' + e.usize].join(' '));
  }
  console.log(`[载荷条目数]=${entries.length}；[整包 sha256 前16]=${sha256(apk).slice(0, 16)}`);
} catch (e) {
  console.log('APK 解析失败: ' + e.message);
}
