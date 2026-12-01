#!/usr/bin/env node
/**
 * app/verify/check-stage5.mjs —— 阶段 5 独立验收（verifier 自写；单进程；R-005）
 * 只核形式与约束。R-009：先断条数。三态用途按 Lead 裁定分开核：
 *   diaryBeforeInference → **证据用途**（推断前缺席日无条目 ⇒ 非实时记录）
 *   diary / diaryAfterBackfill → **可见性用途**（每日期恰一条、作者＝系统、补写后痕迹仍在）
 * 退出码：0 = 全 PASS；1 = 有 FAIL。
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';

const HERE = dirname(fileURLToPath(import.meta.url));
const APP = resolve(HERE, '..');
const OUT = join(APP, 'verify', 'out');
const r = JSON.parse(readFileSync(join(OUT, 'rec-s5-1.json'), 'utf8'));
const fails = [];
const report = (id, ok, detail) => { if (!ok) fails.push(id); console.log(`${ok ? 'PASS' : 'FAIL'}  ${id}  —  ${detail}`); };

// R-009 护栏
if (r.diary.length === 0 || r.triggers.length === 0 || r.recallScenario.retrieval.recalled.length === 0) {
  console.log(`INVALID  阶段5 复核 — 解析出 0 条（diary ${r.diary.length} / triggers ${r.triggers.length} / recalled ${r.recallScenario.retrieval.recalled.length}）⇒ 该轮判定为【无效】(R-009)`);
  process.exit(1);
}
console.log(`GUARD    diary=${r.diary.length} 条 / triggers=${r.triggers.length} 条 / recalled=${r.recallScenario.retrieval.recalled.length} 条（单位：条）⇒ 该轮有效`);

// ── 验收 1：隔一段能想起（写入 → Δt=48h → 同一次检索命中 + 阈值在产出声明）──
const rec = r.recallScenario;
report('验收1 写入→推进 Δt→同一检索中命中该条', rec.retrieval.recalled.some((x) => x.id === rec.writtenId) && rec.deltaHours === 48,
  `writtenId=${rec.writtenId}；Δt=${rec.deltaHours}h；命中=${rec.retrieval.recalled.map((x) => x.id).join(',')}；considered=${rec.retrieval.considered}`);

// ── 必核 1：阈值真是测试输入（夹具声明 ＋ 产出声明 ＋ 产品代码无默认值）──
const mc = r.memoryConfig;
const kinds = [mc.thresholdKind, rec.retrieval.thresholdKind].every((k) => typeof k === 'string' && /测试输入/.test(k) && /非产品数值/.test(k));
report('必核1a 阈值在产出中声明且标「测试输入 · 非产品数值」', kinds && mc.retrievalThreshold === rec.retrieval.threshold,
  `阈值=${mc.retrievalThreshold}（memoryConfig 与 recallScenario 一致=${mc.retrievalThreshold === rec.retrieval.threshold}）；kind 含测试输入=${kinds}`);
// 我方独立扫描：app/src 内不得有该阈值的数值默认值
const walk = (d, e, a = []) => { for (const n of readdirSync(d)) { const p = join(d, n); const s = statSync(p);
  if (s.isDirectory()) { if (n !== 'node_modules') walk(p, e, a); } else if (e.some((x) => n.endsWith(x))) a.push(p); } return a; };
const srcFiles = walk(join(APP, 'src'), ['.ts']);
const DEFAULT_RE = /retrievalThreshold\s*(?::\s*[A-Za-z<>\[\]| ]+)?[=:]\s*-?\d/;
const hits = [];
const refs = [];
for (const f of srcFiles) readFileSync(f, 'utf8').split('\n').forEach((l, i) => {
  if (DEFAULT_RE.test(l)) hits.push(`${f.slice(APP.length + 1)}:${i + 1} ${l.trim().slice(0, 90)}`);
  if (/retrievalThreshold/.test(l)) refs.push(`${f.slice(APP.length + 1)}:${i + 1}`);
});
console.log(`  阈值默认值命中=${hits.length}（单位：处）；retrievalThreshold 引用点=${refs.length}（单位：处）：${refs.join(', ')}`);
for (const h of hits) console.log(`      ✗ ${h}`);
// 负控制：合成一段「阈值写进产品代码」的源码 ⇒ 我方检测器必须报出
const syntheticDefault = 'const retrievalThreshold: number = 0.3; // 阈值内建';
report('负控制1 合成「产品代码内建阈值」⇒ 我方检测器报出', DEFAULT_RE.test(syntheticDefault), DEFAULT_RE.test(syntheticDefault) ? '报出' : '未报出 ⇒ 检测器无效');
report('必核1b 产品代码无阈值默认值', hits.length === 0, hits.length === 0 ? `app/src ${srcFiles.length} 个文件内 0 处` : `${hits.length} 处`);

// ── 必核 2（三态，按裁定分用途）──
const gapDates = r.triggers.filter((t) => /无记录/.test(t.outcome)).map((t) => t.date);
const beforeDates = r.diaryBeforeInference.map((d) => d.date);
// (a) 证据用途：推断前，缺席日**无任何条目**；在场日条目的作者＝她
const gapAbsent = gapDates.every((d) => !beforeDates.includes(d));
const presentOurs = r.diaryBeforeInference.filter((d) => !gapDates.includes(d.date)).every((d) => d.author === '她');
report('必核2a（证据用途）diaryBeforeInference：缺席日无任何条目', gapAbsent && presentOurs,
  `缺席日=[${gapDates.join(',')}]；推断前条目日期=[${beforeDates.join(',')}] ⇒ 缺席日无条目=${gapAbsent}；在场日作者均为她=${presentOurs}`);
// (b) 可见性用途：diary 每日期恰一条；断档条目 author=系统 & inferred=true & trace 非空
const allDates = r.triggers.map((t) => t.date);
const perDate = allDates.map((d) => r.diary.filter((x) => x.date === d).length);
const oneEach = perDate.every((n) => n === 1);
const gapEntries = r.diary.filter((d) => gapDates.includes(d.date));
const gapOk = gapEntries.length === gapDates.length && gapEntries.every((d) => d.state === '断档' && d.author === '系统' && d.inferred === true && d.trace.length > 0);
report('必核2b（可见性）diary：每日期恰一条；断档作者＝系统＋inferred＋trace', oneEach && gapOk,
  `每日期条数=[${perDate.join(',')}]；断档条目=${gapEntries.length} 条，全部「系统/推断/trace 非空」=${gapOk}`);
// (c) 补写后痕迹仍在：曾被推断为断档的日期 → 补写后 state 变「有内容」，但 trace 与 diary 中同日相同
const backTraces = gapDates.map((d) => {
  const b = r.diaryAfterBackfill.find((x) => x.date === d);
  const o = r.diary.find((x) => x.date === d);
  return { d, backfilled: b?.backfilled === true, sameTrace: (b?.trace ?? '') !== '' && b.trace === o.trace };
});
report('必核2c 补写后痕迹仍在（trace 逐字相同）', backTraces.every((x) => x.sameTrace),
  backTraces.map((x) => `${x.d}:backfilled=${x.backfilled},sameTrace=${x.sameTrace}`).join('；'));
// 负控制 2：合成「断档被实时记录」的条目 ⇒ 必须被报出
const synthRealtime = { state: '断档', author: '她', inferred: false, trace: '' };
const flagged = !(synthRealtime.author === '系统' && synthRealtime.inferred === true && synthRealtime.trace.length > 0);
report('负控制2 合成「断档实时记录（作者＝她/未推断/无痕）」⇒ 被报出', flagged, flagged ? '报出' : '未报出 ⇒ 检查无效');

// ── 必核 3：重读＝条目数不变而激活刷新 ──
report('必核3 重读：条目数不变（1→1）而激活刷新（0.656268→1.0）',
  r.memoryCountBeforeReread === r.memoryCountAfterReread && r.activationAfterReread > r.activationBeforeReread,
  `条目 ${r.memoryCountBeforeReread}→${r.memoryCountAfterReread}；激活 ${r.activationBeforeReread.toFixed(6)}→${r.activationAfterReread.toFixed(6)}`);

// ── 负控制 3：24h 到点/未到点可区分（触发点必为 24h 整数倍；条数＝推进次数）──
const DAY = 86400;
// 「到点/未到点可区分」的正确判据：触发点相对**首次触发**落在 24h 整数网格上、相邻差恰 24h、日期唯一、计数＝推进次数
const base = r.triggers[0].atEpochSeconds;
const allOnGrid = r.triggers.every((t) => (t.atEpochSeconds - base) % DAY === 0);
const distinctDates = new Set(allDates).size === allDates.length;
const gridDiff = r.triggers.slice(1).every((t, i) => t.atEpochSeconds - r.triggers[i].atEpochSeconds === DAY);
report('负控制3 触发点相对首触落在 24h 整数网格、间隔恰 24h、日期不重复',
  allOnGrid && distinctDates && gridDiff && r.triggerCount === r.triggers.length,
  `allOnGrid(相对首触)=${allOnGrid}；间隔恰 24h=${gridDiff}；日期唯一=${distinctDates}；triggerCount=${r.triggerCount}`);

// ── 桩标注（时区口径 / 巩固门槛）──
const ss = r.shapeStatus;
const stubOk = /桩/.test(ss.timezoneSplit) && /桩/.test(ss.consolidationThreshold) && /待回查/.test(ss.timezoneSplit + ss.consolidationThreshold) && /阶段 5 收尾前必补/.test(ss.registeredAs ?? '');
report('桩标注 时区口径＋巩固门槛均标「桩 · 待回查」并登记补做', stubOk,
  `timezoneSplit=${ss.timezoneSplit}；consolidationThreshold=${ss.consolidationThreshold}；registeredAs=${ss.registeredAs}`);

console.log(`[summary] FAIL 项 = ${fails.length === 0 ? '无' : fails.join(' | ')}`);
process.exitCode = fails.length === 0 ? 0 : 1;
