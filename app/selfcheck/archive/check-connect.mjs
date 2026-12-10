#!/usr/bin/env node
/**
 * app/selfcheck/check-connect.mjs —— **接通(可先做部分)**自检(单进程;R-005)
 *
 * 覆盖 `team/spec-connect.md` §4 四件:
 * 1. **数据流接线**(3 段:来源／去向／读数／**真 sha256**);
 * 2. **断面组装贯通**(初始值／更新值进注入断面);
 * 3. **读数与留档**(状态 diff ＋ 注入 diff 落档);
 * 4. **负控制**(同输入两次运行**逐字节相同**)＋ **拔掉产出 ⇒ 显式报错**。
 *
 * ★ **红线机检**:产品代码(`core/connect`、`cli/connect`)**不得出现自定合成规则/常数**
 *   ⇒ 扫**浮点字面量**(`d.d`)必须为 0 处。
 *
 * 运行:① tsc -p app/tsconfig.build.json ・ `node app/dist/cli/connect.js … --out app/data/connect-run-a.json`(跑两次到 -a/-b)
 *      ② node app/selfcheck/check-connect.mjs
 * 退出码:0 通过 · 1 有断言不通过 · 2 前置条件不满足。
 */

import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const DIST = new URL('../dist/', import.meta.url);
const results = [];
function check(name, ok, detail) {
  results.push({ name, ok: Boolean(ok), detail });
}
const sha256 = (text) => createHash('sha256').update(text, 'utf8').digest('hex');
const readText = (rel) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), 'utf8');

const aText = readText('../data/connect-run-a.json');
const bText = readText('../data/connect-run-b.json');
const record = JSON.parse(aText);
const kept = [];

// ─────────── ① 数据流接线 ───────────
check(
  '① 数据流接线 · 3 段在场(档案→产出→状态→注入),每段带**真 sha256**(64 位十六进制)',
  Array.isArray(record.stages) && record.stages.length === 3 && record.stages.every((stage) => /^[0-9a-f]{64}$/.test(String(stage.sha256))),
  record.stages.map((stage) => stage.id).join(' / '),
);
check(
  '① 产出 → 状态 · 落位条数 > 0,且**每条 value 恒为 null**(不填任何数值)',
  Array.isArray(record.produceToState) && record.produceToState.length > 0 && record.produceToState.every((row) => row.value === null),
  `${String(record.produceToState.length)} 条;例=${String(record.produceToState[0]?.parameterId)}`,
);

// ─────────── ② 断面贯通 ───────────
check(
  '② 断面贯通 · 初始值／更新值都进入注入断面,且**断面确有变化**',
  String(record.sectionContinuity?.section) === '表达六维' &&
    record.sectionContinuity?.changed === true &&
    record.sectionContinuity?.initial !== record.sectionContinuity?.updated &&
    record.sectionContinuity?.initialFnv1a64 !== record.sectionContinuity?.updatedFnv1a64,
  `断面段=${String(record.sectionContinuity?.section)};changed=${String(record.sectionContinuity?.changed)}`,
);
check('② 断面形态 · 六维编号＋名称＋值(含称呼选项名,无旧序号)', /1 句长=\[/.test(String(record.sectionContinuity?.initial)) && /6 称呼=(默认|直呼|防御式)/.test(String(record.sectionContinuity?.initial)), String(record.sectionContinuity?.initial).split('\n').slice(-1)[0]);

// ─────────── ③ 读数与留档 ───────────
check(
  '③ 读数 · **状态 diff** 与 **注入 diff** 都落进留档(非空,且带前后值)',
  Array.isArray(record.stateDiff) && record.stateDiff.length > 0 && record.stateDiff.every((row) => row.before !== row.after) &&
    Array.isArray(record.injectionDiff) && record.injectionDiff.length > 0,
  `状态 diff=${String(record.stateDiff.length)} 行(例:${String(record.stateDiff[0]?.field)});注入 diff=${String(record.injectionDiff.length)} 行`,
);
check('③ 待前置清单在场(应只有「数值合成规则」一条)', Array.isArray(record.pending) && record.pending.length === 1 && record.pending[0].id === '数值合成规则', record.pending.map((item) => item.id).join(','));

// ─────────── ④ 负控制 ───────────
check('④ 负控制 · 同输入**两次运行逐字节相同**(排除随机)', sha256(aText) === sha256(bText), `SHA=${sha256(aText).slice(0, 16)}…`);
{
  const { composeStateFromProduction } = await import(new URL('core/connect/index.js', DIST).href);
  let thrown = '';
  try {
    composeStateFromProduction([]);
  } catch (error) {
    thrown = error instanceof Error ? error.message : String(error);
  }
  check('④ 拔掉产出 ⇒ **显式报错**(不得静默用默认值)', thrown.includes('产出为空'), thrown.slice(0, 40) + '…');
}

// ─────────── 红线机检:不得出现自定合成规则/常数 ───────────
{
  const files = ['../src/core/connect/flow.ts', '../src/cli/connect.ts', '../src/core/connect/index.ts'];
  const offenders = [];
  for (const file of files) {
    const text = readText(file);
    for (const match of text.matchAll(/\b\d+\.\d+/g)) {
      offenders.push(`${file}:${match[0]}`);
    }
  }
  check(
    '红线机检 · 产品代码**无浮点字面量**(⇒ 无自定合成常数;公式形态见下条)',
    offenders.length === 0,
    offenders.length === 0 ? '0 处浮点字面量' : offenders.join(', '),
  );
  const flowText = readText('../src/core/connect/flow.ts');
  check(
    '红线机检 · 代码内**显式声明**"不合成数值"(待 Q-004),且无 `k`/`beta`/`alpha` 一类常数',
    flowText.includes('不填任何数值') && !/\bconst\s+(k|beta|alpha|weight)\b/.test(flowText),
    flowText.includes('不填任何数值') ? '声明在场' : '声明缺失',
  );
}

for (const r of results) {
  console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}  —  ${r.detail}`);
}
const failed = results.filter((r) => !r.ok).length;
console.log(`[selfcheck-connect] ${results.length - failed}/${results.length} 通过`);
console.log(`[selfcheck-connect] 读数随附:留档 SHA-256=${sha256(aText)}`);
process.exitCode = failed === 0 ? 0 : 1;
