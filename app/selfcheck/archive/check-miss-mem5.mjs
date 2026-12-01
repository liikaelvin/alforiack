#!/usr/bin/env node
/**
 * app/selfcheck/check-miss-mem5.mjs —— 记忆侧「未见」第五组三条结构实现机检（`miss-mem5`；单进程 · 零 spawn · 只读）
 * A「L362–368︱§6.2 三个触发条件」／B「L143–148·L470–478·L731–740︱核心记忆表(≤ 5 条)＋§8.3 两次内部读」／
 * C「L564–607︱成长值＝各条偏移之和（不取平均）／整体封顶／不单独存储」。
 * 判据口径：**另写同形状桩**，用**同一条判据**对桩求值 ⇒ 桩必须**不被判过**（桩也过＝判据无分辨力 ⇒ FAIL）。
 * 负控制 ≥2（本件 **8 条**：A1n／A3n／B2n／B3n／B4n／C1n／C2n／C3n）；`norm()` 只去 `|`／`*`／`` ` ``／`>`／空白。
 * 退出码：0 全过 · 1 有断言不过 · 2 前置不满足（读不到 dist 模块）。
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
const FAILS = []; let RUNS = 0;
const check = (ok, name, detail) => { RUNS += 1; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  —  ${detail}`); if (!ok) FAILS.push(name); };
const mustFail = (call) => { try { call(); return false; } catch { return true; } };
const ASSET = fileURLToPath(new URL('../../../记忆系统.md', import.meta.url));
const norm = (text) => text.replace(/[|*`>]/g, '').replace(/\s+/g, '');
const assetLine = (n) => readFileSync(ASSET, 'utf8').split(/\r?\n/)[n - 1];
const DIST = new URL('../../dist/', import.meta.url);
let trig; let table; let growth;
try { trig = await import(new URL('core/memory/consolidation-triggers.js', DIST).href); table = await import(new URL('core/memory/core-memory-table.js', DIST).href); growth = await import(new URL('core/memory/growth-value.js', DIST).href); }
catch (error) { console.error(`[check-miss-mem5] 前置不满足:读不到 dist 模块(${String(error?.message ?? error)})—— 先 tsc -p app/tsconfig.build.json`); process.exit(2); }
// ─── A · 巩固的三个触发条件（资产 L362–368） ───
const j = trig.judgeConsolidationTriggers; const MIN = trig.CONSOLIDATION_INTENSITY_MIN; const ROUNDS = trig.CONSOLIDATION_CONSECUTIVE_ROUNDS_MIN;
const hit = j({ emotionalIntensity: MIN }); const lows = { emotionalIntensity: MIN - 1 }; const low = j(lows); const rounds = j({ consecutiveRetrievalRounds: ROUNDS }); const mark = j({ explicitMark: trig.CONSOLIDATION_EXPLICIT_MARK }); const none = j({});
const TW = (s) => { const w = []; if (s.emotionalIntensity !== undefined && s.emotionalIntensity >= MIN) w.push('情感强度'); if (s.consecutiveRetrievalRounds !== undefined && s.consecutiveRetrievalRounds >= ROUNDS) w.push('检索频率'); if (s.explicitMark !== undefined) w.push('显式标记'); return w; };
const judge = (out, s) => out.matchedConditions.join() === TW(s).join() && out.triggered === TW(s).length > 0;
const STUB_A1N = (s) => ({ triggered: s.emotionalIntensity !== undefined, matchedConditions: s.emotionalIntensity === undefined ? [] : ['情感强度'], unjudgedConditions: [] });
check(judge(hit, { emotionalIntensity: MIN }) && judge(low, lows) && !judge(STUB_A1N(lows), lows) && hit.triggered && !low.triggered && low.matchedConditions.length === 0, 'A1/负控制 强度门槛有分辨力：≥8 ⇒ 触发；7 ⇒ **不触发且不列名**；桩 A1n（不看阈值）在同一条判据下**不过**', `真8 触发=${String(hit.triggered)} 真7 触发=${String(low.triggered)} 桩7 判过=${String(judge(STUB_A1N(lows), lows))}`);
check(rounds.triggered && rounds.matchedConditions.join() === '检索频率' && mark.triggered && mark.matchedConditions.join() === '显式标记' && !none.triggered && none.unjudgedConditions.length === 3 && hit.unjudgedConditions.join() === '检索频率,显式标记' && none.triggerNote.includes('三个触发条件'), 'A2 三条任一成立即触发（含原样标记 `//记住`）；**未给的条件进 `unjudgedConditions`**（不顶成「不成立」）；触发声明随产出', `轮数=${rounds.matchedConditions.join()} 标记=${mark.matchedConditions.join()} 未给三项=${String(none.unjudgedConditions.length)}`);
check(mustFail(() => j({ explicitMark: '记住' })) && mustFail(() => j({ explicitMark: '//记 住' })) && mustFail(() => j({ emotionalIntensity: Number.NaN })) && mustFail(() => j({ consecutiveRetrievalRounds: 2.5 })) && !mustFail(() => j({ explicitMark: '//记住' })), 'A3/负控制 拒收各自**真报错**：显式标记非原样字面／强度 NaN／轮数非整数；同形状合法调用不抛', `标记变体抛=${String(mustFail(() => j({ explicitMark: '记住' })))} NaN 抛=${String(mustFail(() => j({ emotionalIntensity: Number.NaN })))} 合法不抛=${String(!mustFail(() => j({ explicitMark: '//记住' })))}`);
check(norm(assetLine(366)).includes(norm('情感强度 ≥ 8 自动触发')) && norm(assetLine(367)).includes(norm('被连续 3 轮以上检索')) && norm(assetLine(368)).includes(norm('用户 明确要求记住(`//记住`)')) && String(MIN) === norm(assetLine(366)).match(/≥(\d+)/)?.[1] && String(ROUNDS) === norm(assetLine(367)).match(/连续(\d+)轮以上/)?.[1], 'A4 引用对齐＋点值照抄：L366／L367／L368 归一化后逐字命中，且点值与资产行**读数一致**', `L366=${norm(assetLine(366))}／L367=${norm(assetLine(367))}／L368=${norm(assetLine(368))}`);
// ─── B · 核心记忆表(≤ 5 条) ＋ §8.3 两次内部读（L143–148／L470–478／L731–740） ───
const rows5 = ['a', 'b', 'c', 'd', 'e'].map((id) => ({ id })); const rows6 = [...rows5, { id: 'f' }]; const REASONS = table.CORE_MEMORY_READ_REASONS;
const read1 = table.readCoreMemoryTable(rows5, REASONS[0]); const read2 = table.readCoreMemoryTable(rows5, REASONS[1]);
const STUB_B2N = (lib, why) => ({ readReason: why, ids: lib.map((r) => r.id), readCount: lib.length, limitMax: 5, registryNote: '读' }); const registered = (out) => REASONS.includes(out.readReason);
check(table.CORE_MEMORY_LIMIT_MAX === 5 && REASONS.length === 2 && read1.limitMax === 5 && read1.readCount === 5 && read1.ids.join() === 'a,b,c,d,e' && read2.readReason === REASONS[1] && read1.registryNote.includes('§8.3'), 'B1 上限＝5（照抄 L146／L477／L478／L731 四处同值）；登记过的两次读各自可读，读数留档', `max=${String(table.CORE_MEMORY_LIMIT_MAX)} 读因=${REASONS.join('／')} 条数=${String(read1.readCount)}`);
check(registered(read1) && registered(read2) && !registered(STUB_B2N(rows5, '随便读读')) && mustFail(() => table.readCoreMemoryTable(rows5, '随便读读')) && !mustFail(() => table.readCoreMemoryTable(rows5, REASONS[0])), 'B2/负控制 判据「读因必须是登记过的两次读之一」有分辨力：桩 B2n（未登记照读）**不过** ⇒ 未登记读因**真抛错**；登记读因不抛', `真=${String(registered(read1))} 桩=${String(registered(STUB_B2N(rows5, '随便读读')))} 未登记抛=${String(mustFail(() => table.readCoreMemoryTable(rows5, '随便读读')))}`);
check(mustFail(() => table.readCoreMemoryTable(rows6, REASONS[0])) && !mustFail(() => table.readCoreMemoryTable(rows5, REASONS[0])) && mustFail(() => table.readCoreMemoryTable([{ id: 'a' }, { id: 'a' }], REASONS[0])) && mustFail(() => table.readCoreMemoryTable([{ id: '' }], REASONS[0])), 'B3/负控制 超出上限（6 条 ＞ 5）／重复 id／空 id 各自**真报错**；5 条同形状调用不抛', `6条抛=${String(mustFail(() => table.readCoreMemoryTable(rows6, REASONS[0])))} 5条不抛=${String(!mustFail(() => table.readCoreMemoryTable(rows5, REASONS[0])))}`);
const RULE = '核心记忆的替换应当是模型决定,不是自动按分数淘汰'; const STUB_B4N = { by: '按分数淘汰', rationale: '排个序取前五' }; const isModelDecided = (d) => d.by === table.CORE_MEMORY_MODEL_DECIDER;
check(table.CORE_MEMORY_REPLACEMENT_RULE === RULE && table.requireModelDecidedReplacement({ by: '模型', rationale: '她决定这件不再定义她' }) === RULE && !isModelDecided(STUB_B4N) && isModelDecided({ by: '模型', rationale: 'x' }) && mustFail(() => table.requireModelDecidedReplacement(STUB_B4N)) && mustFail(() => table.requireModelDecidedReplacement({ by: '模型', rationale: '   ' })) && !mustFail(() => table.requireModelDecidedReplacement({ by: '模型', rationale: '她决定不留' })), 'B4/负控制 替换必须是模型决定（L739）：桩 B4n「按分数淘汰」在同一条判据下**不过** ⇒ **真报错**；空理由**真报错**；合法决定不抛', `桩判过=${String(isModelDecided(STUB_B4N))} 桩抛=${String(mustFail(() => table.requireModelDecidedReplacement(STUB_B4N)))} 空理由抛=${String(mustFail(() => table.requireModelDecidedReplacement({ by: '模型', rationale: ' ' })))}`);
check(norm(assetLine(146)).includes(norm('核心记忆表(≤ 5 条)→ 成长值(⚙派生)→ 实际底色')) && norm(assetLine(477)).includes(norm('冲击生成 / 替换核心记忆时')) && norm(assetLine(478)).includes(norm('成长值重算时')) && norm(assetLine(731)).includes(norm('核心记忆上限 ≤ 5 条')) && norm(assetLine(739)).includes(norm(RULE)) && REASONS.every((r) => norm(assetLine(477)).includes(norm(r)) || norm(assetLine(478)).includes(norm(r))) && norm(assetLine(146)).includes(`≤${String(table.CORE_MEMORY_LIMIT_MAX)}`), 'B5 引用对齐：L146／L477／L478／L731／L739 归一化后逐字命中；两个读因**逐字取自行内**；上限与 L146 读数一致', `L146=${norm(assetLine(146))}／L731=${norm(assetLine(731))}`);
// ─── C · 成长值＝各条偏移之和（L564–607） ───
const A = { id: 'a', offsetVector: [1, 2] }; const B = { id: 'b', offsetVector: [3, 4] }; const ok = growth.computeGrowthValue([A, B]);
const STUB_C1N = { value: [(1 + 3) / 2, (2 + 4) / 2], summedIds: ['a', 'b'] }; const sumJudge = (out) => out.value.length === 2 && out.value[0] === 4 && out.value[1] === 6;
check(sumJudge(ok) && !sumJudge(STUB_C1N) && growth.computeGrowthValue([{ id: 'a', offsetVector: [0, 0] }]).value.join() === '0,0' && ok.summedIds.join() === 'a,b' && ok.derived === true && ok.notStored === true && ok.ruleNote.includes('不取平均') && growth.GROWTH_VALUE_IS_DERIVED.includes('只能重算,不能单独写'), 'C1/负控制 求和（不取平均）：[1,2]＋[3,4]＝[4,6]；桩 C1n（取平均＝[2,3]）在同一条判据下**不过**；派生／不存储声明随产出', `真=${ok.value.join()} 桩=${STUB_C1N.value.join()} derived=${String(ok.derived)} notStored=${String(ok.notStored)}`);
check(mustFail(() => growth.computeGrowthValue([{ id: 'a' }])) && !mustFail(() => growth.computeGrowthValue([A])) && mustFail(() => growth.computeGrowthValue([A, { id: 'b', offsetVector: [1] }])) && mustFail(() => growth.computeGrowthValue([A, { id: 'b', offsetVector: [1, Number.NaN] }])) && mustFail(() => growth.computeGrowthValue([A, A])), 'C2/负控制 缺偏移向量（**不顶成 0**）／维数不一致／分量非有限数／id 重复 各自**真报错**；单条同形状调用不抛', `缺向量抛=${String(mustFail(() => growth.computeGrowthValue([{ id: 'a' }])))} 维数不一致抛=${String(mustFail(() => growth.computeGrowthValue([A, { id: 'b', offsetVector: [1] }])))} 单条不抛=${String(!mustFail(() => growth.computeGrowthValue([A])))}`);
const capped = growth.computeGrowthValue([A, B], (vector) => vector.map((n) => Math.min(n, 5)));
check(ok.capped === false && ok.capNote.includes('未载') && capped.capped === true && capped.value.join() === '4,5' && mustFail(() => growth.computeGrowthValue([A, B], () => [1])) && mustFail(() => growth.computeGrowthValue([A, B], () => [1, Number.NaN])), 'C3/负控制 封顶**形式未载** ⇒ 未传时**不施加**（`capped:false` ＋ note 写明「未载」，不代拟）；传了就施加；封顶返回形状不合**真报错**', `未传 capped=${String(ok.capped)}／note 含未载=${String(ok.capNote.includes('未载'))}／传了=${capped.value.join()}`);
check(norm(assetLine(574)).includes(norm(growth.GROWTH_VALUE_IS_DERIVED)) && norm(assetLine(606)).includes(norm(growth.GROWTH_VALUE_SUM_RULE)) && norm(assetLine(605)).includes(norm('每条核心记忆携带一个 29 维偏移向量')) && norm(assetLine(607)).includes(norm('整体封顶')) && norm(assetLine(571)).includes(norm('实际底色')) && !/29/.test(growth.GROWTH_VALUE_SUM_RULE), 'C4 引用对齐：L574／L605／L606／L607／L571 归一化后逐字命中（「29 维」只作**引文**，求和规则里**不含**维数常量）', `L574=${norm(assetLine(574))}／L606=${norm(assetLine(606))}`);
const NEGATIVE = ['A1/负控制', 'A3/负控制', 'B2/负控制', 'B3/负控制', 'B4/负控制', 'C1/负控制', 'C2/负控制', 'C3/负控制'];
const passed = NEGATIVE.filter((name) => !FAILS.some((failed) => failed.startsWith(name)));
const selfSha = createHash('sha256').update(readFileSync(fileURLToPath(import.meta.url))).digest('hex').slice(0, 12);
console.log(`\n[check-miss-mem5] 负控制 ${String(passed.length)}/${String(NEGATIVE.length)} 过 · 断言 ${String(RUNS)} 条 · FAIL ${String(FAILS.length)}` + (FAILS.length === 0 ? ' · 全过' : ` · 未过: ${FAILS.join(' / ')}`) + ` · 自指纹 ${selfSha}`);
process.exit(FAILS.length === 0 ? 0 : 1);
