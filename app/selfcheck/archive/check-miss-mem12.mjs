#!/usr/bin/env node
/**
 * app/selfcheck/check-miss-mem12.mjs —— 记忆侧「未见」第十二组三条结构实现机检（`miss-mem12`；单进程 · 零 spawn · 只读）
 * A「L117–126︱系统定位：记忆不决定她说什么；库三性＝可检索／可遗忘／可巩固」／
 * B「L358–360︱巩固不是『保存』，是转化（短期→长期）」／
 * C「L741–748︱2026-10-16 时间口径裁定块：六行不得作依据」。只读三个新源件的**源码文本**，**不** import 任何模块。
 * 判据口径：另取同形状桩（源码文本变体），用**同一条判据**对桩求值 ⇒ 桩必须**不被判过**。断言 7 条 · 负控制 3 条。退出码：0 全过 · 1 有不过 · 2 前置不满足。
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const ROOT = join(dirname(dirname(fileURLToPath(import.meta.url))), '..', '..');
const MEM = join(ROOT, 'app', 'src', 'core', 'memory');
let A; let B; let C; let asset;
try {
  A = readFileSync(join(MEM, 'system-position.ts'), 'utf8');
  B = readFileSync(join(MEM, 'consolidation-transform.ts'), 'utf8');
  C = readFileSync(join(MEM, 'time-ruling-block.ts'), 'utf8');
  asset = readFileSync(join(ROOT, '记忆系统.md'), 'utf8').split(/\r?\n/u);
} catch (error) { console.error(`[check-miss-mem12] 前置不满足:读不到源件/资产(${String(error?.message ?? error)})`); process.exit(2); }
const FAILS = []; let RUNS = 0;
const check = (ok, name, detail) => { RUNS += 1; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  —  ${detail}`); if (!ok) FAILS.push(name); };
const norm = (t) => String(t).replace(/[|*`>。「」]/gu, '').replace(/\s+/gu, '');
const near = (hay, needle) => norm(hay).includes(norm(needle));
const DEF = [[121, '她此刻是什么情绪'], [122, '她对这段关系的长期状态'], [123, '她记得什么,以及这些记忆如何影响她的现在'], [125, '记忆系统不直接决定她说什么'], [126, '可检索、可遗忘、可巩固']];
const CON = [[358, '巩固不是"保存",是转化'], [360, '从短期到长期的转化过程']];
const RUL = [[139, '| **时基** | **写入:轮**(每轮结束后);**检索:轮**;**遗忘 / 巩固 / 成长值重算:tick**(按真实时间戳,不依赖轮次)'], [582, '成长值 ⚙ 派生                           重算:tick'], [618, '> **初始化一次性给;核心记忆逐年给。**'], [646, '> 重算可以挂在 tick 上**(和遗忘度用同一个真实时间时钟,§十 第 7 条)。'], [648, '> **这两句不冲突:轮决定"变不变",tick 决定"什么时候把它算出来"。**'], [639, '> **所以成长值的时标 = 核心记忆表的时标 = 年。**']];
const has = (src, names) => names.every((name) => src.includes(name));
const defOk = (src) => has(src, ['SYSTEM_ROLES', 'MEMORY_NOT_SPEECH_DECIDER', 'MEMORY_LIBRARY_QUALITIES', 'MEMORY_LIBRARY_PROPERTIES', 'requireNotSpeechDecider', 'requireLibraryQuality', 'throw new Error'])
  && DEF.every(([, text]) => near(src, text)) && /if \(spec\.decidesSpeech\)/u.test(src) && /if \(!spec\.landed\)/u.test(src);
const conOk = (src) => has(src, ['CONSOLIDATION_IS_TRANSFORM', 'CONSOLIDATION_DIRECTION', 'CONSOLIDATION_MODE', 'requireConsolidationTransform', 'throw new Error'])
  && CON.every(([, text]) => near(src, text)) && /spec\.mode !== CONSOLIDATION_MODE/u.test(src) && /spec\.from === spec\.to/u.test(src);
const SRCC = ['写入:轮', '重算:tick', '核心记忆逐年给', '重算可以挂在 tick 上', '轮决定"变不变",tick 决定"什么时候把它算出来"', '成长值的时标 = 核心记忆表的时标 = 年'];
const rulOk = (src) => has(src, ['TIME_RULING', 'RULED_OUT_LINES', 'RULED_OUT_NOT_BASIS', 'requireBasisNotRuledOut', 'throw new Error'])
  && SRCC.every((text) => near(src, text)) && near(src, '不得作依据') && RUL.every(([line, text]) => near(asset[line - 1], text)) && (src.match(/citation: \d+/gu) ?? []).length === 6
  && (src.match(/citation: (\d+)/gu) ?? []).map((m) => Number(m.replace(/\D/gu, ''))).join(',') === '743,744,745,746,747,748'
  && RUL.every(([line], i) => near(asset[742 + i], `L${String(line)}`) && near(asset[742 + i], '不得作依据'));
// A · 系统定位（L117–126）
check(defOk(A), 'A1 三系统定位／「记忆系统不直接决定她说什么」／库三性＝L121·L122·L123·L125·L126 原样；有表达与三性两道判据', `条=${DEF.map(([n]) => String(n)).join('／')}`);
check(!defOk(A.replaceAll('可检索、可遗忘、可巩固', '可存储')), 'A2/负控制 桩 A1n（库三性改成「可存储」一性）在同一条判据下不过', '桩丢三性字面 ⇒ 拒收');
// B · 巩固＝转化（L358–360）
check(conOk(B), 'B1 巩固不是「保存」是转化（L358）／短期→长期（L360）原样；方式与同形两道判据', `条=${CON.map(([n]) => String(n)).join('／')}`);
check(!conOk(B.replace('spec.mode !== CONSOLIDATION_MODE', 'false')), 'B2/负控制 桩 B1n（删掉「方式≠转化」拒收分支）在同一条判据下不过', '桩丢拒收分支 ⇒ 拒收');
// C · 时间口径裁定块（L741–748）
check(rulOk(C), 'C1 裁定句／六行不得作依据／引用行号 743–748 逐条对齐原样；行数恰 6', `行=${String((C.match(/citation: \d+/gu) ?? []).length)}`);
check(!rulOk(C.replaceAll('不得作依据', '允许作依据')), 'C2/负控制 桩 C1n（把「不得作依据」反写成「允许作依据」）在同一条判据下不过', '桩禁令反转 ⇒ 拒收');
// 引用对齐（跨三条）
const CITE = [...DEF, ...CON, ...RUL];
const miss = CITE.filter(([n, text]) => !near(asset[n - 1], text));
check(miss.length === 0, 'C3 引用对齐：L121·L122·L123·L125·L126·L358·L360·L139·L582·L618·L646·L648·L639 在资产里逐字命中', `未命中=${miss.map(([n]) => String(n)).join(',') || '无'}`);
console.log(`[check-miss-mem12] 断言 ${String(RUNS)} 条 · 负控制 3 条 · FAIL ${String(FAILS.length)} · ${FAILS.length === 0 ? '全过' : FAILS.join(',')}`);
process.exitCode = FAILS.length === 0 ? 0 : 1;
