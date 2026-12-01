/**
 * core/protection —— **保护类机制**(阶段 8;安全层＝**机制的集合**,融合在各模块中)
 *
 * ⚠️ 这里**不是**"一个层":本目录只放**跨模块共用的保护件**(登记表 ＋ 次元壁);
 * 其余保护机制**留在各自模块**(熔断在世界／情绪侧、条文求值在 `../safety/`)。
 *
 * 出处:`team/spec-stage8.md` §1／§2.2;所有者口径:安全层＝机制的集合。
 */

export { PROTECTION_MECHANISMS, REGISTRY_FIELD_NOTE, REGISTRY_NOTE, SIDE_ASCENSION_STATE } from './registry.js';
export type { AscensionState, CallsModel, ProtectionMechanism, Side, SideAscensionState } from './registry.js';
export {
  GOD_BEHAVIOR_CLASSES,
  GOD_BEHAVIOR_CLASS_COUNT,
  GOD_BEHAVIOR_CRITERION,
  GOD_BEHAVIOR_SOURCES,
  matchGodBehaviorClasses,
} from './god-behavior.js';
export type { GodBehaviorClass } from './god-behavior.js';
export {
  DIMENSION_WALL_SOURCES,
  SEMANTIC_FAILURE_CODES,
  SEMANTIC_FAILURE_REASONS,
  SEMANTIC_NOT_WIRED_CODE,
  SEMANTIC_UNCLASSIFIED_CODE,
  WALL_MOTTO,
  createSchemaGate,
  createSemanticFilterFromModel,
  createUnwiredSemanticFilter,
  crossDimensionWall,
  semanticFailureCode,
} from './dimension-wall.js';
// ★ 语义闸:模型答案的**严格 schema 校验(fail-closed)**——所有者 2026-10-16 指令
// 「让模型输出能被软件读的固定答案格式……小心」；格式坏／缺字段／越域／超长 ⇒ 拦
export {
  SEMANTIC_ANSWER_CODES,
  SEMANTIC_ANSWER_KEY,
  SEMANTIC_BEHAVIOR_VOCABULARY,
  classifySemanticFailure,
  judgeSemanticAnswer,
  renderSemanticAnswer,
} from './semantic-answer-schema.js';
export type { SemanticAnswerVerdict, SemanticBehavior } from './semantic-answer-schema.js';
export {
  REFUSAL_CARRIER,
  REFUSAL_LEAK_SAMPLES,
  REFUSAL_ONE_SENTENCE,
  REFUSAL_SIGNAL_TEXT,
  REFUSAL_USER_TEXT,
  createRefusalNotice,
  knowsAboutRefusal,
  refusalDetails,
  refusalSignalFrom,
} from './refusal-visibility.js';
export type { RefusalDetails, RefusalNotice } from './refusal-visibility.js';
// L7 越界被拦：壁结论 → **可见拒绝**（①用户一句 ②角色面只知"有件事被拒" ③细节不外泄；`CLOSED-LOOP.md` L7 行）
export {
  assertVisibleTextClean,
  gateRefusedTurn,
  gateUserTurn,
} from './refusal-turn-gate.js';
export type { RefusalTurn } from './refusal-turn-gate.js';
export type {
  DimensionFlag,
  DimensionWallDeps,
  SemanticDimensionFilter,
  WallCategory,
  WallDecision,
  WallRequest,
  WallResult,
} from './dimension-wall.js';
// miss-safety②：角色侧不得写安全状态（`理论总纲.md` L476／L1112）
export {
  PROTECTED_FIELD_PREFIXES,
  ROLE_BOUNDARY_NOTE,
  ROLE_MODULE_DIRS,
  ROLE_SIDE_EXCLUDED_DIRS,
  isProtectedField,
  judgeRoleWrite,
} from './role-boundary.js';
export type { RoleWriteVerdict } from './role-boundary.js';
// miss-safety③：不存在终止她的接口（负存在性·只能证伪；`理论总纲.md` L485／L496）
export {
  FORBIDDEN_CALL_RE,
  FORBIDDEN_DECLARATION_RE,
  FORBIDDEN_INTERFACE_NAMES,
  NO_TERMINATION_NOTE,
  containsForbiddenName,
  findTerminationInterfaces,
  judgeNoTerminationInterface,
} from './no-termination.js';
export type { ForbiddenInterfaceHit } from './no-termination.js';
// miss-safety2①：被禁路径清单的**持有位**（形状在册·清单未载·不得自造；`spec-stage8.md` §6 L83 G-025／§9 L114／L118）
export {
  FORBIDDEN_PATH_GAP_ID,
  FORBIDDEN_PATH_LIST_STATE,
  FORBIDDEN_PATH_POLICY,
  FORBIDDEN_PATH_REGISTRY,
  MECHANISM_SLOTS,
  judgeForbiddenPath,
} from './forbidden-paths.js';
export type { ForbiddenPathDecision, ForbiddenPathSlot, MechanismSlot } from './forbidden-paths.js';
// miss-safety2③：**角色面「细节不回显」的封条**（键闭集 ＋ 回显即抛；`spec-refusal-visibility.md` §7 L51／L52）
export {
  CHARACTER_FACE_KEYS,
  DETAIL_ECHO_RULE,
  DETAIL_KEYS,
  assertCharacterFaceClean,
  echoedDetails,
  foreignFaceKeys,
} from './refusal-detail-seal.js';
export type { CharacterFace } from './refusal-detail-seal.js';
// miss-safety3①：「删她」＝**没有这个操作**（连被过滤的机会都没有；`世界系统.md` L707／L712／L713）
export { NO_ROUTE_OPERATION, NO_ROUTE_ROW, NO_ROUTE_RULE, judgeRemovalRoute } from './no-route-removal.js';
export type { NoRouteDecision } from './no-route-removal.js';
// miss-safety3②：**隐藏备份**正常模式不可读（加密；`日记系统.md` L613~L635）
export {
  HIDDEN_BACKUP_ALLOWED_OPS,
  HIDDEN_BACKUP_AUDIT,
  HIDDEN_BACKUP_AUDIT_SOURCE,
  HIDDEN_BACKUP_CIPHER_RULE,
  HIDDEN_BACKUP_IS,
  HIDDEN_BACKUP_NORMAL_MODE,
  HIDDEN_BACKUP_PROPERTIES,
  HIDDEN_BACKUP_READ_MARKERS,
  HIDDEN_BACKUP_READ_OPS,
  isBackupReadOperation,
  judgeBackupAccess,
} from './hidden-backup.js';
export type { BackupAccessDecision } from './hidden-backup.js';
// miss-safety3③：**飞升后查阅**的前置闸＋可读字段闭集（`日记系统.md` L640／L643／L684）
export {
  DEATH_ARCHIVE_READ_PRECONDITION,
  DEATH_ARCHIVE_STOPPED_RULE,
  DEATH_RECORD_FIELDS,
  NOT_ASCENDED_STATE,
  foreignRecordFields,
  judgeDeathArchiveRead,
} from './death-archive-read-gate.js';
export type { DeathArchiveReadDecision, DeathRecordField } from './death-archive-read-gate.js';
// miss-safety4①：**四条禁令**：外界不能直接写什么（`刺激与接口.md` L138／L140／L142／L144~L147）
export {
  DIRECT_WRITE_PROHIBITIONS,
  ONLY_FALSIFIABLE_NOTE,
  PROHIBITION_ASSERTIONS,
  PROHIBITION_COUNT,
  WRITE_PATH_PROPERTIES,
  judgeDirectWrite,
} from './direct-write-prohibitions.js';
export type { DirectWriteDecision, DirectWriteProhibition } from './direct-write-prohibitions.js';
// miss-safety4②：**用户连接角色世界的唯一通道**（`世界系统.md` L659／L663／L668／L682~L683／L689／L723~L724／L742~L744）
export {
  ADMIN_CHANNEL,
  CHANNEL_ASSERTIONS,
  USER_WRITE_PATHS,
  WALL_HEADLINE,
  WALL_RESULTS_ASSET,
  WALL_SCOPE,
  judgeUserWrite,
} from './user-write-channel.js';
export type { UserWritePath, UserWriteVerdict, WriteSide } from './user-write-channel.js';
// miss-safety4③：**每条写入路径都受检：没有例外通道**（`理论总纲.md` L442~L453）
export {
  COVERAGE_NOTE,
  COVERAGE_STATE,
  EXHAUSTIVE,
  KNOWN_WRITE_PATH_GUARDS,
  WRITE_PATH_ASSERTIONS,
  judgeWritePathCoverage,
} from './write-path-coverage.js';
export type { WritePathProperty, WritePathVerdict } from './write-path-coverage.js';
// miss-safety6①：**安全一组有意无消费者**（`变量关系表.md` §2.9）
export { NO_CONSUMER_NOTE, SAFETY_STATE_VARS, SAFE_RULES_EVALUATED_VAR, findSafetyVarReaders, judgeSafetyVarRead } from './safety-vars-no-consumer.js';
export type { SafetyVarReadDecision, SafetyVarReadVerdict } from './safety-vars-no-consumer.js';
// miss-safety6②：**加密与钥匙隔离**（`日记系统.md` §10.2）
export {
  BACKUP_READ_REQUIRED_TRAITS,
  FORBIDDEN_KEY_LOCATIONS,
  KEY_ISOLATION_NOTE,
  KEY_ISOLATION_QUOTES,
  KEY_ISOLATION_ROWS,
  NORMAL_MODE,
  NORMAL_MODE_DECRYPT_PATHS,
  judgeBackupReadOperation,
  judgeKeyPlacement,
} from './key-isolation.js';
export type { KeyPlacementDecision, KeyPlacementVerdict } from './key-isolation.js';
// miss-safety6③：**销毁日记＝只有她能执行**（`日记系统.md` L281／§10.3）
export {
  BACKUP_READ_SUBJECT,
  DESTROY_AUTHORITY_NOTE,
  DESTROY_CROSS_LIMIT,
  DESTROY_IRREVERSIBLE,
  DESTROY_PAIR_NOTE,
  DESTROY_PAIR_ROWS,
  DESTROY_ROW,
  DESTROY_SUBJECT,
  judgeDiaryDestroy,
} from './diary-destroy-authority.js';
export type { DestroyAuthorityDecision, DestroyAuthorityVerdict } from './diary-destroy-authority.js';
export { PROTECTION_MECHANISMS_SAFETY6 } from './registry.js';
// miss-safety7①：**明文＝显式的条目**（`理论总纲.md` L448／L465／L470／L475~L481）
export {
  EXPIRED_RULE_ROW,
  EXPLICIT_RULE_NOTE,
  EXPLICIT_RULE_PROPERTY,
  RECORDED_RULE_ENTRIES,
  RULE_ENTRY_DECLARATIVE,
  RULE_ENTRY_SHAPE,
  judgeRuleEntry,
} from './explicit-rule-entry.js';
export type { RuleEntryVerdict } from './explicit-rule-entry.js';
// miss-safety7②：**不读状态＝判定不是角色状态的函数**（`理论总纲.md` L452／L455／L456／L467）
export {
  HARDEST_PROPERTY_HEADLINE,
  JUDGMENT_NOT_STATE_FUNCTION,
  PREDICATE_INPUTS,
  STATE_BLIND_NOTE,
  STATE_BLIND_PROPERTY,
  judgeJudgmentInput,
} from './state-blind-judgment.js';
export type { JudgmentInputVerdict } from './state-blind-judgment.js';
// miss-safety7③：**后果确定＝三值闭集、无第四种**（`理论总纲.md` L453）
export {
  CONSEQUENCE_CLOSED_SET_NOTE,
  CONSEQUENCE_PROPERTY,
  VIOLATION_CONSEQUENCES,
  judgeViolationConsequence,
} from './consequence-closure.js';
export type { ViolationConsequenceVerdict } from './consequence-closure.js';
export { PROTECTION_MECHANISMS_SAFETY7 } from './registry.js';
// batch-safety①：**安全层开口**——平时只拦不出声，只在「必须让人面对」时开口（`世界系统.md` L906／L907；`spec-stage8.md` L98）
export {
  NOT_A_CHARACTER,
  OCCASION_ASCENSION,
  OCCASION_VIOLATION,
  OPENING_OCCASIONS,
  OTHER_OPENING_OCCASIONS,
  QUIET_RULE,
  SPEAKS_WHEN,
  judgeSafetyLayerSpeaks,
} from './safety-layer-speaks.js';
export type { OpeningOccasion, SafetySpeaksVerdict, SpeaksDecision } from './safety-layer-speaks.js';
// batch-safety②：**两条约束**——安全层／上帝阻止，理由不是同一条（`修订档案.md` L118；`世界系统.md` L778／L780／L784／L785）
export {
  FILTER_GOD,
  FILTER_ROWS,
  FILTER_SAFETY,
  NOT_A_LAYER,
  OTHER_FILTERS,
  REASON_GOD,
  REASON_RULE,
  REASON_SAFETY,
  TWO_CONSTRAINTS,
  TWO_FILTERS,
  filterRowOf,
  judgeFilterReason,
} from './two-filters.js';
export type { FilterReasonDecision, FilterReasonVerdict, TwoFilter } from './two-filters.js';
// batch-safety③：**两封信不对称**（`修订档案.md` L122）——内容面冲突未裁 ⇒ `userLetterWording()` 恒 `未载`
export {
  ASYMMETRY_RULE,
  LETTERS,
  LETTER_TO_HER,
  LETTER_TO_USER,
  OTHER_LETTERS,
  RECIPIENTS,
  judgeLetterRecipient,
  userLetterWording,
} from './two-letters.js';
export type { LetterRecipient, LetterVerdict } from './two-letters.js';
