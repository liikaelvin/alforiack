#!/usr/bin/env node
/**
 * app/selfcheck/check-miss-init2.mjs —— 「未见211 · 初始化链（第二组）」三条结构落地的**只读机检**
 *
 * 被测对象（**直接 import 源文件**：Node 的类型剥离，读 `src` 不读 `dist`）：
 * `app/src/core/init/world-seed.ts`／`core-memory-empty.ts`／`first-utterance.ts`。
 * 判据（动手前冻结；基准逐字抄资产正文，**不取被测文件自己的字面量**）：
 * - S（起点）＝`初始化清单.md` L78「| **种子** | 用户填,或随机。**同一个种子必须得到同一个世界** |」／L73 链
 * - C（第 0 秒）＝`初始化清单.md` L190「## 5.1 ✅ 一 · 核心记忆表为空」／L192／L196／L198／L202
 * - F（末尾）＝`初始化清单.md` L151「| **她开口说的第一句话** | 谁先说?她?还是等用户先说? |」／L188「⚠️ **仍待定**(产品级)」
 *
 * ## 负控制（**必须真报错**）
 * 内联 6 条（N1–N6，各自断言必须抛）：N1 种子缺值 · N2 种子来源表外 · N3 核心记忆表非空 ·
 * N4 核心记忆表不是数组 · N5「她先说」而那句是空的 · N6 未裁却带了话。
 * 外部否证（对**机检器本身**）＝`_tmp/miss-init2/neg-control.mjs`：把源码副本改坏 ⇒ 本件必须 exit 1。
 * 本件**零写操作、零子进程**（否则 `check-all.mjs` 会跳过它）；只读源码＋只读资产。
 *
 * 读数走 stdout（`PASS/FAIL <判据号> — <细节>`）；退出码 0 全过 · 1 有不过 · 2 前置不满足。
 */

import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';

const app = fileURLToPath(new URL('../../', import.meta.url));
const root = fileURLToPath(new URL('../../../', import.meta.url));
const load = (rel) => import(pathToFileURL(`${app}${rel}`).href);

let failed = 0;
const check = (id, ok, detail) => {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${id} — ${detail}`);
  if (!ok) failed += 1;
};
/** 跑一个必须报错的动作：**返回错误消息**（没报错 ⇒ 返回 null）。 */
const throws = (fn) => {
  try {
    fn();
    return null;
  } catch (thrown) {
    return thrown instanceof Error ? thrown.message : String(thrown);
  }
};
const fp = (rel) => createHash('sha256').update(readFileSync(`${app}${rel}`)).digest('hex').slice(0, 16);
const has = (file, line) => readFileSync(`${root}${file}`, 'utf8').includes(line);

let seed;
let core;
let first;
try {
  seed = await load('src/core/init/world-seed.ts');
  core = await load('src/core/init/core-memory-empty.ts');
  first = await load('src/core/init/first-utterance.ts');
  has('初始化清单.md', '同一个种子必须得到同一个世界');
} catch (thrown) {
  console.log(`FAIL PRE — 源码直载／资产读取失败：${thrown instanceof Error ? thrown.message : String(thrown)}`);
  process.exit(2);
}
const { SEED_SOURCES, assertWorldSeed, sameSeed } = seed;
const { EMPTY_CORE_MEMORY_AT_INIT, assertCoreMemoryEmptyAtInit } = core;
const { FIRST_UTTERANCE_MODES, assertFirstUtteranceDecision } = first;

// ───────── S：种子＝用户填的初始化输入（L78／L73） ─────────
check('S1', SEED_SOURCES.join(',') === 'user-entered,random', `来源恰两个（L78「用户填,或随机」）实测 ${SEED_SOURCES.join('/')}`);
const userSeed = { source: 'user-entered', value: 'lan-anan-day0' };
check('S2', throws(() => assertWorldSeed(userSeed)) === null, '正控制：两槽齐备 ⇒ 不报错');
check('S3', sameSeed(userSeed, { source: 'random', value: 'lan-anan-day0' }) === true,
  'L78「同一个种子必须得到同一个世界」：来源不同但值同 ⇒ 判定同一种子');
const n1 = throws(() => assertWorldSeed({ source: 'user-entered', value: '  ' }));
const n2 = throws(() => assertWorldSeed({ source: 'preset', value: 'x' }));
check('S4', n1 !== null && n2 !== null, `负控制 N1 空种子值／N2 来源表外 均真报错（${String(n1).slice(0, 24)}｜${String(n2).slice(0, 24)}）`);

// ───────── C：第 0 秒核心记忆表为空（L190／L192／L196／L198／L202） ─────────
check('C1', EMPTY_CORE_MEMORY_AT_INIT.length === 0, `空表原样长度＝${String(EMPTY_CORE_MEMORY_AT_INIT.length)}（L192）`);
check('C2', assertCoreMemoryEmptyAtInit([]) === EMPTY_CORE_MEMORY_AT_INIT, '正控制：空表 ⇒ 不报错');
const n3 = throws(() => assertCoreMemoryEmptyAtInit([{ id: 'core-1' }]));
const n4 = throws(() => assertCoreMemoryEmptyAtInit('核心记忆'));
check('C3', n3 !== null && n4 !== null, `负控制 N3 非空表／N4 非数组 均真报错（${String(n3).slice(0, 30)}｜${String(n4).slice(0, 24)}）`);
check('C4', has('初始化清单.md', '核心记忆表为空') && has('初始化清单.md', '是"初始化之后才可能出现的东西"'),
  '资产原样句在场（初始化清单.md L190＋L202）');

// ───────── F：第一句话「仍待定」（L151／L188） ─────────
check('F1', FIRST_UTTERANCE_MODES.join(',') === 'she-first,user-first,undecided',
  `三值关闭集（L151 三支：她先说／用户先说／未裁）实测 ${FIRST_UTTERANCE_MODES.join('/')}`);
check('F2', throws(() => assertFirstUtteranceDecision({ mode: 'undecided' })) === null
  && throws(() => assertFirstUtteranceDecision({ mode: 'she-first', text: '你来了' })) === null,
  '正控制：未裁不带话／「她先说」且给了那一句 ⇒ 都不报错');
check('F3', throws(() => assertFirstUtteranceDecision({ mode: 'user-first' })) === null,
  '用户先说 ⇒ 不带她的话，合法（L151 第二支）');
const n5 = throws(() => assertFirstUtteranceDecision({ mode: 'she-first', text: ' ' }));
const n6 = throws(() => assertFirstUtteranceDecision({ mode: 'undecided', text: '你来了' }));
check('F4', n5 !== null && n6 !== null, `负控制 N5「她先说」空句／N6 未裁却带话 均真报错（${String(n5).slice(0, 24)}｜${String(n6).slice(0, 30)}）`);
check('F5', has('初始化清单.md', '她开口说的第一句话') && has('初始化清单.md', '仍待定'),
  '资产原样句在场（初始化清单.md L151＋L188）');

// ───────── X：三条只读面不含任何数值 ＋ 指纹 ─────────
const walk = (value, depth) => {
  if (typeof value === 'number') return true;
  if (depth <= 0 || value === null || typeof value !== 'object') return false;
  return Object.values(value).some((v) => walk(v, depth - 1));
};
check('X1', !walk(SEED_SOURCES, 2) && !walk(FIRST_UTTERANCE_MODES, 2) && !walk(EMPTY_CORE_MEMORY_AT_INIT, 2),
  '三条只读面里没有任何 number 值（不含取值）');
console.log(`[check-miss-init2] 指纹 sha256_16：world-seed=${fp('src/core/init/world-seed.ts')} core-memory-empty=${fp('src/core/init/core-memory-empty.ts')} first-utterance=${fp('src/core/init/first-utterance.ts')}`);

console.log(`[check-miss-init2] failed=${String(failed)}`);
process.exitCode = failed === 0 ? 0 : 1;
