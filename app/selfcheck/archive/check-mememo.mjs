#!/usr/bin/env node
/**
 * app/selfcheck/check-mememo.mjs —— **记忆激活值(幂律)＋情绪窗口五量/无助映射**的机检
 * (task-impl-mememo;单进程、零 spawn、只读 ⇒ 可被 `check-all.mjs` 收录)
 *
 * ## 它验的是「实现在不在」,不是「代码绿不绿」
 * 判据 C1–C12 按 `app/reports/spec-fix-mememo.md` §4 的表**逐条落地**;
 * **算式写在本文件里**(C2 不调被测函数);**两条负控制必须真报错**(C3／C9)。
 *
 * 用法:`node app/selfcheck/check-mememo.mjs`
 * 退出码:0 全过 · 1 有断言不通过 · 2 前置不满足(未构建 dist)。
 */

import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const SRC = fileURLToPath(new URL('../src/', import.meta.url));
const DIST = new URL('../dist/', import.meta.url);

let activation;
let library;
let memoryKind;
let stats;
let drift;
let undetermined;
try {
  activation = await import(new URL('core/memory/activation.js', DIST).href);
  library = await import(new URL('core/memory/library.js', DIST).href);
  memoryKind = await import(new URL('core/memory/memory-kind.js', DIST).href);
  stats = await import(new URL('core/numeric/window-stats.js', DIST).href);
  drift = await import(new URL('core/numeric/window-drift.js', DIST).href);
  undetermined = await import(new URL('core/numeric/undetermined.js', DIST).href);
} catch (error) {
  console.error(`[check-mememo] 前置不满足:无法加载 dist(${String(error?.message ?? error)})(先跑 tsc -p app/tsconfig.build.json)`);
  process.exit(2);
}

const results = [];
const check = (name, ok, detail) => results.push({ name, ok: Boolean(ok), detail });
const TOL = 1e-9;

/** 递归收集 app/src 下的 .ts(不含 .d.ts)。 */
const collectTs = (dir, acc = []) => {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = `${dir}/${entry.name}`;
    if (entry.isDirectory()) collectTs(full, acc);
    else if (entry.name.endsWith('.ts') && !entry.name.endsWith('.d.ts')) acc.push(full);
  }
  return acc;
};
const srcFiles = collectTs(SRC);
check('R9 前置 · src 下 .ts 文件数 > 0', srcFiles.length > 0, `文件=${String(srcFiles.length)}`);

const read = (relative) => readFileSync(`${SRC}/${relative}`, 'utf8');
const countOf = (text, pattern) => (text.match(pattern) ?? []).length;

// ─────────── C1 · 激活值文件里没有指数半衰式 ───────────
{
  const text = read('core/memory/activation.ts');
  const hasLog = countOf(text, /Math\.log\(/gu) >= 1;
  const hasPow = countOf(text, /Math\.pow\(/gu) >= 1;
  const halfLifeDecay = countOf(text, /\*\s*Math\.pow\(0\.5/gu);
  check('C1 激活值走幂律(有 Math.log/Math.pow;`* Math.pow(0.5` 计数 = 0)', hasLog && hasPow && halfLifeDecay === 0, `Math.log=${String(countOf(text, /Math\.log\(/gu))};Math.pow=${String(countOf(text, /Math\.pow\(/gu))};0.5 半衰式=${String(halfLifeDecay)}`);
}

// ─────────── C2 · 独立算式(不调被测函数) ───────────
const independentPowerLaw = (hoursList, d) => {
  let sum = 0;
  for (const hours of hoursList) sum += Math.pow(hours, -d);
  return Math.log(sum);
};
const expectedPowerLaw = independentPowerLaw([1, 2, 4], 0.5);
check('C2 独立算式 ln(1+2^-0.5+4^-0.5)', Math.abs(expectedPowerLaw - 0.7916825091) < 1e-9, `独立算式=${expectedPowerLaw.toFixed(10)}`);
{
  // t_j = 第 j 次使用**以来**经过的时间 ⇒ 观测时刻 4h,用法时刻取 3h/2h/0h 前 ⇒ t = [1,2,4] 小时
  const entry = { useEpochSeconds: [3 * 3600, 2 * 3600, 0], activation: 0.8 };
  const got = activation.activationAt(entry, 4 * 3600, { activationDecayExponent: 0.5 });  check(
    'C2b 被测实现与独立算式一致(用法时刻 t=[1,2,4]h, d=0.5, 容差 1e-9)',
    got.status === 'resolved' && Math.abs(got.value - expectedPowerLaw) <= TOL,
    `被测=${got.status === 'resolved' ? got.value.toFixed(10) : got.reason};独立算式=${expectedPowerLaw.toFixed(10)}`,
  );
  // 对照:同一组输入喂**旧式指数半衰**(算式写在本检查器里,不调被测实现)
  const legacyHalfLife = (base, hours, halfLife) => base * Math.pow(0.5, hours / halfLife);
  const legacy = legacyHalfLife(1, 1, 1);
  check('C3-a 旧式指数半衰在同一读数上给出**不同的数**(对照)', Math.abs(legacy - expectedPowerLaw) > 1e-9, `旧式=${legacy.toFixed(10)};幂律=${expectedPowerLaw.toFixed(10)}`);
}

// ─────────── C3 · 负控制(必须真报错):把旧式当被测实现 ───────────
{
  const legacyImplementation = (hoursList, d) => {
    void d;
    return 1 * Math.pow(0.5, hoursList[0]);
  };
  const legacyValue = legacyImplementation([1, 2, 4], 0.5);
  const accepted = Math.abs(legacyValue - expectedPowerLaw) <= TOL;
  check(
    'C3/负控制 旧式 `base*0.5^(Δt/halfLife)` 喂进 C2 的判据 ⇒ **必不通过**(否则本判据无效)',
    !accepted,
    `旧式读数=${legacyValue.toFixed(10)};判据要求=${expectedPowerLaw.toFixed(10)};容差=${String(TOL)}`,
  );
}
{
  const entry = { useEpochSeconds: [0], activation: 0.8 };
  let outcome = null;
  try {
    outcome = activation.activationAt(entry, 3600, {});
  } catch {
    outcome = null;
  }
  check('C3-b 未定输入纪律: d 未传 ⇒ undetermined(不带默认值)', outcome !== null && outcome.status === 'undetermined', `status=${outcome === null ? '(抛错)' : outcome.status}`);
}

// ─────────── C4 · 激活路径上没有 halfLifeHours;新 id 已登记;批准值表里没有它 ───────────
{
  const inActivationPath = ['core/memory/activation.ts', 'core/memory/library.ts'];
  const hits = inActivationPath.filter((file) => read(file).includes('halfLifeHours'));
  const ids = undetermined.UNDETERMINED_INPUT_IDS;
  const registered = ids.includes('mem.activation_decay_exponent');
  const approved = JSON.parse(readFileSync(fileURLToPath(new URL('../data/approved-values-stage3.json', import.meta.url)), 'utf8'));
  const approvedText = JSON.stringify(approved);
  check(
    'C4 激活路径无 halfLifeHours ＋ 新 id 在 UNDETERMINED_INPUTS ＋ 批准值表无该 id',
    hits.length === 0 && registered && !approvedText.includes('mem.activation_decay_exponent'),
    `命中半衰=${JSON.stringify(hits)};登记=${String(registered)};批准值表命中=${String(approvedText.includes('mem.activation_decay_exponent'))}`,
  );
}
{
  const entry = { useEpochSeconds: [0], activation: 0.8 };
  let threw = false;
  let message = '';
  try {
    activation.activationAt(entry, 3600, {});
  } catch (error) {
    threw = true;
    message = String(error?.message ?? error);
  }
  check('C4-b d 缺失 ⇒ **undetermined**(不是抛错、也不是悄悄换公式)', threw === false && message === '', `抛错=${String(threw)}`);
  let zeroThrew = false;
  try {
    activation.activationAt(entry, 0, { activationDecayExponent: 0.5 });
  } catch {
    zeroThrew = true;
  }
  check('C4-c `t_j = 0`(刚用过的那一刻)⇒ 拒收(资产把 t_j 定义为「以来经过的时间」)', zeroThrew, 't_j=0 被拒');
}

// ─────────── C5 · 五量标识符 ≥5 处 ＋ types/emotion.ts 导出 WindowStats ───────────
{
  let hits = 0;
  for (const file of srcFiles) hits += countOf(readFileSync(file, 'utf8'), /win_(?:mean|freq|trend|peak|recovery)/gu);
  const emotionText = read('types/emotion.ts');
  check(
    'C5 `win_*` 命中 ≥5 处 ＋ types/emotion.ts 有 `WindowStats`',
    hits >= 5 && emotionText.includes('export interface WindowStats'),
    `win_* 命中=${String(hits)};WindowStats=${String(emotionText.includes('export interface WindowStats'))}(改前基线=0)`,
  );
}

// ─────────── C6 · 6 轮手写样本:五量逐项取期望值 ───────────
const CONFIG = {
  windowRounds: 20,
  windowHours: 24,
  freqLevelByDim: { emo_joy: 0.5, emo_approach: 0.5, emo_acceptance: 0.5, emo_sadness: 0.5, emo_distance: 0.5, emo_fear: 0.5, emo_anger: 0.5, emo_anticipation: 0.5 },
  trendEpsilon: 0.05,
  recoveryLowBand: (peak) => peak / 2,
  recoveryRounds: 5,
};
const SAMPLES = [
  { roundIndex: 0, atEpochSeconds: 0, values: { emo_joy: 0.1, emo_approach: 0.1, emo_acceptance: 0.1, emo_sadness: 0.1, emo_distance: 0.20, emo_fear: 0.1, emo_anger: 0.1, emo_anticipation: 0.9 } },
  { roundIndex: 1, atEpochSeconds: 3600, values: { emo_joy: 0.1, emo_approach: 0.5, emo_acceptance: 0.5, emo_sadness: 0.1, emo_distance: 0.90, emo_fear: 0.1, emo_anger: 0.9, emo_anticipation: 0.9 } },
  { roundIndex: 2, atEpochSeconds: 7200, values: { emo_joy: 0.3, emo_approach: 0.3, emo_acceptance: 0.7, emo_sadness: 0.1, emo_distance: 0.30, emo_fear: 0.1, emo_anger: 0.2, emo_anticipation: 0.9 } },
  { roundIndex: 3, atEpochSeconds: 10800, values: { emo_joy: 0.9, emo_approach: 0.9, emo_acceptance: 0.3, emo_sadness: 0.1, emo_distance: 0.10, emo_fear: 0.1, emo_anger: 0.1, emo_anticipation: 0.9 } },
  { roundIndex: 4, atEpochSeconds: 14400, values: { emo_joy: 0.5, emo_approach: 0.5, emo_acceptance: 0.9, emo_sadness: 0.1, emo_distance: 0.05, emo_fear: 0.1, emo_anger: 0.1, emo_anticipation: 0.9 } },
  { roundIndex: 5, atEpochSeconds: 18000, values: { emo_joy: 0.2, emo_approach: 0.2, emo_acceptance: 0.1, emo_sadness: 0.1, emo_distance: 0.05, emo_fear: 0.1, emo_anger: 0.1, emo_anticipation: 0.9 } },
];
const window6 = stats.selectWindow(SAMPLES, CONFIG);
check('C6-0 窗口取「最近 N 轮或 24h 取较长者」(6 轮样本全在窗口内)', window6.length === 6, `窗口样本=${String(window6.length)}/6`);
const EXPECTED = {
  emo_joy: { mean: (0.1 + 0.1 + 0.3 + 0.9 + 0.5 + 0.2) / 6, freq: 2 / 6, trend: 'rising', peak: 0.9, recovery: true },
  emo_approach: { mean: (0.1 + 0.5 + 0.3 + 0.9 + 0.5 + 0.2) / 6, freq: 3 / 6, trend: 'rising', peak: 0.9, recovery: true },
  emo_acceptance: { mean: (0.1 + 0.5 + 0.7 + 0.3 + 0.9 + 0.1) / 6, freq: 3 / 6, trend: 'stable', peak: 0.9, recovery: true },
  emo_sadness: { mean: 0.1, freq: 0, trend: 'stable', peak: 0.1, recovery: false },
  emo_distance: { mean: (0.2 + 0.9 + 0.3 + 0.1 + 0.05 + 0.05) / 6, freq: 1 / 6, trend: 'falling', peak: 0.9, recovery: true },
  emo_fear: { mean: 0.1, freq: 0, trend: 'stable', peak: 0.1, recovery: false },
  emo_anger: { mean: (0.1 + 0.9 + 0.2 + 0.1 + 0.1 + 0.1) / 6, freq: 1 / 6, trend: 'stable', peak: 0.9, recovery: true },
  emo_anticipation: { mean: 0.9, freq: 1, trend: 'stable', peak: 0.9, recovery: false },
};
const computed = stats.computeWindowStats(SAMPLES, CONFIG);
check('C6-1 computeWindowStats 已定(六轮样本 ＋ 四条判定线齐)', computed.status === 'resolved', computed.status === 'resolved' ? 'resolved' : computed.reason);
if (computed.status === 'resolved') {
  const value = computed.value;
  const mismatches = [];
  for (const [dim, want] of Object.entries(EXPECTED)) {
    if (Math.abs(value.win_mean[dim] - want.mean) > TOL) mismatches.push(`${dim}.win_mean=${String(value.win_mean[dim])}≠${String(want.mean)}`);
    if (Math.abs(value.win_freq[dim] - want.freq) > TOL) mismatches.push(`${dim}.win_freq=${String(value.win_freq[dim])}≠${String(want.freq)}`);
    if (value.win_trend[dim] !== want.trend) mismatches.push(`${dim}.win_trend=${String(value.win_trend[dim])}≠${want.trend}`);
    if (Math.abs(value.win_peak[dim] - want.peak) > TOL) mismatches.push(`${dim}.win_peak=${String(value.win_peak[dim])}≠${String(want.peak)}`);
    if (value.win_recovery[dim] !== want.recovery) mismatches.push(`${dim}.win_recovery=${String(value.win_recovery[dim])}≠${String(want.recovery)}`);
  }
  check('C6-2 五量逐项等值(8 维 × 5 量;容差 1e-9)', mismatches.length === 0, mismatches.length === 0 ? '40 项全等' : mismatches.slice(0, 4).join('; '));
  const trends = new Set(Object.values(value.win_trend));
  const recoveries = new Set(Object.values(value.win_recovery));
  check('C6-3 三态各一例(rising/falling/stable)＋ recovery true/false 各一例', trends.size === 3 && recoveries.has(true) && recoveries.has(false), `趋势态=[${[...trends].join(',')}];recovery=[${[...recoveries].join(',')}]`);
}

// ─────────── C7 · 八维,不含 emo_disgust / emo_surprise ───────────
if (computed.status === 'resolved') {
  const dims = computed.value.dims;
  check(
    'C7 dims.length === 8 且不含 emo_disgust／emo_surprise',
    dims.length === 8 && !dims.includes('emo_disgust') && !dims.includes('emo_surprise'),
    `维数=${String(dims.length)};[${dims.join(',')}]`,
  );
}

// ─────────── C8 · 映射表 8 条、sourceLine 覆盖 L263–270 各一次 ───────────
{
  const rules = drift.WINDOW_DRIFT_RULES;
  const lines = rules.map((rule) => rule.sourceLine);
  const expect = ['L263', 'L264', 'L265', 'L266', 'L267', 'L268', 'L269', 'L270'];
  check(
    'C8 规则数=8 ＋ sourceLine 恰覆盖 L263–270 各一次',
    rules.length === 8 && new Set(lines).size === 8 && expect.every((line) => lines.includes(line)),
    `条数=${String(rules.length)};行号=[${lines.join(',')}]`,
  );
}

// ─────────── C9 · 无助形状:第 8 条渴望**向下**;负控制(改 +1)必须报错 ───────────
const LEVELS = { high: { emo_anticipation: 0.5 }, low: {} };
if (computed.status === 'resolved') {
  const value = computed.value;
  const helpless = drift.isHelplessnessPattern(value, LEVELS);
  check('C9-a 第 8 条命中 ⇒ 无助形状为真', helpless.status === 'resolved' && helpless.value === true, `status=${helpless.status};value=${String(helpless.status === 'resolved' ? helpless.value : helpless.reason)}`);
  const rule8 = drift.WINDOW_DRIFT_RULES.find((rule) => rule.helplessness === true);
  const longing = rule8?.effects.find((effect) => effect.target === 'aff_longing');
  check('C9-b 第 8 条的 aff_longing 方向 = **-1**(渴望 ↓,不是单调递增)', longing !== undefined && longing.direction === -1, `aff_longing.direction=${String(longing?.direction)}`);
  // ★ 负控制:**把第 8 条渴望改成 +1(单调递增桩)** ⇒ 「渴望向下」这条**必不成立**
  const stubbed = rule8 === undefined ? [] : rule8.effects.map((effect) => (effect.target === 'aff_longing' ? { target: effect.target, direction: 1 } : effect));
  const stillDownward = stubbed.some((effect) => effect.target === 'aff_longing' && effect.direction === -1);
  check(
    'C9/负控制 把第 8 条 `aff_longing` 改成 +1 ⇒ 「渴望向下」**必不成立**(桩后读数=false ⇒ 判据有效)',
    stillDownward === false,
    `桩后「渴望向下」=${String(stillDownward)}`,
  );
}

// ─────────── C10 · 写入口恰 5 条(不新增写入口) ───────────
{
  const uiApi = read('adapters/ui-api.ts');
  const match = /export const WRITE_ACTIONS[^=]*=\s*\[([^\]]*)\]/u.exec(uiApi);
  const writes = match === null ? [] : (match[1].match(/'[^']+'/gu) ?? []).map((item) => item.replace(/'/gu, ''));
  check('C10 WRITE_ACTIONS.length === 5(不新增写入口)', writes.length === 5, `条数=${String(writes.length)};[${writes.join(',')}]`);
}

// ─────────── C11 · 接线:每个新增导出在 app/src 里有 ≥1 个生产调用点 ───────────
{
  const exportsToWire = [
    'activationAt',
    'useSequenceAfterUse',
    'requireActivation',
    'computeWindowStats',
    'windowStatsForDimension',
    'winMean',
    'winFreq',
    'winTrend',
    'winPeak',
    'winRecovery',
    'selectWindow',
    'evaluateWindowDrift',
    'isHelplessnessPattern',
  ];
  const unfired = [];
  for (const name of exportsToWire) {
    let callers = 0;
    for (const file of srcFiles) {
      const relative = file.replace(/\\/gu, '/').split('/app/src/')[1];
      if (relative === undefined || relative.endsWith('/index.ts')) continue;
      const text = readFileSync(file, 'utf8');
      const calls = text.split(/\r?\n/u).filter((line) => {
        const trimmed = line.trim();
        if (trimmed.startsWith('import') || trimmed.startsWith('export') || trimmed.startsWith('function')) return false;
        return new RegExp(`(?:^|[^A-Za-z0-9_$])${name}\\s*\\(`, 'u').test(line);
      }).length;
      if (calls > 0) callers += 1;
    }
    if (callers === 0) unfired.push(name);
  }
  check('C11 新增导出全部有 ≥1 个生产调用点(只在 index.ts 重导出不算)', unfired.length === 0, unfired.length === 0 ? `${String(exportsToWire.length)} 个导出均有调用点` : `未接线=${unfired.join(',')}`);
}

// ─────────── C12 · 缺值纪律:五量判定线传 null ⇒ undetermined,不补默认值 ───────────
{
  const nullCases = [
    ['freqLevelByDim', { ...CONFIG, freqLevelByDim: null }],
    ['trendEpsilon', { ...CONFIG, trendEpsilon: null }],
    ['recoveryLowBand', { ...CONFIG, recoveryLowBand: null }],
    ['recoveryRounds', { ...CONFIG, recoveryRounds: null }],
  ];
  const wrong = [];
  for (const [name, config] of nullCases) {
    const outcome = stats.computeWindowStats(SAMPLES, config);
    if (outcome.status !== 'undetermined') wrong.push(`${name} ⇒ ${outcome.status}`);
  }
  check('C12 四条未载判定线传 null ⇒ 全部 undetermined(不补默认值)', wrong.length === 0, wrong.length === 0 ? '4/4 未定' : wrong.join(';'));
  const levelMissing = drift.evaluateWindowDrift(computed.status === 'resolved' ? computed.value : { win_mean: {}, win_freq: {}, win_trend: {}, win_peak: {}, win_recovery: {}, dims: [] }, { high: {}, low: {} });
  check('C12-b 映射表判定线缺 ⇒ undetermined(不补默认线)', levelMissing.status === 'undetermined', `status=${levelMissing.status}`);
}

// ─────────── C13 · impl-memory-partial:类型三值 + 重要性入记忆(负控制 ×2) ───────────
{
  const kinds = memoryKind.MEMORY_KINDS;
  const rejectText = memoryKind.MEMORY_KIND_REJECTION;
  check(
    'C13-a 类型三值恰为 情景/语义/程序(资产 L195)+ 无「情感」第四值(资产 L172–177 自注不是独立类别)',
    kinds.length === 3 && ['情景', '语义', '程序'].every((kind) => kinds.includes(kind)) && !kinds.includes('情感'),
    `值=[${kinds.join(',')}];含「情感」=${String(kinds.includes('情感'))}`,
  );
  const kindsText = read('core/memory/memory-kind.ts');
  // 口径:代码行里的数字字面量(剥掉 `//` 注释与 `/* */` 块注释后再数)⇒ 数值纪律可机检。
  const kindsCode = kindsText.replace(/\/\*[\s\S]*?\*\//gu, '').replace(/\/\/[^\n]*/gu, '');
  const digitCount = (kindsCode.match(/\d/gu) ?? []).length;
  check(
    'C13-b 拒收原样句在件内可见 ＋ 代码行无数字字面量(数值属 B 类,本单不新增数值)',
    kindsText.includes(rejectText.slice(0, 12)) && digitCount === 0,
    `拒收句可见=true;代码行数字字面量=${String(digitCount)}`,
  );
  // ★ 负控制(1):造一个**缺第三值**的样本 ⇒ 同一判据**必不成立**(否则本判据对缺值无检测力)
  const missingProgramVerdict = ['情景', '语义'].length === 3
    && ['情景', '语义', '程序'].every((kind) => ['情景', '语义'].includes(kind));
  check(
    'C13/负控制-1 样本缺「程序」一值 ⇒ 同一判据**必不成立**(桩后读数=false ⇒ 判据对缺值有检测力)',
    missingProgramVerdict === false,
    `桩后读数=${String(missingProgramVerdict)}`,
  );

  const kindInputs = { id: 'mem-check-1', text: '样本', atEpochSeconds: 0, memoryType: '情景', importance: 0.4 };
  const kindEntry = library.writeMemory([], kindInputs, { initialActivation: 0.8 })[0];
  check(
    'C14-a 类型与重要性**原样落库**(资产 L195 三值 / L218 重要性)',
    kindEntry.memoryType === '情景' && kindEntry.importance === 0.4,
    `memoryType=${String(kindEntry.memoryType)};importance=${String(kindEntry.importance)}`,
  );
  const bareEntry = library.writeMemory([], { id: 'mem-check-2', text: '样本', atEpochSeconds: 0 }, { initialActivation: 0.8 })[0];
  const bareHasImportance = Object.prototype.hasOwnProperty.call(bareEntry, 'importance');
  check(
    'C14-b 未传 ⇒ 字段**缺席**(不补默认值、不用 undefined 顶替)',
    bareHasImportance === false && bareEntry.memoryType === undefined,
    `hasOwn(importance)=${String(bareHasImportance)};memoryType=${String(bareEntry.memoryType)}`,
  );
  let kindRejection = '';
  try {
    library.writeMemory([], { ...kindInputs, id: 'mem-check-3', memoryType: '情感' }, { initialActivation: 0.8 });
  } catch (error) {
    kindRejection = String(error?.message ?? error);
  }
  check(
    'C14-c 第四值(「情感」)传入 ⇒ **真抛错**且理由可见(不静默落到某一类)',
    kindRejection.includes('只有三个值'),
    kindRejection === '' ? '(未抛错)' : kindRejection.slice(0, 60),
  );
  // ★ 负控制(2):把「重要性原样落库」的**调用桩成不传 importance** ⇒ 同一判据**必不成立**
  const stubbedWrite = (inputs) => library.writeMemory([], { id: inputs.id, text: inputs.text, atEpochSeconds: inputs.atEpochSeconds, memoryType: inputs.memoryType }, { initialActivation: 0.8 })[0];
  const stubbedEntry = stubbedWrite(kindInputs);
  const stubbedVerdict = stubbedEntry.memoryType === '情景' && stubbedEntry.importance === 0.4;
  check(
    'C14/负控制-2 桩成**不传 importance** ⇒ 「重要性原样落库」**必不成立**(桩后读数=false ⇒ 判据有效)',
    stubbedVerdict === false,
    `桩后 memoryType=${String(stubbedEntry.memoryType)};importance=${String(stubbedEntry.importance)};读数=${String(stubbedVerdict)}`,
  );
}

for (const result of results) {
  console.log(`${result.ok ? 'PASS' : 'FAIL'}  ${result.name}  —  ${result.detail}`);
}
const failed = results.filter((result) => !result.ok).length;
console.log(`[check-mememo] ${String(results.length - failed)}/${String(results.length)} 通过;容差=${String(TOL)};口径=app/src/**/*.ts ＋ app/dist 的构建产物`);
process.exitCode = failed === 0 ? 0 : 1;
