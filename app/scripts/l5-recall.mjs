#!/usr/bin/env node
/** app/scripts/l5-recall.mjs —— **L5 记忆可见的真跑入口**（判据源＝`team/CLOSED-LOOP.md` 的 L5 行；本件不新造判据）
 *
 * 第二轮接着 L4 那轮跑：① 检索命中上一轮写入的记忆（给命中读数）② 激活值因这次检索而变（同一时刻的前后两读）
 * ③ 回复里的内容**只能在注入文本里找到**（不出现「凭空知道」）。
 *
 * ## 数值从哪来（本文件不新造产品数值）
 * - **检索阈值 τ**：`app/data/approved-values-memory.json` → `compileMemoryNumerics` 的 `tau`（PO-20 团队区间＋点）；
 * - **衰减参数 d / 每次使用的增益**：**文档未载**（`记忆系统` L256 只有「d = 衰减参数」）⇒ 取**既有夹具**
 *   `app/data/stage5-run-a.json` 的 `memoryConfig`（该文件自标「测试输入·非产品数值」），本件不另造；
 * - **第一轮**：直接跑 `l4-turn.mjs` 的 `runOnce`（同一仪器，真模型留档 `real-success`）；
 * - **第二轮回话口**：**不是模型**——只从本件自己收到的注入文本里取回上轮原话（下文 `createEchoFromInjection`）。
 *   真模型第二轮的留档不存在 ⇒ 不冒充模型输出；缺依据一事在报告里单列。
 *
 * 用法：`node app/scripts/l5-recall.mjs [--class C1] [--report]`；退出码：0 三条读数成立 · 1 不成立 · 2 用法错。
 */
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const DIST = (file) => pathToFileURL(join(ROOT, file)).href;
const SELF = 'app/scripts/l5-recall.mjs';
const readJson = (file) => JSON.parse(readFileSync(join(ROOT, file), 'utf8').replace(/^\uFEFF/, ''));
const MARK = '｜用户说：';

/** 第二轮的**用户台词夹具**（测试输入，非产品文案；产品侧台词由会话给）。 */
const ROUND2_SENTENCE = '你还记得我刚才说了什么吗？';

/** 回话口：**不是模型**。只按本件自己收到的注入文本取回上轮原话；注入里没有记忆断面 ⇒ **真抛**（不凭空编）。 */
function createEchoFromInjection() {
  const received = [];
  return {
    received,
    async complete(request) {
      received.push(request);
      const line = request.system.split('\n').find((row) => row.startsWith('- ') && row.includes(MARK));
      if (line === undefined) throw new Error('注入文本里没有记忆断面 ⇒ 取不回上轮内容（不凭空编）');
      return `记得你说：${line.slice(line.indexOf(MARK) + MARK.length)}`;
    },
  };
}

const sleep = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
/** 等真实时钟走过整秒（时钟最小可分辨刻度）——不自定时刻、不拨钟。 */
function tickAfter(epochSeconds) {
  let at = Math.floor(Date.now() / 1000);
  while (at <= epochSeconds) { sleep(100); at = Math.floor(Date.now() / 1000); }
  return at;
}

/** 检索参数：τ 取已批点值；d／增益取既有夹具（测试输入·非产品数值）。缺项真抛。 */
async function retrievalOf() {
  const { buildApprovedMemoryConfig, compileMemoryNumerics } = await import(DIST('app/dist/core/numeric/mem-approved.js'));
  const built = buildApprovedMemoryConfig(readJson('app/data/approved-values-memory.json'));
  if (built.status !== 'resolved') throw new Error(`记忆数值层缺项：${built.reason}`);
  const compiled = compileMemoryNumerics(built.value);
  if (compiled.status !== 'resolved') throw new Error(`记忆数值层越界：${compiled.reason}`);
  const fixture = readJson('app/data/stage5-run-a.json').memoryConfig;
  const d = fixture.activationDecayExponent, usageBoost = fixture.usageBoost;
  if (typeof d !== 'number' || typeof usageBoost !== 'number') throw new Error('夹具缺 d／usageBoost（不补默认值）');
  return { retrievalThreshold: compiled.value.tau, activationDecayExponent: d, usageBoost };
}

/** 跑两轮：第一轮＝L4 真跑；第二轮＝`core/loop/l5-recall.ts`（检索 → 记使用 → 回话）。 */
export async function runRounds({ classId = 'C1' } = {}) {
  const { runOnce } = await import(pathToFileURL(join(ROOT, 'app/scripts/l4-turn.mjs')).href);
  const { runL5Recall } = await import(DIST('app/dist/core/loop/l5-recall.js'));
  const first = await runOnce({ classId, model: 'recorded' });
  const retrieval = await retrievalOf();
  const t2 = tickAfter(first.at), t3 = tickAfter(t2); // t3 > t2 > 写入时刻（t_j 须为正）
  const llm = createEchoFromInjection();
  const result = await runL5Recall(llm, {
    library: [first.result.memory], // 第一轮的 `writeMemory([], …)` ⇒ 库恰这一条
    previousId: first.result.memory.id,
    retrieveAtEpochSeconds: t2,
    afterAtEpochSeconds: t3,
    retrieval,
    system: first.result.injection.text,
    sentence: ROUND2_SENTENCE,
    deadline: { epochSeconds: t3 + 60 }, // 夹具（回话口不读 deadline；产品侧无默认值）
  });
  return { first, result, retrieval, t2, t3 };
}

/** ③ 的锚：上一轮记忆里「用户说」那段原话（不另造关键词表）。 */
export const saidAnchorOf = (entry) => entry.text.slice(entry.text.indexOf(MARK) + MARK.length);

const finite = (value) => typeof value === 'number' && Number.isFinite(value);
const judgeHit = (recalled, previousId, threshold) =>
  recalled.some((row) => row.id === previousId) && recalled.every((row) => finite(row.activation) && row.activation > threshold);
const judgeActivation = (before, after) => finite(before) && finite(after) && after !== before;
const hasAnchor = (anchor) => typeof anchor === 'string' && anchor.trim() !== '';
const judgeGrounded = (reply, systemText, anchor) =>
  typeof reply === 'string' && reply.trim() !== '' && hasAnchor(anchor) && systemText.includes(anchor) && reply.includes(anchor);

/** 三条读数。 */
export function judge({ first, result, retrieval }, anchor = saidAnchorOf(first.result.memory)) {
  return {
    hit: judgeHit(result.recalled, first.result.memory.id, retrieval.retrievalThreshold),
    activation: judgeActivation(result.activationBefore, result.activationAfter),
    grounded: judgeGrounded(result.reply, result.systemText, anchor),
  };
}

/** 三条读数的**负控制**（控制必须判红，否则该读数看不见东西）：①把 τ 抬到该条激活值本身（召回要求严格大于）
 *  ②不记这次使用 ③注入里去掉记忆断面。 */
export async function controls({ first, result, retrieval, t2 }) {
  const { retrieve } = await import(DIST('app/dist/core/memory/library.js'));
  const anchor = saidAnchorOf(first.result.memory);
  const own = result.recalled.find((row) => row.id === first.result.memory.id);
  const raised = retrieve([first.result.memory], t2, { ...retrieval, retrievalThreshold: own.activation });
  const noSection = result.systemText.split('\n记忆断面:')[0];
  return {
    hit: judgeHit(raised.recalled, first.result.memory.id, raised.threshold) === false,
    activation: judgeActivation(result.activationBefore, result.activationBefore) === false,
    grounded: judgeGrounded(result.reply, noSection, anchor) === false,
  };
}

const md = (value) => String(value).replace(/\|/gu, '／');
const sha16 = (file) => createHash('sha256').update(readFileSync(join(ROOT, file))).digest('hex').slice(0, 16).toUpperCase();

/** 报告（数字全部来自本次实跑；不写生成时刻）。 */
function report({ first, result, retrieval, t2, t3 }, ok, ctl) {
  const anchor = saidAnchorOf(first.result.memory);
  const target = result.recalled.map((row) => `${row.id}（激活值 ${row.activation}）`).join('；') || '（无命中）';
  const row = (label, value) => `- ${label}：${value}`;
  const body = [
    '# L5 记忆可见 · 实跑读数（生成物，勿手改）', '',
    '> 由 `node app/scripts/l5-recall.mjs --report` 生成；判据源＝`team/CLOSED-LOOP.md` 的 L5 行。',
    '> 读数为**本次实跑**：时刻取现实钟（「所有时间严格与现实同步」）⇒ 时刻与激活值随运行变，其余字段同输入同值。',
    `> 指纹：\`app/src/core/loop/l5-recall.ts\`＝\`${sha16('app/src/core/loop/l5-recall.ts')}\`；\`${SELF}\`＝\`${sha16(SELF)}\`。`, '',
    '## 结论（三条读数）', '',
    `- ① 检索命中上轮记忆：**${ok.hit ? '成立' : '不成立'}**（命中：${target}；阈值 τ＝${retrieval.retrievalThreshold}）`,
    `- ② 激活值因检索而变：**${ok.activation ? '成立' : '不成立'}**（同一时刻 ${t3} 的前后两读）`,
    `- ③ 不出现「凭空知道」：**${ok.grounded ? '成立' : '不成立'}**（回复里的原话在送给模型的注入文本里**逐字**在）`, '',
    '## 两轮', '',
    `- 第一轮（L4）：用户输入 \`${md(first.input.sentence)}\` → 写入记忆 \`${md(first.result.memory.text)}\`（id \`${first.result.memory.id}\`，时刻 ${first.at}）`,
    `- 第二轮（L5）：用户输入 \`${md(ROUND2_SENTENCE)}\`（**测试台词夹具**）｜检索时刻 ${t2}｜读数时刻 ${t3}`, '',
    '## ① 命中证据（`memory/library.ts` retrieve；召回＝激活值严格大于 τ）', '',
    '| 命中条目 | 激活值（检索时刻） |', '|---|---|',
    ...result.recalled.map((r) => `| ${r.id} | ${r.activation} |`),
    '', row('阈值 τ（`mem.retrieval_threshold_tau` 点值，PO-20）', retrieval.retrievalThreshold),
    row('是否命中上轮条目', String(result.hit)), '',
    '## ② 激活值前后（同一时刻，差只来自「这次检索被记成一次使用」）', '',
    '| 读数 | 激活值 |', '|---|---|',
    `| 检索前（库未记这次使用） | ${result.activationBefore} |`,
    `| 检索后（库已记这次使用） | ${result.activationAfter} |`,
    '', row('Δ（后−前）', result.activationAfter - result.activationBefore),
    row('式子', '`B_i = ln(Σ t_j^(−d))`（`memory/activation.ts`）'), '',
    '## ③ 注入与回复（表述层 + 记忆断面）', '', '```', md(result.memorySection), '```', '',
    row('实际送给模型的全文长度', `${result.systemText.length} 字符`),
    row('上轮原话锚（只在记忆断面里）', `\`${md(anchor)}\``),
    row('锚在注入文本里', String(result.systemText.includes(anchor))),
    row('锚在回复里', String(result.reply.includes(anchor))),
    row('回复（回话口取回；**不是模型**，见缺依据）', `\`${md(result.reply)}\``), '',
    '## 负控制（三条各一份；控制必须判红）', '',
    row('①τ 抬到该条激活值本身 ⇒ 判未命中', String(ctl.hit)),
    row('②不记这次使用 ⇒ 判「激活值没变」', String(ctl.activation)),
    row('③注入里去掉记忆断面 ⇒ 判「凭空」', String(ctl.grounded)), '',
    '## 缺依据（未决，不属本单可裁）', '',
    '- **衰减参数 d 与每次使用的增益**：`记忆系统.md` L256／L258 只给机制与方向、无取值 ⇒ 本件取**既有夹具**',
    '  `app/data/stage5-run-a.json` 的 `memoryConfig`（该文件自标「测试输入·非产品数值」），**不是产品数值**；',
    '- **第二轮的真模型留档不存在** ⇒ 回话口＝本件从注入文本取回上轮原话（**非模型输出**）；要「回复由模型说出」需一次外部真跑并留档；',
    '- **记忆断面在注入器里没有正式位**（`injection.ts` 的 `sections` 只有 archive／expression／constraint，`types/injection.ts` 属别单写域）⇒ 本件在调用侧按行拼接，接入点待裁；',
    '- **第二轮只跑到「检索 → 记使用 → 记忆断面注入 → 回话」**：第二轮的感知／评价／情绪更新不属 L5 三条读数，本件不抄近路代替 L4（L4 已单列）。', '',
  ].join('\n');
  return body;
}

function main(argv) {
  const flag = (name) => { const i = argv.indexOf(`--${name}`); return i === -1 ? undefined : argv[i + 1]; };
  const classId = flag('class') ?? 'C1';
  if (!/^[A-Za-z0-9_-]+$/u.test(classId)) { process.stderr.write(`用法错：--class 收到 ${classId}\n`); return Promise.resolve(2); }
  return runRounds({ classId }).then(async (run) => {
    const ok = judge(run);
    const ctl = await controls(run);
    const allOk = ok.hit && ok.activation && ok.grounded && ctl.hit && ctl.activation && ctl.grounded;
    console.log(`L5①检索命中 — ${ok.hit ? 'PASS' : 'FAIL'}｜上轮 ${run.first.result.memory.id}｜命中 ${run.result.recalled.map((r) => `${r.id}=${r.activation}`).join('；') || '（无）'}｜τ=${run.retrieval.retrievalThreshold}｜控制 抬 τ⇒未命中=${String(ctl.hit)}`);
    console.log(`L5②激活值因检索而变 — ${ok.activation ? 'PASS' : 'FAIL'}｜前 ${run.result.activationBefore} → 后 ${run.result.activationAfter}（时刻 ${run.t3}）｜控制 不记使用⇒判红=${String(ctl.activation)}`);
    console.log(`L5③不凭空知道 — ${ok.grounded ? 'PASS' : 'FAIL'}｜回复=「${run.result.reply}」｜锚在注入文本=${String(run.result.systemText.includes(saidAnchorOf(run.first.result.memory)))}｜控制 去记忆断面⇒判红=${String(ctl.grounded)}`);
    console.log(`[l5-recall] ${allOk ? 'OK' : 'FAIL'}｜class=${classId}｜第一轮模型端口=${run.first.modelSource}`);
    mkdirSync(join(ROOT, '_tmp/l5-recall'), { recursive: true });
    writeFileSync(join(ROOT, '_tmp/l5-recall/record.json'), JSON.stringify({ classId, t2: run.t2, t3: run.t3, retrieval: run.retrieval, recalled: run.result.recalled, activationBefore: run.result.activationBefore, activationAfter: run.result.activationAfter, memorySection: run.result.memorySection, reply: run.result.reply, ok, ctl }, null, 2));
    if (argv.includes('--report')) {
      const out = 'app/reports/l5-recall.md';
      mkdirSync(dirname(join(ROOT, out)), { recursive: true });
      const text = report(run, ok, ctl);
      writeFileSync(join(ROOT, out), text);
      console.log(`[l5-recall] 报告 ${out}（${Buffer.byteLength(text)} B）`);
    }
    return allOk ? 0 : 1;
  }).catch((error) => { process.stderr.write(`[l5-recall] 失败：${error instanceof Error ? error.message : String(error)}\n`); return 1; });
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).then((code) => process.exit(code));
}
