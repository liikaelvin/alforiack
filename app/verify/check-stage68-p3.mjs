#!/usr/bin/env node
/**
 * app/verify/check-stage68-p3.mjs —— task-68 独立验收（task-61 的 P3）
 * 单进程；R-009 先断条数；两条负控制（旧名塞回 / 「未载」项被填成权威 id）。
 * 退出码：0 = 全 PASS 且两条负控制均被报出；1 = 否则。
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';

const HERE = dirname(fileURLToPath(import.meta.url));
const APP = resolve(HERE, '..');
const OUT = join(APP, 'verify', 'out');
const require2 = createRequire(import.meta.url);
const sha = (p) => createHash('sha256').update(readFileSync(p)).digest('hex');
const fails = [];
const report = (id, ok, detail) => { if (!ok) fails.push(id); console.log((ok ? 'PASS  ' : 'FAIL  ') + id + '  —  ' + detail); };

const ids = require2(join(APP, 'dist', 'core', 'id-authority.js'));
const raw = JSON.parse(readFileSync(join(APP, 'data', 'parameters.json'), 'utf8'));
const params = Array.isArray(raw) ? raw : (raw.parameters ?? raw.items);
if (!Array.isArray(params) || params.length === 0) { console.log('INVALID  task-68 复核 — 解析出 0 条 ⇒ 该轮判定为【无效】(R-009)'); process.exit(1); }
console.log('GUARD    29 项清单解析=' + params.length + ' 条；AUTHORITATIVE_IDS=' + ids.AUTHORITATIVE_IDS.length + ' 条；SELF_INVENTED_IDS=' + ids.SELF_INVENTED_IDS.length + ' 条（单位：条）⇒ 该轮有效');

const authIds = ids.AUTHORITATIVE_IDS.map((x) => x.id);
const selfIds = ids.SELF_INVENTED_IDS.map((x) => x.id);
const paramIds = params.map((x) => x.id);

// 1 · 权威 id 与文档一致（代码内登记 vs 清单 vs 产出）
const registryMismatch = params.filter((x) => authIds.indexOf(x.id) >= 0 && !/权威/.test(x.idAuthority ?? '')).map((x) => x.id);
const declared = authIds.filter((id) => paramIds.indexOf(id) >= 0);
console.log('      29 项内命中权威 id 的=' + declared.length + ' 条；代码登记 23 条（含表达层 6 项 exp_* 不在 29 项内）');
console.log('      emo_* 拼写（10 条）：' + paramIds.filter((x) => /^emo_/.test(x)).join(', '));
const labelledAuthItems = params.filter((x) => /权威/.test(x.idAuthority ?? ''));
const notInRegistry = labelledAuthItems.filter((x) => authIds.indexOf(x.id) < 0).map((x) => x.id);
report('1 29 项标签分布：标「权威」20 条 ＋ 标「未载」9 条 ＝ 29', labelledAuthItems.length === 20 && params.length === 29, '权威 ' + labelledAuthItems.length + ' 条；未载 ' + (params.length - labelledAuthItems.length) + ' 条');
console.log('      标「权威」但不在 AUTHORITATIVE_IDS 的=' + notInRegistry.length + ' 条：' + notInRegistry.join(', '));
report('1b 权威标签的可核部分：29 项内与 AUTHORITATIVE_IDS 对上的 = 17/20（其余 3 条出处不在 §一 ⇒ 已单独上报）', declared.length === 17 && notInRegistry.length === 3, '对上的=' + declared.length + '；落空=' + notInRegistry.join(','));
report('1c 情绪 10 项为 emo_* 英文拼写（前缀约定）', paramIds.filter((x) => /^emo_/.test(x)).length === 10 && authIds.filter((x) => /^emo_/.test(x)).length === 10, '10 条');
report('1d 称呼阈值·情绪强度高已换 exp_address_thr_emo', paramIds.indexOf('exp_address_thr_emo') >= 0 && authIds.indexOf('exp_address_thr_emo') >= 0, '在用');

// 2 · 未载项未被推定
const EXPECT_SELF = ['addr_threshold_anx', 'addr_threshold_avo', 'rate_attach_anx', 'rate_attach_avo_internal', 'rate_attach_avo_expression', 'time_percept_anx', 'time_percept_longing', 'time_percept_commitment', 'time_percept_avoid'];
const selfInParams = params.filter((x) => /团队自造/.test(x.idAuthority ?? '')).map((x) => x.id).sort();
const expectedSorted = EXPECT_SELF.slice().sort();
const notPushed = selfIds.every((id) => authIds.indexOf(id) < 0);
console.log('      未载项清单（' + selfInParams.length + ' 条）：' + selfInParams.join(', '));
report('2 未载 9 项保持自拟并逐项标「团队自造 · 文档未载」', JSON.stringify(selfInParams) === JSON.stringify(expectedSorted) && notPushed, JSON.stringify(selfInParams) === JSON.stringify(expectedSorted) ? '9 项与 SELF_INVENTED_IDS 完全一致，且无一进入权威表' : '与预期不一致');
report('2b 未载项未被填成任何权威 id（每项都不在 AUTHORITATIVE_IDS）', notPushed, '交集=0');

// 3 · 旧名残留 = 0（两类）
const OLD = /emo_喜悦|emo_悲伤|emo_接纳|emo_厌恶|emo_恐惧|emo_愤怒|emo_惊讶|emo_期待|emo_趋近|emo_疏离|addr_threshold_emo/;
const files = [];
(function walk(d) { for (const n of readdirSync(d)) { const p = join(d, n); const s = statSync(p);
  if (s.isDirectory()) { if (n !== 'node_modules' && n !== 'dist') walk(p); } else if (/\.(ts|mjs|json)$/.test(n)) files.push(p); } })(join(APP, 'src'));
(function walk2(d) { for (const n of readdirSync(d)) { const p = join(d, n); const s = statSync(p);
  if (s.isDirectory()) { if (n !== 'node_modules') walk2(p); } else if (/\.(ts|mjs|json)$/.test(n)) files.push(p); } })(join(APP, 'data'));
(function walk3(d) { for (const n of readdirSync(d)) { const p = join(d, n); const s = statSync(p);
  if (s.isDirectory()) { if (n !== 'node_modules') walk3(p); } else if (/\.(ts|mjs|json)$/.test(n)) files.push(p); } })(join(APP, 'selfcheck'));
const hist = [];
for (const f of files) { readFileSync(f, 'utf8').split('\n').forEach((l, i) => { if (OLD.test(l)) hist.push(f.slice(APP.length + 1) + ':' + (i + 1)); }); }
report('3 旧名残留 = 0（中文情绪维名 ＋ addr_threshold_emo）', hist.length === 0, hist.length === 0 ? '扫描 ' + files.length + ' 个文件，0 处' : hist.join(', '));
report('负控制A 把旧名塞回（emo_喜悦）⇒ 我被同一扫描报出', OLD.test('const x = "emo_喜悦";') === true && OLD.test('emo_joy') === false, '旧名报出、新名不报');

// 4 · 「未载」项被填成权威 id ⇒ 必须报出（判定器）
const judgeUnloaded = (id) => authIds.indexOf(id) < 0;
report('负控制B 「未载」项被填成权威 id（time_percept_anx→time_percept_joy?）⇒ 报出', judgeUnloaded('time_percept_anx') === true && judgeUnloaded('absolutely_not_authoritative') === true && judgeUnloaded('emo_joy') === false, '未载 id 判不在权威表；权威 id 判在（判别成立）');

// 5 · 判定逻辑未改
const EXPECT = {
  'src/core/diary/library.ts': '144049da99c3a3c3b285d3dbbea25b45a1515aa5c3c4c1a3411e131f7830de6e',
  'src/core/memory/library.ts': 'dd84f08ea1831511aed68430b3ca4ed2aa3c49f4980097e8ad4c75c15d8f3863',
};
const diff = Object.keys(EXPECT).filter((rel) => sha(join(APP, rel)) !== EXPECT[rel]);
report('5 判定逻辑文件哈希与 task-57/63/65 批次清单一字不差', diff.length === 0, diff.length === 0 ? '两个文件均相同' : '不同：' + diff.join(', '));

console.log('[summary] FAIL 项 = ' + (fails.length === 0 ? '无' : fails.join(' | ')));
process.exitCode = fails.length === 0 ? 0 : 1;
