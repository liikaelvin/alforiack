#!/usr/bin/env node
/** app/scripts/l6-day.mjs —— **L6 跨天的真跑入口**（判据源＝`team/CLOSED-LOOP.md` 的 L6 行；本件不新造判据）
 *
 * 读数（三条，全部来自产品件）：
 * ① **真实短间隔（≤10 s，真 sleep）遗忘度上升**：`memory/cross-day.ts` 的 `forgettingSampleOf`（曲线值经 0–100 闸）
 *    两读（写入时刻 → 现实钟走 5 s 后），方向判据走 `natural-forgetting.ts` 的 `forgettingMonotonicity`。
 * ② **同一公式在 Δt＝1 天（86400 s）的计算值**——这是**外推**（不是真过了一天）：同一条曲线、同一个函数，只把 Δt 参数填 86400。
 * ③ **日记真写一条**：`diary/library.ts` 的 `trigger24h`（她来了 ⇒ 写「有内容」），条数取 `diarySummary`。
 * ④ **隔天记得**：「今天」取**现实钟**，昨日条目由 `crossDayMemories` 按日键选出，正文落进「昨天:」行（`crossDaySection`）。
 *
 * ## 时间纪律（所有者：「所有涉及时间观念的部分，全部同步现实」）
 * **产品路径只用真实钟**（`Date.now()` 的真实 epoch 秒）；本件**不拨钟、不注入时钟**，也不把时钟做成入参。
 * 唯一「非此刻」的输入是**公式的 Δt 参数**（②的外推）与**一条时间戳为 now−86400 的记忆**（夹具数据，非时钟改动）。
 *
 * ## 数值从哪来（本件不新造产品数值）
 * - 遗忘曲线三参＝`app/data/approved-values-memory.json` 的 `mem.forgetting_curve` 点值（PO-18，所有者 2026-10-16 批）；
 * - 初始激活值＝同文件 `mem.initial_activation.A_min` 的已批点值（PO-20）；
 * - 日切口径＝偏移取本机**真实时区**（`Date#getTimezoneOffset()`），切点 0＝`diary/library.ts` 既有的等价写法
 *   （资产未载切点时刻 ⇒ 本件不用 4 点那个数）。
 *
 * 用法：`node app/scripts/l6-day.mjs [--report]`；退出码：0 三条读数成立 · 1 不成立。
 */
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const SELF = 'app/scripts/l6-day.mjs';
const PRODUCT = 'app/src/core/memory/cross-day.ts';
const OUT = 'app/reports/l6-time.md';
const DIST = (file) => pathToFileURL(join(ROOT, file)).href;
const readJson = (file) => JSON.parse(readFileSync(join(ROOT, file), 'utf8').replace(/^\uFEFF/, ''));

/** 真实短间隔的上限（本单口径：≤10 s）。 */
const SHORT_SPAN_LIMIT_SECONDS = 10;
/** 真实等待的毫秒数（落在上面的上限内）。 */
const SHORT_WAIT_MS = 5000;
/** 测试输入（非产品文案）：记忆正文／日记正文。 */
const MEMORY_TEXT = '用户说：今天在写跨天的闭环检查';
const YESTERDAY_TEXT = '用户说：昨天一起去看了海';
const TODAY_TEXT = '用户说：刚刚喝了杯咖啡';
const DIARY_TEXT = '今天把跨天这一段接上了。';

const sleep = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
const realNow = () => Math.floor(Date.now() / 1000);
const finite = (value) => typeof value === 'number' && Number.isFinite(value);

/** 已批数值（曲线三参＋A_min）；缺项真抛，不补默认。 */
async function approvedOf() {
  const { buildApprovedMemoryConfig, compileMemoryNumerics } = await import(DIST('app/dist/core/numeric/mem-approved.js'));
  const built = buildApprovedMemoryConfig(readJson('app/data/approved-values-memory.json'));
  if (built.status !== 'resolved') throw new Error(`记忆数值层缺项：${built.reason}`);
  const compiled = compileMemoryNumerics(built.value);
  if (compiled.status !== 'resolved') throw new Error(`记忆数值层越界：${compiled.reason}`);
  return { curve: built.value.curve, aMin: compiled.value.aMin };
}

/** 日切口径：偏移＝本机真实时区；切点 0＝`diary/library.ts` 的既有等价写法（不是资产点值）。 */
function dayCutOf(nowEpochSeconds) {
  const offsetHours = -new Date(nowEpochSeconds * 1000).getTimezoneOffset() / 60;
  return { offsetHours, splitHour: 0 };
}

export async function runOnce() {
  const { writeMemory } = await import(DIST('app/dist/core/memory/library.js'));
  const { forgettingByCurve } = await import(DIST('app/dist/core/numeric/consolidation-curve.js'));
  const crossDay = await import(DIST('app/dist/core/memory/cross-day.js'));
  const diary = await import(DIST('app/dist/core/diary/library.js'));
  const { curve, aMin } = await approvedOf();

  const t0 = realNow();                                   // 真实钟：写入时刻
  const library = writeMemory([], { id: 'l6-memory', text: MEMORY_TEXT, atEpochSeconds: t0 }, { initialActivation: aMin });
  sleep(SHORT_WAIT_MS);                                   // 真 wait，不拨钟
  const t1 = realNow();                                   // 真实钟：走 5 s 之后
  const shortSpanSeconds = t1 - t0;

  const before = crossDay.forgettingSampleOf('l6-memory', t0, t0, curve);
  const afterShort = crossDay.forgettingSampleOf('l6-memory', t0, t1, curve);
  const direction = crossDay.forgettingDirection(before, afterShort);
  // 负控制：同一时刻两读（Δt＝0）⇒ 判据必须看不见「上升」（否则 ① 的读数是假的）。
  const sameInstant = crossDay.forgettingSampleOf('l6-memory', t0, t0, curve);
  // ② 同一公式的外推：只把 Δt 填成 1 天，不看钟。
  const oneDayExtrapolated = crossDay.forgettingSampleOf('l6-memory', t0, t0 + crossDay.ONE_DAY_SECONDS, curve);
  const oneDayByCurve = forgettingByCurve(curve, crossDay.ONE_DAY_SECONDS);

  // ③ 日记真写一条（她来了 ⇒ 有内容），日期＝真实 today 的日键。
  const cut = dayCutOf(t1);
  const todayKey = diary.dayKey(t1, cut.offsetHours, cut.splitHour);
  const written = diary.trigger24h([], { atEpochSeconds: t1, date: todayKey, sheCame: true, text: DIARY_TEXT });
  const diaryRows = diary.diarySummary(written.library);
  const withContent = diaryRows.filter((row) => row.state === '有内容').length;

  // ④ 隔天记得：昨日条目（夹具只给「一条写于 now−86400 的记忆」这个**数据**）＋ 今日一条作负控制。
  const oneDay = crossDay.ONE_DAY_SECONDS;
  const withYesterday = writeMemory(library, { id: 'l6-yesterday', text: YESTERDAY_TEXT, atEpochSeconds: t1 - oneDay }, { initialActivation: aMin });
  const both = writeMemory(withYesterday, { id: 'l6-today', text: TODAY_TEXT, atEpochSeconds: t1 }, { initialActivation: aMin });
  const cross = crossDay.crossDayMemories(both, t1, cut);
  const section = crossDay.crossDaySection(cross.entries);
  const ids = cross.entries.map((entry) => entry.id);

  return {
    t0, t1, shortSpanSeconds, curve, cut, todayKey,
    before, afterShort, direction, sameInstant, oneDayExtrapolated, oneDayByCurve,
    diary: { rows: diaryRows, count: diaryRows.length, withContent, record: written.record },
    cross: { yesterdayKey: cross.yesterdayKey, ids, section },
  };
}

/** 三条读数各自的成立判据（＋负控制：控制必须判红）。 */
export function judge(run) {
  const span = run.shortSpanSeconds;
  const rising = finite(run.before.forgetting) && finite(run.afterShort.forgetting)
    && run.afterShort.forgetting > run.before.forgetting && span > 0 && span <= SHORT_SPAN_LIMIT_SECONDS
    && run.direction.status === 'resolved' && run.direction.value.nonDecreasing;
  const control = !(run.sameInstant.forgetting > run.before.forgetting);
  const sameFormula = finite(run.oneDayExtrapolated.forgetting) && finite(run.oneDayByCurve)
    && Math.abs(run.oneDayExtrapolated.forgetting - run.oneDayByCurve) < 1e-9;
  const diary = run.diary.count === 1 && run.diary.withContent === 1 && run.diary.rows[0].author === '她';
  const mentioned = run.cross.ids.includes('l6-yesterday') && !run.cross.ids.includes('l6-today')
    && run.cross.section.includes(YESTERDAY_TEXT) && !run.cross.section.includes(TODAY_TEXT);
  return { rising, control, sameFormula, diary, mentioned, ok: rising && control && sameFormula && diary && mentioned };
}

const sha16 = (file) => createHash('sha256').update(readFileSync(join(ROOT, file))).digest('hex').slice(0, 16).toUpperCase();
const md = (value) => String(value).replace(/\|/gu, '／');

function report(run, ok) {
  const { before, afterShort, oneDayExtrapolated, curve } = run;
  return [
    '# L6 跨天 · 实跑读数（生成物，勿手改）', '',
    '> 由 `node app/scripts/l6-day.mjs --report` 生成；判据源＝`team/CLOSED-LOOP.md` 的 L6 行。',
    `> 指纹：\`${PRODUCT}\`＝\`${sha16(PRODUCT)}\`；\`${SELF}\`＝\`${sha16(SELF)}\`；\`app/scripts/e2e-loop.mjs\`（L6 环已接入）＝\`${sha16('app/scripts/e2e-loop.mjs')}\`。`,
    '> 读数随运行变的部分：真实时刻、Δ 秒数、遗忘度小数值（真实钟）；其余同输入同值。', '',
    '## 时间纪律（逐字）', '',
    '- **产品路径只用真实钟**：产品件与本次实跑都只读 `Date.now()` 的真实 epoch 秒；时钟不是入参。',
    '- 固定写法（本单如实填写）：「夹具拨钟、产品路径不拨」——本单**夹具也不拨钟**：短间隔靠真实 wait 5 s，',
    '  Δt＝1 天的读数只把**公式参数**填 86400 s（外推），不修改任何时钟。',
    `  唯一「非此刻」的输入是公式的 **Δt 参数**（②的外推）与**一条时间戳为 now−86400 的记忆**（夹具给的**数据**，非系统时钟改动）。`, '',
    '## 三条读数', '',
    `- ① 遗忘度随真实时间上升：**${ok.rising ? '成立' : '不成立'}** — 真实间隔 Δ＝${run.shortSpanSeconds} s（上限 ${SHORT_SPAN_LIMIT_SECONDS} s）：遗忘度 ${before.forgetting} → ${afterShort.forgetting}`,
    `- ② 同一公式在 Δt＝1 天的计算值（**外推，不是真过了一天**）：**${ok.sameFormula ? '成立' : '不成立'}** — ${oneDayExtrapolated.forgetting}（保留率 ${oneDayExtrapolated.retention}）`,
    `- ③ 日记有条目：**${ok.diary ? '成立' : '不成立'}** — 条数 ${run.diary.count}（有内容 ${run.diary.withContent}）`,
    `- ④ 隔天回来能提到昨天：**${ok.mentioned ? '成立' : '不成立'}** — 昨日日键 \`${run.cross.yesterdayKey}\`，被选条目 ${JSON.stringify(run.cross.ids)}`, '',
    '## ① 真实短间隔（两读都用真实时刻）', '',
    '| 读数 | 时刻（真实 epoch 秒） | Δt（秒） | 遗忘度 | 保留率 |', '|---|---|---|---|---|',
    `| 写入时刻 | ${run.t0} | 0 | ${before.forgetting} | ${before.retention} |`,
    `| 真实走 ${run.shortSpanSeconds} s 后 | ${run.t1} | ${run.shortSpanSeconds} | ${afterShort.forgetting} | ${afterShort.retention} |`, '',
    `- 方向判据（\`natural-forgetting.ts\` 的 \`forgettingMonotonicity\`）：status＝${run.direction.status}、nonDecreasing＝${run.direction.status === 'resolved' ? String(run.direction.value.nonDecreasing) : '—'}`,
    `- 式子：\`F(t) = F_max·(1 − (1 + t/t*)^(−α))\`；三参＝\`${JSON.stringify(curve)}\`（\`mem.forgetting_curve\` 点值，PO-18）`, '',
    '## ② 同一公式的 1 天值（外推）', '',
    `- Δt＝${86_400} s（1 天，单位换算）⇒ 遗忘度 ${oneDayExtrapolated.forgetting}、保留率 ${oneDayExtrapolated.retention}`,
    `- 交叉读数：\`forgettingByCurve(curve, 86400)\`＝${run.oneDayByCurve}（两路同一公式：差 ${Math.abs(oneDayExtrapolated.forgetting - run.oneDayByCurve)}）`,
    '- **这是外推**：真实时钟只走了 5 s 量级，没有真过一天；本读数不含任何真实等待。', '',
    '## ③ 日记（`diary/library.ts` trigger24h）', '',
    `- 日期（真实 today 的日键）\`${run.todayKey}\`｜条数 ${run.diary.count}｜状态 ${JSON.stringify(run.diary.rows.map((row) => [row.date, row.state, row.author]))}`,
    `- 触发记录：${JSON.stringify(run.diary.record)}`, '',
    '## ④ 隔天记得（`memory/cross-day.ts`）', '',
    '```', md(run.cross.section), '```', '',
    `- 昨日日键 \`${run.cross.yesterdayKey}\`（＝真实 now 减一个单位日）｜被选条目 ${JSON.stringify(run.cross.ids)}`,
    `- 负控制：今日条目（写于同一真实时刻）**不**进「昨天」断面＝${String(!run.cross.ids.includes('l6-today'))}`,
    `- 负控制：同一时刻两读（Δt＝0）⇒ 遗忘度不上升＝${String(ok.control)}`, '',
    '## 缺依据（未决，不属本单可裁）', '',
    '- **日切偏移／切点**：资产只给「墙上切点」一句（`日记系统.md` L30／L33），**切点时刻未载** ⇒ 本件偏移取本机真实时区、切点用 `dayKey` 既有等价写法 0；4 点那个数**未采用**（无依据）。',
    '- **遗忘曲线三参 vs 四锚点**：批准文件 `mem.forgetting_curve` 的 `conflictNote` 已登记「非四锚点拟合」；本件只按批准值算，不替所有者裁。',
    '- **1 天读数**在本轮只以公式外推给出（真过一天需跨天等待，非本件能跑）。', '',
  ].join('\n');
}

function main(argv) {
  return runOnce().then((run) => {
    const ok = judge(run);
    const line = (label, flag, detail) => console.log(`${label} — ${flag ? 'PASS' : 'FAIL'}｜${detail}`);
    line('L6①真实短间隔遗忘度上升', ok.rising, `Δ=${run.shortSpanSeconds}s｜${run.before.forgetting} → ${run.afterShort.forgetting}｜控制 同刻两读⇒不上升=${String(ok.control)}`);
    line('L6②同一公式1天值（外推）', ok.sameFormula, `${run.oneDayExtrapolated.forgetting}（byCurve=${run.oneDayByCurve}，保留率 ${run.oneDayExtrapolated.retention}）`);
    line('L6③日记有条目', ok.diary, `条数=${run.diary.count}｜有内容=${run.diary.withContent}｜日期=${run.todayKey}`);
    line('L6④隔天记得昨日', ok.mentioned, `昨日日键=${run.cross.yesterdayKey}｜条目=${JSON.stringify(run.cross.ids)}｜控制 今日条目不进=${String(!run.cross.ids.includes('l6-today'))}`);
    console.log(`[l6-day] ${ok.ok ? 'OK' : 'FAIL'}｜真实钟（不拨钟）`);
    mkdirSync(join(ROOT, '_tmp/l6'), { recursive: true });
    writeFileSync(join(ROOT, '_tmp/l6/record.json'), JSON.stringify({ ...run, ok }, null, 2));
    if (argv.includes('--report')) {
      const text = report(run, ok);
      mkdirSync(dirname(join(ROOT, OUT)), { recursive: true });
      writeFileSync(join(ROOT, OUT), text);
      console.log(`[l6-day] 报告 ${OUT}（${Buffer.byteLength(text)} B）`);
    }
    return ok.ok ? 0 : 1;
  }).catch((error) => { process.stderr.write(`[l6-day] 失败：${error instanceof Error ? error.message : String(error)}\n`); return 1; });
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).then((code) => process.exit(code));
}
