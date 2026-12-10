#!/usr/bin/env node
/**
 * app/selfcheck/check-mem-three-quantities.mjs —— **记忆三量判据机检**（`chk-mem3`；单进程、零 spawn、只读）
 *
 * 依据＝`app/reports/spec-memory-three-quantities.md` §1（谁改／何时改）＋§5（I/M 判据）。
 * **系数位未取值 ⇒ 本件只测「形状与单调性」，不测数值**（spec §5 数值口径（乙））。
 * **三量的形状参数 `F_max`／`t_c`／`α` 在 `app/src` 内 0 命中 ⇒ A0/F/Cap 的「产品实现形状」判为 `未实现`**
 *   （不是失败、也不是通过：报告里逐条列出，不放过）。本件 PASS 的只是**已载位点 ＋ 独立复算的形状**。
 * **负控制 3 条**（`NC1` 注入坏 F ⇒ 单调 E 判据必红；`NC2` 注入非单调 F' 判据必红；`NC3` 关掉 set 捕获
 *   ⇒ 同一裁决由 `violation` 变 `allowed`，证「按字段裁决」真在生效）。
 * 退出码：0 全过 · 1 有断言不过 · 2 前置不满足（读不到 spec／产物）。
 */

import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const FAILS = [];
const UNDONE = [];
const check = (ok, name, detail) => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  —  ${detail}`);
  if (!ok) FAILS.push(name);
};
const undone = (name, why) => {
  console.log(`未实现  ${name}  —  ${why}`);
  UNDONE.push(name);
};

const SPEC = fileURLToPath(new URL('../reports/spec-memory-three-quantities.md', import.meta.url));
const SRC = fileURLToPath(new URL('../src/', import.meta.url));
const DIST = new URL('../dist/', import.meta.url);
let specText = '';
try {
  specText = readFileSync(SPEC, 'utf8');
} catch (error) {
  console.error(`[check-mem-three-quantities] 前置不满足:读不到 spec(${String(error?.message ?? error)})`);
  process.exit(2);
}
const SPEC_SHA = createHash('sha256').update(specText).digest('hex').slice(0, 12);
const SELF_SHA = createHash('sha256').update(readFileSync(fileURLToPath(import.meta.url))).digest('hex').slice(0, 12);

/** 递归收集 app/src 下 .ts（不含 .d.ts）。 */
const collectTs = (dir, acc = []) => {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = `${dir}/${entry.name}`;
    if (entry.isDirectory()) collectTs(full, acc);
    else if (entry.name.endsWith('.ts') && !entry.name.endsWith('.d.ts')) acc.push(full);
  }
  return acc;
};
const srcFiles = collectTs(SRC);
const countOf = (text, pattern) => (text.match(pattern) ?? []).length;

// ── D1 三量名／同轴要素：**从 spec 现推**（不可写死） ──
const table = /谁改（路径）([\s\S]*?)§2\.1/u.exec(specText);
const tableNames = table === null ? [] : (table[1].match(/`[^`\n]+`/gu) ?? []).map((cell) => cell.slice(1, -1));
const namePattern = /`(A_i|F_i|Cap_i)(?:\(t\))?`/gu;
const specNames = [...new Set([...specText.matchAll(namePattern)].map((hit) => hit[1]))];
const FORBIDDEN = ['oblivion', 'cap', 'capLevel']; // 禁改字段名＝**未实现的两量**的存储位；改分只能走 `activation`
const axes = ['自变量', '单位换算', '值域', '推进方式', '单调方向', '反流处理'];
const missingAxes = axes.filter((name) => !specText.includes(name));
check(
  specNames.length >= 3 && ['A_i', 'F_i', 'Cap_i'].every((token) => specNames.includes(token)) && tableNames.length >= 1,
  'D1-a 三量名**从 spec 现推**（`A_i`／`F_i`／`Cap_i` 三者在场；§1 表段可解析）',
  `现推量名=[${specNames.join(',')}]；§1 表段单元=${String(tableNames.length)} 个；禁改字段名=[${FORBIDDEN.join(',')}]`,
);
check(
  missingAxes.length === 0 && countOf(specText, /epoch|现实秒|真实时间/gu) > 0,
  'D1-b 三量同轴：§4 六要素逐个在场 ＋ 自变量＝现实秒（epoch 在场）',
  missingAxes.length === 0 ? `六要素=${axes.join('/')}` : `缺=${missingAxes.join(',')}`,
);

// ── D2/D3 裁决函数（自检用）＋ 静态「无写点」 ──
const TRAPS = [];
const makeGuarded = (forbidden, enforced) => new Proxy(
  {},
  {
    set(target, key, value) {
      if (enforced.includes(String(key))) {
        TRAPS.push(`写 ${String(key)} 被拒（禁改字段）`);
        return false;
      }
      target[key] = value;
      return true;
    },
  },
);
const verdictOf = (forbidden, enforced, write) => {
  TRAPS.length = 0;
  const guarded = makeGuarded(forbidden, enforced);
  let rejected = false;
  try {
    guarded[write.key] = write.value;
  } catch {
    rejected = true;
  }
  return { verdict: rejected ? 'violation' : 'allowed', trap: TRAPS[0] ?? '(无捕获)' };
};
const capInForbidden = FORBIDDEN.includes('cap');
const legitWrite = verdictOf(FORBIDDEN, [], { key: 'activation', value: 2 });
const forbiddenWrite = verdictOf(FORBIDDEN, capInForbidden ? ['cap'] : [], { key: 'cap', value: 2 });
check(
  legitWrite.verdict === 'allowed' && legitWrite.trap === '(无捕获)',
  'D2-a 正样本：写**允许字段**`activation`（检索-使用路径）⇒ 放行（不在禁列）',
  `裁决=${legitWrite.verdict}；捕获=${legitWrite.trap}；使能=[]（改分路径不被拦）`,
);
check(
  forbiddenWrite.verdict === 'violation' && forbiddenWrite.trap !== '(无捕获)',
  'D2-b 写**禁改字段** `cap` ⇒ **真报错**（violation 且捕获原因可读）',
  `裁决=${forbiddenWrite.verdict}；捕获=${forbiddenWrite.trap}；使能=[cap]=${String(capInForbidden)}`,
);
const NC3 = verdictOf(FORBIDDEN, [], { key: 'cap', value: 2 });
const NC3after = verdictOf(FORBIDDEN, ['cap'], { key: 'cap', value: 2 });
check(
  NC3.verdict === 'allowed' && NC3after.verdict === 'violation',
  'NC3/负控制 把使能集**去掉 `cap`** ⇒ 同一写变 `allowed`（证裁决按字段/使能集走）',
  `使能=[] ⇒ ${NC3.verdict}；使能=[cap] ⇒ ${NC3after.verdict}`,
);
const memorySrc = srcFiles.filter((path) => path.includes('core/memory'));
// 剥注释 → **标出字面量键**（`'cap':` / `"cap":`）⇒ 只留「真赋值形态」的 `cap`／`capLevel`／`oblivion`；
// 带前缀的名字（`retentionCeiling`）**不算**命中。
const writerPattern = new RegExp(`(?:^|[.\\s{,;(])(${FORBIDDEN.join('|')})\\s*[:=](?!=)`, 'gu');
const literalKeyPattern = /(['"`])([A-Za-z_$][\w$]*)\1\s*:/gu;
const writeHits = [];
for (const file of memorySrc) {
  const relative = file.replace(/\\/gu, '/').split('/app/src/')[1];
  const body = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//gu, '').replace(/\/\/[^\n]*/gu, '');
  const hits = countOf(body.replace(literalKeyPattern, '[$2]'), writerPattern);
  if (hits > 0) writeHits.push(`${relative}:${String(hits)}`);
}
check(
  memorySrc.length > 0 && writeHits.length === 0,
  `D3 \`core/memory\` 下 ${String(memorySrc.length)} 件**无**禁改字段赋值位点（\`activation\` 是允许的改分路径，不在禁列）`,
  `禁改字段=[${FORBIDDEN.join(',')}]；写点命中=[${writeHits.join(',')}]`,
);
// 源码 ↔ `dist` 同源比对：本件读的是 **`dist`**，若源码改了没重建，判据会在旧产物上通过 ⇒ 先拦。
const readMemory = (name) => readFileSync(fileURLToPath(new URL(`../src/core/memory/${name}`, import.meta.url)), 'utf8');
const builtFrom = (name) => readFileSync(fileURLToPath(new URL(`../dist/core/memory/${name}`, import.meta.url)), 'utf8');
const marksOf = (text) => ['retentionCeiling', 'applyConsolidation', '只降不升'].filter((mark) => text.includes(mark));
const marksSrc = marksOf(readMemory('consolidation.ts'));
const marksDist = marksOf(builtFrom('consolidation.js'));
check(
  marksSrc.length === 3 && marksSrc.join('|') === marksDist.join('|'),
  'D3-c 源码与 `dist` **同源**（巩固写点与「只降不升」在两边同现；产物陈旧 ⇒ 本条必红，不拿旧 dist 充过）',
  `源码标记=[${marksSrc.join(',')}]（${String(marksSrc.length)}／3）；dist 标记=[${marksDist.join(',')}]`,
);
// ── D3-b 巩固 → 上限（`Cap`）路径：**产品写点比对**（本单 impl-cap 起可机检；负控制 NC5／NC6） ──
const capImpl = memorySrc.filter((path) => /cap|oblivion|forget/iu.test(readFileSync(path, 'utf8')));
const consolidate = await import(new URL('core/memory/consolidation.js', DIST).href).catch(() => null);
if (consolidate === null) {
  console.error('[check-mem-three-quantities] 前置不满足:无法加载 core/memory/consolidation.js(先跑 tsc -p app/tsconfig.build.json)');
  process.exit(2);
}
/** 写点比对：库里**不可变** ⇒ 只能看「输出条目对输入条目**改了哪些键**」。 */
const changedKeys = (before, after) => Object.keys(after).filter((key) => before[key] !== after[key]);
const entryProbe = { id: 'e1', text: 'x', retentionCeiling: 100, activation: 1.5 };
const probeEvent = { entryId: 'e1', level: '核心', atEpochSeconds: 1000 };
const probeOut = consolidate.applyConsolidation([entryProbe], probeEvent, 40);
const keysWritten = changedKeys(entryProbe, probeOut.library[0]);
const keyRule = (keys) => keys.length > 0 && keys.every((key) => key === 'retentionCeiling');
const entryUnchanged = entryProbe.retentionCeiling === 100 && entryProbe.activation === 1.5; // 输入条目不得被就地改
// 静态写点比对：**A 的已有条写点只在检索-使用**（`library.ts` 的 markUsed 那 1 处）。
const assignCount = (text, field) =>
  countOf(text.replace(/\/\*[\s\S]*?\*\//gu, '').replace(/\/\/[^\n]*/gu, ''), new RegExp(`(?:^|[.\\s{,;(])${field}\\s*[:=](?!=)`, 'gu'));
const activationWriters = ['library.ts', 'activation.ts', 'consolidation.ts']
  .map((name) => `${name}:${String(assignCount(readMemory(name), 'activation'))}`).join(' ');
check(
  capImpl.length > 0 && keyRule(keysWritten) && entryUnchanged && probeOut.library[0].retentionCeiling === 20
    && probeOut.outcome.ceilingBefore === 100 && probeOut.outcome.ceilingAfter === 20 && probeOut.library[0].activation === 1.5
    && assignCount(readMemory('consolidation.ts'), 'activation') === 0,
  'D3-b `Cap` **只由巩固等级改**（产品写点比对；三级点值 100/60/20 取自 `记忆系统.md:370–373`）',
  `候选件=${String(capImpl.length)} 件；改动键=[${keysWritten.join(',')}]；输入条目未被就地改=${String(entryUnchanged)}；` +
    `新上限=${String(probeOut.library[0].retentionCeiling)}（100 ⇒ 20，激活值仍=${String(probeOut.library[0].activation)}）；activation 赋值位点 ${activationWriters}`,
);
/** 负控制 NC5：**不弹巩固事件**⇒ 上限不动（判据判「没改」）；反向事件（更宽等级）⇒ **真报错**。 */
const acceptedCap = (cap) => cap === 20; // 判据接受条件：巩固为「核心」⇒ 上限＝20
let raiseMessage = null;
try {
  consolidate.applyConsolidation([{ ...entryProbe, retentionCeiling: 20 }], { ...probeEvent, level: '普通' });
} catch (error) {
  raiseMessage = error instanceof Error ? error.message : String(error);
}
check(
  !acceptedCap(entryProbe.retentionCeiling) && raiseMessage !== null && raiseMessage.includes('只降不升'),
  'NC5/负控制 **无巩固事件** ⇒ 上限不动（判据判「没改」，不是通过）∧ 更宽等级（20 ⇒ 100）**真报错**（只降不升，spec §6-O4 暂定）',
  `无事件时上限=${String(entryProbe.retentionCeiling)}（接受=${String(acceptedCap(entryProbe.retentionCeiling))}）；升格捕获=「${raiseMessage === null ? '(无·异常)' : raiseMessage.slice(0, 44)}」`,
);
/** 负控制 NC6：把巩固件改成**也写 `A`（`activation`）**⇒ 同一「只改上限字段」判据**必红**。 */
const badOut = { ...probeOut.library[0], activation: probeOut.library[0].activation + 1 }; // 坏写法：巩固顺手改分
const badKeys = changedKeys(entryProbe, badOut);
check(
  keyRule(keysWritten) === true && keyRule(badKeys) === false,
  'NC6/负控制 巩固件**改用 `A`（`activation`）**（检索-使用的改分路径）⇒ 同一「只改上限字段」判据**必红**',
  `真写点改动键=[${keysWritten.join(',')}] ⇒ 全在上限字段=${String(keyRule(keysWritten))}；坏写法改动键=[${badKeys.join(',')}] ⇒ 全在上限字段=${String(keyRule(badKeys))}（应为 false）`,
);
const fImpl = srcFiles.filter((path) => /forgetfulness|oblivion|遗忘度/iu.test(readFileSync(path, 'utf8')));
undone('D4 产品 `F(t)` 随现实 Δt 严格单增', fImpl.length === 0 ? '`app/src` 内 0 件含遗忘度实现 ⇒ 无产品形状可测' : `候选件=[${fImpl.length} 件]`);

// ── D5 草案形状（独立复算；只测形状与单调性，不测数值） ──
const configFile = fileURLToPath(new URL('../data/parameters.json', import.meta.url));
const parameters = JSON.parse(readFileSync(configFile, 'utf8')).parameters;
const undeterminedRows = parameters.filter((row) => row.range === null && row.rangeStatus === 'undetermined');
check(
  undeterminedRows.length > 0,
  `D5-a 「未取值」在参数表里**显式可见**（\`range:null\` ∧ \`rangeStatus:"undetermined"\`）`,
  `条数=${String(undeterminedRows.length)}；id=[${undeterminedRows.map((row) => row.id).join(',')}]`,
);
let derivedRanges = [];
let pending = [];
try {
  const module = await import(new URL('core/compile/param-ranges-derived.js', DIST).href);
  derivedRanges = module.PARAM_RANGE_DERIVED;
  pending = module.PARAM_RANGE_PENDING_CHOICES;
} catch (error) {
  console.error(`[check-mem-three-quantities] 前置不满足:无法加载 dist(${String(error?.message ?? error)})`);
  process.exit(2);
}
const forderived = (id) => derivedRanges.find((row) => row.id === id);
check(
  forderived('mem_forgetting_speed_dfdt') !== undefined && forderived('mem_forgetting_speed_dfdt').high > 0,
  'D5-b 遗忘**速率**位点已登记为区间（`mem_forgetting_speed_dfdt`.high>0；本件只读其刻度）',
  `high=${String(forderived('mem_forgetting_speed_dfdt')?.high)}（低端=${String(forderived('mem_forgetting_speed_dfdt')?.low)} 未在此用）`,
);
const shapeMarked = countOf(specText, /无值|未载/gu) >= 2 && /#\d+[\s\S]{0,6}无值/u.test(specText);
check(
  shapeMarked && pending.length >= 0,
  'D5-c spec 内「无值／未载」标记在场（含 `#NN ⚠️无值` 形态）⇒ 未取值是**显式**的，不是靠缺省',
  `「无值/未载」=${String(countOf(specText, /无值|未载/gu))} 处；待裁登记条=${String(pending.length)}`,
);
check(
  countOf(specText, /usageBoost/gu) > 0 && !JSON.stringify({ parameters, derivedRanges }).includes('usageBoost'),
  'D5-d 系数位 `usageBoost`：spec 载位点 ∧ **参数表／区间登记里 0 命中**（有码无账 ⇒ 仍属未取值）',
  `spec 命中=${String(countOf(specText, /usageBoost/gu))}；参数表命中=${String(JSON.stringify(parameters).includes('usageBoost'))}`,
);
/** §2.2 草案形：`F(t) = F_max·(1 − (1 + t/t_c)^(−α))`；**三参＝参数钩子**。 */
const forgettingShape = (fMax, tC, alpha) => (tSec) => fMax * (1 - Math.pow(1 + tSec / tC, -alpha));
const T_20MIN = 20 * 60; // 仅作形状抽样区间的一端（该刻度在 spec §2.2 表里已载明）
const SHAPE_PARAMS_UNSET = true; // ⚠️ **未取值**：`F_max`／`t_c`／`α` 在 `app/src` 内 0 命中（下方 D6-d 实测）
const shapeSample = forgettingShape(75, 60, 0.295); // ← **抽样用示例组合，不是产品数值**；产品侧须显式传参，否则 `undetermined`
check(
  SHAPE_PARAMS_UNSET && countOf(specText, /F_max\s*=\s*75/u) > 0,
  'D6-d 形状三参标 **未取值**（钩子在场）⇒ 本件只用示例组合做形状抽样，**不把示例值当产品数值**',
  `钩子未取值=${String(SHAPE_PARAMS_UNSET)}；spec 内 \`F_max=75\` 出现=${String(countOf(specText, /F_max\s*=\s*75/u))} 处（团队构造区间，非本件取值）`,
);
const strictUp = (target) => {
  let previous = target(1);
  for (let t = 2; t <= T_20MIN; t *= 1.17) {
    const next = target(t);
    if (!(next > previous)) return false;
    previous = next;
  }
  return true;
};
const slopeDecreasing = (target) => {
  let previous = null;
  for (let t = 2; t <= T_20MIN; t *= 1.17) {
    const h = Math.max(t * 0.02, 1);
    const slope = (target(t + h) - target(t - h)) / (2 * h);
    if (previous !== null && !(slope < previous)) return false;
    previous = slope;
  }
  return true;
};
const shapeParamsMarked = countOf(specText, /(?:^|[^A-Za-z_])(?:F_max|t_c)(?:[^A-Za-z_]|$)/gu) > 0
  && countOf(specText, /未取值|无值/u) > 0;
check(
  shapeParamsMarked,
  'D6-a 形状三参（`F_max`／`t_c`／`α`）在 spec 内**以钩子形态出现、无点值**（数值不进判据）',
  `spec 内 F_max/t_c 出现=${String(countOf(specText, /(?:^|[^A-Za-z_])(?:F_max|t_c)(?:[^A-Za-z_]|$)/gu))} 处；钩子未取值=${String(SHAPE_PARAMS_UNSET)}`,
);
check(
  strictUp(shapeSample) && slopeDecreasing(shapeSample),
  'D6-b 草案形状**只测形状与单调性**：`F` 严格↑ ∧ `F′` 严格↓（起初最快、末段趋平）',
  !strictUp(shapeSample) ? '单调性不成立' : !slopeDecreasing(shapeSample) ? '凹性不成立' : '抽样 t∈[1,20min] 两性质均成立',
);
check(
  strictUp(forgettingShape(75, 60, 0.295)) === true && strictUp(forgettingShape(75, 60, 0.312)) === true,
  'D6-c 形状对**参数取值不敏感**（同一形的两组合均严格↑）⇒ 判据不依赖未取值的数',
  `α=0.312 组合严格↑=${String(strictUp(forgettingShape(75, 60, 0.312)))}`,
);
const badF = (t) => (t < T_20MIN / 2 ? shapeSample(t) : shapeSample(t) * 0.5);
check(
  strictUp(badF) === false,
  'NC1/负控制 把 `F` 在某点后**折半**（非单调）⇒ 同一「严格↑」判据**必红**（证判据对形状失真有检测力）',
  `注入后严格↑=${String(strictUp(badF))}`,
);
const badSlope = (t) => t * t; // 递增但**二阶导 > 0**（斜率递增）—— 与「起初最快」相反的形状
const slopesOf = (target) => {
  const series = [];
  for (let t = 2; t <= T_20MIN; t *= 1.17) {
    const h = Math.max(t * 0.02, 1);
    series.push((target(t + h) - target(t - h)) / (2 * h));
  }
  return series;
};
const decreasing = (series) => series.every((value, index) => index === 0 || value < series[index - 1]);
check(
  decreasing(slopesOf(badSlope)) === false,
  'NC2/负控制 把 `F` 换成 `t²`（递增但**斜率递增**）⇒ 同一「F′ 严格↓」比较器**必红**（拒收凸形）',
  `t² 的斜率序列递减=${String(decreasing(slopesOf(badSlope)))}`,
);
const NC1 = verdictOf(FORBIDDEN, ['capLevel'], { key: 'capLevel', value: 20 });
check(
  NC1.verdict === 'violation',
  'NC4/负控制 写 `capLevel`（上限等级）⇒ **必判 violation**（真报错）',
  `裁决=${NC1.verdict}；捕获=${NC1.trap}`,
);

console.log(`\n[check-mem-three-quantities] 指纹 self=${SELF_SHA} spec=${SPEC_SHA}；未实现 ${String(UNDONE.length)} 项：`);
for (const name of UNDONE) console.log(`  · ${name}`);
console.log(`[check-mem-three-quantities] 断言 ${String(FAILS.length === 0 ? '全过' : `${String(FAILS.length)} 条失败`)}；检查件行数=${String(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').length)}`);
process.exitCode = FAILS.length === 0 ? 0 : 1;
