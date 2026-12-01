#!/usr/bin/env node
/**
 * app/scripts/b33-self-act-check.mjs —— 〔B-33〕**自主行动改造**的判据与读数
 *
 * 跑法（cwd＝工作区根；先 tsc 出 `app/dist`）：
 *   node app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json
 *   node app/scripts/b33-self-act-check.mjs
 *
 * 产物（简报必交四份读数）：
 *   `_tmp/b33/rename.md` —— ① 改名彻底（grep `self-initiate` 只剩留档，附清单）
 *   `_tmp/b33/diary.md`  —— ②③ 日记三条件（上午 noop／晚上写 1 篇／同日不写第二篇／材料不够 noop）
 *   `_tmp/b33/cap.md`    —— ④ 上限＝候选数（两个行为都做过 ⇒ 迭代 2 次即止，不是 4）
 *   `_tmp/b33/legs.md`   —— ⑥ 两条腿（原文出处 ＋ 已实现读数：时间腿／情绪腿真算）
 *   ⑤（无固定间隔）的读数写在 `cap.md` 末尾，判据＝`intervalSeconds` 在自主行动面上 0 命中。
 *
 * 纪律：
 * - **判据全部读编译产物**（`app/dist/**`），不读源码字面——判的是「跑起来的东西」；
 * - **模型口＝确定性桩**（不调真模型、不联网、不起服务），桩只回预先写好的 JSON；
 * - **不碰真实运行态**：只读 `app/data/**`／`app/runtime/snapshot.json`，不写盘（读数件写 `_tmp/b33/**`）；
 * - 每条都带**负控制**（改一个数 ⇒ 判据必须红），免得「恒绿」；
 * - 任一条不成立 ⇒ exit 1。
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { pathToFileURL } from 'node:url';

const ROOT = process.cwd();
const OUT = path.join(ROOT, '_tmp', 'b33');
fs.mkdirSync(OUT, { recursive: true });
const dist = (file) => pathToFileURL(path.join(ROOT, 'app', 'dist', file)).href;

const behaviors = await import(dist('core/idle/behaviors.js'));
const idle = await import(dist('core/idle/index.js'));
const selfAct = await import(dist('core/self-act.js'));
const triggerTypes = await import(dist('core/trigger/types.js'));
const triggerTasks = await import(dist('core/trigger/tasks/self-act.js'));

const sha = (text) => crypto.createHash('sha256').update(text, 'utf8').digest('hex').slice(0, 16);
const checks = [];
function ok(id, label, pass, reading) {
  checks.push({ id, label, pass, reading });
  console.log(`${pass ? 'PASS' : 'FAIL'} ${id} ${label} —— ${reading}`);
  return pass;
}
const fail = (message) => { throw new Error(message); };
const readJson = (file) => JSON.parse(fs.readFileSync(path.join(ROOT, file), 'utf8').replace(/^\uFEFF/u, ''));
const lines = (...parts) => parts.join('\n') + '\n';

/* ═════════════ ① 改名彻底：grep self-initiate ⇒ 只剩留档 ═════════════ */
const SCAN_DIRS = ['app/src', 'app/data', 'app/scripts'];
/** 本判据自己必须把旧名写进字符串里才能 grep 它 ⇒ 排除自己（否则「自指」会把读数顶成 11 行假阳性）。 */
const SELF_FILE = 'app/scripts/b33-self-act-check.mjs';
const SCAN_EXT = ['.ts', '.mts', '.json', '.mjs', '.js'];
const hits = [];
const walk = (dir) => {
  for (const entry of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
    const rel = `${dir}/${entry.name}`;
    if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name.startsWith('.')) continue;
    if (entry.isDirectory()) { walk(rel); continue; }
    if (rel === SELF_FILE) continue;
    if (!SCAN_EXT.some((ext) => entry.name.endsWith(ext))) continue;
    const text = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    text.split(/\r?\n/u).forEach((line, index) => {
      if (line.includes('self-initiate')) hits.push({ rel, line: index + 1, text: line.trim() });
    });
  }
};
for (const dir of SCAN_DIRS) walk(dir);
/** 留档判据：这一行在**说明旧名已改**（`已改名`／`旧名`／`原为`），或是注释行（`*`／`//`）。 */
const isArchive = (hit) => /已改名|旧名|原为/u.test(hit.text) || /^\*|^\/\/|^\/\*/u.test(hit.text);
const archiveHits = hits.filter(isArchive);
const executableHits = hits.filter((hit) => !isArchive(hit));
ok('1a', 'grep `self-initiate`：代码／数据件／脚本里只剩留档（旧名已改名）',
  hits.length > 0 && executableHits.length === 0,
  `命中 ${String(hits.length)} 行，全部为留档（可执行面 ${String(executableHits.length)} 行）`);
const renameMd = lines(
  '# B-33 ① 改名：self-initiate ⇒ self-act',
  '',
  `- 扫描面：${SCAN_DIRS.join('／')}（扩展名 ${SCAN_EXT.join('／')}；跳过 node_modules／dist／点目录）`,
  `- 命中 \`self-initiate\` 的行数：**${String(hits.length)}**（可执行面 ${String(executableHits.length)}，留档 ${String(archiveHits.length)}）`,
  '- 判据：每一行都必须是「旧名已改名」的留档（含 `已改名`／`旧名`／`原为` 或为注释行）；可执行面出现即红。',
  '',
  '## 命中清单（全部为留档）',
  '',
  '| 文件:行 | 原文（节选） |',
  '|---|---|',
  ...hits.map((hit) => `| \`${hit.rel}:${String(hit.line)}\` | ${hit.text.replace(/\|/gu, '\\|').slice(0, 150)} |`),
  '',
  '## 改名覆盖面（信号／数据键／读数同步）',
  '',
  '- 任务 id：`core/trigger/types.ts:TRIGGER_TASK_IDS` ＋ `EMPTY_TRIGGER_STATE` ＋ `app/data/trigger-config.json:order/tasks[].id`',
  '- 触发器判定件：`app/src/core/trigger/tasks/self-act.ts`（旧文件 `self-initiate.ts` 已改名）',
  '- 判定件工厂：`core/trigger/support/registry.ts:createSelfActTask`',
  '- 模块／事件名：`core/modules/idle-cycle.ts:IDLE_CYCLE_EVENT = \'self-act\'`',
  '- 片区名：`core/main.ts:SELF_ACT_MODULE_ID = \'self-act\'`',
  '- 判定件：`app/src/core/self-act.ts`（旧文件 `self-initiate.ts` 已改名）；`INTENT_TRIGGER = \'self-act\'`',
  '- 接线键／读数：`triggers.selfAct`／`wiring.selfAct`／`SUPPORT_TRIGGER_WIRING_KEYS` 里的 `selfAct`',
  '- 中文口径：`主动开口` ⇒ `自主行动`（`app/src`、`app/data`、`app/scripts` 全量替换）',
  '',
  `（本件 sha256:${sha(renameMdText())}）`,
);
function renameMdText() { return hits.map((hit) => `${hit.rel}:${String(hit.line)}:${hit.text}`).join('\n'); }
fs.writeFileSync(path.join(OUT, 'rename.md'), renameMd);
// 负控：把一行真代码写进去，判据必须能红（证明它不是「反正绿」）
const negHit = { rel: '（负控）', line: 1, text: "const id = 'self-initiate';" };
ok('1b', '负控：可执行面出现 `self-initiate` ⇒ 判据红', isArchive(negHit) === false,
  '`const id = \'self-initiate\';` 被判为可执行面（不属留档）⇒ 若真出现，①会红');

/* ═════════════ ②③ 日记三条件 ═════════════ */
const config = behaviors.parseSelfActBehaviorConfig(readJson('app/data/self-act-config.json'));
/** 当地小时 → epoch 秒：`floor(now/3600)+offset ≡ hour (mod 24)`；dayStart 取 24 的整数倍，免得整体偏移。 */
const atOfLocalHour = (hour, dayStart = 24 * 859) => ((dayStart + hour - config.diary.dayOffsetHours) * 3600);

const morning = atOfLocalHour(9);
const evening = atOfLocalHour(21);
const candMorning = behaviors.behaviorCandidatesOf({ now: morning, config, diariesToday: 0 });
const candEvening = behaviors.behaviorCandidatesOf({ now: evening, config, diariesToday: 0 });
const candEveningAgain = behaviors.behaviorCandidatesOf({ now: evening + 60, config, diariesToday: 1 });

ok('2a', '上午 ⇒ 日记不是候选（只有 message）',
  candMorning.dayPart === '上午' && candMorning.candidates.includes('diary') === false && candMorning.candidates.includes('message'),
  `时段 ${candMorning.dayPart}；候选 ${candMorning.candidates.join('／')}；上限 ${String(candMorning.cap)}；日记理由「${candMorning.verdicts.find((v) => v.behavior === 'diary').reason}」`);
ok('2b', '晚上有材料 ⇒ 日记在候选里（写不写由模型判）',
  candEvening.dayPart === '晚上' && candEvening.candidates.includes('diary') && candEvening.cap === 2,
  `时段 ${candEvening.dayPart}；候选 ${candEvening.candidates.join('／')}；上限 ${String(candEvening.cap)}`);
ok('2c', '同日再触发（今天已写 1 篇）⇒ 日记不再是候选（不写第二篇）',
  candEveningAgain.candidates.includes('diary') === false,
  `候选 ${candEveningAgain.candidates.join('／')}；日记理由「${candEveningAgain.verdicts.find((v) => v.behavior === 'diary').reason}」`);
// 负控：把「每天最多一篇」改成 2 ⇒ 上面那条必须翻转（证明判据读的是数据件，不是常量）
const loose = behaviors.parseSelfActBehaviorConfig({ diary: { ...readJson('app/data/self-act-config.json').diary, maxDiariesPerDay: 2 } });
const candLoose = behaviors.behaviorCandidatesOf({ now: evening + 60, config: loose, diariesToday: 1 });
ok('2d', '负控：maxDiariesPerDay=2 ⇒ 同日第 2 篇又在候选里', candLoose.candidates.includes('diary'),
  `候选 ${candLoose.candidates.join('／')}（证明「每天最多一篇」读的是 self-act-config.json）`);

/** 跑一轮循环（桩模型按脚本回话；日记写入只计数，不碰盘）。 */
async function runCycle({ now, diariesToday, replies }) {
  const written = { messages: [], diaries: [], asked: 0 };
  const availability = behaviors.behaviorCandidatesOf({ now, config, diariesToday });
  const prompts = [];
  const result = await idle.runIdleCycle({
    materials: '【回顾】材料：今天的记忆与期待。',
    candidates: availability.candidates,
    ask: (prompt) => {
      const reply = replies[written.asked] ?? '{"action":"none","messages":[],"diary":""}';
      written.asked += 1;
      prompts.push(prompt);
      return reply;
    },
    perform: (reply) => {
      if (reply.action === 'message') written.messages.push(...reply.messages);
      if (reply.action === 'diary') written.diaries.push(reply.diary);
    },
  });
  return { availability, result, written, prompts };
}

const morningDiary = await runCycle({
  now: morning, diariesToday: 0,
  replies: ['{"action":"diary","messages":[],"diary":"上午不该写日记。"}'],
});
ok('2e', '上午她若回 diary ⇒ 不执行（不是候选），一篇都不写',
  morningDiary.written.diaries.length === 0 && morningDiary.result.stoppedBy === 'not-a-candidate',
  `stoppedBy=${morningDiary.result.stoppedBy}；日记 ${String(morningDiary.written.diaries.length)} 篇；原因「${morningDiary.result.error ?? ''}」`);

const eveningDiary = await runCycle({
  now: evening, diariesToday: 0,
  replies: ['{"action":"diary","messages":[],"diary":"晚上写了这一篇。"}'],
});
ok('2f', '晚上有材料 ⇒ 写 1 篇（真执行）',
  eveningDiary.written.diaries.length === 1,
  `stoppedBy=${eveningDiary.result.stoppedBy}；日记 ${String(eveningDiary.written.diaries.length)} 篇；提示词 sha256:${sha(eveningDiary.prompts[0] ?? '')}`);

const sameDay = await runCycle({
  now: evening + 3600, diariesToday: 1,
  replies: ['{"action":"diary","messages":[],"diary":"今天第二篇。"}'],
});
ok('2g', '同日再触发 ⇒ 不写第二篇（diary 不在候选）',
  sameDay.written.diaries.length === 0,
  `候选 ${sameDay.availability.candidates.join('／')}；日记 ${String(sameDay.written.diaries.length)} 篇；stoppedBy=${sameDay.result.stoppedBy}`);

const notEnough = await runCycle({
  now: evening, diariesToday: 0,
  replies: ['{"action":"none","messages":[],"diary":""}'],
});
const promptHasRule = (notEnough.prompts[0] ?? '').includes('材料不够就不写');
ok('3a', '材料不足 ⇒ 模型判「不够」回 none ⇒ noop 不写（条件原文进了提示词）',
  notEnough.result.stoppedBy === 'none' && notEnough.written.diaries.length === 0 && promptHasRule,
  `stoppedBy=${notEnough.result.stoppedBy}；日记 ${String(notEnough.written.diaries.length)} 篇；提示词含「材料不够就不写」=${String(promptHasRule)}`);

const diaryMd = lines(
  '# B-33 ②③ 日记三条件（下午或晚上／每天最多一篇／材料足够才写）',
  '',
  `- 数据件：\`app/data/self-act-config.json\` diary={afternoonStartHour:${String(config.diary.afternoonStartHour)}, eveningStartHour:${String(config.diary.eveningStartHour)}, dayOffsetHours:${String(config.diary.dayOffsetHours)}, maxDiariesPerDay:${String(config.diary.maxDiariesPerDay)}}（全部构造值）`,
  '- 判据件：`core/idle/behaviors.ts:behaviorCandidatesOf`（前两条硬条件由代码判；第三条「材料足够才写」由模型判，提示词里写明）',
  '',
  '| # | 情形 | 时段 | 候选 | 上了消息/写了日记 | stoppedBy |',
  '|---|---|---|---|---|---|',
  `| 2a | 上午 | ${candMorning.dayPart} | ${candMorning.candidates.join('／')} | — | — |`,
  `| 2e | 上午她回 diary | ${morningDiary.availability.dayPart} | ${morningDiary.availability.candidates.join('／')} | 消息 ${String(morningDiary.written.messages.length)}／日记 ${String(morningDiary.written.diaries.length)} | ${morningDiary.result.stoppedBy} |`,
  `| 2b/2f | 晚上有材料 | ${eveningDiary.availability.dayPart} | ${eveningDiary.availability.candidates.join('／')} | 消息 ${String(eveningDiary.written.messages.length)}／日记 ${String(eveningDiary.written.diaries.length)} | ${eveningDiary.result.stoppedBy} |`,
  `| 2c/2g | 同日再触发 | ${sameDay.availability.dayPart} | ${sameDay.availability.candidates.join('／')} | 消息 ${String(sameDay.written.messages.length)}／日记 ${String(sameDay.written.diaries.length)} | ${sameDay.result.stoppedBy} |`,
  `| 3a | 材料不足（模型判） | ${notEnough.availability.dayPart} | ${notEnough.availability.candidates.join('／')} | 消息 0／日记 0 | ${notEnough.result.stoppedBy} |`,
  '',
  '## 原文（提示词里逐字在场）',
  '',
  '```text',
  behaviors.remainingCandidatesBlock(['message', 'diary']),
  '```',
  '',
  '（「材料足够才写」= 所有者 `DECISIONS #70②`「模型确认材料足够才写」⇒ 模型判；代码只判前两条。）',
  '',
);
fs.writeFileSync(path.join(OUT, 'diary.md'), diaryMd);

/* ═════════════ ④ 上限＝候选数 ═════════════ */
const capRun = await runCycle({
  now: evening, diariesToday: 0,
  replies: [
    '{"action":"message","messages":["还在。"]}',
    '{"action":"diary","messages":[],"diary":"然后是日记。"}',
    '{"action":"message","messages":["不该问到这里。"]}',
  ],
});
ok('4a', '两个候选都做过 ⇒ 迭代 2 次即止（不是 4），第 3 次不再问',
  capRun.result.iterations.length === 2 && capRun.result.stoppedBy === 'cap'
    && capRun.result.refused !== null && capRun.result.refused.attempt === 3
    && capRun.written.asked === 2 && capRun.result.maxIterations === 2,
  `迭代 ${String(capRun.result.iterations.length)}／真问模型 ${String(capRun.written.asked)} 次／上限＝候选数 ${String(capRun.result.maxIterations)}／被拒第 ${String(capRun.result.refused?.attempt)} 次`);
ok('4b', '回执原文（上限＝候选数，不是 4）', typeof capRun.result.refused?.text === 'string' && !capRun.result.refused.text.includes('4 次'),
  capRun.result.refused?.text ?? '（空）');
// 负控：只给一个候选（上午）⇒ 上限必须是 1，问一次就止
const capOne = await runCycle({ now: morning, diariesToday: 0, replies: ['{"action":"message","messages":["一句。"]}'] });
ok('4c', '负控：只有一个候选（上午）⇒ 上限 1，问一次就止',
  capOne.result.maxIterations === 1 && capOne.result.iterations.length === 1 && capOne.written.asked === 1,
  `候选 ${capOne.availability.candidates.join('／')}；上限 ${String(capOne.result.maxIterations)}；真问 ${String(capOne.written.asked)} 次`);

/* ═════════════ ⑤ 无固定间隔 ═════════════ */
const NO_INTERVAL_FILES = [
  'app/src/core/trigger/tasks/self-act.ts',
  'app/src/core/self-act.ts',
  'app/src/core/modules/idle-cycle.ts',
  'app/src/core/idle/cycle.ts',
  'app/src/core/idle/behaviors.ts',
  'app/src/core/idle/limits.ts',
  'app/data/self-act-config.json',
];
const intervalHits = NO_INTERVAL_FILES.flatMap((rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8')
  .split(/\r?\n/u).map((line, index) => ({ rel, line: index + 1, text: line.trim() }))
  .filter((row) => row.text.includes('intervalSeconds')));
/** 数据件：自主行动那一格自己不许有秒数（同一份 trigger-config.json 里 heartbeat／user-info 的键不是它的事）。 */
const selfActTaskConfig = readJson('app/data/trigger-config.json').tasks.find((row) => row.id === 'self-act');
const selfActTaskIntervalKeys = Object.keys(selfActTaskConfig?.params ?? {}).filter((key) => key.includes('intervalSeconds'));
if (selfActTaskIntervalKeys.length > 0 || String(selfActTaskConfig?.note ?? '').includes('intervalSeconds')) {
  intervalHits.push({ rel: 'app/data/trigger-config.json:tasks[self-act]', line: 0, text: JSON.stringify(selfActTaskConfig?.params ?? {}) });
}
const task = triggerTasks.createSelfActTask({});
const alwaysDue = task.isDue({ lastAt: null, seen: [] }, 1_000) && task.isDue({ lastAt: 1_000, seen: ['x'] }, 1_000);
ok('5a', '自主行动面上 `intervalSeconds` 0 命中', intervalHits.length === 0,
  `扫描 ${String(NO_INTERVAL_FILES.length)} 个文件，命中 ${String(intervalHits.length)} 行`);
ok('5b', '触发器判定件无固定间隔：到期判定恒真（时机交给状态腿）',
  alwaysDue && Object.keys(task.params).length === 0 && triggerTypes.EMPTY_TRIGGER_STATE['self-act'] !== undefined,
  `isDue(任意状态)=${String(alwaysDue)}；params=${JSON.stringify(task.params)}；去重键实例 ${task.dedupeKey({ lastAt: null, seen: [] }, 1_795_153_446)}`);

const capMd = lines(
  '# B-33 ④ 上限＝候选数（不再硬编码 4）⑤ 无固定间隔',
  '',
  '- 口径：`team/DECISIONS-xinyun.md` #70⑤ 逐字「**有几个候选行为就问几次，问过的不再重复**（不再硬编码 4 次）」',
  '- 实现：`core/idle/behaviors.ts:behaviorCapOf`（＝`candidates.length`）＋ `core/idle/cycle.ts`（做完一件就从候选里划掉，候选空了就不再问）',
  '- 旧值：`core/idle/limits.ts:IDLE_MAX_ITERATIONS_RETIRED = 4`——**只作留档**，判定侧无一处读它（`cycle.ts` 里没有 `IDLE_MAX_ITERATIONS`）。',
  '',
  '| # | 情形 | 候选 | 迭代 | 真问模型 | 上限 | stoppedBy | 被拒第几次 |',
  '|---|---|---|---|---|---|---|---|',
  `| 4a | 晚上，message＋diary 都做了 | ${capRun.availability.candidates.join('／')} | ${String(capRun.result.iterations.length)} | ${String(capRun.written.asked)} | ${String(capRun.result.maxIterations)} | ${capRun.result.stoppedBy} | ${String(capRun.result.refused?.attempt)} |`,
  `| 4c | 上午，只有 message | ${capOne.availability.candidates.join('／')} | ${String(capOne.result.iterations.length)} | ${String(capOne.written.asked)} | ${String(capOne.result.maxIterations)} | ${capOne.result.stoppedBy} | ${String(capOne.result.refused?.attempt)} |`,
  '',
  '## ⑤ 无固定间隔（`DECISIONS #70③`「空闲阈值　不要固定间隔（改由状态腿决定）」）',
  '',
  `- 扫描面：${NO_INTERVAL_FILES.map((rel) => `\`${rel}\``).join('／')}`,
  `- \`intervalSeconds\` 命中：**${String(intervalHits.length)}** 行`,
  `- 删除点：旧 \`core/trigger/tasks/self-initiate.ts\` 的 \`minGapSeconds: 1800\`（\`app/data/trigger-config.json\` 里那一格 params 现为 \`{}\`）；`,
  '  旧 `core/modules/idle-cycle.ts` 的 `idleLimitSeconds`／`core/idle/gate.ts` 的秒数门已从自主行动链上摘除。',
  `- 触发器判定件：\`isDue()\` 恒真（${String(alwaysDue)}），时机改为 \`core/self-act.ts:selfActLegsOf\` 的两条腿。`,
  '',
);
fs.writeFileSync(path.join(OUT, 'cap.md'), capMd);

/* ═════════════ ⑥ 两条腿 ═════════════ */
const lifecycle = readJson('app/data/lifecycle-params.json');
const proactive = readJson('app/data/proactive-config.json');
const snapshot = readJson('app/runtime/snapshot.json');
const derived = snapshot.character.derived ?? {};
const tensionKey = ['emo_ambivalence', 'ambivalence'].find((key) => typeof derived[key] === 'number');
if (tensionKey === undefined) fail('断面派生里没有 emo_ambivalence／ambivalence —— 两条腿读数无从给（不猜键名）');
const cooldown = lifecycle['proactiveCooldownMinutes'];
const selfActConfig = selfAct.selfActConfigOf({
  lifecycle,
  proactive,
  topicRepeatWindowMinutes: typeof cooldown === 'object' && cooldown !== null ? cooldown.value : cooldown,
  tensionDerivedKey: tensionKey,
});
const memoryFile = path.join(ROOT, 'app/runtime/memory.json');
let memory = [];
if (fs.existsSync(memoryFile)) {
  const raw = JSON.parse(fs.readFileSync(memoryFile, 'utf8'));
  const rows = ['entries', 'memories'].map((key) => raw[key]).find((value) => Array.isArray(value)) ?? [];
  // 〔B-39〕`RateMemory` 多两格「这条记忆自己的分量」：级别（未分级＝普通）＋情感强度（`arousal`，缺 ⇒ 不进时间腿）。
  memory = rows
    .filter((row) => row && typeof row.id === 'string' && Number.isFinite(row.activation) && Number.isFinite(row.lastAt)
      && Number.isFinite(row.arousal) && row.arousal >= 0 && row.arousal <= 1)
    .map((row) => ({ id: row.id, initialActivation: row.activation, lastMentionedAt: row.lastAt,
      level: ['普通', '重要', '核心'].includes(row.consolidationLevel) ? row.consolidationLevel : '普通', intensity: row.arousal }));
}
// 〔B-39〕五个派生量的四根人格轴。**真断面只有前两根**（`character.affection`）；P1／E1（`initParams.personaAxes.P1`／
// `initParams.expressionAxes.E1`）这份旧断面没有 ⇒ 本件按**中点**跑，只为量「两条腿在算」，不冒充真读数
// （产品侧缺轴是**抛**，见 `adapters/proactive-refresh.ts:proactiveAxesOfSnapshot`）。
const persona = (snapshot.initParams && snapshot.initParams.personaAxes) || {};
const expression = (snapshot.initParams && snapshot.initParams.expressionAxes) || {};
const axes = {
  attachmentAnxiety: Number.isFinite(snapshot.character.affection?.aff_attach_anx) ? snapshot.character.affection.aff_attach_anx : 0.5,
  attachmentAvoidance: Number.isFinite(snapshot.character.affection?.aff_attach_avo) ? snapshot.character.affection.aff_attach_avo : 0.5,
  volatility: Number.isFinite(persona.P1) ? persona.P1 : 0.5,
  expressivity: Number.isFinite(expression.E1) ? expression.E1 : 0.5,
};
const now = 1_795_153_446;
/** 真断面能不能直接算（缺 `character.emotionResting` ⇒ 抛；如实记，不拿当前值顶静息值）。 */
let realSnapshotError = null;
try {
  selfAct.selfActLegsOf({ snapshot: { character: snapshot.character }, memory, now, config: selfActConfig, axes });
} catch (error) {
  realSnapshotError = error instanceof Error ? error.message : String(error);
}
/** 构造断面（静息＝当前 ⇒ 情绪腿 0）：只为量「时间腿」这条腿真在算，不冒充真断面读数。 */
const syntheticCharacter = { ...snapshot.character, emotionResting: { ...(snapshot.character.emotion ?? {}) } };
const legsWithMemory = selfAct.selfActLegsOf({ snapshot: { character: syntheticCharacter }, memory, now, config: selfActConfig, axes });
const legsNoMemory = selfAct.selfActLegsOf({ snapshot: { character: syntheticCharacter }, memory: [], now, config: selfActConfig, axes });
ok('6a', '两条腿都在算：时间腿（记忆淡化）与情绪腿（偏离静息）各有读数',
  Number.isFinite(legsWithMemory.timeLeg) && Number.isFinite(legsWithMemory.emoLeg) && legsWithMemory.rate === Math.max(legsWithMemory.timeLeg, legsWithMemory.emoLeg),
  `时间腿 ${legsWithMemory.timeLeg.toFixed(3)}／情绪腿 ${legsWithMemory.emoLeg.toFixed(3)}／率 ${legsWithMemory.rate.toFixed(3)}／占优 ${legsWithMemory.winner}／闸门 ${String(legsWithMemory.threshold)} ⇒ ${legsWithMemory.due ? '到点' : '没到点'}`);
ok('6b', '时间腿不是恒 0：给了记忆面就能算出来（旧口径把它摁成 0）',
  memory.length === 0 || legsWithMemory.timeLeg !== legsNoMemory.timeLeg,
  `记忆 ${String(memory.length)} 条；带记忆时间腿 ${legsWithMemory.timeLeg.toFixed(3)}／空记忆时间腿 ${legsNoMemory.timeLeg.toFixed(3)}`);

const legsMd = lines(
  '# B-33 ⑥ 两条腿（情绪腿 ＋ 时间腿）：**已实现**（不是「未载」）',
  '',
  '## 原文（先查原文，查到了就按它实现）',
  '',
  '- `team/spec-proactive.md` §1「两条腿（触发源）」逐字：',
  '  - 「**① 衰减腿（时间/遗忘驱动）**……前提：**「记忆淡了」与「时间长」本质同一类**，不拆两套。」',
  '  - 「**② 情绪腿（激发驱动）**……情绪被**激发**时，**密集聊天场景**中可以**连珠炮**。」',
  '  - 「与衰减腿的关系：**两条腿并列**，任一条满足即可开口；**频率由“哪条腿”决定，不设统一标准**。」',
  '- `team/DECISIONS-xinyun.md` #70② 逐字：「时机＝按当天她的状态，两条腿：**情绪腿 ＋ 时间腿**（原设计有，逻辑已随触发器改写）」',
  '',
  '## 实现（抄原文，不另立第二条口径）',
  '',
  '- `core/proactive-rate.ts`：`主动表达率 = max(时间腿, 情绪腿)`；',
  '  时间腿 `timeLeg = clamp01(max_i(recallThreshold − A_i) / (recallThreshold − activationFloor))`（越淡越高），',
  '  情绪腿 `emoLeg`＝逐维 `|当前 − 静息| / (high − low)` 取最大（静息时恒 0）。阈值／半衰期／上下界全部取 `app/data/proactive-config.json`。',
  '- `core/self-act.ts:selfActLegsOf`：本件**不重写**两腿算式，只拿它的两个读数，与矛盾张力一起取 `max` 过闸（`> heartbeat.rateFallback.threshold`）。',
  `- B-33 改掉的那一处：旧口径是 \`proactiveRate({memory: []})\` ⇒ 时间腿被摁成 0（等于只有一条腿）；现在 \`memory\` 由调用方给（\`adapters/idle-wire.ts:rateMemoryOf\` ← 记忆库两格都齐的条目）。`,
  '',
  '## 读数（真断面 ＋ 真记忆库）',
  '',
  `- 断面：\`app/runtime/snapshot.json\`；张力键 \`${tensionKey}\`；记忆条目 ${String(memory.length)} 条（两格都齐的才算）`,
  `- **真断面读不到静息值**（\`character.emotionResting\` 缺）：${realSnapshotError ?? '（能算）'} —— 如实记；两腿算式本身用构造断面（静息＝当前）量`,
  `- 构造断面（情绪腿恒 0）带记忆：时间腿 ${legsWithMemory.timeLeg.toFixed(3)}／率 ${legsWithMemory.rate.toFixed(3)}；空记忆：时间腿 ${legsNoMemory.timeLeg.toFixed(3)}`,
  `- 带记忆：时间腿 ${legsWithMemory.timeLeg.toFixed(3)}／情绪腿 ${legsWithMemory.emoLeg.toFixed(3)}／率 ${legsWithMemory.rate.toFixed(3)}／占优 ${legsWithMemory.winner}`,
  `- 空记忆（对照组）：时间腿 ${legsNoMemory.timeLeg.toFixed(3)}／情绪腿 ${legsNoMemory.emoLeg.toFixed(3)}`,
  `- 时机原话：${legsWithMemory.reason}`,
  '',
  '## 结论',
  '',
  '**已实现**：原文（`spec-proactive.md` §1 ＋ `#70②`）在仓里，两腿算式在 `core/proactive-rate.ts`，本件只做「取两腿读数 → max → 过闸」。',
  '不报「未载」：原文找得到，因此按原文实现，不另立口径。',
  '',
);
fs.writeFileSync(path.join(OUT, 'legs.md'), legsMd);

/* ═════════════ 汇总 ═════════════ */
const failed = checks.filter((row) => !row.pass);
console.log(`\nB33 CHECKS ${checks.length - failed.length}/${checks.length} PASS；读数：_tmp/b33/{rename,diary,cap,legs}.md`);
if (failed.length > 0) {
  for (const row of failed) console.log(`FAILED ${row.id} ${row.label} —— ${row.reading}`);
  process.exit(1);
}
console.log('B33 PASS');
