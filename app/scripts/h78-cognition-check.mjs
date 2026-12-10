#!/usr/bin/env node
/**
 * app/scripts/h78-cognition-check.mjs —— **H78 认知层结构与权限**的判据件（单进程；末行 `COGNITION PASS`／`COGNITION FAIL`）
 *
 * ## 判据（全部可跑；任一红 ⇒ exit 1）
 * - **C1 切当前引用不动记忆实体**：同一 `MemoryReadView` 上 `selectCurrent` 前后，记忆侧指纹
 *   （`id+text` 的 sha256）**逐字相同**，而 `readCognition().current` 变了。
 * - **C2 交集只存一份**：① 认知侧序列化文本中**不含**记忆 `text` 原文；② 改记忆侧 `text` ⇒
 *   `resolveCurrent` 的读数**跟着变**（读穿，无副本）。
 * - **C3 写交集条目 ⇒ 必须拒并点名**：抛 `COG-REFUSE-INTERSECTION-WRITE`，message 含该条目 id。
 * - **C4 客观档写 ⇒ 必须拒并点名**：抛 `COG-REFUSE-OBJECTIVE-WRITE`；`belief` 档缺 `basisVersion`
 *   或未严格递增 ⇒ 抛 `COG-REFUSE-BELIEF-SLOW-CHANGE`（该档判据属团队构造，见 spec §4）。
 * - **C5 不接链**：`app/src` 内**引用**认知件（import 说明符指向 `cognition/index.js`／
 *   `cognition/guard.js`／`types/cognition.js`，或直接 import 三个冻结函数名）的文件数＝0（除本单三件）；
 *   三件不 import `cli`／`adapters`／`selfcheck`／`verify`。
 *   ⚠️ 判"引用"而非"含子串"：仓内**既有**一处同串标识符 `mem_self_cognition_limit`
 *   （`app/src/core/compile/param-ranges-derived.ts:212`，参数表的一行 id，与本层无关）——
 *   按子串判会把它误报成越界。本件**同时打印**子串命中数作读数（只报不判红）。
 * - **C6 规格↔代码对账**：`team/spec-cognition.md` 与三份产物的源码里，冻结名／错误码／枚举**逐字存在**。
 *
 * ## 负控制（每次运行都跑；任一 NC 不"真红" ⇒ 判据无效 ⇒ 整件 FAIL）
 * - **NC1**：改一条记忆 `text` 后重算指纹 ⇒ 必须**与改前不同**（证明指纹真能抓到实体变化，C1 不是恒绿）。
 * - **NC2**：在 `_tmp/h78/**` 副本上把交集分支改成放行 ⇒ 同一调用**必须不再抛**（证明 C3 的红来自那一行）。
 * - **NC3**：同样把 `objective` 分支改成放行 ⇒ **必须不再抛**（证明 C4 的红来自那一行）。
 * - **NC4**：对一棵"故意 import 认知件"的假树跑 C5 的扫描函数 ⇒ 必须**数到 1**（证明扫描不是空转）。
 *
 * ## 为什么不 import `app/dist`
 * 本判据件用 TypeScript 编译器 API **在内存里转译** `app/src` 三件，产物落 `_tmp/h78/build/**`，
 * 再从那里 import。理由：`app/dist/**` 是共享产物（多卡共用、`tsc` 不清 outDir），本单**不写**它。
 * 代价（如实登记）：判据验的是"源树经 TS 编译器转译后的行为"，不是 `app/dist` 里的字节。
 *
 * ## 写盘纪律
 * 只写 `_tmp/h78/**`（工作区根下）；**不写** `app/dist/**`、`app/runtime/**`、`app/data/**`，不改被检件。
 * 用法：`node app/scripts/h78-cognition-check.mjs`（cwd 任意；路径由脚本自身位置推出）
 * 退出码：0＝全绿；1＝任一条红或任一负控制无效。
 */
import { mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const APP = join(ROOT, 'app');
const SRC = join(APP, 'src');
const TMP = join(ROOT, '_tmp', 'h78');
const SPEC = join(ROOT, 'team', 'spec-cognition.md');
const SOURCES = ['types/cognition.ts', 'core/cognition/guard.ts', 'core/cognition/index.ts'];

const results = [];
const check = (name, ok, reading) => {
  results.push({ name, ok: Boolean(ok), reading });
  console.log(`${ok ? 'PASS' : '**FAIL**'} ${name} —— ${reading}`);
};
const nc = (name, ok, reading) => {
  results.push({ name, ok: Boolean(ok), reading });
  console.log(`${ok ? 'PASS' : '**FAIL**'} ${name}（负控制）—— ${reading}`);
};

/* ── 转译到 _tmp（每个变体一棵独立树；被检源文件一律只读） ───────────────── */
const render = (relative, overrides = {}) => {
  const text = overrides[relative] ?? readFileSync(join(SRC, relative), 'utf8');
  return ts.transpileModule(text, {
    fileName: join(SRC, relative),
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  }).outputText;
};

let variantSeq = 0;
async function buildVariant(overrides = {}) {
  const dir = join(TMP, 'build', `v${variantSeq++}`);
  rmSync(dir, { recursive: true, force: true });
  for (const relative of SOURCES) {
    const target = join(dir, relative.replace(/\.ts$/, '.js'));
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, render(relative, overrides), 'utf8');
  }
  return import(pathToFileURL(join(dir, 'core', 'cognition', 'index.js')).href);
}

const cog = await buildVariant();

/* ── 夹具（全部为本单输入，非产品数值） ─────────────────────────────────── */
const makeView = (entries) => {
  const store = new Map(entries.map((entry) => [entry.id, { id: entry.id, text: entry.text }]));
  return {
    get: (id) => (store.has(id) ? { ...store.get(id) } : null),
    ids: () => [...store.keys()],
    /** 夹具专用写入口（**只判据件有**；认知层拿到的是不带它的只读视图）。 */
    __setText: (id, text) => { store.set(id, { id, text }); },
  };
};
const fingerprint = (view) => createHash('sha256')
  .update(view.ids().slice().sort().map((id) => `${id}\u0000${view.get(id).text}`).join('\u0001'))
  .digest('hex');

const MEM = [
  { id: 'm-rain-smell', text: '雨天土腥味的记忆原文（记忆侧唯一一份）' },
  { id: 'm-kitchen', text: '厨房里那只旧搪瓷杯' },
];
const view = makeView(MEM);
const selections = [
  { id: 'i-rain-smell', memoryId: 'm-rain-smell', role: 'detail' },
  { id: 'i-kitchen', memoryId: 'm-kitchen', role: 'concept' },
];
const baseState = {
  statements: [
    { id: 's-rule', text: '不替别人做决定', mutability: 'stance', basis: [] },
    { id: 's-archive', text: '我是安静的', mutability: 'objective', basis: ['m-kitchen'] },
    { id: 's-belief', text: '她会留下来', mutability: 'belief', basis: ['m-rain-smell'], basisVersion: 2 },
  ],
  selections,
  current: {},
};
const refusal = async (fn) => {
  try {
    await fn();
    return { threw: false };
  } catch (error) {
    return { threw: true, code: error.code, name: error.name, message: String(error.message) };
  }
};

/* ── C1 切当前引用不动记忆实体 ───────────────────────────────────────────── */
const before1 = fingerprint(view);
const stateAfterSelect = cog.selectCurrent(baseState, 'slot-scent', 'i-rain-smell', view);
const after1 = fingerprint(view);
const reading1 = cog.readCognition(stateAfterSelect);
check('C1 切当前引用不动记忆实体',
  before1 === after1 && reading1.current['slot-scent'] === 'i-rain-smell' && Object.keys(baseState.current).length === 0,
  `指纹前=${before1.slice(0, 16)} 后=${after1.slice(0, 16)} 同=${before1 === after1}；current['slot-scent']=${reading1.current['slot-scent']}；原状态 current 仍是 ${Object.keys(baseState.current).length} 键`);

/* ── C2 交集只存一份（无副本 ＋ 读穿） ─────────────────────────────────── */
const serialized = JSON.stringify(cog.readCognition(stateAfterSelect));
const leaked = MEM.filter((entry) => serialized.includes(entry.text)).map((entry) => entry.id);
const resolvedBefore = cog.resolveCurrent(stateAfterSelect, view, 'slot-scent');
const NEW_TEXT = '雨天土腥味的记忆原文（记忆侧改过一次）';
view.__setText('m-rain-smell', NEW_TEXT);
const resolvedAfter = cog.resolveCurrent(stateAfterSelect, view, 'slot-scent');
const serializedAfter = JSON.stringify(cog.readCognition(stateAfterSelect));
check('C2 交集只存一份（无副本＋读穿）',
  leaked.length === 0 && resolvedBefore.text !== NEW_TEXT && resolvedAfter.text === NEW_TEXT
    && !serializedAfter.includes(NEW_TEXT),
  `认知侧序列化文本含记忆原文的条数=${leaked.length}；读穿前=${resolvedBefore.text.slice(0, 8)}… 读穿后=${resolvedAfter.text.slice(0, 8)}… 跟着变=${resolvedAfter.text === NEW_TEXT}；改后序列化仍不含原文=${!serializedAfter.includes(NEW_TEXT)}`);

/* ── C3 写交集条目 ⇒ 必须拒并点名 ──────────────────────────────────────── */
const c3 = await refusal(() => cog.writeCognitionUnique(baseState, {
  id: 'i-rain-smell', text: '偷偷把交集内容写到认知侧', mutability: 'stance', basis: [],
}));
check('C3 写交集条目 ⇒ 拒并点名',
  c3.threw && c3.code === 'COG-REFUSE-INTERSECTION-WRITE' && c3.message.includes('i-rain-smell'),
  `抛=${c3.threw} 码=${c3.code} 点名 id=${c3.message?.includes('i-rain-smell')} 原文=${(c3.message ?? '').slice(0, 62)}…`);

/* ── C4 客观档写 ⇒ 必须拒；belief 缺证据/不递增 ⇒ 必须拒 ───────────────── */
const c4objective = await refusal(() => cog.writeCognitionUnique(baseState, {
  id: 's-archive', text: '改一改档案给的初始认知', mutability: 'objective', basis: ['m-kitchen'],
}));
const c4beliefMissing = await refusal(() => cog.writeCognitionUnique(baseState, {
  id: 's-belief', text: '她会留下来（没有版本证据）', mutability: 'belief', basis: ['m-rain-smell'],
}));
const c4beliefFlat = await refusal(() => cog.writeCognitionUnique(baseState, {
  id: 's-belief', text: '她会留下来（版本没涨）', mutability: 'belief', basis: ['m-rain-smell'], basisVersion: 2,
}));
const c4stance = await refusal(() => cog.writeCognitionUnique(baseState, {
  id: 's-rule', text: '不替别人做决定（措辞改了）', mutability: 'stance', basis: [],
}));
check('C4 客观档写 ⇒ 拒并点名（belief 缺证据／不递增 ⇒ 拒）',
  c4objective.threw && c4objective.code === 'COG-REFUSE-OBJECTIVE-WRITE' && c4objective.message.includes('s-archive')
    && c4beliefMissing.threw && c4beliefMissing.code === 'COG-REFUSE-BELIEF-SLOW-CHANGE'
    && c4beliefFlat.threw && c4beliefFlat.code === 'COG-REFUSE-BELIEF-SLOW-CHANGE'
    && c4stance.threw === false,
  `objective:码=${c4objective.code} 点名=${c4objective.message?.includes('s-archive')}；belief 缺版本:码=${c4beliefMissing.code}；belief 不递增:码=${c4beliefFlat.code}；stance 可写=${c4stance.threw === false}`);

/* ── C5 不接链 ──────────────────────────────────────────────────────────── */
const OWN = new Set(SOURCES.map((relative) => join(SRC, relative)));
/**
 * "引用认知件"的判据（比子串严）：import 说明符指向认知三件，或直接 import 三个冻结函数名。
 * 依据：真正的接链一定有 import 路径或导出名，`mem_self_cognition_limit` 这类 id 不会有两者。
 */
const IMPORTS_COGNITION = /from\s+'[^']*(?:types\/cognition\.js|cognition\/(?:index|guard)\.js)'|import\s*\{[^}]*\b(?:readCognition|writeCognitionUnique|selectCurrent)\b/;
const walk = (dir, out = []) => {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, out);
    else if (name.endsWith('.ts')) out.push(path);
  }
  return out;
};
const scanReferences = (rootDir, own) => walk(rootDir)
  .filter((path) => !own.has(path))
  .filter((path) => IMPORTS_COGNITION.test(readFileSync(path, 'utf8')))
  .map((path) => path.slice(rootDir.length + 1));
const refs = scanReferences(SRC, OWN);
/** 更宽的口径（`DF-014`：报"没有"必须换宽模式复核并写下模式原文）——只报读数、不判红。 */
const WIDE = /cognition/i;
const wideHits = walk(SRC)
  .filter((path) => !OWN.has(path))
  .filter((path) => WIDE.test(readFileSync(path, 'utf8')))
  .map((path) => `${path.slice(SRC.length + 1)}:${readFileSync(path, 'utf8').split('\n').findIndex((line) => WIDE.test(line)) + 1}`);
const FORBIDDEN = /from\s+'[^']*(cli|adapters|selfcheck|verify)\/[^']*'/;
const offenders = SOURCES.filter((relative) => FORBIDDEN.test(readFileSync(join(SRC, relative), 'utf8')));
check('C5 不接链（src 内零引用＋无越层 import）',
  refs.length === 0 && offenders.length === 0,
  `src 内引用认知件的文件数=${refs.length}${refs.length ? ` [${refs.join(',')}]` : ''}；三件含 cli/adapters/selfcheck/verify import 的件数=${offenders.length}；宽口径同一词命中(只报)=${wideHits.length}${wideHits.length ? ` [${wideHits.join(',')}]` : ''}`);

/* ── C6 规格↔代码对账（逐字） ───────────────────────────────────────────── */
const specText = readFileSync(SPEC, 'utf8');
const codeText = SOURCES.map((relative) => readFileSync(join(SRC, relative), 'utf8')).join('\n');
const FROZEN = [
  'COG-REFUSE-INTERSECTION-WRITE', 'COG-REFUSE-OBJECTIVE-WRITE', 'COG-REFUSE-UNKNOWN-MEMORY',
  'readCognition', 'writeCognitionUnique', 'selectCurrent',
  'CognitionStatement', 'CognitionSelection', 'CognitionCurrent', 'MemoryReadView',
  'objective', 'belief', 'stance', 'mutability', 'memoryId',
  '旧认知不搬家——它一直在记忆里',
];
const CODE_AS_LITERAL = [
  'COG-REFUSE-INTERSECTION-WRITE', 'COG-REFUSE-OBJECTIVE-WRITE', 'COG-REFUSE-UNKNOWN-MEMORY',
  'readCognition', 'writeCognitionUnique', 'selectCurrent',
  'CognitionStatement', 'CognitionSelection', 'CognitionCurrent', 'MemoryReadView',
  "'objective'", "'belief'", "'stance'",
];
const specMissing = FROZEN.filter((token) => !specText.includes(token));
const codeMissing = CODE_AS_LITERAL.filter((token) => !codeText.includes(token));
check('C6 规格↔代码对账（冻结名逐字）',
  specMissing.length === 0 && codeMissing.length === 0,
  `规格缺=${specMissing.length}${specMissing.length ? ` [${specMissing.join('|')}]` : ''}；代码缺=${codeMissing.length}${codeMissing.length ? ` [${codeMissing.join('|')}]` : ''}；核对项=${FROZEN.length + CODE_AS_LITERAL.length}`);

/* ── NC1 指纹对实体敏感（否则 C1 恒绿） ─────────────────────────────────── */
const fpBefore = fingerprint(view);
view.__setText('m-kitchen', '厨房里那只旧搪瓷杯（改）');
const fpAfter = fingerprint(view);
view.__setText('m-kitchen', MEM[1].text);
nc('NC1 记忆实体变则指纹变', fpBefore !== fpAfter,
  `改前=${fpBefore.slice(0, 16)} 改后=${fpAfter.slice(0, 16)} 不同=${fpBefore !== fpAfter}`);

/* ── NC2 交集分支放行 ⇒ C3 必须不再红 ──────────────────────────────────── */
const GATE = "if (isIntersectionEntry(entry.id, ctx.selections)) {";
const OBJ = "if (entry.mutability === 'objective') {";
const patch = (relative, needle) => {
  const text = readFileSync(join(SRC, relative), 'utf8');
  if (!text.includes(needle)) throw new Error(`NC 补丁未命中：${relative} 里找不到「${needle}」⇒ 负控制无效`);
  return text.replace(needle, 'if (false) {');
};
const cogNoGate = await buildVariant({ 'core/cognition/guard.ts': patch('core/cognition/guard.ts', GATE) });
const nc2 = await refusal(() => cogNoGate.writeCognitionUnique(baseState, {
  id: 'i-rain-smell', text: '闸门被拆后偷偷写交集', mutability: 'stance', basis: [],
}));
nc('NC2 拆掉交集闸门 ⇒ C3 判红', nc2.threw === false, `放行后抛=${nc2.threw}（真值：C3 的红来自该分支）`);

const cogNoObjective = await buildVariant({ 'core/cognition/guard.ts': patch('core/cognition/guard.ts', OBJ) });
const nc3 = await refusal(() => cogNoObjective.writeCognitionUnique(baseState, {
  id: 's-archive', text: '闸门被拆后改客观档', mutability: 'objective', basis: ['m-kitchen'],
}));
nc('NC3 拆掉客观档闸门 ⇒ C4 判红', nc3.threw === false, `放行后抛=${nc3.threw}（真值：C4 的红来自该分支）`);

/* ── NC4 扫描函数对"真引用"敏感 ─────────────────────────────────────────── */
const fake = join(TMP, 'nc4-tree');
rmSync(fake, { recursive: true, force: true });
mkdirSync(join(fake, 'core', 'cognition'), { recursive: true });
writeFileSync(join(fake, 'core', 'cognition', 'index.ts'), 'export const readCognition = 1;\n', 'utf8');
writeFileSync(join(fake, 'core', 'leak.ts'), "import { readCognition } from './cognition/index.js';\nexport const x = readCognition;\n", 'utf8');
const fakeRefs = scanReferences(fake, new Set([join(fake, 'core', 'cognition', 'index.ts')]));
nc('NC4 假树里的越界引用被数到', fakeRefs.length === 1, `扫到=${fakeRefs.length} [${fakeRefs.join(',')}]（真值：C5 的计数不是空转）`);

/* ── 收口 ───────────────────────────────────────────────────────────────── */
const failed = results.filter((row) => !row.ok);
console.log(`COGNITION 判据=${results.length} 通过=${results.length - failed.length} 红=${failed.length}`);
if (failed.length > 0) for (const row of failed) console.log(`**FAIL** ${row.name}`);
console.log(failed.length === 0 ? 'COGNITION PASS' : 'COGNITION FAIL');
process.exit(failed.length === 0 ? 0 : 1);
