#!/usr/bin/env node
/**
 * app/scripts/h104-bandwidth-check.mjs —— 〔H104·A-19／A-14〕带宽系数**一个系数落三处**的仪器
 *
 * 跑法（先 tsc 出 `app/dist`；cwd＝工作区根）：
 *   <node> app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json
 *   <node> app/scripts/h104-bandwidth-check.mjs   # 末行 H104 BANDWIDTH CHECK PASS，exit 0
 *
 * 检查项（对应派单判据）：
 *   B1 唯一算式：`recall.ts` 里那行本地 `Math.ceil(n * (1 - request.arousal))` **0 命中**；
 *      窗口容量改调 `numeric/bandwidth.ts` 的 `budgetOf` ＋ `bandwidthCoefficientOf`（源码读数）。
 *   B2 三处分别可观测：输入保真／记忆读写／输出组织**各有读数**（`coefficient`／`full`／`granted`／`ratio`）。
 *   B3 系数变 ⇒ 三处同时变（同一个系数，不是三套重标定）。
 *   B4 负控制（必须真红）：只改三处中**一处**的读数输入（不改系数）⇒ 一致式断言必须红。
 *   B5 A-14 四条可观察面各有读数；②答不答得对题／④判断力 **记 pending**（仓内无代码通道，不编文案）。
 *   B6 `assertSilenceOrthogonal` 未被削弱（同置仍抛）。
 *
 * 夹具数值（`full`／`arousal`／`declaredCapChars`）都是**仪器自选**，不是产品值：产品侧这些数由调用方注入。
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = process.cwd();
const dist = (f) => pathToFileURL(path.join(ROOT, 'app', 'dist', f)).href;
const src = (f) => path.join(ROOT, 'app', 'src', f);

for (const file of ['core/numeric/bandwidth.js', 'core/reply.js', 'core/pipeline.js', 'core/perception/world-shape.js', 'core/expression-derivation.js']) {
  if (!fs.existsSync(path.join(ROOT, 'app', 'dist', file))) {
    console.error(`缺产物 app/dist/${file}\n先跑：<node> app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json`);
    process.exit(1);
  }
}

const bw = await import(dist('core/numeric/bandwidth.js'));
const reply = await import(dist('core/reply.js'));
const pipe = await import(dist('core/pipeline.js'));
const shape = await import(dist('core/perception/world-shape.js'));
const expr = await import(dist('core/expression-derivation.js'));

const problems = [];
let checks = 0;
function check(name, ok, detail) {
  checks += 1;
  if (ok) { console.log(`PASS ${name}`); return; }
  problems.push(`${name} :: ${detail}`);
  console.log(`FAIL ${name} :: ${detail}`);
}
function thrown(fn) {
  try { fn(); return null; } catch (error) { return error instanceof Error ? error.message : String(error); }
}

/* ───────── B1：唯一算式（源码读数） ───────── */
const recallText = fs.readFileSync(src('core/subconscious/recall.ts'), 'utf8');
const oldFormulaHits = recallText.split('\n')
  .map((line, index) => ({ line, no: index + 1 }))
  .filter((item) => item.line.includes('Math.ceil(n * (1 - request.arousal))'));
console.log(`[源] recall.ts 本地算式 "Math.ceil(n * (1 - request.arousal))" 命中 ${oldFormulaHits.length} 行`);
for (const hit of oldFormulaHits) console.log(`  HIT recall.ts:${hit.no}`);
check('B1-a 旧本地算式 0 命中（算式只在 numeric/bandwidth.ts 一处）', oldFormulaHits.length === 0, JSON.stringify(oldFormulaHits));
check('B1-b recall.ts 改为调用 bandwidth（budgetOf ＋ bandwidthCoefficientOf）',
  recallText.includes('budgetOf(') && recallText.includes('bandwidthCoefficientOf(') && recallText.includes("from '../numeric/bandwidth.js'"),
  '未见调用');
check('B1-c 「1 − arousal」只在 bandwidth.ts 里出现一次（源码计数）',
  fs.readFileSync(src('core/numeric/bandwidth.ts'), 'utf8').split('return 1 - arousal;').length - 1 === 1,
  '系数式命中数不为 1');

/* ───────── B2／B3：三处读数且在同一个系数下同时变 ───────── */
const FIXTURE = { inputCandidates: 10, memoryCandidates: 8, declaredCapChars: 100 };
const at = (arousal) => bw.bandwidthOf({ arousal, ...FIXTURE });
const low = at(0.2); // c = 0.8
const high = at(0.6); // c = 0.4
const facesOf = (reading) => [reading.faces.inputFidelity, reading.faces.memoryIO, reading.faces.outputOrganization];
const faceRows = (reading) => facesOf(reading).map((face) => `${face.face}:full=${face.full},granted=${face.granted},ratio=${face.ratio.toFixed(4)},c=${face.coefficient}`);
console.log(`[系数 c=0.8] ${faceRows(low).join(' | ')}`);
console.log(`[系数 c=0.4] ${faceRows(high).join(' | ')}`);
check('B2-a 三面各有读数且都吃同一个系数',
  facesOf(low).length === 3 && facesOf(low).every((face) => face.coefficient === low.coefficient),
  JSON.stringify(facesOf(low).map((face) => face.coefficient)));
check('B2-b 面名机读三值齐（input-fidelity／memory-io／output-organization）',
  facesOf(low).map((face) => face.face).join(',') === 'input-fidelity,memory-io,output-organization',
  facesOf(low).map((face) => face.face).join(','));
check('B3-a 系数变 ⇒ 三处 granted 同时变（没有一个面被漏掉）',
  facesOf(low).every((face, index) => face.granted !== facesOf(high)[index].granted),
  `${faceRows(low).join('|')} vs ${faceRows(high).join('|')}`);
check('B3-b granted 与 budgetOf 一致（读数可复算）',
  facesOf(low).every((face) => face.granted === bw.budgetOf(face.full, low.coefficient)),
  JSON.stringify(facesOf(low).map((face) => face.granted)));
check('B3-c arousal 越界／非数 ⇒ 抛（系数无默认值）',
  thrown(() => bw.bandwidthCoefficientOf(1.5)) !== null && thrown(() => bw.bandwidthCoefficientOf(Number.NaN)) !== null,
  '未抛');

/* ───────── B4：负控制（只改一处 ⇒ 一致式必红） ───────── */
/** 一致式：三面系数相等 ∧ 每面 granted == budgetOf(full, coefficient)。 */
function assertConsistent(reading) {
  const faces = facesOf(reading);
  const coefficients = new Set(faces.map((face) => face.coefficient));
  if (coefficients.size !== 1) throw new Error(`三面系数不一致：${[...coefficients].join(',')}`);
  for (const face of faces) {
    const want = bw.budgetOf(face.full, face.coefficient);
    if (face.granted !== want) throw new Error(`${face.face} 的 granted=${face.granted} ≠ budgetOf(${face.full}, ${face.coefficient})=${want}`);
  }
  return 'consistent';
}
const healthy = thrown(() => assertConsistent(low));
const doctored = { ...low, faces: { ...low.faces, outputOrganization: { ...low.faces.outputOrganization, full: 50 } } };
const doctoredResult = thrown(() => assertConsistent(doctored));
check('B4-a 正控制：原件过一致式', healthy === null, String(healthy));
check('B4-b 负控制：只改「输出组织」面的 full（不动系数）⇒ 一致式真红',
  doctoredResult !== null && doctoredResult.includes('output-organization'), String(doctoredResult));
const doctoredCoeff = { ...low, faces: { ...low.faces, memoryIO: { ...low.faces.memoryIO, coefficient: 0.99 } } };
check('B4-c 负控制：只改「记忆读写」面的系数 ⇒ 三面系数一致式真红',
  thrown(() => assertConsistent(doctoredCoeff)) !== null, '未红');

/* ───────── B5：A-14 四条可观察面 ───────── */
const verdictAsleep = reply.awarenessReplyVerdict({ status: 'resolved', band: 6, forced: null, wake: { name: null, stimuliNeeded: null, stimuliSoFar: null }, reason: null }, '喂');
const verdictAwake = reply.awarenessReplyVerdict({ status: 'resolved', band: 1, forced: null, wake: { name: null, stimuliNeeded: null, stimuliSoFar: null }, reason: null }, '喂');
const facesAsleep = reply.observableFacesOf(verdictAsleep, { coefficient: 0.5, declaredCapChars: 100 });
const facesAwake = reply.observableFacesOf(verdictAwake, { coefficient: 0.5, declaredCapChars: 100 });
const faceKeys = ['responds', 'onTopic', 'sentenceOrg', 'judgment'];
console.log(`[A-14] 睡着档：${faceKeys.map((key) => `${key}=${String(facesAsleep[key].value)}（${facesAsleep[key].source}）`).join(' | ')}`);
check('B5-a 四面键齐（responds／onTopic／sentenceOrg／judgment）',
  faceKeys.every((key) => facesAsleep[key] !== undefined), Object.keys(facesAsleep).join(','));
check('B5-b ① 回不回有读数：睡着=0、醒着=1',
  facesAsleep.responds.value === 0 && facesAwake.responds.value === 1,
  `${String(facesAsleep.responds.value)}/${String(facesAwake.responds.value)}`);
check('B5-c ③ 句子组织有读数（带宽系数 0.5 × 句长上限 100 ⇒ 50）且带降级量',
  facesAsleep.sentenceOrg.value === 0.5 && facesAsleep.sentenceOrg.degradation === 0.5,
  JSON.stringify(facesAsleep.sentenceOrg));
check('B5-d ②④ 记 pending（无代码通道，不编文案、不冒充已落）',
  facesAsleep.onTopic.value === null && facesAsleep.judgment.value === null
  && facesAsleep.onTopic.source.startsWith('pending:') && facesAsleep.judgment.source.startsWith('pending:'),
  JSON.stringify({ onTopic: facesAsleep.onTopic, judgment: facesAsleep.judgment }));
check('B5-e 未注入带宽系数 ⇒ ③ 记 null 并点名未注入（不按 1 顶）',
  reply.observableFacesOf(verdictAwake, null).sentenceOrg.value === null
  && reply.observableFacesOf(verdictAwake, null).sentenceOrg.source.includes('未注入'),
  JSON.stringify(reply.observableFacesOf(verdictAwake, null).sentenceOrg));

/* ───────── B6：正交守卫未被削弱 ───────── */
check('B6-a refusal=true 且 silent=true ⇒ 仍抛',
  thrown(() => reply.assertSilenceOrthogonal({ refusal: true, silent: true })) !== null, '未抛');
check('B6-b 单独 refusal=true 或 silent=true 均不抛',
  thrown(() => reply.assertSilenceOrthogonal({ refusal: true, silent: false })) === null
  && thrown(() => reply.assertSilenceOrthogonal({ refusal: false, silent: true })) === null, '误抛');

/* ───────── B7：管道带出「记忆读写面」读数（第二处消费） ───────── */
const clock = { now: () => ({ __kind: 'timestamp', epochSeconds: 1700000000 }) };
const snap = {
  sentence: '喂，你在吗',
  deadline: { __kind: 'timestamp', epochSeconds: 1700000600 },
  worldShape: { shape: shape.shapeOf('山地', '孤居'), seed: 'h104-bandwidth-check' },
  worldBlock: { section: '山里的清晨，门外的雾还没散。', weather: '晴' },
  state: { emotion: {}, expression: expr.NEUTRAL_EXPRESSION_BASELINE },
};
// 读侧材料文件走**本仪器自己的空夹具**（不依赖 `app/runtime/memory.json` 的当前内容：那是运行态，
// 会随产品运行被改；本仪器只证带宽读数，不证运行态）。
const FIXTURE_MEMORY = path.join(ROOT, '_tmp', 'h104', 'bandwidth-check-memory.json');
fs.mkdirSync(path.dirname(FIXTURE_MEMORY), { recursive: true });
fs.writeFileSync(FIXTURE_MEMORY, JSON.stringify({ schema: 'memory-library/v1', entries: [] }), 'utf8');
const readSide = { memoryFile: FIXTURE_MEMORY };
const runPlain = await pipe.runPipeline({ clock, readSide }, snap);
const runBw = await pipe.runPipeline({ clock, readSide, bandwidth: { arousal: 0.4, memoryCandidates: 8 } }, snap);
console.log(`[管道] 未注入 bandwidth ⇒ ${String(runPlain.bandwidth)}`);
console.log(`[管道] 注入 ⇒ c=${runBw.bandwidth?.coefficient} 面=${JSON.stringify(runBw.bandwidth?.memoryIO)}`);
check('B7-a 未注入 ⇒ 这一格缺席（不是「没降级」）', runPlain.bandwidth === undefined, JSON.stringify(runPlain.bandwidth));
check('B7-b 注入 ⇒ 系数与 recall／出话层同一个数（1−arousal）',
  runBw.bandwidth?.coefficient === 0.6 && runBw.bandwidth?.memoryIO.coefficient === 0.6,
  JSON.stringify(runBw.bandwidth));
check('B7-c 记忆读写面读数可复算（granted == budgetOf(8, 0.6)）',
  runBw.bandwidth?.memoryIO.granted === bw.budgetOf(8, 0.6),
  JSON.stringify(runBw.bandwidth?.memoryIO));

if (problems.length > 0) {
  for (const problem of problems) console.error(`H104 BANDWIDTH CHECK FAIL ${problem}`);
  process.exit(1);
}
console.log(`H104 BANDWIDTH CHECK PASS checks=${checks}`);
process.exit(0);
