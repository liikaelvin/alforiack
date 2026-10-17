#!/usr/bin/env node
/**
 * app/selfcheck/check-stage5.mjs —— 阶段 5 **单进程自检**(R-005)
 *
 * 覆盖 spec-stage5 的三条冻结验收:
 * 1. **隔一段能想起**(§2.1):写入 → 推进 Δt → **同一次检索**里取回;阈值**由夹具给并在产出声明**;
 *    可复现(两次运行逐字节相同);高阈值负控制 ⇒ 召回 0;
 * 2. **24h 触发 ＋ 断档可见**(§2.2／§2.3):触发次数 = 推进次数;**她没来的日子触发时不写任何东西**;
 *    事后推断出**断档**;三态**有且仅有一条**;断档**作者＝系统**;**补写后痕迹仍在**;
 * 3. **边界**(§4):一次重读只刷新激活值、**记忆条目数不变**;**日记 → 记忆 的导入边 = 0**。
 *
 * 负控制:高阈值 ⇒ 不召回;重复写同一日 ⇒ 抛错;触发阶段**不得**产生断档(证据:推断前快照)。
 * 运行顺序:① tsc -p app/tsconfig.build.json ② node app/selfcheck/check-stage5.mjs
 * 退出码:0 通过 · 1 有断言不通过 · 2 前置条件不满足。
 */

import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { buildImportGraph } from './lib/import-graph.mjs';

const DIST = new URL('../dist/', import.meta.url);
const FIXTURE = new URL('./fixtures/stage5-scenario.json', import.meta.url);
const RECORD_A = new URL('../data/stage5-run-a.json', import.meta.url);
const RECORD_B = new URL('../data/stage5-run-b.json', import.meta.url);
const SRC = fileURLToPath(new URL('../src/', import.meta.url));

let runWorldless;
try {
  runWorldless = await import(new URL('core/memory/index.js', DIST).href);
} catch (error) {
  console.error(`[selfcheck] 前置条件不满足:无法加载 dist(${error && error.message ? error.message : String(error)})`);
  process.exit(2);
}
const { retrieve, writeMemory, memoryCount, markUsed, activationOf, THRESHOLD_KIND } = runWorldless;
const diary = await import(new URL('core/diary/index.js', DIST).href);

const results = [];
function check(name, ok, detail) {
  results.push({ name, ok: Boolean(ok), detail });
}
/** 读一个已定的激活值(未定 ⇒ 抛错:未定不得当读数用)。 */
function readActivation(resolved, where) {
  if (resolved === null || typeof resolved !== 'object' || resolved.status !== 'resolved') {
    throw new Error(`${where}:激活值未定(${String(resolved && resolved.reason)})`);
  }
  return resolved.value;
}
const sha256 = (text) => createHash('sha256').update(text, 'utf8').digest('hex');

const fixtureText = readFileSync(fileURLToPath(FIXTURE), 'utf8');
const fixture = JSON.parse(fixtureText);
const offset = fixture.timezone.offsetHours;
const startEpoch = Date.UTC(2026, 9, 1) - offset * 3600;

// ─────────── 1 · 隔一段能想起 ───────────
{
  const config = fixture.memory;
  const lib = writeMemory([], { id: 'mem-001', text: '她说过的一件事。', atEpochSeconds: startEpoch }, config);
  const at = startEpoch + config.deltaHours * 3600;
  const outcome = retrieve(lib, at, config);
  const high = retrieve(lib, at, { ...config, retrievalThreshold: config.highThresholdNegativeControl });
  check(
    '1a 隔一段想起 · 写入 → 推进 Δt → 同一次检索中该条出现',
    outcome.recalled.some((item) => item.id === 'mem-001'),
    `Δt=${config.deltaHours}h 召回 ${outcome.recalled.length}/${outcome.considered};阈值=${outcome.threshold}`,
  );
  check('1b 隔一段想起 · 阈值性质在产出里声明(测试输入)', outcome.thresholdKind.includes('测试输入'), outcome.thresholdKind.slice(0, 30) + '…');
  check('1c/负控制 · 阈值调高 ⇒ 不召回(阈值确实在起作用)', high.recalled.length === 0, `高阈值=${config.highThresholdNegativeControl} ⇒ 召回 ${high.recalled.length}`);
  const again = retrieve(writeMemory([], { id: 'mem-001', text: '她说过的一件事。', atEpochSeconds: startEpoch }, config), at, config);
  check('1d 可复现 · 同输入两次检索结果逐字节相同', JSON.stringify(outcome) === JSON.stringify(again), '两次 JSON 相同');
}

// ─────────── 2 · 24h 触发 ＋ 断档可见 ───────────
{
  let lib = [];
  const triggers = [];
  let count = 0;
  fixture.days.forEach((day, index) => {
    const at = startEpoch + (index + 1) * 24 * 3600;
    const outcome = diary.trigger24h(lib, { atEpochSeconds: at, date: diary.dayKey(at, offset), sheCame: day.sheCame === true, text: day.text ?? '' });
    lib = outcome.library;
    triggers.push(outcome.record);
    if (outcome.record.fired) count += 1;
  });
  check('2a 24h 触发 · 触发次数 = 推进次数', count === fixture.days.length && triggers.length === fixture.days.length, `触发 ${count} / 推进 ${fixture.days.length}`);
  const before = diary.diarySummary(lib);
  const absent = fixture.days.map((day, index) => (day.sheCame ? null : diary.dayKey(startEpoch + (index + 1) * 24 * 3600, offset))).filter((date) => date !== null);
  check(
    '2b 断档不是实时记录 · 触发阶段对「她没来的日子」**没有任何条目**',
    absent.every((date) => !before.some((entry) => entry.date === date)),
    `缺席日=[${absent.join(', ')}];触发后条目数=${before.length}`,
  );
  const pastDates = fixture.days.map((_, index) => diary.dayKey(startEpoch + (index + 1) * 24 * 3600, offset));
  lib = diary.inferGaps(lib, pastDates);
  const after = diary.diarySummary(lib);
  check('2c 断档可见 · 每个已过去日期**恰有一条**条目', pastDates.every((date) => after.filter((entry) => entry.date === date).length === 1), `推断后条目数=${after.length}`);
  const gaps = after.filter((entry) => entry.state === '断档');
  check(
    '2d 断档作者＝系统且带标识(事后推断)',
    gaps.length === absent.length && gaps.every((entry) => entry.author === '系统' && entry.inferred === true && entry.trace !== ''),
    `断档 ${gaps.length} 条;作者=${[...new Set(gaps.map((entry) => entry.author))].join(',')}`,
  );
  const backfilled = diary.diarySummary(diary.backfill(lib, fixture.backfill.offsetDays === undefined ? pastDates[1] : pastDates[fixture.backfill.offsetDays], fixture.backfill.text));
  const backfilledRow = backfilled.find((entry) => entry.date === pastDates[fixture.backfill.offsetDays]);
  check(
    '2e 补写后痕迹仍在(状态变「有内容」,trace 保留)',
    backfilledRow !== undefined && backfilledRow.state === '有内容' && backfilledRow.backfilled === true && backfilledRow.trace !== '',
    `补写日=${backfilledRow?.date} 状态=${backfilledRow?.state} trace=${String(backfilledRow?.trace).slice(0, 16)}…`,
  );
  let dupThrew = false;
  try {
    diary.writePresentDay(lib, pastDates[0], '重复写');
  } catch {
    dupThrew = true;
  }
  check('2f/负控制 · 同一日重复写 ⇒ 抛错(每日条目有且仅有一条)', dupThrew, '重复写被拒');
}

// ─────────── 3 · 边界:重读不写记忆 ＋ 依赖边 0 ───────────
{
  const config = fixture.memory;
  let lib = writeMemory([], { id: 'mem-001', text: '她说过的一件事。', atEpochSeconds: startEpoch }, config);
  const at = startEpoch + config.deltaHours * 3600;
  const beforeCount = memoryCount(lib);
  // ★ 幂律激活值(task-impl-mememo):`t_j` ＝ 第 j 次使用**以来**经过的时间 ⇒ `t_j > 0` 才有定义。
  //   「读」记在 `at`;观测落在其后的一个固定时长上(与 `cli/stage5.ts` 的 §⑤ 同一口径)。
  const observedAt = at + 1 * 3600;
  const beforeActivation = readActivation(activationOf(lib, 'mem-001', observedAt, config), '重读前');
  lib = markUsed(lib, ['mem-001'], at, config.usageBoost);
  const afterActivation = readActivation(activationOf(lib, 'mem-001', observedAt, config), '重读后');
  check(
    '3a 重读 · 激活值被刷新(可观察)',
    Math.abs(afterActivation - beforeActivation) > 1e-12,
    `激活 ${beforeActivation.toFixed(6)} → ${afterActivation.toFixed(6)}`,
  );
  check('3b 重读 · 记忆条目数不变', memoryCount(lib) === beforeCount, `条目数 ${beforeCount} → ${memoryCount(lib)}`);
  const graph = buildImportGraph({ root: SRC });
  check(
    '3c 边界 · 依赖图:日记 → 记忆 的导入边 = 0 处',
    graph.diaryToMemory.length === 0,
    `diaryToMemory=${graph.diaryToMemory.length}(扫描 ${graph.fileCount} 文件)`,
  );
}

// ─────────── 4 · 留档逐字节可比较(两次独立进程的产物) ───────────
{
  const a = readFileSync(fileURLToPath(RECORD_A), 'utf8');
  const b = readFileSync(fileURLToPath(RECORD_B), 'utf8');
  check(
    '4 离线可重放 · 两次独立进程的留档逐字节相同(零容差)',
    sha256(a) === sha256(b),
    `SHA=${sha256(a).slice(0, 16)}…;留档=${fileURLToPath(RECORD_A)}`,
  );
  const record = JSON.parse(a);
  check(
    '4b 计数可见 · 产出里 `modelCallCount=0` 且阈值性质在场',
    record.modelCallCount === 0 && String(record.memoryConfig.thresholdKind).includes('测试输入'),
    `modelCallCount=${record.modelCallCount}`,
  );
  check('4c 桩标注 · 时区口径与巩固门槛已标「桩 · 未载」', String(record.shapeStatus.timezoneSplit).includes('桩') && String(record.shapeStatus.consolidationThreshold).includes('桩'), record.shapeStatus.registeredAs);
  // ★ task-63:把「未到点不触发」的直接观测**钉在产出里**(持久落点;不再只是夹具声明)
  const seg = record.undueSegmentResult;
  check(
    '4d 未到点不触发 · 该段观测在**留档里可见**且读数正确(段 <24h ⇒ 越界 0、触发 0;续推 ⇒ 1、1)',
    seg !== undefined &&
      seg.declaredDurationHours > 0 &&
      seg.declaredDurationHours < 24 &&
      seg.boundariesCrossedInSegment === 0 &&
      seg.triggerCountInSegment === 0 &&
      seg.boundariesCrossedAfterContinue === 1 &&
      seg.triggerCountAfterContinue === 1,
    `段=${seg?.declaredDurationHours}h 越界=${seg?.boundariesCrossedInSegment} 触发=${seg?.triggerCountInSegment};续推=${seg?.continuedHours}h 越界=${seg?.boundariesCrossedAfterContinue} 触发=${seg?.triggerCountAfterContinue}`,
  );
  check(
    '4e 既有 4 次触发与 86400s 间隔不受该段影响',
    record.triggerCount === 4 &&
      record.triggers.slice(1).every((item, index) => item.atEpochSeconds - record.triggers[index].atEpochSeconds === 86400),
    `触发数=${record.triggerCount};间隔=${record.triggers.slice(1).map((item, index) => item.atEpochSeconds - record.triggers[index].atEpochSeconds).join(',')}`,
  );
}

for (const r of results) {
  console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}  —  ${r.detail}`);
}
const failed = results.filter((r) => !r.ok).length;
console.log(`[selfcheck-stage5] ${results.length - failed}/${results.length} 通过`);
console.log(`[selfcheck-stage5] 读数随附:夹具 SHA-256=${sha256(fixtureText)};阈值=${fixture.memory.retrievalThreshold}(${THRESHOLD_KIND.slice(0, 18)}…)`);
process.exitCode = failed === 0 ? 0 : 1;
