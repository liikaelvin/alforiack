#!/usr/bin/env node
/**
 * app/selfcheck/check-c-batch8.mjs —— C 类第八批三条「修代码」的机检
 * （单进程、零 spawn、只读 ⇒ 可被 `check-all.mjs` 收录）
 *
 * 判据逐条对齐 `app/reports/impl-c-batch8.md`：
 * - **P1** L5 观测量层 `obs_`（`定义层.md` L690–L696／L686／L698；`术语表.md` L40）；
 * - **P2** 「表现」逐类含义与合格判据（`定义层.md` L221–L225／L230–L233）；
 * - **P3** 四类机器可查的检查（`变量关系表.md` L405／L411–L414）。
 *
 * ## 负控制（≥2；必须真读数 `false`）
 * 每条判据先对**真模块**求值（期望 `true`），再对**错形状桩**用**同一判据**求值（期望 `false`）；
 * 桩不报 `false` ⇒ 该行判 FAIL。算式一律写在**本文件**里，不调被测函数内部。
 *
 * 用法：`node app/selfcheck/check-c-batch8.mjs`
 * 退出码：0 全过 · 1 有断言不通过 · 2 前置不满足（三件 dist 未齐）。
 */

const DIST = new URL('../dist/', import.meta.url);
const load = async (rel) => {
  try {
    return await import(new URL(rel, DIST).href);
  } catch {
    return null;
  }
};
const obs = await load('core/observational-layer.js');
const mean = await load('core/representation-meaning.js');
const table = await load('core/table-invariants.js');
if (obs === null || mean === null || table === null) {
  console.error('[check-c-batch8] 前置不满足：三件 dist 未齐；先跑 tsc -p app/tsconfig.build.json');
  process.exit(2);
}

const results = [];
const check = (name, ok) => results.push({ name, ok: Boolean(ok) });
const throws = (fn) => {
  try {
    fn();
    return false;
  } catch {
    return true;
  }
};

// ─────────── P1 · L5 观测量层（obs_） ───────────
/** 真判据：五层前缀表＝文档次序，L5 那一层是 obs_ 且**不注入**。 */
const P1 = (mod) => {
  const rows = mod?.PREFIX_LAYERS ?? [];
  const prefixes = rows.map((row) => row.prefix);
  const injected = rows.map((row) => row.injected);
  const l5 = mod?.OBSERVATIONAL_LAYER ?? {};
  return (
    JSON.stringify(prefixes) === JSON.stringify(['appr_', 'emo_', 'aff_', 'exp_', 'obs_']) &&
    JSON.stringify(injected) === JSON.stringify([false, true, true, true, false]) &&
    l5.prefix === 'obs_' &&
    l5.injected === false &&
    mod?.isObservational?.('obs_probe_rate') === true &&
    !mod?.isObservational?.('exp_sentence_length') &&
    mod?.isInjectedLayer?.('obs_probe_rate') === false &&
    mod?.isInjectedLayer?.('emo_joy') === true
  );
};
/** 负控制桩：观测量层被写成**可注入**（＝L5 那一层没落地的退化成形状）。 */
const stubObservationalInjected = {
  PREFIX_LAYERS: [
    { prefix: 'appr_', injected: false },
    { prefix: 'emo_', injected: true },
    { prefix: 'aff_', injected: true },
    { prefix: 'exp_', injected: true },
    { prefix: 'obs_', injected: true },
  ],
  OBSERVATIONAL_LAYER: { prefix: 'obs_', injected: true },
  isObservational: (id) => id.startsWith('obs_'),
  isInjectedLayer: (id) => id.startsWith('obs_') || id.startsWith('emo_'),
};

/** 真判据：「观测量不得进注入包」判据真出违例、断言器**真抛错**、非观测量 ⇒ null。 */
const P1b = (mod) => {
  const real = mod?.checkObservationalInjection?.('obs_probe_rate');
  return (
    real !== null &&
    real !== undefined &&
    typeof real.id === 'string' &&
    !throws(() => mod?.assertNoObservationalInjection?.([])) &&
    throws(() => mod?.assertNoObservationalInjection?.([real])) &&
    mod?.checkObservationalInjection?.('emo_joy') === null
  );
};
/** 负控制桩：一律「没有违例」＋断言器**不抛**（＝禁令没落地的退化成形状）。 */
const stubNoBan = {
  checkObservationalInjection: () => null,
  assertNoObservationalInjection: () => undefined,
};

// ─────────── P2 · 「表现」逐类含义与合格判据 ───────────
/** 真判据：三类含义／判据／读者＝文档表（L221–L233），处置表＝留／删／移到 obs_（L175–L179）。 */
const P2 = (mod) => {
  const specs = mod?.MEANING_SPECS ?? [];
  const rows = specs.map((row) => [row.family, row.slotMeaning, row.criterion, row.reader]);
  const wanted = [
    ['注入的', '给模型的指导 —— 高了低了该往哪走', '推不出来', 'AI'],
    ['派生的', '它被谁读 —— 没有消费者就是装饰', '有人读', '代码'],
    ['观测的', '可检查的行为 —— 怎么判定', '可计数 / 可二分', '人'],
  ];
  const dispo = (mod?.DISPOSITIONS ?? []).map((row) => row.handling);
  return (
    JSON.stringify(rows) === JSON.stringify(wanted) &&
    JSON.stringify(dispo) === JSON.stringify(['留', '删', '移到 obs_']) &&
    mod?.specFor?.('观测的')?.reader === '人' &&
    mod?.specFor?.('不存在的类') === null
  );
};
/** 负控制桩：三类被裁成一类、读者全空（＝三类重载没落地的退化成形状）。 */
const stubOneFamily = {
  MEANING_SPECS: [{ family: '注入的', slotMeaning: '', criterion: '推不出来', reader: '' }],
  DISPOSITIONS: [{ handling: '留' }],
  specFor: () => null,
};

/** 真判据：按**类别判据**判定——注入类「推不出来」、派生类「有人读」、观测类「可计数」；断言器真抛。 */
const P2b = (mod) => {
  const j = mod?.judgeRepresentation;
  return (
    j?.('注入的', { inferable: false })?.satisfied === true &&
    j?.('注入的', { inferable: true })?.satisfied === false &&
    j?.('派生的', { readerCount: 1 })?.satisfied === true &&
    j?.('派生的', { readerCount: 0 })?.satisfied === false &&
    j?.('观测的', { countable: true })?.satisfied === true &&
    j?.('观测的', { countable: false })?.satisfied === false &&
    j?.('不存在的类', {}) === null &&
    !throws(() => mod?.assertRepresentation?.(j('观测的', { countable: true }))) &&
    throws(() => mod?.assertRepresentation?.(j('观测的', { countable: false }))) &&
    throws(() => mod?.assertRepresentation?.(null))
  );
};
/** 负控制桩：一律判「合格」（＝三条判据失灵的退化成形状）。 */
const stubAlwaysSatisfied = {
  judgeRepresentation: (family) => ({ family, criterion: '', satisfied: true, reason: '' }),
  assertRepresentation: () => undefined,
};

// ─────────── P3 · 四类机器可查的检查 ───────────
const shape = (over = {}) => ({ id: 'x', isDerived: false, isInitialized: false, writtenBy: null, dependsOn: [], consumers: ['reader'], ...over });
/** 真判据：四类各出各的违例（含「它挡住什么」那半句原样）、干净的形状一条都不出。 */
const P3 = (mod) => {
  const v1 = mod?.checkDerivedNotWritten?.(shape({ isDerived: true, writtenBy: '运行时' }));
  const v2a = mod?.checkNoDependencyCycle?.(shape({ dependsOn: ['x'] }));
  const v2b = mod?.checkNoDependencyCycle?.(shape({ id: 'a', dependsOn: ['b'] }), { b: ['a'] });
  const v3 = mod?.checkHasConsumer?.(shape({ consumers: [] }));
  const v4 = mod?.checkInitializedOnly?.(shape({ isInitialized: true, writtenBy: '运行时' }));
  const clean =
    mod?.checkDerivedNotWritten?.(shape({ isInitialized: true, writtenBy: '初始化' })) === null &&
    mod?.checkNoDependencyCycle?.(shape({ dependsOn: ['p', 'q'] })) === null &&
    mod?.checkHasConsumer?.(shape()) === null &&
    mod?.checkInitializedOnly?.(shape({ isInitialized: true, writtenBy: '初始化' })) === null;
  return (
    v1?.check === '一' &&
    v1?.why.includes('派生量出现在等号左边') &&
    v2a?.check === '二' &&
    v2b?.check === '二' &&
    v3?.check === '三' &&
    v3?.why.includes('它挡住什么：装饰量') &&
    v4?.check === '四' &&
    v4?.why.includes('运行时偷改出厂设定') &&
    clean === true
  );
};
/** 负控制桩：四类检查一律「没有违例」（＝四类检查没落地的退化成形状）。 */
const stubNeverViolates = {
  checkDerivedNotWritten: () => null,
  checkNoDependencyCycle: () => null,
  checkHasConsumer: () => null,
  checkInitializedOnly: () => null,
};

/** 真判据：四类分别能真拦（逐条断言器抛错）、形状干净时不抛、具名 id 与出处都在场。 */
const P3b = (mod) => {
  const rows =
    mod?.tableViolations?.(
      [
        shape({ id: 'd_written', isDerived: true, writtenBy: '运行时' }),
        shape({ id: 'd_cycle', dependsOn: ['mid'] }),
        shape({ id: 'no_reader', consumers: [] }),
        shape({ id: 'i_runtime', isInitialized: true, writtenBy: '运行时' }),
      ],
      { mid: ['d_cycle'] },
    ) ?? [];
  const checks = rows.map((row) => row.check).sort();
  return (
    // `.sort()` 是默认字典序（中文按码点）⇒ 期望值按同一口径写，不按「一/二/三/四」的书写序。
    JSON.stringify(checks) === JSON.stringify(['一', '三', '二', '四']) &&
    rows.length === 4 &&
    rows.every((row) => typeof row.source === 'string' && row.source.includes('变量关系表')) &&
    mod?.tableViolations?.([shape({ id: 'ok' })])?.length === 0 &&
    !throws(() => mod?.assertTableInvariants?.([])) &&
    throws(() => mod?.assertTableInvariants?.(rows))
  );
};
/** 负控制桩：表恒为空＋断言器不抛（＝四类检查失灵的退化成形状）。 */
const stubEmptyTable = {
  tableViolations: () => [],
  assertTableInvariants: () => undefined,
};

// ─────────── 汇总 ───────────
// 形状：{ 名, 判据, 真模块, 错形状桩 } —— 真模块过、桩必须不过（否则该判据无检测力）
const pairs = [
  ['P1 五层前缀表＝文档次序；L5 obs_ 不注入', P1, obs, stubObservationalInjected],
  ['P1b 观测量进注入包 ⇒ 违例；断言器真抛错；非观测量 ⇒ null', P1b, obs, stubNoBan],
  ['P2 三类「表现」含义／判据／读者 ＝ 文档表', P2, mean, stubOneFamily],
  ['P2b 三类判据分别判定；断言器真抛错', P2b, mean, stubAlwaysSatisfied],
  ['P3 四类检查各出各的违例（含「挡住什么」原样句）', P3, table, stubNeverViolates],
  ['P3b 四类检查齐出＋断言器真抛错＋出处在场', P3b, table, stubEmptyTable],
];
for (const [name, real, mod, stub] of pairs) {
  check(`${name}｜真模块`, real(mod));
  check(`${name}｜负控制（同判据喂错形状桩 ⇒ 必须 false）`, !real(stub));
}

const failed = results.filter((row) => !row.ok);
for (const row of results) console.log(`${row.ok ? 'PASS' : 'FAIL'} ${row.name}`);
console.log(`[check-c-batch8] ${results.length - failed.length}/${results.length} 通过`);
process.exit(failed.length === 0 ? 0 : 1);
