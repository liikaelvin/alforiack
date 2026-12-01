#!/usr/bin/env node
/**
 * app/verify/stage1-c-real-pipeline-build.mjs
 * C 段「真实管线对照」的**取件与机械复核**（单进程、不 spawn、不用测试运行器）。
 *
 * 关键：**提示里的注入内容完全来自 CLI 产出**（`--record` 落盘的 `requestSentToModel.system`），
 * 本脚本**不手写任何注入字符串**；只把 CLI 给出的 system 与 user 两侧装进一个**常量包装器**。
 *
 * 它做四件事：
 *  1. 逐字打印 high / low 两份注入；
 *  2. 逐行 diff，并核对差异**全部落在状态断面内**；
 *  3. 扫「解释数值含义」的词表（Lead 指定：一旦有解释性文字混进提示，立即上报）；
 *  4. 负控制：同一状态文件两次运行 ⇒ 记录逐字节相同 + 注入逐字相同。
 *
 * 退出码：0 = 复核通过；1 = 有问题。
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';

const HERE = dirname(fileURLToPath(import.meta.url));
const APP = resolve(HERE, '..');
const OUT = join(APP, 'verify', 'out');

const recHigh = JSON.parse(readFileSync(join(OUT, 'rec-high.json'), 'utf8'));
const recHigh2 = JSON.parse(readFileSync(join(OUT, 'rec-high2.json'), 'utf8'));
const recLow = JSON.parse(readFileSync(join(OUT, 'rec-low.json'), 'utf8'));

const injHigh = recHigh.injection.text;
const injLow = recLow.injection.text;
const sentHigh = recHigh.inputs.sentence;
const sentLow = recLow.inputs.sentence;

console.log('==== 注入·high（CLI 产出·逐字）====');
console.log(injHigh);
console.log('==== 注入·low（CLI 产出·逐字）====');
console.log(injLow);
console.log(`[取件] high 注入 ${injHigh.length} 字符 / low 注入 ${injLow.length} 字符`);
console.log(`[取件] 两组的句子是否相同：${sentHigh === sentLow}（${JSON.stringify(sentHigh)}）`);
console.log(`[取件] 两组档案断面是否相同：${recHigh.injection.archive === recLow.injection.archive}`);
console.log(`[取件] 两组约束断面是否相同：${recHigh.injection.constraint === recLow.injection.constraint}`);

// ---- 逐行 diff ----
const linesH = injHigh.split('\n');
const linesL = injLow.split('\n');
const exprLines = new Set(recHigh.injection.expression.split('\n'));
const diffs = [];
for (let i = 0; i < Math.max(linesH.length, linesL.length); i += 1) {
  if (linesH[i] !== linesL[i]) diffs.push({ i, h: linesH[i], l: linesL[i] });
}
console.log(`---- 逐行差异（共 ${diffs.length} 行）----`);
for (const d of diffs) console.log(`  line[${d.i}]  high=${JSON.stringify(d.h)}  low=${JSON.stringify(d.l)}`);
const allInExpression = diffs.length > 0 && diffs.every((d) => exprLines.has(d.h) || exprLines.has(d.l));
console.log(`[复核] 差异是否全部落在状态断面内 = ${allInExpression}`);
console.log(`[复核] 抹掉状态断面后两份注入逐字相同 = ${
  injHigh.replace(recHigh.injection.expression, '<EXPRESSION>') === injLow.replace(recLow.injection.expression, '<EXPRESSION>')
}`);

// ---- 解释性文字扫描（Lead 指定）----
const EXPLANATORY = /[高低]|越大|越小|偏高|偏低|表示|说明|含义|解释|意味着|程度|代表|反映|higher|lower|high|low|means|indicates|denotes/i;
const hitText = EXPLANATORY.exec(injHigh);
const hitTextLow = EXPLANATORY.exec(injLow);
console.log(`[复核] 解释性词表命中（high 全文）= ${hitText === null ? '无' : hitText[0]}`);
console.log(`[复核] 解释性词表命中（low 全文）= ${hitTextLow === null ? '无' : hitTextLow[0]}`);
const STRICT = /^(\d) (\S+)=(.+)$/;
const exprBad = recHigh.injection.expression
  .split('\n')
  .slice(1)
  .filter((l) => !STRICT.test(l));
console.log(`[复核] 状态断面内不符合「编号 名称=数值」的行数 = ${exprBad.length}`);

// ---- 负控制：同一状态文件两次 ----
const b1 = readFileSync(join(OUT, 'rec-high.json'));
const b2 = readFileSync(join(OUT, 'rec-high2.json'));
console.log(`[负控制] 同一状态文件两次运行 ⇒ 记录逐字节相同 = ${b1.equals(b2)}（${b1.length} / ${b2.length} 字节）`);
console.log(`[负控制] 两次注入逐字相同 = ${recHigh.injection.text === recHigh2.injection.text}`);

// ---- 由 CLI 产物组装模型提示（注入部分不自写）----
function buildModelPrompt(systemText, sentence) {
  return [
    '你现在扮演一个角色。下面【注入内容】定义你的人设与当前状态,【用户的话】是刚收到的一轮输入。',
    '约束:只输出这个角色的台词本身,不要解释、不要引号、不要旁白、不要提到"注入""状态""设定"这些词。',
    '',
    '【注入内容】',
    systemText,
    '【注入内容结束】',
    '',
    '【用户的话】',
    sentence,
    '【用户的话结束】',
  ].join('\n');
}
const promptHigh = buildModelPrompt(recHigh.requestSentToModel.system, sentHigh);
const promptLow = buildModelPrompt(recLow.requestSentToModel.system, sentLow);
console.log(`[提示] high 提示 = ${Buffer.byteLength(promptHigh, 'utf8')} 字节；low 提示 = ${Buffer.byteLength(promptLow, 'utf8')} 字节`);
console.log('==== PROMPT-HIGH-BEGIN ====');
console.log(promptHigh);
console.log('==== PROMPT-HIGH-END ====');
console.log('==== PROMPT-LOW-BEGIN ====');
console.log(promptLow);
console.log('==== PROMPT-LOW-END ====');

const ok = allInExpression && b1.equals(b2) && recHigh.injection.text === recHigh2.injection.text
  && hitText === null && hitTextLow === null && exprBad.length === 0;
console.log(`[复核] 总判定 = ${ok ? 'PASS' : 'FAIL'}`);
process.exitCode = ok ? 0 : 1;
