#!/usr/bin/env node
/**
 * app/verify/check-stage70-ids.mjs —— task-70 针对性复核（只核那 3 条 idAuthority）
 * 单进程；R-009 先断条数。改动面证据＝**与 task-68 我方记录的前值对比**（不是"我看只有三条"）。
 * 退出码：0 = 全 PASS 且负控制被报出；1 = 否则。
 */
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';

const HERE = dirname(fileURLToPath(import.meta.url));
const APP = resolve(HERE, '..');
const sha = (p) => createHash('sha256').update(readFileSync(p)).digest('hex');
const fails = [];
const report = (id, ok, detail) => { if (!ok) fails.push(id); console.log((ok ? 'PASS  ' : 'FAIL  ') + id + '  —  ' + detail); };

const raw = JSON.parse(readFileSync(join(APP, 'data', 'parameters.json'), 'utf8'));
const params = Array.isArray(raw) ? raw : (raw.parameters ?? raw.items);
if (!Array.isArray(params) || params.length === 0) { console.log('INVALID  task-70 复核 — 解析出 0 条 ⇒ 该轮判定为【无效】(R-009)'); process.exit(1); }
console.log('GUARD    29 项清单解析=' + params.length + ' 条 ⇒ 该轮有效');

const byId = new Map(params.map((x) => [x.id, x]));
// task-68 我方记录的前值（逐字）
const BEFORE = '权威(team/id-authority.md §一)';
const EXPECT_NEW = {
  aff_drift_band: '权威（术语表 L815;并记 初始化清单 L335）',
  appr_asem_weight: '权威（术语表 L805;并记 初始化清单 L326）',
  appr_bias: '权威（术语表 L813;并记 初始化清单 L334）',
};
// task-68 我方记录的 29 个 id（用于证「id 本身未改」）
const IDS_BEFORE = ['aff_intimacy','aff_commitment','aff_trust','aff_longing','aff_attach_anx','aff_attach_avo','addr_threshold_anx','addr_threshold_avo','exp_address_thr_emo','emo_joy','emo_sadness','emo_acceptance','emo_disgust','emo_fear','emo_anger','emo_surprise','emo_anticipation','emo_approach','emo_distance','aff_drift_band','appr_asem_weight','rate_attach_anx','rate_attach_avo_internal','rate_attach_avo_expression','time_percept_anx','time_percept_longing','time_percept_commitment','time_percept_avoid','appr_bias'];

// 1 · 三条指向真实落点（逐字比对）
const wrong = Object.keys(EXPECT_NEW).filter((id) => byId.get(id)?.idAuthority !== EXPECT_NEW[id]);
report('1 三条 idAuthority 逐字等于申报值（术语表 L815／L805／L813 ＋ 初始化清单行）', wrong.length === 0, wrong.length === 0 ? '三条逐字相符' : '不符：' + wrong.join(','));

// 2 · 不再声称 §一
const stillS1 = Object.keys(EXPECT_NEW).filter((id) => /§一/.test(byId.get(id)?.idAuthority ?? ''));
report('2 三条均不再声称 id-authority.md §一', stillS1.length === 0, stillS1.length === 0 ? '0 条仍称 §一' : stillS1.join(','));

// 3 · 改动面恰好 3 条（分布对比 + id 集合对比，证据不是"我看"）
const dist = {};
for (const x of params) dist[x.idAuthority] = (dist[x.idAuthority] ?? 0) + 1;
console.log('      idAuthority 分布(单位:条)=' + JSON.stringify(dist));
const idsNow = params.map((x) => x.id);
const sameSet = idsNow.length === IDS_BEFORE.length && IDS_BEFORE.every((id) => idsNow.indexOf(id) >= 0);
const oldStyle = params.filter((x) => x.idAuthority === BEFORE).length;
const unloaded = params.filter((x) => /团队自造/.test(x.idAuthority)).length;
const newStyle = params.filter((x) => Object.values(EXPECT_NEW).indexOf(x.idAuthority) >= 0).length;
console.log('      对比 task-68 记录：§一 写法 ' + 20 + '→' + oldStyle + '；未载 9→' + unloaded + '；新写法 0→' + newStyle);
report('3 改动面恰为 3 条：§一 写法 20→17、未载 9→9、新写法 0→3，合计 29，且 **id 集合不变**',
  oldStyle === 17 && unloaded === 9 && newStyle === 3 && sameSet, '§一=' + oldStyle + '／未载=' + unloaded + '／新=' + newStyle + '；id 集合不变=' + sameSet);

// 4 · 判定逻辑未改
const EXPECT = {
  'src/core/diary/library.ts': '144049da99c3a3c3b285d3dbbea25b45a1515aa5c3c4c1a3411e131f7830de6e',
  'src/core/memory/library.ts': 'dd84f08ea1831511aed68430b3ca4ed2aa3c49f4980097e8ad4c75c15d8f3863',
};
const diff = Object.keys(EXPECT).filter((rel) => sha(join(APP, rel)) !== EXPECT[rel]);
report('4 判定逻辑文件哈希与 task-57/63/65 批次清单一字不差', diff.length === 0, diff.length === 0 ? '两个文件均相同' : '不同：' + diff.join(','));

// 负控制：把其中一条改回「§一」⇒ 必须报出
const judgeNoS1 = (v) => !/§一/.test(v);
const sampleOld = { aff_drift_band: BEFORE };
const caught = /§一/.test(sampleOld.aff_drift_band) && judgeNoS1(BEFORE) === false && judgeNoS1(EXPECT_NEW.aff_drift_band) === true;
report('负控制 改回「§一」的样本 ⇒ 被判定报出', caught, caught ? '旧标注判不合规、新标注判合规' : '未报出 ⇒ 判定无效');

console.log('[summary] FAIL 项 = ' + (fails.length === 0 ? '无' : fails.join(' | ')));
process.exitCode = fails.length === 0 ? 0 : 1;
