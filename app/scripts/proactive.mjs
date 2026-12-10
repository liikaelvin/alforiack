#!/usr/bin/env node
/** app/scripts/proactive.mjs —— **自主行动原型·守护脚本**（真实钟；`--once` 跑一次；`--clock <epoch>` 测试钟＝可快进）。
 * 逐字依据：`初始化清单.md` L236「她自己无端想起（激活值随时间自然落，落到阈下就该被想起）」。
 * 只读 config／memory／snapshot／archive；写 `proactive.log`；触发后把该条 `lastMentionedAt` 前移（否则同一句每轮重复想起）。
 * 激活值：产品 `activationAt`（`B_i=ln(Σt_j^-d)`）需 `useEpochSeconds` 与 `d`，记忆库都没给（`d`=undetermined）⇒ 退路 `initialActivation×exp(-λΔt)`，λ＝ln2/`decay.halfLifeHours`（**团队构造·可调**）。 */
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const dist = (file) => pathToFileURL(join(ROOT, 'app/dist', file)).href;
const readJson = (file) => JSON.parse(readFileSync(join(ROOT, file), 'utf8').replace(/^\uFEFF/u, ''));
const CONFIG = 'app/runtime/proactive.json'; const LIB = 'app/runtime/memory.json';
const SNAP = 'app/runtime/snapshot.json'; const LOG = 'app/runtime/proactive.log'; const ARCHIVE = 'app/data/archive-d1-standardized.persona.json';
const flag = (name) => { const i = process.argv.indexOf(`--${name}`); return i === -1 ? undefined : process.argv[i + 1]; };
const pad = (n) => String(n).padStart(2, '0');
const iso = (epoch) => { const d = new Date(epoch * 1000); const off = -d.getTimezoneOffset();
  return `${String(d.getFullYear())}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}${off < 0 ? '-' : '+'}${pad(Math.floor(Math.abs(off) / 60))}:${pad(Math.abs(off) % 60)}`; };
const dayKey = (epoch) => iso(epoch).slice(0, 10);
const render = (values) => Object.entries(values ?? {}).map(([key, value]) => `${key}=${String(value)}`).join('｜');

const config = readJson(CONFIG); const lib = readJson(LIB); const snapshot = readJson(SNAP);
const { maxPerDay, quietHours, recallThreshold, checkIntervalMinutes } = config; // 判据全部来自配置，不硬编码
const halfLifeHours = config.decay?.halfLifeHours;
if (!Number.isFinite(halfLifeHours) || halfLifeHours <= 0) throw new Error('配置缺 decay.halfLifeHours（不发明默认值）');
if (!Array.isArray(quietHours) || quietHours.length !== 2 || ![maxPerDay, recallThreshold, checkIntervalMinutes].every(Number.isFinite)) throw new Error('配置缺判据项（maxPerDay／quietHours／recallThreshold／checkIntervalMinutes）');
if (!Array.isArray(lib.memories) || lib.memories.length === 0) throw new Error('记忆库为空（不凭空想起）'); // 不凭空想起
const lambda = Math.LN2 / halfLifeHours;
const activationOf = (entry, at) => entry.initialActivation * Math.exp(-lambda * Math.max(0, at - entry.lastMentionedAt) / 3600);
const isQuiet = (at) => { const hour = new Date(at * 1000).getHours(); const [start, end] = quietHours; return start > end ? hour >= start || hour < end : hour >= start && hour < end; };
const triggeredAt = () => (!existsSync(join(ROOT, LOG)) ? [] : readFileSync(join(ROOT, LOG), 'utf8').split('\n').map((line) => /^\S+ \| epoch=(\d+) \| 触发 \|/u.exec(line)).filter(Boolean).map((m) => Number(m[1])));
const appendLog = (line) => { mkdirSync(dirname(join(ROOT, LOG)), { recursive: true }); appendFileSync(join(ROOT, LOG), `${line}\n`, 'utf8'); };

/** 判一次：安静时段 → 今日上限 → 检查间隔 → 阈下（importance≥0.5）；返回首个拦下的原因或选中的记忆。 */
function decide(clock) {
  const history = triggeredAt().filter((epoch) => epoch <= clock); const today = history.filter((epoch) => dayKey(epoch) === dayKey(clock)).length;
  const last = history.length === 0 ? null : Math.max(...history);
  const rows = lib.memories.map((entry) => ({ entry, activation: activationOf(entry, clock) })).sort((a, b) => b.entry.importance - a.entry.importance || a.activation - b.activation);
  const eligible = rows.filter((row) => row.entry.importance >= 0.5 && row.activation < recallThreshold);
  const best = `各条激活：${rows.map((row) => `${row.entry.id}=${row.activation.toFixed(3)}(imp=${String(row.entry.importance)})`).join('／')}`; // 未触发时也把读数写进日志
  if (isQuiet(clock)) return { ok: false, reason: `安静时段（本地 ${String(new Date(clock * 1000).getHours())} 点落在 ${String(quietHours[0])}–${String(quietHours[1])}）` };
  if (today >= maxPerDay) return { ok: false, reason: `今日已主动 ${String(today)}/${String(maxPerDay)} 次（上限）` };
  const gapMinutes = last === null ? null : (clock - last) / 60;
  if (gapMinutes !== null && gapMinutes < checkIntervalMinutes) return { ok: false, reason: `距上次主动 ${gapMinutes.toFixed(1)} 分钟 < ${String(checkIntervalMinutes)} 分钟（不追发）` };
  if (eligible.length === 0) {
    const lowImportance = rows.filter((row) => row.entry.importance < 0.5).length === rows.length;
    return { ok: false, reason: lowImportance ? `无 importance≥0.5 的记忆；${best}` : `激活值尚未落到阈下（recallThreshold=${String(recallThreshold)}）；${best}` };
  }
  return { ok: true, entry: eligible[0].entry, activation: eligible[0].activation, best };
}

/** 自主行动：推理式提示词（产品 `core/inference-prompt.ts`）→ 本地模型 → 一句话。 */
async function speak(clock, entry, activation, url, modelName) {
  const [{ speechSystemOf }, { createLocalEndpointModel }, { createHostHttpPost }] = await Promise.all([dist('core/prompt/index.js'), dist('adapters/model-local-endpoint.js'), dist('adapters/http-post.js')].map(async (file) => import(file)));
  const archive = readJson(ARCHIVE);
  /* 〔TASK-PROMPT-LEGACY-RETIRE〕手工工具：正文＝材料，契约（开头几行＋第 ④ 块）走唯一出口。 */
  const body = [render(snapshot.character?.emotion), snapshot.world?.section ?? '', entry.text,
    `（没有新的用户发言。【动机】主动提起：她自己想起了这条记忆——「${entry.text}」，激活值 ${activation.toFixed(3)} 已落到阈值 ${String(recallThreshold)} 之下。）`]
    .filter((part) => part !== '').join('\n\n');
  const system = speechSystemOf(body, '只输出她主动说出的那一句台词（不要解释、不要旁白、不要写"她"）。');
  const llm = createLocalEndpointModel({ url, model: modelName, httpPost: createHostHttpPost(), nowMilliseconds: () => Date.now(), temperature: config.model?.temperature ?? 0 });
  const text = await llm.complete({ system, messages: [{ role: 'user', content: '推断她此刻自主行动的第一句话。' }], deadline: { __kind: 'timestamp', epochSeconds: clock + config.model.deadlineSeconds } });
  return String(text).replace(/\s+/gu, ' ').trim();
}

async function runOnce(clock) {
  const url = flag('url') ?? config.model?.url; const modelName = flag('model') ?? config.model?.name;
  if (typeof url !== 'string' || typeof modelName !== 'string' || !Number.isFinite(config.model?.deadlineSeconds)) throw new Error('配置缺 model（url／name／deadlineSeconds），不硬编码');
  const decision = decide(clock);
  console.log(`[proactive] 钟=${String(clock)}（${iso(clock)}）`);
  if (!decision.ok) { appendLog(`${iso(clock)} | epoch=${String(clock)} | 未触发：${decision.reason}`); console.log(`[proactive] 未触发：${decision.reason}`); return 0; }
  if (decision.best !== undefined) console.log(`[proactive] ${decision.best}`);
  const reason = `激活值 ${decision.activation.toFixed(3)} < recallThreshold ${String(recallThreshold)} 且 importance ${String(decision.entry.importance)} ≥ 0.5（记忆 ${decision.entry.id}）`;
  let said;
  try { said = await speak(clock, decision.entry, decision.activation, url, modelName); }
  catch (error) { appendLog(`${iso(clock)} | epoch=${String(clock)} | 未触发：模型调用失败（${error instanceof Error ? error.message : String(error)}）`); console.log(`[proactive] 模型调用失败：${error instanceof Error ? error.message : String(error)}`); return 1; }
  appendLog(`${iso(clock)} | epoch=${String(clock)} | 触发 | 原因：${reason} | 她的话：${said}`);
  const updated = lib.memories.map((entry) => (entry.id === decision.entry.id ? { ...entry, lastMentionedAt: clock } : entry));
  writeFileSync(join(ROOT, LIB), `${JSON.stringify({ ...lib, memories: updated }, null, 2)}\n`, 'utf8');
  console.log(`[proactive] 触发：${reason}
[proactive] 她的话：${said}`); return 0;
}

const clockFlag = flag('clock');
const clockOf = () => (clockFlag === undefined ? Math.floor(Date.now() / 1000) : Number(clockFlag));
if (!Number.isFinite(clockOf())) throw new Error(`--clock 需要 epoch 秒，收到 ${String(clockFlag)}`);
if (process.argv.includes('--once') || clockFlag !== undefined) {
  process.exitCode = await runOnce(clockOf());
} else {
  for (;;) { process.exitCode = await runOnce(clockOf()); await new Promise((resolve) => { setTimeout(resolve, checkIntervalMinutes * 60_000); }); }
}
