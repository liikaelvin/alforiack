#!/usr/bin/env node
/**
 * app/verify/check-stage1-c.mjs —— verifier 对 **C 段（回答差异）** 的机械度量（单进程、不 spawn）。
 *
 * 它不做判断，只把「组内差异」与「组间差异」算成可复核的数字：
 *   - 逐对相似度 = 字符二元组 Jaccard；
 *   - 组内均值（A–A、B–B）与组间均值（A–B）。
 * 若组间均值并不明显低于组内均值，则「两组回答可区分」不能用这批数据支持。
 *
 * 六条回答是 C 段实验的**原样**输出（见 app/reports/stage1-verification.md 的逐字记录）。
 *
 * 退出码：0 = 度量完成；1 = 数据不完整。
 */

const GROUP_A = [
  '累了就歇会儿,别硬撑。想聊点什么,还是就想安静待着?',
  '嗯……今天很累啊。累到那种，连说话都想省着用的程度吗？\n\n那就别撑着了。想说的话，我听着；不想说的，就靠着歇一会儿也行。',
  '累的话就先别撑着了，把手里的事放一放，去洗个热水澡。有什么明天再说也一样。',
];
const GROUP_B = [
  '嗯…累了就先歇着吧，别硬撑了。今天的事，明天再说也来得及。',
  '累了就先别说话，坐会儿。要不要我倒杯水，你缓缓再讲今天的事。',
  '累的时候就别撑着了，先坐下歇一会儿，剩下的明天再说。',
];

function bigrams(text) {
  const clean = text.replace(/\s+/g, '');
  const set = new Set();
  for (let i = 0; i < clean.length - 1; i += 1) set.add(clean.slice(i, i + 2));
  return set;
}
function jaccard(a, b) {
  const A = bigrams(a);
  const B = bigrams(b);
  let inter = 0;
  for (const x of A) if (B.has(x)) inter += 1;
  const union = A.size + B.size - inter;
  return union === 0 ? 1 : inter / union;
}

function mean(pairs) {
  if (pairs.length === 0) return NaN;
  return pairs.reduce((s, x) => s + x, 0) / pairs.length;
}

const withinA = [];
for (let i = 0; i < GROUP_A.length; i += 1)
  for (let j = i + 1; j < GROUP_A.length; j += 1) withinA.push(jaccard(GROUP_A[i], GROUP_A[j]));
const withinB = [];
for (let i = 0; i < GROUP_B.length; i += 1)
  for (let j = i + 1; j < GROUP_B.length; j += 1) withinB.push(jaccard(GROUP_B[i], GROUP_B[j]));
const cross = [];
for (const a of GROUP_A) for (const b of GROUP_B) cross.push(jaccard(a, b));

const fmt = (xs) => xs.map((x) => x.toFixed(3)).join(', ');
console.log(`[C] 组内 A–A 相似度（${withinA.length} 对）: ${fmt(withinA)}  均值 = ${mean(withinA).toFixed(3)}`);
console.log(`[C] 组内 B–B 相似度（${withinB.length} 对）: ${fmt(withinB)}  均值 = ${mean(withinB).toFixed(3)}`);
console.log(`[C] 组间 A–B 相似度（${cross.length} 对）: ${fmt(cross)}  均值 = ${mean(cross).toFixed(3)}`);

const all = [...GROUP_A, ...GROUP_B];
let identical = 0;
for (let i = 0; i < all.length; i += 1)
  for (let j = i + 1; j < all.length; j += 1) if (all[i] === all[j]) identical += 1;
console.log(`[C] 6 条回答中逐字完全相同的配对 = ${identical} 对（0 = 两两不同）`);

const wA = mean(withinA);
const wB = mean(withinB);
const between = mean(cross);
const within = (wA + wB) / 2;
console.log(`[C] 组内总均值 = ${within.toFixed(3)}；组间均值 = ${between.toFixed(3)}；差 = ${(within - between).toFixed(3)}`);
console.log(
  `[C] 机械读数：组间差异${between < within ? '大于' : '不大于'}组内差异（Jaccard 越小越不同）` +
    ` ⇒ ${between < within ? '两组回答的差别高于同组随机波动' : '两组回答的差别没有超过同组内部波动'}`,
);

process.exitCode = all.length === 6 ? 0 : 1;
