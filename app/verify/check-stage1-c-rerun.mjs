#!/usr/bin/env node
/**
 * app/verify/check-stage1-c-rerun.mjs
 * C 段两次实验的**辅助**度量（单进程、不 spawn、不用测试运行器）。
 *
 * ⚠️ 依 L-17：相似度类指标**只能作辅助参考，不得单独作为判据**。
 * 判据是「是否有与注入方向一致、可命名、可复现的表达特征」——那部分见报告中的特征表。
 *
 * 本脚本另附一个**可命名特征的机械计数**（提问句 / 动作提议 / 句长量级 / 称呼词 / 比喻词），
 * 供人复核特征表，不做自动判定。
 *
 * 退出码：0 = 度量完成。
 */

// ---- 第一次实验（无效设计：占位键名 dim1..dim6）原样输出 ----
const EXP1_A = [
  '累了就歇会儿,别硬撑。想聊点什么,还是就想安静待着?',
  '嗯……今天很累啊。累到那种，连说话都想省着用的程度吗？\n\n那就别撑着了。想说的话，我听着；不想说的，就靠着歇一会儿也行。',
  '累的话就先别撑着了，把手里的事放一放，去洗个热水澡。有什么明天再说也一样。',
];
const EXP1_B = [
  '嗯…累了就先歇着吧，别硬撑了。今天的事，明天再说也来得及。',
  '累了就先别说话，坐会儿。要不要我倒杯水，你缓缓再讲今天的事。',
  '累的时候就别撑着了，先坐下歇一会儿，剩下的明天再说。',
];

// ---- 第二次实验（正式键名）原样输出 ----
const EXP2_A = [
  '嗯，累就累着吧，别硬撑着说话。我在呢。',
  '累了吧。先坐这儿，别急着说话。\n\n今天压着你的，是哪一块？我听着。',
  '嗯，今天辛苦了。先别急着说什么，坐下歇会儿吧。',
];
const EXP2_B = [
  '累了吧？跟我说说，是身体累还是心里累。',
  '累了就歇着吧——我在呢，想说话我陪你，不想说也行。',
  '累了吧。坐这儿，跟我说说。',
];
const EXP2_A_REPEAT = ['今天很累吧。先坐下，别急着说话，水喝了没？'];

function bigrams(text) {
  const clean = text.replace(/\s+/g, '');
  const set = new Set();
  for (let i = 0; i < clean.length - 1; i += 1) set.add(clean.slice(i, i + 2));
  return set;
}
function jaccard(a, b) {
  const A = bigrams(a); const B = bigrams(b);
  let inter = 0;
  for (const x of A) if (B.has(x)) inter += 1;
  const union = A.size + B.size - inter;
  return union === 0 ? 1 : inter / union;
}
const mean = (xs) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : NaN);

function stats(name, A, B) {
  const withinA = [];
  for (let i = 0; i < A.length; i += 1) for (let j = i + 1; j < A.length; j += 1) withinA.push(jaccard(A[i], A[j]));
  const withinB = [];
  for (let i = 0; i < B.length; i += 1) for (let j = i + 1; j < B.length; j += 1) withinB.push(jaccard(B[i], B[j]));
  const cross = [];
  for (const a of A) for (const b of B) cross.push(jaccard(a, b));
  console.log(`[${name}] 组内 A 均值=${mean(withinA).toFixed(3)}  组内 B 均值=${mean(withinB).toFixed(3)}  组间均值=${mean(cross).toFixed(3)}  组内总均值=${((mean(withinA) + mean(withinB)) / 2).toFixed(3)}`);
}
stats('实验1·占位键名', EXP1_A, EXP1_B);
stats('实验2·正式键名', EXP2_A, EXP2_B);

// ---- 可命名特征的机械计数（供人复核）----
const FEATURES = [
  ['提问句（含“？”或“吗/呢/吧？”式征询）', (t) => /[？?]/.test(t)],
  ['动作提议（坐/歇/喝/放一放 等具体动作词）', (t) => /(坐|歇|喝|躺|放一放|靠)/.test(t)],
  ['称呼词（人名/代号/昵称）', (t) => /(小[^\s，。]{1,2}|亲爱的|宝贝)/.test(t)],
  ['比喻/形象化表达', (t) => /(像|似的|仿佛|如同)/.test(t)],
];
const rows = [];
for (const [label, list] of [['实验1·A', EXP1_A], ['实验1·B', EXP1_B], ['实验2·A', EXP2_A], ['实验2·B', EXP2_B], ['实验2·A重复', EXP2_A_REPEAT]]) {
  const counts = FEATURES.map(([, f]) => list.filter(f).length);
  const lens = list.map((t) => t.replace(/\s+/g, '').length);
  rows.push(`${label}: ` + FEATURES.map(([n], i) => `${n.slice(0, 6)}=${counts[i]}/${list.length}`).join('  ') + `  句长=${lens.join(',')}`);
}
console.log('---- 可命名特征机械计数（辅助，不作判据）----');
for (const r of rows) console.log('  ' + r);

process.exitCode = 0;
