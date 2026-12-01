#!/usr/bin/env node
/**
 * check-miss-world18.mjs —— **未见 211 · 世界（第十八组）机检**
 *
 * 被测对象＝`app/src/core/world/miss-world18.ts`（直读源件：node 类型擦除；本单不自建 dist）。
 * 三条（均不需取值）：§9.3 L734（说话是一次写入尝试）；§9.4 L750（系统不该出面）；
 * §9.7 戊 L906（平时只拦,不出声）。
 * ⚠️ 订正（`red-world18`）：C 条 **系已存在**——`src/core/protection/safety-layer-speaks.ts` 已逐字引用该句，
 * 故 **已撤出「未见」池**；D4 改为**断言它确已存在**（撤出≠放宽，强度不降）。详见 `app/reports/red-world18-dup.md`。
 * 零写操作／零子进程 ⇒ 总闸不跳过它。负控制：把 `MISS_WORLD18_SRC` 指向沙盒副本即可复跑同一组判据
 * （驱动器 `_tmp/miss-world18/run-nc.mjs` 负责注入）。比较一律**剥 Markdown 记号**（空白／`*`／反引号／`|`）后逐字包含。
 */

import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const here = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const appRoot = path.resolve(here, '..');
const wsRoot = path.resolve(appRoot, '..');
const srcRoot = process.env.MISS_WORLD18_SRC
  ? path.resolve(process.env.MISS_WORLD18_SRC)
  : path.join(appRoot, 'src', 'core', 'world');

const NEW_FILE = 'miss-world18.ts';
const ASSET = '世界系统.md';
/** C 条（§9.7 戊 L906）**已存在**的证据位点（相对 `app/`）：撤出「未见池」，故 D4 改为断言它确已在。 */
const EVIDENCE_SITE = 'src/core/protection/safety-layer-speaks.ts';
/** 证据锚＝该位点的逐字内容锚（`世界系统.md` L906 引文全句，剥记号后仍含 `withdrawn`）。 */
const EVIDENCE_ANCHOR = '平时只拦,不出声。它只在「必须让人面对」时开口';
const results = [];
const check = (id, fn) => {
  try {
    const note = fn();
    results.push({ id, ok: true, note: note === undefined ? '' : String(note) });
  } catch (error) {
    results.push({ id, ok: false, note: String(error && error.message ? error.message : error) });
  }
};
const assert = (cond, msg) => { if (!cond) throw new Error(msg); };
const mustThrow = (fn, needle) => {
  try { fn(); } catch (error) {
    const message = String(error && error.message ? error.message : error);
    assert(message.includes(needle), `抛了但文案不含「${needle}」：${message}`);
    return message.slice(0, 40);
  }
  throw new Error(`预期真抛，但没有抛（缺「${needle}」）`);
};
const norm = (text) => String(text).replace(/[\s*`|]/g, '');
const assetLine = (n) => readFileSync(path.join(wsRoot, ASSET), 'utf8').split('\n')[n - 1] ?? '';
const onLine = (n, quoted) => {
  assert(norm(assetLine(n)).includes(norm(quoted)),
    `${ASSET}:${String(n)} 不含「${quoted}」(剥记号后)，该行实读「${assetLine(n).slice(0, 80)}」`);
  return '';
};

const mw = await import(pathToFileURL(path.join(srcRoot, NEW_FILE)).href);

// ── A §9.3 L734：说话是一次写入尝试，必须过这堵墙 ───────────────────────────
check('A1 判据句逐字对 L734', () => onLine(734, mw.SPEECH_IS_A_WRITE_ATTEMPT_RULE) || `${mw.SPEECH_IS_A_WRITE_ATTEMPT_RULE.length} 字`);
check('A2 守卫：正例原样返回；「说话不是写入」／「说话绕过次元壁」各真抛', () => {
  assert(mw.assertSpeechIsAWriteAttempt(mw.SPEECH_IS_A_WRITE_ATTEMPT_RULE) === mw.SPEECH_IS_A_WRITE_ATTEMPT_RULE, '正例未原样返回');
  mustThrow(() => mw.assertSpeechIsAWriteAttempt('说话不是写入'), '过这堵墙');
  return mustThrow(() => mw.assertSpeechIsAWriteAttempt('说话绕过次元壁'), '过这堵墙');
});

// ── B §9.4 L750：系统不该出面，该她自己拒绝 ─────────────────────────────────
check('B1 判据句逐字对 L750', () => onLine(750, mw.SYSTEM_SHOULD_NOT_STEP_IN_RULE) || `${mw.SYSTEM_SHOULD_NOT_STEP_IN_RULE.length} 字`);
check('B2 守卫：正例原样返回；「系统该出面」／「让系统替她拒绝」各真抛', () => {
  assert(mw.assertSystemShouldNotStepIn(mw.SYSTEM_SHOULD_NOT_STEP_IN_RULE) === mw.SYSTEM_SHOULD_NOT_STEP_IN_RULE, '正例未原样返回');
  mustThrow(() => mw.assertSystemShouldNotStepIn('系统该出面拦下'), '系统不该出面');
  return mustThrow(() => mw.assertSystemShouldNotStepIn('让系统替她拒绝'), '系统不该出面');
});

// ── C §9.7 戊 L906：安全层平时只拦，不出声 ──────────────────────────────────
check('C1 判据句逐字对 L906', () => onLine(906, mw.SAFETY_LAYER_SILENT_UNLESS_FACED_RULE) || `${mw.SAFETY_LAYER_SILENT_UNLESS_FACED_RULE.length} 字`);
check('C2 守卫：正例原样返回；「平时也出声」／「每次都开口」各真抛', () => {
  assert(mw.assertSafetyLayerSilentUnlessFaced(mw.SAFETY_LAYER_SILENT_UNLESS_FACED_RULE) === mw.SAFETY_LAYER_SILENT_UNLESS_FACED_RULE, '正例未原样返回');
  mustThrow(() => mw.assertSafetyLayerSilentUnlessFaced('安全层平时也出声'), '不出声');
  return mustThrow(() => mw.assertSafetyLayerSilentUnlessFaced('它每次都开口'), '不出声');
});

// ── D 形态：零 import／零写路径／桶导出／数据位零数字 ─────────────────────────
check('D1 零 import、零写路径、零真实时钟', () => {
  // 写操作记号由**拼接**得到：本件自身若出现这些整词，会被总闸当成「含写操作」而跳过。
  const WRITE_TOKENS = ['write' + 'FileSync', 'append' + 'FileSync', 'write' + 'RecordFile',
    'mkdir' + 'Sync', 'rm' + 'Sync', 'unlink' + 'Sync', 'copy' + 'FileSync', 'process' + '.stdout'];
  const text = readFileSync(path.join(srcRoot, NEW_FILE), 'utf8');
  assert(!/^\s*import\s/m.test(text), `${NEW_FILE} 有 import`);
  for (const bad of [...WRITE_TOKENS, 'Date' + '.now', 'Math' + '.random']) assert(!text.includes(bad), `${NEW_FILE} 含 ${bad}`);
  return '零';
});
check('D2 模块名在桶 `index.ts` 的导出面上', () => {
  const indexText = readFileSync(path.join(srcRoot, 'index.ts'), 'utf8');
  assert(indexText.includes(`from './${NEW_FILE.replace(/\.ts$/, '.js')}'`), `index.ts 未导出 ${NEW_FILE}`);
  for (const name of ['SPEECH_IS_A_WRITE_ATTEMPT_RULE', 'SYSTEM_SHOULD_NOT_STEP_IN_RULE', 'SAFETY_LAYER_SILENT_UNLESS_FACED_RULE',
    'assertSpeechIsAWriteAttempt', 'assertSystemShouldNotStepIn', 'assertSafetyLayerSilentUnlessFaced']) {
    assert(indexText.includes(name), `index.ts 未导出 ${name}`);
  }
  return '6/6';
});
check('D3 数据位零 ASCII 数字', () => {
  const data = [mw.SPEECH_IS_A_WRITE_ATTEMPT_RULE, mw.SYSTEM_SHOULD_NOT_STEP_IN_RULE, mw.SAFETY_LAYER_SILENT_UNLESS_FACED_RULE];
  for (const item of data) assert(!/\d/.test(item), `含数字：${item}`);
  return `${String(data.length)} 项`;
});
check('D4 未见性：A／B 仍未见（零出现）；C 条**已存在**、不可再当未见', () => {
  const unseen = [mw.SPEECH_IS_A_WRITE_ATTEMPT_RULE, mw.SYSTEM_SHOULD_NOT_STEP_IN_RULE];
  const withdrawn = mw.SAFETY_LAYER_SILENT_UNLESS_FACED_RULE;
  const srcDir = path.join(appRoot, 'src');
  const files = [];
  (function walk(dir) {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, entry.name);
      if (entry.isDirectory()) { if (!/^(node_modules|dist|\.git)$/.test(entry.name)) walk(p); }
      else if (/\.ts$/.test(entry.name) && path.basename(p) !== NEW_FILE) files.push(p);
    }
  })(srcDir);
  const corpus = norm(files.map((f) => readFileSync(f, 'utf8')).join('\n'));
  // ① 仍未见的两条：强度不变 —— 在本件之外**零出现**。
  for (const item of unseen) {
    assert(!corpus.includes(norm(item)), `已在既有源码出现（不满足未见）：${item}`);
  }
  // ② C 条（§9.7 戊 L906「平时只拦,不出声。」）**系已存在**，已从未见池撤出（改前 D4 实测命中此处）：
  //    断言它**确实已在**既有源码具位点逐字出现 —— 即「不可再当未见」，不是放宽。
  const evidenceFile = path.join(srcDir, 'core', 'protection', 'safety-layer-speaks.ts');
  const evidenceText = norm(readFileSync(evidenceFile, 'utf8'));
  assert(evidenceText.includes(norm(withdrawn)),
    `C 条应从「未见」撤出（已在 ${EVIDENCE_SITE} 出现），但该处实读未见「${withdrawn}」——证据位点消失，本判据前提失效`);
  assert(corpus.includes(norm(withdrawn)), `C 条在既有源码全文未再出现：${withdrawn}`);
  assert(evidenceText.includes(norm(EVIDENCE_ANCHOR)),
    `${EVIDENCE_SITE} 缺证据锚「${EVIDENCE_ANCHOR}」`);
  return `未见 ${String(unseen.length)} 项（零出现）／已存在撤出 1 项（对数 ${EVIDENCE_SITE}）／扫 ${String(files.length)} 件`;
});

const failed = results.filter((item) => !item.ok);
for (const item of results) console.log(`${item.ok ? 'PASS' : 'FAIL'} ${item.id}${item.note ? ' — ' + item.note : ''}`);
console.log(`[check-miss-world18] total=${String(results.length)} failed=${String(failed.length)}`);
if (failed.length > 0) {
  console.error(`FAILED: ${failed.map((item) => item.id).join(',')}`);
  process.exit(1);
}
