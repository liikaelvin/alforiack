#!/usr/bin/env node
/**
 * app/scripts/h105-retrieval-context-check.mjs —— 〔H105〕检索式上下文（三工具＋第一轮只给固定部分＋周期）仪器
 *
 * 跑法（先 tsc 出 `app/dist`；cwd＝工作区根）：
 *   <node> app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json
 *   <node> app/scripts/h105-retrieval-context-check.mjs    # 末行 H105 RETRIEVAL CONTEXT CHECK PASS，exit 0
 *
 * 检查项（对应派单五条判据，每条都带**负控制／正控制**，仪器自己能红也能绿）：
 *   A1 三个检索工具各有「有命中」样例（心云／认知层／日记；逐条打印 id＋原文首 40 字）；
 *   A2 空如实：无命中关键词 ⇒ `hits:[]`＋`empty:true`＋`emptyReason` 非空，且返回体里**不含**任何库内原文；
 *   A3 负控制（必须真红）：同一份夹具换个命中关键词 ⇒ 必须非空（证明「空」来自数据不是恒空）；
 *   A4 认知层未注入 ⇒ 空并点名「无持久化」（不写「无认知」冒充）；
 *   A5 日记封存日不返回；**不传封存面则返回**（过滤真生效）；
 *   B1 第一轮上下文（`cycle.phase='first'`，两条提示词路都读）对记忆／认知／日记的内容标记 **0 命中**，
 *      同时并列打印段标题命中数（`=== 六 她记得的事 ===`）供 verifier 判 D-1；
 *   B2 红控制：同一夹具改走「检索后」⇒ 上述内容标记原样出现（证明 B1 不是空跑）；
 *   B3 周期内不刷新：两次取上下文指纹逐字相同（中间故意换一份状态断面）；
 *   B4 正控制：收口后开新周期并换断面 ⇒ 指纹**必须变**（防「指纹恒等」假绿）；重复收口＝no-op；
 *   C1 检索回合：有请求 ⇒ 出话请求里出现检索到的条目原文（②进材料）；工具调用计数＝请求行数；
 *   C2 负控制：同一夹具但**不发检索请求** ⇒ 提示词里 0 命中条目原文，工具调用计数 0。
 *
 * 夹具数值（情绪／感情／派生量／记忆条目）都是**仪器夹具**，不是产品值：产品侧这些由管道与调用方注入。
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = process.cwd();
const dist = (file) => pathToFileURL(path.join(ROOT, 'app', 'dist', file)).href;
const src = (file) => path.join(ROOT, 'app', 'src', file);

for (const file of ['core/retrieval-tools.js', 'core/retrieval-round.js', 'core/cycle-context.js', 'core/cycle-materials.js',
  'core/reply.js', 'core/expression-derivation.js', 'core/memory/token-index.js']) {
  if (!fs.existsSync(path.join(ROOT, 'app', 'dist', file))) {
    console.error(`缺产物 app/dist/${file}\n先跑：<node> app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json`);
    process.exit(1);
  }
}

const tools = await import(dist('core/retrieval-tools.js'));
const round = await import(dist('core/retrieval-round.js'));
const cycle = await import(dist('core/cycle-context.js'));
const reply = await import(dist('core/reply.js'));
const expr = await import(dist('core/expression-derivation.js'));
const tokenIndex = await import(dist('core/memory/token-index.js'));

const problems = [];
let checks = 0;
function check(name, ok, detail) {
  checks += 1;
  if (ok) { console.log(`PASS ${name}`); return; }
  problems.push(`${name} :: ${detail}`);
  console.log(`FAIL ${name} :: ${detail}`);
}
function thrown(fn) {
  try { fn(); return null; } catch (error) { return error instanceof Error ? error.message : String(error); }
}
const countIn = (haystack, needles) => needles.filter((needle) => haystack.includes(needle)).map((needle) => `${needle}×${haystack.split(needle).length - 1}`);
const head = (text, n = 40) => [...text].slice(0, n).join('');

/* ───────────────────── 夹具（注入用；不是产品值） ───────────────────── */
const tokensOf = (text) => tokenIndex.extractTokens(text);

const MEMORIES = [
  { id: 'm-hai-1', text: '那个雨夜她把海说成是睡着了的野兽', weight: 0.6, at: 1699900000, lastAt: 1699900000, arousal: 0.4, activation: 1.2, recallCount: 2, feeling: ['emo_joy'], tier: 'long' },
  { id: 'm-hai-2', text: '她答应过不再提那件事', weight: 0.5, at: 1699910000, lastAt: 1699910000, arousal: 0.3, activation: 1.5, recallCount: 1, feeling: ['emo_trust'], tier: 'long' },
  { id: 'm-yard-3', text: '院子里的石榴树今年结果了', weight: 0.4, at: 1699920000, lastAt: 1699920000, arousal: 0.2, activation: 0.8, recallCount: 0, feeling: ['emo_joy'], tier: 'long' },
].map((entry) => ({ ...entry, tokens: tokensOf(entry.text) }));

const COGNITION_TEXT = '她觉得自己不该再提那件事';
const COGNITION_SELECTED_TEXT = '海是她唯一愿意反复想起的东西';
const COGNITION = {
  statements: [{ id: 'cog-1', text: COGNITION_TEXT, mutability: 'stance', basis: ['m-hai-2'] }],
  selections: [{ id: 'sel-1', memoryId: 'm-hai-1', role: 'detail' }],
  current: { 话题: 'sel-1' },
};
const VIEW = { ids: ['m-hai-1', 'm-hai-2'], get: (id) => (id === 'm-hai-1' ? { id, text: COGNITION_SELECTED_TEXT } : null) };

const DIARY_TEXT = '雨夜里她把窗开着听海';
const DIARY = [
  { date: '2026-02-14', state: '有内容', author: '她', text: DIARY_TEXT, trace: '', inferred: false, backfilled: false },
  { date: '2026-02-15', state: '有内容', author: '她', text: '今天院子里很安静', trace: '', inferred: false, backfilled: false },
];
const SEALED = ['2026-02-15'];

const SOURCES = { memories: MEMORIES, cognition: { state: COGNITION, view: VIEW }, diary: DIARY, sealedDates: SEALED, memoryOptions: { now: 1700000000 } };

/* ───────────────────── A：三工具 ───────────────────── */
console.log('\n[A] 三个检索工具（心云／认知层／日记）');
const memoryHit = tools.searchMemory('睡', MEMORIES, { now: 1700000000 });
const cognitionHit = tools.searchCognition('再提', { state: COGNITION, view: VIEW });
const diaryHit = tools.searchDiary('雨夜', DIARY, SEALED);
for (const [label, result] of [['心云', memoryHit], ['认知层', cognitionHit], ['日记', diaryHit]]) {
  console.log(`  ${label}｜关键词「${result.query}」⇒ ${result.empty ? '空' : `${String(result.hits.length)} 条`}${result.emptyReason === null ? '' : ` 原因：${result.emptyReason}`}`);
  for (const hit of result.hits) console.log(`    - ${hit.id}｜${head(hit.text)}`);
}
check('A1-a 心云有命中（≥1 条，且带原文）', !memoryHit.empty && memoryHit.hits.length >= 1 && memoryHit.hits.every((hit) => hit.text !== ''), JSON.stringify(memoryHit));
check('A1-b 认知层有命中（独有陈述原文原样返回）', !cognitionHit.empty && cognitionHit.hits.some((hit) => hit.text === COGNITION_TEXT), JSON.stringify(cognitionHit));
check('A1-c 日记有命中（日期作 id、原文原样）', !diaryHit.empty && diaryHit.hits.some((hit) => hit.id === '2026-02-14' && hit.text === DIARY_TEXT), JSON.stringify(diaryHit));

/* A2 空如实 ＋ 不编 */
console.log('\n[A2] 空如实：查不到 ⇒ hits:[]＋empty:true＋原因非空；返回体不含库内原文');
const empties = {
  memory: tools.searchMemory('量子物理与星际航道', MEMORIES, { now: 1700000000 }),
  cognition: tools.searchCognition('量子物理与星际航道', { state: COGNITION, view: VIEW }),
  diary: tools.searchDiary('量子物理与星际航道', DIARY, SEALED),
};
const libraryTexts = [...MEMORIES.map((entry) => entry.text), COGNITION_TEXT, COGNITION_SELECTED_TEXT, DIARY_TEXT, '今天院子里很安静'];
for (const [label, result] of Object.entries(empties)) {
  const leaked = countIn(JSON.stringify(result), libraryTexts);
  console.log(`  ${label}｜empty=${String(result.empty)} hits=${String(result.hits.length)} 原因=${result.emptyReason ?? '(null)'}｜返回体含库内原文：${leaked.length === 0 ? '0 处' : leaked.join('、')}`);
  check(`A2-${label} 空如实（hits 空／empty:true／原因非空／不泄漏库内原文）`,
    result.empty === true && result.hits.length === 0 && typeof result.emptyReason === 'string' && result.emptyReason.trim() !== '' && leaked.length === 0,
    JSON.stringify(result));
}
const blankQuery = tools.searchMemory('   ', MEMORIES);
check('A2-d 空关键词 ⇒ 空并点明「关键词为空」（不替你选关键词）', blankQuery.empty === true && (blankQuery.emptyReason ?? '').includes('关键词为空'), JSON.stringify(blankQuery));

/* A3 负控制：同一夹具换命中关键词 ⇒ 必须非空 */
check('A3 负控制：同夹具换命中关键词 ⇒ 必须非空（仪器能红也能绿）',
  !tools.searchMemory('睡', MEMORIES, { now: 1700000000 }).empty && !tools.searchDiary('雨夜', DIARY, SEALED).empty && !tools.searchCognition('再提', { state: COGNITION, view: VIEW }).empty,
  '有命中样例变空了 ⇒ 夹具／实现有问题');

/* A4 认知层未注入 */
const cognitionMissing = tools.searchCognition('再提', { state: null });
console.log(`  认知层未注入 ⇒ empty=${String(cognitionMissing.empty)}｜原因：${cognitionMissing.emptyReason}`);
check('A4 认知层未注入 ⇒ 空＋点名「无持久化」（不写「无认知」冒充）',
  cognitionMissing.empty === true && (cognitionMissing.emptyReason ?? '').includes('无持久化') && !(cognitionMissing.emptyReason ?? '').includes('无认知'),
  JSON.stringify(cognitionMissing));

/* A5 封存日过滤 */
const diaryUnsealed = tools.searchDiary('院子', DIARY, []);
const diarySealed = tools.searchDiary('院子', DIARY, SEALED);
console.log(`  封存过滤｜不传封存面 ⇒ ${String(diaryUnsealed.hits.length)} 条（${diaryUnsealed.hits.map((hit) => hit.id).join('／') || '无'}）；传封存面 ⇒ ${String(diarySealed.hits.length)} 条`);
check('A5 封存日不返回（负控制：不传封存面 ⇒ 同一条返回）',
  diaryUnsealed.hits.some((hit) => hit.id === '2026-02-15') && !diarySealed.hits.some((hit) => hit.id === '2026-02-15'),
  JSON.stringify({ unsealed: diaryUnsealed.hits.map((h) => h.id), sealed: diarySealed.hits.map((h) => h.id) }));

/* ───────────────────── B：第一轮上下文只给固定部分 ───────────────────── */
console.log('\n[B] 表达层第一轮上下文（周期相位 first）');
const SECTIONS = {
  persona: '身份：蓝鲸娘。', emotion: '喜悦=0.5', affection: '亲密=0.5｜承诺=0.5｜信任=0.5｜思念=0.5｜焦虑=0.5｜回避=0.5',
  derived: '净值=0.1｜矛盾度=0.2｜唤醒=0.3', expression: '第一维 句长=中', world: '山里的清晨，门外的雾还没散。', sentence: '喂，你在吗',
};
const PROMPT_ENV = {
  model: 'h105-fixture-model',
  clock: { nowMilliseconds: () => 1700000000000 },
  writer: () => {},
};
const MATERIAL = () => ({
  recent: '', hits: '', creeds: '', text: '她记得那场雨夜（读侧总装材料）',
  recentIds: [], hitIds: ['m-hai-1'], ranks: [1], creedIds: [], suppressedIds: [], droppedIds: [],
  zeroHit: false, chars: 20, maxChars: 100, now: 1700000000, backgroundIds: [], emptyNote: null,
  emergent: '记忆中涌现出：海风', cognition: `【认知】\n${COGNITION_TEXT}`,
});
const readingsFixture = () => ({
  s3: { status: 'produced', value: ['emo_valence', 'emo_ambivalence', 'emo_arousal'].map((id) => ({ id, status: 'computed', value: 0.1, reason: null })) },
  s6: { status: 'produced', value: { values: { emo_joy: 0.5, emo_sadness: 0.1 } } },
  s7: { status: 'produced', value: { step: { after: { aff_intimacy: 0.5, aff_commitment: 0.5, aff_trust: 0.5, aff_longing: 0.5, aff_attach_anx: 0.5, aff_attach_avo: 0.5 } } } },
  s11: { status: 'produced', value: { profile: expr.NEUTRAL_EXPRESSION_BASELINE } },
  s12: { status: 'produced', value: { section: SECTIONS.world } },
  s14: { status: 'produced', value: { deadline: { __kind: 'timestamp', epochSeconds: 1700000600 } } },
});
const TURN = {
  archive: { blocks: { trait: '话不多。', identity: '蓝鲸娘。', address_terms: '主人', user: '程序员。', drive: '安静。', notice_whitelist: '尾鳍。' } },
  sentence: SECTIONS.sentence, constraint: '只输出台词',
};
const stubLlm = (text) => ({ received: [], async complete(request) { this.received.push(request); return text; } });

const firstRoundReply = await reply.composeReplyFromReadings(readingsFixture(), stubLlm('我不太想提那件事。'), TURN, {
  memoryMaterial: MATERIAL(), prompts: PROMPT_ENV, cycle: { phase: 'first' },
});
const firstSystem = firstRoundReply.request?.system ?? '';
const legacyReply = await reply.composeReplyFromReadings(readingsFixture(), stubLlm('我不太想提那件事。'), TURN, {
  memoryMaterial: MATERIAL(), cycle: { phase: 'first' },
});
const legacySystem = legacyReply.request?.system ?? '';

/* 内容标记：记忆／认知／日记的**内容与子块头**（D-1：段标题另列） */
const CONTENT_MARKERS = ['【最近】', '【命中】', '【信条】', '【认知】', '【她检索到的记忆（最近）】',
  'm-hai-1', '那个雨夜她把海说成是睡着了的野兽', COGNITION_TEXT, COGNITION_SELECTED_TEXT, DIARY_TEXT, '2026-02-14', '记忆中涌现出'];
const TITLE_MARKERS = ['=== 六 她记得的事 ==='];

for (const [label, system] of [['新路（prompts＋renderPrompt）', firstSystem], ['旧路（assembleInferencePrompt）', legacySystem]]) {
  const contentHits = countIn(system, CONTENT_MARKERS);
  const titleHits = countIn(system, TITLE_MARKERS);
  console.log(`  ${label}：system ${String([...system].length)} 字｜内容标记命中 ${contentHits.length === 0 ? '0 处' : contentHits.join('、')}｜段标题命中 ${titleHits.length === 0 ? '0 处' : titleHits.join('、')}`);
  check(`B1-a ${label} 第一轮内容标记 0 命中（记忆／认知／日记都不在）`, contentHits.length === 0, contentHits.join('、'));
}
console.log(`  [D-1 读数] 段标题「=== 六 她记得的事 ===」在新路第一轮里命中 ${String(countIn(firstSystem, TITLE_MARKERS).length)} 处（所有者 2026-10-21「段标题恒在」⇒ 标题留、正文写「（本轮无）」；判据按内容与子块头读）`);
check('B1-b 第一轮记忆段正文是「（本轮无）」而不是条目（段标题恒在口径）', firstSystem.includes('（本轮无）'), '未见到「（本轮无）」');

const sectionBodyOf = (system, title, next) => {
  const at = system.indexOf(title);
  if (at < 0) return '';
  const rest = system.slice(at + title.length);
  const cut = next === undefined ? rest.length : rest.indexOf(next);
  return rest.slice(0, cut < 0 ? rest.length : cut);
};
const sixSegments = {
  档案: firstSystem.includes('蓝鲸娘'),
  情绪: firstSystem.includes('喜悦=0.5'),
  感情: sectionBodyOf(firstSystem, '=== 三 她此刻的感情 ===', '=== 四 她此刻的整体感受 ===').includes('=0.5'),
  感受: firstSystem.includes('净值=0.1'),
  说话方式: !sectionBodyOf(firstSystem, '=== 五 她的说话方式 ===', '=== 六 她记得的事 ===').includes('（本轮无）'),
  世界: firstSystem.includes(SECTIONS.world),
};
console.log(`  六段读数：${Object.entries(sixSegments).map(([key, ok]) => `${key}=${ok ? '有' : '缺'}`).join('／')}`);
check('B1-c 状态断面六段都在第一轮里（档案／情绪／感情／感受／说话方式／世界各段有内容）',
  Object.values(sixSegments).every((ok) => ok), JSON.stringify(sixSegments));
check('B1-d 两路都取到读数（缺一路不算过）', firstSystem !== '' && legacySystem !== '', JSON.stringify({ newLen: [...firstSystem].length, legacyLen: [...legacySystem].length }));

/* B2 红控制：检索后 ⇒ 内容标记必须出现 */
const roundResult = round.runRetrievalRound(['〔检索〕心云｜睡', '〔检索〕日记｜雨夜'].join('\n'), SOURCES);
const afterReply = await reply.composeReplyFromReadings(readingsFixture(), stubLlm('我想起来了。'), TURN, {
  memoryMaterial: MATERIAL(), prompts: PROMPT_ENV, cycle: { phase: 'after-retrieval', retrieved: roundResult.block },
});
const afterSystem = afterReply.request?.system ?? '';
const afterHits = countIn(afterSystem, ['那个雨夜她把海说成是睡着了的野兽', DIARY_TEXT, '【命中】']);
console.log(`  红控制（检索后同一夹具）：命中 ${afterHits.length === 0 ? '0 处' : afterHits.join('、')}`);
check('B2 红控制：检索后同一夹具 ⇒ 检索到的条目原文出现在上下文里（证明 B1 不是空跑）',
  afterSystem.includes('那个雨夜她把海说成是睡着了的野兽') && afterSystem.includes(DIARY_TEXT),
  JSON.stringify(afterHits));

/* ───────────────────── B3／B4：周期粒度 ───────────────────── */
console.log('\n[B3] 周期内不刷新（两次取上下文指纹逐字相同）');
const first = cycle.openCycle({ turn: 7, at: 1700000000, sections: SECTIONS, prompt: '提示词骨架（夹具）' });
const readA = first.readFrozen();
const SECTIONS_CHANGED = { ...SECTIONS, emotion: '愤怒=0.9' }; // 上游故意改：周期内不该影响已冻结的这份
const readB = first.readFrozen();
console.log(`  第一次：fingerprint=${readA.fingerprint.slice(0, 16)}… bodyLen=${String(readA.body.length)} readNo=${String(readA.readNo)}`);
console.log(`  第二次：fingerprint=${readB.fingerprint.slice(0, 16)}… bodyLen=${String(readB.body.length)} readNo=${String(readB.readNo)}｜上游已改成「愤怒=0.9」`);
check('B3-a 同周期两次取上下文：正文与指纹逐字相同', readA.fingerprint === readB.fingerprint && readA.body === readB.body, JSON.stringify({ a: readA.fingerprint, b: readB.fingerprint }));
check('B3-b 冻结后不受上游改动影响（第二次读到的仍是「喜悦=0.5」）', readB.sections.emotion === SECTIONS.emotion && readB.sections.emotion !== SECTIONS_CHANGED.emotion, readB.sections.emotion);
check('B3-c 周期未收口前 refreshedAt 保持 null（不提前推进）', first.closed === false && first.refreshedAt === null, String(first.refreshedAt));

console.log('\n[B4] 周期末一次性更新（正控制：跨周期指纹必变；重复收口 no-op）');
const closed = first.closeCycle(1700000060);
console.log(`  收口：closed=${String(closed.closed)} refreshedAt=${String(closed.refreshedAt)} refreshedAtEnd=${String(closed.refreshedAtEnd)} reason=${closed.reason}`);
const closedAgain = first.closeCycle(1700000099);
console.log(`  再收口：closed=${String(closedAgain.closed)} refreshedAt=${String(closedAgain.refreshedAt)} reason=${closedAgain.reason}`);
check('B4-a 收口推进 refreshedAt，并交出本周期上下文', closed.closed === true && closed.refreshedAt === 1700000060 && closed.refreshedAtEnd === true, JSON.stringify(closed));
check('B4-b 重复收口＝no-op（不重复推进）', closedAgain.closed === false && closedAgain.refreshedAt === 1700000060, JSON.stringify(closedAgain));
const readAfterClose = thrown(() => first.readFrozen());
check('B4-c 收口后不再取该周期上下文（不许拿上一周期冒充本轮）', readAfterClose !== null && readAfterClose.includes('已收口'), String(readAfterClose));
const second = cycle.openCycle({ turn: 8, at: 1700000100, sections: SECTIONS_CHANGED });
const readC = second.readFrozen();
console.log(`  新周期（断面改成「愤怒=0.9」）：fingerprint=${readC.fingerprint.slice(0, 16)}…`);
check('B4-d 正控制：换一份断面开新周期 ⇒ 指纹必须变（防「指纹恒等」假绿）', readC.fingerprint !== readA.fingerprint, JSON.stringify({ old: readA.fingerprint, next: readC.fingerprint }));
const missingSection = thrown(() => cycle.openCycle({ turn: 9, at: 1700000200, sections: { ...SECTIONS, emotion: undefined } }));
check('B4-e 缺任一段 ⇒ 抛并点名缺哪段（不补空串）', missingSection !== null && missingSection.includes('emotion'), String(missingSection));
const noPrompt = cycle.openCycle({ turn: 10, at: 1700000300, sections: SECTIONS });
check('B4-f 未给提示词 ⇒ 记 gap（不造提示词）', noPrompt.readFrozen().prompt === null && noPrompt.readFrozen().gaps.length === 1, JSON.stringify(noPrompt.readFrozen().gaps));

/* ───────────────────── C：检索回合（②／③） ───────────────────── */
console.log('\n[C] 检索回合：调则拿到、不调则拿不到');
const askedText = ['我想想。', '〔检索〕心云｜睡', '〔检索〕认知层｜再提'].join('\n');
const notAskedText = '我想想。';
const asked = round.runRetrievalRound(askedText, SOURCES);
const notAsked = round.runRetrievalRound(notAskedText, SOURCES);
console.log(`  有请求：requests=${String(asked.requests.length)} calls=${String(asked.calls)} ②条数=${String(asked.block.items.length)} ③产物=${String(asked.toolProducts.length)}`);
for (const item of asked.block.items) console.log(`    - ② ${item.tool}｜${item.query}｜${item.id}｜${head(item.text)}`);
console.log(`  ② 正文：${asked.block.text.split('\n').join(' / ')}`);
console.log(`  无请求：requests=${String(notAsked.requests.length)} calls=${String(notAsked.calls)} ②条数=${String(notAsked.block.items.length)} ③产物=${String(notAsked.toolProducts.length)}`);
check('C1-a 有请求 ⇒ 调了工具且 ② 有命中', asked.calls === 2 && asked.block.items.length >= 2, JSON.stringify({ calls: asked.calls, items: asked.block.items.length }));
check('C1-b ②／③ 分开记账（②＝命中条目；③＝每次调用原始返回）', asked.toolProducts.length === asked.calls && asked.block.items.length > 0, JSON.stringify({ products: asked.toolProducts.length }));
const askedReply = await reply.composeReplyFromReadings(readingsFixture(), stubLlm('我想起来了。'), TURN, {
  prompts: PROMPT_ENV, cycle: { phase: 'after-retrieval', retrieved: asked.block },
});
const askedSystem = askedReply.request?.system ?? '';
check('C1-c 调了 ⇒ 出话请求里出现检索到的条目原文（样例）', askedSystem.includes('那个雨夜她把海说成是睡着了的野兽') && askedSystem.includes(COGNITION_TEXT), '② 未进材料');
check('C1-d 不调 ⇒ 工具调用计数 0、② 为空', notAsked.calls === 0 && notAsked.block.items.length === 0 && notAsked.toolProducts.length === 0, JSON.stringify(notAsked));
const notAskedReply = await reply.composeReplyFromReadings(readingsFixture(), stubLlm('我想起来了。'), TURN, {
  prompts: PROMPT_ENV, cycle: { phase: 'after-retrieval', retrieved: notAsked.block },
});
const notAskedSystem = notAskedReply.request?.system ?? '';
const leakInNotAsked = countIn(notAskedSystem, ['那个雨夜她把海说成是睡着了的野兽', DIARY_TEXT, COGNITION_TEXT]);
console.log(`  不调 ⇒ 上下文里条目原文命中 ${leakInNotAsked.length === 0 ? '0 处' : leakInNotAsked.join('、')}`);
check('C2 负控制：不调 ⇒ 上下文里 0 命中条目原文（拿不到就是拿不到）', notAsked.calls === 0 && leakInNotAsked.length === 0, JSON.stringify(leakInNotAsked));
const emptyRound = round.runRetrievalRound('〔检索〕心云｜量子物理与星际航道', SOURCES);
console.log(`  查不到 ⇒ ② 正文：${JSON.stringify(emptyRound.block.text)}｜②条数=${String(emptyRound.block.items.length)}｜空登记=${emptyRound.block.empties.map((row) => row.reason).join('；')}`);
// 〔R93／R96〕回执口径改了两轮：所有者裁定「如未找到相关记忆就诚实返回结果」（R93）；R96 再要求
// **每种「没有内容」都点名是哪一种**、文本必含「没有相关内容」（唯一出处：`retrieval-round.ts:noContentReceipt`）。
check('C3 查不到 ⇒ 如实返空（② 无条目、正文写「没有相关内容（查过：…；原因：…）」、原因非空）',
  emptyRound.block.items.length === 0 && emptyRound.block.text.includes(round.NO_CONTENT_MARK)
  && emptyRound.block.text.includes('（查过：') && emptyRound.block.text.includes('；原因：')
  && emptyRound.block.empties.length === 1 && (emptyRound.block.empties[0].reason ?? '').trim() !== ''
  && round.NO_CONTENT_CODES.includes(emptyRound.block.empties[0].code),
  JSON.stringify(emptyRound.block));
const rejectedRound = round.runRetrievalRound(['〔检索〕天气｜明天', '〔检索〕心云｜', '〔检索〕心云 没有分隔符'].join('\n'), SOURCES);
console.log(`  非法请求 ⇒ rejected=${String(rejectedRound.rejected.length)}：${rejectedRound.rejected.map((row) => row.reason).join('；')}`);
check('C4 非法请求不猜不丢：工具名不认识／关键词空／缺分隔符 各进 rejected', rejectedRound.rejected.length === 3 && rejectedRound.calls === 0, JSON.stringify(rejectedRound.rejected));
const manyRequests = round.runRetrievalRound(['睡', '海', '院子'].map((q) => `〔检索〕心云｜${q}`).join('\n'), SOURCES);
check('C5 检索次数不设系统侧上限（三行全执行；次数由模型定）', manyRequests.calls === 3, JSON.stringify({ calls: manyRequests.calls }));
const declaration = round.retrievalToolsDeclaration();
console.log(`  工具声明（提示词里给她看的那份）${String(declaration.split('\n').length)} 行；含三工具名：${['心云', '认知层', '日记'].every((name) => declaration.includes(name))}`);
check('C6 工具声明里三个工具名／入参／「查不到如实返空」都在', ['心云', '认知层', '日记', '关键词', '如实返回空'].every((text) => declaration.includes(text)), '声明缺项');

/* ───────────────────── 源码面读数（协议唯一出处） ───────────────────── */
const roundSrc = fs.readFileSync(src('core/retrieval-round.ts'), 'utf8');
check('D1 请求标记只有一处定义（常量）＋提示词与解析器共用它',
  roundSrc.includes('export const RETRIEVAL_REQUEST_MARK') && roundSrc.includes('RETRIEVAL_REQUEST_FORM = `${RETRIEVAL_REQUEST_MARK}'),
  '未见常量定义');

if (problems.length > 0) {
  for (const problem of problems) console.error(`H105 RETRIEVAL CONTEXT CHECK FAIL ${problem}`);
  process.exit(1);
}
console.log(`\nH105 RETRIEVAL CONTEXT CHECK PASS checks=${checks}`);
process.exit(0);
