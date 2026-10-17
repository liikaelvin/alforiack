#!/usr/bin/env node
/**
 * app/selfcheck/check-injection-form.mjs —— **R7 机检**(单进程)
 *
 * 检什么(task-22 冻结验收 R7):
 * 1. **正式键名与顺序逐字可见**:状态断面恰好是「编号＋名称＝数值」六行,编号 1–6、
 *    名称依次为 句长 / 动作密度 / 比喻温度 / 自我暴露 / 主动 / 称呼;
 * 2. **不得出现解释数值含义的文字**:用**白名单式**逐行正则(**除 `编号 名称=数值` 外
 *    一个字符都不许有**)+ 一份**解释性词表**扫描,双保险;
 * 3. **形状对齐**:句长是区间(两端)、称呼是三选一(1/2/3)、其余四个是标量;
 * 4. **差异受控**:两份仅状态不同的输入,抹掉状态断面后提示**逐字相同**,
 *    且逐行差异**全部落在状态断面内**。
 *
 * ★ 本脚本里的**期望键名与顺序是独立硬编码的**(不是从实现的有序表里读来的),
 *   否则实现改错名字时检查会跟着一起错。
 *
 * 运行顺序(必须先构建):
 *   1) <node> <tsc.js> -p app/tsconfig.build.json
 *   2) <node> app/selfcheck/check-injection-form.mjs
 * 退出码:0 = 全部通过;1 = 有断言不通过;2 = 前置条件不满足(未构建)。
 */

import { fileURLToPath } from 'node:url';

const DIST = new URL('../dist/', import.meta.url);
const FIXTURES = new URL('./fixtures/', import.meta.url);

let assembleInjection;
let readArchiveFile;
let readStateFile;
try {
  ({ assembleInjection } = await import(new URL('core/injection.js', DIST).href));
  ({ readArchiveFile, readStateFile } = await import(new URL('adapters/file-inputs.js', DIST).href));
} catch (error) {
  console.error(`[selfcheck] 前置条件不满足:无法加载 ${fileURLToPath(DIST)}`);
  console.error(`[selfcheck] 原因:${error && error.message ? error.message : String(error)}`);
  console.error('[selfcheck] 请先构建:tsc -p app/tsconfig.build.json');
  process.exit(2);
}

// ---- 独立硬编码的期望(不从实现里读) ------------------------------------------------
const EXPECTED = [
  { index: 1, name: '句长', kind: 'interval' },
  { index: 2, name: '动作密度', kind: 'scalar' },
  { index: 3, name: '比喻温度', kind: 'scalar' },
  { index: 4, name: '自我暴露', kind: 'scalar' },
  { index: 5, name: '主动', kind: 'scalar' },
  { index: 6, name: '称呼', kind: 'selector' },
];
const BLOCK_LABEL = '表达六维:';
const VALUE_PATTERN = {
  interval: /^\[\d+(?:\.\d+)?, \d+(?:\.\d+)?\]$/,
  scalar: /^-?\d+(?:\.\d+)?$/,
  selector: /^(默认|直呼|防御式)$/,
};
/** 解释性 / 方向性词表(第二道网;第一道是上面的严格逐行正则)。 */
const EXPLANATORY_WORDS = /[高低]|越大|越小|偏高|偏低|表示|说明|含义|解释|意味着|程度|代表|反映|higher|lower|high|low|means|indicates|denotes/i;

const results = [];
function check(name, ok, detail) {
  results.push({ name, ok: Boolean(ok), detail });
}

const archive = readArchiveFile(fileURLToPath(new URL('archive.json', FIXTURES)));
const stateA = readStateFile(fileURLToPath(new URL('state-a.json', FIXTURES)));
const stateB = readStateFile(fileURLToPath(new URL('state-b.json', FIXTURES)));
const CONSTRAINTS = '只输出台词';

const injectionA = assembleInjection(archive, stateA, CONSTRAINTS);
const injectionB = assembleInjection(archive, stateB, CONSTRAINTS);

// ---- 1 + 2 + 3:逐行白名单正则 -------------------------------------------------------
const blockLines = injectionA.sections.expression.split('\n');
check('形式 · 状态断面第一行是块名', blockLines[0] === BLOCK_LABEL, `首行 = ${JSON.stringify(blockLines[0])}`);
check(
  '形式 · 状态断面恰好是 块名 + 六行(多一行少一行都算失败)',
  blockLines.length === 1 + EXPECTED.length,
  `实际 ${blockLines.length} 行(期望 ${1 + EXPECTED.length})`,
);

const LINE_RE = /^(\d) (\S+)=(.+)$/;
for (let i = 0; i < EXPECTED.length; i += 1) {
  const expected = EXPECTED[i];
  const line = blockLines[i + 1];
  const m = line === undefined ? null : LINE_RE.exec(line);
  if (m === null) {
    check(`R7 · 第 ${expected.index} 行形态`, false, `不符合「编号 名称=数值」:${JSON.stringify(line)}`);
    continue;
  }
  const [, indexText, name, value] = m;
  const indexOk = Number(indexText) === expected.index;
  const nameOk = name === expected.name;
  const valueOk = VALUE_PATTERN[expected.kind].test(value);
  check(
    `R7 · 第 ${expected.index} 行:编号/**名称**(${expected.name})/形状(${expected.kind})`,
    indexOk && nameOk && valueOk,
    `实际 = ${JSON.stringify(line)}`,
  );
}

const orderNames = blockLines.slice(1).map((line) => {
  const m = LINE_RE.exec(line);
  return m === null ? `<不合法:${line}>` : m[2];
});
check(
  'R7 · 正式键名与顺序逐字可见',
  JSON.stringify(orderNames) === JSON.stringify(EXPECTED.map((d) => d.name)),
  `实际顺序 = ${JSON.stringify(orderNames)}`,
);

// 第二道网:解释性词表(只在状态断面内扫;档案人设文本不受此限)
const hit = EXPLANATORY_WORDS.exec(injectionA.sections.expression);
check('R7 · 状态断面内无解释数值含义的文字', hit === null, hit === null ? '未命中解释性词表' : `命中「${hit[0]}」`);

// ---- 4:差异受控 ---------------------------------------------------------------------
const mask = (injection) => injection.text.replace(injection.sections.expression, '<EXPRESSION>');
check('受控 · 两份仅状态不同的输入 ⇒ 抹掉状态断面后逐字相同', mask(injectionA) === mask(injectionB), '除状态断面外逐字相同');

const linesA = injectionA.text.split('\n');
const linesB = injectionB.text.split('\n');
const expressionLines = new Set(injectionA.sections.expression.split('\n'));
const diffs = [];
for (let i = 0; i < Math.max(linesA.length, linesB.length); i += 1) {
  if (linesA[i] !== linesB[i]) diffs.push(i);
}
check(
  '受控 · 逐行差异全部落在状态断面内',
  diffs.length > 0 && diffs.every((i) => expressionLines.has(linesA[i] ?? linesB[i])),
  `差异 ${diffs.length} 行:[${diffs.map((i) => linesA[i]).join(' | ')}]`,
);

for (const r of results) {
  console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}  —  ${r.detail}`);
}
const failed = results.filter((r) => !r.ok).length;
console.log(`[selfcheck-injection-form] ${results.length - failed}/${results.length} 通过`);
process.exitCode = failed === 0 ? 0 : 1;
