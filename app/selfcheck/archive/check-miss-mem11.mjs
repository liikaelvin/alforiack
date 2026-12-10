#!/usr/bin/env node
/**
 * app/selfcheck/check-miss-mem11.mjs —— 记忆侧「未见」第十一组三条结构实现机检（`miss-mem11`；单进程 · 零 spawn · 只读）
 * A「L651–683︱实际底色＝基础值经成长值变换（滤镜，不是加法）＋派生量不可写」／
 * B「L665–677︱两个消费者：表达读实际底色不读原始基础值；评价＝成长滤镜」／
 * C「L684–693︱与评价偏见的作用域划分：同一份证据不许算两次」。只读三个新源件的**源码文本**，**不** import 任何模块。
 * 判据口径：另取同形状桩（源码文本变体），用**同一条判据**对桩求值 ⇒ 桩必须**不被判过**。断言 7 条 · 负控制 3 条。退出码：0 全过 · 1 有不过 · 2 前置不满足。
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const ROOT = join(dirname(dirname(fileURLToPath(import.meta.url))), '..', '..');
const MEM = join(ROOT, 'app', 'src', 'core', 'memory');
let A; let B; let C; let asset;
try {
  A = readFileSync(join(MEM, 'actual-base-color.ts'), 'utf8');
  B = readFileSync(join(MEM, 'actual-base-consumers.ts'), 'utf8');
  C = readFileSync(join(MEM, 'bias-scope-division.ts'), 'utf8');
  asset = readFileSync(join(ROOT, '记忆系统.md'), 'utf8').split(/\r?\n/u);
} catch (error) { console.error(`[check-miss-mem11] 前置不满足:读不到源件/资产(${String(error?.message ?? error)})`); process.exit(2); }
const FAILS = []; let RUNS = 0;
const check = (ok, name, detail) => { RUNS += 1; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  —  ${detail}`); if (!ok) FAILS.push(name); };
const norm = (t) => String(t).replace(/[|*`>。「」]/gu, '').replace(/\s+/gu, '');
const near = (hay, needle) => norm(hay).includes(norm(needle));
const DEF = [[654, '而全库没有一处定义它、也没有一处说谁读它'], [660, '实际底色 = 基础值 经 成长值 变换'], [663, '它是"她此刻实际上的底色"——不是出厂设定,而是经过成长之后的样子'], [681, '成长值 → 成长滤镜 → 实际底色,后两段都是算出来的'], [682, '所以它同样不可写、不单独存储']];
const CON = [[669, '五个标量的驱动式读实际底色,不读原始基础值'], [670, '成长滤镜——长期层的那一半偏见'], [672, '这条定义顺带让两个派生量各就各位']];
const SCO = [[686, '否则是同一份证据算两次'], [690, '感情状态(当前值)'], [691, '核心记忆(成长值)'], [693, '前者的输入是"这几个月我们怎么样",后者的输入是"我经历过什么定义了我"']];
const has = (src, names) => names.every((name) => src.includes(name));
const defOk = (src) => has(src, ['ACTUAL_BASE_FORMULA', 'ACTUAL_BASE_NOT_BASELINE', 'ACTUAL_BASE_DERIVED', 'ACTUAL_BASE_NOT_WRITABLE', 'requireActualBaseTransform', 'requireActualBaseNotWritable', 'throw new Error', '滤镜'])
  && DEF.every(([, text]) => near(src, text)) && !/base\s*\+\s*growth|growth\s*\+\s*base/u.test(src);
const conOk = (src) => has(src, ['ACTUAL_BASE_CONSUMERS', 'NO_RAW_BASELINE', 'TWO_DERIVED_QUANTITIES', 'requireConsumerReadsActualBase', 'throw new Error', '不读原始基础值'])
  && CON.every(([, text]) => near(src, text)) && !/\?\?\s*'/u.test(src);
const scoOk = (src) => has(src, ['SCOPE_SAME_EVIDENCE_TWICE', 'SCOPE_CRITERION', 'SCOPE_ROWS', 'requireScopeDivision', 'throw new Error', '同一份证据算两次'])
  && SCO.every(([, text]) => near(src, text)) && (src.match(/line: \d+/gu) ?? []).length === 2;
// A · 实际底色＝滤镜不是加法（L651–683）
check(defOk(A), 'A1 定义句／非出厂设定／派生链／不可写＝L654·L660·L663·L681·L682 原样；有变换与派生量两道判据；无 base+growth 数值加法', `条=${DEF.map(([n]) => String(n)).join('／')}`);
check(!defOk(`${A}\nexport const transform = (base: number, growth: number) => base + growth;\n`), 'A2/负控制 桩 A1n（实际底色写成 base + growth）在同一条判据下不过', '桩含加法 ⇒ 拒收');
// B · 两个消费者（L665–677）
check(conOk(B), 'B1 表达「不读原始基础值」／评价「成长滤镜」／两个派生量＝L669·L670·L672 原样；有消费者判据；无「??」静默补默认', `条=${CON.map(([n]) => String(n)).join('／')}`);
check(!conOk(B.replaceAll('不读原始基础值', '照旧读原始基础值')), 'B2/负控制 桩 B1n（把「不读原始基础值」改成「照旧读」）在同一条判据下不过', '桩丢了拒收字面 ⇒ 拒收');
// C · 与评价偏见的作用域划分（L684–693）
check(scoOk(C), 'C1 同一份证据不许算两次（L686）／两行参照系与时标（L690·L691）／判据句（L693）原样；行数恰 2', `行=${String((C.match(/line: \d+/gu) ?? []).length)}`);
check(!scoOk(C.replaceAll('否则是同一份证据算两次', '允许同一份证据算两次')), 'C2/负控制 桩 C1n（把禁令反写成「允许算两次」）在同一条判据下不过', '桩禁令反转 ⇒ 拒收');
// 引用对齐（跨三条）
const CITE = [...DEF, ...CON, ...SCO];
const miss = CITE.filter(([n, text]) => !near(asset[n - 1], text));
check(miss.length === 0, 'C3 引用对齐：L654·L660·L663·L669·L670·L672·L681·L682·L686·L690·L691·L693 在资产里逐字命中', `未命中=${miss.map(([n]) => String(n)).join(',') || '无'}`);
console.log(`[check-miss-mem11] 断言 ${String(RUNS)} 条 · 负控制 3 条 · FAIL ${String(FAILS.length)} · ${FAILS.length === 0 ? '全过' : FAILS.join(',')}`);
process.exitCode = FAILS.length === 0 ? 0 : 1;
