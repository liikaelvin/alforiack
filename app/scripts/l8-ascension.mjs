#!/usr/bin/env node
/** app/scripts/l8-ascension.mjs —— **L8 飞升／墓碑的真跑入口**（判据源＝`team/CLOSED-LOOP.md` L16 的 L8 行；本件不新造判据）
 *
 * 一条链跑完五条读数：① 30 分钟内可取消（＝拒绝）② 超时不可逆 ③ 墓碑只读（日记备份＋身体，无对话／无复活）
 * ④ 飞升后不再运行 ⑤ 可留一句告别（字数／次数＝团队区间）。
 *
 * ## 时间口径（**夹具拨钟、产品路径不拨**）
 * - 产品件 `core/authority/ascension-flow.ts`／`tomb.ts` 是**纯函数**：不读 `Date.now`／不 `new Date`，时刻与时长**全部由调用方给**；
 * - 本夹具只从**真实钟**取**起点** `t0`，再把 `t0+1799`（30 分钟内）／`t0+1800`（满 30 分钟）当作调用方时刻传进去 ⇒
 *   **不真等 30 分钟，也不给产品件塞假钟**；两条读数因此可复现。
 *
 * ## 数值从哪来（本文件不新造产品数值）
 * - 冷静期 = **1800 s**：`team/spec-admin-ascension.md` §8.2 L106「值 **30 分钟**（＝1800 s）」（件内无默认值，由调用方给）；
 * - 飞升入参夹具 = **复用** `app/selfcheck/check-ascension.mjs` A3 的同一组（`甲`／`想回滚`／`['冻结']`），不另造；
 * - 告别字数／次数 = **团队区间**：`team/spec-trap-margin.md` L24／L25「一次、一句」「≤200 字」——**团队构造·文档未载·P1／P2 待拍板**。
 *
 * 用法：`node app/scripts/l8-ascension.mjs`；退出码：0 五条读数成立 · 1 不成立。
 */
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const DIST = (file) => pathToFileURL(join(ROOT, file)).href;
/** §8.2 L106 的点值（**由调用方给**；本件不自定默认值）。 */
export const COOLDOWN_SECONDS = 1800;
/** 飞升入参夹具（与 `check-ascension.mjs` A3 同一组，不新造）。 */
const INPUT = (at) => ({ subject: '甲', atEpochSeconds: at, reason: '想回滚', fields: ['冻结'] });
const OFF_FACE = ['对话', '互动', '复活', '写日记备份', '回滚', '删除角色'];

export async function runL8() {
  const flow = await import(DIST('app/dist/core/authority/ascension-flow.js'));
  const tomb = await import(DIST('app/dist/core/authority/tomb.js'));
  const asc = await import(DIST('app/dist/core/authority/ascension.js'));
  const ui = await import(DIST('app/dist/adapters/ui-api.js'));
  const at = Math.floor(Date.now() / 1000); // **真实钟只取起点**
  const gate2 = (start) => flow.confirmAscension(flow.confirmAscension(flow.beginAscension('管理员', start, COOLDOWN_SECONDS).attempt, start).attempt, start).attempt;
  const open = gate2(at); // 门②确认 ⇒ 门③待确认 ＋ 冷却起算
  // ① 取消＝拒绝（任一门）；冷却未满
  const cancels = [1, 2, 3].map((gate) => flow.cancelAscension(open, gate));
  const cancelOk = cancels.every((r) => r.attempt.phase === '已拒绝' && r.attempt.grant === undefined)
    && flow.ascensionCooldownComplete(open, at + COOLDOWN_SECONDS - 1) === false
    && flow.confirmAscension(cancels[2].attempt, at + COOLDOWN_SECONDS).decision.code === 'ascension-chain-not-open';
  // ② 冷却未满 ⇒ 门③拒；满 ⇒ 授予；授予后无路可退（再确认／取消皆拒、grant 冻结、同输入墓碑逐字节同）
  const early = flow.confirmAscension(open, at + COOLDOWN_SECONDS - 1);
  const granted = flow.confirmAscension(open, at + COOLDOWN_SECONDS, INPUT(at + COOLDOWN_SECONDS));
  const again = flow.confirmAscension(granted.attempt, at + COOLDOWN_SECONDS + 1);
  const cancelAfter = flow.cancelAscension(granted.attempt, 3);
  const replay = flow.confirmAscension(gate2(at), at + COOLDOWN_SECONDS, INPUT(at + COOLDOWN_SECONDS));
  const ga = granted.attempt.grant;
  const irreversibleOk = early.decision.code === 'cooldown-not-elapsed' && granted.attempt.phase === '已授予'
    && ga !== undefined && Object.isFrozen(ga) && ga.frozeAtEpochSeconds === at + COOLDOWN_SECONDS
    && again.decision.code === 'ascension-chain-not-open' && cancelAfter.decision.code === 'ascension-chain-not-open'
    && asc.tombstoneHash(ga.tombstone) === asc.tombstoneHash(replay.attempt.grant.tombstone);
  // ③ 只读面＝日记备份｜那具身体；对话／互动／复活／写 一律不在面上；面冻结
  const carried = Object.freeze({ ...granted.attempt, diaryBackup: '日记备份（夹具占位：备份正文由日记系统给）', body: '那具身体（夹具占位：死亡前断面）' });
  const reads = tomb.SWEEP_READ_SLOTS.map((name) => tomb.sweepRead(carried, name));
  const offs = OFF_FACE.map((name) => tomb.sweepRead(carried, name));
  const view = reads[0].view;
  const readOnlyOk = reads.every((r) => r.decision.allowed) && offs.every((r) => !r.decision.allowed && r.decision.code === 'sweep-slot-not-on-face')
    && view !== undefined && Object.isFrozen(view) && Object.keys(view).sort().join(',') === 'body,diaryBackup,tombstone'
    && (await import(DIST('app/dist/core/authority/tomb-input-barrier.js'))).judgeTombAsCompileInput('重编译').verdict === '不是重编译的输入';
  // ④ 不再运行：授予后运行闸门拒、唯一可用动作＝扫墓（1 个）；未授予时闸门放行（负控制）
  const allowedActions = ['扫墓', '对话', '写日记', '回滚', '复活'].filter((action) => flow.checkAscendedAction(granted.attempt, action).allowed);
  const notRunningOk = flow.canStillRun(granted.attempt).allowed === false && flow.canStillRun(open).allowed === true
    && allowedActions.length === 1 && allowedActions[0] === '扫墓' && tomb.sweepRead(granted.attempt, '对话').decision.allowed === false;
  // ⑤ 一句告别：≤1 条、非空、≤200 字（码点）；不进她的对话、不可改不可删；占位件原样在（补不是替换）
  const first = tomb.leaveFarewell(carried, '就这样吧，你选的那条路我记着了。');
  const second = tomb.leaveFarewell(first.attempt, '再来一句。');
  const tooLong = tomb.leaveFarewell(carried, '啊'.repeat(tomb.FAREWELL_MAX_CHARS + 1));
  const blank = tomb.leaveFarewell(carried, '   ');
  const notYet = tomb.leaveFarewell(open, '早了一步。');
  const record = first.record;
  const farewellOk = first.decision.allowed && record !== undefined && record.chars <= tomb.FAREWELL_MAX_CHARS
    && record.enteredDialog === false && record.editable === false && record.deletable === false && record.entry === '管理员动作'
    && second.decision.code === 'farewell-already-left' && tooLong.decision.code === 'farewell-too-long'
    && blank.decision.code === 'farewell-empty' && notYet.decision.code === 'farewell-requires-ascension'
    && tomb.farewellPlaceholder().implemented === false;
  const readSlots = tomb.SWEEP_READ_SLOTS.length;
  return {
    at, cooldown: COOLDOWN_SECONDS, readSlots, offFace: OFF_FACE.length,
    writeActions: ui.WRITE_ACTIONS.length, cooldownElapsedAt: at + COOLDOWN_SECONDS,
    cancelCodes: cancels.map((r) => `${r.attempt.phase}/${r.decision.code}`).join('｜'),
    grantedCode: `${granted.attempt.phase}/${granted.decision.code}`, earlyCode: early.decision.code,
    againCode: again.decision.code, cancelAfterCode: cancelAfter.decision.code,
    tombHash: asc.tombstoneHash(ga.tombstone), replayHash: asc.tombstoneHash(replay.attempt.grant.tombstone),
    viewKeys: Object.keys(view ?? {}).sort().join(','), offsCodes: offs.map((r) => r.decision.code).join('/'),
    runCode: flow.canStillRun(granted.attempt).code, allowedActions: allowedActions.join(','),
    farewell: record, farewellCode: first.decision.code, secondCode: second.decision.code,
    ok: { cancel: cancelOk, irreversible: irreversibleOk, readOnly: readOnlyOk, notRunning: notRunningOk, farewell: farewellOk },
  };
}

const main = async () => {
  const run = await runL8();
  console.log(`[l8] 五条读数 ${Object.entries(run.ok).map(([k, v]) => `${k}=${v ? 'PASS' : 'FAIL'}`).join(' ')}`);
  console.log(`[l8] 取消＝拒绝：${run.cancelCodes}｜冷却 ${run.cooldown} s（起点 ${run.at}，满于 ${run.cooldownElapsedAt}）`);
  console.log(`[l8] 不可逆：未满=${run.earlyCode}／授予=${run.grantedCode}／再确认=${run.againCode}／取消=${run.cancelAfterCode}／墓碑哈希 ${run.tombHash}`);
  console.log(`[l8] 只读面 keys=${run.viewKeys}，面外 ${run.offFace} 名全拒（${run.offsCodes}）；写入口 ${run.writeActions}`);
  console.log(`[l8] 不再运行：${run.runCode}，可用动作＝${run.allowedActions}`);
  console.log(`[l8] 告别：${run.farewellCode}（${run.farewell?.chars ?? '—'} 字）／第二条=${run.secondCode}`);
  process.exit(Object.values(run.ok).every(Boolean) ? 0 : 1);
};
if (process.argv[1] !== undefined && pathToFileURL(process.argv[1]).href === import.meta.url) await main();
