#!/usr/bin/env node
/**
 * app/scripts/h237-de-perdim-check.mjs —— H237 单 B 的读数探针（D/E 逐维矩阵）。
 *
 * 判据面（只读 `app/dist` 与 `app/data`；不调模型、不写产品态）：
 *  T1 形状    ｜两张矩阵各 轴数×2端×7×8 格（**轴数按数据件现算**：H237 时 act-persona 6 轴 / act-relation 6 轴；
 *             ｜〔H238·单 P7〕act-persona 为 7 轴 ⇒ 784 格）；填 N 格／空 其余；
 *             ｜维度键全在 `ACT_DIMS` 内；同一轴同一行为**两端键集一致**；无 `d_acceptance`、无 `平` 格。
 *  T2 数值    ｜每个填值都是有限数且在 v1 的 [0.3, 2.0] 标度内；且**逐格等于 v1 该轴该行为端值**（只改落点不改幅度）。
 *  T3 配对    ｜两端同一格：方向相反或幅度比 max/min ≥ 1.5（沿用 v1 的 `_pairRule`）。
 *  T4 落地    ｜每个填格的维在该行为上确有实质推动量（|w| ≥ max(0.002, 0.2×行内最大|w|)）——规则重算一致。
 *  T5 负控制  ｜`modulationOfAct(act, {}, {}, ACT)` ⇒ **全部轴**（轴数按数据件现算）全 `skipped`、`gainByDim` 全 1.0、`applyModulation` 逐位等于裸矩阵行
 *             ｜（＝「不传人格/关系 ⇒ 与未接调制逐字相同」）。
 *  T6 平不动  ｜`平` 行全 0 ⇒ 任何增益下推动量全 0（十维不动的根源在矩阵，不在调制）。
 *  T7 无总闸  ｜穷举两端组合，某一（行为, 维）的最大增益 > 2.0 ⇒ v1 的 [0.3, 2.0] 总闸确已作废。
 *  T8 方向感  ｜极端人格读数：P1=0.95／P2=0.85／R1=0.9／信任 0.1 下，`攻`的怒增益 > 1（能炸）、
 *             ｜`退`的怒增益 > 1（同一人格的道歉把怒压得更狠；方向符号由单 A 的矩阵给，本单只给幅度）。
 *
 * 用法（仓根）：node app/scripts/h237-de-perdim-check.mjs
 * 退出码：0＝全 PASS；1＝有 FAIL。
 * 前置：node app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const DATA = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, 'app', 'data', f), 'utf8'));
const dist = (p) => pathToFileURL(path.join(ROOT, 'app', 'dist', p)).href;

const { ACT_DIMS, ACTS, modulationOfAct, applyModulation } = await import(dist('core/act-modulate.js'));
const { matrixRowOf } = await import(dist('core/act-judge.js'));
// 〔H242〕数据件改由初始化侧一次性装载（模块顶层零 I/O）⇒ 本探针显式装载一次并接上。
const { loadActData } = await import(dist('core/init/act-data.js'));
const ACT = loadActData(ROOT);

const results = [];
function check(name, cond, detail) {
  results.push({ name, ok: Boolean(cond) });
  console.log(`${cond ? 'PASS' : 'FAIL'} ${name}${detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`);
}
const reading = (name, value) => console.log(`READ ${name} ${JSON.stringify(value)}`);
const DIM_CN = { d_joy: '喜', d_sadness: '悲', d_acceptance: '接纳', d_disgust: '厌', d_fear: '惧', d_anger: '怒', d_relief: '舒缓', surprise: '惊讶' };

const weights = DATA('act-weights.json');
/**
 * 行为 ⇒ 真能乘到系数的维（结构口径，与生成器同一口径，但**独立重算**）：
 *  - 行里该维推动量非 0；
 *  - `d_acceptance` 排除（H192 起不进主链）；
 *  - `surprise` 要**正向**推动（负的进 pipeline 就被 0…1 口径界截成 0）。
 */
const LANDING = {};
for (const act of ACTS) {
  const row = weights.acts[act];
  LANDING[act] = new Set(ACT_DIMS.filter((d) => typeof row[d] === 'number' && row[d] !== 0
    && d !== 'd_acceptance'
    && (d !== 'surprise' || row[d] > 0)));
}

// ── T1/T2/T3/T4：逐文件逐格 ────────────────────────────────────────────────
// 〔H238·单 P7〕本探针原把「6 轴 / 672 格 / 12 轴全跳过」写死；P7（宽恕）加进 `act-persona.json` 后
// 那三处**读数式断言**已过时 ⇒ 改为**按轴表现算**（轴数、格数、跳过数都从数据件读，不写死），
// 并对「v1 里没有的新轴」逐轴登记 `NEW_AXES`（新轴没有 v1 端值可比，T2 的「＝v1 端值」对它不适用）。
// 〔H259·四层拆分〕轴键重排：新 P3＝旧 P4（开放）、新 P4＝旧 P5（尽责）、新 P5＝旧 P6（吃醋）；旧 P2／P3／P7 已移除
// ⇒ T2 的「＝v1 端值」按 `V1_ID` 映射取旧列对比（编号变了，值没变，判据本身一字未改）。
const NEW_AXES = new Set([]); // 新轴：v1 无对应端值（H259 后 4 根都有旧列可对）
const V1_ID = { P1: 'P1', P3: 'P4', P4: 'P5', P5: 'P6' };
for (const [file, v1File] of [['act-persona.json', 'act-persona.v1.json'], ['act-relation.json', 'act-relation.v1.json']]) {
  const v2 = DATA(file);
  const v1 = JSON.parse(fs.readFileSync(path.join(ROOT, '_tmp', 'h237', v1File), 'utf8'));
  const v1By = new Map(v1.axes.map((a) => [a.id, a]));
  const grid = v2.axes.length * 2 * ACTS.length * ACT_DIMS.length;
  let filled = 0;
  const problems = [];
  const pairProblems = [];
  const landingProblems = [];
  const valueProblems = [];
  const newAxes = [];
  for (const ax of v2.axes) {
    const old = v1By.get(V1_ID[ax.id] ?? ax.id);
    if (old === undefined) {
      if (!NEW_AXES.has(ax.id)) problems.push(`轴 ${ax.id} 在 v1 里不存在，也未登记为 NEW_AXES`);
      else newAxes.push(ax.id);
    }
    for (const endKey of ['lowEnd', 'highEnd']) {
      for (const act of ACTS) {
        const cells = ax[endKey][act] ?? {};
        const other = ax[endKey === 'lowEnd' ? 'highEnd' : 'lowEnd'][act] ?? {};
        for (const [dim, val] of Object.entries(cells)) {
          filled += 1;
          if (!ACT_DIMS.includes(dim)) problems.push(`${ax.id}.${endKey}.${act}.${dim} 非法维度`);
          if (dim === 'd_acceptance') problems.push(`${ax.id}.${endKey}.${act} 填了 d_acceptance（H192 起不进主链，应为死格）`);
          if (act === '平') problems.push(`${ax.id}.${endKey}.平 填了格（平路全 0，应为死格）`);
          if (!Number.isFinite(val)) problems.push(`${ax.id}.${endKey}.${act}.${dim} 非有限数`);
          if (val < 0.3 || val > 2.0) valueProblems.push(`${ax.id}.${endKey}.${act}.${dim}=${val} 越出 v1 标度 [0.3,2.0]`);
          if (old !== undefined && v1By.has(V1_ID[ax.id] ?? ax.id) && val !== old[endKey][act]) valueProblems.push(`${ax.id}.${endKey}.${act}.${dim}=${val} ≠ v1 ${String(old[endKey][act])}（本单只改落点不改幅度）`);
          if (!(dim in other)) pairProblems.push(`${ax.id}.${act}.${dim} 两端键集不一致`);
          if (!LANDING[act].has(dim)) landingProblems.push(`${ax.id}.${endKey}.${act}.${dim}：该行为在该维无推动量（或属死格 d_acceptance／负向 surprise）`);
        }
        // 未填的维绝不能有值（不允许 0 / null / undefined 占位）
        for (const d of Object.keys(cells)) if (cells[d] === null || cells[d] === undefined) problems.push(`${ax.id}.${endKey}.${act}.${d} 是 null/undefined`);
      }
    }
    // T3 配对：两端都有的格
    for (const act of ACTS) {
      const lo = ax.lowEnd[act] ?? {};
      const hi = ax.highEnd[act] ?? {};
      for (const dim of Object.keys(lo)) {
        if (!(dim in hi)) continue;
        const a = lo[dim];
        const b = hi[dim];
        const ratio = Math.max(a, b) / Math.min(a, b);
        const reversed = (a - 1) * (b - 1) < 0;
        if (!reversed && ratio < 1.5) pairProblems.push(`${ax.id}.${act}.${dim}：${a} vs ${b} 既不同向又不满足幅度比 ≥1.5`);
      }
    }
  }
  check(`T1 ${file} 形状 ${grid} 格（${v2.axes.length}×2×7×8），填 ${filled}／空 ${grid - filled}${newAxes.length > 0 ? `（新轴 ${newAxes.join('/')}：无 v1 端值可比，T2 对它只判标度）` : ''}`, grid === v2.axes.length * 2 * ACTS.length * ACT_DIMS.length && problems.length === 0, problems.slice(0, 5));
  check(`T2 ${file} 填值＝v1 端值且都在 [0.3,2.0]`, valueProblems.length === 0, valueProblems.slice(0, 5));
  check(`T3 ${file} 两端配对（反向或幅度比 ≥1.5）`, pairProblems.length === 0, pairProblems.slice(0, 5));
  check(`T4 ${file} 每个填格的维在该行为确有推动量`, landingProblems.length === 0, landingProblems.slice(0, 5));
  reading(`${file} 逐行为格数`, Object.fromEntries(ACTS.map((a) => [a, v2.axes.reduce((n, ax) => n + Object.keys(ax.lowEnd[a] ?? {}).length + Object.keys(ax.highEnd[a] ?? {}).length, 0)])));
  reading(`${file} 逐维格数`, Object.fromEntries(ACT_DIMS.map((d) => [d, v2.axes.reduce((n, ax) => n + ACTS.reduce((m, a) => m + Object.keys(ax.lowEnd[a] ?? {}).filter((k) => k === d).length + Object.keys(ax.highEnd[a] ?? {}).filter((k) => k === d).length, 0), 0)])));
}

// ── T5：负控制（不传人格/关系 ⇒ 逐位等于裸矩阵行）───────────────────────────
{
  // 〔H238·单 P7〕跳过数＝两张表的轴数之和（原写死 12；P7 进 D 表后为 13）⇒ 按数据件现算。
  const axisTotal = DATA('act-persona.json').axes.length + DATA('act-relation.json').axes.length;
  let mismatched = [];
  let gainOff = [];
  let skipOff = [];
  for (const act of ACTS) {
    const mod = modulationOfAct(act, {}, {}, ACT);
    const row = matrixRowOf(act, ACT);
    const push = applyModulation(row, mod);
    for (const [dim, v] of Object.entries(row)) {
      // 口径界：惊讶 0…1、其余 ±1；裸行各维都在界内（|w| ≤ 0.23）
      // ⇒ 增益 1.0 时推动量必须逐位等于 clamp 后的原值（给／挡／退 的负向惊讶被截成 0，与 v1 同）。
      const bounds = dim === 'surprise' ? [0, 1] : [-1, 1];
      const expected = Math.min(bounds[1], Math.max(bounds[0], v));
      if (push[dim] !== expected) mismatched.push(`${act}.${dim} ${String(push[dim])}≠${expected}`);
    }
    for (const dim of ACT_DIMS) if (mod.gainByDim[dim] !== 1) gainOff.push(`${act}.${dim}=${mod.gainByDim[dim]}`);
    if (mod.skipped.length !== axisTotal) skipOff.push(`${act}: skipped=${mod.skipped.length}（应 ${axisTotal}）`);
  }
  check(`T5 负控制：缺值 ${axisTotal} 轴全跳过、逐维增益全 1.0、推动量逐位不变`, mismatched.length === 0 && gainOff.length === 0 && skipOff.length === 0, { mismatched, gainOff, skipOff });
}

// ── T6：平不动 ────────────────────────────────────────────────────────────
{
  const row = matrixRowOf('平', ACT);
  const zero = ACT_DIMS.every((d) => (row[d] ?? 0) === 0);
  // 〔H259〕人格入参按**轴 id → 该轴自己的参数名**现取（轴键重排后不再写死 `per_*` 名）：
  // 现 D 表 4 根（P1／P3／P4／P5）；旧 P2／P3／P7 已移除，不再出现在入参里。
  const paramOfAxis = new Map(DATA('act-persona.json').axes.map((ax) => [ax.id, ax.param]));
  const extreme = Object.fromEntries([...paramOfAxis].map(([, param]) => [param, 1]));
  const mod = modulationOfAct('平', extreme, {}, ACT);
  const push = applyModulation(row, mod);
  const allZero = Object.values(push).every((v) => v === 0);
  check('T6 平不动：平行全 0 ⇒ 极端增益下推动量仍逐维 0', zero && allZero, { row, push });
  reading('T6 平在极端人格/关系下的逐维增益', mod.gainByDim);
}

// ── T7：无总闸（某一格增益 > 2.0）────────────────────────────────────────
{
  const PERSONA = DATA('act-persona.json');
  const RELATION = DATA('act-relation.json');
  const rangeOf = new Map(DATA('parameters.json').parameters.map((p) => [p.id, p.range]));
  const pos = (param, v) => { const [lo, hi] = rangeOf.get(param); return (v - lo) / (hi - lo); };
  const allAxes = [...PERSONA.axes, ...RELATION.axes];
  let best = { gain: 0, what: null };
  const picks = ['lowEnd', 'highEnd'];
  // 穷举 12 轴 × 2 端 = 4096 种组合，对每个行为／维取最大增益
  for (let mask = 0; mask < (1 << allAxes.length); mask += 1) {
    const pv = {};
    const rv = {};
    allAxes.forEach((ax, i) => {
      const end = (mask >> i) & 1 ? 'highEnd' : 'lowEnd';
      const range = rangeOf.get(ax.param);
      // 直接取区间端点＝轴位 t 恰为 0／1（端值即 lowEnd／highEnd，不经插值）
      const v = end === 'highEnd' ? range[1] : range[0];
      if (PERSONA.axes.includes(ax)) pv[ax.param] = v; else rv[ax.param] = v;
    });
    for (const act of ACTS) {
      const mod = modulationOfAct(act, pv, rv, ACT);
      for (const dim of ACT_DIMS) {
        if (mod.gainByDim[dim] > best.gain) best = { gain: mod.gainByDim[dim], what: `${act}.${dim}`, pv: { ...pv }, rv: { ...rv } };
      }
    }
  }
  check('T7 无总闸：穷举两端组合，存在增益 > 2.0 的（行为,维）', best.gain > 2.0, { maxGain: Number(best.gain.toFixed(4)), at: best.what });
}

// ── T8：极端人格读数（判据①②的幅度侧）─────────────────────────────────────
{
  // 〔H259〕按轴 id 给值、再翻成该轴的参数名（轴键重排/换号后本探针自动跟上；不再写死旧参数名）。
  const PERSONA_AXES = DATA('act-persona.json').axes;
  const pv = {};
  const byAxis = { P1: 0.95, P3: 0.5, P4: 0.5, P5: 0.5 }; // 旧读数的等价位：只有 P1 是 0.95，其余取中
  for (const ax of PERSONA_AXES) pv[ax.param] = byAxis[ax.id] ?? 0.5;
  const rv = { aff_attach_anx: 0.9, aff_attach_avo: 0.5, aff_intimacy: 0.5, aff_commitment: 0.5, aff_trust: 0.1, aff_longing: 0.5 };
  const atk = modulationOfAct('攻', pv, rv, ACT);
  const apo = modulationOfAct('退', pv, rv, ACT);
  reading('T8 极端人格 攻 逐维增益', atk.gainByDim);
  reading('T8 极端人格 退 逐维增益', apo.gainByDim);
  reading('T8 极端人格 攻/退 怒增益', { 攻: atk.gainByDim.d_anger, 退: apo.gainByDim.d_anger, 攻主推维: atk.dominantDim, 退主推维: apo.dominantDim });
  check('T8 极端人格：攻怒增益 > 1（能炸）', atk.gainByDim.d_anger > 1, atk.gainByDim.d_anger);
  check('T8 极端人格：退怒增益 > 1（道歉把怒压得更狠；符号由单 A）', apo.gainByDim.d_anger > 1, apo.gainByDim.d_anger);
  const top = { ...pv };
  for (const ax of PERSONA_AXES) top[ax.param] = 1;   // 〔H259〕端位：全部轴取满（原写死 6 个 per_* 名）
  const topMod = modulationOfAct('攻', top, { aff_attach_anx: 1, aff_attach_avo: 0, aff_intimacy: 0, aff_commitment: 0, aff_trust: -1, aff_longing: 1 }, ACT);
  reading('T8 极端端位 攻 逐维增益（全部 P 轴取 1；R1=1,R2=0,R3=0,R4=0,R5=-1,R6=1）', topMod.gainByDim);
  check('T8 端位：攻怒增益 ≥ 极端人格读数（端位比 0.95 更极端）', topMod.gainByDim.d_anger >= atk.gainByDim.d_anger, { end: topMod.gainByDim.d_anger, extreme: atk.gainByDim.d_anger });
}

const failed = results.filter((r) => !r.ok);
console.log(`\nH237-de-perdim: total=${results.length} passed=${results.length - failed.length} failed=${failed.length}`);
process.exit(failed.length === 0 ? 0 : 1);
