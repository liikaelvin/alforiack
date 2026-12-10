#!/usr/bin/env node
/**
 * app/selfcheck/check-miss-init6.mjs —— 未见211·初始化/人格（第六组）机检（单进程；只读）
 *
 * 被测＝源件三件（**直接读源** `.ts`，**不读** `dist`；按全批约束，新增源件的 dist 由收尾重建单统一重建）：
 * `core/init/evidence-to-values.ts` / `core/init/baseline-snapshot.ts` / `core/init/memory-libraries-initial.ts`。
 * 去型别用项目自带的 `typescript`（`transpileModule`），不手写正则。
 * 另含**引用逐字面**：把三件文件头声明的资产引文与资产原文对照（归一化口径照抄 `check-citations.mjs`：
 * 剥空白＋剥 `\ | ｜ * _ ~ 、 “ ” „ ‟`），并对"错引文"设一条**必须不匹配**的负控制。
 * `--nc` ⇒ 挖空判据后应「静默通过」（证明判据承重）。退出码：0 通过 · 1 有断言不通过 · 2 前置不满足。
 */

import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(dirname(fileURLToPath(import.meta.url)));
const app = join(here, '..');
const root = join(app, '..');
const ts = createRequire(import.meta.url)('typescript');

const SRC = {
  values: join(app, 'src/core/init/evidence-to-values.ts'),
  baseline: join(app, 'src/core/init/baseline-snapshot.ts'),
  memory: join(app, 'src/core/init/memory-libraries-initial.ts'),
};

const fails = [];
const notes = [];

const load = async (path, mutate = (code) => code) => {
  let code;
  try {
    code = readFileSync(path, 'utf8');
  } catch (err) {
    console.error(`[check-miss-init6] 前置不满足:${err.message}`);
    process.exit(2);
  }
  const js = ts.transpileModule(mutate(code), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
  }).outputText;
  return import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}`);
};

const strip = (s) => String(s).replace(/\s+/gu, '');
const norm = (s) => strip(s).replace(/[\\|｜*_~、]/gu, '').replace(/[“”„‟]/gu, '');
const hole = (src, needle) => src.replace(needle, `${needle} && false`);

// ── 负控制（挖空判据 ⇒ 该判据应「静默通过」）──────────────────────────────
const NC = [
  {
    name: 'nc-理论库未就绪',
    path: SRC.values,
    mutate: (s) => hole(s, "state !== 'ready'"),
    run: (m) => m.assertMappingTableUsable('undecided', [{ evidenceId: 'e1' }], 29),
  },
  {
    name: 'nc-产出非29项',
    path: SRC.values,
    mutate: (s) => hole(s, 'producedCount !== 29'),
    run: (m) => m.assertMappingTableUsable('ready', [{ evidenceId: 'e1' }], 3),
  },
  {
    name: 'nc-落基线值被改字',
    path: SRC.baseline,
    mutate: (s) => hole(s, 'snapshot.written !== row.landsOn'),
    run: (m) => m.assertBaselineSnapshot({ caller: '初始化', current: '表达六维的当前值', written: '随手写' }),
  },
  {
    name: 'nc-调用者在两名册外',
    path: SRC.baseline,
    mutate: (s) => hole(s, '!BASELINE_SNAPSHOT_CALLERS.includes(snapshot.caller)'),
    run: (m) => m.assertBaselineSnapshot({ caller: '别的调用者', current: '表达六维的当前值', written: '表达基线' }),
  },
  {
    name: 'nc-日记库非空',
    path: SRC.memory,
    mutate: (s) => hole(s, 'entries.length !== 0'),
    run: (m) => m.assertDiaryLibraryEmptyAtInit(['昨天的一件事']),
  },
  {
    name: 'nc-来源与该行登记不符',
    path: SRC.memory,
    mutate: (s) => hole(s, 'source !== row.source'),
    run: (m) => m.assertLibraryInitialSource('self_concept 初值', '用户决定'),
  },
];

if (process.argv.includes('--nc')) {
  let silent = 0;
  for (const c of NC) {
    try {
      c.run(await load(c.path, c.mutate));
      notes.push(`${c.name} ⇒ 挖空后**静默通过**（判据承重）`);
      silent += 1;
    } catch (err) {
      notes.push(`${c.name} ⇒ 挖空后仍报错（${String(err.message).slice(0, 36)}）`);
    }
  }
  console.log(notes.join('\n'));
  console.log(`[check-miss-init6 --nc] 挖空后静默数=${silent}（期望 ${NC.length}）`);
  process.exit(silent === NC.length ? 0 : 1);
}

const values = await load(SRC.values);
const baseline = await load(SRC.baseline);
const memory = await load(SRC.memory);

const expectThrow = (label, fn) => {
  try {
    fn();
    fails.push(`${label}:应当真报错,却静默通过`);
  } catch (err) {
    notes.push(`PASS ${label} ⇒ 真报错「${String(err.message).slice(0, 46)}」`);
  }
};

// ── V：子任务四「映射表（证据→29 项）」的形状 ──────────────────────────────
notes.push(`V1 子任务四=${JSON.stringify(values.INIT_SUBTASK_FOUR)};现状＝${values.MAPPING_TABLE_STATUS}`);
if (values.INIT_SUBTASK_FOUR.input !== '证据' || values.INIT_SUBTASK_FOUR.output !== '29 项') {
  fails.push('V1:L127 的输入／输出格不符');
}
if (!values.SHAPE_FOLLOWS_SUBTASK_TWO.includes('任务一和任务四的形状')) fails.push('V1:L456 原样句缺失');
if (values.assertMappingTableUsable('ready', [{ evidenceId: 'e1' }], 29) !== true) fails.push('V1:正样本未通过');
expectThrow('V-1 理论库未裁却把映射表当可用', () => values.assertMappingTableUsable('undecided', [{ evidenceId: 'e1' }], 29));
expectThrow('V-1b 传"第二份表"(对象)', () => values.assertMappingTableUsable('ready', { evidenceId: 'e1' }, 29));
expectThrow('V-1c 证据为空', () => values.assertMappingTableUsable('ready', [], 29));
expectThrow('V-1d 产出项数≠29', () => values.assertMappingTableUsable('ready', [{ evidenceId: 'e1' }], 30));

// ── B：§3.4「缓存落基线」四行落点 ＋ §5.4 两名册 ───────────────────────────
notes.push(`B1 四行=${baseline.BASELINE_TARGETS.map((r) => r.current).join('／')};名册=${baseline.BASELINE_SNAPSHOT_CALLERS.join('／')}`);
if (baseline.BASELINE_TARGETS.length !== 4) fails.push('B1:L137–L140 应为四行');
if (baseline.BASELINE_SNAPSHOT_CALLERS.length !== 2) fails.push('B1:L264「至少有两个调用者」应为两名册');
if (!baseline.BASELINE_IS_REPEATABLE_MECHANISM.includes('可重复调用的机制')) fails.push('B1:L262 原样句缺失');
if (!baseline.BASELINE_LAYER.includes('缓存')) fails.push('B1:L271 归属句缺失');
const okSnapshot = { caller: 'safe_breaker', current: '表达六维的当前值', written: '表达基线' };
if (baseline.assertBaselineSnapshot(okSnapshot) !== okSnapshot) fails.push('B1:正样本未通过');
expectThrow('B-2 调用者不在两名册', () => baseline.assertBaselineSnapshot({ ...okSnapshot, caller: '最后一次初始化' }));
expectThrow('B-2b「要落的」不在四行里', () => baseline.assertBaselineSnapshot({ ...okSnapshot, current: '日记库' }));
expectThrow('B-2c 写下去的值不是该行「落到」格', () => baseline.assertBaselineSnapshot({ ...okSnapshot, written: '' }));

// ── M：§3.3 四条初值登记 ──────────────────────────────────────────────────
notes.push(`M1 组行=${memory.MEMORY_LIBRARY_INITIAL_GROUP.row};四行=${memory.MEMORY_LIBRARY_INITIAL_ROWS.map((r) => r.library).join('／')}`);
if (memory.MEMORY_LIBRARY_INITIAL_ROWS.length !== 4) fails.push('M1:L95「四类」应为四行');
if (memory.assertLibraryInitialSource('日记库', '空 —— 她没有昨天') !== '日记库') fails.push('M1:正样本未通过');
if (memory.assertDiaryLibraryEmptyAtInit([]).length !== 0) fails.push('M1:空表正样本未通过');
expectThrow('M-3 库名不在四行里', () => memory.assertLibraryInitialSource('核心记忆表', '同上'));
expectThrow('M-3b 来源与该行登记不符', () => memory.assertLibraryInitialSource('self_concept 初值', '用户决定'));
expectThrow('M-3c 日记库初值非空', () => memory.assertDiaryLibraryEmptyAtInit(['昨天的一件事']));
expectThrow('M-3d 日记库初值非数组', () => memory.assertDiaryLibraryEmptyAtInit('空'));

// ── Q：引用逐字面（三件文件头声明的资产引文 vs 资产原文）─────────────────────
const asset = (rel) => readFileSync(join(root, rel), 'utf8').split(/\r?\n/u);
const CITE = [
  ['初始化清单.md', 42, '| **三 · 她的记忆** | **四类记忆库的初值** | 用户选 + 档案展开 | ❌ **无人管** |'],
  ['初始化清单.md', 89, '## 3.3 她的记忆 ⚠️ 无人管'],
  ['初始化清单.md', 95, '| **四类记忆库的初值** | 用户选 + 档案展开(见 §四) |'],
  ['初始化清单.md', 96, '| **自传体记忆** | **用户决定** |'],
  ['初始化清单.md', 97, '| **关于用户的记忆** | 同上 |'],
  ['初始化清单.md', 98, '| **日记库** | **空** —— 她没有昨天 |'],
  ['初始化清单.md', 99, '| **`self_concept` 初值** |'],
  ['初始化清单.md', 127, '## 3.4 缓存落基线 ⚠️ 从没被写过'],
  ['初始化清单.md', 131, '> **缓存的当前值 = 基线值。**'],
  ['初始化清单.md', 133, '**⚠️ 而"落基线"这个动作,全库没有任何一份文档写过它。**'],
  ['初始化清单.md', 137, '| 感情六维的当前值 | 基础值(29 项里那六个) |'],
  ['初始化清单.md', 138, '| 情绪十维的当前值 | 静息值(29 项里那十个) |'],
  ['初始化清单.md', 139, '| 表达六维的当前值 | 表达基线 |'],
  ['初始化清单.md', 140, '| `cache_attention` | 空 / 中性 |'],
  ['初始化清单.md', 262, '**它不是"初始化的最后一步",是一个可重复调用的机制。**'],
  ['初始化清单.md', 264, '**理由:它至少有两个调用者 ——**'],
  ['初始化清单.md', 268, '| **初始化** | 第 0 秒:把当前值写成基线值 |'],
  ['初始化清单.md', 269, '| **[熔断](术语表.md) `safe_breaker`** | 它会让**表达六维取基线** —— 那就是同一个动作 |'],
  ['初始化清单.md', 271, '**所以它应当写进 [三部分架构](三部分架构.md) 的**缓存那一层**,而不是藏在初始化里。**'],
  ['初始化清单.md', 281, '**⇒ 所以形式是:本节的定界代码块就是唯一一份。实现人 `parse` 它,不要"转写"成第二份。**'],
  ['角色初始化.md', 120, '# 三、六个子任务'],
  ['角色初始化.md', 127, '| **四** | **映射表** | 证据 | 29 项 | ⚠️ **依赖理论库** |'],
  ['角色初始化.md', 451, '| **映射表** | ❌ 未建(部分卡在理论库) |'],
  ['角色初始化.md', 456, '> **任务二是纯结构,不依赖理论库,而且它一确定,任务一和任务四的形状就都清楚了。**'],
  ['app/reports/design-code-pending-master.md', 87, 'L95︱P｜§3.3 四类记忆库初值｜src/'],
  ['app/reports/design-code-pending-master.md', 88, 'L190~L202︱N｜§5.1 核心记忆表为空｜src/'],
  ['app/reports/design-code-pending-master.md', 88, 'L131·L266~L271︱P｜§3.4／§5.4'],
  ['app/reports/design-code-pending-master.md', 89, 'L386~L392︱N｜§六 本文状态：产物分几份待定、只剩两件事｜selfcheck/'],
  ['app/reports/design-code-pending-master.md', 90, 'L127︱N｜任务四 映射表（证据→29 项数值）｜/'],
];
const files = new Map();
for (const [rel, line, quote] of CITE) {
  if (!files.has(rel)) files.set(rel, asset(rel));
  const text = files.get(rel)[line - 1];
  if (text === undefined || !norm(text).includes(norm(quote))) {
    fails.push(`Q:${rel} L${line} 未含引文「${quote.slice(0, 24)}」`);
  }
}
notes.push(`Q1 引用逐字面命中 ${CITE.length - fails.filter((f) => f.startsWith('Q:')).length}/${CITE.length}`);
// 负控制（对引用比对器本身）：改一个字的引文必须**不**命中
if (norm(asset('初始化清单.md')[97]).includes(norm('她没有明天'))) fails.push('Q:负控制失效——改字引文竟命中');
else notes.push('PASS Q-nc 改字引文（她没有明天）⇒ 不命中（比对器会红）');

if (fails.length > 0) {
  console.error(`[check-miss-init6] failed=${fails.length}`);
  for (const f of fails) console.error(`FAIL ${f}`);
  process.exit(1);
}
console.log(notes.join('\n'));
console.log(`[check-miss-init6] failed=0（断言 ${notes.filter((n) => n.startsWith('PASS')).length} 条负控制真报错）`);
