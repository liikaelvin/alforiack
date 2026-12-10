#!/usr/bin/env node
/**
 * app/scripts/r113-persona-gate-check.mjs —— R113 二·F-06／F-07 读数探针（不调模型、只写 `_tmp/r113` 夹具）
 *
 * 判据面（只读 `app/dist` 与 `app/data`）：
 *   G1 判据二拦人｜候选维度两格皆空 ⇒ `confirmDraft` **真抛** `ZeroTimeConstantError`，原文带维度 id ＋「判据二」，且**一个字节没落**。
 *   G2 判据一拦人｜候选维度答不出「与已在库里的哪一根轴的相关是多少」⇒ 真抛 `DimensionAdmissionError`，原文带维度 id ＋「判据一」。
 *   G3 合格档通过｜两格都答出 ⇒ `confirmDraft` 成功，回执 `dimensions={declared:1,ids,criteria:2}`（不误伤）。
 *   G4 没声明    ｜草稿无 `dimensions[]` ⇒ 回执 `declared:0` ＋ `DIMENSIONS_NOT_DECLARED`（**不写成「已通过」**）。
 *   G5 调用点    ｜打印两类调用点（产品：`confirmDraft`；自检：`selfcheck/archive/check-miss-init.mjs`）与判据本体行号。
 *
 * 用法：node app/scripts/r113-persona-gate-check.mjs
 * 退出码：0＝全 PASS；1＝有 FAIL。
 * 前置：node app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const dist = (p) => pathToFileURL(path.join(ROOT, 'app', 'dist', p)).href;

const results = [];
function check(name, cond, detail) {
  results.push({ name, ok: Boolean(cond) });
  console.log(`${cond ? 'PASS' : 'FAIL'} ${name}${detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`);
}
const reading = (name, value) => console.log(`READ ${name} ${JSON.stringify(value)}`);

const { confirmDraft, DIMENSIONS_NOT_DECLARED, writeDraft } = await import(dist('adapters/draft-store.js'));
const { presetPreview } = await import(dist('adapters/init-preset.js'));
const { DimensionAdmissionError } = await import(dist('core/persona/dimension-gate.js'));
const { ZeroTimeConstantError } = await import(dist('core/persona/zero-time-constant.js'));

// ── 夹具：一份**合法**草稿（值与待定由预设生成器现算，archive 6 项照字段表填，不手抄数值）──
const preview = presetPreview([...'LLLLLLLL']);
const ARCHIVE = {
  name: '蓝安安', self_claim: '我', birthday: '2006-03-04',
  user_name: '大肥鱼', user_gender: '其它', user_birth_month: '1998-07',
};
const baseDraft = { classId: preview.classId, preset: { version: preview.version, values: preview.values, pending: preview.pending }, archive: ARCHIVE, prose: '那天她把伞留在了门口。\n后来雨停了很久，她还是没有去拿。' };
const WORK = path.join(ROOT, '_tmp', 'r113', 'gate');
fs.mkdirSync(WORK, { recursive: true });

/** 每格造一份独立断面路径（同目录独立 so 死档案不会互挡）；返回 {draftPath, snapshotPath}。 */
function fixture(name, extra) {
  const dir = path.join(WORK, name);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const draftPath = path.join(dir, 'draft.json'), snapshotPath = path.join(dir, 'snapshot.json');
  writeDraft(draftPath, { ...baseDraft, ...extra });
  return { dir, draftPath, snapshotPath };
}
const run = (f) => {
  try { return { ok: true, promotion: confirmDraft(f.draftPath, f.snapshotPath) }; }
  catch (error) { return { ok: false, error, message: error instanceof Error ? error.message : String(error), name: error instanceof Error ? error.constructor.name : typeof error }; }
};
const wrote = (f) => fs.existsSync(f.snapshotPath) || fs.existsSync(path.join(f.dir, 'dead-archive.json'));

// ── G0 基线：不带 dimensions 的合法草稿照样确认（改前行为逐字不变）──────────────
const g0 = fixture('g0-qualified-without-dimensions');
const g0r = run(g0);
reading('G0 回执 dimensions（无 dimensions 键）', g0r.promotion?.dimensions);
check('G0 合法草稿（不带 dimensions）⇒ 确认成功（不误伤）', g0r.ok === true && g0r.promotion?.classId === preview.classId, g0r.message);
check('G0 回执：declared=0 ＋ 明写「无对象可查」（不是「已通过」）', g0r.promotion?.dimensions?.declared === 0 && g0r.promotion?.dimensions?.note === DIMENSIONS_NOT_DECLARED, g0r.promotion?.dimensions);

// ── G1 判据二：写不出「时间常数／零点」的维 ⇒ 被拦 ────────────────────────────
const g1 = fixture('g1-no-time-constant', {
  dimensions: [{ id: 'dim_candidate_no_ztc', crossTheory: { axisId: 'aff_attach_anx', answer: '与已在库的依恋焦虑轴相关 −0.2（声明文本，非数值）' } }],
});
const g1r = run(g1);
reading('G1 原文（判据二拦下）', g1r.message);
check('G1 真抛 ZeroTimeConstantError', g1r.ok === false && g1r.error instanceof ZeroTimeConstantError, g1r.name);
check('G1 原文点名「哪一维」（dim_candidate_no_ztc）', typeof g1r.message === 'string' && g1r.message.includes('dim_candidate_no_ztc'), g1r.message);
check('G1 原文点名「哪一条」（判据二）', typeof g1r.message === 'string' && g1r.message.includes('判据二'), g1r.message);
check('G1 拦住时一个字节没落（断面／死档案都不在）', wrote(g1) === false);

// ── G2 判据一：答不出「与哪一根轴的相关」⇒ 被拦 ──────────────────────────────
const g2 = fixture('g2-no-cross-theory', {
  dimensions: [{ id: 'dim_candidate_no_axis', zeroOrBaseline: '静息值＝她最常停的位置' }],
});
const g2r = run(g2);
reading('G2 原文（判据一拦下）', g2r.message);
check('G2 真抛 DimensionAdmissionError', g2r.ok === false && g2r.error instanceof DimensionAdmissionError, g2r.name);
check('G2 原文点名「哪一维」（dim_candidate_no_axis）', typeof g2r.message === 'string' && g2r.message.includes('dim_candidate_no_axis'), g2r.message);
check('G2 原文点名「哪一条」（判据一）', typeof g2r.message === 'string' && g2r.message.includes('判据一'), g2r.message);
check('G2 拦住时一个字节没落（断面／死档案都不在）', wrote(g2) === false);

// ── G3 合格档：两格都答出 ⇒ 通过 ────────────────────────────────────────────
const g3 = fixture('g3-qualified', {
  dimensions: [{
    id: 'dim_candidate_qualified',
    crossTheory: { axisId: 'aff_attach_anx', answer: '与已在库的依恋焦虑轴相关 −0.2（声明文本，非数值）' },
    zeroOrBaseline: '零点＝她最常停的那一档（静息基线）',
  }],
});
const g3r = run(g3);
reading('G3 回执 dimensions', g3r.promotion?.dimensions);
check('G3 合格档 ⇒ 确认成功（不误伤）', g3r.ok === true && wrote(g3) === true, g3r.message);
check('G3 回执：declared=1／ids 有名／criteria=2', g3r.promotion?.dimensions?.declared === 1 && g3r.promotion?.dimensions?.ids?.[0] === 'dim_candidate_qualified' && g3r.promotion?.dimensions?.criteria === 2, g3r.promotion?.dimensions);
check('G3 合格档「只给多久回到那儿」也算答出（L387–L389 的否命题）', (() => {
  const f = fixture('g3b-rate-only', { dimensions: [{ id: 'dim_rate_only', crossTheory: { axisId: 'aff_commitment', answer: '与已在库的承诺轴相关 0.1' }, timeConstantOrRate: '半衰期＝她多久回到静息' }] });
  return run(f).ok === true;
})());

// ── G4 形状坏 ⇒ 抛（不静默跳过、不无名放行）─────────────────────────────────
const g4a = fixture('g4a-not-array', { dimensions: { id: 'x' } });
const g4ar = run(g4a);
check('G4 dimensions 不是数组 ⇒ 真抛', g4ar.ok === false && /dimensions 不是数组/u.test(g4ar.message), g4ar.message);
const g4b = fixture('g4b-no-id', { dimensions: [{ zeroOrBaseline: '零点', crossTheory: { axisId: 'a', answer: 'b' } }] });
const g4br = run(g4b);
check('G4 候选维度缺 id ⇒ 真抛（要点名「哪一维」）', g4br.ok === false && /缺 id/u.test(g4br.message), g4br.message);

// ── G5 调用点（两类：产品路径／自检脚本；判据本体行号）────────────────────────
const rel = (p) => path.relative(ROOT, p).split(path.sep).join('/');
function lineOf(file, needle) {
  const text = fs.readFileSync(path.join(ROOT, file), 'utf8').split('\n');
  const index = text.findIndex((line) => line.includes(needle));
  return index < 0 ? null : index + 1;
}
const callsites = {
  '产品调用点（建档／确认，`/init/confirm` → `promoteAtConfirm` → `confirmDraft`）': [
    `${rel(path.join(ROOT, 'app/src/adapters/draft-store.ts'))}:${String(lineOf('app/src/adapters/draft-store.ts', 'const dimensions = draftDimensionsOf(') ?? '?')}（确认块①内、任何写之前）`,
    `app/src/adapters/draft-store.ts:${String(lineOf('app/src/adapters/draft-store.ts', 'checkCriterionOne(candidate)') ?? '?')}（判据一执行点）`,
    `app/src/adapters/draft-store.ts:${String(lineOf('app/src/adapters/draft-store.ts', 'checkCriterionTwo(ztc)') ?? '?')}（判据二执行点）`,
    `app/src/adapters/init-preset.ts:${String(lineOf('app/src/adapters/init-preset.ts', 'confirmDraft(draftPath, snapshotPath)') ?? '?')}（promoteAtConfirm：POST /init/confirm 只走这一处）`,
  ],
  '自检调用点（改前唯一跑点，归档）': [
    `app/selfcheck/archive/check-miss-init.mjs:${String(lineOf('app/selfcheck/archive/check-miss-init.mjs', 'checkCriterionOne(fullOne)') ?? '?')}`,
    `app/selfcheck/archive/check-miss-init.mjs:${String(lineOf('app/selfcheck/archive/check-miss-init.mjs', 'checkCriterionTwo({ id: \'cand-zero\'') ?? '?')}`,
  ],
  '判据本体（一字未改）': [
    `app/src/core/persona/dimension-gate.ts:${String(lineOf('app/src/core/persona/dimension-gate.ts', 'export function checkCriterionOne') ?? '?')}`,
    `app/src/core/persona/zero-time-constant.ts:${String(lineOf('app/src/core/persona/zero-time-constant.ts', 'export function checkCriterionTwo') ?? '?')}`,
  ],
};
reading('G5 调用点', callsites);
check('G5 五类调用点行号全部取到（无 ?）', JSON.stringify(callsites).includes('" ?') === false && !JSON.stringify(callsites).includes(':?'));

const failed = results.filter((row) => !row.ok);
console.log(`\nR113 人格判据：${results.length - failed.length}/${results.length} PASS`);
process.exit(failed.length === 0 ? 0 : 1);
