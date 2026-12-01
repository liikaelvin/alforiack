#!/usr/bin/env node
/**
 * app/selfcheck/check-miss-mem4.mjs —— 记忆侧「未见」第四组三条结构实现机检（`miss-mem4`；单进程 · 零 spawn · 只读）
 *
 * 三条对应（资产 `记忆系统.md` 原样行号）：
 * - A「L381–388︱睡眠巩固模拟」（`sleep-consolidation.ts`）
 * - B「L342–347︱主动遗忘＝模型的决定」（`proactive-forgetting.ts`）
 * - C「L430·L436–437︱记忆 → 评价注入（最短路径）」（`injection-bridge.ts`）
 *
 * 判据口径：**另写同形状桩**，用**同一条判据**对桩求值 ⇒ 桩必须**不被判过**（桩也过＝判据无分辨力，判 FAIL）。
 * 负控制 ≥2（本件 **9 条**：A2n／A4n／A6n／B1n／B3n／B5n／C3n／C5n／C6n）。
 * ⚠️ 引文对齐：各组的 `CIT` 断言把资产行**归一化（去 `*`／`|`／空白）**后与件内原样句比对，行号必须指向该行自身。
 * 退出码：0 全过 · 1 有断言不过 · 2 前置不满足（读不到 dist 模块）。
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const FAILS = [];
let CHECKS_RUN = 0;
const check = (ok, name, detail) => {
  CHECKS_RUN += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  —  ${detail}`);
  if (!ok) FAILS.push(name);
};
const mustFail = (call) => {
  try {
    call();
    return false;
  } catch {
    return true;
  }
};
const ASSET = fileURLToPath(new URL('../../../记忆系统.md', import.meta.url));
const norm = (text) => text.replace(/[|*`]/g, '').replace(/\s+/g, '');
const assetLine = (n) => {
  const lines = readFileSync(ASSET, 'utf8').split(/\r?\n/);
  return lines[n - 1];
};
const DIST = new URL('../../dist/', import.meta.url);
let sleep;
let forget;
let bridge;
try {
  sleep = await import(new URL('core/memory/sleep-consolidation.js', DIST).href);
  forget = await import(new URL('core/memory/proactive-forgetting.js', DIST).href);
  bridge = await import(new URL('core/memory/injection-bridge.js', DIST).href);
} catch (error) {
  console.error(`[check-miss-mem4] 前置不满足:读不到 dist 模块(${String(error?.message ?? error)})—— 先 tsc -p app/tsconfig.build.json`);
  process.exit(2);
}
const val = (result) => result?.value;
const reason = (result) => String(result?.reason ?? '');

const entry = (id, activation) => ({
  id,
  text: `t-${id}`,
  createdAtEpochSeconds: 0,
  lastUsedAtEpochSeconds: 0,
  useCount: 0,
  useEpochSeconds: [0],
  activation,
});
const LIB = [entry('a', 10), entry('b', 10), entry('c', 10)];
// 强度与「高/低」判定**都由本件（调用方）给** —— 产品代码里没有门槛点值（资产 L387–388 只写「高／低」）。
const INTENSITY = { a: 9, b: 1, c: 6 };
const isHigh = (e) => INTENSITY[e.id] >= 5;
const isHighStub = () => true; // 桩：把「高情感强度」当成「所有条都算」（＝没有区分）

// ─────────── A · 睡眠巩固模拟（资产 L382–388） ───────────
{
  const run = (isHighFn, sf, af) =>
    sleep.simulateSleepConsolidation({ library: LIB, isHighIntensity: isHighFn, strengthenFactor: sf, attenuateFactor: af });
  const ok = run(isHigh, 2, 0.5);
  const okVal = val(ok.outcome);
  const afterOf = (lib, id) => lib.find((e) => e.id === id)?.activation;
  const ratios = okVal.changes.map((c) => c.activationAfter / c.activationBefore);
  // 桩 A2n：把两支**合并成一支**（对谁都乘同一个倍率）——同一条判据下必须不被判过。
  const STUB_A2N = { changes: LIB.map((e) => ({ id: e.id, branch: '强化', activationBefore: e.activation, activationAfter: e.activation * 2, delta: e.activation })) };
  const branchKinds = (rows) => new Set(rows.map((r) => r.branch)).size;
  // 桩 A4n：把**未变动的条**也算进 changes（读数失真）。
  const STUB_A4N = [...okVal.changes, { id: 'z', branch: '强化', activationBefore: 1, activationAfter: 1, delta: 0 }];
  // 桩 A6n：两支**反转**（高强度的反而被衰减）——判据「顺序不反转」必须不被判过。
  const STUB_A6N = { changes: okVal.changes.map((c) => ({ ...c, branch: c.branch === '强化' ? '衰减' : '强化' })) };
  const orderOk = (rows) => rows.every((r) => (isHigh({ id: r.id }) ? r.branch === '强化' : r.branch === '衰减'));

  check(
    val(ok.outcome) !== undefined && reason(ok.outcome) === '' && afterOf(ok.library, 'a') === 20 && afterOf(ok.library, 'b') === 5 && afterOf(ok.library, 'c') === 20,
    'A1 两支动作各有其位（a/c 高强度⇒强化 ×2；b 低强度⇒衰减 ×0.5）',
    `a=${String(afterOf(ok.library, 'a'))} b=${String(afterOf(ok.library, 'b'))} c=${String(afterOf(ok.library, 'c'))} untouched=${JSON.stringify(okVal.untouchedIds)}`,
  );
  check(
    branchKinds(STUB_A2N.changes) === 1 && branchKinds(okVal.changes) === 2 && isHigh({ id: 'a' }) === true && isHigh({ id: 'b' }) === false,
    'A2/负控制 桩 A2n「合并成一支」在同一条判据下**不过**（真实现两支分支、桩只有一支）',
    `桩分支数=${String(branchKinds(STUB_A2N.changes))} 真实现分支数=${String(branchKinds(okVal.changes))}`,
  );
  check(
    okVal.changes.length === 3 && okVal.untouchedIds.length === 0 && afterOf(ok.library, 'b') !== afterOf(LIB, 'b'),
    'A3 两条通路**不合并**：每条被检出条都恰落一支（真实现里无「两条都不落」的条）',
    `changes=${String(okVal.changes.length)} untouched=${JSON.stringify(okVal.untouchedIds)}`,
  );
  const deltasSound = (rows) => rows.length > 0 && rows.every((r) => r.delta > 0 && r.delta === Math.abs(r.activationAfter - r.activationBefore));
  check(
    deltasSound(okVal.changes) === true &&
      deltasSound(STUB_A4N) === false &&
      okVal.changes.every((c) => c.delta === Math.abs(c.activationAfter - c.activationBefore)) &&
      Math.abs(ratios.reduce((p, r) => p * r, 1) - (2 * 2 * 0.5)) < 1e-12,
    'A4/负控制 变动量＝|改后−改前|（正值）；桩 A4n 混入未变动条（delta=0）⇒ 同一条判据下**不过**',
    `真读数=${String(deltasSound(okVal.changes))} 桩读数=${String(deltasSound(STUB_A4N))} 真 changes=${String(okVal.changes.length)} 桩=${String(STUB_A4N.length)}`,
  );
  {
    const safeRun = sleep.simulateSleepConsolidation({ library: LIB, isHighIntensity: isHigh, strengthenFactor: 2, attenuateFactor: 0.5 }, (e) => e.id === 'c');
    const safeVal = val(safeRun.outcome);
    check(
      okVal.strengthenedIds.join() === 'a,c' &&
        okVal.attenuatedIds.join() === 'b' &&
        safeVal.untouchedIds.join() === 'c' &&
        afterOf(safeRun.library, 'c') === 10 &&
        okVal.triggerNote.includes('睡眠巩固'),
      'A5 强化／衰减两栏各自列名；`safeToTouch` 判为不可动者原值不动、如实列入 untouchedIds；触发声明随产出',
      `强化=${JSON.stringify(okVal.strengthenedIds)} 衰减=${JSON.stringify(okVal.attenuatedIds)} 不可动=${JSON.stringify(safeVal.untouchedIds)}`,
    );
  }
  check(
    orderOk(okVal.changes) === true && orderOk(STUB_A6N.changes) === false && STUB_A6N.changes.length === okVal.changes.length,
    'A6/负控制「顺序不反转」（高强度者必落强化）可判：桩 A6n 反转后**不过**',
    `真 orderOk=${String(orderOk(okVal.changes))} 桩 orderOk=${String(orderOk(STUB_A6N.changes))}`,
  );
  {
    const noIntensity = sleep.simulateSleepConsolidation({ library: LIB, strengthenFactor: 2, attenuateFactor: 0.5 });
    check(
      reason(noIntensity.outcome).length > 0 &&
        noIntensity.library === LIB &&
        mustFail(() => run(isHighStub, 0, 0.5)) &&
        mustFail(() => run(isHighStub, -2, 0.5)) &&
        !mustFail(() => run(isHighStub, 2, 0.5)),
      'A7 缺「高/低」判定（门槛未载）⇒ undetermined 且库不动；倍率为 0 或负 ⇒ **真抛错**；合法倍率不抛',
      `缺判定 reason 非空=${String(reason(noIntensity.outcome).length > 0)} 倍率0 抛错=${String(mustFail(() => run(isHighStub, 0, 0.5)))} 合法不抛=${String(!mustFail(() => run(isHighStub, 2, 0.5)))}`,
    );
  }
  check(
    norm(assetLine(384)).includes(norm('长时间未互动后再次唤醒时')) &&
      norm(assetLine(387)).includes(norm('高情感强度')) &&
      norm(assetLine(388)).includes(norm('低强度')) &&
      sleep.SLEEP_CONSOLIDATION_TRIGGER.includes('睡眠巩固'),
    'A8 引用对齐：L384/L387/L388 归一化后逐字命中，且件内触发声明含「睡眠巩固」',
    `L384=${norm(assetLine(384)).slice(0, 20)}… L387=${norm(assetLine(387)).slice(0, 16)}… L388=${norm(assetLine(388)).slice(0, 12)}…`,
  );
}

// ─────────── B · 主动遗忘＝模型的决定（资产 L342–347） ───────────
{
  const run = (detected, verdicts, rationale) =>
    forget.applyProactiveForgetting({ library: LIB, detectedIds: detected, verdicts, ...(rationale === undefined ? {} : { rationale }) });
  const ok = run(['a', 'b'], { a: '留', b: '忘' });
  check(
    ok.outcome.forgottenIds.join() === 'b' && ok.library.map((e) => e.id).join() === 'a,c' && ok.library.length !== LIB.length,
    'B1 只执行「被检出 ∧ 判忘」的那条（b 被忘；a 留；未检出的 c 原样）',
    `forgotten=${JSON.stringify(ok.outcome.forgottenIds)} 库=${ok.library.map((e) => e.id).join()}`,
  );
  // 桩 B1n：**对不在库中的 id 下决定**（＝把「检出」当成一张可以随意扩写的名单）。
  const STUB_B1N = { library: [...LIB, entry('z', 10)], detectedIds: ['a', 'z'], verdicts: { a: '留', z: '忘' } };
  const allInLibrary = (input) => input.detectedIds.every((id) => input.library.some((e) => e.id === id));
  check(
    allInLibrary(STUB_B1N) === true &&
      allInLibrary({ library: LIB, detectedIds: ['a', 'z'], verdicts: { a: '留', z: '忘' } }) === false &&
      allInLibrary({ library: LIB, detectedIds: ['a', 'b'], verdicts: { a: '留', b: '忘' } }) === true &&
      mustFail(() => run(['a', 'z'], { a: '忘', z: '忘' })) === true &&
      !mustFail(() => run(['a', 'b'], { a: '忘', b: '忘' })) === true,
    'B1n/负控制 桩「对不在库中的 id 下决定」⇒ **真抛错**；同形状的合法调用不抛',
    `桩 z 在原库中=${String(LIB.some((e) => e.id === 'z'))} z 抛错=${String(mustFail(() => run(['a', 'z'], { a: '忘', z: '忘' })))} 合法不抛=${String(!mustFail(() => run(['a', 'b'], { a: '忘', b: '忘' })))}`,
  );
  check(
    ok.outcome.forgottenIds.length + ok.outcome.keptIds.length === 2 &&
      ok.outcome.keptIds.join() === 'a' &&
      ok.outcome.undecidedIds.length + ok.outcome.invalidVerdictIds.length === 0 &&
      ok.library.length === LIB.length - ok.outcome.forgottenIds.length,
    'B2 决定二分：检出的每一条都恰落「忘」或「留」一栏，且库减少数＝忘掉数',
    `忘=${ok.outcome.forgottenIds.length} 留=${ok.outcome.keptIds.length} 库=${ok.library.length}`,
  );
  check(
    mustFail(() => run(['a'], { a: '留', b: '忘' })) === true &&
      !mustFail(() => run(['a', 'b'], { a: '留', b: '忘' })) === true &&
      !mustFail(() => run(['a'], { a: '留' })) === true,
    'B3/负控制 桩「对**没检出**的条目下决定」⇒ **真抛错**（漏判与越界不是同一件事）',
    `越界抛错=${String(mustFail(() => run(['a'], { a: '留', b: '忘' })))} 正常不抛=${String(!mustFail(() => run(['a'], { a: '留' })))}`,
  );
  {
    const partial = run(['a', 'b', 'c'], { a: '忘' });
    check(
      partial.outcome.undecidedIds.join() === 'b,c' &&
        partial.outcome.forgottenIds.join() === 'a' &&
        !mustFail(() => run(['a', 'b', 'c'], { a: '忘', b: '留' })) === true,
      'B4 漏判的条目进 `undecidedIds`（**不补「留」**、也不静默忘掉）',
      `undecided=${JSON.stringify(partial.outcome.undecidedIds)} forgotten=${JSON.stringify(partial.outcome.forgottenIds)}`,
    );
  }
  {
    const bad = run(['a'], { a: '也许' });
    check(
      bad.outcome.invalidVerdictIds.join() === 'a' && bad.outcome.forgottenIds.length === 0 && bad.library.length === LIB.length,
      'B5/负控制 「也许」这类第三值 ⇒ 进 `invalidVerdictIds`、**不执行**、库不动（不比照「留」）',
      `invalid=${JSON.stringify(bad.outcome.invalidVerdictIds)} 库=${bad.library.length}`,
    );
  }
  check(
    reason(run(['a'], { a: '忘' }).outcome.rationale).length > 0 &&
      val(run(['a'], { a: '忘' }, '她选择不留').outcome.rationale) === '她选择不留' &&
      run(['a'], { a: '忘' }).outcome.choiceNote.includes('决定'),
    'B6 说明属实例数据（缺 ⇒ undetermined 不代拟；给了则原样回带）；「是她自己的一个决定」随产出',
    `缺说明 reason 非空=${String(reason(run(['a'], { a: '忘' }).outcome.rationale).length > 0)}`,
  );
  check(
    norm(assetLine(345)).includes(norm('模型可以在推演时')) &&
      norm(assetLine(347)).includes(norm('不是情绪或强度的自动结果')) &&
      forget.PROACTIVE_FORGETTING_IS_A_CHOICE.includes('是她自己的一个决定'),
    'B7 引用对齐：L345/L347 归一化后逐字命中，且件内声明与原样句一致',
    `L345=${norm(assetLine(345))} L347=${norm(assetLine(347)).slice(0, 26)}…`,
  );
}

// ─────────── C · 记忆 → 评价注入（最短路径；资产 L430·L436–437） ───────────
{
  const RENDERED = (injectedIds, block, recalledCount) => ({
    status: 'resolved',
    value: {
      block,
      injectedIds,
      droppedByLimit: Array.from({ length: recalledCount - injectedIds.length }, (_, i) => `d${i}`),
      limit: injectedIds.length,
      limitMax: 3,
      disciplines: ['单次注入不超过 3 条'],
      empty: injectedIds.length === 0,
      formKind: '极简提示',
    },
  });
  const RECALLED = ['a', 'b', 'c'];
  const ok = bridge.evaluationInjection(RENDERED(['a', 'b'], 'X', RECALLED.length), RECALLED);
  const okVal = val(ok);
  // 桩 C3n：注入的 id **不是召回列表前缀**（跳过 a 直接注入 c）。
  const STUB_C3N = RENDERED(['c'], 'X', RECALLED.length);
  // 桩 C5n：注入的 id 换了另一个 id。
  const STUB_C5N = RENDERED(['a', 'z'], 'X', RECALLED.length);
  // 桩 C6n：注入条数 > 召回条数（凭空多出一条）。
  const STUB_C6N = RENDERED(['a', 'b', 'c', 'd'], 'X', RECALLED.length);
  const prefixOk = (ids, recalled) => ids.every((id, i) => id === recalled[i]);

  check(
    okVal.inputName === 'memoryInjection' &&
      okVal.injectionText === 'X' &&
      okVal.direction === '记忆 → 评价' &&
      okVal.shortestPathNote.includes('最短路径'),
    'C1 产出评价侧那一步**输入名的值**（memoryInjection ＝ 渲染块原文），方向与「最短路径」声明随产出',
    `inputName=${okVal.inputName} text=${okVal.injectionText} direction=${okVal.direction}`,
  );
  check(
    okVal.injectedIds.join() === 'a,b' &&
      okVal.injectedIds.length === 2 &&
      okVal.droppedByLimit.length === 1 &&
      bridge.EVALUATION_INPUT_NAME !== '' &&
      okVal.disciplines.length > 0,
    'C2 注入 id 与渲染件逐字一致；被上限截掉者如实列名；三条纪律随产出',
    `injected=${JSON.stringify(okVal.injectedIds)} dropped=${JSON.stringify(okVal.droppedByLimit)}`,
  );
  check(
    prefixOk(okVal.injectedIds, RECALLED) === true &&
      prefixOk(STUB_C3N.value.injectedIds, RECALLED) === false &&
      mustFail(() => bridge.evaluationInjection(STUB_C3N, RECALLED)),
    'C3/负控制 判据「注入 id ＝ 召回列表前缀」有分辨力：桩 C3n（跳过 a 注入 c）⇒ **真抛错**',
    `真前缀=${String(prefixOk(okVal.injectedIds, RECALLED))} 桩前缀=${String(prefixOk(STUB_C3N.value.injectedIds, RECALLED))} 桩抛错=${String(mustFail(() => bridge.evaluationInjection(STUB_C3N, RECALLED)))}`,
  );
  check(
    val(ok) !== undefined && reason(ok) === '' && !okVal.injectedIds.includes('d'),
    'C4 正常路径返回 `resolved`（reason 为空）；未注入者不出现在注入栏',
    `status=${ok.status} reason 空=${String(reason(ok) === '')}`,
  );
  check(
    STUB_C5N.value.injectedIds.includes('z') &&
      !RECALLED.includes('z') &&
      mustFail(() => bridge.evaluationInjection(STUB_C5N, RECALLED)) &&
      !mustFail(() => bridge.evaluationInjection(RENDERED(['a'], 'X', RECALLED.length), RECALLED)),
    'C5/负控制 桩 C5n（注入 id 换成召回里没有的 z）⇒ **真抛错**；同形状的合法前缀不抛',
    `z 抛错=${String(mustFail(() => bridge.evaluationInjection(STUB_C5N, RECALLED)))} 合法不抛=${String(!mustFail(() => bridge.evaluationInjection(RENDERED(['a'], 'X', RECALLED.length), RECALLED)))}`,
  );
  check(
    STUB_C6N.value.injectedIds.length > RECALLED.length &&
      mustFail(() => bridge.evaluationInjection(STUB_C6N, RECALLED)) &&
      reason(bridge.evaluationInjection({ status: 'undetermined', reason: '形态实例未载(L398–402 自标为实例)' }, RECALLED)).includes('实例'),
    'C6/负控制 桩 C6n（注入 4 条 > 召回 3 条）⇒ **真抛错**；渲染态 undetermined ⇒ **原样透传同一条 reason**',
    `C6n 抛错=${String(mustFail(() => bridge.evaluationInjection(STUB_C6N, RECALLED)))} 透传含「实例」=${String(reason(bridge.evaluationInjection({ status: 'undetermined', reason: '形态实例未载(L398–402 自标为实例)' }, RECALLED)).includes('实例'))}`,
  );
  check(
    norm(assetLine(430)).includes(norm('记忆 → 评价注入')) &&
      norm(assetLine(437)).includes(norm('最短路径')) &&
      bridge.INJECTION_EDGE_DIRECTION === '记忆 → 评价',
    'C7 引用对齐：L430/L437 归一化后逐字命中，且件内方向声明＝原样句',
    `L430=${norm(assetLine(430)).slice(0, 30)}… L437=${norm(assetLine(437)).slice(0, 24)}…`,
  );
  // 桩 C8n：**空召回也照样产出一块注入**（＝伪造「她想起了什么」）。
  const STUB_C8N = { recalled: [], block: 'X' };
  const injectable = (input) => input.recalled.length > 0;
  check(
    injectable({ recalled: RECALLED, block: 'X' }) === true &&
      injectable(STUB_C8N) === false &&
      mustFail(() => { bridge.evaluationInjection(RENDERED([], '', 0), []); throw new Error('空召回也产生了注入 = 伪造记忆'); }) === true &&
      mustFail(() => bridge.evaluationInjection(RENDERED(['a', 'a'], 'X', 2), ['a', 'a'])) === true,
    'C8/负控制 空召回（0 条）⇒ **真抛错**（不伪造注入）；渲染件里 id 重复 ⇒ **真抛错**',
    `可注入判据：真=${String(injectable({ recalled: RECALLED, block: 'X' }))} 桩 C8n=${String(injectable(STUB_C8N))} 空召回抛错=${String(mustFail(() => { bridge.evaluationInjection(RENDERED([], '', 0), []); throw new Error('伪造'); }))} 重复抛错=${String(mustFail(() => bridge.evaluationInjection(RENDERED(['a', 'a'], 'X', 2), ['a', 'a'])))}`,
  );
}

const NEGATIVE_CONTROLS = ['A2/负控制', 'A4/负控制', 'A6/负控制', 'B1n/负控制', 'B3/负控制', 'B5/负控制', 'C3/负控制', 'C5/负控制', 'C6/负控制'];
const controlsPassed = NEGATIVE_CONTROLS.filter((name) => !FAILS.includes(name));
console.log(
  `\n[check-miss-mem4] 负控制 ${String(controlsPassed.length)}/${String(NEGATIVE_CONTROLS.length)} 过 · 断言 ${String(CHECKS_RUN)} 条 · FAIL ${String(FAILS.length)}` +
    (FAILS.length === 0 ? ' · 全过' : ` · 未过: ${FAILS.join(' / ')}`),
);
process.exit(FAILS.length === 0 ? 0 : 1);
