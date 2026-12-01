#!/usr/bin/env node
/**
 * app/scripts/b27-idle-check.mjs —— 〔B-27〕**空闲循环 ＋ 查期待** 的判据与读数
 *
 * 跑法（cwd＝工作区根；先 tsc 出 `app/dist`）：
 *   $n app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json
 *   $n app/scripts/b27-idle-check.mjs
 *
 * 产物（简报必交三份）：
 *   `_tmp/b27/loop.md`   —— ⓪ 逐字核 ＋ ① 循环形状 ＋ ② none／message 两条路 ＋ ③ 上限
 *   `_tmp/b27/disk.md`   —— ④ 真写盘（turns/ 多 2 条 origin:'idle'；日记库多 1 条）
 *   `_tmp/b27/expect.md` —— ⑤ 查期待（2 条悬着／按到期升序／负控制空态）＋ ⑥ 清单不是任务
 *
 * 纪律：
 * - **模型口＝确定性桩**（不调真模型、不联网、不起服务）：桩只回预先写好的 JSON，提示词全文由本件留档；
 * - **判据全部读编译产物**（`app/dist/**`），不读源码字面——判的是「跑起来的东西」；
 * - **不碰真实运行态**：轮档／日记／记忆库／账本都写在 `_tmp/b27/runtime/**`；只读 `app/runtime/snapshot.json` 取断面切片；
 * - 每条判据都有**读数＋指纹**；任一条不成立 ⇒ 本件 exit 1（不是「打印一堆绿」）。
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { pathToFileURL } from 'node:url';

const ROOT = process.cwd();
const OUT = path.join(ROOT, '_tmp', 'b27');
const RUNTIME = path.join(OUT, 'runtime');
fs.mkdirSync(OUT, { recursive: true });
const dist = (file) => pathToFileURL(path.join(ROOT, 'app', 'dist', file)).href;

const idle = await import(dist('core/idle/index.js'));
const wire = await import(dist('adapters/idle-wire.js'));
const turnCtx = await import(dist('core/turn-context.js'));

const sha = (text) => crypto.createHash('sha256').update(text, 'utf8').digest('hex').slice(0, 16);
const fence = (text) => '```text\n' + text + '\n```';
const lines = (text, n) => text.split('\n').slice(0, n).join('\n');
const tail = (text, n) => text.split('\n').slice(-n).join('\n');

const checks = [];
function ok(id, label, pass, reading) {
  checks.push({ id, label, pass, reading });
  console.log(`${pass ? 'PASS' : 'FAIL'} ${id} ${label} —— ${reading}`);
  return pass;
}
const fail = (message) => { throw new Error(message); };

/* ═════════════════════ ⓪ 提示词逐字核（含负控） ═════════════════════ */
const specFile = path.join(ROOT, 'team', 'spec-idle-loop.md');
const specText = fs.readFileSync(specFile, 'utf8');
const specFences = [...specText.matchAll(/```text\r?\n([\s\S]*?)```/g)].map((m) => m[1]);
if (specFences.length !== 2) fail(`spec-idle-loop.md 应有两个 \`\`\`text 块，实得 ${String(specFences.length)}`);
const chompOne = (text) => (text.endsWith('\r\n') ? text.slice(0, -2) : text.endsWith('\n') ? text.slice(0, -1) : text);
const [specInstruction, specFollowUp] = specFences.map(chompOne);

const verbatimInstruction = specInstruction === idle.IDLE_INSTRUCTION;
const verbatimFollowUp = specFollowUp === idle.IDLE_FOLLOW_UP;
// 负控：把一个字改掉，比较必须能红（否则「比较」恒绿、逐字核没意义）
const mutated = specInstruction.replace('你此刻没有在跟任何人说话。', '你此刻没有在跟任何人讲话。');
const negControl = mutated !== specInstruction && mutated !== idle.IDLE_INSTRUCTION;
ok('0a', '§一 逐字（运行常量 vs spec 现抽）', verbatimInstruction, `${[...specInstruction].length} 字／sha256:${sha(specInstruction)} ≡ 编译常量 sha256:${sha(idle.IDLE_INSTRUCTION)}`);
ok('0b', '§二 逐字', verbatimFollowUp, `${specFollowUp.split('\n').length} 行／sha256:${sha(specFollowUp)} ≡ 编译常量 sha256:${sha(idle.IDLE_FOLLOW_UP)}`);
ok('0c', '逐字核负控（改一个字必须被认出来）', negControl, `改后 sha256:${sha(mutated)}（与常量不同 ⇒ 比较真的看字）`);

/* ═════════════════════ ① 循环形状 ═════════════════════ */
const gates = [
  { label: '空闲到点（1800s）', reading: idle.idleGate({ now: 1_795_000_000, lastActivityAt: 1_795_000_000 - 1800, idleLimitSeconds: wire.IDLE_TRIGGER_SECONDS.value }) },
  { label: '还不到点（100s）', reading: idle.idleGate({ now: 1_795_000_000, lastActivityAt: 1_795_000_000 - 100, idleLimitSeconds: wire.IDLE_TRIGGER_SECONDS.value }) },
  { label: '判不出（没有活动记录）', reading: idle.idleGate({ now: 1_795_000_000, lastActivityAt: null, idleLimitSeconds: wire.IDLE_TRIGGER_SECONDS.value }) },
];
const gateOk = gates[0].reading.due === true && gates[1].reading.due === false && gates[2].reading.due === false;
ok('1a', '空闲触发判定', gateOk, gates.map((row) => `${row.label}：due=${String(row.reading.due)}／${row.reading.reason}`).join('；'));

const reviewBlocks = wire.readIdleReviewBlocks();
const materials = idle.idleMaterialsOf({ blocks: reviewBlocks });
const prompts = [];
const names = ['她说一句', '她写日记', '她说两句', '三个都拒', '她追加'];
let callIndex = 0;
const firstCycle = await idle.runIdleCycle({
  materials,
  ask: (prompt) => { prompts.push(prompt); callIndex += 1; return '{"action":"none","messages":[],"diary":""}'; },
  perform: () => { throw new Error('none 时不该执行任何动作'); },
  lookup: () => '（本段桩不查）',
});
const firstPrompt = firstCycle.iterations[0]?.prompt ?? '';
const firstOk = firstCycle.iterations.length === 1
  && firstPrompt.startsWith(idle.IDLE_INSTRUCTION)
  && firstPrompt.includes('下面给出你能干的候选清单：')
  && firstPrompt.includes('一、给他发消息')
  && firstPrompt.includes('二、写日记')
  && firstPrompt.includes(idle.IDLE_MATERIALS_TITLE);
ok('1b', '第一迭代提示词＝§一逐字＋回顾材料（含候选清单）', firstOk,
  `第 1 轮 prompt ${[...firstPrompt].length} 字，前 20 行见下（材料块从第 ${String(firstPrompt.split('\n').findIndex((line) => line.includes(idle.IDLE_MATERIALS_TITLE)) + 1)} 行起）`);

/* ═════════════════════ ② none 即结束／message 后必再问 ═════════════════════ */
const performLog = [];
const twoCalls = [];
const noneCycle = await idle.runIdleCycle({
  materials,
  ask: () => { twoCalls.push('ask'); return '{"action":"none","messages":[],"diary":""}'; },
  perform: () => { performLog.push('不该执行'); },
});
const noneOk = noneCycle.iterations.length === 1 && noneCycle.stoppedBy === 'none' && twoCalls.length === 1 && performLog.length === 0;
ok('2a', '说 none ⇒ 迭代 1 次就结束', noneOk, `迭代 ${String(noneCycle.iterations.length)}／ask ${String(twoCalls.length)} 次／结束原因 ${noneCycle.stoppedBy}`);

const msgPrompts = [];
const msgPerformed = [];
const msgCycle = await idle.runIdleCycle({
  materials,
  ask: (prompt) => {
    msgPrompts.push(prompt);
    return msgPrompts.length === 1
      ? '{"action":"message","messages":["铁皮刚才在窗台上又蹲了一会儿。","你要是回来了，我就当没说过。"],"diary":""}'
      : '{"action":"none","messages":[],"diary":""}';
  },
  perform: (reply) => { msgPerformed.push(...reply.messages); },
});
const secondPrompt = msgPrompts[1] ?? '';
const msgOk = msgCycle.iterations.length === 2
  && msgCycle.iterations[0]?.reply?.action === 'message'
  && msgCycle.iterations[1]?.promptKind === 'follow-up'
  && secondPrompt.startsWith(idle.IDLE_FOLLOW_UP)
  && secondPrompt.includes('还要做点什么吗？')
  && msgPerformed.length === 2
  && msgCycle.messagesSent === 2;
ok('2b', '发消息 ⇒ 执行后再问一次（§二逐字）', msgOk,
  `迭代 ${String(msgCycle.iterations.length)}／执行 ${String(msgPerformed.length)} 条／第二次 promptKind=${String(msgCycle.iterations[1]?.promptKind)}／第二次 prompt sha256:${sha(secondPrompt)}`);

/* ═════════════════════ ③ 上限＝候选数（B-33 改口：DECISIONS #70⑤） ═════════════════════ */
/* 旧口径「最多 4 次、第 5 次被拒」已废止；现在「有几个候选行为就问几次，问过的不再重复」。 */
const capUpper = idle.SELF_ACT_BEHAVIORS.length; // ＝候选数（此处两个候选都可用）
const capPrompts = [];
const capCycle = await idle.runIdleCycle({
  materials,
  ask: (prompt) => {
    capPrompts.push(prompt);
    return capPrompts.length === 1
      ? '{"action":"message","messages":["还在。"],"diary":""}'
      : '{"action":"diary","messages":[],"diary":"然后写日记。"}';
  },
  perform: () => {},
});
const capOk = capCycle.iterations.length === capUpper
  && capCycle.stoppedBy === 'cap'
  && capCycle.refused?.attempt === capUpper + 1
  && capPrompts.length === capUpper;
ok('3a', `两个候选都做过 ⇒ 迭代 ${String(capUpper)} 次即止、第 ${String(capUpper + 1)} 次不再问`, capOk,
  `迭代 ${String(capCycle.iterations.length)}／真的问了模型 ${String(capPrompts.length)} 次／被拒第 ${String(capCycle.refused?.attempt)} 次／上限＝候选数 ${String(capUpper)}`);
ok('3b', '被拒回执原文', typeof capCycle.refused?.text === 'string' && capCycle.refused.text !== '',
  capCycle.refused?.text ?? '（空）');

/* ═════════════════════ ④ 真写盘（turns/ ＋ 日记） ═════════════════════ */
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
const messages = ['雨停了一会儿。', '你要是回来了，就当没听见我叫你。'];
const atSeconds = 1_795_153_446;
const written = wire.writeIdleMessages({ messages, turnsDir, atEpochSeconds: atSeconds, slice });
const readBack = wire.readIdleTurns(turnsDir);
const diskFiles = readBack.files.map((file) => {
  const raw = JSON.parse(fs.readFileSync(file.path, 'utf8'));
  return { turn: file.turn, path: path.relative(ROOT, file.path).split(path.sep).join('/'), origin: raw.origin, what: raw.input?.what, who: raw.input?.who, where: raw.input?.where, pushSum: Object.values(raw.pushes).reduce((sum, value) => sum + value, 0), composed: Object.keys(raw.composed).length };
});
const diskOk = written.length === 2 && readBack.count === 2
  && diskFiles.every((row) => row.origin === 'idle')
  && diskFiles[0].what === messages[0] && diskFiles[1].what === messages[1];
ok('4a', '发 2 条 ⇒ turns/ 多 2 条且 origin=idle（既有写口＋既有读口）', diskOk,
  `写入 ${String(written.length)} 条／目录里 ${String(readBack.count)} 个轮档／读回 origin=${diskFiles.map((row) => row.origin).join('／')}`);

// 日记：走既有写口（writeDiary），落在 _tmp 的运行目录
const diaryDir = path.join(RUNTIME, 'diary');
const memoryFile = path.join(RUNTIME, 'memory.json');
fs.rmSync(diaryDir, { recursive: true, force: true });
fs.rmSync(memoryFile, { force: true });
const dayKey = new Date(atSeconds * 1000).toISOString().slice(0, 10); // 用断面那一刻的日期，免得读数里两个日期对不上
const dayEndSeconds = Date.UTC(
  Number(dayKey.slice(0, 4)), Number(dayKey.slice(5, 7)) - 1, Number(dayKey.slice(8, 10)), 23, 59, 0,
) / 1000;
const diaryText = '今天雨下到一半就停了。我在窗边站了一会儿。铁皮还在睡，我没叫它。';
const beforeCount = wire.diaryLibraryCount(memoryFile);
const diaryRun = await wire.writeIdleDiary({ dayKey, text: diaryText, fresh: [], memoryFile, diaryDir, dayEndSeconds });
const afterCount = wire.diaryLibraryCount(memoryFile);
const diaryFile = path.join(diaryDir, `${dayKey}.md`);
const diaryMd = fs.existsSync(diaryFile) ? fs.readFileSync(diaryFile, 'utf8').trim() : '（没写出来）';
const libEntries = JSON.parse(fs.readFileSync(memoryFile, 'utf8')).entries;
const diaryOk = diaryRun.run.written === true && afterCount === beforeCount + 1 && diaryMd === diaryText;
ok('4b', '日记 ⇒ 日记库多 1 条（既有 writeDiary 写口）', diaryOk,
  `written=${String(diaryRun.run.written)}／entries ${String(beforeCount)}→${String(afterCount)}／落点 ${path.relative(ROOT, diaryFile).split(path.sep).join('/')}／新条目 id=${String(libEntries[libEntries.length - 1]?.id)}`);

/* ═════════════════════ ⑤ 查期待 ═════════════════════ */
const expectFile = path.join(RUNTIME, 'expectations.json');
const nowMs = 1_795_153_446_000;
const record = (id, what, dueAt, state, kind, weight) => ({
  id, what, at: nowMs - 3_600_000, dueAt, state, fulfilledAt: state === 'fulfilled' ? nowMs - 600_000 : null,
  matchedBy: state === 'fulfilled' ? '他：周日我来' : null, source: '原话', kind, weight,
  family: what.replace(/[^\p{Script=Han}]/gu, ''), hits: 1,
});
fs.writeFileSync(expectFile, `${JSON.stringify({
  kind: 'expectation-window', version: 'expectation-window/v1', updatedAt: nowMs,
  records: [
    record('e-late', '他说周日来', nowMs + 2 * 3_600_000, 'pending', 'explicit', 0.62),
    record('e-early', '她等他回那句晚安', nowMs + 30 * 60_000, 'pending', 'implicit', 0.34),
    record('e-done', '他答应带伞', nowMs - 3_600_000, 'fulfilled', 'explicit', 0.5),
    record('e-miss', '他说晚上打电话', nowMs - 7_200_000, 'missed', 'explicit', 0.4),
  ],
}, null, 2)}\n`, 'utf8');
const expectLookup = wire.lookupIdleExpectations({ nowMs, file: expectFile });
const sortedOk = expectLookup.count === 2
  && expectLookup.rows[0].dueAt <= expectLookup.rows[1].dueAt
  && expectLookup.rows[0].what === '她等他回那句晚安'
  && expectLookup.text.split('\n').length === 2;
const noNumbers = !/\d\.\d/u.test(expectLookup.text) && !expectLookup.text.includes('family') && !expectLookup.text.includes('hits');
ok('5a', '造 2 条悬着期待 ⇒ 返回 2 条、按到期升序', sortedOk && noNumbers,
  `count=${String(expectLookup.count)}／dueAt 升序 ${expectLookup.rows.map((row) => String(row.dueAt)).join(' ≤ ')}／回执里没有原始数值/维名=${String(noNumbers)}`);

const controlLookup = wire.lookupIdleExpectations({ nowMs, file: path.join(RUNTIME, 'no-such-ledger.json') });
const controlOk = controlLookup.text === idle.EXPECTATION_EMPTY_TEXT && controlLookup.code === 'ledger-missing' && controlLookup.count === 0;
ok('5b', '负控制：账本不存在 ⇒ 「还没有在等什么」', controlOk,
  `code=${controlLookup.code}／text=${JSON.stringify(controlLookup.text)}`);

const emptyLedgerFile = path.join(RUNTIME, 'empty-ledger.json');
fs.writeFileSync(emptyLedgerFile, `${JSON.stringify({ kind: 'expectation-window', version: 'expectation-window/v1', updatedAt: nowMs, records: [record('e-done2', '他答应带伞', nowMs - 3_600_000, 'fulfilled', 'explicit', 0.5)] }, null, 2)}\n`, 'utf8');
const emptyLookup = wire.lookupIdleExpectations({ nowMs, file: emptyLedgerFile });
ok('5c', '账本在但一条都没悬着 ⇒ 同一句（code 区分）', emptyLookup.text === idle.EXPECTATION_EMPTY_TEXT && emptyLookup.code === 'none-pending',
  `code=${emptyLookup.code}／text=${JSON.stringify(emptyLookup.text)}`);

// ⑤子项：循环里真的能查（第一轮写一行〔检索〕期待 ⇒ 宿主回执 ⇒ 同一迭代再问）
const lookupPrompts = [];
const lookupCycle = await idle.runIdleCycle({
  materials,
  ask: (prompt) => {
    lookupPrompts.push(prompt);
    return lookupPrompts.length === 1 ? idle.EXPECTATION_REQUEST_FORM : '{"action":"none","messages":[],"diary":""}';
  },
  perform: () => { throw new Error('none 时不该执行任何动作'); },
  lookup: () => wire.lookupIdleExpectations({ nowMs, file: expectFile }).text,
});
const lookupOk = lookupPrompts.length === 2
  && lookupCycle.iterations[0].lookups === 1
  && lookupCycle.iterations[0].prompt.includes('还等着：')
  && lookupCycle.stoppedBy === 'none';
ok('5d', '循环里查期待（〔检索〕期待 ⇒ 回执回灌 ⇒ 同一迭代再问）', lookupOk,
  `ask ${String(lookupPrompts.length)} 次／lookups=${String(lookupCycle.iterations[0]?.lookups ?? -1)}／第二问替入材料后含回执行=${String(lookupCycle.iterations[0]?.prompt.includes('还等着：'))}`);

/* ═════════════════════ ⑥ 清单不是任务：none 不被追问 ═════════════════════ */
const quietPrompts = [];
const quietCycle = await idle.runIdleCycle({
  materials,
  ask: (prompt) => { quietPrompts.push(prompt); return '{"action":"none","messages":[],"diary":""}'; },
  perform: () => {},
});
const nagWords = ['真的不做吗', '真不做吗', '确定不做', '要不要再考虑'];
const nagHits = quietPrompts.filter((prompt) => nagWords.some((word) => prompt.includes(word))).length;
const quietOk = quietPrompts.length === 1 && quietCycle.iterations.length === 1 && nagHits === 0 && quietCycle.stoppedBy === 'none';
ok('6a', '回 none ⇒ 结束，没有被追问', quietOk,
  `ask ${String(quietPrompts.length)} 次／迭代 ${String(quietCycle.iterations.length)}／追问关键词命中 ${String(nagHits)} 次／第二个 prompt=${JSON.stringify(quietPrompts[1] ?? null)}`);

/* ═════════════════════ 写法：三份读数 ═════════════════════ */
const fingerprint = sha(JSON.stringify(checks.map((row) => [row.id, row.pass])));
const loopMd = `# B-27 读数 · ① 循环形状 ② none／message ③ 上限
（生成：\`app/scripts/b27-idle-check.mjs\`；指纹 ${fingerprint}；模型口＝确定性桩，不联网）

## ⓪ 提示词逐字核（§一／§二 vs \`team/spec-idle-loop.md\` 现抽）

| 判据 | 结果 | 读数 |
|---|---|---|
| 0a §一逐字 | ${verbatimInstruction ? 'PASS' : 'FAIL'} | ${[...specInstruction].length} 字；spec sha256:${sha(specInstruction)} / 常量 sha256:${sha(idle.IDLE_INSTRUCTION)} |
| 0b §二逐字 | ${verbatimFollowUp ? 'PASS' : 'FAIL'} | ${specFollowUp.split('\n').length} 行；spec sha256:${sha(specFollowUp)} / 常量 sha256:${sha(idle.IDLE_FOLLOW_UP)} |
| 0c 负控（改一个字） | ${negControl ? 'PASS' : 'FAIL'} | 改后 sha256:${sha(mutated)} ≠ 常量 ⇒ 比较真的看字 |

## ① 循环形状：空闲到点 ⇒ 第一迭代就是「回顾＋清单」

触发判定（\`core/idle/gate.ts\`，秒数注入＝${String(wire.IDLE_TRIGGER_SECONDS.value)}s，来源见下）：

${gates.map((row) => `- ${row.label}：due=${String(row.reading.due)}；${row.reading.reason}`).join('\n')}

触发秒数的出处与缺口（\`adapters/idle-wire.ts:IDLE_TRIGGER_SECONDS\`）：
- source：${wire.IDLE_TRIGGER_SECONDS.source}
- gap：${wire.IDLE_TRIGGER_SECONDS.gap ?? '（无）'}

第一迭代提示词（**前 20 行原文**；逐字段在前，回顾材料在后）：

${fence(lines(firstPrompt, 20))}

材料块（第一迭代提示词尾部 12 行）：

${fence(tail(firstPrompt, 12))}

## ② 说 none ⇒ 立刻结束；说要发消息 ⇒ 执行后**再问一次**

- none：迭代 ${String(noneCycle.iterations.length)} 次／ask ${String(twoCalls.length)} 次／执行 ${String(performLog.length)} 次／结束原因 \`${noneCycle.stoppedBy}\`
- message：第 1 迭代 \`${String(msgCycle.iterations[0]?.reply?.action)}\`（执行 ${String(msgPerformed.length)} 条）⇒ 第 2 迭代 \`${String(msgCycle.iterations[1]?.promptKind)}\`

第二次提示词原文（§二逐字段，sha256:${sha(secondPrompt)}）：

${fence(secondPrompt)}

## ③ 上限：连续说「还要」⇒ 第 5 次被拒

- 迭代 ${String(capCycle.iterations.length)} 次（上限＝候选数 ${String(capCycle.maxIterations)}，B-33 前是 4）／真的问了模型 ${String(capPrompts.length)} 次／结束原因 \`${capCycle.stoppedBy}\`
- 第 ${String(capCycle.refused?.attempt)} 次被拒，回执原文：

${fence(capCycle.refused?.text ?? '')}

- 被拒时**本该发出去**的那一段（§二逐字段，未发送）：

${fence(capCycle.refused?.prompt ?? '')}

## 判据汇总

${checks.map((row) => `- ${row.pass ? 'PASS' : 'FAIL'} ${row.id} ${row.label}`).join('\n')}
`;

const diskMd = `# B-27 读数 · ④ 真写盘（turns/ 与日记）
（生成：\`app/scripts/b27-idle-check.mjs\`；指纹 ${fingerprint}；写在 \`_tmp/b27/runtime/**\`，不动 \`app/runtime/**\`）

## ④-a 她说的话 ⇒ 既有轮档 \`turns/\`，记号 \`origin:'idle'\`

- 写口：\`core/trace-store.ts:writeTurnFile\`（既有；同一份 \`app/data/turn-cache-schema.json\` 尺子、同一轮号算法、拒绝覆写历史）
- 读口：\`core/trace-store.ts:listTurnFiles\` ＋ \`core/turn-context.ts:readLastTurn\`（**与真实对话同一读取器**）
- 断面切片（只读取值）：weather=${JSON.stringify(slice.weather)}／daypart=${JSON.stringify(slice.daypart)}／emotion ${String(Object.keys(slice.emotion).length)} 维／derived ${String(Object.keys(slice.derived).length)} 维
- 写盘回执：

${fence(written.map((row) => `${path.relative(ROOT, row.path).split(path.sep).join('/')}  turn=${String(row.turn)}  origin=${row.origin}  schema-null-codes=${String(row.receipt.nullCodes.length)}`).join('\n'))}

- 用既有读口读回来的 2 条：

${fence(diskFiles.map((row) => `# turn ${String(row.turn)}  ${row.path}\norigin: ${String(row.origin)}\ninput.what: ${String(row.what)}\ninput.who: ${JSON.stringify(row.who)}\ninput.where: ${JSON.stringify(row.where)}\npushes(五维和为 0 ⇒ 没有刺激进场): ${String(row.pushSum)}\ncomposed 键数: ${String(row.composed)}`).join('\n\n'))}

- \`readLastTurn\` 的读数：kind=\`${readBack.last.kind}\`／turn=${String(readBack.last.kind === 'previous' ? readBack.last.turn : '—')}／path=${readBack.last.kind === 'previous' ? path.relative(ROOT, readBack.last.path).split(path.sep).join('/') : '—'}
- 目录里轮档总数：写入前 0 → 写入后 ${String(readBack.count)}

## ④-b 日记 ⇒ 既有日记写口（日记库多 1 条）

- 写口：\`core/memory/diary-write.ts:writeDiary\`（形状判据 3–5 句／第一人称、正文 \`<day>.md\`、记忆库一条 \`kind='diary'\`、巩固）
- 正文（她这次写的那一段，逐字）：

${fence(diaryText)}

- 落盘文件 \`${path.relative(ROOT, diaryFile).split(path.sep).join('/')}\` 回读：

${fence(diaryMd)}

- 日记库（\`${path.relative(ROOT, memoryFile).split(path.sep).join('/')}\`）条数：${String(beforeCount)} → ${String(afterCount)}；新条目：

${fence(JSON.stringify(libEntries[libEntries.length - 1], null, 2))}

- \`writeDiary\` 回执：written=${String(diaryRun.run.written)}／entryId=${String(diaryRun.run.entryId)}／reason=${String(diaryRun.run.reason)}／gaps=${JSON.stringify(diaryRun.run.gaps)}
- 纪律：日记不进痕迹面板（#63）——本件不产任何 trace／读数条目；${wire.IDLE_TRACE_NOTE}

## 判据汇总

${checks.filter((row) => row.id.startsWith('4')).map((row) => `- ${row.pass ? 'PASS' : 'FAIL'} ${row.id} ${row.label}`).join('\n')}
`;

const expectMd = `# B-27 读数 · ⑤ 查期待 ⑥ 清单不是任务
（生成：\`app/scripts/b27-idle-check.mjs\`；指纹 ${fingerprint}）

## ⑤ 查期待（只读口，入参无）

账本夹具（\`_tmp/b27/runtime/expectations.json\`，4 条：2 悬着／1 已兑现／1 失约）：

${fence(JSON.stringify(JSON.parse(fs.readFileSync(expectFile, 'utf8')).records.map((row) => ({ id: row.id, what: row.what, dueAt: row.dueAt, state: row.state, kind: row.kind, weight: row.weight })), null, 2))}

- 回执（她的那一份；\`count=${String(expectLookup.count)}\`）——**按到期升序**，只有 what／何时到期／明示或隐形／分量；不给维名、不给数值、不给计票：

${fence(expectLookup.text)}

- 排序读数：${expectLookup.rows.map((row) => `${row.what}@${String(row.dueAt)}`).join(' ≤ ')}
- 负控制①（账本不存在）：code=\`${controlLookup.code}\`／text=${JSON.stringify(controlLookup.text)}
- 负控制②（账本在、无悬着）：code=\`${emptyLookup.code}\`／text=${JSON.stringify(emptyLookup.text)}
- 循环里真的能查：第一迭代写一行 \`${idle.EXPECTATION_REQUEST_FORM}\` ⇒ 宿主回执回灌 ⇒ 同一迭代再问（ask ${String(lookupPrompts.length)} 次／lookups=${String(lookupCycle.iterations[0]?.lookups ?? -1)}）。回灌后那一段的尾部：

${fence(tail(lookupCycle.iterations[0]?.prompt ?? '', 8))}

## ⑥ 清单不是任务：回 none **没有**被追问

- ask 次数：${String(quietPrompts.length)}；迭代次数：${String(quietCycle.iterations.length)}；结束原因：\`${quietCycle.stoppedBy}\`
- 追问关键词命中（\`${nagWords.join('／')}\`）：${String(nagHits)} 次
- 第二个 prompt：${JSON.stringify(quietPrompts[1] ?? null)}（null ⇒ 一句都没再问）

## 判据汇总

${checks.filter((row) => row.id.startsWith('5') || row.id.startsWith('6')).map((row) => `- ${row.pass ? 'PASS' : 'FAIL'} ${row.id} ${row.label}`).join('\n')}
`;

fs.writeFileSync(path.join(OUT, 'loop.md'), loopMd, 'utf8');
fs.writeFileSync(path.join(OUT, 'disk.md'), diskMd, 'utf8');
fs.writeFileSync(path.join(OUT, 'expect.md'), expectMd, 'utf8');

const failed = checks.filter((row) => !row.pass);
console.log(`\n写法：_tmp/b27/loop.md（${String(loopMd.length)} 字）／_tmp/b27/disk.md（${String(diskMd.length)} 字）／_tmp/b27/expect.md（${String(expectMd.length)} 字）`);
console.log(`判据：${String(checks.length - failed.length)}/${String(checks.length)} PASS；指纹 ${fingerprint}`);
if (failed.length > 0) {
  console.log(`B27 CHECK FAIL：${failed.map((row) => row.id).join('／')}`);
  process.exit(1);
}
console.log('B27 CHECK PASS');
