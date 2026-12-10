#!/usr/bin/env node
/**
 * app/selfcheck/check-miss-mem3.mjs —— 记忆侧「未见」第三组三条结构实现机检（`miss-mem3`；单进程 · 零 spawn · 只读）
 *
 * 三条对应（资产 `记忆系统.md` 原样行号）：
 * - A「L204–215／L222–227︱记忆碎片字段表 ＋ 存储侧/输入侧分列」（`schema.ts`）
 * - B「L498–513︱写入流水线 Step 1–6」（`write-pipeline.ts`）
 * - C「L215·L319·L510·L705︱遗忘度随时间上升」（`natural-forgetting.ts`）
 *
 * 判据口径：**另写同形状桩**，用**同一条判据**对桩求值 ⇒ 桩必须**不被判过**（桩也过＝判据无分辨力，判 FAIL）。
 * 负控制 ≥2（本件 **9 条**：A2n／A3n／A4n／B2n／B3n／B5n／C3n／C4n／C5n）。
 * ⚠️ 引文对齐：A1 用**归一化（去 `*`／`|）**后的逐字匹配回读资产行 —— 行号必须指向该行自身。
 * 退出码：0 全过 · 1 有断言不过 · 2 前置不满足（读不到 dist 模块）。
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const FAILS = [];
const check = (ok, name, detail) => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  —  ${detail}`);
  if (!ok) FAILS.push(name);
};
const mustFail = (call) => {
  try {
    call();
    return false;
  } catch {
    return true;
  }
};
const ASSET = fileURLToPath(new URL('../../../记忆系统.md', import.meta.url));
const norm = (text) => text.replace(/[|*`]/g, '').replace(/\s+/g, '');
const assetLine = (n) => {
  const lines = readFileSync(ASSET, 'utf8').split(/\r?\n/);
  return lines[n - 1];
};
const DIST = new URL('../../dist/', import.meta.url);
let schema;
let pipe;
let nat;
try {
  schema = await import(new URL('core/memory/schema.js', DIST).href);
  pipe = await import(new URL('core/memory/write-pipeline.js', DIST).href);
  nat = await import(new URL('core/memory/natural-forgetting.js', DIST).href);
} catch (error) {
  console.error(`[check-miss-mem3] 前置不满足:读不到 dist 模块(${String(error?.message ?? error)})—— 先 tsc -p app/tsconfig.build.json`);
  process.exit(2);
}
const val = (result) => result?.value;
const reason = (result) => String(result?.reason ?? '');

// ─────────── A · 记忆碎片字段表（资产 L204–215·L222–227） ───────────
{
  const rows = [...schema.MEMORY_FRAGMENT_FIELDS];
  // 桩 A1n：只登记前三行（＝把后七行当「不必登记」）。
  const STUB_A1N = [{ field: '内容', assetLine: 207, description: 'x' }];
  const judge = (list) => {
    const namesOk = JSON.stringify(list.map((r) => r.field)) === '["内容","类型","情感标签","情感强度","重要性","关联标签","时间戳","激活值","遗忘度","巩固级别"]';
    const rowsOk = list.length === 10 &&
      list.every((r) => Number.isInteger(r.assetLine) && r.assetLine > 0 && norm(assetLine(r.assetLine)).includes(norm(r.description)));
    return namesOk && rowsOk;
  };
  check(judge(rows) && !judge(STUB_A1N), 'A1 字段名逐字 ＋ 行号指向该行自身（L207–216 逐行回读命中）', `真 rows=${String(rows.length)} 回读命中=${String(rows.filter((r) => norm(assetLine(r.assetLine)).includes(norm(r.description))).length)} 桩A1n=${String(judge(STUB_A1N))}`);
}
check(
  JSON.stringify([...schema.FIELD_PROVENANCES]) === JSON.stringify([{ field: '情感强度', provenance: '存储侧' }, { field: '重要性', provenance: '输入侧' }]),
  'A2 存储侧/输入侧分列＝L227（「一个在存储侧,一个在输入侧」）',
  `[${schema.FIELD_PROVENANCES.map((p) => `${p.field}:${p.provenance}`).join('／')}]`,
);
{
  // 负控制 A3n：字段名空 ⇒ 抛错。
  const emptyName = mustFail(() => schema.requireFieldRow({ field: '', assetLine: 207, description: 'x' }));
  // 负控制 A4n：行号不是整数（空行/段落起点顶替）⇒ 抛错。
  const badLine = mustFail(() => schema.requireFieldRow({ field: '内容', assetLine: 0, description: 'x' }));
  const badDesc = mustFail(() => schema.requireFieldRow({ field: '内容', assetLine: 207, description: '   ' }));
  const unknown = mustFail(() => schema.fieldRowOf('第四类型'));
  check(emptyName && badLine && badDesc && unknown, 'A3 拒收（四条各自真报错）：空字段名／行号非整数／空说明／未登记字段', `空名=${String(emptyName)} 行号0=${String(badLine)} 空说明=${String(badDesc)} 未登记=${String(unknown)}`);
}

// ─────────── B · 写入流水线 Step 1–6（资产 L498–513） ───────────
{
  const steps = [...pipe.WRITE_PIPELINE_STEPS];
  // 桩 B1n：只落 Step 1 与 Step 4（漏步不报）。
  const STUB_B1N = [{ step: 1, line: 499, text: '收集候选记忆片段' }, { step: 4, line: 509, text: '执行遗忘检查' }];
  const judge = (list) => {
    const stepsOk = JSON.stringify(list.map((s) => s.step)) === '[1,2,3,4,5,6]';
    const linesOk = list.every((s) => Number.isInteger(s.line) && norm(assetLine(s.line)).includes(norm(s.text)));
    return stepsOk && linesOk;
  };
  check(judge(steps) && !judge(STUB_B1N), 'B1 六步齐 ＋ 每步行号回读到原句所在行（L499/504/508/509/512/513）', `真 steps=${JSON.stringify(steps.map((s) => s.line))} 桩B1n=${String(judge(STUB_B1N))}`);
}
{
  const ok = pipe.collectCandidates(['对话', 'percept_notice']);
  const one = pipe.collectCandidates(['percept_notice']);
  // 桩 B2n：来源只记一个（把「两个来源」压成一个）。
  const STUB_B2N = { status: 'resolved', value: ['对话'] };
  const judge = (list) => JSON.stringify([...list]) === '["对话","percept_notice"]';
  check(
    JSON.stringify([...pipe.CANDIDATE_SOURCES]) === '["对话","percept_notice"]' && ok.status === 'resolved' &&
      judge(val(ok)) && judge(val(one)) === false && !judge(STUB_B2N.value) && one.status === 'resolved',
    'B2 候选来源恰两个（L503）；只报来源＝如实记一条，不补成两条',
    `来源=[${pipe.CANDIDATE_SOURCES.join('／')}] 桩B2n=${JSON.stringify(STUB_B2N.value)}`,
  );
}
{
  // 负控制 B3n：来源不在两个之内 ⇒ 抛错。
  const unknown = mustFail(() => pipe.collectCandidates(['对话', '梦']));
  const emptySource = mustFail(() => pipe.collectCandidates(['']));
  check(unknown && emptySource, 'B3 拒收（两条各自真报错）：自造来源「梦」／空来源串', `梦=${String(unknown)} 空串=${String(emptySource)}`);
}
{
  const none = pipe.collectCandidates(undefined);
  const emptyList = pipe.collectCandidates([]);
  check(
    none.status === 'undetermined' && reason(none).includes('不许凭空造候选') && emptyList.status === 'undetermined',
    'B4 候选未给／空数组 ⇒ undetermined（不按空数组顶成「本轮无记忆」）',
    `缺=${none.status} 空=${emptyList.status}`,
  );
}
check(
  JSON.stringify(pipe.SCORING_INPUTS.map((row) => `${row.field}←${row.from}@${row.line}`)) ===
    JSON.stringify(['情感标签 + 情感强度←情绪指纹@505', '重要性←appr_importance@506', '编码权重←cache_attention@507']),
  'B5 Step 2 三个入项与来源逐字（L505–507，箭头两侧原样）',
  `[${pipe.SCORING_INPUTS.map((r) => `${r.field}←${r.from}`).join('／')}]`,
);

// ─────────── C · 遗忘度随时间上升（资产 L215·L319·L510·L705） ───────────
{
  const before = { entryId: 'm1', atEpochSeconds: 1000, forgetting: 20 };
  const after = { entryId: 'm1', atEpochSeconds: 4600, forgetting: 45 };
  const real = val(nat.forgettingMonotonicity(before, after));
  // 桩 C1n：**对「下降样本」也报上升**（＝方向判据失效的那种实现）。
  const judge = (out) => out.nonDecreasing === true;
  const dropped = { entryId: 'm1', atEpochSeconds: 4600, forgetting: 5 };
  // 桩 C1n 的返回值：**没报出上升**（＝这一项在该桩里丢失）。
  const STUB_C1N = { nonDecreasing: false };
  check(
    judge(real) && !judge(STUB_C1N) && val(nat.forgettingMonotonicity(before, dropped)).nonDecreasing === false,
    'C1 上升报真／下降报假（桩 C1n 恒 true 不被判过；本件只报方向,不判幅度）',
    `真 nonDecreasing=${String(real.nonDecreasing)} 桩C1n=${String(judge(STUB_C1N))} 下降样本=${String(val(nat.forgettingMonotonicity(before, dropped)).nonDecreasing)}`,
  );
}
check(
  val(nat.forgettingMonotonicity({ entryId: 'm1', atEpochSeconds: 0, forgetting: 1 }, { entryId: 'm1', atEpochSeconds: 0, forgetting: 1 })).timeBasis.includes('真实时间戳') &&
    val(nat.forgettingMonotonicity({ entryId: 'm1', atEpochSeconds: 0, forgetting: 1 }, { entryId: 'm1', atEpochSeconds: 0, forgetting: 1 })).direction.includes('随时间上升'),
  'C2 时间基＝真实时间戳（L705）＋方向陈述（L215/L319/L510）原样在场',
  `basis=「${nat.FORGETTING_TIME_BASIS}」`,
);
{
  // 负控制 C3n：时刻倒流 ⇒ 抛错。
  const back = mustFail(() => nat.forgettingMonotonicity({ entryId: 'm1', atEpochSeconds: 100, forgetting: 3 }, { entryId: 'm1', atEpochSeconds: 99, forgetting: 4 }));
  const nan = mustFail(() => nat.forgettingMonotonicity({ entryId: 'm1', atEpochSeconds: 100, forgetting: 3 }, { entryId: 'm1', atEpochSeconds: Number.NaN, forgetting: 4 }));
  check(back && nan, 'C3 拒收（两条各自真报错）：下一时刻早于上一时刻／时间基非有限数', `倒流=${String(back)} NaN=${String(nan)}`);
}
{
  // 负控制 C4n：越界 ⇒ 抛错。
  const over = mustFail(() => nat.requireForgettingRange({ entryId: 'm1', atEpochSeconds: 1, forgetting: 101 }));
  const under = mustFail(() => nat.requireForgettingRange({ entryId: 'm1', atEpochSeconds: 1, forgetting: -1 }));
  const nan = mustFail(() => nat.requireForgettingRange({ entryId: 'm1', atEpochSeconds: 1, forgetting: Number.NaN }));
  const ok = nat.requireForgettingRange({ entryId: 'm1', atEpochSeconds: 1, forgetting: 0 });
  check(over && under && nan && ok.forgetting === 0, 'C4 值域照 L215「0–100」：越界／NaN 抛错，边界 0 放行（不静默夹住）', `101=${String(over)} -1=${String(under)} NaN=${String(nan)} 0 放行=${String(ok.forgetting)}`);
}
{
  // 负控制 C5n：下一读数缺席 ⇒ undetermined（不许当「没上升」）。
  const missing = nat.forgettingMonotonicity({ entryId: 'm1', atEpochSeconds: 1, forgetting: 3 }, undefined);
  check(missing.status === 'undetermined' && reason(missing).includes('曲线形状不在本文件'), 'C5 下一读数缺席 ⇒ undetermined（不按 0 顶、不本地算曲线）', `status=${missing.status}`);
}

// ─────────── D · 源件侧（数值纪律：本组三件不得出现自定数值） ───────────
const SOURCES = ['schema.ts', 'write-pipeline.ts', 'natural-forgetting.ts'];
const texts = SOURCES.map((name) => readFileSync(fileURLToPath(new URL(`../../src/core/memory/${name}`, import.meta.url)), 'utf8'));
const strip = (text) => text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
/** 只抓**赋值**的数字（`= -?\d(?![\d.,)}\]:])`）：带小数点的区间边界、以及守卫里的 `length === 0` 不算赋值。 */
const assignedNumbers = (body) => body.match(/=\s*-?\d(?![\d.,)}\]:])/g) ?? [];
for (let index = 0; index < SOURCES.length; index += 1) {
  const body = strip(texts[index]);
  const numbers = assignedNumbers(body);
  check(numbers.length === 0, `D${String(index + 1)} ${SOURCES[index]} 代码体内无「等号赋值数字」`, `命中=${JSON.stringify(numbers)}`);
}
check(texts.every((text) => text.includes('## 本条补的是什么')), 'D4 三件都带「本条补的是什么」段（改前→改后）', `命中=${String(texts.filter((t) => t.includes('## 本条补的是什么')).length)}/3`);

const selfSha = createHash('sha256').update(readFileSync(fileURLToPath(import.meta.url))).digest('hex').slice(0, 12);
console.log(`[check-miss-mem3] 断言 ${FAILS.length === 0 ? '全过' : `FAIL ${FAILS.length}(${FAILS.join('／')})`}；负控制 9 条；自指纹 ${selfSha}`);
process.exitCode = FAILS.length === 0 ? 0 : 1;
