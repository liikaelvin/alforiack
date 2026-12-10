#!/usr/bin/env node
/**
 * app/scripts/h109-identity-memory-check.mjs —— 〔H109·im〕「身份认同进记忆（旧版留痕）」仪器
 *
 * 跑法（先 tsc 出 `app/dist`；cwd＝工作区根）：
 *   <node> app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json
 *   <node> app/scripts/h109-identity-memory-check.mjs    # 末行 H109 IDENTITY MEMORY CHECK PASS，exit 0
 *
 * 检查项（对应派单四条判据；正控制＋负控制，任一负控制不红 ⇒ 仪器自己 exit 1）：
 *   C1 判据①：**由代码入口** `commitIdentityChange` 改一次身份 ⇒ 心云 `details` 计数 **+1**；
 *      新条 `text` 的 sha256 ＝ 改前原文 sha256（逐字）；`source`／`detailId`／`forgetting.weight` 读数。
 *   C1-nc 负控制：旧版原文改一个空格 ⇒ sha256 必须不等（比对不恒绿）。
 *   C2 判据①负控制：首次写新 id（`superseded=null`）⇒ 记忆条数 **Δ=0**（不是「每次写都 +1」）。
 *   C3 判据②：`readCurrentIdentity` 读数＝新版；**篡改记忆库里的旧版文本**后当前值读数**不变**。
 *   C3-nc 负控制：按「从记忆库取字」的变体读 ⇒ 必须读到被篡改的旧版（证明 C3 的「不变」不是恒常量）。
 *   C4 判据③（三条结构断言）：③a 归档 `Detail` 的键集 ⊆ 既有键集，且源文件里把 `Number(`／`parseFloat(`／
 *      `parseInt(` 作用在归档 `text` 上的次数=0；③b `identity-current.ts` 对记忆侧 import 数=0；
 *      ③c `forgetting.weight` 只来自调用方注入（缺 ⇒ 抛）。
 *   C5 不改痕迹：产品 `state.json` sha256 前后相同；既有认知件／h107／h108 脚本／`model.ts`／`ingest.ts`／
 *      `state-file.ts`／两份规格的 sha256 ＝ 架构件 §0 的冻结值（12/12）。
 *   C6 不覆盖：同 detail id 再写 ⇒ 抛；同一 identityId＋同一 at 再改 ⇒ 抛。
 *   C7 缺注入：缺 `at`／缺 `forgetting`／缺 `speaker` ⇒ 各抛并点名（不拿 0 顶、不预置）。
 *
 * 落盘纪律：只写 `_tmp/h109/**`（`.gitignore` 已忽略 `_tmp/`）；产品态先复制再操作，最后断言 sha256 未变。
 * 夹具数值（原文／时刻／weight／巩固级别）都是**仪器夹具**，不是产品值：产品侧这些由调用方注入。
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { pathToFileURL } from 'node:url';

const ROOT = process.cwd();
const dist = (file) => pathToFileURL(path.join(ROOT, 'app', 'dist', file)).href;
const srcFile = (file) => path.join(ROOT, 'app', 'src', file);

const DIST_FILES = [
  'core/cognition/identity-current.js',
  'core/cognition/cognition-layers.js',
  'core/subconscious/identity-memory.js',
  'core/subconscious/state-file.js',
];
for (const file of DIST_FILES) {
  if (!fs.existsSync(path.join(ROOT, 'app', 'dist', file))) {
    console.error(`缺产物 app/dist/${file}\n先跑：<node> app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json`);
    process.exit(1);
  }
}

const current = await import(dist('core/cognition/identity-current.js'));
const im = await import(dist('core/subconscious/identity-memory.js'));
const stateFile = await import(dist('core/subconscious/state-file.js'));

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
const sha256Text = (text) => crypto.createHash('sha256').update(String(text)).digest('hex');
const sha256File = (file) => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const head = (text, n = 48) => [...String(text)].slice(0, n).join('');

/* ────────────────── 夹具目录（只写 _tmp/h109；不碰 app/runtime） ────────────────── */
const TMP = path.join(ROOT, '_tmp', 'h109');
fs.rmSync(TMP, { recursive: true, force: true });
fs.mkdirSync(TMP, { recursive: true });
const PRODUCT = path.join(ROOT, 'app', 'runtime', 'subconscious', 'state.json');
const FIXTURE = path.join(TMP, 'state.json');
const productShaBefore = sha256File(PRODUCT);
fs.copyFileSync(PRODUCT, FIXTURE);

/* 注入写口（main 是唯一落盘手；仪器在此充当装配点，同 h107／h108 体例） */
stateFile.installSubconsciousIo({
  writeMemoryState: (file, text) => {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, text);
    return { kind: 'memory', path: file, chars: text.length, seq: null };
  },
  appendWireLog: () => { throw new Error('本仪器不写 wire log'); },
  appendShadowLog: () => { throw new Error('本仪器不写 shadow log'); },
});

/* ────────────────── 认知层夹具（身份＝第 2 层一条陈述） ────────────────── */
const ID = 's-self';
const OLD_TEXT = '我不再躲着这段关系（旧版）';
const NEW_TEXT = '我愿意承认这段关系（新版）';
const AT = 1793700000; // 夹具时刻（晚于产品态 1793520068）
const SPEAKER = '她';    // 夹具说话人标签
const FORGETTING = { weight: 0.4, shock: false, consolidationLevel: '普通' }; // 夹具载荷（本件不自造）
const state0 = { statements: [{ id: ID, text: OLD_TEXT, mutability: 'stance', basis: [] }], selections: [], current: {} };
const shaOld = sha256Text(OLD_TEXT);
const beforeCount = stateFile.readSubconsciousState(FIXTURE).store.details.length;
const productDetailsBefore = JSON.parse(fs.readFileSync(PRODUCT, 'utf8')).store.details.length;
console.log(`READ 心云夹具 details 基线=${beforeCount}（＝产品态复制）`);

/* ────────────────── C1 判据①：改一次身份 ⇒ 记忆 +1（代码入口） ────────────────── */
let change = null;
const changeError = thrown(() => {
  change = im.commitIdentityChange({
    state: state0, entry: { id: ID, text: NEW_TEXT, mutability: 'stance', basis: [] },
    at: AT, stateFile: FIXTURE, speaker: SPEAKER, forgetting: FORGETTING,
  });
});
console.log(`READ C1 commitIdentityChange 抛=${changeError === null ? 'false' : JSON.stringify(head(changeError, 90))}`);
check('C1 代码入口改身份不抛（正控制）', changeError === null, `抛了：${changeError}`);
check('C1 旧版交接件逐字＝改前原文', change !== null && change.superseded !== null
  && change.superseded.text === OLD_TEXT && sha256Text(change.superseded.text) === shaOld,
  `superseded=${JSON.stringify(change === null ? null : change.superseded)}`);
const archived = change === null ? null : change.archived;
check('C1 details +1（Δ=+1）', archived !== null && archived.detailCountBefore === beforeCount
  && archived.detailCountAfter === beforeCount + 1,
  `before=${archived === null ? 'n/a' : archived.detailCountBefore} after=${archived === null ? 'n/a' : archived.detailCountAfter}`);
check('C1 入库正文 sha256 ＝ 改前原文 sha256（逐字）', archived !== null && archived.text === OLD_TEXT
  && sha256Text(archived.text) === shaOld,
  `入库=${head(archived === null ? 'n/a' : archived.text)} sha=${archived === null ? 'n/a' : sha256Text(archived.text).slice(0, 16)} 期望=${shaOld.slice(0, 16)}`);
check('C1 detailId 可复算＋source=身份旧版', archived !== null
  && archived.detailId === im.identityArchiveDetailId(ID, AT)
  && archived.source === im.IDENTITY_ARCHIVE_SOURCE && im.IDENTITY_ARCHIVE_SOURCE === 'identity-superseded',
  `id=${archived === null ? 'n/a' : archived.detailId} source=${archived === null ? 'n/a' : archived.source}`);

const afterC1 = stateFile.readSubconsciousState(FIXTURE);
const stored = afterC1.store.details.find((detail) => detail.id === (archived === null ? '' : archived.detailId));
console.log(`READ C1 details ${beforeCount} → ${afterC1.store.details.length}；新条=${JSON.stringify(stored && { id: stored.id, source: stored.source, t: stored.t, text: head(stored.text) })}`);
check('C1 盘上真有这条细节且 source／文本逐字', stored !== undefined && stored.text === OLD_TEXT
  && stored.source === im.IDENTITY_ARCHIVE_SOURCE,
  `stored=${JSON.stringify(stored === undefined ? null : { id: stored.id, source: stored.source })}`);
check('C1 forgetting.weight 落库＝调用方注入值', stored !== undefined && stored.forgetting !== undefined
  && stored.forgetting.weight === FORGETTING.weight && stored.forgetting.consolidationLevel === FORGETTING.consolidationLevel,
  `forgetting=${JSON.stringify(stored === undefined ? null : stored.forgetting)}`);
check('C1 认知层新状态＝新版（当前值来自认知层）',
  change !== null && current.readCurrentIdentity(change.state, ID).text === NEW_TEXT,
  `认知读数=${change === null ? 'n/a' : current.readCurrentIdentity(change.state, ID).text}`);

/* ── C1-nc 负控制：改一个空格 ⇒ sha256 必须不等 ── */
check('C1-nc 负控制（旧版多一个空格 ⇒ sha256 必须不同）', sha256Text(`${OLD_TEXT} `) !== shaOld,
  '比对恒相等：这个比对抓不到改动');

/* ── C2 判据①负控制：首次写新 id ⇒ Δ=0 ── */
const countBeforeFirst = stateFile.readSubconsciousState(FIXTURE).store.details.length;
let first = null;
const firstError = thrown(() => {
  first = im.commitIdentityChange({
    state: { statements: [], selections: [], current: {} },
    entry: { id: 's-relation', text: '这段关系我不再躲', mutability: 'stance', basis: [] },
    at: AT + 1, stateFile: FIXTURE, speaker: SPEAKER, forgetting: FORGETTING,
  });
});
const countAfterFirst = stateFile.readSubconsciousState(FIXTURE).store.details.length;
console.log(`READ C2 首次写新 id 抛=${JSON.stringify(firstError && head(firstError, 60))} details ${countBeforeFirst}→${countAfterFirst} superseded=${JSON.stringify(first && first.superseded)} archived=${JSON.stringify(first && first.archived)}`);
check('C2 首次写新 id ⇒ superseded=null、archived=null、记忆 Δ=0',
  firstError === null && first !== null && first.superseded === null && first.archived === null
    && countAfterFirst === countBeforeFirst,
  `superseded=${JSON.stringify(first && first.superseded)} archived=${JSON.stringify(first && first.archived)} Δ=${countAfterFirst - countBeforeFirst}`);

/* ── C6 不覆盖：同 detail id／同 id 同 at 再写 ⇒ 抛 ── */
const dupId = thrown(() => im.storeSupersededIdentity({
  stateFile: FIXTURE, identityId: ID,
  superseded: { id: ID, text: OLD_TEXT, at: AT },
  speaker: SPEAKER, forgetting: FORGETTING,
}));
const countAfterDup = stateFile.readSubconsciousState(FIXTURE).store.details.length;
console.log(`READ C6 同 detail id 再写=${JSON.stringify(dupId && head(dupId, 90))}`);
check('C6 同 detail id 再写 ⇒ 抛且点名「已入库」', dupId !== null && dupId.includes('已入库') && dupId.includes('identity-superseded'),
  `未抛/未点名：${JSON.stringify(dupId)}`);
check('C6 失败后条数不再增（不覆盖、不合并）', countAfterDup === beforeCount + 1,
  `条数=${countAfterDup} 期望=${beforeCount + 1}`);
const dupCommit = thrown(() => im.commitIdentityChange({
  state: change.state, entry: { id: ID, text: NEW_TEXT, mutability: 'stance', basis: [] },
  at: AT, stateFile: FIXTURE, speaker: SPEAKER, forgetting: FORGETTING,
}));
console.log(`READ C6 同 identityId＋同 at 再改=${JSON.stringify(dupCommit && head(dupCommit, 90))}`);
check('C6 同一 identityId＋同一 at 再改 ⇒ 抛', dupCommit !== null && dupCommit.includes('已入库'),
  `未抛/未点名：${JSON.stringify(dupCommit)}`);

/* ── C7 缺注入 ⇒ 各抛并点名 ── */
const noAt = thrown(() => im.commitIdentityChange({
  state: change.state, entry: { id: ID, text: '另一个版本', mutability: 'stance', basis: [] },
  at: undefined, stateFile: FIXTURE, speaker: SPEAKER, forgetting: FORGETTING,
}));
const noForgetting = thrown(() => im.commitIdentityChange({
  state: change.state, entry: { id: ID, text: '另一个版本2', mutability: 'stance', basis: [] },
  at: AT + 2, stateFile: FIXTURE, speaker: SPEAKER, forgetting: undefined,
}));
const noSpeaker = thrown(() => im.commitIdentityChange({
  state: change.state, entry: { id: ID, text: '另一个版本3', mutability: 'stance', basis: [] },
  at: AT + 3, stateFile: FIXTURE, speaker: undefined, forgetting: FORGETTING,
}));
console.log(`READ C7 缺 at=${JSON.stringify(noAt && head(noAt, 60))}`);
console.log(`READ C7 缺 forgetting=${JSON.stringify(noForgetting && head(noForgetting, 60))}`);
console.log(`READ C7 缺 speaker=${JSON.stringify(noSpeaker && head(noSpeaker, 60))}`);
check('C7 缺 at ⇒ 抛并点名 at', noAt !== null && noAt.includes('at'), `未抛/未点名：${JSON.stringify(noAt)}`);
check('C7 缺 forgetting ⇒ 抛并点名 forgetting', noForgetting !== null && noForgetting.includes('forgetting'),
  `未抛/未点名：${JSON.stringify(noForgetting)}`);
check('C7 缺 speaker ⇒ 抛并点名 speaker', noSpeaker !== null && noSpeaker.includes('speaker'),
  `未抛/未点名：${JSON.stringify(noSpeaker)}`);
check('C7 三次缺注入后条数仍只 +1', stateFile.readSubconsciousState(FIXTURE).store.details.length === beforeCount + 1,
  `条数=${stateFile.readSubconsciousState(FIXTURE).store.details.length}`);

/* ── C3 判据②：篡改记忆里的旧版 ⇒ 当前值不变；变体读记忆 ⇒ 读到篡改 ── */
const TAMPERED = '被篡改的旧版文本（记忆侧）';
const snapshot = stateFile.readSubconsciousState(FIXTURE);
const archivedId = archived === null ? '' : archived.detailId;
stateFile.writeSubconsciousStateAtomic(FIXTURE, stateFile.makeSubconsciousState({
  schema: snapshot.schema,
  store: {
    ...snapshot.store,
    details: snapshot.store.details.map((detail) => (detail.id === archivedId ? { ...detail, text: TAMPERED } : detail)),
  },
  readability: snapshot.readability,
  settledAt: snapshot.settledAt,
}));
const tamperedState = stateFile.readSubconsciousState(FIXTURE);
const tamperedDetail = tamperedState.store.details.find((detail) => detail.id === archivedId);
console.log(`READ C3 记忆侧旧版已篡改为=${JSON.stringify(tamperedDetail && tamperedDetail.text)}`);
check('C3 篡改真的落在记忆库（比对不空转）', tamperedDetail !== undefined && tamperedDetail.text === TAMPERED,
  `记忆侧=${JSON.stringify(tamperedDetail && tamperedDetail.text)}`);
const currentReading = current.readCurrentIdentity(change.state, ID);
check('C3 当前值只取认知层（篡改记忆后仍＝新版）', currentReading.text === NEW_TEXT && currentReading.id === ID,
  `当前值=${currentReading.text}`);
/* 变体：从记忆库取字（证明 C3 的「不变」不是因为它恒返回常量） */
const fromMemory = tamperedDetail === undefined ? '(缺条)' : tamperedDetail.text;
console.log(`READ C3-nc 变体从记忆取字=${JSON.stringify(fromMemory)}（须 ≠ 新版 ${JSON.stringify(head(NEW_TEXT, 20))}）`);
check('C3-nc 负控制（变体读记忆 ⇒ 读到被篡改的旧版，≠ 当前值）',
  fromMemory !== NEW_TEXT && fromMemory === TAMPERED,
  `变体读数=${JSON.stringify(fromMemory)}`);

/* ── C4 判据③：旧版不参与数值计算（三条结构断言） ── */
const DETAIL_KEYS = ['id', 'text', 't', 'speaker', 'senseGroupIds', 'emotionTags', 'source', 'forgetting'];
const storedKeys = stored === undefined ? [] : Object.keys(stored);
const extraKeys = storedKeys.filter((key) => !DETAIL_KEYS.includes(key));
const imSource = fs.readFileSync(srcFile('core/subconscious/identity-memory.ts'), 'utf8');
// 只看「真的调用」：`assertFiniteNumber(` 这类函数名里的 Number 不算（词边界）。
const numericParseHits = ['Number', 'parseFloat', 'parseInt']
  .filter((name) => new RegExp('\\b' + name + '\\s*\\(').test(imSource));
console.log(`READ C4 ③a 归档键集=${JSON.stringify(storedKeys)}；身份数值派生调用=${JSON.stringify(numericParseHits)}`);
check('C4 ③a 归档 Detail 键集 ⊆ 既有键集（无身份数值字段）', extraKeys.length === 0
  && storedKeys.includes('text') && storedKeys.includes('source'),
  `多出的键=${JSON.stringify(extraKeys)}`);
check('C4 ③a 归档 text 是文本；源文件不把 text 数值化', typeof (stored === undefined ? undefined : stored.text) === 'string'
  && numericParseHits.length === 0,
  `text 类型=${typeof (stored === undefined ? undefined : stored.text)} 数值化调用=${JSON.stringify(numericParseHits)}`);
const numericKeys = stored === undefined ? [] : storedKeys.filter((key) => typeof stored[key] === 'number');
check('C4 ③a 归档 Detail 顶层数值字段只有 t（身份值不是数值）', JSON.stringify(numericKeys) === JSON.stringify(['t']),
  `数值字段=${JSON.stringify(numericKeys)}`);

const icSource = fs.readFileSync(srcFile('core/cognition/identity-current.ts'), 'utf8');
const icImports = [...icSource.matchAll(/from\s+'([^']+)'/g)].map((match) => match[1]);
const icMemoryImports = icImports.filter((spec) => /(?:memory|subconscious|adapters|node:fs)/.test(spec));
// 值 import＝行首 `import` 且不是 `import type`（注释里的「import 数」不算）。
const icValueImports = icSource.split('\n')
  .filter((line) => /^import\s/.test(line) && !/^import\s+type\b/.test(line)).length;
console.log(`READ C4 ③b identity-current.ts imports=${JSON.stringify(icImports)}；记忆侧 import=${icMemoryImports.length}；非 type import=${icValueImports}`);
check('C4 ③b 当前值读件对记忆侧 import 数=0（结构上不可达）',
  icMemoryImports.length === 0 && icValueImports === 0,
  `记忆侧 import=${JSON.stringify(icMemoryImports)} 非 type import=${icValueImports}`);
check('C4 ③c forgetting.weight 缺注入 ⇒ 抛（数值只来自调用方）',
  noForgetting !== null && noForgetting.includes('forgetting'),
  `缺注入未抛：${JSON.stringify(noForgetting)}`);

/* ── C5 不改痕迹：产品态 ＋ 12 个冻结件 sha256 对照架构件 §0 ── */
const FROZEN = [
  ['app/src/core/cognition/cognition-layers.ts', '4dbf2b572a0c979e98c6a78d55a07383601202bdf432172b4faa6b9e1f0340f7'],
  ['app/src/core/cognition/guard.ts', '5cb10018531ac160c4480f2db764e0a5f36c5da44e81a96bdd8e9d95b989698c'],
  ['app/src/core/cognition/index.ts', '5c3d9ff35512b60879013cb7b1057174c6ec699a2e9f954fad1b96501deb68ae'],
  ['app/src/types/cognition.ts', '372ac63b35570c3e7df9573e6c1bae247faea63f869024f6eb3c77200fac0278'],
  ['app/scripts/h107-thinking-memory-check.mjs', '942cdd812a45fefe082cf37926af12ab048ce192fabd14a0a13998e16cd8db2e'],
  ['app/scripts/h108-cognition-4layers-check.mjs', '81b7e58c8643efcdb0e64b89499e32cf7f99fa85bb1e9c9032891fbc8775cdb7'],
  ['app/src/core/subconscious/model.ts', 'cb6731622e53399cce170170cd9783f85e56ae59af4ab2aa8b2a65c518c6ab8d'],
  ['app/src/core/subconscious/ingest.ts', '7ee532b48b6be6aea59bbbd93bbf567b3b7ffcf13ade6c322a9cf5103c9e8133'],
  ['app/src/core/subconscious/state-file.ts', '462222efb47557a915ec1e40ffc689a99118fc106ea236eca8ea93b546dcd18a'],
  ['team/spec-cognition.md', '278ebce47db82d663aeb3a529e2e1765177dc77099242a55fb2ac7b101071c5b'],
  ['team/spec-cognition-todo.md', '34f308ef000e508fc9a548c33a26c0571e8096578079ee6e0ad3864cc1e9b42c'],
  ['app/runtime/subconscious/state.json', '7f5c747678252482148c53ef0b4606d902305e620242a962002e57c14a985fa8'],
];
const same = FROZEN.filter(([file, sha]) => sha256File(path.join(ROOT, file)) === sha);
const mismatched = FROZEN.filter(([file, sha]) => sha256File(path.join(ROOT, file)) !== sha).map(([file]) => file);
console.log(`READ C5 冻结件 sha256 相同=${same.length}/${FROZEN.length}${mismatched.length ? ` 不同=${JSON.stringify(mismatched)}` : ''}`);
check('C5 12 个冻结件 sha256 全部相同（不改既有痕迹）', same.length === FROZEN.length,
  `不同=${JSON.stringify(mismatched)}`);
check('C5 产品态 state.json sha256 前后相同', sha256File(PRODUCT) === productShaBefore, '产品态被改动了');
check('C5 夹具只写 _tmp/h109（产品条数未被碰）',
  JSON.parse(fs.readFileSync(PRODUCT, 'utf8')).store.details.length === productDetailsBefore
    && beforeCount === productDetailsBefore,
  `产品=${JSON.parse(fs.readFileSync(PRODUCT, 'utf8')).store.details.length} 复制时=${productDetailsBefore} 夹具基线=${beforeCount}`);

if (problems.length > 0) {
  console.log(`\n**FAIL** ${problems.length} 项`);
  for (const problem of problems) console.log(` - ${problem}`);
  process.exit(1);
}
console.log(`\nH109 IDENTITY MEMORY CHECK PASS checks=${checks}`);
