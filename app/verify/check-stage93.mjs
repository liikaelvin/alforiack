#!/usr/bin/env node
/**
 * app/verify/check-stage93.mjs —— task-93 复验（**只核两处**；verifier 自写；单进程、不 spawn）
 * 一 阶段 9 待回查清单（四项逐条在场）｜二 字段名与算法是否名实相符
 * 退出码：0 = 两条全 PASS。
 */
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';

const HERE = dirname(fileURLToPath(import.meta.url));
const APP = resolve(HERE, '..');
const OUT = join(APP, 'verify', 'out', 's9b');
const fails = [];
const report = (id, ok, detail) => { if (!ok) fails.push(id); console.log((ok ? 'PASS  ' : 'FAIL  ') + id + '  —  ' + detail); };

const mu = JSON.parse(readFileSync(join(OUT, 'stage9-mount-unmount.json'), 'utf8'));
const cu = JSON.parse(readFileSync(join(OUT, 'stage9-core-uninstall.json'), 'utf8'));
const obs = mu.mount?.observation ?? {};
if ((cu.pending ?? []).length === 0 || Object.keys(obs).length === 0) { console.log('INVALID  task-93 复验 — 解析 0 条 ⇒ 该轮判定为【无效】(R-009)'); process.exit(1); }
console.log('GUARD    pending=' + cu.pending.length + ' 条；observation 字段=' + Object.keys(obs).join(',') + ' ⇒ 该轮有效');

// 我方**独立实现**的 FNV-1a 64（不复用产品函数），用于名实相符核对
function myFnv1a64(text) {
  let h = 0xcbf29ce484222325n; const p = 0x100000001b3n; const m = 0xffffffffffffffffn;
  for (const ch of text) { h ^= BigInt(ch.codePointAt(0)); h = (h * p) & m; }
  return 'fnv1a64:' + h.toString(16).padStart(16, '0');
}
const mySha256 = (s) => createHash('sha256').update(s, 'utf8').digest('hex');

// ── 一 · 待回查清单：点名四项逐条在场 ──
const pend = cu.pending ?? [];
const ids = pend.map((p) => p.id);
const REQUIRED = ['插件最小结构', '挂载点与生命周期', '空载严格定义', '核心 id 权威写法'];
const missing = REQUIRED.filter((n) => !ids.includes(n));
console.log('      pending：' + ids.map((i, k) => i + '(' + String(pend[k].reason).slice(0, 18) + '…)').join(' / '));
report('一-1 点名四项**逐条在场**（插件最小结构／挂载点与生命周期／空载严格定义／核心 id 权威写法）',
  missing.length === 0, missing.length === 0 ? '4/4 在场（共 ' + pend.length + ' 条）' : '缺：' + missing.join(','));
report('一-2 四条 `reason` 均非空且含「待回流／待回查」', pend.length >= 4 && REQUIRED.every((n) => {
  const p = pend.find((x) => x.id === n); return p && String(p.reason).trim() !== '' && /待回流|待回查/.test(p.reason);
}), '4/4 非空且含标注');
const VERDICT = /判定[为是]?\s*[「]?通过|结论[为是]?\s*[「]?通过|[「]通过[」]/;
report('一-3 待回查项**未被写成「通过」**', pend.filter((p) => VERDICT.test(String(p.reason) + p.id)).length === 0, '无');
report('一-4 「核心 id 权威写法」注明**未自造规范**（用路径族近似）', /未自造|路径族/.test(pend.find((p) => p.id === '核心 id 权威写法')?.reason ?? ''), 'ok');

// ── 二 · 字段名与算法名实相符 ──
const expectingFnv = ['beforeFnv1a64', 'afterFnv1a64'];
const stillShaNamed = ['beforeSha256', 'afterSha256'].filter((k) => k in obs);
const fnvOk = expectingFnv.every((k) => /^fnv1a64:[0-9a-f]{16}$/.test(String(obs[k] ?? '')));
const myBeforeFnv = myFnv1a64(obs.before ?? '');
const myAfterFnv = myFnv1a64(obs.after ?? '');
console.log('      observation：beforeFnv1a64=' + obs.beforeFnv1a64 + '（我方算=' + myBeforeFnv + '）');
console.log('      observation：afterFnv1a64=' + obs.afterFnv1a64 + '（我方算=' + myAfterFnv + '）');
console.log('      unmount：restoredSha256=' + String(mu.unmount?.restoredSha256).slice(0, 16) + '… preMountSha256=' + String(mu.unmount?.preMountSha256).slice(0, 16) + '…');
report('二-1 已改名：`observation` **不再有 `*Sha256`**、且 `beforeFnv1a64/afterFnv1a64` **值确为 fnv1a64 且与我独立算的一致**',
  stillShaNamed.length === 0 && fnvOk && obs.beforeFnv1a64 === myBeforeFnv && obs.afterFnv1a64 === myAfterFnv,
  '旧名残留=' + (stillShaNamed.length === 0 ? '无' : stillShaNamed.join(',')) + '；我方复算一致=' + (obs.beforeFnv1a64 === myBeforeFnv && obs.afterFnv1a64 === myAfterFnv));
const myShaOfBefore = mySha256(obs.before ?? '');
report('二-2 `restoredSha256／preMountSha256` **仍是真 sha256**（我方独立复算 sha256(装前文本) 相等）',
  mu.unmount?.restoredSha256 === myShaOfBefore && mu.unmount?.preMountSha256 === myShaOfBefore,
  '我方=' + myShaOfBefore.slice(0, 16) + '…；restored=' + String(mu.unmount?.restoredSha256).slice(0, 16) + '…；preMount=' + String(mu.unmount?.preMountSha256).slice(0, 16) + '…');
// 通用名实相符：任何名为 *Sha256 的字段不得存 `fnv1a64:` 值；任何名为 *Fnv1a64 的字段不得存 64-hex sha
const misnamed = [];
function scanMisnamed(o, path = '', out = []) {
  for (const [k, v] of Object.entries(o ?? {})) {
    const p = path ? path + '.' + k : k;
    if (typeof v === 'string') {
      if (/Sha256/.test(k) && /^fnv1a64:/.test(v)) out.push(p);
      if (/Fnv1a64/.test(k) && /^[0-9a-f]{64}$/.test(v) && !/^fnv1a64:/.test(v)) out.push(p);
    } else if (v && typeof v === 'object') scanMisnamed(v, p, out);
  }
  return out;
}
scanMisnamed({ mount: mu.mount, unmount: mu.unmount, observableChange: mu.observableChange, coreHash: mu.coreHash }, '', misnamed);
report('二-3 全留档扫描：**无名实不符字段**（名为 `*Sha256` 却存 fnv1a64／名为 `*Fnv1a64` 却存 sha256）', misnamed.length === 0, misnamed.length === 0 ? '0 处' : misnamed.join(','));
report('NC 名实不符样本 ⇒ 被同一判据报出（自检）',
  scanMisnamed({ observation: { beforeSha256: 'fnv1a64:abcdef0123456789' } }).length === 1
  && scanMisnamed({ observation: { beforeFnv1a64: 'fnv1a64:abcdef0123456789' } }).length === 0,
  '嵌套样本被报出、合规样本不报');

console.log('[summary] FAIL 项 = ' + (fails.length === 0 ? '无' : fails.join(' | ')));
process.exitCode = fails.length === 0 ? 0 : 1;
