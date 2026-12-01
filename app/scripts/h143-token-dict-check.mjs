#!/usr/bin/env node
/**
 * app/scripts/h143-token-dict-check.mjs —— 〔H143·dict〕**语料自长词表＋最长匹配分词**的仪器
 *
 * 跑法（cwd＝工作区根；先 `tsc -p app/tsconfig.build.json` 出 `app/dist`）：
 *   <node> app/scripts/h143-token-dict-check.mjs
 * 末行 `H143-TOKEN-DICT PASS` / `FAIL`；任一红 ⇒ exit 1。只读 `app/dist/**`、`app/data/*.json`、`_tmp/**`，
 * **不写产品态**（不碰 `app/runtime/**`）、不改任何既有件。
 *
 * ## 判据（对应任务简报 ①–④＋负控制；每条读数都打出来）
 * - **① 不再逐字**：`开完会趁脑子还热的时候写，别等下午` 的意群数 **≤12**（旧＝15 逐字），
 *   且 `脑子`／`时候`／`下午` 三个 span `known===true` 且文字逐字相等，多字 known 段 **≥3**。
 *   （不写成「零单字」：词表未覆盖处仍落单字，见报告「未决」。）
 * - **② 丢字不再「只剩子」**：对 `m` 做 0→1 的 **61 点**扫描，任一 `m` 下**保留组**的文字**不得**等于
 *   `子`／`脑`／`时`／`候` 这类**词内碎片**；照给龄期 600s（10min）的文本。
 *   因为同一句的 600s 文本字形在旧表／新表下可能逐字相同（PLAN §0 F11），故判据落在**分组边界**上。
 *   负控制 NC2：同一扫描用**旧词表**（只有 209 条既有词）⇒ 必须扫出上述碎片（证明判据不是恒真）。
 * - **③ 规模 ≥30000**〔H147 变强：原 1500〕：`app/data/token-dictionary.json` 的 `words.length` ≥30000，
 *   且 `meta.counts.standard/merged/total` 三数与实表一致，且与生成器（`h143-build-token-dict.mjs` ⇒ 转调
 *   `h147-build-token-dict.mjs`）重跑打印的 `standard=`／`total=` 一致。判据条数一条未删。
 * - **④ 旧库仍可读**：`_tmp/h141/run/store.json` 经 `model.assertStore` 读得进，那句仍是旧两意群
 *   `["开完会趁脑子还热的时候写","别等下午"]`。
 * - **NC1**：不传 dict（只用既有两表）⇒ ① 回落逐字、② 扫出碎片（两条同时假 ⇒ 两判据都真挂在词表上）。
 *
 * ## 夹具纪律（不是产品数值）
 * - 词表来源：`app/data/token-dictionary.json`（本单新件）＋ `app/data/synonyms.json` 的 zh roots
 *   ＋ `app/data/word-class.json` 四表——**逐字照抄，不新增词**；合并词／赋义词为空（本单不造个性化词元）。
 * - 丢序 `order`＝**位置序**（`sentenceId@start` 升序）：本件判的是**分组边界**，不判档位；不注档表 ⇒
 *   `senseImportanceOrder` 的既有口径就是位置序（h142 的 NC2 同口径）。
 * - 侵蚀曲线六参数**原样复用** h142 的夹具（`t0=125`／`b=0.35`／`L=0.23`，登记读数见 H136），
 *   `weightCoeff=0`／`shockFactor=1`／`emotionGain=0` ⇒ 本件只动龄期。
 */
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const APP = path.join(ROOT, 'app');
const DIST = path.join(APP, 'dist');

const results = [];
const check = (name, ok, reading) => {
  results.push({ name, ok: Boolean(ok), reading });
  console.log(`${ok ? 'PASS' : '**FAIL**'} ${name} —— ${reading}`);
};

const dist = (file) => pathToFileURL(path.join(DIST, file)).href;
for (const file of [
  'core/subconscious/sense-group.js',
  'core/subconscious/model.js',
  'core/subconscious/detail-m-erosion.js',
  'core/subconscious/readability.js',
  'core/subconscious/token-dictionary.js',
]) {
  if (!fs.existsSync(path.join(DIST, file))) {
    console.error(`缺产物 app/dist/${file}\n先跑：<node> app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json`);
    process.exit(1);
  }
}
const sg = await import(dist('core/subconscious/sense-group.js'));
const model = await import(dist('core/subconscious/model.js'));
const dme = await import(dist('core/subconscious/detail-m-erosion.js'));
const read = await import(dist('core/subconscious/readability.js'));
const tdict = await import(dist('core/subconscious/token-dictionary.js'));

/* ───────────────────────── 词表（dict ∪ 既有两表） ───────────────────────── */
const synonyms = JSON.parse(fs.readFileSync(path.join(APP, 'data', 'synonyms.json'), 'utf8'));
const wordClass = JSON.parse(fs.readFileSync(path.join(APP, 'data', 'word-class.json'), 'utf8'));
const CLASSES = ['function', 'state', 'event', 'entity'];
const zhRoots = [...new Set(synonyms.groups.filter((group) => group.lang === 'zh').flatMap((group) => group.roots))];
const classWords = [...new Set(CLASSES.flatMap((name) => wordClass.classes[name].words))];
const OLD_FORMS = [...new Set([...zhRoots, ...classWords])].filter((word) => [...word].length >= 2);

const dictionary = tdict.loadTokenDictionary(path.join(APP, 'data', 'token-dictionary.json'));
const dictForms = tdict.dictionaryForms(dictionary);
const LEXICON = [...new Set([...dictForms, ...OLD_FORMS])].filter((word) => [...word].length >= 2);
console.log(`词表：dict=${dictForms.length} 条；既有 zh roots=${zhRoots.length}／word-class=${classWords.length} ⇒ 旧表 ${OLD_FORMS.length} 条；合并 lexicon=${LEXICON.length} 条`);
console.log(`词表件 meta：source=${JSON.stringify(dictionary.meta.source)} counts=${JSON.stringify(dictionary.meta.counts)}`);

const TARGET = '开完会趁脑子还热的时候写，别等下午';
const OLD_CUT = ['开完会趁脑子还热的时候写', '别等下午']; // 实盘旧切法（_tmp/h141/run/store.json，见④）

/* ───────────────────────── ① 不再逐字 ───────────────────────── */
function splitOf(text, sentenceId, forms) {
  const split = sg.splitSenseGroups({ text, sentenceId, t: 0, f: 0, scopes: [], lexicon: forms });
  let ledger = read.createLedger();
  for (const group of split.groups) ledger = read.registerSenseGroup(ledger, { sentenceId, start: group.start });
  return { text, sentenceId, split, ledger };
}
const target = splitOf(TARGET, 'h143-dict-s1', LEXICON);
const cut = target.split.spans.map((span) => span.text);
const words = sg.segmentWords(TARGET, LEXICON);
const known = words.filter((span) => span.known);
const multiKnown = known.filter((span) => [...span.text].length >= 2).map((span) => span.text);
const NEED = ['脑子', '时候', '下午'];
const needOk = NEED.every((word) => known.some((span) => span.text === word && span.known));
const GROUPS_MAX = 12; // 判据①的上限（简报「不再逐字」在 PLAN §1 偏离 4 里量化成 ≤12 群）
check(
  '① 目标句不再逐字（群数、三词成词、多字词数）',
  target.split.spans.length <= GROUPS_MAX && needOk && multiKnown.length >= 3,
  `${TARGET}（${String([...TARGET].length)} 字）：旧＝15 群逐字（逐字段 开/完/会/趁/脑/子/还/热/的/时/候/写/别/等/下/午）`
    + ` → 新＝${String(target.split.spans.length)} 群 ${JSON.stringify(cut)}`
    + `；词级：known=${String(known.length)}/${String(words.length)} 多字 known=${String(multiKnown.length)} ${JSON.stringify(multiKnown)}`
    + `；三词成词 脑子／时候／下午=${String(needOk)}`,
);

/* ───────────────────────── ② 丢字不再「只剩子」 ───────────────────────── */
const FRAGMENTS = ['子', '脑', '时', '候'];
const PARAMS = { // 曲线参数＝判据输入（原样复用 h142 夹具；本件只动龄期）
  levelFloors: { 普通: 0.23, 重要: 0.3, 核心: 0.4 }, // 〔H170〕已退位：保留只为接口兼容
  coveredFloor: 0.50, // 〔H170〕所有者裁定②
  uncoveredFloor: 0.23, // 〔H170〕本仪器走 uncovered 分支（＝改前 L）
  t0Seconds: 125,
  powerB: 0.35,
  weightCoeff: 0,
  shockFactor: 1,
  emotionGain: 0,
};
const SENTENCE_ID = target.sentenceId;
const detail = model.makeDetail({
  id: SENTENCE_ID,
  text: TARGET,
  t: 0,
  speaker: '她',
  senseGroupIds: target.split.groups.map((group) => `${group.sentenceId}@${String(group.start)}`),
  emotionTags: ['无情绪标签'],
  forgetting: { weight: 0, shock: false, consolidationLevel: '普通' },
});
const positionOrder = target.split.groups.map((group) => read.senseKey(group.sentenceId, group.start));
const textOfKey = (key) => target.split.groups.find((group) => read.senseKey(group.sentenceId, group.start) === key)?.text ?? '?';
const viewAt = (elapsedSeconds) => dme.detailMViewOf({
  detail,
  senseGroups: target.split.groups,
  params: PARAMS,
  elapsedSeconds,
  order: positionOrder,
  emotionStrength: 0,
  covered: false, // 〔H170〕未被覆盖分支（L=uncoveredFloor）
});
/** 该龄期下**被保留**的意群文字（用产品读数 `replacedGroupOrders` 换算，不另算一遍）。 */
const retainedTexts = (view) => {
  const replaced = new Set(view.mReading.replacedGroupOrders);
  return positionOrder.filter((_, rank) => !replaced.has(rank)).map((key) => textOfKey(key));
};
/** m 单调随龄期升（保留率降）⇒ 二分龄期反解 m（同一产品读数，不自造式子）。 */
const M_POINTS = 61; // m 扫描点数（判据②：0→1 全扫，61 点）
function elapsedForM(targetM) {
  let low = 0;
  let high = 1;
  while (viewAt(high).mReading.m < targetM && high < 1e12) high *= 4;
  for (let step = 0; step < 80; step += 1) {
    const mid = (low + high) / 2;
    if (viewAt(mid).mReading.m < targetM) low = mid;
    else high = mid;
  }
  return high;
}
const scan = [];
for (let index = 0; index < M_POINTS; index += 1) {
  const wantM = index / (M_POINTS - 1);
  const elapsed = index === M_POINTS - 1 ? elapsedForM(0.999999) : elapsedForM(wantM);
  const view = viewAt(elapsed);
  scan.push({ wantM, elapsed, m: view.mReading.m, text: view.text, retained: retainedTexts(view) });
}
const fragmentHits = scan.flatMap((point) => point.retained
  .filter((text) => FRAGMENTS.includes(text))
  .map((text) => ({ text, m: point.m, elapsed: point.elapsed })));
const at600 = viewAt(600);
check(
  '② m 0→1 全扫：保留组里不再有词内碎片（并给 10min 文本）',
  fragmentHits.length === 0,
  `扫描 ${String(scan.length)} 点（m ${scan[0].m.toFixed(3)}→${scan[scan.length - 1].m.toFixed(3)}，不同值 ${String(new Set(scan.map((point) => point.m.toFixed(6))).size)} 个；`
    + `上限 ${scan[scan.length - 1].m.toFixed(3)} 来自曲线档底 0.23 ⇒ 1−0.23，m 物理上到不了 1）；`
    + `碎片命中=${String(fragmentHits.length)} 条${fragmentHits.length === 0 ? '' : ` ${JSON.stringify(fragmentHits.slice(0, 8))}`}`
    + `；整句分组=${JSON.stringify(positionOrder.map((key) => textOfKey(key)))}`
    + `\n  10min(600s, m=${at600.mReading.m.toFixed(3)}) 文本＝${JSON.stringify(at600.text)}`
    + `（被整组丢掉的意群 ${String(at600.mReading.replacedGroupOrders.length)} 个）`,
);

/* ───────────────────────── ③ 规模 ───────────────────────── */
/**
 * 直接重跑生成器（`--dry`：只打印、不落盘），把它的 `standard=`／`total=` 与本件读到的数对上——
 * 证明盘子里的表就是脚本产出的那张。〔H147〕生产者已迁至 `h147-build-token-dict.mjs`，
 * `h143-build-token-dict.mjs` 现在是转调它的薄壳（同一入口名照旧重跑）；规模门槛由 1500 → **30000**（变强）。
 */
const BUILDER = path.join(APP, 'scripts', 'h143-build-token-dict.mjs');
const builderOut = execFileSync(process.execPath, [BUILDER, '--dry'], { cwd: ROOT, encoding: 'utf8' });
const builderStandard = Number(/standard=(\d+)/.exec(builderOut)?.[1] ?? NaN);
const builderTotal = Number(/total=(\d+)/.exec(builderOut)?.[1] ?? NaN);
const counts = dictionary.meta.counts;
check(
  '③ 词表规模 ≥30000（且＝meta.counts 三数＝生成器重跑打印数）',
  dictForms.length >= 30000
    && counts.standard === dictionary.words.length
    && counts.merged === dictionary.merged.length
    && counts.total === dictionary.words.length + dictionary.merged.length
    && builderStandard === dictionary.words.length
    && builderTotal === counts.total,
  `标准库 words.length=${String(dictionary.words.length)}（≥30000=${String(dictionary.words.length >= 30000)}）`
    + `；合并词 merged.length=${String(dictionary.merged.length)}`
    + `；meta.counts=${JSON.stringify(counts)}（三数一致=${String(counts.standard === dictionary.words.length && counts.merged === dictionary.merged.length && counts.total === dictionary.words.length + dictionary.merged.length)}）`
    + `；生成器 --dry 重跑打印 standard=${Number.isNaN(builderStandard) ? '未取到' : String(builderStandard)} total=${Number.isNaN(builderTotal) ? '未取到' : String(builderTotal)}`
    + `；class 命中（merged 段）=${String(dictionary.merged.filter((word) => word.class !== undefined).length)} 条`
    + `；标准库 2 字=${String(dictionary.words.filter((word) => [...word.w].length === 2).length)}`
    + ` 3 字=${String(dictionary.words.filter((word) => [...word.w].length === 3).length)}`
    + ` 单字=${String(counts.standardSingleChar ?? dictionary.words.filter((word) => [...word.w].length === 1).length)}`,
);

/* ───────────────────────── ④ 旧库仍可读 ───────────────────────── */
const OLD_STORE = path.join(ROOT, '_tmp', 'h141', 'run', 'store.json');
let oldReading;
try {
  const raw = JSON.parse(fs.readFileSync(OLD_STORE, 'utf8'));
  model.assertStore(raw.store);
  const oldDetail = raw.store.details.find((row) => row.text === TARGET);
  const oldGroups = raw.store.senseGroups.filter((group) => group.sentenceId === oldDetail.id);
  oldReading = { ok: true, details: raw.store.details.length, groups: raw.store.senseGroups.length, cut: oldGroups.map((group) => group.text) };
} catch (error) {
  oldReading = { ok: false, error: String(error.message) };
}
check(
  '④ 旧库（老切法）仍可读',
  oldReading.ok === true && JSON.stringify(oldReading.cut) === JSON.stringify(OLD_CUT),
  oldReading.ok
    ? `_tmp/h141/run/store.json ⇒ assertStore 通过：details=${String(oldReading.details)} groups=${String(oldReading.groups)}；那句的旧意群=${JSON.stringify(oldReading.cut)}`
    : `读回抛了：${oldReading.error}`,
);

/* ───────────────────────── NC1／NC2：负控制（证明判据不是恒真） ───────────────────────── */
const bare = splitOf(TARGET, 'h143-dict-nc1', OLD_FORMS);
const bareCut = bare.split.spans.map((span) => span.text);
const bareKnown = sg.segmentWords(TARGET, OLD_FORMS).filter((span) => span.known);
const bareNeeds = NEED.filter((word) => bareKnown.some((span) => span.text === word));
check(
  'NC1 不传 dict（只用既有两表）⇒ ① 变假（回落逐字）',
  bare.split.spans.length > GROUPS_MAX && bareNeeds.length < NEED.length,
  `旧表 ${String(OLD_FORMS.length)} 条时：${String(bare.split.spans.length)} 群 ${JSON.stringify(bareCut)}；`
    + `三词成词 ${JSON.stringify(bareNeeds)}（缺 ${JSON.stringify(NEED.filter((word) => !bareNeeds.includes(word)))}）`,
);

const bareDetail = model.makeDetail({
  id: bare.sentenceId,
  text: TARGET,
  t: 0,
  speaker: '她',
  senseGroupIds: bare.split.groups.map((group) => `${group.sentenceId}@${String(group.start)}`),
  emotionTags: ['无情绪标签'],
  forgetting: { weight: 0, shock: false, consolidationLevel: '普通' },
});
const bareOrder = bare.split.groups.map((group) => read.senseKey(group.sentenceId, group.start));
const bareTextOf = (key) => bare.split.groups.find((group) => read.senseKey(group.sentenceId, group.start) === key)?.text ?? '?';
const bareViewAt = (elapsedSeconds) => dme.detailMViewOf({
  detail: bareDetail,
  senseGroups: bare.split.groups,
  params: PARAMS,
  elapsedSeconds,
  order: bareOrder,
  emotionStrength: 0,
  covered: false, // 〔H170〕同上
});
const bareRetained = (view) => {
  const replaced = new Set(view.mReading.replacedGroupOrders);
  return bareOrder.filter((_, rank) => !replaced.has(rank)).map((key) => bareTextOf(key));
};
const bareFragments = [];
for (let index = 0; index < M_POINTS; index += 1) {
  const wantM = index / (M_POINTS - 1);
  let low = 0;
  let high = 1;
  while (bareViewAt(high).mReading.m < wantM && high < 1e12) high *= 4;
  for (let step = 0; step < 60; step += 1) {
    const mid = (low + high) / 2;
    if (bareViewAt(mid).mReading.m < wantM) low = mid;
    else high = mid;
  }
  const view = bareViewAt(index === M_POINTS - 1 ? high : high);
  for (const text of bareRetained(view)) {
    if (FRAGMENTS.includes(text)) bareFragments.push({ text, elapsed: high });
  }
}
check(
  'NC2 旧表同一扫描 ⇒ ② 变假（扫出词内碎片）',
  bareFragments.length > 0,
  `旧表扫描 ${String(M_POINTS)} 点，碎片命中=${String(bareFragments.length)} 条（例：${JSON.stringify(bareFragments.slice(0, 6))}）；旧表分组含单字 ${JSON.stringify(bareOrder.map((key) => bareTextOf(key)))}`,
);

/* ───────────────────────── 收口 ───────────────────────── */
const failed = results.filter((row) => !row.ok);
console.log(`H143 判据=${String(results.length)} 通过=${String(results.length - failed.length)} 红=${String(failed.length)}`);
for (const row of failed) console.log(`**FAIL** ${row.name}`);
console.log(failed.length === 0 ? 'H143-TOKEN-DICT PASS' : 'H143-TOKEN-DICT FAIL');
process.exit(failed.length === 0 ? 0 : 1);
