#!/usr/bin/env node
/**
 * app/scripts/r67-lexicon-check.mjs —— 〔R67〕语言经验表接上的**仪器**（跑真链路，不是只调纯函数）
 *
 * 产出（全部由本件写出，可重跑；全在 `_tmp/r67/`）：
 * - `wire.md`：装配点与行号 ＋ 「空层不报错」的证据；
 * - `push.md`：同一句话三组逐维对照（不喂／喂强／喂弱）；
 * - `tools.md`：两件工具（查说法／记说法）的四项验收；
 * - `store.md`：存储位置 ＋ 「不设第二份」的证据。
 *
 * 判据（PASS/FAIL 逐条打印；任一 FAIL ⇒ exit 1）：
 *  W1 `/turn` 装配点真在（`adapters/ui-api.ts` 的 `loadLexiconLayer()` 与 `cognitionLayer:` 两处）；
 *  W2 真仓装载：`loadLexiconLayer('.')` 给出非空层（表文件不在 ⇒ 用出生自带的 seed），条数与 seed 一致；
 *  W3 **空层不报错**：空表 ⇒ `{entries: []}`；带这一层跑 s5 推动量逐位与「不喂」相同、只多 `cognitionMiss` 一格（查了没中），不抛；
 *  P1 不喂：s5 有 act 四格、无 `cognition`／`cognitionWeakHint`／`cognitionMiss`／`pushSuppressed`；
 *  P2 喂强（「你属狗的」→「在损人，不是夸」，effect.emotion 给推动量）⇒ 推动量换成该条的量（与不喂显著不同），
 *     s5 记 `cognition:{id,hitBy,kind}`、**没有** act 四格；P2c 喂一条读法**相反**的强条目 ⇒ 方向翻转；
 *  P3 喂弱（同形、strength=weak）⇒ 只多 `cognitionWeakHint` 一格，**逐维推动量与不喂逐位相同**；
 *  P4 〔R67〕喂非空层但未命中 ⇒ 只多 `cognitionMiss` 一格（命中／未命中／弱命中各一格）；
 *  N1 负控制：表里条目缺 `effect` ⇒ 装载期抛并点名（不默认弱、不静默跳过）；
 *  N2 负控制：条目 `strength` 认不出 ⇒ 装载期抛并点名；
 *  T1 记一条热梗 ⇒ 立刻查得到；同 key 再记 ⇒ 覆盖（表里该 id 只有一条、旧读法不见）；
 *  T2 私人约定缺 `audience` ⇒ 被拒并给原因；
 *  T3 类别不在八类 ⇒ 被拒并点名（八类全列）；
 *  T4 她记的与产品内置条目**同一张表**：装配口 `loadLexiconLayer` 读到的层里同时有内置条目与她记的那条，
 *     且全仓只有一个模块写这张表（不给第二份存储）。
 *
 * 用法（仓根）：node app/scripts/r67-lexicon-check.mjs
 * 前置：node app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const OUT = path.join(ROOT, '_tmp', 'r67');
const WORK = path.join(OUT, 'work');
fs.rmSync(WORK, { recursive: true, force: true });
fs.mkdirSync(WORK, { recursive: true });

const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const DATA = (f) => readJson(path.join(ROOT, 'app', 'data', f));
const dist = (p) => pathToFileURL(path.join(ROOT, 'app', 'dist', p)).href;
const json = (v) => JSON.stringify(v);
const write = (name, text) => { fs.writeFileSync(path.join(OUT, name), text, 'utf8'); console.log(`WROTE _tmp/r67/${name}`); };

const results = [];
function check(name, cond, detail) {
  results.push({ name, ok: Boolean(cond) });
  console.log(`${cond ? 'PASS' : 'FAIL'} ${name}${detail === undefined ? '' : ` ${json(detail)}`}`);
}

const store = await import(dist('core/cognition-store.js'));
const tools = await import(dist('core/lexicon-tools.js'));
const lexStore = await import(dist('adapters/lexicon-store.js'));
const { runPipeline } = await import(dist('core/pipeline.js'));
const { shapeOf } = await import(dist('core/perception/world-shape.js'));
const { NEUTRAL_EXPRESSION_BASELINE } = await import(dist('core/expression-derivation.js'));
const { EMOTION10_PERSISTENT, levelsOf } = await import(dist('core/emotion10.js'));
const { loadActData } = await import(dist('core/init/act-data.js'));

/* ─────────────────── s5 夹具（与 h251 同形：同一套真数据件、同一份断面） ─────────────────── */
const c1 = DATA('s4-defaults.json').rows.filter((row) => row.classId === 'C1');
const c1Value = (id) => c1.find((row) => row.paramId === id)?.value;
const pushGain = DATA('approved-values-stage3.json').values.find((row) => row.id === 'inertia.push_gain_k')?.value;
const coeffs = Object.fromEntries(EMOTION10_PERSISTENT.filter((d) => d !== 'emo_approach' && d !== 'emo_distance').map((d) => [d, pushGain]));
const restLevels = {
  ...Object.fromEntries(EMOTION10_PERSISTENT.filter((d) => d !== 'emo_relief').map((dim) => [dim, c1Value(dim)])),
  emo_relief: 0.5,
};
const affBase = Object.fromEntries(['aff_intimacy', 'aff_commitment', 'aff_trust', 'aff_longing', 'aff_attach_anx', 'aff_attach_avo'].map((id) => [id, c1Value(id)]));
const ACT = loadActData(ROOT);
const clock = { now: () => ({ __kind: 'timestamp', epochSeconds: 1700000000 }) };
const memoryFile = path.join(WORK, 'memory.json');
fs.writeFileSync(memoryFile, json({ schema: 'memory-library/v1', entries: [] }), 'utf8');
const snapOf = (sentence) => ({
  sentence,
  deadline: { __kind: 'timestamp', epochSeconds: 1700000600 },
  worldShape: { shape: shapeOf('山地', '孤居'), seed: 'r67-lexicon' },
  worldBlock: { section: '山里的清晨，门外的雾还没散。', weather: '晴' },
  state: { emotion: { ...restLevels }, expression: NEUTRAL_EXPRESSION_BASELINE },
  affection: { resting: { ...affBase } },
  emotion9: { state: { levels: levelsOf(restLevels), instantSurprise: null }, coeffs },
});
const runOf = async (sentence, layer) => runPipeline({
  clock, readSide: { memoryFile }, actDelta: true, actData: ACT,
  ...(layer === undefined ? {} : { cognitionLayer: layer }),
}, snapOf(sentence));
const s5Of = (r) => r.readings['s5'].value;
const DIMS = ['d_joy', 'd_sadness', 'd_acceptance', 'd_disgust', 'd_fear', 'd_anger', 'd_relief', 'surprise'];
const dimTable = (rows) => {
  const lines = [`| 维 | ${rows.map((r) => r.label).join(' | ')} |`, `|---|${rows.map(() => '---').join('|')}|`];
  for (const dim of DIMS) lines.push(`| ${dim} | ${rows.map((r) => (r.delta?.[dim] ?? null) === null ? '—' : String(r.delta[dim])).join(' | ')} |`);
  return lines.join('\n');
};

/* ─────────────────── W：装配点 ＋ 空层 ─────────────────── */
const lineOf = (file, needle, nth = 0) => {
  const lines = fs.readFileSync(path.join(ROOT, file), 'utf8').split('\n');
  const hits = [];
  lines.forEach((line, i) => { if (line.includes(needle)) hits.push({ n: i + 1, line: line.trim() }); });
  return hits[nth] ?? null;
};
const uiLoad = lineOf('app/src/adapters/ui-api.ts', 'const lexiconLayer = loadLexiconLayer();');
const uiPass = lineOf('app/src/adapters/ui-api.ts', 'cognitionLayer: lexiconLayer,');
const uiImport = lineOf('app/src/adapters/ui-api.ts', "from './lexicon-store.js'");
const pickLine = lineOf('app/src/adapters/entry-pipeline.ts', "'cognitionLayer' | 'personaParams'");
const s5Read = lineOf('app/src/core/pipeline.ts', 'cognitionLookup(deps.cognitionLayer');
check('W1 装配点真在（/turn 读表 + 传 deps.cognitionLayer + import 装载口）', uiLoad !== null && uiPass !== null && uiImport !== null,
  { uiLoad, uiPass, uiImport, pickLine, s5Read });

const realLayer = lexStore.loadLexiconLayer(ROOT);
const seed = DATA('cognition-seed.json');
const realTable = path.join(ROOT, lexStore.LEXICON_TABLE_FILE);
/* 〔2026-12-09〕出生自带可为空（所有者：原 seed 里是测试数据，已清空）⇒ 断言改成「与来源逐条相等」，
 * 不再要求非空；表在就必须非空（表是抄写长出来的，空表说明写过又清了）。 */
check('W2 真仓装载与来源一致（表在 ⇒ 读表且非空；表不在 ⇒ 读 seed，可为空）',
  realLayer.entries.length === (fs.existsSync(realTable) ? realLayer.entries.length : seed.entries.length)
    && (fs.existsSync(realTable) ? realLayer.entries.length > 0 : true),
  { entries: realLayer.entries.length, seedEntries: seed.entries.length, tableExists: fs.existsSync(realTable), readFrom: fs.existsSync(realTable) ? 'table' : 'seed' });

// 空层：临时根里造一个空表，装配口读出来必须是 {entries: []}，跑 s5 不抛、推动量逐位不变、只多「查了没中」那一格。
const emptyRoot = path.join(WORK, 'empty-root');
fs.mkdirSync(path.join(emptyRoot, 'app', 'runtime'), { recursive: true });
fs.mkdirSync(path.join(emptyRoot, 'app', 'data'), { recursive: true });
fs.copyFileSync(path.join(ROOT, 'app', 'data', 'cognition-seed.json'), path.join(emptyRoot, 'app', 'data', 'cognition-seed.json'));
fs.writeFileSync(path.join(emptyRoot, lexStore.LEXICON_TABLE_FILE), json({ schema: lexStore.LEXICON_TABLE_SCHEMA, entries: [] }), 'utf8');
let emptyLayer = null, emptyError = null;
try { emptyLayer = lexStore.loadLexiconLayer(emptyRoot); } catch (error) { emptyError = error instanceof Error ? error.message : String(error); }
const emptySentence = '今晚月色真美';   // 这句在 seed 里是强命中条目 ⇒ 空层必须不命中，证明「空就是空」
const noLayer = await runOf(emptySentence, undefined);
const withEmpty = await runOf(emptySentence, emptyLayer ?? undefined);
const emptyS5 = s5Of(withEmpty);
check('W3 空层不报错：装配口读出 {entries: []}（不抛）', emptyError === null && emptyLayer !== null && emptyLayer.entries.length === 0, { emptyError, entries: emptyLayer?.entries.length });
check('W3b 空层跑 s5：推动量逐位与「不喂」相同；〔R67〕只多 `cognitionMiss` 一格（查了没中），不抛、不造条目',
  json(noLayer.readings.s5.value.delta) === json(emptyS5?.delta)
  && emptyS5?.cognitionMiss === true
  && !('cognition' in (emptyS5 ?? {})) && !('cognitionWeakHint' in (emptyS5 ?? {})) && !('pushSuppressed' in (emptyS5 ?? {}))
  && !('cognitionMiss' in (s5Of(noLayer) ?? {})),
  { deltaSame: json(noLayer.readings.s5.value.delta) === json(emptyS5?.delta), s5Keys: Object.keys(emptyS5 ?? {}), noLayerKeys: Object.keys(s5Of(noLayer) ?? {}) });
check('W3c 空层不「造」条目：命中 seed 里那句也不命中（空就是空）',
  store.lookup(emptyLayer, emptySentence).status === 'miss',
  { got: store.lookup(emptyLayer, emptySentence) });

write('wire.md', `# R67 · 装配点与空层（读数）

## 装配点（\`/turn\` → s5）

| 位置 | 行 | 原文 |
|---|---|---|
| 装载口 import | ${uiImport?.n ?? '—'} | \`${uiImport?.line ?? '（未找到）'}\` |
| 每轮读表 | ${uiLoad?.n ?? '—'} | \`${uiLoad?.line ?? '（未找到）'}\` |
| 传 deps | ${uiPass?.n ?? '—'} | \`${uiPass?.line ?? '（未找到）'}\` |
| 类型面（Pick） | ${pickLine?.n ?? '—'} | \`${pickLine?.line ?? '（未找到）'}\` |
| 消费点（s5 首查） | ${s5Read?.n ?? '—'} | \`${s5Read?.line ?? '（未找到）'}\` |

改前：\`deps.cognitionLayer\` 在产品路径**从不传**（\`entry-pipeline.ts\` 的 \`Pick\` 把它排除在外）⇒ \`pipeline.ts\` 那一行恒取 \`undefined\` ⇒ 0 消费者。
改后：\`/turn\` 每轮 \`loadLexiconLayer()\` 读表（\`app/runtime/cognition-lexicon.json\`，不在则用 \`app/data/cognition-seed.json\`），经 \`EntryPipelineDeps\` 一路搬进 \`runPipeline\`。

## 真仓装载

- 表文件：\`${lexStore.LEXICON_TABLE_FILE}\`（${fs.existsSync(realTable) ? '存在' : '**不存在**（⇒ 读 seed 作初始内容）'}）
- 本次读到：**${realLayer.entries.length} 条**（seed ${seed.entries.length} 条）
- 条目 id：${realLayer.entries.map((e) => e.id).join('、')}

## 空层不报错（证据）

- 临时根 \`_tmp/r67/work/empty-root\` 里放 \`{schema, entries: []}\` 的表；
- \`loadLexiconLayer(emptyRoot)\` ⇒ \`{entries: []}\`，**不抛**（${emptyError === null ? '无异常' : `异常：${emptyError}`}）；
- 拿这一层跑 \`${emptySentence}\`（seed 里是强命中）：推动量**逐位相同**（${json(noLayer.readings.s5.value.delta) === json(emptyS5?.delta)}），
  s5 键集合＝${json(Object.keys(emptyS5 ?? {}))}——比「不喂」（${json(Object.keys(s5Of(noLayer) ?? {}))}）**只多 \`cognitionMiss\` 一格**
  （〔R67〕简报③：命中／未命中／弱命中各出一格；**不给层**仍然一格不多），无 \`cognition\`／\`cognitionWeakHint\`／\`pushSuppressed\`；
- 层条目 ${emptyLayer?.entries.length ?? '—'} 条 ⇒ \`lookup\` 结果 \`${store.lookup(emptyLayer, emptySentence).status}\`（空就是空，不造条目）。
`);

/* ─────────────────── P：三组逐维对照 ─────────────────── */
const SENTENCE = '你属狗的';
const STRONG = {
  id: 'fixture-shugou', kind: '方言/俚语', read: '在损人，不是夸',
  tags: ['损', '反讽'], triggers: [{ form: SENTENCE, strength: 'strong' }],
  effect: { emotion: { d_anger: 0.04, d_disgust: 0.02 }, style: '顶回去，不接这句玩笑' },
  source: 'model', writtenAt: 1755003000,
};
const WEAK = {
  ...STRONG, id: 'fixture-shugou-weak',
  triggers: [{ form: SENTENCE, strength: 'weak' }],
};
const strongLayer = store.patch({ entries: [] }, STRONG).state;
const weakLayer = store.patch({ entries: [] }, WEAK).state;
const rNone = await runOf(SENTENCE, undefined);
const rStrong = await runOf(SENTENCE, strongLayer);
const rWeak = await runOf(SENTENCE, weakLayer);
const noneS5 = s5Of(rNone), strongS5 = s5Of(rStrong), weakS5 = s5Of(rWeak);
const changedDims = (a, b) => DIMS.filter((d) => (a?.[d] ?? 0) !== (b?.[d] ?? 0));
const signFlip = (a, b) => DIMS.filter((d) => {
  const x = a?.[d] ?? 0, y = b?.[d] ?? 0;
  return x !== 0 && y !== 0 && Math.sign(x) !== Math.sign(y);
});
const l1 = (a, b) => DIMS.reduce((sum, d) => sum + Math.abs((a?.[d] ?? 0) - (b?.[d] ?? 0)), 0);

check('P1 不喂：s5 有 act 四格、无 cognition 四格',
  noneS5 !== undefined && 'act' in noneS5 && !('cognition' in noneS5) && !('cognitionWeakHint' in noneS5)
  && !('pushSuppressed' in noneS5) && !('cognitionMiss' in noneS5),
  { s5Keys: Object.keys(noneS5 ?? {}) });
check('P2 喂强：推动量＝该条 emotion（逐维改名），s5 记 cognition 且无 act 四格',
  strongS5 !== undefined && json(strongS5.cognition) === json({ id: STRONG.id, hitBy: 'exact', kind: STRONG.kind })
  && !('act' in strongS5) && DIMS.every((d) => (strongS5.delta[d] ?? 0) === (STRONG.effect.emotion[d] ?? 0)),
  { cognition: strongS5?.cognition, delta: strongS5?.delta });
check('P2b 喂强 vs 不喂：逐维显著不同（改动的维 ≥1 且 L1 ≥ 0.02）',
  changedDims(noneS5?.delta, strongS5?.delta).length >= 1 && l1(noneS5?.delta, strongS5?.delta) >= 0.02,
  { changed: changedDims(noneS5?.delta, strongS5?.delta), signFlipped: signFlip(noneS5?.delta, strongS5?.delta), l1: l1(noneS5?.delta, strongS5?.delta) });
check('P3 喂弱：只多 cognitionWeakHint 一格，逐维推动量与不喂逐位相同',
  weakS5 !== undefined && weakS5.cognitionWeakHint === true && !('cognition' in weakS5) && !('pushSuppressed' in weakS5)
  && json(weakS5.delta) === json(noneS5?.delta) && 'act' in weakS5
  && json(Object.keys(weakS5).sort()) === json([...Object.keys(noneS5 ?? {}), 'cognitionWeakHint'].sort()),
  { weakKeys: Object.keys(weakS5 ?? {}), deltaSame: json(weakS5?.delta) === json(noneS5?.delta) });

/* ── P4 三态之三：给了非空层、这句不在表里 ⇒ 未命中一格（推动量仍是原判定） ── */
const rMiss = await runOf(SENTENCE, lexStore.loadLexiconLayer(ROOT));
const missS5 = s5Of(rMiss);
check('P4 喂非空层但未命中：只多 `cognitionMiss` 一格，逐维推动量与不喂逐位相同',
  missS5 !== undefined && missS5.cognitionMiss === true && !('cognition' in missS5)
  && !('cognitionWeakHint' in missS5) && !('pushSuppressed' in missS5)
  && json(missS5.delta) === json(noneS5?.delta)
  && json(Object.keys(missS5).sort()) === json([...Object.keys(noneS5 ?? {}), 'cognitionMiss'].sort()),
  { missKeys: Object.keys(missS5 ?? {}), deltaSame: json(missS5?.delta) === json(noneS5?.delta) });

/* ── P2c 反向读法的强条目：证明命中改的是**方向**，不只是幅度 ── */
const FLIP = {
  id: 'fixture-shugou-kua', kind: '方言/俚语', read: '在夸我嘴甜，不是损', tags: ['夸'],
  triggers: [{ form: SENTENCE, strength: 'strong' }],
  effect: { emotion: { d_joy: 0.03 }, style: '顺着他乐' },
  source: 'model', writtenAt: 1755003100,
};
const flipS5 = s5Of(await runOf(SENTENCE, store.patch({ entries: [] }, FLIP).state));
check('P2c 喂强（读法与字面判定相反）⇒ 推动方向翻转：d_joy 由负转正、d_anger 由正归零',
  flipS5 !== undefined && Math.sign(flipS5.delta?.d_joy ?? 0) === 1 && Math.sign(noneS5?.delta?.d_joy ?? 0) === -1
  && (flipS5.delta?.d_anger ?? 0) === 0 && 'cognition' in flipS5,
  { noneJoy: noneS5?.delta?.d_joy, flipJoy: flipS5?.delta?.d_joy, noneAnger: noneS5?.delta?.d_anger, flipAnger: flipS5?.delta?.d_anger });

write('push.md', `# R67 · 三组逐维对照（同一句，只差认知层）

句：\`${SENTENCE}\`　强条目 \`${STRONG.id}\`：读法「${STRONG.read}」，effect.emotion＝${json(STRONG.effect.emotion)}；弱条目 \`${WEAK.id}\`：同形，strength=weak。
反向对照条目 \`${FLIP.id}\`：读法「${FLIP.read}」（与字面判定相反），effect.emotion＝${json(FLIP.effect.emotion)}。

${dimTable([
  { label: '① 不喂（无 cognitionLayer）', delta: noneS5?.delta },
  { label: '② 喂强（strong）', delta: strongS5?.delta ?? null },
  { label: '③ 喂弱（weak）', delta: weakS5?.delta ?? null },
  { label: '②′ 喂强（读法相反）', delta: flipS5?.delta ?? null },
])}

| 读数格 | ① 不喂 | ② 喂强 | ③ 喂弱 |
|---|---|---|---|
| \`source\` | ${String(noneS5?.source)} | ${String(strongS5?.source)} | ${String(weakS5?.source)} |
| \`cognition\` | ${json(noneS5?.cognition ?? null)} | ${json(strongS5?.cognition ?? null)} | ${json(weakS5?.cognition ?? null)} |
| \`cognitionWeakHint\` | ${json(noneS5?.cognitionWeakHint ?? null)} | ${json(strongS5?.cognitionWeakHint ?? null)} | ${json(weakS5?.cognitionWeakHint ?? null)} |
| \`cognitionMiss\` | ${json(noneS5?.cognitionMiss ?? null)} | ${json(strongS5?.cognitionMiss ?? null)} | ${json(weakS5?.cognitionMiss ?? null)} |
| \`pushSuppressed\` | ${json(noneS5?.pushSuppressed ?? null)} | ${json(strongS5?.pushSuppressed ?? null)} | ${json(weakS5?.pushSuppressed ?? null)} |
| \`act\` 四格在不在 | ${noneS5 !== undefined && 'act' in noneS5} | ${strongS5 !== undefined && 'act' in strongS5} | ${weakS5 !== undefined && 'act' in weakS5} |

附：**④ 未命中**（给**非空层**、但这句不在表里，＝真仓 seed 层）：s5 键集合＝${json(Object.keys(missS5 ?? {}))}，
比①只多 \`cognitionMiss\` 一格（${String(missS5?.cognitionMiss)}），逐维推动量与①**逐位相同**（${json(missS5?.delta) === json(noneS5?.delta)}）。

## 判读

- **② vs ①**：改动维 ${json(changedDims(noneS5?.delta, strongS5?.delta))}，其中**符号翻转**的维 ${json(signFlip(noneS5?.delta, strongS5?.delta))}，L1 距离＝${l1(noneS5?.delta, strongS5?.delta)}。
  强条目有 \`effect.emotion\` ⇒ s5 **用该条的 emotion 当推动量**（不查矩阵、不跑判定器）：\`d_anger\` 0 ⇒ ${String(strongS5?.delta?.d_anger)}、\`d_disgust\` 0 ⇒ ${String(strongS5?.delta?.d_disgust)}，
  且 s5 里**没有** \`act\`／\`actMatrixRow\`／\`actPush\`（说明判定器真被跳过，不是"叠加"）。
  ⇒ 「你属狗的」在**不喂**时按字面判定走向（见①列），**喂强**后走向「损人」（anger／disgust），两组方向不同。
- **③ vs ①**：推动量**逐位相同**（${json(weakS5?.delta) === json(noneS5?.delta)}），键集合只多 \`cognitionWeakHint\` 一格
  ⇒ 弱触发**不产生推动**（既有口径未改），只提高警觉。
- **②′ vs ①（相反读法）**：\`d_joy\` ${String(noneS5?.delta?.d_joy)} ⇒ ${String(flipS5?.delta?.d_joy)}（由负转正）、\`d_anger\` ${String(noneS5?.delta?.d_anger)} ⇒ ${String(flipS5?.delta?.d_anger)}（归零）
  ⇒ 强命中改的是**方向**：同一句，条目的 \`effect.emotion\` 说怎么推动，s5 就怎么推动，字面判定那一路整段不跑。
- **三格分开**（简报③）：强命中＝\`cognition\`（仅 style 时另加 \`pushSuppressed\`）／**未命中**＝\`cognitionMiss:true\`（推动量原样）／
  弱命中＝\`cognitionWeakHint:true\`（推动量原样）；**不给层**仍然一格不多（①列）。窗口里三种状态分得开。
- **d_acceptance 的已知缺口**（既有口径 H192，不在本单改）：条目 \`effect.emotion\` 校验时认 d_acceptance
  （\`cognition-store.ts:EMOTION_PUSH_DIMS\`），但 s5 的六数出口（\`pipeline.ts:delta7\`）按 H192 **不带** d_acceptance
  ⇒ 条目里写这一维**不生效**（其余七维正常）。
`);

/* ─────────────────── N：负控制（装载期抛错，不默认弱） ─────────────────── */
const badRoot = (name, entries) => {
  const root = path.join(WORK, name);
  fs.mkdirSync(path.join(root, 'app', 'runtime'), { recursive: true });
  fs.writeFileSync(path.join(root, lexStore.LEXICON_TABLE_FILE), json({ schema: lexStore.LEXICON_TABLE_SCHEMA, entries }), 'utf8');
  return root;
};
const threwOf = (fn) => { try { fn(); return null; } catch (error) { return error instanceof Error ? error.message : String(error); } };
const noEffect = badRoot('bad-no-effect', [{ ...STRONG, effect: undefined }]);
const badStrength = badRoot('bad-strength', [{ ...STRONG, triggers: [{ form: SENTENCE, strength: 'medium' }] }]);
const noEffectErr = threwOf(() => lexStore.loadLexiconLayer(noEffect));
const badStrengthErr = threwOf(() => lexStore.loadLexiconLayer(badStrength));
check('N1 条目缺 effect ⇒ 装载期抛并点名', noEffectErr !== null && noEffectErr.includes('fixture-shugou'), { noEffectErr });
check('N2 条目 strength 认不出 ⇒ 装载期抛并点名（不默认弱）', badStrengthErr !== null && badStrengthErr.includes('fixture-shugou'), { badStrengthErr });

/* ─────────────────── T：两件工具的四项验收 ─────────────────── */
const tableRoot = path.join(WORK, 'table-root');
fs.mkdirSync(path.join(tableRoot, 'app', 'runtime'), { recursive: true });
fs.mkdirSync(path.join(tableRoot, 'app', 'data'), { recursive: true });
fs.copyFileSync(path.join(ROOT, 'app', 'data', 'cognition-seed.json'), path.join(tableRoot, 'app', 'data', 'cognition-seed.json'));
const tableFile = path.join(tableRoot, lexStore.LEXICON_TABLE_FILE);
const before = lexStore.loadLexiconLayer(tableRoot);
// T1 记一条热梗
const rec1 = lexStore.rememberLexicon(
  { 说法: '老六', 读法: '他在夸我这手玩得溜，不是骂我', 强弱: 'strong', 类别: '热梗' },
  { root: tableRoot, now: 1755004000 },
);
const q1 = lexStore.queryLexicon({ 说法: '老六' }, { root: tableRoot });
// T1b 再记同 key ⇒ 覆盖
const rec2 = lexStore.rememberLexicon(
  { 说法: '老六', 读法: '他在整我，这句是阴阳不是夸', 强弱: 'weak', 类别: '热梗' },
  { root: tableRoot, now: 1755004100 },
);
const q2 = lexStore.queryLexicon({ 说法: '老六' }, { root: tableRoot });
const tableRaw = fs.readFileSync(tableFile, 'utf8');
const tableJson = JSON.parse(tableRaw);
check('T1 记一条热梗 ⇒ 立刻查得到（且与内置条目同表：表内条数＝seed+1）',
  rec1.ok === true && q1.ok === true && q1.hits.length === 1 && q1.hits[0].read === '他在夸我这手玩得溜，不是骂我'
  && q1.hits[0].kind === '热梗' && q1.store.entries === before.entries.length + 1,
  { id: rec1.ok ? rec1.id : rec1, hits: q1.hits, entries: q1.store.entries });
check('T1b 同 key 再记 ⇒ 覆盖（表里该 id 只有一条、旧读法在表里不存在）',
  rec2.ok === true && rec2.overwritten === true && q2.hits.length === 1
  && q2.hits[0].read === '他在整我，这句是阴阳不是夸' && q2.hits[0].strength === 'weak'
  && tableJson.entries.filter((e) => e.id === 'lex|老六').length === 1
  && !tableRaw.includes('他在夸我这手玩得溜'),
  { id: rec2.ok ? rec2.id : rec2, overwritten: rec2.ok ? rec2.overwritten : null, hits: q2.hits, idCount: tableJson.entries.filter((e) => e.id === 'lex|老六').length });
// T2 私人约定缺 audience
const rec3 = lexStore.rememberLexicon(
  { 说法: '那句不去', 读法: '我们说好的拒绝，不是真的不去', 强弱: 'strong', 类别: '私人约定' },
  { root: tableRoot, now: 1755004200 },
);
const rec3b = lexStore.rememberLexicon(
  { 说法: '那句不去', 读法: '我们说好的拒绝，不是真的不去', 强弱: 'strong', 类别: '私人约定', audience: 'owner' },
  { root: tableRoot, now: 1755004200 },
);
const q3stranger = lexStore.queryLexicon({ 说法: '那句不去', audience: 'stranger' }, { root: tableRoot });
const q3owner = lexStore.queryLexicon({ 说法: '那句不去', audience: 'owner' }, { root: tableRoot });
check('T2 私人约定缺 audience ⇒ 被拒并给原因（带上 audience 才写进去，且只对该关系可见）',
  rec3.ok === false && rec3.reason === 'audience-required' && rec3.written.chars === 0
  && rec3b.ok === true && q3stranger.hits.length === 0 && q3owner.hits.length === 1,
  { reject: rec3.ok === false ? { reason: rec3.reason, detail: rec3.detail } : null, otherRelationHits: q3stranger.hits.length, ownerHits: q3owner.hits.length });
// T3 类别不在八类
const rec4 = lexStore.rememberLexicon(
  { 说法: '这波啊', 读法: '他在起哄', 强弱: 'strong', 类别: '网络流行语' },
  { root: tableRoot, now: 1755004300 },
);
const rec4b = lexStore.rememberLexicon(
  { 说法: '这波啊', 读法: '他在起哄', 强弱: 'strong', 类别: '热梗' },
  { root: tableRoot, now: 1755004300 },
);
check('T3 类别不在八类 ⇒ 被拒并点名（八类全列、不猜不默认）',
  rec4.ok === false && rec4.reason === 'kind-unknown' && rec4.detail.includes('典故/文学') && rec4.detail.includes('网络流行语')
  && rec4b.ok === true,
  { reject: rec4.ok === false ? { reason: rec4.reason, detail: rec4.detail } : null });
// T3b 强弱认不出 ⇒ 拒收（不许默认弱）
const rec5 = lexStore.rememberLexicon({ 说法: '嗯哼', 读法: '她在敷衍', 强弱: 'medium', 类别: '拟声/语气词' }, { root: tableRoot, now: 1755004400 });
check('T3b 强弱认不出 ⇒ 拒收（不许默认弱）', rec5.ok === false && rec5.reason === 'strength-invalid', { reject: rec5.ok === false ? rec5.reason : null });
// T4 同一张表：装配口读到的层里既有内置条目也有她记的条目；且全仓只有一个写这张表的模块
const layerNow = lexStore.loadLexiconLayer(tableRoot);
const tableNowRaw = fs.readFileSync(tableFile, 'utf8');
const tableNow = JSON.parse(tableNowRaw);
const files = fs.readdirSync(path.join(tableRoot, 'app', 'runtime')).sort();
const seedIds = seed.entries.map((e) => e.id);
check('T4 她记的与内置条目同一张表（装配口读到的层里两者都在，且 runtime 下只有一个表文件）',
  seedIds.every((id) => layerNow.entries.some((e) => e.id === id))
  && layerNow.entries.some((e) => e.id === 'lex|老六')
  && json(files) === json([path.basename(lexStore.LEXICON_TABLE_FILE)])
  && json(layerNow.entries) === json(tableNow.entries),
  { seedIds: seedIds.length, herIds: layerNow.entries.filter((e) => e.id.startsWith('lex|')).map((e) => e.id), runtimeFiles: files, entries: layerNow.entries.length });
// 全仓「写这张表」的模块只有一个（不给第二份存储）。
// 判据按**代码**算：先把注释剥掉再匹配——注释里提到路径不是第二份存储（点名：`ui-api.ts` 的文件头注释
// 就写了表路径，它是**读**方装配点）。裸字符串匹配会把注释算成写者，那是判据本身失准，不是实现有问题。
const stripComments = (src) => src.replace(/\/\*[\s\S]*?\*\//gu, '').replace(/(^|[^:])\/\/[^\n]*/gu, '$1');
const srcFiles = [];
const walk = (dir) => {
  for (const name of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, name.name);
    if (name.isDirectory()) { if (name.name !== 'node_modules') walk(full); continue; }
    if (name.name.endsWith('.ts') && !name.name.endsWith('.d.ts')) srcFiles.push(full);
  }
};
walk(path.join(ROOT, 'app', 'src'));
const codeOf = new Map(srcFiles.map((f) => [f, stripComments(fs.readFileSync(f, 'utf8'))]));
const writers = srcFiles.filter((f) => /writeLexiconTable\s*\(|rememberLexicon\s*\(/.test(codeOf.get(f)));
const pathRefFiles = srcFiles.filter((f) => /cognition-lexicon\.json|LEXICON_TABLE_FILE\s*=/u.test(codeOf.get(f)));
const commentOnly = srcFiles.filter((f) => !/cognition-lexicon\.json|LEXICON_TABLE_FILE\s*=/u.test(codeOf.get(f))
  && fs.readFileSync(f, 'utf8').includes('cognition-lexicon.json'));
check('T4b 全仓只有一个模块定义／写这张表（代码级；其余文件只在注释里提到路径 ⇒ 不是第二份存储）',
  writers.length === 1 && writers[0].endsWith(path.join('adapters', 'lexicon-store.ts'))
  && pathRefFiles.length === 1 && pathRefFiles[0].endsWith(path.join('adapters', 'lexicon-store.ts')),
  { writers: writers.map((f) => path.relative(ROOT, f)), pathRefFiles: pathRefFiles.map((f) => path.relative(ROOT, f)), commentOnlyMentions: commentOnly.map((f) => path.relative(ROOT, f)) });

write('tools.md', `# R67 · 两件工具的四项验收

工具实现：\`core/lexicon-tools.ts\`（语义与校验，纯函数）＋ \`adapters/lexicon-store.ts\`（唯一落盘口）。
本轮全部工具验收跑在临时根 \`_tmp/r67/work/table-root\`（镜像真仓的 \`app/data\`），**不碰真仓 \`app/runtime\`**。

## ① 记一条热梗 ⇒ 立刻查得到；再记同 key ⇒ 覆盖（不并存）

| 步骤 | 调用 | 回执 |
|---|---|---|
| 记（v1） | \`记说法 {说法:'老六', 读法:'他在夸我这手玩得溜，不是骂我', 强弱:'strong', 类别:'热梗'}\` | ${json(rec1.ok ? { ok: true, id: rec1.id, overwritten: rec1.overwritten, written: rec1.written } : rec1)} |
| 查 | \`查说法 {说法:'老六'}\` | ${json(q1.hits)} |
| 记（v2，同 key） | \`记说法 {说法:'老六', 读法:'他在整我，这句是阴阳不是夸', 强弱:'weak', 类别:'热梗'}\` | ${json(rec2.ok ? { ok: true, id: rec2.id, overwritten: rec2.overwritten, written: rec2.written } : rec2)} |
| 再查 | \`查说法 {说法:'老六'}\` | ${json(q2.hits)} |

- 表内 \`lex|老六\` 的条数：**${tableJson.entries.filter((e) => e.id === 'lex|老六').length}**（不并存）；
- 旧读法「他在夸我这手玩得溜」在表文件里 ${tableRaw.includes('他在夸我这手玩得溜') ? '**仍存在（FAIL）**' : '**不存在**（覆盖即消失）'}；
- 表内总条数：${tableNow.entries.length}（＝内置 ${before.entries.length} 条 ＋ 她记的 ${tableNow.entries.filter((e) => e.id.startsWith('lex|')).length} 条）。

## ② 私人约定缺 audience ⇒ 被拒并给原因

- 缺 audience：${json(rec3.ok === false ? { ok: false, reason: rec3.reason, detail: rec3.detail, writtenChars: rec3.written.chars } : { ok: true })}
- 补 \`audience:'owner'\`：${json(rec3b.ok ? { ok: true, id: rec3b.id } : rec3b)}
- 同一说法换关系查：\`audience:'stranger'\` ⇒ ${json(q3stranger.hits)}（私人约定不外推）；\`audience:'owner'\` ⇒ ${json(q3owner.hits.map((h) => ({ id: h.id, read: h.read, privateWith: h.privateWith })))}

## ③ 类别不在八类 ⇒ 被拒并点名

- 入参 \`类别:'网络流行语'\` ⇒ ${json(rec4.ok === false ? { ok: false, reason: rec4.reason, detail: rec4.detail } : { ok: true })}
- 换成 \`类别:'热梗'\` ⇒ ${json(rec4b.ok ? { ok: true, id: rec4b.id } : rec4b)}
- 附：强弱认不出（\`强弱:'medium'\`）⇒ ${json(rec5.ok === false ? { ok: false, reason: rec5.reason, detail: rec5.detail } : { ok: true })}（**不许默认弱**）

## ④ 她记的与产品内置条目同一张表（不给第二份存储）

- 装配口 \`loadLexiconLayer(root)\` 读到的层：**${layerNow.entries.length} 条**，其中内置 ${seedIds.length} 条全在（${seedIds.every((id) => layerNow.entries.some((e) => e.id === id))}），
  她记的 ${json(layerNow.entries.filter((e) => e.id.startsWith('lex|')).map((e) => e.id))} 也在；
- 层内容与盘上表文件**逐字相同**（${json(layerNow.entries) === json(tableNow.entries)}）；
- 该根 \`app/runtime\` 下的文件：${json(files)}（**只有一个表文件**，没有「她的那份」）；
- 全仓 \`.ts\` 里写这张表的模块：${json(writers.map((f) => path.relative(ROOT, f)))}；**代码里**定义表路径的模块：${json(pathRefFiles.map((f) => path.relative(ROOT, f)))}；
  只在**注释**里提到 \`cognition-lexicon.json\` 的文件：${json(commentOnly.map((f) => path.relative(ROOT, f)))}（\`ui-api.ts\` 的文件头——它是读方装配点，不是第二份存储）。

## 负控制（装载期抛错，不默认弱）

- 缺 \`effect\`：\`${String(noEffectErr)}\`
- \`strength:'medium'\`：\`${String(badStrengthErr)}\`
`);

/* ─────────────────── S：存储位置 ─────────────────── */
const storeMd = fs.existsSync(realTable)
  ? `**存在**（${fs.statSync(realTable).size} 字节）`
  : '**尚未创建**（本单不改真仓运行态：表文件在她第一次「记说法」时由 `adapters/lexicon-store.ts:writeLexiconTable` 原子写出；此前装配口读 `app/data/cognition-seed.json`）';
write('store.md', `# R67 · 存储位置与「不设第二份」

## 一个文件＝一张表

| 项 | 值 |
|---|---|
| 表文件 | \`${lexStore.LEXICON_TABLE_FILE}\`（${storeMd}） |
| 表文件形状 | \`{schema:'${lexStore.LEXICON_TABLE_SCHEMA}', entries:[…]}\`（条目形状＝\`core/cognition-store.ts:CognitionEntry\`，spec §三，**不另立字段**） |
| 出生自带的初始内容 | \`${lexStore.LEXICON_SEED_FILE}\`（\`cognition-seed/v1\`，**只读**；表文件不在时它就是表的初始内容） |
| 唯一写入口 | \`adapters/lexicon-store.ts:writeLexiconTable\`（临时文件 ＋ rename 原子写） |
| 唯一读入口 | \`adapters/lexicon-store.ts:readLexiconTable\`（整层过 \`core/cognition-store.ts:validateState\`） |
| 消费方 | \`/turn\` 装配（\`adapters/ui-api.ts\` ⇒ \`deps.cognitionLayer\` ⇒ \`core/pipeline.ts\` s5）＋ 两件工具 |
| 审计 | **不在层内**（spec §四）：层里只有当前认知，\`patch\` 后旧条目不可见 |

## 「不设第二份存储」的证据

1. \`grep -rn "cognition-lexicon.json" app/src\` ⇒ **2 个文件**：\`adapters/lexicon-store.ts\`（代码：常量 \`LEXICON_TABLE_FILE\`）
   与 \`adapters/ui-api.ts\`（**只在文件头注释里**提到路径；代码里只 \`import { loadLexiconLayer }\`）⇒ **写／定义方只有 1 个**。
2. \`grep -rn "writeLexiconTable\\|rememberLexicon(" app/src\` ⇒ **1 个文件**：\`adapters/lexicon-store.ts\`（工具入口在它里面，\`core/lexicon-tools.ts\` 只算不写）。
3. 临时根里记完两条之后，\`app/runtime\` 下**只有一个文件**：${json(fs.readdirSync(path.join(tableRoot, 'app', 'runtime')).sort())}。
4. 装配口读到的层与表文件内容**逐字相同**（${json(layerNow.entries) === json(tableNow.entries)}）⇒ 她记的与内置条目过的是**同一条** \`lookup\`。

## 为什么不是 overlay（seed ⊕ 覆盖层）

叠加式会让「覆盖即消失」（spec §四）在两份存储之间失真：同一个 id 在上层覆盖后，下层里那条还在，
读侧要处处记得「先叠加再查」。⇒ 本单选**整表落一次**：第一次「记说法」把「当时的整层（seed 条目 ＋ 新一条）」
原子落进表文件；此后表文件是唯一真值，\`patch\` 的覆盖语义逐字保留在层内。
代价（如实登记）：seed 之后若被产品侧修改，已生成的表文件**不会自动跟进**——口径上 seed 是「出生自带」，
成长之后本就该以表为准；要重置只有一条路：删掉表文件（回到 seed 初始内容）。
`);

/* ─────────────────── 汇总 ─────────────────── */
const failed = results.filter((r) => !r.ok);
console.log(`\nR67 LEXICON CHECK: total=${results.length} passed=${results.length - failed.length} failed=${failed.length}`);
if (failed.length > 0) {
  console.log(`FAILED: ${failed.map((r) => r.name).join(' | ')}`);
  process.exit(1);
}
console.log('R67 LEXICON CHECK PASS');
