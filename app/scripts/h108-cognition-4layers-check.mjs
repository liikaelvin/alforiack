#!/usr/bin/env node
/**
 * app/scripts/h108-cognition-4layers-check.mjs —— 〔H107·c4〕**认知层四层结构**仪器
 *
 * 跑法（先 tsc 出 `app/dist`；cwd＝工作区根）：
 *   <node> app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json
 *   <node> app/scripts/h108-cognition-4layers-check.mjs    # 末行 H108 COGNITION 4LAYERS CHECK PASS，exit 0
 *
 * 检查项（对应派单三条判据；每条都带**负控制／正控制**，仪器自己能红也能绿）：
 *   B1 四层可达：四层清单逐层打印（键／中文名／读写／落点），四个落点**逐个真调**；层名与
 *      `team/spec-cognition-todo.md:50-55` 的表**逐字**对账（读规格原文比，不抄清单）。
 *   B2 第 1 层客观自我认同：读得回（正控制）＋ **写 ⇒ 拒并点名** `COG-REFUSE-OBJECTIVE-WRITE`；
 *      **负控制（必须真红）**：把源码里那句 `throw` 换掉重建一份变体 ⇒ 同一调用**必须不再抛**
 *      （证明拒来自那一行，不是「反正拒」）。
 *   B3 第 2 层主观身份认同：改写后 `superseded.text` 与改前原文**逐字相同**（sha256 前后对照）；
 *      首次写新 id ⇒ `superseded === null`（负控制：不是「恒返旧版」）；
 *      再由**调用方**（本仪器）把旧版原文写进 `_tmp/h108/` 的心云夹具 ⇒ `details` **+1**、库内文本＝旧版（读数）；
 *      静态断言：认知层四件**没有**记忆写入口／不 import 潜意识库或 `node:fs`（`spec-cognition.md:44`）。
 *      负控制（必须真红）：把「旧版原文」改成改前原文 ＋ 一个空格 ⇒ sha256 比对**必须不相等**（比对不是恒绿）。
 *   B4 第 3 层主意识主动缓存：合法调用 ⇒ 内存态可读回；缺凭据／调用方不在名单／名单为空 ⇒
 *      **拒并点名** `COG-REFUSE-CACHE-UNAUTHORIZED`；`adapters/ui-api.ts` 的 `WRITE_ACTIONS` **仍恰 5 条**（原样行入读数）。
 *   B5 第 4 层心云提供的抽象层：产品口径（空源）⇒ `available:false`＋`items:[]`＋`reason` 点名「心云当前不产抽象」；
 *      **正控制**：给非空源 ⇒ 必须返回条目（证明接口不恒空）；**负控制**：拿细节／涌现冒充抽象源 ⇒ 抛并点名。
 *   B6 边界如实：只写 `_tmp/h108/**`；产品态 `app/runtime/subconscious/state.json` sha256 前后相同。
 *
 * 夹具数值（条目原文／时刻／名单）都是**仪器夹具**，不是产品值；产品侧时刻与名单由调用方／装配层注入。
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { pathToFileURL } from 'node:url';
import ts from 'typescript';

const ROOT = process.cwd();
const dist = (file) => pathToFileURL(path.join(ROOT, 'app', 'dist', file)).href;
const srcFile = (file) => path.join(ROOT, 'app', 'src', file);

const DIST_FILES = [
  'core/cognition/cognition-layers.js',
  'core/cognition/xinyun-abstract.js',
  'core/cognition/index.js',
  'core/cognition/guard.js',
  'core/subconscious/state-file.js',
  'core/subconscious/ingest.js',
];
for (const file of DIST_FILES) {
  if (!fs.existsSync(path.join(ROOT, 'app', 'dist', file))) {
    console.error(`缺产物 app/dist/${file}\n先跑：<node> app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json`);
    process.exit(1);
  }
}

const layers = await import(dist('core/cognition/cognition-layers.js'));
const xinyun = await import(dist('core/cognition/xinyun-abstract.js'));
const cog = await import(dist('core/cognition/index.js'));
const stateFile = await import(dist('core/subconscious/state-file.js'));
const ingest = await import(dist('core/subconscious/ingest.js'));

const problems = [];
let checks = 0;
function check(name, ok, detail) {
  checks += 1;
  if (ok) { console.log(`PASS ${name}`); return; }
  problems.push(`${name} :: ${detail}`);
  console.log(`FAIL ${name} :: ${detail}`);
}
function thrown(fn) {
  try { fn(); return null; } catch (error) { return { message: error instanceof Error ? error.message : String(error), code: error.code ?? null, name: error?.name ?? null }; }
}
const sha256Text = (text) => crypto.createHash('sha256').update(String(text)).digest('hex');
const sha256File = (file) => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const head = (text, n = 60) => [...String(text)].slice(0, n).join('');

/* ────────────────── 变体树（负控制用：只写 _tmp/h108，被检源文件只读） ────────────────── */
const TMP = path.join(ROOT, '_tmp', 'h108');
const BUILD = path.join(TMP, 'build');
fs.rmSync(BUILD, { recursive: true, force: true });
const V_SOURCES = ['types/cognition.ts', 'core/cognition/guard.ts', 'core/cognition/index.ts', 'core/cognition/cognition-layers.ts'];

/**
 * 建一棵变体树并 import 它的 `cognition-layers.js`。
 * `mutate(relative, js)` 返新 JS 文本；返回 `{ module, applied }`，`applied` 记录每处替换是否真的发生。
 */
async function buildVariant(tag, mutate) {
  const dir = path.join(BUILD, tag);
  const applied = [];
  for (const relative of V_SOURCES) {
    const text = fs.readFileSync(srcFile(relative), 'utf8');
    let js = ts.transpileModule(text, {
      fileName: srcFile(relative),
      compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
    }).outputText;
    const mutated = mutate(relative, js);
    if (mutated !== null && mutated !== js) applied.push(relative);
    if (mutated !== null) js = mutated;
    const target = path.join(dir, relative.replace(/\.ts$/, '.js'));
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, js, 'utf8');
  }
  return { module: await import(pathToFileURL(path.join(dir, 'core', 'cognition', 'cognition-layers.js')).href), applied };
}

/* ────────────────────────────── B1 四层可达 ────────────────────────────── */
const specText = fs.readFileSync(path.join(ROOT, 'team', 'spec-cognition-todo.md'), 'utf8');
const specs = layers.COGNITION_LAYERS;
for (const spec of specs) {
  console.log(`READ B1 layer ${spec.key} = ${spec.name} 可写=${spec.writable} 来源=${spec.source} 落点=${spec.entry}`);
}
check('B1 四层清单恰四条', Array.isArray(specs) && specs.length === 4, `条数=${Array.isArray(specs) ? specs.length : JSON.stringify(specs)}`);
check('B1 层名与 spec-cognition-todo.md:50-55 逐字一致', specs.every((spec) => specText.includes(spec.name)),
  `规格里找不到：${specs.filter((spec) => !specText.includes(spec.name)).map((spec) => spec.name).join('/') || '（无）'}`);
check('B1 第 1／4 层只读、第 2／3 层可写', specs[0].writable === false && specs[1].writable === true
  && specs[2].writable === true && specs[3].writable === false,
  specs.map((spec) => `${spec.name}:${spec.writable}`).join(' '));

/* 四个落点各真调一次（返回形状逐层打印） */
const objFixture = [{ id: 'arch-birthday', text: '档案：生日在冬天' }];
const objRead = layers.readObjectiveIdentity(objFixture);
console.log(`READ B1 第1层 readObjectiveIdentity = ${JSON.stringify(objRead)}`);
const state0 = { statements: [{ id: 's-self', text: '我是她的女仆（旧版）', mutability: 'stance', basis: [] }], selections: [], current: {} };
const subWrite = layers.writeSubjectiveIdentity(state0, { id: 's-self', text: '我是她的女仆（新版）', mutability: 'stance', basis: [] }, 1793600000);
console.log(`READ B1 第2层 writeSubjectiveIdentity.superseded = ${JSON.stringify(subWrite.superseded)}`);
const GRANT = { caller: 'main', authorizedCallers: ['main'] };
const cacheAfter = layers.writeMainCache(layers.emptyMainCache(), { id: 'c-work', text: '记住：她今天怕冷', at: 1793600001 }, GRANT);
console.log(`READ B1 第3层 readMainCache = ${JSON.stringify(layers.readMainCache(cacheAfter))}`);
const prodAbstract = xinyun.readXinyunAbstracts(xinyun.PRODUCT_XINYUN_ABSTRACT_SOURCE);
console.log(`READ B1 第4层 readXinyunAbstracts(产品空源) = ${JSON.stringify(prodAbstract)}`);
check('B1 四个落点都可真调（无一是「桩」）', Array.isArray(objRead) && objRead.length === 1
  && subWrite.superseded !== null && layers.readMainCache(cacheAfter).length === 1
  && prodAbstract.available === false,
  `第1层=${objRead.length} 第2层superseded=${subWrite.superseded === null ? 'null' : 'ok'} 第3层=${layers.readMainCache(cacheAfter).length} 第4层available=${prodAbstract.available}`);

/* ─────────────────── B2 第 1 层：读得回；写 ⇒ 拒并点名 ─────────────────── */
const objWrite = thrown(() => layers.writeObjectiveIdentity({ id: 'arch-birthday', text: '改一改档案给的生日' }));
console.log(`READ B2 写客观层 = ${JSON.stringify(objWrite && { code: objWrite.code, name: objWrite.name })}`);
check('B2 写客观层 ⇒ 拒并点名 + 码 COG-REFUSE-OBJECTIVE-WRITE',
  objWrite !== null && objWrite.code === 'COG-REFUSE-OBJECTIVE-WRITE' && objWrite.name === 'CognitionRefusal'
    && objWrite.message.includes('arch-birthday') && objWrite.message.includes('第 1 层'),
  `抛=${objWrite !== null} 码=${objWrite?.code} 点名=${objWrite?.message?.includes('arch-birthday')}`);
check('B2 读客观层不抛（正控制：不是「整层都抛」）', objRead.length === 1 && objRead[0].text === objFixture[0].text,
  `读回=${JSON.stringify(objRead)}`);

/* 负控制：把 writeObjectiveIdentity 里的 throw 换掉 ⇒ 必须不再抛（证明拒来自那一行） */
const ncObjective = await buildVariant('nc-objective', (relative, js) => {
  if (relative !== 'core/cognition/cognition-layers.ts') return null;
  const line = 'const id = typeof rawId === \'string\' && rawId !== \'\' ? rawId : JSON.stringify(rawId ?? null);';
  if (!js.includes(line)) return null;
  return js.replace(line, `${line}\n    return Object.freeze({ id, __negControl: true });`);
});
const ncObjectiveThrew = thrown(() => ncObjective.module.writeObjectiveIdentity({ id: 'arch-birthday' }));
console.log(`READ B2 负控制 变体不再抛 = ${ncObjectiveThrew === null} 生效文件=${JSON.stringify(ncObjective.applied)}`);
check('B2 负控制（把拒的那行换掉 ⇒ 必须不再抛）', ncObjectiveThrew === null && ncObjective.applied.includes('core/cognition/cognition-layers.ts'),
  `变体仍抛：${ncObjectiveThrew?.message ?? '（没抛）'}；改动命中文件=${JSON.stringify(ncObjective.applied)}`);

/* ─────────── B3 第 2 层：旧版逐字交回；旧版进心云 ⇒ details +1 ─────────── */
const OLD_TEXT = state0.statements[0].text;
const NEW_TEXT = '我是她的女仆（新版）';
const shaOld = sha256Text(OLD_TEXT);
const shaSuperseded = sha256Text(subWrite.superseded.text);
console.log(`READ B3 旧版 sha256=${shaOld}`);
console.log(`READ B3 superseded sha256=${shaSuperseded}（逐字相同=${shaOld === shaSuperseded}）`);
check('B3 superseded.text 与改前原文逐字相同（sha256 前后对照）',
  subWrite.superseded.id === 's-self' && shaOld === shaSuperseded && subWrite.superseded.text === OLD_TEXT,
  `id=${subWrite.superseded.id} sha前=${shaOld.slice(0, 16)} sha交回=${shaSuperseded.slice(0, 16)}`);
check('B3 新状态里是新版、旧状态未被改（纯函数）',
  subWrite.state.statements[0].text === NEW_TEXT && state0.statements[0].text === OLD_TEXT,
  `新=${head(subWrite.state.statements[0].text)} 旧=${head(state0.statements[0].text)}`);
const firstWrite = layers.writeSubjectiveIdentity(state0, { id: 's-relation', text: '这段关系我不再躲', mutability: 'stance', basis: [] }, 1793600002);
check('B3 首次写新 id ⇒ superseded === null（负控制：不是恒返旧版）', firstWrite.superseded === null,
  `superseded=${JSON.stringify(firstWrite.superseded)}`);

/* 负控制：旧版原文改一个字符 ⇒ sha256 比对必须不相等（比对不是恒绿） */
check('B3 负控制（旧版多一个空格 ⇒ sha256 必须不同）', sha256Text(`${OLD_TEXT} `) !== shaOld,
  '比对恒相等：这个比对抓不到改动');

/* 调用方写记忆：把旧版原文写进 _tmp/h108 的心云夹具（认知层自己**没有**这条通路） */
const PRODUCT = path.join(ROOT, 'app', 'runtime', 'subconscious', 'state.json');
const FIXTURE = path.join(TMP, 'state.json');
const productShaBefore = sha256File(PRODUCT);
fs.copyFileSync(PRODUCT, FIXTURE);
stateFile.installSubconsciousIo({
  writeMemoryState: (file, text) => {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, text);
    return { kind: 'memory', path: file, chars: text.length, seq: null };
  },
  appendWireLog: () => { throw new Error('本仪器不写 wire log'); },
  appendShadowLog: () => { throw new Error('本仪器不写 shadow log'); },
});
const beforeState = stateFile.readSubconsciousState(FIXTURE);
const beforeCount = beforeState.store.details.length;
const ingested = ingest.ingestSentence(beforeState.store, {
  sentenceId: 'cog-superseded:s-self', // 夹具 id（挂在这条被改写的主观条目上）
  text: subWrite.superseded.text,      // ← 旧版原文，逐字
  t: subWrite.superseded.at,
  speaker: '她',                        // 夹具：说话人标签（产品侧用 WIRE_SPEAKER_HER）
  scopes: [],
  onlineResumed: false,
  dayBoundariesCrossed: 0,
});
stateFile.writeSubconsciousStateAtomic(FIXTURE, stateFile.makeSubconsciousState({
  schema: beforeState.schema,
  store: ingested.store,
  readability: beforeState.readability,
  settledAt: beforeState.settledAt,
}));
const afterState = stateFile.readSubconsciousState(FIXTURE);
const afterCount = afterState.store.details.length;
const written = afterState.store.details.find((detail) => detail.id === 'cog-superseded:s-self');
console.log(`READ B3 心云夹具 details ${beforeCount} → ${afterCount}；新条目=${JSON.stringify(written && { id: written.id, text: written.text })}`);
check('B3 旧版成为一条记忆（调用方写心云夹具）⇒ details +1',
  afterCount === beforeCount + 1, `前=${beforeCount} 后=${afterCount}`);
check('B3 库内文本 = 旧版原文（读数）', written !== undefined && written.text === subWrite.superseded.text
  && sha256Text(written.text) === shaOld,
  `库内=${head(written?.text ?? '（没找到）')} 期望=${head(subWrite.superseded.text)}`);

/* 静态断言：认知层四件没有记忆写入口、不 import 潜意识库／node:fs（§3 签名级只读） */
const COG_SOURCES = ['types/cognition.ts', 'core/cognition/guard.ts', 'core/cognition/index.ts',
  'core/cognition/cognition-layers.ts', 'core/cognition/xinyun-abstract.ts'];
const cogTexts = COG_SOURCES.map((relative) => ({ relative, text: fs.readFileSync(srcFile(relative), 'utf8') }));
const importHits = cogTexts.filter(({ text }) => /from\s+'[^']*(?:subconscious|node:fs)/.test(text)).map(({ relative }) => relative);
const viewBlock = cogTexts[0].text.slice(cogTexts[0].text.indexOf('export interface MemoryReadView'),
  cogTexts[0].text.indexOf('export interface MemoryReadView') + 400);
const viewWrites = ['store', 'update', 'delete', 'remove', 'write', 'append']
  .filter((method) => new RegExp(`\\b${method}\\s*\\(`).test(viewBlock));
console.log(`READ B3 认知层四件 import 潜意识库／node:fs 的件数=${importHits.length}；MemoryReadView 上的写方法=${JSON.stringify(viewWrites)}`);
check('B3 认知层没有记忆写入口（import 干净 ＋ 视图无写方法）',
  importHits.length === 0 && viewWrites.length === 0,
  `越界 import=${JSON.stringify(importHits)} 视图写方法=${JSON.stringify(viewWrites)}`);

/* 负控制：把 superseded 的 text 换成「改前原文＋空格」⇒ B3 的逐字比对必须失败 */
const ncSuperseded = await buildVariant('nc-superseded', (relative, js) => {
  if (relative !== 'core/cognition/cognition-layers.ts') return null;
  const line = 'text: previous.text,';
  if (!js.includes(line)) return null;
  return js.replace(line, 'text: `${previous.text} `,');
});
const ncResult = ncSuperseded.module.writeSubjectiveIdentity(state0,
  { id: 's-self', text: NEW_TEXT, mutability: 'stance', basis: [] }, 1793600000);
const ncSha = ncResult.superseded === null ? '(null)' : sha256Text(ncResult.superseded.text);
console.log(`READ B3 负控制 变体 sha256=${ncSha}（须 ≠ 旧版 ${shaOld.slice(0, 16)}…）`);
check('B3 负控制（变体把旧版改一个空格 ⇒ sha256 必须不等）',
  ncResult.superseded !== null && ncSha !== shaOld && ncSuperseded.applied.includes('core/cognition/cognition-layers.ts'),
  `变体 sha=${ncSha === shaOld ? '与旧版相同（比对恒绿）' : ncSha}；改动命中=${JSON.stringify(ncSuperseded.applied)}`);

/* ─────────────────── B4 第 3 层：授权可写／未授权拒并点名 ─────────────────── */
const cacheOk = layers.readMainCache(cacheAfter);
check('B4 合法调用 ⇒ 内存态可读回', cacheOk.length === 1 && cacheOk[0].id === 'c-work' && cacheOk[0].text === '记住：她今天怕冷',
  `读回=${JSON.stringify(cacheOk)}`);
const cacheNoGrant = thrown(() => layers.writeMainCache(layers.emptyMainCache(), { id: 'c-x', text: '没凭据也想记', at: 1793600003 }));
const cacheBadCaller = thrown(() => layers.writeMainCache(layers.emptyMainCache(), { id: 'c-y', text: '别人也想记', at: 1793600004 },
  { caller: 'tool:unknown', authorizedCallers: ['main'] }));
const cacheEmptyList = thrown(() => layers.writeMainCache(layers.emptyMainCache(), { id: 'c-z', text: '空名单', at: 1793600005 },
  { caller: 'main', authorizedCallers: [] }));
console.log(`READ B4 缺凭据=${JSON.stringify(cacheNoGrant?.code)} 不在名单=${JSON.stringify(cacheBadCaller?.code)} 空名单=${JSON.stringify(cacheEmptyList?.code)}`);
check('B4 缺凭据 ⇒ 拒并点名条目 id', cacheNoGrant !== null && cacheNoGrant.code === 'COG-REFUSE-CACHE-UNAUTHORIZED'
  && cacheNoGrant.message.includes('c-x'),
  `码=${cacheNoGrant?.code} 点名=${cacheNoGrant?.message?.includes('c-x')}`);
check('B4 调用方不在名单 ⇒ 拒并点名（条目 id ＋ 调用方）', cacheBadCaller !== null
  && cacheBadCaller.code === 'COG-REFUSE-CACHE-UNAUTHORIZED' && cacheBadCaller.message.includes('c-y')
  && cacheBadCaller.message.includes('tool:unknown'),
  `码=${cacheBadCaller?.code} 点名=${cacheBadCaller?.message?.includes('c-y')}`);
check('B4 名单为空 ⇒ 全拒（fail-closed，不拿「没登记」当「全允许」）', cacheEmptyList !== null
  && cacheEmptyList.code === 'COG-REFUSE-CACHE-UNAUTHORIZED' && cacheEmptyList.message.includes('c-z'),
  `码=${cacheEmptyList?.code} 点名=${cacheEmptyList?.message?.includes('c-z')}`);

/* 写入口红线：adapters/ui-api.ts 的 WRITE_ACTIONS 仍恰 5 条（本件不接宿主工具） */
const UI_API = path.join(ROOT, 'app', 'src', 'adapters', 'ui-api.ts');
const uiText = fs.readFileSync(UI_API, 'utf8');
const declMatch = uiText.match(/export const WRITE_ACTIONS[^=]*=\s*\[([^\]]*)\]/);
const writeActions = declMatch === null ? [] : [...declMatch[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
const declLine = uiText.split('\n').find((line) => line.startsWith('export const WRITE_ACTIONS')) ?? '（找不到声明行）';
console.log(`READ B4 ${declLine.trim()}`);
console.log(`READ B4 写动作=${writeActions.length} [${writeActions.join(' | ')}]`);
check('B4 写入口数量未增（WRITE_ACTIONS 仍恰 5 条，且无认知／缓存相关写入口）',
  writeActions.length === 5 && writeActions.every((name) => !/cognition|cache|cog/i.test(name)),
  `实际=${writeActions.length} [${writeActions.join(',')}]`);

/* ─────────────────── B5 第 4 层：空如实／正控制／负控制 ─────────────────── */
const emptySource = xinyun.readXinyunAbstracts({ abstracts: () => [] });
console.log(`READ B5 空源 = ${JSON.stringify(emptySource)}`);
check('B5 产品口径（空源）⇒ available:false ＋ items:[] ＋ reason 点名「心云当前不产抽象」',
  emptySource.available === false && emptySource.items.length === 0
    && typeof emptySource.reason === 'string' && emptySource.reason.includes('心云当前不产抽象'),
  `available=${emptySource.available} items=${emptySource.items.length} reason=${head(emptySource.reason)}`);
check('B5 产品常量的读数与空源逐字一致', JSON.stringify(xinyun.readXinyunAbstracts(xinyun.PRODUCT_XINYUN_ABSTRACT_SOURCE)) === JSON.stringify(emptySource),
  '产品常量与空源读数不同');

const positive = xinyun.readXinyunAbstracts({
  abstracts: () => [{ id: 'ab-1', text: '雪是孤独的（概念级抽象，夹具）' }, { id: 'ab-2', text: '他不会害我（夹具）' }],
});
console.log(`READ B5 正控制（非空源）= ${JSON.stringify(positive)}`);
check('B5 正控制（给非空源 ⇒ 必须返回条目，证明不是恒空）',
  positive.available === true && positive.items.length === 2 && positive.items[0].id === 'ab-1',
  `available=${positive.available} items=${positive.items.length}`);

const impostor = thrown(() => xinyun.readXinyunAbstracts({
  details: [{ id: 'd-1', text: '雨夜里的海（细节，不是抽象）' }],
  emergent: [{ id: 'e-1', text: '涌现（也不是抽象）' }],
}));
const noSource = thrown(() => xinyun.readXinyunAbstracts({}));
console.log(`READ B5 负控制（拿细节/涌现冒充）= ${JSON.stringify(impostor?.message && head(impostor.message, 80))}`);
console.log(`READ B5 缺注入口（空对象）= ${JSON.stringify(noSource?.message && head(noSource.message, 60))}`);
check('B5 负控制（细节／涌现冒充抽象源 ⇒ 抛并点名）', impostor !== null
  && impostor.message.includes('details') && impostor.message.includes('abstracts()'),
  `抛=${impostor !== null} 点名details=${impostor?.message?.includes('details')}`);
check('B5 缺 abstracts()（空对象）⇒ 抛并点名，不返「空」冒充', noSource !== null && noSource.message.includes('abstracts()'),
  `抛=${noSource !== null} 点名=${noSource?.message?.includes('abstracts()')}`);

/* ───────────────────── B6 边界如实：产品态没被碰 ───────────────────── */
check('B6 产品态 state.json sha256 前后相同', sha256File(PRODUCT) === productShaBefore, '产品态被改动了');
check('B6 夹具条数 = 产品条数 + 1（只写 _tmp/h108）',
  stateFile.readSubconsciousState(FIXTURE).store.details.length === beforeCount + 1,
  `夹具=${stateFile.readSubconsciousState(FIXTURE).store.details.length} 产品基线=${beforeCount}`);

if (problems.length > 0) {
  console.log(`\n**FAIL** ${problems.length} 项`);
  for (const problem of problems) console.log(` - ${problem}`);
  process.exit(1);
}
console.log(`\nH108 COGNITION 4LAYERS CHECK PASS checks=${checks}`);
