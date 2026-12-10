// H151 性能改动自检（差分判据 + 负控制）。
//
// 口径：**不拿「提速了」当语义不变的证据**。这里把优化后的实现与「按旧算法逐字重写的参考实现」
// 在同一台上逐项对比；再构造非法 ledger／store 证明 WeakSet 记忆没有吞掉校验。
//
// 跑法（在仓库根）：
//   node app/scripts/h151-perf-check.mjs [stateFile]
// 缺省 stateFile＝_tmp/h144/store.json（H144 的 1 MB 基准库）。
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';

const D = 'file://' + process.cwd() + '/app/dist/core/subconscious/';
const {
  assertReadabilityLedger,
  activateSenseGroup,
  activateSenseGroups,
  createLedger,
  findRecord,
  readabilityOfSense,
  senseKey,
} = await import(D + 'readability.js');
const { assertStore, createStore, assertMemoryPoint } = await import(D + 'model.js');
const { coveragePreserved, judgeAllPairs, judgeMerge, touchpointCoverage } = await import(D + 'merge.js');
const { readSubconsciousState } = await import(D + 'state-file.js');

const stateFile = process.argv[2] ?? '_tmp/h144/store.json';
let failures = 0;
let checks = 0;

function ok(condition, label, detail = '') {
  checks += 1;
  if (condition) return;
  failures += 1;
  console.error(`FAIL  ${label}${detail === '' ? '' : `  ${detail}`}`);
}

function eq(actual, expected, label) {
  ok(JSON.stringify(actual) === JSON.stringify(expected), label,
    `actual=${JSON.stringify(actual)} expected=${JSON.stringify(expected)}`);
}

function throws(fn, label) {
  try {
    fn();
  } catch {
    return;
  }
  ok(false, label, '应当抛但没有抛');
}

function deepFreeze(value, seen = new Set()) {
  if (value === null || typeof value !== 'object' || seen.has(value)) return value;
  seen.add(value);
  for (const key of Object.keys(value)) deepFreeze(value[key], seen);
  return Object.isFrozen(value) ? value : Object.freeze(value);
}

// ── 读盘（读盘本身会跑一次全量校验；此后 WeakSet 记忆生效）────────────────────────────────
const state = readSubconsciousState(stateFile);
const store = state.store;
const ledger = state.readability;
console.log(`库：${stateFile}  details=${store.details.length} groups=${store.senseGroups.length} points=${store.points.length} scenes=${store.scenes.length} records=${ledger.records.length}`);

// ── ① 可读度：key 索引读数 vs 线性扫（旧算法）逐条相同 ───────────────────────────────────
{
  const byKey = new Map();
  for (const record of ledger.records) byKey.set(`${record.sentenceId}@${record.start}`, record);
  let compared = 0;
  let mismatched = 0;
  for (const group of store.senseGroups) {
    const key = `${group.sentenceId}@${group.start}`;
    const record = byKey.get(key);
    const naive = record === undefined || record.activationCount === 0
      ? 0
      : record.activationCount / (record.activationCount + record.idleDayBoundaries);
    const optimized = readabilityOfSense(ledger, { sentenceId: group.sentenceId, start: group.start });
    const found = findRecord(ledger, { sentenceId: group.sentenceId, start: group.start });
    if (optimized !== naive || found !== record) mismatched += 1;
    compared += 1;
  }
  ok(mismatched === 0, '① 可读度／记录定位与线性扫逐条相同', `compared=${compared} mismatched=${mismatched}`);
  console.log(`① 可读度逐条对比：${compared} 个意群，差 ${mismatched}`);
}

// ── ② 批量激活 vs 逐条激活（同一输入 ⇒ 逐字相同台账）────────────────────────────────────
{
  const refs = store.senseGroups.slice(0, 60).map((group) => ({ sentenceId: group.sentenceId, start: group.start }));
  refs.push(refs[0], refs[1]); // 重复激活（幂等＋计数累加）
  refs.push({ sentenceId: '__h151_unregistered__', start: 0 }); // 未登记 ⇒ 就地登记
  let sequential = ledger;
  for (const ref of refs) sequential = activateSenseGroup(sequential, ref);
  const batched = activateSenseGroups(ledger, refs);
  eq(
    { records: batched.records, activatedThisDay: batched.activatedThisDay },
    { records: sequential.records, activatedThisDay: sequential.activatedThisDay },
    '② activateSenseGroups 与逐条 activateSenseGroup 输出逐字相同',
  );
  console.log(`② 批量激活：${refs.length} 个 ref，记录 ${batched.records.length} 条，输出一致`);
}

// ── ③ 条件①：timeContinuity（索引版）vs 按旧算法重写的参考实现（全点对）───────────────
function boundDetailIdsRaw(points, pointId) {
  const byId = new Map(points.map((point) => [point.id, point]));
  const out = [];
  const visited = new Set();
  const walk = (id) => {
    if (visited.has(id)) return;
    visited.add(id);
    const point = byId.get(id);
    if (point === undefined) return;
    for (const binding of point.bindings) {
      if ('detailId' in binding) {
        if (!out.includes(binding.detailId)) out.push(binding.detailId);
      } else walk(binding.pointId);
    }
  };
  walk(pointId);
  return out;
}

function pushUnique(list, value) {
  if (!list.includes(value)) list.push(value);
}

function pushReason(list, reason) {
  if (!list.includes(reason)) list.push(reason);
}

// 旧 `merge.ts:timeContinuityRaw` 的逐字重写（逐对扫、逐云 includes、逐相邻对判）。
function naiveTimeContinuity(store, a, b) {
  const positions = [];
  const reasons = [];
  const indexOf = new Map();
  store.details.forEach((detail, index) => indexOf.set(detail.id, index));
  for (const point of [a, b]) {
    const ids = boundDetailIdsRaw(store.points, point.id);
    if (ids.length === 0) {
      pushReason(reasons, 'no-bound-detail');
      continue;
    }
    for (const id of ids) {
      const at = indexOf.get(id);
      if (at === undefined) {
        pushReason(reasons, 'unknown-detail');
        continue;
      }
      if (!positions.includes(at)) positions.push(at);
    }
  }
  positions.sort((x, y) => x - y);
  if (positions.length === 0) {
    return {
      continuous: false, detailIds: [], gaps: [], scenes: [], markEvidenceMissing: false,
      reasons: reasons.length === 0 ? ['no-bound-detail'] : reasons,
    };
  }
  const first = positions[0];
  const last = positions[positions.length - 1];
  const interval = [];
  for (let at = first; at <= last; at += 1) interval.push(at);
  const detailIds = positions.map((at) => store.details[at].id);
  const gaps = interval.filter((at) => !positions.includes(at)).map((at) => store.details[at].id);
  for (let i = 1; i < interval.length; i += 1) {
    if (store.details[interval[i]].t < store.details[interval[i - 1]].t) pushReason(reasons, 'time-reversed');
  }
  const scopesOf = (detailId) => {
    const scopes = [];
    for (const group of store.senseGroups) {
      if (group.sentenceId !== detailId) continue;
      for (const scope of group.scopes) pushUnique(scopes, scope);
    }
    return scopes;
  };
  const scenes = [];
  for (const scene of store.scenes) {
    if (interval.every((at) => scene.detailIds.includes(store.details[at].id))) scenes.push(scene.id);
  }
  if (scenes.length === 0) pushReason(reasons, store.scenes.length === 0 ? 'no-scene-evidence' : 'interrupted');
  let markEvidenceMissing = false;
  for (let i = 1; i < interval.length; i += 1) {
    const previous = scopesOf(store.details[interval[i - 1]].id);
    const current = scopesOf(store.details[interval[i]].id);
    if (previous.length === 0 || current.length === 0) {
      markEvidenceMissing = true;
      continue;
    }
    if (!previous.some((scope) => current.includes(scope))) pushReason(reasons, 'scene-change');
  }
  return {
    continuous: reasons.length === 0,
    detailIds, gaps, scenes, markEvidenceMissing, reasons,
  };
}

{
  const startedAt = performance.now();
  const pairs = judgeAllPairs(store);
  const elapsed = performance.now() - startedAt;
  const pointById = new Map(store.points.map((point) => [point.id, point]));
  const reasonHistogram = new Map();
  let compared = 0;
  let mismatched = 0;
  for (const pair of pairs) {
    const a = pointById.get(pair.aId);
    const b = pointById.get(pair.bId);
    const naive = naiveTimeContinuity(store, a, b);
    const actual = pair.verdict.time;
    const same = JSON.stringify({
      continuous: actual.continuous, detailIds: actual.detailIds, gaps: actual.gaps,
      scenes: actual.scenes, markEvidenceMissing: actual.markEvidenceMissing, reasons: actual.reasons,
    }) === JSON.stringify(naive);
    if (!same) {
      mismatched += 1;
      if (mismatched <= 3) console.error('  差异对：', a.id, b.id, JSON.stringify(actual), JSON.stringify(naive));
    }
    for (const reason of naive.reasons) reasonHistogram.set(reason, (reasonHistogram.get(reason) ?? 0) + 1);
    // 条件② 并集：缺省口径下 merged 必须逐字等于「先 a 后 b、去重留首次」
    const union = [...pair.verdict.coverage.a];
    for (const id of pair.verdict.coverage.b) if (!union.includes(id)) union.push(id);
    if (JSON.stringify(union) !== JSON.stringify(pair.verdict.coverage.merged)) {
      ok(false, '③ 合并覆盖并集与旧生成方式逐字相同', `${a.id}+${b.id}`);
    }
    compared += 1;
  }
  ok(mismatched === 0, '③ timeContinuity 索引版与旧算法逐对相同', `pairs=${compared} mismatched=${mismatched}`);
  ok(compared > 1000, '③ 对比点对数量足够（不是空跑）', `pairs=${compared}`);
  console.log(`③ 条件①逐对比：${compared} 对，差 ${mismatched}（${elapsed.toFixed(0)} ms）；拒绝理由分布 ` +
    JSON.stringify(Object.fromEntries([...reasonHistogram.entries()].sort((a, b) => b[1] - a[1]))));
}

// ── ④ 负控制：非法 ledger／store 必须抛（且第二次仍抛：记忆只记「已校验」）──────────────
{
  const badLedgers = {
    '记录重复': { records: [1, 2].map(() => ({ sentenceId: 's', start: 0, activationCount: 1, idleDayBoundaries: 0 })), activatedThisDay: [] },
    '缺记录键': { records: [{ sentenceId: 's', start: 0, activationCount: 1 }], activatedThisDay: [] },
    '计数为负': { records: [{ sentenceId: 's', start: 0, activationCount: -1, idleDayBoundaries: 0 }], activatedThisDay: [] },
    '当日集合指向未登记意群': { records: [{ sentenceId: 's', start: 0, activationCount: 1, idleDayBoundaries: 0 }], activatedThisDay: ['s@1'] },
    'records 不是数组': { records: {}, activatedThisDay: [] },
  };
  for (const [label, ledgerValue] of Object.entries(badLedgers)) {
    deepFreeze(ledgerValue);
    throws(() => assertReadabilityLedger(ledgerValue), `④ 非法 ledger 必须抛：${label}（第一次）`);
    throws(() => assertReadabilityLedger(ledgerValue), `④ 非法 ledger 必须抛：${label}（第二次）`);
  }
  const badStores = {
    '细节重复 id': {
      details: [
        { id: 'd1', text: 'a', t: 0, speaker: 's', senseGroupIds: [] },
        { id: 'd1', text: 'b', t: 1, speaker: 's', senseGroupIds: [] },
      ],
      senseGroups: [], points: [], scenes: [],
    },
    '细节多余键': {
      details: [{ id: 'd1', text: 'a', t: 0, speaker: 's', senseGroupIds: [], __bad: 1 }],
      senseGroups: [], points: [], scenes: [],
    },
    '点 hitCount > seenCount': {
      details: [],
      senseGroups: [],
      points: [{
        id: 'p1', text: 't', level: 'sense', touchpoints: ['x'], bindings: [],
        hitCount: 2, seenCount: 1, lastLitAt: null,
      }],
      scenes: [],
    },
    '意群同句同起点重复': {
      details: [],
      senseGroups: [
        { text: 'ab', start: 0, end: 2, sentenceId: 's', t: 0, f: 0, scopes: [] },
        { text: 'ab', start: 0, end: 2, sentenceId: 's', t: 0, f: 0, scopes: [] },
      ],
      points: [], scenes: [],
    },
  };
  for (const [label, storeValue] of Object.entries(badStores)) {
    deepFreeze(storeValue);
    throws(() => assertStore(storeValue), `④ 非法 store 必须抛：${label}（第一次）`);
    throws(() => assertStore(storeValue), `④ 非法 store 必须抛：${label}（第二次）`);
  }
  // 合法对象仍静默通过（反向对照：不是「怎么读都抛」）
  const emptyStore = createStore();
  assertStore(emptyStore);
  assertStore(emptyStore);
  assertReadabilityLedger(createLedger());
  console.log(`④ 负控制：${Object.keys(badLedgers).length} 个非法 ledger、${Object.keys(badStores).length} 个非法 store 均抛（各试两次）；合法空库两次静默通过`);
}

// ── ⑤ 条件②判据本体仍会报错（含注入口径仍走 coveragePreserved）──────────────────────────
{
  const lost = coveragePreserved({ a: ['x', 'y'], b: ['z'], merged: ['x', 'z'] });
  ok(lost.ok === false && JSON.stringify(lost.lost) === JSON.stringify(['y']), '⑤ coveragePreserved 少一条 ⇒ ok=false / lost=[y]');
  const good = coveragePreserved({ a: ['x'], b: ['y'], merged: ['x', 'y', 'extra'] });
  ok(good.ok === true && JSON.stringify(good.gained) === JSON.stringify(['extra']), '⑤ coveragePreserved 多一条 ⇒ 仍 ok（gained 读数）');

  const byLevel = new Map();
  for (const point of store.points) {
    const list = byLevel.get(point.level) ?? [];
    list.push(point);
    byLevel.set(point.level, list);
  }
  let probed = false;
  for (const sameLevel of byLevel.values()) {
    const withCoverage = sameLevel.filter((point) => touchpointCoverage(store, point).length > 0);
    if (withCoverage.length < 2) continue;
    const first = withCoverage[0];
    const second = withCoverage[1];
    const keptIds = new Set([first.id, second.id]);
    const verdict = judgeMerge(store, first, second, {
      // 注入口径：只对两个**原点**算覆盖，合并点报「一条也勾不回」⇒ lost 必非空 ⇒ 条件②必须红。
      // （库里的点 id 本身大量以 `merge:` 开头，不能拿前缀当「是不是合并点」的判据。）
      coverageOf: (target, point) => (
        keptIds.has(point.id) ? touchpointCoverage(target, point) : []
      ),
    });
    ok(verdict.coverageCheck.ok === false && verdict.coverageCheck.lost.length > 0,
      '⑤ 注入口径少覆盖 ⇒ coverageCheck.ok=false 且 lost 非空',
      `ok=${verdict.coverageCheck.ok} lost=${verdict.coverageCheck.lost.length}`);
    ok(verdict.reasons.includes('coverage-lost'), '⑤ 注入口径少覆盖 ⇒ judgeMerge 给出 coverage-lost',
      JSON.stringify(verdict.reasons));
    console.log(`⑤ 条件②负控制：a 覆盖 ${verdict.coverage.a.length} 条、merged 0 条 ⇒ ` +
      `lost=${verdict.coverageCheck.lost.length} reasons=${JSON.stringify(verdict.reasons)}`);
    probed = true;
    break;
  }
  ok(probed, '⑤ 找到一对有覆盖的同层点做负控制（不是空跑）');
}

// ── ⑥ 落盘字节：与改前记录的 sha256 相同（若存在 H151 基准的落盘产物）─────────────────────
{
  const expected = 'c4cecaaaef104cc5aa8325bcf685c20138568e61b06306d47bbe9894be78729c';
  for (const file of ['_tmp/bench/store.json', '_tmp/h151/rd/store.json']) {
    let bytes;
    try {
      bytes = readFileSync(file);
    } catch {
      continue;
    }
    const sha = createHash('sha256').update(bytes).digest('hex');
    ok(sha === expected, `⑥ ${file} 落盘 sha256 与改前记录相同`, sha);
    console.log(`⑥ ${file} sha256=${sha}`);
  }
}

console.log(failures === 0 ? `\nPASS  ${checks} 项检查全部通过` : `\nFAIL  ${failures}/${checks} 项检查未通过`);
process.exit(failures === 0 ? 0 : 1);
