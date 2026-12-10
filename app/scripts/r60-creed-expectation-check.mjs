#!/usr/bin/env node
/**
 * app/scripts/r60-creed-expectation-check.mjs —— 〔R60〕**信念链 ＋ 期待链**的实跑读数
 *
 * 两件被测物（都是**产品路径上的真实函数**，不是本脚本另写一份）：
 * ```
 * ① 信念链：adapters/creed-induction-wire.js:runCreedInduction
 *    征兆 detectOmen → 推荐 recommendClaim → 选举 electClaim → 计票 applyElection
 *    → 升核心 promoteCore → 成长 growCreedOnAscension → 底色重算 recomputeAffection
 * ② 期待链：adapters/expectation-wire.js:advanceExpectations ／ recordExpectations
 *    识别 detectExpectations → 兑现 judgeFulfillment → 渴望 longingOf（两阶段）
 * ```
 * 五份读数（`_tmp/r60/`）：`creed.md`（调用链＋三次验收）｜`creed-neg.md`（「某一次」不立住）｜
 * `expect.md`（期待定义／兑现判定／三次读数）｜`longing.md`（两阶段曲线：先升后降）｜`pending.md`（pendingDriver 已清）。
 *
 * ## 模型口＝确定性桩（**明写**，不发网络、零费用、可重复）
 * 本机没有可用的本地模型端点（`app/data/model-routes.json` 的 `local-8089` 未起），云端不连
 * （`team/external-ref-policy.md`）⇒ 推荐／选举／成长三阶段的回复由本脚本按夹具逐条给（下表），
 * **判据仍是既有实现判的**：`recommendClaim` 的形式校验、`electClaim` 的票面／普适性校验、
 * `applyElection` 的计票、`promoteCore` 的三条门槛、`recomputeAffection` 的式子，全部由 `app/dist` 里的
 * 真函数执行；本脚本只喂字符串。桩回复原文逐条写进 `_tmp/r60/creed.md`，核验方可逐条复算。
 *
 * 用法：`node app/scripts/r60-creed-expectation-check.mjs`（cwd 任意；前置 `tsc -p app/tsconfig.build.json`）
 * 退出码：0＝全 PASS；1＝有 FAIL。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
process.chdir(ROOT);
const dist = (p) => new URL(`../dist/${p}`, import.meta.url).href;
const OUT = path.join(ROOT, '_tmp', 'r60');
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

const wire = await import(dist('adapters/creed-induction-wire.js'));
const expWire = await import(dist('adapters/expectation-wire.js'));
const expCore = await import(dist('core/memory/expectation-window.js'));
const affection = await import(dist('core/segments/steps.js'));
const affectionState = await import(dist('core/numeric/affection-state.js'));
const presetGen = await import(dist('core/init/preset-gen.js'));
const storeFileMod = await import(dist('adapters/topic-store-file.js'));
const topicStore = await import(dist('core/memory/topic-store.js'));
const topicAgent = await import(dist('core/memory/topic-agent.js'));

let pass = 0;
let fail = 0;
const lines = [];
const check = (name, ok, detail = '') => {
  if (ok) pass += 1; else fail += 1;
  const text = `${ok ? 'PASS' : 'FAIL'} ${name}${detail === '' ? '' : `｜${typeof detail === 'string' ? detail : JSON.stringify(detail)}`}`;
  console.log(text);
  lines.push(text);
  return ok;
};
const md = (name, rows) => fs.writeFileSync(path.join(OUT, name), `${rows.join('\n')}\n`, 'utf8');
const iso = (ms) => new Date(ms).toISOString();
const write = (name, body) => fs.writeFileSync(path.join(OUT, name), body.endsWith('\n') ? body : `${body}\n`, 'utf8');

// ── 桩：模型口（脚本化回复，按 stage 分派；账本记下每次喂的 stage 与回复原文） ──────────────
function stubModel(script) {
  const calls = [];
  const ask = async (request) => {
    calls.push({ stage: request.stage, attempt: request.attempt, promptHead: request.prompt.slice(-320) });
    const reply = script(request, calls.length);
    if (typeof reply !== 'string') throw new Error(`桩没有为这次调用准备回复：stage=${request.stage}`);
    calls[calls.length - 1].reply = reply;
    return reply;
  };
  return { ask, calls };
}

// ── 夹具：一个桩 ＋ N 条同向经历（同段 raw 记录；句号与 entry.sentences 对齐） ────────────────
const PEG_TABLE = topicAgent.loadTidyPegTable();
const PEG = PEG_TABLE.pegs.find((row) => row.topic.includes('等')) ?? PEG_TABLE.pegs[0];
const PEG_ID = PEG.id;
const PEG_TOPIC = PEG.topic;
const at = (day, hour, minute = 0) => Date.UTC(2026, 9, day, hour - 8, minute, 0); // 2026-10（UTC+8）

/** 造库：entries = [{segmentId, sentences:[1..], texts:[…], at, summary}]。 */
function makeStore(entries) {
  const pegs = [{
    peg: PEG_ID,
    topic: PEG_TOPIC,
    entries: entries.map((entry) => ({ segmentId: entry.segmentId, summary: entry.summary, sentences: entry.sentences, at: entry.at, ties: 0 })),
  }];
  const rawRecords = entries.map((entry) => ({
    segmentId: entry.segmentId,
    sentences: entry.sentences.map((no, index) => ({
      idx: no, speaker: '她', text: entry.texts[index], t: Math.floor(entry.at / 1000), at: entry.at, referencedBy: [`${entry.segmentId}#${String(no)}`],
    })),
  }));
  return {
    kind: 'topic-store', version: 'topic-store/v6', pegs,
    unpegged: { items: [], expireAt: 0 },
    tooGenericPool: { items: [] },
    core: { creedIds: [], entryIds: [], pegIds: [], updatedAt: 0 },
    creeds: { items: [], guesses: [], updatedAt: 0 },
    rawRecords,
  };
}

const SAME_DIRECTION = [
  { segmentId: 'A#1', sentences: [1, 2], at: at(20, 20, 0), summary: '她说答应过的事就一定等到，这次也一样。', texts: ['我说过答应你的事就一定等到。', '这次也一样，我不催。'] },
  { segmentId: 'A#2', sentences: [1, 2], at: at(21, 20, 0), summary: '她又一次说答应的事会等到，像上回一样。', texts: ['答应的事我会等到。', '上回也是这样。'] },
  { segmentId: 'A#3', sentences: [1, 2], at: at(22, 20, 0), summary: '她还是说答应的事总会等到，从不改口。', texts: ['答应的事总会等到。', '我从不改口。'] },
];
const ONE_TIME = [
  { segmentId: 'B#1', sentences: [1, 2], at: at(24, 21, 0), summary: '她说今晚这一次答应等他到十点，就这一回。', texts: ['今晚这一次我答应等你到十点。', '就这一回。'] },
];

const CLAIM = '她答应过的事总会等到';
const ONCE_CLAIM = '她说过的话算数';

const storePath = (name) => path.join(OUT, `${name}.json`);
const readingsPath = (name) => path.join(OUT, `${name}.jsonl`);

// ── 验收 A①：3 条同向 ⇒ 1 条候选信念（推荐原文 ＋ 选举票数） ─────────────────────────────
const storeA = storePath('store-a');
fs.writeFileSync(storeA, JSON.stringify(makeStore(SAME_DIRECTION)));
const factsA = SAME_DIRECTION.length;
const modelA = stubModel((request) => {
  if (request.stage === 'recommend') return JSON.stringify({ claim: CLAIM });
  if (request.stage === 'elect') {
    return JSON.stringify({
      generality: '规律',
      votes: Array.from({ length: factsA }, (_, index) => ({ id: `f${String(index + 1)}`, vote: index === 0 ? '无关' : '支持' })),
    });
  }
  throw new Error('A 不该走到成长（还没到升核心门槛）');
});
const runA = await wire.runCreedInduction({
  now: at(23, 9, 0), askModel: modelA.ask, pushes: { self: { emo_joy: 0.42 } },
  storeFile: storeA, readingsFile: readingsPath('a'),
});
const storeAfterA = storeFileMod.readTopicStore(storeA, PEG_TABLE).store;
const poolA = storeAfterA.creeds;
const creedA = (poolA?.items ?? [])[0];
check('A① 三条同向经历 ⇒ 恰好 1 条候选信念立住', (poolA?.items ?? []).length === 1, `${(poolA?.items ?? []).length} 条`);
check('A① 推荐原文＝夹具给的那一句（形式校验由 recommendClaim 判）', runA.standing[0]?.claim === CLAIM, runA.standing[0]?.claim ?? 'none');
const votesA = runA.steps.find((step) => step.step === '选举')?.numbers?.counts;
check('A① 选举票数＝支持 2／反对 0／无关 1（每条事实一票，征兆段算一票）',
  votesA?.支持 === 2 && votesA?.反对 === 0 && votesA?.无关 === 1, votesA);
check('A① 信念落库：supports=2、counters=0、status=standing、since=征兆那一刻',
  creedA?.supports.length === 2 && creedA?.counters.length === 0 && creedA?.status === 'standing' && creedA?.since === SAME_DIRECTION[2].at,
  { supports: creedA?.supports.length, counters: creedA?.counters.length, status: creedA?.status, since: creedA === undefined ? null : iso(creedA.since) });

// ── 验收 A③：立住后再给 5 条支持 ⇒ 升核心（supports／counters／天数三项读数）＋ A④ 成长 ──────────
// 读法：规格 §六 的三条门槛是「lead≥5、counters=0、≥30 天」。
// 〔R61b〕`coreMax=5` 的条目上限已由所有者裁定取消（「每个面一条，面内选举」⇒ 按面 12 槽）：
// 这里原来拿 supports=7 撞上限那一遍，现在照实交出「不再报错、照样升进该面的槽」。
//   ① 立住（supports=2）再给 **5** 条支持 ⇒ supports=7 ⇒ 三条门槛全过 ⇒ 升核心（该面 1 槽）；
//   ② 同一夹具再给 2 条（supports=5）⇒ 同样升核心 ⇒ 成长 ⇒ 底色重算。
const baseA = presetGen.affectionBaseOf([...'RLRRRRRL']);
const NOW_A3 = SAME_DIRECTION[2].at + 31 * 86400 * 1000; // 立住之后 31 天 ⇒ 过 30 天门槛

/** 造「立住之后再加 N 条支持」的一次跑（信念池从 A① 的原样搬过去：同断言 ⇒ 追加 supports）。 */
async function runAddSupports(extraCount, name) {
  const extras = Array.from({ length: extraCount }, (_, index) => ({
    segmentId: `A#${String(10 + index)}`,
    sentences: [1],
    at: at(23 + index, 20, 0),
    summary: `第 ${String(index + 1)} 次同向经历：她仍然说答应的事总会等到。`,
    texts: [`答应的事总会等到，第 ${String(index + 1)} 次也一样。`],
  }));
  const file = storePath(name);
  const disk = makeStore([...SAME_DIRECTION, ...extras]);
  disk.creeds = poolA;
  fs.writeFileSync(file, JSON.stringify(disk));
  const facts = SAME_DIRECTION.length + extraCount;
  const model = stubModel((request) => {
    if (request.stage === 'recommend') return JSON.stringify({ claim: CLAIM });
    if (request.stage === 'elect') {
      return JSON.stringify({ generality: '规律', votes: Array.from({ length: facts }, (_, index) => ({ id: `f${String(index + 1)}`, vote: '支持' })) });
    }
    if (request.stage === 'growth') {
      return JSON.stringify({ push: { aff_trust: 0.12, aff_commitment: 0.08, aff_longing: 0.05 }, why: '同一条断言被多次同向经历顶住，信任与承诺各自往上抬一点。' });
    }
    throw new Error(`A3 未知 stage：${request.stage}`);
  });
  const run = await wire.runCreedInduction({
    now: NOW_A3, askModel: model.ask, pushes: { self: { emo_joy: 0.41 } },
    storeFile: file, readingsFile: readingsPath(name), affectionBase: baseA.base,
  });
  return { run, store: storeFileMod.readTopicStore(file, PEG_TABLE).store, facts };
}

// ① 5 条支持 ⇒ supports=7 ⇒〔R61b〕不再报错：按面升进该面的槽（coreMax=5 已取消）
const cap = await runAddSupports(5, 'store-a3-cap');
// 逐条读数（`numbers.eligible` 才有的那一行；胜者行只有 creedId／face／entryIds）
const capStep = cap.run.steps.filter((step) => step.step === '升核心' && step.numbers?.eligible === true
  && typeof step.numbers?.supports === 'number').at(-1);
check('A③〔R61b〕再给 5 条支持（supports=8）⇒ 不再撞上限：照升（coreMax=5 已由所有者裁定取消）',
  capStep !== undefined && capStep.numbers.supports === 8 && (cap.store.core?.creedIds ?? []).length === 1,
  { result: capStep?.result ?? 'none', core: cap.store.core?.creedIds });
check('A③ 这一遍：信念仍是 standing 且已进核心集',
  (cap.store.creeds?.items ?? [])[0]?.status === 'standing' && (cap.store.core?.creedIds ?? []).length === 1,
  { core: cap.store.core?.creedIds, status: (cap.store.creeds?.items ?? [])[0]?.status });

// ② 再给 3 条（supports=5）⇒ 三条门槛全过 ⇒ 升核心 ＋ 成长 ＋ 底色重算
const promoted = await runAddSupports(2, 'store-a3');
const runA3 = promoted.run;
const storeAfterA3 = promoted.store;
const creedA3 = (storeAfterA3.creeds?.items ?? [])[0];
// 〔R61b〕升核心的读数按面多出几行（逐面选举／胜者／换核），这里取**这条信念自己**那一行。
const promoteStep = runA3.steps.filter((step) => step.step === '升核心' && step.numbers?.creedId === creedA3?.id
  && typeof step.numbers?.supports === 'number').at(-1);
check('A③ 升核心：supports−counters≥5、counters=0、持住 31 天 ⇒ 进核心集',
  (storeAfterA3.core?.creedIds ?? []).includes(creedA3?.id), { creedIds: storeAfterA3.core?.creedIds, supports: creedA3?.supports.length, counters: creedA3?.counters.length, heldDays: promoteStep?.numbers?.heldDays });
check('A③ 三项读数齐（supports／counters／天数）',
  promoteStep?.numbers?.supports === 5 && promoteStep?.numbers?.counters === 0 && Math.abs(promoteStep?.numbers?.heldDays - 31) < 0.01,
  promoteStep?.numbers);
const growthStep = runA3.steps.filter((step) => step.step === '成长').at(-1);
check('A④ 升核心那一刻跑了一次成长（affectionPush 落在 creed 上）',
  creedA3?.affectionPush !== undefined && growthStep?.numbers?.affectionPush !== undefined,
  { push: creedA3?.affectionPush, why: creedA3?.growthWhy });
check('A④ 底色＝基座＋Σpush：逐维差值就是 push（只列动的维）',
  Math.abs(runA3.affectionDelta.aff_trust - 0.12) < 1e-9 && Math.abs(runA3.affectionDelta.aff_commitment - 0.08) < 1e-9,
  runA3.affectionDelta);
check('A④ 渴望那一维不靠信念底色推（无基座 ⇒ skipped 写原因，不按 0 顶）',
  (runA3.affectionRecompute?.skipped ?? []).some((row) => row.dim === 'aff_longing' && row.why.includes('没有 aff_longing')),
  runA3.affectionRecompute?.skipped);

// ── 验收 A② 负控制：1 条「某一次的事」⇒ 泛性判「某一次」⇒ 不立住 ───────────────────────────
const storeB = storePath('store-b');
fs.writeFileSync(storeB, JSON.stringify(makeStore(ONE_TIME)));
const modelB = stubModel((request) => {
  if (request.stage === 'recommend') return JSON.stringify({ claim: ONCE_CLAIM });
  if (request.stage === 'elect') return JSON.stringify({ generality: '某一次的事', votes: [{ id: 'f1', vote: '支持' }] });
  throw new Error('B 不该走到成长');
});
const runB = await wire.runCreedInduction({
  now: at(25, 9, 0), askModel: modelB.ask, pushes: { self: {} },
  storeFile: storeB, readingsFile: readingsPath('b'),
});
const storeAfterB = storeFileMod.readTopicStore(storeB, PEG_TABLE).store;
check('A② 负控制：普适性判「某一次的事」⇒ 一条信念都不立（池 items=0）',
  (storeAfterB.creeds?.items ?? []).length === 0, (storeAfterB.creeds?.items ?? []).length);
check('A② 负控制：落选原因逐字＝「非规律」，且这次猜想留档', (storeAfterB.creeds?.guesses ?? [])[0]?.reason === '非规律',
  { guesses: (storeAfterB.creeds?.guesses ?? []).length, reason: (storeAfterB.creeds?.guesses ?? [])[0]?.reason });

// ── 验收 B①：3 次期待全兑现 ⇒ 渴望上升（三次值与方向） ────────────────────────────────────
const expectCfg = expWire.loadExpectationConfig();

// 〔B-38〕期待链的 19 个参数改成「由人格轴现算」⇒ 每次调用都要给八根轴。
// 这里给的是**中位人**（感情维 0 ⇒ 归一化 0.5；性格轴 0.5）——中点值逐位等于改前的常量，
// 所以下面 B①／B② 的读数与改前逐个相同（这是本单第一判据的活证据，见 `_tmp/b38/mid.md`）。
const MIDPOINT_PERSON = {
  intimacy: 0, commitment: 0, trust: 0,
  attachmentAnxiety: 0.5, attachmentAvoidance: 0.5,
  volatility: 0.5, recovery: 0.5, conscientiousness: 0.5,
};
const herWish = '等你一会儿回来带我买桂花糕'; // 命中「等你」「一会儿」「回来」⇒ 到期窗口＝一会儿（1800 秒）
const HIS_FULFILL = '我买桂花糕回来了，热的';
const fulfillStore = storePath('expect-fulfilled');
const fulfilled = [];
let atF = at(10, 9, 0);
for (let index = 0; index < 3; index += 1) {
  expWire.recordExpectations({ texts: [{ text: herWish, source: '原话' }], at: atF, storeFile: fulfillStore, readingsFile: readingsPath('expect'), axes: MIDPOINT_PERSON });
  const advanced = expWire.advanceExpectations({ sentence: HIS_FULFILL, at: atF + 10 * 60 * 1000, storeFile: fulfillStore, readingsFile: readingsPath('expect'), axes: MIDPOINT_PERSON });
  fulfilled.push({ value: advanced.longing.value, phase: advanced.longing.phase, why: advanced.longing.why, fulfilled: advanced.fulfilled });
  atF += 3600 * 1000;
}
const fulfilledValues = fulfilled.map((row) => row.value);
check('B① 三次期待全部兑现 ⇒ 三次都有值（不是 missing）', fulfilledValues.every((value) => typeof value === 'number'), fulfilledValues);
check('B① 三次值单调上升（持续被满足 ⇒ 渴望 ↑）',
  fulfilledValues[0] < fulfilledValues[1] && fulfilledValues[1] < fulfilledValues[2],
  fulfilledValues.map((value) => Number(value).toFixed(4)));
check('B① 三次判定都是 fulfilled（到期前他做了 ⇒ 满足）', fulfilled.every((row) => row.fulfilled === 1), fulfilled.map((row) => row.fulfilled));

// ── 验收 B②：3 次全未兑现 ⇒ 先升；延长到长期未满足 ⇒ 下降（曲线） ───────────────────────────
const missStore = storePath('expect-missed');
const missed = [];
let atM = at(10, 9, 0);
for (let index = 0; index < 8; index += 1) {
  expWire.recordExpectations({ texts: [{ text: herWish, source: '原话' }], at: atM, storeFile: missStore, readingsFile: readingsPath('expect'), axes: MIDPOINT_PERSON });
  // 到期前先看一眼（pending），过了「一会儿」再看（missed）——两笔都写读数
  expWire.advanceExpectations({ sentence: '', at: atM + 10 * 60 * 1000, storeFile: missStore, readingsFile: readingsPath('expect'), axes: MIDPOINT_PERSON });
  const advanced = expWire.advanceExpectations({ sentence: '', at: atM + 40 * 60 * 1000, storeFile: missStore, readingsFile: readingsPath('expect'), axes: MIDPOINT_PERSON });
  missed.push({ index: index + 1, value: advanced.longing.value, phase: advanced.longing.phase, missedStreak: advanced.longing.missedStreak, why: advanced.longing.why, missed: advanced.missed });
  atM += 3600 * 1000;
}
const shortTerm = missed.slice(0, 3).map((row) => row.value);
const longTerm = missed.slice(3).map((row) => row.value);
check('B② 短期 3 次全未兑现 ⇒ 渴望先升（三次递增）',
  shortTerm[0] < shortTerm[1] && shortTerm[1] < shortTerm[2], shortTerm.map((value) => Number(value).toFixed(4)));
check('B② 延长到长期未满足 ⇒ 渴望转降（曲线非单调）',
  longTerm.every((value, index) => (index === 0 ? value < shortTerm[2] : value <= longTerm[index - 1])),
  longTerm.map((value) => Number(value).toFixed(4)));
check('B② 阶段三态走过：抗议 → 绝望',
  missed[2].phase === 'protest' && missed.at(-1).phase === 'despair',
  missed.map((row) => row.phase));

// ── 清 pendingDriver：数据件与消费侧两条读数 ────────────────────────────────────────────────
const weights = JSON.parse(fs.readFileSync('app/data/affection-weights.json', 'utf8'));
const pendingRows = weights.rows.filter((row) => row.status === 'pendingDriver');
const drivenRows = affectionState.drivenDimsOf(weights);
check('P pendingDriver 已清：数据件里 pendingDriver 行 0 条', pendingRows.length === 0, pendingRows.length);
check('P 驱动维登记：aff_longing ← expectation-window', drivenRows.some((row) => row.id === 'aff_longing' && row.driver === 'expectation-window'), drivenRows);
const affectionBaseForStep = presetGen.affectionBaseOf([...'RLRRRRRL']).base;
const withDriver = affection.affectionOfEmotion(
  { emo_joy: 0.2, emo_approach: 0.1, emo_acceptance: 0.2, emo_sadness: 0.1, emo_distance: 0.1, emo_fear: 0.1, emo_anger: 0.1 },
  affectionBaseForStep,
  {}, null, null, { aff_longing: 0.635 },
);
check('P 驱动维出值：s7 的 after.aff_longing＝驱动值 0.635，且不在 skipped 里',
  withDriver.step.after.aff_longing === 0.635 && !withDriver.skipped.some((row) => row.id === 'aff_longing'),
  { value: withDriver.step.after.aff_longing, skipped: withDriver.skipped.map((row) => row.id) });
const noDriver = affection.affectionOfEmotion(
  { emo_joy: 0.2, emo_approach: 0.1, emo_acceptance: 0.2, emo_sadness: 0.1, emo_distance: 0.1, emo_fear: 0.1, emo_anger: 0.1 },
  affectionBaseForStep,
  {}, null, null, null,
);
check('P 驱动值缺 ⇒ 该维进 skipped 且理由含「无可算输入」（不按 0 顶）',
  noDriver.skipped.some((row) => row.id === 'aff_longing' && row.reason.includes('没有可算输入')) && noDriver.step.after.aff_longing === undefined,
  noDriver.skipped.find((row) => row.id === 'aff_longing'));

// ── 外部调用点（R47 的「外部调用全 0」是否真的变了）：源码里数 import／调用点 ─────────────────
function grepCount(pattern, files) {
  let count = 0;
  const hits = [];
  for (const file of files) {
    const text = fs.readFileSync(file, 'utf8');
    const matched = text.match(new RegExp(pattern, 'gu'));
    if (matched === null) continue;
    count += matched.length;
    hits.push(`${file}×${String(matched.length)}`);
  }
  return { count, hits };
}
const srcTs = [];
(function walk(dir) {
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name);
    const stat = fs.statSync(full);
    if (stat.isDirectory()) walk(full);
    else if (name.endsWith('.ts')) srcTs.push(full);
  }
}('app/src'));
const own = (prefix) => srcTs.filter((file) => !file.endsWith(prefix));
const callerCounts = {
  detectOmen: grepCount('detectOmen', own('core/memory/omen.ts')),
  recommendClaim: grepCount('recommendClaim', own('core/memory/creed-recommend.ts')),
  electClaim: grepCount('electClaim', own('core/memory/creed-elect.ts')),
  applyElection: grepCount('applyElection', own('core/memory/creed-store.ts')),
  evaluateGrowth: grepCount('evaluateGrowth|growCreedOnAscension', own('core/memory/creed-growth.ts')),
  advanceExpectations: grepCount('advanceExpectations', srcTs),
  longingOf: grepCount('longingOf', own('core/memory/expectation-window.ts')),
};
check('外部调用点：五个信念函数在产品源码里都有调用方（改前全 0）',
  callerCounts.detectOmen.count > 0 && callerCounts.recommendClaim.count > 0 && callerCounts.electClaim.count > 0
  && callerCounts.applyElection.count > 0 && callerCounts.evaluateGrowth.count > 0,
  callerCounts);

// ── 落五份读数 ───────────────────────────────────────────────────────────────────────────
const chainRows = [
  '# R60 · 信念链：四步调用链与三次验收',
  '',
  '## 一、调用链（触发点与顺序；判据与算式一行未改）',
  '',
  '| 步 | 函数 | 文件:行 | 谁调它 |',
  '|---|---|---|---|',
  `| ① 征兆 | \`detectOmen\` | \`app/src/core/memory/omen.ts:235\` | \`app/src/adapters/creed-induction-wire.ts:196\` 的 \`runCreedInduction\` |`,
  `| ② 推荐 | \`recommendClaim\` | \`app/src/core/memory/creed-recommend.ts:242\` | 同上 \`:253\` |`,
  `| ③ 选举 | \`electClaim\` | \`app/src/core/memory/creed-elect.ts:233\` | 同上 \`:288\` |`,
  `| ④ 计票落库 | \`applyElection\` | \`app/src/core/memory/creed-store.ts:230\` | 同上 \`:311\` |`,
  `| ⑤ 升核心 | \`promoteCore\` | \`app/src/core/memory/creed-store.ts:431\` | 同上 \`:368\` |`,
  `| ⑥ 成长 | \`growCreedOnAscension\`／\`evaluateGrowth\` | \`app/src/adapters/creed-growth.ts:60\`／\`core/memory/creed-growth.ts:263\` | 同上 \`:399\` |`,
  `| ⑦ 底色重算 | \`recomputeAffection\` | \`app/src/core/memory/creed-growth.ts:396\` | 同上 \`:420\` |`,
  '',
  '**触发点**：`/turn` 的时段边界上，R58 已接的 `closeDaypartOnBoundary` ⇒ `closeDaypartAndPersist` 成功之后',
  '（`app/src/adapters/ui-api.ts` 的 \`〔R60·①〕\` 段）⇒ 对**本轮整理出来的条目**跑征兆。整理没成 ⇒ 一次模型调用都不发。',
  '',
  '**外部调用点数（源码 grep，改前全 0）**：',
  ...Object.entries(callerCounts).map(([name, row]) => `- \`${name}\`：${String(row.count)} 处（${row.hits.join('、') || '无'}）`),
  '',
  '## 二、验收 ①：造 3 条同向经历 ⇒ 出 1 条候选信念',
  '',
  `夹具：桩 \`${PEG_ID}\`（问句「${PEG_TOPIC}」），三条同向经历（A#1／A#2／A#3），每条一句「答应…等到」。`,
  `- 桩回复（推荐）：\`${JSON.stringify({ claim: CLAIM })}\``,
  `- 桩回复（选举）：\`${JSON.stringify({ generality: '规律', votes: Array.from({ length: factsA }, (_, index) => ({ id: `f${String(index + 1)}`, vote: index === 0 ? '无关' : '支持' })) })}\``,
  `- 判据执行者：\`recommendClaim\` 的形式校验（1 次过）＋ \`electClaim\` 的票面校验（${String(factsA)} 条事实各一票）＋ \`applyElection\` 的计票`,
  '',
  '逐步骤读数：',
  ...runA.steps.map((step) => `- **${step.step}**${step.peg === null ? '' : `（${step.peg}）`}：${step.result}${Object.keys(step.numbers).length === 0 ? '' : `｜${JSON.stringify(step.numbers)}`}`),
  '',
  `落库后池：items=${String((poolA?.items ?? []).length)}、guesses=${String((poolA?.guesses ?? []).length)}；`,
  `信念：id=\`${String(creedA?.id)}\`、claim=\`${String(creedA?.claim)}\`、supports=${String(creedA?.supports.length)}、counters=${String(creedA?.counters.length)}、status=${String(creedA?.status)}、since=${creedA === undefined ? '—' : iso(creedA.since)}`,
  '',
  '## 三、验收 ③：立住后再给 5 条支持 ⇒ 升核心（supports／counters／天数）',
  '',
  `第二次跑：同一桩 ＋ 原 3 条 ＋ 新增 2 条（supports＝5），时刻＝立住之后 31 天（\`${iso(NOW_A3)}\`）。`,
  `（另跑一遍「再给 5 条」＝supports 7 ⇒〔R61b〕\`coreMax=5\` 已取消，照升、不报错：${String(capStep?.result)}）`,
  ...runA3.steps.filter((step) => step.step === '升核心').map((step) => `- 升核心：${step.result}｜${JSON.stringify(step.numbers)}`),
  `- 核心集（落库后）：\`${JSON.stringify(storeAfterA3.core)}\``,
  `- 三项读数：supports=${String(promoteStep?.numbers?.supports)}、counters=${String(promoteStep?.numbers?.counters)}、heldDays=${String(promoteStep?.numbers?.heldDays)}`,
  '',
  '## 四、验收 ④：升核心后感情值变化（哪几维动了、动了多少）',
  '',
  `- 成长评价（模型口桩）：push=\`${JSON.stringify(creedA3?.affectionPush)}\`；why=\`${String(creedA3?.growthWhy)}\``,
  `- 底色重算：基座＝\`affectionBaseOf('RLRRRRRL')\` 的五维（渴望本来无基座）；**动了**：\`${JSON.stringify(runA3.affectionDelta)}\``,
  `- 渴望那一维：${(runA3.affectionRecompute?.skipped ?? []).map((row) => `${row.creedId}/${row.dim || '整条'}：${row.why}`).join('；') || '（无）'}`,
  '',
  '## 五、一句话',
  '',
  `信念链在产品路径上跑通了一次完整调用（征兆 ${String(runA.steps.filter((step) => step.step === '征兆').length)} 次、推荐 ${String(runA.steps.filter((step) => step.step === '推荐').length)} 次、选举 ${String(runA.steps.filter((step) => step.step === '选举').length)} 次、升核心 ${String(runA3.steps.filter((step) => step.step === '升核心').length)} 条读数）；`,
  '选票与断言的**文本**来自确定性桩（本机无模型端点），计票／门槛／底色三个判据都由既有实现判。',
];
write('creed.md', chainRows.join('\n'));

write('creed-neg.md', [
  '# R60 · 负控制：「某一次的事」不立住',
  '',
  `夹具：桩 \`${PEG_ID}\`，一条经历（B#1）：「今晚这一次我答应等你到十点。就这一回。」`,
  `- 桩回复（推荐）：\`${JSON.stringify({ claim: ONCE_CLAIM })}\``,
  `- 桩回复（选举）：\`${JSON.stringify({ generality: '某一次的事', votes: [{ id: 'f1', vote: '支持' }] })}\``,
  '',
  '逐步骤读数：',
  ...runB.steps.map((step) => `- **${step.step}**：${step.result}${Object.keys(step.numbers).length === 0 ? '' : `｜${JSON.stringify(step.numbers)}`}`),
  '',
  `落库后：items=${String((storeAfterB.creeds?.items ?? []).length)}（应为 0）、guesses=${String((storeAfterB.creeds?.guesses ?? []).length)}、`,
  `猜想留档：\`${JSON.stringify((storeAfterB.creeds?.guesses ?? [])[0] ?? null)}\``,
  '',
  '结论：计票是「支持 1／反对 0」也**不立**——先由普适性判成「某一次的事」，`applyElection` 走 reason="非规律" 的猜想分支。',
  '这条就是验收 ② 的负控制（同一夹具换成「规律」即立住，见 `creed.md`）⇒ 负控制不是摆设。',
].join('\n'));

write('expect.md', [
  '# R60 · 期待链：定义、兑现判定、三次读数',
  '',
  '## 一、什么算「一次期待」',
  '',
  '`app/src/core/memory/expectation-window.ts:detectExpectations`（纯函数）＋ 参数件 `app/data/expectation.json`：',
  '- 文本切分句（句号／问号／叹号／分号／换行；逗号不切）；',
  '- 分句**至少命中一个 `wantWords` 词**（24 条：等你／希望／早点／记得／答应／回来／陪我／想让你…）⇒ 算一条期待；',
  '- `what`＝该分句（≤40 字）；`at`＝说出它的时刻；`dueAt`＝`at` ＋「命中的最晚时间词」的秒数（无时间词 ⇒ 缺省 1 小时）；',
  '- `id`＝`at-序号`（同一段文本重算得同一批 id ⇒ 落库幂等）。',
  '',
  '## 二、兑现判定（②）',
  '',
  '`judgeFulfillment`：在 `[at, dueAt]` 里他说的某一句与 `what` 的字二元组包含度 ≥ `fulfillOverlap`（0.34）⇒ `fulfilled`；',
  '过了 `dueAt` 仍未命中 ⇒ `missed`；其余 `pending`。判定是确定性的（同输入同一个结论）。',
  '',
  '## 三、验收 ①：3 次期待全兑现 ⇒ 渴望上升',
  '',
  '| 次 | 她的期待 | 他的回应 | 兑现数 | 渴望值 | 阶段 |',
  '|---|---|---|---|---|---|',
  ...fulfilled.map((row, index) => `| ${String(index + 1)} | ${herWish} | ${HIS_FULFILL} | ${String(row.fulfilled)} | ${Number(row.value).toFixed(4)} | ${String(row.phase)} |`),
  '',
  `三次值：${fulfilledValues.map((value) => Number(value).toFixed(4)).join(' → ')}（单调上升 ⇒ 持续被满足 ⇒ 渴望 ↑）`,
  '',
  '理由原文（第三次）：',
  `- \`${fulfilled.at(-1).why}\``,
  '',
  '## 四、驱动值的去处',
  '',
  '`advanceExpectations` 交出 `driverValues={aff_longing: 值}` ⇒ `ui-api` 送进管线 `PipelineSnapshot.driverValues` ⇒ `s7` 的 `affectionStep`',
  '把该维**原样落值**（不走回归量／漂移腿）⇒ `character.affection.aff_longing` 出值、组话必填不再缺它。',
  '缺值（`missing`）⇒ 不送驱动值 ⇒ s7 把该维记进 `skipped` 并带「无可算输入」。',
  '',
  `三次兑现读数（逐轮 why 见 \`_tmp/r60/expect.jsonl\`）：${fulfilled.map((row) => `fulfilled=${String(row.fulfilled)}／${Number(row.value).toFixed(4)}`).join('；')}`,
].join('\n'));

write('longing.md', [
  '# R60 · 渴望的两阶段曲线（先升后降，证明不是单调）',
  '',
  '## 一、算式（`core/memory/expectation-window.ts:longingOf`，参数全在 `app/data/expectation.json`）',
  '',
  '```',
  's ＝ 最近连续兑现次数   m ＝ 最近连续未兑现次数（至多一个非零）',
  'satRamp(s) ＝ s/(s+2)   ratio ＝ 窗口内被满足比例（窗口 12 条）',
  'satTerm    ＝ gainSatisfied × (0.5·satRamp(s) + 0.5·ratio)',
  'protest(m) ＝ min(1, m/protestSpan)      protestSpan＝3',
  'despair(m) ＝ clamp((m−protestSpan)/despairSpan, 0, 1)   despairSpan＝3',
  'value      ＝ clamp(floor=0.05, ceil=0.95, base=0.30 + satTerm + 0.35·protest(m) − 0.75·despair(m))',
  '```',
  '',
  '## 二、验收 ②：3 次全未兑现 ⇒ 先升；延长到长期未满足 ⇒ 下降',
  '',
  `夹具：同一句期待（「${herWish}」；命中「一会儿」⇒ 到期窗口 1800 秒），每轮都没等到（他为空句），到期前后各看一眼，逐轮读渴望（\`advanceExpectations\` 真跑）：`,
  '',
  '| 第 n 次未兑现 m | 阶段 | 渴望值 | 读数（可复算） |',
  '|---|---|---|---|',
  ...missed.map((row) => `| ${String(row.index)} | ${String(row.phase)} | ${Number(row.value).toFixed(4)} | ${row.why} |`),
  '',
  `短期（1–3 次）：${shortTerm.map((value) => Number(value).toFixed(4)).join(' → ')}（**升**：抗议／她还想要）`,
  `长期（4–8 次）：${longTerm.map((value) => Number(value).toFixed(4)).join(' → ')}（**降**：绝望／她不再要了）`,
  '',
  '**非单调的证据**：峰值在第 3 次（' + Number(shortTerm[2]).toFixed(4) + '），第 4 次起回落（' + Number(longTerm[0]).toFixed(4) + '），末尾到地板（' + Number(longTerm.at(-1)).toFixed(4) + '）。',
  '单调递增会让第 4–8 次继续往上；这里是掉头向下，形状就是 `spec-longing-origin §四注` 要求的「抗议 → 绝望」。',
].join('\n'));

write('pending.md', [
  '# R60 · pendingDriver 是否已清',
  '',
  '## 一、数据件（唯一数值源）',
  '',
  '`app/data/affection-weights.json` 的 `aff_longing` 行：',
  '- 删掉 `status:"pendingDriver"` 与 `pendingDriverReason`；',
  '- 新增 `driver:"expectation-window"` ＋ `driverNote`（驱动源＝期待窗口里「被满足比例」的两阶段函数）；',
  '- `terms`（emo_approach +0.15／emo_sadness +0.10）与 `basisNote` **一字未动**（历史依据与算式不改）。',
  '',
  `读数：全件 \`status==='pendingDriver'\` 的行数＝${String(pendingRows.length)}（应为 0）；`,
  `\`drivenDimsOf(weights)\`＝\`${JSON.stringify(drivenRows)}\`。`,
  '',
  '## 二、消费侧（出值路径）',
  '',
  '| 位置 | 改法 | 读数 |',
  '|---|---|---|',
  '| `core/numeric/affection-state.ts` | 新增 `DrivenDim`／`drivenDimsOf`；`buildAffectionState` 对驱动维**不要求基座**（只交区间），`AffectionState.driven` 带出 | `loadAffectionState` 现读数据件两份标记 |',
  '| `core/numeric/affection-impact.ts` | `affectionStep` 收 `drivenIds`／`driverValues`：驱动维**不进回归／漂移／冲击三条腿**，值原样落 `after`，区间越界报 undetermined | 读数 `step.driven.applied` |',
  '| `core/segments/steps.ts` | `affectionOfEmotion` 第 6 参 `driverValues`：有值送式子，缺值进 `skipped`（「无可算输入」） | `skipped` 逐条带理由 |',
  '| `core/pipeline.ts` | 快照新增 `driverValues`，s7 转给 `affectionOfEmotion` | — |',
  '| `adapters/ui-api.ts` | 回合开始 `advanceExpectations` ⇒ 有值才传 `driverValues` | `/turn` 读数 `expectation.advance.longing` |',
  '',
  '## 三、两条负控制（都在本脚本里跑过）',
  '',
  `- 有驱动值：\`step.after.aff_longing = ${String(withDriver.step.after.aff_longing)}\`、skipped 里没有它 ⇒ **渴望出值**；`,
  `- 无驱动值：skipped 里有它，理由原文 \`${String(noDriver.skipped.find((row) => row.id === 'aff_longing')?.reason)}\`，\`after.aff_longing = undefined\` ⇒ **不按 0 顶**。`,
  '',
  '## 四、结论',
  '',
  '`pendingDriver` 已清；渴望开始出值，值只来自期待窗口（`longingOf` 的两阶段读数），没有借任何别的维、没有 0.5 顶。',
  '没有期待样本时它仍然不出值——那是「无可算输入」，不是「渴望＝0」。',
].join('\n'));

console.log(`\nR60 check: PASS=${pass} FAIL=${fail}`);
process.exit(fail === 0 ? 0 : 1);
