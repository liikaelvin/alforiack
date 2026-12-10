#!/usr/bin/env node
/**
 * app/selfcheck/check-miss-emo3.mjs —— **未见211·情绪/感知(第四组)**的机检
 * （`task-miss-emo3`；单进程、零 spawn、只读 ⇒ 可被 `check-all.mjs` 收录）
 *
 * ## 它验的是「实现在不在」（不是「代码绿不绿」）
 * - **E1｜六维 → 八情绪「必要条件」总表**（`变量定义.md` L294 表头六列 · L296–L303 八行 ·
 *   L305「每一行列出**必要条件**,不是完整函数」· L322–L323「惊讶这一维本身不带好坏」）；
 * - **E2｜`emo_dominance` 的支配负载「序数」表**（`派生量与动力学.md` L161·L163／L165–L170：
 *   正侧最高＝愤怒、负侧最高＝恐惧；**资产只给方向语汇、不给负载值**）；
 * - **E3｜评价 6 维的范围「混用」＋ 三套零语义**（`定义层.md` L720／L724／L728–L730；
 *   `变量定义.md` L103／L134）——**本面不替所有者分配「哪一维走哪种范围」**。
 *
 * ## 引用逐行核（E1／E2／E3 都读资产原文）
 * 每条引用＝`文件:行号` ＋ 该行**必须**含的原样串；行号指向空行或串不在 ⇒ 直接 FAIL。
 *
 * ## 负控制（必须真报错）
 * N1 必要条件表少一行 ⇒ 抛；N2 表头列数改成 5 ⇒ 抛；N3 支配负载表删一行 ⇒ 抛；
 * N4 支配负载取表外维 ⇒ 抛；N5 评价范围表只给 3 维 ⇒ 抛；N6 零语义表把 `0 – 1` 那套标成
 * `signedZeroIsNeutral: true` ⇒ 抛；N7 情绪名不在权威名单内 ⇒ 抛。
 *
 * 运行顺序（必须先构建）：
 *   1) `<node> app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json`
 *   2) `<node> app/selfcheck/check-miss-emo3.mjs`
 * 退出码：0 全过 · 1 有断言不通过 · 2 前置不满足（未构建 dist）。
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const DIST = new URL('../../dist/', import.meta.url);
/** 产物根可用环境变量改指（`MISS_EMO3_DIST`）——**只为在 `dist` 未重建时跑得起来**，默认仍是 `app/dist/`；
 *  该变量给的是**与 `src/core/numeric/` 对应的那个目录**（默认 `app/dist/`）。 */
const DIST_DIR = process.env.MISS_EMO3_DIST === undefined || process.env.MISS_EMO3_DIST === ''
  ? DIST
  : new URL(`file:///${process.env.MISS_EMO3_DIST.replace(/\\/g, '/').replace(/^\/+/, '')}/`);
/** 资产正文在**工作区根**（＝`app/selfcheck/` 的上两级）。 */
const ASSETS = fileURLToPath(new URL('../../../', import.meta.url));

let map;
let dom;
let appr;
try {
  map = await import(new URL('core/numeric/emotion-mapping.js', DIST_DIR).href);
  dom = await import(new URL('core/numeric/dominance-load.js', DIST_DIR).href);
  appr = await import(new URL('core/numeric/appraisal-ranges.js', DIST_DIR).href);
} catch (error) {
  console.error(
    `[check-miss-emo3] 前置不满足：无法加载 ${fileURLToPath(DIST_DIR)}（先跑 tsc -p app/tsconfig.build.json）— ${String(error?.message ?? error)}`,
  );
  process.exit(2);
}

const results = [];
const check = (name, ok, detail) => results.push({ name, ok: Boolean(ok), detail });
const throws = (run) => {
  try {
    run();
    return false;
  } catch (error) {
    return error instanceof Error;
  }
};

/** 读资产一行（1-based，越界 ⇒ 空串）。 */
const line = (file, n) => readFileSync(`${ASSETS}/${file}`, 'utf8').split(/\r?\n/)[n - 1] ?? '';

/** 引用一位点：该行非空且含原样串。 */
const cited = (file, n, text) => {
  const row = line(file, n);
  return { ok: row.trim() !== '' && row.includes(text), detail: `${file}:${String(n)}「${text}」→ ${row.trim().slice(0, 40)}` };
};

/** 引用一批位点：**全部**在位才算通过（逐条附读数）。 */
const citedAll = (label, spots) => {
  const bad = spots.filter((spot) => !cited(...spot).ok);
  check(label, bad.length === 0, bad.length === 0 ? undefined : bad.map((spot) => `${spot[0]}:${String(spot[1])}「${spot[2]}」`).join(' ； '));
};

/** 八情绪名（取自**权威登记**，见 E1f 的「情绪层名单」口径；本表不裁名单）。 */
const EMOTION_NAMES = ['喜悦', '悲伤', '接纳', '厌恶', '恐惧', '愤怒', '惊讶', '期待'];

const base = (rows) => rows.map((row, index) => ({ ...row, sourceLine: `L${String(296 + index)}` }));

// ─────────── E1｜六维 → 八情绪「必要条件」总表 ───────────
{
  citedAll('E1a0 表头引用位点 L294', [['变量定义.md', 294, '| 情绪 | 愉悦性 | 预期性 | 归因 | 可控性 | 应对 | 重要性 |']]);
  check('E1a 表头六列逐字对上 L294',
    JSON.stringify([...map.EMOTION_CONDITION_COLUMNS]) === JSON.stringify(['愉悦性', '预期性', '归因', '可控性', '应对', '重要性']));
  check('E1b 八行、每行六格，表自检通过', map.assertEmotionConditionTable() === 8);
  citedAll('E1c0 八行位点 L296–L303（每行原文含该情绪名）',
    map.EMOTION_CONDITION_ROWS.map((row, index) => ['变量定义.md', 296 + index, `| **${row.emotionName}**`]));
  check(
    'E1c 行序 ＝ L296–L303（喜悦→期待）',
    JSON.stringify(map.EMOTION_CONDITION_ROWS.map((row) => row.emotionName)) === JSON.stringify(EMOTION_NAMES)
    && map.EMOTION_CONDITION_ROWS.every((row, index) => row.sourceLine === `L${String(296 + index)}`),
  );
  check(
    'E1d 读法后缀：L305「必要条件,不是完整函数」＋ L306 三个加项',
    map.EMOTION_CONDITION_READING.sourceLine === 'L305–L306'
    && cited('变量定义.md', 305, '每一行列出**必要条件**,不是完整函数。').ok
    && cited('变量定义.md', 306, '真实的映射还有惯性、记忆注入、感情调制的参与。').ok
    && JSON.stringify([...map.EMOTION_CONDITION_READING.additionalInputs]) === JSON.stringify(['惯性', '记忆注入', '感情调制']),
  );
  check(
    'E1e 惊讶行的愉悦性 ＝ 任意（L302 该格 ＋ L323 那句「惊讶这一维本身不带好坏」）',
    map.EMOTION_CONDITION_ROWS.find((row) => row.emotionName === '惊讶').conditions[0] === 'any'
    && cited('变量定义.md', 302, '| **惊讶** | 任意 |').ok
    && cited('变量定义.md', 323, '惊讶这一维本身不带好坏').ok,
  );
  check('E1f 八情绪名都在权威名单内', map.assertEmotionConditionNames(map.EMOTION_CONDITION_ROWS, EMOTION_NAMES) === 8);
}

// ─────────── E2｜支配负载「序数」表 ───────────
{
  citedAll('E2a0 出处行在位（L161／L163）', [
    ['派生量与动力学.md', 161, '**支配 `emo_dominance`**'],
    ['派生量与动力学.md', 163, '| 维度 | 对支配的负载 |'],
  ]);
  citedAll('E2a1 六行原文在位（L165–L170，含该行方向语汇）',
    dom.DOMINANCE_LOAD_ENTRIES.map((entry, index) => ['派生量与动力学.md', 165 + index, entry.loadWord]));
  check('E2b 六行（L165–L170）、维度不重复，表自检通过', dom.assertDominanceLoadTable() === 7);
  check(
    'E2c 两处「最高」＝ 正侧愤怒／负侧恐惧（两个不同维，L165／L169）',
    dom.DOMINANCE_LOAD_EXTREMES.positiveTopId === 'emo_anger' && dom.DOMINANCE_LOAD_EXTREMES.negativeTopId === 'emo_fear'
    && dom.dominanceLoadOf('emo_anger').loadWord === '正,最高' && dom.dominanceLoadOf('emo_fear').loadWord === '负,最高',
  );
  check('E2d 喜悦与厌恶同格（L166 一格两维，原样不拆）', dom.dominanceLoadOf('emo_joy').sourceLine === dom.dominanceLoadOf('emo_disgust').sourceLine);
  check('E2e 惊讶 ＝ 近 0（L170）', dom.dominanceLoadOf('emo_surprise').sign === 'near-zero');
  check('E2f 七个维度都在权威名单内', dom.assertDominanceLoadDimensions(dom.DOMINANCE_LOAD_ENTRIES, [
    'emo_joy', 'emo_sadness', 'emo_acceptance', 'emo_disgust', 'emo_fear', 'emo_anger', 'emo_surprise',
  ]) === 7);
}

// ─────────── E3｜评价 6 维的范围「混用」＋ 三套零语义 ───────────
{
  check('E3a 出处行在位（L720／L724／L728–L730）',
    cited('定义层.md', 720, '0 = 该情绪不存在').ok
    && cited('定义层.md', 724, '| 评价 6 维 | −1 – +1 / 0 – 1 | 混用 |').ok
    && cited('定义层.md', 728, '合成时要做三套归一化,每套都是出错点').ok
    && cited('定义层.md', 729, '零点的语义不同').ok
    && cited('定义层.md', 730, '语义上不一样,数值上也不一样').ok);
  check('E3b 评价维恰 6 且 id 不重复', appr.assertAppraisalRangeTable() === 6);
  check(
    'E3c 六维的范围一律未分配（资产 L724 那一格原文＝「混用」）',
    appr.APPRAISAL_RANGE_ENTRIES.every((entry) => entry.rangeForm === null),
  );
  check(
    'E3d 六维 id 逐字取自资产标题行（L89／L119／L177／L202／L235／L257）',
    appr.APPRAISAL_DIMENSION_IDS.every((id, index) => cited('变量定义.md', [89, 119, 177, 202, 235, 257][index], `\`${id}\``).ok),
  );
  check('E3e 三套零语义，表自检通过', appr.assertZeroSemanticsTable() === 3);
  check(
    'E3f 归一化套数 ＝ 零语义套数（L728「三套归一化」）',
    appr.NORMALIZATION_PASS_COUNT === appr.ZERO_SEMANTICS_TABLE.length
    && appr.normalizationScopeIsSingleSemantics(['intensity']) === true
    && appr.normalizationScopeIsSingleSemantics(['intensity', 'existence']) === false,
  );
}

// ─────────── 负控制（必须真报错） ───────────
{
  const rows = map.EMOTION_CONDITION_ROWS;
  check('N1 必要条件表少一行 ⇒ 抛', throws(() => map.assertEmotionConditionTable(rows.slice(0, 7))));
  check('N2 表头列数改成 5 ⇒ 抛', throws(() => map.assertEmotionConditionTable(rows, map.EMOTION_CONDITION_COLUMNS.slice(0, 5))));
  check('N3 支配负载表删一行 ⇒ 抛', throws(() => dom.assertDominanceLoadTable(dom.DOMINANCE_LOAD_ENTRIES.slice(0, 5))));
  check('N4 支配负载取表外维 ⇒ 抛', throws(() => dom.dominanceLoadOf('emo_approach')));
  check('N5 评价范围表只给 3 维 ⇒ 抛', throws(() => appr.assertAppraisalRangeTable(appr.APPRAISAL_RANGE_ENTRIES.slice(0, 3))));
  check(
    'N6 零语义表把 0 – 1 那套标成「带符号范围零点即中性」⇒ 抛',
    throws(() => appr.assertZeroSemanticsTable(appr.ZERO_SEMANTICS_TABLE.map((row) => (
      row.semantics === 'intensity' ? { ...row, signedZeroIsNeutral: true, rangeForm: '−1 – +1' } : row
    )))),
  );
  check(
    'N7 情绪名不在权威名单内 ⇒ 抛',
    throws(() => map.assertEmotionConditionNames(base(rows), EMOTION_NAMES.filter((name) => name !== '喜悦'))),
  );
}

for (const item of results) {
  console.log(`${item.ok ? 'PASS' : 'FAIL'} ${item.name}${item.detail === undefined ? '' : ` — ${item.detail}`}`);
}
const failed = results.filter((item) => !item.ok).length;
console.log(`[check-miss-emo3] ${String(results.length - failed)}/${String(results.length)} passed`);
process.exit(failed === 0 ? 0 : 1);
