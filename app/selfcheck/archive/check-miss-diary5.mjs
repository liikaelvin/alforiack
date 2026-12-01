#!/usr/bin/env node
/**
 * app/selfcheck/check-miss-diary5.mjs —— 日记「未见 211」**第五组**三条结构落地的只读机检
 *
 * 被测对象＝`app/src/core/diary/dialogue-signals.ts`（**直接 import 源文件**；Node 24 type stripping，
 * 口径抄 `check-miss-diary3.mjs`；**不读 `dist`**，免得改源码没重建时验到旧产物）。
 * 判据（动手前冻结；依据＝`日记系统.md` 正文，**不取被测文件自己的字面量**）：
 * - D10 重读＝三步(L290–294)，且**不是一条「日记 → 记忆」的写边**（L299–305「日记**不写记忆碎片的分数**」）；
 * - D11 §5：日记**不会主动**展示(L313)⇒ 例外只 L315–317 三条；影响对话的路径**恰三条**(L319／L323–325)；
 * - D12 §9.5：反复书写的量＝**未载**(L525–526 只给形状)⇒ 阈值由调用方给，缺即拒。
 * 另一组：**引文与行号对齐**（本批「重锚」口径：标注里的引文必须与所引行原文对得上）。
 *
 * ## 负控制（3 条；在内存变异体上必须**变静默**，不写盘、不起子进程）
 * 变异体走 **data: URL** 动态 `import()`（本件零写操作 ⇒ `check-all` 不会把它当写者跳过）。
 * 读数走 stdout；退出码 0 全过 · 1 有不过 · 2 前置不满足。
 */

import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const SRC = fileURLToPath(new URL('../../src/core/diary/dialogue-signals.ts', import.meta.url));
const DOC = fileURLToPath(new URL('../../../日记系统.md', import.meta.url));

let srcText;
let docLines;
try {
  srcText = readFileSync(SRC, 'utf8');
  docLines = readFileSync(DOC, 'utf8').split(/\r?\n/);
} catch (error) {
  console.error(`[check-miss-diary5] 前置不满足：读不到源件或资产（${error instanceof Error ? error.message : String(error)}）`);
  process.exit(2);
}

/** 源码指纹（读数要带指纹）。 */
const fp = createHash('sha256').update(srcText).digest('hex').slice(0, 16);

let failed = 0;
const check = (id, ok, detail) => {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${id} — ${detail}`);
  if (!ok) failed += 1;
};

let ts;
try {
  const { createRequire } = await import('node:module');
  ts = createRequire(import.meta.url)('typescript');
} catch (error) {
  console.error(`[check-miss-diary5] 前置不满足：读不到 typescript（${error instanceof Error ? error.message : String(error)}）`);
  process.exit(2);
}
const stripTypes = (source) =>
  ts.transpileModule(source, {
    fileName: 'dialogue-signals.ts',
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, isolatedModules: true },
  }).outputText;
const loadVariant = (text, tag) =>
  import(`data:text/javascript;base64,${Buffer.from(stripTypes(text), 'utf8').toString('base64')}#${tag}`);

// 只在**变异体**里用的原样锚（找不到 ⇒ 前置不满足，不静默跳过）。
const ANCHOR_D10 = 'if (effects.memoryScoreWrites.length > 0) {';
const ANCHOR_D11 = "if (got !== [...DIALOGUE_INFLUENCE_PATHS].sort().join('/')) {";
const ANCHOR_D12 = 'if (!Number.isFinite(thresholds.repeatCount) || thresholds.repeatCount <= 0\n'
  + '    || !Number.isFinite(thresholds.densityRatio) || thresholds.densityRatio <= 0) {';

const throwsOf = (fn) => {
  try { fn(); return null; } catch (error) { return error instanceof Error ? error.message : String(error); }
};
/** 夹具:三条路径的**名字**取自 L323–325 表；机制列只用来满足「两列齐全」。 */
const rowsOf = (names) => names.map((path) => ({ path, mechanism: 'L321–325 表的机制列' }));

try {
  const real = await loadVariant(srcText, 'real');

  // ─────────── D10 重读:走检索、不是写边（L290–294／L299–305） ───────────
  const rereadOk = throwsOf(() => real.rereadPathVerdict({
    refreshActivation: true, newEmotionReaction: false, reEvaluation: false, memoryScoreWrites: [],
  }));
  check('D10a 正控 重读第 1 条「**刷新**该日记的激活值」(L292)⇒ 通过;第 2／3 条是「**可能**」(L293／L294)⇒ 不触发也不算违例',
    rereadOk === null, rereadOk === null ? '通过（未触发新情绪／重新评价不判违例）' : `报错：${String(rereadOk).slice(0, 40)}`);

  const scoreThrew = throwsOf(() => real.rereadPathVerdict({
    refreshActivation: true, newEmotionReaction: true, reEvaluation: true, memoryScoreWrites: ['记忆碎片:m1'],
  }));
  check('D10b 重读试图写**记忆碎片的分数**(L302「日记**不写记忆碎片的分数**」)⇒ **真报错**',
    scoreThrew !== null, scoreThrew === null ? '**静默通过**' : `报错（${String(scoreThrew).slice(0, 40)}）`);

  const evalThrew = throwsOf(() => real.rereadPathVerdict({
    refreshActivation: true, newEmotionReaction: false, reEvaluation: true, memoryScoreWrites: [],
  }));
  check('D10c 「重新评价」**没有单独机制**(L299–301)⇒ 没触发新情绪却报「重新评价」⇒ **真报错**',
    evalThrew !== null, evalThrew === null ? '**静默通过**' : `报错（${String(evalThrew).slice(0, 40)}）`);

  const noD10 = srcText.replace(ANCHOR_D10, 'if (false) {');
  if (noD10 === srcText) {
    check('负控制① 删掉 D10 守卫后必须变成静默通过', false, `变异失败：找不到原样锚 \`${ANCHOR_D10}\``);
  } else {
    const mutated = await loadVariant(noD10, 'd10');
    const threw = throwsOf(() => mutated.rereadPathVerdict({
      refreshActivation: true, newEmotionReaction: true, reEvaluation: true, memoryScoreWrites: ['记忆碎片:m1'],
    }));
    check('负控制① 删掉 D10 守卫后「写记忆分数」必须变成静默通过（否则 D10b 抓不住违例）', threw === null,
      `变异体 ⇒ ${threw === null ? '静默通过（D10b 的报错＝真守卫）' : `仍报错（探针没生效）：${String(threw).slice(0, 40)}`}`);
  }

  // ─────────── D11 §5:不主动展示的三条例外 ＋ 影响对话恰三条路径（L313–325） ───────────
  const pathsOk = throwsOf(() => real.assertInfluencePaths(rowsOf(['自我认知', '情感底色', '主动提及'])));
  const pathsBad = [
    ['自我认知', '情感底色'],
    ['自我认知', '情感底色', '主动提及', '第四条'],
    ['自我认知', '自我认知', '情感底色'],
  ].map((names) => throwsOf(() => real.assertInfluencePaths(rowsOf(names))));
  check('D11a 正控「三条路径」(L319「## 5.2 影响对话的三条路径」／L323–325)通过;少一条／多一条／重复 ⇒ 三种都**真报错**',
    pathsOk === null && real.DIALOGUE_INFLUENCE_PATHS.length === 3 && pathsBad.every((m) => m !== null),
    `条数=${String(real.DIALOGUE_INFLUENCE_PATHS.length)};三种坏输入=${pathsBad.map((m) => (m === null ? '**静默通过**' : '报错')).join('/')}`);

  const reasonsOk = throwsOf(() => real.DIALOGUE_DISPLAY_REASONS.forEach((reason) => real.assertDisplayReason(reason)));
  const reasonBad = throwsOf(() => real.assertDisplayReason('她主动展示'));
  check('D11b 「**不会主动**把日记内容拿给 用户 看」(L313)⇒ L315–317 三条例外逐条通过;表外理由 ⇒ **真报错**',
    reasonsOk === null && real.DIALOGUE_DISPLAY_REASONS.length === 3 && reasonBad !== null,
    `例外条数=${String(real.DIALOGUE_DISPLAY_REASONS.length)};表外理由=${reasonBad === null ? '**静默通过**' : '报错'}`);

  const noD11 = srcText.replace(ANCHOR_D11, 'if (false) {');
  if (noD11 === srcText) {
    check('负控制② 删掉 D11 守卫后必须变成静默通过', false, `变异失败：找不到原样锚 \`${ANCHOR_D11}\``);
  } else {
    const mutated = await loadVariant(noD11, 'd11');
    const threw = throwsOf(() => mutated.assertInfluencePaths(rowsOf(['自我认知', '情感底色'])));
    check('负控制② 删掉 D11 守卫后「少一条路径」必须变成静默通过（否则 D11a 抓不住违例）', threw === null,
      `变异体 ⇒ ${threw === null ? '静默通过（D11a 的报错＝真守卫）' : `仍报错（探针没生效）：${String(threw).slice(0, 40)}`}`);
  }

  // ─────────── D12 §9.5 重复与密度（L521／L525–526） ───────────
  const sig = real.repeatDensitySignals(
    [{ theme: '同一件事', count: 5 }, { theme: '另一件事', count: 1 }],
    [{ label: '某段时期', entries: 9, baselineEntries: 3 }],
    { repeatCount: 5, densityRatio: 2 },
  );
  check('D12a 正控 阈值由**调用方**给(此处值＝夹具,非产品数值)⇒ 反复主题进 `repeatedThemes`、密度激增进 `emotionEvidence`',
    sig.repeatedThemes.length === 1 && sig.repeatedThemes[0] === '同一件事'
      && sig.emotionEvidence.length === 1 && sig.emotionEvidence[0] === '某段时期',
    `反复=${JSON.stringify(sig.repeatedThemes)};旁证=${JSON.stringify(sig.emotionEvidence)}`);

  const badThresholds = [
    { repeatCount: Number.NaN, densityRatio: 2 },
    { repeatCount: 0, densityRatio: 2 },
    { repeatCount: 5, densityRatio: Number.POSITIVE_INFINITY },
  ].map((t) => throwsOf(() => real.repeatDensitySignals([], [], t)));
  check('D12b 「反复」「激增」的量**未载**(L525–526 只给形状)⇒ 阈值 NaN／0／∞ ⇒ 三种都**真报错**(不发明默认值)',
    badThresholds.every((m) => m !== null),
    badThresholds.map((m) => (m === null ? '**静默通过**' : '报错')).join('/'));

  const noD12 = srcText.replace(ANCHOR_D12, 'if (false) {');
  if (noD12 === srcText) {
    check('负控制③ 删掉 D12 守卫后必须变成静默通过', false, '变异失败：找不到原样锚（D12 阈值守卫）');
  } else {
    const mutated = await loadVariant(noD12, 'd12');
    const threw = throwsOf(() => mutated.repeatDensitySignals([], [], { repeatCount: Number.NaN, densityRatio: 2 }));
    check('负控制③ 删掉 D12 守卫后「NaN 阈值」必须变成静默通过（否则 D12b 抓不住违例）', threw === null,
      `变异体 ⇒ ${threw === null ? '静默通过（D12b 的报错＝真守卫）' : `仍报错（探针没生效）：${String(threw).slice(0, 40)}`}`);
  }

  // ─────────── 引文与行号对齐（本批「重锚」口径:引文必须落在所引行的原文里） ───────────
  const CITES = [
    [292, '1. **刷新**该日记的激活值'],
    [293, '2. **可能触发新的情绪反应**(现在看当时的事,感受不同了)'],
    [294, '3. **可能触发对某段记忆的重新评价**'],
    [302, '**所以它不是一条"日记 → 记忆"的写边**:日记**不写记忆碎片的分数**'],
    [313, '日记是她的私人空间。她**不会主动**把日记内容拿给 用户 看。除非:'],
    [316, '- **她主动选择分享**'],
    [317, '- 日记内容通过记忆系统被间接检索到(**但她有权说"这个不想说"**)'],
    [319, '## 5.2 影响对话的三条路径'],
    [323, '| **自我认知** | 日记是她"确认自己存在"的方式 |'],
    [325, '| **主动提及** | 她可以在对话中主动提到"昨天写了日记",内容由她决定是否分享 |'],
    [526, '| **书写密度**(某段时期篇数/长度激增) | 情绪剧烈 | 作为**情绪状态的旁证** |'],
  ];
  const misaligned = CITES.filter(([line, fragment]) => !(docLines[line - 1] ?? '').includes(fragment));
  check(`引文对齐 本件标注的 ${String(CITES.length)} 处「行号＋引文」必须与该行原文逐字对得上`,
    misaligned.length === 0,
    misaligned.length === 0 ? `全部对齐（${CITES.map(([line]) => `L${String(line)}`).join('／')}）`
      : `对不上：${misaligned.map(([line]) => `L${String(line)}`).join('／')}`);

  console.log(`[check-miss-diary5] 源码指纹 sha256_16=${fp}（app/src/core/diary/dialogue-signals.ts）`);
} catch (error) {
  console.error(`[check-miss-diary5] 前置不满足：${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 2;
}

if (typeof process.exitCode !== 'number' || process.exitCode === 0) {
  console.log(`[check-miss-diary5] failed=${String(failed)}`);
  process.exitCode = failed === 0 ? 0 : 1;
}
