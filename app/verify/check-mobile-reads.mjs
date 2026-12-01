#!/usr/bin/env node
/**
 * check-mobile-reads.mjs —— `task-152` 独立复核仪器（verifier 自建；**不引** 被检检查器的实现）
 * 冻结判据：①客户端写方法仍恰 5（与 WRITE_ACTIONS 一致）、新增两条都是 GET、不得新增写方法
 *   ②MOBILE_CLIENT_READS＝11 且含两条新读 ③APK 载荷条目＝11、无反斜杠、内嵌 client.js/transport-fetch.js 与 app/dist 逐字节一致
 *   ④既有两条检查（check-mobile-client 5/5、check-apk-build 7/7）＋各自负控制 2/2（由命令行实跑，本仪器读其输出）
 *   ⑤同步步 fail-closed 四要素（解析 phone/build-apk.ps1 原文）⑥三态＋解析数>0（DF-013）＋推读/实跑分开（DF-010）
 * 只读被检件；单进程；不 spawn。
 * 用法：node check-mobile-reads.mjs [--apk=..] [--mc-out=..] [--ab-out=..]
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
const P_APK = opt('apk', `${WS}/phone/out/rolesim-v0-debug.apk`);
const P_BUILD = opt('build', `${WS}/phone/build-apk.ps1`);
const MC_OUT = opt('mc-out', `${WS}/app/verify/out/mobile-reads-152/mc.txt`);
const AB_OUT = opt('ab-out', `${WS}/app/verify/out/mobile-reads-152/ab.txt`);
const out = [];
const push = (id, mark, detail) => out.push({ id, mark, detail });
const sha = (b) => createHash('sha256').update(b).digest('hex');
const EXPECT_W = ['POST /init/archive', 'POST /init/compile', 'POST /init/confirm', 'POST /init/restart', 'POST /turn'];
const EXPECT_NEW_READS = ['GET /self/diary', 'GET /init/irreversible-notice'];

const cl = await import(`file:///${WS}/app/dist/clients/mobile/client.js`);
const ui = await import(`file:///${WS}/app/dist/adapters/ui-api.js`);

// ── ① 写集合 ＋ 新增两条是 GET ──
const cw = [...(cl.MOBILE_CLIENT_WRITES ?? [])];
const sw = [...ui.WRITE_ACTIONS];
const src = readFileSync(`${WS}/app/src/clients/mobile/client.ts`, 'utf8');
const methodDefs = [...src.matchAll(/^\s+(diary|irreversibleNotice): \(\) => call\('(GET|POST)', '([^']+)'\)/gm)].map((m) => ({ name: m[1], verb: m[2], path: m[3] }));
const newOk = methodDefs.length === 2 && methodDefs.every((m) => m.verb === 'GET') && methodDefs.some((m) => m.path === '/self/diary') && methodDefs.some((m) => m.path === '/init/irreversible-notice');
push('① 写集合仍恰 5（客户端＝服务端）＋新增两条皆 GET', cw.length === 5 && EXPECT_W.every((w) => cw.includes(w)) && sw.length === 5 && newOk ? 'PASS' : 'FAIL',
  `客户端 MOBILE_CLIENT_WRITES（解析数=${String(cw.length)}）=[${cw.join(', ')}]｜服务端 WRITE_ACTIONS（解析数=${String(sw.length)}）=[${sw.join(', ')}]｜新方法定义（解析数=${String(methodDefs.length)}）=${JSON.stringify(methodDefs)}`);

// ── ② 读清单＝11 且含两条新读 ──
const cr = [...(cl.MOBILE_CLIENT_READS ?? [])];
const readsOk = cr.length === 11 && EXPECT_NEW_READS.every((r) => cr.includes(r));
push('② MOBILE_CLIENT_READS＝11 且含两条新读', readsOk ? 'PASS' : 'FAIL',
  `客户端读清单（解析数=${String(cr.length)}，期望 11）=[${cr.join(', ')}]｜含两条新读=${String(EXPECT_NEW_READS.every((r) => cr.includes(r)))}（口径：**读清单是客户端声明，不是服务端清单**）`);

// ── ③ APK 载荷（自写 ZIP 读取器） ──
function readZip(buf) {
  const eocd = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (eocd === -1) throw new Error('非 ZIP');
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  const es = [];
  for (let i = 0; i < count; i += 1) {
    const method = buf.readUInt16LE(p + 10); const csize = buf.readUInt32LE(p + 20);
    const nl = buf.readUInt16LE(p + 28); const lo = buf.readUInt32LE(p + 42);
    es.push({ name: buf.slice(p + 46, p + 46 + nl).toString('utf8'), method, csize, lo });
    p += 46 + nl + buf.readUInt16LE(p + 30) + buf.readUInt16LE(p + 32);
  }
  return es;
}
function extract(buf, e) {
  const nl = buf.readUInt16LE(e.lo + 26); const xl = buf.readUInt16LE(e.lo + 28);
  const s = e.lo + 30 + nl + xl; const raw = buf.slice(s, s + e.csize);
  return e.method === 8 ? inflateRawSync(raw) : raw;
}
if (!existsSync(P_APK)) push('③ APK', '无效', `缺 APK：${P_APK}`);
else {
  const buf = readFileSync(P_APK);
  console.log(`[指纹] APK（整包，含签名时间戳 ⇒ 不可复现口径）=${sha(buf).slice(0, 20)}…（${String(buf.length)} B）`);
  const es = readZip(buf);
  const payload = es.filter((e) => !e.name.startsWith('META-INF/'));
  const bs = es.filter((e) => e.name.includes('\\'));
  const rows = [];
  for (const rel of ['client.js', 'transport-fetch.js']) {
    const e = es.find((x) => x.name === `assets/www/${rel}`);
    const disk = `${WS}/app/dist/clients/mobile/${rel}`;
    const a = e === undefined ? '(缺)' : sha(extract(buf, e));
    const d = existsSync(disk) ? sha(readFileSync(disk)) : '(缺)';
    rows.push(`${rel}: apk=${a.slice(0, 12)} disk=${d.slice(0, 12)} ${a === d ? '✓' : '✗'}`);
  }
  push('③ APK 载荷＝11／无反斜杠／内嵌与 dist 逐字节一致', payload.length === 11 && bs.length === 0 && rows.every((r) => r.endsWith('✓')) ? 'PASS' : 'FAIL',
    `总条目=${String(es.length)}／**载荷**（排除 META-INF/* 签名信封，task-150 已裁口径）解析数=${String(payload.length)}（期望 11）｜反斜杠条目=${String(bs.length)}｜比对应以**解压后载荷条目**为准（整包指纹因签名含时间戳不可复现）：${rows.join('｜')}`);
}

// ── ④ 既有两条检查：读命令行实跑输出 ──
for (const [label, f, exp] of [['check-mobile-client', MC_OUT, '5/5'], ['check-apk-build', AB_OUT, '7/7']]) {
  if (!existsSync(f)) push(`④ ${label}`, '无效', `缺实跑输出：${f}`);
  else {
    const t = readFileSync(f, 'utf8');
    const summary = (t.match(/\[[^\]]*\][^\n]*通过[^\n]*/g) ?? []).slice(-1)[0] ?? '(未取到汇总行)';
    const ncLine = (t.match(/负控制[^\n]*/g) ?? []).slice(-1)[0] ?? '(未取到负控制行)';
    const ok = summary.includes(exp) && /有效/.test(ncLine) && !/未报出|无效/.test(ncLine);
    push(`④ ${label}（${exp}）＋负控制真报错`, ok ? 'PASS' : 'FAIL', `口径＝命令行实跑输出；汇总行=${summary.slice(0, 90)}｜负控制行=${ncLine.slice(0, 120)}`);
  }
}

// ── ⑤ 同步步 fail-closed 四要素（解析产品脚本原文） ──
if (!existsSync(P_BUILD)) push('⑤ 构建脚本', '无效', `缺：${P_BUILD}`);
else {
  const b = readFileSync(P_BUILD, 'utf8').split(/\r?\n/);
  const find = (re) => b.findIndex((l) => re.test(l)) + 1;
  const marks = {
    方向dist到apkSrc: find(/方向固定 dist → apk-src/),
    覆盖前备份: find(/Copy-Item \$to "\$to\.bak"/),
    源缺失即停: find(/throw "源缺失：/),
    复制后自比SHA: find(/if \(\$fromHash -ne \$toHash\) \{ throw/),
  };
  const all = Object.values(marks).every((n) => n > 0);
  push('⑤ 同步步四要素在场（解析产品脚本原文）', all ? 'PASS' : 'FAIL',
    `解析数=${String(b.length)} 行｜行号（仅提示、会过期）：方向=${String(marks.方向dist到apkSrc || '✗')}／备份=${String(marks.覆盖前备份 || '✗')}／源缺失即停=${String(marks.源缺失即停 || '✗')}／复制后自比SHA=${String(marks.复制后自比SHA || '✗')}｜**行为验证（%TEMP% 副本）见报告**`);
}

for (const r of out) console.log(`${r.mark}  ${r.id}  —  ${r.detail}`);
const fails = out.filter((r) => r.mark === 'FAIL').length;
const inval = out.filter((r) => r.mark === '无效').length;
const undet = out.filter((r) => r.mark === '无法判定').length;
console.log(`[summary] 项=${String(out.length)} PASS=${String(out.filter((r) => r.mark === 'PASS').length)} FAIL=${String(fails)} 无法判定=${String(undet)} 无效=${String(inval)}`);
process.exit(inval > 0 ? 3 : fails > 0 ? 1 : undet > 0 ? 2 : 0);
