#!/usr/bin/env node
/**
 * app/selfcheck/check-miss-diary7.mjs —— 日记「未见 211」**第七组**三条结构的只读机检
 *
 * 被测对象＝`app/src/core/diary/backup-invisibility.ts`（**直接 import 源文件**；Node type stripping，
 * 口径抄 `check-miss-diary6.mjs`；**不读 `dist`**）。判据（动手前冻结；依据＝`日记系统.md` 正文）：
 * - D16 §10.1 L619「> 备份**不进注入、不进检索、不影响任何状态**。」／L620「> 从她的角度看,**这份东西不存在。**」；
 * - D17 §10.1 L610「| **作者** | **她** | **系统** |」／L612「| **她可见吗** | 是 | **否** |」／L613「| **参与推演吗** | 是 | **绝不** |」；
 * - D18 §4.1 L264「**日记独立存储,不进入记忆系统的检索库。它有自己的存储域。**」／L271「| 存储域 | 日记库 | **独立的加密存储** |」。
 * 另一组：**引文与行号对齐**（标注里的引文必须与所引行原文对得上）。
 *
 * ## 负控制（3 条；在内存变异体上必须**变静默**，不写盘、不起子进程）
 * 变异体走 **data: URL** 动态 `import()`（本件零写操作 ⇒ `check-all` 不会把它当写者跳过）。
 * 读数走 stdout；退出码 0 全过 · 1 有不过 · 2 前置不满足。
 */

import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const SRC = fileURLToPath(new URL('../../src/core/diary/backup-invisibility.ts', import.meta.url));
const DOC = fileURLToPath(new URL('../../../日记系统.md', import.meta.url));

let srcText;
let docLines;
try {
  srcText = readFileSync(SRC, 'utf8');
  docLines = readFileSync(DOC, 'utf8').split(/\r?\n/);
} catch (error) {
  console.error(`[check-miss-diary7] 前置不满足：读不到源件或资产（${error instanceof Error ? error.message : String(error)}）`);
  process.exit(2);
}

const fp = createHash('sha256').update(srcText).digest('hex').slice(0, 16);

let failed = 0;
const check = (id, ok, detail) => {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${id} — ${detail}`);
  if (!ok) failed += 1;
};

let ts;
try {
  const { createRequire } = await import('node:module');
  ts = createRequire(import.meta.url)('typescript');
} catch (error) {
  console.error(`[check-miss-diary7] 前置不满足：读不到 typescript（${error instanceof Error ? error.message : String(error)}）`);
  process.exit(2);
}
const stripTypes = (source) =>
  ts.transpileModule(source, {
    fileName: 'backup-invisibility.ts',
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, isolatedModules: true },
  }).outputText;
const loadVariant = (text, tag) =>
  import(`data:text/javascript;base64,${Buffer.from(stripTypes(text), 'utf8').toString('base64')}#${tag}`);

// 只在**变异体**里用的原样锚（找不到 ⇒ 前置不满足，不静默跳过）。
const ANCHOR_D16 = 'if (hit.length > 0) {';
const ANCHOR_D17 = 'if (bad.length > 0) {';
const ANCHOR_D18 = 'if (domains.diaryStore === domains.backupStore) {';
const disableGuard = (source, anchor) => source.replace(anchor, 'if (false) {');

const throwsOf = (fn) => {
  try { fn(); return null; } catch (error) { return error instanceof Error ? error.message : String(error); }
};
const tag = (m) => (m === null ? '**静默通过**' : '报错');

try {
  const real = await loadVariant(srcText, 'real');

  // ─────────── D16 三否定（L619） ───────────
  const clear = { injection: false, retrieval: false, state: false };
  const d16Ok = throwsOf(() => real.assertNoPushPath(clear));
  const d16Bad = [
    { ...clear, injection: true },
    { ...clear, retrieval: true },
    { ...clear, state: true },
  ].map((landing) => throwsOf(() => real.assertNoPushPath(landing)));
  check('D16 正控 备份不在注入/检索/状态 ⇒ 通过;落入注入／检索／状态各**真报错**(L619 三个否定)',
    d16Ok === null && d16Bad.every((m) => m !== null),
    `三种坏输入=${d16Bad.map(tag).join('/')}`);

  const noD16 = disableGuard(srcText, ANCHOR_D16);
  if (noD16 === srcText) {
    check('负控制① 删掉 D16 守卫后必须变成静默通过', false, `变异失败：找不到原样锚 \`${ANCHOR_D16}\``);
  } else {
    const mutated = await loadVariant(noD16, 'd16');
    const threw = throwsOf(() => mutated.assertNoPushPath({ injection: true, retrieval: true, state: true }));
    check('负控制① 删掉 D16 守卫后「备份落进注入」必须变成静默通过（否则 D16 抓不住违例）', threw === null,
      `变异体 ⇒ ${threw === null ? '静默通过（真守卫）' : `仍报错（探针没生效）：${String(threw).slice(0, 40)}`}`);
  }

  // ─────────── D17 表的一列（L610／L612／L613） ───────────
  const row = { author: '系统', visibleToHer: false, participatesInInference: false };
  const d17Ok = throwsOf(() => real.assertHiddenBackupRow(row));
  const d17Bad = [
    { ...row, author: '她' },
    { ...row, visibleToHer: true },
    { ...row, participatesInInference: true },
  ].map((input) => throwsOf(() => real.assertHiddenBackupRow(input)));
  check('D17 正控 系统/否/绝不 通过;作者＝她／她可见／参与推演 ⇒ 三种都**真报错**(L610／L612／L613)',
    d17Ok === null && d17Bad.every((m) => m !== null),
    `三种坏输入=${d17Bad.map(tag).join('/')}`);

  const noD17 = disableGuard(srcText, ANCHOR_D17);
  if (noD17 === srcText) {
    check('负控制② 删掉 D17 守卫后必须变成静默通过', false, `变异失败：找不到原样锚 \`${ANCHOR_D17}\``);
  } else {
    const mutated = await loadVariant(noD17, 'd17');
    const threw = throwsOf(() => mutated.assertHiddenBackupRow({ ...row, author: '她', visibleToHer: true }));
    check('负控制② 删掉 D17 守卫后「作者＝她」必须变成静默通过', threw === null,
      `变异体 ⇒ ${threw === null ? '静默通过（真守卫）' : `仍报错（探针没生效）：${String(threw).slice(0, 40)}`}`);
  }

  // ─────────── D18 两个存储域（L264／L271） ───────────
  const domains = { diaryStore: 'diary', backupStore: 'backup', memoryRetrieval: 'mem' };
  const d18Ok = throwsOf(() => real.assertSeparateStorageDomain(domains));
  const d18Bad = [
    { ...domains, diaryStore: ' ' },
    { ...domains, diaryStore: 'mem' },
    { ...domains, backupStore: 'diary' },
  ].map((input) => throwsOf(() => real.assertSeparateStorageDomain(input)));
  check('D18 正控 两域分离且日记不在记忆检索里 ⇒ 通过;空域名／落进记忆检索／与备份同域 ⇒ 三种都**真报错**',
    d18Ok === null && d18Bad.every((m) => m !== null),
    `三种坏输入=${d18Bad.map(tag).join('/')}`);

  const noD18 = disableGuard(srcText, ANCHOR_D18);
  if (noD18 === srcText) {
    check('负控制③ 删掉 D18 守卫后必须变成静默通过', false, `变异失败：找不到原样锚 \`${ANCHOR_D18}\``);
  } else {
    const mutated = await loadVariant(noD18, 'd18');
    const threw = throwsOf(() => mutated.assertSeparateStorageDomain({ ...domains, backupStore: 'diary' }));
    check('负控制③ 删掉 D18 守卫后「备份与日记同域」必须变成静默通过', threw === null,
      `变异体 ⇒ ${threw === null ? '静默通过（真守卫）' : `仍报错（探针没生效）：${String(threw).slice(0, 40)}`}`);
  }

  // ─────────── 引文与行号对齐 ───────────
  const CITES = [
    [264, '**日记独立存储,不进入记忆系统的检索库。它有自己的存储域。**'],
    [271, '| 存储域 | 日记库 | **独立的加密存储** |'],
    [610, '| **作者** | **她** | **系统** |'],
    [612, '| **她可见吗** | 是 | **否** |'],
    [613, '| **参与推演吗** | 是 | **绝不** |'],
    [619, '> 备份**不进注入、不进检索、不影响任何状态**。'],
    [620, '> 从她的角度看,**这份东西不存在。**'],
  ];
  const misaligned = CITES.filter(([line, fragment]) => !(docLines[line - 1] ?? '').includes(fragment));
  check(`引文对齐 本件标注的 ${String(CITES.length)} 处「行号＋引文」必须与该行原文逐字对得上`,
    misaligned.length === 0,
    misaligned.length === 0 ? `全部对齐（${CITES.map(([line]) => `L${String(line)}`).join('／')}）`
      : `对不上：${misaligned.map(([line]) => `L${String(line)}`).join('／')}`);

  console.log(`[check-miss-diary7] 源码指纹 sha256_16=${fp}（app/src/core/diary/backup-invisibility.ts）`);
} catch (error) {
  console.error(`[check-miss-diary7] 前置不满足：${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 2;
}

if (typeof process.exitCode !== 'number' || process.exitCode === 0) {
  console.log(`[check-miss-diary7] failed=${String(failed)}`);
  process.exitCode = failed === 0 ? 0 : 1;
}
