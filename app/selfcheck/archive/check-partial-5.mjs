#!/usr/bin/env node
/**
 * app/selfcheck/check-partial-5.mjs —— C 类「部分实现」第 5 条（`g(d)` 全层通用：情绪层也用）机检
 * 单进程、零 spawn、只读。被测＝`app/dist/core/numeric/inertia-layer.js`（源 `app/src/core/numeric/inertia-layer.ts`），
 * 交叉件＝`app/dist/core/numeric/dynamics.js`（既有 `softConstraint`／`affectionContinuousStep`）、
 * `app/dist/core/numeric/eight-steps.js`（第 2 步＝情绪层）。
 * 资产：`派生量与动力学.md` L586–L597（§7.2 位移刚度系统级、情绪层也用；L591 全层通用／L595 情绪用）、
 * L610（`g(d)=1/(1+β·d)`）、L607／L614–L617（分层的是参数 β，不是机制）。
 *
 * 判据：**P1** 机制一份（同参数两层逐位同值）／**P2** β 与速率 id 分层／**P3** 缺项不填数／
 * **P4** app/src 内真有消费者；第 2 步实跑出连续通道值、缺入参仍 undetermined／
 * **P5** 主表＋资产两处锚可检索／**P6** 层接线判据本身正向不抛。
 * 负控制 NC1..NC5（坏样本必须**真抛错**或同一判据必须 false；NC4＝负控制的负控制）。
 */

const DIST = new URL('../../dist/', import.meta.url);

let layer;
let dyn;
let es;
try {
  layer = await import(new URL('core/numeric/inertia-layer.js', DIST).href);
  dyn = await import(new URL('core/numeric/dynamics.js', DIST).href);
  es = await import(new URL('core/numeric/eight-steps.js', DIST).href);
} catch (error) {
  console.error(`[check-partial-5] 前置不满足：无法加载 dist（${String(error?.message ?? error)}）；先跑 tsc -p app/tsconfig.build.json`);
  process.exit(2);
}

const { INERTIA_LAYERS, LAYER_BETA_ID, LAYER_RATE_ID, isInertiaLayer, layerContinuousStep, inertiaLayerViolations, assertInertiaLayers } = layer;
const { softConstraint, affectionContinuousStep } = dyn;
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
const TOL = 1e-12;
/** 算式写在**本判据件**里（不取被测实现的中间量）：`s·k·g(d) − d·r`，`g(d)=1/(1+β·d)`。 */
const expected = (s, d, beta, gain, rate) => s * gain * (1 / (1 + beta * d)) - d * rate;
const isResolved = (v) => v?.status === 'resolved' && typeof v.value === 'number';
const INPUT = { s: 1, d: 0.5, beta: 0.2, gain: 1, rate: 0.03 };

// P1 机制只有一份：同一数值入参下，情绪层与感情层（既有实现）逐位同值 ⇒ 分层的是 β，不是机制。
const emo = layerContinuousStep('emotion', INPUT);
const aff = affectionContinuousStep({ s: INPUT.s, d: INPUT.d, rate: INPUT.rate, beta: INPUT.beta, gain: INPUT.gain });
check(
  'P1 同一机制：情绪层与既有感情层同参数逐位同值',
  isResolved(emo) && isResolved(aff) && Math.abs(emo.value - aff.value) < TOL && Math.abs(emo.value - expected(1, 0.5, 0.2, 1, 0.03)) < TOL,
  `emo=${JSON.stringify(emo)};aff=${JSON.stringify(aff)};期望=${expected(1, 0.5, 0.2, 1, 0.03)}`,
);

// P2 分层体现在 β 与速率的 id 上（两层各取各的**既有登记**；断言的是登记表里的 spec，不是自陈字符串）。
const { UNDETERMINED_INPUTS } = await import(new URL('core/numeric/undetermined.js', DIST).href);
const specOf = (id) => UNDETERMINED_INPUTS.find((entry) => entry.id === id);
const registered = (id) => specOf(id) !== undefined;
const reasonIs = (resolvedValue, id) => resolvedValue.status === 'undetermined' && String(resolvedValue.reason ?? '').includes(specOf(id)?.reason ?? '<no-spec>');
const emoNoBeta = layerContinuousStep('emotion', { ...INPUT, beta: null });
const affNoBeta = layerContinuousStep('affection', { ...INPUT, beta: null });
const emoNoRate = layerContinuousStep('emotion', { ...INPUT, rate: null });
const affNoRate = layerContinuousStep('affection', { ...INPUT, rate: null });
check(
  'P2 分层取 β／速率 id：情绪=beta_emo+emo.decay_rate，感情=beta_aff+aff.regression_coefficient（四个 id 均在册）',
  reasonIs(emoNoBeta, LAYER_BETA_ID.emotion) && reasonIs(affNoBeta, LAYER_BETA_ID.affection) &&
    reasonIs(emoNoRate, LAYER_RATE_ID.emotion) && reasonIs(affNoRate, LAYER_RATE_ID.affection) &&
    [LAYER_BETA_ID.emotion, LAYER_BETA_ID.affection, LAYER_RATE_ID.emotion, LAYER_RATE_ID.affection].every(registered) &&
    LAYER_BETA_ID.emotion !== LAYER_BETA_ID.affection,
  `emoNoBeta=${emoNoBeta.reason ?? ''}｜affNoBeta=${affNoBeta.reason ?? ''}`,
);

// P3 缺项一律不填数（不补 1、不补默认 β），且 g(d) 用的是既有 softConstraint。
const noGain = layerContinuousStep('emotion', { ...INPUT, gain: null });
check(
  'P3 缺 k ⇒ undetermined；且 g(d) 与既有 softConstraint 同源',
  noGain.status === 'undetermined' && noGain.reason.includes('inertia.push_gain_k') &&
    Math.abs(softConstraint(INPUT.d, INPUT.beta) - 1 / (1 + INPUT.beta * INPUT.d)) < TOL,
  `noGain=${noGain.reason ?? ''}`,
);

// P4 接线：app/src 内真有消费者（不是死件）；第 2 步实跑出连续通道，缺入参仍 undetermined。
const { readFileSync, readdirSync, statSync } = await import('node:fs');
const { join } = await import('node:path');
const { fileURLToPath } = await import('node:url');
const SRC = fileURLToPath(new URL('../../src/', import.meta.url));
const walk = (dir) => readdirSync(dir).flatMap((n) => {
  const p = join(dir, n);
  return statSync(p).isDirectory() ? walk(p) : (p.endsWith('.ts') ? [p] : []);
});
const consumers = walk(SRC).filter((p) => /from '\.\/inertia-layer\.js'|from '\.\.\/numeric\/inertia-layer\.js'/.test(readFileSync(p, 'utf8')));
const STEP4_STUB = { 4: () => ({ status: 'resolved', value: {} }) };
const EMO_STATE = { emotionInputs: { emo_joy: { s: 1, d: 0.5, beta: 0.2, gain: 1, rate: 0.03 } } };
const step2 = async (state, injected) => (await es.runEightSteps(state, injected)).trace.find((t) => t.id === 2)?.status;
const produced = (await es.runEightSteps(EMO_STATE, { ...STEP4_STUB })).values['emo8'];
const joyValue = produced?.continuous?.['emo_joy'];
const step2Predicate = (value) =>
  isResolved(value) && Math.abs(value.value - expected(1, 0.5, 0.2, 1, 0.03)) < TOL;
check(
  'P4a app/src 内真有 inertia-layer 消费者（非死件）',
  consumers.length >= 1,
  `消费者=${consumers.map((p) => p.split(/[\\/]/).slice(-2).join('/')).join(',') || '（无）'}`,
);
check(
  'P4b 第 2 步（情绪层）实跑出 s·k·g(d_emo) − d·r',
  step2Predicate(joyValue),
  `trace2=${await step2(EMO_STATE, { ...STEP4_STUB })};emo8=${JSON.stringify(produced)}`,
);
check(
  'P4c 第 2 步缺入参 ⇒ undetermined（不填数）',
  (await step2({}, { ...STEP4_STUB })) === 'undetermined',
  `trace2=${await step2({}, { ...STEP4_STUB })}`,
);

// P5 锚：主表条目可检索 ＋ 资产句可检索（先查再声称，不推定）。
const ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const master = readFileSync(join(ROOT, 'app/reports/design-code-pending-master.md'), 'utf8');
const asset = readFileSync(join(ROOT, '派生量与动力学.md'), 'utf8');
check(
  'P5 主表 `L586~L594︱P｜g(d) 全层通用：情绪层也用` 与资产 L588–L594 句均可检索',
  master.includes('L586~L594︱P｜g(d) 全层通用：情绪层也用') && asset.includes('`g(d)` 是全层通用的') && asset.includes('**用** | "小事推得动,大情绪很难再推高"'),
  `master=${master.includes('L586~L594︱P｜g(d) 全层通用：情绪层也用')}`,
);

// P6 层接线判据正向：两层都有、机制一份 ⇒ 无违例、不抛。
let p6Thrown = null;
try {
  assertInertiaLayers({ layers: ['emotion', 'affection'], mechanisms: 1 });
} catch (error) {
  p6Thrown = String(error?.message ?? error);
}
check(
  'P6 层接线合法 ⇒ violations=[] 且 assert 不抛',
  p6Thrown === null && inertiaLayerViolations({ layers: [...INERTIA_LAYERS], mechanisms: 1 }).length === 0 && INERTIA_LAYERS.length === 2,
  `thrown=${p6Thrown ?? 'null'};layers=${INERTIA_LAYERS.join('/')}`,
);

// ---- partial-5-fix：D1（头部声明不再陈旧）／D2（主表行数按实测口径）／D3（混合维不得照算） ----
const EIGHT_SRC = readFileSync(join(SRC, 'core/numeric/eight-steps.ts'), 'utf8');
// D1：陈旧声明必须消失、新声明必须逐字在场（口径＝`core/numeric/eight-steps.ts` 全文）。
const STALE = ['第 2、3 步 —— 由调用方注入实现', '惯性残留必须有位置(公式未逐式转述'];
const d1Predicate = (text) =>
  !STALE.some((s) => text.includes(s)) &&
  text.includes('第 2 步的**惯性通道**已逐式实现') &&
  text.includes('惯性残留已由 ./inertia-layer.js 逐式实现');
check(
  'D1 头部不再声称第 2 步未实现（旧句 0 处、新声明在场）',
  d1Predicate(EIGHT_SRC),
  `陈旧句=${STALE.filter((s) => EIGHT_SRC.includes(s)).length}/2`,
);
// D2：主表行数以**实测**为准；口径写明＝换行分隔的行数（末尾换行不计空行）。旧读数 124 在三口径下都不成立。
const MASTER_REL = 'app/reports/design-code-pending-master.md';
const masterText = readFileSync(join(ROOT, MASTER_REL), 'utf8');
const masterLines = masterText.split(/\r?\n/);
if (masterLines[masterLines.length - 1] === '') masterLines.pop();
const CALIBERS = {
  'total（换行分行，末尾换行不计）': masterLines.length,
  'nonEmpty（trim 非空）': masterLines.filter((l) => l.trim() !== '').length,
  "tableRows（以 | 开头）": masterLines.filter((l) => l.startsWith('|')).length,
};
check(
  'D2 主表行数＝实测 136（口径：换行分行、末尾换行不计；124 在三种口径下都不成立）',
  CALIBERS['total（换行分行，末尾换行不计）'] === 136 && !Object.values(CALIBERS).includes(124),
  `${JSON.stringify(CALIBERS)};旧读数 124 命中口径=${Object.values(CALIBERS).includes(124)}`,
);
// D3：一维缺 β、其余齐 ⇒ **整步 undetermined**（与第 5 步同语义，不按已算的维充当整步已算）。
const MIXED_STATE = {
  emotionInputs: {
    emo_joy: { s: 1, d: 0.5, beta: 0.2, gain: 1, rate: 0.03 },
    emo_fear: { s: 1, d: 0.5, beta: null, gain: 1, rate: 0.03 },
  },
};
const mixedRun = await es.runEightSteps(MIXED_STATE, { ...STEP4_STUB });
const mixedTrace = mixedRun.trace.find((t) => t.id === 2);
const mixedBatch = layer.layerContinuousBatch('emotion', MIXED_STATE.emotionInputs);
const d3Predicate = (status, emo8, batch) =>
  status === 'undetermined' && emo8 === undefined && batch?.status === 'undetermined' &&
  String(batch?.reason ?? '').includes('emo_fear') && String(batch?.reason ?? '').includes(specOf(LAYER_BETA_ID.emotion)?.reason ?? '<no-spec>');
check(
  'D3 混合维（emo_fear 缺 β）⇒ 第 2 步 undetermined 且不产出 emo8；原因逐维具名',
  d3Predicate(mixedTrace?.status, mixedRun.values['emo8'], mixedBatch),
  `trace2=${mixedTrace?.status};emo8=${JSON.stringify(mixedRun.values['emo8'])};reason=${String(mixedBatch?.reason ?? '')}`,
);
// D3 负控制的负控：全维齐 ⇒ 仍 resolved（防「一律 undetermined」假阳性）。
const FULL_RUN = await es.runEightSteps({ emotionInputs: { emo_joy: MIXED_STATE.emotionInputs.emo_joy } }, { ...STEP4_STUB });
check(
  'D3-负控的全控 全维齐 ⇒ 第 2 步仍 resolved（判据不是「一律 undetermined」）',
  FULL_RUN.trace.find((t) => t.id === 2)?.status === 'resolved' && FULL_RUN.values['emo8'] !== undefined,
  `trace2=${FULL_RUN.trace.find((t) => t.id === 2)?.status}`,
);

// ---- 负控制 ----
const nc1 = throws(() => layerContinuousStep('hair', INPUT));
check('NC1 未知层「hair」⇒ 抛且点「未知层」＋L586–L597', (nc1 ?? '').includes('未知层') && (nc1 ?? '').includes('L586–L597'), `msg=${nc1 ?? '（未抛）'}`);
const nc2 = throws(() => assertInertiaLayers({ layers: ['affection'], mechanisms: 1 }));
check('NC2 情绪层未见调用点 ⇒ 抛且点「层「emotion」未见 g(d) 调用点」', (nc2 ?? '').includes('层「emotion」未见'), `msg=${nc2 ?? '（未抛）'}`);
const nc3 = throws(() => assertInertiaLayers({ layers: ['emotion', 'affection'], mechanisms: 2 }));
check('NC3 机制两份 ⇒ 抛且点「机制必须只有一份」', (nc3 ?? '').includes('机制必须只有一份'), `msg=${nc3 ?? '（未抛）'}`);
// NC4 负控制的负控制：合法值必须**不**报错（防「一律报错」假阳性）。
const nc4 = inertiaLayerViolations({ layers: ['emotion', 'affection'], mechanisms: 1 });
check('NC4/负控制的负控 合法接线 ⇒ violations 长度为 0', nc4.length === 0, `violations=${JSON.stringify(nc4)}`);
// NC5 错形状桩：第 2 步返回**没有 g(d)** 的推动 ⇒ 同一判据必须 false。
const stub = (await es.runEightSteps(EMO_STATE, { ...STEP4_STUB, 2: () => ({ status: 'resolved', value: { continuous: { emo_joy: { status: 'resolved', value: 1 * 1 - 0.5 * 0.03 } } } }) }))
  .values['emo8'];
check('NC5/负控制 无 g(d) 桩 ⇒ 判据必须 false', step2Predicate(stub?.continuous?.['emo_joy']) === false, `stub=${JSON.stringify(stub)}`);
// NC6（D3）照算桩：混合维却返回 resolved ＋ 已算 emo8 ⇒ 同一判据必须 false。
const computedStub = (await es.runEightSteps(MIXED_STATE, {
  ...STEP4_STUB,
  2: () => ({ status: 'resolved', value: { continuous: { emo_joy: { status: 'resolved', value: 1 } } } }),
}));
check(
  'NC6/负控制 D3 判据对「缺 β 仍照算」的桩必须 false',
  d3Predicate(computedStub.trace.find((t) => t.id === 2)?.status, computedStub.values['emo8'], { status: 'resolved' }) === false,
  `trace2=${computedStub.trace.find((t) => t.id === 2)?.status}`,
);
// NC7（D1）把 D1 原样的陈旧两句喂给同一判据 ⇒ 必须 false。
const STALE_SAMPLE = ' * 3. **[代码] 但内部公式未逐式转述**:第 2、3 步 —— 由调用方注入实现,未注入 ⇒ `undetermined`\n' +
  "    requirement: '四个加项都要在场;惯性残留必须有位置(公式未逐式转述 ⇒ 由调用方注入)',";
check('NC7/负控制 D1 判据对陈旧原文样本必须 false', d1Predicate(STALE_SAMPLE) === false, `sampleLen=${STALE_SAMPLE.length}`);
// NC8（D2）124 行的合成样本喂给同一口径 ⇒ 行数必为 124、故 136 判据 false。
const fake124 = Array.from({ length: 124 }, (_, i) => `line${String(i + 1)}`).join('\n') + '\n';
const fakeLines = fake124.split(/\r?\n/);
if (fakeLines[fakeLines.length - 1] === '') fakeLines.pop();
check('NC8/负控制 D2 判据对 124 行样本必须 false', (fakeLines.length === 136 && !Object.values({ total: fakeLines.length }).includes(124)) === false, `fakeTotal=${fakeLines.length}`);

const failed = results.filter((r) => !r.ok);
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'} ${r.name} —— ${r.detail}`);
console.log(`[check-partial-5] ${results.length - failed.length}/${results.length} 通过`);
process.exit(failed.length === 0 ? 0 : 1);
