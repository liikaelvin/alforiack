/**
 * core/world/world.ts —— **世界系统**(环境侧;纯代码、纯函数)
 *
 * 出处:`team/spec-stage4.md` §1(范围)、§2.2(天气真的在变)、§2.3(离线可精确重放)。
 *
 * ## 原为 tick、现为事件驱动（2026-10-15 所有者裁定）
 * 旧口径(本文件旧 L7／L11／L20／L64):**`tick = 1 小时`** 是已载产品契约 ⇒ `TICK_SECONDS = 3600`,
 * 时间从初始时刻起**按 tick 累加**,「观测窗口＝N 个 tick」。
 * 裁定后:**tick 的概念删掉**(`app/reports/rebuild-blueprint.md` §5 第 2 条)——
 * - 窗口改由**事件到达的真实时刻序列**(`eventEpochSeconds`,由事件入口给)声明;
 * - 每次观察带**真实 `Δt`** = 本事件时刻 − 上次结算时刻,走 `lastAppliedAnchor`(只增);
 * - **无事件时不计算**:本文件没有任何自走路径,窗口为空即拒绝(R9),
 *   没有「到点自己跑一格」这回事。
 *
 * ## ★ 2026-10-16 所有者裁定（「**所有时间严格与现实同步**」）
 * 随机子流由**事件自己的真实时刻**派生（`createPrngForStep(seed, event.atEpochSeconds, 域)`），
 * **不再用一条连续流**——后者让天气由**事件到达次序**决定，而资产是「天气由**时间**决定，
 * 不由调用顺序决定」（`世界系统.md` L410／L415／L420）。段序号 k 即真实时刻，**无格子宽度**。
 *
 * ## 硬约束
 * - **世界不判断、不记录角色**(spec §1) ⇒ 本文件**不导入任何角色侧模块**
 *   (包括 `core/event/**`、`core/time.ts` —— 它们在 `app/selfcheck/lib/import-graph.mjs` 里属角色侧),
 *   也**不读取情绪/感情/记忆**(静态可查:见 `app/selfcheck/import-graph.mjs`);
 * - **零真实时钟**:本文件**不读** `Date.now`，也**不自己算 `Δt`** ——
 *   时刻与 `Δt` 都由**事件入口**算好后**传进来**(纯函数:同输入 ⇒ 同产出)。
 */

import { createPrngForStep } from '../shared/prng.js';
import { assertWeatherVocabulary, selectWeather } from '../shared/weather.js';
import type { WeatherWeight } from '../shared/weather.js';
import type { WorldAnchor, WorldEventInput, WorldObservation, WorldRunRecord } from '../../types/world.js';

/** **桩标注**(Lead 裁定 3):凡形状未转述处一律带这枚标签。 */
export const SHAPE_STUB = '桩 · 形状未转述';

/** 桩的登记名(Lead 裁定 3)。 */
export const SHAPE_STUB_REGISTERED_AS = '阶段 4 收尾前必补转述(Lead 裁定 3:用桩落地会让核心形状变成我们发明的)';

/** **零 token 的静态判定范围**(Lead 裁定 1;防后人按字面读)。 */
export const ZERO_TOKEN_SCOPE =
  '零 token 静态范围＝阶段 4 相关代码(app/src/core/world/** ＋ app/src/core/perception/**);' +
  '不含全 app/src 字面全集(那会把阶段 1 既有的 ports/llm 引用误判为新增违规,并与「阶段 0–3 不得回退」冲突)';

/** 一次世界推进的输入(事件驱动;**权重同样属预设库 ⇒ 由调用方给**)。 */
export interface WorldRunInputs {
  readonly anchor: WorldAnchor;
  /**
   * **事件序列**(每个事件带自己的真实时刻与 `Δt`；**测试输入 · 非产品数值**)。
   *
   * 原为 `windowTicks`(窗口长度＝多少个 tick)——**该口径已删**(2026-10-15 所有者裁定);
   * `Δt` 由**事件入口**的锚点链算好(`core/event/anchor.ts` 的 `advanceEventChain`),
   * 世界侧**只校验、不重算**(不制造第二个换算入口)。
   */
  readonly events: readonly WorldEventInput[];
  /** 天气权重(**预设库内容 ⇒ 挂起**;此处由夹具传入)。 */
  readonly weatherWeights: readonly WeatherWeight[];
  /** 事件权重(同上)。 */
  readonly eventWeights: readonly WeatherWeight[];
  /** 锚点原文的 SHA-256(便于对齐输入)。 */
  readonly anchorSha256: string;
  /** 模型调用计数(由调用方探针给出;spec §2.1 要求它**出现在产出里**)。 */
  readonly modelCallCount: number;
}

/** 窗口声明(产出里写明所用窗口;事件驱动口径)。 */
export function windowDeclaration(eventCount: number, elapsedWindowSeconds: number): string {
  return (
    `事件驱动(2026-10-15 所有者裁定:tick 已删);事件条数 = ${String(eventCount)}` +
    `(**测试输入 · 非产品数值**);窗口总 Δt = ${String(elapsedWindowSeconds)} 秒(末个事件时刻 − 初始锚点时刻)`
  );
}

/** 校验事件序列:非空(R9)、时刻只增、`Δt` 非负(倒流即拒绝,不自行补数)。 */
function assertEvents(events: readonly WorldEventInput[]): void {
  if (events.length === 0) {
    throw new Error('事件序列不得为空(R9:窗口由事件入口/夹具指定,不得为空)');
  }
  let previous = -Infinity;
  for (const [index, event] of events.entries()) {
    if (!Number.isFinite(event.atEpochSeconds)) throw new Error(`事件时刻[${String(index)}]必须是有限数`);
    if (!Number.isFinite(event.elapsedSeconds) || event.elapsedSeconds < 0) {
      throw new Error(`事件[${String(index)}]的 Δt 必须是非负有限数(收到 ${String(event.elapsedSeconds)})`);
    }
    if (event.atEpochSeconds < previous) {
      throw new Error(`事件时刻必须只增:事件[${String(index)}]=${String(event.atEpochSeconds)} 早于上次 ${String(previous)}(不自行倒扣)`);
    }
    previous = event.atEpochSeconds;
  }
}

/** **推进到一个事件**:产出该事件时刻的一格观察(时刻与 `Δt` 都是入口给的,本层不重算)。 */
function advanceToEvent(index: number, event: WorldEventInput, inputs: WorldRunInputs): WorldObservation {
  // 「集合不许增删」(`世界标签库.md` L13)**挂在调用链上**:天气侧先跑类别守卫,再抽;
  // 事件表**不受**该守卫约束(它不是天气)。
  assertWeatherVocabulary(inputs.weatherWeights);
  // ★ 2026-10-16 所有者裁定「所有时间严格与现实同步」:原写法用**一条连续 PRNG 流**
  //   (`createPrng(anchor.seed)`),第 k 个输出取决于**前 k 次调用** ⇒ 天气由**事件到达次序**
  //   决定(`design-diff-world.md` #9 的偏差),而资产是「天气由 **时间** 决定,不由调用顺序决定」。
  //   ⇒ 改为**按段派生子流**:段序号 k ＝ **事件自己的真实时刻**(入口给,不在此处造)——
  //     零自走节拍、零「每小时一格」的格子宽度(格子即被删的 tick 口径),同一个时刻恒得同一结果。
  const step = event.atEpochSeconds;
  const weather = selectWeather(createPrngForStep(inputs.anchor.seed, step, 'wx').nextFloat(), inputs.weatherWeights);
  const picked = selectWeather(createPrngForStep(inputs.anchor.seed, step, 'ev').nextFloat(), inputs.eventWeights);
  return {
    index,
    atEpochSeconds: event.atEpochSeconds,
    elapsedSeconds: event.elapsedSeconds,
    weather,
    events: [picked],
  };
}

/** **结算一段事件窗口**:纯函数(同输入 ⇒ 逐字节同产出)。 */
export function runWorld(inputs: WorldRunInputs): WorldRunRecord {
  assertEvents(inputs.events);
  const observations: WorldObservation[] = [];
  for (const [index, event] of inputs.events.entries()) {
    observations.push(advanceToEvent(index, event, inputs));
  }
  const weatherValueSet = [...new Set(observations.map((item) => item.weather))].sort();
  const last = observations[observations.length - 1];
  const firstAt = observations[0].atEpochSeconds - observations[0].elapsedSeconds;
  const elapsedWindowSeconds = last.atEpochSeconds - firstAt;
  return {
    recordVersion: 1,
    anchorSha256: inputs.anchorSha256,
    seed: inputs.anchor.seed,
    elapsedWindowSeconds,
    eventCount: inputs.events.length,
    windowDeclaration: windowDeclaration(inputs.events.length, elapsedWindowSeconds),
    observations,
    weatherValueSet,
    modelCallCount: inputs.modelCallCount,
    zeroTokenScope: ZERO_TOKEN_SCOPE,
    shapeStatus: {
      worldStateFields: SHAPE_STUB,
      perceptionSixSteps: SHAPE_STUB,
      anchorSevenFields: SHAPE_STUB,
      registeredAs: SHAPE_STUB_REGISTERED_AS,
    },
    provenance: {
      anchorKind: '团队构造物 · 测试输入(最小默认锚点;**不是产品数据**,不得当真实世界数据)',
      windowKind: '测试输入 · 非产品数值(事件时刻未载 ⇒ 走夹具/事件入口)',
      notProductData: '本产出的输入均为测试输入;世界预设库数值已挂起(触发=接入真实锚点)',
    },
  };
}

// ───────── 承接原桶 `core/world/index.ts`（纯 barrel，392 行；WLD 合并单已删源）─────────
// 本件现即世界域的对外面：原桶的唯一引用方 `cli/world.ts` 已改指本件（`../core/world/world.js`）。
// 原桶头注**逐字**附后（其 `./index.js` 即已删的那件，路径已失效、文字未改）：
/*
 * core/world —— **世界系统**(阶段 4;纯代码)
 *
 * ⚠️ **本目录刻意不进入 `core/index.js` 这口桶**:角色侧若 import 那口桶,
 *    就会**传递地把世界拉进角色侧**(= spec §4「入」方向的那条边)。
 *    ⇒ 世界只经**自己的桶**(`./index.js`)被世界侧与 CLI 使用;
 *      角色侧只允许经**感知层产出的类型**(`../perception/`、`../../types/world.js`)接触它。
 *
 * 出处:`team/spec-stage4.md` §1／§4。
 */
// 原桶中 `from './world.js'` 的 6 名（SHAPE_STUB、SHAPE_STUB_REGISTERED_AS、ZERO_TOKEN_SCOPE、runWorld、windowDeclaration、WorldRunInputs）由本件自身声明并 export，故不再转发。
// 下列语句自原桶**原行搬运**，未改一个导出名、未改一行顺序。
export { createPrng, createPrngForStep, seedToState } from '../shared/prng.js';
export type { Prng } from '../shared/prng.js';
export {
  W0_STEP,
  WEATHER_NAMES,
  WEATHER_PERCENT_SUM,
  WEATHER_SET_SIZE,
  WEATHER_STATIC_PERCENT,
  WX_DOMAIN,
  assertWeatherVocabulary,
  initialWeather,
  selectWeather,
  weatherStaticWeights,
} from '../shared/weather.js';
export type { WeatherName, WeatherWeight } from '../shared/weather.js';
export {
  ATMOSPHERE_COMBO_COUNT,
  DUR_DOMAIN,
  SEGMENT_DURATION_SPAN,
  SEGMENT_HOURS_MAX,
  SEGMENT_HOURS_MIN,
  TRANSITION_MATRIX_STATUS,
  WX_STEP_DOMAIN,
  segmentDurationHours,
  segmentWeather,
  worldAtmosphereCombos,
} from './segment.js';
export type { WeatherTransitionWeights } from './segment.js';
export {
  DAYPART_NAMES,
  DAYPART_SET_SIZE,
  DAYPART_START_HOURS,
  DEFAULT_UTC_OFFSET_HOURS,
  daypartOf,
  hourOfDay,
} from '../shared/daypart.js';
export type { DaypartName } from '../shared/daypart.js';
export { assertSegmentAnchor, rebuildSegments } from './anchor.js';
export type { RebuildInput, RebuiltSegment, SegmentAnchor } from './anchor.js';
export { ENV_DESCRIPTION_RULE, assertWeatherDescriptions, describeWeather } from './env-description.js';
export type { WeatherDescription } from './env-description.js';
export { WORLD_SEQ_RULE, assertMonotonicWorldSeq, maxWorldSeq, newerThanCursor } from './world-seq.js';
export { CIV_SIDE_FIELDS, NATURE_SIDE_FIELDS, SIDE_RULE, assertPresetSides } from './preset-sides.js';
export type { PresetSides } from './preset-sides.js';
export {
  EVENT_POOL_RULE,
  SKY_ITEM,
  SKY_NOT_FROM_SIDES,
  assertNoSkyInSides,
  mergeEventPool,
} from './event-pool.js';
export {
  DERIVED_NOT_EVENT,
  PERIODIC_LANDING,
  THRESHOLD_RULE,
  assertDerivedNotEvent,
  crossedThreshold,
} from './periodic.js';
export type { PeriodicTrace } from './periodic.js';
export {
  BOUNDARY_SOURCE_RULE,
  PERCEPT_OUTPUTS,
  PERCEPT_OUTPUT_COUNT,
  PERCEPT_OUTPUT_SOURCES,
  PERCEPT_SOURCES,
  PerceptOutputError,
  assertPerceptOutputs,
  assertPerceptSource,
} from './percept-outputs.js';
export type { PerceptSource } from './percept-outputs.js';
export {
  SEQ_RULE,
  SEQUENCED_CLASS,
  WORLD_SEQ_FIELD,
  WORLD_STATE_CLASSES,
  WORLD_STATE_CLASS_COUNT,
  WorldStateClassError,
  assertSequencedEvent,
  assertWorldStateClasses,
} from './state-classes.js';
export {
  BOTH_HOLD_RULE,
  CURSOR_HOME,
  SOLE_WRITE,
  STATELESS_RULE,
  StatelessReaderError,
  WORLD_CURSOR_FIELD,
  assertStatelessReader,
} from './stateless-read.js';
export type { StatelessReader } from './stateless-read.js';
export {
  FILTER_OWNER_RULE,
  INTERACTION_KIND_COUNT,
  INTERACTION_KINDS,
  INTERACTION_WORLD_UPDATES,
  InteractionUpdateError,
  NO_ENV_CHANGE_KIND,
  assertInteractionKind,
  assertWorldUpdate,
} from './interaction-updates.js';
export type { InteractionKind } from './interaction-updates.js';
export {
  ALL_SPACE_RULE,
  EXAMPLE_DISCLAIMER,
  LIVING_ZONES,
  LivingSpaceError,
  WHOLE_SPACE_RULE,
  assertLivingZone,
  assertNoPositionTracking,
} from './living-space.js';
export type { LivingZone } from './living-space.js';
export {
  OUTDOOR_EXAMPLE_DISCLAIMER,
  OUTDOOR_KIND_COUNT,
  OUTDOOR_KINDS,
  OutdoorsError,
  PURE_ENVIRONMENT_RULE,
  assertOutdoorKind,
  assertPureEnvironment,
} from './outdoors.js';
export type { OutdoorKind } from './outdoors.js';
export {
  DAYPART_MODULATION_COLUMNS,
  DAYPART_MODULATION_LANDING,
  DAYPART_MODULATION_ROW_COUNT,
  DAYPART_MODULATION_ROWS,
  MODULATION_MARKS,
  assertDaypartModulation,
} from './daypart-modulation.js';
export type { DaypartModulationRow, ModulationMark } from './daypart-modulation.js';
export {
  NATURE_VISUAL_FIELDS,
  NATURE_VISUAL_LANDINGS,
  NATURE_VISUAL_SHAPE,
  WATER_ABSENT_RULE,
  WATER_MAY_BE_ABSENT,
  assertNatureVisuals,
  waterPresence,
} from './nature-visuals.js';
export type { NatureVisualField } from './nature-visuals.js';
export {
  SEASON_HINTS,
  SEASON_HINT_LANDING,
  SEASON_HINT_ROLE,
  SEASON_HINT_SET_SIZE,
  assertSeasonHint,
} from './season-hints.js';
export type { SeasonHint } from './season-hints.js';
// **未见 211 · 世界（第八组）**（`世界预设库.md` §一／§二／§六；`世界标签库.md` §四）:
export {
  CIV_ROOM_FIELDS,
  CIV_ROOM_LANDINGS,
  CIV_ROOM_SHAPES,
  assertCivRoomEntry,
  assertCivRoomField,
  assertCivRoomsSet,
} from './civ-rooms.js';
export type { CivRoomField } from './civ-rooms.js';
export {
  PRODUCT_COUNT_RULE,
  PRODUCT_FREEDOM_RULE,
  SIDES,
  SIDE_BOUNDARY_RULE,
  SIDE_ROWS,
  THRESHOLD_FINAL_RULE,
  THRESHOLD_OWNER_RULE,
  THRESHOLD_SHARED_RULE,
  assertSideName,
  assertThresholdNeedsBoth,
} from './orthogonal-sides.js';
export type { SideName } from './orthogonal-sides.js';
export {
  IDENTITY_FREE,
  LIBRARY_IS,
  LIBRARY_IS_NOT,
  LIBRARY_STATUS_KEYS,
  assertIdentityFree,
  assertLibraryStatus,
} from './library-status.js';
export type { LibraryStatusKey } from './library-status.js';
// **未见 211 · 世界（第十组）**（`世界系统.md` §6.1；`世界标签库.md` L34／L91／§三）:
export {
  TIME_SYNC_FORBIDDEN_MODES,
  TIME_SYNC_LANDING,
  TIME_SYNC_RULE,
  TimeSyncError,
  assertRealTimeSync,
} from './time-sync.js';
export type { TimeSyncForbiddenMode } from './time-sync.js';
export {
  GROUND_SOUND_RULE,
  GROUND_TEXTURE_BY_MOISTURE,
  GROUND_TEXTURE_RULE,
  GROUND_WEATHER_LANDING,
  GroundWeatherError,
  assertGroundSoundRule,
  assertGroundWeatherRule,
} from './ground-weather.js';
export {
  COMBO_CELL_COLUMNS,
  COMBO_CELL_RULE,
  COMBO_TABLE_FULL_RULE,
  COMBO_TABLE_PURPOSE_RULE,
  ComboCellError,
  assertComboCellSpeakable,
} from './combo-check.js';
export type { ComboCellColumn } from './combo-check.js';

// **原为 tick、现为事件驱动（2026-10-15 所有者裁定）**:
// `TICK_SECONDS`(= 3600 的「每小时一格」契约)**已删** —— 世界只在**事件到达**时结算,
// `Δt` 由事件时刻相减得出（`../event/anchor.ts`）。桶里因此少导出一个常量,不是漏写。
// **未见 211 · 世界（第十一组）**（`世界系统.md` §2.5／§2.7／§2.8／§7.1.1）:
export {
  ATTENTION_MEMORY_RULE,
  BOTH_NEEDED,
  EVENT_PATH_LINE,
  NEUTRAL_RULE,
  TENDENCY_DETAILS,
  TENDENCY_RULE,
  WORLD_PATHS,
  assertBothNeeded,
  assertNoEmotionProduced,
  assertTendencyNotValue,
  pathOf,
} from './modulation-paths.js';
export type { PathRow, WorldSource } from './modulation-paths.js';
// **未见 211 · 世界（第十二组）**（`世界系统.md` §1.1／§1.2）:
export {
  CHECKABLE_ASSERTION,
  COUPLING_RULE,
  DIRECTION_RULES,
  NO_READ_LIST,
  ONLY_JOB_RULE,
  SEPARATION_RULE,
  WRITE_BYPASS_RULE,
  WRITE_PATHS,
  assertNoCharacterStateRead,
  assertNoDirectEdge,
  assertWriteBypassesHer,
  writePathOf,
} from './world-boundary.js';
export type { WritePath, WritePathName } from './world-boundary.js';
// **未见 211 · 世界（第十三组）**（`世界系统.md` §9.6／§9.8）:
export {
  FORMS_RULE,
  FORM_ROWS,
  ONE_WAY_RULE,
  ONE_WAY_ROWS,
  WRITE_NOT_SPEECH_RULE,
  GodActError,
  assertConstrainsWriteNotSpeech,
  assertGodActForm,
  assertOneWay,
} from './wall-verdicts.js';
export type { GodActDisposal, GodActForm } from './wall-verdicts.js';
// **未见 211 · 世界（第十四组）**（`世界系统.md` §3.1／§6.3／§9.1）:
export {
  AUDITABLE_SINGLE_ENTRY_RULE,
  MULTI_ENTRY_COST_RULE,
  CACHE_REFRESH_NOT_ADVANCE_RULE,
  TIME_PERCEPTION_OWNER_RULE,
  UNIQUE_FILTER_SITE_RULE,
  WORLD_CLOCK_ONLY_RULE,
  WORLD_RECOMPUTABLE_RULE,
  assertNotWorldDuty,
  assertCacheRefreshNotAdvance,
  soleEntry,
} from './miss-world14.js';
// **未见 211 · 世界（第十五组）**（`世界系统.md` §9.2／§9.5／§9.7 丙）:
export {
  BEFORE_WRITE_ALLOWED_RULE,
  COST_NOT_ANNOUNCED_RULE,
  DIFFERENCE_IS_ESSENTIAL_RULE,
  EXISTENCE_TO_VARIABLE_RULE,
  HARM_IS_NOT_THE_MEASURE_RULE,
  JUDGMENT_NOT_MODULE_RULE,
  NO_NEW_MECHANISM_RULE,
  assertCostNotAnnounced,
  assertHarmIsNotTheMeasure,
  assertJudgmentNotModule,
} from './miss-world15.js';
// **未见 211 · 世界（第十六组）**（`世界系统.md` §3.1／§5.1.2／§9.7 甲）:
export {
  RANDOM_EVENT_FROM_SEED_RULE,
  STANCE_NOT_PROHIBITION_RULE,
  WORLD_IS_PURE_FUNCTION_RULE,
  assertRandomEventFromSeed,
  assertStanceNotProhibition,
  assertWorldIsPureFunction,
} from './miss-world16.js';
// **未见 211 · 世界（第十七组）**（`世界系统.md` §2.3.1／§7.1／§9.7）:
export {
  FILTER_IS_NOT_A_CHARACTER_RULE,
  PERCEPTION_READS_WORLD_ONLY_RULE,
  WORLD_NOT_EMOTION_REMOTE_RULE,
  assertFilterIsNotACharacter,
  assertPerceptionReadsWorldOnly,
  assertWorldNotEmotionRemote,
} from './miss-world17.js';
// **未见 211 · 世界（第十八组）**（`世界系统.md` §9.3／§9.4／§9.7 戊）:
export {
  SAFETY_LAYER_SILENT_UNLESS_FACED_RULE,
  SPEECH_IS_A_WRITE_ATTEMPT_RULE,
  SYSTEM_SHOULD_NOT_STEP_IN_RULE,
  assertSafetyLayerSilentUnlessFaced,
  assertSpeechIsAWriteAttempt,
  assertSystemShouldNotStepIn,
} from '../shared/miss-world18.js';
// **未见 211 · 世界（第十九组）**（`世界系统.md` §9.6）:
export {
  SHE_DOES_NOT_BECOME_ANOTHER_RULE,
  WRITE_REJECTED_SPEECH_PASSED_RULE,
  assertSheDoesNotBecomeAnother,
  assertWriteRejectedButSpeechPassed,
} from './miss-world19.js';
// **C 类第 6 条 `partial-6`**（`世界系统.md` §八 更新顺序五步 L645–L654；主表锚 L77）：
export {
  STEP2_READS,
  STEP3_OUTPUTS,
  UPDATE_ORDER,
  UPDATE_STEP_COUNT,
  WORLD_LAYER,
  assertUpdateOrder,
  freshEvents,
  noticedEvents,
  updateOrderViolations,
} from './update-order.js';
export type { Anchor, SeqEvent, UpdateOrderOwner, UpdateStep } from './update-order.js';
// **C 类第 7 条 `partial-7`**（`世界系统.md` §6.3 时间感知三层 L540–L546；主表锚 L76）：
export {
  STEP_ANCHORED_LAYER,
  STEP_ANCHOR_QUOTE,
  TIME_PERCEPTION_LAYERS,
  TIME_PERCEPTION_LAYER_COUNT,
  assertTimePerceptionLayers,
  layerByTrigger,
  timePerceptionViolations,
} from './time-perception-layers.js';
export type { TimePerceptionLayer } from './time-perception-layers.js';
// **C 类第 12 条 `partial-12`**（`世界系统.md` §2.4 甲 七种天气调制表；主表内容锚「七种天气调制表」）：
export {
  MODULATION_LANDINGS,
  WEATHER_MODULATIONS,
  WEATHER_MODULATION_COLUMNS,
  WEATHER_MODULATION_COUNT,
  assertWeatherModulations,
  weatherModulationOf,
  weatherModulationViolations,
} from './weather-modulation.js';
export type { WeatherModulation } from './weather-modulation.js';
// **成批推进 · world**（`世界预设库.md` §三／§四 字段形态；`世界标签库.md` §三 十六格）：
export {
  CIV_FIELD_COUNT,
  CIV_FIELD_NAMES,
  EVENT_WEIGHT_MAX,
  EVENT_WEIGHT_MIN,
  NATURE_FIELD_COUNT,
  NATURE_FIELD_NAMES,
  assertClimateWeights,
  assertEventCatalog,
  assertH0Inputs,
  assertPresetEvent,
  assertPresetIdentity,
  normalizeClimateRow,
} from './preset-fields.js';
export type { PresetEvent } from './preset-fields.js';
export {
  CIV_ORDER_PER_NATURE,
  COMBO_TABLE,
  assertComboTableFull,
  comboOf,
} from '../shared/combo-table.js';
export type { ComboCell } from '../shared/combo-table.js';

