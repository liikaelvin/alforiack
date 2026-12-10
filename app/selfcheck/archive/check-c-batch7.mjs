#!/usr/bin/env node
/**
 * app/selfcheck/check-c-batch7.mjs —— C 类第七批三条「纪律判据」的机检
 * （单进程、零 spawn、只读 ⇒ 可被 `check-all.mjs` 收录）
 *
 * 判据逐条对齐 `app/reports/impl-c-batch7.md`：
 * - **P1** 派生量三禁令（`派生量与动力学.md` L18／L19／L20·L51）；
 * - **P2** 定义模板八槽（`定义层.md` L116–L126）＋派生量变体（L140–141）；
 * - **P3** 「凡带状态的更新不得锚定在『步』上」判据（`刺激与接口.md` L1206–1215）。
 *
 * ## 负控制（≥2；必须真读数 `false`）
 * 每条判据先对**真模块**求值（期望 `true`），再对**错形状桩**用**同一判据**求值（期望 `false`）；
 * 桩不报 `false` ⇒ 该行判 FAIL。算式一律写在**本文件**里，不调被测函数内部。
 *
 * 用法：`node app/selfcheck/check-c-batch7.mjs`
 * 退出码：0 全过 · 1 有断言不通过 · 2 前置不满足（三件 dist 未齐）。
 */

const DIST = new URL('../dist/', import.meta.url);
const load = async (rel) => {
  try {
    return await import(new URL(rel, DIST).href);
  } catch {
    return null;
  }
};
const derived = await load('core/derived-discipline.js');
const tpl = await load('core/definition-template.js');
const anchor = await load('core/step-anchor.js');
if (derived === null || tpl === null || anchor === null) {
  console.error('[check-c-batch7] 前置不满足：三件 dist 未齐；先跑 tsc -p app/tsconfig.build.json');
  process.exit(2);
}

const results = [];
const check = (name, ok) => results.push({ name, ok: Boolean(ok) });
const throws = (fn) => {
  try {
    fn();
    return false;
  } catch {
    return true;
  }
};

// ─────────── P1 · 派生量三禁令 ───────────
const isDerived = (id) => id.startsWith('derived_');
const P1a = (mod) =>
  mod?.checkDerivedWrite?.('derived_valence', isDerived)?.rule === 'D1 不可写' &&
  mod?.checkDerivedWrite?.('emo_joy', isDerived) === null;
const P1b = (mod) => {
  const hit = mod?.checkDerivedUpdateInputs?.(['derived_valence', 'emo_joy'], isDerived) ?? [];
  return hit.length === 1 && hit[0].rule === 'D2 不可作为「更新」的输入' && hit[0].id === 'derived_valence';
};
const P1c = (mod) => {
  const hit = mod?.checkDerivedInjection?.(['emo_joy', 'derived_valence'], isDerived) ?? [];
  return hit.length === 1 && hit[0].rule === 'D3 默认不注入';
};
const P1d = (mod) =>
  !throws(() => mod?.assertNoDerivedViolation?.([])) &&
  throws(() => mod?.assertNoDerivedViolation?.(mod.checkDerivedInjection(['derived_valence'], isDerived))) &&
  (mod?.checkDerivedWrite?.('derived_valence', isDerived)?.quote ?? '').includes('与来源静默不一致');
/** 负控制桩：一律「没有违例」（＝禁令没落地的退化成形状）。 */
const stubNoBan = {
  checkDerivedWrite: () => null,
  checkDerivedUpdateInputs: () => [],
  checkDerivedInjection: () => [],
  assertNoDerivedViolation: () => undefined,
};

// ─────────── P2 · 定义模板八槽 ───────────
const SLOTS = ['量什么', '排他', '判定依据', '范围', '由什么算出', '时标', '边界情形', '表现'];
const fullSlots = (family, over = {}) => {
  const slots = {};
  for (const slot of SLOTS) slots[slot] = `填 ${slot}`;
  if (family === '派生量') slots['时标'] = '继承自来源';
  return { id: 'q_1', family, slots: { ...slots, ...over } };
};
const P2a = (mod) => JSON.stringify(mod?.TEMPLATE_SLOTS ?? []) === JSON.stringify(SLOTS);
const P2b = (mod) => {
  const blank = mod?.missingSlots?.(fullSlots('状态量', { 表现: '   ' })) ?? [];
  const absent = mod?.missingSlots?.(fullSlots('状态量', { 范围: '' })) ?? [];
  const ok = mod?.missingSlots?.(fullSlots('状态量')) ?? ['x'];
  return blank.length === 1 && blank[0] === '表现' && absent.length === 1 && absent[0] === '范围' && ok.length === 0;
};
const P2c = (mod) => {
  const bad = mod?.variantFindings?.(fullSlots('派生量', { 时标: '小时' })) ?? [];
  const good = mod?.variantFindings?.(fullSlots('派生量')) ?? ['x'];
  return bad.some((row) => row.slot === '时标') && good.length === 0;
};
const P2d = (mod) => {
  const exempt = JSON.stringify(mod?.DERIVED_EXEMPT_SLOTS ?? []) === JSON.stringify(['升', '降']);
  const alias = mod?.normalizeSlots?.({ 一句话: 'A', 升: 'B' }) ?? null;
  const noOverReport = !(mod?.missingSlots?.(fullSlots('派生量')) ?? []).some((s) => s === '升' || s === '降');
  return exempt && alias?.['量什么'] === 'A' && alias?.['由什么算出'] === 'B' && noOverReport;
};
/** 负控制桩：任何键「存在即算填」（＝不判空、不认派生量变体的退化成形状）。 */
const stubKeyPresence = {
  TEMPLATE_SLOTS: SLOTS,
  DERIVED_EXEMPT_SLOTS: ['升', '降'],
  normalizeSlots: (slots) => slots,
  missingSlots: () => [],
  variantFindings: () => [],
};
/** 负控制桩：八槽被裁成一项（＝模具项数没落地的退化成形状）。 */
const stubShortTemplate = { TEMPLATE_SLOTS: ['量什么'] };

// ─────────── P3 · 步锚定判据 ───────────
const pureForm = (input) => input.state + input.elapsed * 2; // 只读入参 ⇒ 同输入同结果
const counterForm = (() => {
  let calls = 0;
  return (input) => {
    calls += 1;
    return input.state + calls;
  };
})();
const mutatingForm = (input) => {
  input.state += 1;
  return input.state;
};
const P3a = (mod) =>
  mod?.isStepAnchored?.({ form: pureForm, input: { state: 1, elapsed: 3 } }) === false &&
  !throws(() => mod?.assertNotStepAnchored?.({ form: pureForm, input: { state: 1, elapsed: 3 } }, 'x')) &&
  mod?.isStepAnchored?.({ form: counterForm, input: { state: 1, elapsed: 3 } }) === true &&
  throws(() => mod?.assertNotStepAnchored?.({ form: counterForm, input: { state: 1, elapsed: 3 } }, 'x'));
const P3b = (mod) =>
  mod?.isStepAnchored?.({ form: mutatingForm, input: { state: 1, elapsed: 3 } }) === true &&
  throws(() => mod?.assertNotStepAnchored?.({ form: mutatingForm, input: { state: 1, elapsed: 3 } }, 'y'));
const P3c = (mod) => (mod?.STEP_ANCHOR_JUDGEMENT ?? '').includes('执行两次会得到不同结果');
/** 负控制桩：一律「不锚定在步上」（＝判据失灵的退化成形状）。 */
const stubNeverAnchored = {
  isStepAnchored: () => false,
  assertNotStepAnchored: () => undefined,
  STEP_ANCHOR_JUDGEMENT: '',
};

// ─────────── 汇总 ───────────
// 形状：{ 名, 判据, 真模块, 错形状桩 } —— 真模块过、桩必须不过（否则该判据无检测力）
const pairs = [
  ['P1a 写派生量 ⇒ 违例；写非派生量 ⇒ 无违例', P1a, derived, stubNoBan],
  ['P1b 派生量作「更新」输入 ⇒ 违例', P1b, derived, stubNoBan],
  ['P1c 派生量进注入包 ⇒ 违例', P1c, derived, stubNoBan],
  ['P1d 断言器真报错＋出处原样句在场', P1d, derived, stubNoBan],
  ['P2a 八槽清单＝文档顺序（8 项）', P2a, tpl, stubShortTemplate],
  ['P2b 空白／缺失槽被认出', P2b, tpl, stubKeyPresence],
  ['P2c 派生量「时标」非「继承自来源」⇒ 变体违例', P2c, tpl, stubKeyPresence],
  ['P2d 旧名归一（一句话／升）＋派生量不误报「升」「降」', P2d, tpl, stubKeyPresence],
  ['P3a 计数器式 ⇒ 判为步锚定并真抛错；纯 Δt 式 ⇒ 不抛', P3a, anchor, stubNeverAnchored],
  ['P3b 改入参式（同输入两次不同）⇒ 判为步锚定', P3b, anchor, stubNeverAnchored],
  ['P3c 判据原样句在场', P3c, anchor, stubNeverAnchored],
];
for (const [name, real, mod, stub] of pairs) {
  check(`${name}｜真模块`, real(mod));
  check(`${name}｜负控制（同判据喂错形状桩 ⇒ 必须 false）`, !real(stub));
}

const failed = results.filter((row) => !row.ok);
for (const row of results) console.log(`${row.ok ? 'PASS' : 'FAIL'} ${row.name}`);
console.log(`[check-c-batch7] ${results.length - failed.length}/${results.length} 通过`);
process.exit(failed.length === 0 ? 0 : 1);
