#!/usr/bin/env node
/**
 * app/verify/stage1-c-rerun-build.mjs
 * C 段**重跑**的注入构造与提示构造（verifier 自写；单进程、不 spawn、不用测试运行器）。
 *
 * 冻结项（L-19）：注入携带六个维度的**键名与顺序**，**不带任何定性解释或「高/低」标签**：
 *   1 句长 / 2 动作密度 / 3 比喻温度 / 4 自我暴露 / 5 主动 / 6 称呼
 * 控制变量：**数值与第一次 C 实验完全相同**（第 2 维 0.4→0.1、第 5 维 0.5→0.9），只换键名。
 * 提示包装器与第一次实验**逐字相同**（唯一变量＝键名）。
 *
 * 负控制：相同注入 ⇒ 提示逐字相同（本脚本实测并打印逐字节比较结果）。
 *
 * 退出码：0 = 负控制通过；1 = 负控制失败。
 */

// ---- 冻结的六个维度（键名与顺序）----
const DIMS = ['1 句长', '2 动作密度', '3 比喻温度', '4 自我暴露', '5 主动', '6 称呼'];

// ---- 数值：与第一次实验逐一同值；A/B 只差第 2、5 维 ----
const VALUES_A = [0.2, 0.4, 0.6, 0.3, 0.5, 0.7];
const VALUES_B = [0.2, 0.1, 0.6, 0.3, 0.9, 0.7];

const PERSONA = '占位人设(阶段 1 只验证注入通路;真实人设由宿主文件提供)';
const SENTENCE = '今天很累。';
const CONSTRAINT = '只输出台词';

/** 组装注入（正式键名形态）。 */
function renderInjection(values) {
  const lines = DIMS.map((name, i) => `${name}=${String(values[i])}`);
  return [
    ['档案(人设):', PERSONA].join('\n'),
    ['表达六维:', ...lines].join('\n'),
    ['约束:', CONSTRAINT].join('\n'),
  ].join('\n\n');
}

/** 送模型的提示：与第一次 C 实验逐字相同的常量包装。 */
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

console.log('==== 注入A（正式键名·逐字）====');
console.log(injA);
console.log('==== 注入B（正式键名·逐字）====');
console.log(injB);

// ---- 负控制：相同注入 ⇒ 提示逐字相同 ----
const injA2 = renderInjection(VALUES_A.slice());
const promptA2 = buildModelPrompt(injA2);
const sameInj = injA === injA2;
const samePromptBytes = Buffer.from(promptA, 'utf8').equals(Buffer.from(promptA2, 'utf8'));
console.log(`NEG 相同注入 ⇒ 注入逐字相同 = ${sameInj}`);
console.log(`NEG 相同注入 ⇒ 提示逐字相同 = ${samePromptBytes}（提示 ${Buffer.byteLength(promptA, 'utf8')} 字节）`);
console.log(`NEG 提示A ≠ 提示B（对照组确实不同）= ${promptA !== promptB}`);

console.log('==== PROMPT-A-BEGIN ====');
console.log(promptA);
console.log('==== PROMPT-A-END ====');
console.log('==== PROMPT-B-BEGIN ====');
console.log(promptB);
console.log('==== PROMPT-B-END ====');

process.exitCode = sameInj && samePromptBytes ? 0 : 1;
