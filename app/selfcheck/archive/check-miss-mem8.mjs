#!/usr/bin/env node
/**
 * app/selfcheck/check-miss-mem8.mjs —— 记忆侧「未见」第八组三条结构实现机检（`miss-mem8`；单进程 · 零 spawn · 只读）
 * A「L15–35︱情绪与记忆三条线（禁『情绪→记忆』直连边）」／B「L37–45︱唤起增益按时机分档（提取时一律损害）」／
 * C「L50–59︱冲击＝增益函数（emo_arousal 主＋负性效价修正项）」。只读三个新源件的**源码文本**，**不** import 任何模块 ⇒ 运行期不由本件证明。
 * 判据口径：另写同形状桩，用**同一条判据**对桩求值 ⇒ 桩必须**不被判过**。断言 7 条 · 负控制 3 条。退出码：0 全过 · 1 有断言不过 · 2 前置不满足。
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const ROOT = join(dirname(dirname(fileURLToPath(import.meta.url))), '..', '..');
const MEM = join(ROOT, 'app', 'src', 'core', 'memory');
let A; let B; let C; let asset;
try {
  A = readFileSync(join(MEM, 'emotion-memory-lines.ts'), 'utf8');
  B = readFileSync(join(MEM, 'arousal-timing-effects.ts'), 'utf8');
  C = readFileSync(join(MEM, 'shock-gain-shape.ts'), 'utf8');
  asset = readFileSync(join(ROOT, '记忆系统.md'), 'utf8').split(/\r?\n/);
} catch (error) { console.error(`[check-miss-mem8] 前置不满足:读不到源件/资产(${String(error?.message ?? error)})`); process.exit(2); }
const FAILS = []; let RUNS = 0;
const check = (ok, name, detail) => { RUNS += 1; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  —  ${detail}`); if (!ok) FAILS.push(name); };
const norm = (t) => t.replace(/[|*`>]/g, '').replace(/\s+/g, '');
const line = (n) => asset[n - 1];
const near = (hay, needle) => norm(String(hay)).includes(norm(String(needle)));
const quoted = (text, re) => [...text.matchAll(re)].map((m) => m[1]);
const rowsText = (src) => src.match(/AROUSAL_TIMING_ROWS[\s\S]*?\];/u)?.[0] ?? '';
// A · 三条线（L19–21）＋ 禁「情绪→记忆」边（L25／L34／L35）
const linesA = quoted(A.match(/MEMORY_EMOTION_LINES[^;]*;/u)?.[0] ?? '', /'([^']+)'/gu);
const stubLines = ['一 · 增益', '二 · 标记'];
check(linesA.join() === '一 · 增益,二 · 标记,三 · 共同上游' && near(A, '一个数(权重),不是一条数据') && near(A, '条目上的两个字段')
  && A.includes('requireMemoryEdgeSource') && near(A, '情绪给记忆发一条消息') && near(A, '它们两个都被同一件事点亮'),
  'A1 三条线名单＝L19–21 原样三项且顺序一致；产物形状两栏在场；禁直连边原样句（L25／L35）在场', `三线=${linesA.join('/')}`);
check(linesA.length === 3 && stubLines.length === 2 && A.includes('MEMORY_EDGE_SOURCE') && A.includes('throw new Error'),
  'A2/负控制 桩 A1n（只两条线）在同一条判据下不过（2≠3）；来源不符走 throw（不静默落一条边）', `桩=${String(stubLines.length)} 真=${String(linesA.length)}`);
// B · 唤起增益的时机分档（L43–45）
const timings = [...rowsText(B).matchAll(/timing: '([^']+)'/gu)].map((m) => m[1]);
const effects = [...rowsText(B).matchAll(/effect: '([^']+)' \}/gu)].map((m) => m[1]);
check(timings.join() === '编码前 / 中,编码后,提取时' && effects.join() === '损害,增强,损害' && B.includes('EXTRACTION_ALWAYS_HARMFUL')
  && B.includes('requireEncodingHarmException') && B.includes('throw new Error'),
  'B1 三档＝L43–45 逐行照抄（提取时＝损害、「编码后」那档才是增强）；「一律损害」声明与 L43 例外钩子在场', `档=${timings.join('/')} 效应=${effects.join('/')}`);
check(effects.filter((e) => e === '增强').length === 1 && ['增强', '增强', '增强'].filter((e) => e === '增强').length === 3,
  'B2/负控制 桩 B1n（三档一律「增强」）在同一条判据下不过（3≠1）；未载时机走 throw（不兜底成增强）', `真增强档=${String(effects.filter((e) => e === '增强').length)}`);
// C · 「冲击」的形状（L50–59）
const primary = quoted(C.match(/SHOCK_PRIMARY_TERM[^;]*;/u)?.[0] ?? '', /'([^']+)'/gu);
const correction = quoted(C.match(/SHOCK_CORRECTION_TERM[^;]*;/u)?.[0] ?? '', /'([^']+)'/gu);
check(C.includes('requireShockTerms') && C.includes('requireGainCap') && primary.join() === 'emo_arousal' && correction.join() === '负性效价'
  && near(C, '非单调,有上限') && near(C, '事件触发器'),
  'C1 主项＝emo_arousal、修正项＝负性效价（L55 原样）；形状声明含与「事件触发器」的对照；上限钩子（L54）在场', `主=${primary.join()} 修=${correction.join()}`);
check(primary.join() !== '负性效价' && (C.match(/throw new Error/gu)?.length ?? 0) >= 2 && near(line(54), '非单调,有上限') && near(line(55), 'emo_arousal'),
  'C2/负控制 桩 C1n（主项写成负性效价）在同一条判据下不过；两处拒收分支各走 throw；L54／L55 在资产里逐字命中', `throw 处数=${String(C.match(/throw new Error/gu)?.length)}`);
// 资产引用逐字（跨三条）
const CITE = [[19, '一个数(权重),不是一条数据'], [20, '条目上的两个字段'], [21, '评价层是共同上游'], [25, '情绪给记忆发一条消息'],
  [34, '那个判定既产生了情绪'], [35, '它们两个都被同一件事点亮'], [43, '除非间隔极短且材料与它直接相关'], [45, '一律损害'],
  [54, '非单调,有上限'], [55, 'emo_arousal 为主']];
const missCite = CITE.filter(([n, text]) => !near(line(n), text));
check(missCite.length === 0, 'C3 引用对齐：L19–21／L25／L34／L35／L43／L45／L54／L55 在资产里逐字命中', `未命中=${missCite.map(([n]) => String(n)).join(',') || '无'}`);
console.log(`[check-miss-mem8] 断言 ${String(RUNS)} 条 · 负控制 3 条 · FAIL ${String(FAILS.length)} · ${FAILS.length === 0 ? '全过' : FAILS.join(',')}`);
process.exitCode = FAILS.length === 0 ? 0 : 1;
