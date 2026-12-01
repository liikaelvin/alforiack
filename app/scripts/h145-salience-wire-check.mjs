#!/usr/bin/env node
/**
 * app/scripts/h145-salience-wire-check.mjs —— 〔H145·sw〕**显著性档接进丢序**的仪器（只读＋一次测试日志写）
 *
 * 跑法（先用 tsc 出 `app/dist`；cwd＝工作区根）：
 *   <node> app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json
 *   <node> app/scripts/h145-salience-wire-check.mjs
 * 末行 `H145-SALIENCE-WIRE PASS` / `FAIL`；任一红 ⇒ exit 1。只读 `app/dist/**`、`app/data/*.json`、`_tmp/**`；
 * 唯一写盘＝`_tmp/h145/shadow.log`（影子读取的**测试日志**，用桩写口；**不碰** `app/runtime/**`）。
 *
 * ## 判据（对应任务简报 ①–④；读数全为本机实跑）
 * - **① 实盘丢序 ≠ 位置序**：`_tmp/h144/store.json`（H144 同源实盘库）里取前 5 条 ≥4 意群的细节，
 *   用**产品链同一份**装配（`core/salience-wire.ts:loadSalienceTierSources()` → `mErosionInjectionOf({salience})`）
 *   算出丢序，逐条必须**不等于**位置序，并打印该句丢序前 5 位。
 *   负控制 **NC1**：同一批细节**不给 `salience`** ⇒ 丢序逐条退化成位置序（＝H142 的实盘缺陷可复现）。
 * - **② 虚词先烂、实体词最后仍在（0／10min／1h）**：真实 `detail-m-erosion.detailMViewOf`（产品 m 支路）＋
 *   **产品曲线参数**（`loadRetentionParams()`，不另造数）；要求 0min 一字不掉、10min 已有虚词（`none` 档）被丢、
 *   1h 虚词**全掉**而实体词「朋友」仍在。负控制 **NC2**：把 `none` 档改标 `assigned`（最高档）⇒ ② 变假。
 * - **③ 取不到档的 token 数如实报出**：走**产品读口** `subconscious/shadow-read.ts:shadowRead({salience})`，
 *   取读数 `ShadowReadReading.salience`（`tableRecords`／`senseGroups`／`tieredGroups`／`missingTierGroups`／
 *   `tierCounts`／`fallbackTier`），并与本仪器**独立复算**的计数对账（两条路径必须一致）。
 *   负控制 **NC3**：不注入 `salience` ⇒ `injected=false` 且 `notInjectedReason` 非空（证明「不静默」不是一句空话）。
 * - **④ 旧库仍可读**：`_tmp/h141/run/store.json`（旧切法：多字意群）经 `readSubconsciousState` 读得进，
 *   且能被 `shadowRead` 走一遍（新读数格不炸；旧多字意群按整段文本查档，取不到档的个数如实计数）。
 *
 * ## 判据输入（不是产品数值；来源逐条写）
 * - 切分用词表＝`app/data/token-dictionary.json`（H143 语料自长产物，`dictionaryForms`），**不新增词**；
 * - 曲线参数＝`app/data/retention-params.json`（`loadRetentionParams()`，H137 转录值，本仪器不写数）；
 * - 档表＝`loadSalienceTierSources()` 零参数（基础库＋虚词；关键帧库**产品链不建**，见报告未决）。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const APP = path.join(ROOT, 'app');
const DIST = path.join(APP, 'dist');
const TMP = path.join(ROOT, '_tmp', 'h145');
const LOG = path.join(TMP, 'shadow.log');

const results = [];
const check = (name, ok, reading) => {
  results.push({ name, ok: Boolean(ok), reading });
  console.log(`${ok ? 'PASS' : '**FAIL**'} ${name} —— ${reading}`);
};
const nc = (name, ok, reading) => {
  results.push({ name, ok: Boolean(ok), reading });
  console.log(`${ok ? 'PASS' : '**FAIL**'} ${name}（负控制）—— ${reading}`);
};

const dist = (file) => pathToFileURL(path.join(DIST, file)).href;
for (const file of [
  'core/subconscious/state-file.js',
  'core/subconscious/sense-importance.js',
  'core/subconscious/readability.js',
  'core/subconscious/detail-m-erosion.js',
  'core/subconscious/m-read-path.js',
  'core/subconscious/shadow-read.js',
  'core/subconscious/sense-group.js',
  'core/subconscious/token-dictionary.js',
  'core/subconscious/model.js',
  'core/salience-wire.js',
  'core/memory/token-significance.js',
  'core/numeric/retention-params.js',
]) {
  if (!fs.existsSync(path.join(DIST, file))) {
    console.error(`缺产物 app/dist/${file}\n先跑：<node> app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json`);
    process.exit(1);
  }
}

const state = await import(dist('core/subconscious/state-file.js'));
const read = await import(dist('core/subconscious/readability.js'));
const dme = await import(dist('core/subconscious/detail-m-erosion.js'));
const mrp = await import(dist('core/subconscious/m-read-path.js'));
const shadow = await import(dist('core/subconscious/shadow-read.js'));
const sg = await import(dist('core/subconscious/sense-group.js'));
const td = await import(dist('core/subconscious/token-dictionary.js'));
const model = await import(dist('core/subconscious/model.js'));
const si = await import(dist('core/subconscious/sense-importance.js'));
const wire = await import(dist('core/salience-wire.js'));
const tsig = await import(dist('core/memory/token-significance.js'));
const rp = await import(dist('core/numeric/retention-params.js'));

const keyOf = (group) => read.senseKey(group.sentenceId, group.start);
const textOfOrder = (order, groups, salience) => order.slice(0, 5).map((key) => {
  const group = groups.find((row) => keyOf(row) === key);
  return `${group.text}[${tsig.tierOf(salience, group.text) ?? 'MISS'}]`;
});

/* ───────────────────────── 档表（产品链同一份装配） ───────────────────────── */
const reading = wire.loadSalienceTierSources();
const salience = reading.salience;
console.log(`档表：records=${reading.tableRecords}；基础库=${reading.baseForms} 词；虚词=${reading.functionWords} 条；`
  + `个性化库 merged=${reading.personalMerged}／assigned=${reading.personalAssigned}；`
  + `关键帧库=${reading.keyframeEntries === null ? `未建（${reading.keyframeNotBuiltReason}）` : `${reading.keyframeEntries} 条`}`);

/* ───────────────────────── ① 实盘丢序 ≠ 位置序 ───────────────────────── */
const REAL_STORE = path.join(ROOT, '_tmp', 'h144', 'store.json');
const params = rp.loadRetentionParams();
const real = state.readSubconsciousState(REAL_STORE);
const groupsBySentence = new Map();
for (const group of real.store.senseGroups) {
  const list = groupsBySentence.get(group.sentenceId) ?? [];
  list.push(group);
  groupsBySentence.set(group.sentenceId, list);
}
const injection = (withSalience) => mrp.mErosionInjectionOf({
  params,
  ledger: real.readability,
  elapsedSecondsOf: () => 0,
  emotionStrengthOf: () => 0,
  // 〔H170〕覆盖事实（被 ≥1 个记忆点绑定）：本仪器只测丢序，按「未被覆盖」取（L=0.20）
  coveredOf: () => false,
  ...(withSalience ? { salience } : {}),
});
const withSal = injection(true);
const withoutSal = injection(false);

const samples = [];
for (const detail of real.store.details) {
  const groups = (groupsBySentence.get(detail.id) ?? []).slice().sort((a, b) => a.start - b.start);
  if (groups.length < 4) continue;
  const position = groups.map(keyOf);
  const order = withSal.orderOf(detail, groups);
  const orderOld = withoutSal.orderOf(detail, groups);
  samples.push({
    detail,
    groups,
    position,
    order,
    orderOld,
    differs: JSON.stringify(order) !== JSON.stringify(position),
    oldIsPosition: JSON.stringify(orderOld) === JSON.stringify(position),
  });
  if (samples.length >= 5) break;
}
const diffCount = samples.filter((row) => row.differs).length;
check(
  '① 实盘库抽样 ≥3 条细节：丢序 ≠ 位置序',
  samples.length >= 3 && diffCount === samples.length && samples.every((row) => row.oldIsPosition),
  `样本 ${samples.length} 条（细节 ≥4 意群；库内 details=${real.store.details.length} groups=${real.store.senseGroups.length}，`
    + `ledger=${real.readability.records.length}）；不同=${diffCount}/${samples.length}`
    + samples.map((row) => `\n  「${row.detail.text}」位置序前5＝${JSON.stringify(textOfOrder(row.position, row.groups, salience))}`
      + ` → 丢序前5＝${JSON.stringify(textOfOrder(row.order, row.groups, salience))}`).join(''),
);
nc(
  'NC1 同一批细节不给 salience ⇒ ① 变假（丢序逐条退化成位置序）',
  samples.every((row) => JSON.stringify(row.orderOld) === JSON.stringify(row.position))
    && samples.some((row) => row.differs),
  `不给档表时 ${samples.length}/${samples.length} 条丢序＝位置序（＝H142 的实盘缺陷：salience 从未被传进去）`,
);

/* ───────────────────────── ② 虚词先烂、实体词最后仍在（0／10min／1h） ───────────────────────── */
const cutForms = td.dictionaryForms(td.loadTokenDictionary());
const SENTENCE = '开完会的时候朋友们都在等我';
const split = sg.splitSenseGroups({ text: SENTENCE, sentenceId: 'h145-s2', t: 0, f: 0, scopes: [], lexicon: cutForms });
let ledger = read.createLedger();
for (const group of split.groups) ledger = read.registerSenseGroup(ledger, { sentenceId: 'h145-s2', start: group.start });
const erosionGroups = split.groups.slice().sort((a, b) => a.start - b.start);
const erosionDetail = model.makeDetail({
  id: 'h145-s2',
  text: SENTENCE,
  t: 0,
  speaker: '她',
  senseGroupIds: erosionGroups.map((group) => keyOf(group)),
  emotionTags: ['无情绪标签'],
  forgetting: { weight: 0, shock: false, consolidationLevel: '普通' },
});
const orderOfRow = si.senseImportanceOrder({ senseGroups: erosionGroups, ledger, salience });
const erodeAt = (seconds, order = orderOfRow) => dme.detailMViewOf({
  detail: erosionDetail, senseGroups: erosionGroups, params, elapsedSeconds: seconds, order, emotionStrength: 0,
  covered: false, // 〔H170〕未被覆盖分支
});
const at0 = erodeAt(0);
const at10 = erodeAt(600);
const at60 = erodeAt(3600);
const tierText = (text) => tsig.tierOf(salience, text) ?? si.SENSE_IMPORTANCE_DEFAULT_TIER;
const noneForms = erosionGroups.map((group) => group.text).filter((text) => tierText(text) === 'none');
const entityForms = ['朋友'];
const droppedAt = (view) => new Set(view.mReading.replacedGroupOrders.map((rank) => orderOfRow[rank]));
const noneDropped10 = noneForms.filter((text) => {
  const group = erosionGroups.find((row) => row.text === text);
  return droppedAt(at10).has(keyOf(group));
});
const noneAlive60 = noneForms.filter((text) => {
  const group = erosionGroups.find((row) => row.text === text);
  return !droppedAt(at60).has(keyOf(group));
});
check(
  '② 虚词先烂、实体词（「朋友」）最后仍在（0／10min／1h 三档文本）',
  at0.text === SENTENCE
    && noneForms.length >= 4
    && noneDropped10.length > 0
    && noneAlive60.length === 0
    && entityForms.every((text) => at60.text.includes(text))
    && at60.mReading.replacedGroupOrders.length > at10.mReading.replacedGroupOrders.length,
  `句＝${JSON.stringify(SENTENCE)}（切分用词表＝app/data/token-dictionary.json）；`
    + `丢序（词[档]）＝${JSON.stringify(orderOfRow.map((key) => {
      const group = erosionGroups.find((row) => keyOf(row) === key);
      return `${group.text}[${tierText(group.text)}]`;
    }))}；虚词=${JSON.stringify(noneForms)}`
    + `\n  0min(m=${at0.mReading.m.toFixed(3)})  ＝${JSON.stringify(at0.text)}`
    + `\n  10min(m=${at10.mReading.m.toFixed(3)})＝${JSON.stringify(at10.text)}（已丢虚词 ${JSON.stringify(noneDropped10)}）`
    + `\n  1h(m=${at60.mReading.m.toFixed(3)})   ＝${JSON.stringify(at60.text)}（仍活虚词 ${JSON.stringify(noneAlive60)}；`
    + `实体词「朋友」仍在=${at60.text.includes('朋友')}）`,
);
// NC2：把 none 档改标 assigned（最高档）⇒ 虚词不再先烂、实体词不再最后
const inverted = tsig.makeSalienceTable([
  ...salience.records.filter((record) => record.tier !== 'none'),
  ...salience.records.filter((record) => record.tier === 'none').map((record) => ({ form: record.form, tier: 'assigned' })),
]);
const invertedOrder = si.senseImportanceOrder({ senseGroups: erosionGroups, ledger, salience: inverted });
const invertedAt10 = erodeAt(600, invertedOrder);
nc(
  'NC2 虚词改标 assigned（最高档）⇒ ② 变假（虚词不再先烂）',
  noneForms.some((text) => invertedAt10.text.includes(text)),
  `档位反转后 10min 文本＝${JSON.stringify(invertedAt10.text)}；`
    + `仍在的虚词＝${JSON.stringify(noneForms.filter((text) => invertedAt10.text.includes(text)))}`,
);

/* ───────────────────────── ③ 取不到档的 token 数（产品读口） ───────────────────────── */
fs.mkdirSync(TMP, { recursive: true });
state.installSubconsciousIo({
  writeMemoryState: (file, text) => {
    fs.writeFileSync(file, text, 'utf8');
    return { kind: 'memory', path: file, chars: text.length, seq: null };
  },
  appendWireLog: (file, text) => {
    fs.appendFileSync(file, text, 'utf8');
    return { kind: 'wire-log', path: file, chars: text.length, seq: null };
  },
  appendShadowLog: (file, text) => {
    fs.appendFileSync(file, text, 'utf8');
    return { kind: 'shadow-log', path: file, chars: text.length, seq: null };
  },
});
const shadowWithSal = shadow.shadowRead({
  stateFile: REAL_STORE,
  now: Math.max(...real.store.details.map((detail) => detail.t)),
  clue: '报告动了没',
  arousal: 0.5,
  logFile: LOG,
  retentionParams: params,
  salience,
});
const shadowNoSal = shadow.shadowRead({
  stateFile: REAL_STORE,
  now: Math.max(...real.store.details.map((detail) => detail.t)),
  clue: '报告动了没',
  arousal: 0.5,
  logFile: LOG,
  retentionParams: params,
});
// 本仪器独立复算（另一条路径：直接查档表，不经 `shadow-read`）
let recomputedMissing = 0;
let recomputedTiered = 0;
for (const group of real.store.senseGroups) {
  if (tsig.tierOf(salience, group.text) === undefined) recomputedMissing += 1;
  else recomputedTiered += 1;
}
const sal = shadowWithSal.salience;
const countsAgree = sal.tableRecords === salience.records.length
  && sal.senseGroups === real.store.senseGroups.length
  && sal.tieredGroups === recomputedTiered
  && sal.missingTierGroups === recomputedMissing
  && Object.values(sal.tierCounts).reduce((sum, n) => sum + n, 0) === recomputedTiered;
check(
  '③ 取不到档的 token 数如实报出（产品读口 + 独立复算对账）',
  sal.injected === true && sal.notInjectedReason === null && countsAgree
    && sal.fallbackTier === si.SENSE_IMPORTANCE_DEFAULT_TIER
    && shadowWithSal.mErosion.path === 'm-erosion',
  `shadowRead 读数：tableRecords=${sal.tableRecords} senseGroups=${sal.senseGroups} tiered=${sal.tieredGroups}`
    + ` **missingTier=${sal.missingTierGroups}**（占 ${(100 * sal.missingTierGroups / Math.max(1, sal.senseGroups)).toFixed(1)}%）`
    + ` fallbackTier=${sal.fallbackTier} tierCounts=${JSON.stringify(sal.tierCounts)}`
    + `；独立复算 tiered=${recomputedTiered} missing=${recomputedMissing}（一致=${countsAgree}）`
    + `；本轮 m 支路=${shadowWithSal.mErosion.path}（体检读数 ${JSON.stringify(shadowWithSal.mErosion.storeCheck)}）`,
);
nc(
  'NC3 不注入 salience ⇒ 读数 injected=false 且原因非空（不静默）',
  shadowNoSal.salience.injected === false
    && typeof shadowNoSal.salience.notInjectedReason === 'string'
    && shadowNoSal.salience.notInjectedReason.length > 0
    && shadowNoSal.salience.tableRecords === null
    && shadowNoSal.salience.missingTierGroups === real.store.senseGroups.length,
  `未注入读数＝injected=${shadowNoSal.salience.injected} tableRecords=${String(shadowNoSal.salience.tableRecords)}`
    + ` missingTier=${shadowNoSal.salience.missingTierGroups}/${shadowNoSal.salience.senseGroups}`
    + `；原因串＝${JSON.stringify(shadowNoSal.salience.notInjectedReason)}`,
);

/* ───────────────────────── ④ 旧库（老切法）仍可读 ───────────────────────── */
const OLD_STORE = path.join(ROOT, '_tmp', 'h141', 'run', 'store.json');
let oldReading;
try {
  const old = state.readSubconsciousState(OLD_STORE);
  const oldShadow = shadow.shadowRead({
    stateFile: OLD_STORE,
    now: Math.max(...old.store.details.map((detail) => detail.t)),
    clue: '开完会趁脑子还热的时候写',
    arousal: 0.5,
    logFile: LOG,
    retentionParams: params,
    salience,
  });
  const multiChar = old.store.senseGroups.filter((group) => [...group.text].length > 1).length;
  oldReading = {
    ok: true,
    details: old.store.details.length,
    groups: old.store.senseGroups.length,
    multiChar,
    missing: oldShadow.salience.missingTierGroups,
    tiered: oldShadow.salience.tieredGroups,
  };
} catch (error) {
  oldReading = { ok: false, error: error instanceof Error ? error.message : String(error) };
}
check(
  '④ 旧库（老切法、多字意群）仍可读',
  oldReading.ok === true && oldReading.multiChar > 0 && oldReading.missing + oldReading.tiered === oldReading.groups,
  oldReading.ok
    ? `_tmp/h141/run/store.json ⇒ readSubconsciousState + shadowRead 皆通过：details=${oldReading.details} `
      + `groups=${oldReading.groups}（多字意群 ${oldReading.multiChar} 个）；`
      + `档表读数 tiered=${oldReading.tiered} missingTier=${oldReading.missing}（＝groups，如实计数）`
    : `读回抛了：${oldReading.error}`,
);

/* ───────────────────────── ⑤ 装配点接上了（pipeline 那一格） ───────────────────────── */
const pipelineSrc = fs.readFileSync(path.join(APP, 'src', 'core', 'pipeline.ts'), 'utf8');
const first = wire.productSalienceReading();
const second = wire.productSalienceReading();
check(
  '⑤ 装配点（core/pipeline.ts）把档表递给 shadowRead，且档表进程内只有一份',
  pipelineSrc.includes('salience: productSalienceReading().salience')
    && pipelineSrc.includes("from './salience-wire.js'")
    && first === second
    && first.salience.records.length === salience.records.length,
  `pipeline.ts 里 shadowRead({…}) 的请求含 salience=${pipelineSrc.includes('salience: productSalienceReading().salience')}；`
    + `import salience-wire=${pipelineSrc.includes("from './salience-wire.js'")}；`
    + `二次取同一份档表=${first === second}（records=${first.salience.records.length}）`,
);
let bothRejected = false;
let bothReason = '';
try {
  shadow.shadowRead({
    stateFile: REAL_STORE, now: 0, clue: 'x', arousal: 0.5, logFile: LOG,
    salience, mErosion: injection(true),
  });
} catch (error) {
  bothRejected = true;
  bothReason = error instanceof Error ? error.message : String(error);
}
check(
  '⑥ salience 与现成 mErosion 同时给 ⇒ 抛并点名（两条注入面不许静默择一）',
  bothRejected && bothReason.includes('salience'),
  bothRejected ? `抛了：${JSON.stringify(bothReason)}` : '没抛（静默择一 ⇒ 红）',
);

/* ───────────────────────── 收口 ───────────────────────── */
const failed = results.filter((row) => !row.ok);
console.log(`H145 判据=${results.length} 通过=${results.length - failed.length} 红=${failed.length}`);
for (const row of failed) console.log(`**FAIL** ${row.name}`);
console.log(failed.length === 0 ? 'H145-SALIENCE-WIRE PASS' : 'H145-SALIENCE-WIRE FAIL');
process.exit(failed.length === 0 ? 0 : 1);
