#!/usr/bin/env node
/**
 * app/selfcheck/check-miss-world2.mjs —— 世界模块「未见 211 · 第二组」三条结构落地的**只读机检**
 *
 * 被测对象＝`app/dist/`（构建产物，不读 `src`）。判据（动手前冻结；基准抄资产正文与既有常数）：
 * - A 一行锚点 `(k₀, h₀, w₀)` ＋ 重建（`世界系统.md` L423／L424；`世界预设库.md` L132）
 * - B 环境描述层「每种天气一条可读的环境描述」（`世界系统.md` L476／L468–L478）
 * - C `world_seq` 单调递增 ＋「序号更大者＝新的」（`世界系统.md` L243／L246／L248）
 *
 * ## 负控制（**必须在沙盒副本上真报错**）
 * 改坏器＝`_tmp/miss-world2/mutate-dist.mjs`（`--target a|b|c --dest <沙盒副本>`），
 * 驱动器＝`_tmp/miss-world2/neg-control.mjs`；**本件零写操作、零 spawn**（否则总闸会跳过它）。
 * 本件只接 `--root <副本>`／`--assets <资产目录>`。
 *
 * 读数走 stdout（`PASS/FAIL <判据号> — <细节>`）；退出码 0 全过 · 1 有不过 · 2 前置不满足。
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
const load = (file) => import(pathToFileURL(join(WORLD_DIST, file)).href);
const lines = (file) => readFileSync(join(ASSETS, file), 'utf8').split(/\r?\n/u);
const has = (file, text) => lines(file).some((l) => l.includes(text));

let failed = 0;
const check = (ok, id, detail) => {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${id} — ${detail}`);
  if (!ok) failed += 1;
};
const throws = (fn) => {
  try {
    fn();
    return '';
  } catch (error) {
    return String(error?.message ?? error);
  }
};

// ───────── 冻结基准（逐字抄资产；不取自被测模块） ─────────
const SEED = 'check-miss-world2';
const HOURS_AHEAD_3_DAYS = 72; // L426「离线三天」→ 3 × 24 小时（换算，非产品数值）
const TEST_ROW = (name) => ({ from: name, weights: ['晴', '多云', '雨', '雾', '雪', '风暴', '阴'].map((w) => ({ name: w, weight: 1 })) });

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
  const weather = await load('weather.js');
  const index = await load('index.js');
  const SEVEN = weather.WEATHER_NAMES;

  // ───────── A 一行锚点 ＋ 重建（`世界系统.md` L423／L424） ─────────
  check(typeof index.rebuildSegments === 'function' && typeof index.assertSegmentAnchor === 'function', 'A1',
    '导出了重建与锚点守卫（工欲善其事）');
  const anchor = { k0: 0, startHour: 9, w0: '晴' }; // 测试输入（L428 为例，09:00／晴）
  const badK0 = throws(() => index.rebuildSegments({ anchor: { ...anchor, k0: 1 }, seed: SEED, hoursAhead: 1, rowFor: null, maxIterations: 8 }));
  check(badK0.includes('常数 0'), 'A2', `k₀ 非 L132 的常数 0 ⇒ 真抛（${badK0.slice(0, 40)}）`);
  const rebuilt = index.rebuildSegments({ anchor, seed: SEED, hoursAhead: HOURS_AHEAD_3_DAYS, rowFor: TEST_ROW, maxIterations: 200 });
  const hoursOk = rebuilt.every((seg, i) => seg.hours === expectedHours(seg.k) && seg.k === i);
  const accOk = rebuilt.every((seg, i) => i === 0 ? seg.startHour === anchor.startHour
    : seg.startHour === rebuilt[i - 1].startHour + rebuilt[i - 1].hours);
  const coveredOk = rebuilt[rebuilt.length - 1].startHour + rebuilt[rebuilt.length - 1].hours >= anchor.startHour + HOURS_AHEAD_3_DAYS;
  check(hoursOk && accOk && coveredOk, 'A3',
    `重建 ${String(rebuilt.length)} 段覆盖 ${String(HOURS_AHEAD_3_DAYS)}h：逐段时长＝独立复算=${String(hoursOk)}／起始小时累加=${String(accOk)}／末段覆盖到=${String(rebuilt[rebuilt.length - 1].startHour + rebuilt[rebuilt.length - 1].hours)}`);
  const nullRow = throws(() => index.rebuildSegments({ anchor, seed: SEED, hoursAhead: HOURS_AHEAD_3_DAYS, rowFor: null, maxIterations: 200 }));
  check(nullRow.includes('未接入') && nullRow.includes('未取值'), 'A4', `转移矩阵未取值 ⇒ **真抛**（${nullRow.slice(0, 48)}）`);
  const noCap = throws(() => index.rebuildSegments({ anchor, seed: SEED, hoursAhead: HOURS_AHEAD_3_DAYS, rowFor: TEST_ROW, maxIterations: 3 }));
  check(noCap.includes('迭代上限'), 'A5', `超调用方给的迭代上限 ⇒ 真抛（${noCap.slice(0, 48)}）`);
  const again = index.rebuildSegments({ anchor, seed: SEED, hoursAhead: HOURS_AHEAD_3_DAYS, rowFor: TEST_ROW, maxIterations: 200 });
  const sameRun = JSON.stringify(rebuilt) === JSON.stringify(again);
  const weatherOk = rebuilt.every((seg) => SEVEN.includes(seg.weather)) && rebuilt[0].weather === anchor.w0;
  check(sameRun && weatherOk, 'A6', `同锚点两次重建逐段相同=${String(sameRun)}；w₀ 段天气＝${rebuilt[0].weather}（七名内=${String(weatherOk)}）`);
  const assetA = has('世界系统.md', '(段序号 k₀, 起始小时 h₀, 天气 w₀)') && has('世界系统.md', '只需一行锚点')
    && has('世界系统.md', '最多几十次迭代');
  check(assetA, 'A7', '资产原样句在场（世界系统.md L423＋L424）');

  // ───────── B 环境描述层（`世界系统.md` L476） ─────────
  check(typeof index.describeWeather === 'function' && typeof index.assertWeatherDescriptions === 'function', 'B1',
    '导出了描述取值与「每种天气一条」守卫');
  const texts = SEVEN.map((w) => `${w}-测试文本`); // 测试输入（描述属角色实例，L470 明写不是理论的一部分）
  const entries = SEVEN.map((w, i) => ({ weather: w, text: texts[i] }));
  const got = index.describeWeather('晴', entries);
  check(got === texts[0], 'B2', `七条齐且同序 ⇒ 取到该天气那一条（${got}）`);
  const missing = throws(() => index.assertWeatherDescriptions(entries.slice(0, 6)));
  check(missing.includes('每种天气'), 'B3', `缺一条 ⇒ 真抛（${missing.slice(0, 40)}）`);
  const blank = throws(() => index.assertWeatherDescriptions(entries.map((e, i) => (i === 0 ? { ...e, text: '   ' } : e))));
  check(blank.includes('可读'), 'B4', `空文本 ⇒ 真抛（${blank.slice(0, 40)}）`);
  const swapped = throws(() => index.assertWeatherDescriptions([...entries].reverse()));
  check(swapped.includes('逐字同序'), 'B5', `次序颠倒 ⇒ 真抛（${swapped.slice(0, 40)}）`);
  const assetB = has('世界系统.md', '**理论只要求一件事:每种天气有一条可读的环境描述。**');
  check(assetB, 'B6', '资产原样句在场（世界系统.md L476）');

  // ───────── C world_seq 单调序号（`世界系统.md` L243／L246／L248） ─────────
  check(typeof index.assertMonotonicWorldSeq === 'function' && typeof index.newerThanCursor === 'function', 'C1',
    '导出了序号守卫与「序号更大者＝新的」');
  const seqs = [1, 3, 5, 7];
  const newer = index.newerThanCursor(3, seqs).join(',');
  const all = index.newerThanCursor(null, seqs).length;
  check(newer === '5,7' && all === 4, 'C2', `游标 3 ⇒ 取到 ${newer}；游标 null（未读过）⇒ 全取 ${String(all)} 条`);
  const flat = throws(() => index.assertMonotonicWorldSeq([1, 3, 3]));
  const back = throws(() => index.assertMonotonicWorldSeq([5, 4]));
  check(flat.includes('单调递增') && back.includes('单调递增'), 'C3',
    `并列 ⇒ 真抛（${flat.slice(0, 30)}）；回退 ⇒ 真抛（${back.slice(0, 30)}）`);
  check(index.maxWorldSeq(seqs) === 7, 'C4', `最大序号＝${String(index.maxWorldSeq(seqs))}（L248「当前最大序号」）`);
  const assetC = has('世界系统.md', '世界事件带「单调递增序号」world_seq') && has('世界系统.md', '取出序号更大的事件 → 新的');
  check(assetC, 'C5', '资产原样句在场（世界系统.md L243＋L246）');
} catch (error) {
  console.error(`前置不满足（读不到被测产物／资产）：${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 2;
}

if (typeof process.exitCode !== 'number' || process.exitCode === 0) {
  console.log(`[check-miss-world2] failed=${String(failed)}`);
  process.exitCode = failed === 0 ? 0 : 1;
}
