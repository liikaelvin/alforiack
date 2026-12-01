#!/usr/bin/env node
/**
 * app/selfcheck/check-batch-memory.mjs —— **成批推进：memory 模块「部分实现」5 条的判据**（单进程；只读；零写盘）
 *
 * ## 判据即脚本（`team/spec-datum-discipline.md` §11）
 * 本脚本**就是判据清单**：`check(<判据项>, <断言 id>, ok)` 的第一参数即清单来源，末尾按项汇总打印。
 * **不存在第二份文字清单**；报告里只写「跑这条命令＋退出码三态」。
 *
 * ## 覆盖的 5 条（主表 MEM 片 `︱P` 行，逐行可回 `design-code-pending-master.md`）
 * | 判据项 | 主表条目 | 本条所判 |
 * |---|---|---|
 * | E1 | `L204~L215︱P｜存储九个字段` | 字段表 ⇄ 存储记录宿主的**对齐与三态**（含**4 项无宿主**的如实读数） |
 * | E2 | `L252~L254︱P｜基础激活 B_i = ln(Σ t_j^(-d))` | 幂律式独立复算＋检索排序确实走幂律＋`d` 缺 ⇒ 未定 |
 * | E3 | `L266~L272︱P｜检索概率 sigmoid 公式` | sigmoid 独立复算＋整库概率读数排序＋`s` 缺/非正的处理 |
 * | E4 | `L307~L312︱P｜艾宾浩斯四点` | 四点查值＋`1 周`后平尾＋中间/首点前未定＋**形状句可执行判据** |
 * | E5 | `L361~L367︱P｜巩固三触发` | 判定**接到**巩固写点：触发⇒写；不触发⇒库原样＋原因 |
 *
 * ## 负控制（人为破坏必红；没响 ⇒ 判据作废，退出码 2）
 * 12 条，逐条见 `nc(...)`；每条的 `ok` 都是「破坏样本**确实**被拒/被识破」。
 *
 * 退出码：0 全通过 · 1 有 FAIL · 2 前置不满足或负控制未响。
 */

const DIST = new URL('../../dist/', import.meta.url);
const APP = new URL('../../', import.meta.url);
const ROOT = new URL('../../../', import.meta.url);
const { readFileSync } = await import('node:fs');

let mods;
try {
  mods = {
    hosts: await import(new URL('core/memory/field-hosts.js', DIST).href),
    prob: await import(new URL('core/memory/retrieval-probability.js', DIST).href),
    retention: await import(new URL('core/memory/ebbinghaus-retention.js', DIST).href),
    wiring: await import(new URL('core/memory/consolidation-wiring.js', DIST).href),
    lib: await import(new URL('core/memory/library.js', DIST).href),
    act: await import(new URL('core/memory/activation.js', DIST).href),
    schema: await import(new URL('core/memory/schema.js', DIST).href),
    triggers: await import(new URL('core/memory/consolidation-triggers.js', DIST).href),
  };
} catch (error) {
  console.error(`[check-batch-memory] 前置不满足：无法加载 dist（${String(error?.message ?? error)}）；先跑 tsc -p app/tsconfig.build.json`);
  process.exit(2);
}

const ITEMS = {
  E1: '九字段 ⇄ 存储记录宿主：表对齐、三态分列、4 项无宿主如实读数',
  E2: '基础激活＝幂律 ln(Σ t_j^(-d))：独立复算、检索排序走幂律、d 缺＝未定',
  E3: '检索概率＝sigmoid：独立复算、整库读数降序、s 缺/非正的处理',
  E4: '艾宾浩斯四点：查值、1 周后平尾、其余未定、形状句可执行判据',
  E5: '三触发接到巩固写点：触发⇒写、不触发⇒库原样＋原因',
  E0: '清单自身：条数、id 唯一、每项非空、断言可回读',
};

const results = [];
const perItem = new Map(Object.keys(ITEMS).map((key) => [key, 0]));
const ids = new Set();
const ncFailures = [];
let ncCount = 0;
let failed = 0;

const check = (item, id, ok, detail = '') => {
  if (!(item in ITEMS)) throw new Error(`断言 ${id} 登记到未声明判据项 ${item}`);
  if (ids.has(id)) throw new Error(`断言 id 重复:${id}`);
  ids.add(id);
  perItem.set(item, (perItem.get(item) ?? 0) + 1);
  results.push(`${ok ? 'PASS' : 'FAIL'} ${id} ${detail}`.trim());
  if (!ok) failed += 1;
};
/** 负控制：`ok` 必须为「破坏样本被拒/被识破」；不成立 ⇒ 判据作废（退出码 2）。 */
const nc = (item, id, ok, detail = '') => {
  ncCount += 1;
  check(item, `NC${String(ncCount)} ${id}`, ok, detail);
  if (!ok) ncFailures.push(id);
};
const throwsWith = (fn, needle) => {
  try {
    fn();
    return `未抛错(期望含「${needle}」)`;
  } catch (error) {
    const text = String(error?.message ?? error);
    return text.includes(needle) ? '' : `抛错文本不含「${needle}」:${text}`;
  }
};
const noThrow = (fn) => {
  try {
    fn();
    return '';
  } catch (error) {
    return `意外抛错:${String(error?.message ?? error)}`;
  }
};
const near = (left, right, eps = 1e-12) => Math.abs(left - right) <= eps;

const { FIELD_HOSTS, assertFieldHostTable, judgeFragmentHosts, FRAGMENT_HOST_CONTRACT_NOTE } = mods.hosts;
const { retrievalProbabilities } = mods.prob;
const { RETENTION_DOMAIN, RETENTION_TAIL_RULE, retentionAt, retentionShapeViolations } = mods.retention;
const { consolidateOnTrigger } = mods.wiring;
const { writeMemory, retrieve, retrievalProbability, THRESHOLD_KIND } = mods.lib;
const { activationAt } = mods.act;
const { MEMORY_FRAGMENT_FIELDS, MEMORY_FRAGMENT_FIELD_NAMES } = mods.schema;

const CONFIG = { retrievalThreshold: 0, initialActivation: 0.1, activationDecayExponent: 0.5, usageBoost: 0, retrievalNoiseS: 1 };
const AT = 7200;
const LIB = writeMemory([], { id: 'm1', text: '雨里的对话', atEpochSeconds: 0, memoryType: '情景', importance: 0.5, associationTags: ['雨', '对话'] }, CONFIG);

// ───────────────────────── E1 · 九字段 ⇄ 宿主 ─────────────────────────
const hostNames = FIELD_HOSTS.map((row) => row.field);
check('E1', 'P1 投影表与 schema 表同序同集合', FIELD_HOSTS.length === MEMORY_FRAGMENT_FIELDS.length && hostNames.join('/') === MEMORY_FRAGMENT_FIELD_NAMES.join('/'), `len=${String(FIELD_HOSTS.length)}`);
check('E1', 'P2 assertFieldHostTable 不抛', noThrow(() => assertFieldHostTable()) === '', 'no-throw');
const missingHosts = FIELD_HOSTS.filter((row) => row.hostKey === null).map((row) => row.field);
check('E1', 'P3 无宿主项恰 4 条且逐字同名', missingHosts.join('/') === '情感标签/情感强度/遗忘度/巩固级别', missingHosts.join('/'));
const report = judgeFragmentHosts(LIB[0]);
check('E1', 'P4 有宿主 6 项且本条全带值', report.hosted.length === 6 && report.hosted.every((row) => row.hasValue), report.hosted.map((row) => `${row.field}→${row.hostKey}`).join(','));
check('E1', 'P5 未带值分列（不是无宿主）', report.hostedWithoutValue.length === 0 && report.missingHosts.length === 4, `without=${report.hostedWithoutValue.length} missing=${report.missingHosts.length}`);
const stripped = { ...LIB[0], activation: undefined };
const strippedReport = judgeFragmentHosts(stripped);
check('E1', 'P6 值被删 ⇒ 进 hostedWithoutValue', strippedReport.hostedWithoutValue.join('/') === '激活值', strippedReport.hostedWithoutValue.join('/'));
check('E1', 'P7 依据声明非空', FRAGMENT_HOST_CONTRACT_NOTE.length > 20, `len=${String(FRAGMENT_HOST_CONTRACT_NOTE.length)}`);
const memoryTypes = readFileSync(new URL('src/types/memory.ts', APP), 'utf8');
const entryBlock = memoryTypes.split('export interface MemoryEntry {')[1]?.split('\n}')[0] ?? '';
const declared = [...entryBlock.matchAll(/^\s*readonly\s+([A-Za-z_][A-Za-z0-9_]*)\??:/gmu)].map((match) => match[1]);
const hostKeys = FIELD_HOSTS.filter((row) => row.hostKey !== null).map((row) => row.hostKey);
const extra = declared.filter((key) => !hostKeys.includes(key));
check('E1', 'P8 宿主键 ⊆ MemoryEntry 声明键', hostKeys.every((key) => declared.includes(key)), `declared=${declared.join(',')}`);
check('E1', 'P9 MemoryEntry 多出的键恰为 5 个非九字段键', extra.sort().join('/') === 'id/lastUsedAtEpochSeconds/retentionCeiling/useCount/useEpochSeconds', extra.join('/'));
nc('E1', '投影表少一行必报', throwsWith(() => assertFieldHostTable(FIELD_HOSTS.slice(0, -1)), '同序同集合') === '', 'slice(-1)');
nc('E1', '宿主键空串必报', throwsWith(() => assertFieldHostTable(FIELD_HOSTS.map((row) => (row.field === '内容' ? { ...row, hostKey: '' } : row))), '不得为空串') === '', 'hostKey=""');
nc('E1', '无宿主却不写原因必报', throwsWith(() => assertFieldHostTable(FIELD_HOSTS.map((row) => (row.hostKey === null ? { ...row, missingHostReason: null } : row))), '必须写明缺什么') === '', 'reason=null');

// ───────────────────────── E2 · 基础激活（幂律） ─────────────────────────
const twoUses = { useEpochSeconds: [0, 3600], activation: 0.1 };
const power = activationAt(twoUses, AT, CONFIG);
const independent = Math.log(Math.pow(2, -0.5) + Math.pow(1, -0.5));
check('E2', 'P1 幂律式独立复算一致', power.status === 'resolved' && near(power.value, independent), `got=${String(power.status === 'resolved' ? power.value : power.reason)} want=${String(independent)}`);
const oneUse = activationAt({ useEpochSeconds: [0], activation: 0.1 }, AT, CONFIG);
check('E2', 'P2 用法更多 ⇒ 激活值更高', power.status === 'resolved' && oneUse.status === 'resolved' && power.value > oneUse.value, `${String(oneUse.value)} < ${String(power.value)}`);
const noExponent = activationAt(twoUses, AT, { initialActivation: 0.1, usageBoost: 0 });
check('E2', 'P3 d 缺 ⇒ undetermined（不顶 0、不换公式）', noExponent.status === 'undetermined', noExponent.status === 'undetermined' ? 'undetermined' : 'resolved');
const lib2 = [writeMemory([], { id: 'b', text: 'b', atEpochSeconds: 0 }, CONFIG)[0], writeMemory([], { id: 'a', text: 'a', atEpochSeconds: 3600 }, CONFIG)[0]];
const CONFIG_RETRIEVE = { ...CONFIG, retrievalThreshold: -2 };
const recalled = retrieve(lib2, AT, CONFIG_RETRIEVE).recalled;
const recomputed = recalled.map((row) => activationAt(lib2.find((entry) => entry.id === row.id), AT, CONFIG).value);
// 独立算期望次序：a 的用法时刻距今 1h ⇒ ln(1)=0；b 距今 2h ⇒ ln(2^-0.5)<0 ⇒ 降序应为 a 在前。
const expectedOrder = ['a', 'b'];
check('E2', 'P4 检索排序＝幂律降序（逐条复算）', recalled.map((row) => row.id).join('/') === expectedOrder.join('/') && recalled.every((row, index) => near(row.activation, recomputed[index])), recalled.map((row) => `${row.id}:${String(row.activation)}`).join(','));
const exponential = 0.1 * Math.pow(0.5, AT / 3600 / (3600 / 3600));
nc('E2', '旧式指数半衰 ≠ 幂律（公式确实换了）', power.status === 'resolved' && Math.abs(exponential - power.value) > 0.1, `exp=${String(exponential)} pow=${String(power.status === 'resolved' ? power.value : NaN)}`);
nc('E2', '未来/同刻使用时刻必报', throwsWith(() => activationAt({ useEpochSeconds: [AT], activation: 0.1 }, 0, CONFIG), '必须为正') === '', 'future use');

// ───────────────────────── E3 · 检索概率（sigmoid） ─────────────────────────
const formula = (a, tau, s) => 1 / (1 + Math.exp((tau - a) / s));
const samples = [[-1.5, 0, 1], [0, 0, 1], [2.25, 0.5, 0.75]];
check('E3', 'P1 sigmoid 独立复算一致', samples.every(([a, tau, s]) => {
  const got = retrievalProbability(a, { retrievalThreshold: tau, retrievalNoiseS: s });
  return got.status === 'resolved' && near(got.value, formula(a, tau, s), 1e-12);
}), samples.map(([a, tau, s]) => String(formula(a, tau, s))).join('/'));
const lowP = retrievalProbability(-1, CONFIG);
const highP = retrievalProbability(1, CONFIG);
check('E3', 'P2 对 A 单调递增', lowP.status === 'resolved' && highP.status === 'resolved' && highP.value > lowP.value, `${String(lowP.value)} < ${String(highP.value)}`);
const probLib = [writeMemory([], { id: 'old', text: 'old', atEpochSeconds: 0 }, CONFIG)[0], writeMemory([], { id: 'new', text: 'new', atEpochSeconds: 3600 }, CONFIG)[0]];
const probs = retrievalProbabilities(probLib, AT, CONFIG);
check('E3', 'P3 整库读数已定且降序', probs.status === 'resolved' && probs.value.rows.length === 2 && probs.value.rows[0].probability >= probs.value.rows[1].probability, probs.status === 'resolved' ? probs.value.rows.map((row) => `${row.id}:${row.probability.toFixed(6)}`).join(',') : probs.reason);
check('E3', 'P4 逐条概率＝式子的值', probs.status === 'resolved' && probs.value.rows.every((row) => near(row.probability, formula(row.activation, CONFIG.retrievalThreshold, CONFIG.retrievalNoiseS), 1e-12)), 'recompute');
check('E3', 'P5 阈值性质声明随产出', probs.status === 'resolved' && probs.value.thresholdKind === THRESHOLD_KIND && probs.value.thresholdKind.includes('非产品数值'), THRESHOLD_KIND.slice(0, 18));
const noS = retrievalProbabilities(probLib, AT, { retrievalThreshold: 0, activationDecayExponent: 0.5 });
check('E3', 'P6 s 缺 ⇒ 整库 undetermined', noS.status === 'undetermined' && noS.reason.includes('τ／s'), noS.status);
nc('E3', 's=0 必报（式子无意义）', throwsWith(() => retrievalProbability(0, { retrievalThreshold: 0, retrievalNoiseS: 0 }), '噪声参数 s 必须为正') === '', 's=0');
nc('E3', 's 未传必报未定（不顶默认值）', retrievalProbability(0, { retrievalThreshold: 0 }).status === 'undetermined', 'no-s');

// ───────────────────────── E4 · 艾宾浩斯四点 ─────────────────────────
const domainMinutes = RETENTION_DOMAIN.map((point) => point.minutes).join('/');
const domainRetained = RETENTION_DOMAIN.map((point) => point.retained).join('/');
check('E4', 'P1 四点分钟数＝单位换算（20/60/1440/10080）', domainMinutes === '20/60/1440/10080', domainMinutes);
check('E4', 'P2 四点保留率＝资产字面（58/44.2/33.7/25）', domainRetained === '58/44.2/33.7/25', domainRetained);
check('E4', 'P3 恰在四点 ⇒ 逐点查值', RETENTION_DOMAIN.every((point) => {
  const got = retentionAt(point.minutes);
  return got.status === 'resolved' && near(got.value, point.retained);
}), domainRetained);
const tail = retentionAt(10080 * 4);
check('E4', 'P4 1 周后平尾（L306 保持水平）', tail.status === 'resolved' && near(tail.value, 25) && RETENTION_TAIL_RULE.length > 10, tail.status === 'resolved' ? String(tail.value) : tail.reason);
check('E4', 'P5 两点之间 ⇒ undetermined（插值未载）', retentionAt(30).status === 'undetermined', retentionAt(30).status);
check('E4', 'P6 首点之前 ⇒ undetermined', retentionAt(10).status === 'undetermined', retentionAt(10).status);
check('E4', 'P7 真表 0 条形状违例', retentionShapeViolations(RETENTION_DOMAIN).length === 0, `violations=${JSON.stringify(retentionShapeViolations(RETENTION_DOMAIN))}`);
nc('E4', '负时长必报', throwsWith(() => retentionAt(-1), '不得为负') === '', 't=-1');
nc('E4', '非数必报', throwsWith(() => retentionAt('20'), '必须是有限数') === '', "t='20'");
const reversedShape = [{ minutes: 20, retained: 80 }, { minutes: 60, retained: 79 }, { minutes: 1440, retained: 25 }];
nc('E4', '形状反了（起初最慢）必报', retentionShapeViolations(reversedShape).some((line) => line.includes('相反')), String(retentionShapeViolations(reversedShape).length));
nc('E4', '保留率回升必报', retentionShapeViolations([{ minutes: 20, retained: 58 }, { minutes: 60, retained: 60 }]).some((line) => line.includes('回升')), 'up');

// ───────────────────────── E5 · 三触发接到写点 ─────────────────────────
const base = writeMemory([], { id: 'c1', text: 'c1', atEpochSeconds: 0 }, CONFIG);
const notTriggered = consolidateOnTrigger(base, { entryId: 'c1', atEpochSeconds: AT, signals: { emotionalIntensity: 7 }, level: '普通' });
check('E5', 'P1 未触发 ⇒ 不写库、不清零、给原因', notTriggered.consolidation === null && notTriggered.library === base && notTriggered.library[0].retentionCeiling === undefined && typeof notTriggered.skippedReason === 'string', String(notTriggered.skippedReason).slice(0, 24));
const byIntensity = consolidateOnTrigger(base, { entryId: 'c1', atEpochSeconds: AT, signals: { emotionalIntensity: 8 }, level: '普通' });
check('E5', 'P2 情感强度≥8 ⇒ 写上限并留判定读数', byIntensity.consolidation !== null && byIntensity.consolidation.ceilingAfter === 100 && byIntensity.triggers.matchedConditions.includes('情感强度'), `ceiling=${String(byIntensity.consolidation?.ceilingAfter)}`);
const byRounds = consolidateOnTrigger(base, { entryId: 'c1', atEpochSeconds: AT, signals: { consecutiveRetrievalRounds: 3 }, level: '重要' });
check('E5', 'P3 连续 3 轮触发（2 轮不触发）', byRounds.consolidation?.ceilingAfter === 60 && consolidateOnTrigger(base, { entryId: 'c1', atEpochSeconds: AT, signals: { consecutiveRetrievalRounds: 2 }, level: '重要' }).consolidation === null, 'rounds');
const byMark = consolidateOnTrigger(base, { entryId: 'c1', atEpochSeconds: AT, signals: { explicitMark: '//记住' }, level: '核心' });
check('E5', 'P4 显式标记 //记住 触发', byMark.consolidation?.ceilingAfter === 20, `ceiling=${String(byMark.consolidation?.ceilingAfter)}`);
const blank = consolidateOnTrigger(base, { entryId: 'c1', atEpochSeconds: AT, signals: {} });
check('E5', 'P5 三条件全缺 ⇒ 未触发且三项未判', blank.triggers.triggered === false && blank.triggers.unjudgedConditions.length === 3, blank.triggers.unjudgedConditions.join('/'));
check('E5', 'P6 写点未定分支：η 缺 ⇒ 下压量 undetermined', byIntensity.consolidation?.afterRetrieval.status === 'undetermined', byIntensity.consolidation?.afterRetrieval.status ?? 'null');
nc('E5', '不存在的 id 必报', throwsWith(() => consolidateOnTrigger(base, { entryId: 'nope', atEpochSeconds: AT, signals: { emotionalIntensity: 8 }, level: '普通' }), '记忆库中没有') === '', 'nope');
nc('E5', '只降不升（核心→普通）必报', throwsWith(() => consolidateOnTrigger(byMark.library, { entryId: 'c1', atEpochSeconds: AT, signals: { emotionalIntensity: 8 }, level: '普通' }), '只降不升') === '', 'cap up');
nc('E5', '显式标记不是原样字面必报', throwsWith(() => consolidateOnTrigger(base, { entryId: 'c1', atEpochSeconds: AT, signals: { explicitMark: '记住' } }), '只认原样字面') === '', '记住');

// ───────────────────────── E0 · 清单自身 ─────────────────────────
check('E0', 'P1 断言条数 ≥ 35', results.length >= 35, `count=${String(results.length)}`);
check('E0', 'P2 五项判据各自断言 ≥ 4 条', ['E1', 'E2', 'E3', 'E4', 'E5'].every((key) => (perItem.get(key) ?? 0) >= 4), [...perItem].map(([key, value]) => `${key}:${String(value)}`).join(' '));
check('E0', 'P3 负控制 ≥ 2 条', ncCount >= 2, `nc=${String(ncCount)}`);
check('E0', 'P4 所有断言 id 唯一', ids.size === results.length, `ids=${String(ids.size)}`);

const ncout = ncFailures.length === 0 ? `负控制全部真报错（${String(ncCount)}/${String(ncCount)}）` : `负控制未响:${ncFailures.join(',')} ⇒ 判据作废`;
console.log(results.join('\n'));
console.log(`[check-batch-memory] ${failed === 0 && ncFailures.length === 0 ? `PASS ${String(results.length)}/${String(results.length)}` : `FAIL ${String(failed)} 条`} ｜ 判据项 ${[...perItem].map(([key, value]) => `${key}=${String(value)}`).join(' ')} ｜ ${ncout}`);
if (ncFailures.length > 0) process.exit(2);
process.exit(failed === 0 ? 0 : 1);
