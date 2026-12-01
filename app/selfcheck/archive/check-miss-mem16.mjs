#!/usr/bin/env node
/**
 * app/selfcheck/check-miss-mem16.mjs —— 记忆侧「未见」第十六组三条结构实现机检（`miss-mem16`；单进程 · 零 spawn · 只读）
 * A「L150–L154︱「模型能写什么」那张表：六条写回路径 ＋ 多出的第七条」／B「L609–L617︱「谁给偏移」沿用初始化：三条护栏」／
 * C「L521–L547︱§九·五 它解决什么：变的不是基础值 ＋ 三条性质（可逆是关键）」。
 * 只读三个新源件的**源码文本**，**不** import 任何模块。判据口径：另取同形状桩（源码文本变体），用**同一条判据**对桩求值 ⇒ 桩必须**不被判过**。断言 7 条 · 负控制 3 条。退出码：0 全过 · 1 有不过 · 2 前置不满足。
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const ROOT = join(dirname(dirname(fileURLToPath(import.meta.url))), '..', '..');
const MEM = join(ROOT, 'app', 'src', 'core', 'memory');
let A; let B; let C; let asset;
try {
  A = readFileSync(join(MEM, 'model-writeback-paths.ts'), 'utf8');
  B = readFileSync(join(MEM, 'offset-guardrails.ts'), 'utf8');
  C = readFileSync(join(MEM, 'growth-properties.ts'), 'utf8');
  asset = readFileSync(join(ROOT, '记忆系统.md'), 'utf8').split(/\r?\n/u);
} catch (error) { console.error(`[check-miss-mem16] 前置不满足:读不到源件/资产(${String(error?.message ?? error)})`); process.exit(2); }
const FAILS = []; let RUNS = 0;
const check = (ok, name, detail) => { RUNS += 1; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  —  ${detail}`); if (!ok) FAILS.push(name); };
const norm = (t) => String(t).replace(/[|*`>。「」:：,，、;；!！?？()（）\[\]《》"'"'—-]/gu, '').replace(/\s+/gu, '');
const near = (hay, needle) => norm(hay).includes(norm(needle));
// 引用对齐用：`[资产行号, 该行原样片段]`
const WB = [[150, '⚠️ **写给"模型能写什么"那一张表的一处对账**'], [151, '§5.12 列的是**六条**写回路径(评价六维 / 日记正文 / 核心记忆替换 /'],
  [152, '主动遗忘 / 日记私密标记 / 主动联想检索)。'], [153, '**而 §九·五 规则一多出第七条:`模型在生成核心记忆时一并给出 29 维偏移向量`。**'],
  [154, '**这条通路的上游就挂在第七条上**——它没有出现在那张表里。']];
const GRD = [[609, '### "谁给偏移"沿用初始化的那一套'], [613, '| **有界** | 单条偏移不能顶穿任何一项 |'],
  [614, '| **可校验** | 必须能**指回那件具体的事** |'], [615, '| **可说"没有依据"** | 一件不够格的事,不该产生偏移 |'],
  [617, '**这和初始化里的偏移是同一个东西、同一套规矩——不同的是时标。**']];
const GRP = [[521, '**这一节是记忆系统与人格层之间唯一的一条长期通路。**'], [525, '**基础值由档案一次性编译,永不被更新。**'],
  [526, '**但也带来一个问题:她会不会永远停在出厂设置上?**'], [528, '**答案由这一节给出:不会——但变的不是基础值,是「成长值」。**'],
  [542, '| 一 | **慢** | 核心记忆很少被替换 |'], [543, '| 二 | **有依据** | 每条偏移都能指回具体的事 |'],
  [544, '| 三 | **可逆** | **核心记忆能被替换**——而替换就是她改变了 |'], [546, '**第三条是关键。**'],
  [547, '**没有它,这一层就变成"缓慢的固化",只是比模板慢一点。**']];
const has = (src, names) => names.every((name) => src.includes(name));
const wbOk = (src) => has(src, ['MODEL_WRITEBACK_PATHS', 'SEVENTH_WRITEBACK_PATH', 'requireWritebackPath', 'throw new Error'])
  && (src.match(/name: '/gu) ?? []).length === 6 && WB.every(([, text]) => near(src, text))
  && /!known && !isSeventh/u.test(src) && /isSeventh && spec\.listedInTable/u.test(src) && /known && !spec\.listedInTable/u.test(src);
const grdOk = (src) => has(src, ['OFFSET_GUARDRAILS', 'OFFSET_SAME_RULES_AS_INIT', 'requireOffsetGuardrail', 'throw new Error'])
  && (src.match(/means: '/gu) ?? []).length === 3 && GRD.every(([, text]) => near(src, text))
  && /!OFFSET_GUARDRAILS\.some/u.test(src) && /missing\.length > 0/u.test(src) && /spec\.evidence\.trim\(\) === ''/u.test(src);
const grpOk = (src) => has(src, ['GROWTH_PROPERTIES', 'BASE_VALUE_NEVER_UPDATED', 'GROWTH_ANSWER', 'requireGrowthProperty', 'throw new Error'])
  && (src.match(/name: '/gu) ?? []).length === 3 && GRP.every(([, text]) => near(src, text))
  && /spec\.baseValueUpdated/u.test(src) && /!spec\.replaceable/u.test(src) && /includes\('可逆'\)/u.test(src);
// A · L150–L154 写回路径对账
check(wbOk(A), 'A1 六条写回路径／第七条／「它不在那张表里」＝L150–L154 原样；有「自造第八条」「第七条算表内」「六条之一报成不在表内」三道判据', `路径=${String((A.match(/name: '/gu) ?? []).length)}`);
check(!wbOk(A.replace('主动联想检索', '主动回忆检索')), 'A2/负控制 桩 A1n（把第六条的「主动联想检索」改成「主动回忆检索」）在同一条判据下不过', '桩自造写回路径 ⇒ 拒收');
// B · L609–L617 三护栏
check(grdOk(B), 'B1 三护栏／「同一套规矩」＝L609·L613–L615·L617 原样；有「自造第四条护栏」「漏报护栏」「空证据」三道判据', `护栏=${String((B.match(/means: '/gu) ?? []).length)}`);
check(!grdOk(B.replaceAll('必须能', '最好能')), 'B2/负控制 桩 B1n（把护栏的「必须能」整体改成「最好能」）在同一条判据下不过', '桩放宽护栏 ⇒ 拒收');
// C · L521–L547 它解决什么 ＋ 三条性质
check(grpOk(C), 'C1 三条性质／「变的不是基础值」／「第三条是关键」＝L521·L525–L528·L542–L547 原样；有「自造第四条性质」「基础值被更新」「可逆却说替换不可能」三道判据', `性质=${String((C.match(/name: '/gu) ?? []).length)}`);
check(!grpOk(C.replace('核心记忆很少被替换', '核心记忆几乎不变')), 'C2/负控制 桩 C1n（把性质一的保证「核心记忆很少被替换」改写成「核心记忆几乎不变」）在同一条判据下不过', '桩改写性质口径 ⇒ 拒收');
// 引用对齐（跨三条）
const CITE = [...WB, ...GRD, ...GRP];
const miss = CITE.filter(([n, text]) => !near(asset[n - 1], text));
check(miss.length === 0, 'C3 引用对齐：L150–L154·L609·L613–L615·L617·L521·L525–L528·L542–L547 在资产里逐字命中', `未命中=${miss.map(([n]) => String(n)).join(',') || '无'}`);
console.log(`[check-miss-mem16] 断言 ${String(RUNS)} 条 · 负控制 3 条 · FAIL ${String(FAILS.length)} · ${FAILS.length === 0 ? '全过' : FAILS.join(',')}`);
process.exitCode = FAILS.length === 0 ? 0 : 1;
