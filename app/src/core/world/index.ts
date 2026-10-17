/**
 * core/world —— **世界系统**(阶段 4;纯代码)
 *
 * ⚠️ **本目录刻意不进入 `core/index.js` 这口桶**:角色侧若 import 那口桶,
 *    就会**传递地把世界拉进角色侧**(= spec §4「入」方向的那条边)。
 *    ⇒ 世界只经**自己的桶**(`./index.js`)被世界侧与 CLI 使用;
 *      角色侧只允许经**感知层产出的类型**(`../perception/`、`../../types/world.js`)接触它。
 *
 * 出处:`team/spec-stage4.md` §1／§4。
 */

export { createPrng, createPrngForStep, seedToState } from './prng.js';
export type { Prng } from './prng.js';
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
} from './weather.js';
export type { WeatherName, WeatherWeight } from './weather.js';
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
} from './daypart.js';
export type { DaypartName } from './daypart.js';
export {
  SHAPE_STUB,
  SHAPE_STUB_REGISTERED_AS,
  ZERO_TOKEN_SCOPE,
  runWorld,
  windowDeclaration,
} from './world.js';
export type { WorldRunInputs } from './world.js';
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
} from './miss-world18.js';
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
} from './combo-table.js';
export type { ComboCell } from './combo-table.js';
