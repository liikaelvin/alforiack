#!/usr/bin/env node
/**
 * app/scripts/h107-thinking-memory-check.mjs —— 〔H107·tm〕「思考结论入记忆（source=thinking，降权）」仪器
 *
 * 跑法（先 tsc 出 `app/dist`；cwd＝工作区根）：
 *   <node> app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json
 *   <node> app/scripts/h107-thinking-memory-check.mjs    # 末行 H107 THINKING MEMORY CHECK PASS，exit 0
 *
 * 检查项（对应派单三条判据，每条带**负控制**——负控制必须真报错，否则仪器自己失真）：
 *   A1 旧库兼容：把产品态 `app/runtime/subconscious/state.json` **复制**到 `_tmp/h107/`，用产品读口读回**不抛**，
 *      `details` 条数与产品态逐字相同（本件实读 4）；且这 4 条**都没有** `source` 键（可选格没强制老库）。
 *   A2 写一条：跑一次「收一句结论」⇒ 库里 **+1** 条、`source === 'thinking'`、盘上 JSON 里真有 `"source"`、
 *      正文与入参**逐字相同**；落进 `Detail.forgetting.weight` 的权重＝读数。
 *   A3 只收结论（负控制，必须真红）：含换行 ⇒ 抛；含第二句 ⇒ 抛；同周期再写一次 ⇒ 抛（id 已存在）；
 *      同正文同刻换个周期 ⇒ 抛（不重复写）。四次失败后 `details` 仍只 +1。
 *   A4 降权（负控制，必须真红）：思考 weight ≥ 用户原话 weight ⇒ 抛且报错里点名两个数；
 *      正控制：A2 那笔本身要写成功（否则「恒抛」也过）。
 *   A5 空结论／全空白结论 ⇒ 抛（不写空条目占位）。
 *   A6 边界如实：仪器只写 `_tmp/h107/**`，产品态文件 sha256 前后相同；读回的产品 4 条 `forgetting` 键仍缺席
 *      （旧库没被补值）。
 *
 * 夹具数值（arousal／shock／巩固级别／时刻）都是**仪器夹具**，不是产品值：
 * 产品侧这些由调用方注入（`thinking-memory.ts` 文件头「未决」）。
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { pathToFileURL } from 'node:url';

const ROOT = process.cwd();
const dist = (file) => pathToFileURL(path.join(ROOT, 'app', 'dist', file)).href;

for (const file of ['core/subconscious/thinking-memory.js', 'core/subconscious/model.js',
  'core/subconscious/state-file.js', 'core/memory/weight.js']) {
  if (!fs.existsSync(path.join(ROOT, 'app', 'dist', file))) {
    console.error(`缺产物 app/dist/${file}\n先跑：<node> app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json`);
    process.exit(1);
  }
}

const tm = await import(dist('core/subconscious/thinking-memory.js'));
const model = await import(dist('core/subconscious/model.js'));
const stateFile = await import(dist('core/subconscious/state-file.js'));
const weight = await import(dist('core/memory/weight.js'));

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
const sha256 = (file) => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');

/* ───────── 夹具目录（只在 _tmp/h107 下写；不碰 app/runtime） ───────── */
const TMP = path.join(ROOT, '_tmp', 'h107');
fs.mkdirSync(TMP, { recursive: true });
const PRODUCT = path.join(ROOT, 'app', 'runtime', 'subconscious', 'state.json');
const FIXTURE = path.join(TMP, 'state.json');
const productShaBefore = sha256(PRODUCT);
fs.copyFileSync(PRODUCT, FIXTURE);

/* ───────── 注入写口（main 是唯一落盘手；仪器在此充当装配点） ───────── */
stateFile.installSubconsciousIo({
  writeMemoryState: (file, text) => {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, text);
    return { kind: 'memory', path: file, chars: text.length, seq: null };
  },
  appendWireLog: () => { throw new Error('本仪器不写 wire log'); },
  appendShadowLog: () => { throw new Error('本仪器不写 shadow log'); },
});

/* ───────── A1 旧库兼容 ───────── */
const productParsed = JSON.parse(fs.readFileSync(PRODUCT, 'utf8'));
const productDetails = productParsed.store.details;
let loaded = null;
const loadError = thrown(() => { loaded = stateFile.readSubconsciousState(FIXTURE); });
check('A1 旧库读回不抛', loadError === null, `readSubconsciousState 抛了：${loadError}`);
check('A1 条数与产品态一致', loaded !== null && loaded.store.details.length === productDetails.length,
  `夹具 ${loaded === null ? '未读到' : loaded.store.details.length} vs 产品 ${productDetails.length}`);
check('A1 旧库 4 条都没有 source 键', loaded !== null
  && loaded.store.details.every((detail) => detail.source === undefined),
  `有条目带了 source：${JSON.stringify(loaded === null ? null : loaded.store.details.map((d) => d.source))}`);
console.log(`READ A1 product details=${productDetails.length} fixture details=${loaded === null ? 'n/a' : loaded.store.details.length}`);

/* ───────── A2 写一条（正控制：必须成功） ───────── */
const CONCLUSION = '雨夜里的海只是睡着了。';
const AT = 1793600000; // 夹具时刻（晚于产品态 1793520068）
const baseRequest = {
  stateFile: FIXTURE,
  cycle: 'h107-cycle-1',
  turn: 'h107-turn-1',
  at: AT,
  conclusion: CONCLUSION,
  thinkingArousal: 0,        // 夹具：这条思考没有情绪唤起
  thinkingShock: false,      // 夹具：§8.3「没有情绪冲击」
  consolidationLevel: '普通', // 夹具（三值：普通／重要／核心；值由调用方给）
  userArousal: 0.5,          // 夹具：同周期用户原话
  userShock: false,
  scopes: [],
};
const beforeCount = loaded === null ? -1 : loaded.store.details.length;
let reading = null;
const writeError = thrown(() => { reading = tm.storeThinkingConclusion(baseRequest); });
check('A2 写入口不抛（正控制）', writeError === null, `抛了：${writeError}`);
check('A2 details +1', reading !== null && reading.detailCountAfter === beforeCount + 1
  && reading.detailCountBefore === beforeCount,
  `before=${reading === null ? 'n/a' : reading.detailCountBefore} after=${reading === null ? 'n/a' : reading.detailCountAfter}`);
check('A2 source === thinking', reading !== null && reading.source === 'thinking' && reading.source === model.DETAIL_SOURCE_THINKING,
  `source=${reading === null ? 'n/a' : reading.source}`);
check('A2 正文与入参逐字相同', reading !== null && reading.text === CONCLUSION, `text=${reading === null ? 'n/a' : reading.text}`);

const afterWrite = stateFile.readSubconsciousState(FIXTURE);
const newDetail = afterWrite.store.details.find((detail) => detail.id === (reading === null ? '' : reading.detailId));
console.log(`READ A2 new detail=${JSON.stringify(newDetail)}`);
check('A2 盘上 JSON 真有 "source": "thinking"', fs.readFileSync(FIXTURE, 'utf8').includes('"source": "thinking"'),
  '夹具文件里找不到 "source": "thinking"');
check('A2 weight 落进 forgetting', newDetail !== undefined && newDetail.forgetting !== undefined
  && newDetail.forgetting.weight === reading.thinkingWeight,
  `forgetting=${JSON.stringify(newDetail === undefined ? null : newDetail.forgetting)}`);

/* ───────── A4 降权读数 ＋ 负控制 ───────── */
const expectedThinking = weight.weightOf(0, false);
const expectedUser = weight.weightOf(0.5, false);
console.log(`READ A4 thinkingWeight=${reading === null ? 'n/a' : reading.thinkingWeight} (weightOf(0,false)=${expectedThinking}) `
  + `userWeight=${reading === null ? 'n/a' : reading.userWeight} (weightOf(0.5,false)=${expectedUser}) `
  + `drop=${reading === null ? 'n/a' : reading.weightDrop}`);
check('A4 两个 weight 与 weightOf 复算一致', reading !== null
  && reading.thinkingWeight === expectedThinking && reading.userWeight === expectedUser,
  `读数 ${reading === null ? 'n/a' : JSON.stringify({ t: reading.thinkingWeight, u: reading.userWeight })}`
  + ` vs 复算 ${JSON.stringify({ t: expectedThinking, u: expectedUser })}`);
check('A4 思考 weight 严格小于用户原话', reading !== null && reading.thinkingWeight < reading.userWeight,
  `thinking=${reading === null ? 'n/a' : reading.thinkingWeight} user=${reading === null ? 'n/a' : reading.userWeight}`);
const notLowered = thrown(() => tm.storeThinkingConclusion({ ...baseRequest, cycle: 'h107-cycle-neg', at: AT + 1, thinkingArousal: 0.5 }));
console.log(`READ A4 负控制消息=${JSON.stringify(notLowered)}`);
check('A4 负控制（weight 未降）必须真红且点名两个数', notLowered !== null
  && notLowered.includes('未降权') && notLowered.includes(String(weight.weightOf(0.5, false))),
  `负控制没报错或没点名：${JSON.stringify(notLowered)}`);

/* ───────── A3 只收结论（负控制，必须真红） ───────── */
const afterA2Count = stateFile.readSubconsciousState(FIXTURE).store.details.length;
const multiLine = thrown(() => tm.storeThinkingConclusion({ ...baseRequest, cycle: 'h107-cycle-a3-1', conclusion: '海只是睡着了。\n因为我喊不醒它。' }));
const twoSentences = thrown(() => tm.storeThinkingConclusion({ ...baseRequest, cycle: 'h107-cycle-a3-2', conclusion: '海只是睡着了。我不想喊醒它。' }));
const sameCycle = thrown(() => tm.storeThinkingConclusion({ ...baseRequest }));
const sameTextOtherCycle = thrown(() => tm.storeThinkingConclusion({ ...baseRequest, cycle: 'h107-cycle-a3-3' }));
console.log(`READ A3 换行=${JSON.stringify(multiLine)}`);
console.log(`READ A3 两句=${JSON.stringify(twoSentences)}`);
console.log(`READ A3 同周期=${JSON.stringify(sameCycle)}`);
console.log(`READ A3 同正文同刻=${JSON.stringify(sameTextOtherCycle)}`);
check('A3 含换行 ⇒ 抛且点名「换行」', multiLine !== null && multiLine.includes('换行'), `未抛/未点名：${JSON.stringify(multiLine)}`);
check('A3 含第二句 ⇒ 抛且点名「只许一句」', twoSentences !== null && twoSentences.includes('只许一句'), `未抛/未点名：${JSON.stringify(twoSentences)}`);
check('A3 同周期再写 ⇒ 抛（id 已存在）', sameCycle !== null && sameCycle.includes('已收过'), `未抛/未点名：${JSON.stringify(sameCycle)}`);
check('A3 同正文同刻 ⇒ 抛（不重复写）', sameTextOtherCycle !== null && sameTextOtherCycle.includes('已入库'), `未抛/未点名：${JSON.stringify(sameTextOtherCycle)}`);
const afterA3Count = stateFile.readSubconsciousState(FIXTURE).store.details.length;
check('A3 四次失败后 details 未再增（仍只 +1）', afterA3Count === afterA2Count && afterA3Count === beforeCount + 1,
  `A2 后=${afterA2Count} A3 后=${afterA3Count} 基线=${beforeCount}`);

/* ───────── A5 空结论 ───────── */
const empty = thrown(() => tm.storeThinkingConclusion({ ...baseRequest, cycle: 'h107-cycle-a5-1', conclusion: '' }));
const blank = thrown(() => tm.storeThinkingConclusion({ ...baseRequest, cycle: 'h107-cycle-a5-2', conclusion: '   ' }));
console.log(`READ A5 空串=${JSON.stringify(empty)}`);
console.log(`READ A5 全空白=${JSON.stringify(blank)}`);
check('A5 空串 ⇒ 抛并点名', empty !== null && empty.includes('conclusion'), `未抛/未点名：${JSON.stringify(empty)}`);
check('A5 全空白 ⇒ 抛并点名「全空白」', blank !== null && blank.includes('全空白'), `未抛/未点名：${JSON.stringify(blank)}`);
check('A5 未写空条目（条数不变）', stateFile.readSubconsciousState(FIXTURE).store.details.length === afterA2Count,
  `条数变了：${stateFile.readSubconsciousState(FIXTURE).store.details.length}`);

/* ───────── A6 边界如实：产品态未被写过 ───────── */
check('A6 产品态文件 sha256 前后相同', sha256(PRODUCT) === productShaBefore, '产品态被改动了');
const productAfter = JSON.parse(fs.readFileSync(PRODUCT, 'utf8'));
check('A6 产品态 4 条仍没有 forgetting 键（旧库没被补值）',
  productAfter.store.details.every((detail) => detail.forgetting === undefined && detail.source === undefined),
  '产品态被补了键');
check('A6 夹具条数 = 产品 + 1', stateFile.readSubconsciousState(FIXTURE).store.details.length === productDetails.length + 1,
  `夹具 ${stateFile.readSubconsciousState(FIXTURE).store.details.length} vs 产品 ${productDetails.length}`);

if (problems.length > 0) {
  console.log(`\n**FAIL** ${problems.length} 项`);
  for (const problem of problems) console.log(` - ${problem}`);
  process.exit(1);
}
console.log(`\nH107 THINKING MEMORY CHECK PASS checks=${checks}`);
