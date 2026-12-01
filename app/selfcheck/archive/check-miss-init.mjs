#!/usr/bin/env node
/**
 * app/selfcheck/check-miss-init.mjs —— 「未见211 · 初始化／人格」三条结构落地的**只读机检**
 *
 * 被测对象＝`app/src/core/persona/*.ts`（源码直载：Node ≥22.18 类型剥离；**不需构建产物**）。
 * 判据（动手前冻结；基准逐字抄资产正文，见每行后的出处行号）：
 * - G（判据一）＝`人格分类.md` L372–L381；对账格 `design-code-pending-master.md` PL「L372~L381︱N」
 * - Z（判据二）＝`人格分类.md` L383–L389；对账格 PL「L383~L402︱N」
 * - P（原型封闭面）＝`人格原型库.md` L334–L338；对账格 PRA「L334~L338︱N」
 *
 * ## 负控制（**必须真报错**，共 5 条；不报错 ⇒ 对应判据判无效）
 * N1 缺判据一声明 · N2 判据一「答不出」（空格串）· N3 判据二两格全空 ·
 * N4 表外影响 `decay-rate-per-dimension` · N5 表外影响 `emotion-10-dim-decay`。
 * 机检器自身另有外部负控制：`_tmp/miss-init/neg-control.mjs`（改坏源码副本 ⇒ 本件必须 exit 1）。
 * 本件**零写操作、零子进程**（否则 `check-all.mjs` 会跳过它）；只读源码＋只读导入。
 *
 * 读数走 stdout（`PASS/FAIL <判据号> — <细节>`）；退出码 0 全过 · 1 有不过 · 2 前置不满足。
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { join } from 'node:path';

const here = fileURLToPath(import.meta.url);
const app = fileURLToPath(new URL('../../', import.meta.url));
const load = (rel) => import(pathToFileURL(join(app, rel)).href);
const srcPath = (rel) => join(app, 'src', 'core', 'persona', rel);

let failed = 0;
const check = (ok, id, detail) => {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${id} — ${detail}`);
  if (!ok) failed += 1;
};
/** 跑一个必须报错的动作：**返回错误对象**（没报错 ⇒ 返回 null）。 */
const catchErr = (fn) => {
  try {
    fn();
    return null;
  } catch (thrown) {
    return thrown;
  }
};

let gate;
let ztc;
let contract;
try {
  gate = await load('src/core/persona/dimension-gate.ts');
  ztc = await load('src/core/persona/zero-time-constant.ts');
  contract = await load('src/core/persona/prototype-contract.ts');
} catch (thrown) {
  console.log(`FAIL PRE — 源码直载失败（需 Node ≥22.18 类型剥离）：${thrown instanceof Error ? thrown.message : String(thrown)}`);
  process.exit(2);
}
const { ADMISSION_CRITERIA, DimensionAdmissionError, checkCriterionOne } = gate;
const { ZeroTimeConstantError, checkCriterionTwo } = ztc;
const { FRAME_OWNED_DYNAMICS, PROTOTYPE_INFLUENCE_KINDS, PrototypeContractError, validatePrototypeInfluences } = contract;

// ───────── 基准（逐字抄资产；行号见本件表头） ─────────
const CANON_CRITERIA = ['cross-theory-uniqueness', 'zero-or-time-constant'];
const CANON_ASK_ONE = '它与已在库里的哪一根轴的相关是多少';
const CANON_KINDS = ['rate-band-direction', 'volatility-direction'];

// ───────── G：判据一 ─────────
check(Array.isArray(ADMISSION_CRITERIA) && ADMISSION_CRITERIA.length === 2, 'G1', `判据登记恰 2 条（实测 ${ADMISSION_CRITERIA.length}）`);
check(ADMISSION_CRITERIA.map((c) => c.id).join(',') === CANON_CRITERIA.join(','), 'G2', `判据 id 与资产节序一致（${CANON_CRITERIA.join(' / ')}）`);
check(ADMISSION_CRITERIA[0].ask === CANON_ASK_ONE, 'G3', `判据一问法＝原样句「${CANON_ASK_ONE}」`);
check(ADMISSION_CRITERIA[1].ask.includes('零点') && ADMISSION_CRITERIA[1].ask.includes('时间常数'), 'G4', '判据二问法含「零点」与「时间常数」（两个支）');
const fullOne = { id: 'cand-full', crossTheory: { axisId: 'aff_attach_anx', answer: '两轴同源；相关声明见候选维度登记（值未裁）' } };
check(checkCriterionOne(fullOne) === true && !catchErr(() => checkCriterionOne(fullOne)), 'G5', '答出「与哪一根轴的相关」⇒ 判据一通过（正控制）');
const n1 = catchErr(() => checkCriterionOne({ id: 'cand-n1' }));
const n2 = catchErr(() => checkCriterionOne({ id: 'cand-n2', crossTheory: { axisId: 'aff_attach_anx', answer: '  ' } }));
check(n1 instanceof DimensionAdmissionError && n2 instanceof DimensionAdmissionError, 'G6', `负控制 N1/N2 均真报错且类型正确（${n1?.message.slice(0, 11)}｜${n2?.message.slice(0, 11)}）`);
check(new DimensionAdmissionError('probe') instanceof Error, 'G7', 'DimensionAdmissionError 继承 Error');

// ───────── Z：判据二 ─────────
check(checkCriterionTwo({ id: 'cand-zero', zeroOrBaseline: '静息值＝她最常停的位置' }) === true, 'Z1', '判据二：只给「她停在哪」也算答出');
check(checkCriterionTwo({ id: 'cand-rate', timeConstantOrRate: '衰减速率＝她多久回到那儿' }) === true, 'Z2', '判据二：只给「多久回到那儿」也算答出');
check(checkCriterionTwo({ id: 'cand-both', zeroOrBaseline: '零点', timeConstantOrRate: '速率' }) === true, 'Z3', '判据二：两格都给 ⇒ 通过（正控制）');
const n3 = catchErr(() => checkCriterionTwo({ id: 'cand-n3', zeroOrBaseline: '  ', timeConstantOrRate: '' }));
check(n3 instanceof ZeroTimeConstantError, 'Z4', `负控制 N3 真报错且类型正确（${n3?.message.slice(0, 11)}）`);
check(new ZeroTimeConstantError('probe') instanceof Error, 'Z5', 'ZeroTimeConstantError 继承 Error');

// ───────── P：原型对动力学「只有两件」的封闭面 ─────────
check(PROTOTYPE_INFLUENCE_KINDS.map((s) => s.kind).join(',') === CANON_KINDS.join(','), 'P1', `允许影响类恰两件（${CANON_KINDS.join(' / ')}）`);
check(PROTOTYPE_INFLUENCE_KINDS.some((s) => s.gives.includes('#83') && s.gives.includes('#84')), 'P2', '第①件目标含 #83 / #84（档位方向）');
check(PROTOTYPE_INFLUENCE_KINDS.some((s) => s.gives.includes('波动更大')), 'P3', '第②件＝「哪些原型波动更大」的方向');
check(FRAME_OWNED_DYNAMICS.includes('其余各维的速率由框架定') && FRAME_OWNED_DYNAMICS.includes('不随原型变'), 'P4', `框架边界原样句在（${FRAME_OWNED_DYNAMICS}）`);
check(validatePrototypeInfluences(['rate-band-direction', 'volatility-direction']) === true, 'P5', '两件齐备 ⇒ 通过（正控制）');
const n4 = catchErr(() => validatePrototypeInfluences(['rate-band-direction', 'decay-rate-per-dimension']));
const n5 = catchErr(() => validatePrototypeInfluences(['emotion-10-dim-decay']));
check(n4 instanceof PrototypeContractError && n5 instanceof PrototypeContractError, 'P6', `负控制 N4/N5 表外影响均真报错且类型正确（${n4?.message.length}/${n5?.message.length} 字）`);
check(new PrototypeContractError('probe') instanceof Error, 'P7', 'PrototypeContractError 继承 Error');

// ───────── X：结构面不含数值 ＋ 出处行号在源码里 ─────────
const walk = (value, depth) => {
  if (typeof value === 'number') return true;
  if (depth <= 0 || value === null || typeof value !== 'object') return false;
  return Object.values(value).some((v) => walk(v, depth - 1));
};
check(!walk(ADMISSION_CRITERIA, 3) && !walk(PROTOTYPE_INFLUENCE_KINDS, 3), 'X1', '两条只读面里没有任何 number 值（不含取值）');
const text = (rel) => readFileSync(srcPath(rel), 'utf8');
check(/L372/u.test(text('dimension-gate.ts')) && /L380–L381/u.test(text('dimension-gate.ts')), 'X2', '判据一面源码带 L372／L380–L381 出处');
check(/L383/u.test(text('zero-time-constant.ts')) && /L387–L389/u.test(text('zero-time-constant.ts')), 'X3', '判据二面源码带 L383／L387–L389 出处');
check(/L334/u.test(text('prototype-contract.ts')) && /L337/u.test(text('prototype-contract.ts')) && /L338/u.test(text('prototype-contract.ts')), 'X4', '封闭面源码带 L334–L338 出处');

console.log(`[check-miss-init] ${failed === 0 ? 'all passed' : `${failed} FAILED`} — ${here.slice(app.length - 1)}`);
process.exitCode = failed === 0 ? 0 : 1;
