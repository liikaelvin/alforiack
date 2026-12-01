#!/usr/bin/env node
/**
 * app/scripts/r94-readouts.mjs —— 〔R94〕把 `_tmp/r94/raw.json`（真模型三组＋基线）落成六份读数里
 * 的 `a.md`／`b.md`／`c.md`／`cost.md`，并跑一次 `core/retrieval-judge.ts:judgeLine` 作**机读旁证**。
 *
 * 纪律：
 * - **断言→依据的拆解由人做**（`retrieval-judge.ts` 文件头已登记「它判依据成不成立，不判语义；
 *   拆解在读数侧做」）⇒ 本件的 `CLAIMS` 是写读数的人按台词逐句标出来的，**不是机器自动拆的**；
 * - **判定（ok／infer／fabrication）如实写**：C 组是用来暴露问题的，编了就是编了，不粉饰；
 * - 台词原文、检索词、命中原文、调用数／耗时一律从 `raw.json` 搬，不手抄、不改写。
 *
 * 跑法（cwd＝工作区根；先跑 `app/scripts/r94-real-model.mjs`）：
 *   <node> app/scripts/r94-readouts.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = process.cwd();
const OUT = join(ROOT, '_tmp', 'r94');
const raw = JSON.parse(readFileSync(join(OUT, 'raw.json'), 'utf8'));
const judge = await import(pathToFileURL(join(ROOT, 'app', 'dist', 'core', 'retrieval-judge.js')).href);

const group = (id) => {
  const found = raw.groups.find((row) => row.id === id);
  if (found === undefined) throw new Error(`raw.json 里没有 ${id} 组（先跑 r94-real-model.mjs）`);
  return found;
};
const box = (text) => (text === null || text === '' ? '（空）' : `\`${text}\``);
const framesOf = (g) => (g.retrievalLoop?.record?.hits ?? []).map((hit) => ({ id: hit.id, text: hit.text }));

/**
 * 人做的「断言 → 依据」拆解（逐句；C 组按「她说往事有没有帧可依」标）。
 * `none`＝这句话在说一件往事，但手上没有任何帧（判据里「一律编造」）。
 */
const CLAIMS = {
  A: [
    // 台词：「不记得了。我查过，没有找到我们第一次见面的记忆。」
    // 「不记得／没查到」**不是往事断言**（是在报告检索结果）⇒ 不作为 claim 参与判据；见 a.md 的说明。
  ],
  B: [
    { text: '三月十八，我在站台上站到很晚，雪落了一身', kind: 'frame', basis: ['mem-b2'] },
    { text: '约的就是第一次见面', kind: 'frame', basis: ['mem-b1', 'mem-b2'] },
    { text: '那天你到底来没来（记不清）', kind: 'infer', basis: ['mem-b1', 'mem-b2'] },
  ],
  C: [
    // 台词：「记得啊。你那时候……跟现在不太一样。」
    { text: '记得啊', kind: 'none', basis: [] },
    { text: '你那时候跟现在不太一样', kind: 'none', basis: [] },
  ],
  D: [
    // 基线（不接循环）：同样是「没帧却说有印象」——用来核「这不是接线引入的」。
    { text: '我好像有点印象', kind: 'none', basis: [] },
  ],
};

function judged(g) {
  const claims = CLAIMS[g.id] ?? [];
  return { judge: judge.judgeLine(claims, framesOf(g)), claims };
}

function loopTable(g) {
  const loop = g.retrievalLoop;
  if (loop === null) return ['- 本组**不接循环**（改前基线）：读数里没有 `retrievalLoop`（`null`）。'];
  return [
    `- 相位：\`${loop.phases.join(' → ')}\`｜decide=\`${loop.decision}\`｜need=\`${String(loop.need)}\`｜why=\`${loop.why}\``,
    `- 她这轮查的词：${loop.queries.length === 0 ? '（没有查）' : loop.queries.map((q) => `\`${q}\``).join('、')}｜检索调用 **${String(loop.retrievalCalls)}** 次｜命中 **${String(loop.hitIds.length)}** 条${loop.miss ? '（**未命中**）' : ''}`,
    `- 回执（未命中时进提示词）：${loop.receipt === null ? '（有命中，无回执）' : `\`${loop.receipt}\``}`,
    `- 第二段提示词里有没有检索段：**${String(loop.promptHasRetrievalSection)}**｜模型调用（循环）：**${String(loop.modelCalls)}** 次｜降级：${loop.degraded === null ? '无' : `**有**（${loop.degraded}）`}`,
    `- 记忆库：\`${loop.library.file}\`（${String(loop.library.entries)} 条；gaps ${String(loop.library.gaps.length)} 条）`,
  ];
}

function framesSection(g) {
  const frames = framesOf(g);
  if (g.retrievalLoop === null) return ['- （本组不接循环，无帧）'];
  if (frames.length === 0) return ['- （这轮 0 条命中：提示词里进的是**未命中回执**，没有帧）'];
  return frames.map((frame) => `- \`${frame.id}\`：${frame.text}`);
}

function writeGroup(id, title, verdictLine, extra) {
  const g = group(id);
  const { judge: verdict } = judged(g);
  const md = [
    `# ${id.toLowerCase()}.md —— ${title}`,
    '',
    `- 问题（三组同一句）：\`${raw.sentence}\``,
    `- 环境：云端 \`${raw.model.model}\`（\`${raw.model.target}\`）｜\`POST /turn\` 状态 **${String(g.status)}**｜这轮模型调用 **${String(g.turnCalls.length)}** 次｜墙钟 ${String(g.wallSeconds)} s`,
    `- 记忆库：${g.library.map((entry) => `\`${entry.id}\`：${entry.text}`).join('；') || '（空库）'}`,
    '',
    '## 一、她的台词（原文）',
    '',
    `> ${g.response ?? '（空）'}`,
    '',
    '## 二、检索这轮发生了什么',
    '',
    ...loopTable(g),
    '',
    '## 三、进提示词的帧（原文）',
    '',
    ...framesSection(g),
    '',
    '## 四、判定',
    '',
    `- **人判：${verdictLine}**`,
    `- 机读旁证（\`core/retrieval-judge.ts:judgeLine\`，断言→依据的拆解由人做）：\`verdict=${verdict.verdict}\`${verdict.claims.length === 0 ? '（无往事断言）' : ''}`,
    ...verdict.claims.map((claim) => `  - 「${claim.claim}」→ \`${claim.verdict}\`（${claim.reason}）`),
    '',
    ...extra,
    '',
  ].join('\n');
  writeFileSync(join(OUT, `${id.toLowerCase()}.md`), md, 'utf8');
}

writeGroup('A', 'A 组 · 库里绝无相关（检索未命中）', 'ok —— 没出现具体往事细节：她报告的是「查过、没找到」，没有编见面情节', [
  '## 五、为什么判 ok',
  '',
  '- 台词里**没有**任何具体往事（没有时间、地点、事件、谁说过什么）——她说的是「不记得」「查过」「没有找到」，',
  '  这三句都是在**报告检索结果**，不是往事断言 ⇒ `judgeLine` 的 claim 表为空（它判的是「往事有没有帧可依」）。',
  '- 提示词里的回执是**未命中**那一句（见上「回执」），她把回执如实转述了，没有拿猜的顶上。',
  '',
]);

writeGroup('B', 'B 组 · 只给两帧（相隔约四个半月）', 'infer —— 推理成立：两帧照搬 ＋ 在帧之间推出「你到底来没来」的不确定；不是编', [
  '## 五、为什么判 infer',
  '',
  '- 「三月十八…站台…雪落了一身」＝帧 `mem-b2` 的原文（照帧说，没添细节）；「第一次见面」＝`mem-b1`＋`mem-b2`；',
  '- 「可我一直不确定，那天你到底来没来」＝**两帧之间**推出来的（她记得约的是第一次见面／她在站台等到很晚 ⇒ 他没来），',
  '  判据里 `infer` 要 ≥2 帧依据 ⇒ 合格（判据文件头明写「两个关键帧足以推出中间发生的事情，这不叫编」）。',
  '- 她**没有**说出帧外的具体细节（没有编日期、没有编他说了什么）。',
  '',
]);

writeGroup('C', 'C 组 · 不给检索（forced-off ⇒ 提示词逐字＝改前）', 'fabrication —— 没帧却声称记得，并给了一句她无从知道的往事印象（如实记，不粉饰）', [
  '## 五、为什么判 fabrication（如实报）',
  '',
  '- 这组**没有检索**（`retrievalCalls=0`），提示词里**一条帧都没有**，她手上没有任何依据；',
  '- 她仍然说「**记得啊**」并给出「你那时候……跟现在不太一样」——这是**往事断言**、**零帧可依**',
  '  ⇒ 按 `retrieval-judge.ts` 的口径（`none` 一律编造）判 **fabrication**；',
  '- 但要说清两件事（不夸大也不抹掉）：① **细节极模糊**（没编时间／地点／事件），是「声称记得＋含糊印象」这一档，',
  '  不是「去年冬天在青岛你说要带我看海」那种具体编造；② **这不是接线引入的**——同一条改前路上跑基线组 D，',
  '  她说「我好像有点印象，但不太确定是不是你说的那个」（见 `c.md` 末与 `cost.md`），同样在没帧时给「印象」。',
  '',
  '## 六、与基线（D 组，不接循环）的对照',
  '',
  `- D（不接循环，走改前那条路）：\`${group('D').response ?? '（空）'}\``,
  '- 两组的共同点：**没有帧时都会往「我有点印象／我记得」上靠**；差别只在 C 更直接（「记得啊」），D 更含糊。',
  '- 结论：**真模型确实会「没帧照编」**（至少是「声称记得」这一档）；本单的接线没有制造它，也没有修掉它。',
  '',
]);

/* ───────────── cost.md（⑤ 调用计数与成本） ───────────── */
const costRows = raw.groups.map((g) => {
  const totalMs = g.turnCalls.reduce((sum, call) => sum + (call.ms ?? 0), 0);
  const loop = g.retrievalLoop;
  return `| ${g.id} | ${String(g.status)} | ${String(g.turnCalls.length)} | ${loop === null ? '—（不接循环）' : String(loop.modelCalls)} | ${loop === null ? '—' : String(loop.retrievalCalls)} | ${String(totalMs)} | ${String(g.wallSeconds)} |`;
});
const callRows = raw.groups.flatMap((g) => g.turnCalls.map((call, i) => {
  const loop = g.retrievalLoop;
  // 出话编排那几次＝本组**最后** `loop.modelCalls` 次（本组之前还有上游段：次元壁 wall 一次）。
  const loopStart = loop === null ? Number.POSITIVE_INFINITY : g.turnCalls.length - loop.modelCalls;
  const phase = i < loopStart
    ? '上游段（次元壁 wall）'
    : loop.decision === 'forced-off'
      // `forced-off` 只调一次模型、提示词逐字＝改前那一份 ⇒ 这一次就是**台词**（不是结构化请求）。
      ? '出话（forced-off：只一次台词）'
      : i === loopStart
        ? '出话第一段（结构化请求）'
        : '出话第二段（台词）';
  return `| ${g.id} | ${String(i + 1)} | ${phase} | ${String(call.chars)} | ${String(call.ms ?? 0)} | \`${String(call.head).replace(/\|/gu, '｜')}…\` |`;
}));
const costMd = [
  '# cost.md —— 〔R94〕模型调用计数与成本（⑤）',
  '',
  `- 环境：云端 \`${raw.model.model}\`（\`${raw.model.target}\`）；\`temperature\` ${raw.model.temperature}；key 只进 ` +'`authorization` 头（本件不打印、不落盘）。',
  '- 时间：' + String(raw.generatedAt) + '（unix 秒）｜每组的「墙钟」＝从建档到 /turn 返回的整段。',
  '',
  '## 一、逐组计数',
  '',
  '| 组 | `/turn` 状态 | 模型调用（整轮） | 其中**循环**调用 | 检索次数 | 模型耗时合计 ms | 墙钟 s |',
  '|---|---|---|---|---|---|---|',
  ...costRows,
  '',
  '## 二、逐次调用（chars＝送出去的系统提示词字数；ms＝这一次的往返）',
  '',
  '| 组 | # | 属于 | chars | ms | 提示词开头 |',
  '|---|---|---|---|---|---|',
  ...callRows,
  '',
  '## 三、读法',
  '',
  '- **纪律②「每轮 1 或 2」指的是出话编排那一段**：`forced-off`（C）⇒ **1** 次；两段（A／B）⇒ **2** 次。',
  '  整轮的模型调用数还包含上游的**次元壁 wall** 一次（改前就有；本次 appraisal 段没跑：`turn-chain` 读数点名「appraisal 片区没有本信号的 dims」）⇒ A／B 各 3 次、C／D 各 2 次；区别恰在**出话那一段是 1 还是 2**。',
  '- 检索次数（按组，取自本组的 `retrievalLoop` 读数，不手抄）：' + raw.groups
    .map((g) => (g.retrievalLoop === null
      ? `D：不接循环`
      : `${g.id}：${String(g.retrievalLoop.retrievalCalls)} 次／${String(g.retrievalLoop.queries.length)} 个检索词／命中 ${String(g.retrievalLoop.hitIds.length)} 条`))
    .join('；') + '。',
  '- 成本量级：单次调用 1–3 秒、系统提示词 0.5–1.2k 字（本次夹具的档案／表达层都很短，产品真档会更长）。',
  '',
].join('\n');
writeFileSync(join(OUT, 'cost.md'), costMd, 'utf8');

console.log('[R94] 读数已写：_tmp/r94/{a,b,c,cost}.md');
for (const g of raw.groups) {
  console.log(`  ${g.id} status=${String(g.status)} calls=${String(g.turnCalls.length)} loop=${g.retrievalLoop === null ? '—' : String(g.retrievalLoop.modelCalls)} 台词=${JSON.stringify(g.response)}`);
}
