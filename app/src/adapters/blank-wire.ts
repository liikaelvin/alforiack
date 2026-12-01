/**
 * adapters/blank-wire.ts —— **空白结算的装配侧**（`CatchUpState` 从盘上严格读）〔B-29 ⑤〕
 *
 * ## 分工
 * `core/modules/blank.ts` 是处理器（攒两条通知 → 调 `settleBlank` → 交 patch／emits），**零 I/O**；
 * 本件是它的输入侧：把 `settleBlank` 要的那份 **t1 时刻的 `CatchUpState`** 从盘上读出来。
 *
 * ## 逐格来源（缺哪格就写哪格，**不拿 0 顶、不发明**）
 * | `CatchUpState` 的格 | 来源 |
 * |---|---|
 * | `continuous.emotion.deviations` | 断面 `character.emotion[维]` − 静息（断面 `character.restingDrift.rest[维]`；缺 ⇒ 该维不出现） |
 * | `continuous.emotion.resting` | 断面 `character.restingDrift.rest` |
 * | `continuous.emotion.rates` | `app/data/emotion-half-life.json:dims[维].tauMinutes` ⇒ 每分钟速率 `1/τ`（指数、`stepSeconds=60`；换算见该件 `_conversion`） |
 * | `continuous.forgettingCurve` | `app/data/approved-values-memory.json` 的 `id='mem.forgetting_curve'` 的 `point`（`fMax`／`tStarSeconds`／`alpha`） |
 * | `continuous.awarenessInertia` | **仓内无数据件登记** ⇒ 缺（回 `gaps`，本次不跑；判据可经 `overrides` 注入） |
 * | `continuous.sedimentWindowDays` | `app/data/settle-map.json:windowDays` |
 * | `continuous.utcOffsetHours` | `overrides` ⇒ 用它；否则按 `世界系统.md` L517「默认 UTC+8」并在 `gaps` 里注明 |
 * | `expectations` | `app/runtime/expectations.json`（`readExpectationStore` 既有读口）⇒ 投影成 `CatchUpExpectation` |
 * | `wake` | **没有统计依据** ⇒ `null`（不按 24 小时猜一张作息表；`catchup/moments.ts` 会记 gap） |
 * | `daypartTurns`／`pendingTurns`／`pendingEvents` | **仓内没有「整理游标」登记** ⇒ 不传（内容闸按 0 读 ⇒ 整理／巩固 noop，如实记） |
 * | `contentPolicy.minItems` | 数据件 `lifecycle-params.json:catchupContentMinItems`（`params` 里读） |
 *
 * ## 不做什么
 * 不读钟（t1／t2 是通知载荷）、不写盘、不调模型、不判业务。
 */
import { existsSync, readFileSync } from 'node:fs';

import type { BlankStateReading } from '../core/modules/blank.js';
import { createBlankModule, type BlankPartitionData } from '../core/modules/blank.js';
import type { CatchUpState } from '../core/catchup/types.js';
import type { CatchUpExpectation, ContentPolicy } from '../core/catchup/types.js';
import { LIFECYCLE_PARAMS_FILE, loadLifecycleParams, type LifecycleParams } from '../core/hibernate.js';
import type { RegisteredModule } from '../core/main.js';
import { EXPECTATION_STORE_FILE, readExpectationStore } from './expectation-wire.js';

/** 产品落点（工作区根相对；本件只作常量，不当缺省以外的口径）。 */
export const BLANK_SNAPSHOT_FILE = 'app/runtime/snapshot.json';
export const BLANK_DATA_DIR = 'app/data';

/** 十维情绪（与 `core/emotion10.ts:EMOTION10` 同集；本件只用来遍历断面与数据件，不另立维名）。 */
const EMOTION10 = ['emo_joy', 'emo_sadness', 'emo_acceptance', 'emo_disgust', 'emo_fear', 'emo_anger', 'emo_surprise', 'emo_relief', 'emo_approach', 'emo_distance'] as const;

const isObj = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const num = (value: unknown): number | null => (typeof value === 'number' && Number.isFinite(value) ? value : null);

/** 读 JSON（不在 ⇒ `undefined`；坏 ⇒ 抛）。 */
function readJsonMaybe(file: string): unknown {
  if (!existsSync(file)) return undefined;
  try {
    return JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/u, '')) as unknown;
  } catch (error) {
    throw new Error(`[blank-wire] ${file}：解析失败（${error instanceof Error ? error.message : String(error)}）`);
  }
}

/** 本件的注入面（全部可换路径：门禁／自跑指到 `_tmp/**`）。 */
export interface BlankWiringConfig {
  readonly snapshotFile?: string;
  readonly dataDir?: string;
  readonly expectationsFile?: string;
  readonly paramsFile?: string;
  readonly log?: (line: string) => void;
  /**
   * 覆盖／补缺（**只给判据与自跑**：产品路径不用它）。
   * 缺数据件的几格（觉醒惯性）在这里给，等价于「调用方注入」——与 `core/catchup/types.ts` 的口径一致。
   */
  readonly overrides?: {
    readonly awarenessInertia?: CatchUpState['continuous']['awarenessInertia'];
    readonly sedimentWindowDays?: number;
    readonly utcOffsetHours?: number;
    readonly daypartTurns?: number;
    readonly pendingTurns?: number;
    readonly pendingEvents?: number;
    readonly contentMinItems?: number;
    readonly wake?: CatchUpState['wake'];
    readonly expectations?: readonly CatchUpExpectation[];
  };
}

/** 读数（判据／报告用；`state:null` 时 `gaps` 逐条点名缺什么）。 */
export interface BlankStateReadout {
  /** t1 时刻的补演状态；`null`＝材料不足（不跑，`gaps` 点名缺什么）。 */
  readonly state: CatchUpState | null;
  readonly gaps: readonly string[];
  /** 每一格的来源（人读；不参与判定）。 */
  readonly sources: Readonly<Record<string, string>>;
}

/**
 * **从盘上读 t1 时刻的 `CatchUpState`**。
 * 任一路必需项缺 ⇒ `{state:null, gaps}`（不跑，且点名叫缺什么）。
 */
export function blankStateOf(config: BlankWiringConfig = {}): BlankStateReadout {
  const dataDir = config.dataDir ?? BLANK_DATA_DIR;
  const snapshotFile = config.snapshotFile ?? BLANK_SNAPSHOT_FILE;
  const gaps: string[] = [];
  const sources: Record<string, string> = {};
  const overrides = config.overrides ?? {};

  const snapshot = readJsonMaybe(snapshotFile);
  if (snapshot === undefined) gaps.push(`缺断面：${snapshotFile}（当前情绪值与静息值都在它里面）`);
  const character = isObj(snapshot) && isObj(snapshot['character']) ? snapshot['character'] : null;
  const current = character !== null && isObj(character['emotion']) ? (character['emotion'] as Readonly<Record<string, unknown>>) : null;
  const restingRaw = character !== null && isObj(character['restingDrift']) && isObj(character['restingDrift']['rest'])
    ? (character['restingDrift']['rest'] as Readonly<Record<string, unknown>>)
    : null;
  if (current === null) gaps.push(`缺断面 character.emotion（情绪当前值）`);
  if (restingRaw === null) gaps.push(`缺断面 character.restingDrift.rest（十维静息值）`);
  sources['emotion.current'] = snapshotFile;
  sources['emotion.resting'] = snapshotFile;

  const halfLife = readJsonMaybe(`${dataDir}/emotion-half-life.json`);
  const dims = isObj(halfLife) && isObj(halfLife['dims']) ? (halfLife['dims'] as Readonly<Record<string, unknown>>) : null;
  if (dims === null) gaps.push(`缺 ${dataDir}/emotion-half-life.json:dims（每维时间常数 ⇒ 衰减速率）`);
  sources['emotion.rates'] = `${dataDir}/emotion-half-life.json（τ_min ⇒ 1/τ per 60s，指数写法）`;

  const deviations: Record<string, number> = {};
  const resting: Record<string, number> = {};
  const rates: Record<string, number> = {};
  for (const dim of EMOTION10) {
    const rest = restingRaw === null ? null : num(restingRaw[dim]);
    const cur = current === null ? null : num(current[dim]);
    const tau = dims === null || !isObj(dims[dim]) ? null : num(dims[dim]['tauMinutes']);
    if (rest === null || cur === null || tau === null || !(tau > 0)) continue;
    resting[dim] = rest;
    deviations[dim] = cur - rest;
    rates[dim] = 1 / tau;
  }

  const approvedMemory = readJsonMaybe(`${dataDir}/approved-values-memory.json`);
  const curve = forgetCurveOf(approvedMemory);
  if (curve === null) gaps.push(`缺 ${dataDir}/approved-values-memory.json 的 mem.forgetting_curve.point（遗忘三参）`);
  sources['continuous.forgettingCurve'] = `${dataDir}/approved-values-memory.json:mem.forgetting_curve.point`;

  const settleMap = readJsonMaybe(`${dataDir}/settle-map.json`);
  const sedimentWindowDays = overrides.sedimentWindowDays ?? (isObj(settleMap) ? num(settleMap['windowDays']) : null);
  if (sedimentWindowDays === null) gaps.push(`缺 ${dataDir}/settle-map.json:windowDays（沉淀窗口天数）`);
  sources['continuous.sedimentWindowDays'] = overrides.sedimentWindowDays === undefined ? `${dataDir}/settle-map.json:windowDays` : 'overrides（判据注入）';

  const awarenessInertia = overrides.awarenessInertia ?? null;
  if (awarenessInertia === null) {
    gaps.push('缺觉醒惯性参数（initialResidual／horizonSeconds／rateSeconds／shape／awakenedSecondsAtT1）：仓内无数据件登记 ⇒ 补演不跑（不按 0 顶；判据可经 overrides 注入）');
  } else {
    sources['continuous.awarenessInertia'] = 'overrides（判据注入；产品路径当前缺数据件登记）';
  }

  const utcOffsetHours = overrides.utcOffsetHours ?? 8;
  sources['continuous.utcOffsetHours'] = overrides.utcOffsetHours === undefined
    ? '世界系统.md L517「默认 UTC+8」（调用方注入的默认；断面没有此键 —— 如实记在这里）'
    : 'overrides（判据注入）';
  if (overrides.utcOffsetHours === undefined) gaps.push('时区偏移取「默认 UTC+8」（世界系统.md L517；断面未登记此键）——不阻塞补演，但如实记');

  const expectations = overrides.expectations ?? expectationsOf(config.expectationsFile ?? EXPECTATION_STORE_FILE, gaps);
  sources['expectations'] = overrides.expectations === undefined ? (config.expectationsFile ?? EXPECTATION_STORE_FILE) : 'overrides（判据注入）';

  const params = loadLifecycleParams(config.paramsFile ?? LIFECYCLE_PARAMS_FILE);
  const contentMinItems = overrides.contentMinItems ?? minItemsOfParams(params);
  const contentPolicy: ContentPolicy | undefined = contentMinItems === null ? undefined : { minItems: contentMinItems };
  sources['contentPolicy.minItems'] = contentMinItems === null ? '缺数据件 catchupContentMinItems（用 content.ts 镜像值）' : `${config.paramsFile ?? LIFECYCLE_PARAMS_FILE}:catchupContentMinItems`;

  if (curve === null || sedimentWindowDays === null || awarenessInertia === null) {
    return { state: null, gaps: gaps.slice(0, 40), sources };
  }

  const state: CatchUpState = {
    // 「作息」没有统计依据 ⇒ null（`moments.ts` 记 gap，不按 24 小时猜）；判据可注入。
    wake: overrides.wake ?? null,
    expectations,
    continuous: {
      emotion: { deviations, resting, rates, stepSeconds: 60, variant: 'exponential' },
      forgettingCurve: curve,
      awarenessInertia,
      sedimentWindowDays,
      utcOffsetHours,
    },
    ...(overrides.daypartTurns === undefined ? {} : { daypartTurns: overrides.daypartTurns }),
    ...(overrides.pendingTurns === undefined ? {} : { pendingTurns: overrides.pendingTurns }),
    ...(overrides.pendingEvents === undefined ? {} : { pendingEvents: overrides.pendingEvents }),
    ...(contentPolicy === undefined ? {} : { contentPolicy }),
  };
  return { state, gaps, sources };
}

/** 遗忘三参（`mem.forgetting_curve` 的 `point`；形状不对 ⇒ `null`，不猜）。 */
function forgetCurveOf(approvedMemory: unknown): CatchUpState['continuous']['forgettingCurve'] | null {
  const rows = Array.isArray(approvedMemory)
    ? approvedMemory
    : isObj(approvedMemory) && Array.isArray(approvedMemory['values'])
      ? (approvedMemory['values'] as readonly unknown[])
      : isObj(approvedMemory) && Array.isArray(approvedMemory['params'])
        ? (approvedMemory['params'] as readonly unknown[])
        : null;
  if (rows === null) return null;
  for (const row of rows) {
    if (!isObj(row) || row['id'] !== 'mem.forgetting_curve') continue;
    const point = isObj(row['point']) ? row['point'] : null;
    if (point === null) return null;
    const fMax = num(point['fMax']), tStarSeconds = num(point['tStarSeconds']), alpha = num(point['alpha']);
    if (fMax === null || tStarSeconds === null || alpha === null) return null;
    // `basis` 原样取数据件里的 `mapping`／`source` 注记（不在代码里另写一句依据）。
    const basis = typeof row['mapping'] === 'object' && row['mapping'] !== null
      ? 'app/data/approved-values-memory.json:mem.forgetting_curve.mapping（F_max／t*／α 的映射原文）'
      : 'app/data/approved-values-memory.json:mem.forgetting_curve';
    return { fMax, tStarSeconds, alpha, basis };
  }
  return null;
}

/** 内容闸门槛（数据件里那格；没有 ⇒ `null`，由 `content.ts` 的镜像常量兜底并在读数里写明）。 */
function minItemsOfParams(params: LifecycleParams): number | null {
  const raw = (params as unknown as Record<string, unknown>)['catchupContentMinItems'];
  const value = isObj(raw) ? num(raw['value']) : num(raw);
  return value !== null && Number.isInteger(value) && value > 0 ? value : null;
}

/** 期待账本 ⇒ `CatchUpExpectation[]`（投影：`eventId=expectation:<id>`、`topicId=null`、`sentenceIds=[]`）。 */
function expectationsOf(file: string, gaps: string[]): readonly CatchUpExpectation[] {
  if (!existsSync(file)) {
    gaps.push(`缺期待账本：${file}（⇒ 没有「期待到期」时刻；不猜他在等什么）`);
    return [];
  }
  const records = readExpectationStore(file);
  return records
    .filter((record) => record.state === 'pending')
    .map((record) => ({
      id: record.id,
      eventId: `expectation:${record.id}`,
      topicId: null,
      text: record.what,
      sentenceIds: [],
      at: record.at,
    }));
}

/** 本件的产品装配入口：读参数 ＋ 建模块（处理器本体在 `core/modules/blank.ts`）。 */
export function createProductBlankModule(config: BlankWiringConfig = {}): RegisteredModule {
  const params = loadLifecycleParams(config.paramsFile ?? LIFECYCLE_PARAMS_FILE);
  const readout = () => {
    const reading = blankStateOf(config);
    if (config.log !== undefined) {
      config.log(`[blank] state=${reading.state === null ? `缺材料（${reading.gaps.length} 条）` : '已给'}${reading.gaps.length === 0 ? '' : `：${reading.gaps.slice(0, 4).join('；')}`}`);
    }
    return { state: reading.state, gaps: reading.gaps };
  };
  return createBlankModule({ params, stateOf: readout });
}

/** 片区读口的转发（证据件／判据要读上次结算；坏形状由 `readBlankData` 抛）。 */
export type { BlankPartitionData };
