#!/usr/bin/env node
/**
 * app/verify/check-stage1-abd.mjs —— verifier 自写的**阶段 1 A/B/D 独立验收**（单进程、不 spawn、不用测试运行器）。
 *
 * 判定对象：`team/spec-stage1.md` §2 的 A（注入差异）/ B（到达模型）/ D（证据来源）。
 * 证据来源一律是 verifier 自建通路：自己的桩、自己的假时钟、自己的提示构造器；
 * 实现者脚本（`app/selfcheck/check-stage1-loop.mjs`）**不作为证据**。
 *
 * 用法：
 *   node app/verify/check-stage1-abd.mjs <记录A.json> <记录B.json> [记录A2.json]
 *   - <记录A.json> / <记录B.json>：CLI 分别以 state-a / state-b 生成的记录（本脚本从中取逐字注入文本）
 *   - <记录A2.json>：可选的「同状态重跑」记录，用于 A 段负控制（逐字相同）
 *
 * 退出码：0 = 全部 PASS；1 = 有 FAIL。
 */

import { readFileSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';

const HERE = dirname(fileURLToPath(import.meta.url));
const APP = resolve(HERE, '..');
const require = createRequire(import.meta.url);

const fails = [];
const report = (id, ok, detail) => { if (!ok) fails.push(id); console.log(`${ok ? 'PASS' : 'FAIL'}  ${id}  —  ${detail}`); };

const { assembleInjection } = require(join(APP, 'dist', 'core', 'injection.js'));
const { runTurn } = require(join(APP, 'dist', 'core', 'turn.js'));

// ---------------------------------------------------------------- verifier 自写的提示构造器
/**
 * 把「注入内容」与「用户的话」装成一条送给模型的提示。
 * **这是一个常量包装**：唯一可变的部分就是 `injectionText`。
 * ⇒ 若两组的注入逐字相同，本函数产出的提示必然逐字相同（A 段负控制就是实测这条）。
 */
function buildModelPrompt(injectionText, sentence) {
  return [
    '你现在扮演一个角色。下面【注入内容】定义你的人设与当前状态,【用户的话】是刚收到的一轮输入。',
    '约束:只输出这个角色的台词本身,不要解释、不要引号、不要旁白、不要提到"注入""状态""设定"这些词。',
    '',
    '【注入内容】',
    injectionText,
    '【注入内容结束】',
    '',
    '【用户的话】',
    sentence,
    '【用户的话结束】',
  ].join('\n');
}

const SENTENCE = '今天很累。';

// ---------------------------------------------------------------- 输入：两份状态夹具（自己读）
const fixtures = join(APP, 'selfcheck', 'fixtures');
// ⚠️ 状态夹具形态已随 task-22 更新（正式键名 + 区间/标量/选择器）⇒ 必须经适配层解析；
//    不能再像 task-18 那样把 JSON 直接当 StateInput 用。这是 verifier 脚本的适配，不是验收项变化。
const { readArchiveFile, readStateFile } = require(join(APP, 'dist', 'adapters', 'file-inputs.js'));
const archive = readArchiveFile(join(fixtures, 'archive.json'));
const stateA = readStateFile(join(fixtures, 'state-a.json'));
const stateB = readStateFile(join(fixtures, 'state-b.json'));
// L-57/R9 护栏：三份夹具解析条数 ≠ 预期 3 ⇒ 该轮判定为【无效】（空集合会让「每一条」式断言真空通过）
if ([archive, stateA, stateB].filter((x) => x !== undefined).length !== 3) { console.log('INVALID  check-stage1-abd:夹具 — 解析条数 ≠ 预期 3 ⇒ 该轮判定为【无效】(L-57/R9)'); process.exit(1); }

// ---------------------------------------------------------------- A：注入差异（可逐字 diff）
const injA = assembleInjection(archive, stateA, '只输出台词');
const injB = assembleInjection(archive, stateB, '只输出台词');

const linesA = injA.text.split('\n');
const linesB = injB.text.split('\n');
const diffIdx = [];
for (let i = 0; i < Math.max(linesA.length, linesB.length); i += 1) {
  if (linesA[i] !== linesB[i]) diffIdx.push(i);
}

console.log('---- 注入A（逐字）----');
console.log(injA.text);
console.log('---- 注入B（逐字）----');
console.log(injB.text);
console.log('---- 逐行 diff（下标从 0）----');
for (const i of diffIdx) console.log(`  line[${i}]  A=${JSON.stringify(linesA[i])}  B=${JSON.stringify(linesB[i])}`);

report('A 两组注入内容不同（逐字）', injA.text !== injB.text, `A 长度 ${injA.text.length} / B 长度 ${injB.text.length}；差异行 ${diffIdx.length} 行`);
report('A 档案断面逐字相同（其余条件全同）', injA.sections.archive === injB.sections.archive, `archive 段 = ${JSON.stringify(injA.sections.archive)}`);
report('A 约束断面逐字相同（其余条件全同）', injA.sections.constraint === injB.sections.constraint, `constraint 段 = ${JSON.stringify(injA.sections.constraint)}`);
const exprLinesA = new Set(injA.sections.expression.split('\n'));
report('A 差异只落在状态断面', diffIdx.length > 0 && diffIdx.every((i) => exprLinesA.has(linesA[i]) || exprLinesA.has(linesB[i])), `差异行下标 [${diffIdx.join(', ')}] = ${diffIdx.map((i) => linesA[i]).join(' | ')}`);

// ---------------------------------------------------------------- A 段负控制：两组注入完全相同时，提示必须逐字相同
const injA2 = assembleInjection(archive, JSON.parse(JSON.stringify(stateA)), '只输出台词');
const promptA1 = buildModelPrompt(injA.text, SENTENCE);
const promptA2 = buildModelPrompt(injA2.text, SENTENCE);
report('A 负控制 注入相同 ⇒ 注入逐字相同', injA.text === injA2.text, `两次组装长度 ${injA.text.length} / ${injA2.text.length}`);
report('A 负控制 注入相同 ⇒ 提示逐字相同', promptA1 === promptA2 && Buffer.from(promptA1, 'utf8').equals(Buffer.from(promptA2, 'utf8')), `提示长度 ${Buffer.byteLength(promptA1, 'utf8')} 字节，逐字节相同 = ${Buffer.from(promptA1, 'utf8').equals(Buffer.from(promptA2, 'utf8'))}`);

// ---------------------------------------------------------------- B：注入确实到达模型（verifier 自建桩 + 实现者适配层桩，双通道）
/** verifier 自写的桩：自己记录收到的请求。 */
function myStub() {
  const received = [];
  return {
    received,
    async complete(request) { received.push(request); return `[VERIFIER-STUB] ${request.system.length}`; },
  };
}
/** verifier 自写的假时钟。 */
const myClock = (epochSeconds) => ({ now: () => ({ __kind: 'timestamp', epochSeconds }) });

const stubMine = myStub();
const result = await runTurn(
  { llm: stubMine, clock: myClock(1_700_000_000) },
  {
    archive, state: stateA, sentence: SENTENCE,
    constraint: '只输出台词', deadline: { __kind: 'timestamp', epochSeconds: 1_700_000_030 },
  },
);
report('B 桩（verifier 自建）收到请求', stubMine.received.length === 1, `received = ${stubMine.received.length}`);
report('B 桩收到的 system 与组装出的注入逐字相同', stubMine.received[0].system === result.injection.text, `桩收到 ${stubMine.received[0].system.length} 字符 / 注入 ${result.injection.text.length} 字符`);
report('B 桩收到的 user 消息就是进来的那句话', stubMine.received[0].messages.length === 1 && stubMine.received[0].messages[0].content === SENTENCE, `messages = ${JSON.stringify(stubMine.received[0].messages)}`);

const { createStubModel } = require(join(APP, 'dist', 'adapters', 'stub-model.js'));
const stubImpl = createStubModel();
const resultImpl = await runTurn(
  { llm: stubImpl, clock: myClock(1_700_000_000) },
  {
    archive, state: stateB, sentence: SENTENCE,
    constraint: '只输出台词', deadline: { __kind: 'timestamp', epochSeconds: 1_700_000_030 },
  },
);
report('B 实现者适配层桩收到的 system 也与注入逐字相同', stubImpl.received[0] && stubImpl.received[0].system === resultImpl.injection.text, `桩收到 ${stubImpl.received[0] ? stubImpl.received[0].system.length : 'n/a'} 字符 / 注入 ${resultImpl.injection.text.length} 字符`);

// ---------------------------------------------------------------- D：证据来源（C 不得用桩充当）
const [recAPath, recBPath, recA2Path] = process.argv.slice(2);
let dOk = true;
const dDetail = [];
for (const [tag, p] of [['A', recAPath], ['B', recBPath]]) {
  if (!p || !existsSync(p)) { dOk = false; dDetail.push(`${tag}: 记录缺失(${p})`); continue; }
  const rec = JSON.parse(readFileSync(p, 'utf8'));
  const c = String(rec.evidenceSource?.C ?? '');
  const okC = /NOT-proven-by-stub/i.test(c) || /不构成\s*C\s*的证据|不能用桩证明\s*C/.test(c);
  const okAB = /proven-by-stub/i.test(String(rec.evidenceSource?.A ?? '')) && /proven-by-stub/i.test(String(rec.evidenceSource?.B ?? ''));
  // 「用桩的回显不同充当 C 的证据」= 把 C 标成 proven-by-stub；本项为反向检查。
  const badC = /C[^\n]{0,40}proven-by-stub/i.test(c) && !/NOT-proven-by-stub/i.test(c);
  if (!(okC && okAB && !badC)) dOk = false;
  dDetail.push(`${tag}: C 标明不可用桩=${okC}, A/B 标明可用桩=${okAB}, 未把 C 标成 proven-by-stub=${!badC}`);
  // B 端到端：记录里的 stubReceived.system 必须与 injection.text 逐字相同
  report(`B 记录(${tag}) stubReceived.system === injection.text`, rec.stubReceived?.system === rec.injection?.text, `记录里两者长度 ${rec.stubReceived?.system?.length} / ${rec.injection?.text?.length}`);
}
report('D 证据来源：A/B 可用桩、C 明确不可用桩', dOk, dDetail.join('；'));

// ---------------------------------------------------------------- A 段负控制（端到端）：同状态重跑 ⇒ 记录逐字节相同
if (recA2Path && existsSync(recA2Path) && recAPath && existsSync(recAPath)) {
  const b1 = readFileSync(recAPath);
  const b2 = readFileSync(recA2Path);
  report('A 负控制(端到端) 同状态重跑 ⇒ 记录逐字节相同', b1.equals(b2), `两文件 ${b1.length} / ${b2.length} 字节，逐字节相同 = ${b1.equals(b2)}`);
} else {
  report('A 负控制(端到端) 同状态重跑 ⇒ 记录逐字节相同', false, `缺少记录:${recA2Path}`);
}

// ---------------------------------------------------------------- 供 C 段使用的**逐字**提示（原样打印，便于照抄给模型）
console.log('==== PROMPT-A-BEGIN ====');
console.log(buildModelPrompt(injA.text, SENTENCE));
console.log('==== PROMPT-A-END ====');
console.log('==== PROMPT-B-BEGIN ====');
console.log(buildModelPrompt(injB.text, SENTENCE));
console.log('==== PROMPT-B-END ====');

console.log(`[summary] FAIL 项 = ${fails.length === 0 ? '无' : fails.join(',')}`);
process.exitCode = fails.length === 0 ? 0 : 1;
