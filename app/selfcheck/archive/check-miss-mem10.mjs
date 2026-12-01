#!/usr/bin/env node
/**
 * app/selfcheck/check-miss-mem10.mjs —— 记忆侧「未见」第十组三条结构实现机检（`miss-mem10`；单进程 · 零 spawn · 只读）
 * A「L372–380︱核心记忆＝定义她是谁的时刻（不是最重要的记忆）」／B「L620–629︱成长值不衰减、回退＝脆性」／
 * C「L549–560︱「越成形越难被改」是模型的判断，不许写成公式」。只读三个新源件的**源码文本**，**不** import 任何模块。
 * 判据口径：另写同形状桩，用**同一条判据**对桩求值 ⇒ 桩必须**不被判过**。断言 7 条 · 负控制 3 条。退出码：0 全过 · 1 有不过 · 2 前置不满足。
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const ROOT = join(dirname(dirname(fileURLToPath(import.meta.url))), '..', '..');
const MEM = join(ROOT, 'app', 'src', 'core', 'memory');
let A; let B; let C; let asset;
try {
  A = readFileSync(join(MEM, 'core-memory-criterion.ts'), 'utf8');
  B = readFileSync(join(MEM, 'growth-reversal.ts'), 'utf8');
  C = readFileSync(join(MEM, 'growth-no-formula.ts'), 'utf8');
  asset = readFileSync(join(ROOT, '记忆系统.md'), 'utf8').split(/\r?\n/u);
} catch (error) { console.error(`[check-miss-mem10] 前置不满足:读不到源件/资产(${String(error?.message ?? error)})`); process.exit(2); }
const FAILS = []; let RUNS = 0;
const check = (ok, name, detail) => { RUNS += 1; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  —  ${detail}`); if (!ok) FAILS.push(name); };
const norm = (t) => String(t).replace(/[|*`>。「」]/gu, '').replace(/\s+/gu, '');
const near = (hay, needle) => norm(hay).includes(norm(needle));
const DEF = [[376, '几乎不可遗忘,定义"她是谁"的时刻'], [378, '核心记忆 = 定义她是谁的时刻'], [380, '核心记忆不是"最重要的记忆",是"她之所以是她的那些记忆"']];
const DECAY = [[620, '它不衰减,也不需要衰减'], [622, '因为"遗忘"由核心记忆表的替换来实现'], [625, '一条核心记忆被替换  →  它的偏移同时消失'], [628, '所以成长值不需要自己的遗忘机制。它的"回退"就是记忆的回退'], [629, '而那正是我们说的「脆性」']];
const FORM = [[549, '而"越成形越难被改"不需要新机制'], [551, '相悖的事冲击变大、回退程度也变大——这两件都是模型的判断,不是代码的公式'], [555, '模型读核心记忆——它知道那些事定义了她'], [556, '模型决定核心记忆的替换'], [558, '不要给这件事写一个"阈值随成长上升"的公式'], [559, '那是把一个语义判断硬写成数值——而"给参数正当,给结论越界"']];
const noRanking = (src) => !/\bsort\s*\(|按重要性排序/u.test(src);
const noDecay = (src) => !/(?:decayRate|halfLifeEpochSeconds)\s*:\s*-?\d/u.test(src);
const noFormula = (src) => !/(?:return|=)\s*[^;\n]*\d+\s*[+*]\s*[^;\n]*\d+/u.test(src);
const critOk = (src) => src.includes('CORE_MEMORY_DEFINITION') && src.includes('CORE_MEMORY_NOT_MOST_IMPORTANT')
  && src.includes('requireCoreMemoryCriterion') && src.includes('throw new Error') && DEF.every(([, t]) => near(src, t)) && noRanking(src);
const decayOk = (src) => src.includes('GROWTH_NO_DECAY_RULE') && src.includes('GROWTH_REVERSAL_NOTE')
  && src.includes('requireNoGrowthDecay') && src.includes('requireReversalFromReplacement') && src.includes('throw new Error')
  && DECAY.every(([, t]) => near(src, t)) && noDecay(src);
const formulaOk = (src) => src.includes('GROWTH_NO_THRESHOLD_FORMULA') && src.includes('SEMANTIC_JUDGEMENT_AS_NUMBER')
  && src.includes('requireNoGrowthThresholdFormula') && src.includes('requireModelJudgement') && src.includes('throw new Error')
  && FORM.every(([, t]) => near(src, t)) && noFormula(src);
// A · 核心记忆的判据（L372–380）
check(critOk(A), 'A1 定义句／拒收句＝L376·L378·L380 原样；有入选判据与 throw；无「按重要性排序」', `条=${DEF.map(([n]) => String(n)).join('／')}`);
check(!critOk(`${A}\nexport const pick = (t) => t.sort((x, y) => y.importance - x.importance);\n`), 'A2/负控制 桩 A1n（按重要性排序选核心记忆）在同一条判据下不过', '桩含排序 ⇒ 拒收');
// B · 成长值不衰减、回退＝脆性（L620–629）
check(decayOk(B), 'B1 「不衰减」(L620)／「遗忘由核心记忆表替换实现」(L622–L625)／「脆性」(L628–L629) 原样在场；无衰减参数默认值', `s 默认值=${String(!noDecay(B))}`);
check(!decayOk(`${B}\nexport const growthDecay = { decayRate: 0.1 };\n`), 'B2/负控制 桩 B1n（给成长值配衰减率）在同一条判据下不过', '桩有衰减率 ⇒ 拒收');
// C · 越成形越难被改不许写成公式（L549–560）
check(formulaOk(C), 'C1 两句判断归模型(L551·L555·L556)／禁令 L558／L559 原样；无「阈值随成长上升」的数值公式', `公式=${String(!noFormula(C))}`);
check(!formulaOk(`${C}\nexport const thresholdOf = (growth) => 0.5 + 0.1 * growth;\n`), 'C2/负控制 桩 C1n（阈值随成长上升写成数值公式）在同一条判据下不过', '桩含数值公式 ⇒ 拒收');
// 引用对齐（跨三条）
const CITE = [...DEF, ...DECAY, ...FORM];
const miss = CITE.filter(([n, text]) => !near(asset[n - 1], text));
check(miss.length === 0, 'C3 引用对齐：L376·L378·L380／L620·L622·L625·L628·L629／L549·L551·L555·L556·L558·L559 在资产里逐字命中', `未命中=${miss.map(([n]) => String(n)).join(',') || '无'}`);
console.log(`[check-miss-mem10] 断言 ${String(RUNS)} 条 · 负控制 3 条 · FAIL ${String(FAILS.length)} · ${FAILS.length === 0 ? '全过' : FAILS.join(',')}`);
process.exitCode = FAILS.length === 0 ? 0 : 1;
