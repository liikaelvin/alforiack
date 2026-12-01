#!/usr/bin/env node
/**
 * app/scripts/b28-idle-struct.mjs —— 〔B-28〕**空闲提示词＝总提示词，只换"用户原话"那一格** 的判据与读数
 *
 * 跑法（cwd＝工作区根；先 tsc 出 `app/dist`）：
 *   $n app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json
 *   $n app/scripts/b28-idle-struct.mjs
 *
 * 产物（简报必交四份）：
 *   `_tmp/b28/struct.md` —— ① 两段提示词只差那一格（两侧 sha ＋ 逐行 diff ＋ 负控）
 *   `_tmp/b28/loop.md`   —— ② 第一次迭代提示词前 20 行／none 即止／说要 ⇒ 执行后再问 ③ 上限第 5 次被拒
 *   `_tmp/b28/disk.md`   —— ④ 真写盘（turns/ 多 2 条 origin:'idle'；日记进日记库、不进痕迹）
 *   `_tmp/b28/expect.md` —— ⑤ 查期待（2 条悬着按到期升序／空态负控制） ⑥ 清单不是任务
 *
 * 纪律：
 * - **模型口＝确定性桩**（不调真模型、不联网、不起服务）；提示词全文由本件留档；
 * - **判据读编译产物**（`app/dist/**`），不读源码字面；
 * - **不碰真实运行态**：轮档／日记／记忆库／账本都写在 `_tmp/b28/runtime/**`；
 * - 每条判据都有读数；任一条不成立 ⇒ exit 1。
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { pathToFileURL } from 'node:url';

const ROOT = process.cwd();
const OUT = path.join(ROOT, '_tmp', 'b28');
const RUNTIME = path.join(OUT, 'runtime');
fs.mkdirSync(OUT, { recursive: true });
const dist = (file) => pathToFileURL(path.join(ROOT, 'app', 'dist', file)).href;

const idle = await import(dist('core/idle/index.js'));
const render = await import(dist('core/prompt/render.js'));
const multi = await import(dist('core/multi-message.js'));
const injection = await import(dist('core/injection.js'));
const wire = await import(dist('adapters/idle-wire.js'));

const sha = (text) => crypto.createHash('sha256').update(text, 'utf8').digest('hex');
const sha16 = (text) => sha(text).slice(0, 16);
const fence = (text) => '```text\n' + text + '\n```';
const lines = (text, n) => text.split('\n').slice(0, n).join('\n');
const tail = (text, n) => text.split('\n').slice(-n).join('\n');
const lf = (text) => text.replace(/\r\n/g, '\n');

const checks = [];
function ok(id, label, pass, reading) {
  checks.push({ id, label, pass, reading });
  console.log(`${pass ? 'PASS' : 'FAIL'} ${id} ${label} —— ${reading}`);
  return pass;
}
const fail = (message) => { throw new Error(`[b28] ${message}`); };

/* ═════════════════════ 材料夹具（同一份材料，只换那一格） ═════════════════════
 * 说明：材料是**原样文本**（渲染器只搬不改写），所以这里给一份与产品同形的夹具：
 * ①「她此刻」＋「她和他之间」在产品里是同一段（`core/reply.ts` 把两段拼进 emotion），所以 emotion 写两截；
 * ② `sentence`＝**他的原话**（平时那一格的正文）；③ 其余材料（人设／世界…）在 `speech` 那一支里不出现，
 * 照样给齐——正好用来证明"换了那一格，别的什么都没动"。
 */
const HIS_WORDS = '我回来了，今天有点累。';
const materials = {
  persona: '你叫蓝安安，和他住在一起。',
  emotion: '你此刻有点闷，但不算难受。\n你和他之间：你想靠过去，又怕打扰他。',
  affection: '你和他很近。',
  derived: '整体偏淡，不算绷。',
  expression: '说短句，不解释。',
  world: '外面在下雨，夜里十一点。',
  sentence: HIS_WORDS,
};
const ctx = {
  model: 'qwen2.5-7b',
  tier: 'local',
  replyCapChars: 60,
  constraint: injection.DEFAULT_CONSTRAINT,
};
const MATERIALS_BLOCK = idle.idleMaterialsOf({
  blocks: [
    { title: '认知层', text: '【她自己的认知】\n- 他今天出门没带伞。' },
    { title: '心云', text: '- 他说过周末要修那盏灯。' },
  ],
  expectationDigest: '悬着 2 条（查了才知道是哪两条）',
});

/* ═════════════════════ ① 结构：两段提示词只差那一格 ═════════════════════ */
const pair = idle.idleSpeechPairOf({ materials, ctx, cell: idle.IDLE_INSTRUCTION });
const normalSystem = pair.normal.system;
const idleSystem = pair.idle.system;
const headLine = render.SPEECH_HEAD_LINES.join('\n');

/** 逐行 diff 的最小形状：公共前缀 ＋ 公共后缀之外的那一段（一段＝一个 hunk）。 */
function hunkOf(a, b) {
  const la = lf(a).split('\n'), lb = lf(b).split('\n');
  let prefix = 0;
  while (prefix < la.length && prefix < lb.length && la[prefix] === lb[prefix]) prefix += 1;
  let suffix = 0;
  while (suffix < la.length - prefix && suffix < lb.length - prefix
    && la[la.length - 1 - suffix] === lb[lb.length - 1 - suffix]) suffix += 1;
  return {
    prefix, suffix,
    pre: la.slice(0, prefix),
    midA: la.slice(prefix, la.length - suffix),
    midB: lb.slice(prefix, lb.length - suffix),
    post: la.slice(la.length - suffix),
    hunks: la.length === lb.length && prefix + suffix === la.length ? 0 : 1,
  };
}

const hunk = hunkOf(normalSystem, idleSystem);
// 判据 A（最强的一条方程）：把那一格换回去 ⇒ 与平时那份**逐字相同**
// 平时那份里 `HIS_WORDS` 只出现一次（在"用户原话"格里）⇒ 这个替换是唯一的、可逆的
const occurrences = normalSystem.split(HIS_WORDS).length - 1;
const swapBackOk = occurrences === 1 && idleSystem.split(idle.IDLE_INSTRUCTION).join(HIS_WORDS) === normalSystem;
ok('1a', '把那一格换回去 ⇒ 与平时那份逐字相同（sha 相等）', swapBackOk,
  `他的原话出现 ${String(occurrences)} 次；平时 sha256:${sha16(normalSystem)}／空闲 sha256:${sha16(idleSystem)}／换回后 sha256:${sha16(idleSystem.split(idle.IDLE_INSTRUCTION).join(HIS_WORDS))}`);

// 判据 B：真的逐行 diff ⇒ 只有一个 hunk，且 hunk 两侧正是"他的原话"与"空闲指令段"
const onlyCell = hunk.hunks === 1
  && hunk.midA.join('\n') === HIS_WORDS
  && hunk.midB.join('\n') === lf(idle.IDLE_INSTRUCTION).trimEnd()
  && hunk.pre.length + hunk.post.length === lf(normalSystem).split('\n').length - hunk.midA.length;
ok('1b', `逐行 diff：只有 1 个 hunk，位于"用户原话"那一格（前缀 ${String(hunk.prefix)} 行／后缀 ${String(hunk.post.length)} 行全等）`,
  hunk.hunks === 1 && onlyCell,
  `hunk −${String(hunk.midA.length)} 行／＋${String(hunk.midB.length)} 行；删去的是他的原话=${String(hunk.midA.join('\n') === HIS_WORDS)}；加上的是 §一 逐字=${String(hunk.midB.join('\n') === lf(idle.IDLE_INSTRUCTION).trimEnd())}`);

// 判据 C：位置——那一格在"她此刻"之后、"输出要求"之前（不是另起一份、不是追加在末尾）
const idxCell = idleSystem.indexOf(idle.IDLE_INSTRUCTION);
const idxLastRequirement = idleSystem.lastIndexOf(multi.MULTI_MESSAGE_RULE);
const idxEmotion = idleSystem.indexOf(lf(materials.emotion).split('\n')[0]);
const positionOk = idxEmotion >= 0 && idxCell > idxEmotion && idxCell < idxLastRequirement;
ok('1c', '那一格的位置：在她此刻之后、输出要求之前（第 ③ 块，不是末尾追加）', positionOk,
  `他/她此刻 offset=${String(idxEmotion)} ＜ 那一格 offset=${String(idxCell)} ＜ 输出要求 offset=${String(idxLastRequirement)}`);

// 判据 D：头部照旧是同一份六行纪律（复用 `SPEECH_HEAD_LINES`，不写死行数）
const headOk = render.SPEECH_HEAD_LINES.length > 0
  && normalSystem.startsWith(headLine) && idleSystem.startsWith(headLine)
  && render.SPEECH_HEAD_LINES.every((line, i) => idleSystem.split('\n')[i] === line);
ok('1d', '两段开头同为总提示词头部（行数与顺序取 `SPEECH_HEAD_LINES`）', headOk,
  `head ${String(render.SPEECH_HEAD_LINES.length)} 行；行行相同=${String(render.SPEECH_HEAD_LINES.every((line, i) => idleSystem.split('\n')[i] === line))}`);

// 判据 E（负控）：材料动一个字 ⇒ 必须有 hunk 落在那一格之外 ⇒ 仪器能认出"别处也动了"
const materials2 = { ...materials, emotion: `${materials.emotion}（雨停了。）` };
const pair2 = idle.idleSpeechPairOf({ materials: materials2, ctx, cell: idle.IDLE_INSTRUCTION });
const negHunk = hunkOf(normalSystem, pair2.idle.system); // 左边是旧材料、右边是新材料+空闲格
const negOk = !(negHunk.hunks === 1 && negHunk.midA.join('\n') === HIS_WORDS);
ok('1e', '负控：材料改一个字 ⇒ 不再是"只差一格"（仪器真看别处）', negOk,
  `hunk −${String(negHunk.midA.length)} 行／＋${String(negHunk.midB.length)} 行；左中段＝他的原话=${String(negHunk.midA.join('\n') === HIS_WORDS)}；空闲 sha256 也变（${sha16(pair2.idle.system)} ≠ ${sha16(idleSystem)}）`);

/* ═════════════════════ ② 循环：第一次迭代／none 即止／说要再问 ═════════════════════ */
const speechFactory = idle.idleSpeechFactoryOf({ materials, ctx });
const asked = [];
const noneCycle = await idle.runIdleCycle({
  materials: MATERIALS_BLOCK,
  speech: speechFactory,
  ask: (cell, speech) => {
    asked.push({ cell, system: speech?.system ?? null, messages: speech?.messages ?? [] });
    return '{"action":"none","messages":[],"diary":""}';
  },
  perform: () => { throw new Error('none 时不该执行任何动作'); },
});
const first = asked[0];
const firstIteration = noneCycle.iterations[0];
const firstOk = asked.length === 1 && noneCycle.iterations.length === 1
  && first?.system !== null && first.system.startsWith(headLine)
  && first.system.includes(idle.IDLE_INSTRUCTION)
  && first.system.includes(idle.IDLE_MATERIALS_TITLE)
  && first.messages.length === 1 && first.messages[0].content === first.cell.trim(); // messages 里那一句就是那一格（同一格派生，不另给一份）
const firstCellHasMaterials = first?.cell.startsWith(idle.IDLE_INSTRUCTION) === true && first.cell.includes(idle.IDLE_MATERIALS_TITLE);
ok('2a', '第一次迭代：提示词＝总提示词（六行纪律在）＋那一格（§一逐字＋回顾材料）', firstOk && firstCellHasMaterials,
  `ask ${String(asked.length)} 次／迭代 ${String(noneCycle.iterations.length)}／总提示词 ${String([...first.system].length)} 字 sha256:${sha16(first.system)}／那一格 ${String([...first.cell].length)} 字 sha256:${sha16(first.cell)}`);
ok('2b', 'none ⇒ 1 次即止（不追问、不轮到第二迭代）', noneCycle.stoppedBy === 'none' && asked.length === 1,
  `结束原因 ${noneCycle.stoppedBy}／ask ${String(asked.length)} 次／迭代 ${String(noneCycle.iterations.length)}`);

const msgAsked = [];
const performed = [];
const msgCycle = await idle.runIdleCycle({
  materials: MATERIALS_BLOCK,
  speech: speechFactory,
  ask: (cell, speech) => {
    msgAsked.push({ cell, system: speech?.system ?? null });
    return msgAsked.length === 1
      ? '{"action":"message","messages":["雨还没停吗。","你要是冻着了别说我没提醒。"],"diary":""}'
      : '{"action":"none","messages":[],"diary":""}';
  },
  perform: (reply) => { performed.push(...reply.messages); },
});
const second = msgAsked[1];
const secondOk = msgCycle.iterations.length === 2 && performed.length === 2
  && msgCycle.iterations[1]?.promptKind === 'follow-up'
  && second?.system !== null && second.system.startsWith(headLine)
  && second.system.includes(idle.IDLE_FOLLOW_UP)
  && msgCycle.iterations[0]?.system !== null;
ok('2c', '说要（message）⇒ 执行 2 条后再问一次（§二 逐字，仍挂在总提示词里）', secondOk,
  `迭代 ${String(msgCycle.iterations.length)}／执行 ${String(performed.length)} 条／第二次 promptKind=${String(msgCycle.iterations[1]?.promptKind)}／第二次总提示词 sha256:${sha16(second?.system ?? '')}`);

/* ═════════════════════ ③ 上限＝候选数（B-33 改口：DECISIONS #70⑤） ═════════════════════ */
/* 旧口径「最多 4 次、第 5 次被拒」已废止；现在「有几个候选行为就问几次，问过的不再重复」。 */
const capUpper = idle.SELF_ACT_BEHAVIORS.length; // ＝候选数（两个候选都可用）
const capAsked = [];
const capCycle = await idle.runIdleCycle({
  materials: MATERIALS_BLOCK,
  speech: speechFactory,
  ask: (cell, speech) => {
    capAsked.push({ cell, system: speech?.system ?? null });
    return capAsked.length === 1
      ? '{"action":"message","messages":["还在。"],"diary":""}'
      : '{"action":"diary","messages":[],"diary":"然后写日记。"}';
  },
  perform: () => {},
});
const capOk = capCycle.iterations.length === capUpper
  && capCycle.stoppedBy === 'cap'
  && capCycle.refused?.attempt === capUpper + 1
  && capAsked.length === capUpper
  && capAsked.every((row) => row.system !== null && row.cell.startsWith(row.cell.includes(idle.IDLE_FOLLOW_UP) ? idle.IDLE_FOLLOW_UP : idle.IDLE_INSTRUCTION));
ok('3a', `两个候选都做过 ⇒ 迭代 ${String(capUpper)} 次即止、第 ${String(capUpper + 1)} 次不再问（一次都没多问模型）`, capOk,
  `迭代 ${String(capCycle.iterations.length)}／真问 ${String(capAsked.length)} 次／被拒第 ${String(capCycle.refused?.attempt)} 次／上限＝候选数 ${String(capUpper)}`);

/* ═════════════════════ ④ 真写盘 ═════════════════════ */
const turnsDir = path.join(RUNTIME, 'turns');
fs.rmSync(turnsDir, { recursive: true, force: true });
fs.mkdirSync(turnsDir, { recursive: true });
const snapshot = JSON.parse(fs.readFileSync(path.join(ROOT, 'app', 'runtime', 'snapshot.json'), 'utf8'));
const slice = {
  emotion: snapshot.character.emotion,
  derived: snapshot.character.derived,
  weather: typeof snapshot.world?.weather === 'string' ? snapshot.world.weather : null,
  daypart: typeof snapshot.world?.daypart === 'string' ? snapshot.world.daypart : null,
};
const atSeconds = 1_795_153_446;
const messages = ['雨停了一会儿。', '你要是回来了，就当没听见我叫你。'];
const written = wire.writeIdleMessages({ messages, turnsDir, atEpochSeconds: atSeconds, slice });
const readBack = wire.readIdleTurns(turnsDir);
const diskRows = readBack.files.map((file) => {
  const raw = JSON.parse(fs.readFileSync(file.path, 'utf8'));
  return { turn: file.turn, path: path.relative(ROOT, file.path).split(path.sep).join('/'), origin: raw.origin, what: raw.input?.what };
});
const diskOk = written.length === 2 && readBack.count === 2
  && diskRows.every((row) => row.origin === 'idle')
  && diskRows[0].what === messages[0] && diskRows[1].what === messages[1];
ok('4a', '发 2 条 ⇒ turns/ 多 2 条、每条 origin=idle、原文一致（既有写口＋既有读口）', diskOk,
  `写入 ${String(written.length)} 条／目录 ${String(readBack.count)} 个轮档／读回 origin=${diskRows.map((row) => row.origin).join('／')}`);

const diaryDir = path.join(RUNTIME, 'diary');
const memoryFile = path.join(RUNTIME, 'memory.json');
fs.rmSync(diaryDir, { recursive: true, force: true });
fs.rmSync(memoryFile, { force: true });
const dayKey = new Date(atSeconds * 1000).toISOString().slice(0, 10);
const dayEndSeconds = Date.UTC(Number(dayKey.slice(0, 4)), Number(dayKey.slice(5, 7)) - 1, Number(dayKey.slice(8, 10)), 23, 59, 0) / 1000;
const diaryText = '今天雨下到一半就停了。我在窗边站了一会儿。铁皮还在睡，我没叫它。';
const beforeCount = wire.diaryLibraryCount(memoryFile);
const turnsBeforeDiary = wire.readIdleTurns(turnsDir).count;
const diaryRun = await wire.writeIdleDiary({ dayKey, text: diaryText, fresh: [], memoryFile, diaryDir, dayEndSeconds });
const afterCount = wire.diaryLibraryCount(memoryFile);
const turnsAfterDiary = wire.readIdleTurns(turnsDir).count;
const diaryFile = path.join(diaryDir, `${dayKey}.md`);
const diaryMd = fs.existsSync(diaryFile) ? fs.readFileSync(diaryFile, 'utf8').trim() : '（没写出来）';
const libEntries = JSON.parse(fs.readFileSync(memoryFile, 'utf8')).entries;
const diaryOk = diaryRun.run.written === true && afterCount === beforeCount + 1 && diaryMd === diaryText
  && turnsAfterDiary === turnsBeforeDiary;
ok('4b', '日记 ⇒ 日记库多 1 条、turns/ 一条不多（日记不进痕迹）', diaryOk,
  `written=${String(diaryRun.run.written)}／entries ${String(beforeCount)}→${String(afterCount)}／轮档数 ${String(turnsBeforeDiary)}→${String(turnsAfterDiary)}／落点 ${path.relative(ROOT, diaryFile).split(path.sep).join('/')}`);

/* ═════════════════════ ⑤ 查期待 ═════════════════════ */
const expectFile = path.join(RUNTIME, 'expectations.json');
const nowMs = 1_795_153_446_000;
const record = (id, what, dueAt, state, kind, weight) => ({
  id, what, at: nowMs - 3_600_000, dueAt, state, fulfilledAt: state === 'fulfilled' ? nowMs - 600_000 : null,
  matchedBy: state === 'fulfilled' ? '他：周日我来' : null, source: '原话', kind, weight,
  family: what.replace(/[^\p{Script=Han}]/gu, ''), hits: 1,
});
const records = [
  record('e-late', '他说周日来', nowMs + 2 * 3_600_000, 'pending', 'explicit', 0.62),
  record('e-early', '她等他回那句晚安', nowMs + 30 * 60_000, 'pending', 'implicit', 0.34),
  record('e-done', '他答应带伞', nowMs - 3_600_000, 'fulfilled', 'explicit', 0.5),
  record('e-miss', '他说晚上打电话', nowMs - 7_200_000, 'missed', 'explicit', 0.4),
];
fs.writeFileSync(expectFile, `${JSON.stringify({ kind: 'expectation-window', version: 'expectation-window/v1', updatedAt: nowMs, records }, null, 2)}\n`, 'utf8');
const lookup = wire.lookupIdleExpectations({ nowMs, file: expectFile });
const sortedOk = lookup.count === 2 && lookup.rows[0].dueAt <= lookup.rows[1].dueAt
  && lookup.rows[0].what === '她等他回那句晚安' && lookup.text.split('\n').length === 2;
const noInternals = !/\d\.\d/u.test(lookup.text) && !lookup.text.includes('family') && !lookup.text.includes('hits')
  && !/emo_|aff_|exp_/u.test(lookup.text);
ok('5a', '造 2 条悬着期待 ⇒ 返回 2 条、按到期升序、不给维名/数值', sortedOk && noInternals,
  `count=${String(lookup.count)}／到期升序 ${lookup.rows.map((row) => String(row.dueAt)).join(' ≤ ')}／回执 2 行`);

const missing = wire.lookupIdleExpectations({ nowMs, file: path.join(RUNTIME, 'no-such-ledger.json') });
const emptyFile = path.join(RUNTIME, 'empty-ledger.json');
fs.writeFileSync(emptyFile, `${JSON.stringify({ kind: 'expectation-window', version: 'expectation-window/v1', updatedAt: nowMs, records: [records[2]] }, null, 2)}\n`, 'utf8');
const empty = wire.lookupIdleExpectations({ nowMs, file: emptyFile });
const emptyOk = missing.text === idle.EXPECTATION_EMPTY_TEXT && missing.code === 'ledger-missing'
  && empty.text === idle.EXPECTATION_EMPTY_TEXT && empty.code === 'none-pending';
ok('5b', '负控制：账本缺件／账本在但没悬着 ⇒ 都是「还没有在等什么」（code 区分）', emptyOk,
  `缺件 code=${missing.code}；空账本 code=${empty.code}；text 同一句=${String(missing.text === empty.text)}`);

/* ═════════════════════ ⑥ 清单不是任务 ═════════════════════ */
const nagWords = ['真的不做吗', '真不做吗', '确定不做', '要不要再考虑', '再想想'];
const nagHits = asked.filter((row) => nagWords.some((word) => row.cell.includes(word) || (row.system ?? '').includes(word))).length;
const quietOk = asked.length === 1 && noneCycle.stoppedBy === 'none' && nagHits === 0 && msgAsked.length === 2;
ok('6a', '回 none ⇒ 不被追问"真的不做吗"（一次 ask 就收工）', quietOk,
  `ask ${String(asked.length)} 次／追问关键词命中 ${String(nagHits)} 次／第二问只在"她做了事"之后才有=${String(msgAsked.length === 2)}`);

/* ═════════════════════ 写法：四份读数 ═════════════════════ */
const fingerprint = sha16(JSON.stringify(checks.map((row) => [row.id, row.pass])));
const verdict = checks.every((row) => row.pass) ? 'PASS' : 'FAIL';
const diffBlock = [
  `@@ −第 ${String(hunk.prefix + 1)} 行 ＋第 ${String(hunk.prefix + 1)} 行 @@（那一格）`,
  ...hunk.midA.map((line) => `- ${line}`),
  ...hunk.midB.map((line) => `+ ${line}`),
].join('\n');

const structMd = `# B-28 读数 · ① 结构：空闲提示词＝总提示词，只把"用户原话"那一格换成空闲指令段
（生成：\`app/scripts/b28-idle-struct.mjs\`；指纹 ${fingerprint}；结论 ${verdict}；模型口＝确定性桩）

## ①-a 两侧指纹（同一份材料、同一 ctx、同一条 \`renderPrompt(…,'speech',…)\`）

材料＝**夹具**（同形的原样文本：人设／她此刻＋她和他之间／感情／整体感受／说话方式／世界／他的原话）。
判据不依赖材料真假：两次渲染的入参**除 \`sentence\` 槽外完全相同** ⇒ diff 只可能落在那一格。

| 侧 | 那一格的正文 | 总提示词 sha256 | 字数 |
|---|---|---|---|
| 平时（他的原话） | \`${HIS_WORDS}\` | \`${sha(normalSystem)}\` | ${String([...normalSystem].length)} |
| 空闲（§一 逐字） | \`core/idle/spec.ts:IDLE_INSTRUCTION\`（${String([...idle.IDLE_INSTRUCTION].length)} 字，sha256:\`${sha(idle.IDLE_INSTRUCTION)}\`） | \`${sha(idleSystem)}\` | ${String([...idleSystem].length)} |

**换回去即逐字相同**：\`idleSystem.replace(§一, 他的原话) === normalSystem\` ⇒ ${String(swapBackOk)}（他的原话在平时那份里出现 ${String(occurrences)} 次）。

## ①-b 逐行 diff（唯一一个 hunk；\`\\r\\n\` 只为显示折成 \`\\n\`，指纹按原文算）

${fence(diffBlock)}

- 公共前缀 ${String(hunk.prefix)} 行、公共后缀 ${String(hunk.post.length)} 行——**全等**；
- 删去的那一段＝他的原话（${String(hunk.midA.join('\n') === HIS_WORDS)}）；加上来的那一段＝§一 逐字（${String(hunk.midB.join('\n') === lf(idle.IDLE_INSTRUCTION).trimEnd())}）。

**那一格在提示词里的位置**（不是末尾追加）：

${fence(tail(`…（前 ${String(hunk.prefix)} 行＝六行纪律＋她此刻）\n${lf(idle.IDLE_INSTRUCTION).split('\n').slice(0, 2).join('\n')}\n…（后 ${String(hunk.post.length)} 行＝输出要求＋连发约定）`, 6))}

- 判据：她此刻 offset=${String(idxEmotion)} ＜ 那一格 offset=${String(idxCell)} ＜ 输出要求 offset=${String(idxLastRequirement)} ⇒ ${String(positionOk)}
- 两段开头同为总提示词头部（\`SPEECH_HEAD_LINES\` ${String(render.SPEECH_HEAD_LINES.length)} 行，行行相同）⇒ ${String(headOk)}

## ①-c 负控：材料动一个字，仪器必须看见"别处也动了"

把 \`emotion\` 末尾加一句「（雨停了。）」再渲空闲那份：diff 的 − 段**不再等于**他的原话（${String(negHunk.midA.join('\n') === HIS_WORDS)}），
空闲 sha256 也变（\`${sha16(pair2.idle.system)}\` ≠ \`${sha16(idleSystem)}\`）⇒ 判据不是恒绿。

## 判据汇总

${checks.filter((row) => ['1a', '1b', '1c', '1d', '1e'].includes(row.id)).map((row) => `- ${row.pass ? 'PASS' : 'FAIL'} ${row.id} ${row.label}`).join('\n')}
`;

const loopMd = `# B-28 读数 · ② 循环（第一次迭代／none 即止／说要再问） ③ 上限
（生成：\`app/scripts/b28-idle-struct.mjs\`；指纹 ${fingerprint}；模型口＝确定性桩，不联网）

## ②-a 第一次迭代的提示词（**前 20 行原文**；头部→那一格→输出要求）

${fence(lines(first?.system ?? '', 20))}

- 总提示词 ${String([...(first?.system ?? '')].length)} 字，sha256:\`${sha16(first?.system ?? '')}\`；那一格（§一＋回顾材料）${String([...(first?.cell ?? '')].length)} 字，sha256:\`${sha16(first?.cell ?? '')}\`
- \`ask\` 收到的用户轮＝那一格本身（\`messages[0].content\` 以 §一 开头）＝${String(first?.messages?.[0]?.content?.startsWith(idle.IDLE_INSTRUCTION) === true)}

那一格的尾部（回顾材料块；接在 §一 之后、仍在"用户原话"那一格里）：

${fence(tail(first?.cell ?? '', 14))}

## ②-b 说 none ⇒ 1 次即止

- 迭代 ${String(noneCycle.iterations.length)} 次／ask ${String(asked.length)} 次／结束原因 \`${noneCycle.stoppedBy}\` ⇒ ${String(quietOk)}

## ②-c 说要（message）⇒ 真执行后再问一次（§二 逐字，仍挂在总提示词里）

- 第 1 迭代 \`${String(msgCycle.iterations[0]?.reply?.action)}\`（执行 ${String(performed.length)} 条）⇒ 第 2 迭代 \`${String(msgCycle.iterations[1]?.promptKind)}\`
- 第二次"那一格"原文（§二逐字，sha256:\`${sha16(second?.cell ?? '')}\`）：

${fence(second?.cell ?? '')}

- 它在第二次总提示词里的位置（前 6 行＝头部，随后是那一格；sha256:\`${sha16(second?.system ?? '')}\`）：

${fence(lines(second?.system ?? '', 16))}

## ③ 上限＝候选数：两个候选都做过 ⇒ 第 ${String(capUpper + 1)} 次不再问

- 迭代 ${String(capCycle.iterations.length)} 次（上限＝候选数 ${String(capCycle.maxIterations)}）／真的问了模型 ${String(capAsked.length)} 次／结束原因 \`${capCycle.stoppedBy}\` ⇒ ${String(capOk)}
- 第 ${String(capCycle.refused?.attempt)} 次被拒，回执原文：

${fence(capCycle.refused?.text ?? '')}

- 被拒时**本该发出去**的那一格（§二逐字，未发送）：

${fence(capCycle.refused?.prompt ?? '')}

## 判据汇总

${checks.filter((row) => ['2a', '2b', '2c', '3a'].includes(row.id)).map((row) => `- ${row.pass ? 'PASS' : 'FAIL'} ${row.id} ${row.label}`).join('\n')}
`;

const diskMd = `# B-28 读数 · ④ 真写盘（turns/ 与日记）
（生成：\`app/scripts/b28-idle-struct.mjs\`；指纹 ${fingerprint}；写在 \`_tmp/b28/runtime/**\`，不动 \`app/runtime/**\`）

## ④-a 她说的话 ⇒ 既有轮档 \`turns/\`，记号 \`origin:'idle'\`

| # | 轮档 | origin | input.what（原文） |
|---|---|---|---|
${diskRows.map((row, i) => `| ${String(i + 1)} | \`${row.path}\` | \`${String(row.origin)}\` | ${row.what} |`).join('\n')}

- 写口 \`core/trace-store.ts:writeTurnFile\`（既有：同一份 \`turn-cache-schema.json\` 尺子、同一轮号算法）；读口 \`listTurnFiles\`／\`readLastTurn\` ⇒「与真实对话同一读取器」
- 发 ${String(written.length)} 条 ⇒ 目录 ${String(readBack.count)} 个轮档；每条 origin=\`idle\`，原文逐字回读一致 ⇒ ${String(diskOk)}

## ④-b 日记 ⇒ 进日记库，不进痕迹

- \`writeDiary\`（既有日记写口）：正文 \`${path.relative(ROOT, diaryFile).split(path.sep).join('/')}\`，正文逐字＝她写的＝${String(diaryMd === diaryText)}
- 日记库 \`entries\` ${String(beforeCount)}→${String(afterCount)}（新条目 id=\`${String(libEntries[libEntries.length - 1]?.id)}\`，kind=\`${String(libEntries[libEntries.length - 1]?.kind)}\`）
- \`turns/\` 轮档数 ${String(turnsBeforeDiary)}→${String(turnsAfterDiary)}（**日记不产轮档、不进痕迹**）⇒ ${String(diaryOk)}

## 判据汇总

${checks.filter((row) => ['4a', '4b'].includes(row.id)).map((row) => `- ${row.pass ? 'PASS' : 'FAIL'} ${row.id} ${row.label}`).join('\n')}
`;

const expectMd = `# B-28 读数 · ⑤ 查期待（只读口） ⑥ 清单不是任务
（生成：\`app/scripts/b28-idle-struct.mjs\`；指纹 ${fingerprint}）

## ⑤ 查期待：悬着的期待，按到期升序

账本（\`_tmp/b28/runtime/expectations.json\`）四条：2 条 \`pending\`、1 条 \`fulfilled\`、1 条 \`missed\`（后者只在 \`includeMissed\` 时出现）。

回执原文（她的视角）：

${fence(lookup.text)}

- count=${String(lookup.count)}／到期升序 ${lookup.rows.map((row) => String(row.dueAt)).join(' ≤ ')}／每行含 what／到期／明示或隐形／分量圆点
- 不给维名与数值：回执里没有 \`family\`／\`hits\`／\`weight\` 原始数、没有 \`emo_*\` 维名 ⇒ ${String(noInternals)}

## ⑤-b 负控制：没有悬着的期待

- 账本缺件：code=\`${missing.code}\`，text=${JSON.stringify(missing.text)}
- 账本在但一条都没悬着：code=\`${empty.code}\`，text=${JSON.stringify(empty.text)} ⇒ 同一句「还没有在等什么」${String(empty.text === idle.EXPECTATION_EMPTY_TEXT)}

## ⑥ 清单不是任务

- 回 \`none\` ⇒ ask ${String(asked.length)} 次、迭代 ${String(noneCycle.iterations.length)} 次、结束原因 \`${noneCycle.stoppedBy}\`
- 追问关键词（${nagWords.map((w) => `「${w}」`).join('')}）在两次提示词里命中 ${String(nagHits)} 次 ⇒ 清单没被当成任务
- 第二次提问只在"她真的做了事"之后才出现（message 那条路）⇒ ${String(msgAsked.length === 2)}

## 判据汇总

${checks.filter((row) => ['5a', '5b', '6a'].includes(row.id)).map((row) => `- ${row.pass ? 'PASS' : 'FAIL'} ${row.id} ${row.label}`).join('\n')}
`;

fs.writeFileSync(path.join(OUT, 'struct.md'), structMd, 'utf8');
fs.writeFileSync(path.join(OUT, 'loop.md'), loopMd, 'utf8');
fs.writeFileSync(path.join(OUT, 'disk.md'), diskMd, 'utf8');
fs.writeFileSync(path.join(OUT, 'expect.md'), expectMd, 'utf8');
console.log(`\nreadouts: _tmp/b28/{struct,loop,disk,expect}.md（指纹 ${fingerprint}）`);
console.log(`${verdict} B-28 IDLE STRUCT —— ${checks.filter((row) => row.pass).length}/${checks.length}`);
process.exit(checks.every((row) => row.pass) ? 0 : 1);
