/**
 * adapters/window-readings.ts —— **窗口统计的接线与实读**（R50 ②）
 *
 * ## 病根（R49 结论，逐条给行号）
 * `computeWindowStats`（`core/numeric/window-stats.ts:222`）在 `/turn` 上**恒 `undetermined`**：
 * 四根判定线在 `adapters/turn-feed.ts:138` 一律传 `null` ⇒ 任何一个量都出不来。
 * 而且它**整块全有或全无**（`:231` 任一维任一量未定 ⇒ 整体未定）⇒ 连「已经能算的量」也看不到。
 *
 * ## 本件做两件事（都不写新算式）
 * 1. **样本从哪来**：断面 `character.windowHistory`（每轮 `/turn` 末追加一条
 *    `{roundIndex, atEpochSeconds, values}`，写者＝`adapters/ui-api.ts:runTurnRound`）。**不新造数**：
 *    `values` 就是这一轮断面里 `character.emotion` 的十维当前值。
 * 2. **四量各自出读数**：逐维分别调**既有** `winMean`／`winFreq`／`winPeak`／`winRecovery`
 *    （`core/numeric/window-stats.ts:90,102,131,145`），**一个式子都不重写**；
 *    每个量给 `status:'resolved'|'undetermined'`＋`perDim`＋**卡在哪根线**（`blockedBy`）。
 *
 * ## 判定读法（`感情更新机制.md` §四 补注，逐字）
 * - **「持续偏高」读 `win_mean`／`win_freq`**（`L274–275`）⇒ 本件把它落成 {@link WindowReadings.sustainedHigh}：
 *   `win_mean` 有值（本件算得出），`win_freq` 缺「某水平」线 ⇒ **整个读法 `undetermined`**，并点名缺哪根线；
 * - **「未被安抚」读 `win_peak` 出现且 `win_recovery` 不成立**（`L275`）⇒ 落成 {@link WindowReadings.unsoothed}：
 *   `win_peak` 的**出现**不读线（有值即出现，`window-drift.ts:42-51` 同一读法）；`win_recovery` 缺
 *   「低位」与「峰值后多少轮内回落」两根线 ⇒ **整个读法 `undetermined`**，并点名缺哪两根线。
 *
 * ## 数值纪律（与 core 同口径）
 * - **不补线**：`freqLevelByDim`／`trendEpsilon`／`recoveryLowBand`／`recoveryRounds` 与 `WindowLevels`
 *   全部照调用方给（产品侧现在**都是 `null`**：`参数清单.md` L170「形状有了，判定的线还没有」）；
 *   缺 ⇒ `undetermined` ＋ 原因为**既有的那句**（core 抛出、本件原样上抛，不改写）。
 * - **缺省不是 0**：窗口里没有样本 ⇒ 四量全部 `undetermined`（`window-stats.ts:56` 的同一句）。
 * - `parameters.json` 里 `addr_threshold_anx`／`addr_threshold_avo` 两行**无值**（只有区间，
 *   `app/data/parameters.json` #7／#8）⇒ 本件**不填**、也不拿它们当窗口的判定线（它们属表达层 E3 的来路，
 *   与窗口统计不是一组线）。
 */
import { selectWindow, winFreq, winMean, winPeak, winRecovery, WINDOW_DIMENSIONS } from '../core/numeric/window-stats.js';
import { windowVerdictsOf, WINDOW_LINE_LEVEL_NOTE } from '../core/numeric/window-lines.js';
import type { WindowDimVerdict, WindowLineSet, WindowLineSetReadings, WindowVerdictState } from '../core/numeric/window-lines.js';
import { untidiedSamples, type TidyBoundary } from './window-boundary.js';
import type { WindowConfig, WindowLevels, WindowSample } from '../types/emotion.js';
import type { Resolved } from '../types/numeric.js';

/** 读数里回显「出现线」口径时用的短句（全文在 `core/numeric/window-lines.ts:WINDOW_LINE_LEVEL_NOTE`）。 */
const WINDOW_LINE_LEVEL_NOTE_SHORT = '出现线＝该维静息值＋该人格该维的趋势死区（〔R73〕乙＋〔R74〕逐人逐维｜团队构造·待确认）';

/** 断面里窗口历史的键（`character.windowHistory`；每轮追加一条）。 */
export const WINDOW_HISTORY_KEY = 'windowHistory';
/**
 * 历史最多留多少条。**不是新口径**：轮档目录本来就是「留 50 轮」（`adapters/turn-assembly.ts` 的既有先例
 * `app/runtime/turns/<turn>.json` 只留最近 50 轮），窗口 N 只取 20–30 轮（`参数清单.md` L167）⇒ 50 够用。
 */
export const WINDOW_HISTORY_MAX = 50;

/** 四个量的名字（照资产原名；本件不引 `win_trend`：R50 ② 只要求四量，趋势那根线仍缺）。 */
export const WINDOW_QUANTITIES = ['win_mean', 'win_freq', 'win_peak', 'win_recovery'] as const;
export type WindowQuantityId = (typeof WINDOW_QUANTITIES)[number];

/** 一个量在一次窗口里的读数：逐维 ＋ 汇总（任一维未定 ⇒ 本量未定，原因逐条带出）。 */
export interface QuantityReading {
  readonly id: WindowQuantityId;
  readonly status: 'resolved' | 'undetermined';
  readonly perDim: Readonly<Record<string, { readonly status: 'resolved' | 'undetermined'; readonly value?: number | boolean; readonly reason?: string }>>;
  /** 已算出的维（`status:'resolved'` 的维→值；**先把已能算的摆出来**）。 */
  readonly values: Readonly<Record<string, number | boolean>>;
  /** 未定的维→原因（原样上抛 core 的那句话）。 */
  readonly reasons: Readonly<Record<string, string>>;
  /** 卡在哪根线（从原因里认出来的线名；没有线问题则为空数组）。 */
  readonly blockedBy: readonly string[];
}

/** 一段窗口的实读（本件交给 `/turn` 读数块的全部内容）。 */
export interface WindowReadings {
  /** 样本来源：`snapshot.character.windowHistory`。 */
  readonly source: string;
  /** 断面里一共有几条历史。 */
  readonly storedSamples: number;
  /** 〔R58〕切出来给窗口的「未整理段」有几条（＝上一次整理之后的轮次）。 */
  readonly untidiedSamples: number;
  /** 进本次统计的样本数（窗口截取后）。 */
  readonly windowSamples: number;
  /** 〔R58〕本次用的整理边界（`character.lastTidyAt`）；一次都没整理过 ⇒ `null`。 */
  readonly tidyBoundary: { readonly at: number; readonly atEpochSeconds: number; readonly daypartKey: string } | null;
  /** 窗口边界怎么定的（〔R58〕未整理段 ⇒ `上次整理之后`；没有边界 ⇒ 全部样本）。 */
  readonly boundary: string;
  readonly window: { readonly windowRounds: number | null; readonly windowHours: number };
  /** 四条判定线的现状（**全部照实**：没给就是 `null`，不补）。 */
  readonly lines: Readonly<Record<string, string>>;
  /**
   * 〔R62〕**四根线＝四个函数的实读**（`core/numeric/window-lines.ts`）：给了才出现。
   * 没给（旧调用点／缺人格参数）⇒ `null` ⇒ 四量照旧 `undetermined`（缺参数报缺，不按 0 顶）。
   */
  readonly windowLines: WindowLineSetReadings | null;
  /**
   * 〔R62〕**逐维两个条件的实判**（「持续偏高」＋「未被安抚」⇒`pushed`）。没给线 ⇒ `null`。
   * 注意：这不是改读法——读法与算式仍在既有 `winMean`／`winFreq`／`winPeak`／`winRecovery` 里；
   * 本格只把「过没过线」这一句按维写出来。
   */
  readonly verdicts: readonly WindowDimVerdict[] | null;
  readonly quantities: readonly QuantityReading[];
  /** 「持续偏高」读法（`win_mean`／`win_freq`）。〔R74〕`judgement` 三态：缺该维死区 ⇒ `'不可判'`。 */
  readonly sustainedHigh: { readonly status: 'resolved' | 'undetermined'; readonly judgement: WindowVerdictState; readonly reason: string | null };
  /** 「未被安抚」读法（`win_peak` 出现 且 `win_recovery` 不成立）。 */
  readonly unsoothed: { readonly status: 'resolved' | 'undetermined'; readonly reason: string | null; readonly peakPresent: Readonly<Record<string, boolean>> };
  /** `win_trend` 没算的理由（R50 ② 不在四量内；死区那颗线仍缺）。 */
  readonly trendNote: string;
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * 读断面里的窗口历史（`character.windowHistory`）。
 * - 没有这个块（旧断面／还没跑过一轮）⇒ `[]`（**不是错误**：窗口里没样本 ⇒ 四量未定，那是正确读数）；
 * - 有块但形状坏 ⇒ **抛并点名**（坏块不静默变成「没有样本」）。
 */
export function readWindowHistory(snapshotRaw: Record<string, unknown> | null): readonly WindowSample[] {
  if (snapshotRaw === null) return [];
  const character = snapshotRaw['character'];
  if (!isRecord(character)) return [];
  const raw = character[WINDOW_HISTORY_KEY];
  if (raw === undefined) return [];
  if (!Array.isArray(raw)) throw new Error(`[window-readings] 断面 character.${WINDOW_HISTORY_KEY} 不是数组（坏块不静默当「没有样本」）`);
  return raw.map((entry, index) => {
    if (!isRecord(entry)) throw new Error(`[window-readings] character.${WINDOW_HISTORY_KEY}[${String(index)}] 不是对象`);
    const roundIndex = entry['roundIndex'];
    const at = entry['atEpochSeconds'];
    if (typeof roundIndex !== 'number' || !Number.isFinite(roundIndex)) throw new Error(`[window-readings] character.${WINDOW_HISTORY_KEY}[${String(index)}].roundIndex 不是有限数`);
    if (typeof at !== 'number' || !Number.isFinite(at)) throw new Error(`[window-readings] character.${WINDOW_HISTORY_KEY}[${String(index)}].atEpochSeconds 不是有限数`);
    const values = entry['values'];
    if (!isRecord(values)) throw new Error(`[window-readings] character.${WINDOW_HISTORY_KEY}[${String(index)}].values 不是对象`);
    const out: Record<string, number> = {};
    for (const [dim, value] of Object.entries(values)) {
      if (typeof value !== 'number' || !Number.isFinite(value)) throw new Error(`[window-readings] character.${WINDOW_HISTORY_KEY}[${String(index)}].values.${dim} 不是有限数（不拿 0 顶）`);
      out[dim] = value;
    }
    return { roundIndex, atEpochSeconds: at, values: out };
  });
}

/** 追加一条样本（**只追加**；超过 {@link WINDOW_HISTORY_MAX} 从最旧的裁掉）。 */
export function appendWindowSample(history: readonly WindowSample[], sample: WindowSample): readonly WindowSample[] {
  const next = [...history, sample];
  return next.length <= WINDOW_HISTORY_MAX ? next : next.slice(next.length - WINDOW_HISTORY_MAX);
}

/** 从一句 core 的原因里认出「卡在哪根线」（只认已登记的那几个名字，不猜别的）。 */
const LINE_NAMES: readonly { readonly needle: string; readonly line: string }[] = [
  // core 的原句是中文（`window-stats.ts:103` 抛的是「窗口频率 win_freq 的「某水平」……」），不认配置键名。
  { needle: '「某水平」', line: 'win_freq 的「某水平」（freqLevelByDim，参数清单 L170 未载）' },
  { needle: 'win_recovery 的「低位」', line: 'win_recovery 的「低位」（recoveryLowBand，参数清单 L170 未载）' },
  { needle: 'win_recovery 的「峰值后多少轮内回落」', line: 'win_recovery 的「峰值后多少轮内回落」（recoveryRounds，参数清单 L170 未载）' },
  { needle: 'win_trend 的升/降死区', line: 'win_trend 的升/降死区（trendEpsilon，参数清单 L170 未载）' },
  { needle: '窗口内没有样本', line: '样本（窗口里没有样本；不许用 0 顶）' },
];
function linesOf(reason: string): readonly string[] {
  return LINE_NAMES.filter((entry) => reason.includes(entry.needle)).map((entry) => entry.line);
}

type Cell = { readonly status: 'resolved' | 'undetermined'; readonly value?: number | boolean; readonly reason?: string };

/** 一个量：逐维调**既有**函数，汇总成 `QuantityReading`（不重写算式，只摊平结果）。 */
function quantityOf(
  id: WindowQuantityId,
  dims: readonly string[],
  compute: (dim: string) => Resolved<number | boolean>,
): QuantityReading {
  const perDim: Record<string, Cell> = {};
  const values: Record<string, number | boolean> = {};
  const reasons: Record<string, string> = {};
  const blocked: string[] = [];
  for (const dim of dims) {
    const result = compute(dim);
    if (result.status === 'resolved') {
      perDim[dim] = { status: 'resolved', value: result.value };
      values[dim] = result.value;
    } else {
      perDim[dim] = { status: 'undetermined', reason: result.reason };
      reasons[dim] = result.reason;
      for (const line of linesOf(result.reason)) if (!blocked.includes(line)) blocked.push(line);
    }
  }
  return { id, status: blocked.length === 0 && Object.keys(reasons).length === 0 ? 'resolved' : 'undetermined', perDim, values, reasons, blockedBy: blocked };
}

/**
 * **一段窗口的四量实读**（R50 ② 的 a）。
 *
 * @param samples 断面里的样本（已含本轮；空数组 ⇒ 四量全 `undetermined`，缺省不当 0）
 * @param config  `windowRounds`／`windowHours` 由调用方给；四根判定线照实传（产品现在是 `null`）
 */
export function windowQuantitiesOf(samples: readonly WindowSample[], config: WindowConfig): readonly QuantityReading[] {
  // 窗口截取只走既有 `selectWindow`（「最近 N 轮或 24 小时，取较长者」L114）：给了 N 才截，没给就整段（见 boundary）。
  const window = Number.isFinite(config.windowRounds) && config.windowRounds > 0 ? selectWindow(samples, config) : samples;
  const dims = WINDOW_DIMENSIONS;
  return [
    quantityOf('win_mean', dims, (dim) => winMean(window, dim)),
    quantityOf('win_freq', dims, (dim) => winFreq(window, dim, config.freqLevelByDim === null ? null : config.freqLevelByDim[dim])),
    quantityOf('win_peak', dims, (dim) => winPeak(window, dim)),
    // 〔R62〕③ 落点线逐维（`recoveryLowBandByDim`）优先；没有 ⇒ 与改前逐字相同（`config.recoveryLowBand`）。
    quantityOf('win_recovery', dims, (dim) => winRecovery(window, dim, config.recoveryLowBandByDim?.[dim] ?? config.recoveryLowBand, config.recoveryRounds)),
  ];
}

/**
 * **一次 `/turn` 的窗口读数**（R50 ② 的 b：判定读法照 §四 补注）。
 *
 * @param options.windowRounds 调用方给的 N；不给 ⇒ 以「断面里现有全部样本」为窗口，并在 `boundary` 里写明 N 未载
 * @param options.windowHours  缺省 24（`感情更新机制.md` L114 已载）
 * @param options.levels       `WindowLevels`（high／low 线）；产品现在没有 ⇒ `null` ⇒ 依赖线的读法未定
 */
export function windowReadingsOf(
  samples: readonly WindowSample[],
  options: {
    readonly windowRounds?: number | null;
    readonly windowHours?: number | null;
    readonly levels?: WindowLevels | null;
    /**
     * 〔R58〕**短期窗口的边界＝上一次整理的完成时刻**（`character.lastTidyAt`）。
     * 给了 ⇒ 进统计的样本**只取未整理段**（`untidiedSamples`），N 与 24 小时都不再截断
     * （`参数清单.md` #32 已标废止）；不给／`null` ⇒ 全部样本都是未整理段（一次都没整理过）。
     */
    readonly boundary?: TidyBoundary | null;
    /**
     * 〔R62〕**四根线**（`core/numeric/window-lines.ts:windowLineSetOf` 的产出）。
     * 给了 ⇒ `WindowConfig` 的三根线（`freqLevelByDim`／`trendEpsilon`／`recoveryRounds`）与逐维落点函数用它，
     * 四量与两条读法因此**第一次有值**；不给 ⇒ 与改前逐字相同（全 `null` ⇒ `undetermined`）。
     */
    readonly windowLines?: WindowLineSet | null;
  },
): WindowReadings {
  const boundary = options.boundary ?? null;
  const lineSet = options.windowLines ?? null;
  // 〔R58〕**取样处**：先把断面历史切成「未整理段」，再交给既有 `selectWindow`／四量 —— 四量算式一行未动。
  const segment = untidiedSamples(samples, boundary);
  const windowHours = typeof options.windowHours === 'number' && Number.isFinite(options.windowHours) && options.windowHours > 0 ? options.windowHours : 24;
  const windowRounds = typeof options.windowRounds === 'number' && Number.isFinite(options.windowRounds) && options.windowRounds > 0 ? options.windowRounds : null;
  const config: WindowConfig = {
    windowRounds: windowRounds ?? 0,
    windowHours,
    freqLevelByDim: lineSet === null ? null : lineSet.freqLevelByDim,
    trendEpsilon: lineSet === null ? null : lineSet.trendEpsilon,
    recoveryLowBand: null,
    recoveryRounds: lineSet === null ? null : lineSet.recoveryRounds,
    ...(lineSet === null ? {} : { recoveryLowBandByDim: lineSet.recoveryLowBandByDim }),
  };
  const view = windowRounds === null ? segment : selectWindow(segment, config);
  const quantities = windowQuantitiesOf(segment, config);
  const byId = (id: WindowQuantityId): QuantityReading => quantities.find((entry) => entry.id === id) as QuantityReading;
  const mean = byId('win_mean');
  const freq = byId('win_freq');
  const peak = byId('win_peak');
  const recovery = byId('win_recovery');
  // 〔R62〕**逐维两个条件的实判**（只在给了四根线时出现）：照 §二 把「过没过线」按维写出来，
  // 读法本身仍是既有四量函数判的（本格只组装，不重算）。
  const verdicts = lineSet === null
    ? null
    : windowVerdictsOf({
      dims: WINDOW_DIMENSIONS,
      freqLine: lineSet.readings.freqLine,
      freqLevelByDim: lineSet.freqLevelByDim,
      win_mean: mean.values as Readonly<Record<string, number>>,
      win_freq: freq.values as Readonly<Record<string, number>>,
      win_peak: peak.values as Readonly<Record<string, number>>,
      win_recovery: recovery.values as Readonly<Record<string, boolean>>,
      lowBandByDim: lineSet.recoveryLowBandByDim,
    });
  // 「持续偏高」＝ `win_mean` 与 `win_freq` 都过线（L274–275）：`win_mean` 有值但 high 线缺、`win_freq` 连「某水平」都缺。
  // 〔R74〕三态：没有四根线（＝没有这个人格的死区）⇒ **不可判**（明写，不按 0%/100% 顶）；
  // 有四根线但有维缺出现线 ⇒ 该维不可判，整条读法也记成不可判并点名是哪几维。
  const undecidableDims = verdicts === null ? [] : verdicts.filter((row) => row.sustainedHigh === null).map((row) => row.dim);
  const satisfiedDims = verdicts === null ? [] : verdicts.filter((row) => row.sustainedHigh === true).map((row) => row.dim);
  const sustainedJudgement: WindowVerdictState = lineSet === null || undecidableDims.length > 0
    ? '不可判'
    : satisfiedDims.length > 0 ? '成立' : '不成立';
  const undecidableReason = lineSet === null
    ? '「持续偏高」＝不可判：四根线一根都没有（缺这个人格的易感度／承诺／恢复速度／静息）⇒ 死区报缺，**不退回池化死区**（不按成立顶、也不按不成立顶）'
    : undecidableDims.length > 0
      ? `「持续偏高」＝不可判：这些维缺出现线（该维静息值＋逐人逐维死区）——${undecidableDims.join('／')}；缺就报缺，不退回池化死区`
      : null;
  const sustainedReason = undecidableReason !== null
    ? undecidableReason
    : freq.status === 'undetermined'
      ? `「持续偏高」读 win_mean／win_freq（感情更新机制.md L274–275）：win_mean ${mean.status === 'resolved' ? '已算出' : '未定'}，`
        + `win_freq 未定 —— 卡在 ${freq.blockedBy.join('；') || '（原因见 perDim）'}；另外 high 线（WindowLevels.high）产品侧也没有`
      : null;
  // 「未被安抚」＝ `win_peak` 出现（有值即出现，不读线）且 `win_recovery` 不成立（L275）。
  const peakPresent: Record<string, boolean> = {};
  for (const dim of WINDOW_DIMENSIONS) peakPresent[dim] = peak.perDim[dim]?.status === 'resolved';
  const unsoothedReason = recovery.status === 'undetermined'
    ? `「未被安抚」读 win_peak 出现且 win_recovery 不成立（L275）：win_peak ${peak.status === 'resolved' ? '出现（有值，不读线）' : '未出现／未定'}，`
      + `win_recovery 未定 —— 卡在 ${recovery.blockedBy.join('；') || '（原因见 perDim）'}`
    : null;
  return {
    source: 'snapshot.character.windowHistory（每轮 /turn 末追加一条：roundIndex／atEpochSeconds／character.emotion 十维）',
    storedSamples: samples.length,
    untidiedSamples: segment.length,
    windowSamples: view.length,
    tidyBoundary: boundary === null
      ? null
      : { at: boundary.at, atEpochSeconds: boundary.atEpochSeconds, daypartKey: boundary.daypartKey },
    boundary: boundary === null
      ? `没有整理边界（断面 character.lastTidyAt 缺）⇒ 全部 ${String(samples.length)} 条样本都算未整理段；`
        + `N（参数清单.md #32）与 24 小时已废止、不再截断（${windowRounds === null ? '调用方也没给 N' : `调用方给了 N=${String(windowRounds)}，本边界下不再生效`}）`
      : `未整理段＝上一次整理（${new Date(boundary.at).toISOString()}，时段 ${boundary.daypartKey}）之后的全部轮次：`
        + `断面共 ${String(samples.length)} 条样本，其中 ${String(segment.length)} 条未整理`
        + (windowRounds === null ? '' : `（N=${String(windowRounds)} 已废止、不再截断）`),
    window: { windowRounds, windowHours },
    lines: {
      freqLevelByDim: lineSet === null
        ? 'null（未载：参数清单.md L170；win_freq 需要它）'
        : `由 R62 的四根线给：${WINDOW_LINE_LEVEL_NOTE_SHORT}`,
      trendEpsilon: lineSet === null ? 'null（未载：参数清单.md L170；win_trend 需要它，本读数不含 win_trend）' : `由 ② 死区函数给：${String(lineSet.trendEpsilon)}（＝w0·(1−${String(lineSet.readings.deadbandSlope)}·易感度)，全段线性、无下界夹取；〔R76〕旧常数地板已由 deadbandSlope 接管、〔B-36〕从软件移除）`,
      deadbandByDim: lineSet === null
        ? 'null（未载：缺这个人格的易感度 ⇒ 死区报缺，不退回池化值）'
        : `由 ② 死区函数逐人逐维给（〔R74〕）：${Object.entries(lineSet.deadbandByDim).map(([dim, value]) => `${dim}=${String(value)}`).join('｜')}`,
      recoveryLowBand: lineSet === null ? 'null（未载：参数清单.md L170；win_recovery 需要它）' : `由 ③ 落点函数逐维给：静息 + α·(peak − 静息)，钳到 [静息, peak]`,
      recoveryRounds: lineSet === null ? 'null（未载：参数清单.md L170；win_recovery 需要它）' : `由 ④ 轮数函数给：${String(lineSet.recoveryRounds)} 轮（clamp 1–12）`,
      levels: options.levels === null || options.levels === undefined ? 'null（未载：WindowLevels.high／low；「偏高／低位」的线）' : '由调用方给',
      addr_threshold_anx: 'null（parameters.json #7 无值、只有区间）——**不是**窗口的判定线，本件不填、也不拿它顶',
      addr_threshold_avo: 'null（parameters.json #8 无值、只有区间）——同上',
    },
    windowLines: lineSet === null ? null : lineSet.readings,
    verdicts,
    quantities,
    sustainedHigh: { status: sustainedReason === null ? 'resolved' : 'undetermined', judgement: sustainedJudgement, reason: sustainedReason },
    unsoothed: { status: unsoothedReason === null ? 'resolved' : 'undetermined', reason: unsoothedReason, peakPresent },
    trendNote: lineSet === null
      ? 'win_trend 不在 R50 ② 的四量内：它的死区（trendEpsilon）仍未载（参数清单.md L170）⇒ 本读数不假装它算过'
      : `win_trend 的四量之外，但 ② 死区函数已给（${String(lineSet.trendEpsilon)}）；本读数仍不摊开 win_trend（R50 ② 四量口径未改）`,
  };
}
