#!/usr/bin/env node
/**
 * app/selfcheck/check-miss-init3.mjs —— 未见211·初始化/日记(第三组)机检(单进程;只读)
 *
 * 被测＝源件三件(直接读源 `.ts`,不读 `dist`):`core/init/naming-gate.ts`／
 * `core/diary/emotion-backdrop.ts`／`core/diary/long-sleep.ts`。去型别用项目自带的 `typescript`
 * (`transpileModule`),不手写正则。
 * 每条改动 1 条正样本 ＋ 负控制(**在源码文本变异体上必须真报错／真变形**;不改形 ⇒ 判据无效 ⇒ 本检查红)。
 * 退出码:0 通过 · 1 有断言不通过 · 2 前置不满足。`--nc` ⇒ 只跑负控制(挖空后应「静默通过」)。
 */

import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(dirname(fileURLToPath(import.meta.url)));
const root = join(here, '..');
const ts = createRequire(import.meta.url)('typescript');

const SRC = {
  gate: join(root, 'src/core/init/naming-gate.ts'),
  backdrop: join(root, 'src/core/diary/emotion-backdrop.ts'),
  sleep: join(root, 'src/core/diary/long-sleep.ts'),
};

const fails = [];
const notes = [];

const load = async (path, mutate = (code) => code) => {
  let code;
  try {
    code = readFileSync(path, 'utf8');
  } catch (err) {
    console.error(`[check-miss-init3] 前置不满足:${err.message}`);
    process.exit(2);
  }
  const js = ts.transpileModule(mutate(code), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
  }).outputText;
  return import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}`);
};

// ── 负控制(挖空判据 ⇒ 该判据「静默通过」)────────────────────────────
const hole = (src, needle) => src.replace(needle, `${needle} && false`);
const NC = [
  {
    name: 'nc-根集',
    path: SRC.gate,
    mutate: (s) => hole(s, '!roots.includes(root)'),
    run: (m) => m.assertIdentifierConventions(['ghost_x'], ['aff', 'appr', 'emo', 'exp', 'percept'], ['ghost_x']),
  },
  {
    name: 'nc-登记出处',
    path: SRC.gate,
    mutate: (s) => hole(s, '!source.includes(id)'),
    run: (m) => m.assertIdentifierConventions(['aff_ghost'], ['aff'], []),
  },
  {
    name: 'nc-情绪词表',
    path: SRC.backdrop,
    mutate: (s) => hole(s, '!WRITING_TONE_NAMES.includes(row.tone)'),
    run: (m) => m.assertBackdropTable([{ tone: '不存在的情绪', after: '平静', mechanism: '宣泄' }]),
  },
  {
    name: 'nc-补写窗口',
    path: SRC.sleep,
    mutate: (s) => hole(s, '!Number.isInteger(windowDays) || windowDays <= 0'),
    run: (m) => m.consolidateGapBackfill([], 0),
  },
];

if (process.argv.includes('--nc')) {
  let silent = 0;
  for (const c of NC) {
    try {
      c.run(await load(c.path, c.mutate));
      notes.push(`${c.name} ⇒ 挖空后**静默通过**(判据承重)`);
      silent += 1;
    } catch (err) {
      notes.push(`${c.name} ⇒ 挖空后仍报错(${String(err.message).slice(0, 36)})`);
    }
  }
  console.log(notes.join('\n'));
  console.log(`[check-miss-init3 --nc] 挖空后静默数=${silent}(期望 ${NC.length})`);
  process.exit(silent === NC.length ? 0 : 1);
}

const gate = await load(SRC.gate);
const backdrop = await load(SRC.backdrop);
const sleep = await load(SRC.sleep);

const expectThrow = (label, fn) => {
  try {
    fn();
    fails.push(`${label}:应当真报错,却静默通过`);
  } catch (err) {
    notes.push(`PASS ${label} ⇒ 真报错「${String(err.message).slice(0, 46)}」`);
  }
};

// I1:§5.5.3「三条不许」——根集内 + 有出处 + 唯一
const okIds = gate.assertRegisteredNames([
  { id: 'aff_intimacy', registeredAt: '术语表.md L203' },
  { id: 'emo_joy', registeredAt: '术语表.md L83' },
]);
notes.push(`I1 根集内标识符=${okIds.join('／')}(条数=${okIds.length});根集=${gate.BLOCK_IDENTIFIER_ROOTS.join('／')}`);
if (okIds.length !== 2) fails.push('I1:正样本标识符条数不符');
expectThrow('待处置-1 新开一套前缀(ghost_x)', () => gate.assertIdentifierConventions(['ghost_x'], gate.BLOCK_IDENTIFIER_ROOTS, ['ghost_x']));
expectThrow('待处置-2 追不到出处(不登只造名)', () => gate.assertRegisteredNames([{ id: 'aff_ghost' }]));
expectThrow('待处置-2b 标识符重复', () => gate.assertIdentifierConventions(['aff_intimacy', 'aff_intimacy'], gate.BLOCK_IDENTIFIER_ROOTS, ['aff_intimacy']));
expectThrow('待处置-2c 根集为空(等于新开一套)', () => gate.assertIdentifierConventions([], [], []));
expectThrow('待处置-2d 传字符串(会被逐字迭代⇒判据落空)', () => gate.assertIdentifierConventions('aff_intimacy', gate.BLOCK_IDENTIFIER_ROOTS, ['aff_intimacy']));

// I2:§9.7 分流表形态(三条分支:宣泄／整理／确认)
const table = [
  { tone: '愤怒', after: '唤醒下降 → 平静', mechanism: '宣泄' },
  { tone: '悲伤', after: '情绪更清晰(维度更明确)', mechanism: '整理' },
  { tone: '喜悦', after: '略微加强(被记录下来更确凿)', mechanism: '确认' },
];
const hit = backdrop.backdropFor('愤怒', table);
notes.push(`I2 分流=${table.map((r) => `${r.tone}→${r.mechanism}`).join('／')};愤怒⇒${hit.mechanism}`);
if (hit.mechanism !== '宣泄') fails.push('I2:愤怒应落「宣泄」');
expectThrow('待处置-3 发明情绪名(不存在的情绪)', () => backdrop.backdropFor('不存在的情绪', table));
expectThrow('待处置-3b 同一条情绪列两遍', () => backdrop.assertBackdropTable([...table, { tone: '愤怒', after: 'x', mechanism: '整理' }]));

// I3:补写超过窗口 ⇒ 收成一篇「长眠」
const gap = ['2024-11-01', '2024-11-02', '2024-11-03', '2024-11-04'];
const out = sleep.consolidateGapBackfill(gap, 2);
notes.push(`I3 窗口=2 ⇒ 静默日=${out.silentDates.length};长眠收成=${out.consolidatedDates.length}篇;longSleep=${out.longSleep}`);
if (out.silentDates.length !== 2) fails.push('I3:窗口内逐日展开条数不符');
if (out.consolidatedDates.length !== 2 || out.longSleep !== true) fails.push('I3:超过窗口应走长眠那一支');
const inside = sleep.consolidateGapBackfill(gap.slice(0, 2), 2);
if (inside.longSleep !== false || inside.consolidatedDates.length !== 0) fails.push('I3:未超过窗口不该走长眠');
expectThrow('待处置-4 窗口未给(0)', () => sleep.consolidateGapBackfill(gap, 0));
expectThrow('待处置-4b 缺口日子乱序/重复', () => sleep.consolidateGapBackfill(['2024-11-02', '2024-11-01'], 1));

if (fails.length > 0) {
  console.error(`[check-miss-init3] failed=${fails.length}`);
  for (const f of fails) console.error(`FAIL ${f}`);
  process.exit(1);
}
console.log(notes.join('\n'));
console.log('[check-miss-init3] failed=0(断言+负控制全过)');
