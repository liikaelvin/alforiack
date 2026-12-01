/**
 * core/catchup/types.ts —— **补演器**的形状面（`DECISIONS #59`／`#60`）
 *
 * ## 口径（所有者定稿，逐字见 `team/DECISIONS-xinyun.md`）
 * - #59「时间轴驱动。t1 的时候出发过一次，到下一次 t2，中间不是跳过了，而是**快速捋过来**的。
 *   有的地方可以用**时间差直接算**，但是有的**动作要补上**。」
 * - #60「补演我再强调一遍，是**事后诸葛亮**。冬眠是后面才知道的。」
 * - #60「空闲的时候，软件开着，还有自动化任务能够触发事件。是有东西在更新的。但是关闭软件，我们无从下手。」
 *
 * ## 本件的三条划分（与 #59 ①②／#60 一一对应）
 * 1. **时刻**（`CatchUpMoment`）＝ `(t1, t2]` 里「该发生的时刻」，按时间升序排；
 * 2. **连续量**（`ContinuousReading`）＝ 按 `Δt` **闭式一次算**（不逐步迭代、不积累舍入）；
 * 3. **离散动作**（`CatchUpActionRow`）＝ 按时间顺序**逐个补执行**（复用既有处理器，不新造第二套）。
 *
 * ## 数值纪律
 * 本文件只有类型与结构量（时刻顺序表），**没有一处可调数值**：切换点、速率、曲线、窗口天数、
 * 阈值一律由调用方经 {@link CatchUpState}／`app/data/lifecycle-params.json` 给（本件不填默认值）。
 */

import type { DiscretizationVariant } from '../../types/numeric.js';
import type { ForgettingCurve } from '../numeric/mem-approved.js';

/**
 * 「该发生的时刻」的**五种**（#59 ① 四类：作息边界／时段边界／期待到期／睡眠巩固；
 * 作息边界按「睡／醒来」拆成两条 ⇒ 五行）。顺序＝同一时刻内的固定先后（见 {@link MOMENT_KIND_ORDER}）。
 */
export const MOMENT_KINDS = ['作息醒来', '时段边界', '期待到期', '作息入睡', '睡眠巩固'] as const;

/** 时刻种类（字面量联合，防 `string` 宽化）。 */
export type MomentKind = (typeof MOMENT_KINDS)[number];

/**
 * **同一时刻内的固定先后**（结构量，不是可调数值）：
 * 醒来 ⇒ 时段边界 ⇒ 期待到期 ⇒ 入睡 ⇒ 睡眠巩固（巩固只能发生在醒来之后，见 #57／#58「醒来那一刻整理」）。
 * 有它，「顺序」才与枚举顺序、插入顺序无关 ⇒ 幂等（`#59`「补演顺序＝时间顺序」）。
 */
export const MOMENT_KIND_ORDER: Readonly<Record<MomentKind, number>> = Object.freeze({
  作息醒来: 0,
  时段边界: 1,
  期待到期: 2,
  作息入睡: 3,
  睡眠巩固: 4,
});

/**
 * 〔B-25／`DECISIONS #62`〕**内容闸的两种结论**：
 * - `executed`：有该处理的内容 ⇒ 执行（算一轮，结果留存）；
 * - `noop`：**没有内容 ⇒ 不做**，只进计数读数（不写摘要、不写轮档、不进界面痕迹）。
 */
export const GATE_VERDICTS = ['executed', 'noop'] as const;

/** 闸结论。 */
export type GateVerdict = (typeof GATE_VERDICTS)[number];

/**
 * **痕迹等级**（一个动作最多允许落下什么）：
 * - `none`：不留痕（`noop` 恒为此值——结构性保证，见 `run.ts`）；
 * - `log`：仅日志级（「作息／时段记账」＝打点本身，不产生痕迹）；
 * - `trace`：可落痕（摘要／轮档／界面，按下游有没有对应写口）。
 */
export const TRACE_CLASSES = ['none', 'log', 'trace'] as const;

/** 痕迹等级。 */
export type TraceClass = (typeof TRACE_CLASSES)[number];

/** 一个「该发生的时刻」（补演清单的一行）。`at`＝epoch 秒（与 t1／t2 同一把尺）。 */
export interface CatchUpMoment {
  readonly at: number;
  readonly kind: MomentKind;
  /** 归属者：期待 id／时段名／`null`（作息与巩固没有外部 id）。只作留档，不参与判定。 */
  readonly ref: string | null;
  /** 一句人话（能照着复算）。 */
  readonly detail: string;
}

/**
 * **作息**：她的清醒区间＝用户使用时段（#59「她的清醒区间＝用户的使用时段」）。
 * 本地整点、左闭右开；`wakeHour > sleepHour` ⇒ 跨午夜（清醒区间绕着 24 点走）。
 */
export interface WakeWindow {
  readonly wakeHour: number;
  readonly sleepHour: number;
}

/**
 * 一条待兑现的期待（**逐字对齐** `core/subconscious/model.ts:Expectation`，六字段一个不少）——
 * 这样「期待到期」的处理器可以直接把它交给既有的 `expectation-relapse.ts:judgeRelapse`，
 * 不必在本件另造一个投影。
 */
export interface CatchUpExpectation {
  readonly id: string;
  readonly eventId: string;
  readonly topicId: string | null;
  readonly text: string;
  readonly sentenceIds: readonly string[];
  readonly at: number;
}

/**
 * **情绪衰减的闭式输入**（复用 `core/numeric/decay.ts:decayCurveClosedForm`，本件不自拟第二条衰减）。
 * `deviations`＝**t1 时刻**各维偏移 `d = 当前值 − 静息值`；`resting`＝各维静息值；
 * `rates`＝各维速率（未定的维度一律不传数值，其条目写 `null` ⇒ 该维 `undetermined`，不补 0）。
 */
export interface EmotionDecayInput {
  readonly deviations: Readonly<Record<string, number>>;
  readonly resting: Readonly<Record<string, number>>;
  readonly rates: Readonly<Record<string, number | null | undefined>>;
  /**
   * 「`Δt` 折成多少步」的换算（秒／步）。`decay.ts` 明写「速率 ↔ 真实时间的换算依据**未取得**」
   * ⇒ 该换算**由调用方给**，本件**不发明**（缺／非正 ⇒ 抛）。
   */
  readonly stepSeconds: number;
  /** 离散化写法（`decay.ts`：两种都实现，**不自选一个当默认**）⇒ 必须显式选。 */
  readonly variant: DiscretizationVariant;
}

/** 闭式连续量的全部输入（缺哪一路 ⇒ 那一路 `undetermined` ＋ gap，不按 0 顶）。 */
export interface ContinuousInputs {
  readonly emotion: EmotionDecayInput;
  /** 遗忘曲线三参（`mem.forgetting_curve`；复用 `forgettingByCurve`）。 */
  readonly forgettingCurve: ForgettingCurve;
  /**
   * 觉醒度里**唯一与 `Δt` 有关**的那一项（睡眠惯性余量，`numeric/awareness.ts:inertiaResidual`）。
   * `主体`／`偏移` 是当场定值，与 `Δt` 无关 ⇒ 不在本件复算（读数里登记为 gap）。
   */
  readonly awarenessInertia: {
    readonly initialResidual: number;
    readonly horizonSeconds: number;
    readonly rateSeconds: number;
    readonly shape: 'linear' | 'exponential';
    /** t1 时刻的「已醒秒数」。 */
    readonly awakenedSecondsAtT1: number;
  };
  /** 沉淀窗口天数（`settle-map.json` 的 `windowDays`；由调用方给，本件不读盘）。 */
  readonly sedimentWindowDays: number;
  /** 时区偏移（整数小时；`世界系统.md` L517「默认 UTC+8」由调用方给）。 */
  readonly utcOffsetHours: number;
}

/** 补演器的输入状态（**t1 时刻的样子**；本件不读盘、不读钟）。 */
export interface CatchUpState {
  /**
   * 作息（清醒区间）。`null` ⇒ **没有统计依据**（在场样本不够）⇒ 不排作息边界，
   * 只在读数 `gaps` 里如实写「作息无依据」——**不按 24 小时猜一张作息表**。
   */
  readonly wake: WakeWindow | null;
  readonly expectations: readonly CatchUpExpectation[];
  readonly continuous: ContinuousInputs;
  /** 已补演过的 `(t1, t2]` 幂等键（只追加；重跑**不改产物**，只在读数里报 `alreadyApplied`）。 */
  readonly applied?: readonly string[];
  /** 时段内对话轮数（喂 `shouldTidyAtDaypartEnd` 的第三条前置）；缺 ⇒ 0（该动作按「轮数不够」如实记）。 */
  readonly daypartTurns?: number;
  /** 最后一次在场时刻（epoch 秒；喂时段整理的「空闲 ≥ 15 min」等号左边）；缺 ⇒ t1。 */
  readonly lastSeenAt?: number | null;
  /**
   * 〔B-25〕**未整理的对话轮数**（内容闸「时段整理／睡眠巩固」的判据左边之一）；缺 ⇒ 0（＝没有内容）。
   * 与 `daypartTurns` **口径不同**：那个是该时段内发生过几轮（喂既有整理三前置），这个是**还没被整理掉的**几轮。
   */
  readonly pendingTurns?: number;
  /** 〔B-25〕**未整理的事件条数**（同上，另一路来源）；缺 ⇒ 0。 */
  readonly pendingEvents?: number;
  /**
   * 〔B-25〕内容闸门槛（`app/data/lifecycle-params.json:catchupContentMinItems` 的注入面）。
   * 不注入 ⇒ 用 `content.ts:CONTENT_MIN_ITEMS` 镜像值，并在读数里写明用的是哪一个（不静默）。
   */
  readonly contentPolicy?: ContentPolicy;
}

/** 〔B-25〕内容闸门槛的注入面（唯一数值；缺 ⇒ `content.ts:CONTENT_MIN_ITEMS` 镜像）。 */
export interface ContentPolicy {
  readonly minItems: number;
}

/** 〔B-25〕一个 `noop` 检查点的原文（读数 ③ 直接贴它：每个点标 noop／executed）。 */
export interface CatchUpNoopRow {
  readonly at: number;
  readonly kind: MomentKind;
  readonly ref: string | null;
  readonly action: string | null;
  readonly content: number;
  readonly minItems: number;
  readonly why: string;
}

/** 〔B-25〕内容闸的计数读数（**只进计数**：它本身不是痕迹，不进界面、不写轮档）。 */
export interface CatchUpGateReading {
  readonly executed: number;
  readonly noop: number;
  readonly byKind: Readonly<Record<MomentKind, { readonly executed: number; readonly noop: number }>>;
  /** 整理**执行**次数（`时段边界` 且过闸且既有三前置判「该整理」）。 */
  readonly tidyCount: number;
  /**
   * 三类痕迹的条数（**只统计过闸的 `executed` 行**；`noop` 行结构性为 0）：
   * - `summary`：会落摘要的动作条数（过闸且既有处理器判 `applied`）；
   * - `roundRecord`：**结构性 0** —— 补演器没有写轮档口（轮档由 `main.io.writeTurn` 落，本件只交信号名）；
   * - `interface`：会进界面的条数（过闸、痕迹等级 `trace`、且真的交出了信号 `signal≠null`）。
   */
  readonly traces: {
    readonly summary: number;
    readonly roundRecord: number;
    readonly interface: number;
  };
  /** 每个 `noop` 点的原文（③ 的读数；**不写摘要、不写轮档、不进界面**）。 */
  readonly noopRows: readonly CatchUpNoopRow[];
  /** 闸读数的注记（用了哪个门槛、缺注入了什么——不静默）。 */
  readonly notes: readonly string[];
}


/** 一个离散动作的执行读数（`applied=false` 时 `detail` 必须写清**为什么没做**，不许静默跳过）。 */
export interface ActionOutcome {
  readonly applied: boolean;
  readonly detail: string;
  /** 这一次动作产出的条数（产物条数；`applied=false` ⇒ 0）。 */
  readonly produced: number;
  /** 这个动作**转发／排给**下游的信号名（不给 ⇒ 空；本件不自己发明信号名）。 */
  readonly signal: string | null;
}

/** 补演清单里的一行（＝一个补上的时刻 ＋ 它补执行的动作 ＋ 产物条数）。 */
export interface CatchUpActionRow {
  readonly at: number;
  readonly kind: MomentKind;
  readonly ref: string | null;
  readonly handler: string;
  /** 〔B-25〕内容闸结论：`noop` ⇒ **处理器根本没被调用**（不是「调用了但判 false」）。 */
  readonly gate: GateVerdict;
  /** 〔B-25〕闸理由（带内容条数与门槛，能照着复算）。 */
  readonly gateWhy: string;
  /** 〔B-25〕痕迹等级：`noop` 恒 `'none'`；作息记账恒 `'log'`。 */
  readonly trace: TraceClass;
  readonly outcome: ActionOutcome;
}

/** 连续量的读数（**一次闭式算出来的**；每项都写清它是怎么算的）。 */
export interface ContinuousReading {
  /** 补演跨度（秒）＝`t2 − t1`。 */
  readonly elapsedSeconds: number;
  /** `Δt` 折成的步数（＝`floor(elapsedSeconds / stepSeconds)`；`decay.ts` 的换算由调用方给）。 */
  readonly steps: number;
  /** 各维衰减后的**偏移**（`undetermined` 的维度不出现，并列在 `undeterminedDims`）。 */
  readonly emotionDeviation: Readonly<Record<string, number>>;
  /** 各维衰减后的**情绪值**（＝静息 ＋ 偏移）。 */
  readonly emotion: Readonly<Record<string, number>>;
  readonly undeterminedDims: readonly string[];
  /** 遗忘度（0–100）与保留率。 */
  readonly forgetting: number;
  readonly retention: number;
  /** 睡眠惯性余量（`inertiaResidual`，是 `Δt` 的闭式函数）。 */
  readonly awarenessInertiaResidual: number;
  readonly awarenessAwakenedSeconds: number;
  /** 沉淀十维占用（情绪 × 秒）＋ 占比（复用 `occupancyOf`／`sharesOf`；`exactSum` 求和）。 */
  readonly sedimentOccupancy: Readonly<Record<string, number>>;
  readonly sedimentShares: Readonly<Record<string, number>>;
  readonly sedimentEmpty: boolean;
  readonly sedimentSampleCount: number;
  readonly gaps: readonly string[];
}

/** 补演的完整产物（＝「事后诸葛亮」的那一份清单）。 */
export interface CatchUpResult {
  /** `(t1, t2]` 的两端（epoch 秒）。 */
  readonly from: number;
  readonly to: number;
  /** 枚举出来的**全部**该发生的时刻（时间升序，同刻按 {@link MOMENT_KIND_ORDER}）。 */
  readonly moments: readonly CatchUpMoment[];
  /** 按时间顺序补执行的清单（`moments` 的每一行都在这里有对应行——**不许跳过而不记账**）。 */
  readonly actions: readonly CatchUpActionRow[];
  /** 〔B-25〕内容闸的计数读数（noop 只进这里；`noopRows` 是①③的原始读数）。 */
  readonly gate: CatchUpGateReading;
  readonly continuous: ContinuousReading;
  /** 幂等键（`catchup:<t1>:<t2>`）。 */
  readonly key: string;
  /** 这次是不是重跑（`state.applied` 里已有该键）——**只作读数，不进指纹**。 */
  readonly alreadyApplied: boolean;
  /** 产物指纹（同一 `(t1,t2)` ＋ 同一状态 ⇒ 逐位同指纹）。 */
  readonly fingerprint: string;
  readonly gaps: readonly string[];
}
