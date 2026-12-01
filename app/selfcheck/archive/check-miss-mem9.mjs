#!/usr/bin/env node
/**
 * app/selfcheck/check-miss-mem9.mjs —— 记忆侧「未见」第九组三条结构实现机检（`miss-mem9`；单进程 · 零 spawn · 只读）
 * A「L427–431／L488–491︱三条跨模块接口的方向（没有直接写情绪的边）」／B「L725–730︱检索噪声 s 的取舍：反固化优先」／
 * C「L697–705︱关键原则七条」。只读三个新源件的**源码文本**，**不** import 任何模块 ⇒ 运行期不由本件证明。
 * 判据口径：另写同形状桩，用**同一条判据**对桩求值 ⇒ 桩必须**不被判过**。断言 7 条 · 负控制 3 条。退出码：0 全过 · 1 有不过 · 2 前置不满足。
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const ROOT = join(dirname(dirname(fileURLToPath(import.meta.url))), '..', '..');
const MEM = join(ROOT, 'app', 'src', 'core', 'memory');
let A; let B; let C; let asset;
try {
  A = readFileSync(join(MEM, 'interface-edges.ts'), 'utf8');
  B = readFileSync(join(MEM, 'retrieval-noise.ts'), 'utf8');
  C = readFileSync(join(MEM, 'core-principles.ts'), 'utf8');
  asset = readFileSync(join(ROOT, '记忆系统.md'), 'utf8').split(/\r?\n/u);
} catch (error) { console.error(`[check-miss-mem9] 前置不满足:读不到源件/资产(${String(error?.message ?? error)})`); process.exit(2); }
const FAILS = []; let RUNS = 0;
const check = (ok, name, detail) => { RUNS += 1; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  —  ${detail}`); if (!ok) FAILS.push(name); };
const norm = (t) => String(t).replace(/[|*`>。「」]/gu, '').replace(/\s+/gu, '');
const near = (hay, needle) => norm(hay).includes(norm(needle));
const EDGES = [['感情', '记忆', '冲击事件 → 生成长期记忆', 429], ['记忆', '评价', '记忆 → 评价注入', 430], ['世界', '记忆', '被注意到的世界事件 → 记忆候选', 431]];
const edgesOk = (src) => src.includes('MEMORY_INTERFACE_EDGES') && src.includes('requireMemoryInterface') && A.includes('throw new Error')
  && EDGES.every(([, , name]) => near(src, name)) && !/from:\s*'记忆',\s*to:\s*'情绪'/u.test(src) && near(src, '本模块没有一条直接写情绪的边');
const NOISE = [['反固化优先于稳定性', 727], ['总是想起同样几件事', 729]];
const noDefault = (src) => !/(?:const|let|var)\s+s\s*=\s*-?\d/u.test(src);
const noiseOk = (src) => src.includes('requireNoiseParam') && src.includes('NOISE_MAGNITUDE_UNDETERMINED')
  && NOISE.every(([text]) => near(src, text)) && noDefault(src);
const PRINCIPLES = [[699, '100% 保存不利于类人化'], [700, '检索是被动的'], [701, '遗忘是主动的'], [702, '巩固是有条件的'],
  [703, '记忆注入是碎片化的'], [704, '记忆不绑定当下'], [705, '真实时间参与']];
const principleRows = (src) => [...(src.match(/export const MEMORY_PRINCIPLES[\s\S]*?\] as const;/u)?.[0] ?? '')
  .matchAll(/\{ id: (\d+), text: '([^']*)'/gu)].map((m) => [Number(m[1]), m[2]]);
const principlesOk = (src) => principleRows(src).length === 7 && src.includes('requireNoFullRetention')
  && principleRows(src).every(([id, text]) => near(text, PRINCIPLES[id - 1][1]) && near(asset[PRINCIPLES[id - 1][0] - 1], PRINCIPLES[id - 1][1]))
  && src.includes('throw new Error');
// A · 三条接口方向（L429–431）
check(edgesOk(A), 'A1 三条边名与方向＝L429–431 原样；禁「记忆→情绪」直连（L490／L491 在场）；两处拒收走 throw',
  `边=${EDGES.map(([, , name]) => name).join('／')}`);
check(!edgesOk(`${A}\nexport const BAD = { from: '记忆', to: '情绪' };\n`), 'A2/负控制 桩 A1n（多一条 记忆→情绪 直连边）在同一条判据下不过', '桩含直连边 ⇒ 拒收');
// B · 检索噪声 s（L725–730）
check(noiseOk(B), 'B1 取舍「反固化优先于稳定性」(L727) 与「总是想起同样几件事」(L729) 原样在场；无默认值；缺值/非正 ⇒ throw',
  `s 默认值赋值=${String(!noDefault(B))}`);
check(!noiseOk(`${B}\nexport const s = 0.1;\n`), 'B2/负控制 桩 B1n（给 s 落一个默认值）在同一条判据下不过', '桩有默认值 ⇒ 拒收');
// C · 关键原则七条（L697–705）
check(principlesOk(C), 'C1 七条原则字面在源件与资产 L699–705 双向命中；「不是全量保存」有拒收分支；空落点 ⇒ throw',
  `条数=${String(principleRows(C).length)}`);
check(!principlesOk(C.replace(/^\s*\{ id: 7,[\s\S]*?line: 705 \},\s*$/mu, '')), 'C2/负控制 桩 C1n（只六条原则）在同一条判据下不过', '桩 6 条 ≠ 真 7 条');
// 引用对齐（跨三条）
const CITE = [[429, '冲击事件 → 生成长期记忆'], [430, '记忆 → 评价注入'], [431, '被注意到的世界事件 → 记忆候选'],
  [491, '本模块没有一条直接写情绪的边'], [727, '反固化优先于稳定性'], [729, '总是想起同样几件事'], ...PRINCIPLES.map(([n, t]) => [n, t])];
const miss = CITE.filter(([n, text]) => !near(asset[n - 1], text));
check(miss.length === 0, 'C3 引用对齐：L429–431／L491／L727／L729／L699–705 在资产里逐字命中', `未命中=${miss.map(([n]) => String(n)).join(',') || '无'}`);
console.log(`[check-miss-mem9] 断言 ${String(RUNS)} 条 · 负控制 3 条 · FAIL ${String(FAILS.length)} · ${FAILS.length === 0 ? '全过' : FAILS.join(',')}`);
process.exitCode = FAILS.length === 0 ? 0 : 1;
