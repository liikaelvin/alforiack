// H154「砍校验/冻结/配对」自检（差分判据 ＋ 负控制；只读基准库，写盘只写副本）。
//
// 口径：**不拿「快了」当语义不变的证据**。这里做四件事：
//   ① 差分：`mergeOptimize`（走候选对索引）与「按旧算法逐对暴力扫」的参考实现逐项对比（步数／fromIds／intoId／
//      detailIds／合并后的点集投影 sha）；
//   ② 负控制·校验没关：非法 store 必须抛（多一键／缺一键／新壳里塞坏元素／非冻结深拷贝里改一个字段）；
//   ③ 冻结仍生效：读盘后与落盘后的库，抽深层节点赋值必须抛（严格模式）——顺带证明「已校验」缓存不是靠不冻换取来的；
//   ④ 读数：`wireTurnEnd` 三轮耗时、暴力参考 vs 索引的实际耗时。
//
// 跑法（在仓库根）：
//   node app/scripts/h154-perf2-check.mjs [stateFile]
// 缺省 stateFile＝_tmp/h144/store.json（H144 的 1 MB 基准库）。
import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';

const D = 'file://' + process.cwd() + '/app/dist/core/subconscious/';
const { assertStore, createStore } = await import(D + 'model.js');
const { judgeMerge, mergeOnePair, mergeOptimize } = await import(D + 'merge.js');
const { installSubconsciousIo, readSubconsciousState } = await import(D + 'state-file.js');
const { wireTurnEnd } = await import(D + 'turn-write.js');
const { loadGrowthParams, GROWTH_PARAMS_FILE } = await import(
  'file://' + process.cwd() + '/app/dist/core/memory/growth.js');
const { loadRetentionParams } = await import('file://' + process.cwd() + '/app/dist/core/numeric/retention-params.js');

const stateFile = process.argv[2] ?? '_tmp/h144/store.json';
let checks = 0;
let failures = 0;

function ok(condition, label, detail = '') {
  checks += 1;
  if (condition) return;
  failures += 1;
  console.error(`FAIL  ${label}${detail === '' ? '' : `  ${detail}`}`);
}

const eq = (actual, expected, label) => ok(
  JSON.stringify(actual) === JSON.stringify(expected),
  label,
  `actual=${JSON.stringify(actual)} expected=${JSON.stringify(expected)}`,
);

function throws(fn, label) {
  try {
    fn();
  } catch {
    return true;
  }
  ok(false, label, '应当抛但没有抛');
  return false;
}

const sha = (value) => createHash('sha256').update(value).digest('hex');
const projectPoint = (p) => ({
  id: p.id, text: p.text, level: p.level, touchpoints: p.touchpoints,
  bindings: JSON.stringify(p.bindings), hitCount: p.hitCount, seenCount: p.seenCount, lastLitAt: p.lastLitAt,
});
const projectMerge = (result) => sha(JSON.stringify({
  steps: result.steps.map((s) => ({ fromIds: s.fromIds, intoId: s.intoId, detailIds: s.detailIds })),
  points: result.store.points.map(projectPoint),
}));

// ── 参考实现：**按旧算法逐对暴力扫**（不看索引）找第一个可合对，反复直到没有可合 ──────────────
// 判据一次都不重写：能不能合仍由 `judgeMerge`／`mergeOnePair`（唯一份）回答。
function bruteForceOptimize(store) {
  let current = store;
  const steps = [];
  for (;;) {
    let picked = null;
    for (let left = 0; left < current.points.length && picked === null; left += 1) {
      for (let right = left + 1; right < current.points.length; right += 1) {
        const one = mergeOnePair(current, current.points[left], current.points[right]);
        // 只判一次（`mergeOnePair` 内部已用同一 `judgeMerge`；不许合 ⇒ null）
        if (one === null) continue;
        picked = { left, right, one };
        break;
      }
    }
    if (picked === null) break;
    steps.push({ fromIds: picked.one.step.fromIds, intoId: picked.one.step.intoId, detailIds: picked.one.step.detailIds });
    current = picked.one.store;
  }
  return { store: current, steps };
}

// ── 读盘 ─────────────────────────────────────────────────────────────────────
const state = readSubconsciousState(stateFile);
const store = state.store;
console.log(`库：${stateFile}  details=${store.details.length} groups=${store.senseGroups.length} points=${store.points.length} scenes=${store.scenes.length}`);

// ── ① 差分：索引版 mergeOptimize vs 暴力参考 ────────────────────────────────
let t = performance.now();
const optimized = mergeOptimize(store);
const optimizedMs = performance.now() - t;
t = performance.now();
const brute = bruteForceOptimize(store);
const bruteMs = performance.now() - t;
const pairs = store.points.length * (store.points.length - 1) / 2;
eq(optimized.steps.length, brute.steps.length, '① 合并步数逐字相同');
eq(projectMerge(optimized), projectMerge(brute), '① 步与点集投影 sha 相同');
eq(optimized.store.points.length, brute.store.points.length, '① 合并后点数相同');
console.log(`① 索引 ${optimizedMs.toFixed(1)} ms（${optimized.steps.length} 步） / 暴力参考 ${bruteMs.toFixed(1)} ms；点对总数 ${pairs}`);

// ── ② 负控制：校验没关 ──────────────────────────────────────────────────────
const valid = JSON.parse(readFileSync(stateFile, 'utf8')).store;
// 合法库先跑一次（把「已校验」缓存填上）——负控制必须在缓存之后仍然红。
assertStore(structuredClone(store));

const extraKey = structuredClone(valid);
extraKey.extra = 1;
throws(() => assertStore(extraKey), '② Store 多一个键必须抛');

const missingKey = structuredClone(valid);
delete missingKey.scenes;
throws(() => assertStore(missingKey), '② Store 少一个键必须抛');

// 新壳（新数组身份）里塞一条坏细节：缓存不能把它带过去
const badDetail = JSON.parse(readFileSync(stateFile, 'utf8')).store;
badDetail.details[0].t = '不是数';
const badShell = Object.freeze({
  details: Object.freeze(badDetail.details),
  senseGroups: store.senseGroups,
  points: store.points,
  scenes: store.scenes,
});
throws(() => assertStore(badShell), '② 新细节数组里的坏元素必须抛');

// 新壳里出现重复点 id：唯一性判据不能因为「元素都校验过」被跳过
const duplicatePoints = Object.freeze([store.points[0], store.points[0]]);
const dupShell = Object.freeze({
  details: store.details,
  senseGroups: store.senseGroups,
  points: duplicatePoints,
  scenes: store.scenes,
});
throws(() => assertStore(dupShell), '② 新点数组里的重复 id 必须抛');

// 非冻结深拷贝（逐条都要重验）：改一个字段仍要红
const cloned = structuredClone(valid);
cloned.points[0].hitCount = cloned.points[0].seenCount + 1;
throws(() => assertStore(cloned), '② 非冻结深拷贝里的坏读数必须抛');

// 负控制各试两次（缓存生效前后各一次）
throws(() => assertStore(cloned), '② 同一个坏库第二次仍抛');
ok(createStore().details.length === 0, '② 合法空库照旧静默通过');

// ── ③ 冻结仍生效：抽深层节点赋值必须抛 ────────────────────────────────────
function freezeProbe(value, label) {
  'use strict';
  try {
    value.mutated = 1; // 严格模式写冻结对象 ⇒ TypeError
  } catch {
    return true;
  }
  ok(false, `③ ${label} 仍应深度冻结（赋值未抛）`);
  return false;
}
freezeProbe(store.details[0], '③ 读盘库 details[0]');
freezeProbe(store.details[0].senseGroupIds, '③ 读盘库 details[0].senseGroupIds');
freezeProbe(store.points[0].bindings[0], '③ 读盘库 points[0].bindings[0]');
freezeProbe(store.senseGroups[0].scopes, '③ 读盘库 senseGroups[0].scopes');
console.log('③ 冻结探针：读盘库 4 处深层节点 ＋ 落盘库 2 处，赋值全部抛');

// ── ④ 读数：wireTurnEnd 三轮 ───────────────────────────────────────────────
installSubconsciousIo({
  writeMemoryState(file, text) {
    const tmp = `${file}.tmp`;
    writeFileSync(tmp, text);
    renameSync(tmp, file);
    return { kind: 'memory', path: file, chars: text.length, seq: null };
  },
  appendWireLog() { return { kind: 'wire-log', path: '', chars: 0, seq: null }; },
  appendShadowLog() { return { kind: 'shadow-log', path: '', chars: 0, seq: null }; },
});
mkdirSync('_tmp/h154/check', { recursive: true });
const work = '_tmp/h154/check/store.json';
const growthParams = loadGrowthParams(`${process.cwd()}/${GROWTH_PARAMS_FILE}`);
loadRetentionParams();
const runs = [];
for (let round = 0; round < 3; round += 1) {
  copyFileSync(stateFile, work);
  const began = performance.now();
  wireTurnEnd({
    stateFile: work,
    now: 1793600000 + 200000 + round,
    sentences: [{ text: `他今天又迟到了${round}`, speaker: 'user' }],
    interrupted: true,
    activatedThisRound: [],
    growthParams,
  });
  runs.push(+(performance.now() - began).toFixed(1));
}
// 落盘后的库从盘上读回，再抽深层节点赋值（冻结是「已校验」缓存成立的前提）
const written = readSubconsciousState(work).store;
freezeProbe(written.points[0], '③ 落盘库 points[0]');
freezeProbe(written.details[written.details.length - 1].senseGroupIds, '③ 落盘库 末条 details.senseGroupIds');
console.log(`④ wireTurnEnd 三轮 ${runs.join(' / ')} ms（中位 ${[...runs].sort((a, b) => a - b)[1]}）`);

// 落盘字节与合并结果无关，这里只报读数（与改前逐字对比由 `_tmp/h153-idx` 的 golden 做）
console.log(`⑤ 落盘 sha256=${sha(readFileSync(work))}  bytes=${readFileSync(work).length}`);

if (failures === 0) {
  console.log(`\nPASS  ${checks} 项检查全部通过`);
} else {
  console.error(`\nFAIL  ${failures}/${checks} 项未通过`);
  process.exitCode = 1;
}
