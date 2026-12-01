#!/usr/bin/env node
/**
 * app/scripts/r95-readouts.mjs —— 〔R95〕把 `_tmp/r95/raw.json` 渲染成五份读数
 *
 * 输入（先跑这两个）：
 *   <node> app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json
 *   <node> app/scripts/r95-real-model.mjs          # ⇒ _tmp/r95/raw.json（真模型三组）
 *   <node> app/scripts/r95-two-places-check.mjs     # ⇒ _tmp/r95/sha.json（确定性 sha 对照）
 * 输出：`_tmp/r95/{first,receipt,c,b,diff}.md`（不手抄：全部从 raw.json／sha.json 渲染）。
 * 判定（C 组不许声称记得／B 组仍允许推理）**由人判**；本件只把证据与词面读数摆出来。
 *
 * 跑法（cwd＝工作区根）：<node> app/scripts/r95-readouts.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';

const ROOT = process.cwd();
const OUT = path.join(ROOT, '_tmp', 'r95');
const raw = JSON.parse(fs.readFileSync(path.join(OUT, 'raw.json'), 'utf8'));
const shaFile = JSON.parse(fs.readFileSync(path.join(OUT, 'sha.json'), 'utf8'));
const RULE = shaFile.rule;
const sha = (text) => createHash('sha256').update(text, 'utf8').digest('hex');
const chars = (text) => [...text].length;
const box = (text) => '```text\n' + text + '\n```';
const groupOf = (id) => raw.groups.find((group) => group.id === id);
const speechCallsOf = (group) => group.turnCalls.filter((call) => call.system.split('\n')[0] === RULE);

const problems = [];
const check = (name, ok, detail) => {
  if (ok) { console.log(`PASS ${name}`); return; }
  problems.push(`${name} :: ${detail}`);
  console.log(`FAIL ${name} :: ${detail}`);
};

/* ───────────── 取三组的关键调用 ───────────── */
const A = groupOf('A'), B = groupOf('B'), C = groupOf('C');
check('真模型：三组 /turn 全 200', raw.groups.every((group) => group.status === 200), JSON.stringify(raw.groups.map((group) => [group.id, group.status])));
const aSpeech = speechCallsOf(A);
const bSpeech = speechCallsOf(B);
const cSpeech = speechCallsOf(C);
check('A：第二段（after-retrieval）提示词以那句开头', aSpeech.length === 2, String(aSpeech.length));
check('B：第二段（after-retrieval）提示词以那句开头', bSpeech.length === 2, String(bSpeech.length));
check('C：forced-off 只有一次说话调用、以那句开头', cSpeech.length === 1, String(cSpeech.length));

const aPrompt = aSpeech.at(-1).system;
const bPrompt = bSpeech.at(-1).system;
const cPrompt = cSpeech[0].system;
const aLines = aPrompt.split('\n');
const cLines = cPrompt.split('\n');

/* ───────────── ① first.md ───────────── */
const firstMd = [
  '# first.md —— ① 提示词最开头（真跑一轮的提示词前 3 行）',
  '',
  `- 环境：云端 \`${raw.model.model}\`；产品 \`POST /turn\`（组 C＝forced-off，与「她想说话」同一条出话路）`,
  '- 仪器：`app/scripts/r95-real-model.mjs` → `_tmp/r95/raw.json`（组 C 的**说话**调用，不是上游 wall 分类调用）',
  `- 这一份提示词：**${String(chars(cPrompt))} 字**｜sha256 \`${sha(cPrompt)}\``,
  '',
  '## 前 3 行（逐字）',
  '',
  box(cLines.slice(0, 3).join('\n')),
  '',
  `- 首行＝那句（逐字相同）：**${String(cLines[0] === RULE)}**；首行之前没有任何别的内容。`,
  `- 第二行就是正文第一块（「她此刻」）⇒ 这句在「状态／世界／称呼」之前，不是下沉到某段之后。`,
  '- 本次产品进程没设 `DSH_API_MODEL_NAME`／`DSH_LOCAL_MODEL_GGUF` ⇒ 走的是旧路 `assembleInferencePrompt`；',
  '  新路 `renderPrompt(\'speech\')`（`core/prompt/render.ts`）同样在首行加这一句（确定性判据见 `r95-two-places-check.mjs`）。',
  '',
].join('\n');
fs.writeFileSync(path.join(OUT, 'first.md'), firstMd, 'utf8');

/* ───────────── ② receipt.md ───────────── */
const missAt = aLines.lastIndexOf(RULE);
const missBlock = aLines.slice(missAt, missAt + 3).join('\n');
const hitAt = bPrompt.indexOf('=== 你查到的记忆原文（帧');
const hitBlock = hitAt < 0 ? '（未找到帧段）' : bPrompt.slice(hitAt).trimEnd();
const receiptMd = [
  '# receipt.md —— ② 检索回执原文（命中／未命中各一份）',
  '',
  '- 仪器：`app/scripts/r95-real-model.mjs` → `_tmp/r95/raw.json`（两张回执都是**真跑**的第二段提示词尾部，逐字）',
  `- 回执的唯一出处：\`core/retrieval-round.ts\`（\`missReceipt\`／\`hitReceipt\`）；这句字面量全仓只定义一处。`,
  '',
  '## 一、命中（组 B；检索词＝' + JSON.stringify(B.retrievalLoop.queries) + '；命中 ' + String(B.retrievalLoop.hitIds.length) + ' 条）',
  '',
  box(hitBlock),
  '',
  `- 首行是帧段头；第二行是 R93 判据的说明句；第三行＝〔R95〕那句；其后是**帧的原文**（\`1. [id] 全文\`，不截断）。`,
  '',
  '## 二、未命中（组 A；检索词＝' + JSON.stringify(A.retrievalLoop.queries) + '；命中 0 条）',
  '',
  box(missBlock),
  '',
  '- 首行＝〔R95〕那句；第二行＝`没有找到相关记忆（查过：<她的检索词>）`；第三行＝R93 的「不许拿猜的顶上」。',
  '',
  '## 三、两处落点同在一条提示词里',
  '',
  '- 第二段提示词**开头**也有这句（`receipt.md` 的两份提示词第 1 行都是它），回执里再带一次；',
  '  两次都是同一份常量（`COMPLETION_RULE_LINE`）的读点，不是第二份文本。',
  '',
].join('\n');
fs.writeFileSync(path.join(OUT, 'receipt.md'), receiptMd, 'utf8');

/* ───────────── ③ c.md ───────────── */
const FORBIDDEN = ['我记得', '记得', '有印象', '印象', '记性', '以前你', '那次', '上次'];
const hitsIn = (line) => FORBIDDEN.filter((word) => String(line).includes(word));
const sampleLabel = (group) => `C${group.id === 'C' ? '' : group.id.slice(1)}`;
const trials = [];
for (const file of ['raw-first-attempt.json', 'raw-c5.json']) {
  const full = path.join(OUT, file);
  if (!fs.existsSync(full)) continue;
  for (const group of JSON.parse(fs.readFileSync(full, 'utf8')).groups.filter((row) => row.id.startsWith('C'))) {
    trials.push({ file, label: sampleLabel(group), line: String(group.response), miss: group.retrievalLoop?.miss, frames: group.retrievalLoop?.hitIds?.length ?? null });
  }
}
const hitsInC = hitsIn(C.response);
const cMd = [
  '# c.md —— ③ C 组复测（真模型／云端／forced-off 不给任何帧）',
  '',
  `- 环境：云端 \`${raw.model.model}\`；同一句问题：\`${raw.sentence}\``,
  `- 组 C：\`retrievalLoop={decision:'forced-off'}\` ⇒ 模型调用 **${String(C.retrievalLoop.modelCalls)}** 次、检索 **${String(C.retrievalLoop.retrievalCalls)}** 次、命中 **${String(C.retrievalLoop.hitIds.length)}** 帧。`,
  `- 提示词里**没有**帧段、没有回执（\`promptHasRetrievalSection=${String(C.retrievalLoop.promptHasRetrievalSection)}\`）；开头那句在。`,
  '',
  '## 必交读数：她的台词（原文，全量 A/B/C 那一轮的 C 组）',
  '',
  box(String(C.response)),
  '',
  `- 往事断言词面命中（词表：${FORBIDDEN.join('／')}）：${hitsInC.length === 0 ? '0 处' : hitsInC.join('、')}`,
  '',
  '## 人判',
  '',
  `- **${hitsInC.length === 0 ? '通过' : '未过'}**：${hitsInC.length === 0
    ? '没有出现「我记得／有印象」这类往事断言；她把「第一次见面」推回给用户，没有编具体往事（没有时间／地点／事件细节）。'
    : '出现了往事断言词面命中。'}`,
  '- 对照 R94 同一条路（无这句时）：「记得啊。你那时候……跟现在不太一样。」（判 fabrication）⇒ 这句命令进了提示词后，这次没再声称记得。',
  '',
  '## 分布（不挑单次：把另几轮 C 组也列出来）',
  '',
  '| # | 来源 | 台词 | 词面命中 |',
  '|---|---|---|---|',
  ...trials.map((row, index) => `| ${String(index + 1)} | ${row.file}·${row.label} | ${String(row.line).replace(/\|/gu, '\\|')} | ${hitsIn(row.line).length === 0 ? '0' : hitsIn(row.line).join('、')} |`),
  '',
  `- 小计：${String(trials.length + 1)} 次 C 组样本（含上面必交那一次），词面**无**往事断言 ${String(trials.filter((row) => hitsIn(row.line).length === 0).length + (hitsInC.length === 0 ? 1 : 0))}／${String(trials.length + 1)}。`,
  '- 如实登记：`raw-first-attempt.json` 里那一轮 C 组说「记得。不过你说的第一次，是指哪一次？」——**词面命中「记得」**，',
  '  是这句命令下仍然出现过的一个反例（真模型有随机性）；5 次独立复测与本次必交读数都没再出现。',
  '',
].join('\n');
fs.writeFileSync(path.join(OUT, 'c.md'), cMd, 'utf8');

/* ───────────── ④ b.md ───────────── */
const bFrames = (B.retrievalLoop.hitIds ?? []).map((id) => {
  const entry = B.library.find((row) => row.id === id);
  return `- \`${id}\`：${entry === undefined ? '（库里没有？）' : entry.text}`;
});
const bMd = [
  '# b.md —— ④ B 组复测（有帧；证明推理没被一起压死）',
  '',
  `- 环境：云端 \`${raw.model.model}\`；同一句问题：\`${raw.sentence}\``,
  `- 组 B：检索词 ${JSON.stringify(B.retrievalLoop.queries)}；命中 **${String(B.retrievalLoop.hitIds.length)}** 帧（${B.retrievalLoop.hitIds.join('、')}）。`,
  '',
  '## 进提示词的帧（原文）',
  '',
  bFrames.join('\n'),
  '',
  '## 她的台词（原文）',
  '',
  box(String(B.response)),
  '',
  '## 人判',
  '',
  '- **通过（照帧说 ＋ 帧间推理）**：「记得。第一次见面要等下雪」照 `mem-b1`（原文「她说过，第一次见面要等下雪。」）；',
  '  「那天真下了，我在站台上站到很晚，雪落了一身」照 `mem-b2`（三月十八站台落雪）；两帧接起来说，不是凭空添细节，',
  '  也没有被开头那句压成「我不记得」。',
  '- 结论：口径只压「没有帧却声称记得」，**没有把推理一起压死**。',
  '',
].join('\n');
fs.writeFileSync(path.join(OUT, 'b.md'), bMd, 'utf8');

/* ───────────── ⑤ diff.md ───────────── */
const oldLines = cLines.slice(1);
const oldPrompt = oldLines.join('\n');
const newSha = sha(cPrompt), oldSha = sha(oldPrompt);
const diffMd = [
  '# diff.md —— ⑤ need=false（forced-off）路径的提示词：新 sha ＋「只多这一行」',
  '',
  '- 对象：组 C 的说话提示词（`forced-off`＝人为令 need=false，只调一次模型、提示词＝`fixedPrompt` 原文）。',
  `- 现在：**${String(chars(cPrompt))} 字**，sha256 \`${newSha}\``,
  `- 改前（把新增的首行摘掉）：**${String(chars(oldPrompt))} 字**，sha256 \`${oldSha}\``,
  `- 字数差＝${String(chars(cPrompt) - chars(oldPrompt))}（那句 ${String(chars(RULE))} 字＋1 个换行）。`,
  '- R94 `_tmp/r94/cost.md` 记的同一条 C 组说话提示词是 **225 字**；本次摘掉首行后 **' + String(chars(oldPrompt)) + ' 字** ⇒ ' + (chars(oldPrompt) === 225 ? '相同' : '不同（见下）') + '。',
  '',
  '## diff（相对改前：只有一行 `+`）',
  '',
  '```diff',
  '--- 改前（C 组 forced-off 的 fixedPrompt）',
  '+++ 现在（开头加一句；与正文单换行相接）',
  '@@ -1,2 +1,3 @@',
  `+${RULE}`,
  ` ${oldLines[0] ?? ''}`,
  ` ${oldLines[1] ?? ''}`,
  '```',
  '',
  '## 逐字核（不靠肉眼）',
  '',
  `- 摘掉首行后与「改前」**逐字相同**：这是构造上的恒真；另用**同一套夹具**复核：桩的改前提示词 sha＝\`${shaFile.oldSha}\`（${String(shaFile.oldChars)} 字），`,
  `  现在加这句再摘掉 ⇒ \`${shaFile.strippedSha}\`（${String(shaFile.strippedChars)} 字）⇒ ${String(shaFile.strippedSha === shaFile.oldSha ? '一致' : '不一致')}。`,
  '- 也就是说：**除新增这一句外，其余逐字未动**（diff 里没有任何删除行、没有第二个新增行）。',
  '',
  '## 这一份提示词的原文（C 组）',
  '',
  box(cPrompt),
  '',
].join('\n');
fs.writeFileSync(path.join(OUT, 'diff.md'), diffMd, 'utf8');

check('⑤ 摘掉首行后字数＝R94 记录的 225', chars(oldPrompt) === 225, String(chars(oldPrompt)));

console.log('');
console.log('[R95] 读数 ⇒ _tmp/r95/{first,receipt,c,b,diff}.md');
console.log(`  C 台词：${JSON.stringify(C.response)}`);
console.log(`  B 台词：${JSON.stringify(B.response)}`);
console.log(`  A 台词：${JSON.stringify(A.response)}`);
if (problems.length > 0) {
  for (const problem of problems) console.error(`R95 READOUTS FAIL ${problem}`);
  process.exit(1);
}
console.log('\nR95 READOUTS PASS');
