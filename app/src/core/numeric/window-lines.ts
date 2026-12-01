/**
 * core/numeric/window-lines.ts —— **窗口四根判定线＝四个函数**（R62）
 *
 * ## 出处
 * - 形式：`team/spec-window-lines.md`（设计稿，**所有者已批**）§二 四根线；R62 简报 §一 给的形式＋四个边界补丁。
 * - 所有者新增裁定（R62）：「这个算作情感的短期抖动，而长期（就是成长）依靠核心记忆直接动基线。」
 *   ⇒ 四根线判出来的东西只进**抖动层**（`current`），永不动基线（`base`）；基线的守卫在 `./base-layer.ts`。
 * - 常量：`app/data/window-lines.json`（`_meta.status` 以「团队构造」开头；〔R71〕校准后＝「团队构造·待所有者确认（R71 校准）」）。**代码里没有这四个数**。
 *
 * ## 四个函数（自变量全部是既有人格参数与静息值；**不新增参数**）
 * ```
 * ① 频率线  freqLine(base,k)      = base · (1 − k · 承诺n)
 * ② 死区    trendDeadband(w0,k2)  = w0 · (1 − k2 · 易感度)    〔R76〕全段线性、**无下界夹取**
 * ③ 落点    lowBand(peak, 静息)   = clamp( 静息 + α · (peak − 静息) , [静息, peak] )
 * ④ 轮数    recoveryRounds(R0)    = clamp( round(R0 / 恢复速度) , 1, 12 )
 * ```
 *
 * ## 四个补丁（逐条钉住，各有边界读数）
 * - **补丁①（承诺为负 ⇒ 线往下走）**：`承诺n` 由**带符号的承诺**归一，`承诺n = (1 − 承诺)/2`：
 *   `承诺=−1 ⇒ 承诺n=1`（线最低＝更敏感）、`承诺=+1 ⇒ 承诺n=0`（线最高＝更容忍）。
 *   **不许把承诺截成 0**：截了以后负区间恒 `承诺n=0.5`，那一条「往下走」的分支就整条丢失。
 *   ⚠️ 登记一处**简报与设计稿的张力**：简报写 `(1 − k·承诺n)` 且「把 [−1,1] 归一到 [0,1]」——
 *   若按教科书的 `(承诺+1)/2` 归一，式子会变成「越认定关系线越低＝越敏感」，与 spec §二① 的
 *   一句话（「越认定这段关系，她越不肯把偶尔的冷落算成『经常』」）**和**补丁①（承诺为负⇒线往下走）
 *   **同时相反**。本件取唯一能同时满足这两句的归一方向 `(1 − 承诺)/2`，并把另一种读法的三点读数
 *   一并摆在 `_tmp/r62/functions.md`（不替所有者选，形状已定、方向留给裁定）。
 * - **补丁②（死区地板）——〔R76〕已 superseded、〔B-36〕已从软件移除**：原读法是「最窄不得低于常数地板
 *   `w0 × 旧地板比例`」。R75 查出这条**常数地板把高易感度一侧的死区值压平**（易感度 ≥ 0.888889 起恒等于地板），
 *   所有者 2026-11-20 批准「甲：地板随人变」⇒ 死区改由 `deadbandSlope`（k2）**全段线性**给出，clamp 一行不留。
 *   〔B-36，裁定见 `team/DECISIONS-xinyun.md` #74〕那个旧地板比例键与另一颗死区旧旋钮
 *   **已从数据件、加载器、读数里彻底删除**（不只是标 superseded）；值与原文沿革留档
 *   `archive/deprecated/window-lines-retired.json`，台账 L-36。
 *   易感度＝1 时新死区正好＝旧地板 0.024（两侧数字见 `app/reports/REVIEW-R76-floor-slope.md`）。
 * - **补丁③（落点钳制）**：钳到 `[静息, 峰值]`；`峰值 < 静息 ⇒ 落点＝静息`（不许低于静息）。
 * - **补丁④（轮数上下限）**：`1 – 12`；`恢复速度 → 0` ⇒ 取上限（不发散、不 NaN）。
 *
 * ## 与既有读法的关系（**既有读法不改**）
 * 本件**只产出线的值**；「持续偏高」＝`win_mean`／`win_freq` 过线、「未被安抚」＝`win_peak` 出现且
 * `recoveryRounds` 轮内没落进 `lowBand` 的读法一行未动（仍在 `window-readings.ts`／`window-stats.ts`）。
 *
 * ## 〔R74〕死区随人变（所有者裁定：「这个值不能打死。应该跟着人变吧」）
 * R73 落地的乙＝「出现线＝静息值 ＋ 死区」，但那次**试算**用的是**池化**死区（同一批样本算出的一个数
 * `0.0282`）。R74 把死区改成**逐人逐维**：
 * ```
 * deadband(dim, persona) = w0 · (1 − k2 · 易感度(persona))    ← 就是 ② 号函数 trendDeadbandOf，**不新造第二个**
 *                                                            （k2＝〔R76〕`deadbandSlope`；R76 之前那颗 k 旧旋钮已退役）
 * freqLevelByDim[dim]     = 静息值[dim] + deadband(dim, persona)
 * ```
 * - 易感度来源：`initParams.personaAxes.P1`（＝`per_volatility`，R68 供给；接线见 `adapters/window-lines-wire.ts`）；
 *   **缺就报缺**（`trendDeadbandOf` 抛并点名），**不退回池化值**。
 * - w0／k **仍是待所有者确认常量**（`app/data/window-lines.json`，`_meta.status`＝「团队构造…」）；
 *   本单只换「拿谁来弯」的人，**一个数都没改**。
 * - 两条通道（`win_mean` 与 `win_freq`）共用同一张逐维表（见 {@link windowVerdictsOf} 的 `level`）。
 * - 缺该维死区（人格参数没供上）⇒ 「持续偏高」判成 **`null`＝不可判**（{@link WINDOW_VERDICT_UNDECIDABLE}），
 *   既不按成立顶、也不按不成立顶。
 *
 * ## 〔R76〕地板随人变：`deadband = w0 · (1 − k2 · 易感度)`，k2 ＝ 数据件 `deadbandSlope`
 * 出处：`app/reports/REVIEW-R75-floor.md` 三方案判决取「甲」，所有者 2026-11-20 批准、判据是
 * 「保住最敏感档与今天同值」；所有者原话「好。接好线就行」。
 * - **改动只有一处**：② 号函数 {@link trendDeadbandOf} 从 `max( w0·(1−k·v), w0·floorRatio )` 换成
 *   `w0·(1 − k2·v)`。代数上等于「把 k 换成 k2 并删掉夹取」，所以死区是**一条直线**，中途不撞任何下限。
 * - **无第二个 clamp**：原先 `windowLineSetOf` 里为喂读数又把同一式抄了一遍（`deadbandFloored`），
 *   R76 一并删掉 —— 判定与读数现在都只认 {@link trendDeadbandOf} 这一个出口。
 * - **读数改名**：`deadbandFloored`（布尔「地板踢上了吗」）与 `trendDeadbandFloor` 在新形状下**恒假／不再是下界**，
 *   语义已不符 ⇒ 只留 `deadbandSlope`（现行 k2）；旧地板比例那颗对照读数〔B-36〕已随键一起删除（读数不再回显）。
 * - **旧键已删**〔B-36，裁定见 `team/DECISIONS-xinyun.md` #74〕：旧地板比例键与另一颗死区旧旋钮
 *   已从数据件 `constants`／`notes`／`_meta` 里删除，加载器不再校验它们、读数不再回显；
 *   值与原文沿革留档 `archive/deprecated/window-lines-retired.json`（台账 L-36）。
 *
 * ## 数值纪律
 * 自变量越界／非有限数 ⇒ **抛并点名**（不 clamp 成安静值、不按 0 顶）；常量文件缺项／非数 ⇒ 抛。
 */
import { readFileSync } from 'node:fs';
import { AFFECTION_DRIVERS } from './affection-impact.js';

/** 常量件路径（工作目录＝工作区根；与 `approved-values-stage3.json` 同一口径）。 */
export const WINDOW_LINES_FILE = 'app/data/window-lines.json';
/**
 * 数据件里 `_meta.status` 的**校准前**原文（历史值；读数里回显用，免得日后把构造值当定稿）。
 * 〔R71〕校准落盘后 `_meta.status` 改成 {@link WINDOW_LINES_STATUS_CALIBRATED}；本常量保留作对照。
 */
export const WINDOW_LINES_STATUS = '团队构造·待分布校准';
/** 〔R71〕校准后的 `_meta.status` 原文（仍然是「团队构造」，**不是**定稿）。 */
export const WINDOW_LINES_STATUS_CALIBRATED = '团队构造·待所有者确认（R71 校准）';
/**
 * 允许的 `_meta.status` **前缀**：任何构造值都必须自报「团队构造…」，且**不许**自报定稿。
 * 〔R71〕改成前缀判据的理由：校准是一次**状态迁移**（待分布校准 → 待所有者确认），
 * 若把 status 钉死成某一个全串，每校准一次就得改代码；而「不冒充定稿」这条纪律只要求前缀。
 */
export const WINDOW_LINES_STATUS_PREFIX = '团队构造';

/** 四个函数要的八个常量（全部来自数据件；〔B-36〕两颗退役键已删，不在本表）。 */
export interface WindowLineConstants {
  /** ① 频率线基准。 */
  readonly freqBase: number;
  /** ① 承诺灵敏度。 */
  readonly kCommit: number;
  /** ② 死区基数 w0。 */
  readonly deadbandBase: number;
  /** ② 〔R76〕死区斜率 k2：`deadband = w0 · (1 − k2 · 易感度)`（所有者 2026-11-20 批准，值在数据件）。 */
  readonly deadbandSlope: number;
  /** ④ 轮数基数 R0。 */
  readonly recoveryBase: number;
  /** ③ 落点 α。 */
  readonly lowBandAlpha: number;
  /** ④ 补丁：轮数下限。 */
  readonly recoveryRoundsMin: number;
  /** ④ 补丁：轮数上限。 */
  readonly recoveryRoundsMax: number;
}

/** 常量读回的读数（带 `_meta` 原文，不手抄）。 */
export interface WindowLineConstantsRead {
  readonly constants: WindowLineConstants;
  readonly status: string;
  readonly version: string;
  readonly file: string;
  readonly calibrateBy: string;
}

const CELLS: readonly (keyof WindowLineConstants)[] = [
  'freqBase', 'kCommit', 'deadbandBase', 'deadbandSlope', 'recoveryBase', 'lowBandAlpha',
  'recoveryRoundsMin', 'recoveryRoundsMax',
];

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * **读常量件**（唯一来源）。缺项／非有限数／`_meta.status` 不以「团队构造」开头 ⇒ **抛并点名**。
 * @param file 数据件路径（缺省 {@link WINDOW_LINES_FILE}；工作目录须为工作区根，与其它数据件同一约定）
 */
export function loadWindowLineConstants(file: string = WINDOW_LINES_FILE): WindowLineConstantsRead {
  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/u, ''));
  } catch (error) {
    throw new Error(`${file}：读不到／解析失败（工作目录须为工作区根）：${error instanceof Error ? error.message : String(error)}`);
  }
  if (!isRecord(raw)) throw new Error(`${file}：顶层不是对象`);
  const meta = raw['_meta'];
  if (!isRecord(meta)) throw new Error(`${file}：缺 _meta 块（构造值必须自带「团队构造…」标记）`);
  const status = meta['status'];
  if (typeof status !== 'string' || !status.startsWith(WINDOW_LINES_STATUS_PREFIX)) throw new Error(`${file}：_meta.status＝${String(status)}，不以「${WINDOW_LINES_STATUS_PREFIX}」开头 ⇒ 构造值必须标清来路（不冒充定稿）`);
  const version = typeof meta['version'] === 'string' ? meta['version'] : '';
  const calibrateBy = typeof meta['calibrateBy'] === 'string' ? meta['calibrateBy'] : '';
  const block = raw['constants'];
  if (!isRecord(block)) throw new Error(`${file}：缺 constants 块`);
  const out: Record<string, number> = {};
  for (const cell of CELLS) {
    const value = block[cell];
    if (typeof value !== 'number' || !Number.isFinite(value)) throw new Error(`${file}：constants.${cell} 不是有限数：${String(value)}（缺项不补、不按 0 顶）`);
    out[cell] = value;
  }
  if (out['deadbandSlope'] === undefined || out['deadbandSlope'] <= 0 || out['deadbandSlope'] > 1) throw new Error(`${file}：constants.deadbandSlope 须在 (0,1]（〔R76〕死区斜率 k2：deadband＝w0·(1−k2·易感度)，k2=1 时最敏感档死区＝0）`);
  if (out['recoveryRoundsMin'] === undefined || out['recoveryRoundsMax'] === undefined || out['recoveryRoundsMin'] < 1 || out['recoveryRoundsMax'] < out['recoveryRoundsMin']) throw new Error(`${file}：constants.recoveryRoundsMin／Max 不合法（须 1 ≤ min ≤ max）`);
  return {
    constants: out as unknown as WindowLineConstants,
    status,
    version,
    file,
    calibrateBy,
  };
}

/** 自变量校验：非有限数 ⇒ 抛（不按 0 顶）。 */
function requireFinite(value: unknown, where: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) throw new Error(`[window-lines] ${where} 不是有限数：${String(value)}（缺参数报缺、不按 0 顶）`);
  return value;
}

/** 自变量校验：落在 [low, high] 内 ⇒ 原样；越界 ⇒ 抛并点名（区间出处是参数带，不在本件自定）。 */
function requireInRange(value: unknown, low: number, high: number, where: string): number {
  const number = requireFinite(value, where);
  if (number < low || number > high) throw new Error(`[window-lines] ${where}＝${String(number)} 越出 [${String(low)}, ${String(high)}]（越界即抛、不 clamp、不截成 0）`);
  return number;
}

/** **承诺 [−1,1] 归一**（补丁①：带符号，不截成 0）⇒ `承诺n = (1 − 承诺)/2 ∈ [0,1]`，承诺越高 n 越小。 */
export function commitmentNormalized(commitment: unknown): number {
  return (1 - requireInRange(commitment, -1, 1, '承诺（aff_commitment）')) / 2;
}

/** ① **频率线**：`freqLine = freqBase · (1 − kCommit · 承诺n)`。承诺越高 ⇒ 线越高（要更频繁才算「经常」）。 */
export function freqLineOf(constants: WindowLineConstants, commitment: unknown): number {
  return constants.freqBase * (1 - constants.kCommit * commitmentNormalized(commitment));
}

/**
 * ② **趋势死区**：`deadband = w0 · (1 − k2 · 易感度)`，k2＝数据件 `deadbandSlope`（〔R76〕）。
 *
 * **全段线性、没有下界夹取**：旧「补丁②」那层 `max(…, w0 × 旧地板比例)` 已 superseded、〔B-36〕连键一起删除 ——
 * 它把高易感度一侧压平（易感度 ≥ 0.888889 起死区恒等于地板 0.024，见 `app/reports/REVIEW-R75-floor.md`）。
 * 换成 k2 之后「死区仍恒 ≥ 0」：`1 − k2·易感度 ≥ 1 − k2 ≥ 0`（k2 ∈ (0,1] 由 {@link loadWindowLineConstants} 校验），
 * 易感度＝1 且 k2＝0.8 时正好落在旧地板 0.024。
 *
 * 越界／非有限数 ⇒ **抛并点名**（缺易感度报缺、不退回池化值、不按 0 顶）。
 * 全仓**只有这一处**算死区：`deadbandByDimOf` 逐维调用它，`windowLineSetOf` 也只经它取数。
 */
export function trendDeadbandOf(constants: WindowLineConstants, volatility: unknown): number {
  return constants.deadbandBase * (1 - constants.deadbandSlope * requireInRange(volatility, 0, 1, '易感度（per_volatility＝P1 轴位）'));
}

/**
 * 〔R74〕**逐人逐维死区**：`deadband(dim, persona) = w0 · (1 − k2 · 易感度(persona))`（k2＝〔R76〕`deadbandSlope`），**逐格都调既有的**
 * {@link trendDeadbandOf}（不新造第二个死区函数、不在这里重写算式；〔R76〕起它内部也没有第二层 clamp 了）。
 *
 * 为什么还要「逐维」展开：出现线（`freqLevelByDim`）本来就是**逐维**的，人格参数却只有**按人一份**的易感度
 * （R62 的死区式子只吃易感度，式子里**没有逐维项**，R68 供的 `per_volatility` 也只有一格）⇒ 同一人格下
 * 各维数值**相同**。把格子钉在维名上有两个实打实的作用：① 出现线逐维取到的是「这一维的死区」而不是某个
 * 全局标量；② **缺哪一维就在那一维报缺**（`trendDeadbandOf` 抛并点名，不退回池化值）。
 * 日后若易感度按维供给，只改本函数的取数一处，调用方与窗口判据一行不动。
 *
 * @param dims 要展开的维（通常＝`resting` 的键集；空集 ⇒ 空表，不造维）
 * @param volatility 该人格的易感度（`initParams.personaAxes.P1`＝`per_volatility`）；缺／越界 ⇒ 抛并点名
 */
export function deadbandByDimOf(constants: WindowLineConstants, volatility: unknown, dims: readonly string[]): Readonly<Record<string, number>> {
  const out: Record<string, number> = {};
  for (const dim of dims) out[dim] = trendDeadbandOf(constants, volatility);
  return out;
}

/** ③ **落点**：`静息 + α·(peak − 静息)`，**补丁③**：钳到 `[静息, peak]`，`peak < 静息 ⇒ 落点＝静息`。 */
export function lowBandOf(constants: WindowLineConstants, peak: unknown, resting: unknown): number {
  const p = requireFinite(peak, '峰值（win_peak）');
  const r = requireFinite(resting, '静息值（该维静息）');
  if (p < r) return r; // 补丁③后半：峰值低于静息 ⇒ 不许把落点压到静息以下
  const raw = r + constants.lowBandAlpha * (p - r);
  return Math.min(Math.max(raw, r), p); // 补丁③前半：钳到 [静息, 峰值]
}

/**
 * ④ **轮数**：`clamp(round(R0 / 恢复速度), 1, 12)`，**补丁④**。
 * 恢复速度→0 ⇒ 取上限（**不发散、不 NaN**：先判 0 再算，不拿 `Infinity` 往下传）。
 */
export function recoveryRoundsOf(constants: WindowLineConstants, recoverySpeed: unknown): number {
  const speed = requireInRange(recoverySpeed, 0, 1, '恢复速度（per_recovery＝P2 轴位）');
  const raw = speed === 0 ? Number.POSITIVE_INFINITY : constants.recoveryBase / speed;
  const rounded = Number.isFinite(raw) ? Math.round(raw) : constants.recoveryRoundsMax;
  if (rounded < constants.recoveryRoundsMin) return constants.recoveryRoundsMin;
  if (rounded > constants.recoveryRoundsMax) return constants.recoveryRoundsMax;
  return rounded;
}

/** 四根线的实读（逐根：自变量原值＋线值＋补丁是否踢上）。 */
export interface WindowLineSetReadings {
  readonly constantsStatus: string;
  readonly constantsFile: string;
  readonly calibrateBy: string;
  readonly inputs: {
    readonly commitment: number;
    readonly commitmentNormalized: number;
    readonly volatility: number;
    readonly recoverySpeed: number;
    readonly restingDims: number;
  };
  readonly freqLine: number;
  readonly trendDeadband: number;
  /**
   * 〔R76〕死区斜率 k2（数据件 `deadbandSlope`，现值 0.8）——`trendDeadband` 的算式就认它。
   * **取代**了旧的两颗读数 `deadbandFloored`（布尔「地板踢上了吗」）与 `trendDeadbandFloor`（常数下界）：
   * 新形状下「地板」不再存在，留着那两颗名字只会误导（见 `app/reports/REVIEW-R76-floor-slope.md`）。
   */
  readonly deadbandSlope: number;
  readonly recoveryRounds: number;
  readonly recoveryRoundsRaw: string;
  readonly lowBandByDim: Readonly<Record<string, number | null>>;
  /** 「出现」判据（`win_freq` 要的那根线）：**该维静息值 ＋ 趋势死区**（〔R73〕读法，见 {@link WINDOW_LINE_LEVEL_NOTE}）。 */
  readonly freqLevelByDim: Readonly<Record<string, number>>;
  /**
   * 〔R74〕**逐人逐维死区**（每一格＝`trendDeadbandOf(constants, 该人格易感度)`）。
   * `freqLevelByDim[dim] ＝ 静息值[dim] ＋ 本表[dim]`；同一人格各维数值相同（见 {@link deadbandByDimOf} 的理由）。
   */
  readonly deadbandByDim: Readonly<Record<string, number>>;
}

/** 四根线交给 `WindowConfig` 的那一份（三个标量线＋一张逐维函数表）。 */
export interface WindowLineSet {
  readonly freqLevelByDim: Readonly<Record<string, number>>;
  readonly trendEpsilon: number;
  readonly recoveryLowBandByDim: Readonly<Record<string, (peak: number) => number>>;
  readonly recoveryRounds: number;
  /** 〔R74〕逐人逐维死区（与 `readings.deadbandByDim` 同一份；放在这里供调用方直接取，不必翻读数）。 */
  readonly deadbandByDim: Readonly<Record<string, number>>;
  readonly readings: WindowLineSetReadings;
}

/**
 * 〔R73〕+〔R74〕**「出现线」的团队构造读法（待所有者确认）**：`win_freq` 的「某水平」（即「这一维在这一轮算
 * 『出现』了吗」）＝**该维静息值 ＋ 该人格该维的趋势死区**。
 *
 * 改前（R73 之前）是「＝静息值」：留着等号边界时，三条结构各自都能把判据顶成恒真 ——
 * ① `winFreq` 判 `样本 ≥ 线`（`window-stats.ts:107`）⇒ **停在静息**也算出现 ⇒ 平坦窗口 `win_freq`＝1.000；
 * ② `win_mean > 线` 在「逐位相等」时全靠浮点舍入，噪声级（1e-17）的「大于」就把均值通道点着；
 * ③ 平坦窗口峰值＝末个样本 ⇒ `winRecovery` 找不到「峰后样本」⇒ 恒判「没回落」。
 *
 * R73 把线抬到「静息 ＋ 死区」后四模式触发率 0%／61.9%／95.2%／85.7%；〔R74〕把那个死区从**试算用的池化值**
 * 换成**逐人逐维**（{@link deadbandByDimOf}，易感度按人取），算式与常量一行未动。
 * 两条通道（`win_mean` 与 `win_freq`）用的是**同一张** `freqLevelByDim` 表（见 {@link windowVerdictsOf}）。
 * 若所有者另给一根「出现线」，只改本读数与 {@link windowLineSetOf} 的 `freqLevelByDim` 一处。
 */
export const WINDOW_LINE_LEVEL_NOTE = 'win_freq 的「某水平」＝该维静息值 ＋ 该人格该维的趋势死区（〔R73〕乙＋〔R74〕逐人逐维；团队构造读法，待确认；四根线里没有逐维「出现」量线）。';

/** 四根线的入参（全部是既有人格参数／静息值；缺项由调用方报缺，本件不补）。 */
export interface WindowLineInputs {
  readonly commitment: unknown;
  readonly volatility: unknown;
  readonly recoverySpeed: unknown;
  /** 逐维静息值（`emo_*`；键＝权威 id）。 */
  readonly resting: Readonly<Record<string, number>>;
}

/**
 * **四根线一次算完**（`WindowConfig` 要的那一份 ＋ 读数）。
 * `resting` 里没有的维 ⇒ 该维的「出现」线与落点函数都**不出现**（缺参数报缺，不按 0 顶）。
 *
 * 〔R73〕「出现线」＝ `静息 + 死区`（改前只有静息）：死区用同一把尺子 ② `trendDeadbandOf`，
 * 于是「这一维在这一轮算出现」＝「它比自己的静息高出超过一个死区」。改动**只在这一处**
 * （`freqLevelByDim` 同时喂给 `win_mean` 与 `win_freq` 两条通道，见 {@link windowVerdictsOf}）。
 *
 * 〔R74〕死区改成**逐人逐维**：`freqLevelByDim[dim] = 静息值[dim] + deadbandByDim[dim]`，
 * 每格都来自 {@link deadbandByDimOf}（内部只调 `trendDeadbandOf`）。易感度按**这个人**取
 * （`initParams.personaAxes.P1`）；缺 ⇒ 本函数第一行 `requireInRange` 就抛并点名，**不退回池化值**。
 */
export function windowLineSetOf(constants: WindowLineConstants, inputs: WindowLineInputs, meta: { readonly status: string; readonly file: string; readonly calibrateBy: string }): WindowLineSet {
  const commitment = requireInRange(inputs.commitment, -1, 1, '承诺（aff_commitment）');
  const volatility = requireInRange(inputs.volatility, 0, 1, '易感度（per_volatility＝P1 轴位）');
  const recoverySpeed = requireInRange(inputs.recoverySpeed, 0, 1, '恢复速度（per_recovery＝P2 轴位）');
  const deadband = trendDeadbandOf(constants, volatility);
  const dims = Object.keys(inputs.resting);
  const deadbandByDim = deadbandByDimOf(constants, volatility, dims); // 〔R74〕逐人逐维（每格是同一个既有函数的调用）
  const freqLevelByDim: Record<string, number> = {};
  const lowBandByDim: Record<string, number | null> = {};
  const lowBandFns: Record<string, (peak: number) => number> = {};
  for (const [dim, value] of Object.entries(inputs.resting)) {
    if (typeof value !== 'number' || !Number.isFinite(value)) throw new Error(`[window-lines] 静息值「${dim}」不是有限数：${String(value)}（缺参数报缺、不按 0 顶）`);
    freqLevelByDim[dim] = value + (deadbandByDim[dim] as number); // 〔R73〕静息 ＋ 死区；〔R74〕死区逐人逐维
    lowBandFns[dim] = (peak: number) => lowBandOf(constants, peak, value);
    lowBandByDim[dim] = null; // 峰值要等这一维真有 `win_peak` 才知道（读数里由 verdicts 填实）
  }
  // 〔R76〕这里原先还有一行 `floored = w0·(1−k·v) < w0 × 旧地板比例`（同一算式抄第二遍、只喂读数）——已删：
  // 无 clamp ⇒ 无「地板踢上了吗」这回事；死区只经 `trendDeadbandOf` 一个出口算。
  // 〔B-36〕那颗旧地板比例键已从数据件删除，读数也不再回显它（值与沿革见 archive/deprecated/window-lines-retired.json）。
  const rawRounds = recoverySpeed === 0 ? '∞（除以 0）' : String(constants.recoveryBase / recoverySpeed);
  return {
    freqLevelByDim,
    trendEpsilon: deadband,
    recoveryLowBandByDim: lowBandsOf(lowBandFns),
    recoveryRounds: recoveryRoundsOf(constants, recoverySpeed),
    deadbandByDim,
    readings: {
      constantsStatus: meta.status,
      constantsFile: meta.file,
      calibrateBy: meta.calibrateBy,
      inputs: {
        commitment,
        commitmentNormalized: commitmentNormalized(commitment),
        volatility,
        recoverySpeed,
        restingDims: Object.keys(freqLevelByDim).length,
      },
      freqLine: freqLineOf(constants, commitment),
      trendDeadband: deadband,
      deadbandSlope: constants.deadbandSlope,
      recoveryRounds: recoveryRoundsOf(constants, recoverySpeed),
      recoveryRoundsRaw: rawRounds,
      lowBandByDim,
      freqLevelByDim,
      deadbandByDim,
    },
  };
}

/** 逐维落点函数表（只读包装；不给调用方留可改的引用）。 */
function lowBandsOf(table: Record<string, (peak: number) => number>): Readonly<Record<string, (peak: number) => number>> {
  const out: Record<string, (peak: number) => number> = {};
  for (const [dim, fn] of Object.entries(table)) out[dim] = fn;
  return out;
}

/* ────────────────────────── 抖动层：窗口判定 ⇒ 逐感情维的「窗口统计值」 ────────────────────────── */

/** 「持续偏高」的三态判定（〔R74〕）：缺死区／出现线 ⇒ **不可判**，不按成立顶、也不按不成立顶。 */
export const WINDOW_VERDICT_UNDECIDABLE = '不可判';
/** 「持续偏高」的三态取值（机器可读＋人可读同一份）。 */
export type WindowVerdictState = '成立' | '不成立' | '不可判';

/**
 * **窗口对一维情绪的判定**（两个条件，读法照 `感情更新机制.md` §四 补注，未改）：
 * - `sustainedHigh`：「持续偏高」＝ `win_mean` 或 `win_freq` 过线；〔R74〕**三态**：`null`＝不可判
 *   （缺该维死区／出现线 ⇒ 两条通道**都不判**，不退回池化死区、不按成立顶）；
 * - `unsoothed`：「未被安抚」＝ `win_peak` 出现 且 `recoveryRounds` 轮内没落进 `lowBand`；
 * - `pushed`：两条都成立 ⇒ 这一维**把感情推动**（R62 简报 §二）；`sustainedHigh` 为 `null` ⇒ 恒 `false`。
 */
export interface WindowDimVerdict {
  readonly dim: string;
  readonly freqLevel: number | null;
  readonly freqLine: number;
  readonly win_mean: number | null;
  readonly win_freq: number | null;
  readonly win_peak: number | null;
  readonly win_recovery: boolean | null;
  readonly lowBandAtPeak: number | null;
  /** 「持续偏高」：`true`／`false`／`null`（`null` ＝不可判，见 {@link WINDOW_VERDICT_UNDECIDABLE}）。 */
  readonly sustainedHigh: boolean | null;
  /** 同一件事的可读标签：`'成立' | '不成立' | '不可判'`（与 `sustainedHigh` 同步，不各算一份）。 */
  readonly sustainedHighJudgement: WindowVerdictState;
  readonly unsoothed: boolean;
  readonly pushed: boolean;
  readonly why: string;
}

/**
 * **逐维判两个条件**（纯函数，不重算五量：数值由调用方从既有 `winMean`／`winFreq`／`winPeak`／`winRecovery` 的读数里搬）。
 * 缺量 ⇒ 该维 `pushed:false` 且 `why` 点名缺哪一格（**不按成立顶**）。
 *
 * 〔R74〕**「持续偏高」是三条出口，不是两条**：
 * - 有死区（该维 `freqLevelByDim[dim]`）⇒ 两条通道照旧判，过线即成立；
 * - **缺死区／出现线** ⇒ `sustainedHigh:null`（`'不可判'`）：**频率通道也一并不判**——它以前在缺出现线时
 *   还照自己的比例线判「成立」，那等于拿一个没有死区的旧口径顶着（＝变相退回池化玩法）。
 *   缺就报缺：`why` 里明写缺哪一格、明写「不退回池化死区」。
 */
export function windowVerdictsOf(input: {
  readonly dims: readonly string[];
  readonly freqLine: number;
  readonly freqLevelByDim: Readonly<Record<string, number>>;
  readonly win_mean: Readonly<Record<string, number>>;
  readonly win_freq: Readonly<Record<string, number>>;
  readonly win_peak: Readonly<Record<string, number>>;
  readonly win_recovery: Readonly<Record<string, boolean>>;
  readonly lowBandByDim: Readonly<Record<string, (peak: number) => number>>;
}): readonly WindowDimVerdict[] {
  const out: WindowDimVerdict[] = [];
  for (const dim of input.dims) {
    const mean = typeof input.win_mean[dim] === 'number' ? input.win_mean[dim] as number : null;
    const freq = typeof input.win_freq[dim] === 'number' ? input.win_freq[dim] as number : null;
    const peak = typeof input.win_peak[dim] === 'number' ? input.win_peak[dim] as number : null;
    const recovery = typeof input.win_recovery[dim] === 'boolean' ? input.win_recovery[dim] as boolean : null;
    const level = typeof input.freqLevelByDim[dim] === 'number' ? input.freqLevelByDim[dim] as number : null;
    const lowBandFn = input.lowBandByDim[dim];
    const lowBandAtPeak = peak === null || lowBandFn === undefined ? null : lowBandFn(peak);
    // 〔R74〕缺出现线（＝缺这一维的死区）⇒ 两条通道都不判（highByMean／highByFreq 同时为 null）。
    const highByMean = mean !== null && level !== null ? mean > level : null;
    const highByFreq = freq !== null && level !== null ? freq > input.freqLine : null;
    const sustainedHigh = highByMean === null && highByFreq === null ? null : highByMean === true || highByFreq === true;
    const sustainedHighJudgement: WindowVerdictState = sustainedHigh === null ? WINDOW_VERDICT_UNDECIDABLE : sustainedHigh ? '成立' : '不成立';
    const unsoothed = peak !== null && recovery === false;
    const missing: string[] = [];
    if (mean === null) missing.push('win_mean');
    if (freq === null) missing.push('win_freq');
    if (peak === null) missing.push('win_peak');
    if (recovery === null) missing.push('win_recovery');
    if (level === null) missing.push('freqLevelByDim（该维静息值＋逐人逐维死区）');
    const why = sustainedHigh === null
      ? `「持续偏高」＝${WINDOW_VERDICT_UNDECIDABLE}：这一维缺 ${missing.join('／') || '（原因见读数）'} ⇒ 两条通道都不判（缺死区报缺、**不退回池化死区**；不按成立顶、也不按不成立顶）`
      : `持续偏高=${String(sustainedHigh)}（win_mean ${String(mean)} ${highByMean === true ? '>' : '≤'} 出现线 ${String(level)}；win_freq ${String(freq)} ${highByFreq === true ? '>' : '≤'} 频率线 ${String(input.freqLine)}）；未被安抚=${String(unsoothed)}（win_peak ${String(peak)}、落点 ${String(lowBandAtPeak)}、win_recovery=${String(recovery)}）`;
    out.push({
      dim,
      freqLevel: level,
      freqLine: input.freqLine,
      win_mean: mean,
      win_freq: freq,
      win_peak: peak,
      win_recovery: recovery,
      lowBandAtPeak,
      sustainedHigh,
      sustainedHighJudgement,
      unsoothed,
      pushed: sustainedHigh === true && unsoothed,
      why,
    });
  }
  return out;
}

/**
 * ⚠️ **团队构造映射（待裁定）**：把「被推动的**情绪**维」翻成「**感情**维的窗口统计值」。
 *
 * §9.3 的偏移量腿要的是**感情维**上的一句「窗口统计值」（`offset = (窗口统计值 − 当前值) × 0.03`），
 * 而窗口统计只算情绪维；`感情更新机制.md` §四 的拉动对应表**只有方向、没有幅度**（`参数清单` #39 未载）
 * ⇒ 本件**不发明幅度**：方向取 §四 表（`AFFECTION_DRIVERS`，既有常量），**幅度不外定**，
 * 只把「窗口说这一维被推着往哪个方向」落成「窗口统计值＝该维区间的**那一端**」：
 * - 净方向 +1 ⇒ 窗口统计值＝区间上界；净方向 −1 ⇒ 下界；净方向 0（两侧都推）⇒ 该维**不推**（`stat` 不出现）。
 * 于是偏移量的幅度**只由她自己的区间与当前值决定**（`(端 − 当前) × 0.03`），不引入任何新常数。
 * `⚠️` 这条映射与 §四/§9.3 的式子不冲突，但「幅度表 #39」一旦给了值，应改由 #39 定幅度（届时只改本函数）。
 */
export function affectionWindowStatOf(input: {
  readonly verdicts: readonly WindowDimVerdict[];
  readonly current: Readonly<Record<string, number>>;
  readonly bounds: Readonly<Record<string, readonly [number, number]>>;
}): { readonly stat: Readonly<Record<string, number>>; readonly perDim: Readonly<Record<string, { readonly direction: number; readonly drivers: readonly string[]; readonly target: number | null }>>; readonly note: string } {
  const stat: Record<string, number> = {};
  const perDim: Record<string, { direction: number; drivers: string[]; target: number | null }> = {};
  const pushed = new Map(input.verdicts.filter((row) => row.pushed).map((row) => [row.dim, row]));
  for (const [affDim, drivers] of Object.entries(AFFECTION_DRIVERS)) {
    let direction = 0;
    const hit: string[] = [];
    for (const [emoDim, sign] of Object.entries(drivers)) {
      if (!pushed.has(emoDim)) continue;
      direction += sign;
      hit.push(emoDim);
    }
    const net = direction === 0 ? 0 : direction > 0 ? 1 : -1;
    const bounds = input.bounds[affDim];
    const target = net === 0 || bounds === undefined ? null : net > 0 ? bounds[1] : bounds[0];
    perDim[affDim] = { direction: net, drivers: hit, target };
    if (target !== null) stat[affDim] = target;
  }
  const note = pushed.size === 0
    ? '窗口里没有一维同时成立「持续偏高」＋「未被安抚」⇒ 偏移量腿没有输入（感情只走回归腿）'
    : `被推动的情绪维 ${String(pushed.size)} 维（${[...pushed.keys()].join('／')}）⇒ 逐感情维按 §四 方向取区间端作为窗口统计值；幅度表 #39 未载 ⇒ 本映射不代定幅度（幅度只由区间与当前值决定）`;
  return { stat, perDim, note };
}
