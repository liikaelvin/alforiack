#!/usr/bin/env node
/**
 * app/selfcheck/check-miss-mem15.mjs —— 记忆侧「未见」第十五组三条结构实现机检（`miss-mem15`；单进程 · 零 spawn · 只读）
 * A「L130–L141︱上下游与「需要模型」接口位置」／B「L454–L466︱§8.2 三档递进（档位不可跳）」／C「L711–L723︱§11.1 两通道各对应哪种体验」。
 * 只读三个新源件的**源码文本**，**不** import 任何模块。判据口径：另取同形状桩（源码文本变体），用**同一条判据**对桩求值 ⇒ 桩必须**不被判过**。断言 7 条 · 负控制 3 条。退出码：0 全过 · 1 有不过 · 2 前置不满足。
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const ROOT = join(dirname(dirname(fileURLToPath(import.meta.url))), '..', '..');
const MEM = join(ROOT, 'app', 'src', 'core', 'memory');
let A; let B; let C; let asset;
try {
  A = readFileSync(join(MEM, 'interface-position.ts'), 'utf8');
  B = readFileSync(join(MEM, 'encoding-inputs-graded.ts'), 'utf8');
  C = readFileSync(join(MEM, 'fuzzy-channel-experience.ts'), 'utf8');
  asset = readFileSync(join(ROOT, '记忆系统.md'), 'utf8').split(/\r?\n/u);
} catch (error) { console.error(`[check-miss-mem15] 前置不满足:读不到源件/资产(${String(error?.message ?? error)})`); process.exit(2); }
const FAILS = []; let RUNS = 0;
const check = (ok, name, detail) => { RUNS += 1; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  —  ${detail}`); if (!ok) FAILS.push(name); };
const norm = (t) => String(t).replace(/[|*`>。「」:]/gu, '').replace(/\s+/gu, '');
const near = (hay, needle) => norm(hay).includes(norm(needle));
// 引用对齐用：`[资产行号, 该行原样片段]`
const IFACE = [[130, '# 一·五、上下游与时基(**对账用**)'], [137, '| **上游** | **对话内容**(输入层)'],
  [137, '**检索触发**(输入 · 模型 · 情绪)'], [137, '**日记关联**(日记)'], [137, '**注意力焦点** `cache_attention`(缓存)'],
  [137, '**重要性** `appr_importance`(评价)'], [137, '**被注意到的世界事件**(世界 → 感知层 §5.2)'], [137, '**档案**(初始分类框架 + 检索敏感度参数)'],
  [138, '**记忆碎片新增 · 分数更新**(记忆库)'], [138, '**检索结果** → 注入 · 评价'], [138, '**核心记忆表** → **成长值**(`D`)→ 实际底色'],
  [138, '**冲击 → 核心记忆的替换**由模型决定'], [141, '| **需要模型** | **部分**'],
  [141, '提取候选、主动联想、主动遗忘、核心记忆替换'], [141, '与日记正文生成']];
const GRADED = [[464, '只有情感强度时,她会记得"当时很激动的事"'], [465, '加上重要性,她会记得"对她重要的关系事件"'], [466, '加上注意力,她会记得"她当时正挂心的事"']];
const FUZZY = [[711, '## 11.1 模糊记忆:不进常规检索,只被情感共鸣唤起'], [716, '| **情感共鸣通道** | 模糊记忆**可以**进来,但**低概率** |'], [718, '**这条区分是有意保留的**,因为它对应两种真实体验'],
  [722, '| 常规检索 | "我想起来了" |'], [723, '| 情感共鸣唤起 | "**不知道为什么,突然就想起来了**" |']];
const has = (src, names) => names.every((name) => src.includes(name));
const ifaceOk = (src) => has(src, ['UPSTREAM_SOURCES', 'DOWNSTREAM_SINKS', 'NEEDS_MODEL_ITEMS', 'NEEDS_MODEL_DEGREE', 'requireInterfaceEdge', 'requireNeedsModel', 'throw new Error'])
  && (src.match(/source: '/gu) ?? []).length === 8 && (src.match(/^  '/gmu) ?? []).length === 4
  && IFACE.every(([, text]) => near(src, text))
  && /names\.includes\(spec\.name\)/u.test(src) && /NEEDS_MODEL_ITEMS as readonly string\[\]\)\.includes/u.test(src)
  && !/TIME_BASE/u.test(src) && !/重算:tick/u.test(src);
const gradedOk = (src) => has(src, ['ENCODING_GRADES', 'requireEncodingGrade', 'throw new Error'])
  && (src.match(/level: '/gu) ?? []).length === 3 && GRADED.every(([, text]) => near(src, text))
  && /findIndex\(\(row\) => row\.level === spec\.level\)/u.test(src) && /row\.remembers !== spec\.remembers/u.test(src)
  && /missing\.length > 0/u.test(src);
const fuzzyOk = (src) => has(src, ['FUZZY_CHANNEL_RULE', 'EMOTION_RESONANCE_CHANNEL', 'WHY_KEPT', 'CHANNEL_EXPERIENCES', 'requireChannelExperience', 'throw new Error'])
  && (src.match(/channel: '/gu) ?? []).length === 2 && FUZZY.every(([, text]) => near(src, text))
  && /row === undefined/u.test(src) && /spec\.probability !== '低概率' && spec\.probability !== '未载'/u.test(src);
// A · §一·五 上下游与「需要模型」（L130–L141）
check(ifaceOk(A), 'A1 上游八项／下游四项／「需要模型·部分」＝L130·L137·L138·L141 原样；有「自造接口边」与「自造需模型环节」两道判据；时基行不登记', `上游=${String((A.match(/source: '/gu) ?? []).length)}`);
check(!ifaceOk(A.replace('对话内容', '对话正文')), 'A2/负控制 桩 A1n（把上游首项「对话内容」改成「对话正文」）在同一条判据下不过', '桩自造输入边 ⇒ 拒收');
// B · §8.2 三档递进（L454–L466）
check(gradedOk(B), 'B1 三档／记忆内容＝L464–L466 原样；有「第四档」「串档」与「跳档」三道判据', `档=${String((B.match(/level: '/gu) ?? []).length)}`);
check(!gradedOk(B.replace('对她重要的关系事件', '当时很激动的事')), 'B2/负控制 桩 B1n（把第二档内容串成第一档的「当时很激动的事」）在同一条判据下不过', '桩串档 ⇒ 拒收');
// C · §11.1 两通道与两种体验（L711–L723）
check(fuzzyOk(C), 'C1 两通道／两种体验／「低概率」／「有意保留」＝L711·L716·L718·L722–L723 原样；有「第三条通道」与「确定命中」两道判据', `通道=${String((C.match(/channel: '/gu) ?? []).length)}`);
check(!fuzzyOk(C.replaceAll('低概率', '一定想起')), 'C2/负控制 桩 C1n（把「低概率」改成「一定想起」）在同一条判据下不过', '桩把概率顶成确定 ⇒ 拒收');
// 引用对齐（跨三条）
const CITE = [...IFACE, ...GRADED, ...FUZZY];
const miss = CITE.filter(([n, text]) => !near(asset[n - 1], text));
check(miss.length === 0, 'C3 引用对齐：L130·L137·L138·L141·L464–L466·L711·L716·L718·L722–L723 在资产里逐字命中', `未命中=${miss.map(([n]) => String(n)).join(',') || '无'}`);
console.log(`[check-miss-mem15] 断言 ${String(RUNS)} 条 · 负控制 3 条 · FAIL ${String(FAILS.length)} · ${FAILS.length === 0 ? '全过' : FAILS.join(',')}`);
process.exitCode = FAILS.length === 0 ? 0 : 1;
