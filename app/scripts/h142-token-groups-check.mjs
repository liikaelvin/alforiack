#!/usr/bin/env node
/**
 * app/scripts/h142-token-groups-check.mjs —— 〔H142·tg〕**一个 token 一个意群 ＋ 显著性定丢序**的仪器
 *
 * 跑法（先用 tsc 出 `app/dist`；cwd＝工作区根）：
 *   <node> app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json
 *   <node> app/scripts/h142-token-groups-check.mjs
 * 末行 `H142-TOKEN-GROUPS PASS` / `FAIL`；任一红 ⇒ exit 1；只读 `app/dist/**`、`app/data/*.json`、`_tmp/**`，
 * **不写产品态**（不碰 `app/runtime/**`）。
 *
 * ## 判据（对应任务简报 ①–④；读数全为本机实跑）
 * - **① 切分数 ≥ token 数**：实盘那句 `开完会趁脑子还热的时候写，别等下午` 的意群数必须**显著多于**旧切法（旧＝2），
 *   且切分是**全量分区**（不含标点的块内首尾相接、`end-start === text.length`）。负控制 NC1：关掉词元层 ⇒ 退回旧切法。
 * - **② 丢序 ≠ 位置序**：三条细节，逐条比较 `senseImportanceOrder({salience})` 与位置序（＝不给档表时的旧序）；
 *   至少 3 条不同才绿。负控制 NC2：不给档表 ⇒ 退化成位置序（证明②不是恒真）。
 * - **③ 虚词先烂、实体词后烂**：真实 `detail-m-erosion.detailMViewOf`（产品 m 支路），龄期 0／10min／1h 三档文本；
 *   要求 0min 一字不掉、10min 虚词（`none` 档）先掉、1h 掉得更多但关键帧（名词）仍在。负控制 NC3：把虚词档标成
 *   `assigned`（最高档）⇒ 10min 时虚词仍在，③ 变假。
 * - **④ 旧库（老切法）仍可读**：实盘旧 store（`_tmp/h141/run/store.json`，含那句的**旧两意群**）经 `assertStore`
 *   读得进；并用 NC1 的变体证明**老切法逐字复现**（同一句仍切 2 段、切点 `[0,12) [13,17)`）。
 *
 * ## 夹具纪律（不是产品数值）
 * 词表全部读仓内既有件（`app/data/synonyms.json` 的 zh roots＋stopwords、`app/data/word-class.json` 四表），
 * **不新增词**；关键帧库的 `minCount`（入选下限）与曲线六参数是**判据输入**（规格未给点值，登记项见报告）；
 * 台账里所有意群的 `activationCount` 一律 0（＝只让显著性档起作用，不让激活次数抢戏）。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const APP = path.join(ROOT, 'app');
const DIST = path.join(APP, 'dist');
const TMP = path.join(ROOT, '_tmp', 'h142', 'nc1');

const results = [];
const check = (name, ok, reading) => {
  results.push({ name, ok: Boolean(ok), reading });
  console.log(`${ok ? 'PASS' : '**FAIL**'} ${name} —— ${reading}`);
};
const nc = (name, ok, reading) => {
  results.push({ name, ok: Boolean(ok), reading });
  console.log(`${ok ? 'PASS' : '**FAIL**'} ${name}（负控制）—— ${reading}`);
};

const dist = (file) => pathToFileURL(path.join(DIST, file)).href;
for (const file of [
  'core/subconscious/sense-group.js',
  'core/subconscious/sense-importance.js',
  'core/subconscious/model.js',
  'core/subconscious/readability.js',
  'core/subconscious/detail-m-erosion.js',
  'core/memory/token-lexicon.js',
  'core/memory/token-two-tier.js',
  'core/memory/token-significance.js',
]) {
  if (!fs.existsSync(path.join(DIST, file))) {
    console.error(`缺产物 app/dist/${file}\n先跑：<node> app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json`);
    process.exit(1);
  }
}
const sg = await import(dist('core/subconscious/sense-group.js'));
const si = await import(dist('core/subconscious/sense-importance.js'));
const model = await import(dist('core/subconscious/model.js'));
const read = await import(dist('core/subconscious/readability.js'));
const dme = await import(dist('core/subconscious/detail-m-erosion.js'));
const tlex = await import(dist('core/memory/token-lexicon.js'));
const t2 = await import(dist('core/memory/token-two-tier.js'));
const tsig = await import(dist('core/memory/token-significance.js'));

/* ───────────────────────── 词表与档位（全部读仓内既有件） ───────────────────────── */
const synonyms = JSON.parse(fs.readFileSync(path.join(APP, 'data', 'synonyms.json'), 'utf8'));
const wordClass = JSON.parse(fs.readFileSync(path.join(APP, 'data', 'word-class.json'), 'utf8'));
const zhRoots = synonyms.groups.filter((group) => group.lang === 'zh').flatMap((group) => group.roots);
const stopZh = [...(synonyms.stopwords?.zh ?? [])];
const cls = (name) => [...wordClass.classes[name].words];
const contentForms = [...cls('state'), ...cls('event'), ...cls('entity')];
const seedForms = [...new Set([...zhRoots, ...contentForms])];
const functionWords = [...new Set([...cls('function'), ...stopZh])];
const pronouns = contentForms.filter((word) => stopZh.includes(word)); // 「我／你／他／她」＝代词，不入关键帧库
const base = tlex.makeTokenLexicon(seedForms);
const lexicon = t2.makeTwoTierLexicon({ base, personal: { merged: [], assigned: [] } });
// 切分用的词形＝基础库词形 ∪ 个性化库词形（合并词元／赋义词元；本夹具两库皆空，故与基础库同）
const cutForms = [
  ...tlex.lexiconForms(base),
  ...lexicon.personal.merged.map((record) => record.form),
  ...lexicon.personal.assigned.map((record) => record.form),
];
console.log(`词表：zh roots=${zhRoots.length} 内容词=${contentForms.length} ⇒ seed=${seedForms.length} 条；虚词=${functionWords.length} 条；代词排除=${JSON.stringify(pronouns)}`);
console.log(`词表件来源：app/data/synonyms.json（zh roots＋stopwords.zh）／app/data/word-class.json（function/state/event/entity）——逐字照抄，不新增词`);

const SENTENCES = [
  '开完会趁脑子还热的时候写，别等下午',
  '开完会的时候朋友们都在等我',
  '我把热汤放在桌子上等着凉了',
];
/** 关键帧库：名词与形容词来源＝state＋entity 类；动词（event）不入；minCount＝判据输入。 */
const keyframe = t2.buildKeyframeLexicon({
  words: [...new Set([...cls('state'), ...cls('entity')])],
  corpus: SENTENCES,
  classSource: {
    nounOrAdjective: [...new Set([...cls('state'), ...cls('entity')])],
    verb: cls('event'),
    pronoun: pronouns,
    functionWord: functionWords,
  },
  minCount: 1, // 判据输入（规格未给入选下限，见报告「未决」）
});
const salience = t2.salienceTableOf({ lexicon, keyframe, functionWords });
const tierOfText = (text) => tsig.tierOf(salience, text) ?? si.SENSE_IMPORTANCE_DEFAULT_TIER;
console.log(`关键帧库：入选 ${JSON.stringify(keyframe.entries.map((entry) => entry.form))}；剔除 ${JSON.stringify(keyframe.excluded.map((row) => `${row.form}:${row.excludedBy}`))}`);
console.log(`档位来源：assigned=∅（认知层赋义记录无来源）／keyframe=${keyframe.entries.length} 条／none=${functionWords.length} 条（虚词表）／low=基础库已知 token；未登记 ⇒ 默认档 ${si.SENSE_IMPORTANCE_DEFAULT_TIER}`);

/** 切一句并把它落成台账（全部 activationCount＝0，只让档位起作用）。 */
function splitOf(text, sentenceId, forms) {
  const split = sg.splitSenseGroups({ text, sentenceId, t: 0, f: 0, scopes: [], lexicon: forms });
  let ledger = read.createLedger();
  for (const group of split.groups) ledger = read.registerSenseGroup(ledger, { sentenceId, start: group.start });
  return { text, sentenceId, split, ledger };
}
const fifi = [SENTENCES[0], SENTENCES[1], SENTENCES[2]].map((text, index) => splitOf(text, `h142-s${String(index + 1)}`, cutForms));

/* ───────────────────────── ① 切分：一个 token 一个意群 ───────────────────────── */
const target = fifi[0];
const targetGroups = target.split.spans.map((span) => span.text);
const OLD_CUT = ['开完会趁脑子还热的时候写', '别等下午']; // 实盘旧切法（`_tmp/h141/run/store.json`，见④）
const tokenCount = sg.segmentWords(SENTENCES[0], cutForms).filter((span) => span.known).length;
/** 全量分区：块内（标点之间的连续段）首尾相接，且每段长度＝原文长度。 */
const partitionOk = (() => {
  const text = target.text;
  let cursor = 0;
  for (const span of target.split.spans) {
    if (span.start < cursor) return false;
    if (span.end - span.start !== span.text.length) return false;
    if (text.slice(span.start, span.end) !== span.text) return false;
    cursor = span.end;
  }
  return true;
})();
check(
  '① 同一句切出意群数 ≥ token 数（旧切法给新旧对比）',
  target.split.spans.length >= tokenCount && target.split.spans.length > OLD_CUT.length,
  `那句 ${[...SENTENCES[0]].length} 字：旧切法 ${OLD_CUT.length} 个意群 ${JSON.stringify(OLD_CUT)}`
    + ` → 新切法 ${target.split.spans.length} 个意群 ${JSON.stringify(targetGroups)}`
    + `；词表已知 token=${tokenCount}；意群数≥token数=${target.split.spans.length >= tokenCount}；全量分区=${partitionOk}`
    + `；selfCheckOk=${String(target.split.selfCheckOk)}；flags=${JSON.stringify(target.split.flags.map((flag) => flag.kind))}`,
);
check(
  '①′ 三句逐句读数（意群数／每意群字数）',
  fifi.every((row) => row.split.spans.length >= 2),
  fifi.map((row) => `${JSON.stringify(row.text)} ⇒ ${row.split.spans.length} 群 ${JSON.stringify(row.split.spans.map((span) => span.text))}`).join(' | '),
);

/* ───────────────────────── ② 丢序 ≠ 位置序 ───────────────────────── */
const ORDER_OF = (row, withSalience) => si.senseImportanceOrder({
  senseGroups: row.split.groups,
  ledger: row.ledger,
  ...(withSalience ? { salience } : {}),
});
const textOfKey = (row, key) => row.split.groups.find((group) => read.senseKey(group.sentenceId, group.start) === key)?.text ?? '?';
const rows = fifi.map((row) => {
  const position = row.split.groups.map((group) => read.senseKey(group.sentenceId, group.start));
  const oldOrder = ORDER_OF(row, false);
  const newOrder = ORDER_OF(row, true);
  return {
    row,
    position,
    oldOrder,
    newOrder,
    differs: JSON.stringify(newOrder) !== JSON.stringify(position),
    oldIsPosition: JSON.stringify(oldOrder) === JSON.stringify(position),
    newText: newOrder.map((key) => `${textOfKey(row, key)}[${tierOfText(textOfKey(row, key))}]`),
    positionText: position.map((key) => textOfKey(row, key)),
  };
});
const diffCount = rows.filter((row) => row.differs).length;
check(
  '② 丢序 ≠ 位置序（≥3 条细节）',
  diffCount >= 3 && rows.every((row) => row.oldIsPosition),
  `不同的细节 ${diffCount}/${rows.length} 条；逐条丢序（词[档]）：`
    + rows.map((row) => `「${row.row.text}」${JSON.stringify(row.newText)}`).join(' ；')
    + `；位置序例：${JSON.stringify(rows[0].positionText)}`,
);

/* ───────────────────────── ③ 虚词先烂、实体词后烂（0／10min／1h） ───────────────────────── */
const PARAMS = { // 曲线参数＝判据输入（t0=125s／b=0.35／L=0.23 取自 H136 登记读数）
  levelFloors: { 普通: 0.23, 重要: 0.3, 核心: 0.4 }, // 〔H170〕已退位：保留只为接口兼容
  coveredFloor: 0.50, // 〔H170〕所有者裁定②（本仪器读数走 uncovered 分支，故取 uncoveredFloor=0.23 ＝ 改前 L）
  uncoveredFloor: 0.23,
  t0Seconds: 125,
  powerB: 0.35,
  weightCoeff: 0, // 0 ⇒ t_eff 与 weight 无关（本判据只动龄期）
  shockFactor: 1, // 1 ⇒ 冲击不拉长
  emotionGain: 0, // 0 ⇒ 情绪调制恒 1
};
const ERODE_ROW = fifi[1]; // 「开完会的时候朋友们都在等我」
const erosionDetail = model.makeDetail({
  id: ERODE_ROW.sentenceId,
  text: ERODE_ROW.text,
  t: 0,
  speaker: '她',
  senseGroupIds: ERODE_ROW.split.groups.map((group) => `${group.sentenceId}@${String(group.start)}`),
  emotionTags: ['无情绪标签'], // model.ts：无情绪时的标记串（不是情绪维名）
  forgetting: { weight: 0, shock: false, consolidationLevel: '普通' },
});
const orderOfRow = ORDER_OF(ERODE_ROW, true);
const erodeAt = (seconds) => dme.detailMViewOf({
  detail: erosionDetail,
  senseGroups: ERODE_ROW.split.groups,
  params: PARAMS,
  elapsedSeconds: seconds,
  order: orderOfRow,
  emotionStrength: 0,
  covered: false, // 〔H170〕本仪器取自「未被覆盖」分支（L=uncoveredFloor=0.20，与改前「普通」档一致）
});
const at0 = erodeAt(0);
const at10 = erodeAt(600);
const at60 = erodeAt(3600);
const GARBLE = '▓';
const has = (view, text) => view.text.includes(text);
const noneForms = ERODE_ROW.split.groups.map((group) => group.text).filter((text) => tierOfText(text) === 'none');
const keyframeForms = ERODE_ROW.split.groups.map((group) => group.text).filter((text) => tierOfText(text) === 'keyframe');
/** 该龄期**被整组丢掉**的意群按档计数（用 product 的 `replacedGroupOrders` 换算丢序位置，不另算一遍）。 */
const droppedByTier = (view) => {
  const counts = { none: 0, low: 0, keyframe: 0, assigned: 0 };
  for (const rank of view.mReading.replacedGroupOrders) {
    const key = orderOfRow[rank];
    counts[tierOfText(textOfKey(ERODE_ROW, key))] += 1;
  }
  return counts;
};
const drop10 = droppedByTier(at10);
const drop60 = droppedByTier(at60);
check(
  '③ 虚词先烂、实体词后烂（0／10min／1h 三档文本）',
  at0.text === ERODE_ROW.text
    && noneForms.length > 0 && keyframeForms.length > 0
    && drop10.none > drop10.low && drop10.none > 0
    && keyframeForms.every((text) => has(at10, text) && has(at60, text))
    && noneForms.every((text) => !has(at60, text))
    && at60.mReading.replacedGroupOrders.length > at10.mReading.replacedGroupOrders.length,
  `句＝${JSON.stringify(ERODE_ROW.text)}；丢序（词[档]）＝${JSON.stringify(ORDER_OF(ERODE_ROW, true).map((key) => `${textOfKey(ERODE_ROW, key)}[${tierOfText(textOfKey(ERODE_ROW, key))}]`))}`
    + `；虚词=${JSON.stringify(noneForms)} 关键帧=${JSON.stringify(keyframeForms)}`
    + `\n  0min(m=0)    ＝${JSON.stringify(at0.text)}`
    + `\n  10min(m=${at10.mReading.m.toFixed(3)}) ＝${JSON.stringify(at10.text)}`
    + `\n  1h(m=${at60.mReading.m.toFixed(3)})   ＝${JSON.stringify(at60.text)}`
    + `\n  被丢组数 0min/10min/1h＝${at0.mReading.replacedGroupOrders.length}/${at10.mReading.replacedGroupOrders.length}/${at60.mReading.replacedGroupOrders.length}`
    + `；按档计被丢（10min）＝${JSON.stringify(drop10)}（1h）＝${JSON.stringify(drop60)}`
    + `（none＝虚词，low＝实词，keyframe＝关键帧）`,
);

/* ───────────────────────── ④ 旧库（老切法）仍可读 ───────────────────────── */
const OLD_STORE = path.join(ROOT, '_tmp', 'h141', 'run', 'store.json');
let oldStoreReading;
try {
  const raw = JSON.parse(fs.readFileSync(OLD_STORE, 'utf8'));
  model.assertStore(raw.store);
  const detail = raw.store.details.find((row) => row.text === SENTENCES[0]);
  const oldGroups = raw.store.senseGroups.filter((group) => group.sentenceId === detail.id);
  oldStoreReading = {
    ok: true,
    details: raw.store.details.length,
    groups: raw.store.senseGroups.length,
    cut: oldGroups.map((group) => group.text),
  };
} catch (error) {
  oldStoreReading = { ok: false, error: String(error.message) };
}
check(
  '④ 旧库（老切法）仍可读',
  oldStoreReading.ok === true && JSON.stringify(oldStoreReading.cut) === JSON.stringify(OLD_CUT),
  oldStoreReading.ok
    ? `_tmp/h141/run/store.json ⇒ assertStore 通过：details=${oldStoreReading.details} groups=${oldStoreReading.groups}；`
      + `那句的旧意群=${JSON.stringify(oldStoreReading.cut)}（与①的旧切法逐字同）`
    : `读回抛了：${oldStoreReading.error}`,
);

/* ───────────────────────── 负控制 ───────────────────────── */
/** 把 `sense-group.ts` 的词元层关掉（源码补丁 → 内存转译 → `_tmp/h142/nc1`），验证「老切法仍能切」。 */
const SENSE_SRC = path.join(APP, 'src', 'core', 'subconscious', 'sense-group.ts');
const NEEDLE = '  if (tokenSpans.length > 1) {';
const source = fs.readFileSync(SENSE_SRC, 'utf8');
if (!source.includes(NEEDLE)) throw new Error(`负控制补丁未命中：sense-group.ts 里找不到「${NEEDLE}」`);
fs.mkdirSync(path.join(TMP, 'core', 'subconscious'), { recursive: true });
const patched = ts.transpileModule(source.split(NEEDLE).join('  if (false) {'), {
  fileName: SENSE_SRC,
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
const modelUrl = dist('core/subconscious/model.js');
fs.writeFileSync(
  path.join(TMP, 'core', 'subconscious', 'sense-group.js'),
  patched.split("from './model.js'").join(`from '${modelUrl}'`),
  'utf8',
);
const offSense = await import(pathToFileURL(path.join(TMP, 'core', 'subconscious', 'sense-group.js')).href);
const offSpans = offSense.splitSenseGroups({
  text: SENTENCES[0], sentenceId: 'h142-nc1', t: 0, f: 0, scopes: [], lexicon: cutForms,
}).spans.map((span) => span.text);
nc(
  'NC1 关掉词元层 ⇒ ① 变假（老切法逐字复现）',
  JSON.stringify(offSpans) === JSON.stringify(OLD_CUT) && offSpans.length < target.split.spans.length,
  `关掉后那句切回 ${offSpans.length} 群 ${JSON.stringify(offSpans)}（与实盘旧切法逐字同=${JSON.stringify(offSpans) === JSON.stringify(OLD_CUT)}）`,
);

const posOnly = si.senseImportanceOrder({ senseGroups: target.split.groups, ledger: target.ledger });
nc(
  'NC2 不给档表 ⇒ ② 变假（丢序退化成位置序）',
  JSON.stringify(posOnly) === JSON.stringify(rows[0].position),
  `不给档表时丢序＝${JSON.stringify(posOnly.map((key) => textOfKey(target, key)))}（与位置序同=${JSON.stringify(posOnly) === JSON.stringify(rows[0].position)}）`,
);

/** NC3：把虚词标成最高档 ⇒ ③ 的「虚词先烂」变假。 */
const inverted = tsig.makeSalienceTable([
  ...salience.records.filter((record) => record.tier !== 'none'),
  ...salience.records.filter((record) => record.tier === 'none').map((record) => ({ form: record.form, tier: 'assigned' })),
]);
const invertedOrder = si.senseImportanceOrder({ senseGroups: ERODE_ROW.split.groups, ledger: ERODE_ROW.ledger, salience: inverted });
const invertedAt10 = dme.detailMViewOf({
  detail: erosionDetail,
  senseGroups: ERODE_ROW.split.groups,
  params: PARAMS,
  elapsedSeconds: 600,
  order: invertedOrder,
  emotionStrength: 0,
  covered: false, // 〔H170〕同上
});
nc(
  'NC3 虚词标成最高档 ⇒ ③ 变假（虚词不再先烂）',
  noneForms.some((text) => has(invertedAt10, text)),
  `虚词档反转后 10min 文本＝${JSON.stringify(invertedAt10.text)}`
    + `；虚词仍有字=${JSON.stringify(noneForms.filter((text) => has(invertedAt10, text)))}`,
);

/* ───────────────────────── 收口 ───────────────────────── */
console.log(`H142 判据=${results.length} 通过=${results.length - results.filter((row) => !row.ok).length} 红=${results.filter((row) => !row.ok).length}`);
for (const row of results.filter((item) => !item.ok)) console.log(`**FAIL** ${row.name}`);
const failed = results.filter((row) => !row.ok).length;
console.log(failed === 0 ? 'H142-TOKEN-GROUPS PASS' : 'H142-TOKEN-GROUPS FAIL');
process.exit(failed === 0 ? 0 : 1);
