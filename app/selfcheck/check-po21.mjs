#!/usr/bin/env node
/**
 * app/selfcheck/check-po21.mjs —— **PO-21**「拒绝文案换成资产那句」的**只读机检**
 *
 * ## 判据（动手前冻结；逐字口径见 `app/reports/owner-shortlist.md:20` 与任务简报「已批默认」）
 * - **P1** 用户可见提示＝`REFUSAL_ONE_SENTENCE`（资产原句，`世界系统.md` **L841**「**就这一句**」）；
 * - **P2** 旧常量 `REFUSAL_USER_TEXT` **保留且一字未改**（＝`你越界了`）＋**不再被用户可见提示引用**；
 * - **P3** **角色侧**信号 `REFUSAL_SIGNAL_TEXT` **一字未改**（`spec-refusal-visibility` §7 L51）——本单不动它；
 * - **P4** 非「拒绝」⇒ 两条都空（既有行为不变）；
 * - **P5** **不改写入口**：`WRITE_ACTIONS` 仍恰 5 条。
 * ## 口径
 * - **只读**：被测对象＝`app/dist/` 构建产物 ＋ `app/src/` 源码文本；本器**不写任何文件**（含负控制）。
 * - 负控制＝**在内存里生成改坏版模块**（`data:` URL 导入）⇒ 指定判据**必须**报 FAIL。
 * - 用法：`"$n" app/selfcheck/check-po21.mjs`；退出码 0 全过 · 1 有不过 · 2 前置不满足。
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const APP = fileURLToPath(new URL('../', import.meta.url));
const SRC = join(APP, 'src', 'core', 'protection', 'refusal-visibility.ts');
const MOD = join(APP, 'dist', 'core', 'protection', 'refusal-visibility.js');
const UI = join(APP, 'src', 'adapters', 'ui-api.ts');
const CANON_ASSET = '用户的消息被世界拒绝了。';
const CANON_OLD = '你越界了';
const CANON_SIGNAL = '刚才有件事被拒绝了';

let failed = 0;
const check = (ok, id, detail) => {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${id} — ${detail}`);
  if (!ok) failed += 1;
};
const REFUSED = { result: '拒绝', code: 'world-law-blocked', reason: '世界法则级事项不得越界(次元壁拦截)' };

/** 判据本体：对**任意一份实现**求值（真件／改坏件共用）⇒ 负控制复用。 */
export function evaluate(mod, srcText) {
  const out = [];
  const push = (name, ok, detail) => out.push({ name, ok: Boolean(ok), detail });
  if (typeof mod.createRefusalNotice !== 'function') { return [{ name: '前置:导出 createRefusalNotice', ok: false, detail: typeof mod.createRefusalNotice }]; }
  const hit = mod.createRefusalNotice(REFUSED);
  push('P1 用户可见提示＝资产原句', hit.userText === CANON_ASSET, `userText=${JSON.stringify(hit.userText)}`);
  push('P1b 资产原句常数逐字', mod.REFUSAL_ONE_SENTENCE === CANON_ASSET, `REFUSAL_ONE_SENTENCE=${JSON.stringify(mod.REFUSAL_ONE_SENTENCE)}`);
  push('P2 旧常量保留（一字未改）', mod.REFUSAL_USER_TEXT === CANON_OLD, `REFUSAL_USER_TEXT=${JSON.stringify(mod.REFUSAL_USER_TEXT)}`);
  push('P2b 旧常量不再被用户可见提示引用', !String(srcText).includes('userText: REFUSAL_USER_TEXT'),
    `源码含"userText: REFUSAL_USER_TEXT"=${String(String(srcText).includes('userText: REFUSAL_USER_TEXT'))}`);
  push('P3 角色信号一字未改', hit.signal === CANON_SIGNAL, `signal=${JSON.stringify(hit.signal)}`);
  const silent = ['不生效', '通过'].map((r) => mod.createRefusalNotice({ result: r, code: 'not-interfering', reason: '不越界' }));
  push('P4 非拒绝⇒不挂', silent.every((s) => s.refused === false && s.userText === '' && s.signal === ''),
    `读数=${JSON.stringify(silent.map((s) => [s.refused, s.userText, s.signal]))}`);
  return out;
}

/** 把改坏版模块**只在内存里**导入（`data:` URL，不落盘 ⇒ 本件零写操作，可被总闸收编）。 */
async function mutated(tag, patch) {
  const body = patch(readFileSync(MOD, 'utf8'));
  const url = `data:text/javascript;base64,${Buffer.from(body, 'utf8').toString('base64')}`;
  return import(url);
}

let mod;
try { mod = await import(pathToFileURL(MOD).href); }
catch (error) { console.error(`[check-po21] 前置不满足：导不进 ${MOD}（先构建）：${String(error.message)}`); process.exit(2); }
const srcText = readFileSync(SRC, 'utf8');

const real = evaluate(mod, srcText);
for (const r of real) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}  —  ${r.detail}`);

// ───────── P5 不改写入口（仍恰 5 条） ─────────
const decl = /export const WRITE_ACTIONS[^=]*=\s*\[([^\]]*)\]/u.exec(readFileSync(UI, 'utf8'));
const count = decl === null ? -1 : (decl[1].match(/'[^']*'/gu) ?? []).length;
check(count === 5, 'P5', `WRITE_ACTIONS 字面量计数=${String(count)}`);

// ───────── 负控制：一处改坏 ⇒ **指定那条判据**必须报 FAIL（≥2 条） ─────────
const faults = [
  ['nc1', 'P1', '用户可见提示退回旧文案', (b) => b.replace('userText: REFUSAL_ONE_SENTENCE', `userText: '${CANON_OLD}'`)],
  ['nc2', 'P3', '角色信号被一起换掉', (b) => b.replace(`const REFUSAL_SIGNAL_TEXT = '${CANON_SIGNAL}'`, `const REFUSAL_SIGNAL_TEXT = '${CANON_ASSET}'`)],
];
for (const [tag, target, name, patch] of faults) {
  let reported = false, error = '';
  try {
    const rows = evaluate(await mutated(tag, patch), srcText);
    reported = rows.find((r) => r.name.startsWith(target))?.ok === false;
  } catch (err) { error = String(err.message); }
  const ok = reported || error !== '';
  console.log(`[check-po21] ${name}（须报 ${target}）⇒ ${ok ? `报出 FAIL（有效）${error}` : '**未报出 ⇒ 该检查无效**'}`);
  if (!ok) failed += 1;
}
// NC-3：源码侧判据（P2b）——喂一份**把用户可见提示改回旧常量**的源码文本 ⇒ 必须报 FAIL
{
  const badSrc = srcText.replace('userText: REFUSAL_ONE_SENTENCE', 'userText: REFUSAL_USER_TEXT');
  const reported = evaluate(mod, badSrc).find((r) => r.name.startsWith('P2b'))?.ok === false;
  console.log(`[check-po21] 用户可见提示改引用旧常量（须报 P2b）⇒ ${reported ? '报出 FAIL（有效）' : '**未报出 ⇒ 该检查无效**'}`);
  if (!reported) failed += 1;
}
console.log(`[check-po21] failed=${String(failed)}；被检模块=${MOD}`);
process.exitCode = failed === 0 ? 0 : 1;
