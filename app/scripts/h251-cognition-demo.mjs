#!/usr/bin/env node
/**
 * app/scripts/h251-cognition-demo.mjs —— 〔H251〕**认知层最小版**的演示／自检（跑运行链路 `runPipeline`，不是只调纯函数）
 *
 * 产出（全在 `_tmp/h251/`，由本件写出，可重跑）：
 * - `lookup-cases.jsonl`：≥12 条检索用例（精确／通配／前缀／未命中／弱触发／私人约定），逐条带**期望值与实际值**；
 * - `patches.jsonl`：覆盖式写入的演示（同 id 两次 patch ⇒ 读回只剩一条，旧 read 在层里**查无**）；
 * - `loop.jsonl`：20 句「给认知层前 / 给认知层后」的 s5 读数对比（同一句、同一套夹具，只差 `deps.cognitionLayer`）；
 * - `_tmp/h251/lookup-cases/…` 无。
 *
 * 判据（PASS/FAIL 逐条打印；任一 FAIL ⇒ exit 1）：
 *  C1 seed 形状：`app/data/cognition-seed.json` ≥8 条、**不含**私人约定、§三字段齐全、kind 在清单内；
 *  C2 检索三级：精确整句 ⇒ `exact`；句中通配 ⇒ `wildcard`；句中字面 ⇒ `prefix`；无关句 ⇒ `miss`；
 *  C3 弱触发：单独命中只给 `cognitionWeakHint`，推动量与「不给认知层」逐位相同；
 *  C4 私人约定：`kind='私人约定'` 只在 `audience` 对上时可见，关系不符 ⇒ 未命中且 `privateSkipped` 点名；
 *  C5 覆盖即消失：同 id 二次 patch ⇒ 层里那个 id 只有一条、`read` 是新值、旧 `read` **在层内不存在**；
 *  C6 接线（真实链路）：强触发＋emotion ⇒ s5.delta 逐位＝该条 emotion（全 0 起底）、s5 里**没有** act 四格、
 *     `cognition={id,hitBy,kind}`；只有 style ⇒ 推动量全 0 ＋ `pushSuppressed:true` ＋ `cognition={id,hitBy,style}`；
 *  C7 〔R67 改口径〕未命中 ⇒ 推动量与「不给认知层」**逐位相同**，读数键集合**恰好多** `cognitionMiss` 一格
 *     （改前＝整份读数逐字相同；R67 简报③要求命中／未命中／弱命中各出一格）；弱触发行只多 `cognitionWeakHint` 一格。
 *
 * 用法（仓根）：node app/scripts/h251-cognition-demo.mjs
 * 前置：node app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const OUT = path.join(ROOT, '_tmp', 'h251');
fs.mkdirSync(OUT, { recursive: true });
const DATA = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, 'app', 'data', f), 'utf8'));
const dist = (p) => pathToFileURL(path.join(ROOT, 'app', 'dist', p)).href;
const json = (v) => JSON.stringify(v);

const { runPipeline } = await import(dist('core/pipeline.js'));
const { shapeOf } = await import(dist('core/perception/world-shape.js'));
const { NEUTRAL_EXPRESSION_BASELINE } = await import(dist('core/expression-derivation.js'));
const { EMOTION10_PERSISTENT, levelsOf } = await import(dist('core/emotion10.js'));
const { loadActData } = await import(dist('core/init/act-data.js'));
const store = await import(dist('core/cognition-store.js'));

const results = [];
function check(name, cond, detail) {
  results.push({ name, ok: Boolean(cond) });
  console.log(`${cond ? 'PASS' : 'FAIL'} ${name}${detail === undefined ? '' : ` ${json(detail)}`}`);
}
const writeJsonl = (name, rows) => {
  fs.writeFileSync(path.join(OUT, name), rows.map((row) => json(row)).join('\n') + '\n', 'utf8');
  console.log(`WROTE _tmp/h251/${name} rows=${rows.length}`);
};

/* ─────────────────── C1 seed 形状 ─────────────────── */
/* 〔2026-12-09〕生产 seed 已清空（所有者：里面原先是测试数据）⇒ 形状演示改读夹具。 */
const seedFile = JSON.parse(fs.readFileSync(path.join(ROOT, 'app', 'selfcheck', 'fixtures', 'cognition-seed-demo.json'), 'utf8'));
const seedState = { entries: seedFile.entries };
const KINDS = [...store.COGNITION_KINDS];
const shapeOk = (e) => typeof e.id === 'string' && e.id !== ''
  && KINDS.includes(e.kind)
  && typeof e.read === 'string' && e.read.length >= 8
  && Array.isArray(e.tags) && Array.isArray(e.triggers) && e.triggers.length > 0
  && e.triggers.every((t) => typeof t.form === 'string' && (t.strength === 'strong' || t.strength === 'weak'))
  && e.effect !== null && typeof e.effect === 'object'
  && (e.effect.emotion !== undefined || typeof e.effect.style === 'string')
  && ['model', 'owner', 'corpus'].includes(e.source)
  && typeof e.writtenAt === 'number';
check('C1 seed ≥8 条', seedState.entries.length >= 8, { count: seedState.entries.length });
check('C1 seed 不含私人约定（spec §七⑤）', seedState.entries.every((e) => e.kind !== '私人约定'));
check('C1 seed 每条 §三 字段齐全 + kind 在清单内', seedState.entries.every(shapeOk),
  seedState.entries.filter((e) => !shapeOk(e)).map((e) => e.id));
check('C1 seed 覆盖要求的类型（典故／热梗／口语省略／行业专业／拟声语气）', [
  '典故/文学', '热梗', '口语省略/倒装', '行业/专业词', '拟声/语气词',
].every((k) => seedState.entries.some((e) => e.kind === k)));
check('C1 rickroll 触发器含强/弱两种', (() => {
  const e = seedState.entries.find((x) => x.id === 'rickroll');
  return e !== undefined && new Set(e.triggers.map((t) => t.strength)).size === 2;
})());

/* ─────────────────── C2/C3/C4 检索用例 ─────────────────── */
// 私人约定只用**夹具条目**（seed 里不许有，spec §七⑤）；别的关系 id 用来验「不外推」。
const PRIVATE = {
  id: 'bushu-off', kind: '私人约定', read: '他说「那句不去」指我们之间那次说好的拒绝，不是真的不去',
  tags: ['私人约定', '省略'],
  triggers: [{ form: '那句不去', strength: 'strong' }],
  effect: { emotion: { d_joy: 0.01 }, style: '按我们的约定接话' },
  source: 'model', writtenAt: 1755001000, privateWith: 'owner',
};
const withPrivate = store.patch(seedState, PRIVATE).state;
check('C4a patch 私人约定（夹具）成功：层内多一条', withPrivate.entries.length === seedState.entries.length + 1);

const CASES = [
  { text: '今晚月色真美', expect: { status: 'hit', hitBy: 'exact', id: 'moonlight' }, why: '整句＝触发形式（归一化精确）' },
  { text: '他刚才说「今晚月色真好」。', expect: { status: 'hit', hitBy: 'wildcard', id: 'moonlight' }, why: '`今晚月色真{美|好}` 通配落在句中（标点被归一化掉）' },
  { text: '他说这句是留白，你懂吗', expect: { status: 'hit', hitBy: 'prefix', id: 'liubai' }, why: '字面形式落在句中（更长的表达里）' },
  { text: '你听过 never gonna give you up 吗', expect: { status: 'hit', hitBy: 'prefix', id: 'rickroll' }, why: '整句≠形式 ⇒ 第二级字面命中' },
  { text: 'never gonna', expect: { status: 'hit', hitBy: 'exact', id: 'rickroll', strength: 'weak' }, why: '弱触发整句命中：命中方式仍是精确，但强度是弱' },
  { text: '他跟我說「今晚月色眞美」', expect: { status: 'hit', id: 'moonlight' }, why: '繁简＋标点：`說`→说、`眞`→真、引号被删' },
  { text: '雨女无瓜，别问了', expect: { status: 'hit', hitBy: 'prefix', id: 'yunvuwugua' }, why: '谐音条目' },
  { text: '整得挺好', expect: { status: 'hit', hitBy: 'exact', id: 'zhengtinghao' }, why: '另一条触发形式整句命中' },
  { text: '嗷呜！', expect: { status: 'hit', hitBy: 'exact', id: 'aowu' }, why: '拟声词＋感叹号（标点删掉）' },
  { text: '今天下雨了，出门记得带伞', expect: { status: 'miss' }, why: '三级全不中' },
  { text: '你怎么又忘了', expect: { status: 'miss' }, why: '三级全不中（这句走原判定，不是梗）' },
  { text: '', expect: { status: 'miss' }, why: '空句：归一化后没有字符' },
  { text: '那句不去', expect: { status: 'miss', privateSkipped: ['bushu-off'] }, why: '私人约定：不给 audience（关系不明）⇒ 不外推' },
  { text: '那句不去', audience: 'stranger', expect: { status: 'miss', privateSkipped: ['bushu-off'] }, why: '私人约定：别的关系 ⇒ 挡掉并点名' },
  { text: '那句不去', audience: 'owner', expect: { status: 'hit', hitBy: 'exact', id: 'bushu-off' }, why: '私人约定：关系对上 ⇒ 生效（优先级最高）' },
];

const caseRows = CASES.map((c, i) => {
  const got = store.lookup(c.audience === undefined ? withPrivate : withPrivate, c.text, c.audience === undefined ? undefined : { audience: c.audience });
  const norm = store.normalize(c.text);
  const row = {
    n: i + 1,
    why: c.why,
    text: c.text,
    ...(c.audience === undefined ? {} : { audience: c.audience }),
    normalized: norm,
    expect: c.expect,
    got: got.status === 'hit'
      ? { status: 'hit', id: got.entry.id, kind: got.entry.kind, hitBy: got.hitBy, form: got.form, strength: got.strength, read: got.entry.read }
      : { status: 'miss', reason: got.reason, privateSkipped: got.privateSkipped },
    pass: null,
  };
  const ok = got.status === c.expect.status
    && (c.expect.status === 'miss'
      ? (c.expect.privateSkipped === undefined || json(got.privateSkipped) === json(c.expect.privateSkipped))
      : (got.entry.id === c.expect.id
        && (c.expect.hitBy === undefined || got.hitBy === c.expect.hitBy)
        && (c.expect.strength === undefined || got.strength === c.expect.strength)));
  row.pass = ok;
  return row;
});
writeJsonl('lookup-cases.jsonl', caseRows);
check('C2/C3/C4 检索用例逐条与期望一致', caseRows.every((r) => r.pass),
  caseRows.filter((r) => !r.pass).map((r) => ({ n: r.n, text: r.text, expect: r.expect, got: r.got })));
check('C2 三级顺序：至少各有精确／通配／前缀／未命中四类落点', ['exact', 'wildcard', 'prefix'].every((b) => caseRows.some((r) => r.got.hitBy === b))
  && caseRows.some((r) => r.got.status === 'miss'));

/* ─────────────────── C5 覆盖式 patch ─────────────────── */
const v1 = {
  id: 'demo-overwrite', kind: '热梗', read: '第一版读法：他在整我（这条应该被覆盖掉）',
  tags: ['梗'], triggers: [{ form: '老六', strength: 'strong' }],
  effect: { style: '第一版风格' }, source: 'model', writtenAt: 1755002000,
};
const v2 = {
  id: 'demo-overwrite', kind: '热梗', read: '第二版读法：他认了我刚才说的那句，不是整我',
  tags: ['梗', '订正'], triggers: [{ form: '老六', strength: 'strong' }, { form: '老六你', strength: 'weak' }],
  effect: { emotion: { d_joy: 0.012 }, style: '第二版风格' }, source: 'model', writtenAt: 1755002100,
};
const afterV1 = store.patch(seedState, v1);
const afterV2 = store.patch(afterV1.state, v2);
const patchRows = [
  { n: 1, step: 'patch v1', patch: v1, overwritten: afterV1.overwritten, ids: store.idsOf(afterV1.state), count: afterV1.state.entries.length,
    readBack: store.findById(afterV1.state, v1.id)?.read ?? null },
  { n: 2, step: 'patch v2（同 id ⇒ 覆盖）', patch: v2, overwritten: afterV2.overwritten, ids: store.idsOf(afterV2.state), count: afterV2.state.entries.length,
    readBack: store.findById(afterV2.state, v2.id)?.read ?? null },
  { n: 3, step: '读回（层内该 id 的条数）', idCount: afterV2.state.entries.filter((e) => e.id === v2.id).length,
    oldReadStillInLayer: json(afterV2.state).includes(v1.read), newReadInLayer: json(afterV2.state).includes(v2.read),
    layerEntries: afterV2.state.entries.length, seedEntries: seedState.entries.length },
];
writeJsonl('patches.jsonl', patchRows);
check('C5a 首次 patch 是新增（overwritten 为空、层内 +1）',
  afterV1.overwritten.length === 0 && afterV1.state.entries.length === seedState.entries.length + 1,
  { overwritten: afterV1.overwritten, count: afterV1.state.entries.length });
check('C5b 二次 patch 覆盖：层内条数不变、overwritten 点名该 id',
  afterV2.state.entries.length === afterV1.state.entries.length && json(afterV2.overwritten) === json([v2.id]),
  { overwritten: afterV2.overwritten, count: afterV2.state.entries.length });
check('C5c 覆盖即消失：该 id 只剩一条、read 是新值、旧 read 在层内**不存在**（不是标记删除）',
  afterV2.state.entries.filter((e) => e.id === v2.id).length === 1
  && store.findById(afterV2.state, v2.id)?.read === v2.read
  && !json(afterV2.state).includes(v1.read));
check('C5d 其它条目逐字照旧（覆盖只动那一条）',
  json(afterV2.state.entries.filter((e) => e.id !== v2.id)) === json(seedState.entries));
// 坏条目必须抛（不静默收下一条坏认知）
const threw = (fn) => { try { fn(); return null; } catch (error) { return error instanceof Error ? error.message : String(error); } };
const badId = threw(() => store.patch(seedState, { ...v2, id: '' }));
const badDim = threw(() => store.patch(seedState, { ...v2, effect: { emotion: { d_glee: 0.1 } } }));
check('C5e 坏条目被拒收并点名（空 id／未知推动维）', badId !== null && badDim !== null, { badId, badDim });

/* ─────────────────── C6/C7 真实链路 loop（20 句） ─────────────────── */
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
const memoryFile = path.join(OUT, 'memory.json');
fs.writeFileSync(memoryFile, json({ schema: 'memory-library/v1', entries: [] }), 'utf8');
const snapOf = (sentence) => ({
  sentence,
  deadline: { __kind: 'timestamp', epochSeconds: 1700000600 },
  worldShape: { shape: shapeOf('山地', '孤居'), seed: 'h251-cognition' },
  worldBlock: { section: '山里的清晨，门外的雾还没散。', weather: '晴' },
  state: { emotion: { ...restLevels }, expression: NEUTRAL_EXPRESSION_BASELINE },
  affection: { resting: { ...affBase } },
  emotion9: { state: { levels: levelsOf(restLevels), instantSurprise: null }, coeffs },
});
const runOf = async (sentence, layer) => runPipeline({
  clock, readSide: { memoryFile }, actDelta: true, actData: ACT,
  ...(layer === undefined ? {} : { cognitionLayer: layer }),
}, snapOf(sentence));

const LOOP = [
  { text: '今晚月色真美', kind: '精确·强·有 emotion' },
  { text: '他刚才说「今晚月色真好」。', kind: '通配·强·有 emotion' },
  { text: '你听过 never gonna give you up 吗', kind: '前缀·强·有 emotion' },
  { text: 'rick astley 是谁', kind: '精确·强·有 emotion' },
  { text: 'never gonna 后面接什么', kind: '弱触发（单独命中）' },
  { text: '多出来那句', kind: '精确·强·只有 style' },
  { text: '念出来', kind: '精确·强·只有 style' },
  { text: '这里留白', kind: '精确·强·只有 style' },
  { text: '所以呢', kind: '精确·强·只有 style' },
  { text: '嗷呜！', kind: '精确·强·有 emotion' },
  { text: '哇哦', kind: '弱触发（单独命中）' },
  { text: '整得挺好', kind: '精确·强·有 emotion' },
  { text: '雨女无瓜，别问了', kind: '前缀·强·有 emotion' },
  { text: '他跟我說「今晚月色眞美」', kind: '繁简＋通配·强·有 emotion' },
  { text: '你说这句是留白啊', kind: '前缀·强·只有 style' },
  { text: '今天下雨了，记得带伞', kind: '未命中' },
  { text: '你怎么又忘了', kind: '未命中' },
  { text: '嗯，知道了', kind: '未命中' },
  { text: '我刚才在想别的事', kind: '未命中' },
  { text: '你念一遍', kind: '弱触发（单独命中）' },
];
check('C6 loop 句数＝20', LOOP.length === 20);

const loopRows = [];
for (const [i, item] of LOOP.entries()) {
  const before = await runOf(item.text, undefined);
  const after = await runOf(item.text, withPrivate);
  const s5b = before.readings['s5'];
  const s5a = after.readings['s5'];
  const vb = s5b.value;
  const va = s5a.value;
  const row = {
    n: i + 1, text: item.text, kind: item.kind,
    before: { source: vb?.source, delta: vb?.delta, hasActKeys: vb !== undefined && 'act' in vb },
    after: {
      source: va?.source, delta: va?.delta, hasActKeys: va !== undefined && 'act' in va,
      cognition: va?.cognition, pushSuppressed: va?.pushSuppressed, cognitionWeakHint: va?.cognitionWeakHint,
    },
    sameS5: json(vb) === json(va),
    sameFullReadings: json(before.readings) === json(after.readings),
    // 键集合差异（弱触发行应**恰好**多 `cognitionWeakHint` 一格；未命中行应**恰好**多 `cognitionMiss` 一格）。
    keyDiff: va === undefined || vb === undefined ? null : {
      added: Object.keys(va).filter((k) => !(k in vb)),
      removed: Object.keys(vb).filter((k) => !(k in va)),
    },
    expect: null, pass: null,
  };
  const v = store.lookup(withPrivate, item.text);
  if (v.status === 'hit' && v.strength === 'strong' && v.entry.effect.emotion !== undefined) {
    row.expect = { branch: 'emotion', id: v.entry.id, hitBy: v.hitBy, emotion: v.entry.effect.emotion };
    const dims = Object.keys(v.entry.effect.emotion);
    // 「推动量＝该条的 emotion」要两条一起成立：① 声明的维逐位相等；② **其它维为 0**（矩阵没跑，否则 d_sadness 等非 0）。
    const othersZero = Object.entries(va?.delta ?? {}).every(([d, x]) => dims.includes(d) || x === 0 || x === null);
    row.pass = va !== undefined && 'cognition' in va && va.cognition.id === v.entry.id
      && va.cognition.hitBy === v.hitBy && va.cognition.kind !== undefined
      && !('act' in va) && !('actMatrixRow' in va) && !('actPush' in va)
      && dims.every((d) => va.delta[d] === v.entry.effect.emotion[d])
      && othersZero
      && json(va.cognition) === json({ id: v.entry.id, hitBy: v.hitBy, kind: v.entry.kind });
  } else if (v.status === 'hit' && v.strength === 'strong') {
    row.expect = { branch: 'style-only', id: v.entry.id, hitBy: v.hitBy, style: v.entry.effect.style };
    row.pass = va !== undefined && va.pushSuppressed === true
      && 'cognition' in va && va.cognition.id === v.entry.id && va.cognition.style === v.entry.effect.style
      && Object.values(va.delta).every((x) => x === 0 || x === null)
      && !('act' in va);
  } else if (v.status === 'hit') {
    row.expect = { branch: 'weak', id: v.entry.id, form: v.form };
    row.pass = va !== undefined && va.cognitionWeakHint === true && !('cognition' in va)
      && json(va.delta) === json(vb.delta) && va.source === 'act' && 'actPush' in va;
  } else {
    row.expect = { branch: 'miss' };
    // 〔R67〕未命中现记 `cognitionMiss:true` 一格（三态各一格）：推动量与「不给层」逐位相同，
    // 不出现 `cognition`／`cognitionWeakHint`／`pushSuppressed`（原判定照走、没被压也没被接管）。
    row.pass = va !== undefined && va.cognitionMiss === true
      && !('cognition' in va) && !('cognitionWeakHint' in va) && !('pushSuppressed' in va)
      && json(va.delta) === json(vb?.delta) && 'act' in va;
  }
  loopRows.push(row);
}
writeJsonl('loop.jsonl', loopRows);
check('C6/C7 20 句逐行与期望一致（emotion／style-only／weak／miss 四分支）', loopRows.every((r) => r.pass),
  loopRows.filter((r) => !r.pass).map((r) => ({ n: r.n, text: r.text, expect: r.expect, after: r.after, before: r.before })));
check('C7 未命中行：键集合**恰好**多 `cognitionMiss` 一格、推动量逐位不变（不给层 ⇒ 一格不多）',
  loopRows.filter((r) => r.expect.branch === 'miss').every((r) => json(r.keyDiff) === json({ added: ['cognitionMiss'], removed: [] })
    && json(r.before.delta) === json(r.after.delta) && r.after.hasActKeys === true));
check('C7 弱触发行：键集合**恰好**多 `cognitionWeakHint` 一格（推动量逐位不变、act 四格仍在）',
  loopRows.filter((r) => r.expect.branch === 'weak').every((r) => json(r.keyDiff) === json({ added: ['cognitionWeakHint'], removed: [] })
    && json(r.before.delta) === json(r.after.delta) && r.after.hasActKeys === true));
check('C6 emotion 行的 delta 确实换成了认知层给的量（不是原判定）',
  loopRows.filter((r) => r.expect.branch === 'emotion').every((r) => json(r.before.delta) !== json(r.after.delta)));
check('C6 style-only 行：推动量全 0 且 `pushSuppressed:true`',
  loopRows.filter((r) => r.expect.branch === 'style-only').every((r) => r.after.pushSuppressed === true
    && Object.values(r.after.delta).every((x) => x === 0 || x === null)));

const failed = results.filter((r) => !r.ok);
console.log(`\nH251 COGNITION DEMO: total=${results.length} passed=${results.length - failed.length} failed=${failed.length}`);
if (failed.length > 0) {
  console.log(`FAILED: ${failed.map((r) => r.name).join(' | ')}`);
  process.exit(1);
}
console.log('H251 COGNITION DEMO PASS');
