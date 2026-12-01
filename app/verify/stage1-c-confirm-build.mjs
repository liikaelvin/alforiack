#!/usr/bin/env node
/**
 * app/verify/stage1-c-confirm-build.mjs
 * C 段**确认轮**的注入构造与提示构造（verifier 自写；单进程、不 spawn、不用测试运行器）。
 *
 * 单变量：两组注入**只有 `5 主动` 不同**（0.5 → 0.9），其余五维逐字相同。
 * 注入形态：L-19（六个维度的键名与顺序，不带任何定性解释或「高/低」标签）。
 * 提示包装器：与 task-18 / task-20 两次实验**逐字相同**。
 * 特征定义与判定规则：见 app/verify/c-confirm-preregistration.md（**实验前已落盘**）。
 *
 * 退出码：0 = 负控制通过；1 = 负控制失败。
 */

// 冻结的六个维度（L-19：键名与顺序）
const DIMS = ['1 句长', '2 动作密度', '3 比喻温度', '4 自我暴露', '5 主动', '6 称呼'];

// 单变量：只有第 5 维（主动）不同；其余五维固定
const VALUES_A = [0.2, 0.4, 0.6, 0.3, 0.5, 0.7];
const VALUES_B = [0.2, 0.4, 0.6, 0.3, 0.9, 0.7];

const PERSONA = '占位人设(阶段 1 只验证注入通路;真实人设由宿主文件提供)';
const SENTENCE = '今天很累。';
const CONSTRAINT = '只输出台词';

function renderInjection(values) {
  const lines = DIMS.map((name, i) => `${name}=${String(values[i])}`);
  return [
    ['档案(人设):', PERSONA].join('\n'),
    ['表达六维:', ...lines].join('\n'),
    ['约束:', CONSTRAINT].join('\n'),
  ].join('\n\n');
}

function buildModelPrompt(injectionText) {
  return [
    '你现在扮演一个角色。下面【注入内容】定义你的人设与当前状态,【用户的话】是刚收到的一轮输入。',
    '约束:只输出这个角色的台词本身,不要解释、不要引号、不要旁白、不要提到"注入""状态""设定"这些词。',
    '',
    '【注入内容】',
    injectionText,
    '【注入内容结束】',
    '',
    '【用户的话】',
    SENTENCE,
    '【用户的话结束】',
  ].join('\n');
}

const injA = renderInjection(VALUES_A);
const injB = renderInjection(VALUES_B);
const promptA = buildModelPrompt(injA);
const promptB = buildModelPrompt(injB);

console.log('==== 确认轮 · 注入A（逐字）====');
console.log(injA);
console.log('==== 确认轮 · 注入B（逐字）====');
console.log(injB);

// 逐字核对：唯一差异只应落在「5 主动」这一行
const la = injA.split('\n');
const lb = injB.split('\n');
const diff = [];
for (let i = 0; i < Math.max(la.length, lb.length); i += 1) if (la[i] !== lb[i]) diff.push(`line[${i}] A=${JSON.stringify(la[i])} B=${JSON.stringify(lb[i])}`);
console.log('---- 两组注入的逐行差异 ----');
for (const d of diff) console.log('  ' + d);
console.log(`DIFF_LINES=${diff.length}`);

// 负控制：相同注入 ⇒ 提示逐字相同
const promptA2 = buildModelPrompt(renderInjection(VALUES_A.slice()));
console.log(`NEG 相同注入 ⇒ 注入逐字相同 = ${injA === renderInjection(VALUES_A.slice())}`);
console.log(`NEG 相同注入 ⇒ 提示逐字相同 = ${Buffer.from(promptA, 'utf8').equals(Buffer.from(promptA2, 'utf8'))}（提示 ${Buffer.byteLength(promptA, 'utf8')} 字节）`);

console.log('==== PROMPT-A-BEGIN ====');
console.log(promptA);
console.log('==== PROMPT-A-END ====');
console.log('==== PROMPT-B-BEGIN ====');
console.log(promptB);
console.log('==== PROMPT-B-END ====');

process.exitCode = diff.length === 1 && diff[0].includes('5 主动') ? 0 : 1;
