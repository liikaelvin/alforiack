#!/usr/bin/env node
/**
 * app/selfcheck/check-mobile-render.mjs —— 渲染级机检（`mobile-render-check`）
 * 判据（动手前冻结，逐字）：① 全文 ** 命中 ＝ 0（**含**内嵌 script 的注释）；② 内部记号命中数（task- ／ 团队构造 ／ spec-，词表冻结）只报数＋出处。
 * 为什么：老检查只扫字符串字面量 ⇒ 被 script 注释绕过（/mobile 曾 19 处 **）⇒ 改在整页 HTML 上数，不分字面量／注释／标签。
 * 负控制（不报错则本检无效）：PC 干净样本必 PASS；NC1 正文注入哨兵必 FAIL；NC2 script 块注释里注入哨兵必 FAIL（老检查绕过位置）。
 * 用法：node app/selfcheck/check-mobile-render.mjs [--html 文件] [--out-dir 目录]　退出码：0 通过 · 1 断言不通过（含负控制不报错） · 2 前置不满足。
 */
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const MARKERS = ['task-', '团队构造', 'spec-']; // 词表冻结：不改词、不改样本量
const verdict = (ok) => (ok ? 'PASS' : 'FAIL');
const argOf = (n) => { const i = process.argv.indexOf(n); return i < 0 ? null : process.argv[i + 1]; };
/** 判据本体：对**任意一段 HTML** 求值（负控制复用同一函数）。 */
function judge(html) {
  const stars = html.split('**').length - 1;
  return { stars, marks: MARKERS.map((m) => ({ marker: m, hits: html.split(m).length - 1 })), ok: stars === 0,
    lines: html.split('\n').filter((l) => l.includes('**')).map((l) => l.trim().slice(0, 110)) };
}
// 真页＝**已构建产物**的渲染（路由 handler 就是 mobilePageHtml(config)）。
const htmlPath = argOf('--html');
const outDir = argOf('--out-dir') ?? fileURLToPath(new URL('../../_tmp/mobile-render/', import.meta.url));
let html;
if (htmlPath) html = readFileSync(htmlPath, 'utf8');
else {
  try { html = (await import(new URL('../dist/adapters/ui-api-mobile.js', import.meta.url).href)).mobilePageHtml({ serviceId: 'mobile-render-check', protocolVersion: '1' }); }
  catch (e) { console.error('[render] 前置不满足：读不到构建产物（先跑 tsc）：' + String(e?.message)); process.exit(2); }
  mkdirSync(outDir, { recursive: true });
  writeFileSync(outDir + 'mobile-page.html', html);
}
// 负控制：PC 必 PASS（证明能通过），NC1／NC2 必 FAIL（不报错 ⇒ 本检无效）。
const clean = html.split('**').join('');
const controls = [
  ['PC 真页去掉全部 **', clean, true],
  ['NC1 正文注入 <p>注入**哨兵</p>', clean + '<p>注入**哨兵</p>', false],
  ['NC2 script 块注释注入哨兵', clean + '<script>/* 注入**哨兵 */</script>', false],
];
let controlsOk = true;
for (const [name, sample, want] of controls) {
  const got = judge(sample).ok;
  controlsOk = controlsOk && got === want;
  console.log('[' + (got === want ? 'OK ' : 'BAD') + '] ' + name + ' ⇒ ' + verdict(got) + '（期望 ' + verdict(want) + '；stars=' + judge(sample).stars + '）');
}
const real = judge(html);
const where = (needle) => (html.split('\n').find((l) => l.includes(needle)) ?? '（未命中）').trim().slice(0, 120);
console.log('\n[读数] 来源 ' + (htmlPath ?? 'dist 渲染') + ' · 字符 ' + html.length + ' · 字节 ' + Buffer.byteLength(html, 'utf8') + ' · sha256 ' + createHash('sha256').update(html, 'utf8').digest('hex'));
console.log('[读数] ① 全文 ** ＝ ' + real.stars + '（判据 0）⇒ ' + verdict(real.ok) + ' ｜ ② 内部记号：' + real.marks.map((m) => m.marker + '=' + m.hits).join(' · '));
console.log('[读数] ② 出处：' + real.marks.map((m) => m.marker + ' → ' + where(m.marker)).join('\n              '));
for (const line of real.lines.slice(0, 10)) console.log('   · ** 出处：' + line);
console.log(controlsOk ? '\n[判定] ' + verdict(real.ok) : '\n[判定] 负控制未按期望报错 ⇒ 本检无效（不计通过）。');
process.exit(controlsOk && real.ok ? 0 : 1);
