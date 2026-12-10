#!/usr/bin/env node
/**
 * app/scripts/h292-motif-check.mjs —— H292「母题定形状·主体定内容」自检（只读 dist 与 data，不写产品态、不联网）。
 *
 * 判据：
 *  T1 数据件一致：`app/data/motifs.json` ↔ `topic-motif.ts` 常量（16 条、编号 1..16、名字逐字、参数同值）。
 *  T2 提示词：正文取自 `prompts/topic-merge.v9.md`（单一事实源）；甲＝母题表、乙＝话题线、本次＝对话段；
 *     正向陈述（无禁止式）、零例子；说话人标成「我」／「他」；重下时把具体错误写回。
 *  T3 ① motif ∈ 1..16（0／17／非数字／缺失 ⇒ 拦）。
 *  T4 ② subject 非空且必须在原文里出现（逐字或字二元组重叠 ≥0.5；编的／不相干 ⇒ 拦）。
 *  T5 ③ 接已有：lineId 存在 且 该线 (motif, subject) 与本次相同（母题不同／主体不同／lineId 悬空 ⇒ 拦）。
 *  T6 ④ 开新线：库里没有 (motif, subject) 相同的线（同一对组合想开第二条 ⇒ 拦）。
 *  T7 ⑤ summary 非空 ≤25 字 ＋ 事实校验（数字／专名／宾语；不落线不适用）。
 *  T8 ⑥ 不落线：why 非空。
 *  T9 loop：坏一次后好 ⇒ attempts=2 且第二次提示词带具体错误；三次都坏 ⇒ pending 带 lastError；幂等（同 eventId 零调用）。
 *  T10 落库：new 建 ts:N（标题＝主体）／merge 追加 entry（历史不改）／drop 不动线；手搓坏决定直接抛。
 *  T11 纪律：本件无 fetch／密钥名／端点；无字面相似度兜底（theta／jaccard／similarity）；六条读数恒定输出。
 *  T12 负控制：六条里每条至少有一个真被拦下的反例（按读数逐条统计，不信「总 ok=false」）。
 *
 * 用法：node app/scripts/h292-motif-check.mjs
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

const tm = await import(dist('core/memory/topic-motif.js'));

let pass = 0;
let fail = 0;
function check(name, cond, detail) {
  if (cond) { pass += 1; console.log(`PASS ${name}`); }
  else { fail += 1; console.log(`FAIL ${name}${detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`); }
}
async function throwsAsync(fn) {
  try { await fn(); return false; } catch { return true; }
}

const motifsRaw = JSON.parse(fs.readFileSync('app/data/motifs.json', 'utf8'));
const P = motifsRaw.params;
const { loadTokenDictionary, posByForm } = await import(dist('core/subconscious/token-dictionary.js'));
const posOf = posByForm(loadTokenDictionary('app/data/token-dictionary.json'));

// ── T1 数据件一致 ────────────────────────────────────────────────────────────
console.log('── T1 数据件一致');
const MOTIF_NAMES = [
  '我有没有位置', '我值不值得被要', '我会不会失去', '我能不能被看见',
  '我有没有用', '我能不能信任', '我说的话算不算数', '我能不能守住自己',
  '我要不要自由', '我要不要说出真话', '过去能不能过去', '我该不该等',
  '我是谁的', '我能不能碰', '我做的选择对不对', '我为什么要继续',
];
const table = tm.parseMotifTable(motifsRaw);
check('T1 母题表 16 条、编号 1..16', table.motifs.length === 16 && table.motifs.map((m) => m.id).join(',') === '1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16', table.motifs.map((m) => m.id));
check('T1 母题名逐字取自 H292 简报', table.motifs.map((m) => m.name).join('|') === MOTIF_NAMES.join('|'), table.motifs.map((m) => m.name));
check('T1 每个母题都有一句「它会以什么形式出现」', table.motifs.every((m) => m.form.length >= 10 && m.form.endsWith('。')), table.motifs.map((m) => m.form.length));
check('T1 count 字段 = 16', motifsRaw.count === 16 && tm.MOTIF_COUNT === 16);
check('T1 version', motifsRaw.version === tm.MOTIF_PROMPT_VERSION, motifsRaw.version);
check('T1 summaryMaxChars', P.summaryMaxChars === tm.MOTIF_SUMMARY_MAX_CHARS, P.summaryMaxChars);
check('T1 subjectMinOverlap', P.subjectMinOverlap === tm.MOTIF_SUBJECT_MIN_OVERLAP && P.subjectMinOverlap === 0.5, P.subjectMinOverlap);
check('T1 maxAttempts', P.maxAttempts === tm.MOTIF_MAX_ATTEMPTS && P.maxAttempts === 3, P.maxAttempts);
check('T1 maxTokens ≥300', P.maxTokens === tm.MOTIF_MAX_TOKENS && P.maxTokens >= 300, P.maxTokens);
check('T1 temperature 0', P.temperature === tm.MOTIF_TEMPERATURE && P.temperature === 0, P.temperature);
check('T1 thinking disabled', P.thinking === 'disabled' && tm.MOTIF_THINKING.type === 'disabled', P.thinking);
check('T1 lineIdPrefix', P.lineIdPrefix === tm.MOTIF_LINE_ID_PREFIX, P.lineIdPrefix);
check('T1 promptPath', P.promptPath === tm.MOTIF_PROMPT_PATH, P.promptPath);
check('T1 promptVersion', P.promptVersion === tm.MOTIF_PROMPT_VERSION, P.promptVersion);

// ── T2 提示词 ────────────────────────────────────────────────────────────────
console.log('── T2 提示词');
const body = tm.loadMotifPrompt();
check('T2 正文取自 prompts/topic-merge.v9.md 且 >400 字', body.startsWith('这些记忆属于她') && body.length > 400, body.length);
check('T2 正文含 母题／主体／接已有／开新线／不落线', ['母题', '主体', '接已有', '开新线', '不落线'].every((word) => body.includes(word)));
check('T2 正文含输出字段 motif／subject／action／lineId／summary／why', ['motif', 'subject', 'action', 'lineId', 'summary', 'why'].every((key) => body.includes(`"${key}"`)));
check('T2 正向陈述：无禁止式（不许／不要／禁止／不得／切勿／不准）', !/不许|不要|禁止|不得|切勿|不准/u.test(body), body.match(/不许|不要|禁止|不得|切勿|不准/u)?.[0] ?? null);
check('T2 零例子：正文里没有「例」字', !body.includes('例'));
const SEG = [
  { text: '他下个月要走四十天去远行。', speaker: 'user' },
  { text: '我把这句话记下了。', speaker: 'her' },
];
const ROWS = tm.motifLibraryOf([{
  id: 'ts:1', motif: 12, subject: '四十天远行', title: '四十天远行',
  entries: [{ eventId: 'A#1', summary: '他说要走四十天', at: 1 }],
  firstAt: 1, lastAt: 1, hits: 1,
}]);
const prompt = tm.buildMotifPrompt({ eventId: 'A#2', daypartKey: '2026-06-26#睡前', sentences: SEG, rows: ROWS });
check('T2 甲＝母题表（16 行，每行带编号与形态句）', prompt.includes('【甲】母题表') && prompt.includes('- 1｜我有没有位置｜') && prompt.includes('- 16｜我为什么要继续｜'));
check('T2 乙＝话题线（母题编号｜主体｜标题｜各段摘要）', prompt.includes('【乙】现有话题线') && prompt.includes('ts:1｜母题 12 我该不该等｜主体 四十天远行｜标题 四十天远行｜各段：A#1 他说要走四十天'));
check('T2 本次＝对话段原文，说话人标成「我」／「他」', prompt.includes('【本次】对话段原文') && prompt.includes('1. 他：他下个月要走四十天去远行。') && prompt.includes('2. 我：我把这句话记下了。'));
check('T2 重下时把具体错误写回', tm.buildMotifPrompt({ eventId: 'A#2', sentences: SEG, rows: ROWS, retryErrors: ['③ lineId 的 (母题,主体) 与本次不同'] }).includes('上一次回复没通过校验：③'));
check('T2 空话题库也有明确写法', tm.buildMotifPrompt({ eventId: 'A#1', sentences: SEG, rows: [] }).includes('（话题库是空的）'));
check('T2 提示词版本常量', tm.MOTIF_PROMPT_VERSION === 'h292-v9');

// ── T3 ① motif ∈ 1..16 ───────────────────────────────────────────────────────
console.log('── T3 ① motif');
const TEXTS = ['他下个月要走四十天去远行。', '我把这句话记下了。'];
const good = { motif: 12, subject: '四十天远行', action: '开新线', summary: '他说要走四十天', why: '出行交代' };
const v0 = tm.validateMotifDecision(good, [], TEXTS, posOf);
check('T3 ① 12 被收下', v0.ok === true && v0.decision.motif === 12, v0.checks.find((c) => c.id === '①'));
for (const badMotif of [0, 17, '三', null, 1.5]) {
  const r = tm.validateMotifDecision({ ...good, motif: badMotif }, [], TEXTS, posOf);
  check(`T3 ① ${JSON.stringify(badMotif)} 被拦（负控制）`, r.ok === false && r.checks.find((c) => c.id === '①').ok === false, r.errors);
}
check('T3 ① motif 1 与 16 都在集合内', tm.validateMotifDecision({ ...good, motif: 1 }, [], TEXTS, posOf).ok && tm.validateMotifDecision({ ...good, motif: 16 }, [], TEXTS, posOf).ok);

// ── T4 ② subject 在原文里出现过 ───────────────────────────────────────────────
console.log('── T4 ② subject');
const appear = tm.subjectAppearsIn('四十天', TEXTS);
check('T4 ② 逐字命中', appear.ok === true && appear.verbatim === true, appear);
const relaxed = tm.subjectAppearsIn('四十天远行', TEXTS);
check('T4 ② 二元组重叠 ≥0.5 放行', relaxed.ok === true && relaxed.verbatim === false && relaxed.overlap >= 0.5, relaxed);
const miss = tm.subjectAppearsIn('摩托车去西藏', TEXTS);
check('T4 ② 原文里没有的主体被拦（负控制）', miss.ok === false && miss.overlap < 0.5, miss);
check('T4 ② 空 subject 被拦', tm.validateMotifDecision({ ...good, subject: '   ' }, [], TEXTS, posOf).checks.find((c) => c.id === '②').ok === false);
check('T4 ② 编造主体被拦', tm.validateMotifDecision({ ...good, subject: '摩托车去西藏' }, [], TEXTS, posOf).ok === false);

// ── T5 ③ 接已有：相等校验 ────────────────────────────────────────────────────
console.log('── T5 ③ 接已有相等校验');
const LINES = [{
  id: 'ts:1', motif: 12, subject: '四十天远行', title: '四十天远行',
  entries: [{ eventId: 'A#1', summary: '他说要走四十天', at: 1 }],
  firstAt: 1, lastAt: 1, hits: 1,
}];
const mergeGood = { motif: 12, subject: '四十天远行', action: '接已有', lineId: 'ts:1', summary: '他说要走四十天', why: '同一件事' };
check('T5 ③ 母题相同＋主体相同 ⇒ 收下', tm.validateMotifDecision(mergeGood, LINES, TEXTS, posOf).ok === true);
const unmatchMotif = tm.validateMotifDecision({ ...mergeGood, motif: 3 }, LINES, TEXTS, posOf);
check('T5 ③ 母题不同 ⇒ 拦（负控制）', unmatchMotif.ok === false && unmatchMotif.checks.find((c) => c.id === '③').ok === false, unmatchMotif.checks.find((c) => c.id === '③'));
const unmatchSubject = tm.validateMotifDecision({ ...mergeGood, subject: '这句话' }, LINES, TEXTS, posOf);
check('T5 ③ 主体不同 ⇒ 拦（负控制）', unmatchSubject.ok === false && unmatchSubject.checks.find((c) => c.id === '③').ok === false, unmatchSubject.checks.find((c) => c.id === '③'));
check('T5 ③ lineId 悬空 ⇒ 拦', tm.validateMotifDecision({ ...mergeGood, lineId: 'ts:9' }, LINES, TEXTS, posOf).checks.find((c) => c.id === '③').ok === false);
check('T5 ③ 缺 lineId ⇒ 拦', tm.validateMotifDecision({ ...mergeGood, lineId: '' }, LINES, TEXTS, posOf).checks.find((c) => c.id === '③').ok === false);

// ── T6 ④ 开新线：同一对组合只许一条 ──────────────────────────────────────────
console.log('── T6 ④ 开新线');
check('T6 ④ 库里没有同一对组合 ⇒ 收下', tm.validateMotifDecision({ ...good, motif: 3 }, LINES, TEXTS, posOf).ok === true);
const twin = tm.validateMotifDecision({ ...good, action: '开新线' }, LINES, TEXTS, posOf);
check('T6 ④ 同一对组合已在线 ⇒ 拦（负控制）', twin.ok === false && twin.checks.find((c) => c.id === '④').ok === false, twin.checks.find((c) => c.id === '④'));
check('T6 ④ 其他主体的同母题线不挡开新线', tm.validateMotifDecision({ ...good, motif: 12, subject: '这句话', action: '开新线' }, LINES, TEXTS, posOf).ok === true);

// ── T7 ⑤ summary ＋ 事实 ─────────────────────────────────────────────────────
console.log('── T7 ⑤ summary／事实');
check('T7 ⑤ 空 summary 被拦（负控制）', tm.validateMotifDecision({ ...good, summary: '' }, [], TEXTS, posOf).ok === false);
check('T7 ⑤ 26 字被拦（负控制）', tm.validateMotifDecision({ ...good, summary: '一'.repeat(26) }, [], ['一'.repeat(26)], posOf).ok === false);
check('T7 ⑤ 25 字被收下', tm.validateMotifDecision({ ...good, summary: '一'.repeat(25) }, [], TEXTS, posOf).ok === true);
check('T7 ⑤ 事实编造（数字／专名／宾语不在原文）被拦（负控制）', tm.validateMotifDecision({ ...good, summary: '他买了摩托车去西藏' }, [], TEXTS, posOf).ok === false);
check('T7 ⑤ 不落线不判 summary', tm.validateMotifDecision({ motif: 12, subject: '这句话', action: '不落线', why: '过渡' }, [], TEXTS, posOf).ok === true);

// ── T8 ⑥ 不落线 why ─────────────────────────────────────────────────────────
console.log('── T8 ⑥ 不落线');
check('T8 ⑥ 空 why 被拦（负控制）', tm.validateMotifDecision({ motif: 12, subject: '这句话', action: '不落线', why: '' }, [], TEXTS, posOf).checks.find((c) => c.id === '⑥').ok === false);
check('T8 ⑥ why 非空收下', tm.validateMotifDecision({ motif: 12, subject: '这句话', action: '不落线', why: '只是应答' }, [], TEXTS, posOf).ok === true);
check('T8 ⑥ 40 字以上被拦', tm.validateMotifDecision({ motif: 12, subject: '这句话', action: '不落线', why: '一'.repeat(41) }, [], TEXTS, posOf).ok === false);

// ── T9 loop ─────────────────────────────────────────────────────────────────
console.log('── T9 loop');
const SEGMENTS = [
  { eventId: 'ev:1', daypartKey: '2026-06-26#睡前', at: 1, sentences: [{ text: '他下个月要走四十天去远行。', speaker: 'user' }, { text: '我把这句话记下了。', speaker: 'her' }] },
];
const goodReply = JSON.stringify({ motif: 12, subject: '四十天远行', action: '开新线', summary: '他说要走四十天', why: '出行交代' });
const seenPrompts = [];
const retryRun = await tm.mergeMotifLines({
  segments: SEGMENTS, now: 10, posOf,
  askModel: (req) => { seenPrompts.push(req.prompt); return seenPrompts.length === 1 ? '{}' : goodReply; },
});
check('T9 坏一次后好 ⇒ attempts=2', retryRun.counts.attempts === 2 && retryRun.readings[0].attempts.length === 2, retryRun.counts);
check('T9 第二次提示词带具体错误', seenPrompts[1].includes('上一次回复没通过校验'));
check('T9 落库成 ts:1，标题＝主体，母题 12', retryRun.lines.length === 1 && retryRun.lines[0].id === 'ts:1' && retryRun.lines[0].title === '四十天远行' && retryRun.lines[0].motif === 12);
const badRun = await tm.mergeMotifLines({ segments: SEGMENTS, now: 10, posOf, askModel: () => JSON.stringify({ motif: 12, subject: '摩托车去西藏', action: '开新线', summary: '他买了摩托车' }) });
check('T9 三次都坏 ⇒ pending 带 lastError', badRun.counts.pending === 1 && badRun.pending[0].lastError.includes('②'), badRun.pending);
const idemRun = await tm.mergeMotifLines({ lines: retryRun.lines, segments: SEGMENTS, now: 10, posOf, askModel: () => goodReply });
check('T9 幂等：同 eventId 二次 ⇒ alreadyMerged（零调用）', idemRun.counts.alreadyMerged === 1 && idemRun.counts.attempts === 0, idemRun.counts);

// ── T10 落库 ────────────────────────────────────────────────────────────────
console.log('── T10 落库');
const d = tm.validateMotifDecision(mergeGood, LINES, TEXTS, posOf).decision;
const applied = tm.applyMotifDecision(LINES, { eventId: 'A#2' }, d, 5);
check('T10 merge 追加 entry、历史不动', applied.lines[0].entries.length === 2 && applied.lines[0].entries[0].eventId === 'A#1' && applied.reading.entries === 2);
const dropD = tm.validateMotifDecision({ motif: 12, subject: '这句话', action: '不落线', why: '只是应答' }, LINES, TEXTS, posOf).decision;
check('T10 drop 不动线', tm.applyMotifDecision(LINES, { eventId: 'A#2' }, dropD, 5).lines.length === 1);
check('T10 手搓「同组合再开一条线」直接抛', await throwsAsync(async () => tm.applyMotifDecision(LINES, { eventId: 'A#2' }, { ...d, action: 'new', lineId: null }, 5)));
check('T10 手搓「母题不同的 merge」直接抛', await throwsAsync(async () => tm.applyMotifDecision(LINES, { eventId: 'A#2' }, { ...d, motif: 3 }, 5)));

// ── T11 纪律 ────────────────────────────────────────────────────────────────
console.log('── T11 纪律');
const src = fs.readFileSync('app/src/core/memory/topic-motif.ts', 'utf8');
check('T11 无 fetch／http 端点／密钥名', !/\bfetch\s*\(|https?:\/\/|API_KEY|Authorization/iu.test(src));
check('T11 无字面相似度兜底（theta／jaccard／similarity）', !/theta|jaccard|similarity/iu.test(src));
const readings = tm.validateMotifDecision(mergeGood, LINES, TEXTS, posOf).checks.map((c) => c.id).join(',');
check('T11 六条读数恒定输出（①,②,③,④,⑤,⑥）', readings === '①,②,③,④,⑤,⑥', readings);
check('T11 不读时钟／随机（纯函数）', !/Date\.now|new Date|Math\.random/u.test(src));

// ── T12 负控制逐条统计 ───────────────────────────────────────────────────────
console.log('── T12 负控制逐条统计');
const negativeCases = [
  ['①', { ...good, motif: 17 }],
  ['②', { ...good, subject: '摩托车去西藏' }],
  ['③', { ...mergeGood, subject: '这句话' }],
  ['④', { ...good, action: '开新线', motif: 12, subject: '四十天远行' }],
  ['⑤', { ...good, summary: '' }],
  ['⑥', { motif: 12, subject: '这句话', action: '不落线', why: '' }],
];
const rejectedAt = {};
for (const [gate, candidate] of negativeCases) {
  const result = tm.validateMotifDecision(candidate, LINES, TEXTS, posOf);
  rejectedAt[gate] = result.checks.some((c) => c.id === gate && c.ok === false);
}
check('T12 六条各有一个真被拦下的负控制', Object.values(rejectedAt).every((v) => v === true), rejectedAt);

console.log(`\n${pass} PASS / ${fail} FAIL`);
process.exit(fail === 0 ? 0 : 1);
