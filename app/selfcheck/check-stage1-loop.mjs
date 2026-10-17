#!/usr/bin/env node
/**
 * app/selfcheck/check-stage1-loop.mjs —— 阶段 1 **单进程自检**(团队规则 R-005)
 *
 * 覆盖(实现者自用;**不构成验收证据**):
 * - **A(注入差异)**:两种状态(其余条件全同)下,送给模型的注入内容不同,且差异**只出现在状态断面**;
 * - **B(到达模型)**:桩模型**自己**记下的 `system` 与组装出的注入**逐字相同**;
 * - 时间契约不回归:预算由两时刻相减得出(`deadline − now`);
 * - 状态从文件来:两份夹具文件只差表达六维里的两个数值。
 *
 * 硬约束:单进程、**不 spawn 子进程**、**零真实定时器**。
 * 运行顺序(必须先构建):
 *   1) <node> <tsc.js> -p app/tsconfig.build.json
 *   2) <node> app/selfcheck/check-stage1-loop.mjs
 * 退出码:0 = 全部通过;1 = 有断言不通过;2 = 前置条件不满足(未构建)。
 */

import { fileURLToPath } from 'node:url';

const DIST = new URL('../dist/', import.meta.url);

let assembleInjection;
let runTurn;
let createStubModel;
let createFixedClock;
let timestampFromEpochSeconds;
let readArchiveFile;
let readStateFile;
try {
  ({ assembleInjection } = await import(new URL('core/injection.js', DIST).href));
  ({ runTurn } = await import(new URL('core/turn.js', DIST).href));
  ({ createStubModel } = await import(new URL('adapters/stub-model.js', DIST).href));
  ({ createFixedClock, timestampFromEpochSeconds } = await import(new URL('adapters/fixed-clock.js', DIST).href));
  ({ readArchiveFile, readStateFile } = await import(new URL('adapters/file-inputs.js', DIST).href));
} catch (error) {
  console.error(`[selfcheck] 前置条件不满足:无法加载 ${fileURLToPath(DIST)}`);
  console.error(`[selfcheck] 原因:${error && error.message ? error.message : String(error)}`);
  console.error('[selfcheck] 请先构建:tsc -p app/tsconfig.build.json');
  process.exit(2);
}

const results = [];
function check(name, ok, detail) {
  results.push({ name, ok: Boolean(ok), detail });
}

const CONSTRAINTS = '只输出台词';
const ARCHIVE = { persona: '占位人设' };
const EMOTION_MARK = 0.93751; // 用不易误撞的数值,便于判定「情绪没进注入」

/** 表达六维:句长是**区间**、称呼是**三路选择器**、其余四个是**标量**(task-22 要点 3)。 */
const PROFILE_A = {
  sentenceLength: { min: 0.2, max: 0.4 },
  actionDensity: 0.4,
  metaphorTemperature: 0.6,
  selfDisclosure: 0.3,
  initiative: 0.5,
  addressForm: '默认',
};
const PROFILE_B = { ...PROFILE_A, actionDensity: 0.1, initiative: 0.9 };
const STATE_A = { expression: PROFILE_A, emotion: { placeholder: EMOTION_MARK } };
const STATE_B = { expression: PROFILE_B, emotion: { placeholder: EMOTION_MARK } };

// ---- A:注入差异,且差异只在状态断面 -------------------------------------------------
const injectionA = assembleInjection(ARCHIVE, STATE_A, CONSTRAINTS);
const injectionB = assembleInjection(ARCHIVE, STATE_B, CONSTRAINTS);
check('A · 两种状态 ⇒ 注入内容不同', injectionA.text !== injectionB.text, '两次注入文本不相等');
check(
  'A · 档案断面逐字相同(其余条件全同)',
  injectionA.sections.archive === injectionB.sections.archive,
  `archive 段长度 ${injectionA.sections.archive.length}`,
);
check(
  'A · 约束断面逐字相同(其余条件全同)',
  injectionA.sections.constraint === injectionB.sections.constraint,
  `constraint 段 = ${JSON.stringify(injectionA.sections.constraint)}`,
);
const maskExpression = (injection) => injection.text.replace(injection.sections.expression, '<EXPRESSION>');
check(
  'A · 提示差异只出现在状态断面(抹掉状态断面后逐字相同)',
  maskExpression(injectionA) === maskExpression(injectionB),
  '除状态断面外逐字相同',
);
const linesA = injectionA.text.split('\n');
const linesB = injectionB.text.split('\n');
const diffLines = [];
for (let i = 0; i < Math.max(linesA.length, linesB.length); i += 1) {
  if (linesA[i] !== linesB[i]) diffLines.push(i);
}
const expressionLineSet = new Set(injectionA.sections.expression.split('\n'));
check(
  'A · 差异行逐行都落在状态断面内',
  diffLines.length > 0 && diffLines.every((i) => expressionLineSet.has(linesA[i] ?? linesB[i])),
  `差异行 [${diffLines.map((i) => i + 1).join(', ')}] ⇒ ${diffLines.map((i) => linesA[i]).join(' | ')}`,
);

// ---- 注入情绪无效:不进注入,只进 excluded -----------------------------------------
check('口径 · 情绪被排除', injectionA.excluded.includes('emotion'), `excluded = [${injectionA.excluded.join(', ')}]`);
check(
  '口径 · 情绪数值没有出现在注入里',
  !injectionA.text.includes(String(EMOTION_MARK)),
  `注入中不含 ${EMOTION_MARK}`,
);

// ---- B:注入确实到达模型调用(由桩自己记录) -----------------------------------------
const NOW = 1_700_000_000;
const DEADLINE = NOW + 30;
async function runOnce(state, stub) {
  return runTurn(
    { llm: stub, clock: createFixedClock(NOW) },
    {
      archive: ARCHIVE,
      state,
      sentence: '今天很累。',
      constraint: CONSTRAINTS,
      deadline: timestampFromEpochSeconds(DEADLINE),
    },
  );
}
const stubA = createStubModel();
const resultA = await runOnce(STATE_A, stubA);
check('B · 桩收到了请求', stubA.received.length === 1, `received = ${stubA.received.length}`);
check(
  'B · 桩收到的 system 与组装出的注入逐字相同',
  stubA.received[0].system === resultA.injection.text,
  `桩收到 ${stubA.received[0].system.length} 字符,注入 ${resultA.injection.text.length} 字符`,
);
check(
  'B · 桩收到的 user 消息就是进来的那句话',
  stubA.received[0].messages.length === 1 && stubA.received[0].messages[0].content === '今天很累。',
  `messages = ${JSON.stringify(stubA.received[0].messages)}`,
);

// ---- 两种状态 ⇒ 桩收到的内容不同(回答差异 C 不在本脚本的判据内) ---------------------
const stubB = createStubModel();
const resultB = await runOnce(STATE_B, stubB);
check(
  'A/B · 两次模型调用收到的注入不同、且都非空',
  stubA.received[0].system !== stubB.received[0].system && stubB.received[0].system.length > 0,
  `注入长度 A=${stubA.received[0].system.length} B=${stubB.received[0].system.length}`,
);

// ---- 时间契约不回归:预算 = 两时刻相减 ----------------------------------------------
check(
  '时间契约 · 预算 = deadline − now',
  resultA.budget.seconds === DEADLINE - NOW,
  `budget = ${resultA.budget.seconds} 秒`,
);
check(
  '时间契约 · 请求里的 deadline 就是宿主给的绝对时刻',
  resultA.request.deadline.epochSeconds === DEADLINE,
  `deadline = ${resultA.request.deadline.epochSeconds}`,
);

// ---- 确定性:同一输入重复求值一致(不含轮次/次数/真实时钟) ---------------------------
const stubAgain = createStubModel();
const resultAgain = await runOnce(STATE_A, stubAgain);
check(
  '确定性 · 同一输入 ⇒ 同一注入与同一回答',
  resultAgain.injection.text === resultA.injection.text && resultAgain.response === resultA.response,
  `回答 = ${JSON.stringify(resultAgain.response)}`,
);

// ---- 状态从文件来:两份夹具文件只差表达六维里的两个数值 ------------------------------
const fixtures = new URL('./fixtures/', import.meta.url);
const archiveFromFile = readArchiveFile(fileURLToPath(new URL('archive.json', fixtures)));
const stateFromFileA = readStateFile(fileURLToPath(new URL('state-a.json', fixtures)));
const stateFromFileB = readStateFile(fileURLToPath(new URL('state-b.json', fixtures)));
check(
  '文件输入 · 两份状态文件只差表达六维里的两个数值',
  JSON.stringify(stateFromFileA.emotion) === JSON.stringify(stateFromFileB.emotion) &&
    JSON.stringify({ ...stateFromFileA.expression, actionDensity: 0, initiative: 0 }) ===
      JSON.stringify({ ...stateFromFileB.expression, actionDensity: 0, initiative: 0 }) &&
    stateFromFileA.expression.actionDensity !== stateFromFileB.expression.actionDensity &&
    stateFromFileA.expression.initiative !== stateFromFileB.expression.initiative,
  '其余四维与 emotion 相同,动作密度与主动不同',
);
check(
  '文件输入 · 形状对齐:句长是区间(两端)、称呼是三选一',
  Number.isFinite(stateFromFileA.expression.sentenceLength.min) &&
    Number.isFinite(stateFromFileA.expression.sentenceLength.max) &&
    ['默认', '直呼', '防御式'].includes(stateFromFileA.expression.addressForm),
  `句长=[${stateFromFileA.expression.sentenceLength.min}, ${stateFromFileA.expression.sentenceLength.max}] 称呼=${stateFromFileA.expression.addressForm}`,
);
const fromFileA = assembleInjection(archiveFromFile, stateFromFileA, CONSTRAINTS);
const fromFileB = assembleInjection(archiveFromFile, stateFromFileB, CONSTRAINTS);
check('文件输入 · 换状态文件 ⇒ 注入不同', fromFileA.text !== fromFileB.text, '两次注入文本不相等');

for (const r of results) {
  console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}  —  ${r.detail}`);
}
const failed = results.filter((r) => !r.ok).length;
console.log(`[selfcheck-stage1] ${results.length - failed}/${results.length} 通过`);
process.exitCode = failed === 0 ? 0 : 1;
