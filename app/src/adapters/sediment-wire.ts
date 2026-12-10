/**
 * adapters/sediment-wire.ts —— **沉淀腿的接线口**（B-37／E-1：把「装了不通电」接进产品路径）
 *
 * ## 病根（R110 已把算式造好，产品侧 0 调用方）
 * - `core/numeric/sediment.ts:189 samplesFromWindow`（窗口样本 → 沉淀样本）与 `:377 sedimentOf`
 *   （占用 → 占比 → 偏离 → 六维 settle）**在产品路径上一次都没跑过**；
 * - `core/numeric/affection-impact.ts:131` 的 `settle` 入参、`:209-213` 的 `目标 = base + settle_d`
 *   都在等一个供给方，`core/segments/steps.ts:90` 的 `affectionStep({...})` 也**没传** `settle`
 *   ⇒ 回归腿目标恒等于 `base`（E-1：「装了不通电」）。
 *
 * ## 本件做四步（一个数都不改，全是对既有件的取用）
 * ```
 * ① 窗口样本：调用方给 `WindowSample[]`（`adapters/ui-api.ts` 已用 `readWindowHistory` 读过的那一份，
 *    与窗口读数**同源**；本件不另开存储、不自己读断面）
 * ② `samplesFromWindow(samples)` → `SedimentSample[]`
 * ③ `sedimentOf(samples, nowMs, settleMap, endpoints)`，`nowMs` ＝ **本轮 roundAt**（#67：时间只从触发器来）
 *    端点_d ＝ `endpointsOfImpulse(affection-impulse.json)`（#39 表最重格的绝对值，既有件）
 * ④ 交出 `settle`：`settleOf` 的产出是**感情六维**；其中**驱动维**（数据件 `affection-weights.json`
 *    行上带 `driver` 的那些，现为 `aff_longing`）**不进 settle**——它的值由驱动源（期待窗口）每轮直接落
 *    `after`，不走回归腿（`buildAffectionState` 的 `driven`／`skipped`），沉淀腿不给它目标。
 * ```
 *
 * ## 纪律（照简报）
 * - **缺窗口／缺 settle-map／缺端点 ⇒ 不顶 0**：`skipped` 里逐条点名「沉淀无输入（缺 X）」，
 *   `settle` 交 `null`（下游 `affectionStep` 收到 `null` ⇒ 目标仍是 `base`，并写「没给」的原话）；
 * - **不改零参默认值、代码里不留默认数**：窗口天数只从 `app/data/settle-map.json` 读（`loadSettleMap` 的
 *   `windowDays`），端点只从 `app/data/affection-impulse.json` 算（`endpointsOfImpulse`）；
 * - **一轮只算一次**：`/turn` 的 `runTurnRound` 调本函数一次，结果既进快照（`affectionSettle`）又进读数；
 * - **不新增写盘**：本件纯读＋纯算，不写任何文件（断面由入口既有的 `writeSnapshot` 收口）。
 *
 * ## 为什么错误是「记 skipped」而不是「抛掉整轮」
 * 与 `expectation-wire`／`impulseTableOrNull` 同一口径：缺件是**合法状态**（这条腿可以不发生），
 * 但**不许伪装成 0**——所以读数里如实写「缺什么」，`settle` 交 `null`，`affectionStep` 的
 * `settle.why` 会写「沉淀层没给这一轮的 settle」。「坏件」（窗口样本坏／映射件坏）同样**不静默**：
 * 原始错误原文进 `skipped`，绝不退化成一份全 0 的 settle。
 */
import { existsSync, readFileSync } from 'node:fs';
import {
  loadSettleMap,
  samplesFromWindow,
  sedimentOf,
  endpointsOfImpulse,
  SETTLE_MAP_FILE,
  type EndpointReading,
  type SettleMap,
} from '../core/numeric/sediment.js';
import { AFFECTION_WEIGHTS_FILE, drivenDimsOf } from '../core/numeric/affection-state.js';
import { impulseTableOrNull, AFFECTION_IMPULSE_FILE } from './affection-impulse-wire.js';
import type { WindowSample } from '../types/emotion.js';

/** 一个被排除的窗口样本（读数原样，便于逐条核对；不参与计算）。 */
export interface SedimentExcludedSample {
  readonly atMs: number;
  readonly ageDays: number;
  readonly why: string;
}

/**
 * 一次沉淀腿的读数（`/turn` 的 `readings.sediment` 与快照 `affectionSettle` 都取这一份）。
 *
 * `settle === null` ＝**这条腿这一轮没有输入**（原因逐条在 `skipped`）⇒ 下游目标仍是 `base`；
 * 它与「窗口里一格占用都没有」不是同一件事：后者是**算出来的 0**（`settled.empty === true`），
 * 读数里分得开。
 */
export interface SedimentWireReading {
  /** 六维 settle（有符号，维单位）**减去驱动维**（驱动维的值由驱动源直接落 `after`，沉淀腿不给目标）；
   *  `null`＝没有输入／没有算出（**不是全 0**）。 */
  readonly settle: Readonly<Record<string, number>> | null;
  /** 没算的原因（逐条点名缺什么／坏在哪；`settle !== null` 时为空数组）。 */
  readonly skipped: readonly string[];
  /** 「现在」用的毫秒时刻（＝本轮 `roundAt`；读数里回显，便于对账）。 */
  readonly nowMs: number;
  /** 窗口天数（数据件 `settle-map.json:windowDays`；没读到 ⇒ `null`）。 */
  readonly windowDays: number | null;
  /** 窗口样本条数（断面 `character.windowHistory` 里那一份）。 */
  readonly windowSamples: number;
  /** 落在窗口内的轮次数。 */
  readonly included: number;
  /** 落在窗口外被整轮排除的样本与理由（与 `sediment.ts:occupancyOf` 的原话同源）。 */
  readonly excluded: readonly SedimentExcludedSample[];
  /** 十维占用（情绪单位 × 秒）；没算 ⇒ `null`。 */
  readonly occupancy: Readonly<Record<string, number>> | null;
  /** 十维占比；没算 ⇒ `null`。 */
  readonly shares: Readonly<Record<string, number>> | null;
  /** 十维偏离 `share − 1/N` 的通分形；没算 ⇒ `null`。 */
  readonly dev: Readonly<Record<string, number>> | null;
  /** 六维 `Σ_i w[d][i]·dev_i`（便于逐维核对）；没算 ⇒ `null`。 */
  readonly weightedDev: Readonly<Record<string, number>> | null;
  /** 六维端点读数（#39 表最重格；`why` 写来源行）；没算 ⇒ `null`。 */
  readonly endpoints: Readonly<Record<string, EndpointReading>> | null;
  /** 窗口里一格占用都没有（Σ占用 ＝ 0）⇒ settle 全 0 是**算出来的**，不是补的。 */
  readonly empty: boolean | null;
  /** 数据件来源（读数里写明，便于核验方按同一份重算）。 */
  readonly sources: { readonly settleMapFile: string; readonly impulseFile: string; readonly weightsFile: string };
}

/** 本件可覆写的两个数据件路径（夹具／负控制用；产品不给 ⇒ 各件的既有缺省常量）。 */
export interface SedimentWireOptions {
  readonly settleMapFile?: string;
  readonly impulseFile?: string;
  /** 驱动维清单的数据件（`app/data/affection-weights.json`；行上的 `driver` 标记）。 */
  readonly weightsFile?: string;
}

const isFiniteNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);

/** 没输入时的读数骨架（只有 `skipped` 与来源；所有「算出来的」格全是 `null`）。 */
function emptyReading(nowMs: number, sources: SedimentWireReading['sources'], windowSamples: number, skipped: readonly string[]): SedimentWireReading {
  return {
    settle: null,
    skipped,
    nowMs,
    windowDays: null,
    windowSamples,
    included: 0,
    excluded: [],
    occupancy: null,
    shares: null,
    dev: null,
    weightedDev: null,
    endpoints: null,
    empty: null,
    sources,
  };
}

/**
 * **一次算完沉淀腿**（`settle` 六维；缺件 ⇒ `settle:null` ＋ `skipped` 点名，不顶 0）。
 *
 * @param samples 窗口样本（`WindowSample`：`roundIndex`／`atEpochSeconds`／`values` 十维）；由调用方从
 *                断面 `character.windowHistory` 读来（与窗口读数同源）
 * @param nowMs   这一轮的「现在」（毫秒）＝**本轮 `roundAt`**（#67）
 * @param options 两个数据件路径（缺省＝各件常量；只为夹具／负控制开的口，产品不传）
 * @throws 只有「现在时刻不是有限数」这一种**契约违例**会抛（它不是数据缺失，是调用方传错）
 */
export function sedimentWireOf(
  samples: readonly WindowSample[],
  nowMs: number,
  options: SedimentWireOptions = {},
): SedimentWireReading {
  if (!isFiniteNumber(nowMs)) throw new Error(`[sediment-wire] 「现在」不是有限数：${String(nowMs)}（现在时刻必须由调用方给：本轮 roundAt）`);
  const settleMapFile = options.settleMapFile ?? SETTLE_MAP_FILE;
  const impulseFile = options.impulseFile ?? AFFECTION_IMPULSE_FILE;
  const weightsFile = options.weightsFile ?? AFFECTION_WEIGHTS_FILE;
  const sources = { settleMapFile, impulseFile, weightsFile };
  // ① 缺窗口：断面里还没有样本（新断面／还没跑过一轮）⇒ 这条腿没有输入（不按均衡顶、不按 0 顶）。
  if (samples.length === 0) {
    return emptyReading(nowMs, sources, 0, [
      `沉淀无输入（缺窗口样本）：断面 character.windowHistory 为空（还没有一轮窗口样本；不按 0 顶）`,
    ]);
  }
  // ② 缺 settle-map：窗口天数与映射权重的唯一来源。文件不在 ⇒ 点名「缺」，不做「没有权重就当全 0」。
  let map: SettleMap;
  try {
    if (!existsSync(settleMapFile)) throw new Error(`[sediment] 读不到数据件 ${settleMapFile}（窗口天数与映射权重的唯一来源；缺即抛，不回车到默认值）`);
    map = loadSettleMap(settleMapFile);
  } catch (error) {
    return emptyReading(nowMs, sources, samples.length, [
      `沉淀无输入（缺 settle-map）：${error instanceof Error ? error.message : String(error)}`,
    ]);
  }
  // ③ 缺端点：#39 幅度表（`affection-impulse.json`）是「端点_d」的唯一来源；缺表 ⇒ 端点不代拟。
  const impulseLoad = impulseTableOrNull(impulseFile);
  if (impulseLoad.table === null) {
    return emptyReading(nowMs, sources, samples.length, [
      `沉淀无输入（缺端点）：${impulseLoad.why ?? `${impulseFile}：幅度表未载`}`,
    ]);
  }
  const endpoints = endpointsOfImpulse(impulseLoad.table);
  // ④ **驱动维不进 settle**：`aff_longing` 一类维的值由驱动源（期待窗口）**直接落 `after`**，不走回归腿
  //    （`core/numeric/affection-state.ts:buildAffectionState` 的 `driven`／`skipped`），沉淀腿**不给它目标**。
  //    驱动标记只从数据件 `affection-weights.json` 的行上现读（不写死维清单）。
  let drivenIds: readonly string[];
  try {
    drivenIds = drivenDimsOf(JSON.parse(readFileSync(weightsFile, 'utf8').replace(/^\uFEFF/u, ''))).map((row) => row.id);
  } catch (error) {
    return emptyReading(nowMs, sources, samples.length, [
      `沉淀无输入（缺驱动维清单）：${weightsFile} 读不到／解析失败（不知道哪些维由驱动源直接给 ⇒ 不把 settle 落到驱动维上）：${error instanceof Error ? error.message : String(error)}`,
    ]);
  }
  // ⑤ 换算＋算式：`samplesFromWindow` → `sedimentOf`（两步都是既有件，本件不重写）。
  //    坏数据（时刻不是有限数／情绪缺维越界／时刻晚于现在）⇒ 原文进 skipped，**不退化成全 0**。
  try {
    const reading = sedimentOf(samplesFromWindow(samples), nowMs, map, endpoints);
    // 驱动维剔除（`settleOf` 的产出是六维；这里只把驱动维那几格拿掉——剩下的是「沉淀腿能给的」）。
    const settle: Record<string, number> = {};
    for (const [dim, value] of Object.entries(reading.settled.settle)) {
      if (drivenIds.includes(dim)) continue;
      settle[dim] = value;
    }
    return {
      settle,
      skipped: [],
      nowMs,
      windowDays: map.windowDays,
      windowSamples: samples.length,
      included: reading.occupancy.included.length,
      excluded: reading.occupancy.excluded.map((row) => ({ atMs: row.atMs, ageDays: row.ageDays, why: row.why })),
      occupancy: reading.occupancy.occupancy,
      shares: reading.share.shares,
      dev: reading.share.dev,
      weightedDev: reading.settled.weightedDev,
      endpoints,
      empty: reading.share.empty,
      sources,
    };
  } catch (error) {
    return emptyReading(nowMs, sources, samples.length, [
      `沉淀无输入（窗口样本坏／算式抛）：${error instanceof Error ? error.message : String(error)}`,
    ]);
  }
}
