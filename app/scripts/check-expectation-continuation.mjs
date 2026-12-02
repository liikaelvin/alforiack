#!/usr/bin/env node
/**
 * app/scripts/check-expectation-continuation.mjs —— 〔B5a〕**期待独立链（原文阅读理解）**自检
 *
 * 判据（任一 FAIL ⇒ exit 1），对应 `docs/plan-memory-v2-mainline.md` §十一（修订口径，权威）：
 * - T0 材料：本段原文逐条带 ref/at/说话人/原文；开链条的段点 **回块取原文**（不是 event 文案）；
 *      事件标签明写「只是索引，不是事实」；
 * - T1 同一件事的后续 ⇒ 接段点（新段点 at＝证据原文的最晚时刻，entryRefs＝证据 refs）；
 * - T2 相似但不同事件 ⇒ 不接（那条链段点数不变，进 `unchanged`）；
 * - T3 原文里体现「角色被满足」⇒ 闭合（`closedAt`＝段时刻）；
 * - T4 只有暗示／推测（模型给 closes:false）⇒ 不闭合，链照旧开着；
 * - T5 新事件 ⇒ 新建链（段点带原文证据 refs）；
 * - T6 **不读 peg／不读索引／不读摘要**：①静态查 import 闭包（没有 index-store／topic-store／pack／
 *      belief-wire／charter 整理链）；②运行期在磁盘上摆一份带机密的 `memory-index.json`，判定结果与
 *      没有这份文件时**逐字相同**，材料里也一个字都不出现；③导出的接口名里没有 peg／index／summary；
 * - T7 幂等：同一段再判一次 ⇒ `skipped` 非空、链段点数不增、不重复建链；
 * - T8 30 天过期：`lastAt + 30×86400` 到点 ⇒ `abandoned`；再跑 ⇒ `expired:[]`、链逐字不变；
 * - T9 严格拒收：缺 `closes`／缺证据 refs／凭空给链／证据越出材料 ⇒ 抛并点名（不兜底）；
 * - T10 提示词：`prompts/expectation-continuation.v1.md` 固定「阅读理解者」口径（客观事实／同一件事的
 *       后续／原文体现被满足才闭合／不补写不推测），并且 `system` 逐字＝该正文、`user`＝材料；
 * - T11 缺原文照实报（`missingRefs`／材料里写「缺原文」，不编）；
 * - T12 空段不调模型（`llmCalls:0`、`answer:null`）；
 * - T13 链文件原子写：落盘后读回逐字相同（段点 entryRefs 在文件里）；
 * - T14 读数落盘 `_tmp/expectation-continuation/readings.json` 且读回逐字相同。
 *
 * ## 怎么跑（不依赖 `app/dist`、不 emit）
 * 就地转译要测的 `.ts` 到 `_tmp/expectation-continuation/build/`（`typescript.transpileModule`，按相对
 * import 递归），再 `import()`。本链的模块只 import `node:*` 与同仓相对路径（零第三方），所以 build 目录
 * 不需要 `node_modules`。
 *
 * 用法：`node app/scripts/check-expectation-continuation.mjs`
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
process.chdir(ROOT);
const OUT = path.join(ROOT, '_tmp', 'expectation-continuation');
const BUILD = path.join(OUT, 'build');
const READINGS = path.join(OUT, 'readings.json');
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(BUILD, { recursive: true });
fs.writeFileSync(path.join(BUILD, 'package.json'), `${JSON.stringify({ type: 'module' }, null, 2)}\n`, 'utf8');

let pass = 0;
let fail = 0;
const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok, detail: typeof detail === 'string' ? detail : JSON.stringify(detail) });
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
const same = (left, right) => JSON.stringify(left) === JSON.stringify(right);
const readText = (file) => fs.readFileSync(file, 'utf8');
const diskOf = (file) => JSON.parse(readText(file));

/* ── 就地转译（不碰 app/dist）────────────────────────────────────────────── */

const ts = (await import(pathToFileURL(path.join(ROOT, 'app', 'node_modules', 'typescript', 'lib', 'typescript.js')).href)).default;
const SRC = path.join(ROOT, 'app', 'src');

function resolveImport(fromFile, spec) {
  if (!spec.startsWith('.')) return null;
  const target = path.resolve(path.dirname(fromFile), spec);
  const candidates = [target.replace(/\.js$/, '.ts'), `${target}.ts`, path.join(target, 'index.ts')];
  for (const candidate of candidates) if (fs.existsSync(candidate)) return candidate;
  throw new Error(`[check-expectation-continuation] 找不到 ${fromFile} 里 import 的 ${spec}`);
}

const done = new Set();
function transpile(file) {
  if (done.has(file)) return;
  done.add(file);
  const source = readText(file);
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
    throw new Error(`[check-expectation-continuation] 转译 ${relative} 失败：${text}`);
  }
  fs.writeFileSync(output, outputText, 'utf8');
}

for (const entry of [
  'core/memory/expectation-continuation.ts',
  'adapters/expectation-continuation-wire.ts',
]) {
  transpile(path.join(SRC, entry));
}

const core = await import(pathToFileURL(path.join(BUILD, 'app', 'src', 'core', 'memory', 'expectation-continuation.js')).href);
const chainCore = await import(pathToFileURL(path.join(BUILD, 'app', 'src', 'core', 'memory', 'expectation-chain.js')).href);
const wire = await import(pathToFileURL(path.join(BUILD, 'app', 'src', 'adapters', 'expectation-continuation-wire.js')).href);

/* ── 夹具（原文 ＋ 四条开链 ＋ 一条新段；全部逐字手写，不用生成器）───────── */

const PARAMS = wire.loadContinuationParams();
check('T-params 参数来自 app/data/belief-params.json（daySeconds=86400／expiryDays=30）',
  PARAMS.daySeconds === 86400 && PARAMS.expiryDays === 30, PARAMS);

const LIBRARY = [
  { ref: 'raw#seg-0#1', at: 700, speaker: '角色', text: '我周末带你去海边吧' },
  { ref: 'raw#seg-0#2', at: 800, speaker: '角色', text: '我周末想回家一趟' },
  { ref: 'raw#seg-0#3', at: 600, speaker: '角色', text: '那件外套我买了' },
  { ref: 'raw#seg-0#4', at: 500, speaker: '角色', text: '你生日是哪天' },
  { ref: 'raw#seg-1#1', at: 1000, speaker: '用户', text: '那件外套你拿到了吗' },
  { ref: 'raw#seg-1#2', at: 1010, speaker: '角色', text: '那件外套我拿到了，给你' },
  { ref: 'raw#seg-1#3', at: 1020, speaker: '用户', text: '他今天问我生日是哪天' },
  { ref: 'raw#seg-1#4', at: 1030, speaker: '角色', text: '那我们周六一起回家' },
  { ref: 'raw#seg-1#5', at: 1040, speaker: '用户', text: '周末去海边的事再说吧' },
];

const segment = {
  seg: 'seg-1',
  at: 1050,
  entries: LIBRARY.filter((entry) => entry.ref.startsWith('raw#seg-1#')),
};

const mkChain = (topic, points) => chainCore.expectationChainOf({ topic, points }, PARAMS);
const chainHome = mkChain('周末回家', [{ at: 800, event: '他说周末想回家一趟', judgedBy: '整理者', entryRefs: ['raw#seg-0#2'] }]);
const chainSea = mkChain('周末去海边', [{ at: 700, event: '他说周末要带我去海边', judgedBy: '整理者', entryRefs: ['raw#seg-0#1'] }]);
const chainCoat = mkChain('那件外套', [{ at: 600, event: '他说那件外套他买了', judgedBy: '整理者', entryRefs: ['raw#seg-0#3'] }]);
const chainHint = mkChain('他会不会记得我生日', [{ at: 500, event: '他问我生日是哪天', judgedBy: '整理者', entryRefs: ['raw#seg-0#4'] }]);
const CHAINS = [chainHome, chainSea, chainCoat, chainHint];

const DEADLINE = { __kind: 'timestamp', epochSeconds: 2000 };

/** 桩模型：按脚本逐次回答（合同＝`Llm`，只到 `complete`）；把收到的请求逐字记下来。 */
function stubLlm(answers) {
  const calls = [];
  let cursor = 0;
  return {
    calls,
    async complete(request) {
      calls.push(request);
      const answer = answers[Math.min(cursor, answers.length - 1)];
      cursor += 1;
      return typeof answer === 'function' ? answer(request) : answer;
    },
  };
}

const ANSWER_1 = JSON.stringify({
  chains: [
    {
      chainId: chainHome.id,
      continues: true,
      closes: false,
      event: '周六一起回家',
      refs: ['raw#seg-1#4'],
      why: '同一个人、同一件回家的事往前走了一步',
    },
    {
      chainId: chainSea.id,
      continues: false,
      closes: false,
      refs: [],
      why: '只是顺口提到海边，没有推进那件事',
    },
    {
      chainId: chainCoat.id,
      continues: true,
      closes: true,
      event: '外套交到了角色手上',
      refs: ['raw#seg-1#2'],
      why: '原文里角色拿到了外套、被满足了',
    },
    {
      chainId: chainHint.id,
      continues: true,
      closes: false,
      event: '他问了生日是哪天',
      refs: ['raw#seg-1#3'],
      why: '只是问日期，原文没有体现角色被满足',
    },
  ],
  newEvents: [{ event: '她说周末去海边的事再说', refs: ['raw#seg-1#5'], topic: '周末去海边的事' }],
  why: '这一段推进了回家与外套两件事，海边只是被提起',
});

const PROMPT_BODY = wire.loadContinuationPromptBody();
const TAGS = [{ ref: 'raw#seg-1#4', tags: ['回家', '周末'] }, { ref: 'raw#seg-1#5', tags: ['海边'] }];

/* ── 第一轮：一次判定，落四条判定 ＋ 一个新事件 ─────────────────────────── */

const llm1 = stubLlm([ANSWER_1]);
const reading1 = await wire.judgeContinuationSegment({
  llm: llm1,
  deadline: DEADLINE,
  segment,
  chains: CHAINS,
  library: LIBRARY,
  tags: TAGS,
  promptBody: PROMPT_BODY,
  params: PARAMS,
});
const byId1 = new Map(reading1.chains.map((chain) => [chain.id, chain]));

check('T0a 材料带本段每一条原文（ref／at／说话人／原文）',
  segment.entries.every((entry) => reading1.material.includes(`[${entry.ref}] at=${entry.at} ${entry.speaker}：${entry.text}`)),
  reading1.material.slice(0, 300));

check('T0b 开链条的段点**回块取原文**（不是 event 文案）',
  reading1.material.includes('- 段点 at=800：他说周末想回家一趟')
  && reading1.material.includes('[raw#seg-0#2] at=800 角色：我周末想回家一趟'),
  reading1.material);

check('T0c 事件标签明写「只是索引，不是事实」',
  reading1.material.includes('事件标签（只是索引，不是事实')
  && reading1.material.includes('[raw#seg-1#4] 回家／周末'),
  reading1.material.split('\n').slice(-4).join('\n'));

check('T0d 只调一次模型（一批判定一个请求）', reading1.llmCalls === 1 && llm1.calls.length === 1, {
  llmCalls: reading1.llmCalls,
  calls: llm1.calls.length,
});

const home1 = byId1.get(chainHome.id);
check('T1 同一件事的后续 ⇒ 接上段点（at＝证据原文时刻，entryRefs＝证据 refs）',
  home1.points.length === 2
  && home1.points[1].at === 1030
  && home1.points[1].event === '周六一起回家'
  && same(home1.points[1].entryRefs, ['raw#seg-1#4'])
  && home1.points[1].judgedBy === '整理者'
  && same(reading1.continued.map((item) => item.chainId).sort(), [chainHome.id, chainCoat.id, chainHint.id].sort()),
  { points: home1.points, continued: reading1.continued });

const sea1 = byId1.get(chainSea.id);
check('T2 相似但不同事件 ⇒ 不接（段点数不变，进 unchanged）',
  sea1.points.length === 1 && reading1.unchanged.includes(chainSea.id),
  { points: sea1.points.length, unchanged: reading1.unchanged });

const coat1 = byId1.get(chainCoat.id);
check('T3 原文里体现「角色被满足」⇒ 闭合（closedAt＝段时刻，闭合链带原文证据 refs）',
  coat1.status === 'closed'
  && coat1.closedAt === 1050
  && coat1.settledAt === null
  && same(reading1.closed, [chainCoat.id])
  && same(coat1.points[1].entryRefs, ['raw#seg-1#2']),
  { status: coat1.status, closedAt: coat1.closedAt, closed: reading1.closed, points: coat1.points });

const hint1 = byId1.get(chainHint.id);
check('T4 只有暗示／推测 ⇒ 不闭合（链照旧开着，段点照实接）',
  hint1.status === 'open' && hint1.closedAt === null && hint1.points.length === 2
  && reading1.answer.chains.find((item) => item.chainId === chainHint.id).why.includes('没有体现'),
  { status: hint1.status, closedAt: hint1.closedAt, points: hint1.points.length });

const created = reading1.chains.find((chain) => chain.id === reading1.created[0]);
check('T5 新事件 ⇒ 新建链（主题／段点／原文证据 refs）',
  reading1.created.length === 1
  && created !== undefined
  && created.topic === '周末去海边的事'
  && created.status === 'open'
  && created.points.length === 1
  && created.points[0].at === 1040
  && created.points[0].event === '她说周末去海边的事再说'
  && same(created.points[0].entryRefs, ['raw#seg-1#5']),
  { created: reading1.created, chain: created });

/* ── T6 不读 peg／不读索引／不读摘要（静态 ＋ 运行期）──────────────────── */

const FORBIDDEN = /(index-store|topic-store|\/pack\.ts|belief-wire|charter-|daypart-close-tidy|merge\.ts|expectation-window)/u;
const importClosure = new Set();
const walkImports = (file) => {
  if (importClosure.has(file)) return;
  importClosure.add(file);
  for (const match of readText(file).matchAll(/(?:from|import)\s+['"](\.[^'"]+)['"]/gu)) {
    const dependency = resolveImport(file, match[1]);
    if (dependency !== null) walkImports(dependency);
  }
};
for (const entry of ['core/memory/expectation-continuation.ts', 'adapters/expectation-continuation-wire.ts']) {
  walkImports(path.join(SRC, entry));
}
const forbiddenHits = [...importClosure]
  .map((file) => path.relative(SRC, file))
  .filter((relative) => FORBIDDEN.test(relative));
const coreSource = readText(path.join(SRC, 'core', 'memory', 'expectation-continuation.ts'));
check('T6a 静态：import 闭包里没有挂桩／索引／摘要／整理链模块',
  forbiddenHits.length === 0 && importClosure.size > 0,
  { closure: [...importClosure].map((file) => path.relative(SRC, file)), forbiddenHits });
check('T6b 复用链结构（import withPointOf／closeChainOf，没有第二套实现）',
  /withPointOf/u.test(coreSource) && /closeChainOf/u.test(coreSource)
  && !/function\s+withPointOf/u.test(coreSource) && !/function\s+closeChainOf/u.test(coreSource)
  && !/node:fs/u.test(coreSource),
  { importsChain: /withPointOf/u.test(coreSource), hasOwnWithPoint: /function\s+withPointOf/u.test(coreSource) });
check('T6c 接口里没有 peg／index／summary 这类进料口',
  !Object.keys(wire).some((name) => /peg|index|summary/u.test(name))
  && !Object.keys(core).some((name) => /peg|index|summary/u.test(name)),
  { wire: Object.keys(wire), core: Object.keys(core) });

// 运行期：磁盘上摆一份带机密的索引文件 ⇒ 判定逐字相同，材料里一个字都不出现。
const hostileIndex = path.join(OUT, 'memory-index.json');
fs.writeFileSync(hostileIndex, `${JSON.stringify({
  kind: 'memory-index',
  version: 'memory-index/v1',
  entries: [{ ref: 'raw#seg-1#4', pegs: ['桩-机密-不许读'], marks: ['机密标记'] }],
}, null, 2)}\n`, 'utf8');
const llm2 = stubLlm([ANSWER_1]);
const withIndex = await wire.judgeContinuationSegment({
  llm: llm2, deadline: DEADLINE, segment, chains: CHAINS, library: LIBRARY, tags: TAGS,
  promptBody: PROMPT_BODY, params: PARAMS,
});
fs.rmSync(hostileIndex);
const llm3 = stubLlm([ANSWER_1]);
const withoutIndex = await wire.judgeContinuationSegment({
  llm: llm3, deadline: DEADLINE, segment, chains: CHAINS, library: LIBRARY, tags: TAGS,
  promptBody: PROMPT_BODY, params: PARAMS,
});
check('T6d 运行期：磁盘上有索引文件也不影响判定（材料／链／模型原文逐字相同）',
  withIndex.material === withoutIndex.material
  && same(withIndex.chains, withoutIndex.chains)
  && withIndex.raw === withoutIndex.raw
  && !withIndex.material.includes('桩-机密')
  && !withIndex.material.includes('机密标记')
  && !llm2.calls[0].system.includes('桩-机密'),
  { materialSame: withIndex.material === withoutIndex.material, chainsSame: same(withIndex.chains, withoutIndex.chains) });

/* ── T7 幂等：同一段再判一次 ───────────────────────────────────────────── */

const ANSWER_2 = JSON.stringify({
  chains: [{ chainId: chainHome.id, continues: true, closes: false, event: '周六一起回家', refs: ['raw#seg-1#4'], why: '重跑' }],
  newEvents: [{ event: '她说周末去海边的事再说', refs: ['raw#seg-1#5'], topic: '周末去海边的事' }],
  why: '同一段重跑',
});
const llm4 = stubLlm([ANSWER_2]);
const reading2 = await wire.judgeContinuationSegment({
  llm: llm4, deadline: DEADLINE, segment, chains: reading1.chains, library: LIBRARY, tags: TAGS,
  promptBody: PROMPT_BODY, params: PARAMS,
});
const byId2 = new Map(reading2.chains.map((chain) => [chain.id, chain]));
check('T7 幂等：重跑不重复接段点、不重复建链（链数、段点数都不变）',
  reading2.chains.length === reading1.chains.length
  && byId2.get(chainHome.id).points.length === 2
  && reading2.continued.length === 0
  && reading2.created.length === 0
  && reading2.skipped.length === 2,
  {
    chains: [reading1.chains.length, reading2.chains.length],
    homePoints: byId2.get(chainHome.id).points.length,
    continued: reading2.continued,
    created: reading2.created,
    skipped: reading2.skipped,
  });

/* ── T8 30 天过期（复用 expectation-chain 的 R8）────────────────────────── */

const stale = mkChain('早就没动静的事', [{ at: 1000, event: '他说过要办那件事', judgedBy: '整理者', entryRefs: [] }]);
const expired1 = core.expireContinuationChainsOf({ chains: [stale], now: 1000 + 30 * 86400, params: PARAMS });
const expired2 = core.expireContinuationChainsOf({ chains: expired1.chains, now: 1000 + 40 * 86400, params: PARAMS });
check('T8 30 天无活动 ⇒ 整条链废弃；再跑不重复废弃、链逐字不变',
  same(expired1.expired, [stale.id])
  && expired1.chains[0].status === 'abandoned'
  && expired1.chains[0].abandonedAt === 1000 + 30 * 86400
  && expired1.chains[0].points.length === 1
  && expired2.expired.length === 0
  && same(expired2.chains, expired1.chains),
  { expired1: expired1.expired, status: expired1.chains[0].status, expired2: expired2.expired });

/* ── T9 严格拒收（不兜底、不猜）───────────────────────────────────────── */

const reject = (label, fn, needle) => {
  const message = throwsOf(fn);
  check(label, message !== '' && message.includes(needle), message);
};
const parse = (text) => core.parseContinuationAnswerOf(text);

reject('T9a 缺 closes ⇒ 抛（判定是定论，不许默认 false）',
  () => parse('{"chains":[{"chainId":"exp:x","continues":true,"event":"e","refs":["raw#seg-1#4"]}],"newEvents":[]}'),
  'closes 须为布尔');
reject('T9b continues:true 但没给 event ⇒ 抛',
  () => parse('{"chains":[{"chainId":"exp:x","continues":true,"closes":false,"refs":["raw#seg-1#4"]}],"newEvents":[]}'),
  '没给 event');
reject('T9c closes:true 但没给原文证据 refs ⇒ 抛（暗示／推测写不出证据）',
  () => parse('{"chains":[{"chainId":"exp:x","continues":false,"closes":true,"refs":[]}],"newEvents":[]}'),
  '没给原文证据 refs');
reject('T9d 链不在入参里（模型凭空给一条链）⇒ 抛',
  () => core.applyContinuationAnswerOf({
    answer: parse('{"chains":[{"chainId":"exp:deadbeefdeadbeef","continues":false,"closes":false,"refs":[]}],"newEvents":[]}'),
    chains: CHAINS,
    segment,
    library: LIBRARY,
    params: PARAMS,
  }),
  '不在入参的链里');
reject('T9e 证据 ref 不在材料里（越出本段与该链段点）⇒ 抛',
  () => core.applyContinuationAnswerOf({
    answer: parse(`{"chains":[{"chainId":"${chainHome.id}","continues":true,"closes":false,"event":"e","refs":["raw#seg-1#5"]}],"newEvents":[]}`),
    chains: [chainHome],
    segment: { ...segment, entries: segment.entries.filter((entry) => entry.ref !== 'raw#seg-1#5') },
    library: LIBRARY,
    params: PARAMS,
  }),
  '不在材料里');
reject('T9f 对已闭合的链再判 ⇒ 抛',
  () => core.applyContinuationAnswerOf({
    answer: parse(`{"chains":[{"chainId":"${coat1.id}","continues":true,"closes":false,"event":"e","refs":["raw#seg-1#2"]}],"newEvents":[]}`),
    chains: reading1.chains,
    segment,
    library: LIBRARY,
    params: PARAMS,
  }),
  '不是 open');

/* ── T10 提示词：固定「阅读理解者」口径 ───────────────────────────────── */

const promptChecks = [
  ['阅读理解者', '角色固定为阅读理解者'],
  ['客观事实', '材料当客观事实'],
  ['同一件事的后续', '判据＝同一件事的后续'],
  ['角色被满足', '闭合判据＝原文体现角色被满足'],
  ['不补', '不补写'],
  ['不推测', '不推测'],
  ['只是索引', '事件标签只作索引'],
  ['不给建议', '不做计划／不给建议'],
];
const missingPrompt = promptChecks.filter(([needle]) => !PROMPT_BODY.includes(needle)).map(([, label]) => label);
check('T10a 提示词文件写死「阅读理解者」口径（不漏项）',
  missingPrompt.length === 0 && PROMPT_BODY.length > 500,
  { missingPrompt, chars: PROMPT_BODY.length });
check('T10b 提示词装配：system 逐字＝正文，user＝材料',
  llm1.calls[0].system === PROMPT_BODY && llm1.calls[0].messages.length === 1
  && llm1.calls[0].messages[0].content === reading1.material
  && llm1.calls[0].deadline.epochSeconds === 2000,
  { systemChars: llm1.calls[0].system.length, userChars: llm1.calls[0].messages[0].content.length });

/* ── T11 缺原文照实报（不编）──────────────────────────────────────────── */

const broken = mkChain('引文丢了的链', [{ at: 400, event: '他说过一件没有原文的事', judgedBy: '整理者', entryRefs: ['raw#seg-9#1'] }]);
const llm5 = stubLlm([JSON.stringify({ chains: [], newEvents: [], why: '无' })]);
const brokenReading = await wire.judgeContinuationSegment({
  llm: llm5, deadline: DEADLINE, segment, chains: [broken], library: LIBRARY, tags: [], promptBody: PROMPT_BODY, params: PARAMS,
});
check('T11 缺原文照实报（材料里写「缺原文」，读数 missingRefs 非空，不编一句原文）',
  brokenReading.missingRefs.length === 1
  && brokenReading.material.includes('缺原文')
  && brokenReading.material.includes('raw#seg-9#1')
  && brokenReading.gaps.length === 1,
  { missingRefs: brokenReading.missingRefs, gaps: brokenReading.gaps });

/* ── T12 空段不调模型 ──────────────────────────────────────────────────── */

const llm6 = stubLlm([ANSWER_1]);
const emptyReading = await wire.judgeContinuationSegment({
  llm: llm6, deadline: DEADLINE, segment: { seg: 'seg-2', at: 1100, entries: [] }, chains: CHAINS, library: LIBRARY,
  tags: [], promptBody: PROMPT_BODY, params: PARAMS,
});
check('T12 这一段没有条目 ⇒ 不调模型（llmCalls:0、answer:null、链原样）',
  emptyReading.llmCalls === 0 && llm6.calls.length === 0 && emptyReading.answer === null
  && same(emptyReading.chains, CHAINS),
  { llmCalls: emptyReading.llmCalls, calls: llm6.calls.length });

/* ── T13 链文件原子写：落盘后读回逐字相同 ──────────────────────────────── */

const chainFile = path.join(OUT, 'expectation-chains.json');
const written = wire.writeContinuationChains(chainFile, reading1.chains, 1050, PARAMS);
const readBack = wire.readContinuationChains(PARAMS, chainFile);
const diskChains = diskOf(chainFile);
check('T13 链文件：原子写后读回逐字相同，新段点 entryRefs 在文件里',
  same(written, readBack)
  && diskChains.kind === 'expectation-chain-store'
  && same(diskChains.chains, reading1.chains)
  && diskChains.chains.every((chain) => !('peg' in chain)),
  { file: path.relative(ROOT, chainFile), chains: diskChains.chains.length });

/* ── T14 读数落盘 ─────────────────────────────────────────────────────── */

const readingsPayload = wire.writeContinuationReadings(READINGS, [reading1, reading2, brokenReading, emptyReading]);
const readingsDisk = diskOf(READINGS);
check('T14 读数落盘 _tmp/expectation-continuation/readings.json 且读回逐字相同',
  fs.existsSync(READINGS) && fs.statSync(READINGS).size > 0
  && readingsDisk.kind === 'expectation-continuation-readings'
  && readingsDisk.version === 'expectation-continuation-readings/v1'
  && readingsDisk.readings.length === 4
  && same(readingsDisk, JSON.parse(JSON.stringify(readingsPayload)))
  && readingsDisk.readings[0].seg === 'seg-1'
  && readingsDisk.readings[0].at === 1050
  && same(readingsDisk.readings[0].created, reading1.created),
  { bytes: fs.statSync(READINGS).size, readings: readingsDisk.readings.length });

/* ── 收尾 ─────────────────────────────────────────────────────────────── */

console.log('');
console.log(`checks: ${String(pass)} pass, ${String(fail)} fail（readings: ${path.relative(ROOT, READINGS)}）`);
process.exit(fail === 0 ? 0 : 1);
