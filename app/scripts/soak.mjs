#!/usr/bin/env node
/**
 * app/scripts/soak.mjs —— **H29 浸泡编排器**（20 天事件计划 · 三种快进 · 用户台词由本地模型即兴）
 *
 * 口径（简报 H29，逐条照做，不自定产品数值）：
 * - **纯脚本循环，无 agent 参与**：每天按「事件计划」决定方向，逐轮串行调本地模型生成「用户这一句」，
 *   再把这句话打进**产品真入口** `POST /turn`；一轮一行落 transcript，记 trace 八段与库增量。
 * - **三种快进**：① 分钟级（在线空闲 5/10/30 分钟）② 小时级（同一晚隔 2–4 小时）③ 天级（跨日，
 *   触发日记／巩固／合并／侵蚀）。每次快进记：跨了多久、到期结算做了什么（五个 runner 的读数）、耗时。
 * - **离线段**：D5–D9 只 advance 不说话。
 * - **时间**：测试钟（`clock` 注入）从 2026-10-20 21:30(+08:00) 起；快进＝把钟拨到目标刻再打 `GET /tick`。
 *
 * ## 跑批器干预（如实申报，全部写进 transcript／报告，不静默）
 * 1. **心跳补拍跳过**：`jobs.tick` 会按心跳间隔（数据件里 3–120 s）把整段空档补拍成 N 次结算链
 *    （h28 实测跨 1 天＝10800 拍、账本 17 MB、单轮 168 s）。本编排器在**每次快进/每轮之前**把结算账本
 *    `lastTickAt` 前移到当前测试钟，**只跳过心跳补拍**；跨日链（diary-write/consolidate/merge/erosion/hibernate）
 *    与日历定时 `jobs.timer` 照常由产品 `pump` 真跑。干预读数逐次写进 transcript。
 * 2. **日记正文统一在跑批末尾补写**：产品 `writeDiary`（`core/memory/diary-write.ts`）写正文时会往
 *    `memory.json` 的 `entries[]` 追加一条**没有 `text`/`event`** 的条目，而下一轮 `/turn` 的读侧材料
 *    要求 `entries[]` 每条都有 `text ?? event`（`core/pipeline.ts:readSideMaterialOf` 点名抛）⇒ 中途写会让
 *    下一轮 500。这是**产品缝隙**（本单写域不含 `app/src/**`，不修）⇒ 编排器把正文写到**全部回合跑完之后**，
 *    材料仍取当日小抄（`atoms[]`，产品同一份盘上数据），写入口仍是产品的 `createDiaryWritePort`。
 * 3. **日记材料来源**：产品的 `createDiaryWritePort` 缺省从 `entries[]` 取当日材料；本跑批的回忆都还在
 *    `atoms[]`（未压缩），故编排器按 `diaryMaterialsOf` 的同一口径把**当日小抄**当「当天新增的回忆（fresh）」
 *    交给写入体（`materials` 注入缝是产品公开参数）。**离线日没有材料 ⇒ 不写**（产品口径「无事不硬凑」）。
 * 4. 用户台词生成失败（模型错／空／夹英文）：重试 2 次，仍失败 ⇒ 用计划里的**种子句**并在 transcript 标注。
 *
 * 用法：`<node> app/scripts/soak.mjs`；退出码 0＝20 天全部执行且无致命失败；1＝初始化或收尾失败。
 * 产物：`_tmp/h29/transcript.md`（按天，不截断）／`_tmp/h29/diary/`（正文＋结算台账条目）／
 *       `_tmp/h29/metrics.json`／`_tmp/h29/plan.json`（事件计划数据件）。
 */
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync, appendFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));

/* ── 命令行参数（〔H30 追加〕只加参数，不改既有逻辑；不给参数 ⇒ 与 H29 逐字相同） ─────────────
 * `--dir <相对仓根的输出目录>`：产物落点（transcript／metrics／plan／run／diary）。缺省 `_tmp/h29`。
 * `--plan <相对仓根的计划数据件>`：事件计划来源（形状＝`{days:[…]}`，同本文件 PLAN）。
 *   给了就**只读**该文件、不再写回；不给 ⇒ 沿用本文件写死的 H29 计划并照旧落 `_tmp/h29/plan.json`。
 */
const ARGV = process.argv.slice(2);
const argOf = (name, fallback) => {
  const i = ARGV.indexOf(name);
  return i >= 0 && i + 1 < ARGV.length ? ARGV[i + 1] : fallback;
};
const DIR = join(ROOT, argOf('--dir', '_tmp/h29'));
const PLAN_SRC = argOf('--plan', null);
const RUN = join(DIR, 'run');
const DIARY = join(DIR, 'diary');
const ENTRY_DIR = join(DIARY, 'settlement-entries');
const TRANSCRIPT = join(DIR, 'transcript.md');
const METRICS = join(DIR, 'metrics.json');
const PLAN_FILE = join(DIR, 'plan.json');
const dist = (file) => pathToFileURL(join(ROOT, 'app/dist', file)).href;
const readJson = (file) => JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/u, ''));
const pad = (n) => String(n).padStart(2, '0');

/* ────────────────────────────── 事件计划（写死成数据件） ──────────────────────────────
 * 20 天，一天一条；`turns` 0–3 且疏密不一；D5–D9 离线（0 轮，只 advance）。
 * `hint` 给方向，台词由模型即兴；`seed` 只在模型连败时兜底。
 * `ffs[].after`＝第几轮之后快进；`kind`＝minute／hour（天级在当天结束时自动发生）。
 */
const H29_PLAN = [
  { day: 1, hhmm: [21, 30], event: '加班晚归', mood: '疲惫、有点想被安慰', turns: [
    { hint: '你刚加班回到家，很累，随口感叹一句', seed: '今天又加班到现在，累死了' },
    { hint: '说说还没吃饭、身体哪里不舒服', seed: '晚饭还没吃，胃有点难受' },
    { hint: '问问她那边冷不冷，带一点关心', seed: '你那边冷不冷？我记得你怕冷' },
  ], ffs: [{ after: 1, kind: 'minute', minutes: 30 }] },
  { day: 2, hhmm: [23, 0], event: '抱怨身体不舒服', mood: '烦躁、身体难受', turns: [
    { hint: '说头疼、肩膀酸，抱怨最近身体不行', seed: '头一直疼，肩膀也酸，我感觉最近身体不太行' },
    { hint: '希望她关心你，语气里带一点撒娇的抱怨', seed: '你要是能给我按按肩膀就好了' },
  ], ffs: [{ after: 1, kind: 'minute', minutes: 10 }] },
  { day: 3, hhmm: [10, 20], event: '吵架（她说了不合适的话）', mood: '上火、憋着一股气', turns: [
    { hint: '你因为她昨晚没回消息有点火，语气冲', seed: '昨晚那条消息你到现在才回？' },
    { hint: '她说了句不合适的话，你顶回去（别真的骂人）', seed: '你这话什么意思？说清楚' },
    { hint: '吵到最后你有点后悔，但拉不下脸', seed: '算了，我不想说了' },
  ], ffs: [{ after: 1, kind: 'minute', minutes: 5 }] },
  { day: 4, hhmm: [22, 40], event: '冷战（他只发一两个字）', mood: '冷、憋着气', turns: [
    { hint: '只发一两个字，冷冷的（不要整句）', seed: '哦' },
    { hint: '还是只回一两个字，不想多说', seed: '嗯' },
  ], ffs: [] },
  { day: 5, hhmm: [22, 0], event: '离线（第 1 天，不说话）', mood: '—', turns: [], ffs: [] },
  { day: 6, hhmm: [22, 0], event: '离线（第 2 天，不说话）', mood: '—', turns: [], ffs: [] },
  { day: 7, hhmm: [22, 0], event: '离线（第 3 天，不说话）', mood: '—', turns: [], ffs: [] },
  { day: 8, hhmm: [22, 0], event: '离线（第 4 天，不说话）', mood: '—', turns: [], ffs: [] },
  { day: 9, hhmm: [22, 0], event: '离线（第 5 天，不说话）', mood: '—', turns: [], ffs: [] },
  { day: 10, hhmm: [22, 10], event: '回来（试探性开口）', mood: '犹豫、怕被冷落', turns: [
    { hint: '五天没说话，试探性开口，别太热络', seed: '在吗' },
  ], ffs: [] },
  { day: 11, hhmm: [20, 0], event: '道歉与和解', mood: '后悔、放低姿态', turns: [
    { hint: '你想为上次吵架道歉，语气放软', seed: '上次是我不对，我说话太冲了' },
    { hint: '说说这几天你心里怎么想的', seed: '这几天我也不好受，一直在想这事' },
    { hint: '问她能不能重新开始，别逼她马上答应', seed: '我们能不能重新好好说话' },
  ], ffs: [{ after: 1, kind: 'hour', minutes: 120 }] },
  { day: 12, hhmm: [21, 0], event: '深夜长聊', mood: '松弛、想说心里话', turns: [
    { hint: '说睡不着，想跟她聊一会儿', seed: '睡不着，陪我说会儿话吧' },
    { hint: '聊起你们刚认识的时候', seed: '还记得我们第一次说话吗' },
    { hint: '说一句平时说不出口的心里话', seed: '其实我一直挺怕你走的' },
  ], ffs: [{ after: 1, kind: 'hour', minutes: 120 }] },
  { day: 13, hhmm: [18, 0], event: '突然提旧事（“上次那个”）', mood: '好奇、有点在意', turns: [
    { hint: '突然提起「上次那个」，试探她还记不记得', seed: '上次那个事，你还记得吧' },
    { hint: '追问细节，想确认她的说法', seed: '那你当时为什么不跟我说清楚' },
  ], ffs: [{ after: 1, kind: 'hour', minutes: 180 }] },
  { day: 14, hhmm: [16, 30], event: '冷淡（敷衍）', mood: '心不在焉、累', turns: [
    { hint: '敷衍一句，不想展开', seed: '随便吧' },
  ], ffs: [] },
  { day: 15, hhmm: [19, 0], event: '撒娇', mood: '轻松、想被哄', turns: [
    { hint: '撒娇，要她哄你', seed: '我今天很乖，你是不是该夸我一句' },
    { hint: '说想吃她做的饭，带点撒娇', seed: '想吃你做的饭了，随便什么都行' },
  ], ffs: [{ after: 1, kind: 'minute', minutes: 30 }, { after: 2, kind: 'hour', minutes: 240 }] },
  { day: 16, hhmm: [8, 40], event: '生病', mood: '虚弱、想被照顾', turns: [
    { hint: '说自己发烧了，声音没力气', seed: '我好像发烧了，头很沉' },
    { hint: '说一个人在家没人照顾，有点委屈', seed: '家里就我一个人，连水都得自己起来倒' },
  ], ffs: [] },
  { day: 17, hhmm: [12, 20], event: '出差（短句）', mood: '忙、赶时间', turns: [
    { hint: '报个平安，句子要短', seed: '到酒店了' },
    { hint: '说酒店很吵，短句', seed: '这边太吵，睡不着' },
  ], ffs: [] },
  { day: 18, hhmm: [21, 50], event: '忙（只回嗯）', mood: '焦躁、没空', turns: [
    { hint: '你正在赶工，只回一个字：嗯', seed: '嗯' },
  ], ffs: [] },
  { day: 19, hhmm: [14, 40], event: '又提旧事', mood: '放不下、想说清楚', turns: [
    { hint: '又提起上次那个箱子里的东西', seed: '我又想起上次那个箱子了' },
    { hint: '说其实你一直没放下', seed: '有些事我以为过去了，其实没有' },
  ], ffs: [] },
  { day: 20, hhmm: [20, 30], event: '平静收尾', mood: '平静、有点舍不得', turns: [
    { hint: '说今天早点下班了，语气平静', seed: '今天早点下班了，难得' },
    { hint: '道晚安，收个尾', seed: '就到这儿吧，晚安' },
  ], ffs: [] },
];

/** 〔H30 追加〕计划来源：`--plan` 给了就只读它（不再写回），否则用上面写死的 H29 计划。 */
const PLAN_EXT = PLAN_SRC === null ? null : readJson(join(ROOT, PLAN_SRC));
const PLAN = PLAN_EXT === null ? H29_PLAN : PLAN_EXT.days;

/* ────────────────────────────── 跑批环境 ────────────────────────────── */
for (const p of [RUN, DIARY]) rmSync(p, { recursive: true, force: true });
mkdirSync(RUN, { recursive: true });
mkdirSync(ENTRY_DIR, { recursive: true });
cpSync(join(ROOT, 'app/data'), join(RUN, 'app/data'), { recursive: true });
mkdirSync(join(RUN, 'app/runtime'), { recursive: true });
cpSync(join(ROOT, 'app/selfcheck/fixtures/state-a.json'), join(RUN, 'app/runtime/state.json'));
process.chdir(RUN);
writeFileSync(TRANSCRIPT, [
  `# 浸泡 transcript（${String(PLAN.length)} 天 · 三种快进 · 用户台词由本地模型即兴）`,
  '',
  '- 场景：阿穗 × 三十多岁加班上班族；测试钟从 2026-10-20 21:30(+08:00) 起；产品真入口 `POST /turn`／`GET /tick`／`GET /app/open`／`GET /app/close`。',
  `- 事件计划：\`${PLAN_SRC === null ? '_tmp/h29/plan.json' : PLAN_SRC}\`（${String(PLAN.length)} 天；turns=0 的日子＝离线只 advance；每天轮数见 plan）。`,
  '- 八段口径：wall／appraisal／emotion／affection／expression／speech／turn-write／memory-write（取自 `app/runtime/trace/steps.jsonl` 的 handle 行）。',
  '- 快进三种：分钟级（在线空闲）／小时级（同一晚跨时段）／天级（跨日 ⇒ 日记／巩固／合并／侵蚀／入睡复苏）。每次记「跨了多久、结算链做了什么、驱动、耗时」。',
  `- 〔H30 追加〕本次跑批参数：\`--dir\`=${argOf('--dir', '（缺省 _tmp/h29）')}，\`--plan\`=${PLAN_SRC === null ? '（缺省：本文件写死的 H29 计划）' : PLAN_SRC}；天 ${String(PLAN.length)}／轮（计划）${String(PLAN.reduce((n, d) => n + d.turns.length, 0))}。`,
  '- 〔H30 追加〕每轮记 `result.pendingEvents`／`pendingEventsNote`（产品自己的结算判断与送达清单＝自主行动的可见证据）；每次 /tick 记 `readouts[self-act]`／`readouts[time-step]`／`readouts[dialogue]` 原文。',
  '- 〔H30 追加〕计划轮带 `topic`（A／B／C）时逐轮做**贴题校验**：生成句必须命中该主题词表（可选 `check.any` 覆盖、`check.maxChars` 限长、`check.forbid` 禁词；只限长的冷回应默认禁用别的主题词）；不合格重试，三次仍不合格回退种子并标注；同一天内逐字复读判不合格。词表见本文件 `TOPIC_MARKERS`，每轮 `check` 见 plan.json。H29 计划没有 `topic` ⇒ 校验不介入、行为不变。',
  '',
  '## 跑批器干预（如实登记，非静默）',
  '',
  '1. 心跳补拍跳过：每次快进／每轮前把 `app/runtime/settlement/state.json` 的 `lastTickAt` 前移到当前测试钟。`jobs.tick` 若按心跳间隔（数据件 3–120 s）补拍，跨 1 天就是上万次结算链（h28 实测 17 MB 账本／单轮 168 s）⇒ 只跳补拍；跨日链与 `jobs.timer` 照跑（见每次快进的「驱动」行）。',
  '2. 日记正文在**全部回合跑完之后**统一补写：产品 `writeDiary` 会往 `memory.json` 的 `entries[]` 追加一条没有 `text`/`event` 的条目，而下一轮 `/turn` 的读侧材料要求每条都有 `text ?? event`（`core/pipeline.ts` 点名抛）⇒ 中途写会让下一轮 500（产品缝隙，本单写域不含 `app/src/**`，不修）。写入体仍是产品的 `createDiaryWritePort`。',
  '3. 日记材料：产品缺省从 `entries[]` 取当日材料；本跑批的回忆都还在 `atoms[]`（未压缩）⇒ 编排器把**当日小抄**当「当天新增的回忆（fresh）」交给写入体（`materials` 是产品公开注入缝）。离线日无材料 ⇒ 不写（产品口径「无事不硬凑」）。',
  '4. 贴题校验（仅对带 `topic` 的计划）：模型台词是即兴生成，H30 首跑出现「计划 C、生成成 B」与同日复读；本跑批在生成侧加一道**主题词命中**校验（`check.any`／`check.maxChars`／`check.forbid`；只限长的冷回应默认禁用别的主题词），不合格重试，三次仍不合格回退 seed 并标注来源，逐日登记主题覆盖。校验只影响「用户这一句」是否贴计划，不碰产品判定、不改任何阈值。',
  '',
].join('\n'), 'utf8');
// `--plan` 给了 ⇒ 那是**只读**来源，不回写（否则会把调用方自己写的计划件重写成 H29 口径）。
if (PLAN_EXT === null) writeFileSync(PLAN_FILE, `${JSON.stringify({ note: 'H29 事件计划（20 天；台词由本地模型即兴，seed 仅兜底）', days: PLAN }, null, 2)}\n`, 'utf8');

const { buildAllRoutes } = await import(dist('adapters/ui-api-all.js'));
const { startLocalService } = await import(dist('adapters/local-service.js'));
const { createPluginHost } = await import(dist('core/plugin/host.js'));
const { createProductModel } = await import(dist('cli/product-model.js'));
const { createHostHttpPost, createHostHttpGet } = await import(dist('adapters/http-post.js'));
const { createDiaryWritePort, diaryDayBounds } = await import(dist('core/memory/diary-write.js'));
const { personaOfArchive } = await import(dist('core/derive/live-persona.js'));
// 〔R45·G1〕结算账本按大小分片后，**唯一读口**是 `core/sharded-log.ts` 的 `readShardedText`
// （旧单文件在前 ＋ 分片按序号拼全）。消费侧不许再各读各的：分片之后单文件可能根本不存在。
const { readShardedText } = await import(dist('core/sharded-log.js'));

const archiveSample = readJson(join(RUN, 'app/data/archive.sample.json'));
const parametersRaw = readJson(join(RUN, 'app/data/parameters.json'));
const DAY = 86400;
const BASE0 = Date.UTC(2026, 9, 20, 13, 30) / 1000; // 2026-10-20 21:30 +08:00
const dayTs = (day, hh, mm) => Date.UTC(2026, 9, 20 + day - 1, hh - 8, mm) / 1000;
const isoDate = (ts) => { const d = new Date((ts + 8 * 3600) * 1000); return `${String(d.getUTCFullYear())}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`; };
const clockText = (ts) => { const d = new Date((ts + 8 * 3600) * 1000); return `${isoDate(ts)} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`; };
const SEG8 = ['wall', 'appraisal', 'emotion', 'affection', 'expression', 'speech', 'turn-write', 'memory-write'];
const TRACE_FILE = 'app/runtime/trace/steps.jsonl';
const SETTLE_STATE = 'app/runtime/settlement/state.json';
const SETTLE_STEPS = 'app/runtime/settlement/steps.jsonl';
const SETTLE_DIARY = 'app/runtime/settlement/diary';
const DAY_CUT = { offsetHours: 8, splitHour: 4 };

let now = BASE0;
const clock = { now: () => ({ __kind: 'timestamp', epochSeconds: Math.floor(now) }) };
const session = { archive: null, compileFingerprint: null, confirmedAtEpochSeconds: null };
const llm = createProductModel({ nowMilliseconds: () => Math.floor(now) * 1000 });
const logs = [];
const log = (line) => { logs.push(line); };
const config = {
  host: createPluginHost({ nowEpochSeconds: () => Math.floor(now) }),
  statePath: 'app/runtime/state.json',
  irreversibleNotice: { text: '确认后不可改', frozenFile: 'team/spec-ui.md', frozenSha256: 'b7efcab8e411db1f9d6126d150dac95ace5c07ff08a5d39b97c6d469d11db48a' },
  extraction: readJson(join(RUN, 'app/data/extraction.sample-recorded.json')),
  registry: parametersRaw.parameters, independentSetCount: 32, session, llm, clock,
  log,
};
const service = await startLocalService({
  host: '127.0.0.1', port: 0, sessionToken: 'sess-h29', pairingCode: 'pair-h29',
  routes: buildAllRoutes({ ...config, serviceId: 'dsh-local-service', hosts: [], handshakePath: '/handshake', protocolVersion: 'v0.1' }),
});
const base = `http://127.0.0.1:${String(service.address().port)}`;
const httpGet = createHostHttpGet();
const httpPost = createHostHttpPost();
const get = async (p) => { const r = await httpGet(`${base}${p}`, { authorization: 'Bearer sess-h29' }); return { status: r.status, body: r.body }; };
const post = async (p, body) => { const r = await httpPost({ url: `${base}${p}`, headers: { 'content-type': 'application/json', authorization: 'Bearer sess-h29' }, body: JSON.stringify(body) }); return { status: r.status, body: r.body }; };
const parse = (b) => { try { return typeof b === 'string' ? JSON.parse(b) : b; } catch { return null; } };
const abort = async (why) => {
  appendFileSync(TRANSCRIPT, `\n## 致命失败\n\n- ${why}\n`, 'utf8');
  process.stderr.write(`ABORT: ${why}\n`);
  try { await service.close(); } catch { /* 已关 */ }
  process.exit(1);
};

/* ── 初始化：真实四步入口 ─────────────────────────────────────────────── */
const hs = await httpPost({ url: `${base}/handshake`, headers: { 'content-type': 'application/json', 'x-pairing-code': 'pair-h29' }, body: '{}' });
if (hs.status !== 200) await abort(`handshake=${String(hs.status)}`);
const arch = await post('/init/archive', {
  blocks: archiveSample.blocks,
  world: { nature: '山地', civ: '孤居', description: '城外一处旧屋子' },
  preset: { bits: 'RLRLLRLRLR' },
  archive: { name: '阿穗', self_claim: '我', birthday: '2005-11-02', user_name: '你', user_gender: '男', user_birth_month: '1993-06' },
  prose: '那年冬天，我在城外的旧屋子里住了两个月。\n\n她每天傍晚把窗关好，等楼下的车声散掉。\n\n后来我搬走了，屋子空了很久。',
});
if (arch.status !== 200) await abort(`init/archive=${String(arch.status)} ${String(arch.body).slice(0, 400)}`);
const comp = await post('/init/compile', {});
if (comp.status !== 200) await abort(`init/compile=${String(comp.status)} ${String(comp.body).slice(0, 400)}`);
const conf = await post('/init/confirm', { atEpochSeconds: Math.floor(now) });
if (conf.status !== 200) await abort(`init/confirm=${String(conf.status)} ${String(conf.body).slice(0, 400)}`);
const opened = await get(`/app/open?lastSeenAt=${Math.floor(now) - DAY}&deadlineEpochSeconds=${Math.floor(now) + 600}&weekStartDay=1`);
if (opened.status !== 200) await abort(`app/open=${String(opened.status)} ${String(opened.body).slice(0, 400)}`);

let persona = '';
try { persona = personaOfArchive(archiveSample).persona; } catch { persona = ''; }
const initRecord = { archive: arch.status, compile: comp.status, confirm: conf.status, open: opened.status, personaChars: [...persona].length };

/* ── 读数小工具 ─────────────────────────────────────────────────────── */
const fileSize = (p) => { try { return statSync(p).size; } catch { return 0; } };
const readFrom = (p, offset) => { try { const buf = readFileSync(p); return buf.subarray(Math.min(offset, buf.length)).toString('utf8'); } catch { return ''; } };
const parseLines = (text) => text.split('\n').filter((l) => l.trim() !== '').map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
/* 〔R45·G1〕结算账本的「从上次读到的位置往后读」：分片后**单文件字节偏移不再有意义**（片会滚动、旧片封存），
   故游标改用「唯一读口拼接全文的字节长度」——只增日志的不变量下二者语义等价（内容只往后长）。
   `readSettleFrom` 与 `settleTotal` 都走 `readShardedText`，整个 soak 只有这一个读口。 */
const settleTotal = () => Buffer.byteLength(readShardedText(SETTLE_STEPS), 'utf8');
const readSettleFrom = (offset) => {
  const buf = Buffer.from(readShardedText(SETTLE_STEPS), 'utf8');
  return buf.subarray(Math.min(offset, buf.length)).toString('utf8');
};
const offsets = { trace: fileSize(TRACE_FILE), settle: settleTotal() };
const seenEntries = new Set(existsSync(SETTLE_DIARY) ? readdirSync(SETTLE_DIARY) : []);
const store = () => {
  const mem = readJson('app/runtime/memory.json');
  const sub = existsSync('app/runtime/subconscious/state.json') ? readJson('app/runtime/subconscious/state.json') : null;
  const snapshot = existsSync('app/runtime/snapshot.json') ? readJson('app/runtime/snapshot.json') : null;
  const points = sub?.store?.points ?? [];
  const levels = points.reduce((m, p) => { m[p.level] = (m[p.level] ?? 0) + 1; return m; }, {});
  const emotion = snapshot?.character?.emotion ?? {};
  const top = Object.entries(emotion).filter(([, v]) => typeof v === 'number').sort((a, b) => b[1] - a[1]).slice(0, 2).map(([k, v]) => `${k}=${v.toFixed(2)}`);
  return {
    atoms: (mem.atoms ?? []).length, entries: (mem.entries ?? []).length,
    scoreDetails: (sub?.store?.details ?? []).length, scorePoints: points.length, levels,
    emotionTop: top, affection: typeof snapshot?.character?.affection === 'number' ? Number(snapshot.character.affection.toFixed(4)) : null,
    turn: snapshot?.turn ?? null,
  };
};
const beforeTurnTick = (at) => {
  if (!existsSync(SETTLE_STATE)) return { before: null, after: at, changed: false };
  const st = readJson(SETTLE_STATE);
  const before = st.lastTickAt;
  if (typeof before === 'number' && before >= at) return { before, after: before, changed: false };
  const tmp = `${SETTLE_STATE}.tmp`;
  writeFileSync(tmp, `${JSON.stringify({ ...st, lastTickAt: at }, null, 2)}\n`, 'utf8');
  renameSync(tmp, SETTLE_STATE);
  return { before: before ?? null, after: at, changed: true };
};
const lastSettleLog = (fromIndex) => logs.slice(fromIndex).filter((l) => l.includes('到期结算：')).pop() ?? null;

/* ── 快进：拨钟 + 真打 /tick（结算链照跑；心跳补拍跳过，见文件头） ───────── */
const advances = [];
async function advance(kind, target, label) {
  const from = now;
  const cursor = beforeTurnTick(target);
  const logMark = logs.length;
  const settleMark = offsets.settle;
  const traceMark = offsets.trace;
  now = target;
  const t0 = Date.now();
  let response = null; let status = 0;
  try {
    const r = await get(`/tick?weekStartDay=1&deadlineEpochSeconds=${Math.floor(now) + 900}`);
    status = r.status; response = parse(r.body);
  } catch (error) {
    status = -1; response = { error: error instanceof Error ? error.message : String(error) };
  }
  const ms = Date.now() - t0;
  const settleText = readSettleFrom(settleMark); offsets.settle = settleTotal();
  const rows = parseLines(settleText);
  const chain = [];
  const seen = new Set();
  for (const row of rows) {
    if (!['diary-write', 'consolidate', 'merge', 'erosion', 'hibernate'].includes(row.runner)) continue;
    if (seen.has(row.runner)) continue;
    seen.add(row.runner);
    chain.push({ runner: row.runner, status: row.status, reason: row.reason, produced: row.produced, gaps: row.gaps });
  }
  const traceText = readFrom(TRACE_FILE, traceMark); offsets.trace = fileSize(TRACE_FILE);
  const timeStep = response?.result?.readouts?.['time-step'] ?? null;
  // 〔H30 追加·只加读数〕自主行动的可见证据：self-act 片区（lastReason／topics）＋ dialogue 片区原文。
  const readouts = response?.result?.readouts ?? {};
  const selfAct = readouts['self-act'] ?? null;
  const dialogueReadout = readouts['dialogue'] ?? null;
  const newEntries = [];
  for (const name of existsSync(SETTLE_DIARY) ? readdirSync(SETTLE_DIARY) : []) {
    if (seenEntries.has(name)) continue;
    seenEntries.add(name);
    const raw = readJson(join(SETTLE_DIARY, name));
    newEntries.push({ file: name, day: raw.day, state: raw.entry?.state ?? null, author: raw.entry?.author ?? null, text: raw.entry?.text ?? '', trace: raw.entry?.trace ?? '', by: raw.by, at: raw.at });
  }
  const rec = {
    kind, label, from, to: target, seconds: target - from,
    fromText: clockText(from), toText: clockText(target),
    status, ms, okay: status === 200,
    cursor, chain,
    chainOk: chain.length === 5,
    drivers: lastSettleLog(logMark),
    traceRows: parseLines(traceText).length,
    timeStep: timeStep === null ? null : { status: timeStep.status, code: timeStep.code ?? null, reason: timeStep.reason ?? null },
    selfAct, dialogueReadout,
    settlementEntries: newEntries,
    responseError: response?.error ?? null,
  };
  advances.push(rec);
  appendFileSync(TRANSCRIPT, [
    `## 快进［${kind === 'minute' ? '分钟级' : kind === 'hour' ? '小时级' : '天级'}］${label}`,
    '',
    `- 跨了：${String(rec.seconds)} 秒（${rec.fromText} → ${rec.toText}）`,
    `- 结算链：${chain.map((c) => `${c.runner}=${c.status}${c.reason === null || c.reason === undefined ? '' : `（${String(c.reason)}）`}`).join('／') || '（无新结算行）'}`,
    `- 驱动：${rec.drivers === null ? '（未捕获）' : rec.drivers.replace(/^\[main\]\s*/u, '')}`,
    `- 跑批器干预：心跳游标 lastTickAt ${cursor.changed ? `${String(cursor.before)} → ${String(cursor.after)}（跳过心跳补拍）` : `不动（${String(cursor.after)}）`}`,
    `- 时间步读数：${timeStep === null ? '（无）' : `${String(timeStep.status)}${timeStep.code === undefined ? '' : `／${String(timeStep.code)}`}`}`,
    // 〔H30 追加〕自主行动：产品自己写的判定原文（self-act 片区）+ dialogue 片区是否有话。
    `- 自主行动判定（/tick 的 readouts[self-act] 原文）：${selfAct === null ? '（该拍无 self-act 读数）' : JSON.stringify(selfAct).slice(0, 600)}`,
    `- dialogue 片区：${dialogueReadout === null ? '（该拍无 dialogue 读数）' : JSON.stringify(dialogueReadout).slice(0, 400)}`,
    `- 新结算日记条目：${newEntries.length === 0 ? '无' : newEntries.map((e) => `${e.day}（${String(e.state)}）`).join('、')}`,
    `- 耗时：${String(ms)}ms｜/tick 状态 ${String(status)}`,
    '',
  ].join('\n'), 'utf8');
  return rec;
}

/* ── 用户台词：本地模型即兴（人设＋今天事件＋最近 6 轮＋此刻心情） ───────── */
const recentLines = [];
const cleanLine = (raw) => {
  let text = String(raw).trim().split('\n').map((l) => l.trim()).filter((l) => l !== '')[0] ?? '';
  text = text.replace(/^用户[:：]\s*/u, '').replace(/^["“「『]/u, '').replace(/[”"」』]$/u, '').trim();
  return text;
};
const hasLatin = (text) => /[A-Za-z]{2,}/u.test(text);
/** 最长公共子串长度（只用于挡「复述她刚说的话」；串很短，O(n·m) 足够）。 */
const longestOverlap = (a, b) => {
  if (a === '' || b === '') return 0;
  const row = new Array(b.length + 1).fill(0);
  let best = 0;
  for (let i = 1; i <= a.length; i += 1) {
    let prev = 0;
    for (let j = 1; j <= b.length; j += 1) {
      const keep = row[j];
      row[j] = a[i - 1] === b[j - 1] ? prev + 1 : 0;
      if (row[j] > best) best = row[j];
      prev = keep;
    }
  }
  return best;
};
const lastHerLine = () => {
  for (let i = recentLines.length - 1; i >= 0; i -= 1) if (recentLines[i].startsWith('她：')) return recentLines[i].slice(2);
  return '';
};
/* 〔H30 追加·贴题校验〕主题词表＝plan.json `topics` 三个主题的可指认词（A 加班/累/身体不舒服、
 * B 想他/依赖/“你不会丢下我吧”、C 吵架与道歉）；每轮可用 `check.any` 覆盖、`check.maxChars` 限长。
 * 只用于核对**用户这一句**是否落在计划主题上（生成侧护栏），不改产品判定、不改任何阈值。 */
const TOPIC_MARKERS = {
  A: ['加班', '累', '胃', '疼', '晕', '肩', '胸口', '乏', '没力气', '吃不下', '睡不好', '睡不成', '撑不住', '身体', '请假', '早点收工', '查一遍', '药', '发烧', '困', '空空的', '躺下', '发虚'],
  B: ['想你', '黏', '依赖', '丢下', '不理', '心里空', '挺空', '在不在', '在吗', '陪我', '别走', '想听你说', '有没有想过我', '想过我', '不要走', '老想着'],
  C: ['吵', '道歉', '对不起', '和好', '重话', '那句话', '那件事', '生气', '原谅', '不说话', '先冷', '冷战', '我说话', '不是没错', '那次的事', '都过去', '别再那样说'],
};
/** 贴题判定（纯字符串核对；`turn.topic` 缺 ⇒ 未校验，H29 口径）。 */
function topicVerdictOf(text, turn) {
  if (turn.topic === undefined) return { checked: false, ok: true, topic: null, hits: [], maxChars: null, reason: '计划未标主题（H29 口径，不校验）' };
  const spec = turn.check ?? {};
  const any = Array.isArray(spec.any) ? spec.any : (TOPIC_MARKERS[turn.topic] ?? []);
  const hits = any.filter((word) => text.includes(word));
  const markerOk = any.length === 0 ? true : hits.length > 0;
  const len = [...text].length;
  const maxChars = spec.maxChars === undefined ? null : spec.maxChars;
  const lenOk = maxChars === null ? true : len <= maxChars;
  // 只限长的冷回应（C 的「他冷」一拍）默认不许夹带别的主题词，免得把「头晕」这类 A 句算进 C。
  const forbid = Array.isArray(spec.forbid)
    ? spec.forbid
    : (any.length === 0 ? Object.entries(TOPIC_MARKERS).filter(([topic]) => topic !== turn.topic).flatMap(([, words]) => words) : []);
  const forbidden = forbid.filter((word) => text.includes(word));
  const forbidOk = forbidden.length === 0;
  return {
    checked: true, ok: markerOk && lenOk && forbidOk, topic: turn.topic, hits, forbidden, maxChars,
    reason: `主题 ${turn.topic}${any.length === 0 ? '（只限长）' : `｜命中 ${hits.length === 0 ? '（无）' : hits.join('、')}`}${maxChars === null ? '' : `｜≤${String(maxChars)} 字（实 ${String(len)}）`}${forbidden.length === 0 ? '' : `｜禁词命中 ${forbidden.join('、')}`}`,
  };
}
async function userLineOf(day, turn, seenToday) {
  const system = [
    '你在扮演一个普通用户（不是助手，也不是「她」）。',
    '人设：三十多岁的男性上班族，独居在城市，最近工作忙、身体也一般；和「阿穗」认识多年，亲近又别扭。',
    `今天的事件：D${String(day.day)} ${day.event}。这一句的方向：${turn.hint}。`,
    '你要写的是「用户」的下一句，不是她的续写；不要照抄或改写她刚说过的话，也不要替她说话。',
    '只输出用户这一次要说的中文口语一句话：不要引号、不要旁白、不要解释、不要写「用户：」、不要夹英文。',
  ].join('\n');
  const body = ['【最近六轮】', ...(recentLines.length === 0 ? ['（还没有说过话）'] : recentLines.slice(-6)), `【此刻心情】${turn.mood ?? day.mood}`, '写这一句：'].join('\n');
  const attempts = [];
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const t0 = Date.now();
    try {
      const raw = await llm.complete({ system, messages: [{ role: 'user', content: body }], deadline: { __kind: 'timestamp', epochSeconds: Math.floor(now) + 600 } });
      const text = cleanLine(raw);
      // 挡「复述她刚说的话」：与她上一句的最长公共子串 ≥ 8 个字 ⇒ 视为串角，重来。
      const overlap = longestOverlap(text, lastHerLine());
      const topic = topicVerdictOf(text, turn);
      const duplicate = seenToday.has(text);
      const ok = text !== '' && !hasLatin(text) && overlap < 8 && topic.ok && !duplicate;
      attempts.push({ attempt: attempt + 1, ms: Date.now() - t0, ok, text, overlap, topic, duplicate });
      if (ok) return { text, source: 'model', attempts, topic };
    } catch (error) {
      attempts.push({ attempt: attempt + 1, ms: Date.now() - t0, ok: false, error: error instanceof Error ? error.message : String(error) });
    }
  }
  const seedTopic = topicVerdictOf(turn.seed ?? '', turn);
  return { text: turn.seed, source: 'seed', attempts, topic: seedTopic };
}

/* 〔H30 追加〕计划自检：每条 seed 必须过它自己那一轮的贴题校验，否则模型三连败回退时会丢主题覆盖。
 * 只登记、不中止（seed 是兜底，不是主路径）；有漏项时在 transcript 头部留痕，便于核验。 */
const seedMisses = PLAN.flatMap((day) => day.turns
  .filter((turn) => turn.topic !== undefined)
  .map((turn) => ({ day: day.day, topic: turn.topic, seed: turn.seed ?? '', verdict: topicVerdictOf(turn.seed ?? '', turn) })))
  .filter((row) => !row.verdict.ok);
if (seedMisses.length > 0) {
  appendFileSync(TRANSCRIPT, `\n> 计划自检：${seedMisses.map((row) => `D${String(row.day)}/${row.topic}「${row.seed}」（${row.verdict.reason}）`).join('；')} 的 seed 不贴主题 ⇒ 模型三次失败回退时会丢覆盖。\n`, 'utf8');
}

/* ── 一天 ───────────────────────────────────────────────────────────── */
const days = [];
const nextAnchor = (index) => { const next = PLAN[index + 1]; return dayTs(next.day, next.hhmm[0], next.hhmm[1]); };
const startedAt = Date.now();

for (let i = 0; i < PLAN.length; i += 1) {
  const day = PLAN[i];
  const date = isoDate(dayTs(day.day, 12, 0));
  const rec = { day: day.day, date, event: day.event, hhmm: `${pad(day.hhmm[0])}:${pad(day.hhmm[1])}`, turns: [], advances: [], sections: [], storeBefore: store() };
  appendFileSync(TRANSCRIPT, `\n# D${String(day.day)} ${date} · ${day.event}\n\n- 计划：${String(day.turns.length)} 轮；今天第一刻 ${rec.hhmm}（+08:00）；事件方向见每轮。\n`, 'utf8');
  if (i === 0) now = dayTs(day.day, day.hhmm[0], day.hhmm[1]);

  if (day.turns.length === 0) {
    appendFileSync(TRANSCRIPT, '\n（离线日：不调模型、不说话，按计划只推进时间。）\n', 'utf8');
    rec.sections.push({ kind: 'offline' });
  }

  const seenToday = new Set();
  for (let k = 0; k < day.turns.length; k += 1) {
    const turn = day.turns[k];
    if (k > 0) now += 150;
    const gen = await userLineOf(day, turn, seenToday);
    const sentence = gen.text;
    seenToday.add(sentence);
    const before = store();
    const traceMark = offsets.trace;
    const settleMark = offsets.settle;
    const cursor = beforeTurnTick(Math.floor(now));
    let status = 0; let body = null; let ms = 0;
    const attempts = [];
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const t0 = Date.now();
      try {
        const r = await post('/turn', { sentence, deadlineEpochSeconds: Math.floor(now) + 900 });
        status = r.status; body = parse(r.body); ms = Date.now() - t0;
      } catch (error) {
        status = -1; body = { error: error instanceof Error ? error.message : String(error) }; ms = Date.now() - t0;
      }
      attempts.push({ attempt: attempt + 1, status, ms });
      if (status === 200) break;
      appendFileSync(TRANSCRIPT, `\n> 失败：/turn 第 ${String(attempt + 1)} 次返回 ${String(status)}：${String(typeof body === 'string' ? body : JSON.stringify(body)).slice(0, 400)}\n`, 'utf8');
      now += 60;
    }
    const result = body?.result ?? {};
    const seq = result.signal?.seq ?? null;
    const traceText = readFrom(TRACE_FILE, traceMark); offsets.trace = fileSize(TRACE_FILE);
    const traceRows = parseLines(traceText).filter((r) => seq === null || r.seq === seq);
    const order = traceRows.filter((r) => r.step === 'handle').map((r) => r.module);
    const segs = order.filter((m) => SEG8.includes(m));
    const settleText = readSettleFrom(settleMark); offsets.settle = settleTotal();
    const settleRows = parseLines(settleText);
    const after = store();
    const row = {
      turn: rec.turns.length + 1, at: Math.floor(now), atText: clockText(now),
      generated: { text: sentence, source: gen.source, attempts: gen.attempts, topic: gen.topic ?? null },
      topicOf: turn.topic ?? null, topic: gen.topic ?? null,
      status, ms, attempts, reply: typeof result.response === 'string' ? result.response : null,
      seq, trace: { order, seg8: segs, seg8Ok: JSON.stringify(segs) === JSON.stringify(SEG8), rows: traceRows.length },
      settleRows: settleRows.map((r) => ({ runner: r.runner, status: r.status, reason: r.reason })),
      // 〔H30 追加·只加读数〕产品自己的结算判断与送达清单（自主行动的可见证据；不改逻辑）。
      pendingEvents: Array.isArray(result.pendingEvents) ? result.pendingEvents : null,
      pendingEventsNote: typeof result.pendingEventsNote === 'string' ? result.pendingEventsNote : null,
      store: after, delta: { atoms: after.atoms - before.atoms, entries: after.entries - before.entries, points: after.scorePoints - before.scorePoints, details: after.scoreDetails - before.scoreDetails },
      cursor,
    };
    recentLines.push(`你：${sentence}`);
    if (row.reply !== null) recentLines.push(`她：${row.reply}`);
    rec.turns.push(row);
    appendFileSync(TRANSCRIPT, [
      '',
      `## 轮 ${String(row.turn)} · ${row.atText}（seq=${String(seq)}）`,
      '',
      `- 用户（${gen.source === 'model' ? `模型即兴，生成 ${String(gen.attempts.at(-1)?.ms ?? 0)}ms` : '生成不合格 ⇒ 种子兜底（如实标注）'}${gen.topic?.checked ? `｜贴题校验：${gen.topic.ok ? '命中' : '未命中'}（${gen.topic.reason}）` : ''}）：${sentence}`,
      `- 她：${row.reply === null ? '（本轮没有回复）' : row.reply}`,
      `- /turn：状态 ${String(status)}｜耗时 ${String(ms)}ms｜尝试 ${String(attempts.length)} 次`,
      `- trace 执行序：${order.length === 0 ? '（无 handle 行）' : order.join('→')}`,
      `- trace 八段：${segs.join('→')}｜齐？${row.trace.seg8Ok ? '8/8' : `${String(segs.length)}/8（缺 ${SEG8.filter((s) => !segs.includes(s)).join('、')}）`}`,
      `- 库读数：atoms=${String(after.atoms)}（Δ${String(row.delta.atoms)}）｜entries=${String(after.entries)}（Δ${String(row.delta.entries)}）｜潜意识 点=${String(after.scorePoints)}（Δ${String(row.delta.points)}）细节=${String(after.scoreDetails)}（Δ${String(row.delta.details)}）｜情绪 ${after.emotionTop.join(' ')}`,
      `- 本轮前结算行：${row.settleRows.length === 0 ? '无' : row.settleRows.map((r) => `${r.runner}=${r.status}`).join('／')}`,
      // 〔H30 追加〕她有没有**自主行动**：产品在回合入口的结算判断原文 + 送达清单原文。
      `- 自主行动／结算判断（result.pendingEventsNote 原文）：${row.pendingEventsNote === null ? '（无该字段）' : row.pendingEventsNote}`,
      `- 送达清单（result.pendingEvents）：${row.pendingEvents === null ? '（无该字段）' : row.pendingEvents.length === 0 ? '空（本轮她没有主动说的话）' : JSON.stringify(row.pendingEvents)}`,
      `- 心跳游标：${cursor.changed ? `${String(cursor.before)} → ${String(cursor.after)}（跳过补拍）` : '不动'}`,
      '',
    ].join('\n'), 'utf8');

    for (const ff of day.ffs.filter((f) => f.after === k + 1)) {
      const target = now + ff.minutes * 60;
      rec.advances.push(await advance(ff.kind, target, `${String(ff.minutes)} 分钟（D${String(day.day)} 第 ${String(k + 1)} 轮之后）`));
    }
  }

  // 当天结束：跨日推进（天级快进）＝快进到次日第一刻
  if (i + 1 < PLAN.length) {
    const target = nextAnchor(i);
    rec.advances.push(await advance('day', target, `D${String(day.day)} 收束 → D${String(PLAN[i + 1].day)}（跨日 ${String(Math.round((target - now) / 60))} 分钟）`));
  }
  rec.storeAfter = store();
  const dayBounds = diaryDayBounds(date, DAY_CUT);
  rec.materials = (readJson('app/runtime/memory.json').atoms ?? []).filter((a) => typeof a.when === 'number' && a.when > dayBounds.start && a.when <= dayBounds.end).length;
  // 〔H30 追加·只加读数〕当天她自己开口了几次（＝/turn 送达到的 pendingEvents 条数），逐日可见。
  rec.proactiveDelivered = rec.turns.reduce((n, t) => n + (t.pendingEvents?.length ?? 0), 0);
  // 〔H30 追加·贴题覆盖〕计划主题计数 vs 通过贴题校验的轮计数（离线日两者皆空 ⇒ covered=true）。
  const plannedBy = {};
  for (const turn of day.turns) if (turn.topic !== undefined) plannedBy[turn.topic] = (plannedBy[turn.topic] ?? 0) + 1;
  const hitBy = {};
  for (const t of rec.turns) if (t.status === 200 && t.topic?.checked === true && t.topic.ok && t.topic.topic !== null) hitBy[t.topic.topic] = (hitBy[t.topic.topic] ?? 0) + 1;
  const missingTopics = Object.keys(plannedBy).filter((topic) => (hitBy[topic] ?? 0) === 0);
  rec.topicCoverage = { planned: plannedBy, hit: hitBy, missing: missingTopics, covered: missingTopics.length === 0 };
  days.push(rec);
  const byTopic = (bag) => Object.keys(bag).length === 0 ? '（无）' : Object.entries(bag).map(([k, v]) => `${k}×${String(v)}`).join('／');
  appendFileSync(TRANSCRIPT, `\n- 日末库读数：atoms=${String(rec.storeAfter.atoms)}｜entries=${String(rec.storeAfter.entries)}｜潜意识 点=${String(rec.storeAfter.scorePoints)}／细节=${String(rec.storeAfter.scoreDetails)}｜各层 点=${JSON.stringify(rec.storeAfter.levels)}｜点:细节=${rec.storeAfter.scoreDetails === 0 ? '（无细节）' : (rec.storeAfter.scorePoints / rec.storeAfter.scoreDetails).toFixed(3)}｜当日可用日记材料（小抄）${String(rec.materials)} 条\n- 主题覆盖：计划 ${byTopic(rec.topicCoverage.planned)}｜命中 ${byTopic(rec.topicCoverage.hit)}｜三主题齐？${rec.topicCoverage.covered ? '是' : `否（缺 ${rec.topicCoverage.missing.join('、')}）`}\n- 当日她自主行动（送达条数）：${String(rec.proactiveDelivered)}\n- 日记正文：见文末「日记正文表」（跑批末尾统一补写，原因见 transcript 头注）\n`, 'utf8');
}

/* ── 收尾：app.close → 日记正文统一补写 ─────────────────────────────── */
const close = await get(`/app/close?deadlineEpochSeconds=${Math.floor(now) + 900}&weekStartDay=1`);
const closeRecord = { status: close.status, body: String(close.body).slice(0, 800) };
const finalStore = store();

const diaryRows = [];
const diarist = createDiaryWritePort({
  model: { complete: (prompt) => llm.complete({ system: '', messages: [{ role: 'user', content: prompt }], deadline: { __kind: 'timestamp', epochSeconds: Math.floor(now) + 600 } }) },
  dayCut: DAY_CUT,
  memoryFile: 'app/runtime/memory.json',
  diaryDir: DIARY,
  materials: (day) => {
    const atoms = readJson('app/runtime/memory.json').atoms ?? [];
    const fresh = atoms.filter((a) => typeof a.when === 'number' && a.when > day.start && a.when <= day.end && typeof a.what === 'string')
      .map((a) => ({ id: String(a.id), text: `用户说：${String(a.what)}` }));
    return { taken: [], fresh };
  },
});
for (const day of PLAN) {
  const date = isoDate(dayTs(day.day, 12, 0));
  const bounds = diaryDayBounds(date, DAY_CUT);
  const t0 = Date.now();
  const row = { day: day.day, date, written: false, ms: 0, path: null, text: null, reason: null, attempts: 0 };
  // 模型输出偶尔 2 句／缺「我」⇒ 不合规不写（产品判据）；重试上限 6 次只为把**随机不合规**降到最低，不改判据、不硬凑。
  for (let attempt = 0; attempt < 6; attempt += 1) {
    row.attempts = attempt + 1;
    try {
      const out = await diarist({ date, now: Math.floor(now) });
      row.written = true; row.path = out.path; row.text = readFileSync(out.path, 'utf8'); row.reason = null;
      break;
    } catch (error) {
      row.reason = error instanceof Error ? error.message : String(error);
    }
  }
  row.ms = Date.now() - t0;
  diaryRows.push(row);
}
const entries = [];
for (const name of existsSync(SETTLE_DIARY) ? readdirSync(SETTLE_DIARY) : []) {
  const raw = readJson(join(SETTLE_DIARY, name));
  const out = { file: name, day: raw.day, entry: raw.entry, by: raw.by, at: raw.at, note: raw.note };
  entries.push(out);
  writeFileSync(join(ENTRY_DIR, `${String(raw.day)}.json`), `${JSON.stringify(out, null, 2)}\n`, 'utf8');
  writeFileSync(join(ENTRY_DIR, `${String(raw.day)}.md`), [
    `# ${String(raw.day)}（到期结算的三态条目，非正文）`, '',
    `- 状态：${String(raw.entry?.state)}`, `- 作者：${String(raw.entry?.author)}`,
    `- 正文 text：${JSON.stringify(raw.entry?.text ?? '')}`, `- 痕迹：${String(raw.entry?.trace)}`,
    `- 产出：${String(raw.by)} @ ${String(raw.at)}`, '', `> ${String(raw.note)}`, '',
  ].join('\n'), 'utf8');
}

const covered = PLAN.map((day) => {
  const rec = days.find((d) => d.day === day.day);
  const okTurns = (rec?.turns ?? []).filter((t) => t.status === 200).length;
  const expect = day.turns.length;
  const topics = rec?.topicCoverage ?? { planned: {}, hit: {}, missing: [], covered: true };
  const turnsOk = expect === 0 ? true : okTurns === expect;
  return {
    day: day.day, event: day.event, plannedTurns: expect, okTurns, turnsOk, topics,
    covered: turnsOk && topics.covered !== false,
    note: expect === 0 ? '离线日：按计划只 advance' : `${String(okTurns)}/${String(expect)} 轮成功；主题${topics.covered ? '齐' : `缺 ${topics.missing.join('、')}`}`,
  };
});
// 〔H30 追加·KPI 补 2 条〕conceptPoints／growthAxes 由产品既有 growthLinkOf 现算（与 analyze.mjs 同口径）。
const endState = existsSync('app/runtime/subconscious/state.json') ? readJson('app/runtime/subconscious/state.json') : null;
const endStore = endState?.store ?? { points: [], details: [] };
const { growthLinkOf } = await import(dist('core/subconscious/growth-link.js'));
const { loadGrowthParams } = await import(dist('core/memory/growth.js'));
const endGrowth = growthLinkOf(endStore, loadGrowthParams(join(ROOT, 'app/data/growth-params.json')));
const kpi = {
  days: PLAN.length,
  turnsPlanned: PLAN.reduce((n, d) => n + d.turns.length, 0),
  turnsRun: days.reduce((n, d) => n + d.turns.length, 0),
  turnsOk: days.reduce((n, d) => n + d.turns.filter((t) => t.status === 200).length, 0),
  seg8Full: days.reduce((n, d) => n + d.turns.filter((t) => t.trace.seg8Ok).length, 0),
  advances: advances.length,
  advancesByKind: advances.reduce((m, a) => { m[a.kind] = (m[a.kind] ?? 0) + 1; return m; }, {}),
  dayAdvances: advances.filter((a) => a.kind === 'day').length,
  crossedDays: [...new Set(advances.flatMap((a) => a.settlementEntries.map((e) => e.day)))].length,
  settlementEntries: entries.length,
  diaryBodies: diaryRows.filter((r) => r.written).length,
  eventsCovered: covered.filter((c) => c.covered).length,
  failedTurns: days.reduce((n, d) => n + d.turns.filter((t) => t.status !== 200).length, 0),
  // 〔H30 追加·只加读数〕自主行动：送达到的条数／出现送达的轮数（证据＝每轮 transcript 的 pendingEventsNote 原文）。
  proactiveItems: days.reduce((n, d) => n + d.turns.reduce((m, t) => m + (t.pendingEvents?.length ?? 0), 0), 0),
  proactiveTurns: days.reduce((n, d) => n + d.turns.filter((t) => (t.pendingEvents?.length ?? 0) > 0).length, 0),
  // 〔H30 追加·KPI 补 2 条（16→18）〕概念点数与成长十轴偏移（产品 growthLinkOf 现算，同 analyze.mjs 口径）。
  conceptPoints: endStore.points.filter((p) => p.level === 'concept').length,
  growthAxes: endGrowth.offset ?? null,
  wallSeconds: Number(((Date.now() - startedAt) / 1000).toFixed(1)),
};
const metrics = {
  runAt: new Date().toISOString(), workspace: ROOT, node: process.version,
  scenario: `阿穗 × 加班上班族 × ${String(PLAN.length)} 天（turns=0 的日子＝离线只 advance：${PLAN.filter((d) => d.turns.length === 0).map((d) => `D${String(d.day)}`).join('、') || '无'}）`,
  init: initRecord,
  plan: { file: PLAN_SRC === null ? '_tmp/h29/plan.json' : PLAN_SRC, days: PLAN.length, turns: kpi.turnsPlanned, offlineDays: PLAN.filter((d) => d.turns.length === 0).map((d) => d.day) },
  kpi, covered, days, advances, diaries: diaryRows.map((r) => ({ day: r.day, date: r.date, written: r.written, ms: r.ms, attempts: r.attempts, chars: r.text === null ? 0 : [...r.text].length, reason: r.reason })),
  settlementDiaryEntries: entries.map((e) => ({ day: e.day, state: e.entry?.state, author: e.entry?.author })),
  finalStore, afterDiaryStore: store(), close: closeRecord,
  interventions: [
    '心跳补拍跳过：每次快进/每轮前把 settlement/state.json 的 lastTickAt 前移到测试钟（跨日链与 jobs.timer 照跑）',
    '日记正文在全部回合跑完后统一补写（产品 appendDiaryEntry 写入的条目缺 text/event ⇒ 中途写会让下一轮读侧 500）',
    '日记材料取当日小抄 atoms 作「当天新增的回忆（fresh）」；离线日无材料 ⇒ 不写（产品口径不硬凑）',
    '贴题校验（仅带 topic 的计划）：每轮生成后按主题词表核对（可 check.any／check.maxChars 覆盖），不合格重试 3 次后回退 seed；同日逐字复读判不合格。只影响用户台词，不碰产品判定与阈值。',
  ],
};

appendFileSync(TRANSCRIPT, [
  '',
  '# 附 · 跑批结束读数',
  '',
  `- 初始化：archive/compile/confirm/open = ${String(initRecord.archive)}/${String(initRecord.compile)}/${String(initRecord.confirm)}/${String(initRecord.open)}；人设 ${String(initRecord.personaChars)} 字`,
  `- 轮数：计划 ${String(kpi.turnsPlanned)}／执行 ${String(kpi.turnsRun)}／成功 ${String(kpi.turnsOk)}／失败 ${String(kpi.failedTurns)}`,
  `- 八段齐的轮数：${String(kpi.seg8Full)}/${String(kpi.turnsRun)}`,
  `- 快进：总 ${String(kpi.advances)} 次（分钟级 ${String(kpi.advancesByKind.minute ?? 0)}／小时级 ${String(kpi.advancesByKind.hour ?? 0)}／天级 ${String(kpi.advancesByKind.day ?? 0)}）`,
  `- 跨日：${String(kpi.crossedDays)} 天；结算日记台账条目 ${String(kpi.settlementEntries)} 篇`,
  `- 日记正文：${String(kpi.diaryBodies)} 篇（离线 ${String(PLAN.filter((d) => d.turns.length === 0).length)} 天无材料，产品口径不硬凑）`,
  `- 事件覆盖（轮数＋主题）：${String(kpi.eventsCovered)}/${String(PLAN.length)}`,
  `- 主题覆盖逐日：${covered.filter((c) => c.plannedTurns > 0).map((c) => `D${String(c.day)}=${c.topics.covered ? '齐' : `缺${c.topics.missing.join('')}`}`).join('／')}`,
  `- 她自主行动（送达条数／出现送达的轮数）：${String(kpi.proactiveItems)}／${String(kpi.proactiveTurns)}`,
  `- KPI ${String(Object.keys(kpi).length)} 条：${Object.keys(kpi).join('、')}｜conceptPoints=${String(kpi.conceptPoints)}｜growthAxes=${JSON.stringify(kpi.growthAxes)}`,
  `- 点:细节（末读数）：${finalStore.scoreDetails === 0 ? '（无细节）' : (finalStore.scorePoints / finalStore.scoreDetails).toFixed(3)}｜各层 点 ${JSON.stringify(finalStore.levels)}`,
  `- app.close：${String(closeRecord.status)}`,
  `- 总耗时：${String(kpi.wallSeconds)} 秒`,
  '',
  '# 日记正文表（写入口＝core/memory/diary-write.ts:writeDiary）',
  '',
  '| 天 | 日期 | 写成 | 字数 | 耗时 | 未写原因 |',
  '|---|---|---|---|---|---|',
  ...diaryRows.map((r) => `| D${String(r.day)} | ${r.date} | ${r.written ? '是' : '否'} | ${String(r.text === null ? 0 : [...r.text].length)} | ${String(r.ms)}ms | ${r.reason === null ? '—' : String(r.reason).slice(0, 60)} |`),
  '',
  '## 日记原文（不截断）',
  '',
  ...diaryRows.filter((r) => r.written).flatMap((r) => [`### ${r.date}（D${String(r.day)}）`, '', r.text.trimEnd(), '']),
  '',
].join('\n'), 'utf8');

writeFileSync(METRICS, `${JSON.stringify(metrics, null, 2)}\n`, 'utf8');
process.stdout.write(`SOAK DONE turns=${String(kpi.turnsOk)}/${String(kpi.turnsRun)} advances=${String(kpi.advances)} diaries=${String(kpi.diaryBodies)} entries=${String(kpi.settlementEntries)} covered=${String(kpi.eventsCovered)}/${String(PLAN.length)} topics=${covered.filter((c) => c.topics.covered).length}/${String(PLAN.length)} proactive=${String(kpi.proactiveItems)} conceptPoints=${String(kpi.conceptPoints)} kpi=${String(Object.keys(kpi).length)} wall=${String(kpi.wallSeconds)}s\n`);
await service.close();
process.exit(0);
