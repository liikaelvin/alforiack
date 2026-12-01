#!/usr/bin/env node
/**
 * app/selfcheck/check-miss-mem13.mjs —— 记忆侧「未见」第十三组三条结构实现机检（`miss-mem13`；单进程 · 零 spawn · 只读）
 * A「L171–196︱四类＋情感记忆不是第四类」／B「L414–421︱与三部分架构的对接四行」／
 * C「L295–302︱遗忘不是被动的：时间衰减＋检索强化缺一不可」。只读三个新源件的**源码文本**，**不** import 任何模块。
 * 判据口径：另取同形状桩（源码文本变体），用**同一条判据**对桩求值 ⇒ 桩必须**不被判过**。断言 7 条 · 负控制 3 条。退出码：0 全过 · 1 有不过 · 2 前置不满足。
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const ROOT = join(dirname(dirname(fileURLToPath(import.meta.url))), '..', '..');
const MEM = join(ROOT, 'app', 'src', 'core', 'memory');
let A; let B; let C; let asset;
try {
  A = readFileSync(join(MEM, 'memory-classification.ts'), 'utf8');
  B = readFileSync(join(MEM, 'architecture-docking.ts'), 'utf8');
  C = readFileSync(join(MEM, 'forgetting-not-passive.ts'), 'utf8');
  asset = readFileSync(join(ROOT, '记忆系统.md'), 'utf8').split(/\r?\n/u);
} catch (error) { console.error(`[check-miss-mem13] 前置不满足:读不到源件/资产(${String(error?.message ?? error)})`); process.exit(2); }
const FAILS = []; let RUNS = 0;
const check = (ok, name, detail) => { RUNS += 1; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  —  ${detail}`); if (!ok) FAILS.push(name); };
const norm = (t) => String(t).replace(/[|*`>。「」]/gu, '').replace(/\s+/gu, '');
const near = (hay, needle) => norm(hay).includes(norm(needle));
const DEF = [[171, '## 2.2 四类'], [175, '与 用户 的**具体互动事件**'], [178, '情景记忆的**情感维度**'], [191, '情感记忆不是第四类'], [193, '不是独立类别'], [196, '存储里的「类型」字段只有三个值']];
const DOCK = [[418, '提供记忆的**初始分类框架**和**检索敏感度参数**'], [419, '记忆系统本身即长期记忆模块'], [420, '检索后的激活值更新写回记忆库'], [421, '读取注入的记忆片段,推演角色的表达']];
const CON = [[297, '## 5.1 遗忘不是被动的'], [299, '遗忘不是被动的信息丢失,而是主动的竞争抑制过程'], [301, 'MOOM 论文提出的基于"竞争–抑制"的遗忘算法'], [302, '通过**时间衰减**和**检索强化**']];
const has = (src, names) => names.every((name) => src.includes(name));
const clsOk = (src) => has(src, ['MEMORY_CLASSES', 'EMOTION_MEMORY_NOT_FOURTH', 'EMOTION_MEMORY_IS_TAG', 'STORED_TYPES_ONLY_THREE', 'requireMemoryClass', 'throw new Error'])
  && DEF.every(([, text]) => near(src, text)) && /spec\.storedAsType && spec\.name === '情感记忆'/u.test(src) && /row === undefined/u.test(src);
const dockOk = (src) => has(src, ['ARCHITECTURE_DOCKING', 'requireDocking', 'throw new Error'])
  && DOCK.every(([, text]) => near(src, text)) && (src.match(/part: '/gu) ?? []).length === 4
  && /norm\(spec\.claim\) !== norm\(row\.docking\)/u.test(src) && /row === undefined/u.test(src);
const passiveOk = (src) => has(src, ['FORGETTING_NOT_PASSIVE', 'FORGETTING_MEANS', 'FORGETTING_PURPOSE', 'requireForgettingNotPassive', 'requireForgettingMeans', 'throw new Error'])
  && CON.every(([, text]) => near(src, text)) && /spec\.passive/u.test(src) && /spec\.decay \? '' : '时间衰减'/u.test(src) && /spec\.reinforcement \? '' : '检索强化'/u.test(src);
// A · 四类（L171–196）
check(clsOk(A), 'A1 四类表／「情感记忆不是第四类」／存储三值＝L171·L175·L178·L191·L193·L196 原样；有第五类与「情感记忆当类型」两道判据', `条=${DEF.map(([n]) => String(n)).join('／')}`);
check(!clsOk(A.replaceAll('情感记忆不是第四类', '情感记忆是第四类')), 'A2/负控制 桩 A1n（「情感记忆不是第四类」反写成「是第四类」）在同一条判据下不过', '桩禁令反转 ⇒ 拒收');
// B · 对接四行（L414–421）
check(dockOk(B), 'B1 对接四行（档案／长期记忆／缓存数据／模型）＝L418–L421 原样；有第五部分与「对接方式不一致」两道判据', `行=${String((B.match(/part: '/gu) ?? []).length)}`);
check(!dockOk(B.replaceAll('记忆系统本身即长期记忆模块', '记忆系统是长期记忆的旁支')), 'B2/负控制 桩 B1n（把「长期记忆模块」改写成「旁支」）在同一条判据下不过', '桩改写对接方式 ⇒ 拒收');
// C · 遗忘不是被动的（L295–302）
check(passiveOk(C), 'C1 定性句／MOOM 来源／两手段＝L297·L299·L301·L302 原样；有「被动」与「缺一手段」两道判据', `条=${CON.map(([n]) => String(n)).join('／')}`);
check(!passiveOk(C.replaceAll('而是主动的竞争抑制过程', '而是被动的信息丢失')), 'C2/负控制 桩 C1n（把「主动的竞争抑制过程」反写成「被动的信息丢失」）在同一条判据下不过', '桩定性反转 ⇒ 拒收');
// 引用对齐（跨三条）
const CITE = [...DEF, ...DOCK, ...CON];
const miss = CITE.filter(([n, text]) => !near(asset[n - 1], text));
check(miss.length === 0, 'C3 引用对齐：L171·L175·L178·L191·L193·L196·L418–L421·L297·L299·L301·L302 在资产里逐字命中', `未命中=${miss.map(([n]) => String(n)).join(',') || '无'}`);
console.log(`[check-miss-mem13] 断言 ${String(RUNS)} 条 · 负控制 3 条 · FAIL ${String(FAILS.length)} · ${FAILS.length === 0 ? '全过' : FAILS.join(',')}`);
process.exitCode = FAILS.length === 0 ? 0 : 1;
