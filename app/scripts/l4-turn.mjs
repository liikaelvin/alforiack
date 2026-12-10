#!/usr/bin/env node
/** app/scripts/l4-turn.mjs —— **L4 对话一轮的真跑入口**（判据用 `e2e-loop` 的 L4 环；本件不新造判据）
 *
 * 一条链：用户输入 → 感知层（`perceiveObservation`）→ 评价（**模型侧，八步第 1 步＝[模型]**）→
 * 情绪更新（`inertia-layer` 的已载连续式 Δ ＋ `compose` 的已载合成式）→ 记忆写入（`writeMemory`
 * ＋ 已批算子 `A₀`）→ 表达层（`renderExpression` 六维块＋注入）→ 模型端口回一句话。
 *
 * ## 数值从哪来（本文件不新造产品数值）
 * - **静息值／区间**：`app/data/s4-defaults.json`（L2 的 232 值；本件取该类的 `value` 与 `low/high`）；
 * - **β_emo／推动增益 k／十维衰减速率**：`app/data/approved-values-stage3.json`（已批数值）；
 * - **A_min／span**：`app/data/approved-values-memory.json` → `compileMemoryNumerics`（团队区间闸）；
 * - **表达六维断面**：`app/data/connect-state-initial.json`（既有的产品状态夹具形状）；
 * - **评价六维 ＋ 评价→情绪的原始推动 s ＋ 情感强度/cache_attention**：**文档未载**（八步第 1 步＝[模型]，
 *   推动量的映射无公式）⇒ 本件用 `TEST_INPUT` 一处的**测试输入**，**不得被产品代码引用**；
 *   缺依据一事在报告里单列（`l4-turn.md` 的「缺依据」节）。
 * - **回复**：模型端口。`--model recorded`（默认）＝`adapters/model-local-recorded.js` 的真模型留档
 *   （键 `real-success`，原文见 `team/research/stage6-real-trigger-run.md`）；`--model stub` ＝桩（会标「非模型回答」）。
 *
 * 用法：`node app/scripts/l4-turn.mjs [--class C1] [--model recorded|stub] [--report]`
 * 退出码：0 成功 · 1 链上任一读数不成立 · 2 用法错。
 */
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const DIST = (file) => pathToFileURL(join(ROOT, file)).href;
const readJson = (file) => JSON.parse(readFileSync(join(ROOT, file), 'utf8').replace(/^\uFEFF/, ''));

/** **测试输入 · 非产品数值**（评价六维与评价→情绪推动量的取值文档未载；只用来把 L4 跑通）。
 *  产品代码**不得**读本常量；判定「缺依据」如实写进报告。 */
const TEST_INPUT = {
  what: '评价六维 ＋ 评价→情绪原始推动 s（八步第 1 步＝[模型]；推动量映射无公式）＋ 情感强度/cache_attention',
  appraisal: { appr_pleasantness: 0.6, appr_expectancy: 0.2, appr_agency: 0.5, appr_controllability: 0.5, appr_coping: 0.5, appr_importance: 0.6 },
  push: { emo_joy: 0.1 },
  emotionStrength: 4.8,
  cacheAttention: 0.6,
};

/** 类别 → 情绪十维的静息值／区间（取 S4 的 232 值，不做偏移：偏移链已由 L2② 验）。 */
function emotionOf(classId) {
  const rows = readJson('app/data/s4-defaults.json').rows.filter((row) => row.classId === classId);
  const emo = rows.filter((row) => /^emo_/.test(row.paramId));
  if (emo.length !== 10) throw new Error(`类 ${classId} 的情绪维应为 10 条，实得 ${emo.length}（不代拟）`);
  const resting = {}, bounds = {};
  for (const row of emo) {
    if (typeof row.value !== 'number' || typeof row.low !== 'number' || typeof row.high !== 'number') {
      throw new Error(`#${row.index} ${row.paramId} 无静息值或区间（不兜底）`);
    }
    resting[row.paramId] = row.value;
    bounds[row.paramId] = [row.low, row.high];
  }
  return { resting, bounds };
}

/** 已批数值：β_emo／k／十维衰减速率（缺项真抛，不补默认值）。 */
function approvedStage3() {
  const by = new Map(readJson('app/data/approved-values-stage3.json').values.map((entry) => [entry.id, entry.value]));
  const decayRate = {};
  for (const id of by.keys()) if (id.startsWith('emo.decay_rate.')) decayRate[id.slice('emo.decay_rate.'.length)] = by.get(id);
  const beta = by.get('inertia.beta_emo'), gain = by.get('inertia.push_gain_k');
  if (typeof beta !== 'number' || typeof gain !== 'number' || Object.keys(decayRate).length === 0) {
    throw new Error('已批数值缺 β_emo／推动增益 k／衰减速率（不补默认值）');
  }
  return { beta, gain, decayRate };
}

/** 记忆侧的 A_min／span：走团队区间闸（越界 ⇒ undetermined ⇒ 本件真抛）。 */
async function memoryNumerics() {
  const { buildApprovedMemoryConfig, compileMemoryNumerics } = await import(DIST('app/dist/core/numeric/mem-approved.js'));
  const built = buildApprovedMemoryConfig(readJson('app/data/approved-values-memory.json'));
  if (built.status !== 'resolved') throw new Error(`记忆数值层缺项：${built.reason}`);
  const compiled = compileMemoryNumerics(built.value);
  if (compiled.status !== 'resolved') throw new Error(`记忆数值层越界：${compiled.reason}`);
  return compiled.value;
}

/** 模型端口：默认＝真模型留档（`real-success`），或桩（会自标「非模型回答」）。 */
async function modelOf(kind) {
  if (kind === 'stub') {
    const { createStubModel } = await import(DIST('app/dist/adapters/stub-model.js'));
    return { llm: createStubModel(), source: '桩模型（比 answer 自带「非模型回答」标记）' };
  }
  if (kind !== 'recorded') throw new Error(`未知 --model「${kind}」（只用 recorded|stub；不静默回退）`);
  const { createLocalRecordedModel } = await import(DIST('app/dist/adapters/model-local-recorded.js'));
  return {
    llm: createLocalRecordedModel({ recordPath: join(ROOT, 'app/data/local-model-recorded.json'), key: 'real-success' }),
    source: 'adapters/model-local-recorded.js（键 real-success；原文＝team/research/stage6-real-trigger-run.md §2.1）',
  };
}

/** 跑一轮；返回结果与本次的输入面（供判据与报告复用）。 */
export async function runOnce({ classId = 'C1', model = 'recorded', sentence = '今天有点累，陪我坐一会儿。', atEpochSeconds, push = TEST_INPUT.push } = {}) {
  const { runL4Turn } = await import(DIST('app/dist/core/loop/l4-turn.js'));
  const at = typeof atEpochSeconds === 'number' ? atEpochSeconds : Math.floor(Date.now() / 1000);
  const { resting, bounds } = emotionOf(classId);
  const stage3 = approvedStage3();
  const numerics = await memoryNumerics();
  const { llm, source } = await modelOf(model);
  const input = {
    sentence,
    observation: { index: 0, atEpochSeconds: at, elapsedSeconds: 0, weather: '晴', events: [sentence] },
    appraisal: { dims: { ...TEST_INPUT.appraisal }, importance: TEST_INPUT.appraisal.appr_importance },
    emotion: { resting, current: { ...resting }, bounds, push: { ...push }, decayRate: stage3.decayRate, beta: stage3.beta, gain: stage3.gain },
    expression: readJson('app/data/connect-state-initial.json').expression,
    archive: readJson('app/data/archive-d1-standardized.persona.json'),
    constraint: '只输出台词',
    deadline: { epochSeconds: at + 60 }, // 测试输入（模型留档适配器不读 deadline；产品侧无默认值）
    memory: { id: `l4-${classId}-${at}`, atEpochSeconds: at, emotionStrength: TEST_INPUT.emotionStrength, cacheAttention: TEST_INPUT.cacheAttention, aMin: numerics.aMin, span: numerics.span },
  };
  const result = await runL4Turn(llm, input);
  return { input, result, modelSource: source, at, classId };
}

const md = (value) => String(value).replace(/\|/gu, '／');
const sha16 = (file) => createHash('sha256').update(readFileSync(join(ROOT, file))).digest('hex').slice(0, 16).toUpperCase();

/** 三条读数是否成立（与 `e2e-loop` 的 L4 环同一口径；返回逐条布尔与说明）。 */
export function judge({ result }) {
  const changed = result.changes.length > 0
    && result.changes.every((row) => Number.isFinite(row.before) && Number.isFinite(row.after) && row.before !== row.after);
  const memoryOk = typeof result.memory.text === 'string' && result.memory.text.trim() !== ''
    && Number.isFinite(result.memory.importance) && Number.isFinite(result.memory.activation)
    && Number.isFinite(result.initialActivation);
  const replyOk = typeof result.reply === 'string' && result.reply.trim() !== ''
    && result.injection.sections.expression === result.expressionBlock
    && /^表达六维:/u.test(result.expressionBlock);
  return { changed, memoryOk, replyOk };
}

/** 三条读数的**负控制**（控制必须判红，否则该读数看不见东西）：①空推动 ⇒ 真跑一遍应得「零变化维」
 *  ②去掉重要性的记忆条目 ③空白回复。控制跑桩（不依赖真模型留档）。 */
export async function controls() {
  const empty = await runOnce({ model: 'stub', push: {} });
  const base = judge(empty);
  const noMemory = judge({ result: { ...empty.result, memory: { ...empty.result.memory, importance: undefined } } });
  const noReply = judge({ result: { ...empty.result, reply: '   ' } });
  return { changed: base.changed === false, memoryOk: noMemory.memoryOk === false, replyOk: noReply.replyOk === false };
}

/** 报告（数字全部来自本次实跑；不写生成时刻）。 */
function report({ input, result, modelSource, classId }, ok) {
  const rows = result.changes.map((row) => `| ${row.id} | ${row.before} | ${row.after} | ${row.delta} |`);
  const body = [
    '# L4 对话一轮 · 实跑读数（生成物，勿手改）', '',
    '> 由 `node app/scripts/l4-turn.mjs --report` 生成；判据源＝`team/CLOSED-LOOP.md` 的 L4 行。',
    '> 读数为**本次实跑**：事件时刻取现实钟（「所有时间严格与现实同步」）⇒ 时刻字段随运行变，其余字段同输入同值。',
    `> 指纹：\`app/src/core/loop/l4-turn.ts\`＝\`${sha16('app/src/core/loop/l4-turn.ts')}\`；` +
      `\`app/scripts/l4-turn.mjs\`＝\`${sha16('app/scripts/l4-turn.mjs')}\`。`, '',
    '## 结论（三条读数）', '',
    `- ① 情绪至少一维变化：**${ok.changed ? '成立' : '不成立'}**（变化的维 ${result.changes.length} 条，明细见下）；`,
    `- ② 记忆写入一条：**${ok.memoryOk ? '成立' : '不成立'}**（content／重要性／初始激活值见下）；`,
    `- ③ 回复非空且来自表达层：**${ok.replyOk ? '成立' : '不成立'}**（表达层渲染块＝注入的 expression 断面，逐字相同）。`, '',
    '## 本轮输入', '', `- 用户输入：\`${md(input.sentence)}\``, `- 类：\`${classId}\`（静息值／区间取 S4 的 232 值）`,
    `- 感知层环境描述：\`${md(result.perception.environment)}\``, `- 模型端口：${modelSource}`, '',
    '## ① 情绪变化（前 → 后）', '', '| 维 | 前 | 后 | Δ |', '|---|---|---|---|', ...rows, '',
    '## ② 记忆写入', '', `- content：\`${md(result.memory.text)}\``,
    `- 重要性（\`appr_importance\`）：\`${result.memory.importance}\`｜类型：\`${result.memory.memoryType}\``,
    `- 编码权重（三者取最小）：\`${result.encodingWeight}\`｜初始激活值 A₀：\`${result.initialActivation}\``, '',
    '## ③ 表达层与回复', '', '```', md(result.expressionBlock), '```', '',
    `- 回复（模型端口原文）：\`${md(result.reply)}\``, '',
    '## 缺依据（未决，不属本单可裁）', '',
    '- **评价六维的取值**与**评价→情绪的原始推动 s**：八步第 1 步＝[模型]，推动量映射文档无公式 ⇒ 本件 `TEST_INPUT` 是**测试输入**，不是产品数值；',
    '- **表达六维断面的数值**（#20／#14–#18）与**离散化写法**（缺口 G-016）：前者由调用方给（沿用状态文件路径），后者本件按「一步 Δ 直接叠加」跑，两处均待所有者／核验方裁。', '',
  ].join('\n');
  return body;
}

function main(argv) {
  const flag = (name) => { const i = argv.indexOf(`--${name}`); return i === -1 ? undefined : argv[i + 1]; };
  const model = flag('model') ?? 'recorded';
  const classId = flag('class') ?? 'C1';
  if (!['recorded', 'stub'].includes(model)) { process.stderr.write(`用法错：--model 只用 recorded|stub（收到 ${model}）\n`); return 2; }
  return runOnce({ classId, model }).then((run) => {
    const ok = judge(run);
    const allOk = ok.changed && ok.memoryOk && ok.replyOk;
    const line = (label, value) => console.log(`${label} — ${value}`);
    console.log(`L4①情绪变化 — ${ok.changed ? 'PASS' : 'FAIL'}｜${run.result.changes.map((r) => `${r.id}: ${r.before}→${r.after}`).join('；') || '（无变化维）'}`);
    line('L4②记忆写入', `${ok.memoryOk ? 'PASS' : 'FAIL'}｜content=「${run.result.memory.text}」重要性=${run.result.memory.importance} A₀=${run.result.initialActivation}`);
    line('L4③回复', `${ok.replyOk ? 'PASS' : 'FAIL'}｜回复=「${run.result.reply}」｜表达层块=${run.result.expressionBlock.split('\n')[0]}（${run.result.expressionBlock.split('\n').length - 1} 维）`);
    line('[l4-turn]', `${allOk ? 'OK' : 'FAIL'}｜class=${classId}｜模型=${run.modelSource}`);
    mkdirSync(join(ROOT, '_tmp/l4-turn'), { recursive: true });
    writeFileSync(join(ROOT, '_tmp/l4-turn/record.json'), JSON.stringify({ classId, model, reply: run.result.reply, changes: run.result.changes, memory: run.result.memory, encodingWeight: run.result.encodingWeight, initialActivation: run.result.initialActivation }, null, 2));
    if (argv.includes('--report')) {
      const out = 'app/reports/l4-turn.md';
      mkdirSync(dirname(join(ROOT, out)), { recursive: true });
      const text = report(run, ok);
      writeFileSync(join(ROOT, out), text);
      console.log(`[l4-turn] 报告 ${out}（${Buffer.byteLength(text)} B）`);
    }
    return allOk ? 0 : 1;
  }).catch((error) => { process.stderr.write(`[l4-turn] 失败：${error instanceof Error ? error.message : String(error)}\n`); return 1; });
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).then((code) => process.exit(code));
}
