#!/usr/bin/env node
/**
 * app/selfcheck/check-mem-emo-partial2.mjs —— 记忆/情绪侧「部分实现」第二批修正的机检
 * （`c-batch5`；单进程、零 spawn、只读 ⇒ 可被 `check-all.mjs` 收录）
 *
 * ## 判据（逐条对齐 `app/reports/impl-mem-emo-partial2.md`）
 * - **F1**（条目 1）扩散激活：关联标签匹配 ⇒ 逐条加扩散量；缺扩散量／缺关联强度函数 ⇒ `undetermined`（不补 0）。
 * - **F2**（条目 2）检索概率 sigmoid：`P(A) = 1/(1+e^((τ−A)/s))`；缺 `s` ⇒ `undetermined`（不补默认值）。
 * - **F3**（条目 3）衰减速率反推：`r = 1 − 自回归系数`、`τ = −Δt/ln(系数)`；样本 < 3 ⇒ `undetermined`。
 *
 * ## 负控制（≥2；必须真读数 `false`）
 * 每条判据先对**真模块**求值（期望 `true`），再对一个**错形状桩**用**同一判据**求值（期望 `false`）；
 * 桩不报 `false` ⇒ 该行判 FAIL。算式一律写在**本文件**里，不调被测函数。
 *
 * 用法：`node app/selfcheck/check-mem-emo-partial2.mjs`
 * 退出码：0 全过 · 1 有断言不通过 · 2 前置不满足（未构建 dist）。
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const SRC = fileURLToPath(new URL('../src/', import.meta.url));
const DIST = new URL('../dist/', import.meta.url);

let memory;
let decay;
try {
  memory = await import(new URL('core/memory/library.js', DIST).href);
  decay = await import(new URL('core/numeric/decay.js', DIST).href);
} catch (error) {
  console.error(`[check-mem-emo-partial2] 前置不满足：无法加载 dist（${String(error?.message ?? error)}）；先跑 tsc -p app/tsconfig.build.json`);
  process.exit(2);
}

const TOL = 1e-12;
const HOUR = 3600;
const results = [];
const check = (name, ok, detail) => results.push({ name, ok: Boolean(ok), detail });
const isResolved = (value) => value !== null && typeof value === 'object' && value.status === 'resolved';
const isUndetermined = (value) => value !== null && typeof value === 'object' && value.status === 'undetermined';
const throws = (fn) => {
  try {
    fn();
    return false;
  } catch {
    return true;
  }
};

// ─────────── 夹具（数值只在本文件，属测试输入） ───────────

const NOW = 1_700_000_000;
const config = { initialActivation: 1, retrievalThreshold: 0.5, activationDecayExponent: 1, usageBoost: 1 };

const makeLibrary = () => [
  { id: 'm-1', text: 'A', createdAtEpochSeconds: NOW, lastUsedAtEpochSeconds: NOW, useCount: 0, useEpochSeconds: [NOW - 2 * HOUR], activation: 1, associationTags: ['雨', '伞'] },
  { id: 'm-2', text: 'B', createdAtEpochSeconds: NOW, lastUsedAtEpochSeconds: NOW, useCount: 0, useEpochSeconds: [NOW - 3 * HOUR], activation: 1, associationTags: ['海'] },
  { id: 'm-3', text: 'C', createdAtEpochSeconds: NOW, lastUsedAtEpochSeconds: NOW, useCount: 0, useEpochSeconds: [NOW - 5 * HOUR], activation: 1 },
];

/** 关联强度：匹配标签数 / 输入关键词数（**桩口径**，非产品口径，只在本文件内用）。 */
const strength = (tags, keywords) => keywords.filter((word) => tags.includes(word)).length / keywords.length;

const spreading = (lib, kw, cfg) => memory.spreadActivation(lib, NOW, kw, { ...config, ...cfg });
const spreadAmountOf = (outcome, id) => outcome.spread.find((row) => row.id === id)?.amount;

// ─────────── F1 · 扩散激活（条目 1） ───────────

/** 期望：逐条 `扩散量 × 关联强度`（算式在本文件，不调被测函数）。 */
const F1a = (mod) => {
  const got = mod?.spreadActivation?.(makeLibrary(), NOW, ['雨'], { ...config, spreadingAmount: 2, associationStrength: strength });
  if (!isResolved(got)) return false;
  const value = got.value;
  return (
    value.spread.length === 2 &&
    Math.abs(spreadAmountOf(value, 'm-1') - 2 * 1) < TOL &&
    Math.abs(spreadAmountOf(value, 'm-2') - 2 * 0) < TOL &&
    value.withoutAssociationTags.length === 1 &&
    value.withoutAssociationTags[0] === 'm-3' &&
    value.undeterminedIds.length === 0
  );
};

/** 缺扩散量 或 缺关联强度函数 ⇒ `undetermined`（不补 0）。 */
const F1b = (mod) => {
  const noAmount = spreading(makeLibrary(), ['雨'], { associationStrength: strength });
  const noMatcher = spreading(makeLibrary(), ['雨'], { spreadingAmount: 2 });
  return isUndetermined(noAmount) && isUndetermined(noMatcher);
};

/** 激活值未定（缺 `d`）⇒ 该条进 `undeterminedIds`（不静默按 0 强度）。 */
const F1c = (mod) => {
  const got = mod?.spreadActivation?.(makeLibrary(), NOW, ['雨'], { spreadingAmount: 2, associationStrength: strength, retrievalThreshold: 0.5 });
  if (!isResolved(got)) return false;
  return got.value.undeterminedIds.length === 3 && got.value.spread.length === 0;
};

/** 具名条目**真的**进了结果（不是只有计数对）。 */
const F1d = (mod) => {
  const got = spreading(makeLibrary(), ['海', '雨'], { spreadingAmount: 4, associationStrength: strength });
  const ids = isResolved(got) ? got.value.spread.map((row) => row.id).sort() : [];
  const amounts = isResolved(got) ? got.value.spread.map((row) => row.amount) : [];
  return ids.join(',') === 'm-1,m-2' && amounts.every((amount) => Math.abs(amount - 2) < TOL);
};

/** 负控制：桩「扩散量恒为 0」（＝补 0 的退化形状）在同一判据下必须报 false。 */
const stubNoSpread = {
  spreadActivation: (lib) => ({
    status: 'resolved',
    value: { atEpochSeconds: NOW, spread: lib.filter((e) => e.associationTags).map((e) => ({ id: e.id, amount: 0 })), withoutAssociationTags: [], undeterminedIds: [] },
  }),
};

// ─────────── F2 · 检索概率 sigmoid（条目 2） ───────────

/** 期望值＝`1/(1+e^((τ−A)/s))`（算式在本文件）。 */
const F2a = (mod) => {
  const got = mod?.retrievalProbability?.(2, { retrievalThreshold: 1, retrievalNoiseS: 0.5 });
  const expected = 1 / (1 + Math.exp((1 - 2) / 0.5));
  return isResolved(got) && Math.abs(got.value - expected) < TOL;
};

/** 三个点：A＝τ ⇒ 0.5；A≫τ ⇒ 饱和到 1；A≪τ ⇒ 塌到 0（`e^(-198)` 在双精度下**下溢为 0**，
 *  故这里断言「p 落在 1（饱和）」而不是「p 严格小于 1」；精确值由 F2a 与 F2b 的中段点负责）。 */
const F2b = (mod) => {
  const atTau = mod?.retrievalProbability?.(1, { retrievalThreshold: 1, retrievalNoiseS: 0.5 });
  const high = mod?.retrievalProbability?.(100, { retrievalThreshold: 1, retrievalNoiseS: 0.5 });
  const low = mod?.retrievalProbability?.(-100, { retrievalThreshold: 1, retrievalNoiseS: 0.5 });
  const mid = mod?.retrievalProbability?.(2, { retrievalThreshold: 1, retrievalNoiseS: 0.5 });
  const expectedMid = 1 / (1 + Math.exp((1 - 2) / 0.5));
  return (
    isResolved(atTau) && Math.abs(atTau.value - 0.5) < TOL &&
    isResolved(high) && high.value === 1 &&
    isResolved(low) && low.value < 1e-80 && low.value > 0 &&
    isResolved(mid) && Math.abs(mid.value - expectedMid) < TOL
  );
};

/** 缺 `s` 或缺 `τ` ⇒ `undetermined`（不补默认值）；`s ≤ 0` ⇒ 抛错。 */
const F2c = (mod) => {
  const noNoise = mod?.retrievalProbability?.(2, { retrievalThreshold: 1 });
  const noTau = mod?.retrievalProbability?.(2, { retrievalNoiseS: 0.5 });
  const negative = throws(() => mod?.retrievalProbability?.(2, { retrievalThreshold: 1, retrievalNoiseS: 0 }));
  const infinite = throws(() => mod?.retrievalProbability?.(Number.POSITIVE_INFINITY, { retrievalThreshold: 1, retrievalNoiseS: 0.5 }));
  return isUndetermined(noNoise) && isUndetermined(noTau) && negative && infinite;
};

/** 负控制：桩「硬阈值」（＝改前的退化成布尔门）在同一判据下必须报 false。 */
const stubHardThreshold = {
  retrievalProbability: (activation, cfg) => ({ status: 'resolved', value: activation > cfg.retrievalThreshold ? 1 : 0 }),
};

// ─────────── F3 · 衰减速率反推（条目 3） ───────────

/** 造一段**精确**的 AR(1) 序列：`x_{t+1} = φ·x_t`（无噪声 ⇒ 最小二乘应逐位还原 φ）。 */
const arSeries = (phi, count, x0) => {
  const out = [x0];
  for (let index = 1; index < count; index += 1) out.push(out[index - 1] * phi);
  return out;
};

/**
 * 期望：`φ` 按最小二乘**还原**（对照**已知真值**，容差 1e-9）；`r = 1 − φ` 逐位相等；
 * `τ = −Δt/ln(φ)` 按**函数自己还原出的 φ** 复算（容差取 1e-9 相对 —— τ 对 φ 的敏感度是
 * `dτ/dφ = −Δt/(φ·ln²φ)`，φ≈1e-16 的估读误差在 τ 上放大到 ~1e-11 **绝对**，直接拿
 * `ln(0.8)` 与 `ln(还原值)` 比会测到双精度下溢而不是公式对错）。
 */
const F3a = (_mem, mod) => {
  const phi = 0.8;
  const deltaSeconds = 3600;
  const got = mod?.deriveDecayRateFromSeries?.({ samples: arSeries(phi, 6, 1), deltaSeconds });
  if (!isResolved(got)) return false;
  const expectedTau = -deltaSeconds / Math.log(got.value.autoregression);
  return (
    Math.abs(got.value.autoregression - phi) < 1e-9 &&
    got.value.rate === 1 - got.value.autoregression &&
    Math.abs(got.value.tauSeconds - expectedTau) <= Math.abs(expectedTau) * 1e-12
  );
};

/** 另一条 `φ`：同样逐点复算（防「恰好在 0.8 上凑对」）。 */
const F3b = (_mem, mod) => {
  const phi = 0.5;
  const deltaSeconds = 600;
  const got = mod?.deriveDecayRateFromSeries?.({ samples: arSeries(phi, 5, 3), deltaSeconds });
  if (!isResolved(got)) return false;
  const expectedTau = -deltaSeconds / Math.log(got.value.autoregression);
  return (
    Math.abs(got.value.autoregression - phi) < 1e-9 &&
    got.value.rate === 1 - got.value.autoregression &&
    Math.abs(got.value.tauSeconds - expectedTau) <= Math.abs(expectedTau) * 1e-12
  );
};

/** 样本 < 3 ⇒ `undetermined`；恒定序列 ⇒ `undetermined`；发散序列 ⇒ 抛错；Δt 非正 ⇒ 抛错。 */
const F3c = (_mem, mod) => {
  const tooFew = mod?.deriveDecayRateFromSeries?.({ samples: [1, 0.8], deltaSeconds: 3600 });
  const constant = mod?.deriveDecayRateFromSeries?.({ samples: [2, 2, 2, 2], deltaSeconds: 3600 });
  const badDelta = throws(() => mod?.deriveDecayRateFromSeries?.({ samples: [1, 0.8, 0.64, 0.512], deltaSeconds: 0 }));
  const divergent = throws(() => mod?.deriveDecayRateFromSeries?.({ samples: [1, 2, 4, 8, 16], deltaSeconds: 3600 }));
  const fourSamples = mod?.deriveDecayRateFromSeries?.({ samples: [1, 0.8, 0.64, 0.512], deltaSeconds: 3600 });
  return isUndetermined(tooFew) && isUndetermined(constant) && badDelta && divergent && isResolved(fourSamples);
};

/** 负控制：桩「按已批准常数硬编码 r=0.02」——但**样本不同则 φ 不同**，故按被喂进来的
 *  序列自己算一遍「看上去像真的」的返回值：只要它不真按序列拟合（或把 τ 写成另一个式子），
 *  同一条判据就必须报 false。 */
const makeStubFixedRate = () => ({
  deriveDecayRateFromSeries: ({ samples, deltaSeconds }) => {
    const phi = samples[1] / samples[0];
    return { status: 'resolved', value: { rate: 0.02, autoregression: phi, tauSeconds: deltaSeconds } };
  },
});
const stubFixedRate = makeStubFixedRate();

// ─────────── 汇总 ───────────

const pairs = [
  ['F1a 扩散量＝扩散量×关联强度（逐条）', F1a, stubNoSpread],
  ['F1b 缺扩散量／缺关联强度函数 ⇒ undetermined', F1b, stubNoSpread],
  ['F1c 激活值未定 ⇒ 进 undeterminedIds', F1c, stubNoSpread],
  ['F1d 具名条目与金额都落位', F1d, stubNoSpread],
  ['F2a sigmoid 逐点复算', F2a, stubHardThreshold],
  ['F2b 三点单调性（τ 处 0.5）', F2b, stubHardThreshold],
  ['F2c 缺 s／缺 τ ⇒ undetermined；s≤0 ⇒ 抛错', F2c, stubHardThreshold],
  ['F3a φ=0.8 反推 r 与 τ', F3a, stubFixedRate],
  ['F3b φ=0.5 逐点复算', F3b, stubFixedRate],
  ['F3c 样本不足／恒定 ⇒ undetermined；发散／Δt≤0 ⇒ 抛错', F3c, stubFixedRate],
];

for (const [name, real] of pairs) {
  check(name, real(memory, decay), '真模块');
}
// 负控制：同一条判据喂错形状桩 ⇒ 必须 false（否则该判据无检测力）
check('F1 负控制（扩散量恒 0 桩 ⇒ 必须 false）', !F1a(stubNoSpread, decay), '桩');
check('F1c 负控制（桩无 undeterminedIds ⇒ 必须 false）', !F1c(stubNoSpread, decay), '桩');
check('F2 负控制（硬阈值桩 ⇒ 必须 false）', !F2a(stubHardThreshold, decay) && !F2b(stubHardThreshold, decay), '桩');
check('F3 负控制（τ 式写错 桩 ⇒ 必须 false）', !F3a(undefined, stubFixedRate) && !F3b(undefined, stubFixedRate), '桩');
check('F3 负控制（rate 不按 r=1−φ 桩 ⇒ 必须 false）', !F3a(undefined, { ...stubFixedRate, deriveDecayRateFromSeries: ({ samples, deltaSeconds }) => ({ status: 'resolved', value: { rate: 0.02, autoregression: samples[1] / samples[0], tauSeconds: -deltaSeconds / Math.log(samples[1] / samples[0]) } }) }), '桩');

// 源件侧：两个「未载」的判定线必须以「由调用方传入／不补默认」的形态出现
const librarySrc = readFileSync(`${SRC}core/memory/library.ts`, 'utf8');
const decaySrc = readFileSync(`${SRC}core/numeric/decay.ts`, 'utf8');
check('F4-a 关联强度形式未载 ⇒ 入参（源码含 associationStrength 分支）', librarySrc.includes('associationStrength'), '源件');
check('F4-b 噪声参数 s 未载 ⇒ 入参（源码含 mem.retrieval_noise_s）', librarySrc.includes('mem.retrieval_noise_s'), '源件');
check('F4-c 反推式在注释里标注出处（参数清单 L943/L967–970）', decaySrc.includes('L943') && decaySrc.includes('L967'), '源件');

const failed = results.filter((row) => !row.ok);
for (const row of results) {
  console.log(`${row.ok ? 'PASS' : 'FAIL'} ${row.name}${row.ok ? '' : `（${row.detail}）`}`);
}
console.log(`[check-mem-emo-partial2] ${results.length - failed.length}/${results.length} 通过`);
process.exit(failed.length === 0 ? 0 : 1);
