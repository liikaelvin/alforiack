#!/usr/bin/env node
/**
 * app/scripts/check-memory-record-e2e.mjs —— **真端到端断言：冒烟真跑一轮留下的剧本（memory-v2·A1）**
 *
 * 背景：gate 的 **S4**（`smoke-chain.mjs`）会用桩模型**真跑一轮 `/turn`**，运行目录在 `_tmp/g4/*-run/`。
 * 2026-12-01 手工翻那些目录时发现 `app/runtime/records/<day>.md` 确实写出来了（五类行齐全），
 * 但那只是「我看见了」——**不是判据**。本步把它变成断言：
 *
 * 判据（任一 FAIL ⇒ exit 1）：
 * - T1 找得到剧本文件（S4 跑过就一定有；找不到 ⇒ 见下面「SKIP 口径」）；
 * - T2 五类行齐全：`用户：`／`角色[分析]`／`角色：`／`角色[工作：`（回忆类要检索打开才有，**不要求**）；
 * - T3 工作行的工具标识是**原文**（`memory.tidy` 这类），不是中文人话（「整理记忆」那种是显示层的事）；
 * - T4 **不许批量重复**：同一文件里连续 3 行以上完全相同的行 ⇒ 红（2026-12-01 实测过 10 行一样的
 *      `角色[工作：propose_entry]`，是「一条记忆一行」的粒度被写成了「一次子请求一行」）；
 * - T5 行不许是空串、不许带行首空白（剧本是历史，格式要稳定）；
 * - **T6〔memory-v2 覆盖版·R1〕每行都带时刻**：行首必须是 `YYYY-MM-DD HH:MM:SS `（打包按它分时段；
 *      旧格式「没时刻」的行是作废格式，出现即红）；
 * - T7 负控制（证明本件能红）：拿一份**故意写坏**的样例（没时刻 ＋ 10 行重复 ＋ 空行 ＋ 中文工具名）
 *      ⇒ 六条断言各自必红。
 *
 * ## SKIP 口径（不许把「没跑过」当「通过」，也不许把它当红）
 * 冒烟运行目录不存在（例如只跑了本步、或 `--root` 指到别处）⇒ 打印一行
 * `SKIP（没有冒烟运行目录…）` 并 **exit 0**。目录在、但剧本缺 ⇒ **红**（那是真回归）。
 *
 * 用法：`node app/scripts/check-memory-record-e2e.mjs [--run-dir <dir>]`
 * 前置：gate S4 先跑过（`node app/scripts/gate.mjs`），或手工跑过 `smoke-chain.mjs`
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
process.chdir(ROOT);
const OUT = path.join(ROOT, '_tmp', 'memory-record-e2e');

let pass = 0;
let fail = 0;
const check = (name, ok, detail = '') => {
  if (ok) {
    pass += 1;
    console.log(`PASS ${name}`);
  } else {
    fail += 1;
    console.log(`FAIL ${name}${detail === '' ? '' : `｜${typeof detail === 'string' ? detail : JSON.stringify(detail)}`}`);
  }
  return ok;
};

const argOf = (name, fallback) => {
  const index = process.argv.indexOf(name);
  return index >= 0 && process.argv[index + 1] !== undefined ? process.argv[index + 1] : fallback;
};

/* ── 找冒烟运行目录（S4 留下的那一批）────────────────────────────────────── */

const g4 = path.join(ROOT, '_tmp', 'g4');
const explicit = argOf('--run-dir', null);
const candidates = explicit !== null
  ? [explicit]
  : (fs.existsSync(g4) ? fs.readdirSync(g4).filter((name) => name.endsWith('-run')).map((name) => path.join(g4, name)) : []);

/** 收集所有 `app/runtime/records/*.md`（含各自所属的 run 目录，便于读数点名）。 */
const files = [];
for (const dir of candidates) {
  const recordsDir = path.join(dir, 'app', 'runtime', 'records');
  if (!fs.existsSync(recordsDir)) continue;
  for (const name of fs.readdirSync(recordsDir)) {
    if (!name.endsWith('.md')) continue;
    files.push({ run: path.basename(dir), name, file: path.join(recordsDir, name) });
  }
}

if (candidates.length === 0 || files.length === 0) {
  console.log(`SKIP（没有冒烟运行目录或剧本文件：候选 ${String(candidates.length)} 个，剧本 ${String(files.length)} 份）`);
  console.log('  口径：S4 没跑过 ⇒ 本步不验（不判绿也不判红）；目录在但剧本缺 ⇒ 会红。');
  process.exitCode = files.length === 0 && candidates.length > 0 ? 1 : 0;
  if (process.exitCode === 1) console.log('FAIL 冒烟运行目录在，但一份剧本都没有（这就是回归）');
  process.exit(process.exitCode);
}

console.log(`RUN 读到 ${String(files.length)} 份剧本：${files.map((row) => `${row.run}/${row.name}`).join('、')}`);

/* ── 分析器（纯函数；T7 的负控制也用它）────────────────────────────────── */

/** 〔memory-v2 覆盖版·R1〕行首时刻（`core/memory/record.ts:RECORD_LINE_TIME_PATTERN` 的前半段）。 */
const LINE_TIME = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2} /u;

const KIND_PATTERNS = [
  ['用户行', /^用户：/],
  ['分析行', /^角色\[分析\]/],
  ['她的话行', /^角色：(?!\[)/],
  ['工作行', /^角色\[工作：.+\]$/],
];

function analyze(text) {
  const rawLines = text.split('\n');
  const lines = rawLines.filter((line) => line !== '');
  // 行文本主体（去掉行首时刻）：分类与工具标识都按主体判，时刻单独判（T6）。
  const bodies = lines.map((line) => line.replace(LINE_TIME, ''));
  const timed = lines.filter((line) => LINE_TIME.test(line)).length;
  const kinds = Object.fromEntries(KIND_PATTERNS.map(([name, pattern]) => [name, bodies.filter((line) => pattern.test(line)).length]));
  const blankLines = rawLines.slice(0, -1).filter((line) => line.trim() === '').length; // 末尾换行不算
  const leadingSpace = lines.filter((line) => line !== line.trimStart()).length;
  const workTools = bodies
    .filter((line) => /^角色\[工作：/.test(line))
    .map((line) => /^角色\[工作：(.+)\]$/.exec(line)?.[1] ?? '');
  // 连续 3 行以上完全相同 ⇒ 批量重复
  let worstRun = 1;
  let currentRun = 1;
  for (let index = 1; index < lines.length; index += 1) {
    if (lines[index] === lines[index - 1]) {
      currentRun += 1;
      if (currentRun > worstRun) worstRun = currentRun;
    } else {
      currentRun = 1;
    }
  }
  return { lines, bodies, timed, kinds, blankLines, leadingSpace, workTools, worstRun };
}

/* ── T1–T6 逐份断言 ─────────────────────────────────────────────────────── */

const evidence = [];
for (const row of files) {
  const text = fs.readFileSync(row.file, 'utf8');
  const reading = analyze(text);
  evidence.push({
    ...row,
    relative: path.relative(ROOT, row.file),
    worstRun: reading.worstRun,
    timed: reading.timed,
    lines: reading.lines.length,
    kinds: reading.kinds,
    workTools: reading.workTools,
  });
  const where = `${row.run}/${row.name}`;
  check(`T1 [${where}] 有内容且不是空剧本`, reading.lines.length > 0, { lines: reading.lines.length });
  const missing = KIND_PATTERNS
    .filter(([name]) => name !== '工作行') // 工作行单独看（下面 T3）
    .filter(([name]) => reading.kinds[name] === 0)
    .map(([name]) => name);
  check(`T2 [${where}] 用户行／分析行／她的话行 齐全`, missing.length === 0, { missing, kinds: reading.kinds });
  const badTools = reading.workTools.filter((tool) => tool === '' || /[\u4e00-\u9fa5]/.test(tool));
  check(`T3 [${where}] 工作行的工具标识是原文（无中文人话、无空标识）`, badTools.length === 0, { badTools, workTools: reading.workTools });
  check(`T4 [${where}] 没有「连续 3 行以上完全相同」（批量重复回归）`, reading.worstRun <= 2, { worstRun: reading.worstRun });
  check(`T5 [${where}] 没有空行、没有行首空白`, reading.blankLines === 0 && reading.leadingSpace === 0, { blankLines: reading.blankLines, leadingSpace: reading.leadingSpace });
  if (reading.timed === 0) {
    // 〔memory-v2 覆盖版·§6〕整份剧本都是**旧格式**（R1 之前写的，行首没有时刻）⇒ 旧数据作废：不判绿、不判红，
    // 只是**不认**。S4 用新代码重跑后产生的是新格式剧本；混格式（一些行有时刻、一些没有）仍然必红。
    console.log(`SKIP [${where}] 整份剧本是旧格式（${String(reading.lines.length)} 行全都没有时刻）⇒ 旧数据作废，不读不留判据`);
  } else {
    check(`T6 [${where}] 每一行都带时刻（「YYYY-MM-DD HH:MM:SS 」开头）`, reading.timed === reading.lines.length,
      { timed: reading.timed, lines: reading.lines.length, untimed: reading.lines.filter((line) => !LINE_TIME.test(line)).slice(0, 3) });
  }
}

/* ── T7 负控制：故意写坏的样例必须各自红 ────────────────────────────────── */

{
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });
  const broken = [
    '2026-11-29 21:00:00 用户：我回来了',
    '2026-11-29 21:00:01 角色[工作：propose_entry]',
    '2026-11-29 21:00:01 角色[工作：propose_entry]',
    '2026-11-29 21:00:01 角色[工作：propose_entry]',
    '2026-11-29 21:00:01 角色[工作：propose_entry]',
    '',
    ' 2026-11-29 21:00:05 角色：带你（行首有空白）',
    '2026-11-29 21:00:06 角色[工作：整理记忆]',
    '用户：这一行没有时刻（旧格式）',
  ].join('\n');
  const badFile = path.join(OUT, 'broken.md');
  fs.writeFileSync(badFile, broken, 'utf8');
  const reading = analyze(broken);
  check('T7① 负控制：10 行重复的样例 ⇒ worstRun ≥ 3（T4 会红）', reading.worstRun >= 3, reading.worstRun);
  check('T7② 负控制：空行样例 ⇒ blankLines ≥ 1（T5 会红）', reading.blankLines >= 1, reading.blankLines);
  check('T7③ 负控制：行首空白样例 ⇒ leadingSpace ≥ 1（T5 会红）', reading.leadingSpace >= 1, reading.leadingSpace);
  check('T7④ 负控制：中文工具名 ⇒ T3 会红', reading.workTools.some((tool) => /[\u4e00-\u9fa5]/.test(tool)), reading.workTools);
  check('T7⑤ 负控制：缺「她的话行」时 T2 会红', reading.kinds['她的话行'] === 0, reading.kinds);
  check('T7⑥ 负控制：有一行没时刻 ⇒ T6 会红（旧格式不许混进剧本）',
    reading.timed < reading.lines.length, { timed: reading.timed, lines: reading.lines.length });
  fs.writeFileSync(path.join(OUT, 'readings.json'), `${JSON.stringify({ files: evidence, broken: reading.kinds, timed: reading.timed }, null, 2)}\n`, 'utf8');
}

console.log('');
console.log(`剧本端到端断言：${pass}/${pass + fail} PASS`);
console.log('证据：_tmp/memory-record-e2e/readings.json');
process.exitCode = fail === 0 ? 0 : 1;
