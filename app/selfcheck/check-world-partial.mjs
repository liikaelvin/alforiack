#!/usr/bin/env node
/**
 * app/selfcheck/check-world-partial.mjs —— C 类「世界部分实现」三条的**只读机检**
 *
 * ## 判据（动手前冻结；本件**不取被测文件自己的字面量**当基准）
 * - **P1** 子流派生 `createPrngForStep(seed, step, domain)`：同一 `(seed,k,域)` 与**调用次序无关**（`世界系统.md` L410／L415／L420）
 * - **P2** `initialWeather(seed, weights)` ＝ 第 0 段 `"wx"` 子流在权重下抽（`世界预设库.md` L132／L134），
 *   并由本件**独立复算**同一式子（FNV-1a＋xorshift 就地实现，不调被测模块）比对
 * - **P3** `daypartOf`：八段**名字／序**与资产表逐字一致，且 16 个边界探针（含左右端点）逐个相符（`世界系统.md` L522–L533）
 *
 * ## 口径
 * - **只读**：不写盘（`check-all` 总闸只跑零写脚本）；被测对象＝`app/dist/` 构建产物。
 * - `--root <app 目录>`（负控制用沙盒副本）／`--assets <目录>`（含 `世界系统.md`／`世界预设库.md`；默认＝`<root>/..`）。
 * - 读数走 stdout（`PASS/FAIL <判据号> — <细节>`）；退出码 0 全过 · 1 有不过 · 2 前置不满足。
 * - 负控制必须在沙盒副本上**真报错**：见 `app/reports/impl-world-partial.md` §3。
 */

import { readFileSync } from 'node:fs';
import { isAbsolute, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const appDir = fileURLToPath(new URL('../', import.meta.url));
const argOf = (flag) => {
  const i = process.argv.indexOf(flag);
  return i === -1 ? null : process.argv[i + 1];
};
const resolve = (value, fallback) => (value === null ? fallback : isAbsolute(value) ? value : join(process.cwd(), value));
const APP = resolve(argOf('--root'), appDir);
const ASSETS = resolve(argOf('--assets'), join(APP, '..'));
const DIST = join(APP, 'dist', 'core', 'world');
const load = (file) => import(pathToFileURL(join(DIST, file)).href);
const lines = (file) => readFileSync(join(ASSETS, file), 'utf8').split(/\r?\n/u);

let failed = 0;
const check = (ok, id, detail) => {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${id} — ${detail}`);
  if (!ok) failed += 1;
};

// ───────── 冻结基准（动手前抄资产，不取自被测模块） ─────────
const SEED = 'check-world-partial';
const CANON_DAYPARTS = ['凌晨', '清晨', '上午', '中午', '下午', '傍晚', '夜晚', '深夜'];
const CANON_RANGES = ['00:00–05:00', '05:00–08:00', '08:00–11:00', '11:00–14:00', '14:00–17:00', '17:00–19:00', '19:00–22:00', '22:00–00:00'];
const CANON_START_HOURS = [0, 5, 8, 11, 14, 17, 19, 22];
const PROBES = [
  [0, 0, '凌晨'], [4, 59, '凌晨'], [5, 0, '清晨'], [7, 59, '清晨'], [8, 0, '上午'], [10, 59, '上午'],
  [11, 0, '中午'], [13, 59, '中午'], [14, 0, '下午'], [16, 59, '下午'], [17, 0, '傍晚'], [18, 59, '傍晚'],
  [19, 0, '夜晚'], [21, 59, '夜晚'], [22, 0, '深夜'], [23, 59, '深夜'],
];

// ───────── 独立复算（就地实现 FNV-1a ＋ xorshift32，**不 import 被测模块**） ─────────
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
const xorshift = (state) => {
  let s = state === 0 ? 0x9e3779b9 : state;
  s ^= (s << 13) >>> 0; s >>>= 0; s ^= s >>> 17; s ^= (s << 5) >>> 0; s >>>= 0;
  return s;
};
const unit = (seed, step, domain) => xorshift(fnv1a(`${seed}\u0000${String(step)}\u0000${domain}`)) / 0x100000000;

try {
  // ───────── P1 子流派生：同 (种子, k, 域) ⇒ 同结果，与调用次序无关 ─────────
  const prng = await load('prng.js');
  const first = prng.createPrngForStep(SEED, 7, 'wx').nextFloat();
  for (let k = 0; k < 7; k += 1) prng.createPrngForStep(SEED, k, 'wx').nextFloat(); // 先按次序消费 0..6 段
  const after = prng.createPrngForStep(SEED, 7, 'wx').nextFloat();
  check(typeof prng.createPrngForStep === 'function' && after === first, 'P1a', `同 k 同结果、与调用次序无关（前序 0..6 段调用后仍 ${String(after)}；首次 ${String(first)}）`);
  const probes = [[7, 'wx'], [8, 'wx'], [7, 'evt']];
  const mismatched = probes
    .map(([k, d]) => [k, d, prng.createPrngForStep(SEED, k, d).nextFloat(), unit(SEED, k, d)])
    .filter(([, , got, want]) => got !== want);
  check(mismatched.length === 0, 'P1b', mismatched.length === 0
    ? `三段探针逐段与本件独立复算一致（${probes.map(([k, d]) => `${String(k)}/${d}`).join('、')}）`
    : `与独立复算不符：${mismatched.map(([k, d, got, want]) => `${String(k)}/${d} ${String(got)}≠${String(want)}`).join('；')}`);
  const others = probes.filter(([k, d]) => !(k === 7 && d === 'wx')).map(([k, d]) => prng.createPrngForStep(SEED, k, d).nextFloat());
  check(others.every((value) => value !== first), 'P1c', `换 k／换域 ⇒ 模块输出确实不同流（${others.join(', ')} 均 ≠ ${String(first)}）`);
  let threw = '';
  try { prng.createPrngForStep(SEED, -1, 'wx'); } catch (error) { threw = String(error?.message ?? error); }
  check(threw.includes('段序号'), 'P1d', `非法段序号抛错（${threw.slice(0, 48)}）`);

  // ───────── P2 w₀＝第 0 段 "wx" 子流在 climate 权重下抽 ─────────
  const weather = await load('weather.js');
  const weights = weather.weatherStaticWeights();
  const w0 = weather.initialWeather(SEED, weights);
  check(typeof weather.initialWeather === 'function' && w0 === weather.initialWeather(SEED, weights), 'P2a', `w₀ 确定（${String(w0)}）`);
  check(w0 === weather.selectWeather(unit(SEED, 0, 'wx'), weights), 'P2b', `w₀ ＝ 第 0 段 "wx" 子流在权重下抽（本件独立复算 → ${String(weather.selectWeather(unit(SEED, 0, 'wx'), weights))}）`);
  check(weather.WEATHER_NAMES.includes(w0), 'P2c', `w₀ 落在七名集合内（${String(w0)}）`);
  let guard = '';
  try { weather.initialWeather(SEED, weights.slice(0, 3)); } catch (error) { guard = String(error?.message ?? error); }
  check(guard.includes('不许增删'), 'P2d', `w₀ 先跑类别守卫：三行的表被拒（${guard.slice(0, 48)}）`);
  check(lines('世界预设库.md').some((l) => l.includes('`PRNG(种子, 0, "wx")` 在 `climate` 权重下抽')), 'P2e', '资产原样句在场（世界预设库.md L134）');

  // ───────── P3 昼夜八段：名字／序逐字对账 ＋ 16 个边界探针 ─────────
  const daypart = await load('daypart.js');
  const rows = [];
  const start = lines('世界系统.md').findIndex((l) => l.startsWith('## 6.2 昼夜八段'));
  for (const l of lines('世界系统.md').slice(start, start + 14)) {
    const hit = /^\|\s*(\S+)\s*\|\s*(\d{2}:\d{2}–\d{2}:\d{2})\s*\|$/u.exec(l);
    if (hit !== null) rows.push([hit[1], hit[2]]);
  }
  check(rows.length === 8 && rows.map((r) => r[0]).join('|') === CANON_DAYPARTS.join('|') && rows.map((r) => r[1]).join('|') === CANON_RANGES.join('|'), 'P3a', `资产八行逐字对账（定位行=${String(start + 1)}；读到 ${String(rows.length)} 行）`);
  check(daypart.DAYPART_NAMES.join('|') === CANON_DAYPARTS.join('|') && daypart.DAYPART_START_HOURS.join('|') === CANON_START_HOURS.join('|'), 'P3b', `八段名与序＝资产（${daypart.DAYPART_NAMES.join('|')}）；起始小时＝${daypart.DAYPART_START_HOURS.join(',')}`);
  const BASE = Date.UTC(2026, 0, 1, 0, 0, 0) / 1000; // 该日 UTC 00:00；本地(UTC+8)00:00 ＝ BASE − 8h
  const at = (h, m) => BASE - 8 * 3600 + h * 3600 + m * 60;
  const bad = PROBES.filter(([h, m, want]) => daypart.daypartOf(at(h, m)) !== want).map(([h, m, want]) => `${String(h)}:${String(m)}→${String(daypart.daypartOf(at(h, m)))}≠${want}`);
  check(bad.length === 0, 'P3c', bad.length === 0 ? `16 个边界探针全中（凌晨 00:00–04:59 … 深夜 22:00–23:59）` : `探针不符：${bad.join('；')}`);
  check(daypart.daypartOf(at(8, 0)) === '上午' && daypart.daypartOf(at(8, 0), 0) === '凌晨', 'P3d', `偏移是入参：本地 08:00(UTC+8)→${daypart.daypartOf(at(8, 0))}；同刻 UTC+0→${daypart.daypartOf(at(8, 0), 0)}`);
  let offsetErr = '';
  try { daypart.daypartOf(at(5, 0), 0.5); } catch (error) { offsetErr = String(error?.message ?? error); }
  check(offsetErr.includes('整数小时'), 'P3e', `非整数时区偏移被拒（${offsetErr.slice(0, 40)}）`);
} catch (error) {
  console.error(`前置不满足（读不到被测产物／资产）：${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 2;
}

if (typeof process.exitCode !== 'number' || process.exitCode === 0) {
  console.log(`[check-world-partial] failed=${String(failed)}`);
  process.exitCode = failed === 0 ? 0 : 1;
}
