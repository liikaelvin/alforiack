#!/usr/bin/env node
/**
 * app/selfcheck/check-miss-debug.mjs —— **未见211·调试页 三条只读面**的机检（单进程、零 spawn、只读）
 *
 * 被检面：`app/src/adapters/ui-api-debug-dict.ts`、`app/src/adapters/ui-api-debug.ts`（本单写域内）
 * ＋ 被引用件（只读，不改）。口径：行号一律 `text.split('\n')`；**出处指向的行＝原句所在行**。
 * 本档**不判对错**：只机械比对「引用行原样文本 ＝ 本单登记的证据串」＋「订正后的锚逐行在场」。
 *
 * ## 判据（动手前冻结）
 * ① 原报引用逐行校准（4 条原样句 ＋ 1 条不存在路径 ＋ 字典里已写订正）⇒ 行文本必须等于登记值；
 * ② 订正锚逐行在场（8 条）；③ 三条未见项齐全且各带出处；④ 页里三条各落一行读数（渲染面接上）。
 *
 * ## 负控制（必须报错才算有效；同一判据函数，只是喂坏文本／坏来源）
 * A 删掉字典首行（行号整体偏移）⇒ ① FAIL；B 结构件里 `ratchetStage` 改名 ⇒ ② FAIL；
 * C 三条之一键名改坏 ⇒ ③④ FAIL。退出码：0 全过 · 1 有断言失败／负控制未报错 · 2 前置不满足。
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const DICT = 'app/src/adapters/ui-api-debug-dict.ts';
const PAGE = 'app/src/adapters/ui-api-debug.ts';
const at = (t, n) => String(t).split('\n')[n - 1] ?? '<<越界>>';

/** ①　原报引用 → 「该行原样文本」证据（`<<文件不存在>>` ＝ 该路径读不到）；`fix` ＝ 字典里必须写下的订正字符串。 */
const BASELINE = [
  { id: 'expression', cite: 'app/src/adapters/file-inputs.ts', n: 138, row: '/**', fix: 'L139–L141' },
  { id: 'currentStage', cite: 'app/src/core/numeric/eight-steps.ts', n: 167, row: '  5: (state) => {', fix: 'structure.ts' },
  { id: 'retrievalThreshold', cite: 'app/src/core/memory/library.ts', n: 41, row: '  },', fix: 'L86 比较行' },
  { id: 'thresholdKind', cite: 'app/src/core/memory/library.ts', n: 33, row: '  inputs: {', fix: 'L20 常量' },
  { id: 'halfLifeHours', cite: 'app/src/core/compile/activation.ts', n: 13, row: '<<文件不存在>>', fix: 'app/src/core/memory/activation.ts' },
];
/** ②　订正后的锚：文件 ＋ 行号 ＋ 该行必须包含的片段（函数签名／常量／口径句／摊平位点）。 */
const ANCHORS = [
  { file: 'app/src/adapters/file-inputs.ts', n: 143, needle: 'export function readStateFile' },
  { file: 'app/src/core/numeric/structure.ts', n: 52, needle: 'export function ratchetStage' },
  { file: 'app/src/core/memory/library.ts', n: 86, needle: 'item.activation > config.retrievalThreshold' },
  { file: 'app/src/core/memory/library.ts', n: 20, needle: 'export const THRESHOLD_KIND' },
  { file: 'app/src/core/memory/activation.ts', n: 39, needle: 'export function activationAt' },
  { file: 'app/src/core/memory/activation.ts', n: 20, needle: '只有符号、没有数值' },
  { file: 'app/src/adapters/ui-api-debug-records.ts', n: 88, needle: 'export function recordFields' },
  { file: 'app/src/adapters/ui-api-debug-records.ts', n: 106, needle: "['prompt', prompt === undefined" },
];
const MISS_KEYS = ['modelError', 'fieldError', 'routeError'];
const read = (p) => readFileSync(join(ROOT, p), 'utf8');

/** 判据本体：对（字典文本, 页文本, 来源覆盖）求值 ⇒ 负控制复用同一函数。 */
export function evaluate(dictText, pageText, sources = {}) {
  const src = (file) => (file in sources ? sources[file] : (() => { try { return read(file); } catch { return null; } })());
  const citations = BASELINE.map((item) => {
    const text = src(item.cite);
    const got = text === null ? '<<文件不存在>>' : at(text, item.n);
    return { id: item.id, got, cited: got === item.row, corrected: dictText.includes(item.fix) };
  });
  const anchors = ANCHORS.map((item) => {
    const text = src(item.file);
    const ok = text !== null && at(text, item.n).includes(item.needle);
    return { ...item, ok };
  });
  const inDict = MISS_KEYS.filter((key) => new RegExp(`\\['${key}',`, 'u').test(dictText));
  const outCount = (dictText.match(/OUT\('/gu) ?? []).length;
  const inPage = MISS_KEYS.every((key) => new RegExp(`^\\s{6}${key}:`, 'mu').test(pageText)) && /MISSDEBUG_DICT/u.test(pageText);
  return [
    { name: '① 原报引用逐行校准（4 条原样句 ＋ 1 条不存在路径 ＋ 字典已写订正）', ok: citations.every((c) => c.cited && c.corrected), detail: citations.map((c) => `${c.id}:L=${JSON.stringify(c.got).slice(0, 34)}|订正在场=${String(c.corrected)}`).join(' ; ') },
    { name: '② 订正锚逐行在场（8 条：函数签名／常量／口径句／摊平位点）', ok: anchors.every((a) => a.ok), detail: anchors.map((a) => `${a.file.split('/').slice(-2).join('/')}:L${String(a.n)}=${String(a.ok)}`).join(' ; ') },
    { name: '③ 三条未见项齐全（modelError／fieldError／routeError）且字典出处未减', ok: inDict.length === MISS_KEYS.length && outCount >= 20, detail: `在场=${inDict.join(',')}；OUT 出处数=${String(outCount)}` },
    { name: '④ 页里三条各落一行读数（渲染面接上）', ok: inPage, detail: `页含三键＋MISSDEBUG_DICT=${String(inPage)}` },
  ];
}

let dictText;
let pageText;
try {
  dictText = read(DICT);
  pageText = read(PAGE);
} catch (error) {
  console.error(`[check-miss-debug] 前置不满足：${String(error?.message ?? error)}`);
  process.exit(2);
}

const results = evaluate(dictText, pageText);
/** 负控制：只喂坏文本／坏来源（不改盘）。 */
const brokenStructure = read('app/src/core/numeric/structure.ts').replaceAll('ratchetStage', 'renamedStage');
const NEG = [
  ['A 把字典里 ① 的订正串改坏 ⇒ ① 必须 FAIL', evaluate(dictText.replaceAll(BASELINE[0].fix, 'L999'), pageText)],
  ['B 结构件里 ratchetStage 改名 ⇒ ② 必须 FAIL', evaluate(dictText, pageText, { 'app/src/core/numeric/structure.ts': brokenStructure })],
  ['C 三条之一键名改坏 ⇒ ③④ 必须 FAIL', evaluate(dictText.replace("['routeError',", "['routeErrorX',"), pageText.replace('routeError:', 'routeErrorX:'))],
];
for (const item of results) console.log(`${item.ok ? 'PASS' : 'FAIL'} ${item.name} — ${JSON.stringify(item.detail).slice(0, 420)}`);
for (const [label, checks] of NEG) {
  const bad = checks.filter((c) => !c.ok);
  console.log(`负控制 ${label} ⇒ ${bad.length > 0 ? `FAIL（有效）：${bad.map((c) => c.name.slice(0, 1)).join('／')}` : '**未报出 ⇒ 无效**'}`);
}
const failed = results.filter((item) => !item.ok).length;
const negOk = NEG.every(([, checks]) => checks.some((c) => !c.ok));
console.log(`[check-miss-debug] ${String(results.length - failed)}/${String(results.length)} passed；负控制有效 ${String(NEG.filter(([, c]) => c.some((x) => !x.ok)).length)}/${String(NEG.length)}`);
process.exit(failed === 0 && negOk ? 0 : 1);
