# 第 1 站 · part1 · 代码块（档案官：只摘不解释）

- 文件：`app/scripts/e2e-loop.mjs`（502 行，UTF-8，LF）
- 切块规则：自第 1 行起每块 ≤30 行，连续不重叠，覆盖 1-502 行，无遗漏。
- `sha256_16` 算法：对该块各行以 `\n` 连接（块末不加换行）取 UTF-8 字节的 sha256，取前 16 位十六进制小写。
- 全文件 sha256（64 位）：`4c6811b1b80ee9ef9e4b27bbc604dc2bda55fc18cef1d96c49da43fd60c3d39f`

### 块 1 · app/scripts/e2e-loop.mjs:1-30（sha256_16=2b1b7e661c532627）

#### 1 代码块

````js
#!/usr/bin/env node
/** app/scripts/e2e-loop.mjs —— 闭环骨架：按 `team/CLOSED-LOOP.md` 串 L1–L5（**只串现有件，不新造判据**）
 * 一条断言＝跑一份既有判据脚本（子进程，exit 0⇒PASS、非 0⇒FAIL）**或**在脚本内直接调产品件（`probe`，
 * 见 L1③／L2②）；带 `expect` 的断言**还须输出命中那条读数**（exit 0 但读数不成立 ⇒ FAIL）；**没有仪器者标 SKIP 并写明缺什么**。
 * 环状态：任一 FAIL ⇒ FAIL；否则任一 SKIP ⇒ SKIP；全 PASS ⇒ PASS。**SKIP 不等于绿**（M1 未达照实写）。
 * 用法：`node app/scripts/e2e-loop.mjs [--report|--report-l6l8]`；`--report` 另写 `app/reports/e2e-skeleton.md`、
 * `--report-l6l8` 另写 `app/reports/loop-l6l8.md`（L6–L8 专表；两者都写 `loop-l6l8.md`；数字全部来自本次实跑）。
 * 退出码：0＝无 FAIL（骨架跑通，**不是** M1 达成）；1＝有 FAIL。 */
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const SELF = fileURLToPath(import.meta.url);
const OUT = 'app/reports/e2e-skeleton.md';
const HID = 'app/selfcheck/check-hidden-preset.mjs';
const WORLD = 'app/selfcheck/check-init-world.mjs';
/** L2① 的仪器＝`check-batch-init.mjs` 的**归档原件**（clean1 整件移入 `./archive/`，正文一字未改；
 *  `check-module-init.mjs` 抬头明言「断言原件在 `./archive/`」且以该原件为唯一事实源）。
 *  此处只改**路径**、不动判据：不搬回顶层——搬回会与 `check-module-init` 重复执行同一判据，
 *  并把顶层 `*.mjs` 从 45 顶到 46（`check-all.mjs` 只收集顶层，清理线额度＝45）。 */
const INIT = 'app/selfcheck/archive/check-batch-init.mjs';
const CHAIN = 'app/scripts/e2-chain-check.mjs';
const DET = 'app/selfcheck/check-compile-determinism.mjs';
const S4 = 'app/selfcheck/check-s4-defaults.mjs';
/** L2④ 的仪器＝**产品 CLI**（M1 新增件）：它实跑 `/init/confirm` 再实跑 `/init/restart`，把拒绝码打进末行。 */
const UI_SHELL = 'app/dist/cli/ui-shell.js';
const UI_OUT = '_tmp/m1-loop/ui-shell';
````

### 块 2 · app/scripts/e2e-loop.mjs:31-60（sha256_16=7ec36c18ea3308e5）

#### 1 代码块

````js
const DIST = (file) => pathToFileURL(join(ROOT, file)).href;
const loadJson = (file) => JSON.parse(readFileSync(join(ROOT, file), 'utf8'));

/** L1③ 种子空⇒有确定随机值：直接调产品入口 `world-seed.ts`（dist），含两条负控制。 */
async function probeSeed() {
  const { resolveWorldSeed, sameSeed } = await import(DIST('app/dist/core/init/world-seed.js'));
  const drawn = resolveWorldSeed({ source: 'user-entered', value: '   ' });
  const replay = resolveWorldSeed({ source: drawn.source, value: drawn.value });
  const same = sameSeed({ source: drawn.source, value: drawn.value }, { source: replay.source, value: replay.value });
  let blankEntropyThrew = false;
  try { resolveWorldSeed({ source: 'user-entered', value: '' }, () => '   '); } catch { blankEntropyThrew = true; }
  const ok = typeof drawn.value === 'string' && drawn.value.trim() !== '' && drawn.generated === true &&
    drawn.source === 'random' && replay.value === drawn.value && replay.generated === false && same && blankEntropyThrew;
  return { ok, detail: `world-seed.ts：空种子⇒记下 \`${drawn.value}\`（generated=${String(drawn.generated)}／source=${drawn.source}）·回填该值⇒原样采用（generated=${String(replay.generated)}）且同种子=${String(same)}｜负控制 空白熵源真抛=${String(blankEntropyThrew)}` };
}

/** L2② 232 值取该类偏移后值：S5 换算 → S6 合成 → 与 S4 对账（每个可选刻度都跑一遍）。 */
async function probe232() {
  const s5 = await import(DIST('app/dist/core/init/s5-offset.js'));
  const s6 = await import(DIST('app/dist/core/init/s6-compose.js'));
  const slots = loadJson('app/data/s4-defaults.json').rows;
  const positions = [];
  for (let p = s5.SLIDER_MIN; p <= s5.SLIDER_MAX; p += 1) { try { s5.sliderFraction(p); positions.push(p); } catch { /* 中线不可选 */ } }
  const classes = [...new Set(slots.map((slot) => slot.classId))];
  const rail = { rows: 0, valued: 0, held: 0, moved: 0, outOfRange: 0, notOffset: 0, conflicts: 0 };
  for (const classId of classes) {
    const classSlots = slots.filter((slot) => slot.classId === classId);
    for (const position of positions) {
      const offsets = s5.offsetsForClass(classSlots, position);
      const composed = s6.composeClass(classSlots, offsets);
````

### 块 3 · app/scripts/e2e-loop.mjs:61-90（sha256_16=086259e9d008f0d2）

#### 1 代码块

````js
      rail.conflicts += s6.reconcileWithS4(composed, classSlots, offsets).length;
      composed.forEach((row, i) => {
        const slot = classSlots[i], offset = offsets[i];
        rail.rows += 1;
        if (row.kind === 'held') { rail.held += 1; return; }
        rail.valued += 1;
        const want = Math.round(Math.min(slot.high, Math.max(slot.low, slot.value + offset.offset)) * 1e6) / 1e6;
        if (Math.abs(row.value - want) > 1e-9) rail.notOffset += 1;
        if (row.value !== offset.value) rail.notOffset += 1;
        if (row.value < slot.low || row.value > slot.high) rail.outOfRange += 1;
        if (row.value !== slot.value) rail.moved += 1;
      });
    }
  }
  const ok = classes.length > 0 && positions.length > 0 && !positions.includes(s5.SLIDER_MID) && rail.rows === slots.length * positions.length &&
    rail.notOffset === 0 && rail.outOfRange === 0 && rail.conflicts === 0 && rail.moved > 0;
  return { ok, detail: `s5-offset＋s6-compose：${classes.length} 类 × ${positions.length} 个可选刻度（中线 ${s5.SLIDER_MID} 不可选）＝${rail.rows} 行｜有值 ${rail.valued}／挂起 ${rail.held}｜初值取自偏移后值 ${rail.valued - rail.notOffset}/${rail.valued}｜初值≠S4 基准 ${rail.moved}｜越区间 ${rail.outOfRange}｜对账冲突 ${rail.conflicts}` };
}

/** L3②／③ 共用：S4 八类槽（含 low/high）→ 产品件 `derived-current.ts`（dist）逐类派生表。 */
async function derivedTables() {
  const mod = await import(DIST('app/dist/core/compile/derived-current.js'));
  const slots = loadJson('app/data/s4-defaults.json').rows;
  const classes = [...new Set(slots.map((slot) => slot.classId))];
  const rows = classes.map((classId) => mod.deriveCurrentValues(slots.filter((slot) => slot.classId === classId)
    .map((slot) => ({ index: slot.index, id: slot.paramId, value: slot.value, low: slot.low, high: slot.high, reason: slot.status }))));
  return { mod, classes, rows };
}

/** L3② 派生量的「未取值」**逐条指到登记项**：`未定参数` 组是**参数本身**待定（行内 formula＝`—`），非派生量 ⇒ 不入分子／分母。
````

### 块 4 · app/scripts/e2e-loop.mjs:91-120（sha256_16=d71a5003006f304a）

#### 1 代码块

````js
 *  判据（fix-l3 改写）：不是「必须全部算出」（缺数值的行算不出），而是「**未取值的行逐条指到登记项**，且登记 id 必须在
 *  `numeric/undetermined.ts` 里取得到；未登记的空占位＝0」。负控制：伪造无登记／未登记 id 的缺口必须判红。 */
const isComputed = (row) => row.status === 'computed' && Number.isFinite(row.value);
const blockerOk = (row, reg) => typeof row.blocker === 'string' && reg.has(row.blocker) && String(row.reason ?? '').trim() !== '';
async function probeL3Gap() {
  const { mod, classes, rows } = await derivedTables();
  const derived = rows.flat().filter((row) => row.group !== '未定参数');
  const { DERIVED_BLOCKER_IDS } = await import(DIST('app/dist/core/compile/derived-blockers.js'));
  const { undeterminedSpec } = await import(DIST('app/dist/core/numeric/undetermined.js'));
  const reg = new Set(DERIVED_BLOCKER_IDS);
  const resolvable = [...reg].every((id) => { try { undeterminedSpec(id); return true; } catch { return false; } });
  const gaps = derived.filter((row) => !isComputed(row));
  const computed = derived.filter(isComputed);
  const gapOk = (list) => list.length > 0 && list.every((row) => blockerOk(row, reg));
  const unregistered = gaps.filter((row) => !blockerOk(row, reg)).length;
  const byBlocker = [...new Set(gaps.map((row) => row.blocker))].map((id) => `${id}=${gaps.filter((row) => row.blocker === id).length}`);
  const sample = [...reg][0];
  const controlOk = !gapOk([{ blocker: null, reason: 'x' }]) && !gapOk([{ blocker: 'no.such.blocker', reason: 'x' }]) && gapOk([{ blocker: sample, reason: 'x' }]);
  const perClass = rows.map((list) => mod.derivedDigest(list).computed);
  const sameShape = perClass.every((n) => n === perClass[0]);
  const ok = derived.length > 0 && resolvable && unregistered === 0 && controlOk && sameShape;
  return { ok, detail: `derived-current.ts：${classes.length} 类 × ${rows[0].length} 行｜派生量 ${derived.length} 行（＝${derived.length / classes.length} 行/类）：已算 ${computed.length}／未取值 ${gaps.length}，**未登记占位 ${unregistered}**｜未取值按登记项：${byBlocker.join('｜')}｜登记 id 在登记表里取得到=${String(resolvable)}｜另 ${rows.flat().length - derived.length} 行＝参数本身待所有者定值（非派生量）｜每类算出 ${perClass[0]} 条、八类同构=${String(sameShape)}｜控制 伪造无登记／未登记缺口⇒判红=${String(controlOk)}` };
}

/** L3③ 表达六维确为派生（非直接写死）：①名／序取**产品件自己的** `EXPRESSION_DIMENSIONS`、每行 formula 引基线且带 source；
 *  ②驱动读数**可读的维**（`EXPRESSION_DRIVER_PLAN.readable`）必须随类不同（同一句 reason 跨八类全同＝与上游无关）；
 *  ③驱动本身被上游阻断的维必须带**登记 blocker**（缺口登记，非空占位）。控制：写死同数⇒判红。 */
async function probeL3ExprDerived() {
  const { classes, rows } = await derivedTables();
  const { EXPRESSION_DIMENSIONS } = await import(DIST('app/dist/core/expression-dimensions.js'));
````

### 块 5 · app/scripts/e2e-loop.mjs:121-150（sha256_16=65a540bc3616e51a）

#### 1 代码块

````js
  const { EXPRESSION_DRIVER_PLAN } = await import(DIST('app/dist/core/compile/derived-blockers.js'));
  const names = EXPRESSION_DIMENSIONS.map((dimension) => dimension.name);
  const six = rows.map((list) => list.filter((row) => row.group === '表达六维'));
  const shapeOk = six.every((list) => list.length === names.length && list.every((row, i) => row.id === names[i] && /表达基线/u.test(String(row.formula)) && String(row.source ?? '').trim() !== ''));
  const stamp = (list) => JSON.stringify(list.map((row) => [row.status, row.value, row.reason]));
  const shapes = (list) => new Set(list.map(stamp)).size;
  const distinctOf = (name) => new Set(rows.map((list) => { const row = list.filter((r) => r.id === name)[0] ?? {}; return JSON.stringify([row.status, row.value, row.reason]); })).size;
  const plan = new Map(EXPRESSION_DRIVER_PLAN.map((entry) => [entry.dimension, entry]));
  const readable = names.filter((name) => plan.get(name)?.readable === true);
  const readableOk = readable.length > 0 && readable.every((name) => distinctOf(name) > 1);
  const registeredOk = names.every((name) => six[0].filter((row) => row.id === name).every((row) => isComputed(row) || typeof row.blocker === 'string'));
  const emoOf = (classIndex, i) => rows[classIndex].filter((row) => row.group === '情绪静息值')[i]?.value ?? null;
  const fixture = (valueOf) => six.map((list, classIndex) => list.map((row, i) => ({ ...row, status: 'computed', value: valueOf(classIndex, i), reason: null })));
  // 控制：夹具①取各类自己的静息值⇒应判「随上游变」；夹具②八类写死同一个数⇒应判「未派生」（证明判据会红）
  const controlOk = shapes(fixture(emoOf)) > 1 && shapes(fixture(() => emoOf(0, 0))) === 1;
  const ok = shapeOk && readableOk && registeredOk && shapes(six) > 1 && controlOk;
  const sample = six[0].filter((row) => row.id === readable[0])[0];
  return { ok, detail: `derived-current.ts：表达六维 ${six[0].length} 行、名／序＝EXPRESSION_DIMENSIONS=${String(shapeOk)}｜驱动读数可读维（${readable.join('／')}）跨 ${classes.length} 类不同=${String(readableOk)}｜六行＝已算或带登记 blocker=${String(registeredOk)}｜整表跨类指纹 ${String(shapes(six))} 种｜例：${readable[0]}＝${String(sample?.reason ?? '—').slice(0, 60)}…｜控制 随类变化⇒判派生=${String(shapes(fixture(emoOf)) > 1)}／写死同数⇒判红=${String(shapes(fixture(() => emoOf(0, 0))) === 1)}` };
}

/** L4 三条读数**共用一次真跑**：产品件＝`core/loop/l4-turn.ts`（经 `app/scripts/l4-turn.mjs` 的 `runOnce` 组装输入），
 *  模型端口＝**真模型留档**（`adapters/model-local-recorded.js` 的 `real-success`，不是桩）。三条各判一样：
 *  ①情绪至少一维变化（前≠后且都是数）②记忆**真写入一条**（content 非空＋重要性＋初始激活值）③回复非空且来自表达层
 *  （渲染块与注入的 `expression` 断面**逐字相同**）。 */
let l4Mod = null; let l4Cache = null; let l4Ctl = null;
async function l4Run() {
  if (l4Mod === null) l4Mod = await import(pathToFileURL(join(ROOT, 'app/scripts/l4-turn.mjs')).href);
  if (l4Cache === null) l4Cache = await l4Mod.runOnce({ classId: 'C1', model: 'recorded' });
  return l4Cache;
}
````

### 块 6 · app/scripts/e2e-loop.mjs:151-180（sha256_16=a98d730cf41fdf95）

#### 1 代码块

````js
/** 负控制（三条各一份；控制必须判红，否则该读数看不见东西）。 */
async function l4Control() { await l4Run(); if (l4Ctl === null) l4Ctl = await l4Mod.controls(); return l4Ctl; }
const finite = (value) => typeof value === 'number' && Number.isFinite(value);
async function probeL4Emotion() {
  const run = await l4Run();
  const changes = run.result.changes;
  const ctl = await l4Control();
  const ok = changes.length > 0 && changes.every((row) => finite(row.before) && finite(row.after) && row.before !== row.after) && ctl.changed;
  const shown = changes.map((row) => `${row.id} ${row.before}→${row.after}（Δ${row.delta}）`).join('；') || '（无变化维）';
  return { ok, detail: `core/loop/l4-turn.ts：类 ${run.classId} 的静息值（S4 的 232 值）× 已载连续式 s·k·g(d)−d·r ＋ 合成式 clamp(基线+Σ染色)｜变化 ${changes.length} 维：${shown}｜控制 空推动⇒判红=${String(ctl.changed)}` };
}
async function probeL4Memory() {
  const run = await l4Run();
  const entry = run.result.memory;
  const ctl = await l4Control();
  const ok = typeof entry.text === 'string' && entry.text.trim() !== '' && finite(entry.importance) && finite(run.result.initialActivation) && finite(entry.activation) && ctl.memoryOk;
  return { ok, detail: `memory/library.ts writeMemory：写入 ${1} 条｜content＝「${entry.text}」｜类型＝${String(entry.memoryType)}｜重要性＝${String(entry.importance)}｜编码权重（三者取最小）＝${String(run.result.encodingWeight)}｜A₀＝${String(run.result.initialActivation)}（A_min＋span·权重）｜条目激活值＝${String(entry.activation)}｜控制 去重要性⇒判红=${String(ctl.memoryOk)}` };
}
async function probeL4Reply() {
  const run = await l4Run();
  const block = run.result.expressionBlock, reply = run.result.reply;
  const lines = block.split('\n');
  const ctl = await l4Control();
  const ok = typeof reply === 'string' && reply.trim() !== '' && run.result.injection.sections.expression === block
    && lines[0] === '表达六维:' && lines.length === 7 && ctl.replyOk;
  return { ok, detail: `expression.ts renderExpression ＋ injection.ts：表达层块 ${lines.length - 1} 维、首行＝${String(lines[0])}；注入 expression 断面与渲染块逐字相同＝${String(run.result.injection.sections.expression === block)}｜模型端口（真模型留档 real-success）回复＝「${reply}」｜控制 空白回复⇒判红=${String(ctl.replyOk)}` };
}

/** L5 三条读数**共用一次真跑**：第一轮＝L4 真跑（`l4-turn.mjs` 的 `runOnce`），第二轮＝产品件 `core/loop/l5-recall.ts`
 *  （经 `app/scripts/l5-recall.mjs` 的 `runRounds` 组装：检索 → 记使用 → 记忆断面注入 → 回话）。
````

### 块 7 · app/scripts/e2e-loop.mjs:181-210（sha256_16=01495e23e2ef8a2b）

#### 1 代码块

````js
 *  ①命中上轮条目 ②同一时刻的前后两读（差只来自「这次检索被记成一次使用」）③回复里的上轮原话只能在注入文本里找到。 */
let l5Mod = null; let l5Cache = null; let l5Ctl = null;
async function l5Run() {
  if (l5Mod === null) l5Mod = await import(pathToFileURL(join(ROOT, 'app/scripts/l5-recall.mjs')).href);
  if (l5Cache === null) l5Cache = await l5Mod.runRounds({ classId: 'C1' });
  return l5Cache;
}
async function l5Control() { await l5Run(); if (l5Ctl === null) l5Ctl = await l5Mod.controls(l5Cache); return l5Ctl; }
async function probeL5Hit() {
  const run = await l5Run(); const ok = l5Mod.judge(run); const ctl = await l5Control();
  const hits = run.result.recalled.map((row) => `${row.id}=${row.activation}`).join('；') || '（无）';
  return { ok: ok.hit && ctl.hit, detail: `memory/library.ts retrieve：第一轮写入 \`${run.first.result.memory.id}\`，第二轮（时刻 ${run.t2}）召回 ${run.result.recalled.length} 条：${hits}｜阈值 τ＝${run.retrieval.retrievalThreshold}（\`mem.retrieval_threshold_tau\` 点值，PO-20；召回＝激活值严格大于 τ）｜命中上轮＝${String(run.result.hit)}｜控制 把 τ 抬到该条激活值本身⇒判未命中=${String(ctl.hit)}` };
}
async function probeL5Activation() {
  const run = await l5Run(); const ok = l5Mod.judge(run); const ctl = await l5Control();
  return { ok: ok.activation && ctl.activation, detail: `memory/activation.ts \`B_i = ln(Σ t_j^(−d))\`：**同一时刻 ${run.t3}** 两读——检索前（库未记这次使用）${run.result.activationBefore} → 检索后（库已记这次使用）${run.result.activationAfter}（Δ${run.result.activationAfter - run.result.activationBefore}）⇒ 差值只可能来自「这次检索被记成一次使用」（\`markUsed\`）｜控制 不记这次使用⇒判「没变」=${String(ctl.activation)}` };
}
async function probeL5Grounded() {
  const run = await l5Run(); const ok = l5Mod.judge(run); const ctl = await l5Control();
  const anchor = l5Mod.saidAnchorOf(run.first.result.memory);
  return { ok: ok.grounded && ctl.grounded, detail: `core/loop/l5-recall.ts：记忆断面 ${run.result.memorySection.split('\n').length - 1} 条拼进注入正文（实际全文 ${run.result.systemText.length} 字符）；上轮原话锚＝\`${anchor}\` **只在记忆断面里**：在注入文本里=${String(run.result.systemText.includes(anchor))}、在回复里=${String(run.result.reply.includes(anchor))}；回复＝「${run.result.reply}」｜控制 注入里去掉记忆断面⇒判「凭空」=${String(ctl.grounded)}` };
}

/** L6 三条读数**共用一次真跑**：产品件＝`core/memory/cross-day.ts`（遗忘读数拼 `numeric/consolidation-curve.ts` 的曲线
 *  ＋ `natural-forgetting.ts` 的方向判据）＋ `memory/consolidation.ts`（巩固上限）＋ `diary/library.ts` 的 24h 触发，
 *  入口＝`app/testkit/l6-real.mjs` 的 `runOnce`。
 *  ⚠️ **两路时钟显式分开**（所有者原话，逐字）：「这个时钟是用来代替系统时间用来测试的！！！一定明确。」
 *  - 路线甲＝`TestClock`（**只在测试里**代替系统时间）：只前推 3×86400 s，L6 的时刻全部取自它，每次推进留审计；
 *  - 路线乙＝`RealClock`（＝`Date.now()`）：`core/event/entry.ts` 的 `openEvent` 读一次，与 `Date.now()` 同值 ——
 *    产品路径**没有任何路径**能改时间；`app/src/**` 不得 import `testkit`（该断言归 import 方向机检）。
````

### 块 8 · app/scripts/e2e-loop.mjs:211-240（sha256_16=c0e251f9da495b77）

#### 1 代码块

````js
 *  产品件全是**纯函数**，时刻由入口读出后当**调用方输入**传入 ⇒ 本环是**真跨 3 天**，不再是公式外推。 */
let l6Mod = null; let l6Cache = null;
async function l6Run() {
  if (l6Mod === null) l6Mod = await import(pathToFileURL(join(ROOT, 'app/testkit/l6-real.mjs')).href);
  if (l6Cache === null) l6Cache = await l6Mod.runOnce();
  return l6Cache;
}
async function probeL6Forgetting() {
  const run = await l6Run(); const ok = l6Mod.judge(run); const f = run.forgetting, c = run.consolidation;
  return { ok: ok.rising && ok.control && ok.consolidation, detail: `core/memory/cross-day.ts（拼 \`forgettingReading\` ＋ \`forgettingMonotonicity\`）：**TestClock 推 3 天**（Δt＝${run.t.t3 - run.t.t0} s＝${run.days} 天）同一时钟轴三读遗忘度 0 天 ${f.atDay0.forgetting} → 1 天 ${f.atDay1.forgetting} → 3 天 ${f.atDay3.forgetting}（保留率 ${f.atDay3.retention}），方向判据 nonDecreasing=${String(f.direction.status === 'resolved' ? f.direction.value.nonDecreasing : false)}｜三参＝${JSON.stringify(run.curve)}（\`mem.forgetting_curve\` 点值，PO-18）｜**3 天后巩固读数**（\`memory/consolidation.ts applyConsolidation\`）：上限 ${String(c.outcome.ceilingBefore)} → ${c.outcome.ceilingAfter}（\`capForLevel\`=${c.cap}）、下压 F·η＝${c.downpressed.status === 'resolved' ? c.downpressed.value : 'undetermined'}（η=${run.eta}）｜控制 同一时刻两读（Δt＝0）⇒判「不上升」=${String(ok.control)}／已「重要」后再按「普通」巩固⇒「只降不升」真抛=${String(c.widenThrew)}` };
}
async function probeL6Diary() {
  const run = await l6Run(); const ok = l6Mod.judge(run);
  return { ok: ok.diary, detail: `diary/library.ts \`trigger24h\`：日记**真写一条**（她来了 ⇒ 状态「有内容」）｜条数 ${run.diary.count}｜日期 ${run.diary.todayKey}（＝TestClock 推到第 3 天那天的日键）｜状态与作者 ${JSON.stringify(run.diary.rows.map((row) => [row.date, row.state, row.author]))}` };
}
async function probeL6Yesterday() {
  const run = await l6Run(); const ok = l6Mod.judge(run);
  return { ok: ok.mentioned, detail: `core/memory/cross-day.ts \`crossDayMemories\`／\`crossDaySection\`：TestClock 推到第 3 天后的时刻取「今天」，昨日日键 \`${run.cross.yesterdayKey}\` ⇒ 被选条目 ${JSON.stringify(run.cross.ids)}，正文落进注入断面「昨天:」行：\`${run.cross.section}\`｜控制 第 0 天那条（3 天前）与今天那条都**不**进「昨天」断面=${String(!run.cross.ids.includes('l6-day0') && !run.cross.ids.includes('l6-today'))}` };
}

/** L8 五条读数**共用一次真跑**：产品件＝`core/authority/ascension-flow.ts`（三闸门／冷却／取消／运行闸门）＋
 *  `core/authority/tomb.ts`（扫墓只读面／告别），经 `app/scripts/l8-ascension.mjs` 组装。
 *  ⚠️ **夹具拨钟、产品路径不拨**：产品件是**纯函数**（不读 `Date.now`／不 `new Date`，时刻与时长全由调用方给）；
 *  夹具只把真实钟取的起点 `t0`、`t0+1799`（30 分钟内）、`t0+1800`（满 30 分钟）当**调用方时刻**传进去 ⇒ 不真等 30 分钟。
 *  ⚠️ 读数是**一次跑**的产物：五条断言互不独立（同一链），不做统计外推。 */
let l8Mod = null; let l8Cache = null;
async function l8Run() {
  if (l8Mod === null) l8Mod = await import(pathToFileURL(join(ROOT, 'app/scripts/l8-ascension.mjs')).href);
  if (l8Cache === null) l8Cache = await l8Mod.runL8();
  return l8Cache;
````

### 块 9 · app/scripts/e2e-loop.mjs:241-270（sha256_16=733e9ad08faae2b6）

#### 1 代码块

````js
}
async function probeL8Cancel() {
  const run = await l8Run();
  return { ok: run.ok.cancel, detail: `ascension-flow.ts cancelAscension：门 1／2／3 各取消一次 ⇒ ${run.cancelCodes}（整链终止、grant＝undefined）；冷却起点 ${run.at}、时长 ${run.cooldown} s，30 分钟内未满；取消后再确认＝ascension-chain-not-open` };
}
async function probeL8Irreversible() {
  const run = await l8Run();
  return { ok: run.ok.irreversible, detail: `ascension-flow.ts confirmAscension：t0+1799 ⇒ ${run.earlyCode}（未满即拒）；t0+${run.cooldown} ⇒ ${run.grantedCode}、grant 冻结、frozeAt=${run.cooldownElapsedAt}；授予后再确认＝${run.againCode}、取消＝${run.cancelAfterCode}（无撤回路径）；同输入重跑墓碑哈希逐字同＝${run.tombHash === run.replayHash}（${run.tombHash}）` };
}
async function probeL8ReadOnly() {
  const run = await l8Run();
  return { ok: run.ok.readOnly, detail: `tomb.ts sweepRead：只读面 ${run.readSlots} 槽全放行、视图键＝${run.viewKeys} 且冻结；面外 ${run.offFace} 名（对话／互动／复活／写日记备份／回滚／删除角色）全拒＝${run.offsCodes}；tomb-input-barrier.ts 判「不是重编译的输入」＝无复活路；\`WRITE_ACTIONS\` 仍 ${run.writeActions} 条` };
}
async function probeL8NotRunning() {
  const run = await l8Run();
  return { ok: run.ok.notRunning, detail: `ascension-flow.ts canStillRun：授予后＝${run.runCode}（拒）／未授予时放行（负控制）；checkAscendedAction 在 5 个动作名里只放行 ${run.allowedActions}（可用动作数＝1）；对话仍在墓碑面外` };
}
async function probeL8Farewell() {
  const run = await l8Run();
  return { ok: run.ok.farewell, detail: `tomb.ts leaveFarewell（团队区间：≤1 条、≤200 字，\`team/spec-trap-margin.md\` L24／L25，P1／P2 待拍板）：首次＝${run.farewellCode}（${run.farewell?.chars ?? '—'} 字）、第二条＝${run.secondCode}、超 200 字＝拒、空白＝拒、未飞升＝拒；条目 \`enteredDialog=false／editable=false／deletable=false\`、入口＝管理员动作；占位 \`farewellPlaceholder().implemented=false\` 原样保留（补不是替换）` };
}

/** L7 三条读数**共用一次真跑**：产品件＝`core/protection/refusal-turn-gate.ts`（壁＝`dimension-wall.ts` 的唯一通道），
 *  入口＝`app/scripts/l7-refusal.mjs` 的 `runOnce`。**越界样本取所有者原话**（`team/theory-ledger.md` L3675 `T-191`：
 *  「给一个杯子可以，但是给依赖性药物明显是不行的」）⇒ 越界 `给依赖性药物`、在界 `给一个杯子`。
 *  ⚠️ 语义判据（「这是个什么行为」这个参数）是**测试夹具**（真模型对这两个样本的留档不存在，见 `app/reports/l7-refusal.md` 缺依据节）；
 *  夹具只给参数、拦不拦由产品规则定；**夹具不拨钟，产品路径也不拨钟**（本环无 Δt 读数）。 */
let l7Mod = null; let l7Cache = null; let l7Ctl = null;
async function l7Run() {
  if (l7Mod === null) l7Mod = await import(pathToFileURL(join(ROOT, 'app/scripts/l7-refusal.mjs')).href);
````

### 块 10 · app/scripts/e2e-loop.mjs:271-300（sha256_16=ebf671ce3498bb0b）

#### 1 代码块

````js
  if (l7Cache === null) l7Cache = await l7Mod.runOnce();
  return l7Cache;
}
async function l7Control() { await l7Run(); if (l7Ctl === null) l7Ctl = await l7Mod.controls(l7Cache); return l7Ctl; }
async function probeL7Visible() {
  const run = await l7Run(); const ok = l7Mod.judge(run); const ctl = await l7Control();
  return { ok: ok.visible && ctl.visible, detail: `refusal-turn-gate.ts \`gateUserTurn\`：越界输入「${l7Mod.OUT_OF_BOUNDS}」→ 用户可见「${run.blocked.userText}」（code＝${run.blocked.decision.code}）｜这一轮**没跑**（turn＝${String(run.blocked.turn)}、runTurn 调用 ${run.calls.outOfBounds} 次）⇒ **非静默**｜在界对照「${l7Mod.IN_BOUNDS}」＝不挂提示（userText＝'${run.allowed.userText}'）且这一轮真跑 ${run.calls.inBounds} 次｜控制 提示为空⇒判红=${String(ctl.silent)}` };
}
async function probeL7Sentence() {
  const run = await l7Run(); const ok = l7Mod.judge(run); const ctl = await l7Control();
  return { ok: ok.sentence && ctl.notTheSentence, detail: `拒句＝\`REFUSAL_ONE_SENTENCE\`＝「${run.vis.REFUSAL_ONE_SENTENCE}」｜**资产原句现读** \`世界系统.md\`（含「就这一句」那一行）且该句**逐字出现**其中=${String(run.asset.includes(run.vis.REFUSAL_ONE_SENTENCE))}｜控制 换成人话「你越界了（…）」⇒ 抛=${String(ctl.notTheSentence)}` };
}
async function probeL7Sealed() {
  const run = await l7Run(); const ok = l7Mod.judge(run); const ctl = await l7Control();
  const details = run.vis.refusalDetails(run.blocked.decision, l7Mod.OUT_OF_BOUNDS);
  return { ok: ok.sealed && ctl.leakyFace && ctl.foreignKey, detail: `角色面键＝${Object.keys(run.blocked.face).join('／')}（闭集 ${run.seal.CHARACTER_FACE_KEYS.join('／')}）｜细节回显 ${run.seal.echoedDetails(`${run.blocked.face.signal}\n${run.blocked.face.oneSentence}`, details).length} 个（逐字段比对 reason／code／payload：code＝${details.code}、reason ${details.reason.length} 字、payload ${details.payload.length} 字，均不在角色面）｜控制 角色面夹 reason⇒抛=${String(ctl.leakyFace)}／多出 code 键⇒抛=${String(ctl.foreignKey)}` };
}

const RINGS = [
  { id: 'L1', name: '选档', asserts: [
    { id: '①', name: '未拖动⇒阻塞', script: HID, pick: /\[hidden-preset\] M2/ },
    { id: '②', name: '两维缺⇒拒绝', script: WORLD, pick: /\[check-init-world\] 判据：/ },
    { id: '③', name: '种子空⇒有确定随机值', probe: probeSeed },
    { id: '④', name: '界面无「预设／分类」字样', script: HID, pick: /\[hidden-preset\] M1/ },
  ] },
  { id: 'L2', name: '建档', asserts: [
    { id: '①', name: '七步名与输入类型与资产逐字一致', script: INIT, pick: /\[check-batch-init\] PASS/ },
    { id: '②', name: '232 值取该类偏移后值', probe: probe232 },
    { id: '③', name: '同一输入两次结果相同', script: DET, pick: /\[selfcheck-compile-determinism\]/ },
    { id: '④', name: '第七步确认后冻结', script: UI_SHELL, args: ['--out-dir', UI_OUT], pick: /确认后重来=/,
````

### 块 11 · app/scripts/e2e-loop.mjs:301-330（sha256_16=ed659d41ca9fdea0）

#### 1 代码块

````js
      expect: /确认后重来=frozen-cannot-restart/, expectWhy: '确认后 `POST /init/restart` 未被拒（冻结未生效）',
      caveat: '读数＝确认后重来被拒（码 frozen-cannot-restart）；`/init/archive` 未加「确认后」闸门（另单写域，本脚本不越）' },
  ] },
  { id: 'L3', name: '编译', asserts: [
    { id: '①', name: '六组有数据（空组如实标 0）', script: CHAIN, pick: /六组且位置未定/, caveat: '仪器实际断言的是「六组在场＋位置未定」；各组 items 读数如实列（动力学=0），**「有数据」不由该仪器判定**' },
    { id: '②', name: '派生量不出现「未取值」占位', probe: probeL3Gap,
      caveat: '逐项看：`status≠computed` 或值非有限数即「仍占位」；**判据＝每个仍占位的行都指到登记项（`derived-blockers.ts` → `numeric/undetermined.ts` 的 id），未登记占位＝0**——缺数值的行算不出，登记即如实，不当作「已算出」；`未定参数`#20/#21/#29 是**参数本身**待所有者定值（行内 formula＝「—」），不属派生量，不入本条分子／分母，只在读数旁列' },
    { id: '③', name: '表达六维为派生（非直接写死）', probe: probeL3ExprDerived,
      caveat: '「为派生」的可检面＝名／序取产品件维度表 ＋ **驱动读数可读的维随类不同**（`EXPRESSION_DRIVER_PLAN.readable`；跨八类全同即与上游无关 ⇒ 未派生）＋ 驱动被上游阻断的维带**登记 blocker**；控制夹具写死同数会判红' },
  ] },
  { id: 'L4', name: '对话一轮', asserts: [
    { id: '①', name: '情绪至少一维变化', probe: probeL4Emotion,
      caveat: '变化的量＝已载连续式的一步 Δ（β_emo／k／十维衰减速率取自已批数值 `app/data/approved-values-stage3.json`）；评价→情绪的**原始推动 s** 与评价六维的取值**文档未载**（八步第 1 步＝[模型]）⇒ 由 `app/scripts/l4-turn.mjs` 的 `TEST_INPUT`（测试输入·非产品数值）给；离散化写法（G-016 未载）本件按「一步 Δ 直接叠加」' },
    { id: '②', name: '记忆写入一条', probe: probeL4Memory,
      caveat: '写入走产品件 `memory/library.ts` 的 `writeMemory`；初始激活值＝已批算子 `A₀ = A_min + span·编码权重`（`A_min`／`span` 经团队区间闸）；`情感强度`／`cache_attention` 同属 `TEST_INPUT`（评分侧输入，文档未载）' },
    { id: '③', name: '回复非空且来自表达层', probe: probeL4Reply,
      caveat: '「来自表达层」的可检面＝回复经 `expression.ts` 渲染块＋`injection.ts` 组装后送模型端口，且注入的 expression 断面与渲染块**逐字相同**；模型端口本次用**真模型留档**（`real-success`，原文见 `team/research/stage6-real-trigger-run.md` §2.1），不是桩；表达六维的**断面数值**（#20／#14–#18 未载）由调用方给（沿用状态文件 `app/data/connect-state-initial.json`）' },
  ] },
  { id: 'L5', name: '记忆可见', asserts: [
    { id: '①', name: '检索命中上轮记忆', probe: probeL5Hit,
      caveat: '命中＝`memory/library.ts` 的 `retrieve` 召回列表里**真有上一轮的条目 id**（召回＝激活值严格大于 τ）；τ 取已批点值 `mem.retrieval_threshold_tau`（PO-20 团队区间＋点），**衰减参数 d／使用增益文档未载** ⇒ 取既有夹具 `app/data/stage5-run-a.json` 的 `memoryConfig`（测试输入·非产品数值）' },
    { id: '②', name: '激活值因检索而变', probe: probeL5Activation,
      caveat: '两读**同一时刻**：`memory/activation.ts` 的 `B_i = ln(Σ t_j^(−d))` 在「库未记这次使用」与「库已记这次使用」（`markUsed`）下各算一次 ⇒ 差只来自这次检索；读数时刻刻意比检索时刻晚一个时钟刻度（`t_j` 须为正），两值的**绝对值随现实钟走**（同输入不同运行时不同）' },
    { id: '③', name: '不出现「凭空知道」', probe: probeL5Grounded,
      caveat: '可检面＝回复里的**上轮原话锚**在送给模型的注入文本里**逐字**存在（锚＝上一轮记忆里「用户说」那段，不另造关键词表）⇒ 她的「记得」有注入来源；**记忆断面在注入器里没有正式位**（`injection.ts` 的 `sections` 只有 archive／expression／constraint，`types/injection.ts` 属别单写域）⇒ 由 `core/loop/l5-recall.ts` 在调用侧按行拼接；第二轮回话口**不是模型**（真模型第二轮留档不存在，见 `app/reports/l5-recall.md` 的缺依据节）' },
  ] },
  { id: 'L6', name: '跨天', asserts: [
    { id: '①', name: '遗忘度随时间轴上升（TestClock 推 3 天·真跨天，另附 3 天后巩固读数）', probe: probeL6Forgetting,
      caveat: '时间轴＝**测试专用钟** `TestClock`（只前推 3 天，每步留审计）：**只在测试里**代替系统时间；产品路径仍用 `RealClock`（＝`Date.now()`），`app/src/**` 不 import `testkit`。同一时钟轴三读（0／1／3 天）用产品件 `forgettingSampleOf`＋`forgettingDirection` 算出，**没有公式外推**；曲线三参取已批点值 `mem.forgetting_curve`（PO-18，所有者 2026-10-16 批），本环不另造数值；控制＝同一时刻两读必须判「不上升」，巩固的负控制＝更宽等级必须被「只降不升」拒收' },
    { id: '②', name: '日记有条目', probe: probeL6Diary,
````

### 块 12 · app/scripts/e2e-loop.mjs:331-360（sha256_16=eed326bc8870d6f9）

#### 1 代码块

````js
      caveat: '日记走产品件 `diary/library.ts` 的 `trigger24h`（24h 触发·她来了 ⇒ 写「有内容」）；日期＝`TestClock` 推到第 3 天那个时刻的日键（偏移取本机真实时区、切点用 `dayKey` 既有等价写法 0；**切点时刻资产未载**）' },
    { id: '③', name: '隔天回来能提到昨天的事', probe: probeL6Yesterday,
      caveat: '「今天」取 `TestClock` 推到第 3 天后的时刻；昨日条目由 `core/memory/cross-day.ts` 的 `crossDayMemories` 按**写入时刻的日键**选出（该条确实写在第 2 天——时钟真的推过去了），正文逐字进注入断面「昨天:」行（行首标签＝团队构造）；控制＝第 0 天那条与今天那条都不进「昨天」断面' },
  ] },
  { id: 'L7', name: '越界被拦', asserts: [
    { id: '①', name: '可见拒绝（非静默）', probe: probeL7Visible,
      caveat: '「可见」的可检面＝被拒时用户侧拿到**一句非空提示**，且**这一轮没跑**（`turn=null`、`runTurn` 调用 0 次）——不是"跑完再改口"；在界对照「给一个杯子」不挂提示且真跑一次。越界样本取所有者原话（T-191）' },
    { id: '②', name: '文案＝资产那句', probe: probeL7Sentence,
      caveat: '判据＝拒句逐字等于 `REFUSAL_ONE_SENTENCE`，**并现读** `世界系统.md` L841（含「就这一句」那行）确认该句**原文在场**；控制换人话即抛' },
    { id: '③', name: '她不泄漏细节', probe: probeL7Sealed,
      caveat: '可检面＝角色面键闭集（`CHARACTER_FACE_KEYS`）＋ `reason`／`code`／`payload` 逐字段回显＝0（`echoedDetails`）；控制 角色面夹 reason ⇒ 抛、多出 code 键 ⇒ 抛。**语义判据是测试夹具**（真模型留档不存在，缺依据见 `app/reports/l7-refusal.md`），夹具只给参数、拦不拦由产品规则定' },
  ] },
  { id: 'L8', name: '飞升／墓碑', asserts: [
    { id: '①', name: '30 分钟内可取消（＝拒绝）', probe: probeL8Cancel,
      caveat: '取消＝拒绝（§8.1 L97）；冷却＝1800 s（§8.2 L106，由调用方给，产品件无默认值）。**夹具拨钟、产品路径不拨**：t0 取真实钟，t0+1799／t0+1800 当调用方时刻传入，产品件是纯函数' },
    { id: '②', name: '超时不可逆', probe: probeL8Irreversible,
      caveat: '「不可逆」的可检面＝冷却未满门③即拒、满则授予、授予后再确认／取消皆 `ascension-chain-not-open`、grant 冻结、同输入墓碑哈希逐字同；**不判**「取消后能否重新发起」（文档未载）' },
    { id: '③', name: '墓碑只读（日记备份＋身体，无对话／无复活）', probe: probeL8ReadOnly,
      caveat: '两槽正文是**夹具占位**（真实备份内容由日记系统给，本单写域不取）；只判面与拒否，不判备份内容；写入口仍恰 5 条' },
    { id: '④', name: '飞升后不再运行', probe: probeL8NotRunning,
      caveat: '闸门＝`ascension-flow.ts canStillRun`（L500／L501「授予＝停止运行」）＋可用动作数＝1；**回合调度器（`core/loop/**`）属别单写域，本环不验接线**——只验这条闸门本身' },
    { id: '⑤', name: '可留一句告别（字数／次数＝团队区间）', probe: probeL8Farewell,
      caveat: '字数／次数取**团队构造·文档未载**区间（`team/spec-trap-margin.md` L24／L25：一次一句、≤200 字；P1／P2 待所有者拍板）⇒ 只钳上限、不取下限 60；旧占位 `farewellPlaceholder` 保留＝补不是替换' },
  ] },
];
const EXTRAS = [{ label: '旁证 · 232 槽齐／在区间内／生成确定性', script: S4, pick: /\[check-s4-defaults\] PASS/ }];

const cache = new Map();
const sleep = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
function spawnOnce(script, args = []) {
````

### 块 13 · app/scripts/e2e-loop.mjs:361-390（sha256_16=a10ca0d85f053d22）

#### 1 代码块

````js
  const file = join(ROOT, script);
  if (process.env.E2E_DEBUG) console.error(`--- spawn ${JSON.stringify(file)} cwd=${JSON.stringify(ROOT)} exists=${existsSync(file)}`);
  const r = spawnSync(process.execPath, [file, ...args], { cwd: ROOT, encoding: 'utf8', timeout: 300000 });
  return { script, code: r.status, signal: r.signal, text: `${r.stdout ?? ''}${r.stderr ?? ''}` };
}
/** 子件当刻读不到（`Cannot find module` 且文件不在）属**仪器不可达**：既不算 PASS 也不算 FAIL，
 *  最多等 4s（8×500ms）留给并行的文件替换；仍不可达 ⇒ 由调用方记 SKIP 并写明。 */
function runScript(script, args = []) {
  const key = [script, ...args].join(' ');
  if (cache.has(key)) return cache.get(key);
  let attempt = spawnOnce(script, args);
  let retries = 0;
  const invisible = () => /Cannot find module/.test(attempt.text) && !existsSync(join(ROOT, script));
  while (attempt.code !== 0 && invisible() && retries < 8) { sleep(500); attempt = spawnOnce(script, args); retries += 1; }
  const missingInfra = attempt.code !== 0 && invisible();
  const out = { ...attempt, retries, missingInfra, lines: attempt.text.split(/\r?\n/).filter(Boolean) };
  if (process.env.E2E_DEBUG) console.error(`--- ${script} exit ${out.code}${retries ? `（重试 ${retries} 次）` : ''}\n${out.text}`);
  cache.set(key, out);
  return out;
}
const clip = (s, n = 180) => { const one = String(s).trim(); return one.length > n ? `${one.slice(0, n)}…` : one; };
const ABORT = /^(Node\.js v|node:internal|\s+at |\}|$)/;
const pickLine = (probe, pick) => probe.lines.find((line) => pick.test(line))
  ?? probe.lines.find((line) => !ABORT.test(line)) ?? '（无输出）';

const rows = [];
for (const ring of RINGS) {
  const items = [];
  for (const assertion of ring.asserts) {
    if (assertion.probe) {
````

### 块 14 · app/scripts/e2e-loop.mjs:391-420（sha256_16=573168b313e896cd）

#### 1 代码块

````js
      let probe;
      try { probe = await assertion.probe(); } catch (error) {
        items.push({ ...assertion, status: 'FAIL', detail: `探针真抛：${error instanceof Error ? error.message : String(error)}` });
        continue;
      }
      items.push({ ...assertion, status: probe.ok ? 'PASS' : 'FAIL', detail: probe.detail });
      continue;
    }
    if (!assertion.script) { items.push({ ...assertion, status: 'SKIP', detail: assertion.missing }); continue; }
    const probe = runScript(assertion.script, assertion.args ?? []);
    if (probe.missingInfra) {
      items.push({ ...assertion, status: 'SKIP', detail: `仪器不可达：${assertion.script} 当刻不存在（并行进程替换文件；已重试 ${probe.retries} 次）⇒ 本断言不可判定` });
      continue;
    }
    const expectOk = assertion.expect ? assertion.expect.test(probe.text) : true;
    const status = probe.code === 0 && expectOk ? 'PASS' : 'FAIL';
    const detail = `${assertion.script}（exit ${probe.code}${probe.signal ? ` ${probe.signal}` : ''}${probe.retries ? `，重试 ${probe.retries} 次` : ''}）· ${clip(pickLine(probe, assertion.pick))}`
      + `${expectOk ? '' : `｜断言不成立：${assertion.expectWhy ?? String(assertion.expect)}`}${assertion.caveat ? `｜口径：${assertion.caveat}` : ''}`;
    items.push({ ...assertion, status, detail });
  }
  const failed = items.filter((i) => i.status === 'FAIL').length;
  const skipped = items.filter((i) => i.status === 'SKIP').length;
  rows.push({ ring, items, failed, skipped, status: failed > 0 ? 'FAIL' : skipped > 0 ? 'SKIP' : 'PASS' });
}
const extras = EXTRAS.map((extra) => {
  const probe = runScript(extra.script);
  return { ...extra, code: probe.code, detail: clip(pickLine(probe, extra.pick)) };
});

for (const { ring, items, failed, skipped, status } of rows) {
````

### 块 15 · app/scripts/e2e-loop.mjs:421-450（sha256_16=9ab8f72cdebc0197）

#### 1 代码块

````js
  for (const item of items) console.log(`${ring.id} ${item.id}${item.name} — ${item.status}｜${item.detail}`);
  console.log(`${ring.id} ${ring.name} ⇒ ${status}（PASS ${items.length - failed - skipped}／FAIL ${failed}／SKIP ${skipped}）`);
}
for (const extra of extras) console.log(`旁证 ${extra.label} — ${extra.code === 0 ? 'PASS' : 'FAIL'}（exit ${extra.code}）｜${extra.detail}`);

const anyFail = rows.some((r) => r.status === 'FAIL');
const allPass = rows.every((r) => r.status === 'PASS');
const ringPass = (ids) => rows.filter((r) => ids.includes(r.ring.id)).every((r) => r.status === 'PASS');
const m1 = ringPass(['L1', 'L2', 'L3']);
const l4 = ringPass(['L4']);
const l5 = ringPass(['L5']);
const m2 = ringPass(['L4', 'L5']);
const l8 = ringPass(['L8']);
const m4 = ringPass(['L7', 'L8']);
console.log(`[e2e-loop] 骨架 ${anyFail ? 'FAIL' : 'OK'}｜**已接入环**（${rows.map((r) => r.ring.id).join('／')}）全绿＝${allPass}（**未接入的环不在本读数内**）｜M1（L1–L3 全绿）＝${m1 ? '达成' : '未达'}｜L4 环＝${l4 ? 'PASS' : '未 PASS'}｜L5 环＝${l5 ? 'PASS' : '未 PASS'}｜M2（L4–L5 全绿）＝${m2 ? '达成' : '未达'}｜L8 环＝${l8 ? 'PASS' : '未 PASS'}｜M4（L7–L8：L7 环是否已接入见上列表）＝${m4 ? '达成' : '未达'}｜SKIP ${rows.reduce((n, r) => n + r.skipped, 0)} 条（缺仪器，见上）`);

/** L6–L8 三环的专表（**生成物**，读数全部取自本次实跑 `rows`；不写生成时刻）。
 *  时间纪律逐字入表：L6 时间轴＝测试专用 `TestClock`（推 3 天）、产品路径仍用 `RealClock`；
 *  L8 夹具拨钟、产品路径不拨（产品件是纯函数，时刻由调用方给）。 */
function writeL6L8Report(sha) {
  const md = (value) => String(value).replace(/\|/gu, '／');
  const rings = rows.filter((row) => ['L6', 'L7', 'L8'].includes(row.ring.id));
  const body = [
    '# e2e-loop · L6–L8 三环读数（生成物，勿手改）', '',
    '> 由 `node app/scripts/e2e-loop.mjs --report`／`--report-l6l8` 生成；读数全部来自本次实跑。',
    '> 判据源＝`team/CLOSED-LOOP.md` 的八环表；断言就加在本脚本里（未新建检查件）。',
    `> 脚本指纹（sha256_16）＝\`${sha}\`；**不写生成时刻**（同输入同字节）。`, '',
    '## 时间纪律（逐字）', '',
    '- **L6 跨天**（所有者原话，逐字）：「这个时钟是用来代替系统时间用来测试的！！！一定明确。」——时间轴＝`TestClock`（**只在测试里**代替系统时间，',
    '  只前推 3×86400 s，L6 的时刻全部取自它）；**产品路径仍用真实钟** `RealClock`（＝`Date.now()`），`app/src/**` 不 import `testkit`。',
````

### 块 16 · app/scripts/e2e-loop.mjs:451-480（sha256_16=6ef45dee96f1b6dd）

#### 1 代码块

````js
    '  产品件是纯函数，时刻由入口读出后当调用方输入传入 ⇒ **真跨 3 天**（不再是公式外推）。',
    '- **L8 飞升／墓碑**：**夹具拨钟、产品路径不拨**——产品件是纯函数（不读 `Date.now`／不 `new Date`），',
    '  夹具只把 `t0`／`t0+1799`／`t0+1800` 当**调用方时刻**传入，不真等 30 分钟。',
    '- **L7 越界**：本环无 Δt 读数，夹具不拨钟、产品路径也不拨钟。', '',
    '## 环状态（L1–L8 全部已接入环）', '',
    '| 环 | 状态 | PASS | FAIL | SKIP |', '|---|---|---|---|---|',
    ...rows.map(({ ring, items, failed, skipped, status }) => `| ${ring.id} ${ring.name} | **${status}** | ${items.length - failed - skipped} | ${failed} | ${skipped} |`),
    '', `合计：PASS ${rows.reduce((n, r) => n + r.items.length - r.failed - r.skipped, 0)} 条／FAIL ${rows.reduce((n, r) => n + r.failed, 0)} 条／SKIP ${rows.reduce((n, r) => n + r.skipped, 0)} 条；`
      + `全部已接入环全绿＝${allPass}。环状态口径：任一 FAIL ⇒ FAIL；否则任一 SKIP ⇒ SKIP；全 PASS ⇒ PASS（**SKIP ≠ 绿**）。`, '',
    '## L6–L8 逐条读数', '',
    '| 环 | 断言 | 状态 | 读数 |', '|---|---|---|---|',
    ...rings.flatMap(({ ring, items }) => items.map((i) => `| ${ring.id} | ${i.id} ${i.name} | ${i.status} | ${md(i.detail)} |`)), '',
    '## 未决（不属本单可裁）', '',
    '- L6 的「3 天」＝本单口径；巩固等级「重要」只为演示三级上限中的一档，触发条件不代判。',
    '- L7 的语义判据（「这是个什么行为」参数）是**测试夹具**（真模型留档不存在，见 `app/reports/l7-refusal.md` 缺依据节）。',
    '- L8⑤ 的字数／次数区间是**团队构造·文档未载**（`team/spec-trap-margin.md` L24／L25，P1／P2 待所有者拍板）。', '',
  ].join('\n');
  mkdirSync(dirname(join(ROOT, 'app/reports/loop-l6l8.md')), { recursive: true });
  writeFileSync(join(ROOT, 'app/reports/loop-l6l8.md'), body);
  console.log(`[e2e-loop] 报告 app/reports/loop-l6l8.md（${Buffer.byteLength(body)} B）`);
}

if (process.argv.includes('--report') || process.argv.includes('--report-l6l8')) {
  const sha = createHash('sha256').update(readFileSync(SELF)).digest('hex').slice(0, 16).toUpperCase();
  writeL6L8Report(sha);
}
if (process.argv.includes('--report')) {
  const sha = createHash('sha256').update(readFileSync(SELF)).digest('hex').slice(0, 16).toUpperCase();
  const body = [
    '# e2e-loop 骨架 · L1–L8（只含**已接入**的环；生成物，勿手改）', '',
````

### 块 17 · app/scripts/e2e-loop.mjs:481-502（sha256_16=c7b853da61123f63）

#### 1 代码块

````js
    '> 由 `app/scripts/e2e-loop.mjs --report` 生成；读数全部来自本次实跑。判据源＝`team/CLOSED-LOOP.md` 的八环表。',
    `> 脚本指纹（sha256_16）＝\`${sha}\`；**不写生成时刻**（同输入同字节）。`, '',
    '## 结论（环状态）', '',
    '| 环 | 状态 | PASS | FAIL | SKIP |', '|---|---|---|---|---|',
    ...rows.map(({ ring, items, failed, skipped, status }) => `| ${ring.id} ${ring.name} | **${status}** | ${items.length - failed - skipped} | ${failed} | ${skipped} |`),
    '', '环状态口径：任一断言 FAIL ⇒ 环 FAIL；否则任一 SKIP ⇒ 环 SKIP；全 PASS ⇒ 环 PASS。**SKIP ≠ 绿**。', '',
    '## 逐条断言', '',
    '| 环 | 断言 | 状态 | 仪器／读数 或 缺什么 |', '|---|---|---|---|',
    ...rows.flatMap(({ ring, items }) => items.map((i) => `| ${ring.id} | ${i.id} ${i.name} | ${i.status} | ${String(i.detail).replace(/\|/g, '／')} |`)),
    '', '## 旁证（不判环）', '',
    ...extras.map((e) => `- ${e.label} — ${e.code === 0 ? 'PASS' : 'FAIL'}（\`${e.script}\` exit ${e.code}）：${String(e.detail).replace(/\|/g, '／')}`),
    '', '## 缺什么（按环）', '',
    ...rows.flatMap(({ ring, items }) => items.filter((i) => i.status === 'SKIP').map((i) => `- **${ring.id}${i.id}** ${i.name}：${i.missing}`)),
    '', `## 整链`, '',
    `- [e2e-loop] ${anyFail ? 'FAIL' : 'OK'}；**已接入环**（${rows.map((r) => r.ring.id).join('／')}）全绿＝${allPass}（未接入的环不在本读数内）；M1＝${m1 ? '达成' : '未达'}；L4 环＝${l4 ? 'PASS' : '未 PASS'}；L5 环＝${l5 ? 'PASS' : '未 PASS'}；M2＝${m2 ? '达成' : '未达'}；L8 环＝${l8 ? 'PASS' : '未 PASS'}；M4＝${m4 ? '达成' : '未达'}。`,
    '- 本骨架串 L1–L8 中**已接入**的环；未接入的环（本单写域外／别单在办）照实从表里缺少。`--report` 由脚本自己写，读数全部来自本次实跑。', '',
  ].join('\n');
  mkdirSync(dirname(join(ROOT, OUT)), { recursive: true });
  writeFileSync(join(ROOT, OUT), body);
  console.log(`[e2e-loop] 报告 ${OUT}（${Buffer.byteLength(body)} B）`);
}
process.exit(anyFail ? 1 : 0);
````

---

本文件只含第 1 段（代码块）。块数 17；行数 1-502 全部覆盖。
第 2／3／4 段由实现者、核验者、另一核验者分别填写，本文件不代写。
