#!/usr/bin/env node
/** app/testkit/l6-real.mjs —— L6 真跨天：TestClock 推 3 天跑真链路（判据源＝`team/CLOSED-LOOP.md` L6 行）
 *
 * 🔴 时钟边界（所有者原话，逐字）：
 * 「这个时钟是用来代替系统时间用来测试的！！！一定明确。」
 * 1. 它是测试用的时钟：只在测试里代替系统时间，用于把时间推过去做验证。
 * 2. 产品路径永远用系统钟：正式运行没有任何路径能改时间；RealClock ＝系统时间本身。
 * 3. 它进不了正式版：app/src/** 不得 import testkit。
 *
 * **脚本里显式分两路**（读数见 `app/reports/l6-real.md`）：
 * - 甲＝`TestClock`（只本文件用）：只前推 `3 × 86400 s`（3 天），每步记审计；L6 的时刻全部取自它；
 * - 乙＝`RealClock`（产品路径）：`core/event/entry.ts` 的 `openEvent` 读一次，与 `Date.now()` 同值。
 * 产品件（`cross-day.ts`／`diary/library.ts`／`memory/library.ts`／`consolidation.ts`）都是**纯函数**，
 * 时刻由入口读出后当**调用方输入**传入；本文件不拨系统钟、不改任何产品件、不新增写入口。
 */
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { RealClock, TestClock } from './clock.ts';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const OUT = 'app/reports/l6-real.md';
const DIST = (file) => pathToFileURL(join(ROOT, file)).href;
const json = (file) => JSON.parse(readFileSync(join(ROOT, file), 'utf8').replace(/^\uFEFF/, ''));
const sha16 = (file) => createHash('sha256').update(readFileSync(join(ROOT, file))).digest('hex').slice(0, 16).toUpperCase();
const ONE_DAY_MS = 86_400_000; // 单位换算（1 天＝86400 s）
const DAYS = 3; // 本单口径：推 3 天
const TEXT = { day0: '用户说：第一天把跨天接上了', yesterday: '用户说：昨天一起去看了海', today: '用户说：刚喝了杯咖啡' };
const DIARY_TEXT = '今天把跨天这一段接上了。';

/** 一次真跑：两路时钟显式分开；读数全部由产品件算出。 */
export async function runOnce() {
  const { openEvent } = await import(DIST('app/dist/core/event/entry.js'));
  const { writeMemory } = await import(DIST('app/dist/core/memory/library.js'));
  const crossDay = await import(DIST('app/dist/core/memory/cross-day.js'));
  const diary = await import(DIST('app/dist/core/diary/library.js'));
  const { applyConsolidation } = await import(DIST('app/dist/core/memory/consolidation.js'));
  const { forgettingAfterConsolidationRetrieval, capForLevel } = await import(DIST('app/dist/core/numeric/consolidation-curve.js'));
  const { buildApprovedMemoryConfig, compileMemoryNumerics } = await import(DIST('app/dist/core/numeric/mem-approved.js'));
  const built = buildApprovedMemoryConfig(json('app/data/approved-values-memory.json'));
  if (built.status !== 'resolved') throw new Error(`记忆数值层缺项：${built.reason}`);
  const compiled = compileMemoryNumerics(built.value);
  if (compiled.status !== 'resolved') throw new Error(`记忆数值层越界：${compiled.reason}`);
  const curve = built.value.curve, eta = built.value.eta.point, aMin = compiled.value.aMin;

  // 路线乙（产品路径·真实钟）：与 Date.now() 同一时刻
  const realAt = openEvent(new RealClock(), null).at.epochSeconds;
  const realNow = Math.floor(Date.now() / 1000);
  // 路线甲（测试钟·只前推）：L6 时间轴从这里开始，每次读钟都走 `openEvent`
  const clock = new TestClock(realAt * 1000);
  const read = () => openEvent(clock, null).at.epochSeconds;
  const t0 = read();
  let library = writeMemory([], { id: 'l6-day0', text: TEXT.day0, atEpochSeconds: t0 }, { initialActivation: aMin });
  clock.advance(ONE_DAY_MS); const t1 = read();
  clock.advance(ONE_DAY_MS); const t2 = read();
  library = writeMemory(library, { id: 'l6-yesterday', text: TEXT.yesterday, atEpochSeconds: t2 }, { initialActivation: aMin });
  clock.advance(ONE_DAY_MS); const t3 = read(); // ＝起点 + 3 天
  library = writeMemory(library, { id: 'l6-today', text: TEXT.today, atEpochSeconds: t3 }, { initialActivation: aMin });

  // 日切口径：偏移＝本机真实时区；切点 0＝`diary/library.ts` 既有等价写法（切点时刻资产未载，不取 4 点）
  const offsetHours = -new Date(t3 * 1000).getTimezoneOffset() / 60;
  const cut = { offsetHours, splitHour: 0 };
  // ① 遗忘度（同一时钟轴上的三个读数；没有公式外推）
  const atDay0 = crossDay.forgettingSampleOf('l6-day0', t0, t0, curve);
  const atDay1 = crossDay.forgettingSampleOf('l6-day0', t0, t1, curve);
  const atDay3 = crossDay.forgettingSampleOf('l6-day0', t0, t3, curve);
  const direction = crossDay.forgettingDirection(atDay1, atDay3);
  const sameInstant = crossDay.forgettingSampleOf('l6-day0', t0, t0, curve); // 负控制：Δt＝0
  // ② 巩固（3 天后）：上限封顶＋下压；负控制＝更宽等级必须被「只降不升」拒收
  const consolidation = applyConsolidation(library, { entryId: 'l6-day0', level: '重要', atEpochSeconds: t3, afterRetrievalEta: eta }, atDay3.forgetting);
  const cap = capForLevel('重要');
  const downpressed = forgettingAfterConsolidationRetrieval(atDay3.forgetting, eta);
  let widenThrew = false;
  try { applyConsolidation(consolidation.library, { entryId: 'l6-day0', level: '普通', atEpochSeconds: t3 }, atDay3.forgetting); } catch { widenThrew = true; }
  // ③ 日记（3 天后这天她来了）
  const todayKey = diary.dayKey(t3, offsetHours, cut.splitHour);
  const written = diary.trigger24h([], { atEpochSeconds: t3, date: todayKey, sheCame: true, text: DIARY_TEXT });
  const diaryRows = diary.diarySummary(written.library);
  // ④ 隔天（3 天后＝今天，昨日＝第 2 天那条；第 0 天与今天那条都不该进「昨天」）
  const cross = crossDay.crossDayMemories(library, t3, cut);
  const section = crossDay.crossDaySection(cross.entries);

  return { days: DAYS, t: { t0, t1, t2, t3 }, advances: clock.auditLog(), productRoute: { realAt, realNow, offsetSeconds: realNow - realAt }, curve, eta, aMin, cut,
    forgetting: { atDay0, atDay1, atDay3, direction, sameInstant }, consolidation: { outcome: consolidation.outcome, cap, downpressed, widenThrew },
    diary: { todayKey, count: diaryRows.length, rows: diaryRows, record: written.record }, cross: { yesterdayKey: cross.yesterdayKey, ids: cross.entries.map((e) => e.id), section },
    memoryIds: library.map((e) => e.id) };
}

/** 四条读数各自的成立判据（每条都带负控制；控制必须判红）。 */
export function judge(run) {
  const f = run.forgetting;
  const rising = f.atDay0.forgetting < f.atDay1.forgetting && f.atDay1.forgetting < f.atDay3.forgetting
    && f.direction.status === 'resolved' && f.direction.value.nonDecreasing && run.t.t3 - run.t.t0 === DAYS * 86_400;
  const control = !(f.sameInstant.forgetting > f.atDay0.forgetting);
  const consolidation = run.consolidation.downpressed.status === 'resolved'
    && run.consolidation.downpressed.value < f.atDay3.forgetting
    && run.consolidation.outcome.ceilingAfter === run.consolidation.cap
    && run.consolidation.outcome.ceilingChanged === true && run.consolidation.widenThrew;
  const diary = run.diary.count === 1 && run.diary.rows[0].author === '她' && run.diary.rows[0].state === '有内容';
  const mentioned = run.cross.ids.includes('l6-yesterday') && !run.cross.ids.includes('l6-day0') && !run.cross.ids.includes('l6-today')
    && run.cross.section.includes(TEXT.yesterday) && !run.cross.section.includes(TEXT.today);
  return { rising, control, consolidation, diary, mentioned, ok: rising && control && consolidation && diary && mentioned };
}

/** `app/reports/l6-real.md`：读数全部来自本次 `runOnce()`（生成物，勿手改）。 */
function report(run, ok) {
  const { forgetting: f, consolidation: c } = run;
  const lines = [
    '# L6 真跨天（TestClock 推 3 天）· 实跑读数（生成物，勿手改）', '',
    `> 由 \`node app/testkit/l6-real.mjs --report\` 生成；判据源＝\`team/CLOSED-LOOP.md\` 的 L6 行。`,
    `> 指纹：\`app/testkit/clock.ts\`＝\`${sha16('app/testkit/clock.ts')}\`；\`app/testkit/l6-real.mjs\`＝\`${sha16('app/testkit/l6-real.mjs')}\`；\`app/scripts/e2e-loop.mjs\`＝\`${sha16('app/scripts/e2e-loop.mjs')}\`。`, '',
    '## 时钟边界（所有者原话，逐字）', '',
    '> 「这个时钟是用来代替系统时间用来测试的！！！一定明确。」', '',
    '1. 它是测试用的时钟：只在测试里代替系统时间，用于把时间推过去做验证。',
    '2. 产品路径永远用系统钟：正式运行没有任何路径能改时间；`RealClock` ＝系统时间本身。',
    '3. 它进不了正式版：`app/src/**` 不得 import `testkit`。', '',
    '## 两路分工（本脚本显式分开）', '',
    `- **路线甲（测试钟）**：\`TestClock(起点)\` 只前推 ${run.days} × 86400 s，共 ${run.advances.length} 次推进；每次读钟都走产品入口 \`core/event/entry.ts\` 的 \`openEvent\`：t0=${run.t.t0} → t1=${run.t.t1} → t2=${run.t.t2} → t3=${run.t.t3}（差 ${run.t.t3 - run.t.t0} s＝${run.days} 天）。`,
    `- **路线乙（产品路径）**：\`RealClock\`（＝\`Date.now()\`）读一次＝${run.productRoute.realAt}，与同时刻 \`Date.now()\` 的差 ${run.productRoute.offsetSeconds} s；产品运行不经过 \`TestClock\`。`, '',
    '## 推 3 天后的四个读数', '',
    '| # | 读数 | 值 | 成立 |', '|---|---|---|---|',
    `| ① | 遗忘度（3 天内三读，同一时钟轴） | 0 天 ${f.atDay0.forgetting} → 1 天 ${f.atDay1.forgetting} → 3 天 ${f.atDay3.forgetting}（保留率 ${f.atDay3.retention}） | **${ok.rising ? '成立' : '不成立'}** |`,
    `| ② | 巩固（\`记忆系统\` 三级上限·等级「重要」） | 上限 ${String(c.outcome.ceilingBefore)} → ${c.outcome.ceilingAfter}（\`capForLevel\`=${c.cap}）；下压 F·η＝${c.downpressed.status === 'resolved' ? c.downpressed.value : 'undetermined'}（η=${run.eta}） | **${ok.consolidation ? '成立' : '不成立'}** |`,
    `| ③ | 日记条目 | 日期 \`${run.diary.todayKey}\`｜条数 ${run.diary.count}｜状态 ${JSON.stringify(run.diary.rows.map((r) => [r.date, r.state, r.author]))} | **${ok.diary ? '成立' : '不成立'}** |`,
    `| ④ | 隔天回来能提到昨天 | 昨日日键 \`${run.cross.yesterdayKey}\` ⇒ 条目 ${JSON.stringify(run.cross.ids)} | **${ok.mentioned ? '成立' : '不成立'}** |`, '',
    '### ④ 的注入正文（「昨天:」断面）', '', '```', run.cross.section, '```', '',
    '## 负控制（控制必须判红）', '',
    `- ① 同一时刻两读（Δt＝0）⇒ 遗忘度不上升＝${String(ok.control)}。`,
    `- ② 已「重要」(60) 后再按「普通」(100) 巩固 ⇒ 被「只降不升」拒收（真抛）＝${String(c.widenThrew)}。`,
    `- ④ 第 0 天那条（3 天前）与今天那条都**不**进「昨天」断面＝${String(!run.cross.ids.includes('l6-day0') && !run.cross.ids.includes('l6-today'))}。`, '',
    '## 口径（不属本单可裁的未决项）', '',
    '- **日切偏移／切点**：偏移取本机真实时区、切点用 `dayKey` 既有等价写法 0；切点时刻资产未载，本件不取 4 点那个数。',
    '- **巩固等级「重要」**：仅为演示三级上限中的一档（点值 100／60／20 已载）；哪个等级该发生由记忆系统三个触发条件定，本测试不代判触发。',
    '- 「3 天」＝本单给的口径（推 3 天），不是遗忘参数；遗忘曲线三参取 `mem.forgetting_curve` 已批点值（PO-18）。', '',
  ];
  return `${lines.join('\n')}`;
}

function main(argv) {
  return runOnce().then((run) => {
    const ok = judge(run);
    const line = (label, flag, detail) => console.log(`${label} — ${flag ? 'PASS' : 'FAIL'}｜${detail}`);
    line('L6①遗忘度随测试钟推进上升', ok.rising, `0→1→3 天：${run.forgetting.atDay0.forgetting}→${run.forgetting.atDay1.forgetting}→${run.forgetting.atDay3.forgetting}｜Δt=${run.t.t3 - run.t.t0}s｜控制 同刻两读⇒不上升=${String(ok.control)}`);
    line('L6②巩固（3 天后）', ok.consolidation, `上限 ${String(run.consolidation.outcome.ceilingBefore)}→${run.consolidation.outcome.ceilingAfter}｜下压=${run.consolidation.downpressed.status === 'resolved' ? run.consolidation.downpressed.value : 'undetermined'}｜控制 更宽等级⇒真抛=${String(run.consolidation.widenThrew)}`);
    line('L6③日记有条目', ok.diary, `条数=${run.diary.count}｜日期=${run.diary.todayKey}｜状态=${JSON.stringify(run.diary.rows.map((r) => [r.date, r.state, r.author]))}`);
    line('L6④隔天记得昨日', ok.mentioned, `昨日日键=${run.cross.yesterdayKey}｜条目=${JSON.stringify(run.cross.ids)}｜控制 第 0 天/今天不进「昨天」=${String(!run.cross.ids.includes('l6-day0') && !run.cross.ids.includes('l6-today'))}`);
    console.log(`[l6-real] ${ok.ok ? 'OK' : 'FAIL'}｜路线甲＝TestClock 推 ${run.days} 天｜路线乙＝RealClock（产品路径）差 ${run.productRoute.offsetSeconds}s`);
    mkdirSync(join(ROOT, '_tmp/l6-real'), { recursive: true });
    writeFileSync(join(ROOT, '_tmp/l6-real/run.json'), JSON.stringify({ ...run, ok }, null, 2));
    if (argv.includes('--report')) {
      const text = report(run, ok);
      mkdirSync(join(ROOT, 'app/reports'), { recursive: true });
      writeFileSync(join(ROOT, OUT), text);
      console.log(`[l6-real] 报告 ${OUT}（${Buffer.byteLength(text)} B）`);
    }
    return ok.ok ? 0 : 1;
  }).catch((error) => { process.stderr.write(`[l6-real] 失败：${error instanceof Error ? error.message : String(error)}\n`); return 1; });
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) main(process.argv.slice(2)).then((code) => process.exit(code));
