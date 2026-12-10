#!/usr/bin/env node
/**
 * app/selfcheck/check-miss-sense.mjs —— **未见211·感知与评价** 的机检（单进程、零 spawn、只读）
 *
 * ## 判据与出处（**引用逐字对齐**：行号指向的必须是原句所在行；空行／别句一律判错）
 * - **SN-0｜引用在位**：13 条「文件＋行号＋原样句」逐条回查（资产＝工作区根 `.md`）。
 *   本批第一单的判据就是「行号＋原样句」，故引用本身进机检，并有**负控制 C**（把行号指到空行必须 FAIL）。
 * - **SN-1｜感知层读角色状态只有两项**：`世界系统.md` L137／L143／L144／L106 ⇒
 *   只读面**恰两类**（感情四维＋`cache_attention`）、感情四维 id 全在权威 id 表内、写面＝0（只读）。
 * - **SN-2｜「表现」按量类型分派三类**：`定义层.md` L217／L223–L225／L231–L233 ⇒ 三行判据表在场。
 * - **SN-3｜§六 验收条件**：`定义层.md` L747「每一个状态变量,都必须有可观察的表现」⇒
 *   缺表现的变量**原样列出并真抛**；本桶导出面**零写入口**。
 *
 * ## 负控制（**弄坏必转 FAIL**；只改文本或喂坏入参，不动原件）
 * A 只读面加第三项 ⇒ SN-1 FAIL｜B 判据「有人读」改「无人读」⇒ SN-2 FAIL｜
 * C 引用行号指到空行／别句 ⇒ SN-0 FAIL｜D 跑 **dist 真实现**：正常不抛、坏入参必抛两类错误。
 *
 * 退出码：0 全过 · 1 有断言失败／负控制未报错 · 2 前置不满足。
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const APP = fileURLToPath(new URL('../../', import.meta.url));
const WS = fileURLToPath(new URL('../../../', import.meta.url));
const CORE = join(APP, 'src/core/perceive');

/** 13 条引用：`[文件（工作区根相对）, 行号, 原样句]`。 */
const CITATIONS = [
  ['世界系统.md', 106, '**它只读两样东西:时钟 + 世界状态。**'],
  ['世界系统.md', 137, '## 2.3.1 它读角色状态的**只有两项**'],
  ['世界系统.md', 143, '| **感情四维**(焦虑 / 渴望 / 承诺 / 回避) | 折算**主观时长** |'],
  ['世界系统.md', 144, '| **注意力焦点** `cache_attention` | 决定**她注意到什么** |'],
  ['定义层.md', 217, '### 「表现」这个槽位名**被重载了三次**'],
  ['定义层.md', 223, '| **注入的**(情绪 / 感情 / 表达 / 注意力) | **给模型的指导** —— 高了低了该往哪走 | **AI** |'],
  ['定义层.md', 224, '| **派生的**(VAD / 依恋安全 / 关系阶段) | **它被谁读** —— 没有消费者就是装饰 | **代码** |'],
  ['定义层.md', 225, '| **观测的**(`obs_`) | **可检查的行为** —— 怎么判定 | **人** |'],
  ['定义层.md', 231, '| 注入 | **推不出来**(见本节) |'],
  ['定义层.md', 232, '| 派生 | **有人读**(派生量与动力学 1.4) |'],
  ['定义层.md', 233, '| 观测 | **可计数 / 可二分**(术语表 L5) |'],
  ['定义层.md', 743, '# 六、这一层带来的一个验收条件'],
  ['定义层.md', 747, '> **每一个状态变量,都必须有可观察的表现。**'],
];

const text = (path) => readFileSync(path, 'utf8');
/** 引用是否在位：该行**非空**且**含**原样句（首尾空白忽略）。 */
const citationOk = (file, line, sentence) => {
  const row = text(join(WS, file)).split(/\r?\n/)[line - 1];
  return typeof row === 'string' && row.trim() !== '' && row.includes(sentence);
};
const citationReport = (cites) => cites.filter(([file, line, sentence]) => !citationOk(file, line, sentence)).map(([file, line]) => `${file}:${String(line)}`);

const readRows = (source) => [...source.matchAll(/kind:\s*'([a-z-]+)'/gu)].map((m) => m[1]);
const criterionRows = (source) => [...source.matchAll(/\{ className: '([^']+)', meaning: '([^']+)', reader: '([^']+)', criterion: '([^']+)' \}/gu)]
  .map((m) => [m[1], m[2], m[3], m[4]]);
const affectionNames = (source) => [...source.matchAll(/authoritativeId\('([^']+)'\)/gu)].map((m) => m[1]);
const authorityNames = (source) => new Set([...source.matchAll(/\{ id: '[^']+', name: '([^']+)'/gu)].map((m) => m[1]));
const exportWriteEntries = (source) => [...source.matchAll(/^export (?:async )?function\s+(\w*(?:write|save|commit|update|set|put|append|create|delete|remove)\w*)/gmu)].map((m) => m[1]);

let files;
try {
  files = {
    reads: text(join(CORE, 'character-reads.ts')),
    manifest: text(join(CORE, 'manifestation.ts')),
    index: text(join(CORE, 'index.ts')),
    authority: text(join(APP, 'src/core/id-authority.ts')),
  };
} catch (error) {
  console.error(`[check-miss-sense] 前置不满足：读不到写域内源码 — ${String(error?.message ?? error)}`);
  process.exit(2);
}

/** ── 判据（同一函数喂不同文本 ⇒ 负控制复用） ── */
const rule0 = (cites) => {
  const bad = citationReport(cites);
  return [bad.length === 0, `引用在位=${String(cites.length - bad.length)}/${String(cites.length)};不在位=[${bad.join(' ')}]`];
};
const rule1 = (reads, authority) => {
  const kinds = readRows(reads);
  const names = affectionNames(reads);
  const known = authorityNames(authority);
  const twoKinds = kinds.length === 2 && new Set(kinds).size === 2 && kinds.includes('affection-four') && kinds.includes('attention-focus');
  const fourIds = names.length === 4 && new Set(names).size === 4 && names.every((name) => known.has(name));
  const readOnly = /export const PERCEPT_CHARACTER_WRITES: readonly string\[\] = \[\]/u.test(reads);
  const ok = twoKinds && fourIds && readOnly;
  return [ok, `只读面类=[${kinds.join(',')}](应恰两类);感情四维名=[${names.join(',')}](4 个且都在权威表内=${String(fourIds)});只读(写面=0)=${String(readOnly)}`];
};
const rule2 = (manifest) => {
  const rows = criterionRows(manifest);
  const want = [['注入', 'AI', '推不出来'], ['派生', '代码', '有人读'], ['观测', '人', '可计数 / 可二分']];
  const ok = rows.length === 3 && want.every(([cls, reader, criterion]) => rows.some((row) => row[0] === cls && row[2] === reader && row[3] === criterion));
  return [ok, `三类行数=${String(rows.length)};逐行=${rows.map((row) => `${row[0]}→${row[2]}/${row[3]}`).join(' | ')}`];
};
const rule3 = (manifest, index, reads) => {
  const throws = /export function assertEveryStateVariableHasManifestation\(/u.test(manifest) && /没有可观察表现/u.test(manifest);
  const writes = exportWriteEntries(manifest).concat(exportWriteEntries(index), exportWriteEntries(reads));
  const ok = throws && writes.length === 0;
  return [ok, `缺表现即真抛=${String(throws)};本桶导出写入口=${String(writes.length)}${writes.length > 0 ? `(${writes.join(',')})` : ''}`];
};

const hit = (cites, reads, manifest) => [
  rule0(cites), rule1(reads, files.authority), rule2(manifest), rule3(manifest, files.index, reads),
].map(([ok, detail], i) => ({ id: `SN-${String(i)}`, ok: Boolean(ok), detail }));

const official = hit(CITATIONS, files.reads, files.manifest);

/** ── 负控制 A／B（改文本）＋ C（引用行号错位） ── */
const ncAReads = files.reads.replace(
  "asset: '世界系统.md L144' },",
  "asset: '世界系统.md L144' }, { kind: 'extra-noise', ids: [], asset: 'x' },",
);
const ncBManifest = files.manifest.replace("criterion: '有人读'", "criterion: '无人读'");
const ncCCites = CITATIONS.map((row) => (row[1] === 137 ? [row[0], 136, row[2]] : row));
const breaks = [
  ['A 只读面加第三项 ⇒ SN-1', ncAReads !== files.reads, hit(CITATIONS, ncAReads, files.manifest)[1]],
  ['B 判据「有人读」改「无人读」⇒ SN-2', ncBManifest !== files.manifest, hit(CITATIONS, files.reads, ncBManifest)[2]],
  ['C 引用行号 137 改指 136（空行）⇒ SN-0', true, hit(ncCCites, files.reads, files.manifest)[0]],
];

const results = official.map((item) => ({ label: `${item.id} 正式判据`, ok: item.ok, detail: item.detail }));
for (const [label, changed, rule] of breaks) {
  results.push({ label: `负控制 ${label}`, ok: changed && rule.ok === false, detail: `坏文本已改动=${String(changed)};该判据=${rule.ok ? '仍 PASS(负控制无效)' : 'FAIL(有效)'} — ${rule.detail}` });
}

/** ── 负控制 D：**跑 dist 真实现**（不是扫文本） ── */
const probe = (fn) => {
  try { return { error: null, value: fn() }; } catch (error) { return { error: error instanceof Error ? error.name : '(非 Error)', value: null }; }
};
let dist = null;
let note;
try {
  dist = await import(new URL('../../dist/core/perceive/index.js', import.meta.url).href);
  note = 'dist 在场';
} catch (error) {
  note = `dist 缺席（先跑 tsc -p app/tsconfig.build.json）: ${String(error?.message ?? error).slice(0, 60)}`;
}
{
  const vars = ['emo_joy', 'aff_longing'];
  const filled = [{ id: 'emo_joy', className: '注入' }, { id: 'aff_longing', className: '派生' }];
  const noop = { error: null, value: null };
  const good = dist === null ? noop : probe(() => dist.assertCharacterReads());
  const extra = dist === null ? noop : probe(() => dist.assertCharacterReads([...dist.PERCEPT_CHARACTER_READS, { kind: 'attention-focus', ids: ['x'], asset: 'x' }]));
  const missing = dist === null ? noop : probe(() => dist.assertCharacterReads([...dist.PERCEPT_CHARACTER_READS].slice(0, 1)));
  const criteria = dist === null ? noop : probe(() => dist.assertManifestationCriteria());
  const everyOk = dist === null ? noop : probe(() => dist.assertEveryStateVariableHasManifestation(vars, filled));
  const everyBad = dist === null ? noop : probe(() => dist.assertEveryStateVariableHasManifestation(vars, [filled[0]]));
  const badClass = dist === null ? noop : probe(() => dist.assertEveryStateVariableHasManifestation(vars, [{ id: 'emo_joy', className: '第四类' }]));
  results.push({
    label: 'D 真实现：正常不抛、多一项/缺一项/坏量类型必抛',
    ok: dist !== null && good.error === null && good.value === 2 && extra.error === 'PerceptionReadError' && missing.error === 'PerceptionReadError' &&
      criteria.error === null && criteria.value === 3 && everyOk.error === null && everyOk.value === 2 &&
      everyBad.error === 'ManifestationError' && badClass.error === 'ManifestationError',
    detail: dist === null ? note
      : `只读面=${String(good.value)}项(${String(good.error)});多一项=${String(extra.error)};缺一项=${String(missing.error)};三类表=${String(criteria.value)}行;§六正常=${String(everyOk.value)};§六缺一条=${String(everyBad.error)};坏量类型=${String(badClass.error)}`,
  });
}

for (const item of results) console.log(`${item.ok ? 'PASS' : 'FAIL'} ${item.label} — ${item.detail.replace(/\s+/gu, ' ').slice(0, 300)}`);
const failed = results.filter((item) => !item.ok).length;
console.log(`[check-miss-sense] ${String(results.length - failed)}/${String(results.length)} passed`);
process.exit(failed === 0 ? 0 : 1);
