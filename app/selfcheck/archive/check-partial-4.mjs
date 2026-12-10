#!/usr/bin/env node
/**
 * app/selfcheck/check-partial-4.mjs —— C 类「部分实现」第 4 条（到达过单独持久化、与当前分区可并存）机检
 * 单进程、零 spawn、只读。被测＝`app/dist/core/numeric/stage-reached.js`（源 `app/src/core/numeric/stage-reached.ts`），
 * 交叉件＝`app/dist/core/numeric/structure.js`（既有 `STAGE_NAMES`／`ratchetStage`）。
 * 资产：`派生量与动力学.md` L282–L283（单独存／两者都注入）、L366–L369（当前分区不要棘轮、两者可以不一致）。
 *
 * ## 判据（逐条对齐 `app/reports/impl-partial-4.md`）
 * - **R1** 两份量能并存：`{current:1, reached:4}` 合法（正是改前第 6 步丢掉的那种状态）。
 * - **R2** 推进律：当前分区**可退回**；到达过只增不减，且与既有 `ratchetStage` 逐值同结果（不另造律）。
 * - **R3** 「到达过」只能由历史求得：取历史**最高**，不是末项。
 * - **R4** 注入**两者都注入**；区间与既有 `STAGE_NAMES` 同源；主表锚可检索。
 * - **R5**（缺陷①接线）`app/src` 内真有文件 import 本模块；第 6 步实跑**两值并存**。
 * - **R6**（缺陷②持久化落点）记录形状＝`StateRecord<StagePair>`（带 `at`）、槽名单独、双向编解码同构。
 * - **R7**（缺陷③改前/改后成对）**同一场景**两次读数：改前复算旧表达式只剩 4；改后实跑得 `{current:1, reached:4}`。
 * ## 负控制（NC1..NC9；坏样本**必须真抛错**，不抛 ⇒ 本文件判 FAIL；NC6＝负控制的负控制）
 */

const DIST = new URL('../../dist/', import.meta.url);

let mod;
let st;
let esm;
try {
  mod = await import(new URL('core/numeric/stage-reached.js', DIST).href);
  st = await import(new URL('core/numeric/structure.js', DIST).href);
  esm = await import(new URL('core/numeric/eight-steps.js', DIST).href);
} catch (error) {
  console.error(`[check-partial-4] 前置不满足：无法加载 dist（${String(error?.message ?? error)}）；先跑 tsc -p app/tsconfig.build.json`);
  process.exit(2);
}

const { STAGE_RANGE, stagePairViolations, assertStagePair, advanceStagePair, reachedFromHistory, assertInjectionPair } = mod;
const { STAGE_REACHED_SLOT, toStageReachedRecord, fromStageReachedRecord } = mod;
const { STAGE_NAMES, ratchetStage } = st;
const results = [];
const check = (name, ok, detail) => results.push({ name, ok: Boolean(ok), detail });
const throws = (fn) => {
  try {
    fn();
    return null;
  } catch (error) {
    return String(error?.message ?? error);
  }
};

// ─────────── R1 · 两份量并存（改前被棘轮吃掉的那种状态） ───────────
const pair = { current: 1, reached: 4 };
check('R1 当前分区 1 与到达过 4 可并存（L366–L369）', stagePairViolations(pair).length === 0, JSON.stringify(stagePairViolations(pair)));
check('R1 该状态 assert 不抛', throws(() => assertStagePair(pair)) === null);
check('R1 历史同证：[1,4,2] 的当前分区 2／到达过 4', stagePairViolations({ current: 2, reached: 4 }, [1, 4, 2]).length === 0, JSON.stringify(stagePairViolations({ current: 2, reached: 4 }, [1, 4, 2])));

// ─────────── R2 · 推进律 ───────────
const back = advanceStagePair({ current: 4, reached: 4 }, 1);
check('R2 当前分区可退回（4→1）、到达过不退回', back.current === 1 && back.reached === 4, JSON.stringify(back));
const forward = advanceStagePair({ current: 1, reached: 1 }, 3);
check('R2 当前前进超过到达过 ⇒ 到达过跟上', forward.current === 3 && forward.reached === 3, JSON.stringify(forward));
const agree = [[1, 1], [4, 1], [2, 4], [3, 2]].every(([prev, next]) => advanceStagePair({ current: 1, reached: prev }, next).reached === ratchetStage(prev, next));
check('R2 到达过律与既有 ratchetStage 逐值同结果', agree);

// ─────────── R3 · 只能由历史求得 ───────────
check('R3 取历史最高（不是末项）', reachedFromHistory([1, 4, 2]) === 4, String(reachedFromHistory([1, 4, 2])));

// ─────────── R4 · 注入两键／区间同源／主表锚 ───────────
check('R4 注入两键都在 ⇒ 不抛', throws(() => assertInjectionPair({ current: 1, reached: 4 })) === null);
check('R4 区间＝[1, STAGE_NAMES.length]（同源，非新数值）', STAGE_RANGE[0] === 1 && STAGE_RANGE[1] === STAGE_NAMES.length, JSON.stringify(STAGE_RANGE));
const { readFileSync } = await import('node:fs');
const master = readFileSync(new URL('../../reports/design-code-pending-master.md', import.meta.url), 'utf8');
check('R4 主表锚可检索（L282~L283·L369 那一行逐字在册）', master.includes('L282~L283·L369') && master.includes('到达过'), String(master.includes('L282~L283·L369')));

// ─────────── 负控制：坏样本必须真抛错，且报错落到自己的判据上 ───────────
const nc1 = throws(() => assertStagePair({ current: 4, reached: 2 }));
check('NC1 到达过低于当前分区 ⇒ 抛且点「不得低于当前分区」', nc1 !== null && nc1.includes('不得低于当前分区'), String(nc1));
const nc2 = throws(() => assertStagePair({ current: 2, reached: 2 }, [1, 4, 2]));
check('NC2 到达过按当前值重算 ⇒ 抛且点「不可从当前值重算」', nc2 !== null && nc2.includes('不可从当前值重算') && nc2.includes('L282–L283'), String(nc2));
const nc3 = throws(() => assertStagePair({ current: 4, reached: 4 }, [1, 4, 2]));
check('NC3 当前分区被棘轮化 ⇒ 抛且点「不得棘轮化」', nc3 !== null && nc3.includes('不得棘轮化') && nc3.includes('L366–L369'), String(nc3));
const nc4 = throws(() => assertInjectionPair({ stage: 4 }));
check('NC4 注入合成一个数 ⇒ 抛且点「两者都注入」', nc4 !== null && nc4.includes('两者都注入'), String(nc4));
const nc5 = throws(() => reachedFromHistory([1, 9]));
check('NC5 历史有非法阶段号 ⇒ 抛', nc5 !== null && nc5.includes('非法阶段号'), String(nc5));
const nc6 = stagePairViolations({ current: 2, reached: 4 }, [1, 4, 2]).length === 0 && throws(() => assertStagePair({ current: 2, reached: 4 }, [1, 4, 2])) === null;
check('NC6 合法状态不得误报（负控制的负控制）', nc6);

// ─────────── R5／R7 · 同一场景：改前（旧表达式复算）vs 改后（第 6 步实跑） ───────────
// 场景逐字取自改前实测 `_tmp/partial-4/pre-measure.txt` D 行：previousStage=4＋三轴 0／边界 0.5（stageFromAxes 应得 1）。
const SCENARIO = {
  stageAxes: { '亲密': 0, '渴望+专属感': 0, '承诺+安全': 0 },
  stageBoundaries: { '亲密': 0.5, '渴望+专属感': 0.5, '承诺+安全': 0.5 },
  baseline01: 0.5,
  previousStage: 4,
};
const stub = () => ({ status: 'resolved', value: {} });
const STEP_STUBS = { 1: stub, 2: stub, 3: stub, 4: stub, 5: stub };
const run = await esm.runEightSteps(SCENARIO, STEP_STUBS);

// R7 改前：旧表达式就是 `ratchetStage(previousStage, computed)` —— 单个 4，1 无处存放。
const beforeOld = ratchetStage(SCENARIO.previousStage, 1);
const beforeTxt = JSON.stringify({ attachSecurity: 1, stage: beforeOld, asymmetry: 1.65, familyByAmbiguity: false });
check(
  'R7 改前：旧表达式只剩一个 4（1 被棘轮吃掉，两值不可并存）',
  typeof beforeOld === 'number' && beforeOld === 4 && !beforeTxt.includes('current') && !beforeTxt.includes('reached'),
  beforeTxt,
);

// R5 改后：第 6 步实跑 ⇒ 同一场景下两值并存，且 1 未被吃掉。
const stageAfter = run?.values?.stage;
const pairAfter = stageAfter?.stage;
const afterTxt = JSON.stringify(pairAfter);
check('R5 第 6 步 stage 两值并存（current/reached 都在）', afterTxt.includes('current') && afterTxt.includes('reached'), afterTxt);
check('R7 改后：同一场景 current=1 可见（与改前的 4 成对）', pairAfter?.current === 1 && pairAfter?.reached === 4, afterTxt);
check('R5 模块真被接线：第 6 步产出的两份量过 assertStagePair', throws(() => assertStagePair(pairAfter)) === null, String(throws(() => assertStagePair(pairAfter))));
const SRC = new URL('../../src/', import.meta.url);
const { readdirSync, statSync } = await import('node:fs');
const { join } = await import('node:path');
const { fileURLToPath } = await import('node:url');
const walkTs = (dir) =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walkTs(p) : p.endsWith('.ts') ? [p] : [];
  });
const srcRoot = fileURLToPath(SRC);
const importers = walkTs(srcRoot)
  .filter((f) => !f.endsWith('stage-reached.ts'))
  .filter((f) => readFileSync(f, 'utf8').includes("'./stage-reached.js'"));
check('R5 app/src 内引用本模块的文件数 ≥ 1（改前为 0）', importers.length >= 1, JSON.stringify(importers.map((f) => f.slice(srcRoot.length).replace(/\\/gu, '/'))));

// ─────────── R6 · 持久化落点 ───────────
const AT = { __kind: 'timestamp', epochSeconds: 1700000000 };
const sealed = toStageReachedRecord({ current: 1, reached: 4 }, AT);
check('R6 记录形状＝{at, state:{current,reached}}（state.ts 的 StateRecord）', sealed.at === AT && sealed.state.current === 1 && sealed.state.reached === 4, JSON.stringify(sealed));
check('R6 槽名单独一格（不与当前分区同格）', typeof STAGE_REACHED_SLOT === 'string' && STAGE_REACHED_SLOT.length > 0 && STAGE_REACHED_SLOT.includes('stage'), String(STAGE_REACHED_SLOT));
const roundtrip = fromStageReachedRecord(sealed);
check('R6 落点双向同构（写出→读回逐值相同）', roundtrip.current === 1 && roundtrip.reached === 4, JSON.stringify(roundtrip));

// ─────────── 负控制（新面：持久化＋接线；坏样本必须真抛／真未定） ───────────
const nc7 = throws(() => fromStageReachedRecord(null));
check('NC7 没有持久化记录 ⇒ 抛且点「必须单独持久化」（不默认填 1）', nc7 !== null && nc7.includes('必须单独持久化'), String(nc7));
const nc8 = throws(() => fromStageReachedRecord({ state: { current: 2, reached: 2 } }));
check('NC8 记录缺时刻 ⇒ 抛且点「必须带时刻」', nc8 !== null && nc8.includes('必须带时刻'), String(nc8));
const badRecordRun = await esm.runEightSteps({ ...SCENARIO, stageReachedRecord: { state: { current: 2, reached: 2 } } }, STEP_STUBS);
check(
  'NC9 坏持久化记录 ⇒ 第 6 步 undetermined（不得静默拿默认值算）',
  badRecordRun?.trace?.find((row) => row.id === 6)?.status === 'undetermined',
  String(JSON.stringify(badRecordRun?.values?.stage)),
);

for (const row of results) console.log(`${row.ok ? 'PASS' : 'FAIL'} ${row.name}${row.detail === undefined ? '' : ` ⇒ ${row.detail}`}`);
const failed = results.filter((row) => !row.ok);
console.log(`\n[check-partial-4] ${results.length - failed.length}/${results.length} 通过${failed.length === 0 ? '' : `；FAIL=${failed.map((row) => row.name).join('｜')}`}`);
process.exit(failed.length === 0 ? 0 : 1);
