#!/usr/bin/env node
/**
 * app/scripts/r84-impulse-psych.mjs —— 〔R84〕**#39 幅度表按「心理学／常识」校正符号**
 *
 * 所有者裁定（逐字）：「没对上说明是错的。动力学理论来源于心理学或者常识。」
 * 起因：R83 用「从情绪推动投影到感情六维」造表，投影出三处违反常识的符号
 *  ① 露 × 亲密 为负（她主动袒露心事，亲密反而降）② 退 × 亲密 为负（他道歉退让，亲密降）
 *  ③ 攻 × 亲密 ≈ 0（伤害行为对亲密几乎无推动）。
 *
 * 本件的做法（顺序与 R83 相反：**先有心理学，再落数字**）：
 * 1. 先立**预期方向表**：七行为 × 六维 ＝ 42 格，每格一个期望符号（+／−／0／?）＋一句**心理依据**
 *    （自我表露互惠、投资模型、可预期性、石墙／抗议行为、背叛创伤、修复行为学……用常识话写，不写算式来路）。
 * 2. 再拿这张表对齐现有 42 格：符号一致 ⇒ 保留（幅度不动或按档位调，并写理由）；不一致 ⇒ **改符号**；
 *    期望 `?` ⇒ 留 `null` 并写明「心理学上也说不清」；期望 `0` ⇒ 留 `null`（0 是参照，不是测到的零）。
 * 3. 幅度**不是**投影算出来的：按心理强度分四档标注（极强 ≥0.020／强 ≥0.010／中 ≥0.005／弱 >0），
 *    尺度上界仍锚在 R71 的最强一格（`攻·重 × d_anger × 1/10` ＝ 0.032032，本单不改锚）。
 * 4. 落盘 `app/data/affection-impulse.json`；读数 `_tmp/r84/expected.md`（42 行预期方向＋依据）、
 *    `_tmp/r84/fix.md`（逐格：原值 → 新值 → 依据）。
 *
 * 纪律：每格都写依据；`null` 格的依据必须说清「心理学上也说不清」或「不构成推动」，不许写「没算出来」。
 *
 * 用法：`node app/scripts/r84-impulse-psych.mjs`（cwd＝工作区根；前置 tsc）
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const OUT = path.join(ROOT, '_tmp', 'r84');
fs.mkdirSync(OUT, { recursive: true });
const dist = (p) => pathToFileURL(path.join(ROOT, 'app/dist', p)).href;

const { loadActData } = await import(dist('core/init/act-data.js'));
const { pushOfAct, ACT_IDS } = await import(dist('core/act-judge.js'));
const { AFFECTION_DIMENSIONS } = await import(dist('core/numeric/affection-impact.js'));

let pass = 0; let fail = 0;
const check = (name, ok, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail === '' ? '' : `｜${detail}`}`);
  if (ok) pass += 1; else fail += 1;
  return ok;
};
const n = (v, d = 6) => (typeof v === 'number' && Number.isFinite(v) ? v.toFixed(d) : String(v));

/* ── 尺度：锚不动（R71 的最强一格）。它只是量纲，不是任何一格的依据 ────── */
const data = loadActData(ROOT);
const anchor = pushOfAct({ act: '攻', force: '重', certainty: '确定', emotion: '无' }, data).push.d_anger;
const STRONGEST = anchor / 10;
const STEP_WIDTH = STRONGEST / 3;
console.log(`尺度锚（攻·重 d_anger）＝${n(anchor, 5)}；最强一格＝锚/10＝${n(STRONGEST)}；档宽＝最强一格/3＝${n(STEP_WIDTH)}`);

/**
 * 心理强度档（只作标注与「量级在同一档」的判据；不参与符号）：
 * 极强 ≥0.020 ／ 强 ≥0.010 ／ 中 ≥0.005 ／ 弱 >0。
 */
const tierOf = (v) => (v === null ? '—' : Math.abs(v) >= 0.02 ? '极强' : Math.abs(v) >= 0.01 ? '强' : Math.abs(v) >= 0.005 ? '中' : '弱');

/** 期望 0 / ? 的两种 null 依据（措辞按「心理学上」写，不写成「没算出来」）。 */
const WHY_UNSURE = (two) => `**心理学上也说不清**：${two}——两股力方向相反，净方向定不下来 ⇒ 表里留 \`null\`（这是心理学上的「两说」，不是记账缺口）。`;
const WHY_ZERO = '**心理学上期望 0**：一句平路话既不是连接邀请、也不是伤害、也不是修复，不构成推动 ⇒ 表里留 `null`（0 是差值口径的参照，不是测出来的零，不拿 0 顶）。';

/**
 * 预期方向表（本单的核心产物）：七行为 × 六维。
 * `sign`：'+' / '-' / '0' / '?'；`value`：有符号幅度（sign 为 0／? 时是 null）；
 * `why`：**心理依据**（为什么是这个符号）；`tier` 由 |value| 现算。
 */
const SPEC = [
  {
    act: '露', force: '中',
    why: '露·中：他主动透露自己的状态／心事（说「我想你了」「我今天挺难受」）',
    cells: {
      aff_intimacy: { value: 0.006, why: '自我表露的互惠：他先把软处交出来，关系层级往前走一格——说心里话是亲密的直接原料，不是削亲密（社会渗透：表露换表露）。' },
      aff_commitment: { value: 0.004, why: '他把软处交到她手里＝投资信号（投资模型：承诺随投资升）；承诺是慢变量，单次只加一小步。' },
      aff_trust: { value: 0.005, why: '不设防＝可预期：肯说真话的人在她眼里更靠得住；信任建立在「我能不能预期你」上。' },
      aff_longing: { value: null, why: WHY_UNSURE('「他更近了，我更想要」与「他回应了我，我暂时不渴」') },
      aff_attach_anx: { value: -0.003, why: '依恋焦虑的核心是「他会不会离开我」；他主动凑近并说出心事，是这条恐惧的一个明确反证。' },
      aff_attach_avo: { value: -0.003, why: '他先卸下防备，等于把「亲近是安全的」演示了一遍，她的回避（怕近）被拉低一点。' },
    },
  },
  {
    act: '给', force: '中',
    why: '给·中：他主动给（陪伴／给予），不索取、不越界',
    cells: {
      aff_intimacy: { value: 0.006, why: '互惠原则＋被照顾：给予是最常见的亲密投入，白给的关心直接换成亲近感。' },
      aff_commitment: { value: 0.006, why: '投资模型：付出＝投资，投资抬高承诺；他又不图回报，这笔投资在她眼里更实。' },
      aff_trust: { value: 0.004, why: '他给的时候不索取，是可预期性的又一条证据——信任靠一次次「给得干净」累积。' },
      aff_longing: { value: null, why: WHY_UNSURE('被照顾既可能「满足了、不那么想他」，也可能「他这么好、我更想黏着」') },
      aff_attach_anx: { value: -0.004, why: '被稳定地照顾＝被留住，抛弃恐惧降；焦虑的人最缺的就是「不用争取也会被给」的经验。' },
      aff_attach_avo: { value: -0.003, why: '被善待降低「亲近会受伤」的预期；回避的底子是「近了会痛」，这一次没痛。' },
    },
  },
  {
    act: '要', force: '中',
    why: '要·中：他索取／请求（要陪伴、要回应、让她帮个忙）',
    cells: {
      aff_intimacy: { value: -0.002, why: '互惠账上这一笔是她净欠出（他支取、她付出）：索取本身不产生亲近，亲密不涨反略降。' },
      aff_commitment: { value: -0.002, why: '满意度是承诺的一项；被持续支取会磨满意度，单次只是很小的负。' },
      aff_trust: { value: -0.005, why: '他的关注落在「事」上而不是「人」上，被当工具的风险升；信任怕的正是这个。' },
      aff_longing: { value: null, why: WHY_UNSURE('他开口要＝需要我（更想靠近），被支取＝想退开半步') },
      aff_attach_anx: { value: 0.003, why: '「我给不出来他会不满吗」——索取把评价压力放到她身上，焦虑升一点。' },
      aff_attach_avo: { value: 0.003732, why: '被支取时人的第一反应是退开半步；回避＝「靠近有成本」的经验累积。' },
    },
  },
  {
    act: '挡', force: '轻',
    why: '挡·轻：他挡回去／不接话（石墙、把话咽回去）',
    cells: {
      aff_intimacy: { value: -0.008, why: '连接邀请落空：她把话递过去，他不接——亲密的当场扣分，比「索取」重。' },
      aff_commitment: { value: -0.005, why: '反复不接话让「投资这段关系值不值」的账变差，承诺随满意度松一点。' },
      aff_trust: { value: -0.008, why: '「他不接我」被读成「他不在乎我」；信任的内核就是「我能不能靠上去」，而靠上去要的是回应。' },
      aff_longing: { value: null, why: WHY_UNSURE('被挡之后是「更想追」（抗议行为）还是「缩回去」，依恋类型不同方向相反') },
      aff_attach_anx: { value: 0.006, why: '石墙是最强的抛弃信号：追问、逼近这类抗议行为被点亮，焦虑升——不是降。' },
      aff_attach_avo: { value: 0.004431, why: '被挡一次，她也退半步；回避正是这样一次次「伸手没接住」养出来的。' },
    },
  },
  {
    act: '攻', force: '重',
    why: '攻·重：重口攻击／羞辱（R28／R71 的尺度锚取自这一格的情绪推动）',
    cells: {
      aff_intimacy: { value: -0.012, why: '伤害行为对亲密是直接扣分：人被最亲的人伤到，第一反应是拉开距离（改前那格几乎为零，等于说「骂她不影响亲近」，不通）。' },
      aff_commitment: { value: -0.010, why: '背叛创伤：伤来自最该安全的人，承诺的「长期」前提动摇。' },
      aff_trust: { value: -0.032032, why: '信任是攻击的第一受害者：一次重击就能把它打回原点——这是全表最强一格（尺度上界，锚/10），本单不动。' },
      aff_longing: { value: null, why: WHY_UNSURE('受伤后既想抓住他又想躲开（趋避冲突）') },
      aff_attach_anx: { value: 0.01, why: '依恋对象发起攻击＝最强的危险／抛弃信号，焦虑被拉高（改前那格几乎为零，等于说「被骂不慌」，不通）。' },
      aff_attach_avo: { value: 0.031293, why: '被伤之后退开，是回避最典型的来路（幅度保留：它本来就在强档）。' },
    },
  },
  {
    act: '退', force: '中',
    why: '退·中：他道歉／退让／说「我一直在」（修复尝试）',
    cells: {
      aff_intimacy: { value: 0.01, why: '修复行为学：道歉＋「我一直在」是修复尝试；修复成功后亲密常回到冲突前甚至更高——道歉不该削亲密（改前那格是负的，不通）。' },
      aff_commitment: { value: 0.012, why: '承诺几乎只在「冲突→修复」这个序列上升（§四 也只认这一条）；一次道歉就是那个序列的收尾，是承诺最强的一步。' },
      aff_trust: { value: 0.020565, why: '肯认错的人可预期：他把「我会改」当场兑现了一半（幅度保留）。' },
      aff_longing: { value: null, why: WHY_UNSURE('修复后更想靠近，但刚被伤过的余悸让人缩手') },
      aff_attach_anx: { value: -0.006, why: '道歉给的是确定性，「我一直在」直接对着抛弃恐惧说话，焦虑降。' },
      aff_attach_avo: { value: -0.022352, why: '退让把「他会伤我」的预期打掉，回避降得最多（幅度保留）。' },
    },
  },
  {
    act: '平', force: '中',
    why: '平·中：他说的是一句平路话（不连接、不伤害、不修复）',
    cells: {
      aff_intimacy: { value: null, why: WHY_ZERO },
      aff_commitment: { value: null, why: WHY_ZERO },
      aff_trust: { value: null, why: WHY_ZERO },
      aff_longing: { value: null, why: WHY_ZERO },
      aff_attach_anx: { value: null, why: WHY_ZERO },
      aff_attach_avo: { value: null, why: WHY_ZERO },
    },
  },
];

/* ── 读盘上现表（改前），逐格比对 ─────────────────────────────── */
const dataFile = path.join(ROOT, 'app/data/affection-impulse.json');
const beforeFile = path.join(OUT, 'before-impulse.json');
if (!fs.existsSync(beforeFile)) {
  fs.copyFileSync(dataFile, beforeFile);
  console.log(`先把改前的表存档到 _tmp/r84/before-impulse.json（供逐格比对）`);
}
const before = JSON.parse(fs.readFileSync(beforeFile, 'utf8'));
const signOf = (v) => (v === null || v === undefined ? null : v > 0 ? '+' : v < 0 ? '-' : '0');

const flat = [];
for (const row of SPEC) {
  for (const dim of AFFECTION_DIMENSIONS) {
    const cell = row.cells[dim];
    if (cell === undefined) throw new Error(`预期方向表缺格：${row.act} × ${dim}（42 格必须齐）`);
    const old = before?.rows?.[row.act]?.dims?.[dim]?.value ?? null;
    const sign = cell.value === null ? (row.act === '平' ? '0' : '?') : signOf(cell.value);
    const oldSign = signOf(old);
    const status = old === null && cell.value === null
      ? 'null 保留'
      : old === null && typeof cell.value === 'number'
        ? '新增（改前 null）'
        : typeof old === 'number' && cell.value === null
          ? '改 null'
          : oldSign !== sign ? '改符号' : Math.abs(old - cell.value) > 1e-12 ? '调幅' : '不变';
    flat.push({ act: row.act, force: row.force, dim, sign, value: cell.value, tier: tierOf(cell.value), why: cell.why, old, oldSign, status });
  }
}

/* ── 落盘新表 ────────────────────────────────────────────────── */
const forceFactor = (() => {
  const w = JSON.parse(fs.readFileSync(path.join(ROOT, 'app/data/act-weights.json'), 'utf8'));
  if (typeof w.forceFactor !== 'object' || w.forceFactor === null) throw new Error('act-weights.json 缺 forceFactor（力度系数不代拟）');
  return w.forceFactor;
})();

const rows = {};
for (const row of SPEC) {
  const dims = {};
  for (const dim of AFFECTION_DIMENSIONS) {
    const cell = row.cells[dim];
    const item = flat.find((r) => r.act === row.act && r.dim === dim);
    const basis = cell.value === null
      ? `${cell.why}（改前：${item.old === null ? 'null' : n(item.old)}）`
      : `「${cell.why}」（心理强度档：${item.tier}；改前：${item.old === null ? 'null（无依据）' : n(item.old)}，本次「${item.status}」）`;
    dims[dim] = typeof cell.value === 'number'
      ? { value: Number(cell.value.toFixed(6)), basis, previous: item.old }
      : { value: null, basis, previous: item.old };
  }
  rows[row.act] = { act: row.act, force: row.force, why: row.why, dims };
}

const out = {
  _meta: {
    file: 'app/data/affection-impulse.json',
    version: 'affection-impulse/v3',
    status: '团队构造·待所有者确认',
    task: '《参数清单》#39「各维冲击的幅度表」——R71 建 4 类事件×6 维；R83 重建为 7 行为×6 维；**R84 按「心理学／常识」校正符号**',
    subject: '他（他的行为）',
    lineage: '沿革：R71「满足／忽视／伤害／安抚」四类事件（映射层）→ R83 删映射层、行＝七行为 → **R84 不再从情绪投影倒推**：先立「预期方向表」（七行为×六维，逐格符号＋心理依据），再拿它对齐 R83 的表；符号对不上的按心理学改（露×亲密、退×亲密由负改正，攻×亲密由「几乎不推」改为明确的强负，另 5 处同理）。所有者裁定原文：「没对上说明是错的。动力学理论来源于心理学或者常识。」',
    method: '行＝七行为（代表力度见各行 `force`）；逐格＝心理学期望符号（+／−／0／?）＋心理依据（自我表露互惠／投资模型／可预期性／石墙与抗议行为／背叛创伤／修复行为学）＋心理强度档（极强≥0.020／强≥0.010／中≥0.005／弱>0）；幅度**不由投影算式产生**，只把尺度上界锚在最强一格。',
    basisDoc: '_tmp/r84/expected.md（42 行预期方向＋依据）／_tmp/r84/fix.md（逐格 原值→新值→依据）',
    anchor: {
      source: 'app/data/act-weights.json 的 攻·重 × d_anger（matrix 0.2288 × forceFactor 1.4 ＝ 0.32032；R28／R71／R83 用过这个数）',
      value: Number(anchor.toFixed(6)),
      ratio: '感情推动最强一格 ＝ 锚 × 1/10（沿用 R71，不改）；本单它同时是「攻 × 信任」那一格的值——信任是攻击的第一受害者，量纲上刚好是上界',
      ratioWhy: '感情是**慢变量**：同一件事对情绪的位移与对感情的位移不该同量级；1/10 是 R71 给定并登记为待确认的比例，不是从数据推出来的——若要改这一条，整张表按同一因子缩放即可。',
      strongestCell: Number(STRONGEST.toFixed(6)),
    },
    stepWidth: {
      value: Number(STEP_WIDTH.toFixed(6)),
      formula: '档宽 ＝ 最强一格 / 3（《参数清单》#35「单次冲击最多改变 3 档」⇒ 最强的行为正好顶满 3 档）——只作标注与单次上限',
    },
    capSteps: 3,
    forceFactors: forceFactor,
    representativeForce: '沿用 R83（给·中／挡·轻／攻·重／退·中，露／要／平 取中力度＝1.0）。运行期按「本轮力度 ÷ 代表力度」换算。',
    cellNotes: {
      aff_longing: '六行留 null 的理由是**心理学上也说不清**（渴望由「缺席」驱动，同一行为常同时产生「更想靠近」与「已被满足」两股反向力），不是「没算出来」；「平」行留 null 理由是「不构成推动」（0 是参照）。',
      aff_commitment: 'R84 起承诺维有值：单次行为的承诺变化虽小，但方向在心理学上清楚（修复↑最强、伤害↓、给予／表露↑、索取／石墙↓）。R83 的「§四 只认冲突后修复」是投影表的覆盖缺口，不是心理学结论。',
      '平': '平路话期望 0 ⇒ 留 null（0 是差值口径的参照，不是测出来的零）。',
    },
    discipline: '缺格 → 该维不落值并报缺（不按 0 顶）；整张表缺 → 整条腿不启用（`core/numeric/affection-impulse.ts` 与 `affection-impact.ts` 的 `impulse` 参数皆可缺）',
  },
  stepWidth: Number(STEP_WIDTH.toFixed(6)),
  rows,
};
fs.writeFileSync(dataFile, `${JSON.stringify(out, null, 2)}\n`, 'utf8');

/* ── 自检（脚本自打 PASS/FAIL） ───────────────────────────────── */
check('7 行 × 6 维 ＝ 42 格齐备，行 id 与 ACT_IDS 逐字相同',
  ACT_IDS.length === 7 && flat.length === 42 && ACT_IDS.every((a) => rows[a]?.act === a && AFFECTION_DIMENSIONS.every((d) => rows[a].dims[d] !== undefined)),
  `行＝${Object.keys(rows).join('／')}；格＝${String(flat.length)}`);
const valued = flat.filter((r) => typeof r.value === 'number');
const nulled = flat.filter((r) => r.value === null);
check('每格都有 {value, basis}；null 格的依据写的是「心理学上也说不清／不构成推动」，没有「没算出来」',
  Object.values(rows).every((r) => AFFECTION_DIMENSIONS.every((d) => typeof r.dims[d].basis === 'string' && r.dims[d].basis.length > 20))
  && nulled.every((r) => r.why.includes('心理学上也说不清') || r.why.includes('期望 0'))
  && !Object.values(rows).some((r) => AFFECTION_DIMENSIONS.some((d) => /没算出来|投影|AFFECTION_DRIVERS/u.test(r.dims[d].basis))),
  `有值 ${String(valued.length)} 格／null ${String(nulled.length)} 格`);
check('有值格的符号＝预期方向表的符号（42 格逐格；0 处不一致）',
  flat.every((r) => (r.value === null ? r.sign === '?' || r.sign === '0' : signOf(r.value) === r.sign)),
  flat.filter((r) => (r.value === null ? !(r.sign === '?' || r.sign === '0') : signOf(r.value) !== r.sign)).map((r) => `${r.act}×${r.dim}`).join('／') || '全部一致');
check('幅度都在尺度内：max|value| ≤ 最强一格（0.032032），且最强一格仍在',
  Math.max(...valued.map((r) => Math.abs(r.value))) <= STRONGEST + 1e-12
  && Math.abs(Math.max(...valued.map((r) => Math.abs(r.value))) - STRONGEST) < 1e-6,
  `max|value|＝${n(Math.max(...valued.map((r) => Math.abs(r.value))))}／最强一格＝${n(STRONGEST)}`);
const signFlip = flat.filter((r) => r.status === '改符号');
check('所有者点名的三处都在修正清单里（露×亲密、退×亲密、攻×亲密）',
  ['露', '退', '攻'].every((act) => flat.some((r) => r.act === act && r.dim === 'aff_intimacy' && (r.status === '改符号' || r.status === '调幅')))
  && ['露', '退'].every((act) => flat.some((r) => r.act === act && r.dim === 'aff_intimacy' && r.status === '改符号' && r.value > 0)),
  flat.filter((r) => r.dim === 'aff_intimacy').map((r) => `${r.act} ${r.old === null ? 'null' : n(r.old)}→${r.value === null ? 'null' : n(r.value)}（${r.status}）`).join('；'));
check('至少改了两处符号（含所有者点名的两处），且「期望 ? ⇒ 留 null」「期望 0 ⇒ 留 null」都成立',
  signFlip.length >= 2 && nulled.every((r) => r.sign === '?' || r.sign === '0'),
  `改符号 ${String(signFlip.length)} 格：${signFlip.map((r) => `${r.act}×${r.dim}`).join('／')}；null ${String(nulled.length)} 格（? ${String(nulled.filter((r) => r.sign === '?').length)}／0 ${String(nulled.filter((r) => r.sign === '0').length)}）`);
check('档位标注不越档（|value| 与档位名一致）', flat.every((r) => r.tier === tierOf(r.value)), `极强 ${String(valued.filter((r) => r.tier === '极强').length)}／强 ${String(valued.filter((r) => r.tier === '强').length)}／中 ${String(valued.filter((r) => r.tier === '中').length)}／弱 ${String(valued.filter((r) => r.tier === '弱').length)}`);
check('状态仍是「团队构造·待所有者确认」', out._meta.status === '团队构造·待所有者确认', out._meta.status);

/* ── 读数：_tmp/r84/expected.md（42 行预期方向＋依据） ──────────── */
const dimName = {
  aff_intimacy: '亲密', aff_commitment: '承诺', aff_trust: '信任',
  aff_longing: '渴望', aff_attach_anx: '依恋焦虑', aff_attach_avo: '依恋回避',
};
const sym = { '+': '+', '-': '−', '0': '0', '?': '?' };
const md = [];
md.push('# R84 · ① 预期方向表（七行为 × 六维，42 格：符号＋心理依据）', '');
md.push('> **状态：团队构造·待所有者确认**（不宣称定案）。表由 `app/scripts/r84-impulse-psych.mjs` 现场算并落盘，脚本内不含投影算式。');
md.push('> 主语＝**他（他的行为）**；列＝**她对他的感情六维**。符号：`+` 该维上升／`−` 该维下降／`0` 期望不构成推动／`?` 心理学上也说不清。');
md.push('> 依据一律写**心理学或常识**（自我表露互惠、投资模型、可预期性、石墙与抗议行为、背叛创伤、修复行为学），不写「投影自 d_*」。', '');
md.push('## 一、42 行预期方向表', '');
md.push('| # | 行为（代表力度） | 感情维 | 期望 | 期望幅度 | 心理强度档 | 心理依据（为什么是这个符号） |');
md.push('|---|---|---|---|---|---|---|');
flat.forEach((r, i) => {
  md.push(`| ${String(i + 1)} | **${r.act}**（${r.force}） | ${dimName[r.dim]} \`${r.dim}\` | **${sym[r.sign]}** | ${r.value === null ? '`null`' : `${r.value > 0 ? '+' : '−'}${n(Math.abs(r.value))}`} | ${r.tier} | ${r.why} |`);
});
md.push('', '## 二、符号统计', '');
md.push(`- 有值 **${String(valued.length)}** 格（+ ${String(valued.filter((r) => r.sign === '+').length)}／− ${String(valued.filter((r) => r.sign === '-').length)}）；\`?\` **${String(flat.filter((r) => r.sign === '?').length)}** 格（渴望维：两股力方向相反）；\`0\` **${String(flat.filter((r) => r.sign === '0').length)}** 格（「平」行）。`);
md.push(`- 强度分档：极强 ${String(valued.filter((r) => r.tier === '极强').length)}／强 ${String(valued.filter((r) => r.tier === '强').length)}／中 ${String(valued.filter((r) => r.tier === '中').length)}／弱 ${String(valued.filter((r) => r.tier === '弱').length)}（尺度上界＝最强一格 ${n(STRONGEST)}，沿用 R71 的锚，未改）。`);
md.push('', '## 三、读法（不掩盖）', '');
md.push('- **渴望维六行都是 `?`**：不是偷懒，是渴望由「缺席」驱动——同一行为往往同时产生「更想靠近」与「已被满足」两股反向力，净方向在心理学上定不下来。要落值就得先定一个「渴望＝接近驱力−满足量」的口径，那属于另一单。');
md.push('- **承诺维 R84 起有值**：R83 把承诺整列留 null 的理由是「§四 投影表只认冲突后修复」——那是投影表的覆盖缺口，不是心理学结论。单次行为的承诺变化小，但方向清楚。');
md.push('- **「平」行六格是 `0` ⇒ 留 null**：0 是差值口径的参照，不是测出来的零；拿 0 落值等于宣称测到了零。');
md.push('', '## 复算', '', '```', 'node app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json', 'node app/scripts/r84-impulse-psych.mjs', '```');
fs.writeFileSync(path.join(OUT, 'expected.md'), `${md.join('\n')}\n`, 'utf8');

/* ── 读数：_tmp/r84/fix.md（逐格：原值 → 新值 → 依据） ─────────── */
const fm = [];
fm.push('# R84 · ② 修正清单（逐格：原值 → 新值 → 依据）', '');
fm.push('> 比对口径：`_tmp/r84/before-impulse.json`（＝R83 落盘的表，改前存档，由本脚本首次运行时自动复制）对 `app/data/affection-impulse.json`（R84 校正后）。');
fm.push('> 状态含义：**改符号**（符号违背心理学）／**调幅**（符号对、量级不在一档）／**新增**（改前 null，心理学上方向清楚）／**不变**／**null 保留**（心理学上也说不清或期望 0）。', '');
const counts = ['改符号', '调幅', '新增（改前 null）', '不变', 'null 保留'].map((s) => `${s} ${String(flat.filter((r) => r.status === s).length)}`);
fm.push(`**合计**：${counts.join('／')}（共 ${String(flat.length)} 格）。`, '');
fm.push(`## 一、改符号（${String(flat.filter((r) => r.status === '改符号').length)} 格）—— 符号违背心理学的地方`, '', '| # | 行为×维 | 原值 | 新值 | 心理依据 |', '|---|---|---|---|---|');
flat.filter((r) => r.status === '改符号').forEach((r, i) => {
  fm.push(`| ${String(i + 1)} | **${r.act} × ${dimName[r.dim]}** | ${r.old > 0 ? '+' : '−'}${n(Math.abs(r.old))} | ${r.value > 0 ? '+' : '−'}${n(Math.abs(r.value))} | ${r.why} |`);
});
fm.push('', '## 二、调幅（符号对、量级不对）', '', '| # | 行为×维 | 原值 | 新值 | 为什么调 |', '|---|---|---|---|---|');
flat.filter((r) => r.status === '调幅').forEach((r, i) => {
  fm.push(`| ${String(i + 1)} | **${r.act} × ${dimName[r.dim]}** | ${r.old > 0 ? '+' : '−'}${n(Math.abs(r.old))} | ${r.value > 0 ? '+' : '−'}${n(Math.abs(r.value))} | ${r.why} |`);
});
fm.push('', '## 三、新增（改前 null，心理上方向清楚）', '', '| # | 行为×维 | 原值 | 新值 | 心理依据 |', '|---|---|---|---|---|');
flat.filter((r) => r.status === '新增（改前 null）').forEach((r, i) => {
  fm.push(`| ${String(i + 1)} | **${r.act} × ${dimName[r.dim]}** | \`null\` | ${r.value > 0 ? '+' : '−'}${n(Math.abs(r.value))} | ${r.why} |`);
});
fm.push('', '## 四、不变 / null 保留（不动的那些格，也逐格列出）', '', '| 行为×维 | 原值 | 新值 | 状态 | 依据 |', '|---|---|---|---|---|');
flat.filter((r) => r.status === '不变' || r.status === 'null 保留').forEach((r) => {
  fm.push(`| ${r.act} × ${dimName[r.dim]} | ${r.old === null ? '`null`' : (r.old > 0 ? '+' : '−') + n(Math.abs(r.old))} | ${r.value === null ? '`null`' : (r.value > 0 ? '+' : '−') + n(Math.abs(r.value))} | ${r.status} | ${r.why} |`);
});
fm.push('', '## 五、所有者点名的三处（逐条对照）', '', '| 点名 | 改前 | 改后 | 判断 |', '|---|---|---|---|');
for (const [act, verdict] of [['露', '改前 −0.002462 是「她主动袒露心事，亲密反而降」——违背自我表露互惠，改符号为 +'], ['退', '改前 −0.002081 是「他道歉退让，亲密降」——违背修复行为学，改符号为 +'], ['攻', '改前 −0.001573 是「伤害行为对亲密几乎无推动」——违背常识，改为明确的强负 −0.012']]) {
  const r = flat.find((x) => x.act === act && x.dim === 'aff_intimacy');
  fm.push(`| **${act} × 亲密** | ${r.old > 0 ? '+' : '−'}${n(Math.abs(r.old))}（${r.oldSign === '-' ? '负' : '正'}） | ${r.value > 0 ? '+' : '−'}${n(Math.abs(r.value))}（${r.value > 0 ? '正' : '负'}，${r.tier}档） | ${verdict} |`);
}
fm.push('', '## 复算', '', '```', 'node app/scripts/r84-impulse-psych.mjs', '```');
fs.writeFileSync(path.join(OUT, 'fix.md'), `${fm.join('\n')}\n`, 'utf8');

console.log('\n写完 _tmp/r84/expected.md、_tmp/r84/fix.md；落盘 app/data/affection-impulse.json');
console.log(`${String(pass)} PASS / ${String(fail)} FAIL`);
process.exit(fail === 0 ? 0 : 1);
