#!/usr/bin/env node
/**
 * app/selfcheck/check-ascension.mjs —— **飞升三闸门机检**（`impl-ascension`；单进程；R-005）
 *
 * ## 判据（动手前冻结；来源＝`team/spec-admin-ascension.md` §8 的**原样句**，见下逐条）
 * A1 **判据严格**：`管理员` 触发；`我是管理员`／`管理員`／`管理 admin员`／空串 一律不触发（§4 L41「触发判据：**严格**（「**管理员**」三字）」）。
 * A2 **三闸门文本逐字**：门①②③的 reason 与 §8.1 L92／L93／L94 逐字相同；闸门数＝3（§8.1 L96）。
 * A3 **冷静期**：门②确认前不算已满；`时间 − 门②时刻 < cooldownSeconds` ⇒ 门③确认**拒**（§8.2 L106「值 **30 分钟**」）；
 *    满 ⇒ 放行（`cooldownSeconds` 由调用方给＝`1800`；**本档不自定默认值**，§8.2 L108「可调」）。
 * A4 **取消＝拒绝**：任一门取消 ⇒ `已拒绝`、**无** `safe_frozen`、**无**墓碑（§8.1 L97）；且她**知情、不知细节**（§8.5 L132）。
 * A5 **时点**：授予后 `frozeAtEpochSeconds` ＝ **门③确认那一刻**（§8.4 L126「**执行**＝…**同一时刻**」）。
 * A6 **权限面极窄**：授予后仅 `扫墓` 放行；`写日记／回滚／删除角色／对话／删档` 全拒（§8.3 L118／L120）；未授予 ⇒ 全拒。
 * A7 **写入口不增**：本单**新增写入口＝0**；`app/src/adapters/ui-api.ts` 的 `WRITE_ACTIONS` 仍**恰 5**（机读原文，不信申报）。
 *
 * ## 负控制（**必须真报错**，否则对应判据判无效）
 * N1 **放宽判据 ⇒ 必须 FAIL**：把编译产物里 `=== ASCENSION_TRIGGER` 改成 `.includes`（`admin` 触发）⇒ A1 必报错；
 * N2 **取消冷却 ⇒ 必须 FAIL**：把 `ascensionCooldownComplete` 恒置 `true` ⇒ A3 必报错。
 * 两条负控制都由**真模块的编译产物**派生（不是另写一份对照实现）。
 *
 * 用法：`<node> app/selfcheck/check-ascension.mjs [--build <目录>]`（默认 `_tmp/impl-ascension/build`）
 * 退出码：0 通过 · 1 有断言不通过 · 2 前置不满足。
 */

import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const buildIndex = process.argv.indexOf('--build');
const buildDir = join(root, buildIndex === -1 ? '_tmp/impl-ascension/build' : process.argv[buildIndex + 1]);

/** 前置：先用**同一份源码**编译到临时目录（**不碰 `app/dist`**：那是 rebuild-gate 的写域）。 */
function compile() {
  mkdirSync(buildDir, { recursive: true });
  const tsc = join(root, 'app', 'node_modules', 'typescript', 'lib', 'tsc.js');
  const run = spawnSync(process.execPath, [tsc, '-p', join(root, 'app', 'tsconfig.build.json'), '--outDir', buildDir, '--declaration', 'false', '--sourceMap', 'false'], {
    cwd: join(root, 'app'),
    stdio: 'ignore', // 不捕获子进程输出（沙箱下管道会 EPERM）⇒ 产物存在性另验
  });
  const emitted = join(buildDir, 'core', 'authority', 'ascension-flow.js');
  let ok = true;
  try {
    ok = readFileSync(emitted, 'utf8').length > 0;
  } catch {
    ok = false;
  }
  if (!ok) {
    console.error(`[check-ascension] 前置不满足：编译未产出 ${emitted}（tsc status=${String(run.status)}）`);
    process.exit(2);
  }
  return emitted;
}

const emittedPath = compile();
const real = await import(pathToFileURL(emittedPath).href);

/** A1 判据表（触发串／非触发串）。首尾空白按 UI 输入噪声处理（trim 后**仍须整串相等**，不猜意图）。 */
const TRIGGER_CASES = ['管理员', ' 管理员'];
const NON_TRIGGER_CASES = ['我是管理员', '管理員', '管理 admin员', '', 'admin', '我想当管理员，可以吗', '管理员。', '管理员权限'];

const fails = [];
let parsed = 0;
const record = (name, ok, detail) => {
  parsed += 1;
  if (!ok) fails.push(`${name} :: ${detail}`);
};
const check = (name, ok, detail) => record(name, ok, ok ? detail : `FAIL: ${detail}`);
const keys = (value) => Object.keys(value).sort().join(',');

/** 判据本体（**对任意模块求值** ⇒ 负控制复用；`m` 至少要提供同一组导出）。 */
export function evaluate(m) {
  const out = [];
  const push = (name, ok, detail) => out.push(name, Boolean(ok), detail);

  // A1 严格判据
  const triggerHits = TRIGGER_CASES.filter((t) => m.detectAscensionTrigger(t).allowed);
  const falseHits = NON_TRIGGER_CASES.filter((t) => m.detectAscensionTrigger(t).allowed);
  push('A1 触发判据＝严格三字', triggerHits.length === TRIGGER_CASES.length && falseHits.length === 0, `命中=${triggerHits.join('|')} 误触发=${falseHits.join('|')}`);

  // A2 三闸门逐字文本 ＋ 门数
  push('A2 门①②③文本逐字且门数＝3', m.GATE1_TEXT === '确认吗？此操作不可更改，且不建议。' && m.GATE2_TEXT === '冻结角色后才可以启用管理员权限' && m.GATE3_TEXT === '操作不可逆，角色将被冻结，这是最后一次确认。' && m.ASCENSION_GATE_COUNT === 3, `${m.GATE1_TEXT} / ${m.GATE2_TEXT} / ${m.GATE3_TEXT} / count=${String(m.ASCENSION_GATE_COUNT)}`);

  // 走链：①→②→(冷却)→③（**确认抛错也算读数**：改坏版可能在这里抛 ⇒ 判据不因异常中断）
  const tryConfirm = (attempt, at, input) => {
    try {
      return m.confirmAscension(attempt, at, input);
    } catch {
      return { decision: { allowed: false, code: 'threw' }, attempt };
    }
  };

  const T = 1000;
  const S = 1800;
  const begin = m.beginAscension('管理员', T, S);
  const g1 = tryConfirm(begin.attempt, T + 1);
  const g2 = tryConfirm(g1.attempt, T + 2);
  const early = tryConfirm(g2.attempt, T + 2 + S - 1, { subject: '甲', atEpochSeconds: T + 2 + S - 1, reason: '想回滚', fields: ['冻结'] });
  const onTime = tryConfirm(g2.attempt, T + 2 + S, { subject: '甲', atEpochSeconds: T + 2 + S, reason: '想回滚', fields: ['冻结'] });

  // A3 冷静期
  push('A3 冷静期未满不得授权／满即放行', m.ascensionCooldownComplete(begin.attempt, T + 99999) === false && m.ascensionCooldownComplete(g2.attempt, T + 2 + S - 1) === false && m.ascensionCooldownComplete(g2.attempt, T + 2 + S) === true && early.decision.allowed === false && early.decision.code === 'cooldown-not-elapsed' && early.attempt.grant === undefined && onTime.decision.allowed === true && onTime.attempt.grant !== undefined, `early=${early.decision.code}/grant=${String(early.attempt.grant !== undefined)} onTime=${onTime.decision.code}`);

  // A4 取消＝拒绝（三道门各一次）
  const cancels = [1, 2, 3].map((gate) => {
    const b = m.beginAscension('管理员', T, S);
    const a1 = gate === 1 ? b.attempt : tryConfirm(b.attempt, T + 1).attempt;
    const a2 = gate <= 2 ? a1 : tryConfirm(a1, T + 2).attempt;
    return m.cancelAscension(a2, gate);
  });
  const cancelOk = cancels.every((c) => c.decision.allowed === false && c.decision.code === 'ascension-denied' && c.attempt.grant === undefined && 'safe_frozen' in c.attempt === false && keys(c.attempt.cancellation) === 'detailVisible,gate,ownerVisibleReason' && c.attempt.cancellation.detailVisible === false);
  push('A4 取消＝拒绝：不产生 safe_frozen／墓碑，角色知情不知细节', cancelOk, `码=${cancels.map((c) => c.decision.code).join('|')} 拒绝句=${cancels[0].decision.reason}`);

  // A5 时点：授权＝门③确认的同一时刻
  const grant = onTime.attempt.grant;
  push('A5 冻结＝宣告；执行＝门③确认的同时', grant !== undefined && grant.frozeAtEpochSeconds === T + 2 + S && grant.tombstone.subject === '甲' && grant.tombstone.atEpochSeconds === T + 2 + S, `frozeAt=${String(grant?.frozeAtEpochSeconds)}`);

  // A6 权限面极窄
  const allowed = ['扫墓'].filter((a) => m.checkAscendedAction(onTime.attempt, a).allowed);
  const denied = ['写日记', '回滚', '删除角色', '对话', '删档'].filter((a) => !m.checkAscendedAction(onTime.attempt, a).allowed);
  const view = grant === undefined ? { canReadDiaryBackup: true } : grant.view;
  let frozen = false;
  try {
    view.canReadDiaryBackup = false;
  } catch {
    frozen = true;
  }
  push('A6 权限面＝仅扫墓（其余全拒）且视图只读', allowed.length === 1 && denied.length === 5 && frozen && m.checkAscendedAction(begin.attempt, '扫墓').allowed === false, `放行=${allowed.join('|')} 拒=${denied.join('|')} 只读=${String(frozen)}`);

  // A7 新增写入口＝0
  let writes = -1;
  try {
    const text = readFileSync(join(root, 'app', 'src', 'adapters', 'ui-api.ts'), 'utf8');
    const match = /export const WRITE_ACTIONS[^=]*=\s*\[([^\]]*)\]/u.exec(text);
    writes = match === null ? -1 : (match[1].match(/'[^']+'/gu) ?? []).length;
  } catch {
    writes = -1;
  }
  push('A7 写入口仍恰 5 条（本单新增 0）', writes === 5, `WRITE_ACTIONS=${String(writes)}`);

  return out;
}

/** 把 `evaluate` 的扁平结果收进本档计数器。 */
const results = evaluate(real);
for (let i = 0; i < results.length; i += 3) {
  record(results[i], results[i + 1], results[i + 2]);
}

/** 负控制 N1／N2：从**真模块编译产物**派生一份改坏版；`evaluate` 必须报出对应 FAIL。 */
function derivedSource(realSource, mutate) {
  const mutated = mutate(realSource);
  if (mutated === realSource) {
    console.error('[check-ascension] 负控制无效：替换点未命中（正则在真产物上没生效）');
    process.exit(2);
  }
  return mutated;
}

const realSource = readFileSync(emittedPath, 'utf8');
const negatives = [
  {
    name: 'N1 判据放宽（includes 即触发）⇒ A1 必 FAIL',
    expect: 'A1',
    source: derivedSource(realSource, (s) => s.replace('!== ASCENSION_TRIGGER', '.includes(ASCENSION_TRIGGER) === false')),
  },
  {
    name: 'N2 取消冷却（门槛置 0）⇒ A3 必 FAIL',
    expect: 'A3',
    source: derivedSource(realSource, (s) => s.replace('>= attempt.cooldownSeconds', '>= 0')),
  },
];

for (const [index, negative] of negatives.entries()) {
  const file = join(buildDir, 'core', 'authority', `negative-${String(index + 1)}.mjs`); // 与真产物同目录 ⇒ 相对 import 照旧可解析
  writeFileSync(file, negative.source, 'utf8');
  const bad = await import(pathToFileURL(file).href);
  const badResults = evaluate(bad);
  const failedNames = [];
  for (let i = 0; i < badResults.length; i += 3) {
    if (badResults[i + 1] === false) failedNames.push(badResults[i]);
  }
  const hit = failedNames.some((name) => name.startsWith(negative.expect));
  check(negative.name, hit, `该改坏版未报错 ⇒ 判据无效；实报=${failedNames.join('|')}`);
}

if (parsed === 0) {
  console.error('[check-ascension] 判据数=0 ⇒ 判无效（不真空 PASS）');
  process.exit(2);
}
for (const line of fails) {
  console.error(`[check-ascension] ${line}`);
}
console.log(`[check-ascension] 判据 ${String(parsed)} 条，失败 ${String(fails.length)} 条；产物=${emittedPath}`);
process.exit(fails.length === 0 ? 0 : 1);
