#!/usr/bin/env node
/** app/scripts/real-turn.mjs —— **跑两轮真回合**：断面（`app/runtime/snapshot.json`）打底 → `runSnapshotTurn` 1→16 → 推理式提示词组话（`core/reply.ts`）→ 本地真模型；形状进 `app/reports/real-turn.md`。
 * 数值来源（不新造）：`s4-defaults.json`（C1 的 232 值）、`approved-values-stage3.json`（β_emo／k／十维衰减率）、`approved-values-memory.json`（A_min／span，走产品区间闸）。
 * **TEST 段＝测试输入**（文档未载数值，产品件不读）：评价六维、VAD 的 P/N 权重与唤醒负载、检索 τ／d／增益 ⇒ 缺依据写进报告。
 * 用法：`node app/scripts/real-turn.mjs [--url …] [--model …]`；退出码 0＝两轮都有回复且断面已写。 */
import { createHash } from 'node:crypto'; import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const dist = (file) => pathToFileURL(join(ROOT, 'app/dist', file)).href;
const readJson = (file) => JSON.parse(readFileSync(join(ROOT, file), 'utf8').replace(/^\uFEFF/u, ''));
const SNAPSHOT = 'app/runtime/snapshot.json'; const OUT = 'app/reports/real-turn.md';
const SENTENCES = ['今天有点累，陪我坐一会儿。', '你还记得上次我说要加班到很晚吗？'];
const TEST = { appraisal: { appr_pleasantness: 0.6, appr_expectancy: 0.2, appr_agency: 0.5, appr_controllability: 0.5, appr_coping: 0.5, appr_importance: 0.6 },
  weights: { emo_joy: 1, emo_acceptance: 1, emo_sadness: 1, emo_disgust: 1, emo_fear: 1, emo_anger: 1 },
  loads: { emo_fear: 0.1, emo_anger: 0.1, emo_surprise: 0.1, emo_joy: 0.1, emo_disgust: 0.1, emo_sadness: 0.1, emo_acceptance: 0.1 },
  retrieval: { retrievalThreshold: 1, activationDecayExponent: 0.5, usageBoost: 0.2 } };
const rows = readJson('app/data/s4-defaults.json').rows.filter((row) => row.classId === 'C1');
const emo = rows.filter((row) => row.paramId.startsWith('emo_'));
if (emo.length !== 10) throw new Error(`C1 情绪应 10 条，实得 ${emo.length}（不代拟）`);
const emoValues = Object.fromEntries(emo.map((row) => [row.paramId, row.value]));
const stage3 = new Map(readJson('app/data/approved-values-stage3.json').values.map((entry) => [entry.id, entry.value]));
const decayRate = Object.fromEntries([...stage3.keys()].filter((id) => id.startsWith('emo.decay_rate.')).map((id) => [id.slice('emo.decay_rate.'.length), stage3.get(id)]));
const mem = await import(dist('core/numeric/mem-approved.js'));
const built = mem.buildApprovedMemoryConfig(readJson('app/data/approved-values-memory.json'));
if (built.status !== 'resolved') throw new Error(`记忆数值层缺项：${built.reason}`);
const numerics = mem.compileMemoryNumerics(built.value);
if (numerics.status !== 'resolved') throw new Error(`记忆数值层越界：${numerics.reason}`);
const { runSnapshotTurn } = await import(dist('adapters/snapshot-entry.js'));
const { composeReplyFromReadings } = await import(dist('core/reply.js'));
const { createLocalEndpointModel } = await import(dist('adapters/model-local-endpoint.js'));
const { createHostHttpPost } = await import(dist('adapters/http-post.js'));
const { weatherStaticWeights } = await import(dist('core/shared/weather.js'));
const flag = (name, fallback) => { const i = process.argv.indexOf(`--${name}`); return i === -1 ? fallback : process.argv[i + 1]; };
const seconds = () => Math.floor(Date.now() / 1000); // 宿主侧唯一读钟处（§二 规则 3 真实钟）
const llm = createLocalEndpointModel({ url: flag('url', 'http://127.0.0.1:8091/v1/chat/completions'), model: flag('model', 'local'),
  httpPost: createHostHttpPost(), nowMilliseconds: () => Date.now(), temperature: 0 });
const clock = { now: () => ({ __kind: 'timestamp', epochSeconds: seconds() }) };
const archive = readJson('app/data/archive-d1-standardized.persona.json'); const state = readJson('app/data/connect-state-initial.json');
const blocks = { appraisal: { dims: { ...TEST.appraisal }, importance: TEST.appraisal.appr_importance },
  emotion: { resting: emoValues, current: emoValues, bounds: Object.fromEntries(emo.map((row) => [row.paramId, [row.low, row.high]])), decayRate, beta: stage3.get('inertia.beta_emo'), gain: stage3.get('inertia.push_gain_k') },
  affection: { emotion: emoValues, resting: emoValues },
  derived: { slots: rows.map((row) => ({ index: row.index, id: row.paramId, value: row.value, low: row.low, high: row.high })), inputs: { vad: { weights: TEST.weights, loads: TEST.loads } } },
  retrieval: { ...TEST.retrieval } };
const runs = [];
for (const [index, sentence] of SENTENCES.entries()) {
  const at = seconds(); const path = (id) => ({ id, text: '上一轮她与用户坐在客厅里说过几句闲话', createdAtEpochSeconds: at - 3600, lastUsedAtEpochSeconds: at - 1, useCount: 1, useEpochSeconds: [at - 1], activation: 1, memoryType: '情景', importance: 0.5 });
  const run = await runSnapshotTurn({ clock, snapshotFile: SNAPSHOT }, { ...blocks, archive, state, sentence, constraint: '只输出台词',
    deadline: { __kind: 'timestamp', epochSeconds: at + 600 },
    observation: { index, atEpochSeconds: at, elapsedSeconds: 0, weather: '晴', events: [sentence] },
    world: { nature: '山地', civ: '孤居', seed: 'real-turn', atEpochSeconds: at, weatherWeights: weatherStaticWeights() },
    memory: { id: `real-turn-${String(index + 1)}`, atEpochSeconds: at, emotionStrength: 4.8, cacheAttention: 0.6, aMin: numerics.value.aMin, span: numerics.value.span },
    recall: { library: [path('m-1')], atEpochSeconds: at } });
  const reply = await composeReplyFromReadings(run.result.readings, llm, { archive, sentence, constraint: '只输出台词' });
  runs.push({ round: index + 1, sentence, at, before: run.before.turn, beforeAt: run.before.at?.epochSeconds, promptHead: reply.request?.system.split('\n')[0],
    after: run.after.turn, afterAt: run.after.at?.epochSeconds, reply: reply.text, used: reply.used, gaps: reply.gaps, missing: run.result.missing });
  while (seconds() <= (run.after.at?.epochSeconds ?? 0)) await new Promise((resolve) => setTimeout(resolve, 100)); // 下一回合起点真晚于本轮 `at`（真实钟，不造值）
}
const snapshotText = readFileSync(join(ROOT, SNAPSHOT), 'utf8'); const parsed = JSON.parse(snapshotText);
const sha = (file) => createHash('sha256').update(readFileSync(join(ROOT, file))).digest('hex');
const body = [
  '# 真回合 · 两轮（推理式提示词 ＋ 断面）', '',
  `- 断面：\`${SNAPSHOT}\`（sha256 \`${sha(SNAPSHOT)}\`，${snapshotText.length} 字符）／当前 \`turn\`＝**${String(parsed.turn)}**、\`at\`＝${String(parsed.at)}`,
  `- 仪器：\`app/scripts/real-turn.mjs\`（sha256 \`${sha('app/scripts/real-turn.mjs')}\`）；模型＝本地端点 \`${flag('url', 'http://127.0.0.1:8091/v1/chat/completions')}\`（temperature 0）`, '',
  '## 两轮读法', '',
  '| 轮 | 用户话 | 开始读到 turn／at | 写回 turn／at | 用过段 | gaps |',
  '|---|---|---|---|---|---|',
  ...runs.map((run) => `| ${String(run.round)} | ${run.sentence} | ${String(run.before)}／${String(run.beforeAt)} | ${String(run.after)}／${String(run.afterAt)} | ${run.used.join('／')} | ${String(run.gaps.length)} |`), '',
  '## 两轮回复（模型原文；提示词首行＝推理式身份句）', '', ...runs.map((run) => `- 第 ${String(run.round)} 轮（起点 at ${String(run.at)}）回复：${run.reply}｜提示词首行：\`${String(run.promptHead)}\``), '',
  '## gaps（逐轮，不补齐）', '', ...runs.map((run) => `- 第 ${String(run.round)} 轮：${run.gaps.join('；') || '无'}`), '',
  `## \`${SNAPSHOT}\` 前 40 行`, '', '```json', snapshotText.split('\n').slice(0, 40).join('\n'), '```', '',
  '## 缺依据（未决，不属本单可裁）', '',
  '- **评价六维**／**VAD 的 P/N 权重与唤醒负载**／**检索 τ／d／增益**：文档只给结构与次序，未载数值 ⇒ 本脚本 `TEST` 段是**测试输入**，不是产品数值（产品件不读）。',
  '- 段 15（次元壁的语义判据）**未接线**（`deps.semantic` 缺 ⇒ s15 记 missing）⇒ 本轮不产生「拦／不拦」读数。',
  `- 逐轮缺依据段：${runs.map((run) => `第 ${String(run.round)} 轮 ${run.missing.join('／') || '无'}`).join('；')}`, '',
].join('\n');
mkdirSync(dirname(join(ROOT, OUT)), { recursive: true }); mkdirSync(dirname(join(ROOT, SNAPSHOT)), { recursive: true });
writeFileSync(join(ROOT, OUT), body, 'utf8');
console.log(`[real-turn] 断面 turn=${String(parsed.turn)} at=${String(parsed.at)}｜报告 ${OUT}（${String(Buffer.byteLength(body))} B）`);
for (const run of runs) console.log(`[real-turn] 轮${String(run.round)} turn ${String(run.before)}→${String(run.after)} at=${String(run.beforeAt)}→${String(run.afterAt)}｜回复=${run.reply}`);
