#!/usr/bin/env node
/**
 * app/scripts/check-support-extension.mjs —— **支持库扩展点 S1／S2 证据脚本**（本单）
 *
 * ## 它证明什么
 * - **正向（S1）**：两个层次
 *   1. **测试条目**（`extensible: true`，id `S99`，只在测试里构造）＋内存计数 handler：
 *      `registerSupportEntries(fakeMain, …)` 登记成功、假调度表出现 `S99`；真 `createMain` pump 后 handler 真跑一次。
 *   2. **真实模块**〔TASK-SUPPORT-GAPS·H1〕：生产 `SUPPORT_BINDINGS` 里的 **T2 生命周期模块**（目录 `S07`）——
 *      同一套登记后，真 `createMain` 的分派表里出现 `lifecycle`，pump 一条 `trigger=app.open` 的 `turn.open`
 *      ⇒ 它的 handle 真写了自己的片区（`cache:lifecycle`）。
 * - **负向（S2）**：缺 binding／未知 id／重复 binding／空 `on`／`handle` 不是函数／非扩展点条目被绑定／
 *   `main.register` 自己抛／**同一模块两条 binding** —— **全部抛**，且错误消息里带**条目 id**。
 *
 * ## 边界
 * - `S99` 与测试 handler **只在测试里构造**，不写进生产目录（`support-catalog.ts` 仍是 54 条）；
 * - 生产绑定 `SUPPORT_BINDINGS` **恰一条**＝目录 `S07`（T2 生命周期）；本脚本断言这一条，防"悄悄多绑一条"；
 * - 隔离副本落 `_tmp/support-extension/**`，不碰 `app/runtime/**`、不碰 `app/data/**`；
 * - 读 `app/dist`（构建产物须先 `tsc -p app/tsconfig.build.json`，与 `check-dist-sync` 同口径）。
 *
 * 用法：`node app/scripts/check-support-extension.mjs`；末行 `SUPPORT-EXTENSION PASS/FAIL`；exit 0/1。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const DIST = path.join(ROOT, 'app', 'dist');
const TMP = path.join(ROOT, '_tmp', 'support-extension');
const load = (rel) => import(pathToFileURL(path.join(DIST, rel)).href);
const check = (ok, message) => { if (!ok) throw new Error(message); };

/** 测试用目录条目（只在测试里构造；不写进生产目录）。 */
const TEST_ENTRY = Object.freeze({
  id: 'S99',
  class: 'dispatch',
  trigger: '测试用：pump 一条 turn.open',
  calls: ['handle'],
  order: 'sync',
  landsAt: null,
  consumedBy: ['pump'],
  lifetime: '—',
  check: '—',
  anchor: { file: 'app/src/core/main-run.ts', text: 'function registerModule(rt: MainRuntime, module: RegisteredModule): void {', line: 181 },
  extensible: true,
});

/** 与目录对着干的条目（没有 `extensible: true`，用来证明「历史动作不许走扩展点」）。 */
const NON_EXTENSIBLE_ENTRY = Object.freeze({ ...TEST_ENTRY, extensible: undefined });

/** 造一个测试用模块；`counter` 记账 handler 跑了几次。 */
const moduleOf = (counter) => ({
  id: 'S99',
  on: ['turn.open'],
  requires: [],
  provides: [],
  handle: () => { counter.calls += 1; return {}; },
});

/** 期望「启动即拒」，并核对错误消息里带条目 id。 */
const expectThrows = (label, id, run) => {
  try {
    run();
  } catch (error) {
    const text = error instanceof Error ? error.message : String(error);
    check(text.includes(id), `负向「${label}」抛了，但消息里没有条目 id「${id}」：${text}`);
    return text;
  }
  return check(false, `负向「${label}」没有抛（应当启动即拒）`);
};

let failed = false;
try {
  const { registerSupportEntries, SUPPORT_BINDINGS } = await load('core/support-dispatch.js');
  const { createMain } = await load('core/main.js');
  const { createDiskCachePort } = await load('core/cache/disk-port.js');
  const { SUPPORT_ACTIONS } = await load('core/support-catalog.js');
  const { LIFECYCLE_MODULE_ID } = await load('core/lifecycle.js');

  // ── 正向 0：生产绑定＝恰一条 S07（T2 生命周期），模块 id 与目录对得上 ──
  check(Array.isArray(SUPPORT_BINDINGS) && SUPPORT_BINDINGS.length === 1, `生产绑定应恰 1 条，实际 ${String(SUPPORT_BINDINGS.length)}`);
  check(SUPPORT_BINDINGS[0].id === 'S07' && SUPPORT_BINDINGS[0].module.id === LIFECYCLE_MODULE_ID,
    `生产绑定应是 S07→${LIFECYCLE_MODULE_ID}，实际 ${String(SUPPORT_BINDINGS[0].id)}→${String(SUPPORT_BINDINGS[0].module.id)}`);
  check(typeof SUPPORT_BINDINGS[0].note === 'string' && SUPPORT_BINDINGS[0].note !== '', '生产绑定要带 wiring() 报告用的 note');

  // ── 正向 1：假 main（证明登记动作与登记结果） ──
  const fake = { calls: [], table: {} };
  const fakeMain = {
    register(module) {
      fake.calls.push(module);
      for (const id of module.on) (fake.table[id] ??= []).push(module.id);
    },
  };
  const fakeOut = registerSupportEntries(fakeMain, [{ id: 'S99', module: moduleOf({ calls: 0 }) }], [TEST_ENTRY]);
  check(fake.calls.length === 1, `假 main 的 register 应被调用 1 次，实际 ${String(fake.calls.length)}`);
  check((fake.table['turn.open'] ?? []).includes('S99'), `假调度表里应出现 S99，实际 ${JSON.stringify(fake.table)}`);
  check(fakeOut.registered.length === 1 && fakeOut.registered[0] === 'S99', `registered 应为 ['S99']，实际 ${JSON.stringify(fakeOut.registered)}`);

  // ── 正向 1b：真模块（生产绑定）也走同一条路：假 main 的调度表里出现 lifecycle ──
  const realFake = { calls: [], table: {} };
  const realOut = registerSupportEntries({
    register(module) {
      realFake.calls.push(module);
      for (const id of module.on) (realFake.table[id] ??= []).push(module.id);
    },
  }, SUPPORT_BINDINGS);
  check(realOut.registered.length === 1 && realOut.registered[0] === 'S07', `生产绑定登记应得 ['S07']，实际 ${JSON.stringify(realOut.registered)}`);
  check(realFake.calls.length === 1 && realFake.calls[0].id === LIFECYCLE_MODULE_ID, `假 main 应登记 ${LIFECYCLE_MODULE_ID} 一次`);
  check((realFake.table['turn.open'] ?? []).includes(LIFECYCLE_MODULE_ID), `假调度表 turn.open 里应有 ${LIFECYCLE_MODULE_ID}，实际 ${JSON.stringify(realFake.table)}`);

  // ── 正向 1c：`triggers.lifecycle === false` 的旧语义（关掉＝不登记、也不进报告面） ──
  const off = registerSupportEntries({ register() { throw new Error('关掉时不该登记'); } }, SUPPORT_BINDINGS, SUPPORT_ACTIONS, { lifecycle: false });
  check(off.registered.length === 0 && off.active.length === 0, `lifecycle:false 应不登记，实际 registered=${JSON.stringify(off.registered)}`);

  // ── 正向 2：真 createMain（最小 deps）＋ pump 一条信号，handler 真跑 ──
  fs.rmSync(TMP, { recursive: true, force: true });
  fs.mkdirSync(path.join(TMP, 'run'), { recursive: true });
  fs.mkdirSync(path.join(TMP, 'cache'), { recursive: true });
  const cacheRoot = path.join(TMP, 'cache');
  const cursorFile = path.join(TMP, 'run', 'cursor.json');
  const FIXED_NOW = 1_800_000_000;
  const clock = { now: () => ({ __kind: 'timestamp', epochSeconds: FIXED_NOW }) };
  const main = createMain({ clock, cache: createDiskCachePort({ root: cacheRoot }), cacheRoot, cursorFile, stepTrace: null });
  const counter = { calls: 0 };
  registerSupportEntries(main, [{ id: 'S99', module: moduleOf(counter) }], [TEST_ENTRY]);
  // 真模块：同一次建库里再登记生产绑定，然后 pump 一条 trigger=app.open 的 turn.open，让它真写片区
  registerSupportEntries(main, SUPPORT_BINDINGS);
  check((main.dispatchTable()['turn.open'] ?? []).includes(LIFECYCLE_MODULE_ID), `真 main 分派表 turn.open 里应有 ${LIFECYCLE_MODULE_ID}，实际 ${JSON.stringify(main.dispatchTable()['turn.open'])}`);
  check((main.dispatchTable()['turn.open'] ?? []).includes('S99'), `真 main 分派表的 turn.open 里应出现 S99，实际 ${JSON.stringify(main.dispatchTable()['turn.open'])}`);
  main.enqueue({ id: 'turn.open', trigger: 'app.open', roundAt: FIXED_NOW });
  const report = await main.pump({ roundAt: FIXED_NOW });
  check(report.stopped === 'drained', `pump 应正常抽干，实际 stopped=${report.stopped}：${report.error ?? ''}`);
  check(counter.calls === 1, `测试 handler 应真跑 1 次，实际 ${String(counter.calls)}`);
  check(main.cache.read(LIFECYCLE_MODULE_ID) !== null, `真模块 handle 应写了自己的片区 ${LIFECYCLE_MODULE_ID}（pump 后不该是空）`);
  check((main.dispatchTable()['turn.open'] ?? []).filter((id) => id === LIFECYCLE_MODULE_ID).length === 1, `同一件活只许登记一次：turn.open 上 ${LIFECYCLE_MODULE_ID} 出现次数应恰 1`);

  // ── 负向（S2）：全部启动即拒，消息带条目 id ──
  const noop = { register() { /* 不该被调用 */ } };
  const negatives = [
    ['缺 binding', 'S99', () => registerSupportEntries(noop, [], [TEST_ENTRY])],
    ['未知 id', 'S98', () => registerSupportEntries(noop, [{ id: 'S98', module: moduleOf({ calls: 0 }) }], [TEST_ENTRY])],
    ['重复 binding', 'S99', () => registerSupportEntries(noop, [
      { id: 'S99', module: moduleOf({ calls: 0 }) },
      { id: 'S99', module: moduleOf({ calls: 0 }) },
    ], [TEST_ENTRY])],
    ['空 on', 'S99', () => registerSupportEntries(noop, [{ id: 'S99', module: { ...moduleOf({ calls: 0 }), on: [] } }], [TEST_ENTRY])],
    ['handle 不是函数', 'S99', () => registerSupportEntries(noop, [{ id: 'S99', module: { ...moduleOf({ calls: 0 }), handle: 42 } }], [TEST_ENTRY])],
    ['非扩展点条目被绑定', 'S99', () => registerSupportEntries(noop, [{ id: 'S99', module: moduleOf({ calls: 0 }) }], [NON_EXTENSIBLE_ENTRY])],
    ['main.register 自己抛', 'S99', () => registerSupportEntries({ register() { throw new Error('模块 id 重复登记'); } }, [{ id: 'S99', module: moduleOf({ calls: 0 }) }], [TEST_ENTRY])],
    // 〔H4〕同一模块对象被两条 binding 绑住（两个不同条目）⇒ 第二条 register 抛，错误要能定位到条目
    ['同一模块两条 binding', 'S99', () => {
      const shared = moduleOf({ calls: 0 });
      const seen = new Set();
      registerSupportEntries({
        register(module) {
          if (seen.has(module.id)) throw new Error('模块 id 重复登记');
          seen.add(module.id);
        },
      }, [{ id: 'S99', module: shared }, { id: 'S07', module: shared }], [...SUPPORT_ACTIONS, TEST_ENTRY]);
    }],
  ];
  for (const [label, id, run] of negatives) {
    const text = expectThrows(label, id, run);
    console.log(`  NEG OK ${label}：${text.slice(0, 100)}`);
  }

  console.log(`  POS 假 main：register 调用=1；调度表 turn.open=${JSON.stringify(fake.table['turn.open'])}`);
  console.log(`  POS 真 createMain：dispatchTable=${JSON.stringify(main.dispatchTable()['turn.open'])}；pump stopped=${report.stopped}；handler 次数=${String(counter.calls)}；lifecycle 片区已写=${String(main.cache.read(LIFECYCLE_MODULE_ID) !== null)}`);
  console.log(`  POS 生产绑定：${JSON.stringify(SUPPORT_BINDINGS.map((b) => `${b.id}→${b.module.id}`))}`);
} catch (error) {
  failed = true;
  console.error(`[support-extension] FAIL：${error instanceof Error ? error.message : String(error)}`);
}
console.log(failed ? 'SUPPORT-EXTENSION FAIL' : 'SUPPORT-EXTENSION PASS');
process.exitCode = failed ? 1 : 0;
