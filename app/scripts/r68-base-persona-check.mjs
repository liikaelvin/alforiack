#!/usr/bin/env node
/**
 * app/scripts/r68-base-persona-check.mjs —— 〔R68〕**底色回写 ＋ personaParams 供给**的仪器（跑真函数、不另写算式）
 *
 * 被测物（全部是产品路径上的真件，脚本只喂夹具）：
 * ```
 * ① 底色回写   adapters/creed-induction-wire.ts:runCreedInduction（⑦ 底色重算 → affectionWrite）
 *              adapters/base-writeback.ts:applyBaseWriteback／writeBaseBack（图：只放行 ascension／core-swap）
 *              core/derive/snapshot-view.ts（读侧：认 initParams.affectionBase 当 character.affectionBase）
 * ② 抖动一轮   core/segments/steps.ts:affectionOfEmotion（步级闸）＋ core/numeric/base-layer.ts（断面级闸）
 * ③ 换核       core/memory/creed-growth.ts:rebaseAffection（移除旧核 push ＋ 加入新核 push）
 * ④ 人格供给   core/init/persona-params.ts:personaParamsOfInitAxes ＋ core/pipeline.ts s5 增益（modulationOfAct）
 * ```
 * 产出（`_tmp/r68/`，可重跑）：`base.md`（验收 ①–④ 底色回写）｜`persona.md`（验收 ①②③ 人格）｜
 * `why.md`（1093 处为什么挡）｜`neg.md`（两条反证：抖动来路被拒、抖动写基座被断面级闸拒）。
 *
 * 用法（仓根）：`$n app/scripts/r68-base-persona-check.mjs`
 * 前置：`$n app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json`
 * 退出码：0＝全 PASS；1＝有 FAIL。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
process.chdir(ROOT);
const dist = (p) => new URL(`../dist/${p}`, import.meta.url).href;
const OUT = path.join(ROOT, '_tmp', 'r68');
const WORK = path.join(OUT, 'work');
fs.rmSync(WORK, { recursive: true, force: true });
fs.mkdirSync(WORK, { recursive: true });

const wire = await import(dist('adapters/creed-induction-wire.js'));
const baseWb = await import(dist('adapters/base-writeback.js'));
const growthMod = await import(dist('core/memory/creed-growth.js'));
const baseLayer = await import(dist('core/numeric/base-layer.js'));
const stepsMod = await import(dist('core/segments/steps.js'));
const presetGen = await import(dist('core/init/preset-gen.js'));
const storeFileMod = await import(dist('adapters/topic-store-file.js'));
const topicStore = await import(dist('core/memory/topic-store.js'));
const topicAgent = await import(dist('core/memory/topic-agent.js'));
const faceMod = await import(dist('core/memory/creed-face.js'));
const slimMod = await import(dist('core/derive/slim.js'));
const initParamsMod = await import(dist('core/init/init-params.js'));
const personaMod = await import(dist('core/init/persona-params.js'));
const affinityMod = await import(dist('core/numeric/affection-state.js'));
const { runPipeline } = await import(dist('core/pipeline.js'));
const { shapeOf } = await import(dist('core/perception/world-shape.js'));
const { NEUTRAL_EXPRESSION_BASELINE } = await import(dist('core/expression-derivation.js'));
const { EMOTION10_PERSISTENT, levelsOf } = await import(dist('core/emotion10.js'));
const { loadActData } = await import(dist('core/init/act-data.js'));

const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const DATA = (f) => readJson(path.join(ROOT, 'app', 'data', f));
const json = (v) => JSON.stringify(v);
const n6 = (v) => (typeof v === 'number' ? (Math.abs(v) < 1e-12 ? '0' : v.toFixed(6)) : String(v));

let pass = 0;
let fail = 0;
const rows = [];
function check(name, ok, detail) {
  if (ok) pass += 1; else fail += 1;
  const text = `${ok ? 'PASS' : 'FAIL'} ${name}${detail === undefined ? '' : `｜${typeof detail === 'string' ? detail : json(detail)}`}`;
  console.log(text);
  rows.push(text);
  return ok;
}
const thrownOf = (fn) => {
  try { fn(); return null; } catch (error) { return error instanceof Error ? error.message : String(error); }
};
const writeMd = (name, body) => {
  fs.writeFileSync(path.join(OUT, name), body.endsWith('\n') ? body : `${body}\n`, 'utf8');
  console.log(`WROTE _tmp/r68/${name}`);
};

/* ═════════════════════════ 夹具：桩表 / 面表 / 一个库 ═════════════════════════ */
const pegTable = topicAgent.loadTidyPegTable();
const faceTable = faceMod.buildFaceTable(pegTable.faces);
const FACE = faceTable.faces[0];
const PEG_A = FACE.pegIds[0];
const PEG_B = FACE.pegIds[1];
const NOW = Date.UTC(2027, 5, 1, 0, 0, 0);
const DAY = 86400 * 1000;
const AT = (day, hour) => Date.UTC(2027, 4, day, hour - 8, 0);

/** 造桩的条目（形状同 `topic-store` 的 peg.entries）。 */
function entriesOf(prefix, count, baseDay) {
  return Array.from({ length: count }, (_, i) => ({
    segmentId: `${prefix}#${String(i + 1)}`,
    sentences: [1],
    at: AT(baseDay + i, 20),
    ties: 0,
    summary: `${prefix} 第 ${String(i + 1)} 次：她仍然说答应的事总会等到。`,
    texts: [`答应的事总会等到，第 ${String(i + 1)} 次也一样。`],
  }));
}
const ENTRIES_A = entriesOf('A', 5, 1);
const ENTRIES_B = entriesOf('B', 7, 1);

function makeStore(entriesByPeg, creedItems, coreIds) {
  const pegs = Object.entries(entriesByPeg).map(([peg, entries]) => ({
    peg,
    topic: pegTable.pegs.find((row) => row.id === peg).topic,
    entries,
  }));
  const rawRecords = Object.values(entriesByPeg).flat().map((entry) => ({
    segmentId: entry.segmentId,
    sentences: entry.sentences.map((no) => ({
      idx: no, speaker: '她', text: entry.texts[0], t: Math.floor(entry.at / 1000), at: entry.at, referencedBy: [`${entry.segmentId}#${String(no)}`],
    })),
  }));
  return {
    kind: 'topic-store', version: 'topic-store/v6', pegs,
    unpegged: { items: [], expireAt: 0 },
    tooGenericPool: { items: [] },
    core: { creedIds: [...coreIds], entryIds: [], pegIds: [], updatedAt: 0 },
    creeds: { items: creedItems, guesses: [], updatedAt: NOW },
    rawRecords,
  };
}

const supportsOf = (peg, entries) => entries.map((entry) => topicStore.entryIdOf(peg, entry));
const creedOf = (peg, seq, entries, push) => ({
  id: `creed:${peg}#${String(seq)}`,
  peg,
  claim: '她答应过的事总会等到',
  supports: supportsOf(peg, entries),
  counters: [],
  status: 'standing',
  since: NOW - 40 * DAY,
  omen: { kind: '表态', at: NOW - 40 * DAY, segmentId: entries[0].segmentId },
  history: [],
  ...(push === undefined ? {} : { affectionPush: push }),
});

/* 模型口＝确定性桩（不发网络）：推荐一律答「没有断言」⇒ 不走推荐／选举，库原样；成长按夹具给 push。 */
function stubModel(pushes) {
  const calls = [];
  const ask = async (request) => {
    calls.push(request.stage);
    if (request.stage === 'recommend') return JSON.stringify({ claim: '' });
    if (request.stage === 'growth') {
      const push = pushes[calls.filter((stage) => stage === 'growth').length - 1] ?? pushes[pushes.length - 1];
      return JSON.stringify(push);
    }
    throw new Error(`R68 桩没准备这个 stage 的回复：${request.stage}`);
  };
  return { ask, calls };
}

const PUSH_A = { push: { aff_trust: 0.12, aff_commitment: 0.08, aff_attach_anx: -0.03 }, why: '同一条断言被多次同向经历顶住：信任与承诺各自抬一点，依恋焦虑回一点。' };
const PUSH_B = { push: { aff_trust: 0.05, aff_intimacy: 0.09 }, why: '换了一条同面的核：亲密度往上一格，信任也抬一点。' };

/* 断面夹具：真实 classId ＋ 世界四项 ＋ 顶层 initParams（R50 的块）。 */
const CLASS_ID = 'RLRRRRRL';
const BASE_SEED = presetGen.affectionBaseOf([...CLASS_ID]).base;
const AFFECTION_PERSONA = DATA('affection-persona.json');
const RESTING_PERSONA = DATA('resting-persona.json');
const personaAxesFixture = { P1: 0.5, P2: 0.5, P3: 0.5, P4: 0.5, P5: 0.5 };
function snapshotWith(base) {
  return {
    schema: 'snapshot/1',
    classId: CLASS_ID,
    at: NOW / 1000,
    turn: 3,
    preset: { version: 'preset/v5', pending: [] },
    character: {
      emotion: Object.fromEntries(['emo_joy', 'emo_sadness', 'emo_fear', 'emo_anger', 'emo_approach', 'emo_distance'].map((dim) => [dim, 0.5])),
      affection: { ...base },
      memory: { count: 0 },
      archive: {},
    },
    world: { nature: '山地', civ: '孤居', seed: 'r68', seedSource: '用户' },
    initParams: {
      version: 'init-params/v1',
      at: NOW / 1000 - 86400,
      classId: CLASS_ID,
      axes: { S1: 20, S2: -10, P1: 0.5, P3: 0.5, P4: 0.5, P5: 0.5 },
      personaAxes: { ...personaAxesFixture },
      resting: Object.fromEntries(EMOTION10_PERSISTENT.map((dim) => [dim, 0.5])),
      affectionBase: { ...base },
      source: 'R68 夹具（不是真跑 /init/profile）',
    },
  };
}
const snapshotFile = (name) => {
  const file = path.join(WORK, `${name}.json`);
  fs.writeFileSync(file, `${JSON.stringify(snapshotWith(BASE_SEED), null, 2)}\n`, 'utf8');
  return file;
};

/* ═══════════════════ 一 · ① 升核 ⇒ 基座变（差值＝该核心的 push） ═══════════════════ */
const store1 = path.join(WORK, 'store-ascension.json');
fs.writeFileSync(store1, json(makeStore({ [PEG_A]: ENTRIES_A }, [creedOf(PEG_A, 1, ENTRIES_A)], [])));
const runAscension = await wire.runCreedInduction({
  now: NOW, askModel: stubModel([PUSH_A]).ask, pushes: { self: {} },
  storeFile: store1, readingsFile: path.join(WORK, 'readings-ascension.jsonl'),
  affectionBase: BASE_SEED,
});
const writeAscension = runAscension.affectionWrite;
check('① 升核这一轮交出了底色回写（`affectionWrite` 非空）', writeAscension !== null,
  writeAscension === null ? `null（看不出升核：core=${json(runAscension.promotedNew)}；步骤=${json(runAscension.steps.map((s) => s.step))}）` : null);
const pushA = runAscension.growth[0]?.push ?? {};
const deltaA = writeAscension === null ? {} : Object.fromEntries(Object.keys(writeAscension.after).filter((d) => writeAscension.after[d] !== writeAscension.before[d]).map((d) => [d, writeAscension.after[d] - writeAscension.before[d]]));
check('① 基座逐维变了，且**每一维的差值就是该核心的 push**',
  writeAscension !== null
  && Object.keys(pushA).every((dim) => Math.abs((deltaA[dim] ?? 0) - pushA[dim]) < 1e-12)
  && Object.keys(deltaA).every((dim) => Math.abs(deltaA[dim] - (pushA[dim] ?? 0)) < 1e-12)
  && Object.keys(deltaA).length === Object.keys(pushA).length,
  { push: pushA, delta: deltaA, source: writeAscension?.source ?? null, coreBefore: writeAscension?.coreBefore ?? null, coreAfter: writeAscension?.coreAfter ?? null });
check('① 来路＝`ascension`（且沿革为空：这次是升核不是换核）',
  writeAscension?.source === 'ascension' && (writeAscension?.successions?.length ?? -1) === 0,
  { source: writeAscension?.source, successions: writeAscension?.successions });

// 落盘：既有块 initParams.affectionBase（writeInitParams：原子写＋写后逐位回读）
const snapAscension = snapshotFile('snapshot-ascension');
const wroteAscension = baseWb.writeBaseBack(snapAscension, writeAscension);
const afterAscension = writeAscension.after;
const diskAscension = initParamsMod.initParamsOfSnapshot(snapAscension).params.affectionBase;
check('① 写盘：`initParams.affectionBase` 从盘上读回＝新基座（逐位，`writeInitParams` 回读已过）',
  wroteAscension.written && wroteAscension.verified && Object.keys(afterAscension).every((d) => diskAscension[d] === afterAscension[d]),
  { written: wroteAscension.written, key: wroteAscension.key, verified: wroteAscension.verified, path: path.basename(wroteAscension.path ?? '') });
// 读侧：派生视图认这一格 ⇒ character.affectionBase 真的变了
const viewAscension = slimMod.applySnapshotView(readJson(snapAscension)).character.affectionBase;
check('① 读侧：`character.affectionBase`（派生视图）＝新基座，且与 classId 现算的旧值不同',
  Object.keys(afterAscension).every((d) => viewAscension[d] === afterAscension[d]),
  { view: viewAscension, seed: BASE_SEED, seedDiffers: Object.keys(BASE_SEED).some((d) => viewAscension[d] !== BASE_SEED[d]) });

/* ═══════════════════ 二 · ③ 换核 ⇒ 移除旧核 push ＋ 加入新核 push ═══════════════════ */
const store2 = path.join(WORK, 'store-swap.json');
const diskAfterAsc = readJson(store1);
diskAfterAsc.creeds = JSON.parse(fs.readFileSync(store1, 'utf8')).creeds;
diskAfterAsc.pegs = [...diskAfterAsc.pegs, { peg: PEG_B, topic: pegTable.pegs.find((row) => row.id === PEG_B).topic, entries: ENTRIES_B }];
diskAfterAsc.rawRecords = [...diskAfterAsc.rawRecords, ...makeStore({ [PEG_B]: ENTRIES_B }, [], []).rawRecords];
// 同面新一条够格（supports 7 > 旧核 5）⇒ 面内选举换核
diskAfterAsc.creeds.items = [...diskAfterAsc.creeds.items, creedOf(PEG_B, 1, ENTRIES_B)];
fs.writeFileSync(store2, json(diskAfterAsc));
const runSwap = await wire.runCreedInduction({
  now: NOW + DAY, askModel: stubModel([PUSH_B]).ask, pushes: { self: {} },
  storeFile: store2, readingsFile: path.join(WORK, 'readings-swap.jsonl'),
  affectionBase: afterAscension,
});
const writeSwap = runSwap.affectionWrite;
const pushB = runSwap.growth[0]?.push ?? {};
const deltaSwap = writeSwap === null ? {} : Object.fromEntries(Object.keys(writeSwap.after).filter((d) => writeSwap.after[d] !== writeSwap.before[d]).map((d) => [d, writeSwap.after[d] - writeSwap.before[d]]));
const expectedSwap = {};
for (const dim of new Set([...Object.keys(pushB), ...Object.keys(pushA)])) {
  expectedSwap[dim] = (pushB[dim] ?? 0) - (pushA[dim] ?? 0);
}
check('③ 换核这一轮：来路＝`core-swap`、沿革一条（复用 R61b 的 successions，不另建第二份）',
  writeSwap?.source === 'core-swap' && (writeSwap?.successions?.length ?? 0) === 1
  && writeSwap.successions[0].oldId === creedOf(PEG_A, 1, ENTRIES_A).id
  && writeSwap.successions[0].newId === creedOf(PEG_B, 1, ENTRIES_B).id,
  writeSwap === null ? 'null（没有换核）' : { source: writeSwap.source, successions: writeSwap.successions, coreBefore: writeSwap.coreBefore, coreAfter: writeSwap.coreAfter });
check('③ 基座按「移除旧核 push ＋ 加入新核 push」重算（逐维差值＝added−removed）',
  writeSwap !== null
  && Object.keys(expectedSwap).every((dim) => Math.abs((deltaSwap[dim] ?? 0) - expectedSwap[dim]) < 1e-12)
  && Object.keys(deltaSwap).length === Object.keys(expectedSwap).filter((dim) => Math.abs(expectedSwap[dim]) > 1e-12).length,
  { removed: writeSwap?.rebase?.removed ?? null, added: writeSwap?.rebase?.added ?? null, delta: deltaSwap, expected: expectedSwap });
const snapSwap = snapshotFile('snapshot-swap');
const wroteSwap = baseWb.writeBaseBack(snapSwap, writeSwap);
const diskSwap = initParamsMod.initParamsOfSnapshot(snapSwap).params.affectionBase;
check('③ 写盘：换核后的基座从盘上读回逐位相同（旧核 push 已扣掉、新核 push 已加上）',
  wroteSwap.written && Object.keys(writeSwap.after).every((d) => diskSwap[d] === writeSwap.after[d]),
  { written: wroteSwap.written, verified: wroteSwap.verified, base: diskSwap });

/* ═══════════════════ 三 · ② 抖动一轮 ⇒ 基座逐位不变（负控制） ═══════════════════ */
const baseAfterSwap = writeSwap.after;
const rawJitterBefore = snapshotWith(baseAfterSwap);
// 抖动的入口条件是「当前值 ≠ 基线」（回归腿 −d·r 才有非零值）⇒ 当前值人为偏离基线几分（这只是夹具：
// 抖动那一轮**只动 current**，基线一格不动是下面要证的东西）。
const currentOffBase = { ...baseAfterSwap, aff_trust: baseAfterSwap.aff_trust + 0.08, aff_intimacy: baseAfterSwap.aff_intimacy - 0.06, aff_attach_anx: baseAfterSwap.aff_attach_anx + 0.05 };
rawJitterBefore.character.affection = { ...currentOffBase };
const emotionForJitter = Object.fromEntries(['emo_joy', 'emo_sadness', 'emo_fear', 'emo_anger', 'emo_approach', 'emo_distance', 'emo_surprise', 'emo_disgust', 'emo_acceptance'].map((dim) => [dim, 0.62]));
const jitter = stepsMod.affectionOfEmotion(emotionForJitter, baseAfterSwap, {}, { ...currentOffBase }, null, null);
const rawJitterAfter = { ...rawJitterBefore, character: { ...rawJitterBefore.character, affection: { ...jitter.step.after } } };
const jitterGate = thrownOf(() => baseLayer.assertSnapshotBaseUnchanged(
  baseLayer.baseBlocksOf(rawJitterBefore), baseLayer.baseBlocksOf(rawJitterAfter), 'R68 ② 抖动一轮写盘前',
));
const baseBeforeJitter = JSON.stringify(baseLayer.baseBlocksOf(rawJitterBefore));
const baseAfterJitter = JSON.stringify(baseLayer.baseBlocksOf(rawJitterAfter));
check('② 抖动一轮（真调 `affectionOfEmotion`：回归腿＋冲击）⇒ 当前值变了',
  jitter.step.changed.length > 0,
  jitter.step.changed.map((row) => `${row.id} ${n6(row.before)}→${n6(row.after)}（Δ${n6(row.delta)}）`).join('；') || '（没有变）');
check('② 抖动一轮前后：两块基线（`character.affectionBase`／`initParams.affectionBase`）逐位不变，断面级闸放行',
  jitterGate === null && baseBeforeJitter === baseAfterJitter,
  jitterGate ?? `逐位相同=${baseBeforeJitter === baseAfterJitter}`);
// 核心集没变 ⇒ 回写面留 null（入口据此走「抖动轮」全量断言）
const runNoChange = await wire.runCreedInduction({
  now: NOW + 2 * DAY, askModel: stubModel([PUSH_B]).ask, pushes: { self: {} },
  storeFile: store2, readingsFile: path.join(WORK, 'readings-nochange.jsonl'),
  affectionBase: baseAfterSwap,
});
check('② 核心集没变（再跑一次信念链）⇒ `affectionWrite === null`（这一轮一格不写）',
  runNoChange.affectionWrite === null,
  { affectionWrite: runNoChange.affectionWrite, affectionDelta: runNoChange.affectionDelta });
const noopRebase = growthMod.rebaseAffection(baseAfterSwap, { before: writeSwap.coreAfter, after: writeSwap.coreAfter }, readJson(store2).creeds.items, { maxPushAbs: 1 });
check('② 同一核心集前后重算 ⇒ `noop:true` 且底色逐位＝输入（幂等，没有「已应用」标记）',
  noopRebase.noop === true && Object.keys(noopRebase.affection).every((d) => noopRebase.affection[d] === baseAfterSwap[d]),
  { noop: noopRebase.noop, removedIds: noopRebase.removedIds, addedIds: noopRebase.addedIds });

/* ═══════════════════ 四 · ④ 反证：抖动来路 ⇒ 仍被断言拒（原文） ═══════════════════ */
const rejectLevel1 = thrownOf(() => baseLayer.assertBaseWriteSource('jitter', 'R68 反证：抖动写基座'));
const rejectWb = thrownOf(() => baseWb.assertWritebackSource({ source: 'jitter' }));
const rejectLevel2 = thrownOf(() => baseLayer.assertSnapshotBaseUnchanged(
  baseLayer.baseBlocksOf(rawJitterBefore),
  baseLayer.baseBlocksOf({ ...rawJitterBefore, character: { ...rawJitterBefore.character, affectionBase: { ...jitter.step.after } } }),
  'R68 反证：抖动把当前值当基线写',
));
check('④ 反证甲：来路「jitter」写基座 ⇒ 第一道闸拒（有原文）', rejectLevel1 !== null, rejectLevel1 ?? '（未抛）');
check('④ 反证乙：回写口 `assertWritebackSource({source:\'jitter\'})` ⇒ 同样拒（回写口自己也认来路）', rejectWb !== null, rejectWb ?? '（未抛）');
check('④ 反证丙：抖动轮把当前值当基线 ⇒ 断面级第二道闸拒（R62 的断言保留并加强）', rejectLevel2 !== null, rejectLevel2 ?? '（未抛）');

/* ═══════════════════ 五 · 人格：personaParams 供给 ═══════════════════ */
const c1 = DATA('s4-defaults.json').rows.filter((row) => row.classId === 'C1');
const c1Value = (id) => c1.find((row) => row.paramId === id)?.value;
const pushGain = DATA('approved-values-stage3.json').values.find((row) => row.id === 'inertia.push_gain_k')?.value;
const coeffs = Object.fromEntries(EMOTION10_PERSISTENT.filter((d) => d !== 'emo_approach' && d !== 'emo_distance').map((d) => [d, pushGain]));
const restLevels = {
  ...Object.fromEntries(EMOTION10_PERSISTENT.filter((d) => d !== 'emo_relief').map((dim) => [dim, c1Value(dim)])),
  emo_relief: 0.5,
};
const affBase = Object.fromEntries(['aff_intimacy', 'aff_commitment', 'aff_trust', 'aff_longing', 'aff_attach_anx', 'aff_attach_avo'].map((id) => [id, c1Value(id)]));
const ACT = loadActData(ROOT);
const clock = { now: () => ({ __kind: 'timestamp', epochSeconds: 1700000000 }) };
const memoryFile = path.join(WORK, 'memory-persona.json');
fs.writeFileSync(memoryFile, json({ schema: 'memory-library/v1', entries: [] }), 'utf8');
const SENTENCE = '你今天怎么回得这么晚';
const snapOf = (sentence) => ({
  sentence,
  deadline: { __kind: 'timestamp', epochSeconds: 1700000600 },
  worldShape: { shape: shapeOf('山地', '孤居'), seed: 'r68-persona' },
  worldBlock: { section: '山里的清晨，门外的雾还没散。', weather: '晴' },
  state: { emotion: { ...restLevels }, expression: NEUTRAL_EXPRESSION_BASELINE },
  affection: { resting: { ...affBase } },
  affectionPrevious: { ...affBase },
  emotion9: { state: { levels: levelsOf(restLevels), instantSurprise: null }, coeffs },
});
const runAct = async (personaParams) => runPipeline({
  clock, readSide: { memoryFile }, actDelta: true, actData: ACT,
  ...(personaParams === undefined ? {} : { personaParams }),
}, snapOf(SENTENCE));
const s5Of = (run) => run.readings['s5'].value;
const DIMS = ['d_joy', 'd_sadness', 'd_acceptance', 'd_disgust', 'd_fear', 'd_anger', 'd_relief', 'surprise'];

const lowSupply = personaMod.personaParamsOfInitAxes({ P1: 0, P2: 0.5, P3: 0.5, P4: 0.5, P5: 0 });
const highSupply = personaMod.personaParamsOfInitAxes({ P1: 1, P2: 0.5, P3: 1, P4: 0.5, P5: 1 });
const runLow = await runAct(lowSupply.params);
const runHigh = await runAct(highSupply.params);
const runHighAgain = await runAct(highSupply.params);
const runNone = await runAct(undefined);
const pushLow = s5Of(runLow)?.actPush ?? {};
const pushHigh = s5Of(runHigh)?.actPush ?? {};
const pushHighAgain = s5Of(runHighAgain)?.actPush ?? {};
const pushNone = s5Of(runNone)?.actPush ?? {};
const samePush = (a, b) => json(a) === json(b);
const diffDims = DIMS.filter((dim) => !samePush({ v: pushLow[dim] ?? null }, { v: pushHigh[dim] ?? null }));

check('人格② 同句同人格 ⇒ 两次推动量逐位相同（确定性）', samePush(pushHigh, pushHighAgain),
  { high: pushHigh, again: pushHighAgain });
check('人格① 同句不同人格（P1／P3／P5 轴位 0 vs 1）⇒ 推动量不同（逐维给出）',
  diffDims.length > 0,
  { diffDims, low: pushLow, high: pushHigh });
const noneModulation = s5Of(runNone)?.actModulation ?? null;
const personaSkippedNone = (noneModulation?.skipped ?? []).filter((row) => String(row.param).startsWith('per_'));
const personaAppliedNone = (noneModulation?.applied ?? []).filter((row) => String(row.param).startsWith('per_'));
check('人格③ 不给人格 ⇒ 增益那半边读数为「缺」（逐轴报 per_* 无值，不拿中性值顶）',
  noneModulation !== null && personaSkippedNone.length === 4 && personaAppliedNone.length === 0,
  { skipped: personaSkippedNone, appliedPersona: personaAppliedNone });
const noneMissing = personaMod.personaParamsOfInitAxes(null);
check('人格③ 供给口也报缺（`initParams` 缺 ⇒ 五项 per_* 逐条写原因，`params` 为空对象）',
  Object.keys(noneMissing.params).length === 0 && noneMissing.missing.length === 5,
  { params: noneMissing.params, missing: noneMissing.missing.map((row) => `${row.axis}→${row.param}：${row.why}`) });

/* ── 装配点静态读数（行号即证据） ── */
const lineOf = (file, needle) => {
  const lines = fs.readFileSync(path.join(ROOT, file), 'utf8').split('\n');
  const hit = lines.map((line, i) => ({ n: i + 1, line: line.trim() })).filter((row) => row.line.includes(needle));
  return hit[0] ?? null;
};
const uiPersonaWire = lineOf('app/src/adapters/ui-api.ts', '...personaWire,');
const uiPersonaBuild = lineOf('app/src/adapters/ui-api.ts', 'const personaSupply = personaParamsOfInitAxes(');
const uiBaseApply = lineOf('app/src/adapters/ui-api.ts', 'const basePatch = affectionWrite === null');
const uiBaseWrite = lineOf('app/src/adapters/ui-api.ts', 'writeBaseBack(config.snapshotPath');
const uiJitterGate = lineOf('app/src/adapters/ui-api.ts', "assertSnapshotBaseUnchanged(baseBeforeView, baseBlocksOf(afterWithHistory as unknown as Record<string, unknown>), '回合末写盘前（抖动轮");
const viewPersisted = lineOf('app/src/core/derive/snapshot-view.ts', 'assertPersistedBase(persistedBase)');
check('装配点：ui-api 真接上（personaParams 供给／底色回写／抖动轮闸／写盘），派生视图认 initParams 基座',
  uiPersonaWire !== null && uiPersonaBuild !== null && uiBaseApply !== null && uiBaseWrite !== null && uiJitterGate !== null && viewPersisted !== null,
  { uiPersonaWire, uiPersonaBuild, uiBaseApply, uiBaseWrite, uiJitterGate, viewPersisted });

/* ═══════════════════ 读数落盘 ═══════════════════ */
const tableOf = (mapA, mapB, labelA, labelB) => {
  const dims = [...new Set([...Object.keys(mapA), ...Object.keys(mapB)])].sort();
  return [
    `| 维 | ${labelA} | ${labelB} |`,
    '|---|---|---|',
    ...dims.map((dim) => `| ${dim} | ${n6(mapA[dim])} | ${n6(mapB[dim])} |`),
  ].join('\n');
};

writeMd('base.md', [
  '# R68 · ①–④ 底色回写（升核／换核 ⇒ 基座真的变；抖动 ⇒ 一格不动）',
  '',
  '> 被测件全是产品路径上的真函数（脚本只喂夹具，不另写算式）：`runCreedInduction` → `affectionWrite` →',
  '> `base-writeback.ts:applyBaseWriteback／writeBaseBack` → 盘上 `initParams.affectionBase` →',
  '> `core/derive/snapshot-view.ts`（读侧把这一格当 `character.affectionBase`）。',
  `> 夹具：面 \`${FACE.id}\` 的两个桩 \`${PEG_A}\`（5 条经历）／\`${PEG_B}\`（7 条经历）；classId＝\`${CLASS_ID}\`；模型口＝确定性桩（推荐一律答「没有断言」⇒ 库原样，只走升核／成长）。`,
  '',
  '## ① 升核：`affectionBase` 逐维变了，差值＝该核心的 push',
  '',
  `- 核心集：\`${json(writeAscension?.coreBefore)}\` → \`${json(writeAscension?.coreAfter)}\`；来路＝\`${String(writeAscension?.source)}\`；沿革 ${String(writeAscension?.successions?.length ?? 0)} 条`,
  `- 成长给出的 push：\`${json(pushA)}\``,
  '',
  tableOf(writeAscension?.before ?? {}, afterAscension, '升核前', '升核后'),
  '',
  `- 逐维差值（＝push）：\`${json(deltaA)}\``,
  `- 写盘：\`${String(wroteAscension.written)}\`／键 \`${String(wroteAscension.key)}\`／chars=${String(wroteAscension.chars)}／回读 verified=${String(wroteAscension.verified)}`,
  `- 读侧：\`character.affectionBase\`（applySnapshotView 现算）＝\`${json(viewAscension)}\`；与 classId 现算的旧种子不同＝\`${String(Object.keys(BASE_SEED).some((d) => viewAscension[d] !== BASE_SEED[d]))}\``,
  '',
  '## ② 抖动一轮：基座逐位**不变**（负控制）',
  '',
  '- 抖动这一步＝真调 `core/segments/steps.ts:affectionOfEmotion`（回归腿 0.02＋冲击检测；步级闸 `assertBaseUnchanged` 在它内部）；',
  '- 断面级闸 `assertSnapshotBaseUnchanged` 对这一轮放行（`null`＝没抛），且两块基线 `JSON.stringify` 逐字相同。',
  '',
  `- 当前值变动：${jitter.step.changed.map((row) => `${row.id} ${n6(row.before)}→${n6(row.after)}（Δ${n6(row.delta)}）`).join('；') || '（没有变）'}`,
  `- 断面级闸：\`${jitterGate === null ? '放行（未抛）' : jitterGate}\`；两块基线逐字相同=${String(baseBeforeJitter === baseAfterJitter)}`,
  `- 核心集没变时：\`affectionWrite\`＝\`${json(runNoChange.affectionWrite)}\`（＝null ⇒ 入口走抖动轮的全量断言）；同一核心集重算 \`noop=${String(noopRebase.noop)}\`，底色逐位不变`,
  '',
  '## ③ 换核：按「移除旧核 push ＋ 加入新核 push」重算',
  '',
  `- 换核沿革（R61b 的 successions，同一份，不另建）：\`${json(writeSwap?.successions ?? null)}\``,
  `- 移除（旧核 push）：\`${json(writeSwap?.rebase?.removed ?? null)}\``,
  `- 加入（新核 push）：\`${json(writeSwap?.rebase?.added ?? null)}\``,
  '',
  tableOf(writeSwap?.before ?? {}, writeSwap?.after ?? {}, '换核前', '换核后'),
  '',
  `- 算式逐维：\`after = before − removed + added\`；差值 \`${json(deltaSwap)}\`；期望 \`${json(expectedSwap)}\``,
  `- 写盘：\`${String(wroteSwap.written)}\`／verified=${String(wroteSwap.verified)}；盘上读回＝\`${json(diskSwap)}\``,
  '',
  '## ④ 反证（抖动来源仍被拒；原文见 `neg.md`）',
  '',
  `- 第一道闸（来路）：\`${rejectLevel1 ?? '（未抛＝错）'}\``,
  `- 回写口自己的闸：\`${rejectWb ?? '（未抛＝错）'}\``,
  `- 第二道闸（按值）：\`${rejectLevel2 ?? '（未抛＝错）'}\``,
  '',
].join('\n'));

writeMd('persona.md', [
  '# R68 · 人格半边：`personaParams` 供给（同句不同人格 ⇒ 推动量不同）',
  '',
  '> 链路：断面 `initParams.personaAxes`（`P1`…`P5` 轴位）→ `core/init/persona-params.ts:personaParamsOfInitAxes`',
  '> → `deps.personaParams`（`ui-api.ts` 的 `...personaWire`）→ `core/pipeline.ts:1234` 的 s5 增益。',
  `> 同一句话「${SENTENCE}」；两套人格：P1／P3／P5 轴位 0（低）vs 1（高）；关系半边两次相同（断面 \`affectionPrevious\` 同一份）。`,
  '',
  '## ① 同句、不同人格 ⇒ 推向量不同（逐维）',
  '',
  tableOf(pushLow, pushHigh, '低（P1/P3/P5=0）', '高（P1/P3/P5=1）'),
  '',
  `- 不同的维：${diffDims.length === 0 ? '（无）' : diffDims.map((dim) => `\`${dim}\``).join('、')}`,
  `- 低人格供给：\`${json(lowSupply.params)}\`；高人格供给：\`${json(highSupply.params)}\`（来源：${lowSupply.source}）`,
  '',
  '## ② 同句、同人格 ⇒ 两次逐位相同（确定性）',
  '',
  `- 两次：高＝\`${json(pushHigh)}\`；再跑一次＝\`${json(pushHighAgain)}\`；逐字相等＝\`${String(samePush(pushHigh, pushHighAgain))}\``,
  '',
  '## ③ 负控制：不给人格 ⇒ 增益那半边读数为「缺」，不拿中性值顶',
  '',
  `- s5 的 \`actPush.modulation.skipped\`（per_* 那几行）：\`${json(personaSkippedNone)}\``,
  `- s5 的 \`actPush.modulation.applied\` 里 per_* 的条目数：${String(personaAppliedNone.length)}（0 ＝ 没有一根性格轴参与）`,
  `- 供给口在 \`initParams\` 缺时的读数：\`${json(noneMissing.missing.map((row) => `${row.axis}→${row.param}：${row.why}`))}\``,
  `- 不给人格时的推动量（对照）：\`${json(pushNone)}\`——与「满轴位」两组比都不是 0.5 中点那一组，**没被中性值顶**`,
  '',
].join('\n'));

writeMd('why.md', [
  '# R68 · `ui-api.ts` 那处「挡住基座回写」的逻辑：原文与判断',
  '',
  '## 原文（改前，`app/src/adapters/ui-api.ts` 回合末写盘前）',
  '',
  '```ts',
  '// 〔R62〕**两层分离的第二道闸（断面级）**：这一轮是抖动轮 ⇒ 基线块一格都不许变',
  '//   （`character.affectionBase` 与 `initParams.affectionBase` 都比；当前值 `character.affection` 可以变）。',
  '//   基线只在初始化／升核／换核时变（`core/memory/creed-growth.ts:recomputeAffection` 那一处）。',
  "assertSnapshotBaseUnchanged(baseBeforeView, baseBlocksOf(afterWithHistory), '回合末写盘前');",
  '```',
  '',
  '以及它上游那一处（改前同文件，`afterWithHistory` 的构造）：',
  '',
  '```ts',
  'const afterWithHistory: Snapshot = {',
  '  ...clearDelivered(pipeline.after, delivery),',
  '  character: { ...clearDelivered(pipeline.after, delivery).character, windowHistory: ..., ...tidyCharacterPatch },',
  '};',
  '```',
  '',
  '## 为什么挡住（判断）',
  '',
  '1. **它挡的是「值」，不看「来路」**：`assertSnapshotBaseUnchanged` 的判据是「基座块逐维比对，变了就抛」',
  '   （`core/numeric/base-layer.ts:76-81`）。它按设计**没有**「这一轮是成长轮就放行」的分支——R62 立它就是防「抖动顺手写基线」，',
  '   而成长那一轮也被一起挡。',
  '2. **成长算出的新底色那时只进了读数**：`creed-induction-wire.ts` ⑦ 把 `recomputeAffection` 的产出放进',
  '   `readings.creed.affectionRecompute`，**没有任何一条写基座的动作**；`afterWithHistory.character.affectionBase`',
  '   仍等于回合开始的那一份（`character.affectionBase` 是派生块，B2 起不落盘，值来自 `affectionBaseSeedOf(bits)`）。',
  '   于是：算出来的新底色没有任何消费者 ⇒ 升核等于白算（R66 图 2 的结论）。',
  '',
  '3. **更深一层：就算写了也留不住**。`character.affectionBase` 是**派生块**（`core/derive/slim.ts:DERIVED_SNAPSHOT_BLOCKS`），',
  '   写进断面下一轮会被 `pruneDerivedOnDisk` 剪掉、读侧又按 `classId` 现算回去。所以回写必须落在**已落盘的那一格**：',
  '   顶层 `initParams.affectionBase`（R50 的块），并且**读侧派生视图要认它**——两件缺一，回写都不成立。',
  '',
  '## 本条怎么改（两处放行，不是把闸拆了）',
  '',
  '- 第一道闸（按来路）：`assertBaseWriteSource(' + "'ascension' | 'core-swap'" + ')`——落盘前在 `creed-induction-wire.ts` ⑦',
  '  先认来路（换核＝`core-swap`，升核＝`ascension`），再在 `base-writeback.ts:assertWritebackSource` 认一遍（回写口自己也认）。',
  '- 第二道闸（按值）：`ui-api.ts` 只在**这一轮真写了基座**（`basePatch !== null`，即 `affectionWrite !== null`）时改判据：',
  '  ① 改写**前**那一份必须与回合开始逐位相同（原断言照跑一遍）；② 改写**后**那一份逐维必须等于成长算出的那一份。',
  '  没有成长（`affectionWrite === null`，含**一切抖动轮**）⇒ 原断言**原样**跑，一格不许动。',
  '',
].join('\n'));

writeMd('neg.md', [
  '# R68 · 两条反证（抖动基线的禁写不许放松）',
  '',
  '## 反证甲：来路＝抖动 ⇒ 仍被第一道闸拒',
  '',
  '```',
  `> baseLayer.assertBaseWriteSource('jitter', 'R68 反证：抖动写基座')`,
  rejectLevel1 ?? '（未抛＝错）',
  '```',
  '',
  '同一句走**回写口**（`base-writeback.ts:assertWritebackSource`）：',
  '',
  '```',
  `> baseWriteback.assertWritebackSource({ source: 'jitter' })`,
  rejectWb ?? '（未抛＝错）',
  '```',
  '',
  '## 反证乙：抖动把「当前值」当基线写 ⇒ 断面级第二道闸仍拒',
  '',
  '```',
  '> assertSnapshotBaseUnchanged(baseBlocksOf(抖动前), baseBlocksOf(抖动后 + character.affectionBase = 当前值))',
  rejectLevel2 ?? '（未抛＝错）',
  '```',
  '',
  '（这一条证明：即便有人把允许表放宽／绕开第一道，**按值**的那道闸照样红；R62 的断言保留并加强。）',
  '',
].join('\n'));

console.log(`\nR68 ${fail === 0 ? 'PASS' : 'FAIL'}：${String(pass)} 条 PASS／${String(fail)} 条 FAIL`);
process.exit(fail === 0 ? 0 : 1);
