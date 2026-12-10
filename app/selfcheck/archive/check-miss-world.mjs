#!/usr/bin/env node
/**
 * app/selfcheck/check-miss-world.mjs —— 世界模块「未见 211」三条结构落地的**只读机检**
 *
 * 被测对象＝`app/dist/`（构建产物，不读 `src`）。
 * 判据（动手前冻结；基准抄资产正文与既有常数，**不取被测文件自己的字面量**）：
 * - W1 段时长式 `1 + floor(PRNG(种子,k,"dur") * 6)` ∈ 1–6（`世界系统.md` L411／L419）
 * - W2 转移式**形参含 `段天气(k-1)`**；转移矩阵 `#62` 未取值 ⇒ **必须真抛**（`世界系统.md` L412／L421）
 * - W3 天气 7 × 昼夜 8 ＝ 56 组合（`世界系统.md` L500／L480–500）
 *
 * ## 负控制（**必须在沙盒副本上真报错**）
 * 改坏器＝`_tmp/miss-world/mutate-world-dist.mjs`（`--target w1|w2|w3 --dest <沙盒副本>`），
 * 驱动器＝`_tmp/miss-world/neg-control.mjs`；**本件零写操作、零 spawn**（否则总闸会跳过它）。
 * 本件只接 `--root <副本>`／`--assets <资产目录>`；见本单报告 `app/reports/impl-miss-world.md` §3。
 *
 * 读数走 stdout（`PASS/FAIL <判据号> — <细节>`）；退出码 0 全过 · 1 有不过 · 2 前置不满足（读不到构建产物／资产）。
 */

import { readFileSync } from 'node:fs';
import { isAbsolute, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const appDir = fileURLToPath(new URL('../../', import.meta.url));
const argOf = (flag) => {
  const i = process.argv.indexOf(flag);
  return i === -1 ? null : process.argv[i + 1];
};
const resolve = (value, fallback) => (value === null ? fallback : isAbsolute(value) ? value : join(process.cwd(), value));

const APP = resolve(argOf('--root'), appDir);
const ASSETS = resolve(argOf('--assets'), join(APP, '..'));
const WORLD_DIST = join(APP, 'dist', 'core', 'world');
const load = (dir, file) => import(pathToFileURL(join(dir, file)).href);
const lines = (file) => readFileSync(join(ASSETS, file), 'utf8').split(/\r?\n/u);

let failed = 0;
const check = (ok, id, detail) => {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${id} — ${detail}`);
  if (!ok) failed += 1;
};

// ───────── 冻结基准（逐字抄 `世界系统.md`；不取自被测模块） ─────────
const SEED = 'check-miss-world';
const CANON_STEPS = [0, 1, 2, 7, 12, 12345];
const CANON_COMBO_COUNT = 56; // L500「7 × 8 = 56 种」

// 独立复算（就地 FNV-1a ＋ xorshift32，不 import 被测模块）
const fnv1a = (text) => {
  let hash = 0x811c9dc5;
  for (const ch of text) {
    const code = ch.codePointAt(0) ?? 0;
    hash ^= code & 0xff;
    hash = Math.imul(hash, 0x01000193) >>> 0;
    if (code > 0xff) {
      hash ^= (code >>> 8) & 0xff;
      hash = Math.imul(hash, 0x01000193) >>> 0;
    }
  }
  return hash >>> 0;
};
const unit = (seed, step, domain) => {
  let s = fnv1a(`${seed}\u0000${String(step)}\u0000${domain}`);
  if (s === 0) s = 0x9e3779b9;
  s ^= (s << 13) >>> 0; s >>>= 0; s ^= s >>> 17; s ^= (s << 5) >>> 0; s >>>= 0;
  return s / 0x100000000;
};
const expectedHours = (step) => 1 + Math.floor(unit(SEED, step, 'dur') * 6);

try {
  const segment = await load(WORLD_DIST, 'segment.js');
  const weather = await load(WORLD_DIST, 'weather.js');
  const worldIndex = await load(WORLD_DIST, 'index.js');
  const daypart = await load(WORLD_DIST, 'daypart.js');

  // ───────── W1 段时长式（`世界系统.md` L411） ─────────
  check(typeof segment.segmentDurationHours === 'function', 'W1a', '导出了段时长函数（工欲善其事）');
  const got = CANON_STEPS.map((k) => segment.segmentDurationHours(SEED, k));
  const want = CANON_STEPS.map((k) => expectedHours(k));
  const inRange = got.every((h) => Number.isInteger(h) && h >= 1 && h <= 6);
  check(inRange, 'W1b', `1–6 小时（L411 注释／L419 表行）：${got.join(',')}`);
  check(got.join(',') === want.join(','), 'W1c', got.join(',') === want.join(',')
    ? `6 段探针逐段与本件独立复算一致（${CANON_STEPS.join(',')}）`
    : `与独立复算不符：${got.join(',')} ≠ ${want.join(',')}`);
  const sameK = segment.segmentDurationHours(SEED, 7) === segment.segmentDurationHours(SEED, 7);
  check(sameK, 'W1d', `同一个 k 恒得同一结果（L415：「关键性质:同一个 k,永远得到同一个结果。」）`);
  const formOk = lines('世界系统.md').some((l) => l.includes('段时长(k) = 1 + floor( PRNG(全局种子, k, "dur") * 6 )'));
  check(formOk, 'W1e', '资产原样句在场（世界系统.md L411）');

  // ───────── W2 转移式（`世界系统.md` L412／L421） ─────────
  check(segment.segmentWeather.length === 4, 'W2a', `段天气的形参个数＝4（含 段天气(k-1)）：length=${String(segment.segmentWeather.length)}`);
  const nullArg = ['seed', 3, '晴', null];
  let nullThrew = '';
  try { segment.segmentWeather(...nullArg); } catch (error) { nullThrew = String(error?.message ?? error); }
  check(nullThrew.includes('未接入') && nullThrew.includes('未取值'), 'W2b', `转移矩阵未取值 ⇒ **真抛**（${nullThrew.slice(0, 56)}）`);
  let badPrev = '';
  try { segment.segmentWeather(SEED, 3, '台风', null); } catch (error) { badPrev = String(error?.message ?? error); }
  check(badPrev.includes('七名'), 'W2c', `段天气(k-1) 不属七名 ⇒ 真抛（${badPrev.slice(0, 40)}）`);
  const alt = segment.segmentWeather(SEED, 3, '晴', { from: '晴', weights: weather.weatherStaticWeights() });
  const alt2 = segment.segmentWeather(SEED, 3, '晴', { from: '晴', weights: weather.weatherStaticWeights() });
  check(alt === alt2 && weather.WEATHER_NAMES.includes(alt), 'W2d', `接入一行权重后＝同一 k 同一结果且落七名内（${alt}）`);
  const mixed = weather.weatherStaticWeights().slice(0, 3);
  let mixedThrew = '';
  try { segment.segmentWeather(SEED, 3, '晴', { from: '晴', weights: mixed }); } catch (error) { mixedThrew = String(error?.message ?? error); }
  check(mixedThrew.includes('不许增删'), 'W2e', `三行的转移表被类别守卫拒（${mixedThrew.slice(0, 40)}）`);
  const markovOk = lines('世界系统.md').some((l) => l.includes('段天气(k) = 加权抽取( PRNG(全局种子, k, "wx"), 段天气(k-1) )'));
  check(markovOk, 'W2f', '资产原样句在场（世界系统.md L412）');

  // ───────── W3 天气 7 × 昼夜 8 ＝ 56（`世界系统.md` L500） ─────────
  const combos = worldIndex.worldAtmosphereCombos();
  check(worldIndex.ATMOSPHERE_COMBO_COUNT === CANON_COMBO_COUNT, 'W3a', `组合数＝56（${String(worldIndex.ATMOSPHERE_COMBO_COUNT)}）`);
  check(combos.length === CANON_COMBO_COUNT, 'W3b', `枚举出来的键数＝56（${String(combos.length)}）`);
  const wantCombos = [];
  for (const w of weather.WEATHER_NAMES) for (const d of daypart.DAYPART_NAMES) wantCombos.push(`${w}×${d}`);
  check(new Set(combos).size === CANON_COMBO_COUNT && combos.join('|') === wantCombos.join('|'), 'W3c',
    `56 键去重后仍 56 且与「七名 × 八段」逐一相符（首键=${combos[0]}；末键=${combos[CANON_COMBO_COUNT - 1]}）`);
  const halvesOk = weather.WEATHER_NAMES.length === 7 && daypart.DAYPART_NAMES.length === 8;
  check(halvesOk, 'W3d', `两半都在册：七名=${weather.WEATHER_NAMES.join('')}；八段=${daypart.DAYPART_NAMES.join('')}`);
  const comboAsset = lines('世界系统.md').some((l) => l.includes('**组合数是 7 × 8 = 56 种。**'));
  check(comboAsset, 'W3e', '资产原样句在场（世界系统.md L500）');
} catch (error) {
  console.error(`前置不满足（读不到被测产物／资产）：${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 2;
}

if (typeof process.exitCode !== 'number' || process.exitCode === 0) {
  console.log(`[check-miss-world] failed=${String(failed)}`);
  process.exitCode = failed === 0 ? 0 : 1;
}
