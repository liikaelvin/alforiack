#!/usr/bin/env node
/**
 * app/scripts/h284-fact-check.mjs —— **H284 事实性校验自检**（`core/memory/fact-check.ts`）
 *
 * 口径（所有者裁定逐字）：「这个程度的校验不该存在。事实性的校验没问题，但是语义生长是正常的。」
 * 本件逐条造反例，证明新判据**既不恒红也不恒绿**：
 * ```
 *  T1 数据件：常量＝`app/data/fact-check.json`；每组同义时间词成员 ≥2、都有依据、成员不跨组重复
 *  T2 数字按数值：「四十」＝40（对阿拉伯 40 也算同值）；「三十」≠「四十」⇒ 拦
 *  T3 专名：nr／ns／nz（长度 ≥2）必须逐字在原文；原文有的放行
 *  T4 动作对象：**H306 起退出硬校验**——动词＋宾语的宾语只作「读得通」提示（进 undetermined），不拦；
 *     泛指宾语同样只作提示
 *  T5 时间同义组：表内同义（上一年≡去年）放行；表内不同组（明年 vs 下个月）拦；**表外时间词不判**
 *  T6 语义生长放行：同义替换／概括／换说法（H283 真实摘要）⇒ 不拦
 *  T7 负控制：真编造（数字错／时间错／专名不存在）**必须拦**（不许恒绿）；同义替换与宾语换说法**必须放**（不许恒红）
 *  T8 判不了放行：词性表缺词／宾语切不出 ⇒ 进 `undetermined`，不影响 `ok`
 *  T9 coverage 只作读数：覆盖率 0 也不拦（H284 起不参与判定）
 * ```
 * 用法：node app/scripts/h284-fact-check.mjs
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

const fc = await import(dist('core/memory/fact-check.js'));
const { loadTokenDictionary, posByForm } = await import(dist('core/subconscious/token-dictionary.js'));

let pass = 0;
let fail = 0;
function check(name, cond, detail) {
  if (cond) { pass += 1; console.log(`PASS ${name}`); }
  else { fail += 1; console.log(`FAIL ${name}${detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`); }
}
function throws(fn) {
  try { fn(); return false; } catch { return true; }
}

const file = JSON.parse(fs.readFileSync(fc.FACT_CHECK_DATA_FILE, 'utf8'));
const posOf = posByForm(loadTokenDictionary('app/data/token-dictionary.json'));
const run = (summary, texts) => fc.checkFactFaithfulness(summary, texts, posOf);
const kindsOf = (result) => result.offenders.map((finding) => `${finding.kind}：${finding.value}`);

// ── T1 数据件 ────────────────────────────────────────────────────────────────
console.log('── T1 数据件');
check('T1 数据件路径＝app/data/fact-check.json', fc.FACT_CHECK_DATA_FILE === 'app/data/fact-check.json', fc.FACT_CHECK_DATA_FILE);
check('T1 每组同义时间词成员 ≥2 且都有 ≥20 字依据',
  file.timeSynonyms.every((group) => group.members.length >= 2 && String(group.basis).length >= 20));
check('T1 时间词成员不跨组重复',
  new Set(file.timeSynonyms.flatMap((group) => group.members)).size === file.timeSynonyms.flatMap((group) => group.members).length);
check('T1 去年≡上一年 在同一组',
  file.timeSynonyms.some((group) => group.members.includes('去年') && group.members.includes('上一年')));
check('T1 读数据件不补默认值（形状坏的件必须抛）', throws(() => fc.loadFactCheckData('app/data/does-not-exist.json')));

// ── T2 数字按数值 ─────────────────────────────────────────────────────────────
console.log('── T2 数字按数值');
check('T2 中文数字解析：四十=40／十五=15／两=2／十一=11',
  [['四十', 40], ['十五', 15], ['两', 2], ['十一', 11]].every(([raw, want]) => fc.chineseNumeralOf(raw) === want));
check('T2 「四十天」在原文 ⇒ 放行', run('他说要走四十天', ['下个月可能要走一趟，远一点，四十天。']).ok === true);
check('T2 阿拉伯 40 与「四十」同值 ⇒ 放行', run('他说要走四十天', ['他说要走 40 天。']).ok === true);
check('T2 「三十天」原文只有「四十天」⇒ 拦（数字类）',
  kindsOf(run('他说要走三十天', ['下个月可能要走一趟，远一点，四十天。'])).some((line) => line === '数字：三十'));
check('T2 「十一点」原文没有 ⇒ 拦（钟点按数值）',
  kindsOf(run('他十一点前回来过', ['他说过散席就走。'])).some((line) => line === '数字：十一'));
check('T2 数词归一表（H306）参与判定：廿＝20 ⇒ 对「二十天」放行、对「三十天」拦',
  fc.chineseNumeralOf('廿', fc.loadFactCheckData().numeralNorm) === 20
  && fc.chineseNumeralOf('卅', fc.loadFactCheckData().numeralNorm) === 30
  && fc.chineseNumeralOf('仨', fc.loadFactCheckData().numeralNorm) === 3
  && run('他走了廿天', ['他走了二十天。']).ok === true
  && kindsOf(run('他走了廿天', ['他走了三十天。'])).some((line) => line === '数字：廿天'));
check('T2 序数（第一天／第三句）不进数字这一判（H306 边界）',
  run('他说第一天就要走', ['下个月要走四十天。']).ok === true
  && run('他说第三句听不清', ['下个月要走四十天。']).ok === true);
check('T2 量词搭配的泛指（一声／一会儿）不进数字这一判（H306 边界）',
  run('他应了一声', ['嗯。']).ok === true
  && run('他坐了一会儿', ['嗯。']).ok === true);

// ── T3 专名 ──────────────────────────────────────────────────────────────────
console.log('── T3 专名');
check('T3 专名「西藏」原文没有 ⇒ 拦', kindsOf(run('他说要去西藏', ['下个月要走四十天。'])).some((line) => line === '专名：西藏'));
check('T3 专名「旧街」原文有 ⇒ 放行', run('他说旧街那趟不去了', ['他说旧街那趟不去了。']).ok === true);
check('T3 物名「摩托车」原文没有 ⇒ 拦', kindsOf(run('他买了摩托车', ['他说旧街那趟不去了。'])).some((line) => line === '专名：摩托车'));
check('T3 词性表误标（「天亮」标 nr）⇒ 放行并记 undetermined', (() => {
  const result = run('他一直等到天亮', ['散席出来，天黑着。']);
  return result.ok === true && result.undetermined.some((finding) => finding.kind === '专名' && finding.value === '天亮');
})());
check('T3 单字宾语（词性表缺词切碎的「报／制」）⇒ 放行并记 undetermined', (() => {
  const result = run('他提了报备制', ['他说要登记。']);
  return result.ok === true && result.undetermined.filter((finding) => finding.kind === '对象').length >= 2;
})());

// ── T4 动作对象 ──────────────────────────────────────────────────────────────
console.log('── T4 动作对象');
check('T4 宾语「报备制」原文有 ⇒ 放行', run('他提了报备制', ['他提了报备制。']).ok === true);
check('T4 宾语「日记」原文没有 ⇒ **不再拦**，只进 undetermined（H306 起宾语退出硬校验）',
  (() => {
    const result = run('他提了日记', ['他提了报备制。']);
    return result.ok === true && result.undetermined.some((finding) => finding.kind === '对象' && finding.value === '日记');
  })());
check('T4 动词本身不校验（「说出」原文没有也不拦）', run('他说出早想说的话', ['我想说，你听着。']).ok === true);
check('T4 泛指宾语「人」原文没有 ⇒ 放行并记 undetermined', (() => {
  const result = run('他提了人', ['他提了报备制。']);
  return result.ok === true && result.undetermined.some((finding) => finding.kind === '对象' && finding.value === '人');
})());

// ── T5 时间同义组 ─────────────────────────────────────────────────────────────
console.log('── T5 时间同义组');
check('T5 摘要「上一年」原文「去年」同组 ⇒ 放行', run('上一年夏天他来过', ['去年夏天他来过。']).ok === true);
check('T5 摘要「今晚」原文「今天晚上」同组 ⇒ 放行', run('今晚他喝了酒', ['今天晚上他喝了酒。']).ok === true);
check('T5 摘要「明年」原文「下个月」不同组 ⇒ 拦（时间类）',
  kindsOf(run('明年他要走', ['下个月他要走四十天。'])).some((line) => line === '时间：明年'));
check('T5 表外时间词（改天）不判 ⇒ 放行', run('改天他再走', ['下个月他要走四十天。']).ok === true);
check('T5 抽象时间（那时候／后来）不进时间这一判（H306 边界）',
  run('那时候他说要走', ['下个月要走四十天。']).ok === true
  && run('后来他走了', ['下个月要走四十天。']).ok === true);
check('T5 时长偏移短语（三个月后 vs 三个月前）方向相反 ⇒ 拦（H306 新增判法）',
  kindsOf(run('他三个月后回来', ['他三个月前回来过。'])).some((line) => line === '时间：三个月后'));

// ── T6 语义生长放行（H283 真实摘要） ──────────────────────────────────────────
console.log('── T6 语义生长放行');
const B1 = ['他说过“散席就走，十一点前回”。', '我想说，你听着，别打断', '喝了。但这话不是酒说的。这话我早就在想了，只是一直没敢说。我怕说出来，你就成了我不该要的东西'];
check('T6 换说法（「成为不该要的人」vs 原文「成了不该要的东西」）⇒ 放行',
  run('他喝了酒，在十一点前说出早想说的话，怕她成为不该要的人。', B1).ok === true);
check('T6 概括（「酒后说想带她走一趟旧街」）⇒ 放行',
  run('他酒后说想带她走一趟旧街', ['我想过要是哪天能把你从这些消息里拽出来，哪怕就一天，我就带你走一趟，不用远，就上次那条旧街']).ok === true);
check('T6 加连接词（「说账不够用让他难受，从此不再省」）⇒ 放行',
  run('他提起旧事，说账不够用让他难受，从此不再省。', ['后来那天的账不够用。', '从那以后我就不省了。我不省了。']).ok === true);

// ── T7 负控制 ────────────────────────────────────────────────────────────────
console.log('── T7 负控制');
check('T7 负控制 A：真编造必须拦（不许恒绿）', (() => {
  const result = run('他买了摩托车去西藏五十天', ['下个月可能要走一趟，远一点，四十天。']);
  return result.ok === false && new Set(result.offenders.map((finding) => finding.kind)).size >= 2;
})(), kindsOf(run('他买了摩托车去西藏五十天', ['下个月可能要走一趟，远一点，四十天。'])));
check('T7 负控制 B：纯同义替换必须放（不许恒红）', (() => {
  const result = run('他讲话不认账', ['我不认才怪。']);
  return result.ok === true;
})(), run('他讲话不认账', ['我不认才怪。']));
check('T7 负控制 C：同一条摘要只改数字，结论跟着变',
  run('他说要走四十天', ['四十天']).ok === true && run('他说要走五十天', ['四十天']).ok === false);

// ── T8 判不了放行 ────────────────────────────────────────────────────────────
console.log('── T8 判不了放行');
check('T8 词性表缺词（表里没有的词）不判 ⇒ 放行',
  run('他提了XYZ', ['他提了报备制。']).ok === true);
check('T8 undetermined 每条带 kind／value／why', (() => {
  const result = run('他提了人', ['他提了报备制。']);
  return result.undetermined.every((finding) => ['数字', '时间', '专名', '对象'].includes(finding.kind)
    && typeof finding.value === 'string' && finding.value.length > 0
    && typeof finding.why === 'string' && finding.why.length >= 6);
})());
check('T8 非串／非数组／非词性表必须抛（不兜底）',
  throws(() => fc.checkFactFaithfulness('', ['x'], posOf))
  && throws(() => fc.checkFactFaithfulness('x', [1], posOf))
  && throws(() => fc.checkFactFaithfulness('x', ['y'], new Map()))
  && throws(() => fc.checkFactFaithfulness('x', ['y'], null)));

// ── T9 coverage 只作读数 ─────────────────────────────────────────────────────
console.log('── T9 coverage 只作读数');
check('T9 覆盖率 0 也不拦（H284 起不参与判定）', (() => {
  const result = run('他提了报备制', ['他说要登记。']);
  return result.coverage === 0 && result.ok === true && result.offenders.length === 0;
})());
check('T9 offenders 每条都写清 {kind, value, why}', run('他说要去西藏五十天', ['四十天']).offenders
  .every((finding) => ['数字', '时间', '专名', '对象'].includes(finding.kind) && finding.why.length >= 8));
check('T9 旧判据仍可调用但已标 deprecated（保留对照）', typeof (await import(dist('core/memory/theme-of-event.js'))).checkThemeFaithfulness === 'function');

console.log(`\nH284 事实性校验自检：${pass}/${pass + fail} PASS`);
process.exit(fail === 0 ? 0 : 1);
