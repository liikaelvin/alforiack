# 第 1 站 · e2e 闭环骨架（四段合稿）

> 合稿人＝Lead，只转达、不改内容（`team/code-annot/README.md` §四：合并不等于编辑）。四段正文逐字搬入；
> 段内出现的 `#` 一级标题是各分件的原标题，原样保留以标出处。四段来源：part1（代码块）／part2（干了什么）／
> part3a＋part3b（对应理论）／part4（一致性核验）。四段**必须不同人写**（同 §三）。

## 一 代码块（第 1 段 · 档案官 · 源 `01-e2e-loop.part1.md`）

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

## 二 这段干了什么（第 2 段 · 实现者 · 源 `01-e2e-loop.part2.md`）

# 第 1 站 · part2 · 这段干了什么（实现者：只讲行为）

- 文件：`app/scripts/e2e-loop.mjs`（502 行，UTF-8，LF）
- 全文件 sha256：`4c6811b1b80ee9ef9e4b27bbc604dc2bda55fc18cef1d96c49da43fd60c3d39f`（sha256_16＝`4c6811b1b80ee9ef`）
- 块划分沿用 part1 的 17 块（1-30 … 481-502）；本段标题行的 `文件:起-止` 与 `sha256_16` 与 part1 逐字相同，且已用独立脚本从源文件重算 17 块比对（结果：17/17 与 part1 相同，`part1_mismatches=0`）。
- 本段只写第 2 段「干了什么」：输入 → 做了什么 → 输出 → 谁调它／它调谁 → 异常面。不写第 1／3／4 段。
- 约定：`ROOT`＝工作区根；行号均指 `app/scripts/e2e-loop.mjs`。

### 块 1 · app/scripts/e2e-loop.mjs:1-30（sha256_16=2b1b7e661c532627）

#### 2 这段干了什么
- 输入 → 只有一个隐含输入：`import.meta.url`（本文件自身位置）。本块不读命令行参数、不读环境变量、不读盘。
- 做了什么（≤5 条，人话）→
  1. 由 `import.meta.url` 反推两级得到仓库根 `ROOT`，并记下自身绝对路径 `SELF`。
  2. 记下一批相对路径常量：报表输出 `OUT`、六个外部脚本 `HID`／`WORLD`／`INIT`／`CHAIN`／`DET`／`S4`、产品 CLI `UI_SHELL` 与其输出目录 `UI_OUT`。
  3. 只 import Node 内建模块（`child_process`／`crypto`／`fs`／`path`／`url`），此时不产生任何副作用。
- 输出 → 无返回值、无 stdout；产出的是模块级常量 `ROOT`／`SELF`／`OUT`／`HID`／`WORLD`／`INIT`／`CHAIN`／`DET`／`S4`／`UI_SHELL`／`UI_OUT`，供后续各块使用。
- 谁调用它 / 它调谁 → 由 `node app/scripts/e2e-loop.mjs` 直接执行（脚本本身即入口，无导入方）；它只调 Node 内建模块，不调本仓任何文件。
- 异常面 → 本块无 `try`／`catch`。常量都是字符串字面量拼接，不抛；两条路径换算走 `fileURLToPath(new URL(...))`，当 `import.meta.url` 不是 `file:` 形态时这两行会抛 `ERR_INVALID_URL_SCHEME`。

### 块 2 · app/scripts/e2e-loop.mjs:31-60（sha256_16=7ec36c18ea3308e5）

#### 2 这段干了什么
- 输入 → `DIST(file)` 收一个仓库相对路径字符串；`loadJson(file)` 同上；`probeSeed()` 无参数。
- 做了什么（≤5 条，人话）→
  1. `DIST` 把仓库相对路径拼到 `ROOT` 上再转成 `file://` 地址（供后面的动态 `import()` 用）；`loadJson` 读文件文本并 `JSON.parse`。
  2. `probeSeed` 动态 import 编译产物 `app/dist/core/init/world-seed.js`，取出 `resolveWorldSeed`／`sameSeed` 两个函数。
  3. 用「一个纯空白字符串」当种子调一次，拿到记录值／来源标记／是否生成这三个读数。
  4. 把这次拿到的结果原样回填，再调一次，并用 `sameSeed` 比较两次是否为同一颗种子。
  5. 再调一次「空串＋熵源返回纯空白」，外面套 `try`／`catch`，只记录「抛没抛」。本块后半起 `probe232` 的头：动态 import `s5-offset.js`／`s6-compose.js`，读 `app/data/s4-defaults.json`，逐个刻度试 `sliderFraction` 收下可用的刻度，按 `classId` 归类。
- 输出 → `probeSeed()` 返回 `{ ok, detail }`：`ok` 是 8 个条件的逻辑与（值为字符串／去空白非空／`generated===true`／`source==='random'`／回填值相同／回填 `generated===false`／`sameSeed` 为真／那次调用真抛过）；`detail` 是一行中文读数，内嵌实际取到的值。
- 谁调用它 / 它调谁 → `DIST`／`loadJson` 被后面几乎所有块调用；`probeSeed` 由块 10 的 `RINGS`（L1③ 项）当 `probe` 引用，最终由块 14 的循环 `await assertion.probe()` 调。它调产品编译产物 `world-seed.js` 与 JSON 文件 `app/data/s4-defaults.json`。
- 异常面 → `loadJson`／`DIST` 不 catch：文件不存在时 `readFileSync` 抛 `ENOENT`，JSON 坏时 `JSON.parse` 抛 `SyntaxError`（本块内不调用 `loadJson`）。`probeSeed` 只给「空串＋空白熵源」那一次调用套了 catch；其余三次调用若抛，会一路冒到块 14 的 `try`，被记成 FAIL 并在读数里写「探针真抛：<message>」。

### 块 3 · app/scripts/e2e-loop.mjs:61-90（sha256_16=086259e9d008f0d2）

#### 2 这段干了什么
- 输入 → `probe232()` 无参数（数据从 `s4-defaults.json` 里读）；`derivedTables()` 无参数。
- 做了什么（≤5 条，人话）→
  1. `probe232` 收尾：对「每个类 × 每个可用刻度」调 `s5.offsetsForClass` 取偏移、`s6.composeClass` 合成，再用 `s6.reconcileWithS4` 把对账冲突条数累加进 `rail.conflicts`。
  2. 逐行核对合成结果：`held` 行只计数后跳过；有值行按「原值＋偏移、夹在 `low`／`high` 之间、保留 6 位小数」算出期望值，与偏移值差超过 `1e-9` 记一次 `notOffset`、与 `offset.value` 不等再记一次 `notOffset`、超出区间记 `outOfRange`、与基准值不同记 `moved`。
  3. 汇总判定：类集合非空、可用刻度非空、中线刻度不在可用集合里、总行数正好等于「槽数 × 刻度数」、`notOffset`／`outOfRange`／`conflicts` 全为 0、`moved > 0`。
  4. `derivedTables`：读 `s4-defaults.json` 的 `rows`，按 `classId` 去重分类，逐类把槽字段改名（`paramId→id`、`status→reason`）后交给产品件 `derived-current.js` 的 `deriveCurrentValues`，得到每类一张表。
  5. 把模块对象本身也一起返回，好让调用方再用它的 `derivedDigest`。
- 输出 → `probe232()` 给 `{ ok, detail }`（`detail` 含类数、刻度数、总行数、有值／挂起数、两处计数、冲突数）；`derivedTables()` 给 `{ mod, classes, rows }`（`rows`＝每类一张派生表）。
- 谁调用它 / 它调谁 → `probe232` 由 `RINGS` 的 L2② 项引用、块 14 循环调用；`derivedTables` 被本文件两个 L3 探针（块 4、块 5）各调一次，每次都会重读 JSON、重 import。它调产品件 `s5-offset.js`／`s6-compose.js`／`derived-current.js`，以及数据文件 `app/data/s4-defaults.json`。
- 异常面 → 刻度试探那行用 `try { sliderFraction(p) } catch` 吞掉异常、只把成功的刻度收进 `positions`（被吞掉的那个刻度不进列表）。`offsetsForClass`／`composeClass`／`reconcileWithS4`／`loadJson`／`deriveCurrentValues` 都不 catch，抛了会冒到块 14 记 FAIL。

### 块 4 · app/scripts/e2e-loop.mjs:91-120（sha256_16=d71a5003006f304a）

#### 2 这段干了什么
- 输入 → `probeL3Gap()` 无参数（内部先调 `derivedTables()` 取数据）。
- 做了什么（≤5 条，人话）→
  1. 定义两个小工具：`isComputed`＝状态为 `computed` 且值是有限数；`blockerOk`＝`blocker` 是非空字符串、在登记集合里、且 `reason` 去空白后非空。
  2. 从每类派生表里剔掉 `未定参数` 组，剩下的分成「已算」与「未取值」两组。
  3. 用 `DERIVED_BLOCKER_IDS` 建集合，逐个 id 试 `undeterminedSpec(id)` 看取不取得到（取不到记 false），再数出「未取值行里没登记到」的条数，并按 blocker id 汇总条数。
  4. 跑三组控制：`blocker` 为 `null`、为不存在的 id 时都应被判不合格；为第一个登记 id 时应被判合格。
  5. 逐类调 `derivedDigest(list).computed` 取条数，检查各类是否同构；上面几件事都成立才给 `ok`。
- 输出 → `{ ok, detail }`：`detail` 里带类数、每类行数、派生量行数、已算数／未取值数／未登记占位数、按 blocker 的分布、登记 id 可解析与否、每类算出条数与是否同构、控制结果。
- 谁调用它 / 它调谁 → 由 `RINGS` 的 L3② 项引用、块 14 循环调用；它调 `derivedTables()`、产品件 `derived-blockers.js`、`numeric/undetermined.js`，以及 `derived-current.js` 的 `derivedDigest`。
- 异常面 → 没有 `try`／`catch` 包住整个探针；只有 `undeterminedSpec` 的抛被 `.every` 里的 `try` 接住（只让「可解析」变 false）。import 失败、`derivedTables` 里的读盘失败、`derivedDigest` 抛错，都会冒到块 14 记 FAIL。派生表为空时 `rows[0].length` 会抛 `TypeError`（同样冒到块 14）。

### 块 5 · app/scripts/e2e-loop.mjs:121-150（sha256_16=65a540bc3616e51a）

#### 2 这段干了什么
- 输入 → `probeL3ExprDerived()` 无参数；`l4Run()` 无参数。
- 做了什么（≤5 条，人话）→
  1. 取产品件里的维度名表与 `EXPRESSION_DRIVER_PLAN`，把派生表按 `表达六维` 组切成「每类六行」。
  2. 查三件事：名字与顺序和维度表一致且每行 `formula` 里出现「表达基线」、`source` 非空；计划表里标 `readable` 的维在八类之间至少有两种不同指纹；六行每行要么已算、要么带 blocker。
  3. 造两组夹具（把六行强行改成「已算」）：一组填各类自己的静息值，另一组八类填同一个数；比指纹种数是否大于 1／等于 1。
  4. 合成 `ok`：上三步成立＋整表跨类指纹大于 1＋两组夹具方向都对（一组大于 1、一组等于 1）。
  5. `l4Run`：首次调用时 import `app/scripts/l4-turn.mjs`，用 `{ classId: 'C1', model: 'recorded' }` 跑一次 `runOnce` 并缓存，之后每次直接返回同一个缓存对象。
- 输出 → `probeL3ExprDerived()` 给 `{ ok, detail }`（含六维行数、可读维列表、跨类指纹种数、一行样例、两组夹具结果）；`l4Run()` 给 `l4-turn.mjs` 的 `runOnce` 结果对象。
- 谁调用它 / 它调谁 → `probeL3ExprDerived` 由 `RINGS` 的 L3③ 项引用、块 14 循环调用；`l4Run` 被下一块的三个 L4 探针调用。它调 `derived-current.js`／`expression-dimensions.js`／`derived-blockers.js` 与脚本 `app/scripts/l4-turn.mjs`。
- 异常面 → 两者都无 `try`／`catch`。没有任何 `readable` 维时 `readable[0]` 是 `undefined`，样例处用了可选链 `sample?.reason` 所以不抛（读数里出「—」）。`runOnce` 抛错会冒到块 14 记 FAIL，此时 `l4Cache` 仍是 `null`，下一个 L4 探针会再跑一次。

### 块 6 · app/scripts/e2e-loop.mjs:151-180（sha256_16=a98d730cf41fdf95）

#### 2 这段干了什么
- 输入 → 三个探针 `probeL4Emotion()`／`probeL4Memory()`／`probeL4Reply()` 均无参数；`l4Control()` 无参数。
- 做了什么（≤5 条，人话）→
  1. `l4Control`：先确保 `l4Run` 跑过，再只算一次 `l4Mod.controls()` 并缓存。
  2. `probeL4Emotion`：取 `changes`，要求非空、每行 `before`／`after` 都是有限数且前后不等，再看控制项 `changed`。
  3. `probeL4Memory`：取记忆条目与 `initialActivation`，要求正文非空、重要性／初始激活／条目激活值都是有限数，再看控制项 `memoryOk`。
  4. `probeL4Reply`：把表达层块按行切开，要求回复非空、注入里的 `sections.expression` 与渲染块逐字相同、首行等于「表达六维:」、总行数为 7，再看控制项 `replyOk`。
  5. 三个探针都把各自读数拼进 `detail`（变化维的前后值、记忆正文与各数值、块行数与回复原文）。
- 输出 → 三个 `{ ok, detail }`。
- 谁调用它 / 它调谁 → 由 `RINGS` 的 L4① ② ③ 项引用、块 14 循环调用；它们调本块的 `l4Control` 与上一块的 `l4Run`，最终调 `app/scripts/l4-turn.mjs` 的 `runOnce`／`controls`。
- 异常面 → 无 `try`／`catch`。真跑结果缺字段时会直接抛 `TypeError`（如 `changes.length`、`block.split`、`entry.text`、`run.result.injection.sections.expression`）；抛出去冒到块 14 记 FAIL。

### 块 7 · app/scripts/e2e-loop.mjs:181-210（sha256_16=01495e23e2ef8a2b）

#### 2 这段干了什么
- 输入 → `l5Run()`／`l5Control()`／`probeL5Hit()`／`probeL5Activation()`／`probeL5Grounded()` 均无参数。
- 做了什么（≤5 条，人话）→
  1. `l5Run`：首次调用 import `app/scripts/l5-recall.mjs`，用 `{ classId: 'C1' }` 跑一次 `runRounds` 并缓存；`l5Control` 先确保它跑过，再用缓存跑一次 `controls(l5Cache)` 并缓存。
  2. `probeL5Hit`：调 `l5Mod.judge(run)` 拿一组布尔，只取 `hit` 那一项与控制项的 `hit`；读数里列第一轮写下的条目 id、第二轮召回条数与各自激活值、阈值、命中与否。
  3. `probeL5Activation`：只取 `judge` 的 `activation` 项与控制项，读数里给同一时刻的检索前／后两次值及其差。
  4. `probeL5Grounded`：用 `saidAnchorOf(第一轮记忆)` 取锚，再检查注入全文里有没有这个锚、回复里有没有；结合 `judge` 的 `grounded` 与控制项。
- 输出 → 三个 `{ ok, detail }`（读数含召回列表、阈值、Δ、注入正文长度、回复原文、锚是否只在注入里）。
- 谁调用它 / 它调谁 → 由 `RINGS` 的 L5① ② ③ 项引用、块 14 循环调用；它们调 `l5-recall.mjs` 的 `runRounds`／`controls`／`judge`／`saidAnchorOf`，以及本块的缓存函数。
- 异常面 → 无 `try`／`catch`。`judge` 返回值没做空检查（`ok.hit` 直接取），`run.first.result.memory` 缺失即在取属性时抛；`run.result.recalled.map` 在不是数组时抛。抛出去冒到块 14 记 FAIL。`runRounds` 抛错时 `l5Cache` 仍为 `null`，下一个探针会重跑。

### 块 8 · app/scripts/e2e-loop.mjs:211-240（sha256_16=c0e251f9da495b77）

#### 2 这段干了什么
- 输入 → `l6Run()`／`probeL6Forgetting()`／`probeL6Diary()`／`probeL6Yesterday()`／`l8Run()` 均无参数。
- 做了什么（≤5 条，人话）→
  1. `l6Run`：首次调用 import `app/testkit/l6-real.mjs`，跑一次 `runOnce()` 并缓存。
  2. `probeL6Forgetting`：取 `forgetting`／`consolidation` 两块读数，要求 `judge(run)` 的 `rising`／`control`／`consolidation` 三项都为真；读数里给三个时间点的遗忘度与保留率、曲线三参、巩固上限前后值。
  3. `probeL6Diary`：只看 `judge` 的 `diary` 项；读数里给日记条数、日键、每行的日期／状态／作者。
  4. `probeL6Yesterday`：只看 `judge` 的 `mentioned` 项；读数里给昨日日键、被选条目 id 列表、注入断面正文，并附带「第 0 天那条与今天那条都不在列表里」这一读数。
  5. `l8Run`：首次调用 import `app/scripts/l8-ascension.mjs`，跑一次 `runL8()` 并缓存。
- 输出 → 三个 `{ ok, detail }`；`l8Run()` 给 `runL8()` 的结果对象（`run.ok`／各 code 字段／哈希等）。
- 谁调用它 / 它调谁 → L6 三条由 `RINGS` 的 L6① ② ③ 项引用、块 14 循环调用；`l8Run` 被下一块的五个 L8 探针调用。它调 `app/testkit/l6-real.mjs` 与 `app/scripts/l8-ascension.mjs`。
- 异常面 → 无 `try`／`catch`。`judge(run)` 抛错、或读数对象缺字段（如 `f.atDay0.forgetting`、`run.diary.rows.map`、`run.cross.ids.includes`），都会抛并冒到块 14 记 FAIL。

### 块 9 · app/scripts/e2e-loop.mjs:241-270（sha256_16=733e9ad08faae2b6）

#### 2 这段干了什么
- 输入 → 五个 L8 探针 `probeL8Cancel()`／`probeL8Irreversible()`／`probeL8ReadOnly()`／`probeL8NotRunning()`／`probeL8Farewell()` 均无参数；`l7Run()` 无参数。
- 做了什么（≤5 条，人话）→
  1. `probeL8Cancel`：取 `run.ok.cancel`，读数拼 `cancelCodes`／冷却起点 `at`／冷却时长 `cooldown`。
  2. `probeL8Irreversible`：取 `run.ok.irreversible`，读数拼 `earlyCode`／`grantedCode`／`againCode`／`cancelAfterCode`，以及两次墓碑哈希是否相等。
  3. `probeL8ReadOnly`／`probeL8NotRunning`／`probeL8Farewell`：分别取 `ok.readOnly`／`ok.notRunning`／`ok.farewell`，读数拼只读槽位数／视图键／面外动作拒绝码、可用动作数、告别码与字数与条目标记。
  4. `l7Run` 起头：首次调用 import `app/scripts/l7-refusal.mjs`（取值的 `return` 落在下一块）。
- 输出 → 五个 `{ ok, detail }`；`l7Run()` 返回 `runOnce()` 的结果对象。
- 谁调用它 / 它调谁 → 五个 L8 探针由 `RINGS` 的 L8① – ⑤ 项引用、块 14 循环调用；`l7Run` 由下一块的三个 L7 探针调用。它调 `app/scripts/l8-ascension.mjs`（经 `l8Run`）与 `app/scripts/l7-refusal.mjs`。
- 异常面 → 无 `try`／`catch`。`run.ok` 缺失、或读数里深取属性（`run.diary` 那类）不存在的场景会抛 `TypeError`；`run.farewell?.chars ?? '—'` 用了可选链，`farewell` 为空时不抛。抛出去冒到块 14 记 FAIL。

### 块 10 · app/scripts/e2e-loop.mjs:271-300（sha256_16=ebf671ce3498bb0b）

#### 2 这段干了什么
- 输入 → `l7Control()`／`probeL7Visible()`／`probeL7Sentence()`／`probeL7Sealed()` 无参数；另外本块开始声明常量表 `RINGS`。
- 做了什么（≤5 条，人话）→
  1. `l7Control`：先确保 `l7Run` 跑过，再只算一次 `l7Mod.controls(l7Cache)` 并缓存。
  2. `probeL7Visible`：取 `judge` 的 `visible` 项与控制项；读数拼被拒时的用户可见文本、code、这一轮是否为空、越界样本与在界样本各自的调用次数。
  3. `probeL7Sentence`：比对拒句与产品件导出的 `REFUSAL_ONE_SENTENCE`，再看资产文本 `run.asset` 是否包含该句；控制项为 `notTheSentence`。
  4. `probeL7Sealed`：取角色面键、`CHARACTER_FACE_KEYS`、`refusalDetails(...)` 的回显长度；控制项为 `leakyFace`／`foreignKey`。
  5. `RINGS` 起头：登记 L1 的 4 条（其中 1／2／4 条挂外部脚本＋`pick` 正则，第 3 条挂 `probeSeed`）与 L2 的 4 条（第 4 条挂 `UI_SHELL`，`args`／`pick` 在本块，`expect` 那三个可选字段在下一块）。
- 输出 → 三个 `{ ok, detail }`；`RINGS` 是数组，元素形状为 `{ id, name, asserts: [ { id, name, script?, probe?, args?, pick?, expect?, expectWhy?, caveat?, missing? } ] }`。
- 谁调用它 / 它调谁 → L7 三条由块 11 声明的 L7 环对象引用、块 14 循环调用；`RINGS` 被块 14 的 `for (const ring of RINGS)` 遍历。它调 `l7-refusal.mjs` 的 `controls`／`judge`／`OUT_OF_BOUNDS`／`IN_BOUNDS`。
- 异常面 → 无 `try`／`catch`。导出名缺失只得到 `undefined`（不抛），但 `run.blocked.face` 为空时取 `Object.keys(...)` 会抛 `TypeError`；`run.vis.refusalDetails` 抛错则冒到块 14。常量表本身不求值任何脚本，声明期不抛。

### 块 11 · app/scripts/e2e-loop.mjs:301-330（sha256_16=ed659d41ca9fdea0）

#### 2 这段干了什么
- 输入 → 无运行时输入；接着块 10 的 `RINGS` 数组往下写。
- 做了什么（≤5 条，人话）→
  1. 补完 L2④ 那一条的三个可选字段（`expect`／`expectWhy`／`caveat`）。
  2. 声明 L3 的 3 条，全部挂 `probe`（`probeL3Gap`／`probeL3ExprDerived`）与 `caveat` 文本。
  3. 声明 L4 的 3 条，全部挂 `probe`（三个 `probeL4*`）与 `caveat` 文本。
  4. 声明 L5 的 3 条，全部挂 `probe`（三个 `probeL5*`）与 `caveat` 文本。
  5. 声明 L6 的前 2 条（① ②，均挂 `probe` 与 `caveat`；② 的 `caveat` 收在下一块）。
- 输出 → 继续往 `RINGS` 里追加 4 个环对象（L3／L4／L5／L6）。
- 谁调用它 / 它调谁 → 模块顶层求值，无调用方；结果被块 14 遍历。`probe` 字段在声明期只是函数引用，不执行；`script`／`pick` 同理只是字符串与正则字面量。
- 异常面 → 声明期不执行探针、不读盘、不起子进程，本块不抛。所有 `caveat` 是单引号字符串字面量（本块内 0 处 `${}` 插值），无求值风险。

### 块 12 · app/scripts/e2e-loop.mjs:331-360（sha256_16=eed326bc8870d6f9）

#### 2 这段干了什么
- 输入 → 无（续数据声明）；三个小工具 `sleep(ms)`／`spawnOnce(script, args)` 各自收参数。
- 做了什么（≤5 条，人话）→
  1. 补完 L6② 的 `caveat`，声明 L6③ 并收尾该环；再声明 L7 的 3 条与 L8 的 5 条（全挂 `probe`＋`caveat`），`RINGS` 收尾。
  2. 声明 `EXTRAS`：一条旁证，挂脚本 `S4` 与 `pick` 正则。
  3. `cache` 是 `Map`；`sleep(ms)` 用 `Atomics.wait` 把当前线程阻塞 ms 毫秒。
  4. `spawnOnce`：把脚本路径拼到 `ROOT` 上；若环境变量 `E2E_DEBUG` 有值就先 `console.error` 打一行调试；然后 `spawnSync(process.execPath, [file, ...args], { cwd: ROOT, encoding: 'utf8', timeout: 300000 })`，把 stdout 与 stderr 拼成一段文本，返回 `{ script, code, signal, text }`。
- 输出 → `RINGS` 补齐成 8 个环对象；`EXTRAS` 一条；`cache`／`sleep`／`spawnOnce` 可供下一块使用。
- 谁调用它 / 它调谁 → `spawnOnce` 只被下一块的 `runScript` 调；`sleep` 也只被 `runScript` 调；`cache` 由 `runScript` 读写。`spawnOnce` 调 `process.execPath`（即当前 node 解释器）起子进程。
- 异常面 → 子进程超时（300000 ms）不抛，而是让 `status` 为 `null`、`signal` 带信号名；子进程起不来也是返回对象而非抛。`spawnOnce` 自身无 `try`／`catch`，若 `spawnSync` 因参数非法抛（例如 `cwd` 不存在），异常冒到块 14 记 FAIL。

### 块 13 · app/scripts/e2e-loop.mjs:361-390（sha256_16=a10ca0d85f053d22）

#### 2 这段干了什么
- 输入 → `spawnOnce(script, args)`、`runScript(script, args)`、`clip(s, n = 180)`、`pickLine(probe, pick)`。
- 做了什么（≤5 条，人话）→
  1. 补完 `spawnOnce` 的返回形状（见上一块）。
  2. `runScript`：用 `[script, ...args].join(' ')` 当 key 先查 `cache`，命中即返回；不命中才起一次子进程。
  3. 判「仪器不可达」＝非 0 退出 且 输出里含 `Cannot find module` 且 该脚本文件此刻不存在（内联的 `invisible()` 就是这三个条件的合取）；满足就进 `while`：每次先 `sleep(500)` 再重起一次，最多 8 次。
  4. 把结果整理成 `{ ...attempt, retries, missingInfra, lines }`，`lines` 是把输出按换行切开、去掉空行得到的数组；`E2E_DEBUG` 有值时再打一行调试。
  5. `clip` 去首尾空白后超过 180 字符就截断并加「…」；`pickLine` 先按 `pick` 正则找一行，找不到就取第一行「不像 node 报错栈开头/footer」的行（`ABORT` 正则排除 `Node.js v`、`node:internal`、缩进的 `at `、单独 `}`、空行），都没有则返回「（无输出）」。
- 输出 → `runScript` 返回缓存对象（含 `code`／`signal`／`text`／`retries`／`missingInfra`／`lines`）；`pickLine` 返回一行字符串；`clip` 返回截断后的字符串。
- 谁调用它 / 它调谁 → 三者由块 14 的循环与 `EXTRAS` 映射调用；`runScript` 调 `spawnOnce`／`sleep`／`cache`。本块不直接把外部脚本当函数调，只把路径与参数交给子进程。
- 异常面 → `runScript` 不 catch `spawnOnce` 的抛（子进程相关异常冒到块 14）；`pickLine` 无 `try`／`catch`，`probe.lines` 不是数组时抛 `TypeError`。

### 块 14 · app/scripts/e2e-loop.mjs:391-420（sha256_16=573168b313e896cd）

#### 2 这段干了什么
- 输入 → 常量表 `RINGS`（块 10–12 声明的 8 个环）与 `EXTRAS`，以及它们引用的各 `probe` 函数与外部脚本路径。
- 做了什么（≤5 条，人话）→
  1. 双重循环遍历「环 → 断言」：有 `probe` 的走 `try { await probe() }`，抛了记 FAIL 且读数写「探针真抛：<message>」；没抛则按 `probe.ok` 记 PASS／FAIL。
  2. 既没 `probe` 也没 `script` 的断言记 SKIP，读数取它的 `missing` 字段。
  3. 有 `script` 的调 `runScript`：`missingInfra` 为真就记 SKIP 并写重试次数；否则 `status` ＝「退出码为 0」且（有 `expect` 时）`expect` 正则在输出里命中。
  4. 拼读数：脚本名、退出码、信号、重试次数、`pickLine` 挑出的那一行，必要时追加 `expectWhy` 与 `caveat` 两段。
  5. 数出每个环的 FAIL／SKIP 条数并定环状态（有 FAIL ⇒ FAIL；否则有 SKIP ⇒ SKIP；否则 PASS），压进 `rows`；再对 `EXTRAS` 各跑一次脚本，只留退出码与挑出的那一行。
- 输出 → `rows`（每项 `{ ring, items, failed, skipped, status }`）与 `extras`（每项 `{ label, script, pick, code, detail }`）。
- 谁调用它 / 它调谁 → 模块顶层直接执行（无函数包裹）；结果被块 15 打印、被块 15–16 的报表函数读取。它调所有 `probe*`、`runScript`、`pickLine`、`clip`。
- 异常面 → 只有 `probe` 那一路被 `try`／`catch` 接住（转成 FAIL，不中断）。`runScript`／`pickLine`／`clip` 的抛不会被接住，会中断整脚本（此时没有 `process.exit` 语句被执行，进程以非 0 退出）。

### 块 15 · app/scripts/e2e-loop.mjs:421-450（sha256_16=9ab8f72cdebc0197）

#### 2 这段干了什么
- 输入 → `rows`、`extras`（上一块产物）；`writeL6L8Report(sha)` 收一个指纹字符串（由块 16 传入）。
- 做了什么（≤5 条，人话）→
  1. 逐环逐条 `console.log` 一行「环 断言 — 状态｜读数」，每环再打一行合计（PASS／FAIL／SKIP 条数），最后打 `extras` 每条一行旁证。
  2. 算布尔：`anyFail`（任一环 FAIL）、`allPass`（所有环 PASS）、`ringPass(ids)`（给定 id 全绿），并用 `ringPass` 算出 `m1`／`l4`／`l5`／`m2`／`l8`／`m4` 六个标志。
  3. 打一条汇总行：骨架 OK/FAIL、已接入环全绿与否、`m1`／`m2`／`m4` 三个标志为真与否、SKIP 总条数。
  4. `writeL6L8Report` 起头：从 `rows` 里筛出 L6／L7／L8 三环，拼一张环状态表和一张逐条读数表；`md()` 把读数里的 `|` 换成全角「／」。
- 输出 → 一批 stdout 文本（每条断言一行＋每环一行＋旁证＋汇总）；`writeL6L8Report` 里生成的是正文数组（本块内还没写盘）。
- 谁调用它 / 它调谁 → 本块前段是顶层直接执行；`writeL6L8Report` 由块 16 的两个命令行分支之一调用。它只调 `console.log`，不调外部脚本、不读盘。
- 异常面 → 本块无 `try`／`catch`，没有自有抛点；`ringPass(ids)` 用 `every`，若给的 id 一个都不匹配任何环，`every` 对空集合返回 `true`（即这个标志会为真）。

### 块 16 · app/scripts/e2e-loop.mjs:451-480（sha256_16=6ef45dee96f1b6dd）

#### 2 这段干了什么
- 输入 → `sha`（脚本自身 sha256 前 16 位、大写）；`process.argv`（看有没有 `--report`／`--report-l6l8`）。
- 做了什么（≤5 条，人话）→
  1. 补完 L6–L8 报表正文：时间纪律段落、环状态表、逐条读数表、未决三条。
  2. `mkdirSync(dirname(...), { recursive: true })` 后 `writeFileSync` 写 `app/reports/loop-l6l8.md`，再打印一行字节数。
  3. 只要带 `--report` 或 `--report-l6l8`：`createHash('sha256').update(读本文件字节).digest('hex').slice(0, 16).toUpperCase()` 得指纹，再调 `writeL6L8Report(sha)`。
  4. 只带 `--report` 时：再算一次同样的指纹，拼 L1–L8 骨架报表的正文起头（结论表、逐条断言表）。
- 输出 → 文件 `app/reports/loop-l6l8.md`（带任一开关时写出）＋一行「报告 …（N B）」；`--report` 分支的正文数组（写盘在下一块）。
- 谁调用它 / 它调谁 → 由模块顶层的两个 `if (process.argv.includes(...))` 触发，只在带开关时执行；它调 `writeL6L8Report`、`mkdirSync`、`writeFileSync`、`createHash`，并 `readFileSync(SELF)` 读自己。
- 异常面 → 全部无 `try`／`catch`：`readFileSync(SELF)` 在脚本被移走或改名时抛 `ENOENT`；`mkdirSync`／`writeFileSync` 在目录或文件不可写时抛 `EACCES`／`EPERM`；任一处抛都让进程由未捕获异常结束（非 0 退出）。

### 块 17 · app/scripts/e2e-loop.mjs:481-502（sha256_16=c7b853da61123f63）

#### 2 这段干了什么
- 输入 → `rows`／`extras`／八个标志（`anyFail`／`allPass`／`m1`／`l4`／`l5`／`m2`／`l8`／`m4`）与常量 `OUT`；`process.argv`。
- 做了什么（≤5 条，人话）→
  1. 补完 `--report` 报表正文：结论表、逐条断言表、旁证列表、按环列出的 SKIP 与各自缺什么、整链一句。
  2. `mkdirSync` 建目录（`recursive: true`），`writeFileSync` 写 `app/reports/e2e-skeleton.md`，打印一行字节数。
  3. `process.exit(anyFail ? 1 : 0)`：有 FAIL 退 1，否则退 0。
- 输出 → 文件 `app/reports/e2e-skeleton.md`（仅带 `--report` 时）、一行字节数、进程退出码。
- 谁调用它 / 它调谁 → 模块顶层顺序执行的最后一段（无导入方）；它调 `mkdirSync`／`writeFileSync`／`console.log`／`process.exit`。
- 异常面 → 写盘抛错时不执行到 `process.exit`，进程由未捕获异常结束（非 0）。退出码只看 `anyFail`：只有 FAIL 会让它退 1，SKIP 不改变退出码。

---

- 本段 17 块全部只写行为（输入／做了什么／输出／调用关系／异常面）：未出现任何条文编号、规章文件名或判定用语。
- 本段不含第 1 段（代码块）、第 3 段、第 4 段的内容；那三段由另三人写。

## 三 对应理论（第 3 段 · 核验者 · 源 `01-e2e-loop.part3a.md` ＋ `01-e2e-loop.part3b.md`）

# 第 1 站 · part3-a · 块 1–9 理论对账｜判据（动手前冻结，照 team/code-annot/README.md §二·3）：只对账——理论条（逐字摘）｜出处（文件＋行锚）｜判定；值域＝符合／偏差／无落点（无落点＝该理论条在本块代码里找不到对应读数；本块一条理论都找不到才写“无对应理论”），不许写“实现得很好”

- 被对账件：`team/code-annot/01-e2e-loop.part1.md` 块 1–9（该件 sha256＝fa7362e276a7d4e5…）；代码件 `app/scripts/e2e-loop.mjs` 1–270 行，全文件 502 行／50047 B／sha256＝4c6811b1b80ee9ef…（与 part1 声明同值）。
- 块指纹（我自己算，未引 part1 的数）：`_tmp/p3a/blockhash.mjs` 复算 9 块 sha256_16＝2b1b7e66／7ec36c18／086259e9／d71a5003／65a540bc／a98d730c／01495e23／c0e251f9／733e9ad0 ⇒ 与 part1 头逐位相同，所对账的是同一份字节。

| 块 | 理论条（逐字摘） | 出处（文件＋行锚） | 判定 |
|---|---|---|---|
| 1 | 「作为**唯一的“做完了没有”判据**」 | team/CLOSED-LOOP.md:3 | 符合（骨架自述「按 `team/CLOSED-LOOP.md` 串 L1–L5……不新造判据」） |
| 1 | 「- **M1**＝L1–L3 全绿（建档＋编译）」 | team/CLOSED-LOOP.md:20 | 符合（退出码段明写 0「**不是** M1 达成」） |
| 1 | 「①未拖动⇒阻塞 ②两维缺⇒拒绝」 | team/CLOSED-LOOP.md:9 | 无落点（块 1 只有 `HID`／`WORLD` 两常量接线，判据本体在块 10 以后；④界面无“预设/分类”字样同此） |
| 2 | 「③种子空⇒有确定随机值」 | team/CLOSED-LOOP.md:9 | 符合（`probeSeed` 四读数＋空白熵源真抛负控制） |
| 2 | 「**种子**(可随机)」 | 初始化清单.md:167 | 符合 |
| 2 | 「②**232 值取该类偏移后值**」 | team/CLOSED-LOOP.md:10 | 符合（232＝8 类×29 项属团队构造；理论只给「29 项」，见 角色初始化.md:138） |
| 3 | 「**偏移必须有界——只能改类型内的差异,不能跨类型**」 | 角色初始化.md:177 | 符合（`want` 按 `slot.low`／`slot.high` 钳位，越区间计数须为 0） |
| 3 | 「偏移后的 29 项,离原型的距离应当**小于**离任何其他原型的距离」 | 角色初始化.md:181 | 无落点（本块只查“值在区间内／取自偏移后值”，无“离原型距离”读数） |
| 4 | 「②派生量不出现“未取值”占位」 | team/CLOSED-LOOP.md:11 | 偏差（判据已改写为「未取值的行逐条指到登记项」；fix-l3 只改脚本，CLOSED-LOOP 原文未改） |
| 4 | 「**AI 必须能输出"这一项我没有依据"**」 | 角色初始化.md:179 | 符合（`blocker`＋`undeterminedSpec` 即“没依据”位点，未登记占位须为 0） |
| 5 | 「③表达六维为**派生**（非直接写死）」 | team/CLOSED-LOOP.md:11 | 符合（名／序取产品件、formula 引基线、跨八类不同＋写死同数控制判红） |
| 5 | 「8. 表达六维 ──▶ 注入 ──▶ 输出」 | 派生量与动力学.md:735 | 符合（注入 `expression` 断面与渲染块逐字相同） |
| 6 | 「①情绪至少一维变化 ②记忆**写入一条** ③回复非空且来自表达层」 | team/CLOSED-LOOP.md:12 | 符合（三条各配负控制，控制须判红） |
| 6 | 「连续:  s·k·g(d) − d·r」 | 派生量与动力学.md:726 | 符合（读数写明按此连续式重算） |
| 6 | 「7. 合成: final = clamp(基线 + Σ 染色)」 | 派生量与动力学.md:733 | 符合 |
| 6 | 「Step 3  写入记忆库（初始激活值由情感强度决定）」 | 记忆系统.md:508 | 符合（A₀＝A_min＋span·权重；编码权重←`cache_attention`，记忆系统.md:507） |
| 7 | 「①检索命中上轮记忆 ②激活值因检索而变 ③不出现“凭空知道”」 | team/CLOSED-LOOP.md:13 | 符合（②取同一时刻前后两读，差只来自 `markUsed`） |
| 7 | 「B_i = ln( Σ t_j^(-d) )」 | 记忆系统.md:254 | 符合 |
| 7 | 「P(A) = 1 / (1 + e^((τ − A_i) / s))」 | 记忆系统.md:270 | 偏差（代码取硬阈值“激活值严格大于 τ”，无噪声参数 s；只用了 :275「超过阈值才会被检索」一句，§4.3 概率式未落） |
| 8 | 「①遗忘度随真实时间上升 ②日记有条目 ③隔天回来能提到昨天的事」 | team/CLOSED-LOOP.md:14 | 符合（日记 24h 强制触发另见 日记系统.md:76） |
| 8 | 「真实 Δt 流逝（不拨钟）」 | team/CLOSED-LOOP.md:14 | 偏差（本块用 `TestClock` 只前推 3×86400 s；所有者原话＝team/theory-ledger.md:8126，口径相反已由其 :8130(a) 登记待裁） |
| 8 | 「- **每 24 小时强制触发一次**」 | 日记系统.md:76 | 符合（`trigger24h` 真写一条，日键＝推到第 3 天那天） |
| 9 | 「①30 分钟内可取消②超时不可逆③墓碑**只读**（日记备份＋身体）④**不再运行**⑤可留一句告别」 | team/CLOSED-LOOP.md:16 | 符合（五条各一对正／负读数；告别另有 ≤1 条／≤200 字区间） |
| 9 | 「**不能**(本轮由「只存不看」推出)」 | 墓碑.md:138 | 符合（`tomb-input-barrier.ts` 判「不是重编译的输入」＝无复活路） |
| 9 | 「**递增,总时长够他离开再回来**」 | 参数清单.md:394 | 偏差（本块取固定 1800 s；所有者 2026-10-15 敲定 30 分钟＝team/spec-admin-ascension.md:106，而参数清单 #80 仍标 ⚠️ 未定） |

- 计数（25 条）：符合 19／偏差 4／无落点 2。偏差四条＝块 4「L3② 未取值占位」、块 7「检索概率 P(A)」、块 8「不拨钟」、块 9「飞升冷却时长」；无落点两条＝块 1「L1①②④」、块 3「离原型距离」。

# 第 1 站 · part3-b · 块 10–17 · 第 3 段（对应理论·只对账）

**判据原文（`team/code-annot/README.md` §二 第 3 段，逐字）**：`#### 3 对应理论` ＋表头 `| 理论条（逐字摘） | 出处（文件＋行锚） | 判定 |` ＋`| … | … | 符合 / 偏差 / 无落点 |`

- 块号／行号取 `01-e2e-loop.part1.md`（块 10–17＝`app/scripts/e2e-loop.mjs`:271-502）；本文件**只写第 3 段**，不碰 part1／part2。
- 判定词表（动手前冻结，只用三个）：`符合`＝条文有落点且一致；`偏差`＝有落点但与条文不合、或只落一部分；`无落点`＝本段代码里找不到该条的断言落点。
- 引文核法：`「」`内必须是该出处行内的连续子串；行锚＝在册 1 起行号；落点写在判定列括号内（`e2e-loop.mjs:起-止`）；不做同义改写、不给改法。

| 理论条（逐字摘） | 出处（文件＋行锚） | 判定 |
|---|---|---|
| 块10 「①未拖动⇒阻塞 ②两维缺⇒拒绝 ③种子空⇒有确定随机值 ④界面无“预设/分类”字样」 | team/CLOSED-LOOP.md:9 | 符合（e2e-loop.mjs:289-295 四条 id／name 逐字同名） |
| 块10 「①**可见拒绝**（非静默）②文案＝资产那句 ③她不泄漏细节」 | team/CLOSED-LOOP.md:15 | 符合（e2e-loop.mjs:275-287 三探针 visible／sentence／sealed） |
| 块11 「④第七步确认后冻结」 | team/CLOSED-LOOP.md:10 | 偏差（e2e-loop.mjs:300-302 只验 `/init/restart` 被拒＝frozen-cannot-restart；`/init/archive` 无「确认后」闸门） |
| 块11 「①六组有数据（空组如实标 0）」 | team/CLOSED-LOOP.md:11 | 偏差（e2e-loop.mjs:304-305 仪器只断言「六组在场＋位置未定」，「有数据」不由该仪器判定） |
| 块11 「②派生量不出现“未取值”占位」 | team/CLOSED-LOOP.md:11 | 偏差（e2e-loop.mjs:306-307 口径改为「未登记占位＝0」，登记占位不算红） |
| 块11 「①检索命中上轮记忆 ②激活值因检索而变 ③不出现“凭空知道”」 | team/CLOSED-LOOP.md:13 | 符合（e2e-loop.mjs:319-326） |
| 块12 「④**不再运行**」 | team/CLOSED-LOOP.md:16 | 偏差（e2e-loop.mjs:350-351 只验 `canStillRun` 闸门与可用动作数；回合调度器接线明写不验） |
| 块12 「**一次、一句；不新增写入口**」 | team/spec-trap-margin.md:24 | 无落点（e2e-loop.mjs:352-353 只钳字数上限；「不新增写入口」仅见 349 口径文字，无断言） |
| 块12 「**就这一句**」 | 世界系统.md:841 | 符合（e2e-loop.mjs:279-281 现读资产行并逐字比对 REFUSAL_ONE_SENTENCE） |
| 块12 「**取消＝拒绝（任何一步）**」 | team/spec-admin-ascension.md:97 | 符合（e2e-loop.mjs:344-345 取消＝拒绝；冷却 1800 s 由调用方给） |
| 块13 「三态：通过 / 部分通过 / 不通过 / 无法判定（核不到就写“无法判定”）」 | team/MODULE-AUDIT.md:23 | 符合（e2e-loop.mjs:366-375 定「仪器不可达」＋401-403 记 SKIP·「本断言不可判定」，不当 PASS） |
| 块14 「每环失败必须落**具体断言名**」 | team/CLOSED-LOOP.md:36 | 符合（e2e-loop.mjs:386-413 逐条 id／name／detail＋环级 PASS/FAIL/SKIP） |
| 块15 「**M5**＝`e2e-loop` 脚本 L1–L8 一次跑通」 | team/CLOSED-LOOP.md:24 | 符合（e2e-loop.mjs:429-435 打印 M1／L4／L5／M2／L8／M4 与全绿＝allPass） |
| 块16 「**30 分钟**（＝1800 s）；所有者 **2026-10-15 敲定**」 | team/spec-admin-ascension.md:106 | 符合（e2e-loop.mjs:451-453 夹具拨钟 t0＋1799／t0＋1800，产品件纯函数不拨） |
| 块17 「**只有 `e2e-loop` 全绿才算闭环完成**」 | team/CLOSED-LOOP.md:35 | 符合（e2e-loop.mjs:502 `process.exit(anyFail ? 1 : 0)`） |

> 自核（本人仪器，非被验方脚本）：`_tmp/p3b/check-quotes.mjs` 逐行核「引文∈出处行」＋「行锚在册」；负控制（改坏一字）必须报红。

## 四 一致性核验（第 4 段 · 另一名核验者 · 源 `_tmp/p4/part4.md`）

# 第 1 站 · part4 · 第 4 段：三部分一致性核验（另一名核验者，只核不改）

**判据原文（动手前冻结，`team/code-annot/README.md` §二 第 4 段，逐字）**：「- 代码块是否逐字（比对 sha）／- 第 2 段是否与代码一致（抽 ≥2 处）／- 第 3 段理论条是否可查（抽 ≥2 条）／- 结论：一致 / 不一致（不一致写差在哪）」

- 被核件指纹（我自己算，不引前三人脚本）：part1 sha256＝`fa7362e276a7d4e5…`／632 行／52576 B；part2＝`3ada826e8a0e81c1…`／241 行／29074 B；part3a＝`ca0cac80376f91e7…`／34 行／5696 B；part3b＝`741e2c3715faac43…`／27 行／3974 B。
- 代码源 `app/scripts/e2e-loop.mjs` sha256＝`4c6811b1b80ee9ef…`／502 行／50047 B（与 part1 抬头声明同值）。
- 仪器（我另写，`_tmp/p4/`）：`check-blocks.mjs`／`check-p2.mjs`／`check-theory.mjs`／`check-cross.mjs`／`check-merge.mjs`；每件都配负控制（故意写错⇒必须报红）。exit 码如实：blocks／p2／cross／merge＝0；**theory＝1**（就是 ③ 那 1 条引文不逐字，不粉饰）。

**① 代码块是否逐字（比对 sha）：17/17 通过。**
`node _tmp/p4/check-blocks.mjs` ⇒ exit 0。块 1–17「声明 sha256_16＝我复算的 sha256_16＝源文件同区间 sha256_16」逐位相同且逐行等，区间连续不重叠、覆盖 1–502。
负控制：只在内存改坏块 1 正文首字符 ⇒ `fails=1`，FAIL 正落块 1，`NEG-CTL-RED=true`。

**② 第 2 段是否与代码一致（抽 5 处，引号内为 part2 原话）：5/5 通过。**
- 块1/L19「本块无 `try`／`catch`」⇒ 源 1-30 行无 `try|catch` ✔
- 块2/L31「`ok` 是 8 个条件的逻辑与」⇒ 源 42-43 行 8 个操作数逐字在、`&&` 恰 7 个 ✔；块2/L24「`probeSeed()` 无参数」⇒ 源 35 行 ✔
- 块3/L41「夹在 `low`／`high` 之间、保留 6 位小数、差超过 `1e-9` 记 `notOffset`（两处）、`outOfRange`、`moved`」⇒ 源 67-71 行逐句在 ✔
- 块4/L54「`isComputed`＝`computed` 且有限数／`blockerOk`＝字符串＋在册＋`reason` 非空」⇒ 源 93-94 行逐字在 ✔
- 另人读块 2–4 全文（源 31-130 逐行读过，part2 行 23-60 对上）＋块 1（源 1-30 经 part1 逐字等＋①机械核）；块 2「其余三次调用在 `try` 外」＝源 37／38／39 三行、仅 41 行套 catch ✔。输入／输出／调用关系／异常面与代码无矛盾。
负控制：把块2 那条 need 改成 `'number'` ⇒ `fails=1`，`NEG-CTL-RED=true`。

**③ 第 3 段理论条是否可查（抽 ≥2 条；实跑全 40 条）：严格 39/40。**
`node _tmp/p4/check-theory.mjs`：40 条引文逐条回查「引文∈所引 `file:line` 该行」且行锚在册，39 条逐字命中；1 条不中＝part3a 行 32（`参数清单.md:394`），引文多包了 `**` 强调符，剥 `**` 后 40/40 命中（内容一致，非逐字）。
负控制：改坏第 1 条引文首字 ⇒ `strict_fails 1→2`、`loose_fails 0→1`，`NEG-CTL-RED=true`。
判定分布复算＝符合 29／偏差 8／无落点 3（part3a 25 条：19／4／2；part3b 15 条：10／4／1 —— 与两单自报逐个吻合）。

**④ 段间一致（附加核查，不属上面三项）**：part1 与 part2 的 17 条块标题（块号／`文件:起-止`／`sha256_16`）逐字相同；part3a＋part3b 覆盖块 1–17、无缺块；判定词未越出三值 ⇒ `check-cross.mjs` exit 0（负控制改一位 sha ⇒ FAIL）。块 1「L1①②④ 无落点」与块 10 同条文「符合」互证（落点在后块），非矛盾。

**结论：不一致 1 处** —— part3a 行 32 引文非逐字（多 `**`：写了「\*\*递增,总时长够他离开再回来\*\*」，原文该行无粗体），内容一致；另 **1 处结构性偏差** —— part3a 表为 4 列「块｜理论条｜出处｜判定」，README §二·3 规定 3 列（part3b 为 3 列）。两处**照原样保留、未替前三人改**。代码块与第 2 段：一致。
