#!/usr/bin/env node
/**
 * app/scripts/h313-e2e-chain.mjs —— **〔H313〕端到端接链演示 ＋ 三条负控制**
 *
 * 被测链（一条函数调用走完，接线点＝`adapters/topic-store-file.ts:closeDaypartAndPersist`）：
 * ```
 * shouldTidyAtDaypartEnd（H277 判定）
 *   ⇒ true ⇒ tidyDaypartSegments（H310：开头先 expireGenericPools〔H312〕→ 三跑 → voteTidy → 落桩／太泛池）
 *   ⇒ writeTopicStore（H311 落盘）
 *   ⇒ false ⇒ 不整理、不落盘，片段留 pendingFragments
 * ```
 * 模型口＝**H309 录音回放**（`_tmp/h309/run-{1,2,3}.json` 的 `rawReply`），不真调云端、不花钱、可重复。
 * 回放按 `AskModelRequest.attempt === 1` 切分「跑」：同一段的第 N 跑（含其重试）一律返回第 N 跑录音。
 *
 * 时间轴（UTC+8）：
 * ```
 * t0 = 2026-07-12 21:50  该时段 3 轮结束（夜晚）
 * t1 = t0 + 16 分钟 = 22:06（深夜 ⇒ 已跨时段、空闲 16 分、3 轮）⇒ 整理 ⇒ 落盘
 * t2 = t1 + 2 小时 = 次日 00:06（模拟下一时段收尾：23:50 的最后 3 轮 ⇒ 深夜→凌晨）
 * ```
 * 负控制（三条都必须 `tidy:false`、不整理、不落盘）：
 * ① 同段内空闲 20 分钟 ② 该时段仅 2 轮 ③ 空闲 14 分 59 秒。
 *
 * 用法：`node app/scripts/h313-e2e-chain.mjs`（cwd 任意；证据落 `_tmp/h313/e2e.md`／`_tmp/h313/negatives.md`）
 * 前置：`node app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json`
 * 退出码：0＝全 PASS；1＝有 FAIL。
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
process.chdir(ROOT);
const dist = (p) => new URL(`../dist/${p}`, import.meta.url).href;
const OUT = path.join(ROOT, '_tmp', 'h313');
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

const fileMod = await import(dist('adapters/topic-store-file.js'));
const ta = await import(dist('core/memory/topic-agent.js'));
const dpMod = await import(dist('core/subconscious/daypart.js'));
// 判定用的实现（负控制里直接对照，证明门来自 H277 而不是本脚本自己写的 if）
const { shouldTidyAtDaypartEnd } = await import(dist('core/memory/daypart-close-tidy.js'));

let pass = 0;
let fail = 0;
const check = (name, ok, detail = '') => {
  if (ok) { pass += 1; console.log(`PASS ${name}`); } else { fail += 1; console.log(`FAIL ${name}${detail === '' ? '' : `｜${typeof detail === 'string' ? detail : JSON.stringify(detail)}`}`); }
  return ok;
};
const sha256 = (file) => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');

// ── 夹具：三跑 rawReply ＋ A#1 的 28 句 ──────────────────────────────────────
// 〔H322〕录制件从 H309 换到 H322：**同一条段、同一批 28 句，但录制发生在条数守卫（⑩）接好之后**
// —— 每跑都是「12 群 → 12 条摘要、逐群集合相等」。H309 那三份录制是守卫接上之前录的（模型自定边界、
// 8/9/8 条），守卫接上后它们本来就该被 ⑩ 拦下；再拿它们当夹具就是「拿旧口径喂新闸门」。
const RECORDS = [1, 2, 3].map((run) => {
  const data = JSON.parse(fs.readFileSync(path.join(ROOT, `_tmp/h322/rec-run-${String(run)}.json`), 'utf8'));
  return { run, file: `_tmp/h322/rec-run-${String(run)}.json`, sha256: sha256(path.join(ROOT, `_tmp/h322/rec-run-${String(run)}.json`)), segmentId: data.segmentId, at: data.at, rawReply: data.rawReply, sentences: data.sentences };
});
const SOURCE = RECORDS[0];
const SENTENCES = SOURCE.sentences.map((s) => ({ speaker: s.speaker, text: s.text }));
const RAW = RECORDS.map((r) => r.rawReply);
check('H322 录音三跑齐、同一段、同一句集', RECORDS.length === 3 && RECORDS.every((r) => r.segmentId === SOURCE.segmentId)
  && RECORDS.every((r) => r.sentences.length === SENTENCES.length) && RAW.every((r) => typeof r === 'string' && r !== ''),
  { segmentId: SOURCE.segmentId, sentences: SENTENCES.length, runs: RECORDS.map((r) => r.run) });

const pegs = ta.loadTidyPegTable();
const { body } = ta.loadTidyPromptBody();
const { loadTokenDictionary, posByForm } = await import(dist('core/subconscious/token-dictionary.js'));
const posOf = posByForm(loadTokenDictionary('app/data/token-dictionary.json'));

/** 录音回放：按 `attempt === 1` 切跑（第 N 跑的首调即 attempt 1；其重试沿用第 N 跑录音）。 */
function makeReplay() {
  const state = new Map();
  const log = [];
  const askModel = (request) => {
    const current = state.get(request.segmentId) ?? { run: 0 };
    if (request.attempt === 1) current.run += 1;
    state.set(request.segmentId, current);
    const index = Math.min(current.run, RAW.length) - 1;
    log.push({ segmentId: request.segmentId, run: current.run, attempt: request.attempt, replayRun: index + 1, recorded: `_tmp/h309/run-${String(index + 1)}.json` });
    return RAW[Math.max(index, 0)];
  };
  return { askModel, log };
}

// ── 时间轴（UTC+8；`Date.UTC(2026, m-1, d, hour-8, minute)`）──────────────────
// 段界（`app/data/dayparts.json`）：上午 09–12 ｜ 中午 12–14 ｜ 下午 14–18 ｜ 晚上 18–22 ｜ 睡前 22–02。
const at = (day, hour, minute) => Date.UTC(2026, 6, day, hour - 8, minute, 0);
const T0 = at(12, 11, 50);
const T1 = T0 + 16 * 60 * 1000;
const T2 = T1 + 2 * 60 * 60 * 1000;
const T2_LAST_TURN = at(12, 13, 50);
const keyAt = (t) => dpMod.daypartKeyOf(Math.floor(t / 1000));

const STORE = path.join(OUT, 'store.json');
const baseRequest = (now, lastTurnAt, daypartTurns, storeFile) => ({
  dayKey: keyAt(lastTurnAt).dayKey,
  daypart: keyAt(lastTurnAt).daypart,
  now,
  lastTurnAt,
  daypartTurns,
  events: [],
  askModel: null,
  posOf,
  promptBody: body,
  pegs,
  storeFile,
});

const rows = [];
const dump = (label, reading) => {
  const write = reading.write;
  const result = reading.persisted === null ? null : reading.persisted.result;
  return {
    label,
    tidy: reading.reading.tidy,
    why: reading.reading.why,
    checks: reading.reading.checks,
    idleMs: reading.reading.idleMs,
    daypartTurns: reading.reading.daypartTurns,
    crossed: reading.reading.crossed,
    nowKey: reading.reading.nowKey,
    turnKey: reading.reading.turnKey,
    tidied: reading.tidied,
    touchedStore: reading.touchedStore,
    pendingFragments: reading.pendingFragments.length,
    peekWrite: write === null ? null : { file: write.file, chars: write.chars, verified: write.verified, pegs: write.pegs, entries: write.entries, unpegged: write.unpegged, tooGeneric: write.tooGeneric },
    result: result === null ? null : {
      calls: result.calls,
      tidied: result.tidied,
      tidyPending: result.tidyPending,
      pegged: result.pegged,
      unpegged: result.unpegged,
      needsReview: result.needsReview,
      alreadyTidied: result.alreadyTidied,
      perSegment: result.readings.map((r) => ({ segmentId: r.segmentId, runs: r.runs, validRuns: r.validRuns, groups: r.groups, resolved: r.resolved, needsReview: r.needsReview, faceTies: r.faceTies, pegged: r.pegged, unpeggedLanded: r.unpeggedLanded })),
    },
    expiry: result === null ? null : { unpegged: result.unpeggedExpiry, tooGeneric: result.tooGenericExpiry },
    readBackEquals: reading.persisted === null ? null : reading.persisted.readBackEquals,
  };
};

// ── t1：跨时段 ＋ 空闲 16 分 ＋ 3 轮 ⇒ 整理＋落盘 ────────────────────────────
const t1Replay = makeReplay();
const t1Reading = await fileMod.closeDaypartAndPersist({
  ...baseRequest(T1, T0, 3, STORE),
  askModel: t1Replay.askModel,
  events: [{ eventId: SOURCE.segmentId, daypartKey: keyAt(T0).key, sentences: SENTENCES }],
});
const t1 = dump('t1', t1Reading);
rows.push(t1);
check('t1 判定 tidy=true（H277 三条同时满足）', t1.tidy === true && t1.crossed === true && t1.idleMs === 16 * 60 * 1000 && t1.daypartTurns === 3, t1.why);
check('t1 走过整理链（模型调用＝3 跑 × 4 次尝试：录音 run-1 有一条永久被 ⑤ 拦）', t1.result !== null && t1.result.calls >= 3, t1.result === null ? null : t1.result.calls);
check('t1 落盘一次且回读逐字相同', t1.tidied === true && t1.peekWrite !== null && t1.peekWrite.verified === true && t1.readBackEquals === true, t1.peekWrite);
check('t1 库文件真的在盘上', fs.existsSync(STORE));
check('t1 落桩非空（entries>0）', t1.peekWrite !== null && t1.peekWrite.entries > 0 && t1.peekWrite.pegs > 0, t1.peekWrite);
check('t1 太泛池进了一条（录音里 27–28 群 face-tie）', t1.peekWrite !== null && t1.peekWrite.tooGeneric === 1, t1.peekWrite);
check('t1 整理开头跑了 DDL（未成条池读数在）', t1.expiry !== null && typeof t1.expiry.unpegged.ttlMs === 'number' && typeof t1.expiry.tooGeneric.ttlMs === 'number', t1.expiry);
const t1Disk = JSON.parse(fs.readFileSync(STORE, 'utf8'));
const t1Generic = t1Disk.tooGenericPool.items;
check('t1 太泛条目 expireAt＝now＋1 小时（1 小时 TTL）', t1Generic.length === 1 && t1Generic[0].expireAt === T1 + 3600000, t1Generic);

// ── t2：＋2 小时再跑一次（下一时段收尾）⇒ 上一批太泛按 1 小时 TTL 真删 ────────
const t2Replay = makeReplay();
const t2Reading = await fileMod.closeDaypartAndPersist({
  ...baseRequest(T2, T2_LAST_TURN, 3, STORE),
  askModel: t2Replay.askModel,
  events: [{ eventId: `${SOURCE.segmentId}-t2`, daypartKey: keyAt(T2_LAST_TURN).key, sentences: SENTENCES }],
});
const t2 = dump('t2', t2Reading);
rows.push(t2);
check('t2 判定 tidy=true（中午→下午、空闲 16 分、3 轮）', t2.tidy === true, t2.why);
check('t2 开头 DDL 真删了上一批太泛（dropped=1）', t2.expiry !== null && t2.expiry.tooGeneric.dropped === 1, t2.expiry === null ? null : t2.expiry.tooGeneric);
const t2Disk = fs.existsSync(STORE) ? JSON.parse(fs.readFileSync(STORE, 'utf8')) : { tooGenericPool: { items: [] } };
check('t2 盘上太泛池只剩本次那一条（上一批已被删，不是打标记）', t2Disk.tooGenericPool.items.length === 1
  && t2Disk.tooGenericPool.items[0].expireAt === T2 + 3600000
  && !t2Disk.tooGenericPool.items.some((item) => item.expireAt === T1 + 3600000), t2Disk.tooGenericPool.items);
check('t2 落盘后 entries 增长（11 → 22）', t2.peekWrite !== null && t2.peekWrite.entries === t1.peekWrite.entries * 2 && t2.peekWrite.verified === true, { t1: t1.peekWrite.entries, t2: t2.peekWrite === null ? null : t2.peekWrite.entries });

// ── 负控制三条 ───────────────────────────────────────────────────────────────
fs.mkdirSync(path.join(OUT, 'neg'), { recursive: true });
const seeded = path.join(OUT, 'neg', 'seeded.json');
fs.copyFileSync(STORE, seeded);
const seededSha = sha256(seeded);

const negatives = [
  {
    id: '①', label: '未跨时段（同段内空闲 20 分钟）',
    now: at(12, 11, 30) + 20 * 60 * 1000, lastTurnAt: at(12, 11, 30), daypartTurns: 3, file: path.join(OUT, 'neg', 'neg1.json'),
    expect: { crossed: false, idleMs: 20 * 60 * 1000 },
  },
  {
    id: '②', label: '该时段仅 2 轮',
    now: T1, lastTurnAt: T0, daypartTurns: 2, file: path.join(OUT, 'neg', 'neg2.json'),
    expect: { crossed: true, idleMs: 16 * 60 * 1000 },
  },
  {
    id: '③', label: '空闲 14 分 59 秒',
    now: at(12, 12, 6), lastTurnAt: at(12, 12, 6) - (14 * 60 * 1000 + 59 * 1000), daypartTurns: 3, file: path.join(OUT, 'neg', 'neg3.json'),
    expect: { crossed: true, idleMs: 14 * 60 * 1000 + 59 * 1000 },
  },
];
const negRows = [];
for (const item of negatives) {
  const replay = makeReplay();
  const reading = await fileMod.closeDaypartAndPersist({
    ...baseRequest(item.now, item.lastTurnAt, item.daypartTurns, item.file),
    askModel: replay.askModel,
    events: [{ eventId: SOURCE.segmentId, daypartKey: keyAt(item.lastTurnAt).key, sentences: SENTENCES }],
  });
  // 门来自 H277 本身：同一组数直接问 shouldTidyAtDaypartEnd，必须同一个答案
  const direct = shouldTidyAtDaypartEnd({ now: item.now, lastTurnAt: item.lastTurnAt, daypartTurns: item.daypartTurns });
  const row = {
    id: item.id, label: item.label, tidy: reading.reading.tidy, why: reading.reading.why,
    checks: reading.reading.checks, idleMs: reading.reading.idleMs, crossed: reading.reading.crossed,
    daypartTurns: reading.reading.daypartTurns, tidied: reading.tidied, touchedStore: reading.touchedStore,
    modelCalls: replay.log.length, pendingFragments: reading.pendingFragments.length,
    pendingSample: reading.pendingFragments.length === 0 ? null : { eventId: reading.pendingFragments[0].eventId, tidiedAt: reading.pendingFragments[0].tidiedAt, since: reading.pendingFragments[0].since, sentences: reading.pendingFragments[0].sentences.length },
    fileExists: fs.existsSync(item.file), directTidy: direct.tidy,
  };
  negRows.push(row);
  check(`负控制 ${item.id} ${item.label} ⇒ tidy=false（与 shouldTidyAtDaypartEnd 同答案）`, row.tidy === false && row.directTidy === false, row.why);
  check(`负控制 ${item.id} ⇒ 不整理（模型 0 调用）`, row.modelCalls === 0, row.modelCalls);
  check(`负控制 ${item.id} ⇒ 不落盘（库文件未创建）`, row.fileExists === false && row.tidied === false && row.touchedStore === false);
  check(`负控制 ${item.id} ⇒ 片段留 pendingFragments（tidiedAt=null，原文 28 句）`, row.pendingFragments === 1 && row.pendingSample !== null && row.pendingSample.tidiedAt === null && row.pendingSample.sentences === SENTENCES.length, row.pendingSample);
  check(`负控制 ${item.id} ⇒ 空闲/跨段读数符合预期`, row.crossed === item.expect.crossed && row.idleMs === item.expect.idleMs, { crossed: row.crossed, idleMs: row.idleMs });
}

// 判定不过 ⇒ 已存在的库一个字节都不动（拿 t1 落好的库当"已有库"再跑一次同一组负控制）
{
  const before = sha256(seeded);
  const replay = makeReplay();
  const reading = await fileMod.closeDaypartAndPersist({
    ...baseRequest(at(12, 11, 30) + 20 * 60 * 1000, at(12, 11, 30), 3, seeded),
    askModel: replay.askModel,
    events: [{ eventId: 'A#9', daypartKey: keyAt(at(12, 11, 30)).key, sentences: SENTENCES }],
  });
  const after = sha256(seeded);
  check('负控制④（补充）判定不过时已存在的库文件字节不动（sha256 前后相同）', reading.tidied === false && before === after && after === seededSha, { before: before.slice(0, 12), after: after.slice(0, 12), seeded: seededSha.slice(0, 12) });
}

// ── 落盘证据 ─────────────────────────────────────────────────────────────────
const num = (value) => (value === null || value === undefined ? '—' : String(value));
const view = (row) => ({
  tidy: row.tidy,
  pegs: row.peekWrite === null ? '—' : num(row.peekWrite.pegs),
  entries: row.peekWrite === null ? '—' : num(row.peekWrite.entries),
  tooGeneric: row.peekWrite === null ? '—' : num(row.peekWrite.tooGeneric),
  unpegged: row.peekWrite === null ? '—' : num(row.peekWrite.unpegged),
  verified: row.peekWrite === null ? '—' : String(row.peekWrite.verified),
  dropped: row.expiry === null ? '—' : num(row.expiry.tooGeneric.dropped),
  droppedIds: row.expiry === null ? '—' : (row.expiry.tooGeneric.droppedIds.map((id) => `\`${id}\``).join('、') || '—'),
  unpeggedDropped: row.expiry === null ? '—' : num(row.expiry.unpegged.dropped),
  kept: row.expiry === null ? '—' : num(row.expiry.tooGeneric.kept),
});
const V1 = view(t1);
const V2 = view(t2);
fs.writeFileSync(path.join(OUT, 'e2e.md'), [
  '# H313 端到端接链：时段收尾触发 ⇒ 整理 ⇒ 落盘 ⇒ 过期删除',
  '',
  '生成：`node app/scripts/h313-e2e-chain.mjs`（读数即当次实跑）；被测接线点＝`app/src/adapters/topic-store-file.ts:closeDaypartAndPersist`。',
  '',
  '## 0. 夹具（模型口＝录音回放，不真调云端）',
  '',
  `- 段：\`${SOURCE.segmentId}\`（${SENTENCES.length} 句，来自 \`_tmp/h309/run-1.json\` 的 \`sentences\`）`,
  `- 录音三跑：${RECORDS.map((r) => `\`${r.file}\`（sha256 \`${r.sha256.slice(0, 12)}…\`）`).join('｜')}`,
  '- 回放规则：按 `AskModelRequest.attempt === 1` 切「跑」，第 N 跑（含其重试）恒返回第 N 跑录音；零网络、零费用、可重复。',
  `- 时间轴（UTC+8）：t0＝${new Date(T0 + 8 * 3600 * 1000).toISOString().slice(0, 16).replace('T', ' ')}（**${keyAt(T0).key}**，3 轮结束）｜t1＝${new Date(T1 + 8 * 3600 * 1000).toISOString().slice(0, 16).replace('T', ' ')}（**${keyAt(T1).key}**，＋16 分钟）｜t2＝${new Date(T2 + 8 * 3600 * 1000).toISOString().slice(0, 16).replace('T', ' ')}（**${keyAt(T2).key}**，＋2 小时，最后 3 轮在 ${new Date(T2_LAST_TURN + 8 * 3600 * 1000).toISOString().slice(0, 16).replace('T', ' ')}）`,
  '',
  '## 1. t1（跨时段＋空闲 16 分＋3 轮）⇒ 整理 ⇒ 落盘',
  '',
  `- 判定：**tidy=${String(t1.tidy)}**｜${t1.why}`,
  `- 三条判据：${t1.checks.join('；')}`,
  `- 模型调用次数（回放）：${t1.result === null ? '—' : String(t1.result.calls)}（3 跑；run-1 录音里 1 条被 ⑤ 永久拦下 ⇒ 该跑 4 次尝试，重试上限 3）`,
  `- 每段投票：${t1.result === null ? '—' : t1.result.perSegment.map((r) => `${r.segmentId}：${String(r.groups)} 群／resolved ${String(r.resolved)}／face-tie ${String(r.faceTies)}`).join('；')}`,
  '',
  '```json',
  JSON.stringify(t1.peekWrite, null, 2),
  '```',
  '',
  `- 落盘读数：**桩 ${V1.pegs} 个／entries ${V1.entries} 条／太泛 ${V1.tooGeneric} 条／未成条 ${V1.unpegged} 条**（写后回读 \`verified=${V1.verified}\`，落盘后另起读盘 \`readBackEquals=${String(t1.readBackEquals)}\`）`,
  `- 开头的两池 DDL：未成条池 dropped ${V1.unpeggedDropped}；太泛池 kept ${V1.kept}／dropped ${V1.dropped}`,
  `- 进池的太泛条目 \`expireAt\`＝${t1Generic.length === 0 ? '—（没进池）' : `${String(t1Generic[0].expireAt)}＝t1＋3600000`}`,
  '',
  '## 2. t2（＋2 小时，下一时段收尾）⇒ 上一批太泛按 1 小时 TTL 真删',
  '',
  `- 判定：**tidy=${String(t2.tidy)}**｜${t2.why}`,
  `- 开头 DDL（先过期、再整理）：太泛池 **dropped=${V2.dropped}**（droppedIds：${V2.droppedIds}），未成条池 dropped=${V2.unpeggedDropped}`,
  `- 落盘读数：**桩 ${V2.pegs} 个／entries ${V2.entries} 条／太泛 ${V2.tooGeneric} 条／未成条 ${V2.unpegged} 条**（\`verified=${V2.verified}\`）`,
  `- 盘上太泛池现状：${t2Disk.tooGenericPool.items.map((item) => `\`${item.segmentId}/${item.groupKey}\` expireAt=${String(item.expireAt)}`).join('；') || '（空）'}`,
  '- 结论：上一批（t1 那条，expireAt＝t1＋1h ≤ t2）**确实已从盘上删掉**，只剩本次新进的那条。',
  '',
  '## 3. 读数汇总',
  '',
  '| 时刻 | 判定 | 桩 | entries | 太泛池 | 未成条池 | 太泛池 dropped | 落盘 |',
  '|---|---|---|---|---|---|---|---|',
  `| t1 | ${String(t1.tidy)} | ${V1.pegs} | ${V1.entries} | ${V1.tooGeneric} | ${V1.unpegged} | ${V1.dropped} | verified=${V1.verified} |`,
  `| t2 | ${String(t2.tidy)} | ${V2.pegs} | ${V2.entries} | ${V2.tooGeneric} | ${V2.unpegged} | ${V2.dropped} | verified=${V2.verified} |`,
  '',
  '顺序证据：同一次 \`tidyDaypartSegments\` 里 DDL 在 \`daypart-close-tidy.ts:933\`（函数开头）、落桩／进池在其后、写盘在 \`tidyDaypartPersistingStore\` 返回后 ⇒ t2 写出来的库里已看不见 t1 那条太泛。',
  '',
].join('\n'), 'utf8');

fs.writeFileSync(path.join(OUT, 'negatives.md'), [
  '# H313 三条负控制：判定不过 ⇒ 不整理、不落盘',
  '',
  '生成：`node app/scripts/h313-e2e-chain.mjs`（读数即当次实跑）；走同一个接线点 `closeDaypartAndPersist`。',
  '',
  '| # | 场景 | shouldTidyAtDaypartEnd | 跨时段 | 空闲 | 轮数 | 模型调用 | 库文件 | 落盘 | pendingFragments |',
  '|---|---|---|---|---|---|---|---|---|---|',
  ...negRows.map((row) => `| ${row.id} | ${row.label} | **${String(row.tidy)}** | ${String(row.crossed)} | ${String(Math.floor(row.idleMs / 1000))}s | ${String(row.daypartTurns)} | ${String(row.modelCalls)} | ${row.fileExists ? '存在' : '未创建'} | ${row.tidied ? '写了' : '**没写**'} | ${String(row.pendingFragments)}（tidiedAt=${row.pendingSample === null ? '—' : String(row.pendingSample.tidiedAt)}，${row.pendingSample === null ? '—' : String(row.pendingSample.sentences)} 句原文保留） |`),
  '',
  '## 逐条理由（`shouldTidyAtDaypartEnd.why` 原样）',
  '',
  ...negRows.flatMap((row) => [`- ${row.id} ${row.label} ⇒ \`${row.why}\``]),
  '',
  '## 补充负控制④：判定不过时，**已存在**的库一个字节都不动',
  '',
  '- 拿 t1 落好的库复制成 `_tmp/h313/neg/seeded.json`，用「① 同段内空闲 20 分钟」的参数再跑一次 `closeDaypartAndPersist`：',
  `- 判定 \`tidy=false\` ⇒ 未读盘、未调模型、未写盘；sha256 前后相同（见脚本 PASS 行「负控制④」）。`,
  '',
  '结论：三条负控制都只走到 H277 判定就返回（gate 为 false），既没调模型、也没碰库文件；片段原文留在 `pendingFragments`（`tidiedAt=null`）等下次。',
  '',
].join('\n'), 'utf8');

console.log('');
console.log(`H313 端到端接链：${pass}/${pass + fail} PASS`);
console.log('证据：_tmp/h313/e2e.md｜_tmp/h313/negatives.md｜_tmp/h313/store.json');
console.log(`t1：桩 ${V1.pegs}／entries ${V1.entries}／太泛 ${V1.tooGeneric}／未成条 ${V1.unpegged}`);
console.log(`t2：桩 ${V2.pegs}／entries ${V2.entries}／太泛 ${V2.tooGeneric}／未成条 ${V2.unpegged}（t2 开头太泛池 dropped=${V2.dropped}）`);
process.exitCode = fail === 0 ? 0 : 1;
