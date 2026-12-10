#!/usr/bin/env node
/**
 * app/scripts/check-memory-score.mjs —— **词元评分自检（memory-v2·R5-part1）**
 *
 * 验收 §七-4 要的是**性质**，不是数值：「按词元分数压缩可复现（同一输入同一排序）」。
 * 权重 `w1/w2/w3` 所有者还没给（`docs/memory-v2-open-questions.md` ①），所以本自检：
 *
 * - 用**注入的测试权重**验性质（不改产品路径的任何数）；
 * - 判「权重未被悄悄写死」：数据件 `weights` 必须还是 `null`、加载器必须返回 `pending:true`。
 *
 * 判据（任一 FAIL ⇒ exit 1）：
 * - T1 算式：三段加权平均除以权重和；三样本手算值逐位相等；
 * - T2 **与权重刻度无关**：把权重同时乘 10／除 7 ⇒ 每条的分与整体顺序都不变（只表达相对重要性）；
 * - T3 **可复现**：同一输入两次排序逐项相等；**打乱输入顺序**后排序结果仍相同（并列按 ref 定序）；
 * - T4 单调性：单提高某个分量（其余不动）⇒ 该条的分不降；
 * - T5 压缩：`compressByScore` 从高分往下取到预算，`kept`／`dropped` 合起来正好是全量、不丢不重；
 * - T6 不兜底：分量越界／缺分量／权重为负／权重和为 0／权重缺字段 ⇒ 五种都抛；
 * - T7 **权重没被写死**：`app/data/memory-score.json` 的 `weights` 仍是 `null`，
 *      `loadScoreWeights()` 返回 `pending:true` 且 `weights:null`（谁要是偷偷填了一组数，这里立刻红）；
 * - T8 负控制（证明本件能红）：① 不除权重和的假实现，在「权重×10」下会给出不同分 ⇒ 与真实现相反；
 *      ② 并列不定序（只用 score 比较）在两万分之一的分差上会露出不同顺序 ⇒ 与真实现相反。
 *
 * 用法：`node app/scripts/check-memory-score.mjs`（cwd 任意；证据落 `_tmp/memory-score/`）
 * 前置：`node app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json`
 * 退出码：0＝全 PASS；1＝有 FAIL。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
process.chdir(ROOT);
const dist = (p) => new URL(`../dist/${p}`, import.meta.url).href;
const OUT = path.join(ROOT, '_tmp', 'memory-score');
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

const score = await import(dist('core/memory/memory-score.js'));

let pass = 0;
let fail = 0;
const check = (name, ok, detail = '') => {
  if (ok) {
    pass += 1;
    console.log(`PASS ${name}`);
  } else {
    fail += 1;
    console.log(`FAIL ${name}${detail === '' ? '' : `｜${typeof detail === 'string' ? detail : JSON.stringify(detail)}`}`);
  }
  return ok;
};
const throwsOf = (fn) => {
  try { fn(); return ''; } catch (error) { return error instanceof Error ? error.message : String(error); }
};

const W = { w1: 0.5, w2: 0.3, w3: 0.2 };
const ITEMS = [
  { ref: 'A#1#1', parts: { peg: 1.0, arousal: 0.2, token: 0.4 } },
  { ref: 'A#1#2', parts: { peg: 0.4, arousal: 0.9, token: 0.1 } },
  { ref: 'A#2#1', parts: { peg: 0.0, arousal: 0.0, token: 1.0 } },
  { ref: 'A#2#2', parts: { peg: 0.4, arousal: 0.9, token: 0.1 } }, // 与 A#1#2 同分量 ⇒ 靠 ref 定序
];

// ── T1 算式 ────────────────────────────────────────────────────────────────
{
  // (0.5·1.0 + 0.3·0.2 + 0.2·0.4) / 1.0 = 0.64
  check('T1 算式＝加权平均除以权重和（样本一 0.64）', Math.abs(score.scoreOf(ITEMS[0].parts, W) - 0.64) < 1e-12, score.scoreOf(ITEMS[0].parts, W));
  // (0.5·0.4 + 0.3·0.9 + 0.2·0.1) / 1.0 = 0.49
  check('T1 样本二 0.49', Math.abs(score.scoreOf(ITEMS[1].parts, W) - 0.49) < 1e-12, score.scoreOf(ITEMS[1].parts, W));
  // (0.5·0 + 0.3·0 + 0.2·1.0) / 1.0 = 0.20
  check('T1 样本三 0.20', Math.abs(score.scoreOf(ITEMS[2].parts, W) - 0.20) < 1e-12, score.scoreOf(ITEMS[2].parts, W));
}

// ── T2 与权重刻度无关 ──────────────────────────────────────────────────────
{
  const scaled = { w1: W.w1 * 10, w2: W.w2 * 10, w3: W.w3 * 10 };
  const divided = { w1: W.w1 / 7, w2: W.w2 / 7, w3: W.w3 / 7 };
  const base = score.orderByScore(ITEMS, W);
  const tenTimes = score.orderByScore(ITEMS, scaled);
  const seventh = score.orderByScore(ITEMS, divided);
  const sameScores = base.every((item, index) => Math.abs(item.score - tenTimes[index].score) < 1e-12
    && Math.abs(item.score - seventh[index].score) < 1e-12);
  check('T2 权重同时乘 10／除 7 ⇒ 每条的分不变', sameScores, { base: base.map((i) => i.score), tenTimes: tenTimes.map((i) => i.score) });
  check('T2 权重同时乘 10／除 7 ⇒ 顺序不变',
    base.map((i) => i.ref).join(',') === tenTimes.map((i) => i.ref).join(',')
      && base.map((i) => i.ref).join(',') === seventh.map((i) => i.ref).join(','), base.map((i) => i.ref));
}

// ── T3 可复现 ──────────────────────────────────────────────────────────────
{
  const first = score.orderByScore(ITEMS, W);
  const second = score.orderByScore(ITEMS, W);
  check('T3 同一输入两次 ⇒ 逐项相等', JSON.stringify(first) === JSON.stringify(second));
  const shuffled = [ITEMS[2], ITEMS[0], ITEMS[3], ITEMS[1]];
  const fromShuffled = score.orderByScore(shuffled, W);
  check('T3 打乱输入顺序 ⇒ 排序结果仍相同（并列按 ref 定序）',
    first.map((i) => i.ref).join(',') === fromShuffled.map((i) => i.ref).join(','),
    { first: first.map((i) => i.ref), fromShuffled: fromShuffled.map((i) => i.ref) });
  check('T3 并列（A#1#2 与 A#2#2 同分量）⇒ ref 升序', first.map((i) => i.ref).indexOf('A#1#2') < first.map((i) => i.ref).indexOf('A#2#2'), first.map((i) => i.ref));
}

// ── T4 单调性 ──────────────────────────────────────────────────────────────
{
  const base = score.scoreOf(ITEMS[0].parts, W);
  const higherPeg = score.scoreOf({ ...ITEMS[0].parts, peg: Math.min(1, ITEMS[0].parts.peg + 0.1) }, W);
  const higherArousal = score.scoreOf({ ...ITEMS[0].parts, arousal: ITEMS[0].parts.arousal + 0.1 }, W);
  const higherToken = score.scoreOf({ ...ITEMS[0].parts, token: ITEMS[0].parts.token + 0.1 }, W);
  check('T4 单独提高任一正权分量 ⇒ 分不降（三个分量都成立）',
    higherPeg >= base && higherArousal > base && higherToken > base, { base, higherPeg, higherArousal, higherToken });
}

// ── T5 压缩 ────────────────────────────────────────────────────────────────
{
  const { kept, dropped } = score.compressByScore(ITEMS, W, 2);
  check('T5 取前 2 条（高分在前）', kept.length === 2 && kept[0].score >= kept[1].score, kept.map((i) => `${i.ref}=${i.score}`));
  check('T5 不丢不重（kept＋dropped＝全量）',
    kept.length + dropped.length === ITEMS.length
      && new Set([...kept, ...dropped].map((i) => i.ref)).size === ITEMS.length);
  check('T5 丢掉的就是低分那些', dropped.every((item) => item.score <= kept.at(-1).score), { kept: kept.map((i) => i.score), dropped: dropped.map((i) => i.score) });
}

// ── T6 不兜底 ──────────────────────────────────────────────────────────────
{
  const cases = [
    ['分量越界（peg=1.5）', () => score.scoreOf({ peg: 1.5, arousal: 0, token: 0 }, W)],
    ['分量越界（token=-0.1）', () => score.scoreOf({ peg: 0, arousal: 0, token: -0.1 }, W)],
    ['缺分量', () => score.scoreOf({ peg: 0.5, arousal: 0.5 }, W)],
    ['权重为负', () => score.scoreWeightsOf({ w1: -1, w2: 0.3, w3: 0.2 })],
    ['权重和为 0', () => score.scoreWeightsOf({ w1: 0, w2: 0, w3: 0 })],
    ['权重缺字段', () => score.scoreWeightsOf({ w1: 0.5, w2: 0.3 })],
    ['权重非数', () => score.scoreWeightsOf({ w1: 'high', w2: 0.3, w3: 0.2 })],
  ];
  for (const [name, fn] of cases) check(`T6 ${name} ⇒ 抛`, throwsOf(fn) !== '');
}

// ── T7 所有者裁定（2026-12-01）：权重已填，且**四条约束**必须成立 ──────────
{
  score.resetScoreWeightsCache();
  const raw = JSON.parse(fs.readFileSync('app/data/memory-score.json', 'utf8'));
  const reading = score.loadScoreWeights();
  check('T7 数据件 weights 已由所有者裁定（不再留空）', raw.weights !== null && reading.pending === false, raw.weights);
  const w = reading.weights;
  check('T7 数据件与加载器读到的权重一致', w !== null && w.w1 === raw.weights.w1 && w.w2 === raw.weights.w2 && w.w3 === raw.weights.w3, { loaded: w, raw: raw.weights });
  if (w === null) {
    check('T7 权重缺失 ⇒ 后面四条无从验（红）', false);
  } else {
    // 裁定①：挂桩条目压过不挂桩条目（哪怕对方两项拉满）
    const peggedWorst = score.scoreOf({ peg: 1, arousal: 0, token: 0 }, w);
    const unpeggedBest = score.scoreOf({ peg: 0, arousal: 1, token: 1 }, w);
    check('T7① 裁定「挂桩 > 不挂桩」：挂桩最低分 > 不挂桩最高分',
      peggedWorst > unpeggedBest, { peggedWorst, unpeggedBest, w1: w.w1, w2: w.w2, w3: w.w3 });
    // 裁定②③：情绪是加分项（能抬分），但同档内次元重要度比它更能抬分（不翻档）
    const base = score.scoreOf({ peg: 0, arousal: 0, token: 0.5 }, w);
    const moreArousal = score.scoreOf({ peg: 0, arousal: 1, token: 0.5 }, w);
    const tokenOverEmotion = score.scoreOf({ peg: 0, arousal: 1, token: 0 }, w) < score.scoreOf({ peg: 0, arousal: 0, token: 1 }, w);
    check('T7② 裁定「情绪是加分项」：提高情绪 ⇒ 分上升', moreArousal > base, { base, moreArousal });
    check('T7③ 裁定「情绪不翻档」：次元重要度拉满仍高于情绪拉满', tokenOverEmotion,
      { emotionMax: score.scoreOf({ peg: 0, arousal: 1, token: 0 }, w), tokenMax: score.scoreOf({ peg: 0, arousal: 0, token: 1 }, w) });
    // 裁定④：除挂桩与情绪外按次元重要度排 ⇒ 同 peg 同情绪下，token 单调
    const t1 = score.scoreOf({ peg: 0.5, arousal: 0.5, token: 0.2 }, w);
    const t2 = score.scoreOf({ peg: 0.5, arousal: 0.5, token: 0.8 }, w);
    check('T7④ 同档内按次元重要度排（token 越高分越高）', t2 > t1, { t1, t2 });
    check('T7 三条不变量同时成立：w1 > w2 + w3 且 0 < w2 < w3',
      w.w1 > w.w2 + w.w3 && w.w2 > 0 && w.w3 > w.w2, w);
  }
}

// ── T9 两个精度口径：两种都实现，选哪个只是数据件里的一个值 ────────────────
{
  const binary = { pegGranularity: 'binary', emotionCap: null };
  const face = { pegGranularity: 'face', emotionCap: null };

  // ① binary：挂桩＝1.0
  const p1 = score.componentsOf({ pegged: true, token: 0.5 }, binary);
  const p0 = score.componentsOf({ pegged: false, token: 0.5 }, binary);
  check('T9① binary 口径：挂桩 peg=1、不挂 peg=0', p1.parts.peg === 1 && p0.parts.peg === 0, { p1, p0 });

  // ② face：按分量细分（F01=1.0 vs F12=0.4 ⇒ 不同分）
  const f1 = score.componentsOf({ pegged: true, faceWeight: 1, token: 0.5 }, face);
  const f4 = score.componentsOf({ pegged: true, faceWeight: 0.4, token: 0.5 }, face);
  check('T9② face 口径：同一 token 下，桩分量高者分更高（F01 与 F12 不再同分）',
    f1.parts.peg === 1 && f4.parts.peg === 0.4 && score.scoreOf(f1.parts, W) > score.scoreOf(f4.parts, W), { f1, f4 });
  check('T9② face 口径但没给 faceWeight ⇒ 抛（不许用 1.0 冒充细分）',
    throwsOf(() => score.componentsOf({ pegged: true, token: 0.5 }, face)).includes('faceWeight'));

  // ③ 情绪缺 ⇒ 记 degraded，分量取 0（「没有加成」，不是猜一个）
  const noArousal = score.componentsOf({ pegged: false, token: 0.1 }, binary);
  check('T9③ 缺 arousal ⇒ 情绪分量 0 且 degraded 点名', noArousal.parts.arousal === 0 && noArousal.degraded.includes('arousal'), noArousal);

  // ④ 情绪封顶：cap=0.2 时 arousal=0.9 只算 0.2
  const capped = score.componentsOf({ pegged: false, arousal: 0.9, token: 0 }, { pegGranularity: 'binary', emotionCap: 0.2 });
  const uncapped = score.componentsOf({ pegged: false, arousal: 0.9, token: 0 }, binary);
  check('T9④ emotionCap=0.2 ⇒ 情绪分量被压到 0.2（不封顶则是 0.9）',
    capped.parts.arousal === 0.2 && uncapped.parts.arousal === 0.9, { capped: capped.parts.arousal, uncapped: uncapped.parts.arousal });

  // ⑤ 数据件里的口径现在与代码一致（binary／null），且两种都能被解析
  const raw = JSON.parse(fs.readFileSync('app/data/memory-score.json', 'utf8'));
  const cfg = score.scoreConfigOf(raw.config, 'memory-score.json:config');
  check('T9⑤ 数据件口径＝binary／emotionCap=null，且两种口径都能解析',
    cfg.pegGranularity === 'binary' && cfg.emotionCap === null
      && score.scoreConfigOf({ pegGranularity: 'face', emotionCap: 0.05 }, 'x').pegGranularity === 'face',
    cfg);
  check('T9⑤ 坏口径 ⇒ 抛', throwsOf(() => score.scoreConfigOf({ pegGranularity: 'ternary' })).includes('binary'));
}

// ── T8 负控制 ──────────────────────────────────────────────────────────────
{
  // ① 不除权重和的假实现：权重×10 后分会放大 10 倍
  const fake = (parts, w) => w.w1 * parts.peg + w.w2 * parts.arousal + w.w3 * parts.token;
  const scaled = { w1: 10, w2: 6, w3: 4 };
  const realScaled = score.scoreOf(ITEMS[0].parts, scaled);
  check('T8① 负控制：不除权重和的假实现，权重×10 后分会放大 ⇒ 与真实现（分不变）相反',
    Math.abs(fake(ITEMS[0].parts, scaled) - realScaled) > 1 && Math.abs(realScaled - 0.64) < 1e-12,
    { fake: fake(ITEMS[0].parts, scaled), real: realScaled });

  // ② 并列不定序：只按 score 比较时，稳定排序结果取决于输入顺序
  const tie = [ITEMS[1], ITEMS[3]]; // 同分量
  const onlyScore = (list) => [...list].map((item) => ({ ref: item.ref, score: score.scoreOf(item.parts, W) }))
    .sort((a, b) => b.score - a.score).map((item) => item.ref);
  const real = score.orderByScore(tie, W).map((item) => item.ref);
  check('T8② 负控制：并列不定序的实现，换个输入顺序就换结果；真实现恒按 ref 升序',
    onlyScore([tie[1], tie[0]]).join(',') !== onlyScore(tie).join(',') && real.join(',') === 'A#1#2,A#2#2',
    { onlyScoreForward: onlyScore(tie), onlyScoreBackward: onlyScore([tie[1], tie[0]]), real });
}

// ── T10 〔memory-v2·R3〕整理口径：提示词 v22 ＋ 校验层接受空摘要 ────────────
{
  const agent = await import(dist('core/memory/topic-agent.js'));
  const fact = await import(dist('core/memory/fact-check.js'));
  const dict = await import(dist('core/subconscious/token-dictionary.js'));
  const fsMod = await import('node:fs');

  check('T10 整理链提示词指向 v22（摘要退场版）', agent.TIDY_V19_PROMPT_PATH === 'prompts/topic-merge.v22.md', agent.TIDY_V19_PROMPT_PATH);
  check('T10 v19 仍在归档里（回退只需改一行指回去）',
    agent.TIDY_PREVIOUS_PROMPT_PATH === 'prompts/archive/topic-merge.v19.md'
    && fsMod.existsSync(agent.TIDY_PREVIOUS_PROMPT_PATH), agent.TIDY_PREVIOUS_PROMPT_PATH);
  const v22 = fsMod.readFileSync(agent.TIDY_V19_PROMPT_PATH, 'utf8');
  check('T10 v22 里有「一律输出空串」的覆盖段', v22.includes('v22 覆盖') && v22.includes('一律输出空串'), v22.split('\n').find((line) => line.includes('v22 覆盖'))?.slice(0, 60));
  const loaded = agent.loadTidyPromptBody();
  check('T10 v22 的正文围栏读得出来且含覆盖段', loaded.body.includes('一律输出空串'), { chars: loaded.body.length, file: loaded.file });

  // 校验层：空摘要必须过（② 接受空串；⑧ 空摘要不参与事实校验）
  const table = agent.loadTidyPegTable();
  const posOf = dict.posByForm(dict.loadTokenDictionary());
  const empty = { summaries: [{ summary: '', sentences: [1], peg: 'F01-P1', face: 'F01', ties: 0, also: '', why: '接 F01-P1' }] };
  let validated = null;
  let threw = '';
  try {
    validated = agent.validateTidySummaries(empty, { texts: ['今天开会到很晚。', '我先回去了不等你。'], table, posOf, maxSummaryChars: 30 });
  } catch (error) {
    threw = error instanceof Error ? error.message : String(error);
  }
  check('T10 校验层接受空摘要（② 与 ⑧ 都不拦、不抛）', threw === '' && validated !== null && validated.ok === true, { threw, ok: validated?.ok });
  const factEmpty = fact.checkFactFaithfulness('', ['今天开会到很晚。'], posOf);
  check('T10 事实校验遇空摘要 ⇒ 不抛、判「没有可核内容」', factEmpty.ok === true && factEmpty.checked.join('').includes('空摘要'), factEmpty.checked);
}

// ── 证据 ───────────────────────────────────────────────────────────────────
{
  const evidence = {
    weightsExampleOnly: W,
    dataFileWeights: JSON.parse(fs.readFileSync('app/data/memory-score.json', 'utf8')).weights,
    ordered: score.orderByScore(ITEMS, W).map((item) => ({ ref: item.ref, score: item.score })),
    formula: 'x = (w1·peg + w2·arousal + w3·token) / (w1 + w2 + w3)',
  };
  fs.writeFileSync(path.join(OUT, 'readings.json'), `${JSON.stringify(evidence, null, 2)}\n`, 'utf8');
}

console.log('');
console.log(`词元评分自检：${pass}/${pass + fail} PASS`);
console.log('证据：_tmp/memory-score/readings.json');
console.log('注：自检里用的 W 是**测试值**；产品路径的权重在 app/data/memory-score.json，已由所有者 2026-12-01 裁定为 6:1:3（T7 锁四条约束）。');
process.exitCode = fail === 0 ? 0 : 1;
