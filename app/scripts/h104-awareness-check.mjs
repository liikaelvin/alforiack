#!/usr/bin/env node
/**
 * app/scripts/h104-awareness-check.mjs —— 〔H104·A-05／A-25〕在场时段分布 ＋「没醒 ⇒ 没听见」的仪器
 *
 * 跑法（先 tsc 出 `app/dist`；cwd＝工作区根）：
 *   <node> app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json
 *   <node> app/scripts/h104-awareness-check.mjs   # 末行 H104 AWARENESS CHECK PASS，exit 0
 *
 * 检查项（对应派单判据）：
 *   P1（A-05）在场时段分布：样本 → 24 槽分布＋读数（样本数／覆盖槽数／跨度）；
 *   P2（A-05）**无数据即抛、不编默认**：空样本、样本不足门槛（门槛**注入**）、NaN／负值／非整数、
 *      门槛缺失或非法 ⇒ 逐条必抛；**本件没有任何「分布 ⇒ 主体值」的映射系数常量**（源码读数）。
 *   H1（A-25）没醒 ⇒ 没听见：档 4／5／6 未醒时 `unheard`／`silent`／`refusal`／`text` 四值；
 *   H2（A-25）**记忆库条数增量 0**：同一条链路，醒着 ⇒ s8 写入一条、库 +1；
 *      档 6 未醒 ⇒ s8 不产条目（增量 0）且缺因写「没听见」而不是「缺依据」；
 *   H3（A-25）**负控制**：给「醒着」读数 ⇒ 必须写入（否则仪器失真，不算过）；
 *   H4（A-25）静默路径**无拒绝文案**：出话层静默返回的 `text`／`gaps` 里对拒绝类字样 0 命中，
 *      且 `refusal === false`、`silent === true`、`text === ''`（源码面同时给 `awareness-heard.ts` 的 grep 计数）。
 *   H5（A-25）回合末写入闸：`pipeline.ts` 的两处写入（s8 与 `wireTurnEnd`）都被 `heard.unheard` 拦住（源码读数）。
 *
 * 夹具说明：切点／边界／保底时长／N／在场样本都是**仪器夹具值**，不是产品默认值（产品无默认值：见
 * `core/numeric/awareness.ts:AWARENESS_PENDING` 与 `core/numeric/presence-distribution.ts` 的注入纪律）。
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = process.cwd();
const dist = (f) => pathToFileURL(path.join(ROOT, 'app', 'dist', f)).href;
const src = (f) => path.join(ROOT, 'app', 'src', f);

for (const file of ['core/numeric/presence-distribution.js', 'core/awareness-heard.js', 'core/reply.js',
  'core/pipeline.js', 'core/perception/world-shape.js', 'core/expression-derivation.js']) {
  if (!fs.existsSync(path.join(ROOT, 'app', 'dist', file))) {
    console.error(`缺产物 app/dist/${file}\n先跑：<node> app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json`);
    process.exit(1);
  }
}

const presence = await import(dist('core/numeric/presence-distribution.js'));
const heard = await import(dist('core/awareness-heard.js'));
const reply = await import(dist('core/reply.js'));
const pipe = await import(dist('core/pipeline.js'));
const shape = await import(dist('core/perception/world-shape.js'));
const expr = await import(dist('core/expression-derivation.js'));

const problems = [];
let checks = 0;
function check(name, ok, detail) {
  checks += 1;
  if (ok) { console.log(`PASS ${name}`); return; }
  problems.push(`${name} :: ${detail}`);
  console.log(`FAIL ${name} :: ${detail}`);
}
function thrown(fn) {
  try { fn(); return null; } catch (error) { return error instanceof Error ? error.message : String(error); }
}

/* ───────── A-05：在场时段分布 ───────── */
// 夹具样本：三天里，上午 9 点 3 次、10 点 1 次、晚上 21 点 4 次（epoch 秒；2026-01-01/02/03 的对应时段）。
const HOUR = 3600;
const DAY = 86400;
const BASE = 1767225600; // 夹具基准（2026-01-01T00:00:00Z；只作夹具，不参与产品）
const samples = [
  BASE + 9 * HOUR, BASE + DAY + 9 * HOUR, BASE + 2 * DAY + 9 * HOUR, BASE + DAY + 10 * HOUR,
  BASE + 21 * HOUR, BASE + DAY + 21 * HOUR, BASE + 2 * DAY + 21 * HOUR, BASE + 2 * DAY + 21 * HOUR + 60,
];
const dist24 = presence.presenceDistributionOf({ samples, minSamples: 4 });
console.log(`[A-05] sampleCount=${dist24.sampleCount} coveredSlots=${dist24.coveredSlots} spanSeconds=${dist24.spanSeconds}`);
console.log(`[A-05] 非零槽：${dist24.counts.map((count, slot) => (count > 0 ? `${slot}时×${count}` : null)).filter(Boolean).join(' ')}`);
check('P1-a 样本 → 24 槽计数与占比（槽数由日历结构量决定）',
  dist24.counts.length === 24 && Math.abs(dist24.shares.reduce((sum, value) => sum + value, 0) - 1) < 1e-12,
  `${dist24.counts.length}/${dist24.shares.reduce((sum, value) => sum + value, 0)}`);
check('P1-b 槽位正确（9 时×3／10 时×1／21 时×4）',
  dist24.counts[9] === 3 && dist24.counts[10] === 1 && dist24.counts[21] === 4,
  JSON.stringify({ 9: dist24.counts[9], 10: dist24.counts[10], 21: dist24.counts[21] }));
check('P1-c 读数三值齐（sampleCount／coveredSlots／spanSeconds）',
  dist24.sampleCount === 8 && dist24.coveredSlots === 3 && dist24.spanSeconds === (2 * DAY + 21 * HOUR + 60) - 9 * HOUR,
  JSON.stringify({ s: dist24.sampleCount, c: dist24.coveredSlots, span: dist24.spanSeconds }));
check('P1-d **只有分布，没有主体值**（返回值里没有单值主体量）',
  !Object.keys(dist24).some((key) => /subject|主体|index|score/i.test(key)), Object.keys(dist24).join(','));

/* ───────── P2：无数据即抛（不编默认）＋ 无映射常量 ───────── */
const emptyThrown = thrown(() => presence.presenceDistributionOf({ samples: [], minSamples: 4 }));
check('P2-a 负控制：空样本 ⇒ 抛并点名缺依据（不编分布）',
  emptyThrown !== null && emptyThrown.includes('缺依据'), String(emptyThrown));
const fewThrown = thrown(() => presence.presenceDistributionOf({ samples: [BASE], minSamples: 4 }));
check('P2-b 负控制：样本数 < 注入门槛 ⇒ 抛（门槛不用默认值）',
  fewThrown !== null && fewThrown.includes('样本不足'), String(fewThrown));
const noThreshold = thrown(() => presence.presenceDistributionOf({ samples }));
check('P2-c 负控制：门槛缺失 ⇒ 抛（本件无默认门槛）',
  noThreshold !== null && noThreshold.includes('minSamples'), String(noThreshold));
for (const [label, bad] of [['NaN', Number.NaN], ['负数', -1], ['非整数', 1.5]]) {
  const message = thrown(() => presence.presenceDistributionOf({ samples: [BASE, bad], minSamples: 2 }));
  check(`P2-d 负控制：${label}样本 ⇒ 抛`, message !== null && message.includes('samples[1]'), String(message));
}
const presenceSrc = fs.readFileSync(src('core/numeric/presence-distribution.ts'), 'utf8');
// 只看**代码行**（跳过注释／文档行）：注释里提到 `AwarenessData.subject`（说明映射式在别处）不算映射常量。
const presenceCodeLines = presenceSrc.split(/\r?\n/).filter((line) => {
  const trimmed = line.trim();
  return !(trimmed.startsWith('*') || trimmed.startsWith('//') || trimmed.startsWith('/*'));
});
const subjectCodeHits = presenceCodeLines.filter((line) => /subject/i.test(line));
console.log(`[A-05] presence-distribution.ts 代码行里 subject 命中 ${subjectCodeHits.length} 行`);
check('P2-e 源码面：无「分布 ⇒ 主体值」的映射常量（代码行里 0 命中 = 没有出口）',
  subjectCodeHits.length === 0 && /export function presenceDistributionOf/.test(presenceSrc),
  JSON.stringify(subjectCodeHits));
const awarenessSrc = fs.readFileSync(src('core/numeric/awareness.ts'), 'utf8');
check('P2-f `awareness.ts:110` 的映射式登记**原样保留**（未删、未给数）',
  awarenessSrc.includes('awareness.subject_distribution_mapping') && awarenessSrc.includes('分布形态与映射式未载'),
  '登记项缺失');

/* ───────── A-25：没醒 ⇒ 没听见 ───────── */
const readingOf = (band) => ({ status: 'resolved', band, forced: null, wake: { name: null, stimuliNeeded: null, stimuliSoFar: null }, reason: null });
// 档 4／5／6 的「叫不醒」用例：这句话**不含**「喂」「嗨」也没有名字（spec-clarity L58：「继续叽里咕噜叫不醒」）。
const NON_WAKING = '叽里咕噜叽里咕噜';
const heardOf = (band, utterance = NON_WAKING) => heard.heardReadingOf(readingOf(band), utterance);
for (const band of [4, 5, 6]) {
  const reading = heardOf(band);
  console.log(`[A-25] 档 ${band}：unheard=${reading.unheard} silent=${reading.silent} refusal=${reading.refusal} text=${JSON.stringify(reading.text)} reason=${reading.reason}`);
  check(`H1-${band} 档 ${band} 未醒 ⇒ 没听见（unheard／silent／refusal／text 四值）`,
    reading.unheard === true && reading.silent === true && reading.refusal === false && reading.text === '',
    JSON.stringify(reading));
}
const awakeReading = heardOf(1);
check('H1-awake 档 1 ⇒ 听见（unheard=false）', awakeReading.unheard === false && awakeReading.silent === false,
  JSON.stringify(awakeReading));

/* ───────── H2／H3：记忆库条数增量（真跑 runPipeline） ───────── */
const clock = { now: () => ({ __kind: 'timestamp', epochSeconds: 1700000000 }) };
const FIXTURE_MEMORY = path.join(ROOT, '_tmp', 'h104', 'awareness-check-memory.json');
fs.mkdirSync(path.dirname(FIXTURE_MEMORY), { recursive: true });
fs.writeFileSync(FIXTURE_MEMORY, JSON.stringify({ schema: 'memory-library/v1', entries: [] }), 'utf8');
const snapOf = () => ({
  sentence: '喂，你在吗',
  deadline: { __kind: 'timestamp', epochSeconds: 1700000600 },
  worldShape: { shape: shape.shapeOf('山地', '孤居'), seed: 'h104-awareness-check' },
  worldBlock: { section: '山里的清晨，门外的雾还没散。', weather: '晴' },
  state: { emotion: {}, expression: expr.NEUTRAL_EXPRESSION_BASELINE },
  appraisal: {
    dims: { appr_pleasantness: 0, appr_expectancy: 0, appr_agency: 0, appr_controllability: 0.5, appr_coping: 0.5, appr_importance: 0.5 },
    importance: 0.5,
  },
  memory: { id: 'h104-m1', atEpochSeconds: 1700000000, emotionStrength: 0.5, cacheAttention: 0.5, aMin: 0.1, span: 8 },
});
const AWARE_CONFIG = { cuts: [0.2, 0.4, 0.6, 0.8, 1.0], bounds: { floor: 0, ceiling: 1.2 }, guards: { awakeLimitSeconds: 100, sleepEnoughSeconds: 50 } };
// 档 1／档 6 各一例：同一份夹具，只改主体值（本例夹具里**主体值越大 ⇒ 档越高**、档 4–6 ＝ 入睡；
// 这是 `numeric/awareness.ts` 既有的区间映射口径，本仪器不判它、只借它取两档）。
const awakeDeps = { clock, readSide: { memoryFile: FIXTURE_MEMORY }, awareness: { config: AWARE_CONFIG, data: { subject: 0.05, offsets: { weather: 0, emotion: 0, creedConflict: 0 }, inertiaResidual: 0, awakeStreakSeconds: 1, sleepStreakSeconds: 1 } } };
const asleepDeps = { clock, readSide: { memoryFile: FIXTURE_MEMORY }, awareness: { config: AWARE_CONFIG, data: { subject: 1.1, offsets: { weather: 0, emotion: 0, creedConflict: 0 }, inertiaResidual: 0, awakeStreakSeconds: 1, sleepStreakSeconds: 1 } } };
const awakeRun = await pipe.runPipeline(awakeDeps, snapOf());
const asleepRun = await pipe.runPipeline(asleepDeps, snapOf());
const entryCountOf = (run) => (run.readings.s8.status === 'produced' ? run.readings.s8.value.library.length : 0);
console.log(`[A-25] 醒着：band=${awakeRun.awareness.band} heard=${JSON.stringify(awakeRun.heard)} s8=${awakeRun.readings.s8.status} 库条数=${entryCountOf(awakeRun)}`);
console.log(`[A-25] 睡着：band=${asleepRun.awareness.band} heard=${JSON.stringify(asleepRun.heard)} s8=${asleepRun.readings.s8.status} 缺因=${asleepRun.readings.s8.status === 'missing' ? asleepRun.readings.s8.missing[0] : '(有产)'}`);
check('H2-a 负控制：醒着 ⇒ s8 真写入一条（库 0 → 1；仪器能红也能绿）',
  awakeRun.readings.s8.status === 'produced' && entryCountOf(awakeRun) === 1 && awakeRun.heard.unheard === false,
  JSON.stringify(awakeRun.readings.s8));
check('H2-b 睡着（档 6）⇒ 记忆库条数增量 0（不产条目）',
  asleepRun.awareness.band === 6 && asleepRun.heard.unheard === true && entryCountOf(asleepRun) === 0,
  JSON.stringify({ band: asleepRun.awareness.band, heard: asleepRun.heard, s8: asleepRun.readings.s8 }));
check('H2-c 睡着 ⇒ s8 缺因写「没听见」（不说成「缺依据」）',
  asleepRun.readings.s8.status === 'missing' && asleepRun.readings.s8.missing[0].includes('没听见')
  && !asleepRun.readings.s8.missing[0].includes('缺依据'),
  JSON.stringify(asleepRun.readings.s8));
check('H2-d 睡着 ⇒ 管道读数三值（unheard／silent／refusal）同时可读',
  asleepRun.heard.unheard === true && asleepRun.heard.silent === true && asleepRun.heard.refusal === false,
  '四值不齐');

/* ───────── H4：静默路径无拒绝文案 ───────── */
const readingsFixture = () => ({
  s14: { status: 'produced', value: { deadline: { __kind: 'timestamp', epochSeconds: 1700000600 } } },
});
const silentOut = await reply.composeReplyFromReadings(
  readingsFixture(), { async complete() { return '[stub] 不该被调到'; } },
  { archive: { blocks: { trait: '话不多。', identity: '蓝鲸娘。', address_terms: '主人', user: '程序员。', drive: '安静。', notice_whitelist: '尾鳍。' } }, sentence: '喂，你在吗', constraint: '只输出台词' },
  { memoryMaterial: null, awareness: readingOf(6) },
);
const silentText = [silentOut.text, ...silentOut.gaps].join('\n');
const refusalHits = ['拒绝', 'refuse', 'reject', '不同意', '不回应你'].filter((word) => silentText.includes(word));
console.log(`[A-25] 静默返回：text=${JSON.stringify(silentOut.text)} refusal=${silentOut.refusal} silent=${silentOut.silent} reason=${silentOut.silenceReason}`);
console.log(`[A-25] 静默返回的 text＋gaps 对拒绝类字样命中：${refusalHits.length ? refusalHits.join('、') : '0 命中'}`);
check('H4-a 静默路径三值：text 空／refusal=false／silent=true',
  silentOut.text === '' && silentOut.refusal === false && silentOut.silent === true, JSON.stringify(silentOut));
check('H4-b 静默路径无拒绝类文案（0 命中）', refusalHits.length === 0, refusalHits.join('、'));
const heardSrc = fs.readFileSync(src('core/awareness-heard.ts'), 'utf8');
const heardRefusalHits = heardSrc.split('\n').filter((line) => line.includes('拒绝')).length;
console.log(`[A-25] awareness-heard.ts 含「拒绝」的行数：${heardRefusalHits}（注释里解释「不是拒绝」的说明行；文案面已由 H4-b 运行时核对）`);
check('H4-c 唯一判定口不复制第二份算式（awareness-heard.ts 只 re-export reply 的判定）',
  heardSrc.includes('awarenessReplyVerdict') && !/isWakingUtterance/.test(heardSrc), '出现第二份判定逻辑');

/* ───────── H5：两处写入闸（源码读数） ───────── */
/* 〔拆件跟进〕`core/pipeline.ts` 已按段拆成 pipeline-*.ts（汇总出口只留再导出）⇒ 这里读**同一组文件**；
   两处闸的判据不变（写入被 unheard 拦住），只是拆分后上下文改成了参数对象 `S`，字符串随实现原样。 */
const pipelineSrc = fs.readdirSync(path.join(ROOT, 'app', 'src', 'core'))
  .filter((name) => name === 'pipeline.ts' || (name.startsWith('pipeline-') && name.endsWith('.ts')))
  .map((name) => fs.readFileSync(path.join(ROOT, 'app', 'src', 'core', name), 'utf8')).join('\n');
const s8Gate = pipelineSrc.includes('const written = S.heard.unheard ? undefined');
const turnGate = pipelineSrc.includes('S.heard.unheard || snap.sentence.trim() === \'\'') && pipelineSrc.includes('S.heard.unheard ? undefined : (deps.subconscious?.emotionCurrent');
console.log(`[A-25] pipeline.ts 写入闸：s8=${s8Gate} 回合末（句子＋情绪标签）=${turnGate}`);
check('H5-a s8 写入被 unheard 拦住', s8Gate, '未见 s8 闸');
check('H5-b 回合末写入（句子／情绪标签）被 unheard 拦住', turnGate, '未见回合末闸');
check('H5-c 无回填队列（源码里没有「未听见句子」的缓存／排队结构）',
  !/unheard.*(queue|pending|deferred)/i.test(pipelineSrc), '出现疑似排队结构');

if (problems.length > 0) {
  for (const problem of problems) console.error(`H104 AWARENESS CHECK FAIL ${problem}`);
  process.exit(1);
}
console.log(`H104 AWARENESS CHECK PASS checks=${checks}`);
process.exit(0);
