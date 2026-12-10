#!/usr/bin/env node
/**
 * app/selfcheck/check-miss-mem18.mjs —— 记忆侧「未见」第十八组两条结构实现机检（`miss-mem18`；单进程 · 零 spawn · 只读）
 * A「L277–L279︱§4.3 噪声参数 s 的两端语义：小→精确／大→模糊更像人，s 只决定随机性」／
 * B「L143–L148︱§一·五 内部通路：核心记忆表是本模块自己的表，不是跨模块输入边、总览矩阵不加格子、读核心记忆必须登记」。
 * 只读两个新源件的**源码文本**，**不** import 任何模块。判据口径：另取同形状桩（源码文本变体），用**同一条判据**对桩求值 ⇒ 桩必须**不被判过**。
 * 断言 5 条 · 负控制 2 条。退出码：0 全过 · 1 有不过 · 2 前置不满足。
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const ROOT = join(dirname(dirname(fileURLToPath(import.meta.url))), '..', '..');
const MEM = join(ROOT, 'app', 'src', 'core', 'memory');
let A; let B; let asset;
try {
  A = readFileSync(join(MEM, 'retrieval-noise-ends.ts'), 'utf8');
  B = readFileSync(join(MEM, 'internal-path-not-cross-edge.ts'), 'utf8');
  asset = readFileSync(join(ROOT, '记忆系统.md'), 'utf8').split(/\r?\n/u);
} catch (error) { console.error(`[check-miss-mem18] 前置不满足:读不到源件/资产(${String(error?.message ?? error)})`); process.exit(2); }
const FAILS = []; let RUNS = 0;
const check = (ok, name, detail) => { RUNS += 1; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  —  ${detail}`); if (!ok) FAILS.push(name); };
const norm = (t) => String(t).replace(/[|*`>。「」:：,，、;；!！?？()（）\[\]《》"'"'—-]/gu, '').replace(/\s+/gu, '');
const near = (hay, needle) => norm(hay).includes(norm(needle));
// 引用对齐用：`[资产行号, 该行原样片段]`
const NSE = [[277, '**噪声参数 `s` 是有意义的设计位点**:它决定检索的**随机性**。'],
  [278, '`s` 小 → 精确,总是检索到最强的那条;'], [279, '`s` 大 → 模糊,弱一些的记忆也有机会浮现——**更像人**。']];
const IPN = [[143, '> ### 内部通路:核心记忆表是本模块**自己的**一张表'],
  [145, '§九·五 那条新机制**两端都在本模块内**:'],
  [147, '它**不是一条跨模块的输入边**,所以 §5.0 的总览矩阵里不需要新格子——'],
  [148, '但**"读核心记忆"这一步必须登记**(见 §8.3)。']];
const has = (src, names) => names.every((name) => src.includes(name));
const nseOk = (src) => has(src, ['NOISE_IS_DESIGN_POINT', 'NOISE_SMALL_END', 'NOISE_LARGE_END', 'requireNoiseEndSemantics', 'throw new Error'])
  && NSE.every(([, text]) => near(src, text))
  && /claim\.end !== '小' && claim\.end !== '大'/u.test(src) && /claim\.effect !== want/u.test(src)
  && /claim\.confusedWithThreshold/u.test(src) && /claim\.magnitudeStated/u.test(src);
const ipnOk = (src) => has(src, ['MEMORY_TABLE_IS_OWN', 'GROWTH_BOTH_ENDS_INSIDE', 'NOT_CROSS_MODULE_INPUT_EDGE', 'READ_CORE_MEMORY_MUST_BE_REGISTERED', 'requireInternalPath', 'throw new Error'])
  && IPN.every(([, text]) => near(src, text))
  && /claim\.tableScope !== '本模块内部'/u.test(src) && /claim\.addsCrossModuleEdge/u.test(src)
  && /claim\.addsMatrixCell/u.test(src) && /!claim\.readCoreMemoryRegistered/u.test(src);
// A · L277–L279 s 两端
check(nseOk(A), 'A1 「s 是设计位点／决定随机性」「小→精确」「大→模糊更像人」＝L277–L279 原样；有「第三端」「串端」「与 τ 混同」「量值已载」四道判据', '行数=' + String(A.split('\n').length));
check(!nseOk(A.replaceAll('小 → 精确', '小 → 模糊')), 'A2/负控制 桩 A1n（把「s 小 → 精确」改成「s 小 → 模糊」＝两端互换）在同一条判据下不过', '桩把两端对调 ⇒ 拒收');
// B · L143–L148 内部通路
check(ipnOk(B), 'B1 「自己的一张表」「两端都在本模块内」「不是跨模块的输入边·总览矩阵不需要新格子」「读核心记忆这一步必须登记」＝L143–L148 原样；有「跨模块表」「新边」「加格子」「不登记读核心记忆」四道判据', '行数=' + String(B.split('\n').length));
check(!ipnOk(B.replaceAll('不是一条跨模块的输入边', '是一条跨模块的输入边')), 'B2/负控制 桩 B1n（把「不是一条跨模块的输入边」反写成「是一条跨模块的输入边」）在同一条判据下不过', '桩反转归属 ⇒ 拒收');
// 引用对齐（跨两条）
const CITE = [...NSE, ...IPN];
const miss = CITE.filter(([n, text]) => !near(asset[n - 1], text));
check(miss.length === 0, 'C1 引用对齐：L143·L145·L147–L148·L277–L279 在资产里逐字命中', `未命中=${miss.map(([n]) => String(n)).join(',') || '无'}`);
console.log(`[check-miss-mem18] 断言 ${String(RUNS)} 条 · 负控制 2 条 · FAIL ${String(FAILS.length)} · ${FAILS.length === 0 ? '全过' : FAILS.join(',')}`);
process.exitCode = FAILS.length === 0 ? 0 : 1;
