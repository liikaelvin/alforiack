#!/usr/bin/env node
/**
 * app/scripts/h153-touch-index.mjs —— 触点倒排索引的**单元／等价／负控制**仪器（H153）
 *
 * 跑四组读数（每项都是布尔事实或计数，不含分数）：
 * 1. **候选 ⊇ 精确命中**：语料 × 全库点，`matchTouchpoints` 判出来的命中点若不在
 *    `candidatePointIdsOf` 的候选集里 ⇒ 计数 +1（**必须 0**）。全库点用整批匹配（`pointIds` 即命中集），
 *    另对固定语料逐点调一次（覆盖口径用的是「单点」那一支）再核一遍。
 * 2. **短触点（1 字）仍命中**：只走「整条被包含」那一支的点必须仍在候选里且仍被判命中（**必须命中**）。
 * 3. **重建 vs 缓存**：对首库、合并后的库、删点后的库分别比「缓存表」与「现场重建表」的
 *    `n-gram → id` 与 `短串 → id`（差异**必须 0**）；并打印重建耗时。
 * 4. **负控制**：删点后的索引里**不得残留**该点 id（条目数 0）；只有它能命中的文本命中数 0；
 *    空串触点／非数组仍必抛（改前改后抛法一致）。
 *
 * 用法：node app/scripts/h153-touch-index.mjs [--store _tmp/h144/store.json]
 * 退出码：0＝四组全过；1＝任一项不对（打印明细）。
 */
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';

const argOf = (name, fallback) => {
  const at = process.argv.indexOf(`--${name}`);
  return at === -1 || process.argv[at + 1] === undefined ? fallback : process.argv[at + 1];
};
const STORE_FILE = argOf('store', '_tmp/h144/store.json');
const D = 'file://' + process.cwd() + '/app/dist/core/subconscious/';
const { matchTouchpoints, textHitsTouchpoints, MIN_LITERAL_FRAGMENT_CHARS } = await import(D + 'touch.js');
const { buildTouchPointIndex, touchPointIndexOf, candidatePointIdsOf } = await import(D + 'touch-index.js');
const { buildTouchDetailIndex, touchDetailIndexOf, candidateDetailPositionsOf } = await import(D + 'touch-index.js');
const { touchpointCoverage } = await import(D + 'merge.js');

const n = MIN_LITERAL_FRAGMENT_CHARS;
const problems = [];
let negativeControl = null;
const bad = (what) => problems.push(what);
const text = readFileSync(STORE_FILE, 'utf8');
const store = JSON.parse(text).store;

const CORPUS_FIXED = ['', 'z', 'zzz', '等', '下午', '写', '他今天又迟到了', '我一直在', '别走', '丢下', '答应',
  '下雪', '加班', '开会', 'qwertyuiop', '连续两句：开／写／等／下午'];
const corpus = [...new Set([...CORPUS_FIXED, ...store.details.map((d) => d.text)])];

// ── 1) 候选 ⊇ 精确命中 ────────────────────────────────────────────────────
const pointIndex = touchPointIndexOf(store.points, n);
let checkedPairs = 0;
let falseNegatives = 0;
for (const body of corpus) {
  const candidates = candidatePointIdsOf(pointIndex, body);
  for (const pointId of matchTouchpoints(body, store.points).pointIds) {
    checkedPairs += 1;
    if (!candidates.has(pointId)) {
      falseNegatives += 1;
      bad(`候选漏命中：text=${JSON.stringify(body)} point=${pointId}`);
    }
  }
}
// 单点那一支（覆盖口径走的形态）：固定语料逐点核
let singlePointChecks = 0;
for (const body of CORPUS_FIXED) {
  const candidates = candidatePointIdsOf(pointIndex, body);
  for (const point of store.points) {
    if (matchTouchpoints(body, [point]).pointIds.length === 0) continue;
    singlePointChecks += 1;
    if (!candidates.has(point.id)) {
      falseNegatives += 1;
      bad(`单点候选漏命中：text=${JSON.stringify(body)} point=${point.id}`);
    }
  }
}

// ── 2) 短触点（1 字）仍命中 ───────────────────────────────────────────────
const shortOwner = store.points.find((point) => point.touchpoints.some((saying) => saying.length < n));
let shortStillHits = false;
if (shortOwner === undefined) {
  bad('库里没有短触点（1 字）的点，本组读数不成立');
} else {
  const short = shortOwner.touchpoints.find((saying) => saying.length < n);
  const body = `前缀${short}后缀`;
  shortStillHits = candidatePointIdsOf(pointIndex, body).has(shortOwner.id)
    && matchTouchpoints(body, [shortOwner]).pointIds.includes(shortOwner.id);
  if (!shortStillHits) bad(`短触点不再命中：touchpoint=${JSON.stringify(short)} point=${shortOwner.id}`);
}

// ── 3) 重建 vs 缓存 ──────────────────────────────────────────────────────
const diffOfPointIndexes = (a, b) => {
  const keys = new Set([...a.grams.keys(), ...b.grams.keys(), ...a.shorts.keys(), ...b.shorts.keys()]);
  let diff = 0;
  for (const key of keys) {
    const left = a.grams.get(key) ?? a.shorts.get(key) ?? [];
    const right = b.grams.get(key) ?? b.shorts.get(key) ?? [];
    if (left.length !== right.length || left.some((id, i) => id !== right[i])) diff += 1;
  }
  return diff;
};
const rebuildReadings = [];
{
  const t = performance.now();
  const fresh = buildTouchPointIndex(store.points, n);
  const ms = performance.now() - t;
  const diff = diffOfPointIndexes(pointIndex, fresh);
  rebuildReadings.push({ where: '首库', ms: +ms.toFixed(2), grams: fresh.grams.size, shorts: fresh.shorts.size, sayings: fresh.sayingCount, diff });
  if (diff !== 0) bad(`首库重建 diff=${diff}`);
}
// 合并后的库（mergeOptimize 会产出新 Store／新 points 数组）
const { mergeOptimize } = await import(D + 'merge.js');
const merged = mergeOptimize(store);
{
  const t = performance.now();
  const cached = touchPointIndexOf(merged.store.points, n);
  const ms = performance.now() - t;
  const fresh = buildTouchPointIndex(merged.store.points, n);
  const diff = diffOfPointIndexes(cached, fresh);
  rebuildReadings.push({
    where: `合并后（${merged.steps.length} 步，${store.points.length}→${merged.store.points.length} 点）`,
    ms: +ms.toFixed(2), grams: fresh.grams.size, shorts: fresh.shorts.size, sayings: fresh.sayingCount, diff,
  });
  if (diff !== 0) bad(`合并后重建 diff=${diff}`);
}

// ── 4) 负控制：删点后索引不得残留该 id ────────────────────────────────────
const victim = store.points.find((point) => point.touchpoints.length > 0);
if (victim === undefined) {
  bad('库里没有带触点的点，删点负控制不成立');
} else {
  const before = pointIndex;
  let beforeEntries = 0;
  for (const ids of [...before.grams.values(), ...before.shorts.values()]) beforeEntries += ids.filter((id) => id === victim.id).length;
  const remaining = Object.freeze(store.points.filter((point) => point.id !== victim.id));
  const after = touchPointIndexOf(remaining, n);
  let afterEntries = 0;
  for (const ids of [...after.grams.values(), ...after.shorts.values()]) afterEntries += ids.filter((id) => id === victim.id).length;
  const onlyIt = victim.touchpoints[0];
  const hitsAfter = matchTouchpoints(onlyIt, remaining).pointIds.filter((id) => id === victim.id).length;
  const candidatesAfter = candidatePointIdsOf(after, onlyIt).has(victim.id) ? 1 : 0;
  const coverageAfter = touchpointCoverage(
    Object.freeze({ details: store.details, senseGroups: store.senseGroups, points: remaining, scenes: store.scenes }),
    victim,
  ).length;
  const negControl = {
    victimId: victim.id,
    entriesBeforeRemoval: beforeEntries,
    entriesAfterRemoval: afterEntries,
    candidateStillHasVictim: candidatesAfter,
    hitsStillVictim: hitsAfter,
    coverageOfRemovedPoint: coverageAfter, // 点已不在库里，覆盖口径仍按触点算（读数，不是「残留」）
  };
  if (beforeEntries === 0) bad('负控制前提不成立：删前索引里本来就找不到该点 id');
  if (afterEntries !== 0) bad(`删点后索引仍残留 ${afterEntries} 条该点 id`);
  if (candidatesAfter !== 0) bad('删点后候选集仍含该点 id');
  if (hitsAfter !== 0) bad('删点后仍能命中该点');

  // 抛法负控制（改前改后一致）
  const threw = [];
  const expectThrow = (label, fn) => {
    try {
      fn();
      bad(`负控制：${label} 应当抛，实际没抛`);
    } catch (error) {
      threw.push(`${label}: ${String(error.message).slice(0, 40)}`);
    }
  };
  expectThrow('空串触点', () => matchTouchpoints('x', [{ id: 'p', touchpoints: [''] }]));
  expectThrow('触点非数组', () => matchTouchpoints('x', [{ id: 'p', touchpoints: 42 }]));
  expectThrow('points 非数组', () => matchTouchpoints('x', null));
  expectThrow('textHitsTouchpoints 空串触点', () => textHitsTouchpoints('x', ['']));
  negativeControl = { ...negControl, throws: threw };
}

// ── 细节侧：候选 ⊇ 精确覆盖 ───────────────────────────────────────────────
const detailIndex = touchDetailIndexOf(store.details, n);
let coverageFalseNegatives = 0;
for (const point of store.points) {
  const exact = touchpointCoverage(store, point);
  const candidates = candidateDetailPositionsOf(detailIndex, point.touchpoints);
  const candidateIds = new Set(candidates.map((at) => store.details[at].id));
  for (const id of exact) {
    if (!candidateIds.has(id)) {
      coverageFalseNegatives += 1;
      bad(`覆盖候选漏细节：point=${point.id} detail=${id}`);
    }
  }
}

const reading = {
  store: STORE_FILE,
  gramChars: n,
  points: store.points.length,
  details: store.details.length,
  corpus: corpus.length,
  candidateFalseNegatives: falseNegatives,
  matchedPointChecks: checkedPairs,
  singlePointChecks,
  shortTouchpointStillHits: shortStillHits,
  coverageFalseNegatives,
  rebuild: rebuildReadings,
  negativeControl,
  problems,
};
console.log(JSON.stringify(reading, null, 2));
if (problems.length > 0) {
  console.error(`H153 INDEX FAIL（${problems.length} 项）`);
  process.exit(1);
}
console.log('H153 INDEX PASS');
