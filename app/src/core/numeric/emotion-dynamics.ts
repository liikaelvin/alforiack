/**
 * core/numeric/emotion-dynamics.ts —— **情绪动力学的个体参数**（β 刚度、λ 回落，因人而异）
 *
 * 出处（H237 单 C）：
 * - 机制（`g(d)=1/(1+β·d)`、一步 `s·k·g(d) − d·r`）**不在这里另写一份**：唯一份是
 *   `core/numeric/inertia-layer.ts:layerContinuousStepDetail`（H237 前既有件，本件只调用）。
 *   本件新增的只是「β／λ 从哪来」：由**人格轴位**算（数据件 `app/data/dynamics-persona.json`）。
 * - 公式（数据件 `_formula`，逐字）：
 *     `β = β_base · (1 + κ_β · (2t_β − 1))`
 *     `λ_d = λ_base_d · (1 + κ_λ_d · (2t_λ − 1))`
 *   `t_β` ＝**β 驱动轴**（`driver`：P1 情绪波动／`per_volatility`）的归一化位置；
 *   `t_λ` ＝**λ 驱动轴**（`lambdaDriver`：P2 情绪回落／`per_recovery`，H259 起；缺省时退回 `driver`，与改前逐字相同）。
 *   〔H259·四层拆分〕「上升多快」与「下降多快」各挂一根轴：P1 只进 β、P2 只进 λ（所有者裁定「P1 管上升多快，P2 原来是为了管下降多快」）。
 * - 〔H238·单 P7〕**λ 另受 `lambdaModulators[]` 调制**（只调点名的维）：`λ_d ← λ_d · (1 + κ_λ^mod_d · (2·t_mod − 1))`，
 *   多个调制器**相乘**；`t_mod` = 0.5 时该调制器逐位不起作用。β **不**受调制器影响。
 *   〔H259〕数据件里现**没有**调制器（旧 P7 已并入 P2 的 κ_λ，见 `dynamics-persona.json:_h259Merged`）；机制保留。
 *   ⚠️ κ 与驱动轴/调制器的选择都标「**团队构造·可调**」——不是所有者裁定，所有者给实值后只改数据件。
 * - `β_base`／`λ_base` 取**已批数值**（`inertia.beta_emo=0.2`；`emo.decay_rate.*`）。
 *
 * ## 两条硬口径（与仓内其它数值件一致）
 * 1. **缺不按 0 顶**：`t` 取不到 ⇒ `undetermined` 并点名；静息水平缺某一维 ⇒ 抛错点名（位移 `d`
 *    必须由 `current − resting` 算，没有基线就没有位移）。
 * 2. **不 clamp 掩盖坏数据**：`t` 越出参数区间、`β`／`λ` 非有限或 ≤0 ⇒ 抛错（说明数据坏了，
 *    不是「取个近似」）。
 *
 * ## 〔H260〕回落改成**按绝对时间差**（本单改的就是这条）
 * 改前（H237–H259）每轮落一次 `位移·λ_d`，且**只有本轮被推动的维**才落（`d=0` 直接 `continue`）⇒ 两轮间隔 3 秒与间隔
 * 8 小时落得一样多，没人推她时她也不回落。改后：
 *   ① **按 Δt 回落**（对九个持续维**每维都做**，不管本轮有没有推动）：`位移_d ← 位移_d · exp(−Δt/τ_d)`，
 *      `τ_eff_d = τ_base_d · m(t_P2)`；`τ_base` 由**已批每轮速率**换算出（`app/data/emotion-half-life.json`，
 *      `τ = −1/ln(1−λ)` 分钟）；`m(t)` 是 P2（`per_recovery`）轴位上的乘数，**t=0.5 ⇒ 精确 1.0**。
 *   ② 再加本轮推动：`s·k·g(位移)`（`g` 的唯一份仍是 `inertia-layer.ts`；回落项由第 ① 步承担，这里传 `rate:0`）。
 *   ③ 夹值域 [0,1]。
 * 回落只作用在「**偏离静息**」的那部分上，静息本身不动 ⇒ Δt=0 零回落（负控制）、Δt 极大回到静息。
 * **λ 不再参与回落**：λ 只是 τ_base 的**来源**（数据件的 `basis` 逐维写明换算），运行时只读 τ 与 m —— 同一根轴两级
 * 相乘会把容量重复放大（同 `dynamics-persona.json:_h259Merged` 的那条理由）。
 * Δt 来源优先级：`deps.decayDeltaSeconds` → 快照 `percept.previousAtEpochSeconds` 与本轮时刻之差 → 标称 60 秒
 * （**在 s6 读数里点名** `source:'nominal-1-round'`，不静默）。
 *
 * ## 与 `core/emotion10.ts` 的关系（那个文件一字未改）
 * - 时间常数只影响**推动量怎么落**，不改十维定义、不改拉动配对（`PULL_PAIRS` 原样 import）；
 * - 不传动力学参数时，调用方仍走 `applyDelta`（H207 原式）——本件不参与 ⇒ 行为逐字不变；
 * - 瞬时惊讶 `emo_surprise` 的口径与 `applyDelta` 相同（clamp 0…1，只写当轮）。
 */
import { readFileSync } from 'node:fs';
import { EMOTION10_PERSISTENT, LEVEL_RANGE, PULL_PAIRS, RELIEF_KEY } from '../emotion10.js';
import type {
  Emotion10Coeffs,
  Emotion10Delta,
  Emotion10Levels,
  Emotion10Persistent,
  Emotion10State,
} from '../emotion10.js';
import { layerContinuousStepDetail } from './inertia-layer.js';

/** 数据件形状（`app/data/dynamics-persona.json`；字段名即文件键名）。 */
/**
 * **λ 调制器**（〔H238·单 P7〕）：除主驱动轴（P1）之外，另有一条轴只调制 λ、不碰 β。
 * 形状（数据件 `lambdaModulators[]`）：`{axis, name?, param, kappaLambda: {情绪维: κ}}`；
 * 算式 `λ_d ← λ_d · (1 + κ_d · (2·t_mod − 1))`，多个调制器**相乘**（不加法合成，免得两轴极端时 λ 被加成 0／负）。
 * 缺值 ⇒ **跳过并登记**（`skippedModulators`，不按 0.5 顶）；越出参数区间 ⇒ 抛错点名（与驱动轴同口径）。
 */
export interface LambdaModulator {
  readonly axis: string;
  readonly name?: string;
  readonly param: string;
  /** 逐维 κ_λ（只列该调制器真正作用的维；未列出的维逐位不变）。 */
  readonly kappaLambda: Readonly<Record<string, number>>;
}

export interface DynamicsPersonaSpec {
  readonly version: string;
  readonly kind: string;
  /** **β 驱动轴**（现 P1 情绪波动／`per_volatility`）：只决定「上升多快」。 */
  readonly driver: { readonly axis: string; readonly param: string };
  /** **λ 驱动轴**（H259 起 P2 情绪回落／`per_recovery`）：只决定「下降多快」（好不好哄）。
   *  缺省 ⇒ 退回 `driver`（H259 之前的形状，读数与改前逐字相同）。 */
  readonly lambdaDriver?: { readonly axis: string; readonly param: string };
  readonly betaBase: number;
  readonly kappaBeta: number;
  readonly lambdaBase: Readonly<Record<string, number>>;
  /** H237 的四组粗分（`highArousal`／`positive`／`negativeLow`／`relational`）：H256 起只作**后备分组**与文档，
   *  现行 κ_λ 由 `kappaLambda` 按维名给（十维各不相同）；两处都给时以维名为准。 */
  readonly lambdaGroups: Readonly<Record<string, readonly string[]>>;
  /** κ_λ：现行为**逐维**（键＝十个情绪维名）；也接受 H237 的分组键（`lambdaGroups` 的名字）作后备。 */
  readonly kappaLambda: Readonly<Record<string, number>>;
  /** 〔H238〕λ 调制器（可选；缺省＝无调制器，行为逐位不变）。 */
  readonly lambdaModulators?: readonly LambdaModulator[];
}

/** 解析出的**该角色**动力学常数（十维各一份 λ）。 */
export interface EmotionDynamics {
  readonly beta: number;
  readonly lambda: Readonly<Record<string, number>>;
  /** β 驱动轴位 t（0…1）。 */
  readonly t: number;
  readonly axis: string;
  readonly param: string;
  /** λ 驱动轴位 t（0…1；H259 起与 `t` 不同轴：`t`=β←P1、`lambdaT`=λ←P2）。 */
  readonly lambdaT: number;
  readonly lambdaAxis: string;
  readonly lambdaParam: string;
  readonly kappaBeta: number;
  /** 逐维用的 κ_λ（H256 起**按维独立**：数据件的键就是维名；仍兼容 H237 的分组键）。缺项解析时就抛。 */
  readonly kappaLambda: Readonly<Record<string, number>>;
  /** 〔H238〕实际生效的 λ 调制器（逐维 κ ＋ 该调制器的轴位）；空数组＝无／全跳过。 */
  readonly lambdaModulators: readonly {
    readonly axis: string;
    readonly param: string;
    readonly t: number;
    readonly kappaLambda: Readonly<Record<string, number>>;
  }[];
  /** 〔H238〕被跳过的调制器与原因（缺值／区间未登记；**不按 0.5 顶**）。 */
  readonly skippedModulators: readonly { readonly axis: string; readonly param: string; readonly why: string }[];
}

/** 调用方给的两类入参：性格参数现值（`per_*`）或直接给轴位（`{P1:0.95}`）；`resting` 可选覆盖。 */
export interface DynamicsParamsInput {
  /** 性格参数现值（`per_*`）；按 `parameters.json` 区间归一成轴位 t。 */
  readonly persona?: Readonly<Record<string, number>>;
  /** 直接给归一化轴位（键＝驱动轴 id，如 `{P1:0.95}`）；与 `persona` 同时给时**本项优先**。 */
  readonly axes?: Readonly<Record<string, number>>;
  /** 静息水平（十维基线）覆盖；缺 ⇒ 调用方用断面 `snapshot.emotion.resting`。 */
  readonly resting?: Readonly<Record<string, number>>;
}

/** 解析结论（未定 ⇒ 带原因；调用方**不得**按 0／0.5 顶）。 */
export type DynamicsResolution =
  | { readonly status: 'resolved'; readonly value: EmotionDynamics }
  | { readonly status: 'undetermined'; readonly reason: string };

const DEFAULT_FILE = 'app/data/dynamics-persona.json';
let cached: { readonly file: string; readonly spec: DynamicsPersonaSpec } | null = null;

/** 读数据件（按路径缓存一次；坏件／缺键 ⇒ 抛错点名，不补默认）。 */
export function loadDynamicsPersona(file: string = DEFAULT_FILE): DynamicsPersonaSpec {
  if (cached !== null && cached.file === file) return cached.spec;
  const spec = JSON.parse(readFileSync(file, 'utf8')) as DynamicsPersonaSpec;
  for (const key of ['driver', 'betaBase', 'kappaBeta', 'lambdaBase', 'lambdaGroups', 'kappaLambda'] as const) {
    if (spec[key] === undefined || spec[key] === null) throw new Error(`dynamics-persona：数据件缺「${key}」（${file}）`);
  }
  // 〔H259〕λ 驱动轴（可选键；缺省＝退回 `driver`，与改前逐字相同）。出现即体检：缺轴／缺参 ⇒ 装载即抛。
  if (spec.lambdaDriver !== undefined) {
    const ld = spec.lambdaDriver;
    if (typeof ld !== 'object' || ld === null) throw new Error(`dynamics-persona：\`lambdaDriver\` 应为对象（${file}）`);
    if (typeof ld.axis !== 'string' || ld.axis.length === 0) throw new Error(`dynamics-persona：\`lambdaDriver\` 缺 \`axis\`（${file}）`);
    if (typeof ld.param !== 'string' || ld.param.length === 0) throw new Error(`dynamics-persona：\`lambdaDriver\`（${ld.axis}）缺 \`param\`（${file}）`);
  }
  // 〔H238〕λ 调制器（可选键）：出现即逐条体检——缺轴／缺参／缺 κ／κ 非有限数／维名不在十维内，一律**装载即抛**（不静默忽略）。
  if (spec.lambdaModulators !== undefined) {
    if (!Array.isArray(spec.lambdaModulators)) throw new Error(`dynamics-persona：\`lambdaModulators\` 不是数组（${file}）`);
    const dims = new Set<string>(EMOTION10_PERSISTENT);
    for (const [i, mod] of spec.lambdaModulators.entries()) {
      if (typeof mod.axis !== 'string' || mod.axis.length === 0) throw new Error(`dynamics-persona：lambdaModulators[${String(i)}] 缺 \`axis\``);
      if (typeof mod.param !== 'string' || mod.param.length === 0) throw new Error(`dynamics-persona：lambdaModulators[${String(i)}]（${mod.axis}）缺 \`param\``);
      const kappa = mod.kappaLambda;
      if (kappa === undefined || kappa === null || typeof kappa !== 'object') throw new Error(`dynamics-persona：lambdaModulators[${String(i)}]（${mod.axis}）缺 \`kappaLambda\``);
      for (const [dim, k] of Object.entries(kappa)) {
        if (!dims.has(dim)) throw new Error(`dynamics-persona：lambdaModulators[${String(i)}]（${mod.axis}）出现未登记情绪维「${dim}」（合法：${EMOTION10_PERSISTENT.join('/')}）`);
        if (!finite(k)) throw new Error(`dynamics-persona：lambdaModulators[${String(i)}]（${mod.axis}）的 κ_λ[${dim}] 非有限数：${String(k)}`);
      }
    }
  }
  cached = { file, spec };
  return spec;
}

/** 参数区间（归一化用；`parameters.json` 读一次）。 */
let rangeCache: Readonly<Record<string, readonly [number, number]>> | null = null;
function paramRangeOf(param: string): readonly [number, number] | undefined {
  if (rangeCache === null) {
    const raw = JSON.parse(readFileSync('app/data/parameters.json', 'utf8')) as {
      readonly parameters: readonly { readonly id: string; readonly range: readonly [number, number] }[];
    };
    rangeCache = Object.fromEntries(raw.parameters.map((row) => [row.id, row.range]));
  }
  return rangeCache[param];
}

const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** 轴位 t：`axes[轴]` 优先；否则由 `persona[参数]` 按区间归一；都给不出 ⇒ `undetermined`。 */
function axisPositionOf(input: DynamicsParamsInput, driver: DynamicsPersonaSpec['driver']): { t: number } | { why: string } {
  const direct = input.axes?.[driver.axis];
  if (direct !== undefined) {
    if (!finite(direct)) return { why: `轴位 ${driver.axis} 不是有限数` };
    if (direct < 0 || direct > 1) throw new Error(`dynamics-persona：轴位 ${driver.axis}=${String(direct)} 越出 [0,1]（不 clamp 掩盖）`);
    return { t: direct };
  }
  const value = input.persona?.[driver.param];
  if (value === undefined) {
    return { why: `驱动轴 ${driver.axis}（${driver.param}）无值：deps.dynamicsParams.persona／axes 都没给这一项` };
  }
  if (!finite(value)) return { why: `性格参数 ${driver.param} 不是有限数` };
  const range = paramRangeOf(driver.param);
  if (range === undefined) return { why: `parameters.json 未登记 ${driver.param}（无区间，无法归一）` };
  const [lo, hi] = range;
  if (!(hi > lo)) return { why: `parameters.json 的 ${driver.param} 区间非法 [${String(lo)}, ${String(hi)}]` };
  const t = (value - lo) / (hi - lo);
  if (t < 0 || t > 1) throw new Error(`dynamics-persona：${driver.param}=${String(value)} 越出区间 [${String(lo)}, ${String(hi)}]（不 clamp 掩盖）`);
  return { t };
}

/**
 * 读「该角色」的 β／λ。
 * @param input 性格参数现值或轴位（见 `DynamicsParamsInput`）
 * @param spec 数据件（缺省读 `app/data/dynamics-persona.json`）
 */
export function resolveEmotionDynamics(
  input: DynamicsParamsInput,
  spec: DynamicsPersonaSpec = loadDynamicsPersona(),
): DynamicsResolution {
  const pos = axisPositionOf(input, spec.driver);
  if ('why' in pos) return { status: 'undetermined', reason: pos.why };
  // 〔H259〕λ 走自己的驱动轴（缺省＝与 β 同轴，读数与改前逐字相同）。
  const lambdaDriver = spec.lambdaDriver ?? spec.driver;
  const lambdaPos = lambdaDriver === spec.driver ? pos : axisPositionOf(input, lambdaDriver);
  if ('why' in lambdaPos) return { status: 'undetermined', reason: `λ 驱动轴：${lambdaPos.why}` };
  const signed = 2 * pos.t - 1;
  const lambdaSigned = 2 * lambdaPos.t - 1;
  const beta = spec.betaBase * (1 + spec.kappaBeta * signed);
  if (!finite(beta) || beta <= 0) throw new Error(`dynamics-persona：算出的 β=${String(beta)} 不是正有限数（t=${String(pos.t)}）`);
  const lambda: Record<string, number> = {};
  const kappaLambda: Record<string, number> = {};
  for (const dim of EMOTION10_PERSISTENT) {
    const base = spec.lambdaBase[dim];
    if (!finite(base) || base <= 0) throw new Error(`dynamics-persona：${dim} 的 λ_base 缺失或非正（${JSON.stringify(base) ?? 'undefined'}）`);
    // 〔H256〕**逐维 κ_λ 优先**：`kappaLambda` 可以按维名直接给（数据件现行口径，十维各不相同）；
    // 仍兼容 H237 的「分组键」写法（`kappaLambda[分组名]`）作后备 —— 两者同时存在时以维名为准，不混用。
    const direct = spec.kappaLambda[dim];
    const group = Object.keys(spec.lambdaGroups ?? {}).find((id) => spec.lambdaGroups[id]?.includes(dim));
    const kappa = finite(direct) ? direct : group === undefined ? undefined : spec.kappaLambda[group];
    if (!finite(kappa)) {
      throw new Error(`dynamics-persona：${dim} 的 κ_λ 缺失或非有限数（既没有按维名给的 kappaLambda[${dim}]，也没有它所属分组${group === undefined ? '（且该维不在任何 lambdaGroups 分组里）' : ` ${group}`} 的 κ_λ）`);
    }
    const value = base * (1 + kappa * lambdaSigned);
    if (!finite(value) || value <= 0) throw new Error(`dynamics-persona：${dim} 算出的 λ=${String(value)} 不是正有限数（t_λ=${String(lambdaPos.t)}）`);
    lambda[dim] = value;
    kappaLambda[dim] = kappa;
  }
  // 〔H238·单 P7〕λ 调制器（可选；缺省＝无，λ 逐位不变）：逐条按自己的轴位缩放，**相乘**合成。
  // 轴值缺 ⇒ 跳过并登记（不按 0.5 顶）；越出区间 ⇒ 抛错点名（与驱动轴同口径，不 clamp）。
  const appliedModulators: {
    readonly axis: string; readonly param: string; readonly t: number; readonly kappaLambda: Readonly<Record<string, number>>;
  }[] = [];
  const skippedModulators: { readonly axis: string; readonly param: string; readonly why: string }[] = [];
  for (const mod of spec.lambdaModulators ?? []) {
    const modPos = axisPositionOf(input, { axis: mod.axis, param: mod.param });
    if ('why' in modPos) { skippedModulators.push({ axis: mod.axis, param: mod.param, why: modPos.why }); continue; }
    const modSigned = 2 * modPos.t - 1;
    for (const [dim, kappa] of Object.entries(mod.kappaLambda)) {
      const before = lambda[dim];
      if (!finite(before)) throw new Error(`dynamics-persona：调制器 ${mod.axis} 要调 ${dim}，但该维没有 λ（数据件口径坏了）`);
      const after = (before as number) * (1 + kappa * modSigned);
      if (!finite(after) || after <= 0) {
        throw new Error(`dynamics-persona：调制器 ${mod.axis} 下 ${dim} 的 λ=${String(after)} 不是正有限数（t_mod=${String(modPos.t)}，κ=${String(kappa)}）`);
      }
      lambda[dim] = after;
    }
    appliedModulators.push({ axis: mod.axis, param: mod.param, t: modPos.t, kappaLambda: Object.freeze({ ...mod.kappaLambda }) });
  }
  return {
    status: 'resolved',
    value: Object.freeze({
      beta, lambda: Object.freeze(lambda), t: pos.t,
      axis: spec.driver.axis, param: spec.driver.param, kappaBeta: spec.kappaBeta,
      lambdaT: lambdaPos.t, lambdaAxis: lambdaDriver.axis, lambdaParam: lambdaDriver.param,
      kappaLambda: Object.freeze(kappaLambda),
      lambdaModulators: Object.freeze(appliedModulators),
      skippedModulators: Object.freeze(skippedModulators),
    }),
  };
}

/** 位移所需的静息水平缺哪些维（推动维里缺静息的）；空数组＝齐。 */
export function missingRestingOf(delta: Emotion10Delta, resting: Readonly<Record<string, number>>): readonly string[] {
  const missing: string[] = [];
  for (const [key, dim] of PULL_PAIRS) {
    const d = delta[key];
    if (d === undefined && key === RELIEF_KEY) continue; // 未判：该维本来就不推进
    if (!finite(resting[dim])) missing.push(dim);
  }
  return missing;
}

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

/* ═══════════════ 〔H260〕绝对时间回落：半衰期数据件 ＋ P2 乘数 ＋ 先降后推 ═══════════════ */

const DEFAULT_HALF_LIFE = 'app/data/emotion-half-life.json';

/** 数据件里的一维（`app/data/emotion-half-life.json:dims[维]`）。 */
export interface HalfLifeDimension {
  readonly tauMinutes: number;
  readonly halfLifeMinutes?: number;
  readonly lambdaPerRound?: number;
  /** **来源必须写清**（由哪条已批每轮速率换算、或为什么没有已批值）。 */
  readonly basis: string;
  readonly source?: string;
}

export interface EmotionHalfLifeSpec {
  readonly version: string;
  readonly _formula: string;
  readonly dims: Readonly<Record<string, HalfLifeDimension>>;
  /** 标称 1 轮＝多少秒（Δt 三路来源都缺时用它，并在读数里点名）。 */
  readonly nominalSecondsPerRound: number;
  readonly recoveryAxis: {
    readonly axis: string;
    readonly param: string;
    /** 轴位**慢端**（t=1）的乘数：`m > 1` ⇒ τ 变长、回落更慢。 */
    readonly slowEnd: number;
    /** 轴位**快端**（t=0）的乘数：`0 < m < 1` ⇒ τ 变短、回落更快。 */
    readonly fastEnd: number;
  };
}

let halfLifeCache: { readonly file: string; readonly spec: EmotionHalfLifeSpec } | null = null;

/** 读半衰期数据件（按路径缓存一次；坏件／缺维／缺 `basis` ⇒ **装载即抛**，不补默认）。 */
export function loadEmotionHalfLife(file: string = DEFAULT_HALF_LIFE): EmotionHalfLifeSpec {
  if (halfLifeCache !== null && halfLifeCache.file === file) return halfLifeCache.spec;
  const spec = JSON.parse(readFileSync(file, 'utf8')) as EmotionHalfLifeSpec;
  for (const key of ['dims', 'recoveryAxis', 'nominalSecondsPerRound'] as const) {
    if (spec[key] === undefined || spec[key] === null) throw new Error(`emotion-half-life：数据件缺「${key}」（${file}）`);
  }
  if (!finite(spec.nominalSecondsPerRound) || spec.nominalSecondsPerRound <= 0) {
    throw new Error(`emotion-half-life：\`nominalSecondsPerRound\` 不是正有限数：${JSON.stringify(spec.nominalSecondsPerRound)}（${file}）`);
  }
  // 九个**持续维**逐维都要有 τ（瞬时维 `emo_surprise` 不进回落：给了也只作文档）
  for (const dim of EMOTION10_PERSISTENT) {
    const row = spec.dims[dim];
    if (row === undefined || row === null) throw new Error(`emotion-half-life：缺维度「${dim}」的 τ（合法持续维：${EMOTION10_PERSISTENT.join('/')}；${file}）`);
    if (!finite(row.tauMinutes) || row.tauMinutes <= 0) throw new Error(`emotion-half-life：${dim} 的 \`tauMinutes\` 不是正有限数：${JSON.stringify(row.tauMinutes)}（${file}）`);
    if (typeof row.basis !== 'string' || row.basis.length === 0) throw new Error(`emotion-half-life：${dim} 缺 \`basis\`（来源必须写清，不许留空；${file}）`);
  }
  const axis = spec.recoveryAxis;
  for (const key of ['axis', 'param'] as const) {
    if (typeof axis[key] !== 'string' || axis[key].length === 0) throw new Error(`emotion-half-life：\`recoveryAxis\` 缺 \`${key}\`（${file}）`);
  }
  for (const key of ['slowEnd', 'fastEnd'] as const) {
    if (!finite(axis[key]) || axis[key] <= 0) throw new Error(`emotion-half-life：\`recoveryAxis.${key}\` 不是正有限数：${JSON.stringify(axis[key])}（${file}）`);
  }
  // 〔H261〕方向自检：快端（t=0）必须 m<1、慢端（t=1）必须 m>1。端值表写反 ⇒ **装载即抛**，
  // 不靠「乘数跑起来看着不对」事后发现（H260 的 60／(1/3) 就是端值表接到反方向上的形状）。
  if (!(axis.fastEnd < 1 && axis.slowEnd > 1)) {
    throw new Error(`emotion-half-life：\`recoveryAxis\` 方向写反或量级错：要求 fastEnd(t=0) < 1 < slowEnd(t=1)，实际 fastEnd=${JSON.stringify(axis.fastEnd)}、slowEnd=${JSON.stringify(axis.slowEnd)}（${file}）`);
  }
  halfLifeCache = { file, spec };
  return spec;
}

/**
 * **P2 轴位 ⇒ 乘数 m(t)**（**分段几何插值**，每半段在 `ln m` 上对 t 线性）：
 * `t ≤ 0.5 ⇒ m = exp((1−2t)·ln fastEnd)`、`t > 0.5 ⇒ m = exp((2t−1)·ln slowEnd)`。
 * 锚点：`m(0) = fastEnd`、`m(1) = slowEnd`；**t = 0.5 ⇒ 指数精确为 0 ⇒ `Math.exp(0) === 1`**
 * （不变量：中点与「不传 P2」逐字节同读数）。
 *
 * 为什么不是一根式 `exp(ln fastEnd + t·(ln slowEnd − ln fastEnd))`：那样 t=0.5 得 `√(fastEnd·slowEnd)`，
 * 例如 1/3 与 6 之间得 √2 ≈ 1.4142 ≠ 1，**中点不变量与两端锚点不能同时成立**。分成两半各自等比插值后，
 * 三点全中，且两端在 ln m 上对 t 对称。
 *
 * 方向（〔H261〕裁定）：t=0 ⇒ 一会儿就缓 ⇒ m 最小；t=1 ⇒ 好几天缓不过来 ⇒ m 最大。
 * 越出 [0,1] ⇒ 抛（不 clamp 掩盖）。
 */
export function recoveryMultiplierOf(t: number, spec: EmotionHalfLifeSpec = loadEmotionHalfLife()): number {
  if (!finite(t) || t < 0 || t > 1) throw new Error(`emotion-half-life：P2 轴位 t=${JSON.stringify(t)} 不是 [0,1] 内的有限数（不 clamp 掩盖）`);
  const { slowEnd, fastEnd } = spec.recoveryAxis;
  const m = t <= 0.5
    ? Math.exp((1 - 2 * t) * Math.log(fastEnd))
    : Math.exp((2 * t - 1) * Math.log(slowEnd));
  if (!finite(m) || m <= 0) throw new Error(`emotion-half-life：P2 轴位 t=${String(t)} 算出的乘数 m=${String(m)} 不是正有限数`);
  return m;
}

/** 该角色的半衰期读数（十维 τ_base ＋ 乘数 m ＋ P2 来路）。 */
export interface EmotionHalfLife {
  readonly specVersion: string;
  /** τ_base（分钟，十维；运行时只用九个持续维）。 */
  readonly tauMinutes: Readonly<Record<string, number>>;
  /** P2 乘数 m(t)：`tau_eff = tau_base · multiplier`。 */
  readonly multiplier: number;
  /** P2 轴位来路：`given` 才有 t；缺 ⇒ **m 取精确 1.0 并点名**（不静默、也不擅自按 0.5 顶）。 */
  readonly recovery: { readonly status: 'given'; readonly t: number } | { readonly status: 'missing'; readonly why: string };
  readonly nominalSecondsPerRound: number;
}

/**
 * 解析该角色的半衰期（τ_base 原样取数据件，**不因 P2 改变**；P2 只进乘数）。
 *
 * 为什么这里**不**返回 `undetermined`：P2 缺项时有一个唯一且可证的不变量——乘数＝精确 1.0
 * （＝「不传 P2」那条路），所以缺项不是「算不出」，而是「按中性算并点名」。与 `resolveEmotionDynamics`
 * 的「λ 缺项 ⇒ undetermined」分工不同：λ 缺项会让整条动力学退回去，这里不会。
 */
export function resolveEmotionHalfLife(
  input: DynamicsParamsInput = {},
  spec: EmotionHalfLifeSpec = loadEmotionHalfLife(),
): EmotionHalfLife {
  const tauMinutes: Record<string, number> = {};
  for (const dim of EMOTION10_PERSISTENT) tauMinutes[dim] = spec.dims[dim]!.tauMinutes;
  const pos = axisPositionOf(input, { axis: spec.recoveryAxis.axis, param: spec.recoveryAxis.param });
  if ('why' in pos) {
    return Object.freeze({
      specVersion: spec.version, tauMinutes: Object.freeze(tauMinutes), multiplier: 1,
      recovery: Object.freeze({ status: 'missing' as const, why: `P2（${spec.recoveryAxis.param}）无值：${pos.why} ⇒ 乘数取精确 1.0（＝不传 P2）` }),
      nominalSecondsPerRound: spec.nominalSecondsPerRound,
    });
  }
  return Object.freeze({
    specVersion: spec.version, tauMinutes: Object.freeze(tauMinutes),
    multiplier: recoveryMultiplierOf(pos.t, spec),
    recovery: Object.freeze({ status: 'given' as const, t: pos.t }),
    nominalSecondsPerRound: spec.nominalSecondsPerRound,
  });
}

/** **Δt 的三路来源读数**（`deps` → `snapshot-previous` → 标称 1 轮；缺项一律点名）。 */
export interface DecayDeltaReading {
  readonly deltaSeconds: number;
  readonly source: 'deps' | 'snapshot-previous' | 'nominal-1-round';
  readonly why?: string;
}

/**
 * 取本轮 Δt（秒）。三路按优先级：
 * ① `explicitSeconds`（调用方给的 `deps.decayDeltaSeconds`）→ ② 上一轮时刻与本轮时刻之差（快照里现成的
 * `percept.previousAtEpochSeconds`）→ ③ 标称 1 轮（数据件 `nominalSecondsPerRound`）。
 * 给了但坏（负数／非有限／时刻倒流）⇒ **抛**；完全没给 ⇒ 用标称并点名（不静默）。
 */
export function resolveDecayDelta(input: {
  readonly explicitSeconds?: number | null;
  readonly previousAtEpochSeconds?: number | null;
  readonly atEpochSeconds?: number | null;
  readonly nominalSecondsPerRound: number;
}): DecayDeltaReading {
  const nominal = input.nominalSecondsPerRound;
  if (!finite(nominal) || nominal <= 0) throw new Error(`Δt 标称值不是正有限数：${JSON.stringify(nominal)}（数据件 nominalSecondsPerRound）`);
  if (input.explicitSeconds !== undefined && input.explicitSeconds !== null) {
    const value = input.explicitSeconds;
    if (!finite(value) || value < 0) throw new Error(`deps.decayDeltaSeconds=${JSON.stringify(value)} 必须是非负有限秒（时间不倒退、不按 0 顶）`);
    return Object.freeze({ deltaSeconds: value, source: 'deps' as const });
  }
  const prev = input.previousAtEpochSeconds;
  const at = input.atEpochSeconds;
  if (finite(prev) && finite(at)) {
    const gap = at - prev;
    if (gap < 0) throw new Error(`本轮时刻 ${String(at)} 早于上一轮时刻 ${String(prev)}（Δt=${String(gap)} 秒）：时间单调前进，不按 0 顶`);
    return Object.freeze({ deltaSeconds: gap, source: 'snapshot-previous' as const });
  }
  const missing: string[] = [];
  if (!finite(prev)) missing.push('snapshot.percept.previousAtEpochSeconds（上一轮时刻）');
  if (!finite(at)) missing.push('本轮时刻（deps.clock.now().epochSeconds）');
  return Object.freeze({
    deltaSeconds: nominal,
    source: 'nominal-1-round' as const,
    why: `Δt 来源缺：deps.decayDeltaSeconds 未给、${missing.join(' 与 ')} 都没有 ⇒ 按标称 1 轮 = ${String(nominal)} 秒回落（点名，不静默）`,
  });
}

/** 一维的回落因子 `exp(−Δt/τ)`（τ 以**分钟**给；τ 秒＝60·τ_min）。Δt=0 ⇒ 1（零回落）；Δt→∞ ⇒ 0（回到静息）。 */
export function decayFactorOf(tauMinutes: number, elapsedSeconds: number): number {
  if (!finite(tauMinutes) || tauMinutes <= 0) throw new Error(`回落时间常数 τ 不是正有限分钟数：${JSON.stringify(tauMinutes)}`);
  if (!finite(elapsedSeconds) || elapsedSeconds < 0) throw new Error(`Δt 必须是非负有限秒：${JSON.stringify(elapsedSeconds)}（不按 0 顶）`);
  return Math.exp(-elapsedSeconds / (60 * tauMinutes));
}

/** 一步的**回落读数**（写进 s6 的 `dynamics` 一格，便于逐轮复核「这一轮到底落了多少」）。 */
export interface EmotionDecayReading extends DecayDeltaReading {
  readonly multiplier: number;
  readonly recovery: EmotionHalfLife['recovery'];
  /** τ_eff = τ_base · m（分钟；九个持续维）。 */
  readonly tauMinutes: Readonly<Record<string, number>>;
  /** 逐维回落因子 `exp(−Δt/(60·τ_eff))`。 */
  readonly factor: Readonly<Record<string, number>>;
  /** 缺静息而**没回落**的维（点名；不按 0 顶）。 */
  readonly skippedDims: readonly { readonly dim: string; readonly why: string }[];
}

/**
 * **一步（按绝对时间回落，H260）**：① 逐维按 Δt 回落（**不管本轮有没有推动**）② 再加本轮推动 ③ 夹值域。
 *
 * - ① `位移 ← 位移·exp(−Δt/τ_eff)`；只作用于「偏离静息」的部分，静息本身不动；
 * - ② 推动量仍是 `s·k·g(位移)`：`g` 的唯一份在 `inertia-layer.ts`，这里传 `rate:0` **只为拿同一份 `g(d)`**
 *   （`d·r` 那项已由第 ① 步的指数回落取代，不再两级相乘）；`g` 吃的是**回落之后**的位移（先降后推）；
 * - ③ `clamp(0,1)`；瞬时惊讶同 `applyDelta`（只写当轮，不参与回落——它是瞬时维）。
 * - 静息缺的维：**该维不回落并点名**（`skippedDims`），其余维照落；若该维本轮**还有推动** ⇒ 抛（位移算不出）。
 * - 当前值缺的维：**没推动** ⇒ 无可回落，点名跳过（不按 0 顶、不把整轮打断）；**有推动** ⇒ 抛（要推进就得先有原值）。
 */
export function stepEmotionByAbsoluteTime(input: {
  readonly state: Emotion10State;
  readonly delta: Emotion10Delta;
  readonly coeffs: Emotion10Coeffs;
  readonly resting: Readonly<Record<string, number>>;
  readonly dynamics: EmotionDynamics;
  readonly halfLife: EmotionHalfLife;
  readonly decayDelta: DecayDeltaReading;
}): { readonly state: Emotion10State; readonly reading: EmotionDecayReading } {
  const elapsed = input.decayDelta.deltaSeconds;
  const next: Record<string, number> = { ...input.state.levels };
  const tauEff: Record<string, number> = {};
  const factor: Record<string, number> = {};
  const skippedDims: { dim: string; why: string }[] = [];
  // 本轮推动量（只有六个拉动维；`d_relief` 缺省＝未判，与 applyDelta 同语义）
  const pushed = new Map<string, number>();
  for (const [key, dim] of PULL_PAIRS) {
    const d = input.delta[key];
    if (d === undefined && key === RELIEF_KEY) continue;
    if (!finite(d)) throw new Error(`推动量「${key}」不是有限数：${JSON.stringify(d) ?? 'undefined'}（只有 ${RELIEF_KEY} 允许缺省＝未判）`);
    pushed.set(dim, d);
  }
  for (const dim of EMOTION10_PERSISTENT) {
    const current = next[dim];
    const d = pushed.get(dim);
    const hasPush = d !== undefined && d !== 0;
    // 当前值缺：**有推动**⇒ 抛（要推进就得先有原值）；**没推动** ⇒ 无可回落，点名跳过（不按 0 顶、不把整轮打断）。
    if (!finite(current)) {
      if (hasPush) throw new Error(`情绪维「${dim}」的当前值不是有限数：${JSON.stringify(current) ?? 'undefined'}（本轮有推动，要推进就得先有原值；不按 0 顶）`);
      skippedDims.push({ dim, why: '该维当前值缺（不是有限数）⇒ 无可回落，原样不动；其余维照落' });
      continue;
    }
    const tauBase = input.halfLife.tauMinutes[dim];
    if (!finite(tauBase) || tauBase <= 0) throw new Error(`情绪维「${dim}」缺 τ_base（halfLife.tauMinutes；本件不自定）`);
    const tau = tauBase * input.halfLife.multiplier;
    tauEff[dim] = tau;
    const f = decayFactorOf(tau, elapsed);
    factor[dim] = f;
    const resting = input.resting[dim];
    let value = current;
    if (finite(resting)) {
      value = resting + (current - resting) * f; // ① 先降（对每一维都做，不管本轮有没有推动）
    } else if (hasPush) {
      throw new Error(`情绪维「${dim}」缺静息水平：要算位移 d=current−resting（不按 0 顶）`);
    } else {
      skippedDims.push({ dim, why: '缺静息水平（current−resting 算不出）⇒ 该维本单不回落，其余维照落' });
    }
    if (hasPush) { // ② 后推
      const coeff = input.coeffs[dim as keyof Emotion10Coeffs];
      if (!finite(coeff)) throw new Error(`拉动系数「${dim}」不是有限数：${JSON.stringify(coeff) ?? 'undefined'}（本件不自定系数）`);
      const detail = layerContinuousStepDetail('emotion', {
        s: d as number, d: value - (resting as number), beta: input.dynamics.beta, gain: coeff, rate: 0,
      });
      if (detail.status !== 'resolved') throw new Error(`情绪维「${dim}」一步未定（动力学）：${detail.reason}`);
      value += detail.value.delta;
    }
    next[dim] = clamp(value, LEVEL_RANGE[0], LEVEL_RANGE[1]); // ③ 夹值域
  }
  const surprise = input.delta.surprise === null ? null : clamp(input.delta.surprise as number, 0, 1);
  const reading: EmotionDecayReading = {
    ...input.decayDelta,
    multiplier: input.halfLife.multiplier,
    recovery: input.halfLife.recovery,
    tauMinutes: Object.freeze(tauEff),
    factor: Object.freeze(factor),
    skippedDims: Object.freeze(skippedDims),
  };
  return { state: Object.freeze({ levels: Object.freeze(next) as Emotion10Levels, instantSurprise: surprise }), reading };
}

/**
 * **H237 旧入口（保留形状，内部改走本单一式）**：不传 `halfLife` ⇒ 用数据件的 τ ＋ **乘数 1.0**
 * （＝不传 P2）；不传 `elapsedSeconds` ⇒ 用标称 1 轮（`nominalSecondsPerRound`）。只回 `state`，
 * 要读数（Δt 来源／乘数／逐维因子）请用 `stepEmotionByAbsoluteTime`。
 */
export function stepEmotionWithDynamics(input: {
  readonly state: Emotion10State;
  readonly delta: Emotion10Delta;
  readonly coeffs: Emotion10Coeffs;
  readonly resting: Readonly<Record<string, number>>;
  readonly dynamics: EmotionDynamics;
  readonly halfLife?: EmotionHalfLife;
  readonly elapsedSeconds?: number;
}): Emotion10State {
  const spec = loadEmotionHalfLife();
  const halfLife = input.halfLife ?? resolveEmotionHalfLife({}, spec);
  const decayDelta = resolveDecayDelta({
    explicitSeconds: input.elapsedSeconds,
    nominalSecondsPerRound: spec.nominalSecondsPerRound,
  });
  return stepEmotionByAbsoluteTime({
    state: input.state, delta: input.delta, coeffs: input.coeffs, resting: input.resting,
    dynamics: input.dynamics, halfLife, decayDelta,
  }).state;
}

/** 十个维度的 β／λ 读数（写进 s6 段，便于逐轮复核；未分组的维不会出现）。
 *  〔H238·单 P7〕另带 `lambdaModulators`（生效的 λ 调制器及其轴位）与 `skippedModulators`（缺值被跳过的，附原因）。
 *  〔H260〕再带 `decay` 一格（Δt 及其来源／P2 乘数／逐维 τ_eff 与回落因子）——只在走绝对时间回落时出现。 */
export function dynamicsReadingOf(dynamics: EmotionDynamics, decay?: EmotionDecayReading): {
  readonly status: 'applied'; readonly t: number; readonly axis: string; readonly param: string;
  readonly lambdaT: number; readonly lambdaAxis: string; readonly lambdaParam: string;
  readonly beta: number; readonly kappaBeta: number;
  readonly lambda: Readonly<Record<string, number>>; readonly kappaLambda: Readonly<Record<string, number>>;
  readonly lambdaModulators: EmotionDynamics['lambdaModulators'];
  readonly skippedModulators: EmotionDynamics['skippedModulators'];
  readonly decay?: EmotionDecayReading;
} {
  return {
    status: 'applied', t: dynamics.t, axis: dynamics.axis, param: dynamics.param,
    lambdaT: dynamics.lambdaT, lambdaAxis: dynamics.lambdaAxis, lambdaParam: dynamics.lambdaParam,
    beta: dynamics.beta, kappaBeta: dynamics.kappaBeta,
    lambda: dynamics.lambda, kappaLambda: dynamics.kappaLambda,
    lambdaModulators: dynamics.lambdaModulators, skippedModulators: dynamics.skippedModulators,
    ...(decay === undefined ? {} : { decay }),
  };
}

export type { Emotion10Persistent };

/** 十维列表原样转发（探针／核验口用；不新增定义）。 */
export { EMOTION10_PERSISTENT, LEVEL_RANGE };
