#!/usr/bin/env node
/**
 * check-miss-world4.mjs —— **未见211·世界（第四组）机检**
 *
 * 被测对象＝`app/src/core/world/{percept-outputs,state-classes,stateless-read}.ts`
 * （**直读源件**：node 类型擦除；本单**不建 dist** —— 按本批约束由 `rebuild-gate4` 统一重建）。
 * 零写操作／零子进程 ⇒ 总闸不跳过它。
 * 负控制：把 `MISS_WORLD4_SRC` 指向沙盒副本（`_tmp/miss-world4/sandbox/`）即可复跑同一组判据
 * （驱动器 `_tmp/miss-world4/run-nc.mjs` 负责注入）。
 */

import { readFileSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const here = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const appRoot = path.resolve(here, '..');
const wsRoot = path.resolve(appRoot, '..');
const sandboxed = Boolean(process.env.MISS_WORLD4_SRC);
const srcRoot = sandboxed ? path.resolve(process.env.MISS_WORLD4_SRC) : path.join(appRoot, 'src', 'core', 'world');

const NEW_FILES = ['percept-outputs.ts', 'state-classes.ts', 'stateless-read.ts'];
const NEW_NAMES = [
  'PERCEPT_OUTPUTS', 'PERCEPT_OUTPUT_COUNT', 'PERCEPT_SOURCES', 'PERCEPT_OUTPUT_SOURCES',
  'BOUNDARY_SOURCE_RULE', 'PerceptOutputError', 'assertPerceptOutputs', 'assertPerceptSource',
  'WORLD_STATE_CLASSES', 'WORLD_STATE_CLASS_COUNT', 'SEQUENCED_CLASS', 'WORLD_SEQ_FIELD',
  'SEQ_RULE', 'WorldStateClassError', 'assertWorldStateClasses', 'assertSequencedEvent',
  'WORLD_CURSOR_FIELD', 'SOLE_WRITE', 'CURSOR_HOME', 'STATELESS_RULE', 'BOTH_HOLD_RULE',
  'StatelessReaderError', 'assertStatelessReader', 'StatelessReader',
];

const results = [];
const check = (id, fn) => {
  try {
    const note = fn();
    results.push({ id, ok: true, note: note === undefined ? '' : String(note) });
  } catch (error) {
    results.push({ id, ok: false, note: String(error && error.message ? error.message : error) });
  }
};
const assert = (cond, msg) => { if (!cond) throw new Error(msg); };
const mustThrow = (fn, needle) => {
  try { fn(); } catch (error) {
    const message = String(error && error.message ? error.message : error);
    assert(message.includes(needle), `抛了但文案不含「${needle}」：${message}`);
    return message.slice(0, 40);
  }
  throw new Error(`预期真抛，但没有抛（缺「${needle}」）`);
};
const srcText = (name) => readFileSync(path.join(srcRoot, name), 'utf8');
const codeLines = (name) => srcText(name).split('\n').filter((l) => !/^\s*(\*|\/\*|\/\/)/.test(l));
const assetLine = (file, n) => (readFileSync(path.join(wsRoot, file), 'utf8').split('\n')[n - 1] ?? '');
const pin = (file, n, needle) => {
  const line = assetLine(file, n);
  assert(line.includes(needle), `${file}:${String(n)} 不含「${needle}」，该行实读「${line.slice(0, 70)}」`);
  return '';
};

const percept = await import(pathToFileURL(path.join(srcRoot, 'percept-outputs.ts')).href);
const classes = await import(pathToFileURL(path.join(srcRoot, 'state-classes.ts')).href);
const stateless = await import(pathToFileURL(path.join(srcRoot, 'stateless-read.ts')).href);

const FIVE = ['调制信号', '环境描述', '一条可被注意到的变化', '一条"她注意到什么"', 'percept_denied'];
const FOUR = ['天气', '时段', '潮汐 / 月相', '事件'];

// ── A 世界系统 §2.3 感知层产出恰五项 ＋ 来源分档 ─────────────────────────
check('A1 五项逐字同序', () => {
  const got = [...percept.PERCEPT_OUTPUTS];
  assert(JSON.stringify(got) === JSON.stringify(FIVE), `读得 ${JSON.stringify(got)}`);
  assert(percept.PERCEPT_OUTPUT_COUNT === 5, `计数＝${String(percept.PERCEPT_OUTPUT_COUNT)}`);
  assert([...percept.PERCEPT_OUTPUT_SOURCES].length === 5, '来源表条数≠5');
  return `5 项／来源 5 条`;
});
check('A2 合法五项 ⇒ 不抛', () => { percept.assertPerceptOutputs(FIVE); return ''; });
check('A3 少一项 ⇒ 真抛（L107「五项」）', () => mustThrow(
  () => percept.assertPerceptOutputs(FIVE.slice(0, 4)), '五项'));
check('A4 次序颠倒 ⇒ 真抛', () => mustThrow(
  () => percept.assertPerceptOutputs([...FIVE].reverse()), '第 1 项应为'));
check('A5 改名 ⇒ 真抛', () => mustThrow(
  () => percept.assertPerceptOutputs(['调制信号', '环境描述', '一条可被注意到的变化', '一条"她注意到什么"', '被拒绝']), '第 5 项应为'));
check('A6 最后一项来源＝次元壁，其余＝世界（L130）', () => {
  for (const name of FIVE.slice(0, 4)) percept.assertPerceptSource(name, '世界');
  percept.assertPerceptSource('percept_denied', '次元壁');
  return '4 世界 ＋ 1 次元壁';
});
check('A7 把 percept_denied 记成「世界」来源 ⇒ 真抛', () => mustThrow(
  () => percept.assertPerceptSource('percept_denied', '世界'), '来源应为「次元壁」'));
check('A8 未知产出名 ⇒ 真抛', () => mustThrow(
  () => percept.assertPerceptSource('不存在', '世界'), '未知产出名'));
check('A9 资产原样句在位（世界系统.md:107/120/122/126/127/130）', () => {
  pin('世界系统.md', 107, '产出一共**五项**');
  pin('世界系统.md', 120, '**调制信号**(见 2.4)');
  pin('世界系统.md', 122, '**潮汐 / 月相**');
  pin('世界系统.md', 126, '**事件序号**');
  pin('世界系统.md', 127, '**边界拒绝**(次元壁拒绝后)');
  pin('世界系统.md', 130, '边界拒绝来自次元壁,不是来自世界');
  return '6/6';
});

// ── B 世界系统 §2.3 世界状态读四类 ＋ 事件含序号 ────────────────────────
check('B1 四类逐字同序', () => {
  const got = [...classes.WORLD_STATE_CLASSES];
  assert(JSON.stringify(got) === JSON.stringify(FOUR), `读得 ${JSON.stringify(got)}`);
  assert(classes.WORLD_STATE_CLASS_COUNT === 4, `计数＝${String(classes.WORLD_STATE_CLASS_COUNT)}`);
  return `4 类`;
});
check('B2 合法四类 ⇒ 不抛', () => { classes.assertWorldStateClasses(FOUR); return ''; });
check('B3 多一类（拆开潮汐／月相）⇒ 真抛', () => mustThrow(
  () => classes.assertWorldStateClasses(['天气', '时段', '潮汐', '月相', '事件']), '四类'));
check('B4 少一类 ⇒ 真抛', () => mustThrow(
  () => classes.assertWorldStateClasses(FOUR.slice(0, 3)), '四类'));
check('B5 事件缺 world_seq ⇒ 真抛（L106／L241）', () => mustThrow(
  () => classes.assertSequencedEvent({ at: 0 }), '必须含「world_seq」'));
check('B6 world_seq 非整数 ⇒ 真抛', () => mustThrow(
  () => classes.assertSequencedEvent({ world_seq: 1.5 }), '须为整数'));
check('B7 合法事件 ⇒ 不抛，且带序号者＝「事件」（L106「事件(含序号)」）', () => {
  classes.assertSequencedEvent({ world_seq: 0, at: 0 });
  classes.assertSequencedEvent({ world_seq: 7 });
  assert(classes.SEQUENCED_CLASS === '事件', `SEQUENCED_CLASS＝${classes.SEQUENCED_CLASS}`);
  assert(classes.WORLD_SEQ_FIELD === 'world_seq', `WORLD_SEQ_FIELD＝${classes.WORLD_SEQ_FIELD}`);
  return 'world_seq 0／7';
});
check('B8 资产原样句在位（世界系统.md:106/123/241）', () => {
  pin('世界系统.md', 106, '**天气、时段、潮汐 / 月相、事件(含序号)**四类');
  pin('世界系统.md', 123, '正在发生的');
  pin('世界系统.md', 241, '世界事件带「单调递增序号」world_seq');
  return '3/3';
});

// ── C 世界系统 §2.6 无状态层 ＋ 游标归缓存 ─────────────────────────────
check('C1 读面＝{readCursor} ⇒ 不抛', () => {
  stateless.assertStatelessReader({ readCursor: () => null });
  stateless.assertStatelessReader({ readCursor: () => 3 });
  return '2/2';
});
check('C2 字段名不是 readCursor ⇒ 真抛', () => mustThrow(
  () => stateless.assertStatelessReader({ cursor: () => null }), 'readCursor'));
check('C3 多一个字段（持有量）⇒ 真抛（L264「不持有任何量」）', () => mustThrow(
  () => stateless.assertStatelessReader({ readCursor: () => null, attention: 'x' }), '不持有任何量'));
check('C4 容器形字段 ⇒ 真抛', () => mustThrow(
  () => stateless.assertStatelessReader({ readCursor: () => null, container: [] }), '容器'));
check('C5 空对象 ⇒ 真抛', () => mustThrow(() => stateless.assertStatelessReader({}), 'readCursor'));
check('C6 归位：游标名／唯一写／存放处（L253／L255／L260）', () => {
  assert(stateless.WORLD_CURSOR_FIELD === 'cache_world_cursor', `游标名＝${stateless.WORLD_CURSOR_FIELD}`);
  assert(stateless.SOLE_WRITE === stateless.WORLD_CURSOR_FIELD, 'SOLE_WRITE≠游标名');
  assert(stateless.CURSOR_HOME.includes('缓存数据'), `存放处＝${stateless.CURSOR_HOME}`);
  assert(stateless.STATELESS_RULE.includes('不持有任何量'), 'STATELESS_RULE 文案不符');
  return '游标名／唯一写／存放处 3/3';
});
check('C7 资产原样句在位（世界系统.md:244/255/260/263/264）', () => {
  pin('世界系统.md', 244, '感知层读 cache_world_cursor(上次读到的序号)');
  pin('世界系统.md', 255, '它是感知层**唯一的写**');
  pin('世界系统.md', 260, '不是感知层的内部状态');
  pin('世界系统.md', 263, '同时成立');
  pin('世界系统.md', 264, '无状态说的是**它不持有任何量**');
  return '5/5';
});

// ── D 件内卫生／不重复 ────────────────────────────────────────────────
check('D1 三件零 import（自足）', () => {
  for (const file of NEW_FILES) {
    const text = srcText(file);
    assert(!/^\s*import\s/m.test(text), `${file} 出现 import`);
    assert(!text.includes("from '"), `${file} 出现 from '…'`);
  }
  return '3/3';
});
check('D2 新增导出名在 app/src 内只有一处定义', () => {
  if (sandboxed) return '沙盒模式（跳过全局重名扫描）';
  const hits = new Map();
  const walk = (dir) => {
    for (const entry of readdirSync(dir)) {
      const full = path.join(dir, entry);
      if (statSync(full).isDirectory()) walk(full);
      else if (entry.endsWith('.ts')) {
        const text = readFileSync(full, 'utf8');
        for (const name of NEW_NAMES) {
          const re = new RegExp(`^export (?:const|function|class|interface|type) ${name}\\b`, 'm');
          if (re.test(text)) hits.set(name, [...(hits.get(name) ?? []), path.relative(appRoot, full)]);
        }
      }
    }
  };
  walk(path.join(appRoot, 'src'));
  for (const name of NEW_NAMES) {
    const where = hits.get(name) ?? [];
    assert(where.length === 1 && NEW_FILES.some((f) => where[0].endsWith(f)), `${name} 定义处＝${JSON.stringify(where)}`);
  }
  return `${String(NEW_NAMES.length)} 名 × 各 1 处`;
});
check('D3 三件代码行不含任何周期／概率数值（取值类不落）', () => {
  const banned = ['29.5', '6 小时', '35', '25', '5%', '0.05'];
  for (const file of NEW_FILES) {
    for (const line of codeLines(file)) {
      for (const token of banned) {
        const isLineRef = /世界系统\.md:\d+/.test(line) || /:\d{2,3}[`／／]/.test(line);
        if (isLineRef) continue;
        assert(!line.includes(token), `${file} 代码行出现取值类记号「${token}」`);
      }
    }
  }
  return '3 件 × 6 记号（行号引用行豁免）';
});

const failed = results.filter((r) => !r.ok);
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'} ${r.id}${r.note ? ` — ${r.note}` : ''}`);
console.log(`[check-miss-world4] total=${String(results.length)} failed=${String(failed.length)}`);
process.exit(failed.length === 0 ? 0 : 1);
