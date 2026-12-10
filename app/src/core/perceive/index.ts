/**
 * core/perceive —— 感知层**只读面**与「表现」判据（未见211·感知与评价）
 *
 * ⚠️ 与 `../perception/` 的分工：`perception` 是既有的**中性搬运**实现（`perceiveObservation`）；
 *    本桶只落**可判面**（感知层读角色状态只两项、「表现」按量类型分派、§六 验收条件），
 *    二者**互不引用**，本件一字未改 `perception/**`。
 *
 * 导出面**零写入口**（无 write／save／commit／update／set／put／append／create／delete／remove 命名）。
 */
export {
  PERCEPT_CHARACTER_READS,
  PERCEPT_CHARACTER_WRITES,
  AFFECTION_FOUR_IDS,
  assertCharacterReads,
  PerceptionReadError,
} from './character-reads.js';
export type { CharacterRead, CharacterReadKind } from './character-reads.js';
export {
  MANIFESTATION_CRITERIA,
  assertManifestationCriteria,
  assertEveryStateVariableHasManifestation,
  ManifestationError,
} from './manifestation.js';
export type { ManifestationCriterion, ManifestationEntry, QuantityClass } from './manifestation.js';
// 六类刺激 × 需要模型 ＋ 六种落点 A–F × 时间行为（`刺激与接口.md` L21／L124；纯登记、不做实现）
export {
  STIMULUS_CLASSES,
  LANDING_POINTS,
  CLASS_LANDING_CODES,
  APPRAISAL_LANDING_ROWS,
  landingsOfStimulus,
  targetDimensionsOf,
  assertStimulusLandingTable,
  StimulusLandingError,
} from './stimulus-classes.js';
export type { StimulusClass, LandingPoint } from './stimulus-classes.js';
