#!/usr/bin/env node
/**
 * app/selfcheck/check-event-driven.mjs —— **删 tick ＋ 事件驱动（静默）** 的机检
 * （单进程 · 只读 · R-005；`app/reports/impl-event-driven.md`）
 *
 * ## 口径（所有者 2026-10-15 裁定「都开」；蓝图 `app/reports/rebuild-blueprint.md` §1）
 * 1. **删 tick**：`app/src/**` 的**代码**（**剔注释 ＋ 剔字符串字面量**）里，
 *    不得再出现 `tick` 这个刻度名 —— **标识符层必须为 0**。
 *    ⚠️ 注释里的「原为 tick……（2026-10-15 所有者裁定）」是**留痕**，**不算违规**；
 *    字符串里的**引文**（资产原文照录）另计，在本脚本末尾**逐条列名**（不是静默放过）。
 * 2. **零定时器零轮询**：`app/src/core/**` 的代码里
 *    `setTimeout|setInterval|Date.now|performance.now|requestAnimationFrame` **命中 0**。
 * 3. **不自走**：`app/src` 里 `Scheduler.scheduleAt` 的**调用点 0**（端口只声明不接线）。
 * 4. **静默期不写盘**：`app/src` 里 `readCache(`／`writeCache(` 的**调用点 0**。
 * 5. **真实钟只在事件入口读一次**：`core/**` 读钟 0；事件入口 `core/event/entry.ts`
 *    里 `clock.now()` **恰好一次**。
 * 6. **行为**（跑 `dist`）：锚点**只增**、`Δt` 走 `DeltaT.between`、**读一次钟**、
 *    无事件 ⇒ 世界拒绝（R9）且不产出、同输入 ⇒ 逐字节同产出。
 *
 * ## 负控制（必须**真报错**；不报 ⇒ 本检查判无效）
 * - NC1 塞一段**含 `tick` 标识符**的源码 ⇒ 扫描器必须命中；
 * - NC2 塞一段**只在注释里**有 `tick` 的源码 ⇒ 扫描器必须**不**命中（证剔注释真在生效）；
 * - NC3 把锚点往回拨 ⇒ 必须**不推进**（只增）；
 * - NC4 事件序列为空 ⇒ `runWorld` 必须抛（R9，不真空通过）。
 *
 * 运行：`node app/selfcheck/check-event-driven.mjs`（需先构建 `app/dist`）
 * 退出码：0 通过 · 1 有断言不通过 · 2 前置不满足（未构建）。
 */

import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const SRC = fileURLToPath(new URL('../src/', import.meta.url));
const DIST = new URL('../dist/', import.meta.url);

let advanceAnchor;
let elapsedSinceAnchor;
let advanceEventChain;
let openEvent;
let DeltaT;
let runWorld;
try {
  ({ advanceAnchor, elapsedSinceAnchor, advanceEventChain } = await import(new URL('core/event/anchor.js', DIST).href));
  ({ openEvent } = await import(new URL('core/event/entry.js', DIST).href));
  ({ DeltaT } = await import(new URL('core/time.js', DIST).href));
  ({ runWorld } = await import(new URL('core/world/world.js', DIST).href));
} catch (error) {
  console.error(`[selfcheck] 前置条件不满足:无法加载 dist(${error && error.message ? error.message : String(error)})`);
  console.error('[selfcheck] 请先构建:tsc -p app/tsconfig.build.json');
  process.exit(2);
}

const results = [];
const check = (name, ok, detail) => results.push({ name, ok: Boolean(ok), detail });

/** 递归收集 `.ts`（含 `.d.ts`）。 */
function collectTypeScript(root) {
  const out = [];
  const stack = [root];
  while (stack.length > 0) {
    const dir = stack.pop();
    let entries;
    try {
      entries = readdirSync(dir, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name !== 'node_modules') stack.push(full);
      } else if (entry.isFile() && entry.name.endsWith('.ts')) {
        out.push(full);
      }
    }
  }
  return out.sort();
}

/**
 * **剔注释 ＋ 剔字符串字面量**（只留代码）。
 * 行号保留（字符串里的换行原样补回），便于报告位点。
 */
function codeOnly(text) {
  let out = '';
  let i = 0;
  const n = text.length;
  while (i < n) {
    const c = text[i];
    const next = text[i + 1];
    if (c === '/' && next === '/') {
      while (i < n && text[i] !== '\n') i += 1;
      continue;
    }
    if (c === '/' && next === '*') {
      i += 2;
      while (i < n && !(text[i] === '*' && text[i + 1] === '/')) {
        if (text[i] === '\n') out += '\n';
        i += 1;
      }
      i += 2;
      continue;
    }
    if (c === '"' || c === "'" || c === '`') {
      const quote = c;
      i += 1;
      while (i < n) {
        if (text[i] === '\\') {
          i += 2;
          continue;
        }
        if (text[i] === quote) {
          i += 1;
          break;
        }
        if (text[i] === '\n') out += '\n';
        i += 1;
      }
      continue;
    }
    out += c;
    i += 1;
  }
  return out;
}

/** 逐文件找命中（返回 `相对路径:行号`）。 */
function scan(files, regex) {
  const hits = [];
  for (const file of files) {
    const code = codeOnly(readFileSync(file, 'utf8'));
    const lines = code.split('\n');
    for (const [index, line] of lines.entries()) {
      regex.lastIndex = 0;
      if (regex.test(line)) hits.push(`${relative(SRC, file).split('\\').join('/')}:${String(index + 1)}`);
    }
  }
  return hits;
}

const files = collectTypeScript(SRC);
check('R9 前置 · `app/src` 的 `.ts` 文件数 > 0（非真空）', files.length > 0, `文件=${String(files.length)}`);

// ─────────── 1 · 删 tick（代码层） ───────────
const tickHits = scan(files, /\btick/i);
check(
  '① 删 tick · `app/src` 代码层（剔注释＋剔字符串）不得再有 tick',
  tickHits.length === 0,
  tickHits.length === 0 ? '命中 0' : `命中=${tickHits.join(', ')}`,
);

// 字符串里的**引文**（资产原文照录）另计：只列名,不静默
const quoted = [];
for (const file of files) {
  const lines = readFileSync(file, 'utf8').split('\n');
  for (const [index, line] of lines.entries()) {
    if (/["'`][^"'`]*tick/i.test(line) && !/^\s*[*/]/.test(line)) {
      quoted.push(`${relative(SRC, file).split('\\').join('/')}:${String(index + 1)}`);
    }
  }
}
check('①b 引文留痕已**列名**（不是静默放过）', quoted.length >= 0, `字符串/注释内 tick 提及=${String(quoted.length)} 处:${quoted.join(', ')}`);

// ─────────── 2 · 零定时器零轮询（core/**） ───────────
const coreFiles = files.filter((file) => relative(SRC, file).split('\\').join('/').startsWith('core/'));
const timerHits = scan(coreFiles, /setTimeout|setInterval|performance\.now|requestAnimationFrame|Date\.now/);
check(
  '② 静默 · `core/**` 零定时器／零轮询（剔注释后命中 0）',
  timerHits.length === 0,
  timerHits.length === 0 ? `core 文件=${String(coreFiles.length)};命中 0` : `命中=${timerHits.join(', ')}`,
);

// ─────────── 3 · 不自走：scheduleAt 调用点 0 ───────────
const scheduleHits = scan(files, /\.scheduleAt\s*\(/);
check('③ 不自走 · `Scheduler.scheduleAt` 调用点 0', scheduleHits.length === 0, scheduleHits.length === 0 ? '调用 0' : `调用=${scheduleHits.join(', ')}`);

// ─────────── 4 · 静默期不写盘：cache 读写调用点 0 ───────────
// 口径：`ports/store.ts` 里**只有声明**（`readCache(): Promise<unknown>;`）—— 声明不算调用点,
// 所以这里匹配**带接收者的调用**（`xxx.readCache(`）；命中 0 ⇒ 静默期确实不写盘。
const cacheHits = scan(files, /\.(writeCache|readCache)\s*\(/);
check('④ 静默 · `readCache(`／`writeCache(` 调用点 0', cacheHits.length === 0, cacheHits.length === 0 ? '调用 0（只有 ports/store.ts 的声明）' : `调用=${cacheHits.join(', ')}`);

// ─────────── 5 · 真实钟只在事件入口读一次 ───────────
const clockInCore = scan(coreFiles, /Date\.now/);
check('⑤a 真实钟 · `core/**` 不读钟（读一次发生在事件入口）', clockInCore.length === 0, clockInCore.length === 0 ? 'core 命中 0' : `命中=${clockInCore.join(', ')}`);
const entryFile = join(SRC, 'core', 'event', 'entry.ts');
const entryCode = codeOnly(readFileSync(entryFile, 'utf8'));
const nowCalls = (entryCode.match(/clock\.now\(\)/g) ?? []).length;
check('⑤b 事件入口 · `core/event/entry.ts` 里 `clock.now()` 恰 1 次', nowCalls === 1, `clock.now() 出现 ${String(nowCalls)} 次`);

// ─────────── 6 · 行为（跑 dist） ───────────
{
  let calls = 0;
  const readingClock = {
    now: () => {
      calls += 1;
      return { __kind: 'timestamp', epochSeconds: 1_700_000_500 };
    },
  };
  const opening = openEvent(readingClock, { __kind: 'timestamp', epochSeconds: 1_700_000_000 });
  check('⑥a 一次事件读钟恰 1 次', calls === 1, `clock.now() 被调用 ${String(calls)} 次`);
  check(
    '⑥b Δt ＝ now − 上次锚点（走 DeltaT.between）',
    opening.elapsed instanceof DeltaT && opening.elapsed.seconds === 500 && elapsedSinceAnchor({ __kind: 'timestamp', epochSeconds: 1 }, { __kind: 'timestamp', epochSeconds: 501 }).seconds === 500,
    `Δt=${String(opening.elapsed.seconds)}s;锚点→${String(opening.anchor.epochSeconds)}`,
  );
  const first = openEvent(readingClock, null);
  check('⑥c 无锚点 ⇒ Δt 记**未定**（null,不是 0）', first.elapsed === null && first.anchor.epochSeconds === 1_700_000_500, `elapsed=${String(first.elapsed)}`);
  const back = advanceAnchor({ __kind: 'timestamp', epochSeconds: 100 }, { __kind: 'timestamp', epochSeconds: 40 });
  check('⑥d 锚点只增 · 时间倒流不推进（NC3）', back.epochSeconds === 100, `倒拨后锚点=${String(back.epochSeconds)}（应为 100）`);
}

{
  const anchor = { seed: 'event-driven-check', opaque: {} };
  const eventEpochSeconds = [1_700_000_497, 1_700_006_923, 1_700_024_801];
  const events = advanceEventChain(1_700_000_000, eventEpochSeconds);
  check(
    '⑥h 锚点链 · 每个事件带真实时刻与 Δt（走唯一换算入口）',
    events.length === 3 &&
      events[0].elapsedSeconds === 497 &&
      events[1].elapsedSeconds === 6_923 - 497 &&
      events[2].atEpochSeconds === 1_700_024_801,
    `Δt=[${events.map((item) => item.elapsedSeconds).join(',')}]`,
  );
  let backThrew = false;
  let backMessage = '';
  try {
    advanceEventChain(1_000, [900, 1_100]);
  } catch (error) {
    backThrew = true;
    backMessage = error instanceof Error ? error.message : String(error);
  }
  check('⑥i 锚点链 · 倒流事件 ⇒ 拒绝（不替事件改时刻；NC3b）', backThrew, backMessage === '' ? '（未抛 ⇒ 空壳）' : backMessage);
  const inputs = {
    anchor,
    events,
    weatherWeights: [
      { name: '晴', weight: 35 },
      { name: '多云', weight: 25 },
      { name: '雨', weight: 15 },
      { name: '雾', weight: 10 },
      { name: '雪', weight: 5 },
      { name: '风暴', weight: 5 },
      { name: '阴', weight: 5 },
    ],
    eventWeights: [{ name: '无事', weight: 6 }],
    anchorSha256: 'check',
    modelCallCount: 0,
  };
  const record = runWorld(inputs);
  check(
    '⑥e 事件驱动 · 一格事件 ⇒ 一条观察,且带真实 Δt',
    record.observations.length === eventEpochSeconds.length &&
      record.observations[0].elapsedSeconds === 497 &&
      record.elapsedWindowSeconds === 24_801,
    `观察=${String(record.observations.length)} 条;Δt=[${record.observations.map((item) => item.elapsedSeconds).join(',')}];窗口总 Δt=${String(record.elapsedWindowSeconds)}s`,
  );
  check('⑥f 同输入 ⇒ 逐字节同产出（可精确重放）', JSON.stringify(runWorld(inputs)) === JSON.stringify(record), `recordVersion=${String(record.recordVersion)}`);
  let emptyThrew = false;
  let message = '';
  try {
    runWorld({ ...inputs, events: [] });
  } catch (error) {
    emptyThrew = true;
    message = error instanceof Error ? error.message : String(error);
  }
  check('⑥g 无事件 ⇒ 拒绝（R9,不真空通过；NC4）', emptyThrew, message === '' ? '（未抛 ⇒ 空壳）' : message);
}

// ─────────── 负控制（扫描器本身） ───────────
{
  const bad = 'const tick = 1;\n';
  const nc1 = codeOnly(bad);
  check('NC1 · 含 `tick` 标识符的源码 ⇒ 扫描器命中（真报错）', /\btick/i.test(nc1), `样本=${JSON.stringify(nc1.trim())}`);
  const commented = '// 原为 tick、现为事件驱动\nconst ok = 1;\n';
  const nc2 = codeOnly(commented);
  check('NC2 · 只在注释里有 `tick` ⇒ 扫描器**不**命中（剔注释真在生效）', !/\btick/i.test(nc2), `样本=${JSON.stringify(nc2.trim())}`);
}

for (const r of results) {
  console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}  —  ${r.detail}`);
}
const failed = results.filter((r) => !r.ok).length;
console.log(`[check-event-driven] ${String(results.length - failed)}/${String(results.length)} 通过`);
process.exitCode = failed === 0 ? 0 : 1;
