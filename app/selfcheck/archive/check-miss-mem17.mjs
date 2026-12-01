#!/usr/bin/env node
/**
 * app/selfcheck/check-miss-mem17.mjs —— 记忆侧「未见」第十七组三条结构实现机检（`miss-mem17`；单进程 · 零 spawn · 只读）
 * A「L444–L452︱第三条：被注意到的世界事件 → 记忆候选，限定＝没被注意到的不进记忆」／
 * B「L515︱§九 完整流程的所有者裁决：对初始化机制不权威」／C「L61–L64︱十维里 arousal 与负性共线：这不是错，是选择，取舍要写在明处」。
 * 只读三个新源件的**源码文本**，**不** import 任何模块。判据口径：另取同形状桩（源码文本变体），用**同一条判据**对桩求值 ⇒ 桩必须**不被判过**。
 * 断言 7 条 · 负控制 3 条。退出码：0 全过 · 1 有不过 · 2 前置不满足。
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const ROOT = join(dirname(dirname(fileURLToPath(import.meta.url))), '..', '..');
const MEM = join(ROOT, 'app', 'src', 'core', 'memory');
let A; let B; let C; let asset;
try {
  A = readFileSync(join(MEM, 'world-event-memory-candidate.ts'), 'utf8');
  B = readFileSync(join(MEM, 'flow-section-authority.ts'), 'utf8');
  C = readFileSync(join(MEM, 'ten-dim-tradeoff.ts'), 'utf8');
  asset = readFileSync(join(ROOT, '记忆系统.md'), 'utf8').split(/\r?\n/u);
} catch (error) { console.error(`[check-miss-mem17] 前置不满足:读不到源件/资产(${String(error?.message ?? error)})`); process.exit(2); }
const FAILS = []; let RUNS = 0;
const check = (ok, name, detail) => { RUNS += 1; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  —  ${detail}`); if (!ok) FAILS.push(name); };
const norm = (t) => String(t).replace(/[|*`>。「」:：,，、;；!！?？()（）\[\]《》"'"'—-]/gu, '').replace(/\s+/gu, '');
const near = (hay, needle) => norm(hay).includes(norm(needle));
// 引用对齐用：`[资产行号, 该行原样片段]`
const WEM = [[444, '**第三条**:注意到的世界事件也是候选记忆。'], [445, '否则她就**永远不记得世界发生过什么**'],
  [446, '日常环境里的小变化(某件家具坏了、某处出现过一只贝壳),这些都不会留在她身上。'],
  [451, '**注意"被注意到"这个限定**:没被注意到的世界事件**不进记忆**。'],
  [452, '这也对——**她没看见的事,她不该记得。**']];
const FSA = [[515, '**（所有者裁决 2026-10-15：初始化机制全部属理论建立之后的团队扩展，本节对该部分不权威；以下游规格与实现为准。）**']];
const TDT = [[61, '**而它带出一个必须记下的取舍**:我们的十维里,**`emo_arousal` 与负性各维是共线的**'],
  [62, '(唤起 ≈ 负性各维强度的最大值)。**这不是错,是选择**'], [63, '十维是**模拟状态**,不是"人类情绪结构的心理学主张"'],
  [64, '**但"用十维代替二维"这个取舍要写在明处,否则以后会有人把它当结论引。**']];
const has = (src, names) => names.every((name) => src.includes(name));
const wemOk = (src) => has(src, ['WORLD_EVENT_IS_MEMORY_CANDIDATE', 'ATTENTION_GATE', 'UNSEEN_NOT_REMEMBERED', 'requireWorldEventMemoryCandidate', 'throw new Error'])
  && WEM.every(([, text]) => near(src, text))
  && /!spec\.noticed && spec\.asCandidate/u.test(src) && /spec\.evidence\.trim\(\) === ''/u.test(src) && /!spec\.attentionRequired/u.test(src);
const fsaOk = (src) => has(src, ['FLOW_SECTION_RULING', 'FLOW_SECTION_NOT_AUTHORITY', 'DOWNSTREAM_SPEC_WINS', 'requireFlowSectionAuthority', 'throw new Error'])
  && FSA.every(([, text]) => near(src, text)) && /claim\.initSettledHere/u.test(src) && /claim\.usedAsAuthority/u.test(src) && /claim\.section !== '九'/u.test(src);
const tdtOk = (src) => has(src, ['AROUSAL_NEGATIVE_COLLINEAR', 'COLLINEARITY_IS_CHOICE', 'TEN_DIM_IS_SIMULATED_STATE', 'TRADEOFF_MUST_BE_STATED', 'throw new Error'])
  && TDT.every(([, text]) => near(src, text))
  && /spec\.claimedAsPsychology/u.test(src) && /spec\.mentionsCollinearity && !spec\.statedAsChoice/u.test(src) && /spec\.mentionsCollinearity && !spec\.tradeoffStated/u.test(src);
// A · L444–L452 世界事件记忆候选
check(wemOk(A), 'A1 第三条／「永远不记得世界」／「不进记忆」／「没看见的事」＝L444–L446·L451–L452 原样；有「未注意到却候选」「候选无依据」「不需要被注意到」三道判据', '行数=' + String(A.split('\n').length));
check(!wemOk(A.replaceAll('不进记忆', '也可进记忆')), 'A2/负控制 桩 A1n（把限定句改成「没被注意到的世界事件也可进记忆」）在同一条判据下不过', '桩放宽限定 ⇒ 拒收');
// B · L515 裁决
check(fsaOk(B), 'B1 §九 对初始化机制不权威＝L515 原样；有「在本节内已定」「当权威」「裁决安到别节」三道判据', '行数=' + String(B.split('\n').length));
check(!fsaOk(B.replaceAll('不权威', '有权威')), 'B2/负控制 桩 B1n（把「本节对该部分不权威」改成「有权威」）在同一条判据下不过', '桩反转裁决 ⇒ 拒收');
// C · L61–L64 十维取舍
check(tdtOk(C), 'C1 「共线」「不是错,是选择」「模拟状态」「取舍要写在明处」＝L61–L64 原样；有「心理学主张」「共线＝错」「取舍不写明」三道判据', '行数=' + String(C.split('\n').length));
check(!tdtOk(C.replace('这不是错,是选择', '这就是错')), 'C2/负控制 桩 C1n（把「这不是错,是选择」改成「这就是错」）在同一条判据下不过', '桩改变定性 ⇒ 拒收');
// 引用对齐（跨三条）
const CITE = [...WEM, ...FSA, ...TDT];
const miss = CITE.filter(([n, text]) => !near(asset[n - 1], text));
check(miss.length === 0, 'C3 引用对齐：L61–L64·L444–L446·L451–L452·L515 在资产里逐字命中', `未命中=${miss.map(([n]) => String(n)).join(',') || '无'}`);
console.log(`[check-miss-mem17] 断言 ${String(RUNS)} 条 · 负控制 3 条 · FAIL ${String(FAILS.length)} · ${FAILS.length === 0 ? '全过' : FAILS.join(',')}`);
process.exitCode = FAILS.length === 0 ? 0 : 1;
