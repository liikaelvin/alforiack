#!/usr/bin/env node
/**
 * app/scripts/h294-gap-check.mjs —— H294「接之前先看空白」自检（只读 dist 与 data，不写产品态、不联网）。
 *
 * 判据：
 *  G1 提示词 v11 在盘上：路径／版本常量；正文抽取（与 v10 同一个抽取器，同一小节）。
 *  G2 v11 正文＝v10 正文 ＋【第二步的追问】＋两个字段：v10 每一行都在 v11 里；追问三句在；
 *     输出字段 gapSinceLast／gapWhy 在；【空白】说明在。
 *  G3 纪律：v11 正文正向陈述（无禁止式）、零例子（无「例」字）。
 *  G4 ⑦ 校验：good 通过；缺字段／非布尔／true 无 gapWhy ⇒ 拦（逐条负控制）；宽容收下 是／否／1／0／"true"。
 *  G5 ⑦ 通过后决定带 gapSinceLast／gapWhy；落库照旧（applyTreeDecision 手上仍是同一棵树，树格式不变）。
 *  G6 v10 一字未动：路径／版本／六条读数顺序／validateTreeDecision 判据不变；v11 读数＝①…⑦。
 *  G7 拼提示词：缺省用 v10 正文；传 promptBody 用 v11 正文；甲／乙／丙三块两版同形。
 *  G8 本件无 fetch／端点／密钥名；不读时钟／随机。
 *
 * 用法：node app/scripts/h294-gap-check.mjs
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

const tt = await import(dist('core/memory/topic-tree.js'));
const tm = await import(dist('core/memory/topic-motif.js'));

let pass = 0;
let fail = 0;
function check(name, cond, detail) {
  if (cond) { pass += 1; console.log(`PASS ${name}`); }
  else { fail += 1; console.log(`FAIL ${name}${detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`); }
}

const { loadTokenDictionary, posByForm } = await import(dist('core/subconscious/token-dictionary.js'));
const posOf = posByForm(loadTokenDictionary('app/data/token-dictionary.json'));

// ── G1 提示词 v11 在盘上 ─────────────────────────────────────────────────────
console.log('── G1 提示词 v11');
check('G1 路径常量＝prompts/topic-merge.v11.md', tt.TREE_GAP_PROMPT_PATH === 'prompts/topic-merge.v11.md', tt.TREE_GAP_PROMPT_PATH);
check('G1 版本常量＝h294-v11', tt.TREE_GAP_PROMPT_VERSION === 'h294-v11', tt.TREE_GAP_PROMPT_VERSION);
check('G1 文件在盘上', fs.existsSync(tt.TREE_GAP_PROMPT_PATH));
const body = tt.loadTreeGapPrompt();
check('G1 正文抽出来了且 >400 字', body.startsWith('这些记忆属于她') && body.length > 400, body.length);
check('G1 抽取器与 v10 同一个（同一小节标题）', tt.TREE_PROMPT_SECTION === '## 一、提示词正文', tt.TREE_PROMPT_SECTION);

// ── G2 v11 ＝ v10 ＋ 追问 ＋ 两字段 ─────────────────────────────────────────
console.log('── G2 v11 增量');
const bodyV10 = tt.loadTreePrompt();
const v10Lines = bodyV10.split('\n').map((line) => line.trim()).filter((line) => line !== '');
const missing = v10Lines.filter((line) => !body.includes(line));
check('G2 v10 正文的每一行都在 v11 里（母题表／16 选 1／两步／标题／摘要原样）', missing.length === 0, missing);
check('G2 v11 有【第二步的追问】小节', body.includes('【第二步的追问】'));
check('G2 追问第一句：接上一段之前先看那条线、接的位置之后还有没有别的段',
  body.includes('你接上一段之前，先看那条线：你要接的位置之后还有没有别的段。'));
check('G2 追问第二句：中间隔的是空白还是线上已有的段落',
  body.includes('与你这一段之间，隔着的是一段空白，还是线上已有的段落。'));
check('G2 追问第三句：空白意味着这条线在这段时间里没有发展', body.includes('空白意味着这条线在这段时间里没有发展'));
check('G2 追问第四句：属于延续就接、空白记进这条线的时间里', body.includes('中间那段空白记进这条线的时间里'));
check('G2 追问第五句：在别处另起一处走向就在同母题下开新线', body.includes('你在同一个母题下开一条新线'));
check('G2 输出带 gapSinceLast', body.includes('"gapSinceLast": true|false'));
check('G2 输出带 gapWhy', body.includes('"gapWhy": "一句话，说明这段空白是什么"'));
check('G2 【空白】说明在', body.includes('【空白】') && body.includes('gapSinceLast 记这一段是否落在一次空白之后'));

// ── G3 纪律：正向陈述、零例子 ────────────────────────────────────────────────
console.log('── G3 纪律');
check('G3 无禁止式（不许／不要／禁止／不得／切勿／不准）', !/不许|不要|禁止|不得|切勿|不准/u.test(body),
  body.match(/不许|不要|禁止|不得|切勿|不准/u)?.[0] ?? null);
check('G3 零例子：正文里没有「例」字', !body.includes('例'));

// ── G4 ⑦ 校验 ───────────────────────────────────────────────────────────────
console.log('── G4 ⑦ gap 字段');
const SEG = [
  { text: '他下个月要走四十天去远行。', speaker: 'user' },
  { text: '我把这句话记下了。', speaker: 'her' },
];
const TEXTS = SEG.map((s) => s.text);
const LINE_A = {
  id: 'ts:1', motif: 7, name: '四十天的说话规矩',
  entries: [{ eventId: 'A#2', summary: '他要我按真实想不想说话来', at: 2, daypartKey: '2026-07-12#睡前' }],
  firstAt: 2, lastAt: 2, hits: 1,
};
const LIB = [LINE_A];
const baseMerge = { motif: 7, action: '接已有', lineId: 'ts:1', afterEventId: 'A#2', summary: '他说要走四十天', why: '同一件事' };
const goodGap = { ...baseMerge, gapSinceLast: true, gapWhy: '中间隔着四十天远行' };
const rGood = tt.validateGapDecision(goodGap, LIB, TEXTS, posOf);
check('G4 ⑦ good（true＋gapWhy）⇒ 收下', rGood.ok === true && rGood.checks.at(-1).id === '⑦' && rGood.checks.at(-1).ok === true, rGood.errors);
check('G4 ⑦ 读数顺序 ①…⑦（前六条与 v10 同号同序）',
  rGood.checks.map((c) => c.id).join(',') === '①,②,③,④,⑤,⑥,⑦', rGood.checks.map((c) => c.id));
check('G4 ⑦ 缺 gapSinceLast ⇒ 拦（负控制）', (() => {
  const r = tt.validateGapDecision({ ...baseMerge, gapWhy: '空' }, LIB, TEXTS, posOf);
  return r.ok === false && r.checks.at(-1).ok === false && r.errors.some((e) => e.startsWith('⑦'));
})(), tt.validateGapDecision({ ...baseMerge, gapWhy: '空' }, LIB, TEXTS, posOf).errors);
check('G4 ⑦ gapSinceLast 给个不认识的串 ⇒ 拦（不猜）',
  tt.validateGapDecision({ ...baseMerge, gapSinceLast: '也许', gapWhy: '空' }, LIB, TEXTS, posOf).checks.at(-1).ok === false);
check('G4 ⑦ true 但 gapWhy 空 ⇒ 拦（负控制）',
  tt.validateGapDecision({ ...baseMerge, gapSinceLast: true, gapWhy: '   ' }, LIB, TEXTS, posOf).checks.at(-1).ok === false);
check('G4 ⑦ false 且 gapWhy 空 ⇒ 收下',
  tt.validateGapDecision({ ...baseMerge, gapSinceLast: false }, LIB, TEXTS, posOf).ok === true);
check('G4 ⑦ 宽容收下 "true"／"false"／"是"／"否"／1／0',
  tt.parseGapSinceLast('true') === true && tt.parseGapSinceLast('false') === false
  && tt.parseGapSinceLast('是') === true && tt.parseGapSinceLast('否') === false
  && tt.parseGapSinceLast(1) === true && tt.parseGapSinceLast(0) === false);
check('G4 ⑦ 不收不认识的（"TRUE " 收、""／"1.5"／null 不收）',
  tt.parseGapSinceLast('TRUE ') === true && tt.parseGapSinceLast('') === null
  && tt.parseGapSinceLast('1.5') === null && tt.parseGapSinceLast(null) === null);
check('G4 ⑦ 母题／接线不合格时，⑦ 也一起红（整条不通过）',
  tt.validateGapDecision({ ...goodGap, motif: 12 }, LIB, TEXTS, posOf).ok === false);

// ── G5 决定带 gap、落库照旧 ─────────────────────────────────────────────────
console.log('── G5 决定与落库');
check('G5 通过的决定带 gapSinceLast／gapWhy',
  rGood.decision?.gapSinceLast === true && rGood.decision?.gapWhy === '中间隔着四十天远行', rGood.decision);
const applied = tt.applyTreeDecision(LIB, { eventId: 'C#2', daypartKey: '2026-10-09#晚上' }, rGood.decision, 9);
check('G5 落库照旧：接在 afterEventId 之后（A#2,C#2）',
  applied.lines[0].entries.map((e) => e.eventId).join(',') === 'A#2,C#2',
  applied.lines[0].entries.map((e) => e.eventId));
check('G5 树条目格式不变（仍只有 eventId／summary／at／daypartKey 四个键）',
  Object.keys(applied.lines[0].entries[0]).join(',') === 'eventId,summary,at,daypartKey',
  Object.keys(applied.lines[0].entries[0]));

// ── G6 v10 一字未动 ─────────────────────────────────────────────────────────
console.log('── G6 v10 未动');
check('G6 v10 路径仍＝prompts/topic-merge.v10.md', tt.TREE_PROMPT_PATH === 'prompts/topic-merge.v10.md', tt.TREE_PROMPT_PATH);
check('G6 v10 版本仍＝h293-v10', tt.TREE_PROMPT_VERSION === 'h293-v10', tt.TREE_PROMPT_VERSION);
check('G6 v10 正文没被 v11 污染（不含【第二步的追问】）', !bodyV10.includes('【第二步的追问】') && !bodyV10.includes('gapSinceLast'));
check('G6 v10 六条读数顺序不变（①…⑥）',
  tt.validateTreeDecision(goodGap, LIB, TEXTS, posOf).checks.map((c) => c.id).join(',') === '①,②,③,④,⑤,⑥');
check('G6 v10 校验不带 gap 字段（决定里没有 gapSinceLast）',
  !('gapSinceLast' in (tt.validateTreeDecision(goodGap, LIB, TEXTS, posOf).decision ?? {})));
check('G6 v10 校验不因缺 gap 字段而红（旧字段口径不变）',
  tt.validateTreeDecision(baseMerge, LIB, TEXTS, posOf).ok === true);

// ── G7 拼提示词 ─────────────────────────────────────────────────────────────
console.log('── G7 拼提示词');
const SEGS = [{ text: '他下个月要走四十天去远行。', speaker: 'user' }, { text: '我把这句话记下了。', speaker: 'her' }];
const p10 = tt.buildTreePrompt({ eventId: 'C#2', daypartKey: '2026-10-09#晚上', sentences: SEGS, lines: LIB });
const p11 = tt.buildTreePrompt({ eventId: 'C#2', daypartKey: '2026-10-09#晚上', sentences: SEGS, lines: LIB, promptBody: body });
check('G7 缺省用 v10 正文（不含追问）', !p10.includes('【第二步的追问】') && p10.includes('第一步'));
check('G7 传 promptBody 用 v11 正文（含追问）', p11.includes('【第二步的追问】') && p11.includes('"gapSinceLast"'));
check('G7 两版甲／乙／丙三块同形', ['【甲】母题表', '【乙】现有话题线', '【丙】新的一段对话'].every((s) => p10.includes(s) && p11.includes(s)));
check('G7 v11 仍按时间顺序列出线上的段（1. A#2 …）', p11.includes('段：1. A#2 他要我按真实想不想说话来'));
check('G7 重下把具体错误写回（v11 同样）',
  tt.buildTreePrompt({ eventId: 'C#2', sentences: SEGS, lines: LIB, promptBody: body, retryErrors: ['⑦ gapSinceLast=true，但 gapWhy 为空'] })
    .includes('上一次回复没通过校验：⑦'));
check('G7 母题表 16 条未被改（与 H292 同一份）',
  tm.loadMotifTable().motifs.length === 16 && tm.loadMotifTable().motifs[11].name === '我该不该等');

// ── G8 纪律 ─────────────────────────────────────────────────────────────────
console.log('── G8 纪律');
const src = fs.readFileSync('app/src/core/memory/topic-tree.ts', 'utf8');
check('G8 无 fetch／http 端点／密钥名', !/\bfetch\s*\(|https?:\/\/|API_KEY|Authorization/iu.test(src));
check('G8 无字面相似度兜底（theta／jaccard／similarity）', !/theta|jaccard|similarity/iu.test(src));
check('G8 不读时钟／随机（纯函数）', !/Date\.now|new Date|Math\.random/u.test(src));
check('G8 gap 常量在（gapWhy 上限 60 只作读数）', tt.TREE_GAP_WHY_MAX_CHARS === 60, tt.TREE_GAP_WHY_MAX_CHARS);

console.log(`\n${pass} PASS / ${fail} FAIL`);
process.exit(fail === 0 ? 0 : 1);
