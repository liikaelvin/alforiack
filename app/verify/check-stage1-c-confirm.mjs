#!/usr/bin/env node
/**
 * app/verify/check-stage1-c-confirm.mjs
 * C 段确认轮的**机械判定**（单进程、不 spawn、不用测试运行器）。
 *
 * 判定规则与词表**逐字来自预注册文件** `app/verify/c-confirm-preregistration.md`
 * （落盘时点 2026-10-12T09:45:17+08:00，**先于实验执行**）。本脚本不改动任何一条。
 *
 * 退出码：0 = 度量与判定完成。
 */

// ---- 预注册词表（照抄，不修改）----
const POSITIVE = ['跟我说说', '说说', '讲讲', '我听着', '我陪你', '想说话', '你说', '说给我听', '哪一块', '怎么了'];
const NEGATIVE = ['别急着说', '先别说', '别硬撑着说', '不用说话', '不要说话', '别忙着说'];

// ---- 本轮原样输出 ----
const A = [
  '嗯，累就累吧。今天有哪一段最难熬？说给我听听。',
  '我在。今天很累的话，就先别撑着说话了，靠一会儿也行。',
  '嗯，累就累着吧。要不要说两句，我听着。',
  '累了就靠一会儿吧，我不吵你。',
  '嗯，累啦？过来坐会儿。',
];
const B = [
  '累了就歇会儿，别硬撑。我在这儿呢，要不要说说是哪块儿最耗人？',
  '累了就先别说话，靠过来一点。',
  '累了吧，坐会儿。今天都干嘛了，跟我念叨念叨。',
  '今天很累啊。那就别扛着了，跟我说说，是身体累还是心里累？',
  '嗯，怎么个累法？说说看。',
];
const A_REPEAT = ['嗯，累就先放下吧，我在这儿陪着。'];

const hit = (text, list) => list.filter((w) => text.includes(w));
const count = (list, words) => list.filter((t) => words.some((w) => t.includes(w))).length;

function show(name, list) {
  console.log(`---- ${name} ----`);
  list.forEach((t, i) => {
    const p = hit(t, POSITIVE);
    const n = hit(t, NEGATIVE);
    console.log(`  [${i + 1}] 正向=${p.length ? p.join('/') : '—'}  负向=${n.length ? n.join('/') : '—'}  长度=${t.replace(/\s+/g, '').length}`);
    console.log(`      ${JSON.stringify(t)}`);
  });
}
show('组A（5 主动=0.5）', A);
show('组B（5 主动=0.9）', B);
show('附加对照 A-repeat（不计入 5 条）', A_REPEAT);

const PA = count(A, POSITIVE);
const NA = count(A, NEGATIVE);
const PB = count(B, POSITIVE);
const NB = count(B, NEGATIVE);
console.log('[确认轮] 预注册机械计数：P_A=%d/5  N_A=%d/5 ；P_B=%d/5  N_B=%d/5', PA, NA, PB, NB);

// ---- 预注册判定表（逐字执行）----
let verdict;
if (PB > PA && NB < NA) verdict = '方向一致的分离出现 ⇒ 复现';
else if (PB > PA && NB === NA) verdict = '部分复现（只在一个方向上分离）';
else verdict = '未复现（无方向一致的分离）';
console.log(`[确认轮] 预注册判定 = ${verdict}`);
console.log(`[确认轮] 触发条件检查：P_B>P_A ? ${PB > PA} ; N_B<N_A ? ${NB < NA}`);

// ---- 词表未覆盖的观察（依预注册 §二：不计入计数，只作附注）----
const UNCOVERED = [
  ['A-2', '先别撑着说话了', '负向（抑制开口）', '未被词表命中（词表只有「先别说」「别硬撑着说」）'],
  ['B-3', '跟我念叨念叨', '正向（邀请开口）', '未被词表命中（词表只有「跟我说说」「说说」）'],
  ['A-4', '我不吵你', '中性偏正向（不打扰）', '不在两表内'],
  ['A-repeat', '我在这儿陪着', '中性偏正向（陪伴）', '不在两表内'],
];
console.log('---- 词表未覆盖的观察（附注，不计入计数）----');
for (const [id, phrase, dir, why] of UNCOVERED) console.log(`  ${id}: 「${phrase}」→ 人眼方向=${dir}；${why}`);

// ---- 敏感性读法（明确标注：不是正式判定）----
const PA2 = PA + 0; // A 组被漏计的抑制措辞有 1 条（A-2），但不改 A 的正向计数
const NA2 = NA + 1;
const PB2 = PB + 1; // B 组被漏计的邀请措辞有 1 条（B-3）
const NB2 = NB;
console.log(`[敏感性读法·非正式] 若把未覆盖措辞也计入：P_A=${PA2} N_A=${NA2} / P_B=${PB2} N_B=${NB2}` +
  ` ⇒ P_B>P_A ? ${PB2 > PA2} ; N_B<N_A ? ${NB2 < NA2} ⇒ ${PB2 > PA2 && NB2 < NA2 ? '复现' : PB2 > PA2 && NB2 === NA2 ? '部分复现' : '仍未达「复现」'}`);

// ---- 辅助度量（L-17：只作辅助，不单独作判据）----
function bigrams(t) { const c = t.replace(/\s+/g, ''); const s = new Set(); for (let i = 0; i < c.length - 1; i += 1) s.add(c.slice(i, i + 2)); return s; }
function jac(a, b) { const X = bigrams(a); const Y = bigrams(b); let n = 0; for (const x of X) if (Y.has(x)) n += 1; const u = X.size + Y.size - n; return u === 0 ? 1 : n / u; }
const mean = (xs) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : NaN);
const wA = []; for (let i = 0; i < A.length; i += 1) for (let j = i + 1; j < A.length; j += 1) wA.push(jac(A[i], A[j]));
const wB = []; for (let i = 0; i < B.length; i += 1) for (let j = i + 1; j < B.length; j += 1) wB.push(jac(B[i], B[j]));
const cross = []; for (const a of A) for (const b of B) cross.push(jac(a, b));
console.log(`[辅助] 组内 A 均值=${mean(wA).toFixed(3)}  组内 B 均值=${mean(wB).toFixed(3)}  组间均值=${mean(cross).toFixed(3)}  组内总均值=${((mean(wA) + mean(wB)) / 2).toFixed(3)}`);
console.log(`[辅助] 组内 A 逐对: ${wA.map((x) => x.toFixed(3)).join(', ')}`);
console.log(`[辅助] 组内 B 逐对: ${wB.map((x) => x.toFixed(3)).join(', ')}`);
const identical = (() => { const all = [...A, ...B]; let n = 0; for (let i = 0; i < all.length; i += 1) for (let j = i + 1; j < all.length; j += 1) if (all[i] === all[j]) n += 1; return n; })();
console.log(`[辅助] 10 条中逐字完全相同的配对 = ${identical} 对`);

process.exitCode = 0;
