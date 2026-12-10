/**
 * core/numeric/awareness.ts —— **觉醒度**（awareness）：连续数 ＋ 六档映射 ＋ 双向保底 ＋ 睡眠惯性
 *
 * 出处（逐条对行）：`team/spec-clarity.md`
 * - **L40–L46** 式：`觉醒度 = clamp( 主体(时段) + Σ偏移 − 睡眠惯性余量 , 双向保底 )` ⇒ 区间映射 ⇒ 档位 1–6；
 * - **L48–L49**「底层是**连续数**；档位只是**对外的映射**」／「**注入程度，不注入标签**」；
 * - **L53–L60** 六档原话口径；**L64**「4–6 都是『不回』」；**L65**「没有触觉」⇒ 唤醒只能言语；
 * - **L67–L80** 双向保底：**强制入睡**（连续清醒超上限 ⇒ 最深入睡档，「**偏移不得抵抗**」）与
 *   **强制清醒**（连续睡眠足够长 ⇒ 回档 1，「**惯性随后再来**」）；**L80**「两个时长各是多少**未定**」；
 * - **L88–L89** 睡眠惯性：「**低于**生物钟稳态，随后**单调**回升」「它是**衰减项**」。
 * - **L99–L104**／**L141–L147** 跃迁＝加能量：`E += v`、`E ≥ 当前档门槛 ⇒ 跳一档，E 归零`（§7）；
 * - **L106–L116** 醒后迟滞（**与上面的「惯性」同名不同物**）：余量按「醒来方式／生物钟相位／醒来前档位」三因子算（§8）。
 *
 * ## 铁律（本件只做这四件）
 * 1. **注入程度、不注入标签**（L48–L49）：`band` 只是**读数**，不进任何注入包；本件**不拼提示词**。
 * 2. **零模型、纯函数**：无 `fs`／无 node 内置／无端口／无时钟／无随机；同输入同输出。
 * 3. **派生量不可写**：觉醒度是算出来的派生量 ⇒ 本件**不含任何写盘／写入口**（不新增 API 路由，POST 数不变）。
 * 4. **不自读配置、缺注入即抛**：切点表／边界／保底两时长／惯性参数**一律由调用方注入**；缺或坏 ⇒ **抛**。
 *
 * ## 数值纪律（切点「待定」＝集中一处、且**不许落数**）
 * `AWARENESS_PENDING`（本文件内**唯一**一处）登记本件全部「文档未载」的定量项：五条切点、值域边界、
 * 保底两时长、惯性参数、「时段分布 ⇒ 主体值」的映射式。**一处都不许散在代码里，也一个数都不许自填**
 * （`core/numeric/undetermined.ts` L5–L11 既有纪律）。⇒ 切口是**结构**（`AWARENESS_CUT_COUNT` 恰 5 条，
 * 来自「六档」本身，不是取值），**值**全部注入。
 *
 * ## 失败面（三选一、逐类写完）
 * | 类 | 判据 | 后果 |
 * |---|---|---|
 * | **注入**（配置／结构） | 切点非恰 5 条／不严格递增／非有限；边界非法；保底两时长缺失或 ≤0；惯性形状不认识或参数非法 | **抛**（`assert*`，逐条具名） |
 * | **数据**（本轮测量值） | 主体值／三项偏移／惯性余量／连续时长缺失或非有限 | `Resolved.undetermined`（**不补 0**，原因点名缺哪一项） |
 * | **冲突态** | 同轮同时满足「强制入睡」与「强制清醒」 | **抛**（不静默取一） |
 */

import type { Resolved } from '../../types/numeric.js';
import { resolved, undeterminedBecause } from './undetermined.js';

/* ───────────────────────── 一、六档结构（L53–L60） ───────────────────────── */

/** 档位：**只是对外的映射**，不是新状态（L48–L49）。 */
export type AwarenessBand = 1 | 2 | 3 | 4 | 5 | 6;
/** 六档 ⇒ 档数 6（L53–L60 的表行数；**结构量，不是取值**）。 */
export const AWARENESS_BAND_COUNT = 6;
/** 六档 ⇒ 切点**恰 5 条**（相邻档之间那条线；结构量）。 */
export const AWARENESS_CUT_COUNT = 5;

/** 唤醒条件（**只能言语**，L58–L60；**没有触觉**，L65）。 */
export type AwarenessWake = 'not-asleep' | 'single-utterance' | 'repeated-utterance' | 'sleep-through';

/** 一档的登记项（照 L53–L60 的表，不改口径）。 */
export interface AwarenessBandSpec {
  readonly band: AwarenessBand;
  /** 「状态」列（原话）。 */ readonly state: string;
  /** 「她的表现」列（原话）。 */ readonly behaviour: string;
  /** 「观察者能看到吗」列（原话）。 */ readonly observerVisible: string;
  /** 这一档**回不回**（L64：4–6 都是「不回」）。 */ readonly responds: boolean;
  /** 唤醒要什么言语刺激（L58–L60）。 */ readonly wake: AwarenessWake;
}

/** 六档常量表（行序＝档号，逐字照 `team/spec-clarity.md` L54–L59）。 */
export const AWARENESS_BANDS: readonly AwarenessBandSpec[] = [
  { band: 1, state: '清醒，无困意', behaviour: '反应准确迅速、表达准确、记忆反馈准确', observerVisible: '正常', responds: true, wake: 'not-asleep' },
  { band: 2, state: '清醒，但困倦', behaviour: '她感觉到困意', observerVisible: '用户不易察觉', responds: true, wake: 'not-asleep' },
  { band: 3, state: '清醒，但昏昏欲睡', behaviour: '反应、表达开始钝', observerVisible: '观察者能看出来', responds: true, wake: 'not-asleep' },
  { band: 4, state: '入睡，可被特定言语唤醒', behaviour: '「喂」「嗨」、叫名字能醒；继续叽里咕噜叫不醒', observerVisible: '会被叫醒', responds: false, wake: 'single-utterance' },
  { band: 5, state: '入睡，需多次言语刺激', behaviour: '单次呼唤不行，要反复叫（我们没有触觉通道）', observerVisible: '需要多次', responds: false, wake: 'repeated-utterance' },
  { band: 6, state: '入睡，强制睡眠', behaviour: '叫不醒，只能等睡眠足够长', observerVisible: '叫不醒', responds: false, wake: 'sleep-through' },
];

/** 入睡档＝4／5／6（L64「4–6 都是『不回』」）。 */
export const SLEEPING_BANDS: readonly AwarenessBand[] = [4, 5, 6];

/** 档号守卫（不认识的档号**真报错**，不静默归某一档）。 */
export function isAwarenessBand(value: unknown): value is AwarenessBand {
  return value === 1 || value === 2 || value === 3 || value === 4 || value === 5 || value === 6;
}

/** 这一档是不是「不回」的入睡档（L64）。 */
export function isSleepingBand(band: AwarenessBand): boolean {
  if (!isAwarenessBand(band)) throw new Error(`未知档位：${String(band)}（只有 1–${String(AWARENESS_BAND_COUNT)}，L53–L60）`);
  return SLEEPING_BANDS.includes(band);
}

/** 按档号取登记项（取不到 ⇒ 抛）。 */
export function awarenessBandSpec(band: AwarenessBand): AwarenessBandSpec {
  if (!isAwarenessBand(band)) throw new Error(`未知档位：${String(band)}（L53–L60 只有 1–6）`);
  const found = AWARENESS_BANDS.find((spec) => spec.band === band);
  if (found === undefined) throw new Error(`档位 ${String(band)} 未在 AWARENESS_BANDS 登记`);
  return found;
}

/* ─────────── 二、「待定」集中登记（**本文件唯一一处**；一个数都不落） ─────────── */

/** 一条待定项的登记（名／为什么未定／出处／以什么形式注入）。 */
export interface AwarenessPendingSpec {
  readonly id: string;
  readonly name: string;
  readonly reason: string;
  readonly source: string;
  /** 调用方以什么形式注入（**本件没有默认值、没有占位数值**）。 */
  readonly injectedAs: string;
}

/** 觉醒度全部待定项（**集中一处**）：只有 id 与出处，**没有数值**。 */
export const AWARENESS_PENDING: readonly AwarenessPendingSpec[] = [
  { id: 'awareness.band_cuts', name: '六档的五条切点', reason: '「取值…用算出来的一个数做区间映射」只给**方法**，五条线的**数值未载**', source: 'team/spec-clarity.md L40–L46／L53–L60', injectedAs: 'AwarenessCuts（恰 5 条严格递增）' },
  { id: 'awareness.scale_bounds', name: '连续数的值域边界', reason: 'L43 的 `clamp(…, 双向保底)` 只说「钳」，**钳到哪个界未载**', source: 'team/spec-clarity.md L43', injectedAs: 'AwarenessBounds（floor／ceiling）' },
  { id: 'awareness.forced_sleep_after_seconds', name: '强制入睡的「连续清醒上限」', reason: 'L80 逐字「**未定**：两个时长各是多少」', source: 'team/spec-clarity.md L75–L76／L80', injectedAs: 'AwarenessGuards.awakeLimitSeconds' },
  { id: 'awareness.forced_awake_after_seconds', name: '强制清醒的「连续睡眠足够长」', reason: 'L80 逐字「**未定**：两个时长各是多少」', source: 'team/spec-clarity.md L77–L78／L80', injectedAs: 'AwarenessGuards.sleepEnoughSeconds' },
  { id: 'awareness.inertia_params', name: '睡眠惯性的初值／形状／速率／地平线', reason: 'L88–L89 只载「**单调**衰减的**衰减项**」，**形状与各参数未载**', source: 'team/spec-clarity.md L88–L89', injectedAs: 'InertiaParams（shape／initialResidual／rateSeconds／horizonSeconds／awakenedSeconds）' },
  { id: 'awareness.subject_distribution_mapping', name: '「用户在场时段分布 ⇒ 主体值」的映射式', reason: 'L33–L36 只载「主体是一张『用户在场时段的分布』」与「与用户同作息」，**分布形态与映射式未载**；本件**不统计、也不自造映射式**', source: 'team/spec-clarity.md L31–L36（§2.1）', injectedAs: 'AwarenessData.subject（调用方已算好的主体值）' },
  { id: 'awareness.wake_energy_thresholds', name: '各档的唤醒能量门槛', reason: 'L102／L146 只说「E ≥ **当前档门槛**」，门槛的**数值未载**（六档各自的线在哪，文档没给）', source: 'team/spec-clarity.md L99–L104／L141–L147', injectedAs: 'WakeEnergyThresholds（按档 4／5／6 的门槛，缺项即抛）' },
  { id: 'awareness.hysteresis_factors', name: '醒后迟滞的三因子系数与两个基准量', reason: 'L108–L114 只载**方向**（自然 < 被叫醒、低谷最大、6 档 ≫ 4 档），**系数与基准值未载**；L88–L89 的衰减形状也未载', source: 'team/spec-clarity.md L106–L116／L88–L89', injectedAs: 'HysteresisParams（wakeKindFactor／phaseFactor／bandBeforeFactor／baseInitialResidual／baseHorizonSeconds／rateSeconds）' },
];

/** 待定项的 id 全集。 */
export const AWARENESS_PENDING_IDS: readonly string[] = AWARENESS_PENDING.map((spec) => spec.id);

/** 按 id 取待定登记项（取不到 ⇒ 抛：防止代码里出现**未登记**的「未定」来源）。 */
export function awarenessPendingSpec(id: string): AwarenessPendingSpec {
  const found = AWARENESS_PENDING.find((spec) => spec.id === id);
  if (found === undefined) throw new Error(`未登记的觉醒度待定项：${id}`);
  return found;
}

/* ───────────────────────── 三、注入形状（全部由调用方给） ───────────────────────── */

/** 五条切点：`cuts[i]` ＝ 档 `i+1` 与档 `i+2` 之间那条线（值**注入**，见 `awareness.band_cuts`）。 */
export type AwarenessCuts = readonly [number, number, number, number, number];

/** 连续数的值域边界（**注入**，见 `awareness.scale_bounds`）。 */
export interface AwarenessBounds {
  readonly floor: number; readonly ceiling: number;
}

/** 三项偏移（L27–L30：天气／情绪／信条矛盾）——**各自由外部给值**，本件只求和。 */
export interface AwarenessOffsets {
  readonly weather: number; readonly emotion: number; readonly creedConflict: number;
}

/** 惯性的两种写法（**形状未载** ⇒ 两种都给，调用方选一种）。 */
export type InertiaShape = 'linear' | 'exponential';
/** 合法形状全集（不认识的形状 ⇒ **抛**）。 */
export const INERTIA_SHAPES: readonly InertiaShape[] = ['linear', 'exponential'];

/** 惯性参数：全部**注入**（见 `awareness.inertia_params`）。 */
export interface InertiaParams {
  readonly shape: InertiaShape;
  /** 醒后瞬间的余量初值（L88「低于生物钟稳态」的那份差额）。 */
  readonly initialResidual: number;
  /** `exponential` 的速率（1/秒）；`linear` 不用，但同样要求是正有限数。 */
  readonly rateSeconds: number;
  /** 衰减地平线（秒）：到这条线余量**恰为 0**（L89「单调回升」的终点由调用方定）。 */
  readonly horizonSeconds: number;
  /** 已醒秒数。 */
  readonly awakenedSeconds: number;
}

/** 双向保底的两个时长（**注入**，L75–L78；数值未定，见 L80）。 */
export interface AwarenessGuards {
  /** 连续清醒超过它 ⇒ **强制入睡**（L75–L76）。 */ readonly awakeLimitSeconds: number;
  /** 连续睡眠达到它 ⇒ **强制清醒**（L77–L78）。 */ readonly sleepEnoughSeconds: number;
}

/** 保底方向；`null` ＝ 本轮两条硬约束都没触发。 */
export type AwarenessForced = 'sleep' | 'awake' | null;

/** 一轮的注入配置（**装配侧给**，本件不自读配置）。 */
export interface AwarenessConfig {
  readonly cuts: AwarenessCuts; readonly bounds: AwarenessBounds; readonly guards: AwarenessGuards;
}

/** 一轮的输入数据（**本轮测量值**；缺 ⇒ `undetermined`，不补 0）。 */
export interface AwarenessData {
  /** 主体值：调用方从「用户在场时段分布」算出（本件**不统计**，见 `awareness.subject_distribution_mapping`）。 */
  readonly subject: number;
  readonly offsets: AwarenessOffsets;
  /** 睡眠惯性余量（可由 `inertiaResidual` 算，也可由调用方直接给）。 */
  readonly inertiaResidual: number;
  /** 连续清醒秒数。 */ readonly awakeStreakSeconds: number;
  /** 连续睡眠秒数。 */ readonly sleepStreakSeconds: number;
}

/** 一轮读数的中间量（写回合对象用；与 `continuous` 出自同一份算式，不另算一份）。 */
export interface AwarenessParts {
  readonly subject: number;
  readonly weather: number;
  readonly emotion: number;
  readonly creedConflict: number;
  /** 三项偏移之和。 */ readonly offsetSum: number;
  readonly inertiaResidual: number;
  /** `主体 + Σ偏移 − 惯性余量`（钳制**之前**）。 */ readonly base: number;
  /** 保底钳制**之后**的连续数（＝`continuous`）。 */ readonly guarded: number;
  /** 只看连续数得到的档位（保底**之前**）；供读数与排错用。 */ readonly bandRaw: AwarenessBand;
}

/** 一轮的读数：**连续数** ＋ 档位 ＋ 保底方向 ＋ 中间量。 */
export interface AwarenessReading {
  readonly continuous: number;
  readonly band: AwarenessBand;
  readonly forced: AwarenessForced;
  readonly parts: AwarenessParts;
}

/* ───────────────────────── 四、注入校验（坏 ⇒ 抛，逐条具名） ───────────────────────── */

const isNum = (value: number | null | undefined): value is number => typeof value === 'number' && Number.isFinite(value);

/** 切点表：**恰 5 条**、**严格递增**、全有限；违反 ⇒ 抛。 */
export function assertCutTable(cuts: readonly number[]): void {
  if (cuts.length !== AWARENESS_CUT_COUNT) {
    throw new Error(`觉醒度切点必须恰 ${String(AWARENESS_CUT_COUNT)} 条（六档 ⇒ 五条线，spec-clarity L53–L60），收到 ${String(cuts.length)} 条`);
  }
  for (let i = 0; i < cuts.length; i += 1) {
    if (!isNum(cuts[i])) throw new Error(`觉醒度切点第 ${String(i + 1)} 条不是有限数：${String(cuts[i])}`);
  }
  for (let i = 1; i < cuts.length; i += 1) {
    if (!(cuts[i] > cuts[i - 1])) {
      throw new Error(`觉醒度切点必须**严格递增**：第 ${String(i)} 条 ${String(cuts[i - 1])} ≥ 第 ${String(i + 1)} 条 ${String(cuts[i])}`);
    }
  }
}

/** 值域边界：有限、`floor < ceiling`、五条切点**都在界内**；违反 ⇒ 抛。 */
export function assertBounds(bounds: AwarenessBounds, cuts: readonly number[]): void {
  if (!isNum(bounds.floor) || !isNum(bounds.ceiling)) {
    throw new Error(`觉醒度值域边界必须都是有限数：floor=${String(bounds.floor)} ceiling=${String(bounds.ceiling)}`);
  }
  if (!(bounds.floor < bounds.ceiling)) {
    throw new Error(`觉醒度值域边界必须 floor < ceiling：floor=${String(bounds.floor)} ceiling=${String(bounds.ceiling)}`);
  }
  for (const cut of cuts) {
    if (!(cut > bounds.floor && cut < bounds.ceiling)) {
      throw new Error(`觉醒度切点 ${String(cut)} 必须落在值域边界 (${String(bounds.floor)}, ${String(bounds.ceiling)}) 之内`);
    }
  }
}

/** 保底两时长：有限且 > 0；违反 ⇒ 抛（两个数是多少未定，见 L80）。 */
export function assertGuards(guards: AwarenessGuards): void {
  if (!isNum(guards.awakeLimitSeconds) || !(guards.awakeLimitSeconds > 0)) {
    throw new Error(`强制入睡的「连续清醒上限」未注入或不是正有限数：${String(guards.awakeLimitSeconds)}（数值未定，spec-clarity L80）`);
  }
  if (!isNum(guards.sleepEnoughSeconds) || !(guards.sleepEnoughSeconds > 0)) {
    throw new Error(`强制清醒的「连续睡眠足够长」未注入或不是正有限数：${String(guards.sleepEnoughSeconds)}（数值未定，spec-clarity L80）`);
  }
}

/** 整份配置：三条都过才放行（缺注入 ⇒ 抛，本件无默认值）。 */
export function assertAwarenessConfig(config: AwarenessConfig): void {
  assertCutTable(config.cuts);
  assertBounds(config.bounds, config.cuts);
  assertGuards(config.guards);
}

/* ───────────────────────── 五、纯函数：映射／惯性／保底 ───────────────────────── */

/**
 * **六档映射**（L48「档位只是对外的映射」）。口径——**本件唯一一处**：
 * `band = 1 + #{ i : cuts[i] ≤ v }`（切点**归深的一档**）：
 * `v < cuts[0]` ⇒ 档 1；`cuts[0] ≤ v < cuts[1]` ⇒ 档 2；…；`v ≥ cuts[4]` ⇒ 档 6。
 * 例：`v` 恰等于 `cuts[0]` ⇒ **档 2**；恰等于 `cuts[4]` ⇒ **档 6**。
 */
export function bandOf(continuous: number, cuts: readonly number[]): AwarenessBand {
  if (!isNum(continuous)) throw new Error(`觉醒度连续数不是有限数：${String(continuous)}`);
  assertCutTable(cuts);
  let band = 1;
  for (const cut of cuts) {
    if (continuous >= cut) band += 1;
  }
  return band as AwarenessBand;
}

/**
 * **睡眠惯性余量**（L88–L89：「低于生物钟稳态，随后**单调**回升」「它是**衰减项**」）。
 * 形状（`awareness.inertia_params` 只登记参数、**形状未载** ⇒ 两种都实现，调用方选一种）：
 * - `linear`：`r(t) = initial · (1 − t / horizon)`；
 * - `exponential`：`r(t) = initial · (1 − (1 − e^(−rate·t)) / (1 − e^(−rate·horizon)))`（归一到 `r(horizon) = 0`）。
 * 两端：`t ≤ 0 ⇒ initial`；`t ≥ horizon ⇒ 0`。式内**没有可调常数**（1 是归一化的结构量，不是取值）。
 */
export function inertiaResidual(params: InertiaParams): number {
  if (!INERTIA_SHAPES.includes(params.shape)) {
    throw new Error(`未知惯性形状：${String(params.shape)}（只有 ${INERTIA_SHAPES.join('／')}；形状未载，spec-clarity L88–L89）`);
  }
  if (!isNum(params.initialResidual) || params.initialResidual < 0) {
    throw new Error(`惯性余量初值必须是非负有限数：${String(params.initialResidual)}`);
  }
  if (!isNum(params.horizonSeconds) || !(params.horizonSeconds > 0)) {
    throw new Error(`惯性地平线必须是正有限数：${String(params.horizonSeconds)}（数值未定，spec-clarity L88–L89）`);
  }
  if (!isNum(params.rateSeconds) || !(params.rateSeconds > 0)) {
    throw new Error(`惯性速率必须是正有限数：${String(params.rateSeconds)}（数值未定，spec-clarity L88–L89）`);
  }
  if (!isNum(params.awakenedSeconds) || params.awakenedSeconds < 0) {
    throw new Error(`已醒秒数必须是非负有限数：${String(params.awakenedSeconds)}`);
  }
  const t = params.awakenedSeconds;
  const horizon = params.horizonSeconds;
  if (t <= 0) return params.initialResidual;
  if (t >= horizon) return 0;
  if (params.shape === 'linear') return params.initialResidual * (1 - t / horizon);
  const decayed = -Math.expm1(-params.rateSeconds * t);
  const total = -Math.expm1(-params.rateSeconds * horizon);
  if (!(total > 0)) throw new Error(`惯性速率过小、归一化分母为 0：rate=${String(params.rateSeconds)} horizon=${String(horizon)}`);
  return params.initialResidual * (1 - decayed / total);
}

/**
 * **双向保底**（L75–L78）：两条**硬约束**，各自独立触发：
 * `awakeStreak ≥ awakeLimit` ⇒ `'sleep'`（强制入睡，「偏移不得抵抗」L76）；
 * `sleepStreak ≥ sleepEnough` ⇒ `'awake'`（强制清醒，「惯性随后再来」L78）。
 * 两者**同轮同时成立** ⇒ **抛**（不静默取一）。
 */
export function forcedState(awakeStreakSeconds: number, sleepStreakSeconds: number, guards: AwarenessGuards): AwarenessForced {
  assertGuards(guards);
  if (!isNum(awakeStreakSeconds) || awakeStreakSeconds < 0) throw new Error(`连续清醒秒数必须是非负有限数：${String(awakeStreakSeconds)}`);
  if (!isNum(sleepStreakSeconds) || sleepStreakSeconds < 0) throw new Error(`连续睡眠秒数必须是非负有限数：${String(sleepStreakSeconds)}`);
  const mustSleep = awakeStreakSeconds >= guards.awakeLimitSeconds;
  const mustWake = sleepStreakSeconds >= guards.sleepEnoughSeconds;
  if (mustSleep && mustWake) {
    throw new Error(
      `双向保底冲突：同轮既满足强制入睡（清醒 ${String(awakeStreakSeconds)} ≥ ${String(guards.awakeLimitSeconds)}）` +
        `又满足强制清醒（睡眠 ${String(sleepStreakSeconds)} ≥ ${String(guards.sleepEnoughSeconds)}）——两条硬约束不得同时成立（spec-clarity L75–L78）`,
    );
  }
  if (mustSleep) return 'sleep';
  if (mustWake) return 'awake';
  return null;
}

/* ───────────────────────── 六、一次计算（纯函数；失败面见文件头） ───────────────────────── */

const clamp = (value: number, floor: number, ceiling: number): number => Math.min(Math.max(value, floor), ceiling);

/** 数据侧缺项检查：缺 ⇒ `undetermined`，**不补 0**（原因点名缺哪一项）。 */
function dataProblem(data: AwarenessData): string | null {
  const missing: string[] = [];
  const offsets: AwarenessOffsets | null | undefined = data.offsets;
  if (!isNum(data.subject)) missing.push(`主体值 subject=${String(data.subject)}`);
  if (offsets === null || offsets === undefined) {
    missing.push('三项偏移 offsets 未注入（天气／情绪／信条矛盾都要给值，spec-clarity L29）');
  } else {
    if (!isNum(offsets.weather)) missing.push(`天气偏移 weather=${String(offsets.weather)}`);
    if (!isNum(offsets.emotion)) missing.push(`情绪偏移 emotion=${String(offsets.emotion)}`);
    if (!isNum(offsets.creedConflict)) missing.push(`信条矛盾偏移 creedConflict=${String(offsets.creedConflict)}`);
  }
  if (!isNum(data.inertiaResidual)) missing.push(`惯性余量 inertiaResidual=${String(data.inertiaResidual)}`);
  if (!isNum(data.awakeStreakSeconds)) missing.push(`连续清醒秒数 awakeStreakSeconds=${String(data.awakeStreakSeconds)}`);
  if (!isNum(data.sleepStreakSeconds)) missing.push(`连续睡眠秒数 sleepStreakSeconds=${String(data.sleepStreakSeconds)}`);
  if (missing.length === 0) return null;
  return `觉醒度输入缺项或非有限（**不补 0**，spec-clarity L43）：${missing.join('；')}`;
}

/**
 * 一轮觉醒度：`clamp( 主体 + Σ偏移 − 惯性余量 , 双向保底 )` ⇒ 连续数 ＋ 档位（L43／L48–L49）。
 *
 * 口径（**本件唯一一处**，`band` 与 `continuous` 的关系写死在这里）：
 * - `forced === null` ⇒ `band === bandOf(continuous, cuts)`（逐档边界见 `bandOf` 注释）；
 * - `forced === 'sleep'` ⇒ `band = 6`，连续数取 `max(base, cuts[4])` 再钳进值域（L76「偏移不得抵抗」）；
 * - `forced === 'awake'` ⇒ `band = 1`，连续数取 `clamp(cuts[0] − 惯性余量, floor, ceiling)`（L78「意识确认清醒」＋「惯性随后再来」）；
 *   ⚠️ 端点形态：`forced ≠ null` 时 `band` 是**硬约束**的结果，**不得用 `bandOf` 反推**——`awake` 且惯性余量为 0 时连续值恰等于 `cuts[0]`，`bandOf` 会读成档 2。
 */
export function computeAwareness(config: AwarenessConfig, data: AwarenessData): Resolved<AwarenessReading> {
  assertAwarenessConfig(config);
  const problem = dataProblem(data);
  if (problem !== null) return undeterminedBecause<AwarenessReading>(problem);
  const forced = forcedState(data.awakeStreakSeconds, data.sleepStreakSeconds, config.guards);
  const offsetSum = data.offsets.weather + data.offsets.emotion + data.offsets.creedConflict;
  const base = data.subject + offsetSum - data.inertiaResidual;
  if (!isNum(base)) {
    return undeterminedBecause<AwarenessReading>(`觉醒度中间量非有限（主体＋Σ偏移−惯性余量溢出）：base=${String(base)}`);
  }
  const { floor, ceiling } = config.bounds;
  const { cuts } = config;
  const bandRaw = bandOf(clamp(base, floor, ceiling), cuts);
  let continuous: number;
  let band: AwarenessBand;
  if (forced === 'sleep') {
    continuous = clamp(Math.max(base, cuts[AWARENESS_CUT_COUNT - 1]), floor, ceiling);
    band = 6;
  } else if (forced === 'awake') {
    continuous = clamp(cuts[0] - data.inertiaResidual, floor, ceiling);
    band = 1;
  } else {
    continuous = clamp(base, floor, ceiling);
    band = bandRaw;
  }
  return resolved<AwarenessReading>({
    continuous,
    band,
    forced,
    parts: {
      subject: data.subject,
      weather: data.offsets.weather,
      emotion: data.offsets.emotion,
      creedConflict: data.offsets.creedConflict,
      offsetSum,
      inertiaResidual: data.inertiaResidual,
      base,
      guarded: continuous,
      bandRaw,
    },
  });
}

/* ═════════════ 七、E 累积跃迁（§5·五·二 L99–L104 ／ §5·六·二 L141–L147） ═════════════
 *
 * 原话（**逐字**）：
 * - L101「遭一次刺激：E += 该刺激强度（叫名字 > 「喂/嗨」 > 普通说话）」；
 * - L102／L146「E ≥ 当前档门槛 ⇒ 跳一档（醒一层），E 归零」；
 * - L104「**「叫几次才醒」＝E 攒到门槛的次数**」；
 * - L137「**只给一个值**：`唤醒价值 ∈ [0,1]`」；L139「**只有睡着时才给这个值**」（醒着是六维，不给唤醒价值）。
 *
 * 口径（**本文件唯一一处**）：`E` 是**当前档**的累积能量，不是全局能量；
 * 达门槛 ⇒ **只降一档**（原话「跳一档」）且 `E` **归零**（超出部分**不结转**——原话「E 归零」）。
 * 门槛值一律**注入**（`awareness.wake_energy_thresholds`），本件**没有默认值、没有占位数值**。
 */

/** 各档的唤醒能量门槛（**注入**，见 `awareness.wake_energy_thresholds`；只有入睡档 4–6 用得上）。 */
export type WakeEnergyThresholds = Readonly<Partial<Record<AwarenessBand, number>>>;

/** 一次刺激的输入：当前档 ＋ 已攒 E ＋ 评价层给的唤醒价值 ＋ 门槛表。 */
export interface WakeEnergyInput {
  readonly band: AwarenessBand;
  readonly energy: number;
  /** 评价层的**唤醒价值** `v ∈ [0,1]`（L137）。 */
  readonly value: number;
  readonly thresholds: WakeEnergyThresholds;
}

/** 一次跃迁的读数。 */
export interface WakeEnergyStep {
  /** 跃迁后的档位（跳了 ⇒ 档号 −1；醒来档 4 再跳一次 ⇒ 3，即「醒着」）。 */
  readonly band: AwarenessBand;
  /** 跃迁后的累积能量（跳了 ⇒ 0）。 */
  readonly energy: number;
  /** 本轮是否**跳档**（恰跳一档）。 */
  readonly jumped: boolean;
  /** 本轮用的门槛（读数／排错用；＝ `thresholds[band]`）。 */
  readonly threshold: number;
}

/** 取某档门槛：缺项／非正有限数 ⇒ **抛**（不补默认值）。 */
export function wakeEnergyThreshold(thresholds: WakeEnergyThresholds, band: AwarenessBand): number {
  if (!isAwarenessBand(band)) throw new Error(`未知档位：${String(band)}（L53–L60 只有 1–6）`);
  const raw = thresholds[band];
  if (!isNum(raw) || !(raw > 0)) {
    throw new Error(
      `档 ${String(band)} 的唤醒能量门槛未注入或不是正有限数：${String(raw)}` +
        `（数值未载，spec-clarity L102／L146；登记见 awareness.wake_energy_thresholds）`,
    );
  }
  return raw;
}

/**
 * **E 累积跃迁**（L101–L102／L145–L146）：
 * `E += v`；`E ≥ thresholds[band]` ⇒ 档号 −1、`E = 0`（**归零、不结转**），否则 `E` 只加不跳。
 *
 * 失败面（**抛**，逐条具名）：档号不认识；档 1–3 传 E（醒着不给唤醒价值，L139）；
 * `energy` 非有限或 < 0；`value` 非有限或 ∉ [0,1]（L137）；门槛缺项／非正。
 */
export function wakeEnergyStep(input: WakeEnergyInput): WakeEnergyStep {
  const { band, energy, value, thresholds } = input;
  if (!isAwarenessBand(band)) throw new Error(`未知档位：${String(band)}（L53–L60 只有 1–6）`);
  if (!isSleepingBand(band)) {
    throw new Error(
      `档 ${String(band)} 是**醒着**的档，评价层不给唤醒价值 E（spec-clarity L139「只有睡着时才给这个值」）`,
    );
  }
  if (!isNum(energy) || energy < 0) {
    throw new Error(`已攒 E 必须是非负有限数：${String(energy)}（L141–L147）`);
  }
  if (!isNum(value) || value < 0 || value > 1) {
    throw new Error(`唤醒价值必须落在 [0,1]：${String(value)}（L137）`);
  }
  const threshold = wakeEnergyThreshold(thresholds, band);
  const accumulated = energy + value;
  if (accumulated >= threshold) {
    return { band: (band - 1) as AwarenessBand, energy: 0, jumped: true, threshold };
  }
  return { band, energy: accumulated, jumped: false, threshold };
}

/* ═════════════ 八、醒后迟滞：三因子余量（§5·五·三 L106–L116） ═════════════
 *
 * 原话：L106「醒后迟滞（**不是**动力学里的「惯性」，同名不同物，须分名）」；L108「**余量不是常数**，按三个因子算」；
 * 三因子与方向（L112–L114，**只载方向、不载系数**）：
 * - 醒来方式：自然觉醒 ⇒ 余量**极小**、几分钟回满；被叫醒 ⇒ 余量**大**、恢复慢；
 * - 生物钟相位：被叫醒落在低谷 ⇒ **最大**、恢复最慢；
 * - 醒来前档位：从 6 档拉起 **≫** 从 4 档。
 *
 * 口径（**本文件唯一一处**）：三因子**相乘**同时作用于余量初值与地平线——
 * `initialResidual = baseInitialResidual · k_方式 · k_相位 · k_档位`，
 * `horizonSeconds = baseHorizonSeconds · k_方式 · k_相位 · k_档位`，`rateSeconds` 取注入基准；
 * 衰减式**不复制**：一律走既有 `inertiaResidual`（`hysteresisResidual` 是本件唯一的组合点）。
 * 系数与基准值全部**注入**（`awareness.hysteresis_factors`）；注入值若**与 L112–L114 的方向相反** ⇒ 抛。
 */

/** 醒来方式（L112）：`natural` ＝ 生物钟到点自然觉醒；`woken` ＝ 被叫醒。 */
export type WakeKind = 'natural' | 'woken';
/** 生物钟相位（L113）：`trough` ＝ 低谷；`non-trough` ＝ 非低谷。 */
export type CircadianPhase = 'trough' | 'non-trough';

/** 三因子各自的系数（**注入**；同名字段的次序由 L112–L114 的方向锁定）。 */
export interface HysteresisFactors {
  readonly wakeKindFactor: Readonly<Record<WakeKind, number>>;
  readonly phaseFactor: Readonly<Record<CircadianPhase, number>>;
  /** 醒来前档位只可能是睡着档（4／5／6）；从 4 档拉起最小、6 档最大（L114）。 */
  readonly bandBeforeFactor: Readonly<Record<4 | 5 | 6, number>>;
}

/** 迟滞参数：三因子系数 ＋ 两个基准量 ＋ 速率（**全部注入**，见 `awareness.hysteresis_factors`）。 */
export interface HysteresisParams extends HysteresisFactors {
  /** 基准余量初值（自然醒、非低谷、4 档那个角的值）。 */ readonly baseInitialResidual: number;
  /** 基准地平线（秒）；与余量同乘三因子（「恢复慢」＝地平线更长）。 */ readonly baseHorizonSeconds: number;
  /** 衰减速率（1/秒；`linear` 不用于计算但同样要求正有限，与 `InertiaParams` 一致）。 */ readonly rateSeconds: number;
}

/** 三因子输入（**缺一即抛**，不补中性因子）。 */
export interface HysteresisInput {
  readonly wakeKind: WakeKind;
  readonly circadianPhase: CircadianPhase;
  /** 醒来前档位；只能是入睡档 4／5／6（L114）。 */
  readonly bandBefore: AwarenessBand;
}

/** 迟滞规格：直接喂 `inertiaResidual` 的三项 ＋ 生效的三因子读数。 */
export interface HysteresisSpec {
  readonly initialResidual: number;
  readonly horizonSeconds: number;
  readonly rateSeconds: number;
  readonly factors: Readonly<Record<'wakeKind' | 'circadianPhase' | 'bandBefore', number>>;
}

/** 系数表：方向必须与 L112–L114 一致（`natural < woken`、`non-trough < trough`、`4 < 5 < 6`），且都为正有限数。 */
export function assertHysteresisParams(params: HysteresisParams): void {
  const { wakeKindFactor: kind, phaseFactor: phase, bandBeforeFactor: band } = params;
  if (kind === null || kind === undefined || phase === null || phase === undefined || band === null || band === undefined) {
    throw new Error('迟滞三因子系数表缺项（wakeKindFactor／phaseFactor／bandBeforeFactor 都要给，spec-clarity L108–L114）');
  }
  const entries: readonly [string, number | undefined][] = [
    ['wakeKindFactor.natural', kind.natural], ['wakeKindFactor.woken', kind.woken],
    ['phaseFactor.trough', phase.trough], ['phaseFactor.non-trough', phase['non-trough']],
    ['bandBeforeFactor.4', band[4]], ['bandBeforeFactor.5', band[5]], ['bandBeforeFactor.6', band[6]],
  ];
  for (const [name, value] of entries) {
    if (!isNum(value) || !(value > 0)) {
      throw new Error(`迟滞系数 ${name} 未注入或不是正有限数：${String(value)}（数值未载，spec-clarity L108–L114）`);
    }
  }
  if (!(kind.natural < kind.woken) || !(phase['non-trough'] < phase.trough) || !(band[4] < band[5]) || !(band[5] < band[6])) {
    throw new Error(
      '迟滞三因子的方向必须是：自然觉醒 < 被叫醒、非低谷 < 低谷、4 档 < 5 档 < 6 档（spec-clarity L112–L114）；' +
        `收到 natural=${String(kind.natural)} woken=${String(kind.woken)} non-trough=${String(phase['non-trough'])} ` +
        `trough=${String(phase.trough)} 4=${String(band[4])} 5=${String(band[5])} 6=${String(band[6])}`,
    );
  }
  if (!isNum(params.baseInitialResidual) || !(params.baseInitialResidual > 0)) {
    throw new Error(`迟滞基准余量必须是正有限数：${String(params.baseInitialResidual)}（数值未载，spec-clarity L88–L89／L108）`);
  }
  if (!isNum(params.baseHorizonSeconds) || !(params.baseHorizonSeconds > 0)) {
    throw new Error(`迟滞基准地平线必须是正有限秒数：${String(params.baseHorizonSeconds)}（数值未载，spec-clarity L108–L114）`);
  }
  if (!isNum(params.rateSeconds) || !(params.rateSeconds > 0)) {
    throw new Error(`迟滞衰减速率必须是正有限数：${String(params.rateSeconds)}（数值未载，spec-clarity L88–L89）`);
  }
}

/**
 * **三因子 ⇒ 迟滞规格**（L108「余量不是常数，按三个因子算」）。
 * 单调性由 `assertHysteresisParams` 的方向校验保证：`natural < woken`、`trough > non-trough`、`6 > 5 > 4`。
 */
export function hysteresisOf(input: HysteresisInput, params: HysteresisParams): HysteresisSpec {
  assertHysteresisParams(params);
  const { wakeKind, circadianPhase, bandBefore } = input;
  if (wakeKind !== 'natural' && wakeKind !== 'woken') {
    throw new Error(`未知的醒来方式：${String(wakeKind)}（只有 natural／woken，spec-clarity L112）`);
  }
  if (circadianPhase !== 'trough' && circadianPhase !== 'non-trough') {
    throw new Error(`未知的生物钟相位：${String(circadianPhase)}（只有 trough／non-trough，spec-clarity L113）`);
  }
  if (bandBefore !== 4 && bandBefore !== 5 && bandBefore !== 6) {
    throw new Error(`醒来前档位只能是入睡档 4／5／6：${String(bandBefore)}（spec-clarity L114「从 6 档拉起 ≫ 从 4 档」）`);
  }
  const k = params.wakeKindFactor[wakeKind];
  const p = params.phaseFactor[circadianPhase];
  const b = params.bandBeforeFactor[bandBefore];
  const scale = k * p * b;
  if (!isNum(scale) || !(scale > 0)) {
    throw new Error(`三因子乘积不是正有限数：${String(scale)}`);
  }
  return {
    initialResidual: params.baseInitialResidual * scale,
    horizonSeconds: params.baseHorizonSeconds * scale,
    rateSeconds: params.rateSeconds,
    factors: { wakeKind: k, circadianPhase: p, bandBefore: b },
  };
}

/**
 * **迟滞余量**（L106–L116 ＋ L88–L89）：本件**唯一**把三因子规格接到既有衰减式的地方——
 * 不复制衰减式，直接调 `inertiaResidual`（形状仍由调用方注入：L88–L89 只载「单调衰减」，形状未载）。
 */
export function hysteresisResidual(spec: HysteresisSpec, shape: InertiaShape, awakenedSeconds: number): number {
  return inertiaResidual({
    shape,
    initialResidual: spec.initialResidual,
    rateSeconds: spec.rateSeconds,
    horizonSeconds: spec.horizonSeconds,
    awakenedSeconds,
  });
}
