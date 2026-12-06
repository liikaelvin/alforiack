#!/usr/bin/env node
/**
 * app/selfcheck/check-time-trace.mjs —— **时间贯穿·处处留痕（最小集）** 的机检（单进程·只读）
 *
 * 口径出处：`app/reports/time-rollback-design.md` §1（M＝`at`／`source`／`actor`／`prevFingerprint`）／
 * §2（① 链式指纹 ② 只增计数 ③ 外部锚）／§6 铁则 1–5；`team/spec-time-traceability.md` P-5／P-6／P-7。
 *
 * ## 判据（每步先断言"库载入成功"，否则判无效，不得真空 PASS —— DF-013）
 * - **A 只增锚点**：① 递增序列 ⇒ 锚点跟到最大；② 倒流 ⇒ **不推进、不回拨**（`advanceAnchor` 原样返回）；
 *   ③ 时刻非法（0／负数／NaN）⇒ **抛**，不发明时刻充当"没有时刻"。
 * - **B 处处留痕**：每条带 `atEpochSeconds`／`source`／`actor`／`prevFingerprint`／`entryHash`；
 *   首条 `prevFingerprint`＝创世链头；链头逐条相接；**追加不改旧数组**（不可变式）。
 * - **C 无回滚**：正常序列 ⇒ `detectRollback.rolledBack === false`。
 * - **D 本模块不读钟**（P-3：读钟只在事件入口恰一次）⇒ `time-trace.ts` 源码里
 *   `Date.now`／`new Date`／`performance.now`／`hrtime` 命中 **0**。
 *
 * ## 负控制（必须**真报错**；不报 ⇒ 本检查判无效）
 * - NC1 同一时刻位置改一个字节（时刻仍单调）⇒ 必报 **`chain-break`** 且指名第 1 条之后；
 * - NC2 把状态时间调回过去（时刻回退，链完好）⇒ 必报 **`time-rewind`**；
 * - NC3 状态条数 > 账本条数（账被截断／账条数回退）⇒ 必报 **`count-rewind`**；
 * - NC4 盘被回滚到锚之前（锚点被调向前）⇒ 必报 **`anchor-beyond-chain`**；
 * - NC5 账条数不变而链头对不上（局部篡改）⇒ 必报 **`chain-head-mismatch`**（与 NC3 处置不同，§2-②）。
 *
 * ## 只读（`check-all` 总闸只跑只读脚本）
 * 本文件**不写盘**、**不落任何文件**；被测对象＝`app/src/core/shared/time-trace.ts`（**源码直接跑**：
 * Node ≥ 22 的类型剥离；`app/dist/**` 由 `rebuild-gate` 统一重建，本单不重建）。
 *
 * 用法：`node app/selfcheck/check-time-trace.mjs [--root <app 目录>]`
 * 退出码：0 全过 · 1 有判据不过 · 2 前置不满足（库载入不了／解析数=0）。
 */

import { existsSync, readFileSync } from 'node:fs';
import { isAbsolute, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const appDir = fileURLToPath(new URL('../', import.meta.url));
const argOf = (flag) => {
  const index = process.argv.indexOf(flag);
  return index === -1 ? null : process.argv[index + 1];
};
const rootArg = argOf('--root');
const APP = rootArg === null ? appDir : isAbsolute(rootArg) ? rootArg : join(process.cwd(), rootArg);

const results = [];
const check = (name, ok, detail) => {
  results.push({ name, ok: Boolean(ok), detail: String(detail) });
};

/** 被测源码（判据 D 直读它；**不用被测文件自己的导出自证**）。 */
const SRC = join(APP, 'src', 'core', 'shared', 'time-trace.ts');
let source = '';
try {
  source = readFileSync(SRC, 'utf8');
} catch (error) {
  console.log(`FAIL  前置：读不到被测源码 ${SRC}（${String(error?.message ?? error)}）`);
  process.exitCode = 2;
}

/**
 * 载入被测模块：**优先 `app/dist`**（与运行同源，重建由 `rebuild-gate` 统一做）；
 * dist 尚未重建时退回**源码**（Node 原生类型剥离 ＋ 本单 `_tmp/impl-time-trace/ts-resolve-hook.mjs`
 * 把 `./x.js` 映射回 `./x.ts`——纯解析期补丁，不改任何落盘文件）。两者都载入不了 ⇒ 判无效。
 */
async function loadLibrary() {
  const dist = join(APP, 'dist', 'core', 'shared', 'time-trace.js');
  if (existsSync(dist)) return { lib: await import(pathToFileURL(dist).href), from: 'dist' };
  const hook = fileURLToPath(new URL('../../_tmp/impl-time-trace/ts-resolve-hook.mjs', import.meta.url));
  const { registerTsSpecifierFallback } = await import(pathToFileURL(hook).href);
  registerTsSpecifierFallback();
  return { lib: await import(pathToFileURL(SRC).href), from: 'src' };
}

if (source !== '') {
  const loaded = await loadLibrary();
  const lib = loaded.lib;
  const {
    GENESIS_CHAIN_HEAD,
    emptyTraceLedger,
    createTraceState,
    entryHashOf,
    appendTrace,
    advanceAnchor,
    appendAndAdvance,
    detectRollback,
  } = lib;
  check('前置 · 被测模块载入源（dist 优先，退回源码）', loaded.from === 'dist' || loaded.from === 'src', `载入自=${loaded.from};文件=${loaded.from === 'dist' ? join(APP, 'dist', 'core', 'world', 'time-trace.js') : SRC}`);

  // 前置：导出的判据面必须在场（少一个 ⇒ 判无效，不真空通过）。
  const surface = {
    GENESIS_CHAIN_HEAD,
    emptyTraceLedger,
    createTraceState,
    entryHashOf,
    appendTrace,
    advanceAnchor,
    appendAndAdvance,
    detectRollback,
  };
  const missing = Object.entries(surface)
    .filter(([, value]) => value === undefined)
    .map(([key]) => key);
  check('前置 · 判据面全部在场（解析数 > 0）', missing.length === 0 && typeof GENESIS_CHAIN_HEAD === 'string', `缺=${missing.join(',') || '无'};创世链头=${String(GENESIS_CHAIN_HEAD)}`);

  if (missing.length > 0) {
    for (const row of results) console.log(`${row.ok ? 'PASS' : 'FAIL'}  ${row.name}  —  ${row.detail}`);
    console.log('[check-time-trace] 前置不满足（判据面缺导出）');
    process.exitCode = 2;
  } else {
    // ─────────── 基准序列（**时刻全部由本脚本给**，被测模块不读钟） ───────────
    // HASH：口径逐字取自 `core/compile/fingerprint.ts`（本模块**零 import**，故由调用方注入，
    // 见 `time-trace.ts` 文件头「为什么链指纹函数是注入的」——INV-034／035 不许 world 反向 import 角色侧）。
    const { canonicalize, fnv1a64 } = await import(pathToFileURL(join(APP, 'src', 'core', 'shared', 'fingerprint.ts')).href);
    const HASH = { canonicalize, hashBody: fnv1a64 };
    check(
      '前置 · 注入的指纹函数对在场（口径与 shared/fingerprint.ts 同源）',
      typeof canonicalize === 'function' && typeof fnv1a64 === 'function' && fnv1a64('abc') !== fnv1a64('abd'),
      `canonicalize=${typeof canonicalize};fnv1a64=${typeof fnv1a64};敏感=${String(fnv1a64('abc') !== fnv1a64('abd'))}`,
    );
    const ANCHOR0 = 1_760_000_000;
    const SOURCE_WRITE = 'POST /init/confirm';
    const clean = [ANCHOR0 + 60, ANCHOR0 + 120, ANCHOR0 + 180];
    let ledger = emptyTraceLedger();
    let state = createTraceState(ANCHOR0);
    for (const at of clean) {
      const step = appendAndAdvance(HASH, ledger, state, { atEpochSeconds: at, source: SOURCE_WRITE, actor: '使用者' });
      ledger = step.ledger;
      state = step.state;
    }

    // ─────────── A 只增锚点 ───────────
    check(
      'A① 递增序列 ⇒ 锚点跟到最大时刻（只增）',
      state.lastAppliedAnchorAt === clean[clean.length - 1] && state.entryCount === clean.length,
      `锚点=${String(state.lastAppliedAnchorAt)};期望=${String(clean[clean.length - 1])};条数=${String(state.entryCount)}`,
    );
    const rewound = advanceAnchor(state, ANCHOR0 - 999);
    check(
      'A② 倒流 ⇒ 锚点不推进、不回拨（原样返回）',
      rewound.lastAppliedAnchorAt === clean[clean.length - 1] && rewound === state,
      `倒流后锚点=${String(rewound.lastAppliedAnchorAt)};原对象复用=${String(rewound === state)}`,
    );
    const illegal = [0, -1, Number.NaN];
    const refused = illegal.map((at) => {
      try {
        advanceAnchor(state, at);
        return 'no-throw';
      } catch {
        return 'threw';
      }
    });
    check('A③ 时刻非法（0／负／NaN）⇒ 抛（不发明时刻）', refused.every((item) => item === 'threw'), `取值=${illegal.map(String).join('/')};结果=${refused.join('/')}`);

    // ─────────── B 处处留痕 ───────────
    const fields = ledger.every(
      (entry) =>
        Number.isFinite(entry.atEpochSeconds) &&
        entry.source === SOURCE_WRITE &&
        entry.actor === '使用者' &&
        typeof entry.prevFingerprint === 'string' &&
        typeof entry.entryHash === 'string',
    );
    check('B① 每条带 at／source／actor／prevFingerprint／entryHash', fields && ledger.length === 3, `条数=${String(ledger.length)}`);
    const chained = ledger.every(
      (entry, index) => entry.prevFingerprint === (index === 0 ? GENESIS_CHAIN_HEAD : ledger[index - 1].entryHash),
    );
    check('B② 首条接创世链头、其后逐条相接', chained, `首条 prev=${String(ledger[0]?.prevFingerprint)};创世=${String(GENESIS_CHAIN_HEAD)}`);
    const recomputed = ledger.map((entry, index) =>
      entryHashOf(HASH, entry, index === 0 ? GENESIS_CHAIN_HEAD : ledger[index - 1].entryHash),
    );
    check(
      'B③ 链指纹可被独立重算（逐条 h_n 相等）',
      recomputed.every((hash, index) => hash === ledger[index].entryHash),
      `重算首条=${recomputed[0]};实存首条=${String(ledger[0]?.entryHash)}`,
    );
    const beforeAppend = ledger.length;
    const appended = appendTrace(HASH, ledger, { atEpochSeconds: ANCHOR0 + 240, source: SOURCE_WRITE, actor: '宿主' });
    check(
      'B④ 追加只增不改旧（不可变式）',
      ledger.length === beforeAppend && appended.ledger.length === beforeAppend + 1 && ledger !== appended.ledger,
      `旧数组长度=${String(ledger.length)}（应为 ${String(beforeAppend)}）;新数组长度=${String(appended.ledger.length)}`,
    );

    // ─────────── C 无回滚（正样本） ───────────
    const cleanVerdict = detectRollback(HASH, ledger, state);
    check(
      'C 正常序列 ⇒ 判定"无回滚"（不误报）',
      cleanVerdict.rolledBack === false && cleanVerdict.kind === 'none',
      `rolledBack=${String(cleanVerdict.rolledBack)};kind=${String(cleanVerdict.kind)}`,
    );

    // ─────────── D 本模块不读钟 ───────────
    const clockHits = source.match(/Date\.now|new Date|performance\.now|hrtime/gu) ?? [];
    check('D 本模块不读钟（读钟只在事件入口恰一次，P-3）', clockHits.length === 0, `命中=${String(clockHits.length)}${clockHits.length === 0 ? '' : `（${clockHits.join(',')}）`}`);

    // ─────────── 负控制：每一条都必须**真报错** ───────────
    const tampered = [ledger[0], { ...ledger[1], atEpochSeconds: ledger[1].atEpochSeconds + 1 }, ledger[2]];
    const nc1 = detectRollback(HASH, tampered, state);
    check(
      'NC1 · 同位置改一字节（链断）⇒ 必报 chain-break 且指名第 1 条之后',
      nc1.rolledBack === true && nc1.kind === 'chain-break' && nc1.atEntry === 1,
      `kind=${String(nc1.kind)};atEntry=${String(nc1.atEntry)};expected=${String(nc1.expected)};found=${String(nc1.found)}`,
    );

    const rewoundLedger = [...ledger, { ...appendTrace(HASH, ledger, { atEpochSeconds: ANCHOR0 + 120, source: SOURCE_WRITE, actor: '系统' }).entry }];
    const nc2 = detectRollback(HASH, rewoundLedger, state);
    check(
      'NC2 · 时刻回退（链完好）⇒ 必报 time-rewind',
      nc2.rolledBack === true && nc2.kind === 'time-rewind',
      `kind=${String(nc2.kind)};atEntry=${String(nc2.atEntry)};expected=${String(nc2.expected)};found=${String(nc2.found)}`,
    );

    const nc3 = detectRollback(HASH, ledger, { ...state, entryCount: state.entryCount + 2 });
    check(
      'NC3 · 账条数回退（计数倒退）⇒ 必报 count-rewind',
      nc3.rolledBack === true && nc3.kind === 'count-rewind',
      `kind=${String(nc3.kind)};expected=${String(nc3.expected)};found=${String(nc3.found)}`,
    );

    // NC5 与 NC4 **处置不同**（§2-②）：NC5＝只顾回滚账本、**没跟着改**链头（条数倒是改对了）；
    // NC4＝连链头都改对，只剩"锚点还停在未来"这一条能抓（§2-③「最贵的一招」）。
    const nc5 = detectRollback(HASH, [ledger[0], ledger[1]], { ...state, entryCount: 2, chainHead: ledger[0].entryHash });
    check(
      'NC5 · 计数已对齐而链头对不上（局部篡改）⇒ 必报 chain-head-mismatch',
      nc5.rolledBack === true && nc5.kind === 'chain-head-mismatch',
      `kind=${String(nc5.kind)};atEntry=${String(nc5.atEntry)};expected=${String(nc5.expected)};found=${String(nc5.found)}`,
    );

    // NC4：回滚者**把条数与链头都跟着改对**（只剩锚点还停在未来）⇒ 计数／链头两条都判"过"，由锚抓到。
    const forged = { ...state, entryCount: 2, chainHead: ledger[1].entryHash };
    const nc4 = detectRollback(HASH, [ledger[0], ledger[1]], forged);
    check(
      'NC4 · 盘被回滚到锚之前（链头／条数都改对了）⇒ 必报 anchor-beyond-chain',
      nc4.rolledBack === true && nc4.kind === 'anchor-beyond-chain',
      `kind=${String(nc4.kind)};expected=${String(nc4.expected)};found=${String(nc4.found)}`,
    );
  }
}

for (const row of results) console.log(`${row.ok ? 'PASS' : 'FAIL'}  ${row.name}  —  ${row.detail}`);
const failed = results.filter((row) => !row.ok).length;
console.log(`[check-time-trace] ${String(results.length - failed)}/${String(results.length)} 通过`);
if (typeof process.exitCode !== 'number' || process.exitCode === 0) process.exitCode = failed === 0 ? 0 : 1;
