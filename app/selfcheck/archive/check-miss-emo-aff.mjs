#!/usr/bin/env node
/**
 * app/selfcheck/check-miss-emo-aff.mjs —— **未见211·情绪/感情 三条结构实现**的机检
 * （`task-miss-emo`；单进程、零 spawn、只读 ⇒ 可被 `check-all.mjs` 收录）
 *
 * ## 它验的是「实现在不在」（不是「代码绿不绿」）
 * 三条判据各自独立：
 * - **E1｜两维有意不进统计**（`感情更新机制.md` **L204–205** 原样句「两维未进入统计：`emo_disgust` 厌恶、
 *   `emo_surprise` 惊讶。这是**有意的**」）⇒ 维度名单校验器**必须真报错**；
 * - **E2｜五量的「面」**（L143–145／L159–160）⇒ 一量一个面：数值面三量／三态面一量／布尔面一量；
 * - **E3｜`win_peak` 读「出现」不读线**（L275 原样句「读 `win_peak` 出现而 `win_recovery` 不成立」）⇒
 *   映射表第 3 行的形状统计用 `present`，**不需要线值**即可判定。
 *
 * ## 负控制（必须真报错）
 * N1 = 往维度名单里塞 `emo_disgust` ⇒ `validateWindowDimensions` 抛；N2 = 五量表**缺一量** ⇒
 * `validateWindowStatsShape` 抛；N3 = 用 `high` 去读三态面 `win_trend` ⇒ `statisticNeedsLevel` 抛。
 *
 * 运行顺序（必须先构建）：
 *   1) `<node> <tsc.js> -p app/tsconfig.build.json`
 *   2) `<node> app/selfcheck/check-miss-emo-aff.mjs`
 * 退出码：0 全过 · 1 有断言不通过 · 2 前置不满足（未构建 dist）。
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const DIST = new URL('../../dist/', import.meta.url);
/** 资产正文在**工作区根**（＝`app/selfcheck/` 的上两级）。 */
const ASSETS = fileURLToPath(new URL('../../../', import.meta.url));
/** 读资产一行（1-based，越界 ⇒ 空串）。 */
const lineOf = (file, n) => readFileSync(`${ASSETS}/${file}`, 'utf8').split(/\r?\n/)[n - 1] ?? '';

let shape;
let stats;
let drift;
try {
  shape = await import(new URL('core/numeric/window-shape.js', DIST).href);
  stats = await import(new URL('core/numeric/window-stats.js', DIST).href);
  drift = await import(new URL('core/numeric/window-drift.js', DIST).href);
} catch (error) {
  console.error(
    `[check-miss-emo-aff] 前置不满足：无法加载 ${fileURLToPath(DIST)}（先跑 tsc -p app/tsconfig.build.json）— ${String(error?.message ?? error)}`,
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

const FIVE = ['win_mean', 'win_freq', 'win_trend', 'win_peak', 'win_recovery'];

/** 一份**合形状**的夹具（八维名单取自 `window-stats.ts` 的 `WINDOW_DIMENSIONS`）。 */
const dims = stats.WINDOW_DIMENSIONS;
const fixture = {
  win_mean: Object.fromEntries(dims.map((dim) => [dim, 0])),
  win_freq: Object.fromEntries(dims.map((dim) => [dim, 0])),
  win_trend: Object.fromEntries(dims.map((dim) => [dim, 'stable'])),
  win_peak: Object.fromEntries(dims.map((dim) => [dim, 0])),
  win_recovery: Object.fromEntries(dims.map((dim) => [dim, false])),
  dims,
};

// ─────────── E1 · 两维有意不进统计（L204–205） ───────────
{
  const excluded = [...shape.WINDOW_EXCLUDED_DIMENSIONS].sort().join(',');
  check('E1a 排除表恰＝emo_disgust,emo_surprise（L204–205）', excluded === 'emo_disgust,emo_surprise', `排除表=${excluded}`);
  check(
    'E1b 现有八维名单不含这两维（C7 口径）',
    !dims.includes('emo_disgust') && !dims.includes('emo_surprise'),
    `维数=${String(dims.length)}；[${dims.join(',')}]`,
  );
  check('E1c 合形状的维度名单校验通过（返回 true）', throws(() => shape.validateWindowDimensions(dims)) === false, '无抛错');
  check(
    'E1d 出处行号＝L204–205',
    shape.WINDOW_EXCLUDED_DIMENSIONS_SOURCE === 'L204–205',
    String(shape.WINDOW_EXCLUDED_DIMENSIONS_SOURCE),
  );
}

// ─────────── E2 · 五量的「面」 ───────────
{
  const specs = shape.WINDOW_STATISTIC_SPECS;
  const ids = specs.map((spec) => spec.id).join(',');
  check('E2a 五量登记齐备且顺序＝资产行文（边际三量→形状两量）', ids === FIVE.join(','), `ids=${ids}`);
  const byId = Object.fromEntries(specs.map((spec) => [spec.id, spec]));
  check(
    'E2b 面登记＝3×number／1×categorical／1×boolean',
    byId.win_mean.face === 'number' &&
      byId.win_freq.face === 'number' &&
      byId.win_peak.face === 'number' &&
      byId.win_trend.face === 'categorical' &&
      byId.win_recovery.face === 'boolean',
    specs.map((spec) => `${spec.id}:${spec.face}`).join(' '),
  );
  check(
    'E2c 分组＝边际(win_mean/win_freq/win_trend)／形状(win_peak/win_recovery)',
    ['win_mean', 'win_freq', 'win_trend'].every((id) => byId[id].family === 'marginal') &&
      ['win_peak', 'win_recovery'].every((id) => byId[id].family === 'shape'),
    specs.map((spec) => `${spec.id}:${spec.family}`).join(' '),
  );
  check(
    'E2d 只有数值面三量要线（needsLevel），且 high/low 都要（值是入参、未载）',
    byId.win_mean.needsLevel && byId.win_freq.needsLevel && byId.win_peak.needsLevel &&
      !byId.win_trend.needsLevel && !byId.win_recovery.needsLevel,
    specs.map((spec) => `${spec.id}:${String(spec.needsLevel)}`).join(' '),
  );
  check('E2e 布尔面一量的算子＝present,absent', byId.win_recovery.ops.join(',') === 'present,absent', byId.win_recovery.ops.join(','));
  check('E2f 三态面不挂任何判定算子', byId.win_trend.ops.length === 0, `ops=${byId.win_trend.ops.join(',')}`);
  check('E2g 合形状夹具校验通过（返 true）', throws(() => shape.validateWindowStatsShape(fixture)) === false, '无抛错');
  check(
    'E2h 逐量问「要不要线」：`high`/`low`⇒要线、`present`/`absent`⇒不要线',
    FIVE.every((id) => {
      const spec = byId[id];
      return spec.ops.every((op) => shape.statisticNeedsLevel(id, op) === (op === 'high' || op === 'low'));
    }),
    FIVE.map((id) => `${id}[${byId[id].ops.join('/')}]`).join(' '),
  );
}

// ─────────── E2i · 面表与「映射表实际用到的算子」对齐（防两处漂移） ───────────
{
  const byId = Object.fromEntries(shape.WINDOW_STATISTIC_SPECS.map((spec) => [spec.id, spec]));
  const used = new Set();
  for (const rule of drift.WINDOW_DRIFT_RULES) {
    for (const cond of rule.conditions) used.add(`${cond.statistic}.${cond.op}`);
  }
  const missing = [...used].filter((pair) => {
    const [statistic, op] = pair.split('.');
    return !(byId[statistic]?.ops ?? []).includes(op);
  });
  check('E2i 映射表用到的每个 statistic.op 都在面表登记内', missing.length === 0, `未登记=${missing.join(',') === '' ? '(无)' : missing.join(',')}`);
}

// ─────────── E3 · win_peak 读「出现」不读线（L275） ───────────
{
  const rule = drift.WINDOW_DRIFT_RULES.find((item) => item.sourceLine === 'L265');
  const cond = rule === undefined ? [] : rule.conditions;
  check(
    'E3a L265 行的 win_peak 条件用 present（不是 high）',
    cond.some((item) => item.statistic === 'win_peak' && item.op === 'present') &&
      !cond.some((item) => item.statistic === 'win_peak' && item.op === 'high'),
    cond.map((item) => `${item.statistic}.${item.op}`).join(' '),
  );
  check(
    'E3b win_peak(present) 不需要线值',
    shape.statisticNeedsLevel('win_peak', 'present') === false,
    'needsLevel=false',
  );
  const peakDims = cond.find((item) => item.statistic === 'win_peak')?.dims ?? [];
  // 这一条只问「present 侧要不要线」：同一份窗口、**只挪 `win_peak` 那一维**，
  // 另造一份「该维没有取值」的窗口 ⇒ 必须是 undetermined（**不许静默当成成立**）。
  const lossless = {
    high: Object.fromEntries(dims.map((dim) => [dim, 2])),
    low: Object.fromEntries(dims.map((dim) => [dim, -1])),
  };
  const base = {
    win_mean: Object.fromEntries(dims.map((dim) => [dim, 0.1])),
    win_freq: Object.fromEntries(dims.map((dim) => [dim, 0.1])),
    win_trend: Object.fromEntries(dims.map((dim) => [dim, 'stable'])),
    win_peak: Object.fromEntries(dims.map((dim) => [dim, 0.4])),
    win_recovery: Object.fromEntries(dims.map((dim) => [dim, false])),
    dims,
  };
  const noPeak = { ...base, win_peak: Object.fromEntries(dims.filter((dim) => !peakDims.includes(dim)).map((dim) => [dim, 0.4])) };
  const up = drift.evaluateWindowDrift(base, lossless);
  const missing = drift.evaluateWindowDrift(noPeak, lossless);
  check(
    'E3c present 侧不读线（该维有取值⇒照常判；该维无取值⇒undetermined，不静默成立）',
    up.status === 'resolved' && missing.status === 'undetermined',
    `峰值维=[${peakDims.join(',')}]；有取值=${up.status}；无取值=${missing.status}/${String(missing.reason ?? '')}`,
  );
  check(
    'E3e 数值面条件在空线表下仍是 undetermined（没被 present 分支顺带放宽）',
    drift.evaluateWindowDrift(base, { high: {}, low: {} }).status === 'undetermined',
    '空线表⇒undetermined',
  );
  check(
    'E3d 形状必须在实现里保留（L283–284）：第 8 行渴望仍向下',
    drift.WINDOW_DRIFT_RULES.some(
      (item) => item.helplessness === true && item.effects.some((e) => e.target === 'aff_longing' && e.direction === -1),
    ),
    'helplessness 行 effect aff_longing=-1',
  );
}

// ─────────── 负控制（必须真报错） ───────────
{
  check(
    'N1 往维度名单塞 emo_disgust ⇒ validateWindowDimensions 抛',
    throws(() => shape.validateWindowDimensions([...dims, 'emo_disgust'])),
    'WindowShapeError',
  );
  check(
    'N2 五量表缺 win_trend ⇒ validateWindowStatsShape 抛',
    throws(() => {
      const broken = { ...fixture };
      delete broken.win_trend;
      shape.validateWindowStatsShape(broken);
    }),
    'WindowShapeError',
  );
  check(
    'N3 用 high 读三态面 win_trend ⇒ statisticNeedsLevel 抛',
    throws(() => shape.statisticNeedsLevel('win_trend', 'high')),
    'WindowShapeError',
  );
  check(
    'N4 用 present 读数值面 win_mean（表外算子）⇒ 抛',
    throws(() => shape.statisticNeedsLevel('win_mean', 'present')),
    'WindowShapeError',
  );
}

// ─────────── C1 引文对齐：本档引用的行号＋原样串逐行核（读不到资产 ⇒ FAIL，不静默跳过） ───────────
const CITES = [
  ['感情更新机制.md', 143, '均值'], ['感情更新机制.md', 145, '趋势'],
  ['感情更新机制.md', 159, '峰值'], ['感情更新机制.md', 160, '回落'],
  ['感情更新机制.md', 204, '两维未进入统计'], ['感情更新机制.md', 204, 'emo_disgust'],
  ['感情更新机制.md', 205, '有意的'],
  ['感情更新机制.md', 275, '`win_peak` 出现而 `win_recovery` 不成立'],
];
{
  const citeBad = [];
  let citeErr = '';
  try {
    for (const [file, n, text] of CITES) if (!lineOf(file, n).includes(text)) citeBad.push(`${file}:${String(n)}「${text}」`);
  } catch (error) { citeErr = error instanceof Error ? error.message : String(error); }
  check(
    `C1 引文对齐 本档 ${String(CITES.length)} 处「文件:行号＋原样串」逐行对上（读不到资产 ⇒ FAIL）`,
    citeErr === '' && citeBad.length === 0,
    citeErr !== '' ? `读不到资产：${citeErr}`
      : citeBad.length === 0
        ? `${String(CITES.length)}/${String(CITES.length)} 对齐（感情更新机制 L143／L145／L159／L160／L204／L205／L275）`
        : `对不上：${citeBad.join('、')}`,
  );
}

for (const item of results) {
  console.log(`${item.ok ? 'PASS' : 'FAIL'} ${item.name}${item.detail === undefined ? '' : ` — ${item.detail}`}`);
}
const failed = results.filter((item) => !item.ok).length;
console.log(`[check-miss-emo-aff] ${String(results.length - failed)}/${String(results.length)} passed`);
process.exit(failed === 0 ? 0 : 1);
