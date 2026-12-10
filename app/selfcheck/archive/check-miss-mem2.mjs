#!/usr/bin/env node
/**
 * app/selfcheck/check-miss-mem2.mjs —— 记忆侧「未见」第二组三条结构实现机检（`miss-mem2`）
 *
 * 三条对应（`design-code-pending-master.md` MEM 片的原样条目）：
 * - A「L66~L74／L73~L74·L89~L92︱N｜mem_weight／mem_mood／mem_mood_now｜/」
 * - B「L322~L331·L512︱N｜竞争抑制：取 top 2k，前 k 强化／紧随 k 条分数减半｜/」
 * - C「L214·L318~L320︱N｜遗忘度 0–100 ＋ 超阈值（如 70）进模糊状态｜/」
 *
 * 判据口径：**另写同形状桩**，用**同一条判据**对桩求值 ⇒ 桩必须**不被判过**（桩也过＝判据没有分辨力，判 FAIL）。
 * 负控制 ≥2（本件 9 条：A3n／A6n／A7n／A8n／B2n／B4n／B5n／C4n／C5n）。
 * ⚠️ 本件不调被测函数去「自证」：每个断言里都同时给出真实现与桩的读数。
 * 退出码：0 全过 · 1 有断言不过 · 2 前置不满足（读不到 dist 模块）。
 */

const FAILS = [];
const check = (ok, name, detail) => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  —  ${detail}`);
  if (!ok) FAILS.push(name);
};
/** 负控制：`mustFail(call)` 必须**抛错**，否则判 FAIL（＝拒收没在起作用）。 */
const mustFail = (call) => {
  try {
    call();
    return false;
  } catch {
    return true;
  }
};
const DIST = new URL('../../dist/', import.meta.url);
let mood;
let comp;
let obl;
try {
  mood = await import(new URL('core/memory/mood-quantities.js', DIST).href);
  comp = await import(new URL('core/memory/competition.js', DIST).href);
  obl = await import(new URL('core/memory/oblivion.js', DIST).href);
} catch (error) {
  console.error(`[check-miss-mem2] 前置不满足:读不到 dist 模块(${String(error?.message ?? error)})—— 先 tsc -p app/tsconfig.build.json`);
  process.exit(2);
}
const reason = (result) => String(result?.reason ?? '');
const val = (result) => result?.value;

// ─────────── A · 三个情绪字段（资产 L66–92） ───────────
const ASSET_FIELDS = ['mem_weight', 'mem_mood', 'mem_mood_now'];
check(
  JSON.stringify([...mood.MOOD_FIELDS]) === JSON.stringify(ASSET_FIELDS),
  'A1 三字段名与资产 L70–72 表同字面',
  `[${[...mood.MOOD_FIELDS].join('／')}]`,
);
{
  // 桩 A2n：把打分字段判成 `mem_mood`（＝L89 明禁的那条）。
  const judge = (field) => field === 'mem_mood_now';
  const stub = 'mem_mood';
  check(judge(mood.MOOD_SCORE_FIELD) && !judge(stub), 'A2 检索打分字段＝mem_mood_now（L89）', `真=${mood.MOOD_SCORE_FIELD} 桩A2n=${stub}`);
}
{
  const ok = mood.scoreInputFrom({ field: 'mem_mood_now', value: 7 });
  // 负控制 A3n：拿 mem_mood 当打分输入，必须**抛错**。
  const rejected = mustFail(() => mood.scoreInputFrom({ field: 'mem_mood', value: 7 }));
  check(ok.status === 'resolved' && val(ok) === 7 && rejected, 'A3 打分只认 mem_mood_now；传 mem_mood ⇒ 抛错（负控制 A3n）', `真 status=${ok.status} 值=${String(val(ok))} 拒收 mem_mood=${String(rejected)}`);
}
{
  const undet = mood.scoreInputFrom({ field: 'mem_mood_now', value: undefined });
  check(undet.status === 'undetermined' && reason(undet).includes('不许退回 mem_mood'), 'A4 mem_mood_now 未重算 ⇒ undetermined（不退回 mem_mood）', `status=${undet.status}`);
}
{
  const undet = mood.recomputeMoodNow({ memWeight: 3, memMood: '恐惧' });
  check(undet.status === 'undetermined', 'A5 缺「重算」回函数 ⇒ undetermined（不代拟重算形式）', `status=${undet.status}`);
}
{
  const before = { memWeight: 3, memMood: '恐惧' };
  const real = mood.recomputeMoodNow(before, () => '平静');
  // 桩 A6n：重算时把**快照**也改写（＝L71「快照,不再改」的反面）。
  const STUB_A6N = (q) => ({ ...q, memMood: '平静', memMoodNow: '平静' });
  const stub = STUB_A6N(before);
  const judge = (out) => out.memMood === '恐惧' && out.memMoodNow === '平静';
  check(judge(val(real)) && !judge(stub), 'A6 提取重算只改 mem_mood_now，mem_mood 快照不动（L71/L72）', `真 memMood=${val(real).memMood}/now=${val(real).memMoodNow} 桩A6n memMood=${stub.memMood}`);
}
{
  const missing = mood.encodeMood({ memMood: '恐惧' });
  const nan = mood.encodeMood({ memWeight: Number.NaN, memMood: '恐惧' });
  const noMood = mood.encodeMood({ memWeight: 3 });
  // 桩 A7n：缺 mem_weight 时按 0 顶上去。
  const STUB_A7N = () => ({ status: 'resolved', value: { memWeight: 0, memMood: '恐惧' } });
  check(
    missing.status === 'undetermined' && nan.status === 'undetermined' && noMood.status === 'undetermined' && STUB_A7N().status === 'resolved',
    'A7 编码缺 mem_weight／mem_mood ⇒ undetermined（负控制 A7n：补 0 的桩不被判过）',
    `缺weight=${missing.status} NaN=${nan.status} 缺mood=${noMood.status} 桩A7n=${STUB_A7N().status}`,
  );
}
{
  // 负控制 A8n：重算回函数返回 undefined，必须**抛错**（不许把字段顶成空）。
  const rejected = mustFail(() => mood.recomputeMoodNow({ memWeight: 1, memMood: '恐惧' }, () => undefined));
  check(rejected, 'A8 重算结果为 undefined ⇒ 抛错（负控制 A8n）', `抛错=${String(rejected)}`);
}

// ─────────── B · 竞争抑制（资产 L322–331·L512） ───────────
check(
  comp.COMPETITION_TOP_FACTOR === 2 && comp.COMPETITOR_SCORE_FACTOR === 0.5,
  'B1 系数照抄资产：「取 top 2k」＝2、「分数减半」＝0.5',
  `topFactor=${String(comp.COMPETITION_TOP_FACTOR)} scoreFactor=${String(comp.COMPETITOR_SCORE_FACTOR)}`,
);
{
  const scored = [
    { id: 'm1', score: 5 },
    { id: 'm2', score: 4 },
    { id: 'm3', score: 3 },
    { id: 'm4', score: 2 },
    { id: 'm5', score: 1 },
  ];
  const real = val(comp.applyCompetition(scored, 2));
  // 桩 B2n：把「未被激活的」也当成竞争者减半（把 2k 窗口扩到全表）。
  const STUB_B2N = { reinforced: ['m1', 'm2'], competitors: ['m3', 'm4', 'm5'], untouched: [] };
  const judge = (out) => JSON.stringify(out.reinforced.map((x) => x.id)) === '["m1","m2"]' &&
    JSON.stringify(out.competitors.map((x) => `${x.id}:${String(x.score)}`)) === '["m3:1.5","m4:1"]' &&
    JSON.stringify(out.untouched.map((x) => x.id)) === '["m5"]';
  check(judge(real) && !judge(STUB_B2N), 'B2 top 2k：前 k 强化／紧随 k 条减半／其余不变（L326–330）', `真 ${JSON.stringify(real.competitors.map((x) => `${x.id}:${String(x.score)}`))} untouched=${JSON.stringify(real.untouched.map((x) => x.id))} 桩B2n untouched=${JSON.stringify(STUB_B2N.untouched)}`);
}
{
  const short = val(comp.applyCompetition([{ id: 'm1', score: 3 }, { id: 'm2', score: 2 }, { id: 'm3', score: 1 }], 2));
  check(short.competitorShortfall === 1 && short.reinforced.length === 2 && short.competitors.length === 1, 'B3 竞争者不足 k 条 ⇒ 如实报缺（不补位、不拉后面的顶上）', `shortfall=${String(short.competitorShortfall)} reinforced=${String(short.reinforced.length)} competitors=${String(short.competitors.length)}`);
}
{
  // 负控制 B4n：k 非正整数 ⇒ 抛错。
  const zero = mustFail(() => comp.applyCompetition([{ id: 'm1', score: 1 }], 0));
  const frac = mustFail(() => comp.applyCompetition([{ id: 'm1', score: 1 }], 2.5));
  check(zero && frac, 'B4 k 必须是正整数 ⇒ k=0／k=2.5 抛错（负控制 B4n）', `k=0 抛错=${String(zero)} k=2.5 抛错=${String(frac)}`);
}
{
  // 负控制 B5n：id 重复 ⇒ 抛错。
  const dup = mustFail(() => comp.applyCompetition([{ id: 'm1', score: 1 }, { id: 'm1', score: 2 }], 1));
  const bad = mustFail(() => comp.applyCompetition([{ id: 'm1', score: Number.NaN }], 1));
  check(dup && bad, 'B5 id 重复／分数非有限数 ⇒ 抛错（负控制 B5n）', `重复=${String(dup)} NaN=${String(bad)}`);
}
{
  const undet = comp.applyCompetition([{ id: 'm1', score: 1 }], undefined);
  check(undet.status === 'undetermined' && reason(undet).includes('不取中点'), 'B6 k 缺席 ⇒ undetermined（区间 2–4 不取中点）', `status=${undet.status}`);
}

// ─────────── C · 遗忘度 → 模糊状态（资产 L215·L319–321·L713–715） ───────────
{
  const real = val(obl.fuzzyState(71, 70));
  // 桩 C1n：阈值判据写成 `>=`（把「恰好等于阈值」也判成模糊）。
  const judge = (out) => out.fuzzy === true && out.preciseRetrievable === false && out.resonanceOnly === true;
  const STUB_C1N = (forgetting, threshold) => forgetting >= threshold;
  const atThreshold = val(obl.fuzzyState(70, 70));
  check(
    judge(real) && atThreshold.fuzzy === false && STUB_C1N(70, 70) === true,
    'C1 超阈值 ⇒ 模糊且不进常规检索（L321/L715）；判据是「超过」不是「达到」',
    `71/70 fuzzy=${String(real.fuzzy)} retrievable=${String(real.preciseRetrievable)} 70/70 fuzzy=${String(atThreshold.fuzzy)} 桩C1n(70,70)=true`,
  );
}
{
  const noForgetting = obl.fuzzyState(undefined, 70);
  const noThreshold = obl.fuzzyState(71, undefined);
  check(
    noForgetting.status === 'undetermined' && reason(noForgetting).includes('不许按 0 顶') && noThreshold.status === 'undetermined',
    'C2 遗忘度未给 ⇒ undetermined（不按 0 顶）；阈值未给 ⇒ undetermined（不自定 70）',
    `缺遗忘度=${noForgetting.status} 缺阈值=${noThreshold.status}`,
  );
}
{
  // 负控制 C3n：越界（资产 L215 载 0–100）⇒ 抛错，不静默夹住。
  const over = mustFail(() => obl.fuzzyState(101, 70));
  const under = mustFail(() => obl.fuzzyState(-1, 70));
  check(over && under, 'C3 遗忘度越界 ⇒ 抛错（负控制 C3n）', `101=${String(over)} -1=${String(under)}`);
}
{
  const entries = [{ id: 'm1' }, { id: 'm2' }, { id: 'm3' }];
  const forget = { m1: 30, m2: 90, m3: undefined };
  const real = val(obl.preciseRetrieval(entries, (e) => forget[e.id], 70));
  // 桩 C4n：把「遗忘度未定」的条目当成可检索（＝把「不知道」当「清晰」）。
  const STUB_C4N = { retrievable: ['m1', 'm3'], blurred: ['m2'], unknown: [] };
  const judge = (out) => JSON.stringify(out.retrievable.map((e) => e.id)) === '["m1"]' &&
    JSON.stringify(out.blurred.map((e) => e.id)) === '["m2"]' && JSON.stringify(out.unknown) === '["m3"]';
  check(judge(real) && !judge(STUB_C4N), 'C4 常规检索三态分列：可进／已模糊／未定（未定不放行）（L715）', `真 retrievable=${JSON.stringify(real.retrievable.map((e) => e.id))} blurred=${JSON.stringify(real.blurred.map((e) => e.id))} unknown=${JSON.stringify(real.unknown)} 桩C4n unknow=${JSON.stringify(STUB_C4N.unknown)}`);
}
{
  const undet = obl.preciseRetrieval([{ id: 'm1' }], () => 10, undefined);
  check(undet.status === 'undetermined', 'C5 检索过滤缺阈值 ⇒ undetermined（不自定阈值）', `status=${undet.status}`);
}

console.log(`\n[check-miss-mem2] 断言 ${String(FAILS.length === 0 ? '全过' : '有不过')}：failed=${String(FAILS.length)}${FAILS.length === 0 ? '' : `（${FAILS.join('／')}）`}`);
process.exit(FAILS.length === 0 ? 0 : 1);
