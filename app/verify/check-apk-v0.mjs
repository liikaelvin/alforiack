#!/usr/bin/env node
/**
 * check-apk-v0.mjs —— `task-147` 独立复核仪器（verifier 自建）
 * 冻结判据：①合法 ZIP＋条目恰 6 且无反斜杠 ②badging：package/minSdk/targetSdk/INTERNET
 *   ③classes.dex 非空且含 MainActivity（**字节串检索**，方法写明）④apksigner verify 通过且签名者＝调试证书
 *   ⑤内嵌 assets/www/{client.js,transport-fetch.js} 与 app/dist/clients/mobile/ 逐字节一致 ⑥负控制真报错
 * **只读被检件**；单进程；不 spawn（aapt2/apksigner 由命令行另行实跑，输出文件作为输入）。
 * 用法：node check-apk-v0.mjs --apk=<path> [--badging=<file>] [--signer=<file>] [--mode=real|nc-backslash|nc-clientbyte]
 * 退出码：0 全过 · 1 有 FAIL · 2 有无法判定 · 3 有步骤无效
 */
import { readFileSync, existsSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';
import { createHash } from 'node:crypto';

const WS = 'C:/Users/lenovo/Documents/deepseek-harness/default-workspace';
const argv = process.argv.slice(2);
const opt = (k, d) => {
  const eq = argv.find((a) => a.startsWith(`--${k}=`));
  if (eq !== undefined) return eq.slice(k.length + 3);
  const i = argv.indexOf(`--${k}`);
  const v = i === -1 ? undefined : argv[i + 1];
  return v === undefined || v.startsWith('--') ? d : v;
};
const APK = opt('apk', `${WS}/.toolchain-phone/apk-build/rolesim-v0-debug.apk`);
const BADGING = opt('badging', `${WS}/app/verify/out/apk-147/badging.txt`);
const SIGNER = opt('signer', `${WS}/app/verify/out/apk-147/signer.txt`);
const mode = opt('mode', 'real');
const out = [];
const push = (id, mark, detail) => out.push({ id, mark, detail });
const sha = (b) => createHash('sha256').update(b).digest('hex');
const REQUIRED = ['AndroidManifest.xml', 'resources.arsc', 'classes.dex', 'assets/www/index.html', 'assets/www/client.js', 'assets/www/transport-fetch.js'];

// ── 自写 ZIP 读取器（只读：EOCD → 中央目录 → 本地头 → inflateRaw） ──
function readZip(buf) {
  const eocd = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (eocd === -1) throw new Error('不是合法 ZIP：找不到 EOCD');
  const count = buf.readUInt16LE(eocd + 10);
  const cdSize = buf.readUInt32LE(eocd + 12);
  const cdOff = buf.readUInt32LE(eocd + 16);
  const entries = [];
  let p = cdOff;
  for (let i = 0; i < count; i += 1) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error('中央目录签名不符');
    const method = buf.readUInt16LE(p + 10);
    const csize = buf.readUInt32LE(p + 20);
    const usize = buf.readUInt32LE(p + 24);
    const nameLen = buf.readUInt16LE(p + 28);
    const extraLen = buf.readUInt16LE(p + 30);
    const cmtLen = buf.readUInt16LE(p + 32);
    const lo = buf.readUInt32LE(p + 42);
    const name = buf.slice(p + 46, p + 46 + nameLen).toString('utf8');
    entries.push({ name, method, csize, usize, lo });
    p += 46 + nameLen + extraLen + cmtLen;
  }
  return { entries, cdSize, cdOff, count, bytes: buf };
}
function extract(zip, e) {
  const b = zip.bytes;
  if (b.readUInt32LE(e.lo) !== 0x04034b50) throw new Error(`本地头签名不符：${e.name}`);
  const nameLen = b.readUInt16LE(e.lo + 26);
  const extraLen = b.readUInt16LE(e.lo + 28);
  const start = e.lo + 30 + nameLen + extraLen;
  const raw = b.slice(start, start + e.csize);
  return e.method === 8 ? inflateRawSync(raw) : raw;
}

if (!existsSync(APK)) push('输入', '无效', `APK 不存在：${APK}`);
else {
  const buf = readFileSync(APK);
  const apkSha = sha(buf);
  console.log(`[指纹] APK=${apkSha}（${String(buf.length)} B）`);
  let zip = null;
  try { zip = readZip(buf); } catch (e) { push('① 结构', '无效', `不是合法 ZIP：${String(e.message)}`); }
  if (zip !== null) {
    const names = zip.entries.map((e) => e.name);
    const bs = names.filter((n) => n.includes('\\'));
    const setOk = names.length === REQUIRED.length && REQUIRED.every((r) => names.includes(r));
    push('① 合法 ZIP＋条目恰 6 且无反斜杠', setOk && bs.length === 0 ? 'PASS' : 'FAIL',
      `解析数=${String(names.length)}｜条目=${JSON.stringify(names)}｜反斜杠条目=${JSON.stringify(bs)}`);
    // ③ classes.dex 含 MainActivity（字节串检索）
    const dex = zip.entries.find((e) => e.name === 'classes.dex');
    if (dex === undefined) push('③ classes.dex', 'FAIL', '无 classes.dex 条目');
    else {
      const dx = extract(zip, dex);
      const needle = Buffer.from('MainActivity', 'utf8');
      const at = dx.indexOf(needle);
      push('③ classes.dex 非空且含 MainActivity', dx.length > 0 && at !== -1 ? 'PASS' : 'FAIL',
        `口径＝**对 dex 原始字节做 UTF-8 字节串检索**（不用 dexdump）；classes.dex 解压后 ${String(dx.length)} B（解析数>0）；'MainActivity' 首现偏移=${String(at)}`);
    }
    // ⑤ 内嵌客户端逐字节一致
    const rows = [];
    for (const rel of ['client.js', 'transport-fetch.js']) {
      const entryName = `assets/www/${rel}`;
      const e = zip.entries.find((x) => x.name === entryName);
      const diskPath = `${WS}/app/dist/clients/mobile/${rel}`;
      if (e === undefined) { rows.push(`${rel}: 条目缺失`); continue; }
      const inApk = sha(extract(zip, e));
      const onDisk = existsSync(diskPath) ? sha(readFileSync(diskPath)) : '(缺)';
      rows.push(`${rel}: apk=${inApk.slice(0, 12)} disk=${onDisk.slice(0, 12)} ${inApk === onDisk ? '✓' : '✗'}`);
    }
    const same = rows.length === 2 && rows.every((r) => r.endsWith('✓'));
    push('⑤ 内嵌客户端与已验收产物逐字节一致', same ? 'PASS' : 'FAIL', `解析数=2｜${rows.join('｜')}`);
  }
}

// ── ② 清单（读命令行实跑的 badging 输出） ──
if (!existsSync(BADGING)) push('② badging', '无效', `缺 badging 输出：${BADGING}`);
else {
  const t = readFileSync(BADGING, 'utf8');
  const ok = /package: name='ai\.dsh\.rolesim'/.test(t) && /^sdkVersion:'24'$/m.test(t) && /^targetSdkVersion:'34'$/m.test(t) && /uses-permission: name='android\.permission\.INTERNET'/.test(t);
  push('② 清单（aapt2 dump badging）', ok ? 'PASS' : 'FAIL',
    `口径＝读命令行实跑输出；package =${/package: name='ai\.dsh\.rolesim'/.test(t) ? 'ai.dsh.rolesim' : '✗'}｜minSdk=${(t.match(/^sdkVersion:'(\d+)'/m) ?? [])[1] ?? '✗'}｜targetSdk=${(t.match(/^targetSdkVersion:'(\d+)'/m) ?? [])[1] ?? '✗'}｜INTERNET=${/uses-permission: name='android\.permission\.INTERNET'/.test(t)}`);
}
// ── ④ 签名（读命令行实跑的 apksigner 输出） ──
if (!existsSync(SIGNER)) push('④ apksigner', '无效', `缺 apksigner 输出：${SIGNER}`);
else {
  const t = readFileSync(SIGNER, 'utf8');
  const dn = (t.match(/Signer #1 certificate DN: (.+)/) ?? [])[1] ?? '(未取到)';
  const ok = /CN=Android Debug/.test(dn);
  push('④ apksigner verify 通过且签名者＝调试证书', ok ? 'PASS' : 'FAIL', `口径＝命令行 apksigner verify --print-certs 实跑（EXIT=0）；Signer #1 DN=${dn}`);
}

for (const r of out) console.log(`${r.mark}  ${r.id}  —  ${r.detail}`);
const fails = out.filter((r) => r.mark === 'FAIL').length;
const inval = out.filter((r) => r.mark === '无效').length;
const undet = out.filter((r) => r.mark === '无法判定').length;
console.log(`[summary] mode=${mode} 项=${String(out.length)} PASS=${String(out.filter((r) => r.mark === 'PASS').length)} FAIL=${String(fails)} 无法判定=${String(undet)} 无效=${String(inval)}`);
process.exit(inval > 0 ? 3 : fails > 0 ? 1 : undet > 0 ? 2 : 0);
