#!/usr/bin/env node
/**
 * app/scripts/r113-modulation-amplitude-check.mjs —— R113 一·C-05／C-06 读数探针（不调模型、不写产品态）
 *
 * 判据面（只读 `app/dist` 与 `app/data`；同一句话、同一断面，**只换天气**）：
 *   A1 来源    ｜`ModAmplitude`（一档＝多少）仓内**无来源**：打印全仓装载口（`PIPELINE_BLOCK_KEYS`）与该件注释原文。
 *   A2 档在算  ｜晴 ⇒ `appraisalPleasantness=+1`；雨 ⇒ `decayNegativeRate=+1`（档不同、算式照旧）。
 *   A3 未载明写｜两轮都：`amplitude=null`、`targets=null`、`applied=false`、`reason='#39 幅度表未载'`，
 *              `why` 里有 `调制未载（缺振幅）`；`pipelineReading().modulation.reading` 同一句（产品回执口）。
 *   A4 不按 0  ｜两轮下游逐位相同：s3 唤醒基线行／s11 表达六维 —— 缺振幅**一分不改**（若按 0 参与则 targets 非空）。
 *   A5 负控制  ｜`amplitude=null` 却给 `targets` ⇒ `modulationSegmentOf` **真抛**（原文见输出）。
 *
 * 用法：node app/scripts/r113-modulation-amplitude-check.mjs
 * 退出码：0＝全 PASS；1＝有 FAIL。
 * 前置：node app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const dist = (p) => pathToFileURL(path.join(ROOT, 'app', 'dist', p)).href;
const DATA = (file) => JSON.parse(fs.readFileSync(path.join(ROOT, 'app', 'data', file), 'utf8'));

const results = [];
function check(name, cond, detail) {
  results.push({ name, ok: Boolean(cond) });
  console.log(`${cond ? 'PASS' : 'FAIL'} ${name}${detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`);
}
const reading = (name, value) => console.log(`READ ${name} ${JSON.stringify(value)}`);

const { runPipeline } = await import(dist('core/pipeline.js'));
const { modulationSegmentOf, modulationLoadOf, AMPLITUDE_MISSING_READING } = await import(dist('core/numeric/modulation.js'));
const { shapeOf } = await import(dist('core/perception/world-shape.js'));
const { NEUTRAL_EXPRESSION_BASELINE } = await import(dist('core/expression-derivation.js'));
const { pipelineReading, PIPELINE_BLOCK_KEYS } = await import(dist('adapters/entry-pipeline.js'));

// ── A1：幅度来源（全仓唯一的搬运口清单；`modulationAmplitude` 在，来源不在）──────
reading('A1 PIPELINE_BLOCK_KEYS（唯一搬运口，含 modulationAmplitude）', PIPELINE_BLOCK_KEYS);
const dataFiles = fs.readdirSync(path.join(ROOT, 'app', 'data')).filter((f) => f.endsWith('.json'));
const amplitudeKeyHits = dataFiles.filter((f) => fs.readFileSync(path.join(ROOT, 'app', 'data', f), 'utf8').includes('modulationAmplitude'));
const amplitudeShapeHits = dataFiles.filter((f) => /negativeRate|ambiguityThreshold/.test(fs.readFileSync(path.join(ROOT, 'app', 'data', f), 'utf8')));
reading('A1 app/data/*.json 里带 modulationAmplitude 的文件（取值来源）', amplitudeKeyHits);
reading('A1 app/data/*.json 里带 ModAmplitude 键名的文件（段形状声明，非取值来源）', amplitudeShapeHits);
check('A1 幅度表仓内无来源：没有任何 data 件给 modulationAmplitude 取值', amplitudeKeyHits.length === 0, amplitudeKeyHits);
check('A1 只有一份段形状声明（turn-cache-schema.json），无取值表', amplitudeShapeHits.length === 1 && amplitudeShapeHits[0] === 'turn-cache-schema.json', amplitudeShapeHits);

// ── 夹具（与 `scripts/h179-emotion-v4-wire-check.mjs` 同一支：静息值读 `s4-defaults.json`）──
const { EMOTION9_PERSISTENT, levelsOf } = await import(dist('core/emotion9.js'));
const s4 = DATA('s4-defaults.json');
const resting = {};
for (const row of s4.rows) {
  if (row.classId === 'C1' && typeof row.paramId === 'string' && row.paramId.startsWith('emo_') && typeof row.value === 'number') resting[row.paramId] = row.value;
}
const baseline = levelsOf(Object.fromEntries(EMOTION9_PERSISTENT.map((dim) => [dim, resting[dim]])));
const approved = DATA('approved-values-stage3.json');
const pushGain = approved.values.find((row) => row.id === 'inertia.push_gain_k')?.value;
const coeffs = Object.fromEntries(EMOTION9_PERSISTENT.map((dim) => [dim, pushGain]));

const SENTENCE = '你今天怎么这么晚才回我。';
const STUB = '{"d_joy":0.2,"d_sadness":-0.1,"d_disgust":0,"d_fear":0.15,"d_anger":0.05,"surprise":0.6}';
const clock = { now: () => ({ __kind: 'timestamp', epochSeconds: 1700000000 }) };
const fixtureDir = path.join(ROOT, '_tmp', 'r113');
fs.mkdirSync(fixtureDir, { recursive: true });
const fixtureMemory = path.join(fixtureDir, 'memory.json');
fs.writeFileSync(fixtureMemory, JSON.stringify({ schema: 'memory-library/v1', entries: [] }), 'utf8');
// 感知断面：五项 [0,1] 归一值（唤醒 0.6 ⇒ 天气的敏感度 0.6 ≥ 门槛 0.38 ⇒ 天气被注意到）。
const PERCEPT_SECTION = { anxiety: 0.4, fear: 0.3, arousal: 0.6, timePerception: 0.5, initiative: 0.5 };

async function runOnce(weather) {
  const run = await runPipeline(
    { clock, readSide: { memoryFile: fixtureMemory }, appraisalDelta: { reply: STUB }, bandwidth: { memoryCandidates: 40 } },
    {
      sentence: SENTENCE,
      deadline: { __kind: 'timestamp', epochSeconds: 1700000600 },
      worldShape: { shape: shapeOf('山地', '孤居'), seed: 'r113-amplitude' },
      worldBlock: { section: '山里的清晨，门外的雾还没散。', weather },
      state: { emotion: Object.fromEntries(EMOTION9_PERSISTENT.map((dim) => [dim, baseline[dim]])), expression: NEUTRAL_EXPRESSION_BASELINE },
      emotion9: { state: { levels: baseline, instantSurprise: null }, coeffs },
      percept: { section: PERCEPT_SECTION, previousAtEpochSeconds: null },
    },
  );
  const s5 = run.readings['s5'];
  const tuning = s5 !== undefined && s5.status === 'produced' ? s5.value.tuning : undefined;
  const s3 = run.readings['s3'];
  const s11 = run.readings['s11'];
  return {
    weather, run, tuning,
    arousalRow: s3 !== undefined && s3.status === 'produced' ? s3.value.filter((row) => row.id === 'emo_arousal') : s3,
    expression: s11 !== undefined && s11.status === 'produced' ? s11.value : s11,
    reading: pipelineReading(run).modulation ?? null,
  };
}

const sunny = await runOnce('晴');
const rainy = await runOnce('雨');
for (const one of [sunny, rainy]) {
  console.log(`\n──── 天气=${one.weather} ────`);
  reading(`${one.weather} s5.tuning`, one.tuning);
  reading(`${one.weather} pipelineReading().modulation（产品回执口）`, one.reading);
  reading(`${one.weather} s3 唤醒基线行`, one.arousalRow);
  reading(`${one.weather} s11 表达（句长／动作密度／自我暴露／主动）`, one.expression === undefined ? one.expression : {
    sentenceLength: one.expression.sentenceLength, actionDensity: one.expression.actionDensity,
    selfDisclosure: one.expression.selfDisclosure, initiative: one.expression.initiative,
  });
}

// ── A2：档在算（算式照旧；只产档不落值）──────────────────────────────────────
check('A2 晴：档 appraisalPleasantness=+1（§2.4 甲）', sunny.tuning?.steps?.appraisalPleasantness === 1, sunny.tuning?.steps);
check('A2 雨：档 decayNegativeRate=+1（§2.4 甲）', rainy.tuning?.steps?.decayNegativeRate === 1, rainy.tuning?.steps);
check('A2 两轮档不同（天气真的进到了档里）', JSON.stringify(sunny.tuning?.steps) !== JSON.stringify(rainy.tuning?.steps));

// ── A3：未载 ⇒ 明写（不空跑）───────────────────────────────────────────────
for (const one of [sunny, rainy]) {
  check(`A3 ${one.weather}：amplitude=null（未载，不是 0 幅度）`, one.tuning?.amplitude === null, one.tuning?.amplitude);
  check(`A3 ${one.weather}：targets=null（没落值）`, one.tuning?.targets === null, one.tuning?.targets);
  check(`A3 ${one.weather}：applied=false`, one.tuning?.applied === false, one.tuning?.applied);
  check(`A3 ${one.weather}：reason='#39 幅度表未载'`, one.tuning?.reason === '#39 幅度表未载', one.tuning?.reason);
  check(`A3 ${one.weather}：why 里有「调制未载（缺振幅）」`, typeof one.tuning?.why === 'string' && one.tuning.why.includes(AMPLITUDE_MISSING_READING), one.tuning?.why);
  check(`A3 ${one.weather}：产品回执 pipeline.modulation.reading＝调制未载（缺振幅）`, one.reading?.reading === AMPLITUDE_MISSING_READING && one.reading?.loaded === false, one.reading);
}
check('A3 读数原文', AMPLITUDE_MISSING_READING === '调制未载（缺振幅）', AMPLITUDE_MISSING_READING);

// ── A4：不按 0 参与（下游逐位相同）──────────────────────────────────────────
check('A4 晴↔雨 s3 唤醒基线行逐位相同（缺振幅一分不改）', JSON.stringify(sunny.arousalRow) === JSON.stringify(rainy.arousalRow));
const exprOf = (one) => JSON.stringify(one.expression === undefined || one.expression === null ? one.expression : {
  sentenceLength: one.expression.sentenceLength, actionDensity: one.expression.actionDensity,
  selfDisclosure: one.expression.selfDisclosure, initiative: one.expression.initiative,
});
check('A4 晴↔雨 s11 表达六维逐位相同（缺振幅一分不改）', exprOf(sunny) === exprOf(rainy));
check('A4 两轮 landing 全 false（没真落值，不是「落了 0」）', sunny.tuning?.landing?.appraisal === false && sunny.tuning?.landing?.baseline === false && sunny.tuning?.landing?.expression === false, sunny.tuning?.landing);

// ── A5：负控制（缺振幅却给落值 ⇒ 真抛）──────────────────────────────────────
const zeroTargets = {
  appraisal: { pleasantnessInput: 0, ambiguitySensitivity: 0 }, decay: { negativeRateFactor: 1 },
  baseline: { arousalDelta: 0 }, threshold: { ambiguityDelta: 0 },
  expression: { sentenceLengthScale: 1, actionDensityDelta: 0, selfDisclosureDelta: 0, initiativeDelta: 0 },
};
let negControl = null;
try {
  modulationSegmentOf({
    signal: { weather: '晴', daypart: '清晨', noticed: true }, section: { initiative: 0.5, arousal: 0.6 },
    amplitude: null, targets: zeroTargets,
    landing: { appraisal: false, baseline: false, expression: false }, why: null,
  });
} catch (error) { negControl = error instanceof Error ? error.message : String(error); }
reading('A5 负控制原文（amplitude=null ＋ targets=零值 落值）', negControl);
check('A5 缺振幅却给 targets ⇒ 真抛（不许静默按 0 参与）', typeof negControl === 'string' && negControl.includes(AMPLITUDE_MISSING_READING), negControl);
// 正控制：有幅度 ⇒ 真落值（同一函数、同一档），证明抛点不是「一律抛」。
const loaded = modulationSegmentOf({
  signal: { weather: '晴', daypart: '清晨', noticed: true }, section: { initiative: 0.5, arousal: 0.6 },
  amplitude: { appraisal: 0.1, negativeRate: 0.1, arousal: 0.1, ambiguityThreshold: 0.1, expression: 0.1 },
  targets: zeroTargets,
  landing: { appraisal: false, baseline: false, expression: false }, why: null,
});
const loadedReading = modulationLoadOf(loaded.segment);
reading('A5 正控制 reading（幅度给了 ⇒ 无「未载」这句话）', loadedReading);
check('A5 正控制：幅度给全 ⇒ reading=null（不误报未载）', loadedReading.loaded === true && loadedReading.reading === null, loadedReading);

const failed = results.filter((row) => !row.ok);
console.log(`\nR113 调制振幅：${results.length - failed.length}/${results.length} PASS`);
process.exit(failed.length === 0 ? 0 : 1);
