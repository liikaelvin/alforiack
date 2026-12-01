/**
 * core/proactive-rate.ts —— **主动表达率**（纯函数 · 两腿 max）＋〔B-39〕**五个数全部由人格／记忆现算**
 *
 * 口径：所有者 2026-10-16「虽然几条腿走路，但是定义到同一个值：主动表达率。能被时间给激发，也能被高情绪给激发。」
 * → 选定 **甲：`主动表达率 = max(时间腿, 情绪腿)`**（两腿并列见 `team/spec-proactive.md` §1）；
 * 纯函数／时钟注入见同件 §7（`now` 传入，**不读系统时间**）；何时算（打开软件／发言前／重新聚焦）由调用方定，不在本件。
 *
 * 两腿：时间腿 `timeLeg=clamp01(max_i(τ−A_i)/span)`（越淡越高）；
 * 情绪腿＝**偏离静息**（`g3` 口径）：逐维 `|当前值 − 静息值| / D(v)`，取最大 ⇒ **静息时恒 0**（天生开朗也不话痨）。
 *   静息值＝断面 `character.emotionResting`（**人格参数，由轴给、不变**，名字以 `core/init/snapshot-emotion.ts` 的
 *   `EMOTION_RESTING_FIELD` 为唯一事实源）；当前值＝断面 `character.emotion`（**状态**）。
 *   **读不到静息值／某维缺一份／非有限数 ⇒ 抛错**（不默认、不以 0 顶、不用当前值顶静息值）。
 *   **维清单以 `core/emotion10.ts:EMOTION10` 为准**（〔H320〕）：`character.emotion` 里可能留着**已摘除的旧维**
 *   （如 v4 摘掉的「期待」旧维：盘上状态抄自旧断面，无人清）——它已不是维，不参与比较、也不顶值；
 *   在册维缺静息值仍抛错（真·缺格）。
 *   分母〔B-39〕起＝`D(v) = (high − low) · (1.25 − 0.5·per_volatility)`（方案 §3；`v=0.5` 时恰为 `high − low`，中位人不动）。
 *   旧口径「`full − resting`」早就废了（静息值可落在端点，那样分母为 0）；`emoLeg.full` 是**死键**（`proactive-rate.ts:31`
 *   旧注释自认「本件不读」），〔B-39〕按方案 §3「清账」处置：标 `superseded`，不是函数化，也不进任何算式。
 * ⚠️ **`emoLeg.derived` 本件不再读**：那条旧口径取的是派生量 `arousal`／`ambivalence` 的**电平**而非偏离，
 * 静息唤醒（`app/data/vad-loads.json` 的 `arousal_resting`）非 0 ⇒ 静息时不为 0，与「静息恒 0」直接冲突。
 *
 * ## 〔B-39〕这五个数为什么是函数（方案 `docs/proposal/proactive.md` ＋ `DECISIONS #72`／`#73`）
 *
 * | 数 | 今天 | 〔B-39〕起 | 谁拉 |
 * |---|---|---|---|
 * | `recallThreshold` τ | 2 | `τ = clamp(1 + 2·(0.6·anx + 0.4·(1−avo)), 1, 3)` | 依恋焦虑↑抬、回避↑压（#72①） |
 * | 时间腿 `span` | （τ−0=2） | **固定常数 2**（`timeLeg.span`），**不跟 τ 走** | 无人（#72②） |
 * | `decay.halfLifeHours` | 24 | `T½_i = 24 · (100/cap_i%) · (1 + 0.5·s_i)` | **这条记忆自己**（等级＋情感强度），不是人格 |
 * | `emoLeg` 分母 | `high−low` | `· (1.25 − 0.5·v)` | 易感度 `per_volatility`（P1） |
 * | `batch.maxCandidates` | 4 | `N = clamp(round(1 + 5·emoLeg·(0.4+0.6ex)·(0.7+0.6anx)), 1, 6)` | 表达性 `ex` ＋ 焦虑 |
 * | `batch.gapSeconds` | 3 | `g = clamp(5 − 4·(0.75·anx + 0.25·ex), 1, 5)` | 焦虑为主、表达性为辅 |
 *
 * **中位人（anx=avo=v=ex=0.5）⇒ 逐位等于今天的值**（`_tmp/b39/mid.md`）：τ=2、span=2、T½=24（普通、s=0）、
 * 分母＝`high−low`、`g=3`、`N=4`（仅当 `emoLeg=0.8`；平静 `emoLeg=0` ⇒ N=1 是方案 §0.2 明写的**方向性改动**）。
 *
 * 数值纪律（R9）：阈值／界／锚**全取 `app/data/proactive-config.json`**（`{base|nMin/nMax, shape, bounds}` 段），
 * 本文件**无默认数值**：缺段／缺键／缺轴一律**抛并点名**，不按 0.5 顶、不拿现值顶。
 * 唯一在代码里的常数是**库内已载的点值** `mem.cap.monotonicity`（`core/numeric/consolidation-curve.ts:CAP_BY_LEVEL`），
 * 那里是它的单一事实源，本件不复制一份。
 */
import type { Snapshot } from './snapshot.js';
import { EMOTION_RESTING_FIELD } from './init/snapshot-emotion.js';
import { EMOTION10 } from './emotion10.js';
import { CAP_BY_LEVEL, type ConsolidationLevel } from './numeric/consolidation-curve.js';

/* ═════════════════ 〔B-39〕人格轴（四根；缺一根即抛，不按 0.5 顶） ═════════════════ */

/**
 * 〔B-39〕主动行动的**四根人格轴**（全部来自既有人格参数，本件不发明轴）。
 *
 * | 字段 | 数据件 id | 量程 | 从哪儿读 |
 * |---|---|---|---|
 * | `attachmentAnxiety`(`anx`) | `aff_attach_anx` | [0,1] | 断面 `character.affection` |
 * | `attachmentAvoidance`(`avo`) | `aff_attach_avo` | [0,1] | 断面 `character.affection` |
 * | `volatility`(`v`) | `per_volatility`（P1） | [0,1] | 断面 `initParams.personaAxes.P1` |
 * | `expressivity`(`ex`) | `exp_expressivity`（E1） | [0,1] | 断面 `initParams.expressionAxes.E1` |
 *
 * **缺一项 ⇒ 抛并点名**（`requireProactiveAxes`）：不按 0.5 顶、不退回池化的「中位人」。
 * ⚠️ `ex` 的落盘宿主**本仓尚未有**（见 `app/data/proactive-config.json` 的 `_meta.gaps`）：这一格本单**只登记、不代建写盘**。
 */
export interface ProactiveAxes {
  readonly attachmentAnxiety: number;
  readonly attachmentAvoidance: number;
  readonly volatility: number;
  readonly expressivity: number;
}

/** 〔B-39〕四根轴的规范名＋量程＋宿主（校验与报错共用一份）。 */
export const PROACTIVE_AXIS_SPECS = Object.freeze([
  { key: 'attachmentAnxiety', source: 'aff_attach_anx', where: '断面 character.affection', low: 0, high: 1 },
  { key: 'attachmentAvoidance', source: 'aff_attach_avo', where: '断面 character.affection', low: 0, high: 1 },
  { key: 'volatility', source: 'per_volatility', where: '断面 initParams.personaAxes.P1', low: 0, high: 1 },
  { key: 'expressivity', source: 'exp_expressivity', where: '断面 initParams.expressionAxes.E1', low: 0, high: 1 },
] as const);

const isFiniteNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);

/**
 * **校验四根人格轴**：缺一项／非数／越界 ⇒ 抛并点名（哪一根轴、对应哪个人格参数 id）。
 * @throws 任何一项不合格 —— 主动行动的五个派生量一个也算不出来。
 */
export function requireProactiveAxes(raw: ProactiveAxes): ProactiveAxes {
  if (typeof raw !== 'object' || raw === null) {
    throw new Error(`主动行动的人格轴缺或非对象（〔B-39〕五个数由轴派生，缺轴不许按 0.5 顶）：${JSON.stringify(raw)}`);
  }
  const problems: string[] = [];
  const out: Record<string, number> = {};
  for (const spec of PROACTIVE_AXIS_SPECS) {
    const value = raw[spec.key as keyof ProactiveAxes];
    if (!isFiniteNumber(value)) {
      problems.push(`${spec.key}（${spec.source}，${spec.where}）缺或非有限数：${JSON.stringify(value)}`);
      continue;
    }
    if (value < spec.low || value > spec.high) {
      problems.push(`${spec.key}（${spec.source}）须在 [${String(spec.low)}, ${String(spec.high)}]：${JSON.stringify(value)}`);
      continue;
    }
    out[spec.key] = value;
  }
  if (problems.length > 0) {
    throw new Error(`主动行动的人格轴缺 ${String(problems.length)} 项 ⇒ 五个派生量算不出来（缺轴抛、不按 0.5 顶）：${problems.join('；')}`);
  }
  return Object.freeze(out as unknown as ProactiveAxes);
}

/* ═════════════════ 形状段（数据件里的 `{base|nMin/nMax, shape, bounds}`） ═════════════════ */

/** 〔B-39〕一格派生量的形状说明书（锚／界／人读式子／由谁派生／来路／中点值）。 */
export interface ShapeSpec {
  /** 键名（点号路径；报错与读数都用它点名）。 */
  readonly key: string;
  /** 锚＝中点值（＝改前数据件里的那个数）。 */
  readonly base: number;
  /** 界（两端极值）。 */
  readonly bounds: readonly [number, number];
  /** 人读式子（与代码同形）。 */
  readonly formula: string;
  /** 由哪些**轴／记忆分量**派生（数据件 id，不是自造名字）。 */
  readonly derivedFrom: readonly string[];
  /** 这个数的来路（本单全为「团队构造值」）。 */
  readonly constructor: string;
  /** 中点值（须与 `base` 逐位相同；装载口比对，不一致即抛）。 */
  readonly midpointValue: number;
}

/** τ 的形状（`shape` 里额外的两项权重；缺 ⇒ 抛）。 */
export interface TauShape extends ShapeSpec { readonly anxietyWeight: number; readonly avoidanceWeight: number }
/** 时间腿 span 是**常数**（#72②），不是派生量：只有值与说明。 */
export interface SpanSpec { readonly base: number; readonly note: string }
/** 半衰期的形状（额外一项情感强度增益；缺 ⇒ 抛）。 */
export interface HalfLifeShape extends ShapeSpec { readonly intensityGain: number }
/** 情绪腿分母的形状（额外两端缩放；缺 ⇒ 抛）。 */
export interface EmoLegShape extends ShapeSpec { readonly spanScaleLow: number; readonly spanScaleHigh: number }
/** 一批上限的形状（额外四个系数；缺 ⇒ 抛）。 */
export interface BatchSizeShape extends ShapeSpec { readonly exFloor: number; readonly exGain: number; readonly anxFloor: number; readonly anxGain: number }
/** 同批间隔的形状（额外两个权重；缺 ⇒ 抛）。 */
export interface GapShape extends ShapeSpec { readonly anxietyWeight: number; readonly expressivityWeight: number }

/** 配置形状（逐项来自 `app/data/proactive-config.json`；本文件不补默认值）。 */
export interface ProactiveRateConfig {
  readonly recallThreshold: TauShape;
  readonly decay: { readonly kind: string; readonly halfLife: HalfLifeShape };
  readonly timeLeg: { readonly activationFloor: number; readonly span: SpanSpec };
  /** `derived`／`resting`／`full` 为旧口径遗留字段：`g3` 起本件**不读**；〔B-39〕`full` 标 `superseded`。 */
  readonly emoLeg: { readonly derived: readonly string[]; readonly low: number; readonly high: number;
    readonly resting: Readonly<Record<string, number>>; readonly full: number; readonly fullStatus?: string;
    readonly shape: EmoLegShape };
}

/** 〔B-39〕一批的规矩：上限（`maxCandidates`）与同批间隔（`gapSeconds`）各自是派生量。 */
export interface ProactiveBatchConfig {
  readonly maxCandidates: BatchSizeShape & { readonly nMin: number; readonly nMax: number; readonly midpointEmoLeg: number };
  readonly gapSeconds: GapShape & { readonly gapMin: number; readonly gapMax: number };
}

/** 一条记忆的耗用面（同 `app/runtime/memory.json` 的条目：初始激活值 ＋ 上次提及的真实时刻 ＋ 自己的分量）。 */
export interface RateMemory {
  readonly id: string;
  readonly initialActivation: number;
  readonly lastMentionedAt: number;
  /**
   * 〔B-39〕**这条记忆自己的巩固级别**（`普通`／`重要`／`核心`，资产 L216；cap 表见 `mem.cap.monotonicity`）。
   * 半衰期只由它 ＋ `intensity` 决定（方案 §2：人格**不进**半衰期）。
   */
  readonly level: ConsolidationLevel;
  /** 〔B-39〕**这条记忆自己的情感强度归一值** `s_i ∈[0,1]`（`memory-schema.json` `blocks.recall` 的 `arousal`＝当时情绪强度）。 */
  readonly intensity: number;
}

/** 断面 `character` 的两份值面：当前值（状态）＋静息值（人格参数）；`emotionResting` 由 `core/init/snapshot-emotion.ts` 落盘。 */
type TwoValueCharacter = Snapshot['character'] & { readonly emotionResting?: Readonly<Record<string, number>> };

/** 入参：断面、记忆、注入的 `now`（epoch 秒）、配置、**四根人格轴**（缺 ⇒ 抛）。 */
export interface ProactiveRateInput {
  readonly snapshot: { readonly character: TwoValueCharacter };
  readonly memory: readonly RateMemory[];
  readonly now: number;
  readonly config: ProactiveRateConfig;
  readonly axes: ProactiveAxes;
}

/** 出参：率（0..1）＋ 两腿读数 ＋ 这一拍现算出来的 τ／span／归一化分母（证据）＋ 依据说明。 */
export interface ProactiveRate {
  readonly rate: number; readonly timeLeg: number; readonly emoLeg: number;
  /** 〔B-39〕这一拍现算的 τ（＝今天「阈值」那一格）。 */
  readonly recallThreshold: number;
  /** 〔B-39〕固定常数 span（不跟 τ 走）。 */
  readonly span: number;
  /** 〔B-39〕情绪腿的归一化分母 `D(v)`。 */
  readonly emoSpan: number;
  readonly reason: string;
}

const clamp01 = (value: number): number => (value < 0 ? 0 : value > 1 ? 1 : value);
const isNumber = isFiniteNumber;
/** 是否**在册**情绪维（`core/emotion10.ts:EMOTION10` 是维清单的唯一事实源）。 */
const isDimension = (id: string): boolean => (EMOTION10 as readonly string[]).includes(id);

/* ───────────────────────── 形状段的取值闸（缺键／坏值一律抛，不补默认） ───────────────────────── */

function fail(message: string): never {
  throw new Error(message);
}

function requireNumbers(raw: unknown, key: string, fields: readonly string[]): Readonly<Record<string, number>> {
  if (typeof raw !== 'object' || raw === null) fail(`proactive-config 缺 ${key} 形状段（代码内无默认值）：${JSON.stringify(raw)}`);
  const bag = raw as Record<string, unknown>;
  const out: Record<string, number> = {};
  for (const field of fields) {
    const value = bag[field];
    if (!isNumber(value)) fail(`proactive-config 的 ${key} 缺 ${field}（或非有限数：${JSON.stringify(value)}）⇒ 抛，不按默认值顶`);
    out[field] = value;
  }
  return out;
}

function requireBounds(raw: unknown, key: string): readonly [number, number] {
  if (!Array.isArray(raw) || raw.length !== 2) fail(`proactive-config 的 ${key}.bounds 须为 [低, 高]：${JSON.stringify(raw)}`);
  const low = raw[0]; const high = raw[1];
  if (!isNumber(low) || !isNumber(high) || !(low <= high)) fail(`proactive-config 的 ${key}.bounds 须为两个有限数且 低 ≤ 高：${JSON.stringify(raw)}`);
  return Object.freeze([low, high]) as readonly [number, number];
}

function requireShapeSpec(raw: unknown, key: string): ShapeSpec {
  if (typeof raw !== 'object' || raw === null) fail(`proactive-config 缺 ${key} 的形状段（代码内无默认值）：${JSON.stringify(raw)}`);
  const bag = raw as Record<string, unknown>;
  const base = bag['base'];
  const midpointValue = bag['midpointValue'];
  if (!isNumber(base) || !isNumber(midpointValue)) fail(`proactive-config 的 ${key} 缺 base／midpointValue（锚与中点值都要有）`);
  if (base !== midpointValue) fail(`proactive-config 的 ${key}.midpointValue（${String(midpointValue)}）须与 base（${String(base)}）逐位相同：锚就是中点值`);
  const bounds = requireBounds(bag['bounds'], key);
  if (base < bounds[0] || base > bounds[1]) fail(`proactive-config 的 ${key} 的锚 ${String(base)} 不在界 [${String(bounds[0])}, ${String(bounds[1])}] 里`);
  const formula = bag['formula'];
  if (typeof formula !== 'string' || formula.trim() === '') fail(`proactive-config 的 ${key}.formula 须为非空串（人读式子）`);
  const constructorRaw = bag['constructor'];
  if (typeof constructorRaw !== 'string' || !constructorRaw.includes('团队构造值')) fail(`proactive-config 的 ${key}.constructor 须标「团队构造值」：${JSON.stringify(constructorRaw)}`);
  const derivedRaw = bag['derivedFrom'];
  if (!Array.isArray(derivedRaw) || derivedRaw.length === 0) fail(`proactive-config 的 ${key}.derivedFrom 须为非空数组（由谁派生）：${JSON.stringify(derivedRaw)}`);
  const derivedFrom = derivedRaw.map((item: unknown, index: number) => {
    if (typeof item !== 'string' || item === '') fail(`proactive-config 的 ${key}.derivedFrom[${String(index)}] 须为非空串`);
    return item;
  });
  return Object.freeze({ key, base, bounds, formula, derivedFrom: Object.freeze(derivedFrom), constructor: constructorRaw, midpointValue });
}

/* ═════════════════ 五个派生量（算式只在这里；锚只在数据件） ═════════════════ */

/** 四舍五入到整数（**JS `Math.round` 语义＝.5 向上**，方案 §4 的 ⚠️：`floor(x+0.5)`）。 */
const roundHalfUp = (x: number): number => Math.floor(x + 0.5);
const clampRange = (low: number, high: number, value: number): number => Math.min(high, Math.max(low, value));

/**
 * **① τ（recallThreshold）**：`τ = clamp(lo + (hi−lo)·(wA·anx + wV·(1−avo)), lo, hi)`（#72①：只挪门槛）。
 * `anx=avo=0.5` ⇒ 恰为锚（`wA+wV=1` 时）；界端点可**取到**（`anx=1,avo=0 ⇒ hi`；`anx=0,avo=1 ⇒ lo`）。
 */
export function recallThresholdOf(config: ProactiveRateConfig, axesRaw: ProactiveAxes): number {
  const axes = requireProactiveAxes(axesRaw);
  const spec = requireShapeSpec(config.recallThreshold, 'recallThreshold');
  const weights = requireNumbers(config.recallThreshold, 'recallThreshold.shape', ['anxietyWeight', 'avoidanceWeight']);
  const [lo, hi] = spec.bounds;
  const blend = weights['anxietyWeight'] * axes.attachmentAnxiety + weights['avoidanceWeight'] * (1 - axes.attachmentAvoidance);
  return clampRange(lo, hi, lo + (hi - lo) * blend);
}

/**
 * **② span ＝ 固定常数**（`DECISIONS #72②`：门槛只挪门槛，斜率不动）。
 * 读 `timeLeg.span.base`；**不由 τ 算出**（`τ=1` 与 `τ=3` 时逐位相同）。
 */
export function spanOf(config: ProactiveRateConfig): number {
  const span = config.timeLeg?.span;
  if (typeof span !== 'object' || span === null) fail('proactive-config 缺 timeLeg.span 段（#72② 起 span 是固定常数，代码内无默认值）');
  if (!isNumber(span.base) || !(span.base > 0)) fail(`proactive-config 的 timeLeg.span.base 须为正有限数（现值 ${JSON.stringify(span.base)}）`);
  return span.base;
}

/**
 * **③ 一条记忆自己的半衰期**：`T½_i = base · (100/cap_i%) · (1 + g·s_i)`，钳在 `bounds`（方案 §2 形状 A）。
 * - `cap_i` 取库内已载的 `mem.cap.monotonicity`（普通100／重要60／核心20；**单一事实源**
 *   `core/numeric/consolidation-curve.ts:CAP_BY_LEVEL`，本件不复制一份点值）；
 * - `s_i` ＝该条的 `intensity ∈[0,1]`；`g` ＝数据件 `decay.halfLife.shape.intensityGain`；
 * - **人格轴不进这个式子**（方案 §2 三：ACT-R 的 `d` 是群体常数；#73 已否决把 `per_recovery` 搬进来）。
 * @throws 级别不在三值里／强度非有限或越界／数据件缺段 —— 抛并点名，不按 0 顶。
 */
export function halfLifeHoursOf(entry: Pick<RateMemory, 'id' | 'level' | 'intensity'>, config: ProactiveRateConfig): number {
  const spec = requireShapeSpec(config.decay?.halfLife, 'decay.halfLife');
  const gain = requireNumbers(config.decay.halfLife, 'decay.halfLife.shape', ['intensityGain'])['intensityGain'] as number;
  const cap = CAP_BY_LEVEL[entry.level as ConsolidationLevel];
  if (cap === undefined) fail(`记忆 ${entry.id} 的巩固级别不是 普通／重要／核心 之一：${JSON.stringify(entry.level)}（无 cap ⇒ 半衰期算不出来，不按普通顶）`);
  if (!isNumber(entry.intensity)) fail(`记忆 ${entry.id} 的情感强度不是有限数：${JSON.stringify(entry.intensity)}（缺 s_i ⇒ 半衰期算不出来，不按 0 顶）`);
  if (entry.intensity < 0 || entry.intensity > 1) fail(`记忆 ${entry.id} 的情感强度须在 [0,1]：${String(entry.intensity)}`);
  const capRef = CAP_BY_LEVEL['普通'];
  const hours = spec.base * (capRef / cap) * (1 + gain * entry.intensity);
  return clampRange(spec.bounds[0], spec.bounds[1], hours);
}

/**
 * **④ 情绪腿的归一化分母** `D(v) = (high − low) · (spanScaleMid − spanScaleHalf·(v−0.5))`（方案 §3）。
 * 等价于 `(high−low)·(1.25 − 0.5·v)`；`v=0.5` 时**逐位**回到 `high − low`（中点用 `mid` 直接算，不做减法）。
 */
export function emoSpanOf(config: ProactiveRateConfig, axesRaw: ProactiveAxes): number {
  const axes = requireProactiveAxes(axesRaw);
  const spec = requireShapeSpec(config.emoLeg?.shape, 'emoLeg.shape');
  const scale = requireNumbers(config.emoLeg.shape, 'emoLeg.shape', ['spanScaleLow', 'spanScaleHigh']);
  const range = config.emoLeg.high - config.emoLeg.low;
  if (!(range > 0)) fail(`proactive-config 的 emoLeg.low/high 不成立（${String(config.emoLeg.low)}/${String(config.emoLeg.high)}）`);
  const low = scale['spanScaleLow'] as number;
  const high = scale['spanScaleHigh'] as number;
  const mid = (low + high) / 2;
  // `v=0.5` 时 `(v−0.5)=0` ⇒ 直接取 `mid`（＝1），**逐位**回到 `high − low`，不做减法。
  const scaleOf = axes.volatility === 0.5 ? mid : high - (high - low) * axes.volatility;
  return clampRange(spec.bounds[0], spec.bounds[1], range * scaleOf);
}

/**
 * **⑤ 一批的上限** `N = clamp(round(nMin + (nMax−nMin)·emoLeg·(exFloor+exGain·ex)·(anxFloor+anxGain·anx)), nMin, nMax)`（方案 §4）。
 * `emoLeg=0` ⇒ `N=nMin`（**硬闸**：没有激动就没有连珠炮）；`emoLeg=0.8, ex=anx=0.5` ⇒ 4（今天的值）。
 */
export function batchSizeOf(spec: ProactiveBatchConfig['maxCandidates'], emoLeg: number, axesRaw: ProactiveAxes): number {
  const axes = requireProactiveAxes(axesRaw);
  requireShapeSpec(spec, 'batch.maxCandidates');
  const coef = requireNumbers(spec, 'batch.maxCandidates.shape', ['exFloor', 'exGain', 'anxFloor', 'anxGain']);
  const { nMin, nMax } = spec;
  if (!isNumber(nMin) || !isNumber(nMax) || !(nMin < nMax)) fail(`proactive-config 的 batch.maxCandidates.nMin/nMax 不成立（${JSON.stringify([nMin, nMax])}）`);
  if (!isNumber(emoLeg)) fail(`一批上限的 emoLeg 不是有限数：${JSON.stringify(emoLeg)}`);
  if (emoLeg < 0 || emoLeg > 1) fail(`一批上限的 emoLeg 须在 [0,1]：${String(emoLeg)}`);
  const fuel = clamp01(emoLeg);
  const valves = (coef['exFloor'] as number) + (coef['exGain'] as number) * axes.expressivity;
  const escalate = (coef['anxFloor'] as number) + (coef['anxGain'] as number) * axes.attachmentAnxiety;
  const raw = nMin + (nMax - nMin) * fuel * valves * escalate;
  return clampRange(nMin, nMax, roundHalfUp(raw));
}

/**
 * **⑥ 同批间隔** `g = clamp(gMax − (gMax−gMin)·(wA·anx + wE·ex), gMin, gMax)`（方案 §5）。
 * 焦虑为主（0.75）／表达性为辅（0.25）；`anx=ex=0.5` ⇒ 3s（今天的值）。
 */
export function gapSecondsOf(spec: ProactiveBatchConfig['gapSeconds'], axesRaw: ProactiveAxes): number {
  const axes = requireProactiveAxes(axesRaw);
  requireShapeSpec(spec, 'batch.gapSeconds');
  const weights = requireNumbers(spec, 'batch.gapSeconds.shape', ['anxietyWeight', 'expressivityWeight']);
  const { gapMax, gapMin } = spec;
  if (!isNumber(gapMin) || !isNumber(gapMax) || !(gapMin < gapMax)) fail(`proactive-config 的 batch.gapSeconds.gapMin/gapMax 不成立（${JSON.stringify([gapMin, gapMax])}）`);
  const blend = (weights['anxietyWeight'] as number) * axes.attachmentAnxiety + (weights['expressivityWeight'] as number) * axes.expressivity;
  return clampRange(gapMin, gapMax, gapMax - (gapMax - gapMin) * blend);
}

/* ═════════════════ 情绪腿（逐维偏离 ÷ D(v)） ═════════════════ */

/** **情绪腿＝偏离静息**：逐维 `|当前−静息|/D(v)` 取最大；缺项／非有限数 ⇒ 抛。 */
function emotionLegOf(character: TwoValueCharacter, denominator: number): { leg: number; dim: string } {
  const restingUnknown: unknown = (character as Readonly<Record<string, unknown>>)[EMOTION_RESTING_FIELD];
  const label = `断面 character.${EMOTION_RESTING_FIELD}`;
  if (restingUnknown === undefined || restingUnknown === null) {
    throw new Error(`主动表达率的情绪腿缺 ${label}（静息值＝人格参数、由轴给、不变）：读不到即报错，不以 0 顶、不拿当前值顶`);
  }
  if (typeof restingUnknown !== 'object' || Array.isArray(restingUnknown)) throw new Error(`主动表达率的情绪腿：${label} 不是「维→值」对象（${JSON.stringify(restingUnknown)}）`);
  const resting = restingUnknown as Readonly<Record<string, unknown>>;
  const current = character.emotion;
  if (current === undefined || current === null) throw new Error('主动表达率的情绪腿缺断面 character.emotion（当前值＝状态）：读不到即报错，不默认');
  // 〔H320〕**先按维清单收面**：维清单以 `core/emotion10.ts:EMOTION10` 为唯一事实源。
  // `character.emotion` 里可能留着**已摘除的旧维**（如 v4 摘掉的「期待」旧维：盘上状态抄自旧断面、无人清）——
  // 它已不是维 ⇒ **不参与比较、也不顶值**，连它的静息格都不该被读（有格没格一样跳过；
  // 否则旧断面残留的静息值会照样算进偏离、把率顶上去）。
  // 反之若某个**在册维**没有静息值，仍照旧抛错（那是真·缺静息依据，不默认）。
  const dims = [...new Set([...Object.keys(resting), ...Object.keys(current)])].filter(isDimension).sort();
  if (dims.length === 0) throw new Error(`主动表达率的情绪腿无在册维可比：${label} 与 character.emotion 里没有任何 ${EMOTION10.length} 维之一的键（缺项报错，不记 0）`);
  let leg = 0;
  let dim = '（无维）';
  for (const id of dims) {
    const rest = resting[id];
    const now = current[id];
    if (!isNumber(rest)) {
      throw new Error(`主动表达率的情绪腿：${label}.${id} 非有限数（${String(rest)}）⇒ 该维无静息依据，不默认`);
    }
    if (!isNumber(now)) throw new Error(`主动表达率的情绪腿：断面 character.emotion.${id} 非有限数（${String(now)}）⇒ 偏离无从算，不默认`);
    const deviation = clamp01(Math.abs(now - rest) / denominator);
    if (deviation > leg) { leg = deviation; dim = id; }
  }
  return { leg, dim };
}

/** **主动表达率**＝`max(时间腿, 情绪腿)`（纯函数：不读系统时间、不调模型）。 */
export function proactiveRate(input: ProactiveRateInput): ProactiveRate {
  const { snapshot, memory, now, config } = input;
  const axes = requireProactiveAxes(input.axes);
  const recallThreshold = recallThresholdOf(config, axes);
  const span = spanOf(config);
  const emoSpan = emoSpanOf(config, axes);
  if (!isNumber(now)) fail(`主动表达率的 now 不是有限数：${JSON.stringify(now)}`);
  if (!(emoSpan > 0)) fail(`主动表达率的情绪腿分母不成立（D=${String(emoSpan)}）`);
  if (!(span > 0)) fail(`主动表达率的时间腿 span 不成立（span=${String(span)}）`);
  let faded = 0;
  let fadedId = '（无记忆）';
  for (const entry of memory) {
    const halfLife = halfLifeHoursOf(entry, config);
    const lambda = Math.log(2) / halfLife;
    const activation = entry.initialActivation * Math.exp(-lambda * ((now - entry.lastMentionedAt) / 3600));
    const gap = clamp01((recallThreshold - activation) / span);
    if (gap > faded) { faded = gap; fadedId = entry.id; }
  }
  const { leg: emoLeg, dim: emoDim } = emotionLegOf(snapshot.character, emoSpan);
  const timeLeg = memory.length === 0 ? 0 : faded;
  const rate = Math.max(timeLeg, emoLeg);
  const winner = timeLeg >= emoLeg
    ? `时间腿占优（最淡一条 ${fadedId}，阈值 ${String(recallThreshold)}、span ${String(span)}）`
    : `情绪腿占优（偏离静息最大维 ${emoDim}，${emoLeg.toFixed(3)}；分母 D=${emoSpan.toFixed(3)}）`;
  return { rate, timeLeg, emoLeg, recallThreshold, span, emoSpan,
    reason: `rate=max(时间腿 ${timeLeg.toFixed(3)}, 情绪腿 ${emoLeg.toFixed(3)}) → ${winner}` };
}
