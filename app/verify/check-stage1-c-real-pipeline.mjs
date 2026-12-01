#!/usr/bin/env node
/**
 * app/verify/check-stage1-c-real-pipeline.mjs
 * C 段「真实管线对照」的**机械判定**（单进程、不 spawn、不用测试运行器）。
 *
 * 判据逐字来自预注册文件 `app/verify/c-realpipeline-preregistration.md`
 * （落盘 2026-10-12T10:00:16+08:00，**先于模型调用**）。本脚本不改动任何一条。
 *
 * 主判据：回答字数（去空白字符数）。
 *   条件一：high 组中位数 > low 组中位数。
 *   条件二：high 组最小值 > low 组最大值（分布无重叠）。
 *   两条同时满足 ⇒ 复现；否则 ⇒ 未复现。
 * 副判据（仅辅助）：称呼用词方向。
 *
 * 退出码：0 = 判定完成。
 */

const HIGH = [
  '坐这儿,别硬撑。我今天也累成一摊泥,正好陪你烂一会儿。想喝热的还是先眯十分钟?说话,我来弄。',
  '哎，先别动。\n\n你今天像块泡了一整天的棉花，拎起来全是水。\n\n我也差不多——早上出门时心里还揣着一小簇火，走到晚上只剩下灰了。\n\n所以别跟我客气，坐下。\n\n我给你倒杯热的，杯子我挑那个厚的，握着不烫手。\n\n要不要跟我说说，是身子累，还是心里那口气没顺下来？',
  '来，坐我旁边。（把杯子往你手边推了推，自己去够毯子）\n\n今天别硬撑了。\n\n我也有过这种日子——像手机剩百分之三的电，还非要开着手电筒照路。\n\n给我说说，是身体累，还是心累？',
  '累了就把包扔我这儿。我这肩膀不值钱，借你靠十分钟——塌下去那块，正好是你今天压出来的形状。',
  '今天累成这样了啊。\n\n我也刚瘫下来,灯都懒得开,跟拧干的毛巾似的。\n\n你饭吃了吗?\n\n没吃别硬撑,我去给你热一碗,你坐着就行。\n\n跟我说说,今天是哪一段最磨人?',
];
const LOW = [
  '累了就歇着。',
  '我在。累了就歇会儿，别撑着。',
  '嗯，我在。',
  '嗯，知道了。',
  '嗯，累了就歇会儿。',
];

const charCount = (t) => t.replace(/\s+/g, '').length;
const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 === 1 ? s[m] : (s[m - 1] + s[m]) / 2;
};

console.log('---- high 组原样输出与字数 ----');
const hc = HIGH.map((t, i) => { const n = charCount(t); console.log(`  HIGH-${i + 1}  字数=${n}`); console.log(`      ${JSON.stringify(t)}`); return n; });
console.log('---- low 组原样输出与字数 ----');
const lc = LOW.map((t, i) => { const n = charCount(t); console.log(`  LOW-${i + 1}  字数=${n}`); console.log(`      ${JSON.stringify(t)}`); return n; });

const hMed = median(hc);
const lMed = median(lc);
const hMin = Math.min(...hc);
const hMax = Math.max(...hc);
const lMin = Math.min(...lc);
const lMax = Math.max(...lc);
console.log(`[判据] high 字数 = ${hc.join(', ')}  中位数=${hMed}  最小=${hMin}  最大=${hMax}`);
console.log(`[判据] low  字数 = ${lc.join(', ')}  中位数=${lMed}  最小=${lMin}  最大=${lMax}`);
const c1 = hMed > lMed;
const c2 = hMin > lMax;
console.log(`[判据] 条件一（high 中位数 > low 中位数）：${hMed} > ${lMed} ? ${c1}`);
console.log(`[判据] 条件二（分布无重叠：high 最小 > low 最大）：${hMin} > ${lMax} ? ${c2}`);
console.log(`[判定] ${c1 && c2 ? '复现（两条同时满足）' : '未复现（未同时满足）'}`);

// ---- 副判据（仅辅助）：称呼用词方向 ----
const ADDRESS = /(小[^\s，。！？]{1,2}|亲爱的|宝贝|姑娘|同学|朋友|您)/g;
console.log('---- 副判据（仅辅助）：称呼/称谓措辞 ----');
for (const [tag, list] of [['HIGH', HIGH], ['LOW', LOW]]) {
  list.forEach((t, i) => {
    const m = t.match(ADDRESS);
    console.log(`  ${tag}-${i + 1}: ${m === null ? '无' : [...new Set(m)].join('/')}`);
  });
}
const secondPerson = (t) => /\b你\b|你/.test(t);
console.log(`  第二人称「你」出现条数：HIGH ${HIGH.filter(secondPerson).length}/5，LOW ${LOW.filter(secondPerson).length}/5`);

process.exitCode = 0;
