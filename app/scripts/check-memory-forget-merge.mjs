#!/usr/bin/env node
/**
 * app/scripts/check-memory-forget-merge.mjs —— 〔t2-forget-merge〕**阶段遗忘（5 天／30 天、Like／完整挂桩）＋ 周期合并** 自检
 *
 * 判据（任一 FAIL ⇒ exit 1）：`docs/memory-v2.md` §3-R7／R9／R10／R11／R16、§4、§5、§8。
 *
 * 遗忘（`core/memory/forget-stages.ts`）：
 * - F1 边界：4 天 23:59:59 未挂桩 ⇒ `kept`；**正好 5 天** ⇒ `tokens-only`（左闭）；
 * - F2 5 天档：`text` 清空、`tokens` **逐项保留**（R9）；
 * - F3 30 天档：未挂桩 ⇒ `forgotten`（不可见）；挂桩 ⇒ `tokens-only`（R10）；
 * - F4 R11 Like（未挂桩）：5 天不动、30 天只剩词元＝**按挂桩档**，`basis:'like'`，不改桩归属；
 * - F5 R7 期待闭合（`fullPeg`）：按挂桩档；
 * - F6 **不改块**：`applyForget` 前后块逐字相同、`hash` 相同、链仍通过；入参条目也不动；
 * - F7 索引 → 口径：`forgetFlagsOf` 从 `memory-index` 的 `pegs`／`marks` 推出 peg／like。
 *
 * 合并（`core/memory/merge.ts`）：
 * - M1 新块内容＝源条目按 `at` 升序**原样**拼接（`ref/at/text/tokens` 逐字；输入块内乱序也要排好）；
 * - M2 `mergedFrom` ＝源块 id（链序）；`level`／`seg`／`prevHash`／`hash`／`id` 都对；
 * - M3 **原块一字不改**：合并前后逐块 `JSON.stringify` 相同、`hash` 相同、`verifyChain` 通过；
 * - M4 不重复合并：同一粗时段再合 ⇒ `already-merged`，链不变；没有源块 ⇒ `empty`；
 * - M5 逐级合并：时段→天→周→月→年（周＝周一日期键、月＝`YYYY-MM-01`、年＝`YYYY-01-01`）；
 * - M6 读取不重复（R16 末句）：`readableBlocksOf` 只给最粗一级；
 * - M7 只往时间后面追加：合更早的粗块 ⇒ 抛（不重排链）。
 *
 * 负控制（证明判据能红）：
 * - N1 假遗忘「忽略 Like」⇒ 30 天 Like 条目变 `forgotten` ⇒ F4 的断言会红；
 * - N2 假遗忘「没有 5 天档」⇒ 5 天条目还带正文 ⇒ F2 的断言会红；
 * - N3 假遗忘「清正文连词元一起清」⇒ F2 的「tokens 保留」会红；
 * - N4 把清空后的 `text:''` 写回块 ⇒ `memoryBlockEntryOf` 抛（块里不许有空行）⇒「遗忘只在读取侧投影」成立；
 * - N5 假合并「不按 at 排序」⇒ M1 的升序／内容顺序断言会红；
 * - N6 假合并「顺手改源块一个字」⇒ M3 的原块哈希断言会红（`verifyChain` 也红）；
 * - N7 假合并「不带 mergedFrom」⇒ M2 的断言会红，M6 会重复给块。
 *
 * ## 怎么跑（不依赖 `app/dist`）
 * 本步**不许 emit 到 `app/dist`**（并行任务共用那份目录），所以自己把要测的几个 `.ts` 就地转译到
 * `_tmp/memory-forget-merge/build/`（`typescript.transpileModule`，按相对 import 递归），再 `import()`。
 * 用法：`./product/desktop/runtime/node.exe ./app/scripts/check-memory-forget-merge.mjs`
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
process.chdir(ROOT);
const OUT = path.join(ROOT, '_tmp', 'memory-forget-merge');
const BUILD = path.join(OUT, 'build');
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(BUILD, { recursive: true });
// 生成物目录自带 package.json（`type: module`）：`app/scripts/**` 的 .js 按 ESM 读，
// 而不必依赖仓库根的 package.json（本工作区根那份是空的，Node 会报 ERR_INVALID_PACKAGE_CONFIG）。
fs.writeFileSync(path.join(BUILD, 'package.json'), `${JSON.stringify({ type: 'module' }, null, 2)}\n`, 'utf8');

let pass = 0;
let fail = 0;
const check = (name, ok, detail = '') => {
  if (ok) {
    pass += 1;
    console.log(`PASS ${name}`);
  } else {
    fail += 1;
    console.log(`FAIL ${name}${detail === '' ? '' : `｜${typeof detail === 'string' ? detail : JSON.stringify(detail)}`}`);
  }
  return ok;
};
const throwsOf = (fn) => {
  try {
    fn();
    return '';
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
};
const same = (left, right) => JSON.stringify(left) === JSON.stringify(right);

/* ── 就地转译（不碰 app/dist）────────────────────────────────────────────── */

const ts = (await import(pathToFileURL(path.join(ROOT, 'app', 'node_modules', 'typescript', 'lib', 'typescript.js')).href)).default;
const SRC = path.join(ROOT, 'app', 'src');

/** 一条相对 import 的目标 ts 文件（`./x.js` → `x.ts`）。 */
function resolveImport(fromFile, spec) {
  if (!spec.startsWith('.')) return null;
  const target = path.resolve(path.dirname(fromFile), spec);
  const candidates = [target.replace(/\.js$/, '.ts'), `${target}.ts`, path.join(target, 'index.ts')];
  for (const candidate of candidates) if (fs.existsSync(candidate)) return candidate;
  throw new Error(`[check-memory-forget-merge] 找不到 ${fromFile} 里 import 的 ${spec}`);
}

/** 递归把入口文件及其相对依赖转译到 `_tmp/memory-forget-merge/build/app/src/**`。 */
const done = new Set();
function transpile(file) {
  if (done.has(file)) return;
  done.add(file);
  const source = fs.readFileSync(file, 'utf8');
  for (const match of source.matchAll(/(?:from|import)\s+['"](\.[^'"]+)['"]/gu)) {
    const dependency = resolveImport(file, match[1]);
    if (dependency !== null) transpile(dependency);
  }
  const relative = path.relative(SRC, file);
  const output = path.join(BUILD, 'app', 'src', relative.replace(/\.ts$/, '.js'));
  fs.mkdirSync(path.dirname(output), { recursive: true });
  const { outputText, diagnostics } = ts.transpileModule(source, {
    fileName: file,
    reportDiagnostics: true,
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, sourceMap: false },
  });
  if (diagnostics !== undefined && diagnostics.length > 0) {
    const text = diagnostics.map((diagnostic) => ts.flattenDiagnosticMessageText(diagnostic.messageText, ' ')).join('；');
    throw new Error(`[check-memory-forget-merge] 转译 ${relative} 失败：${text}`);
  }
  fs.writeFileSync(output, outputText, 'utf8');
}

for (const entry of ['core/memory/blockchain.ts', 'core/memory/forget-stages.ts', 'core/memory/merge.ts']) {
  transpile(path.join(SRC, entry));
}

const load = async (relative) => import(pathToFileURL(path.join(BUILD, 'app', 'src', relative)).href);
const chainMod = await load('core/memory/blockchain.js');
const forget = await load('core/memory/forget-stages.js');
const merge = await load('core/memory/merge.js');

/* ── 夹具 ───────────────────────────────────────────────────────────────── */

const at = (y, mo, d, h, mi, s = 0) => Math.floor(new Date(y, mo - 1, d, h, mi, s, 0).getTime() / 1000);
const DAY = 24 * 60 * 60;

/** 一条块内条目（块里只有 ref/at/text/tokens/level）。 */
const ENTRY = (ref, atSeconds, text, tokens = []) => Object.freeze({
  ref, at: atSeconds, text, tokens: Object.freeze(tokens), level: '时段',
});

/** 独立于被测实现的「周一日期键」预言机（不 import 被测函数，避免自证）。 */
function mondayKeyOf(dayKey) {
  const [y, m, d] = dayKey.split('-').map(Number);
  const utc = Date.UTC(y, m - 1, d);
  const back = (new Date(utc).getUTCDay() + 6) % 7;
  const when = new Date(utc - back * 86400000);
  const pad = (value) => String(value).padStart(2, '0');
  return `${when.getUTCFullYear()}-${pad(when.getUTCMonth() + 1)}-${pad(when.getUTCDate())}`;
}

/* ── 数据件：两档阀值 ───────────────────────────────────────────────────── */

const stagesFile = path.join(ROOT, 'app', 'data', 'forget-stages.json');
{
  const raw = JSON.parse(fs.readFileSync(stagesFile, 'utf8'));
  const parsed = forget.parseForgetStages(raw, 'app/data/forget-stages.json');
  check('D1 数据件两档＝5 天／30 天', parsed.fiveDaysMs === 5 * DAY * 1000 && parsed.thirtyDaysMs === 30 * DAY * 1000, parsed);
  check('D2 数据件与代码缺省快照逐项同值（两份不走样）', same(parsed, forget.FORGET_THRESHOLDS_DEFAULTS), {
    file: parsed, code: forget.FORGET_THRESHOLDS_DEFAULTS,
  });
  check('D3 取料口读到的就是数据件（loadForgetStages）', same(forget.loadForgetStages(stagesFile), parsed));
  check('D4 负控制：kind 不对 ⇒ 抛', /kind/u.test(throwsOf(() => forget.parseForgetStages({ ...raw, kind: 'forget-ddl' }))),
    throwsOf(() => forget.parseForgetStages({ ...raw, kind: 'forget-ddl' })));
  check('D5 负控制：5 天 ≥ 30 天 ⇒ 抛（不夹取、不兜底）',
    /5 天 < 30 天/u.test(throwsOf(() => forget.parseForgetStages({
      kind: 'forget-stages', params: { fiveDaysMs: 30 * DAY * 1000, thirtyDaysMs: 5 * DAY * 1000 },
    }))),
    throwsOf(() => forget.parseForgetStages({
      kind: 'forget-stages', params: { fiveDaysMs: 30 * DAY * 1000, thirtyDaysMs: 5 * DAY * 1000 },
    })));
}

/* ── 遗忘：每档边界 ─────────────────────────────────────────────────────── */

const created = at(2026, 11, 29, 22, 5, 0);
const tokens = ['困了', '醒着'];
const sample = ENTRY(`raw#2026-11-29#睡前#1`, created, '用户：我困了，你还醒着吗', tokens);
const ageOf = (ms) => created + Math.floor(ms / 1000);

{
  const kept = forget.applyForget(ageOf(5 * DAY * 1000 - 1000), sample, {});
  check('F1 4 天 23:59:59 未挂桩 ⇒ kept（正文还在）',
    kept.stage === 'kept' && kept.visible === true && kept.text === sample.text, kept);

  const boundary = forget.applyForget(ageOf(5 * DAY * 1000), sample, {});
  check('F1 正好 5 天未挂桩 ⇒ tokens-only（边界左闭：进档）',
    boundary.stage === 'tokens-only' && boundary.visible === true, boundary);

  const after = forget.applyForget(ageOf(5 * DAY * 1000 + 1000), sample, {});
  check('F1 5 天 +1 秒未挂桩 ⇒ tokens-only', after.stage === 'tokens-only', after.stage);

  check('F2 5 天档：text 清空', boundary.text === '', boundary.text);
  check('F2 5 天档：tokens 逐项保留（R9「tokens 保留」）',
    same(boundary.tokens, tokens) && boundary.tokens.length === 2, boundary.tokens);
  check('F2 5 天档：ref/at/level 原样（只是投影，不改身份）',
    boundary.ref === sample.ref && boundary.at === sample.at && boundary.level === sample.level, boundary);

  const day29 = forget.applyForget(ageOf(29 * DAY * 1000), sample, {});
  check('F3 29 天未挂桩 ⇒ 仍 tokens-only（没到 30 天不清零）', day29.stage === 'tokens-only' && day29.visible, day29.stage);

  const day30 = forget.applyForget(ageOf(30 * DAY * 1000), sample, {});
  check('F3 正好 30 天未挂桩 ⇒ forgotten（完全遗忘，不可见）',
    day30.stage === 'forgotten' && day30.visible === false && day30.text === '', day30);
  check('F3 完全遗忘也留着词元（唯一残留，供回溯核对）',
    same(day30.tokens, tokens) && day30.tokens.length === 2, day30.tokens);

  const pegged30 = forget.applyForget(ageOf(30 * DAY * 1000), sample, { peg: true });
  check('F3 30 天挂桩 ⇒ tokens-only（R10「挂桩 → 只剩重要词元」）',
    pegged30.stage === 'tokens-only' && pegged30.basis === 'pegged' && pegged30.text === '' && pegged30.visible, pegged30);
  const pegged5 = forget.applyForget(ageOf(5 * DAY * 1000), sample, { peg: true });
  check('F3 5 天挂桩 ⇒ kept（挂桩档 5 天不动）', pegged5.stage === 'kept' && pegged5.text === sample.text, pegged5.stage);

  const like30 = forget.applyForget(ageOf(30 * DAY * 1000), sample, { like: true });
  check('F4 R11 Like（未挂桩）30 天 ⇒ tokens-only（按挂桩档）',
    like30.stage === 'tokens-only' && like30.basis === 'like' && like30.text === '' && like30.visible, like30);
  const like5 = forget.applyForget(ageOf(5 * DAY * 1000), sample, { like: true });
  check('F4 R11 Like（未挂桩）5 天 ⇒ kept（展示／遗忘按挂桩，不提前清正文）',
    like5.stage === 'kept' && like5.text === sample.text, like5);
  check('F4 Like 不改桩归属：判定不含桩信息，只给 basis 读数',
    like30.basis === 'like' && !Object.keys(like30).some((key) => /peg|topic/u.test(key)), Object.keys(like30));

  const full30 = forget.applyForget(ageOf(30 * DAY * 1000), sample, { fullPeg: true });
  check('F5 R7 期待闭合（fullPeg）30 天 ⇒ tokens-only（完整按挂桩）',
    full30.stage === 'tokens-only' && full30.basis === 'full-peg' && full30.visible, full30);
  const full5 = forget.applyForget(ageOf(5 * DAY * 1000), sample, { fullPeg: true });
  check('F5 R7 期待闭合 5 天 ⇒ kept', full5.stage === 'kept', full5.stage);

  const everything = forget.applyForget(ageOf(365 * DAY * 1000), sample, { peg: true, like: true, fullPeg: true });
  check('F5 三条依据同时在、一年后仍只到 tokens-only（没有第四档）',
    everything.stage === 'tokens-only' && everything.visible, everything);
}

/* ── 遗忘：不改块、不改入参 ─────────────────────────────────────────────── */

{
  const chain = chainMod.buildChainOf([{
    seg: '2026-11-29#睡前',
    level: '时段',
    entries: [sample, ENTRY('raw#2026-11-29#睡前#2', created + 60, '角色：醒着。', ['醒着'])],
  }]);
  const before = JSON.stringify(chain);
  const blockHashBefore = chain[0].hash;
  const entryBefore = JSON.stringify(chain[0].entries[0]);
  const forgotten = forget.applyForget(ageOf(30 * DAY * 1000), chain[0].entries[0], {});
  const projected = forget.applyForget(created + 5 * DAY + 60, chain[0].entries[1], {});
  check('F6 遗忘是投影：算完块逐字没变', JSON.stringify(chain) === before, '块被改了');
  check('F6 遗忘是投影：块 hash 前后相同', chain[0].hash === blockHashBefore, { blockHashBefore, after: chain[0].hash });
  check('F6 遗忘是投影：入参条目逐字没变', JSON.stringify(chain[0].entries[0]) === entryBefore, chain[0].entries[0]);
  check('F6 遗忘后链仍通过校验', chainMod.verifyChain(chain).ok === true, chainMod.verifyChain(chain).red);
  check('F6 投影与块是两回事：块里正文还在，投影里已清空',
    chain[0].entries[0].text === sample.text && forgotten.text === '', { block: chain[0].entries[0].text, projection: forgotten.text });
  check('F6 投影条目带档位读数（stage/visible/ageMs）',
    typeof forgotten.ageMs === 'number' && forgotten.ageMs === 30 * DAY * 1000 && projected.stage === 'tokens-only',
    { ageMs: forgotten.ageMs, stage: projected.stage });

  // N4：把清空的 text 写回块 —— 块形状根本不收空行（所以遗忘只能做投影）。
  const badDraft = {
    seg: '2026-11-30#清晨',
    level: '时段',
    entries: [{ ref: 'x#1', at: created, text: '', tokens: ['困了'], level: '时段' }],
  };
  check('N4 负控制：把空 text 写回块 ⇒ 抛「不编空行」（遗忘只能在读取侧投影）',
    /不编空行/u.test(throwsOf(() => chainMod.appendBlock(chain, badDraft))),
    throwsOf(() => chainMod.appendBlock(chain, badDraft)));
}

/* ── 遗忘：索引 → 口径 ──────────────────────────────────────────────────── */

{
  const indexEntry = (pegs, marks) => ({ ref: 'r', pegs, emotion: 0, marks, recallCount: 0, chainRefs: [] });
  const plain = forget.forgetFlagsOf(indexEntry([], []));
  check('F7 无桩无标 ⇒ peg:false／like:false', plain.peg === false && plain.like === false, plain);
  const pegged = forget.forgetFlagsOf(indexEntry(['F01-P1'], []));
  check('F7 索引里有桩 ⇒ peg:true', pegged.peg === true && pegged.like === false, pegged);
  const liked = forget.forgetFlagsOf(indexEntry([], ['like']));
  check('F7 索引里有 like ⇒ like:true（R11 只影响展示与遗忘）', liked.like === true && liked.peg === false, liked);
  const disliked = forget.forgetFlagsOf(indexEntry([], ['dislike']));
  check('F7 Dislike 只做展示标记、不改保留档 ⇒ like:false', disliked.like === false, disliked);
  const full = forget.forgetFlagsOf(indexEntry([], []), { fullPeg: true });
  check('F7 期待链闭合由调用方给（fullPeg:true）', full.fullPeg === true, full);

  const liked30 = forget.applyForget(ageOf(30 * DAY * 1000), sample, liked);
  check('F7 索引口径直通遗忘：like 条目 30 天 ⇒ tokens-only', liked30.stage === 'tokens-only', liked30.stage);
}

/* ── 负控制：假实现必须让上面的断言变红 ─────────────────────────────────── */

{
  /** 假遗忘 1：忽略 Like（R11 作废版）。 */
  const fakeIgnoreLike = (now, entry) => forget.applyForget(now, entry, {});
  const fakeLike30 = fakeIgnoreLike(ageOf(30 * DAY * 1000), sample);
  check('N1 负控制：忽略 Like 的假实现 ⇒ 30 天 Like 条目变 forgotten ⇒ F4 会红',
    fakeLike30.stage === 'forgotten' && forget.applyForget(ageOf(30 * DAY * 1000), sample, { like: true }).stage === 'tokens-only',
    fakeLike30.stage);

  /** 假遗忘 2：没有 5 天档（退化实现：只按 30 天清、5 天不动）。 */
  const fakeNoFiveDay = (entry) => ({ stage: 'kept', text: entry.text, tokens: [...entry.tokens] });
  const fake5 = fakeNoFiveDay(sample);
  check('N2 负控制：没有 5 天档的假实现 ⇒ 5 天条目还带正文 ⇒ F2 会红',
    fake5.text === sample.text && forget.applyForget(ageOf(5 * DAY * 1000), sample, {}).text === '',
    fake5.text);

  /** 假遗忘 3：清正文时把词元一起清（丢词元）。 */
  const fakeDropTokens = { ...forget.applyForget(ageOf(5 * DAY * 1000), sample, {}), tokens: [] };
  check('N3 负控制：清正文连词元一起清的假实现 ⇒ F2「tokens 保留」会红',
    fakeDropTokens.tokens.length === 0 && forget.applyForget(ageOf(5 * DAY * 1000), sample, {}).tokens.length === 2,
    fakeDropTokens.tokens);
}

/* ── 合并夹具：五个时段块（其中一块条目乱序、跨三天、跨两周）───────────── */

const t = {
  a1: at(2026, 11, 29, 10, 0, 0),
  a2: at(2026, 11, 29, 12, 0, 0),
  b1: at(2026, 11, 29, 15, 0, 0),
  c1: at(2026, 11, 29, 19, 0, 0),
  c2: at(2026, 11, 29, 20, 0, 0),
  d1: at(2026, 11, 30, 10, 0, 0),
  e1: at(2026, 12, 1, 10, 0, 0),
};
const chain0 = chainMod.buildChainOf([
  {
    seg: '2026-11-29#上午', level: '时段',
    entries: [ENTRY('raw#2026-11-29#上午#1', t.a1, '用户：早安', ['早安']), ENTRY('raw#2026-11-29#上午#2', t.a2, '角色：早。', ['早'])],
  },
  {
    seg: '2026-11-29#下午', level: '时段',
    entries: [ENTRY('raw#2026-11-29#下午#1', t.b1, '用户：下午好', ['下午'])],
  },
  {
    // 块内条目乱序（at 递减）：合并必须按 at 排，而不是照抄块内顺序。
    seg: '2026-11-29#晚上', level: '时段',
    entries: [ENTRY('raw#2026-11-29#晚上#2', t.c2, '角色：晚安。', ['晚安']), ENTRY('raw#2026-11-29#晚上#1', t.c1, '用户：晚安', ['晚安'])],
  },
  {
    seg: '2026-11-30#上午', level: '时段',
    entries: [ENTRY('raw#2026-11-30#上午#1', t.d1, '用户：又是新的一天', ['新的一天'])],
  },
  {
    seg: '2026-12-01#上午', level: '时段',
    entries: [ENTRY('raw#2026-12-01#上午#1', t.e1, '用户：十二月了', ['十二月'])],
  },
]);
const chainJson0 = JSON.stringify(chain0);

/* ── M1／M2／M3：时段 → 天 ─────────────────────────────────────────────── */

let dayMerge = null;
{
  check('M0 夹具：五块链通过校验', chainMod.verifyChain(chain0).ok === true, chainMod.verifyChain(chain0).red);
  const merged = merge.mergeBlocks(chain0, '天', { seg: '2026-11-29' });
  dayMerge = merged;
  check('M1 落块（reason 为空）', merged.reason === '' && merged.block !== null, merged.reason);
  const block = merged.block;
  check('M1 目标：level＝天、seg＝日键', block.level === '天' && block.seg === '2026-11-29', { level: block.level, seg: block.seg });
  check('M1 源块＝当天三个时段块（不多不少）',
    merged.blockIds.length === 3
    && merged.blockIds.join('｜') === [chain0[0].id, chain0[1].id, chain0[2].id].join('｜'), merged.blockIds);

  const sourceEntries = [chain0[0], chain0[1], chain0[2]].flatMap((item) => item.entries);
  const expectedOrder = [...sourceEntries].sort((left, right) => left.at - right.at).map((entry) => entry.ref);
  check('M1 条目按 at 升序拼接（块内乱序也排好）',
    block.entries.map((entry) => entry.ref).join('｜') === expectedOrder.join('｜'),
    { got: block.entries.map((entry) => entry.ref), expected: expectedOrder });
  check('M1 条目 at 升序（读数 ordered）',
    merged.ordered === true && block.entries.every((entry, index) => index === 0 || entry.at >= block.entries[index - 1].at),
    block.entries.map((entry) => entry.at));
  check('M1 条数＝源条目之和（不摘要、不丢条）', block.entries.length === sourceEntries.length,
    { got: block.entries.length, expected: sourceEntries.length });

  const contentOf = (entry) => ({ ref: entry.ref, at: entry.at, text: entry.text, tokens: [...entry.tokens] });
  const sourceContent = [...sourceEntries].sort((left, right) => left.at - right.at).map(contentOf);
  check('M1 内容逐字照抄（ref/at/text/tokens 四项；不摘要、不改写）',
    same(block.entries.map(contentOf), sourceContent), { got: block.entries.map(contentOf), expected: sourceContent });
  check('M1 条目层级随块（level 改盖成新块层级，内容不动）',
    block.entries.every((entry) => entry.level === '天'), block.entries.map((entry) => entry.level));

  check('M2 mergedFrom＝源块 id（链序）',
    same(block.mergedFrom, [chain0[0].id, chain0[1].id, chain0[2].id]) && same(merged.blockIds, block.mergedFrom),
    block.mergedFrom);
  check('M2 prevHash＝原链尾 hash（接在链尾，不插在中间）',
    block.prevHash === chain0[chain0.length - 1].hash, { prevHash: block.prevHash, tail: chain0[chain0.length - 1].hash });
  check('M2 id＝`blk:`＋hash 前 16 位', block.id === `blk:${block.hash.slice(0, 16)}`, block.id);
  check('M2 hash＝重算值（块体一致）',
    block.hash === chainMod.memoryBlockHashOf({
      level: block.level, seg: block.seg, entries: block.entries, mergedFrom: block.mergedFrom, prevHash: block.prevHash,
    }));
  check('M2 新链＝原链 + 1 块，顺序不变', merged.chain.length === chain0.length + 1
    && same(merged.chain.slice(0, chain0.length), chain0), merged.chain.length);

  check('M3 原块一字不改：入参链逐字相同', JSON.stringify(chain0) === chainJson0, '入参链被改了');
  check('M3 原块一字不改：源块 hash 全没变',
    merged.sources.every((source, index) => source.hash === chain0[index].hash), merged.sources.map((item) => item.hash));
  check('M3 合并后整条链仍通过校验（断链／改字都会红）',
    chainMod.verifyChain(merged.chain).ok === true, chainMod.verifyChain(merged.chain).red);
}

/* ── M4：不重复合并、空组 ──────────────────────────────────────────────── */

{
  const again = merge.mergeBlocks(dayMerge.chain, '天', { seg: '2026-11-29' });
  check('M4 同一粗时段再合 ⇒ already-merged，链原样', again.reason === 'already-merged' && again.block === null
    && same(again.chain, dayMerge.chain), again.reason);
  const empty = merge.mergeBlocks(dayMerge.chain, '天', { seg: '2026-10-01' });
  check('M4 没有源块 ⇒ empty，不落块', empty.reason === 'empty' && empty.block === null && empty.entryCount === 0, empty.reason);
  const leftover = merge.mergeBlocks(dayMerge.chain, '天');
  check('M4 已合过的源块不再参与下一轮（不双吃）：省略 seg ⇒ 默认取链序最后一个源块的日键',
    leftover.blockIds.join('｜') === [chain0[4].id].join('｜'), leftover.blockIds);
}

/* ── M5：逐级合并 时段→天→周→月→年 ────────────────────────────────────── */

let weekMerge = null;
let monthMerge = null;
{
  const day30 = merge.mergeBlocks(dayMerge.chain, '天', { seg: '2026-11-30' });
  const day01 = merge.mergeBlocks(day30.chain, '天', { seg: '2026-12-01' });
  check('M5 天：11-30 与 12-01 各落一块', day30.block !== null && day01.block !== null
    && day01.chain.length === dayMerge.chain.length + 2, day01.chain.length);
  check('M5 天块 seg 递增（同层级只往时间后面追加）',
    dayMerge.chain[dayMerge.chain.length - 1].seg === '2026-11-29'
    && day30.block.seg === '2026-11-30' && day01.block.seg === '2026-12-01',
    [dayMerge.block.seg, day30.block.seg, day01.block.seg]);

  const weekEarly = merge.mergeBlocks(day01.chain, '周', { seg: mondayKeyOf('2026-11-29') });
  weekMerge = merge.mergeBlocks(weekEarly.chain, '周');
  check('M5 周：周键＝周一日期键（11-29 是周日 ⇒ 归上一周；11-30／12-01 归下一周）',
    weekEarly.block !== null && weekEarly.block.seg === mondayKeyOf('2026-11-29')
    && weekMerge.block !== null && weekMerge.block.seg === mondayKeyOf('2026-11-30'),
    { early: weekEarly.block?.seg, late: weekMerge.block?.seg, oracle: [mondayKeyOf('2026-11-29'), mondayKeyOf('2026-11-30')] });
  check('M5 周：源块是该周的天块（不跨周抢块）',
    weekMerge.sources.length === 2
    && same(weekMerge.block.mergedFrom, [day30.block.id, day01.block.id]), weekMerge.sources.map((item) => item.seg));
  check('M5 周：条目＝两天块条目按 at 升序拼接',
    weekMerge.block.entries.map((entry) => entry.ref).join('｜')
    === [day30.block, day01.block].flatMap((item) => item.entries).sort((left, right) => left.at - right.at)
      .map((entry) => entry.ref).join('｜'),
    weekMerge.block.entries.map((entry) => entry.ref));

  // 月：省略 seg ⇒ 由源块里最后一个的粗键推（本例两块周都在 11 月）。
  monthMerge = merge.mergeBlocks(weekMerge.chain, '月');
  check('M5 月：省略 seg 由源块推 ⇒ `YYYY-MM-01`', monthMerge.block !== null && monthMerge.block.seg === '2026-11-01',
    monthMerge.block?.seg);
  check('M5 月：mergedFrom＝两个月前的周块 id',
    same(monthMerge.block.mergedFrom, [weekEarly.block.id, weekMerge.block.id]), monthMerge.block.mergedFrom);

  const yearMerge = merge.mergeBlocks(monthMerge.chain, '年');
  check('M5 年：`YYYY-01-01`，源＝月块', yearMerge.block !== null && yearMerge.block.seg === '2026-01-01'
    && same(yearMerge.block.mergedFrom, [monthMerge.block.id]), { seg: yearMerge.block?.seg });
  check('M5 逐级合并后整条链仍通过校验', chainMod.verifyChain(yearMerge.chain).ok === true,
    chainMod.verifyChain(yearMerge.chain).red);
}

/* ── M6：读取不重复 ────────────────────────────────────────────────────── */

{
  const readable = merge.readableBlocksOf(monthMerge.chain);
  check('M6 读取只给最粗一级：月块之后，天／周／时段块都不再重复给',
    readable.length === 1 && readable[0].level === '月', readable.map((block) => `${block.level}/${block.seg}`));
  const readableDays = merge.readableBlocksOf(dayMerge.chain);
  check('M6 天块掩盖它的时段块，其它时段块照常可见',
    readableDays.some((block) => block.level === '天')
    && readableDays.filter((block) => block.level === '时段').map((block) => block.seg).join('｜') === '2026-11-30#上午｜2026-12-01#上午',
    readableDays.map((block) => `${block.level}/${block.seg}`));
  check('M6 可见块之间不重复（没有块同时被更粗块吃掉）',
    readable.every((block) => !monthMerge.chain.some((other) => other.mergedFrom.includes(block.id))));
}

/* ── M7：只往时间后面追加 ──────────────────────────────────────────────── */

{
  const early = chainMod.buildChainOf([
    { seg: '2026-11-29#上午', level: '时段', entries: [ENTRY('x#1', t.a1, '用户：早', ['早'])] },
    { seg: '2026-11-30#上午', level: '时段', entries: [ENTRY('y#1', t.d1, '用户：晚一天', ['晚一天'])] },
  ]);
  const newer = merge.mergeBlocks(early, '天', { seg: '2026-11-30' });
  const stale = throwsOf(() => merge.mergeBlocks(newer.chain, '天', { seg: '2026-11-29' }));
  check('M7 合更早的粗块（链尾已有更晚的天块）⇒ 抛，不重排链', /同层级的 seg 必须严格大于/u.test(stale), stale);
}

/* ── 负控制：假合并必须让上面的断言变红 ─────────────────────────────────── */

{
  // N5：不排序（照抄链序／块内顺序）的假合并。
  const srcEntries = [chain0[0], chain0[1], chain0[2]].flatMap((item) => item.entries).map((entry) => entry.ref);
  const realRefs = dayMerge.block.entries.map((entry) => entry.ref);
  check('N5 负控制：不按 at 排序的假合并 ⇒ 顺序与真实现不同 ⇒ M1 会红',
    srcEntries.join('｜') !== realRefs.join('｜') && srcEntries.indexOf('raw#2026-11-29#晚上#2') < srcEntries.indexOf('raw#2026-11-29#晚上#1'),
    { fake: srcEntries, real: realRefs });

  // N6：假合并「顺手改源块一个字」。
  const tampered = JSON.parse(JSON.stringify(dayMerge.chain));
  tampered[0].entries[0].text = `${tampered[0].entries[0].text}（改过）`;
  check('N6 负控制：顺手改源块一个字 ⇒ 原块 hash／链校验必红 ⇒ M3 会红',
    tampered[0].entries[0].text !== chain0[0].entries[0].text
    && JSON.stringify(tampered.slice(0, chain0.length)) !== chainJson0
    && chainMod.verifyChain(tampered).ok === false, chainMod.verifyChain(tampered).red.slice(0, 1));

  // N7：假合并「不带 mergedFrom」。
  const noMergeFrom = { ...dayMerge.block, mergedFrom: [] };
  const readableFake = merge.readableBlocksOf([...dayMerge.chain.slice(0, -1), noMergeFrom]);
  check('N7 负控制：不带 mergedFrom 的假合并 ⇒ 读取会把源块再给一遍（重复）⇒ M2／M6 会红',
    same(noMergeFrom.mergedFrom, []) && readableFake.length > merge.readableBlocksOf(dayMerge.chain).length,
    { fakeReadable: readableFake.length, realReadable: merge.readableBlocksOf(dayMerge.chain).length });
}

/* ── 证据 ───────────────────────────────────────────────────────────────── */

{
  const evidence = {
    forgetThresholds: forget.FORGET_THRESHOLDS_DEFAULTS,
    forget: {
      entry: sample,
      fiveDays: forget.applyForget(ageOf(5 * DAY * 1000), sample, {}),
      thirtyDaysUnpegged: forget.applyForget(ageOf(30 * DAY * 1000), sample, {}),
      thirtyDaysPegged: forget.applyForget(ageOf(30 * DAY * 1000), sample, { peg: true }),
      thirtyDaysLike: forget.applyForget(ageOf(30 * DAY * 1000), sample, { like: true }),
      thirtyDaysFullPeg: forget.applyForget(ageOf(30 * DAY * 1000), sample, { fullPeg: true }),
    },
    merge: {
      sourceChain: chain0.map((block) => ({ id: block.id, level: block.level, seg: block.seg, hash: block.hash })),
      day: dayMerge.block,
      week: weekMerge === null ? null : weekMerge.block,
      month: monthMerge === null ? null : monthMerge.block,
      readableAtMonth: merge.readableBlocksOf(monthMerge.chain).map((block) => `${block.level}/${block.seg}`),
    },
    verification: chainMod.verifyChain(monthMerge.chain),
  };
  fs.writeFileSync(path.join(OUT, 'readings.json'), `${JSON.stringify(evidence, null, 2)}\n`, 'utf8');
}

console.log('');
console.log(`阶段遗忘／周期合并 自检：${pass}/${pass + fail} PASS`);
console.log('证据：_tmp/memory-forget-merge/readings.json');
process.exitCode = fail === 0 ? 0 : 1;
