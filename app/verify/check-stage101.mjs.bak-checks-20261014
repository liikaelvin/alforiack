#!/usr/bin/env node
/**
 * app/verify/check-stage101.mjs —— task-101 复验（结构 ＋ 计数口径 ＋ 档位；verifier 自写；单进程）
 * 五条必核 ＋ 三条负控制。R-009 先断条数。
 *
 * ## R-031 登记（`task-176` 第⑩项；**改前 → 改后**；**只让"事实变了、期望数值跟随"，判据形态一个字未改**）
 * - **改前**：本仪器按 **29 项参数表**写成 —— ①a 断言 `params.length === 29`、②a 断言 `INITIAL_PARAM_COUNT === 29`、
 *   ②c 断言三处 `_counts.initialParamCount === 29`、②b 的详情串写"29 项中"、GUARD 串写"29 项清单解析"。
 * - **改后**：参数表 **29 → 31**（`task-164`：附录 §3 的 29 项 ＋ 世界两维枚举 `env_nature`／`env_civ` 2 项）
 *   ⇒ 上述四处期望数**跟随为 31**（①a／②a／②c×3／②b 详情串／GUARD 串）；
 *   **②b 的判定式本身未动**（仍是 `number-cell=28` ＋ `rule=1` ＋ `hasNumberedCell=true` 恰 28 —— 这三项**不受 +2 影响**）。
 * - **口径**：②a 的 `NUMBERED_PARAM_COUNT === 28`、②d 的 `29 + 3 = 32` **不动**（那是"由档案推演／有编号项"两个**不同集合**，
 *   见 `core/compile/scope.ts` 注释；世界两维既非有编号项、也非由档案推演）。
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';

const HERE = dirname(fileURLToPath(import.meta.url));
const APP = resolve(HERE, '..');
const require2 = createRequire(import.meta.url);
const sha = (p) => createHash('sha256').update(readFileSync(p)).digest('hex');
const fails = []; const notes = [];
const report = (id, ok, detail) => { if (!ok) fails.push(id); console.log((ok ? 'PASS  ' : 'FAIL  ') + id + '  —  ' + detail); };
const note = (id, d) => { notes.push(id); console.log('NOTE  ' + id + '  —  ' + d); };

const P = JSON.parse(readFileSync(join(APP, 'data', 'parameters.json'), 'utf8'));
const V = JSON.parse(readFileSync(join(APP, 'data', 'values-g012-approved.json'), 'utf8'));
const Q = JSON.parse(readFileSync(join(APP, 'data', 'stage97-q004.json'), 'utf8'));
const params = P.parameters ?? P;
const scope = require2(join(APP, 'dist', 'core', 'compile', 'scope.js'));
if (!Array.isArray(params) || params.length === 0 || !V.ranges) { console.log('INVALID  task-101 复核 — 解析 0 条 ⇒ 该轮判定为【无效】(R-009)'); process.exit(1); }
console.log('GUARD    参数表清单解析=' + params.length + ' 条；ranges=' + V.ranges.length + '；rules=' + (V.rules ?? []).length + ' ⇒ 该轮有效');

// ── ① aff_drift_band 结构 ──
const d = params.find((x) => x.id === 'aff_drift_band');
const inRules = (V.rules ?? []).find((x) => x.parameterId === 'aff_drift_band');
const inRanges = (V.ranges ?? []).some((x) => x.parameterId === 'aff_drift_band');
console.log('      注册表条目：' + JSON.stringify({ kind: d?.kind, hasNumberedCell: d?.hasNumberedCell, ruleSource: d?.ruleSource }));
console.log('      values.rules 条目：' + JSON.stringify({ value: inRules?.value, tier: inRules?.tier, tierApplicable: inRules?.tierApplicable, ruleSource: inRules?.ruleSource }));
report('①a `aff_drift_band` **仍在参数表内（31 项）**（未移除）', d !== undefined && params.length === 31, '在册=' + (d !== undefined) + '；项数=' + params.length);
report('①b 已**不是数值格**：`kind=\'rule\'`／`hasNumberedCell=false`／**无 `value` 字段**',
  d?.kind === 'rule' && d?.hasNumberedCell === false && !('value' in (d ?? {})), 'kind=' + d?.kind + '；hasNumberedCell=' + d?.hasNumberedCell + '；含 value=' + ('value' in (d ?? {})));
report('①c 带**节号出处** `参数清单 §6.2`（注册表与 values 两处）',
  /§6\.2/.test(d?.ruleSource ?? '') && /§6\.2/.test(inRules?.ruleSource ?? ''),
  'registry=' + d?.ruleSource + '；values=' + inRules?.ruleSource);
report('①d values 侧：**已从 `ranges` 移出**、单列进 `rules`，`value=null`／`tier=null`／`tierApplicable=false`',
  !inRanges && inRules !== undefined && inRules.value === null && inRules.tier === null && inRules.tierApplicable === false,
  'inRanges=' + inRanges + '；inRules=' + (inRules !== undefined) + '；tier=' + inRules?.tier);

// ── ② 计数口径 29 / 28 ──
console.log('      scope：INITIAL_PARAM_COUNT=' + scope.INITIAL_PARAM_COUNT + '；NUMBERED_PARAM_COUNT=' + scope.NUMBERED_PARAM_COUNT + '；RULE_PARAM_IDS=' + JSON.stringify(scope.RULE_PARAM_IDS) + '；PRODUCTION_COUNT=' + scope.PRODUCTION_COUNT + '；自洽=' + scope.countsAreConsistent());
const kinds = params.reduce((a, x) => { a[x.kind] = (a[x.kind] ?? 0) + 1; return a; }, {});
const numbered = params.filter((x) => x.hasNumberedCell === true).length;
report('②a 常量已分开：`INITIAL_PARAM_COUNT=31`（项数）／`NUMBERED_PARAM_COUNT=28`（有 `#NN`）／`RULE_PARAM_IDS=[aff_drift_band]`',
  scope.INITIAL_PARAM_COUNT === 31 && scope.NUMBERED_PARAM_COUNT === 28 && JSON.stringify(scope.RULE_PARAM_IDS) === '["aff_drift_band"]',
  '31/' + scope.NUMBERED_PARAM_COUNT);
report('②b 与数据一致：31 项中 `number-cell=28`＋`rule=1`（枚举 2 项不属这两类），`hasNumberedCell=true` 恰 **28**',
  kinds['number-cell'] === 28 && kinds.rule === 1 && numbered === 28, JSON.stringify(kinds) + '；numbered=' + numbered);
report('②c 三处 `_counts` 齐（parameters／values／stage97）且均为 31＋28',
  P._counts?.initialParamCount === 31 && P._counts?.numberedParamCount === 28
  && V._counts?.initialParamCount === 31 && V._counts?.numberedParamCount === 28
  && Q.counts?.initialParamCount === 31 && Q.counts?.numberedParamCount === 28, '三处齐');
report('②d 既有口径未动：`由档案推演(29) + 框架常数(3) = 口径(32)` 自洽', scope.countsAreConsistent() === true && scope.PRODUCTION_COUNT === 32 && scope.DERIVED_FROM_ARCHIVE_COUNT === 29, '29+3=32 ✓');
// 改动点清单（我方扫描：谁在用 29/INITIAL_PARAM_COUNT，是否可能被当作"有编号项"）
const hits = [];
(function w(dir) { for (const n of readdirSync(dir)) { const p = join(dir, n); const s = statSync(p);
  if (s.isDirectory()) { if (n !== 'node_modules' && n !== 'dist') w(p); }
  else if (/\.(ts|json|mjs)$/.test(n)) {
    readFileSync(p, 'utf8').split('\n').forEach((l, i) => { if (/INITIAL_PARAM_COUNT|numberedParamCount|NUMBERED_PARAM_COUNT/.test(l)) hits.push(p.slice(APP.length + 1) + ':' + (i + 1)); });
  } } })(join(APP, 'src'));
hits.push(...(() => { const out = []; for (const f of ['data/parameters.json', 'data/values-g012-approved.json', 'data/stage97-q004.json']) {
  readFileSync(join(APP, f), 'utf8').split('\n').forEach((l, i) => { if (/_counts|numberedParamCount|initialParamCount/.test(l)) out.push(f + ':' + (i + 1)); }); } return out; })());
console.log('      ② 改动点清单（我方扫描，共 ' + hits.length + ' 处）：' + hits.slice(0, 8).join(' / ') + (hits.length > 8 ? ' …' : ''));
report('②e 改动点清单已列出（逐处可定位）', hits.length >= 6, hits.length + ' 处');

// ── ③ tier 对象 ＋ 档位 ──
const tm = V.tierMeaning ?? '';
console.log('      tierMeaning=' + tm.slice(0, 96));
report('③a **`tier` 对象已写明**＝「值域项」，并明说**不是「默认值」的档**、两者不得共用一个 `tier`',
  /值域项/.test(tm) && /不是.{0,4}默认值/.test(tm) && /不得共用/.test(tm), 'ok');
const byId = new Map((V.ranges ?? []).map((x) => [x.parameterId, x]));
report('③b `emo_joy`／`aff_intimacy` ＝ **②**（值域有据）',
  byId.get('emo_joy')?.tier === '②' && byId.get('aff_intimacy')?.tier === '②',
  JSON.stringify((V.ranges ?? []).map((x) => x.parameterId + ':' + x.tier)));

// ── ④ 新机检口径（逐条）──
const DOC_L = /(变量列表|术语表|参数清单|初始化清单|变量关系表|档案编译规范|人格分类|施工部署)[^\n]*L\d+/;
const okForm = (x) => DOC_L.test(x.rangeSource ?? '') || (/团队构造 · 文档未载/.test(x.rangeSource ?? '') && typeof (x.teamConstructed?.definedBy) === 'string' && typeof (x.teamConstructed?.basis) === 'string' && (x.teamConstructed.basis ?? '').trim() !== '');
const all = [...(V.ranges ?? []), ...(V.rules ?? [])];
const bad = all.filter((x) => !okForm(x)).map((x) => x.parameterId);
console.log('      ④ 逐条：' + all.map((x) => x.parameterId + '⇒' + (okForm(x) ? '合规' : '不合规')).join(' / '));
report('④ 值域出处**逐条**满足冻结口径（文档名＋`L`行号 ／ 团队构造·文档未载＋`definedBy`＋`basis`）', bad.length === 0, bad.length === 0 ? all.length + '/' + all.length + ' 合规' : '不合规：' + bad.join(','));

// ── ⑤ 边界 ──
const EXPECT = { 'src/core/diary/library.ts': '144049da99c3a3c3b285d3dbbea25b45a1515aa5c3c4c1a3411e131f7830de6e', 'src/core/memory/library.ts': 'dd84f08ea1831511aed68430b3ca4ed2aa3c49f4980097e8ad4c75c15d8f3863' };
const diffs = Object.keys(EXPECT).filter((rel) => sha(join(APP, rel)) !== EXPECT[rel]);
report('⑤ 判定逻辑哈希**逐项**未变', diffs.length === 0, diffs.length === 0 ? '两个文件均相同' : diffs.join(','));

// ── 负控制（三条）──
const judgeTierMeaning = (v) => /值域项/.test(v ?? '') && /不是.{0,4}默认值/.test(v ?? '');
report('NC-a **`tier` 对象未写明** ⇒ 报出', judgeTierMeaning('') === false && judgeTierMeaning('tier 的档位') === false && judgeTierMeaning(tm) === true, 'ok');
const consistent = (x) => !(x.tier === '③' && DOC_L.test(x.rangeSource ?? ''));
report('NC-b **把值域有据的项标 ③** ⇒ 报出', consistent({ tier: '③', rangeSource: '变量列表 L56(原文含值域 0–1)' }) === false && consistent({ tier: '②', rangeSource: '变量列表 L56(原文含值域 0–1)' }) === true, 'ok');
const judgeRule = (x) => x.kind === 'rule' && !('value' in x) && x.hasNumberedCell === false;
report('NC-c **给 `aff_drift_band` 一个 `value` 数值格** ⇒ 报出', judgeRule({ kind: 'rule', hasNumberedCell: false, value: 0.3 }) === false && judgeRule(d) === true, 'ok');

console.log('[summary] FAIL 项 = ' + (fails.length === 0 ? '无' : fails.join(' | ')));
console.log('[summary] NOTE = ' + (notes.length === 0 ? '无' : notes.join(' | ')));
process.exitCode = fails.length === 0 ? 0 : 1;
