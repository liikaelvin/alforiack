#!/usr/bin/env node
/**
 * app/scripts/h278-topic-agent-check.mjs —— H278 话题归并交云端 自检（只读 dist 与 data，不写产品态、不联网）。
 *
 * 判据：
 *  T1 数据件一致：`app/data/topic-line-schema.json` 的 params 与 `topic-agent.ts` 导出常量逐项相等。
 *  T2 提示词规则：先读话题库／只能从给定 id 选／不许编 id／虚词表／形散神不散／改名／只回一行 JSON；
 *     请求必带 thinking:{type:'disabled'}、max_tokens ≥ 300、temperature 0。
 *  T3 六条结构化校验逐条造反例：① action 三选一（岔口／合并停止产出 ⇒ 拦） ② 接已有的 topicId ＋ afterEventId
 *     必须真实存在（缺 afterEventId／段悬空／段在别的线上 ⇒ 拦） ③ new 名字非虚词
 *     ④ summary ≤25 字非空 ⑤ drop 的 why 非空 ⑥ 事实（数字／专名／宾语须在原文）。
 *  T4 重试：坏一次后好 → attempts=2 且第二次提示词带具体错误；三次都坏 → pending 带 lastError。
 *  T5 改名：merge 带 renameTo → 名字变、nameHistory 记 from/to/at/why、旧名不丢；空串 renameTo＝不改名。
 *  T6 drop：不建线、lines 不变、why 进读数。
 *  T7 new：id 以 ts: 开头且序号递增。
 *  T8 幂等与追加：同 eventId 二次出现 ⇒ alreadyMerged（零调用）；entry 只追加不改写历史。
 *  T9 零云端／无字面相似度兜底：本件与接线文件里无 fetch／密钥名／端点；topic-agent.ts 里无 theta／jaccard／similarity。
 *  T10 θ 已标 deprecated（app/data/topic-merge.json）且未被物理删。
 *  T11 接线：`daypart-close-topic-line.ts` 导出 tidyDaypartTopicLines（复用 buildTidyQueue）并走 mergeTopicLines；端到端（stub 模型）能落库。
 *
 * 用法：node app/scripts/h278-topic-agent-check.mjs
 * 退出码：0＝全 PASS；1＝有 FAIL。
 * 前置：node app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
process.chdir(ROOT);
const dist = (p) => new URL(`../dist/${p}`, import.meta.url).href;

const ta = await import(dist('core/memory/topic-agent.js'));
const dc = await import(dist('core/memory/daypart-close-tidy.js'));
const dctl = await import(dist('core/memory/daypart-close-topic-line.js'));

let pass = 0;
let fail = 0;
function check(name, cond, detail) {
  if (cond) { pass += 1; console.log(`PASS ${name}`); }
  else { fail += 1; console.log(`FAIL ${name}${detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`); }
}
async function throwsAsync(fn) {
  try { await fn(); return false; } catch { return true; }
}

const schema = JSON.parse(fs.readFileSync('app/data/topic-line-schema.json', 'utf8'));
const P = schema.params;
const mergeJson = JSON.parse(fs.readFileSync('app/data/topic-merge.json', 'utf8'));

// ── T1 数据件一致 ────────────────────────────────────────────────────────────
console.log('── T1 数据件一致');
check('T1 idPrefix', P.idPrefix === ta.TOPIC_LINE_ID_PREFIX, P.idPrefix);
check('T1 recentSummaries', P.recentSummaries === ta.TOPIC_LINE_RECENT_SUMMARIES, P.recentSummaries);
check('T1 summaryMaxChars', P.summaryMaxChars === ta.TOPIC_SUMMARY_MAX_CHARS, P.summaryMaxChars);
check('T1 renameWhyMaxChars', P.renameWhyMaxChars === ta.TOPIC_RENAME_WHY_MAX_CHARS, P.renameWhyMaxChars);
check('T1 whyMaxChars', P.whyMaxChars === ta.TOPIC_WHY_MAX_CHARS, P.whyMaxChars);
check('T1 nameMaxChars', P.nameMaxChars === ta.TOPIC_NAME_MAX_CHARS, P.nameMaxChars);
check('T1 virtualWords', JSON.stringify(P.virtualWords) === JSON.stringify([...ta.TOPIC_VIRTUAL_WORDS]), P.virtualWords);
check('T1 maxAttempts', P.maxAttempts === ta.TOPIC_AGENT_MAX_ATTEMPTS, P.maxAttempts);
check('T1 directMax（H285 起整段喂：不截断；schema 的 directMax 记作「不截断」）', P.directMax === '不截断（H285 起整段喂；旧读数 6 句已作废）' && ta.TOPIC_DIRECT_MAX === Number.POSITIVE_INFINITY, P.directMax);
check('T1 promptVersion', P.promptVersion === ta.TOPIC_AGENT_PROMPT_VERSION, P.promptVersion);
check('T1 maxTokens ≥300', P.maxTokens === ta.TOPIC_AGENT_MAX_TOKENS && P.maxTokens >= 300, P.maxTokens);
check('T1 temperature', P.temperature === ta.TOPIC_AGENT_TEMPERATURE && P.temperature === 0, P.temperature);
check('T1 thinking disabled', P.thinking.type === 'disabled' && ta.TOPIC_AGENT_THINKING.type === 'disabled', P.thinking);

// ── 夹具 ─────────────────────────────────────────────────────────────────────
// 〔H284〕事实校验按**词性表**判（数字／专名／宾语），注入口径从「实词取法」换成词性表：
// `token-dictionary.ts:posByForm`（与 `topicPosOf`／`nounFormsOf` 同一份）。
const { loadTokenDictionary, posByForm } = await import(dist('core/subconscious/token-dictionary.js'));
const posOf = posByForm(loadTokenDictionary('app/data/token-dictionary.json'));
const sentencesOf = (texts) => texts.map((text, i) => ({ id: `s${String(i + 1)}`, text }));
const reply = (obj) => JSON.stringify(obj);
const line = (id, name, entries, firstAt = 0) => ({
  id,
  name,
  nameHistory: [],
  entries: entries.map((e, i) => ({ eventId: e.eventId, summary: e.summary, at: e.at ?? firstAt + i })),
  firstAt,
  lastAt: firstAt + entries.length,
  hits: entries.length,
});
const LINES = [
  line('ts:1', '四十天远行', [{ eventId: 'e1', summary: '下个月要走四十天' }], 1000),
  line('ts:2', '年终写作', [{ eventId: 'e2', summary: '年终那块写完了' }, { eventId: 'e3', summary: '最后一段念给他听' }], 2000),
];

// ── T2 提示词与请求 ──────────────────────────────────────────────────────────
console.log('── T2 提示词与请求');
const ctx = ta.topicContextOf({ sentences: sentencesOf(['下个月要走一趟，远一点，四十天。', '四十天。', '能发。', '我不翻。', '等着。', '好。', '嗯。']) });
const lib = ta.topicLibraryOf(LINES);
const prompt = ta.buildTopicPrompt('ev:1', ctx, lib);
const promptBody = ta.loadTopicMergePrompt();
check('T2 提示词正文取自 prompts/topic-merge.v8.md（单一事实源）', prompt.startsWith(promptBody) && promptBody.length > 500 && promptBody.includes('接已有') && promptBody.includes('开新线') && promptBody.includes('不落线') && promptBody.includes('afterEventId'), promptBody.slice(0, 40));
check('T2 正文文件路径常量', ta.TOPIC_AGENT_PROMPT_PATH === 'prompts/topic-merge.v8.md' && fs.existsSync(ta.TOPIC_AGENT_PROMPT_PATH), ta.TOPIC_AGENT_PROMPT_PATH);
check('T2 本条输入按甲／乙两样给', prompt.includes('【甲】现有话题线清单') && prompt.includes('【乙】对话段原文'));
check('T2 话题库带 id＋名字＋摘要', prompt.includes('ts:1') && prompt.includes('四十天远行') && prompt.includes('下个月要走四十天'));
check('T2 截断标注（H285 起整段喂：7 句全给、不截断、无截断标注）', ctx.truncated === false && ctx.sentences.length === 7 && !prompt.includes('已截断'), ctx.sentences.length);
check('T2 重试提示词带具体错误', ta.buildTopicPrompt('ev:1', ctx, lib, ['④ summary 必须非空']).includes('上一次回复没通过校验：④ summary 必须非空'));
check('T2 中文三选一被校验收下（接已有／开新线／不落线）', ta.validateTopicAction({ action: '开新线', lineName: '四十天远行', summary: '下个月要走四十天' }, [], ['下个月要走四十天'], posOf).ok === true && ta.validateTopicAction({ action: '接已有', lineId: 'ts:1', afterEventId: 'e1', summary: '下个月要走四十天' }, LINES, ['下个月要走四十天'], posOf).ok === true && ta.validateTopicAction({ action: '不落线', summary: '下个月要走四十天', why: '纯寒暄' }, LINES, ['下个月要走四十天'], posOf).ok === true);
check('T2 中文改名四字段被收下（renamedTo／renamedWhy）', ta.validateTopicAction({ action: '接已有', lineId: 'ts:1', afterEventId: 'e1', summary: '下个月要走四十天', renamedTo: '四十天远行', renamedWhy: '新段扩展' }, LINES, ['下个月要走四十天'], posOf).ok === true);
check('T2 旧英文口径与旧中文名（落线／开线）作同义词收', ta.validateTopicAction({ action: '落线', lineId: 'ts:1', afterEventId: 'e1', summary: '下个月要走四十天' }, LINES, ['下个月要走四十天'], posOf).ok === true && ta.validateTopicAction({ action: 'new', lineName: '四十天远行', summary: '下个月要走四十天' }, [], ['下个月要走四十天'], posOf).ok === true);
const seen = [];
const request = await (async () => {
  await ta.mergeTopicLines({
    lines: [], segments: [{ eventId: 'ev:1', daypartKey: '2026-07-12#晚上', sentences: sentencesOf(['下个月要走四十天。']) }],
    now: 0, posOf,
    askModel: (r) => { seen.push(r); return reply({ action: 'new', topicName: '四十天远行', summary: '下个月要走四十天' }); },
  });
  return seen[0];
})();
check('T2 请求带 thinking disabled', request.thinking.type === 'disabled');
check('T2 请求 max_tokens ≥300', request.maxTokens >= 300 && request.maxTokens === 400, request.maxTokens);
check('T2 请求 temperature 0', request.temperature === 0);
check('T2 请求带 promptVersion', request.promptVersion === 'h291-v8');

// ── T3 六条校验逐条造反例 ────────────────────────────────────────────────────
console.log('── T3 六条校验');
const texts = sentencesOf(['下个月要走四十天。', '他说旧街那趟不去了。']);
const good = { action: 'merge', topicId: 'ts:1', afterEventId: 'e1', summary: '他说要走四十天' };
const v0 = ta.validateTopicAction(good, LINES, texts.map((s) => s.text), posOf);
check('T3 正例全过（六条读数齐）', v0.ok === true && v0.checks.length === 6 && v0.checks.every((c) => c.ok), v0.checks);
check('T3 读数编号逐条 ①…⑥', v0.checks.map((c) => c.id).join('') === '①②③④⑤⑥');
check('T3 归一后带 afterEventId（承接位置进读数）', v0.action !== null && v0.action.afterEventId === 'e1', v0.action);
const bad1 = ta.validateTopicAction({ ...good, action: 'merge2' }, LINES, ['下个月要走四十天'], posOf);
check('T3 ① action 不在三选一 ⇒ 拦', bad1.ok === false && bad1.checks[0].ok === false && bad1.errors.some((e) => e.startsWith('①')));
const bad1b = ta.validateTopicAction({ ...good, action: '分岔' }, LINES, ['下个月要走四十天'], posOf);
check('T3 ① 岔口停止产出 ⇒ 拦且说明', bad1b.ok === false && bad1b.checks[0].ok === false && bad1b.errors.some((e) => e.includes('停止产出')), bad1b.errors);
const bad1c = ta.validateTopicAction({ ...good, action: 'join', mergeFrom: [{ lineId: 'ts:1', afterEventId: 'e1' }, { lineId: 'ts:2', afterEventId: 'e2' }] }, LINES, ['下个月要走四十天'], posOf);
check('T3 ① 合并停止产出 ⇒ 拦且说明', bad1c.ok === false && bad1c.checks[0].ok === false && bad1c.errors.some((e) => e.includes('停止产出')), bad1c.errors);
const bad2 = ta.validateTopicAction({ ...good, topicId: 'ts:999' }, LINES, ['下个月要走四十天'], posOf);
check('T3 ② 接已有的 topicId 不在库 ⇒ 拦', bad2.ok === false && bad2.checks[1].ok === false && bad2.errors.some((e) => e.includes('ts:999')), bad2.errors);
const bad2d = ta.validateTopicAction({ action: 'merge', topicId: 'ts:1', summary: '下个月要走四十天' }, LINES, ['下个月要走四十天'], posOf);
check('T3 ② 接已有缺 afterEventId ⇒ 拦', bad2d.ok === false && bad2.checks[1].ok === false && bad2d.errors.some((e) => e.includes('afterEventId')), bad2d.errors);
const bad2e = ta.validateTopicAction({ ...good, afterEventId: 'e99' }, LINES, ['下个月要走四十天'], posOf);
check('T3 ② afterEventId 不在该线上 ⇒ 拦', bad2e.ok === false && bad2e.checks[1].ok === false && bad2e.errors.some((e) => e.includes('e99')), bad2e.errors);
const bad2f = ta.validateTopicAction({ action: '接已有', lineId: 'ts:1', afterEventId: 'e2', summary: '下个月要走四十天' }, LINES, ['下个月要走四十天'], posOf);
check('T3 ② afterEventId 属于另一条线的段 ⇒ 拦（段必须在该线上）', bad2f.ok === false && bad2f.errors.some((e) => e.includes('afterEventId')), bad2f.errors);
const v8key = ta.validateTopicAction({ choice: '接已有', lineId: 'ts:1', afterEventId: 'e1', summary: '他说要走四十天' }, LINES, ['他说要走四十天'], posOf);
check('T3 v8 的 choice 键被收下（与 action 同一个内部口径）', v8key.ok === true && v8key.action !== null && v8key.action.action === 'merge', v8key.errors);
const bad2b = ta.validateTopicAction({ ...good, renameTo: '事情', renameWhy: '偏了' }, LINES, ['下个月要走四十天'], posOf);
check('T3 ② renameTo 是虚词 ⇒ 拦', bad2b.ok === false && bad2b.checks[1].ok === false, bad2b.errors);
const bad2c = ta.validateTopicAction({ ...good, renameTo: '走四十天', renameWhy: '' }, LINES, ['下个月要走四十天'], posOf);
check('T3 ② 给了 renameTo 没给 renameWhy ⇒ 拦', bad2c.ok === false && bad2c.errors.some((e) => e.includes('renamedWhy')), bad2c.errors);
const bad3 = ta.validateTopicAction({ action: 'new', topicName: '事情', summary: '他说要走四十天' }, LINES, ['下个月要走四十天'], posOf);
check('T3 ③ new 的 topicName 是虚词 ⇒ 拦', bad3.ok === false && bad3.checks[2].ok === false, bad3.errors);
const bad3b = ta.validateTopicAction({ action: 'new', topicName: '四十天远行', summary: '他说要走四十天' }, LINES, ['下个月要走四十天'], posOf);
check('T3 ③ new 用已有线名 ⇒ 拦', bad3b.ok === false && bad3b.checks[2].ok === false, bad3b.errors);
const bad4 = ta.validateTopicAction({ action: 'new', topicName: '四十天远行', summary: '' }, LINES, ['下个月要走四十天'], posOf);
check('T3 ④ summary 空 ⇒ 拦', bad4.ok === false && bad4.checks[3].ok === false, bad4.errors);
const bad4b = ta.validateTopicAction({ action: 'new', topicName: '四十天远行', summary: '一'.repeat(26) }, LINES, ['一'.repeat(26)], posOf);
check('T3 ④ summary 26 字 ⇒ 拦', bad4b.ok === false && bad4.checks[3].ok === false, bad4b.errors);
const bad5 = ta.validateTopicAction({ action: 'drop', summary: '他说要走四十天', why: '' }, LINES, ['下个月要走四十天'], posOf);
check('T3 ⑤ drop 缺 why ⇒ 拦', bad5.ok === false && bad5.checks[4].ok === false, bad5.errors);
const bad6 = ta.validateTopicAction({ action: 'new', topicName: '四十天远行', summary: '他买了摩托车去西藏' }, LINES, ['下个月要走四十天'], posOf);
check('T3 ⑥ 编造（摩托车／西藏不在原文）⇒ 拦', bad6.ok === false && bad6.checks[5].ok === false && bad6.errors.some((e) => e.startsWith('⑥')), bad6.errors);
const bad6b = ta.validateTopicAction({ action: 'new', topicName: '旧街那趟', summary: '他说旧街那趟不去了' }, LINES, ['他说旧街那趟不去了。'], posOf);
check('T3 ⑥ 原文有的实词 ⇒ 放行', bad6b.ok === true, bad6b.errors);

// ── T4 重试 ──────────────────────────────────────────────────────────────────
console.log('── T4 重试');
const prompts = [];
const retryResult = await ta.mergeTopicLines({
  lines: [], segments: [{ eventId: 'ev:9', daypartKey: '2026-07-12#晚上', sentences: sentencesOf(['下个月要走四十天。']) }],
  now: 0, posOf,
  askModel: (r) => {
    prompts.push(r.prompt);
    if (r.attempt === 1) return reply({ action: 'new', topicName: '事情', summary: '下个月要走四十天' });
    return reply({ action: 'new', topicName: '四十天远行', summary: '下个月要走四十天' });
  },
});
check('T4 坏一次后好 ⇒ attempts=2', retryResult.counts.attempts === 2 && retryResult.counts.retried === 1, retryResult.counts);
check('T4 第二次提示词带具体错误', prompts[1].includes('③') && prompts[1].includes('虚词'), prompts[1].slice(-160));
check('T4 校验通过后落库（created）', retryResult.counts.created === 1 && retryResult.lines.length === 1);
const failResult = await ta.mergeTopicLines({
  lines: [], segments: [{ eventId: 'ev:10', daypartKey: '2026-07-12#晚上', sentences: sentencesOf(['下个月要走四十天。']) }],
  now: 0, posOf,
  askModel: () => reply({ action: 'merge', topicId: 'ts:404', summary: '下个月要走四十天' }),
});
check('T4 三次都坏 ⇒ pending 且带 lastError', failResult.counts.pending === 1 && failResult.pending.length === 1 && failResult.pending[0].lastError.includes('ts:404'), failResult.pending);
check('T4 三次都坏 ⇒ 不建线、不落库', failResult.lines.length === 0);
check('T4 缺 askModel 必须抛（不自造规则版）', await throwsAsync(() => ta.mergeTopicLines({ segments: [], now: 0, posOf })));
check('T4 缺 posOf 必须抛（事实校验不能免检）', await throwsAsync(() => ta.mergeTopicLines({ segments: [], now: 0, askModel: () => '' })));

// ── T5 改名 ──────────────────────────────────────────────────────────────────
console.log('── T5 改名');
const renameRun = await ta.mergeTopicLines({
  lines: LINES, segments: [{ eventId: 'ev:11', daypartKey: '2026-07-12#晚上', sentences: sentencesOf(['车票订了没。']) }],
  now: 5000, posOf,
  askModel: () => reply({ action: 'merge', topicId: 'ts:2', afterEventId: 'e3', summary: '车票订了没', renameTo: '年终与车票', renameWhy: '新段换了对象' }),
});
const renamed = renameRun.lines.find((l) => l.id === 'ts:2');
check('T5 merge 带 renameTo ⇒ 名字变', renamed.name === '年终与车票', renamed.name);
check('T5 nameHistory 记 from/to/at/why', renamed.nameHistory.length === 1
  && renamed.nameHistory[0].from === '年终写作' && renamed.nameHistory[0].to === '年终与车票'
  && renamed.nameHistory[0].at === 5000 && renamed.nameHistory[0].why === '新段换了对象', renamed.nameHistory);
check('T5 旧名不丢（from 留着）', renamed.nameHistory[0].from === '年终写作');
check('T5 entry 追加在末尾', renamed.entries.length === 3 && renamed.entries[2].eventId === 'ev:11' && renamed.entries[2].summary === '车票订了没');
check('T5 hits 跟着 +1', renamed.hits === 3 && renamed.lastAt === 5000);
const noRename = await ta.mergeTopicLines({
  lines: LINES, segments: [{ eventId: 'ev:12', daypartKey: '2026-07-12#晚上', sentences: sentencesOf(['年终那块写完了。']) }],
  now: 6000, posOf,
  askModel: () => reply({ action: 'merge', topicId: 'ts:2', afterEventId: 'e3', summary: '年终那块写完了', renameTo: '', renameWhy: '' }),
});
check('T5 空串 renameTo ＝不改名（名字不变、history 不增）', noRename.lines.find((l) => l.id === 'ts:2').name === '年终写作'
  && noRename.lines.find((l) => l.id === 'ts:2').nameHistory.length === 0);

// ── T6 drop ──────────────────────────────────────────────────────────────────
console.log('── T6 drop');
const dropRun = await ta.mergeTopicLines({
  lines: LINES, segments: [{ eventId: 'ev:13', daypartKey: '2026-07-12#晚上', sentences: sentencesOf(['早，吃了吗。']) }],
  now: 7000, posOf,
  askModel: () => reply({ action: 'drop', summary: '早上问吃了没', why: '纯寒暄' }),
});
check('T6 drop ⇒ 不建线', dropRun.lines.length === LINES.length && dropRun.counts.dropped === 1);
check('T6 drop 的 why 进读数', dropRun.dropped[0].why === '纯寒暄' && dropRun.readings[0].status === 'dropped', dropRun.dropped);

// ── T7 new 序号 ──────────────────────────────────────────────────────────────
console.log('── T7 new 序号');
check('T7 nextTopicLineSeq 取最大值 +1', ta.nextTopicLineSeq(LINES) === 3 && ta.nextTopicLineSeq([]) === 1);
const newRun = await ta.mergeTopicLines({
  lines: LINES, segments: [{ eventId: 'ev:14', daypartKey: '2026-07-12#晚上', sentences: sentencesOf(['票订了没。']) }],
  now: 8000, posOf,
  askModel: () => reply({ action: 'new', topicName: '车票订了没', summary: '票订了没' }),
});
check('T7 新线 id＝ts:3（前缀 ts:）', newRun.lines[2].id === 'ts:3', newRun.lines.map((l) => l.id));
check('T7 新线 entries=1 / hits=1 / firstAt=lastAt', newRun.lines[2].entries.length === 1 && newRun.lines[2].hits === 1 && newRun.lines[2].firstAt === 8000 && newRun.lines[2].lastAt === 8000);

// ── T8 幂等与追加 ────────────────────────────────────────────────────────────
console.log('── T8 幂等与追加');
let calls = 0;
const idem = await ta.mergeTopicLines({
  lines: LINES, segments: [{ eventId: 'e1', daypartKey: '2026-07-12#晚上', sentences: sentencesOf(['下个月要走四十天。']) }],
  now: 9000, posOf, askModel: () => { calls += 1; return reply({ action: 'drop', summary: 'x', why: 'y' }); },
});
check('T8 同 eventId 已在线 ⇒ alreadyMerged 且零调用', idem.counts.alreadyMerged === 1 && calls === 0 && idem.readings[0].status === 'alreadyMerged');
check('T8 入参 lines 不被改动（纯函数）', LINES[0].entries.length === 1 && LINES[0].hits === 1);
check('T8 非法线 id 必须抛', await throwsAsync(() => ta.mergeTopicLines({ lines: [{ ...LINES[0], id: 'tp:1' }], segments: [], now: 0, askModel: () => '', posOf })));
check('T8 重复 eventId 在 segments 里必须抛', await throwsAsync(() => ta.mergeTopicLines({ segments: [
  { eventId: 'dup', daypartKey: 'k', sentences: sentencesOf(['票。']) },
  { eventId: 'dup', daypartKey: 'k', sentences: sentencesOf(['票。']) },
], now: 0, askModel: () => '', posOf })));

// ── T9 零云端／无相似度兜底 ──────────────────────────────────────────────────
console.log('── T9 零云端／无相似度兜底');
const agentSrc = fs.readFileSync('app/src/core/memory/topic-agent.ts', 'utf8');
const tidySrc = fs.readFileSync('app/src/core/memory/daypart-close-tidy.ts', 'utf8');
check('T9 topic-agent 无 fetch／http', !/\bfetch\s*\(/.test(agentSrc) && !/https?:\/\//.test(agentSrc));
check('T9 topic-agent 无密钥名／端点注入', !/API_KEY/.test(agentSrc) && !/Authorization/.test(agentSrc));
check('T9 topic-agent 无 theta／jaccard／similarity（不做字面相似度归并）', !/theta/i.test(agentSrc) && !/jaccard/i.test(agentSrc) && !/similarity/i.test(agentSrc));
check('T9 接线文件不自己发请求', !/\bfetch\s*\(/.test(tidySrc) && !/https?:\/\//.test(tidySrc));

// ── T10 θ deprecated ─────────────────────────────────────────────────────────
console.log('── T10 θ deprecated');
check('T10 θ 仍是数值（未物理删）', typeof mergeJson.params.theta === 'number' && mergeJson.params.theta === 0.5, mergeJson.params.theta);
check('T10 theta 标了 deprecated（顶层 deprecated.theta）', typeof mergeJson.deprecated?.theta === 'string' && mergeJson.deprecated.theta.includes('H278'), mergeJson.deprecated);

// ── T11 接线 ─────────────────────────────────────────────────────────────────
console.log('── T11 接线');
check('T11 daypart-close-topic-line 导出 tidyDaypartTopicLines', typeof dctl.tidyDaypartTopicLines === 'function');
check('T11 daypart-close-tidy 导出 buildTidyQueue（两个入口共用排队）', typeof dc.buildTidyQueue === 'function');
const wired = await dctl.tidyDaypartTopicLines({
  dayKey: '2026-07-12', daypart: '晚上', now: 1783863000000,
  events: [{ eventId: 'w1', daypartKey: '2026-07-12#晚上', sentences: sentencesOf(['下个月要走四十天。']) }],
  posOf,
  askTopicModel: () => reply({ action: 'new', topicName: '四十天远行', summary: '下个月要走四十天' }),
});
check('T11 端到端：落一条线', wired.lines.length === 1 && wired.lines[0].id === 'ts:1' && wired.counts.created === 1, wired.counts);
check('T11 端到端：pending 为空', wired.pending.length === 0 && wired.pendingMerged.length === 0);
const wiredPend = await dctl.tidyDaypartTopicLines({
  dayKey: '2026-07-12', daypart: '晚上', now: 1783863000000,
  events: [{ eventId: 'w2', daypartKey: '2026-07-12#晚上', sentences: sentencesOf(['下个月要走四十天。']) }],
  posOf,
  askTopicModel: () => '不是 JSON',
});
check('T11 端到端：坏回复 ⇒ pending 带 lastError', wiredPend.pending.length === 1 && wiredPend.pending[0].lastError.includes('JSON'), wiredPend.pending);
check('T11 端到端：pending 形状是 PendingFragment（tidiedAt=null）', wiredPend.pending[0].tidiedAt === null && typeof wiredPend.pending[0].sentences.length === 'number');
check('T11 缺 askTopicModel 必须抛', await throwsAsync(() => dctl.tidyDaypartTopicLines({ dayKey: 'd', daypart: '晚上', now: 0, events: [], posOf })));

console.log(`\nH278 话题归并自检：${pass}/${pass + fail} PASS`);
process.exit(fail === 0 ? 0 : 1);
