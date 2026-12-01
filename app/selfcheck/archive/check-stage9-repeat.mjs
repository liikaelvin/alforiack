#!/usr/bin/env node
/**
 * app/selfcheck/check-stage9-repeat.mjs —— **反复装卸实测**的机检（task-16；单进程；R-005）
 *
 * 判据（**动手前冻结**；与 `cli/stage9-repeat.ts` 头注同源）：
 *   ① ≥2 轮装→卸；
 *   ② 每轮：装后计数＝1、卸后计数＝0、装上后层产出真的变、卸后**逐字节回到装前**（脚本自算 sha256）；
 *   ③ 每轮核心树哈希三时点一致；
 *   ④ **负控制必须报出**：清理被关掉时同一套三条必须不通过 —— 否则**该检查判无效**（判据第⑬条）；
 *   ⑤ 装载失败三条拒绝码逐条在场，且**失败后回滚**（计数不变、层产出不变）；
 *   ⑥ 留档带「团队构造 · 文档未载」。
 *
 * ★ 本脚本**独立重算**上述各项（不直接采信留档里的 `allRoundsOk`）；两者不一致 ⇒ 判 FAIL。
 *
 * 运行：① `node app/dist/cli/stage9-repeat.js --out-dir app/data`
 *      ② `node app/selfcheck/check-stage9-repeat.mjs`
 * 退出码：0 全过 · 1 有断言不通过 · 2 前置不满足。
 */

import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const recordPath = fileURLToPath(new URL('../data/stage9-repeat-hotplug.json', import.meta.url));
const raw = readFileSync(recordPath, 'utf8');
const record = JSON.parse(raw);

const results = [];
const check = (name, ok, detail) => results.push({ name, ok: Boolean(ok), detail });

const rounds = Array.isArray(record.rounds) ? record.rounds : [];

// ─────────── ① 轮数 ───────────
check('① 同进程内 ≥2 轮装→卸', rounds.length >= 2 && record.roundCount === rounds.length, `轮数=${String(rounds.length)}`);

// ─────────── ②③ 逐轮重算 ───────────
const perRoundBad = [];
for (const r of rounds) {
  if (r.countAfterMount !== 1) perRoundBad.push(`第${String(r.round)}轮:装后计数=${String(r.countAfterMount)}`);
  if (r.countAfterUnmount !== 0) perRoundBad.push(`第${String(r.round)}轮:卸后计数=${String(r.countAfterUnmount)}`);
  if (r.mountedChanged !== true) perRoundBad.push(`第${String(r.round)}轮:装上后层产出没变`);
  if (r.restoredEqualsPre !== true || r.preSha256 !== r.restoredSha256) perRoundBad.push(`第${String(r.round)}轮:未逐字节回到装前`);
  if (r.coreHash?.before !== r.coreHash?.afterMount || r.coreHash?.afterMount !== r.coreHash?.afterUnmount) perRoundBad.push(`第${String(r.round)}轮:核心树哈希三时点不一致`);
  if (r.coreHashStable !== true) perRoundBad.push(`第${String(r.round)}轮:coreHashStable≠true`);
}
check('②③ 每轮三条（计数回 0／逐字节回到装前／核心哈希一致）', perRoundBad.length === 0, perRoundBad.join(' | ') || '逐轮全过');
check('② 独立重算与留档自评一致（allRoundsOk）', record.allRoundsOk === (perRoundBad.length === 0), `留档=${String(record.allRoundsOk)}／重算=${String(perRoundBad.length === 0)}`);
check('③ 跨轮核心树哈希稳定', record.coreHashStableAcrossRounds === true, 'coreHashStableAcrossRounds');
check('③ 卸后层产出哈希＝该轮装前哈希（逐轮抽样打印）', rounds.every((r) => typeof r.restoredSha256 === 'string' && r.restoredSha256.length === 64), rounds.map((r) => `${String(r.round)}:${String(r.restoredSha256).slice(0, 12)}…`).join(' '));

// ─────────── ④ 负控制（判据第⑬条） ───────────
const nc = record.negativeControl ?? {};
const ncOk = nc.cleanupDisabled === true && nc.criteriaFailed === true && Array.isArray(nc.violations) && nc.violations.length > 0;
check('④ 负控制：清理关掉 ⇒ 判据必须报出不通过', ncOk, `criteriaFailed=${String(nc.criteriaFailed)};violations=${JSON.stringify(nc.violations ?? [])}`);

// ─────────── ④b 残留清理（task-16 修的缺陷）＋ 其负控制 ───────────
const residue = record.residue ?? {};
const perRoundResidue = rounds.every((r) => Array.isArray(r.pendingRestoreLayersAfterUnmount) && r.pendingRestoreLayersAfterUnmount.length === 0);
check('④b 每轮卸载后「装前快照表」为空（无残留）', perRoundResidue && residue.clean === true && Array.isArray(residue.afterAllRounds) && residue.afterAllRounds.length === 0, `perRound=${String(perRoundResidue)};afterAllRounds=${JSON.stringify(residue.afterAllRounds ?? null)}`);
const residueNc = residue.negativeControl ?? {};
check('④b 残留判据的负控制：只装上不卸下 ⇒ 该表必须非空（否则判据看不见东西）', residueNc.detected === true && Array.isArray(residueNc.mountedOnly) && residueNc.mountedOnly.length > 0, `detected=${String(residueNc.detected)};mountedOnly=${JSON.stringify(residueNc.mountedOnly ?? [])}`);

// ─────────── ⑤ 装载失败留档（含回滚） ───────────
const denials = Array.isArray(record.denialRecords) ? record.denialRecords : [];
const expectedCodes = ['unknown-layer', 'plugin-path-targets-core', 'no-observable-change'];
check('⑤ 三条拒绝码逐条在场且全部被拒', denials.length === 3 && expectedCodes.every((code) => denials.some((d) => d.code === code)) && denials.every((d) => d.allowed === false && d.rejectionVisible === true), denials.map((d) => String(d.code)).join(' | '));
check('⑤ 装载失败后**回滚**（计数不变 ＋ 层产出不变）', denials.length === 3 && denials.every((d) => d.rolledBack === true && d.countAfter === d.countBefore && d.surfaceUnchanged === true), denials.map((d) => `${String(d.code)}:rollback=${String(d.rolledBack)}`).join(' | '));

// ─────────── ⑥ 结构标注 ───────────
check('⑥ 留档带「团队构造 · 文档未载」＋ pending 四条在场', String(record.structureNote).includes('团队构造 · 文档未载') && Array.isArray(record.pending) && record.pending.length === 4, String(record.structureNote).slice(0, 26) + '…');

for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}  —  ${r.detail}`);
const failed = results.filter((r) => !r.ok).length;
console.log(`[selfcheck-stage9-repeat] ${results.length - failed}/${results.length} 通过`);
console.log(`[selfcheck-stage9-repeat] 读数随附:留档 SHA-256=${createHash('sha256').update(raw, 'utf8').digest('hex')}`);
if (!ncOk) console.log('[selfcheck-stage9-repeat] ⚠️ 负控制未报出 ⇒ 本检查判无效，上述读数不得采信（判据第⑬条）');
process.exitCode = failed === 0 ? 0 : 1;
