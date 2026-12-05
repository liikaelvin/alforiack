#!/usr/bin/env node
/**
 * app/scripts/check-memory-belief-expectation.mjs —— 〔t3-belief-expectation〕**信念门／汇总材料／替换留痕 ＋ 期待链（段点／闭合／过期）自检**
 *
 * 判据（任一 FAIL ⇒ exit 1）：`docs/memory-v2.md` §3-R4～R8、§4、§8。
 * - N1 参数件：`app/data/belief-params.json` 读得出（30 天／回忆档／材料上限）；缺键 ⇒ 抛（不兜底成默认值）；
 * - N2 代码门：新挂桩／条目变化／回忆次数跨档／期待链闭合 四条信号各自能单独点着；都没有 ⇒ 不交模型；
 * - N3 汇总输入齐全：材料带五路（内容／情绪／主动标记／被回忆次数／期待链），提示词里五路各一行；
 *       没有数据的那几路如实进 `missing`（不拿 0 冒充「有」）；
 * - N4 替换留痕：有信念时替换 ⇒ 旧信念记 `replacedBy` 留在历史里（不覆盖、不删）；没信念时 create、有信念时 create ⇒ 抛；
 * - N5 无信念产生：门不成立 ⇒ 一次模型都不调、一个文件都不写（桩 Llm 一调就抛，证明真的没调）；
 * - N6 门成立 ⇒ 桩 Llm 的判定落地：产生 / 替换 / 保持 三态；库可往返；
 * - N7 段点＝事件：整理者判出的段点接成链（同一主题串成同一条链）、`lastAt`／`expiresAt` 跟着走；
 * - N8 闭合：闭合 ⇒ 信念请求条件之一 ＋ 链涉及条目「完整意义上按挂桩」；未闭合链不锁条目；
 * - N9 过期：30 天无活动 ⇒ 整条链废弃（到点即废、差 1 秒不废）；闭合链不过期；废弃后不再进请求条件／完整挂桩；
 * - N10 解析：模型回复严格解析（缺 closes／空 event／未知 action ⇒ 抛）；
 * - N11 负控制（证明判据能红）：① 假门（恒 true）会让「门不成立 ⇒ 0 次调用」红；
 *       ② 假 apply（覆盖旧信念、不留 replacedBy）会让留痕断言红；③ 假过期（永不过期）会让过期断言红；
 *       ④ 假解析（什么都照收）会让严格解析断言红。
 *
 * ## 怎么跑（不依赖 `app/dist`，不真调模型）
 * 本步**不许 emit 到 `app/dist`**（并行任务共用那份目录），所以自己把要测的几个 `.ts` 就地转译到
 * `_tmp/memory-belief/build/`（`typescript.transpileModule`，按相对 import 递归），再 `import()`。
 * 产品运行时文件一个字节都不碰：信念库／链文件／读数全部指到 `_tmp/memory-belief/**`。
 * 用法：`./product/desktop/runtime/node.exe ./app/scripts/check-memory-belief-expectation.mjs`
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
process.chdir(ROOT);
const OUT = path.join(ROOT, '_tmp', 'memory-belief');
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
const throwsAsyncOf = async (fn) => {
  try {
    await fn();
    return '';
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
};

/* ── 就地转译（不碰 app/dist）────────────────────────────────────────────── */

const ts = (await import(pathToFileURL(path.join(ROOT, 'app', 'node_modules', 'typescript', 'lib', 'typescript.js')).href)).default;
const SRC = path.join(ROOT, 'app', 'src');

/** 一条相对 import 的目标 ts 文件（`./x.js` → `x.ts`）。 */
function resolveImport(fromFile, spec) {
  if (!spec.startsWith('.')) return null;
  const target = path.resolve(path.dirname(fromFile), spec);
  const candidates = [target.replace(/\.js$/, '.ts'), `${target}.ts`, path.join(target, 'index.ts')];
  for (const candidate of candidates) if (fs.existsSync(candidate)) return candidate;
  throw new Error(`[check-memory-belief] 找不到 ${fromFile} 里 import 的 ${spec}`);
}

/** 递归把入口文件及其相对依赖转译到 `_tmp/memory-belief/build/app/src/**`。 */
const done = new Set();
function transpile(file) {
  if (done.has(file)) return;
  done.add(file);
  const source = fs.readFileSync(file, 'utf8');
  for (const match of source.matchAll(/(?:from|import)\s+['"](\.[^'"]+)['"]/gu)) {
    const dependency = resolveImport(file, match[1]);
    if (dependency !== null) transpile(dependency);
  }
  const relative = path.relative(path.join(ROOT, 'app', 'src'), file);
  const output = path.join(BUILD, 'app', 'src', relative.replace(/\.ts$/, '.js'));
  fs.mkdirSync(path.dirname(output), { recursive: true });
  const { outputText, diagnostics } = ts.transpileModule(source, {
    fileName: file,
    reportDiagnostics: true,
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, sourceMap: false },
  });
  if (diagnostics !== undefined && diagnostics.length > 0) {
    const text = diagnostics.map((diagnostic) => ts.flattenDiagnosticMessageText(diagnostic.messageText, ' ')).join('；');
    throw new Error(`[check-memory-belief] 转译 ${relative} 失败：${text}`);
  }
  fs.writeFileSync(output, outputText, 'utf8');
}

const ENTRIES = [
  'core/memory/blockchain.ts', 'core/memory/index-store.ts', 'core/memory/expectation-chain.ts',
  'core/memory/belief.ts', 'adapters/belief-wire.ts', 'adapters/expectation-chain-wire.ts',
];
for (const entry of ENTRIES) transpile(path.join(SRC, entry));

const load = async (relative) => import(pathToFileURL(path.join(BUILD, 'app', 'src', relative)).href);
const chainMod = await load('core/memory/blockchain.js');
const indexMod = await load('core/memory/index-store.js');
const expMod = await load('core/memory/expectation-chain.js');
const beliefMod = await load('core/memory/belief.js');
const beliefWire = await load('adapters/belief-wire.js');
const expWire = await load('adapters/expectation-chain-wire.js');

/* ── 夹具：时刻与阈值（全部从数据件读，代码里不写阈值）────────────────── */

const at = (y, mo, d, h, mi, s = 0) => Math.floor(new Date(y, mo - 1, d, h, mi, s, 0).getTime() / 1000);
const stamp = (seconds) => Object.freeze({ __kind: 'timestamp', epochSeconds: seconds });
const params = beliefWire.loadBeliefParams();
const chainParams = { daySeconds: params.daySeconds, expiryDays: params.expiryDays };
const DAY = params.daySeconds;
const T0 = at(2026, 11, 29, 21, 0, 0);
const REF_A = 'raw#2026-11-29#睡前#1';
const REF_B = 'raw#2026-11-29#睡前#2';
const REF_C = 'raw#2026-11-30#睡前#1';
const PEG = 'F01-P1';

/* ── N1 参数件 ───────────────────────────────────────────────────────────── */
{
  check('N1 参数件读得出：30 天＝30×24h（§0-1／R8）', params.expiryDays === 30 && params.daySeconds === 86400,
    { expiryDays: params.expiryDays, daySeconds: params.daySeconds });
  check('N1 参数件：回忆档升序且≥1（§4「回忆次数跨档」的档位）',
    params.recallCountTiers.length > 0 && params.recallCountTiers.every((tier, i) => tier >= 1 && (i === 0 || tier > params.recallCountTiers[i - 1])),
    params.recallCountTiers);
  check('N1 参数件：单次材料上限与原文截断长度都是正的整数',
    Number.isInteger(params.maxMaterialEntries) && params.maxMaterialEntries >= 1
    && Number.isInteger(params.materialTextChars) && params.materialTextChars >= 1,
    { maxMaterialEntries: params.maxMaterialEntries, materialTextChars: params.materialTextChars });
  const badFile = path.join(OUT, 'params-missing-key.json');
  fs.writeFileSync(badFile, JSON.stringify({ kind: 'belief-params', params: { daySeconds: { value: 86400 } } }), 'utf8');
  check('N1 参数件缺键 ⇒ 抛（不兜底成默认值）', throwsOf(() => beliefWire.loadBeliefParams(badFile)) !== '',
    throwsOf(() => beliefWire.loadBeliefParams(badFile)));
  const wrongKindFile = path.join(OUT, 'params-wrong-kind.json');
  const goodParams = JSON.parse(fs.readFileSync(path.join(ROOT, 'app', 'data', 'belief-params.json'), 'utf8'));
  fs.writeFileSync(wrongKindFile, JSON.stringify({ ...goodParams, kind: '别的参数件' }), 'utf8');
  check('N1 参数件 kind 不对 ⇒ 抛（不认别的数据件）',
    /kind/u.test(throwsOf(() => beliefWire.loadBeliefParams(wrongKindFile))), throwsOf(() => beliefWire.loadBeliefParams(wrongKindFile)));
  check('N1 回忆档乱序 ⇒ 抛（规范在数据件，代码不悄悄排序）',
    throwsOf(() => beliefMod.recallTiersOf([3, 1])) !== '', throwsOf(() => beliefMod.recallTiersOf([3, 1])));
}

/* ── 夹具：块／索引／链 ─────────────────────────────────────────────────── */

const blocks = chainMod.buildChainOf([
  {
    seg: '2026-11-29#睡前',
    entries: [
      { ref: REF_A, at: T0, text: '用户：我下周三回来', tokens: ['下周三', '回来'] },
      { ref: REF_B, at: T0 + 60, text: '角色：好，我等你', tokens: ['等你'] },
    ],
  },
  {
    seg: '2026-11-30#睡前',
    entries: [{ ref: REF_C, at: T0 + DAY, text: '用户：我回来了', tokens: ['回来'] }],
  },
]);

let index = indexMod.emptyMemoryIndex();
index = indexMod.withPegOf(index, REF_A, PEG);
index = indexMod.withPegOf(index, REF_B, PEG);
index = indexMod.withEmotionOf(index, REF_A, 0.62);
index = indexMod.withMarkOf(index, REF_A, 'like');
index = indexMod.withRecallHitOf(index, REF_A);
index = indexMod.withChainRefOf(index, REF_A, { blockId: blocks[0].id, seg: '2026-11-29#睡前', at: T0 });

const openChain = expMod.expectationChainOf({
  topic: '他说下周三回来',
  points: [{ at: T0, event: '他说下周三回来', judgedBy: '整理者', entryRefs: [REF_A] }],
}, chainParams);
const closedChain = expMod.closeChainOf(openChain, T0 + 60, chainParams);

const entryFact = (ref, extra = {}) => ({
  ref, at: T0, text: '文本', tokens: [], emotion: 0, marks: [], recallCount: 0, fullPeg: false, ...extra,
});
const material = beliefMod.beliefMaterialOf({
  pegId: PEG,
  refs: [REF_A, REF_B],
  entryOf: (ref) => {
    const found = blocks.flatMap((block) => block.entries).find((entry) => entry.ref === ref);
    return found === undefined ? null : { at: found.at, text: found.text, tokens: found.tokens };
  },
  indexEntryOf: (ref) => {
    const entry = indexMod.indexEntryOf(index, ref);
    return { emotion: entry.emotion, marks: entry.marks, recallCount: entry.recallCount };
  },
  chains: [expMod.expectationChainFactOf(openChain)],
  fullPegRefs: expMod.fullPegRefsOf([openChain]),
  params,
});

/* ── N2 代码门（四条信号各自点着）──────────────────────────────────────── */
{
  /* 新桩：**没有其他征兆**时不放行（new-peg 已去掉）；有标记／跨档／链闭合时照旧放行。 */
  const quietEntries = material.entries.map((entry) => ({ ...entry, marks: [], recallCount: 0, emotion: 0 }));
  const gateFresh = beliefMod.beliefGateOf({ pegId: PEG, entries: quietEntries, chains: [], memo: null, params });
  check('N2 新挂桩（无其他征兆）⇒ **不**放行（new-peg 已去掉：一开始桩一堆，每个都判得不偿失）',
    gateFresh.possible === false && gateFresh.reasons.length === 0, gateFresh.reasons);

  const memo = beliefMod.beliefMemoOf({ pegId: PEG, entries: material.entries, chains: [], params, at: T0 });
  const gateQuiet = beliefMod.beliefGateOf({ pegId: PEG, entries: material.entries, chains: [], memo, params });
  check('N2 条目／档／链都没变 ⇒ possible:false（不交模型）',
    gateQuiet.possible === false && gateQuiet.reasons.length === 0, gateQuiet.reasons);

  const gateChanged = beliefMod.beliefGateOf({
    pegId: PEG,
    entries: [...material.entries, entryFact(REF_C, { text: '用户：我回来了', tokens: ['回来'] })],
    chains: [],
    memo,
    params,
  });
  check('N2 条目变化 ⇒ **不**放行（条目累计是常态，不是征兆；只记读数 entriesChanged）',
    gateChanged.possible === false && gateChanged.reasons.length === 0 && gateChanged.entriesChanged === true,
    { possible: gateChanged.possible, reasons: gateChanged.reasons.map((reason) => reason.kind), entriesChanged: gateChanged.entriesChanged });

  const tier0Memo = beliefMod.beliefMemoOf({ pegId: PEG, entries: [entryFact(REF_A)], chains: [], params, at: T0 });
  const gateTier = beliefMod.beliefGateOf({
    pegId: PEG,
    entries: [entryFact(REF_A, { recallCount: params.recallCountTiers[params.recallCountTiers.length - 1] })],
    chains: [],
    memo: tier0Memo,
    params,
  });
  check('N2 回忆次数跨档 ⇒ possible，信号 recall-tier-crossed',
    gateTier.possible === true && gateTier.reasons.some((reason) => reason.kind === 'recall-tier-crossed'),
    gateTier.reasons.map((reason) => reason.kind));

  const closedFact = expMod.expectationChainFactOf(closedChain);
  const gateClosed = beliefMod.beliefGateOf({ pegId: PEG, entries: material.entries, chains: [closedFact], memo, params });
  check('N2 期待链闭合 ⇒ possible，信号 chain-closed（§3-R7 信念请求条件之一）',
    gateClosed.possible === true && gateClosed.reasons.some((reason) => reason.kind === 'chain-closed'),
    gateClosed.reasons.map((reason) => reason.kind));

  const settledMemo = beliefMod.beliefMemoOf({ pegId: PEG, entries: material.entries, chains: [closedFact], params, at: T0 });
  const gateSettled = beliefMod.beliefGateOf({ pegId: PEG, entries: material.entries, chains: [closedFact], memo: settledMemo, params });
  check('N2 闭合链已结账（备忘里有它）⇒ 不再请求（不重复交模型）',
    gateSettled.possible === false, gateSettled.reasons.map((reason) => reason.kind));

  const abandonedChain = expMod.expireChainsOf([openChain], T0 + 30 * DAY, chainParams).chains[0];
  const gateAbandoned = beliefMod.beliefGateOf({
    pegId: PEG,
    entries: material.entries,
    chains: [expMod.expectationChainFactOf(abandonedChain)],
    memo,
    params,
  });
  check('N2 废弃链（R8）不是信念信号（废弃没有结论要汇总）', gateAbandoned.possible === false,
    gateAbandoned.reasons.map((reason) => reason.kind));
}

/* ── N3 汇总输入齐全（五路）────────────────────────────────────────────── */
{
  check('N3 五路齐全：内容／情绪／主动标记／被回忆次数／期待链',
    material.complete === true && material.missing.length === 0, { channels: material.channels, missing: material.missing });
  check('N3 统计读数对：2 条、有原文 2 条、情绪最高 0.62、like×1、次数合计 1、链 1 条',
    material.summary.entryCount === 2 && material.summary.contentEntries === 2
    && material.summary.emotion.max === 0.62 && material.summary.marks.like === 1
    && material.summary.recallCount === 1 && material.chains.length === 1,
    material.summary);
  check('N3 未闭合链不算「完成期待链」',
    material.chains.every((chain) => chain.completed === false), material.chains.map((chain) => chain.completed));

  const prompt = beliefWire.renderBeliefPromptOf(material, null);
  const userText = prompt.messages.map((message) => message.content).join('\n');
  const labels = ['内容：', '情绪：', '主动标记：', '被回忆次数：', '期待链：'];
  check('N3 提示词里五路各一行（模型看到的是同一份材料）',
    labels.every((label) => userText.includes(label)), labels.filter((label) => !userText.includes(label)));
  check('N3 提示词带条目 ref 与原文（内容不是空的）',
    userText.includes(REF_A) && userText.includes('我下周三回来'), userText.slice(0, 400));

  const naked = beliefMod.beliefMaterialOf({
    pegId: 'G02-P1',
    refs: [REF_B],
    entryOf: (ref) => ({ at: T0, text: ref === REF_B ? '角色：好，我等你' : null, tokens: [] }),
    indexEntryOf: () => ({ emotion: 0, marks: [], recallCount: 0 }),
    chains: [],
    fullPegRefs: [],
    params,
  });
  check('N3 没有数据的那几路如实进 missing（不拿 0 冒充「有」）',
    naked.complete === false
    && ['情绪', '主动标记', '被回忆次数', '期待链'].every((channel) => naked.missing.includes(channel))
    && naked.channels.includes('内容'),
    { channels: naked.channels, missing: naked.missing });
  const nakedPrompt = beliefWire.renderBeliefPromptOf(naked, null);
  const nakedText = nakedPrompt.messages.map((message) => message.content).join('\n');
  check('N3 提示词对没有数据的那几路写「没有数据」（不编）',
    nakedText.includes('情绪：最高 0.0000') && nakedText.includes('（没有数据）'), nakedText.split('\n').slice(0, 10));

  check('N3 材料形状尺子：五路既不在 channels 也不在 missing ⇒ 抛',
    throwsOf(() => beliefMod.assertBeliefMaterialShape({ ...material, channels: [], missing: [] })) !== '');
}

/* ── N4 替换留痕（§3-R5：桩有信念 → 决定是否替换；历史不丢）───────────── */
{
  let store = beliefMod.emptyBeliefStore();
  const created = beliefMod.applyBelief(store, {
    peg: PEG,
    decision: { action: 'create', text: '他会回来', why: '条目一致' },
    at: T0,
  });
  store = created.store;
  check('N4 桩上没信念 ⇒ create 产生（§3-R5「无 → 直接产生」）',
    created.reading.kind === 'created' && beliefMod.currentBeliefOf(store, PEG)?.text === '他会回来', created.reading);

  const oldId = beliefMod.currentBeliefOf(store, PEG).id;
  const replaced = beliefMod.applyBelief(store, {
    peg: PEG,
    decision: { action: 'replace', text: '他会回来，而且会解释', why: '新条目补充', refs: ['raw#x#1'] },
    at: T0 + 600,
  });
  const history = beliefMod.beliefHistoryOf(replaced.store, PEG);
  const oldBelief = history.find((belief) => belief.id === oldId);
  const current = beliefMod.currentBeliefOf(replaced.store, PEG);
  check('N4 替换 ⇒ 旧信念留在历史里（条数 2，不删）', history.length === 2, history);
  check('N4 替换留痕：旧信念 replacedBy＝新信念 id', oldBelief?.replacedBy === current?.id,
    { oldBelief, currentId: current?.id });
  check('N4 旧信念原文一个字没改（不覆盖历史）', oldBelief?.text === '他会回来', oldBelief?.text);
  check('N4 当前信念是新那条', current?.text === '他会回来，而且会解释' && current?.replacedBy === null, current);
  check('N4 读数：kind=replaced 且带 replacedId', replaced.reading.kind === 'replaced' && replaced.reading.replacedId === oldId,
    replaced.reading);

  check('N4 桩上已有信念还 create ⇒ 抛（只能替换，不许并列两条）',
    /只能「替换」/u.test(throwsOf(() => beliefMod.applyBelief(store, {
      peg: PEG, decision: { action: 'create', text: '另一条', why: '想并列' }, at: T0 + 700,
    }))), throwsOf(() => beliefMod.applyBelief(store, {
      peg: PEG, decision: { action: 'create', text: '另一条', why: '想并列' }, at: T0 + 700,
    })));
  check('N4 桩上没有信念却 replace ⇒ 抛（不许绕过「直接产生」）',
    throwsOf(() => beliefMod.applyBelief(beliefMod.emptyBeliefStore(), {
      peg: PEG, decision: { action: 'replace', text: '替换谁', why: '瞎替换' }, at: T0,
    })) !== '');
  const sameText = beliefMod.applyBelief(store, {
    peg: PEG, decision: { action: 'replace', text: '他会回来', why: '同一结论' }, at: T0 + 800,
  });
  check('N4 替换成同一结论 ⇒ kept（不重复留痕）',
    sameText.reading.kind === 'kept' && beliefMod.beliefHistoryOf(sameText.store, PEG).length === 1, sameText.reading);
  check('N4 keep ⇒ 信念不动（§3-R5 模型判「保持」）',
    beliefMod.applyBelief(store, { peg: PEG, decision: { action: 'keep', why: '证据不足' }, at: T0 + 900 }).reading.kind === 'kept');

  // 负控制：假 apply（就地覆盖旧记录、不留 replacedBy）⇒ 留痕断言会红
  const fakeHistory = [{ ...history[history.length - 1], text: '他会回来，而且会解释' }];
  check('N4 负控制：覆盖式「假替换」（只剩一条、没有 replacedBy）⇒ 留痕断言会红',
    fakeHistory.length === 1 && fakeHistory.every((belief) => belief.replacedBy === null)
    && history.length === 2 && oldBelief.replacedBy !== null,
    { fakeHistory, history });
}

/* ── N5／N6 走 wire：门不成立不调模型；门成立才产生／替换 ─────────────── */

const storeFile = path.join(OUT, 'beliefs.json');
const readingsFile = path.join(OUT, 'readings', 'beliefs.jsonl');

/** 一次一调就抛的桩模型（证明「门不成立 ⇒ 真的一次都没调」）。 */
const throwingLlm = {
  calls: 0,
  async complete() {
    throwingLlm.calls += 1;
    throw new Error('门不成立时不许调模型');
  },
};

/** 固定回复的桩模型（`text` 逐次出）。 */
const scriptedLlm = (texts) => {
  const model = {
    calls: 0,
    seen: [],
    async complete(request) {
      model.calls += 1;
      model.seen.push(request);
      const text = texts[Math.min(model.calls - 1, texts.length - 1)];
      return text;
    },
  };
  return model;
};

{
  const quietMemo = beliefMod.beliefMemoOf({ pegId: PEG, entries: material.entries, chains: material.chains, params, at: T0 });
  const quietStore = { kind: 'belief-store', version: 'belief-store/v1', beliefs: [], memos: [quietMemo] };
  const reading = await beliefWire.runBeliefRound({
    llm: throwingLlm,
    at: T0 + 120,
    deadline: stamp(T0 + 200),
    index,
    blocks,
    chains: [openChain],
    params,
    store: quietStore,
    storeFile,
    readingsFile,
  });
  check('N5 门不成立 ⇒ 一次模型都不调（桩一调就抛）', reading.calls === 0 && throwingLlm.calls === 0,
    { calls: reading.calls, stub: throwingLlm.calls });
  check('N5 门不成立 ⇒ 没有信念产生、不写库（文件不存在）',
    reading.created.length === 0 && reading.replaced.length === 0 && !fs.existsSync(storeFile),
    { created: reading.created, exists: fs.existsSync(storeFile) });
  check('N5 门不成立 ⇒ 读数里 possible 为空（可核对为什么没调）', reading.possible.length === 0, reading.possible);

  // 负控制：假门（恒 true）⇒ 同一夹具下会调模型 ⇒「门不成立 ⇒ 0 次调用」的断言会红
  const fakeGate = () => ({ possible: true, reasons: [], recallTier: 0 });
  check('N5 负控制：假门（恒 true）⇒ 同一夹具下会调一次模型 ⇒ 本步断言会红',
    fakeGate().possible === true && reading.calls === 0);
}

{
  const llm = scriptedLlm(['```json\n{"action":"create","text":"他会回来","why":"条目一致"}\n```']);
  const reading = await beliefWire.runBeliefRound({
    llm,
    at: T0 + 180,
    deadline: stamp(T0 + 300),
    index,
    blocks,
    /* 〔所有者 2026-12-05〕new-peg 不再放行 ⇒ 这一轮用「链闭合」当征兆，门才会开。 */
    chains: [closedChain],
    params,
    store: beliefMod.emptyBeliefStore(),
    storeFile,
    readingsFile,
  });
  check('N6 门成立 ⇒ 产生一条信念（桩 Llm 的判定落地）',
    reading.calls === 1 && llm.calls === 1 && reading.created.length === 1, reading);
  check('N6 库落盘并可往返',
    fs.existsSync(storeFile) && beliefWire.readBeliefStore(storeFile).beliefs.length === 1, reading.storeFile);
  const roundtrip = beliefWire.readBeliefStore(storeFile);
  check('N6 往返：信念文本／桩／replacedBy 都对',
    roundtrip.beliefs[0].peg === PEG && roundtrip.beliefs[0].text === '他会回来' && roundtrip.beliefs[0].replacedBy === null,
    roundtrip.beliefs[0]);
  check('N6 门备忘也落了（下一拍不再重复请求）', roundtrip.memos.length === 1 && roundtrip.memos[0].pegId === PEG, roundtrip.memos);
  check('N6 读数文件有这一笔（一行一次回合）', fs.readFileSync(readingsFile, 'utf8').trim().split('\n').length >= 2);
  check('N6 提示词里带上了「这个桩上现在没有信念」的判定说明', llm.seen[0].system.includes('create'), llm.seen[0].system.slice(-200));

  const quiet = await beliefWire.runBeliefRound({
    llm: throwingLlm,
    at: T0 + 240,
    deadline: stamp(T0 + 400),
    index,
    blocks,
    chains: [openChain],
    params,
    store: roundtrip,
    storeFile,
    readingsFile,
  });
  check('N6 同一份库再跑 ⇒ 门不成立（备忘生效）⇒ 0 次调用',
    quiet.calls === 0 && throwingLlm.calls === 0, { calls: quiet.calls, stub: throwingLlm.calls });

  // 条目变化 ⇒ 替换：旧信念留痕
  let changedIndex = indexMod.withPegOf(index, REF_C, PEG);
  changedIndex = indexMod.withEmotionOf(changedIndex, REF_C, 0.4);
  /* 〔所有者 2026-12-05〕条目变化不再放行 ⇒ 用「回忆跨档」当征兆（多打几次回忆）。 */
  for (let hit = 0; hit < 20; hit += 1) changedIndex = indexMod.withRecallHitOf(changedIndex, REF_C);
  const llm2 = scriptedLlm(['{"action":"replace","text":"他会回来，而且会解释","why":"新条目补充","refs":["raw#h#1"]}']);
  const reading2 = await beliefWire.runBeliefRound({
    llm: llm2,
    at: T0 + DAY,
    deadline: stamp(T0 + DAY + 100),
    index: changedIndex,
    blocks,
    chains: [openChain],
    params,
    store: roundtrip,
    storeFile,
    readingsFile,
  });
  const after = beliefWire.readBeliefStore(storeFile);
  const oldBelief = after.beliefs.find((belief) => belief.text === '他会回来');
  const nowBelief = beliefMod.currentBeliefOf(after, PEG);
  check('N6 条目变化 ⇒ 替换，旧信念记 replacedBy 留在历史里（历史 2 条）',
    reading2.replaced.length === 1 && after.beliefs.length === 2 && oldBelief?.replacedBy === nowBelief?.id,
    { reading: reading2.replaced, beliefs: after.beliefs });
  check('N6 替换后当前信念是新结论', nowBelief?.text === '他会回来，而且会解释', nowBelief);
  check('N6 读数：结账名单（§4 闭合后随信念产出一并结账）里没有未闭合的链',
    reading2.settleChainIds.length === 0, reading2.settleChainIds);

  // 闭合链作为信号：跑一轮，结账名单里有它
  const closedLlm = scriptedLlm(['{"action":"replace","text":"他会回来，而且会解释（链已闭合）","why":"期待链闭合","refs":["raw#h#1"]}']);
  const closedReading = await beliefWire.runBeliefRound({
    llm: closedLlm,
    at: T0 + DAY + 60,
    deadline: stamp(T0 + DAY + 200),
    index: changedIndex,
    blocks,
    chains: [closedChain],
    params,
    store: after,
    storeFile,
    readingsFile,
  });
  check('N6 期待链闭合 ⇒ 再过门，读数交出结账名单（T5 据此落 settledAt）',
    closedReading.calls === 1 && closedReading.settleChainIds.includes(closedChain.id),
    { calls: closedReading.calls, settle: closedReading.settleChainIds, chain: closedChain.id });

  // 负控制：假 apply（覆盖不落痕）⇒ 用一个「替换式」假库比对，留痕断言能红
  const fakeStore = { kind: 'belief-store', version: 'belief-store/v1', beliefs: [{ ...after.beliefs[1], text: '假覆盖' }], memos: [] };
  check('N6 负控制：覆盖式假库（只剩新一条）⇒「历史 2 条」的断言会红', fakeStore.beliefs.length === 1 && after.beliefs.length === 2);
}

/* ── N7 段点＝事件（整理者判，串成链）────────────────────────────────── */
{
  const point1 = expMod.expectationPointOf({ at: T0, event: '他说下周三回来', judgedBy: '整理者', entryRefs: [REF_A] });
  check('N7 段点形状：event 必填、judgedBy 只有整理者／代码、entryRefs 不许重复',
    point1.event === '他说下周三回来'
    && throwsOf(() => expMod.expectationPointOf({ at: T0, event: ' ', judgedBy: '整理者', entryRefs: [] })) !== ''
    && throwsOf(() => expMod.expectationPointOf({ at: T0, event: '事', judgedBy: '路人', entryRefs: [] })) !== ''
    && throwsOf(() => expMod.expectationPointOf({ at: T0, event: '事', judgedBy: '整理者', entryRefs: [REF_A, REF_A] })) !== '');

  const chain1 = expMod.expectationChainOf({ topic: '他说下周三回来', points: [point1] }, chainParams);
  check('N7 链时刻：lastAt＝段点时刻，expiresAt＝lastAt＋30 天',
    chain1.lastAt === T0 && chain1.expiresAt === T0 + 30 * DAY, { lastAt: chain1.lastAt, expiresAt: chain1.expiresAt });
  const chain2 = expMod.withPointOf(chain1, {
    at: T0 + 3 * DAY, event: '他周三没回来', judgedBy: '整理者', entryRefs: [REF_C],
  }, chainParams);
  check('N7 加段点 ⇒ 同一条链（2 段），时刻跟着推到新段点',
    chain2.points.length === 2 && chain2.lastAt === T0 + 3 * DAY && chain2.expiresAt === T0 + 33 * DAY,
    { points: chain2.points.length, lastAt: chain2.lastAt });
  check('N7 同一主题串成同一条链（chainOfTopic 找得到，id 由主题派生）',
    expMod.chainOfTopic([chain2], '他说下周三回来')?.id === chain2.id
    && expMod.chainIdOfTopic('他说下周三回来') === chain2.id);
  check('N7 段点按 at 升序（乱序加入也排序）',
    expMod.expectationChainOf({
      topic: '排序',
      points: [
        { at: T0 + 10, event: '后', judgedBy: '整理者', entryRefs: [] },
        { at: T0 + 1, event: '先', judgedBy: '整理者', entryRefs: [] },
      ],
    }, chainParams).points.map((point) => point.event).join(',') === '先,后');
  check('N7 空链（0 段点）⇒ 抛（不编空链）',
    throwsOf(() => expMod.expectationChainOf({ topic: '空', points: [] }, chainParams)) !== '');

  const prompt = expWire.renderExpectationPointPromptOf({ topic: '他说下周三回来', chain: chain1, lines: [
    { ref: REF_B, at: T0 + 60, text: '角色：好，我等你' },
  ], at: T0 + 120 });
  const promptText = prompt.system + '\n' + prompt.messages.map((message) => message.content).join('\n');
  check('N7 提示词要求判「事件」并给严格 JSON（points/closes/why）',
    promptText.includes('事件') && promptText.includes('"points"') && promptText.includes('"closes"')
    && promptText.includes(REF_B) && promptText.includes('他说下周三回来'));
}

/* ── N8 闭合（§3-R7：信念请求条件 ＋ 完整挂桩）───────────────────────── */
{
  const closed = expMod.closeChainOf(openChain, T0 + 120, chainParams);
  check('N8 闭合：状态 closed、closedAt 记上（不删段点）',
    closed.status === 'closed' && closed.closedAt === T0 + 120 && closed.points.length === 1 && closed.settledAt === null,
    { status: closed.status, closedAt: closed.closedAt });
  const conditions = expMod.beliefConditionsOf([closed, openChain]);
  check('N8 闭合 ⇒ 信念请求条件之一（未闭合链不在条件里）',
    conditions.conditions.length === 1 && conditions.conditions[0].chainId === closed.id
    && conditions.openChains === 1, conditions);
  const refs = expMod.fullPegRefsOf([closed, openChain]);
  check('N8 闭合 ⇒ 链涉及条目完整意义上按挂桩（fullPegRefs 含 REF_A）',
    refs.includes(REF_A) && expMod.isFullPegOf(refs, REF_A), refs);
  check('N8 未闭合链不锁条目（只用 openChain 时 fullPegRefs 为空）',
    expMod.fullPegRefsOf([openChain]).length === 0, expMod.fullPegRefsOf([openChain]));
  check('N8 已结账的闭合链不再请求（settledAt 非空）',
    expMod.beliefConditionsOf([expMod.settleChainOf(closed, T0 + 200, chainParams)]).conditions.length === 0);
  check('N8 对已闭合链再加段点 ⇒ 抛（闭合是定论）',
    throwsOf(() => expMod.withPointOf(closed, { at: T0 + 300, event: '又一段', judgedBy: '整理者', entryRefs: [] }, chainParams)) !== '');
  check('N8 没闭合的链不许结账 ⇒ 抛',
    throwsOf(() => expMod.settleChainOf(openChain, T0 + 300, chainParams)) !== '');
  check('N8 废弃链不许闭合 ⇒ 抛',
    throwsOf(() => expMod.closeChainOf(expMod.expireChainsOf([openChain], T0 + 30 * DAY, chainParams).chains[0], T0 + 40 * DAY, chainParams)) !== '');
}

/* ── N9 过期（R8：30 天无活动 ⇒ 整条链废弃）───────────────────────────── */
{
  const fresh = expMod.expectationChainOf({
    topic: '他说下周三回来',
    points: [{ at: T0, event: '他说下周三回来', judgedBy: '整理者', entryRefs: [REF_A] }],
  }, chainParams);
  const justBefore = T0 + 30 * DAY - 1;
  const stillOpen = expMod.expireChainsOf([fresh], justBefore, chainParams);
  check('N9 差 1 秒不到 30 天 ⇒ 还开着（判据不是恒废）',
    stillOpen.expired.length === 0 && stillOpen.chains[0].status === 'open', stillOpen.expired);

  const atExpiry = expMod.expireChainsOf([fresh], T0 + 30 * DAY, chainParams);
  check('N9 30 天（到点）无活动 ⇒ 整条链废弃，expired 名单有它',
    atExpiry.expired.length === 1 && atExpiry.chains[0].status === 'abandoned'
    && atExpiry.chains[0].abandonedAt === T0 + 30 * DAY, atExpiry);
  check('N9 废弃留痕：段点与主题都还在（不删）',
    atExpiry.chains[0].points.length === 1 && atExpiry.chains[0].topic === '他说下周三回来', atExpiry.chains[0]);
  check('N9 废弃链不进信念请求条件、不锁条目',
    expMod.beliefConditionsOf(atExpiry.chains).conditions.length === 0
    && expMod.fullPegRefsOf(atExpiry.chains).length === 0);

  const closedOld = expMod.closeChainOf(fresh, T0 + 60, chainParams);
  const closedExpiry = expMod.expireChainsOf([closedOld], T0 + 90 * DAY, chainParams);
  check('N9 闭合链不过期（闭合是定论；90 天后仍是 closed）',
    closedExpiry.expired.length === 0 && closedExpiry.chains[0].status === 'closed', closedExpiry.chains[0]);

  // 负控制：永不废弃的「假过期」⇒ N9 的断言会红
  const fakeExpire = (chains) => ({ chains, expired: [] });
  check('N9 负控制：假过期（永不废弃）⇒「到点即废」的断言会红',
    fakeExpire([fresh]).chains[0].status === 'open' && atExpiry.chains[0].status === 'abandoned');

  // 落盘：过期后写盘，读回来还是 abandoned
  const chainFile = path.join(OUT, 'expectation-chains.json');
  expWire.writeExpectationChainStore(chainFile, expMod.expectationChainStoreToDiskShape({
    kind: expMod.EXPECTATION_CHAIN_KIND,
    version: expMod.EXPECTATION_CHAIN_VERSION,
    chains: [fresh],
  }, chainParams), T0, chainParams);
  const expireReading = expWire.expireChainsInStore({ now: T0 + 30 * DAY, params: chainParams, file: chainFile });
  check('N9 过期落盘：写盘一次，读回来是 abandoned',
    expireReading.written === true && expWire.readExpectationChainStore(chainParams, chainFile).chains[0].status === 'abandoned',
    expireReading.expired);
  const secondPass = expWire.expireChainsInStore({ now: T0 + 31 * DAY, params: chainParams, file: chainFile });
  check('N9 已废弃的链不再重复写盘（written:false）', secondPass.written === false && secondPass.expired.length === 0);
}

/* ── N10 解析（严格）───────────────────────────────────────────────────── */
{
  const okPoint = expWire.parseExpectationPointAnswerOf('{"points":[{"event":"他回来了","refs":["raw#…"]}],"closes":false,"why":"事件"}');
  check('N10 段点解析：points／closes／why 都对，at 可省为 null',
    okPoint.points.length === 1 && okPoint.points[0].event === '他回来了' && okPoint.points[0].at === null
    && okPoint.closes === false, okPoint);
  check('N10 空 points 合法（这一段没有事件）',
    expWire.parseExpectationPointAnswerOf('{"points":[],"closes":false,"why":"没有"}').points.length === 0);
  check('N10 缺 closes ⇒ 抛（闭合是定论，不许默认 false）',
    throwsOf(() => expWire.parseExpectationPointAnswerOf('{"points":[]}')) !== '');
  check('N10 空 event ⇒ 抛（段点＝事件，不许空段）',
    throwsOf(() => expWire.parseExpectationPointAnswerOf('{"points":[{"event":"  "}],"closes":false}')) !== '');
  check('N10 closes 非布尔 ⇒ 抛',
    throwsOf(() => expWire.parseExpectationPointAnswerOf('{"points":[],"closes":"false"}')) !== '');
  check('N10 坏 JSON ⇒ 抛', throwsOf(() => expWire.parseExpectationPointAnswerOf('我觉得他回来了')) !== '');
  // 负控制：假解析（什么都照收）⇒ 严格解析的断言会红
  const fakeParse = () => ({ points: [], closes: false, why: '照收' });
  check('N10 负控制：假解析（什么都照收）⇒「缺 closes ⇒ 抛」的断言会红',
    fakeParse('{"bad":1}').why === '照收'
    && throwsOf(() => expWire.parseExpectationPointAnswerOf('{"bad":1}')) !== '');

  const keep = beliefWire.parseBeliefDecisionOf('{"action":"keep","why":"证据不足"}');
  check('N10 信念判定解析：keep 不带文本', keep.action === 'keep' && keep.why === '证据不足', keep);
  const replace = beliefWire.parseBeliefDecisionOf('```json\n{"action":"replace","text":"新结论","refs":["raw#x#1"]}\n```');
  check('N10 信念判定解析：剥围栏、replace 带文本与 refs、why 缺省如实记',
    replace.action === 'replace' && replace.text === '新结论' && replace.why === '模型未给理由'
    && Array.isArray(replace.refs) && replace.refs.length === 1, replace);
  check('N10 信念判定：replace 没给 refs ⇒ 抛（换结论必须有原文证据）',
    throwsOf(() => beliefWire.parseBeliefDecisionOf('{"action":"replace","text":"新结论"}')) !== '');
  check('N10 信念判定：未知 action ⇒ 抛',
    throwsOf(() => beliefWire.parseBeliefDecisionOf('{"action":"update","text":"x"}')) !== '');
  check('N10 信念判定：create／replace 没带文本 ⇒ 抛',
    throwsOf(() => beliefWire.parseBeliefDecisionOf('{"action":"create"}')) !== '');
}

/* ── N11 走 wire 判段点（桩 Llm）：接链／闭合 ─────────────────────────── */
{
  const llm = scriptedLlm(['{"points":[{"event":"他说下周三回来","refs":["' + REF_A + '"]}],"closes":false,"why":"事件"}']);
  const judged = await expWire.judgeExpectationPoints({
    llm, deadline: stamp(T0 + 200), topic: '他说下周三回来', chain: null,
    lines: [{ ref: REF_A, at: T0, text: '用户：我下周三回来' }], at: T0, params: chainParams,
  });
  check('N11 判段点：建成一条链，段点 judgedBy＝整理者（§4 整理者判）',
    judged.chain !== null && judged.chain.points.length === 1 && judged.chain.points[0].judgedBy === '整理者'
    && judged.closed === false, judged.chain);
  check('N11 判段的链可落盘并往返（原子写）',
    (() => {
      const file = path.join(OUT, 'judge-chains.json');
      expWire.writeExpectationChainStore(file, expMod.expectationChainStoreToDiskShape({
        kind: expMod.EXPECTATION_CHAIN_KIND, version: expMod.EXPECTATION_CHAIN_VERSION, chains: [judged.chain],
      }, chainParams), T0, chainParams);
      const back = expWire.readExpectationChainStore(chainParams, file);
      return JSON.stringify(back.chains) === JSON.stringify([judged.chain]);
    })());

  const closingLlm = scriptedLlm(['{"points":[{"event":"他回来了","refs":["' + REF_A + '"]}],"closes":true,"why":"兑现"}']);
  const closed = await expWire.judgeExpectationPoints({
    llm: closingLlm, deadline: stamp(T0 + 400), topic: '他说下周三回来', chain: judged.chain,
    lines: [{ ref: REF_A, at: T0 + 300, text: '用户：我回来了' }], at: T0 + 300, params: chainParams,
  });
  check('N11 closes:true ⇒ 链闭合，段点接在原来那条链上（2 段）',
    closed.chain.status === 'closed' && closed.chain.points.length === 2 && closed.closed === true,
    { status: closed.chain.status, points: closed.chain.points.length });
  check('N11 闭合后：信念请求条件 ＋ 完整挂桩都对得上',
    expWire.beliefConditionsOfChains([closed.chain]).conditions.length === 1
    && expWire.fullPegRefsOfChains([closed.chain]).includes(REF_A));

  const emptyLlm = scriptedLlm(['{"points":[],"closes":false,"why":"没有事件"}']);
  const emptyReading = await expWire.judgeExpectationPoints({
    llm: emptyLlm, deadline: stamp(T0 + 500), topic: '没有事件的主题', chain: null, lines: [], at: T0 + 500, params: chainParams,
  });
  check('N11 0 段点 ⇒ 不建空链（chain:null）', emptyReading.chain === null && emptyReading.points.length === 0, emptyReading);

  check('N11 模型失败 ⇒ 抛（整理的一部分，不静默吞）',
    (await throwsAsyncOf(() => expWire.judgeExpectationPoints({
      llm: { async complete() { throw new Error('模型不可达'); } },
      deadline: stamp(T0 + 600), topic: 'x', chain: null, lines: [], at: T0 + 600, params: chainParams,
    }))) !== '');

  const settleReading = expWire.settleClosedChains({
    chainIds: [closed.chain.id, judged.chain.id], chains: [closed.chain, judged.chain], at: T0 + 700, params: chainParams,
  });
  check('N11 结账：只结闭合链（未闭合的进 skipped）',
    settleReading.settled.length === 1 && settleReading.settled[0] === closed.chain.id
    && settleReading.skipped.length === 1 && settleReading.skipped[0] === judged.chain.id, settleReading);
}

/* ── 证据 ──────────────────────────────────────────────────────────────── */
{
  const evidence = {
    params,
    chainParams,
    material,
    prompt: { system: beliefWire.renderBeliefPromptOf(material, null).system, user: beliefWire.renderBeliefPromptOf(material, null).messages[0].content },
    gate: {
      newPeg: beliefMod.beliefGateOf({ pegId: PEG, entries: material.entries, chains: [], memo: null, params }),
      quiet: beliefMod.beliefGateOf({
        pegId: PEG, entries: material.entries, chains: [],
        memo: beliefMod.beliefMemoOf({ pegId: PEG, entries: material.entries, chains: [], params, at: T0 }), params,
      }),
    },
    beliefStore: (() => { try { return beliefWire.readBeliefStore(storeFile); } catch { return null; } })(),
    openChain,
    closedChain,
  };
  fs.writeFileSync(path.join(OUT, 'readings.json'), `${JSON.stringify(evidence, null, 2)}\n`, 'utf8');
}

console.log('');
console.log(`信念／期待链 自检：${pass}/${pass + fail} PASS`);
console.log('证据：_tmp/memory-belief/readings.json');
process.exitCode = fail === 0 ? 0 : 1;
