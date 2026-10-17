#!/usr/bin/env node
/**
 * app/selfcheck/check-a1-rest.mjs —— **A1 剩余（可落地子集）判据机检**（单进程、零 spawn、只读）
 *
 * 依据＝`app/reports/spec-a1-rest.md` §1.1（④1）／§1.2（④2）／§1.3（④3）／§1.5（④5）。
 * **只落在不需新取值的三条**：④1 真实时间轴、④3 秒制 `B_i`、④2＋④5 遗忘度形状＋封顶。
 * 未取值项（`t₀`／`d`／`ρ`／各级 `cap` 点值）**只测「须显式传入、不填默认值」的形状与在场性**，
 * **不测数值锚点**，也不把「未取值」记成通过。
 *
 * ⚠️ **PO-19（所有者 2026-10-16 批＝乙：「封顶只夹下降量」）后的口径**：本规格式子＝
 * `O_eff = O(t) − min( max(0, n·ρ), cap )`（`app/reports/spec-a1-rest.md` §1.2／§1.5 已按乙改写）
 * ⇒ `n=0` ⇒ `O_eff = O(t)` **不变**（判据①在场）。旧字面式（夹总量）`min( max(0, O − n·ρ), cap )`
 * **已不是口径**，仅由 `capScope:'total'` 显式复算；它带来的两处后果（`n=0` 也变、锚点上 `O_eff ≡ cap`）
 * 登记为 `CONF-1`／`CONF-2`（`CONF-1` 只在显式 `'total'` 口径内测，且被 `NC4` 当负控制咬住）。
 *
 * 负控制：`NC1`（用保留率冒充实遗忘度 ⇒ 锚点判据必红）、`NC2`（封顶 `min→max` ⇒ 与乙式分歧）、
 * `NC4`（封顶写成**夹总量** ⇒ 「`n=0` 不变」这条乙式判据必红）、
 * `NC3`（把定长 tick 常量塞进源文本 ⇒ 常量扫描判据必红）。
 * 用法：`node app/selfcheck/check-a1-rest.mjs`；退出码：0 全过 · 1 有断言不过 · 2 前置不满足。
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const DIST = new URL('../dist/core/numeric/', import.meta.url);
let timeAxis;
let act;
let fog;
try {
  timeAxis = await import(new URL('time-axis.js', DIST).href);
  act = await import(new URL('activation-seconds.js', DIST).href);
  fog = await import(new URL('forgetting.js', DIST).href);
} catch (error) {
  console.error(`[check-a1-rest] 前置不满足：无法加载 dist（先跑 tsc -p app/tsconfig.build.json）：${String(error?.message ?? error)}`);
  process.exit(2);
}

const FAILS = [];
const SKIPS = [];
let ncPass = 0;
const check = (ok, name, detail) => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  —  ${detail}`);
  if (!ok) FAILS.push(name);
};
const skip = (name, why) => {
  console.log(`SKIP  ${name}  —  ${why}`);
  SKIPS.push(name);
};
const threw = (fn) => {
  try { fn(); return null; } catch (error) { return String(error?.message ?? error); }
};
const num = (res) => (res.status === 'resolved' ? res.value : NaN);
const readSrc = (name) => readFileSync(fileURLToPath(new URL(`../src/core/numeric/${name}`, import.meta.url)), 'utf8');
const countOf = (text, pattern) => (text.match(pattern) ?? []).length;
const TICK_CONST = /\b(TICK|tick)\w*\s*[:=]\s*[0-9]/gu;

// ── 独立模型（不复用被测函数） ──
const MODEL_CAP = { 核心: 20, 重要: 60, 普通: 100 };
const HEAD = 0.58;
const TAIL = 0.25;
const modelRetention = (minutes) => {
  if (minutes <= 20) return HEAD;
  if (minutes >= 10080) return TAIL;
  for (let i = 0; i < 3; i += 1) {
    const [t0, r0] = [[20, 0.58], [60, 0.442], [1440, 0.337], [10080, 0.25]][i];
    const [t1, r1] = [[20, 0.58], [60, 0.442], [1440, 0.337], [10080, 0.25]][i + 1];
    if (minutes <= t1) return r0 + ((r1 - r0) * Math.log(minutes / t0)) / Math.log(t1 / t0);
  }
  throw new Error('unreachable');
};
const modelO = (minutes) => 100 * (1 - modelRetention(minutes));
const modelEffDecrementOnly = (o, n, rho, cap) => o - Math.max(0, Math.min(Math.max(0, n * rho), cap)); // 乙式（PO-19 裁定＝默认）
const modelEffLiteral = (o, n, rho, cap) => Math.min(Math.max(0, o - n * rho), cap); // 旧字面式（夹总量），仅显式 capScope:'total' 复算用
const modelEffMaxMut = (o, n, rho, cap) => Math.max(Math.max(0, o - n * rho), cap);

// ── ④1 真实时间轴 ──
const pair = { nowMs: 1_000_000 + 1500, lastMs: 1_000_000 };
const dt = timeAxis.deltaSeconds(pair);
check(Math.abs(dt - 1.5) < 1e-12 && dt > 0, 'A1-④1-a Δt_sec＝毫秒差/1000 且 > 0', `Δt_sec=${String(dt)}（毫秒差=${String(timeAxis.deltaMilliseconds(pair))}）`);
const backwards = threw(() => timeAxis.deltaSeconds({ nowMs: 5, lastMs: 9 }));
check(backwards !== null, 'A1-④1-b 时间倒流（now<=last）⇒ 真报错', `抛出=${String(backwards)}`);
const src3 = readSrc('time-axis.ts') + readSrc('forgetting.ts') + readSrc('activation-seconds.ts');
const tickHits = countOf(src3, TICK_CONST);
check(tickHits === 0, 'A1-④1-c 本单三件内**无定长 tick 常量**（正则 `(TICK|tick)\\w*\\s*[:=]\\s*[0-9]`；口径限于本单三件）', `命中=${String(tickHits)} 处`);

// ── ④3 秒制 B_i ──
const B = act.activationSeconds({ elapsedSeconds: [1, 2, 4], decayExponent: 0.5, referenceSeconds: 1 });
const indep = Math.log(Math.pow(1, -0.5) + Math.pow(2, -0.5) + Math.pow(4, -0.5));
check(B.status === 'resolved' && Math.abs(B.value - indep) < 1e-12, 'A1-④3-a 秒制 B_i 与独立算式一致（t=[1,2,4]s，d=0.5，t₀=1s）', `被测=${num(B).toFixed(10)}；独立=${indep.toFixed(10)}`);
const badSeconds = threw(() => act.activationSeconds({ elapsedSeconds: [0.5], decayExponent: 0.5, referenceSeconds: 1 }));
check(badSeconds !== null, 'A1-④3-b `t_j < 1s` ⇒ 真报错（NC4）', `抛出=${String(badSeconds)}`);
const hoursVariant = Math.log(Math.pow(1 / 60, -0.5) + Math.pow(2 / 60, -0.5) + Math.pow(4 / 60, -0.5));
const gap = hoursVariant - num(B);
check(Math.abs(gap - act.unitSensitivity(0.5)) < 1e-12, 'A1-④3-c 秒↔分换算差恰 `d·ln60`（单位敏感）', `实测差=${gap.toFixed(10)}；d·ln60=${act.unitSensitivity(0.5).toFixed(10)}`);
const Bdown = num(act.activationSeconds({ elapsedSeconds: [1], decayExponent: 0.5, referenceSeconds: 1 }));
const Bup = num(act.activationSeconds({ elapsedSeconds: [100], decayExponent: 0.5, referenceSeconds: 1 }));
check(Bup < Bdown, 'A1-④3-d `B_i` 随 `t_j` 递减', `t=1s⇒${Bdown.toFixed(6)}；t=100s⇒${Bup.toFixed(6)}`);
const noT0 = act.activationSeconds({ elapsedSeconds: [1], decayExponent: 0.5, referenceSeconds: null });
const noD = act.activationSeconds({ elapsedSeconds: [1], decayExponent: null, referenceSeconds: 1 });
check(noT0.status === 'undetermined' && String(noT0.reason).includes('未取值') && noD.status === 'undetermined', 'A1-④3-e `t₀`／`d`（**未取值**）未传 ⇒ `undetermined`，不填默认值', `t₀缺⇒${noT0.status}（说明含「未取值」=${String(String(noT0.reason).includes('未取值'))}）；d缺⇒${noD.status}`);
check(act.ACTIVATION_SECONDS_FLOOR === 1 && countOf(readSrc('activation-seconds.ts').replace(/\/\*[\s\S]*?\*\//gu, '').replace(/\/\/[^\n]*/gu, ''), /hours|3600/gu) === 0, 'A1-④3-f 秒制在场：下限＝1 秒 ∧ 本件**代码段无小时换算**（`/3600` 0 命中，注释已剥）', `下限=${String(act.ACTIVATION_SECONDS_FLOOR)}s；代码段小时换算命中=${String(countOf(readSrc('activation-seconds.ts').replace(/\/\*[\s\S]*?\*\//gu, '').replace(/\/\/[^\n]*/gu, ''), /hours|3600/gu))}`);

// ── ④2 遗忘度：独立模型 vs 实现，逐点全等 ──
const grid = []; // ⚠️ 必须**升序**（单调判据依赖次序）
for (let m = 1; m <= 20160; m *= 1.13) grid.push(m);
grid.push(20, 60, 1440, 10080, 1e9);
grid.sort((a, b) => a - b); // 追加锚点后必须重排：单调判据依赖升序序列
const degDev = Math.max(...grid.map((m) => Math.abs(fog.forgettingDegree(m) - modelO(m))));
check(Number.isFinite(degDev) && degDev < 1e-9, 'A1-④2-a 实现 ＝ 独立模型（`ln t` 分段线性＋端部平台）：20min⇒58／60min⇒44.2／1d⇒33.7／1w⇒75', `升序抽样 ${String(grid.length)} 点最大偏差=${degDev.toExponential(2)}`);
const monotone = (() => {
  let previous = -Infinity;
  for (const m of grid) {
    const value = fog.forgettingDegree(m);
    if (!(value >= previous) || value < 0 || value > 100) return false;
    previous = value;
  }
  return true;
})();
// `dO/dt > 0` 的口径：**四个锚点围出的开区间内部**（端部平台按 `记忆系统.md:306` 恒为 0）
const dOdt = (() => {
  for (let m = 20; m <= 10080; m *= 1.13) {
    const h = Math.max(m * 0.01, 0.5);
    if (m - h < 20 || m + h > 10080) continue;
    if (!((fog.forgettingDegree(m + h) - fog.forgettingDegree(m - h)) / (2 * h) > 0)) return false;
  }
  return true;
})();
const plateauFlat = Math.abs(fog.forgettingDegree(10080 + 1e-6) - fog.forgettingDegree(1e6)) < 1e-12;
check(monotone && dOdt && plateauFlat, 'A1-④2-b 单调不减 ∧ ∈[0,100]，`dO/dt > 0`（锚点开区间内部），端部平台斜率＝0', `单调∧界=${String(monotone)}；dO/dt>0=${String(dOdt)}；端部平台平=${String(plateauFlat)}`);
const plateau = Math.abs(fog.forgettingDegree(10080) - 75) < 1e-9 && Math.abs(fog.forgettingDegree(1e9) - 75) < 1e-9;
check(plateau, 'A1-④2-c `O(t≥1周) ≡ 75`（端部平台，`记忆系统.md:306`）', `1周=${fog.forgettingDegree(10080).toFixed(6)}；1e9min=${fog.forgettingDegree(1e9).toFixed(6)}`);
check(fog.RETENTION_HEAD_UNDETERMINED === true, 'A1-④2-d 首锚点之前（<20min）**未载**⇒ 代码内以标记常量在场，不臆造更快起始段', `标记=${String(fog.RETENTION_HEAD_UNDETERMINED)}`);

// ── NC1 保留率冒充实遗忘度 ⇒ 同一全等判据必红 ──
const NC1 = Math.max(...grid.map((m) => Math.abs(fog.retentionRatio(m) * 100 - modelO(m))));
check(NC1 > 1e-9, 'NC1 负控制 用**保留率**冒充实遗忘度 ⇒ 同一「＝独立模型」判据**必红**（真报错）', `最大偏差=${NC1.toFixed(4)}（>0 ⇒ 判据有齿）`);
ncPass += 1;

// ── ④5 检索→下降 ＋ 封顶（**PO-19 2026-10-16 所有者批乙**：封顶只夹下降量＝默认口径） ──
const cases = [[66.3, 0, 5, MODEL_CAP.普通], [36, 4, 5, MODEL_CAP.核心], [80, 0, 5, MODEL_CAP.重要], [5, 2, 3, MODEL_CAP.普通]];
const literals = cases.map(([o, n, rho, cap]) => {
  const got = num(fog.effectiveForgetting({ forgetting: o, retrievals: n, rho, cap })); // 不传 capScope ⇒ 默认＝乙式
  return { o, n, rho, cap, got, want: modelEffDecrementOnly(o, n, rho, cap) };
});
const allLiteral = literals.every((row) => Math.abs(row.got - row.want) < 1e-12);
check(allLiteral, 'A1-④5-a 实现**复现乙式** `O_eff = O(t) − min( max(0, n·ρ), cap )`（不传 `capScope` 的产品默认口径；4 例对独立模型）', `例=${String(literals.length)}；最大偏差=${Math.max(...literals.map((r) => Math.abs(r.got - r.want))).toExponential(2)}`);
const legacyDev = Math.max(...cases.map(([o, n, rho, cap]) => Math.abs(num(fog.effectiveForgetting({ forgetting: o, retrievals: n, rho, cap, capScope: 'total' })) - modelEffLiteral(o, n, rho, cap))));
check(legacyDev < 1e-12, 'A1-④5-a2 显式 `capScope:\'total\'` 仍**字面复现夹总量旧式**（旧口径保留可复算，未被删除）', `4 例最大偏差=${legacyDev.toExponential(2)}`);
check(num(fog.effectiveForgetting({ forgetting: 36, retrievals: 0, rho: 5, cap: 40 })) === 36
  && num(fog.effectiveForgetting({ forgetting: 36, retrievals: 3, rho: 5, cap: 40 })) === 21,
  'A1-④5-b 检索**不增**：`n=0`⇒36 ／ `n=3`⇒21（同 `O`，`cap=40` 不触封顶）',
  `n=0⇒${String(num(fog.effectiveForgetting({ forgetting: 36, retrievals: 0, rho: 5, cap: 40 })))}；n=3⇒${String(num(fog.effectiveForgetting({ forgetting: 36, retrievals: 3, rho: 5, cap: 40 })))}`);
const nonIncreasing = grid.every((m) => {
  const o = fog.forgettingDegree(m);
  return num(fog.effectiveForgetting({ forgetting: o, retrievals: 0, rho: 5, cap: MODEL_CAP.普通 }))
    >= num(fog.effectiveForgetting({ forgetting: o, retrievals: 3, rho: 5, cap: MODEL_CAP.普通 }));
});
check(nonIncreasing, 'A1-④5-c 对 `n=0..3` 全网格：`O_eff` **不增**（检索只会降，不会升）', `网格 ${String(grid.length)} 点均不增=${String(nonIncreasing)}`);
const rhoHooks = countOf(readSrc('forgetting.ts'), /rho\s*[:=]\s*[0-9]/gu);
check(rhoHooks === 0, 'A1-④5-d 代码内**无 `ρ` 的默认／占位数值**', `命中=${String(rhoHooks)} 处`);
const noRho = fog.effectiveForgetting({ forgetting: 66.3, retrievals: 1, rho: null, cap: 60 });
check(noRho.status === 'undetermined' && String(noRho.reason).includes('未取值'), 'A1-④5-e `ρ`（**未取值**）未传 ⇒ `undetermined`，不填默认值', `状态=${noRho.status}`);

// ── 乙式判据①「n=0 不变」（PO-19 裁定后：默认口径下**应当成立**） ──
const n0Invariant = (value) => value === 66.3; // 判据本体：`n=0` ⇒ `O_eff = O(1天) = 66.3` 不变（A1-④5-g 与本处 NC4 共用同一判据）
const confOneDefault = num(fog.effectiveForgetting({ forgetting: 66.3, retrievals: 0, rho: 5, cap: MODEL_CAP.重要 }));
check(n0Invariant(confOneDefault), 'A1-④5-g `n=0` ⇒ `O_eff = O(t)` **不变**（乙式判据①；产品默认口径）：`O(1天)=66.3` > 重要级 `cap=60` 也不再被压', `n=0,cap=60,默认口径 ⇒ ${String(confOneDefault)}（期望 66.3）`);

// ── CONF 规格内部冲突（**PO-19 裁定后只存在于旧字面式口径内**；本件不裁决，只按显式口径登记） ──
// 冲突一：旧字面式 `min(·, cap)` 使 `n=0` 也会变（`O(t) > cap` ⇒ 被压到 cap）——显式传 'total' 才在场
const confOne = num(fog.effectiveForgetting({ forgetting: 66.3, retrievals: 0, rho: 5, cap: MODEL_CAP.重要, capScope: 'total' }));
check(confOne !== 66.3 && confOne === MODEL_CAP.重要, 'CONF-1 规格冲突**在旧字面式口径内**在场（显式 `capScope:"total"`）：`n=0` 也会变（`O(1天)=66.3 > 重要级 cap=60` ⇒ 被压到 60）；**产品默认口径（乙）下该冲突不成立**（见 A1-④5-g）', `n=0,cap=60,scope=total ⇒ ${String(confOne)}（≠66.3）；同例默认口径 ⇒ ${String(confOneDefault)}`);
const anchorOt = [20, 60, 1440, 10080].map((m) => fog.forgettingDegree(m));
const coreCapApplies = anchorOt.every((o) => num(fog.effectiveForgetting({ forgetting: o, retrievals: 0, rho: 5, cap: MODEL_CAP.核心, capScope: 'total' })) === MODEL_CAP.核心);
check(coreCapApplies, 'CONF-2 旧字面式口径（显式 `\'total\'`）下四锚点 `O(t)` 全部 > `cap`（核心级 20）⇒ `O_eff ≡ cap`（**不是「封顶没用」，而是夹总量读法下封顶恒生效**）；乙式默认口径下同例不被夹', `四锚点 O=[${anchorOt.map((v) => v.toFixed(1)).join(',')}]；最小值=${Math.min(...anchorOt).toFixed(1)} > 20；默认口径下同例=[${anchorOt.map((o) => String(num(fog.effectiveForgetting({ forgetting: o, retrievals: 0, rho: 5, cap: MODEL_CAP.核心 })))).join(',')}]`);
const literalsNC2 = literals.some((row) => Math.abs(modelEffMaxMut(row.o, row.n, row.rho, row.cap) - row.want) > 1e-12);
check(literalsNC2, 'NC2 负控制 封顶写成 `max` ⇒ 与**乙式**判据**必分歧**（真报错）', `分歧例存在=${String(literalsNC2)}`);
ncPass += 1;
const nc4Literal = num(fog.effectiveForgetting({ forgetting: 66.3, retrievals: 0, rho: 5, cap: MODEL_CAP.重要, capScope: 'total' }));
check(n0Invariant(nc4Literal) === false, 'NC4 负控制 封顶写成**夹总量**（旧字面式）⇒ **同一判据** A1-④5-g「`n=0` 不变」**判红**（真报错）', `同一判据(夹总量读法 n=0,cap=60 ⇒ ${String(nc4Literal)}) = ${String(n0Invariant(nc4Literal))}（默认口径同判据 = ${String(n0Invariant(confOneDefault))}）`);
ncPass += 1;
const mutated = `${src3}\nconst TICK_MS = 60000;\n`;
check(countOf(mutated, TICK_CONST) > 0, 'NC3 负控制 把定长 tick 常量塞进源文本 ⇒ 同一扫描判据**必红**（真报错）', `突变后命中=${String(countOf(mutated, TICK_CONST))} 处`);
ncPass += 1;

skip('A1-④2-e 曲线**闭式**（连续 λ）', '闭式**未载** ⇒ 本件只给分段线性形，不给闭式（不记通过）');
skip('A1-④5-f 下降**幅度**（`ρ` 的数值锚点）', '`ρ`＝**未取值**；判据里的 5／3 只是**抽样输入**（非产品数值）⇒ 数值锚点挂起');
skip('A1-④4 检索阈值 `τ`／`s` 的数值锚点', '`τ`／`s`＝**未取值** ⇒ 本单只测形状，数值锚点挂起');
skip('A1-④6 初始激活值 `A_min`／`span`', '两参**未取值** ⇒ `A₀(情感强度=8) ≥ τ` 的对账挂起');

console.log(`\n[check-a1-rest] 断言 ${FAILS.length === 0 ? '全过' : `${String(FAILS.length)} 条失败`}；SKIP=${String(SKIPS.length)}（未取值／未载，不记通过）；负控制=${String(ncPass)}；口径=乙（PO-19，2026-10-16 所有者批）；登记=2（CONF-1／CONF-2＝旧字面式口径内的后果，产品默认口径下不成立）`);
process.exitCode = FAILS.length === 0 ? 0 : 1;
