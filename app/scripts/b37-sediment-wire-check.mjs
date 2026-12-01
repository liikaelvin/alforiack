#!/usr/bin/env node
/**
 * app/scripts/b37-sediment-wire-check.mjs —— **B-37／E-1 沉淀腿接线 自检**
 *
 * 判据（任一 FAIL ⇒ exit 1）：
 * - ① **接前／接后对照**（同夹具同窗口）：同一份 5 天窗口
 *   - 接前（`affectionOfEmotion` 不传 settle）⇒ `step.settle.applied=false`、`values={}`、`targets={}`，
 *     **有效目标逐维 ＝ base**；`why` 是「沉淀层没给这一轮的 settle」；
 *   - 接后（传 `sedimentWireOf` 算出的六维 settle）⇒ `values` 有值、`targets` 有值且 `targets_d ＝ base_d ＋ settle_d`，
 *     至少一维非零偏移 —— 两段读数原文落 `_tmp/b37/before-after.md`。
 * - ② **因人而异**：两份不同情绪占比的 5 天窗口（同一人格）⇒ 六维 settle 不同（给两维对照）。
 * - ③ **幂等**：同一 `(窗口, roundAt)` 两次 ⇒ 逐位相同（给 sha256 指纹）。
 * - ④ **均衡即零**：窗口均衡（十维等强度等时长）⇒ 六维 settle 全部 `Object.is(x, 0)`。
 * - ⑤ **缺件不顶 0**：缺 settle-map／缺端点（#39 表）／缺窗口 ⇒ `settle:null` ＋ `skipped` 点名「沉淀无输入（缺 X）」，
 *   且**不是**一份六维全 0 的 settle（负控制：真 0 与缺件分得开）。
 *
 * 读数落 `_tmp/b37/{before-after,personas,idem,neg}.md`。
 * 用法：`node app/scripts/b37-sediment-wire-check.mjs`（cwd 任意；读 `app/dist/**`）
 * 前置：`node app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json`
 * 退出码：0＝全 PASS；1＝有 FAIL。
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
process.chdir(ROOT);
const dist = (p) => new URL(`../dist/${p}`, import.meta.url).href;
const OUT = path.join(ROOT, '_tmp', 'b37');
fs.mkdirSync(OUT, { recursive: true });

const sediment = await import(dist('core/numeric/sediment.js'));
const impact = await import(dist('core/numeric/affection-impact.js'));
const impulseMod = await import(dist('core/numeric/affection-impulse.js'));
const emotion10 = await import(dist('core/emotion10.js'));
const ranges = await import(dist('core/compile/param-ranges.js'));
const steps = await import(dist('core/segments/steps.js'));
const wire = await import(dist('adapters/sediment-wire.js'));

let pass = 0;
let fail = 0;
const check = (name, ok, detail = '') => {
  if (ok) { pass += 1; console.log(`PASS ${name}`); } else { fail += 1; console.log(`FAIL ${name}${detail === '' ? '' : `｜${typeof detail === 'string' ? detail : JSON.stringify(detail)}`}`); }
  return ok;
};
const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const writeMd = (name, body) => fs.writeFileSync(path.join(OUT, name), body.endsWith('\n') ? body : `${body}\n`, 'utf8');
const num = (x) => (x === 0 ? '0' : String(x));
const fx = (x, digits = 6) => (x === 0 ? '0' : String(Number(x.toFixed(digits))));
const fingerprint = (value) => crypto.createHash('sha256').update(JSON.stringify(value)).digest('hex');
const deepSame = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const TEN = emotion10.EMOTION10;
const SIX = impact.AFFECTION_DIMENSIONS;
const DAY_S = 86400;
/** 「现在」＝固定时刻（读数里不出现跑批时间；与 R110 自检同一口径）。 */
const NOW = Date.UTC(2026, 9, 20, 0, 0, 0);
const NOW_S = NOW / 1000;

/* ────────────────────────── 夹具（同一人格） ────────────────────────── */

const bands = Object.fromEntries(SIX.map((dim) => {
  const band = ranges.PARAM_RANGE_BANDS.find((row) => row.id === dim);
  if (band === undefined) throw new Error(`读数失败：${dim} 没有区间行`);
  return [dim, [band.low, band.high]];
}));
const AFF_BASE = { aff_intimacy: 0.5, aff_commitment: 0.5, aff_trust: 0.5, aff_longing: 0.3, aff_attach_anx: 0.4, aff_attach_avo: 0.3 };
const AFF_CURRENT = { ...AFF_BASE };

/** 十维情绪：`resting` 打底、`overrides` 覆盖。 */
const emotionOf = (overrides = {}, resting = 0.2) => {
  const out = {};
  for (const dim of TEN) out[dim] = resting;
  for (const [dim, value] of Object.entries(overrides)) out[dim] = value;
  return out;
};
/** 等间隔 n 轮：末轮离 `endMs` 一个步长（⇒ 每轮 Δt 都是步长，含末轮的「现在−该轮」）。 */
const windowSeries = (overrides, resting = 0.2, count = 10, stepHours = 12, endMs = NOW) => {
  const stepMs = stepHours * 3600 * 1000;
  const out = [];
  for (let index = 0; index < count; index += 1) {
    out.push({ roundIndex: index + 1, atEpochSeconds: (endMs - (count - index) * stepMs) / 1000, values: emotionOf(overrides, resting) });
  }
  return out;
};
const settleLine = (settle) => settle === null ? 'null' : PAYABLE.map((dim) => `${dim}=${num(settle[dim])}`).join('，');
const sixZeros = (settle) => settle !== null && PAYABLE.every((dim) => Object.is(settle[dim], 0));

/** 接前／接后都走**产品那一个函数**（`segments/steps.ts:affectionOfEmotion`，第 9 参就是 settle）。 */
const affectionFixture = (settle) => steps.affectionOfEmotion(
  emotionOf({ emo_fear: 0.9 }, 0.2),
  AFF_BASE,
  {},
  AFF_CURRENT,
  null, null, null, null,
  settle ?? undefined,
).step.settle;

/** 驱动维（数据件行上的 `driver` 标记；现为 `aff_longing`）——沉淀腿**不给**它们目标。 */
const DRIVEN = new Set(
  readJson('app/data/affection-weights.json').rows
    .filter((row) => typeof row.driver === 'string' && row.driver !== '')
    .map((row) => row.d),
);
const PAYABLE = SIX.filter((dim) => !DRIVEN.has(dim));

/* ────────────────────────── ① 接前／接后（同夹具同窗口） ────────────────────────── */

const FEAR_WINDOW = windowSeries({ emo_fear: 0.9 }, 0.2);
const fearWire = wire.sedimentWireOf(FEAR_WINDOW, NOW);
check('① 沉淀腿算出 settle（恐惧占大头 5 天窗口）', fearWire.settle !== null && PAYABLE.every((dim) => typeof fearWire.settle[dim] === 'number'), settleLine(fearWire.settle));
check('① settle 里没有驱动维（驱动维的值由驱动源直接落 after，不由沉淀腿给目标）',
  fearWire.settle !== null && [...DRIVEN].every((dim) => !(dim in fearWire.settle)),
  JSON.stringify({ driven: [...DRIVEN], keys: fearWire.settle === null ? null : Object.keys(fearWire.settle) }));
check('① 方向：焦虑↑（settle_anx > 0）／信任↓（settle_trust < 0）',
  fearWire.settle !== null && fearWire.settle.aff_attach_anx > 0 && fearWire.settle.aff_trust < 0,
  fearWire.settle === null ? 'null' : `anx=${num(fearWire.settle.aff_attach_anx)}，trust=${num(fearWire.settle.aff_trust)}`);

const beforeSettle = affectionFixture(null);
const afterSettle = affectionFixture(fearWire.settle);
const effectiveTarget = (reading, dim) => AFF_BASE[dim] + (reading.values[dim] ?? 0);
check('① 接前：`step.settle.applied=false` 且 `values`／`targets` 都是空表（读数原文见 before-after.md）',
  beforeSettle.applied === false && deepSame(beforeSettle.values, {}) && deepSame(beforeSettle.targets, {}), JSON.stringify(beforeSettle));
check('① 接前：有效目标逐维 ＝ base（base + 0；不按 0 顶的是「没给」而不是「给了 0」）',
  SIX.every((dim) => Object.is(effectiveTarget(beforeSettle, dim), AFF_BASE[dim])), JSON.stringify(Object.fromEntries(SIX.map((dim) => [dim, effectiveTarget(beforeSettle, dim)]))));
check('① 接后：`step.settle.applied=true`、可给的维 `values` 有值、`targets` 有值（驱动维不进 targets）',
  afterSettle.applied === true
  && PAYABLE.every((dim) => Object.is(afterSettle.values[dim], fearWire.settle[dim]))
  && PAYABLE.every((dim) => typeof afterSettle.targets[dim] === 'number')
  && [...DRIVEN].every((dim) => afterSettle.targets[dim] === undefined), JSON.stringify(afterSettle));
check('① 接后：`targets_d ＝ base_d ＋ settle_d` 逐维成立（可给的维逐位相等）',
  PAYABLE.every((dim) => Object.is(afterSettle.targets[dim], AFF_BASE[dim] + fearWire.settle[dim])), JSON.stringify(afterSettle.targets));
check('① 接后：至少一维目标真有非零偏移（不是「接了个全 0」）',
  PAYABLE.some((dim) => afterSettle.targets[dim] !== AFF_BASE[dim]), JSON.stringify(Object.fromEntries(PAYABLE.map((dim) => [dim, afterSettle.targets[dim] - AFF_BASE[dim]]))));

writeMd('before-after.md', `# B-37 · ① 接前／接后（同夹具同窗口）

夹具：同一人格（base／current 见下）、同一份 5 天窗口（10 轮 × 12 小时，恐惧 0.9、其余静息 0.2），
「现在」＝\`${new Date(NOW).toISOString()}\`（毫秒 ${NOW}，即 roundAt=${NOW_S}）。
调用的是**产品那一个函数**：\`core/segments/steps.ts:affectionOfEmotion\`（第 9 参＝settle）。

人格（六维）：
\`\`\`json
${JSON.stringify(AFF_BASE, null, 2)}
\`\`\`

沉淀腿实读（\`adapters/sediment-wire.ts:sedimentWireOf\`）：
- windowDays＝${String(fearWire.windowDays)}｜windowSamples＝${String(fearWire.windowSamples)}｜included＝${String(fearWire.included)}｜empty＝${String(fearWire.empty)}
- settle＝${settleLine(fearWire.settle)}

## 接前（不传 settle）：\`step.settle\` 读数原文

\`\`\`json
${JSON.stringify(beforeSettle, null, 2)}
\`\`\`

有效目标（\`base + (values[dim] ?? 0)\`）逐维＝base：

\`\`\`json
${JSON.stringify(Object.fromEntries(SIX.map((dim) => [dim, effectiveTarget(beforeSettle, dim)])), null, 2)}
\`\`\`

## 接后（传六维 settle）：\`step.settle\` 读数原文

\`\`\`json
${JSON.stringify(afterSettle, null, 2)}
\`\`\`

偏移量（\`targets − base\`）：

\`\`\`json
${JSON.stringify(Object.fromEntries(PAYABLE.map((dim) => [dim, afterSettle.targets[dim] - AFF_BASE[dim]])), null, 2)}
\`\`\`

结论：接前目标**恒等于 base**（values／targets 是空表，\`why\` 写明「沉淀层没给这一轮的 settle」）；
接后 \`values\` 有值、\`targets ＝ base ＋ settle\`，焦虑 +${fx(afterSettle.targets.aff_attach_anx - AFF_BASE.aff_attach_anx)}、
信任 ${fx(afterSettle.targets.aff_trust - AFF_BASE.aff_trust)}（其余四维见上）——沉淀**真的进了回归腿的目标**。
`);

/* ────────────────────────── ② 因人而异（同人格、两份不同情绪占比的窗口） ────────────────────────── */

const FEAR_HEAVY = windowSeries({ emo_fear: 0.9, emo_sadness: 0.1 }, 0.2);
const JOY_HEAVY = windowSeries({ emo_joy: 0.9, emo_acceptance: 0.1 }, 0.2);
const fearPersona = wire.sedimentWireOf(FEAR_HEAVY, NOW);
const joyPersona = wire.sedimentWireOf(JOY_HEAVY, NOW);
const diffDims = PAYABLE.filter((dim) => fearPersona.settle !== null && joyPersona.settle !== null && !Object.is(fearPersona.settle[dim], joyPersona.settle[dim]));
const crossCheck = PAYABLE.filter((dim) => fearPersona.settle !== null && joyPersona.settle !== null
  && Object.is(fearPersona.settle[dim], joyPersona.settle[dim]));
check('② 两份不同情绪占比的窗口 ⇒ 六维 settle 不同（至少一维）', diffDims.length > 0, JSON.stringify({ diffDims, crossCheck }));
check('② 两维对照：恐惧占大头 vs 愉悦占大头（信任／焦虑两维都不同）',
  !Object.is(fearPersona.settle.aff_trust, joyPersona.settle.aff_trust)
  && !Object.is(fearPersona.settle.aff_attach_anx, joyPersona.settle.aff_attach_anx),
  JSON.stringify({
    恐惧窗口: { trust: fearPersona.settle.aff_trust, anx: fearPersona.settle.aff_attach_anx },
    愉悦窗口: { trust: joyPersona.settle.aff_trust, anx: joyPersona.settle.aff_attach_anx },
  }));

writeMd('personas.md', `# B-37 · ② 因人而异（同一人格，两份不同情绪占比的 5 天窗口）

同一人格（base／current 同 ①），同一「现在」\`${new Date(NOW).toISOString()}\`，窗口形状相同（10 轮 × 12 小时），
只有**情绪占比**不同：

| 窗口 | 构造 | settle_trust | settle_anx | settle_intimacy | settle_commitment | settle_attach_avo | settle_longing |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 恐惧占大头 | emo_fear=0.9，emo_sadness=0.1，其余 0.2 | ${num(fearPersona.settle.aff_trust)} | ${num(fearPersona.settle.aff_attach_anx)} | ${num(fearPersona.settle.aff_intimacy)} | ${num(fearPersona.settle.aff_commitment)} | ${num(fearPersona.settle.aff_attach_avo)} | —（驱动维，不给） |
| 愉悦占大头 | emo_joy=0.9，emo_acceptance=0.1，其余 0.2 | ${num(joyPersona.settle.aff_trust)} | ${num(joyPersona.settle.aff_attach_anx)} | ${num(joyPersona.settle.aff_intimacy)} | ${num(joyPersona.settle.aff_commitment)} | ${num(joyPersona.settle.aff_attach_avo)} | —（驱动维，不给） |

两维对照（逐位比较）：
- 信任：恐惧窗口 ${num(fearPersona.settle.aff_trust)} vs 愉悦窗口 ${num(joyPersona.settle.aff_trust)}（${Object.is(fearPersona.settle.aff_trust, joyPersona.settle.aff_trust) ? '相同（异常）' : '不同'}）
- 焦虑：恐惧窗口 ${num(fearPersona.settle.aff_attach_anx)} vs 愉悦窗口 ${num(joyPersona.settle.aff_attach_anx)}（${Object.is(fearPersona.settle.aff_attach_anx, joyPersona.settle.aff_attach_anx) ? '相同（异常）' : '不同'}）

settle 不同的维：${diffDims.length === 0 ? '（无）' : diffDims.join('，')}；相同的维：${crossCheck.length === 0 ? '（无）' : crossCheck.join('，')}。
`);

/* ────────────────────────── ③ 幂等（同一窗口 + 同一 roundAt 两次） ────────────────────────── */

const first = wire.sedimentWireOf(FEAR_WINDOW, NOW);
const second = wire.sedimentWireOf(FEAR_WINDOW, NOW);
const idemOk = PAYABLE.every((dim) => Object.is(first.settle[dim], second.settle[dim]))
  && TEN.every((dim) => Object.is(first.occupancy[dim], second.occupancy[dim]) && Object.is(first.shares[dim], second.shares[dim]))
  && deepSame(first.weightedDev, second.weightedDev);
const fp1 = fingerprint(first.settle);
const fp2 = fingerprint(second.settle);
check('③ 同一 (窗口, roundAt) 两次 ⇒ settle 逐位相同', idemOk, JSON.stringify({ first: settleLine(first.settle), second: settleLine(second.settle) }));
check('③ 指纹相同（sha256 of 六维 settle JSON）', fp1 === fp2, `${fp1.slice(0, 16)}… vs ${fp2.slice(0, 16)}…`);
check('③ 占用／占比／偏离也逐位相同（不是只对上了 settle）',
  fingerprint(first.occupancy) === fingerprint(second.occupancy) && fingerprint(first.dev) === fingerprint(second.dev),
  `${fingerprint(first.occupancy).slice(0, 12)}…`);

writeMd('idem.md', `# B-37 · ③ 幂等（同一窗口 + 同一 roundAt 两次）

窗口＝① 那份（恐惧 0.9／其余 0.2 × 10 轮 × 12 小时），roundAt＝${String(NOW)}（毫秒）＝${String(NOW_S)}（秒）。

| 调用 | 六维 settle | sha256（settle） |
| --- | --- | --- |
| 第 1 次 | ${settleLine(first.settle)} | \`${fp1}\` |
| 第 2 次 | ${settleLine(second.settle)} | \`${fp2}\` |

- settle 逐位相同（\`Object.is\`）：**${idemOk ? '是' : '否'}**
- 十维占用逐位相同：${fingerprint(first.occupancy) === fingerprint(second.occupancy) ? '是' : '否'}（sha256 \`${fingerprint(first.occupancy)}\`）
- 十维偏离逐位相同：${fingerprint(first.dev) === fingerprint(second.dev) ? '是' : '否'}（sha256 \`${fingerprint(first.dev)}\`）

⇒ 同一 (窗口, roundAt) 算两遍，结果**逐位相同**（算式无随机、无隐式时钟：\`nowMs\` 只从参数来）。
`);

/* ────────────────────────── ④ 均衡即零 ────────────────────────── */

const BALANCED = windowSeries({}, 0.4, 7, 24);
const balanced = wire.sedimentWireOf(BALANCED, NOW);
check('④ 窗口均衡（十维等强度等时长）⇒ 六维 settle 全部 Object.is 0',
  balanced.settle !== null && PAYABLE.every((dim) => Object.is(balanced.settle[dim], 0)) && [...DRIVEN].every((dim) => !(dim in balanced.settle)),
  settleLine(balanced.settle));
check('④ 均衡时 `empty=false`（是算出来的 0，不是「没输入就当 0」）', balanced.empty === false, String(balanced.empty));

/* ────────────────────────── ⑤ 缺件不顶 0 ────────────────────────── */

const NEG = path.join(OUT, 'neg');
fs.mkdirSync(NEG, { recursive: true });
const absentMap = path.join(NEG, 'settle-map.absent.json');
const absentImpulse = path.join(NEG, 'affection-impulse.absent.json');
if (fs.existsSync(absentMap)) fs.rmSync(absentMap);
if (fs.existsSync(absentImpulse)) fs.rmSync(absentImpulse);

const noWindow = wire.sedimentWireOf([], NOW);
const noMap = wire.sedimentWireOf(FEAR_WINDOW, NOW, { settleMapFile: absentMap });
const noEndpoint = wire.sedimentWireOf(FEAR_WINDOW, NOW, { impulseFile: absentImpulse });
const skipText = (reading) => reading.skipped.join('｜');
const inlineCodes = (rows) => (rows.length === 0 ? '（空）' : rows.map((row) => '`' + row + '`').join('｜'));
check('⑤ 缺窗口样本 ⇒ settle:null ＋ skipped 点名「缺窗口样本」',
  noWindow.settle === null && skipText(noWindow).includes('沉淀无输入（缺窗口样本）'), skipText(noWindow));
check('⑤ 缺 settle-map ⇒ settle:null ＋ skipped 点名「缺 settle-map」（不是全 0）',
  noMap.settle === null && skipText(noMap).includes('沉淀无输入（缺 settle-map）') && !sixZeros(noMap.settle), skipText(noMap));
check('⑤ 缺端点（#39 幅度表）⇒ settle:null ＋ skipped 点名「缺端点」',
  noEndpoint.settle === null && skipText(noEndpoint).includes('沉淀无输入（缺端点）'), skipText(noEndpoint));
check('⑤ 负控制：真算出全 0（均衡）与缺件是两回事（前者 settle!==null 且 empty=false；后者 settle===null）',
  balanced.settle !== null && sixZeros(balanced.settle) && noMap.settle === null && noEndpoint.settle === null,
  JSON.stringify({ balanced: settleLine(balanced.settle), noMap: noMap.settle }));

writeMd('neg.md', `# B-37 · ⑤ 缺件不顶 0（负控制）

三类缺件各跑一次（同一份 5 天窗口、同一 roundAt）：

| 缺件 | 读数 \`settle\` | \`skipped\` 原文 |
| --- | --- | --- |
| 缺窗口样本（空窗口） | \`null\` | ${inlineCodes(noWindow.skipped)} |
| 缺 settle-map（\`${path.relative(ROOT, absentMap)}\`） | \`null\` | ${inlineCodes(noMap.skipped)} |
| 缺端点（\`${path.relative(ROOT, absentImpulse)}\`） | \`null\` | ${inlineCodes(noEndpoint.skipped)} |

## 负控制：缺件 vs 算出来的 0

- 缺件：\`settle === null\`（下游 \`affectionStep\` 的 \`settle.why\` 写「沉淀层没给这一轮的 settle」，目标仍是 base）。
- 均衡窗口（④）：\`settle\` 是**六维全 0 的对象**，\`empty=false\`（算出来的 0，读得出来是 0 还是缺）。

⇒ 「缺件不顶 0」在结构上成立：缺件的 \`settle\` 是 \`null\`，**不是**一份六维全 0 的 settle；读数逐条点名缺什么。

## ④ 均衡即零（同一批读数：十维 0.4 × 7 轮 × 24 小时）

\`\`\`json
${JSON.stringify({ settle: balanced.settle, empty: balanced.empty, shares: balanced.shares, dev: balanced.dev }, null, 2)}
\`\`\`

- 可给的维 settle 全部 \`Object.is(x, 0)\`：**${balanced.settle !== null && PAYABLE.every((dim) => Object.is(balanced.settle[dim], 0)) ? '是' : '否'}**
- \`empty=${String(balanced.empty)}\`（0 是**算出来的**，不是缺件补的）

## ⑤ 附：下游收到的原话（接前那一支，同 ①）

\`\`\`json
${JSON.stringify(beforeSettle, null, 2)}
\`\`\`
`);

/* ────────────────────────── 汇总 ────────────────────────── */

console.log('');
console.log(`B-37 check: ${String(pass)} PASS / ${String(fail)} FAIL（读数：_tmp/b37/before-after.md｜personas.md｜idem.md｜neg.md）`);
if (fail > 0) process.exit(1);
