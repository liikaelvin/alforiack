#!/usr/bin/env node
/**
 * app/selfcheck/check-tomb.mjs —— **墓碑只读面机检**（`impl-tomb`；单进程；R-005）
 *
 * ## 判据（动手前冻结；依据＝本单给定口径＋逐字出处）
 * T1 **只读面＝恰两件**：`SWEEP_READ_SLOTS` ＝ `diaryBackup,body`（升序机读）；其余名字 `sweepRead` **一律拒**
 *    （`墓碑.md` L18「谁读它｜只有扫墓的人(用户)」／L27「系统自己一眼都不看」）。
 * T2 **面外无入口**：`对话／互动／复活` 逐个 `sweepRead` ⇒ 拒且带拒码（`刺激与接口.md` L437「只能干一件事:扫墓」）。
 * T3 **视图冻结**：`view` 写入抛错（`墓碑.md` L19「不能改」）。
 * T4 **未授予 ⇒ 无面**：链未走到门③ ⇒ `sweepRead` 全拒（不飞升 ⇒ 墓碑 0）。
 * T5 **告别＝占位**：`farewellPlaceholder()` 恒 `待接线（并入管理员动作入口）`＋`implemented:false`（**不实现真写**）。
 * T6 **写入口不增**：`app/src/adapters/ui-api.ts` 的 `WRITE_ACTIONS` 仍**恰 5**（机读原文，不信申报）。
 *
 * ## 负控制（**必须真报错**，否则对应判据判无效）
 * N1 **面上加「对话」⇒ 必 FAIL**：改 `SWEEP_READ_SLOTS` 数组 ⇒ T1／T2 必报错；
 * N2 **拆掉扫墓闸门 ⇒ 必 FAIL**：把 `checkAscendedAction` 调用点改成恒 `allowed:true` ⇒ T4 必报错。
 * 两条都由**真模块的编译产物**派生（不是另写一份对照实现）。
 *
 * 用法：`<node> app/selfcheck/check-tomb.mjs [--build <目录>]`（默认 `_tmp/impl-tomb/build`）
 * 退出码：0 通过 · 1 有断言不通过 · 2 前置不满足。
 */

import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const buildIndex = process.argv.indexOf('--build');
const buildDir = join(root, buildIndex === -1 ? '_tmp/impl-tomb/build' : process.argv[buildIndex + 1]);

/** 前置：用**同一份源码**编译到临时目录（**不碰 `app/dist`**：那是 rebuild-gate 的写域）。 */
function compile() {
  mkdirSync(buildDir, { recursive: true });
  const tsc = join(root, 'app', 'node_modules', 'typescript', 'lib', 'tsc.js');
  const run = spawnSync(process.execPath, [tsc, '-p', join(root, 'app', 'tsconfig.build.json'), '--outDir', buildDir, '--declaration', 'false', '--sourceMap', 'false'], {
    cwd: join(root, 'app'),
    stdio: 'ignore', // 不捕获子进程输出（沙箱下管道会 EPERM）⇒ 产物存在性另验
  });
  const emitted = join(buildDir, 'core', 'authority', 'tomb.js');
  let ok = true;
  try {
    ok = readFileSync(emitted, 'utf8').length > 0;
  } catch {
    ok = false;
  }
  if (!ok) {
    console.error(`[check-tomb] 前置不满足：编译未产出 ${emitted}（tsc status=${String(run.status)}）`);
    process.exit(2);
  }
  return emitted;
}

const emittedPath = compile();
const real = await import(pathToFileURL(emittedPath).href);

/** 走一次真闸门：门①→②→(冷却)→③（冷却值由调用方给 ⇒ 本档给 S，不自定模块默认值）。 */
function grantedAttempt(m) {
  const T = 1000;
  const S = 1800;
  const begin = m.beginAscension('管理员', T, S);
  const g1 = m.confirmAscension(begin.attempt, T + 1);
  const g2 = m.confirmAscension(g1.attempt, T + 2);
  return m.confirmAscension(g2.attempt, T + 2 + S, { subject: '甲', atEpochSeconds: T + 2 + S, reason: '想回滚', fields: ['冻结'] }).attempt;
}

const OFF_FACE = ['对话', '互动', '复活', '写日记备份'];
const fails = [];
let parsed = 0;
const record = (name, ok, detail) => {
  parsed += 1;
  if (!ok) fails.push(`${name} :: ${detail}`);
};
const check = (name, ok, detail) => record(name, ok, ok ? detail : `FAIL: ${detail}`);

/** 判据本体（**对任意模块求值** ⇒ 负控制复用；`m` 至少要提供同一组导出）。 */
export function evaluate(m, flow) {
  const out = [];
  const push = (name, ok, detail) => out.push(name, Boolean(ok), detail);
  const attempt = grantedAttempt(flow);

  // T1 只读面＝恰两件，且面外名字一律拒
  const slots = [...m.SWEEP_READ_SLOTS].sort().join(',');
  const inFace = m.SWEEP_READ_SLOTS.every((s) => m.sweepRead(attempt, s).decision.allowed === true);
  const outFace = OFF_FACE.every((s) => m.sweepRead(attempt, s).decision.allowed === false);
  push('T1 只读面＝恰两件（日记备份｜那具身体）', slots === 'body,diaryBackup' && inFace && outFace, `槽=${slots} 面内放行=${String(inFace)} 面外全拒=${String(outFace)}`);

  // T2 面外无入口：逐名给拒码
  const codes = OFF_FACE.map((s) => m.sweepRead(attempt, s).decision.code);
  push('T2 对话／互动／复活：逐个拒且带拒码', codes.every((c) => c === 'sweep-slot-not-on-face') && m.isOffFaceAction('复活') === true && m.isOffFaceAction('body') === false, `码=${codes.join('|')}`);

  // T3 视图冻结（写入抛错）
  const view = m.sweepRead(attempt, 'diaryBackup').view;
  let frozen = false;
  try {
    view.diaryBackup = 'x';
  } catch {
    frozen = true;
  }
  push('T3 视图冻结（墓碑不能改）', view !== undefined && 'tombstone' in view && frozen, `只读=${String(frozen)}`);

  // T4 未授予 ⇒ 无面（不为"许可"返回任何东西）
  const fresh = flow.beginAscension('管理员', 1000, 1800).attempt;
  const notGranted = OFF_FACE.concat([...m.SWEEP_READ_SLOTS]).every((s) => {
    const r = m.sweepRead(fresh, s);
    return r.decision.allowed === false && r.decision.code === 'not-ascended' && r.view === undefined;
  });
  push('T4 未授予 ⇒ 全拒（不飞升 ⇒ 墓碑 0）', notGranted, `未授予全拒=${String(notGranted)}`);

  // T5 告别＝占位（不实现真写）
  const f = m.farewellPlaceholder();
  push('T5 告别＝占位：待接线（并入管理员动作入口）', f.wiringState === '待接线（并入管理员动作入口）' && f.implemented === false && f.targetEntry === '管理员动作' && keys(f) === 'implemented,kind,reason,targetEntry,wiringState', `state=${f.wiringState} implemented=${String(f.implemented)} keys=${keys(f)}`);

  // T6 写入口不增
  let writes = -1;
  try {
    const text = readFileSync(join(root, 'app', 'src', 'adapters', 'ui-api.ts'), 'utf8');
    const match = /export const WRITE_ACTIONS[^=]*=\s*\[([^\]]*)\]/u.exec(text);
    writes = match === null ? -1 : (match[1].match(/'[^']+'/gu) ?? []).length;
  } catch {
    writes = -1;
  }
  push('T6 写入口仍恰 5 条（本单新增 0）', writes === 5, `WRITE_ACTIONS=${String(writes)}`);

  return out;
}

const keys = (value) => Object.keys(value).sort().join(',');

const flow = await import(pathToFileURL(join(buildDir, 'core', 'authority', 'ascension-flow.js')).href);
const results = evaluate(real, flow);
for (let i = 0; i < results.length; i += 3) {
  record(results[i], results[i + 1], results[i + 2]);
}

/** 负控制：从**真产物**派生改坏版；`evaluate` 必须报出对应 FAIL。 */
const realSource = readFileSync(emittedPath, 'utf8');
const negatives = [
  {
    name: 'N1 面上加「对话」（SWEEP_READ_SLOTS += 对话）⇒ T1／T2 必 FAIL',
    expect: 'T1',
    source: realSource.replace("'diaryBackup', 'body'", "'diaryBackup', 'body', '对话'"),
  },
  {
    name: 'N2 拆掉扫墓闸门（checkAscendedAction 恒 allowed）⇒ T4 必 FAIL',
    expect: 'T4',
    source: realSource.replace("if (!gate.allowed) {", 'if (false) {'),
  },
];

for (const [index, negative] of negatives.entries()) {
  if (negative.source === realSource) {
    console.error(`[check-tomb] 负控制无效：${negative.name} 的替换点未命中（正则在真产物上没生效）`);
    process.exit(2);
  }
  const file = join(buildDir, 'core', 'authority', `negative-${String(index + 1)}.mjs`); // 与真产物同目录 ⇒ 相对 import 照旧可解析
  writeFileSync(file, negative.source, 'utf8');
  const bad = await import(pathToFileURL(file).href);
  const badResults = evaluate(bad, flow);
  const failedNames = [];
  for (let i = 0; i < badResults.length; i += 3) {
    if (badResults[i + 1] === false) failedNames.push(badResults[i]);
  }
  const hit = failedNames.some((name) => name.startsWith(negative.expect));
  check(negative.name, hit, `该改坏版未报错 ⇒ 判据无效；实报=${failedNames.join('|')}`);
}

if (parsed === 0) {
  console.error('[check-tomb] 判据数=0 ⇒ 判无效（不真空 PASS）');
  process.exit(2);
}
for (const line of fails) {
  console.error(`[check-tomb] ${line}`);
}
console.log(`[check-tomb] 判据 ${String(parsed)} 条，失败 ${String(fails.length)} 条；产物=${emittedPath}`);
process.exit(fails.length === 0 ? 0 : 1);
