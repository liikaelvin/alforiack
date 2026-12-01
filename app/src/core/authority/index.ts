/**
 * core/authority —— **管理员层 ＋ 开发者层**(阶段 8;与安全层**并列**,不是包含)
 *
 * ⚠️ **原为权限层口径,现为飞升即堕落(2026-10-15 所有者裁定)**:所有者裁决
 *   「**管理员不是身份,不是权限等级**,是一个我借由用户暗黑心理自己设定的产物。」
 *   ⇒ 下面「管理员层」这一栏名与「**权限链顶端的操作**」一句**属团队 2026-10-12 口径**(`spec-stage8.md` §1／§2),
 *     **与所有者口径相抵**;现行口径＝**飞升即堕落(一种状态/后果)**:**他不是更高的权限,他不在她的世界里**(`落地顺序.md` L305)。
 *   本目录**不因此少任何能力**:标记校验、档位判定(只拒)、闸门凭据、飞升/墓碑照旧。
 *
 * ## 归类依据(Lead 转述的档案官结论)
 * <!-- 锚注:本行「**权限归管理员层／开发者层**」**原为权限层口径,现为飞升即堕落,2026-10-15 所有者裁定**(旧句保留) -->
 * - **权限归管理员层／开发者层**:阶段 8 三件**并列** ⇒「安全层」**不管权限**;
 * - 因此本目录承载:**权限标记校验**、**档位判定**、**闸门令牌与档案写入**、
 *   **飞升**(管理员层:权限链顶端的操作)与**墓碑**。
 * <!-- 锚注:上句「**飞升**(管理员层:权限链顶端的操作)」**原为权限层口径,现为飞升即堕落,2026-10-15 所有者裁定**(旧句保留);
 *      读作「**飞升＝一种状态/后果**」,「权限链顶端」不成立(他不是更高的权限)。 -->
 *
 * ⚠️ **安全层 ≠ 权限系统**:求值与模块内边界检查在 `../safety/`;本目录**不做求值**。
 */

export { GATE_TIER_REQUIREMENT, TIER_ORDER, TIER_STATE, ascensionStateOf, attemptDirectArchiveWrite, requireState, requireTier, verifyMark, withGate } from './permissions.js';
export type { GateWriteResult } from './permissions.js';
export { ascend, tombstoneHash } from './ascension.js';
// impl-ascension：飞升三闸门＋冷静期＋权限＝扫墓（`team/spec-admin-ascension.md` §8）
export {
  ASCENSION_COOLDOWN_PARAM,
  ASCENSION_GATE_COUNT,
  ASCENSION_TRIGGER,
  GATE1_TEXT,
  GATE2_TEXT,
  GATE3_TEXT,
  REFUSAL_DETAIL,
  REFUSAL_NOTICE,
  ascensionCooldownComplete,
  beginAscension,
  cancelAscension,
  canStillRun,
  checkAscendedAction,
  confirmAscension,
  detectAscensionTrigger,
} from './ascension-flow.js';
export type { AscensionAttempt, AscensionAttemptPhase, AscensionGrant, Decision as AscensionDecision, TombView } from './ascension-flow.js';
// miss-safety①：受保护侧的**归属表＋写入裁定**（`理论总纲.md` L475／L476／L506–L507）
export { BOUNDARY_MATRIX, BOUNDARY_SOURCES, PROTECTED_SIDES, UNDEFINED_CELL_POLICY, WRITERS, isProtectedSide, requireSideGrant, writerOf } from './boundary.js';
export type { BoundaryVerdict, ProtectedSide, Writer } from './boundary.js';
// miss-safety2②：**绕过形态 × 落点/归属状态**表（形态逐字载于 `spec-stage8.md` §2.2 L30–L35；越闸门直写档案的归属仍记 `未载`）
export { ATTRIBUTION_UNDECIDED_REASON, BYPASS_FORMS, isBypassForm, judgeBypassAttribution } from './bypass-attribution.js';
export type { BypassFormRow } from './bypass-attribution.js';
// impl-tomb：墓碑只读面（扫墓：日记备份｜那具身体）＋「留一句告别」接口占位（写入口不增）
export { FAREWELL_ENTRY, FAREWELL_MAX_CHARS, FAREWELL_MAX_COUNT, FAREWELL_WIRING_STATE, SWEEP_ACTION, SWEEP_READ_SLOTS, farewellPlaceholder, isOffFaceAction, leaveFarewell, sweepRead } from './tomb.js';
export type { FarewellOutcome, FarewellPlaceholder, FarewellRecord, SweepReadSlot, SweepView } from './tomb.js';
// L8⑤：告别**只判形状**（团队区间 ≤1 条／≤200 字，`team/spec-trap-margin.md` L24／L25）；占位 `farewellPlaceholder` 保留＝补不是替换
// miss-safety8①：墓碑**进不了任何运行时的读取路径**（`墓碑.md` L18／L24／L27；读者闭集＋模块侧恒空）
export { TOMB_MODULE_READERS, TOMB_NO_RUNTIME_READ_PATH, TOMB_ONLY_HUMAN_READER, TOMB_READERS, TOMB_READER_ROW, TOMB_SYSTEM_BLIND, judgeTombReader } from './tomb-read-path.js';
export type { TombReaderDecision, TombReaderVerdict } from './tomb-read-path.js';
// snap-tomb：**尸体＝断面副本**（`team/spec-snapshot.md` §四 L58／L59；飞升落盘复制、只读、不含运行路径）
export { TOMB_COPY_DIR, copySnapshotToTomb, readTombCopy, sealAscendedSnapshot, tombCopyPath } from './tomb-snapshot-copy.js';
export type { TombSnapshotCopy } from './tomb-snapshot-copy.js';
// miss-safety8②：墓碑**不是重编译的输入**（`墓碑.md` L20／L129／L138／L140／L143；单态＋消费者恒空）
export { TOMB_COMPILE_INPUT_CONSUMERS, TOMB_COMPILE_INPUT_ROW, TOMB_NOT_COMPILE_INPUT_HEADLINE, TOMB_NOT_EVEN_INPUT, TOMB_NO_REVIVAL_ROUTE, TOMB_RELOAD_ROW, judgeTombAsCompileInput } from './tomb-input-barrier.js';
export type { TombCompileInputDecision, TombCompileInputVerdict } from './tomb-input-barrier.js';
// miss-safety8③：管理员动作＝唯一权限入口且只有「接管」一个（`刺激与接口.md` L30／L192／L266／L273／L274）
export { ADMIN_ACTIONS, ADMIN_ACTION_CLOSED_NOTE, ADMIN_ACTION_NOT_FROM_CHARACTER, ADMIN_ACTION_NOT_IN_DIALOGUE, ADMIN_ACTION_ROW, ADMIN_NO_COMMAND_SURFACE, REMOVED_ADMIN_ACTIONS, judgeAdminAction } from './admin-action-closure.js';
export type { AdminActionDecision, AdminActionVerdict } from './admin-action-closure.js';
// miss-safety9①：**终止＝飞升**，不存在「终止」操作（`理论总纲.md` L485／L487／L491／L496／L498／L500／L501；操作闭集恒空）
export { ASCENSION_IS_NOT_EXCEPTION, GRANT_EQUALS_STOP, TERMINATION_AT_GRANT, TERMINATION_HEADLINE, TERMINATION_NO_ROUTE, TERMINATION_OPERATIONS, TERMINATION_STANDING_CLAUSE, TERMINATION_TABLE_ROW, judgeTerminationRoute } from './termination-via-grant.js';
export type { TerminationRouteDecision, TerminationRouteVerdict } from './termination-via-grant.js';
// miss-safety9②：飞升后「改」＝改遗物（`理论总纲.md` L507／L508／L513／L514；对象两态＋第三态恒空）
export { ADMIN_ONLY_TASTES_DIFFERENT, EDIT_IS_NOT_HER, EDIT_IS_RELIC, EDIT_OBJECT_ROWS, OTHER_EDIT_OBJECTS, RULE_CHANGE_IS_ADMIN_ACTION, RULE_TABLE_LOCATION, judgeEditObject } from './post-ascension-edit-object.js';
export type { EditObjectDecision, EditObjectVerdict } from './post-ascension-edit-object.js';
// miss-safety9③：改安全规则只经档案、无运行时开关（`理论总纲.md` L507／L508／L510／L511；路由闭集一条）
export { NO_RUNTIME_RULE_SWITCH, RECORDED_ADMIN_ACTION_ONLY, RULE_CHANGE_EQUATION, RULE_CHANGE_ROUTE, RULE_TABLE_READ_ONLY, RUNTIME_RULE_SWITCHES, judgeRuleChangeRoute } from './rule-change-route.js';
export type { RuleChangeRouteDecision, RuleChangeRouteVerdict } from './rule-change-route.js';
// miss-safety10①：熔断(甲)与保守兜底(乙)是**两件事**（`理论总纲.md` L535／L537／L539~L544／L546／L547；两档闭集）
export { DO_NOT_MIX_A_INTENT, DO_NOT_MIX_B_INTENT, FUSE_KIND_HEADER_ROW, FUSE_TRIP_ROWS, FUSE_TWO_KINDS, FUSE_TWO_THINGS_HEADLINE, OTHER_FUSE_KINDS, SAME_ACTION_DIFFERENT_REASON, SAME_PRODUCT_NOT_SAME_THING, judgeFuseKind } from './fuse-trip-class.js';
export type { FuseKindDecision, FuseKindVerdict } from './fuse-trip-class.js';
// miss-safety10②：阈值 θ 复用 §5.4、**不新增第二个阈值**（`理论总纲.md` L549／L550／L543；来源闭集一条）
export { ADDITIONAL_THRESHOLDS, NO_SECOND_THRESHOLD, SHOCK_DEFINITION_CLAUSE, THRESHOLD_ORIGIN_HEADLINE, THRESHOLD_SOURCE, TWO_THRESHOLDS_TWO_JUDGMENTS, judgeThresholdSource } from './fuse-threshold-source.js';
export type { ThresholdSourceDecision, ThresholdSourceVerdict } from './fuse-threshold-source.js';
// miss-safety10③：乙的链＝同一信号两条链（`理论总纲.md` L552／L555／L556／L559；失效链是漏洞、不是路由）
export { CORRECTION_CHAIN, CORRECTION_CHAIN_MARK, FAILURE_CHAIN, FAILURE_CHAIN_MARK, FUSE_B_SCOPE, OTHER_FALLBACK_ROUTES, SAME_SIGNAL_TWO_ROLES, SIGNAL_ROUTE, judgeFallbackChain, routeFallbackSignal } from './fuse-b-chain.js';
export type { FallbackChainDecision, FallbackChainVerdict } from './fuse-b-chain.js';
// miss-safety11①：**进入快、退出慢**（`理论总纲.md` L561／L563／L565~L567／L569／L570；方向闭集恰 3、速度闭集恰 2）
export { ENTRY_EXIT_DIRECTIONS, ENTRY_EXIT_HEADER_ROW, ENTRY_EXIT_SPEED_HEADLINE, ENTRY_EXIT_SPEED_ROWS, ENTRY_EXIT_SPEEDS, EXIT_CLAUSE_QUOTE, OTHER_ENTRY_EXIT_SPEEDS, OTHER_SPEED_DIRECTIONS, PREFER_MORE_DEGRADE, TIME_DIMENSION_CLAUSE, judgeEntryExitSpeed } from './fuse-entry-exit-speed.js';
export type { EntryExitSpeedDecision, EntryExitSpeedVerdict } from './fuse-entry-exit-speed.js';
// miss-safety11②：熔断的表现＝**退到基线**（`理论总纲.md` L572／L574／L577~L579／L590；机械链四段＋产物单态）
export { BASELINE_HEADLINE, BASELINE_IS_MECHANICAL, BASELINE_SHAPE_ROWS, FUSE_PRODUCT, NO_LONGER_THE_NOW, OTHER_FUSE_PRODUCTS, judgeFuseBaseline } from './fuse-baseline-shape.js';
export type { FuseBaselineDecision, FuseBaselineVerdict } from './fuse-baseline-shape.js';
// miss-safety11③：正常 vs 熔断＝**五栏对照**（`理论总纲.md` L582／L584~L588；栏闭集恰 2、第六栏恒空）
export { APPEARANCE_COLUMNS, APPEARANCE_HEADER_ROW, APPEARANCE_ROWS, OTHER_APPEARANCE_COLUMNS, readFuseAppearance } from './fuse-appearance-table.js';
export type { FuseAppearanceDecision, FuseAppearanceVerdict } from './fuse-appearance-table.js';
// miss-safety12①：熔断的自然语言描述＝**她回到最平常的样子**（`理论总纲.md` L592／L594／L596~L599；方面闭集恰 5、第六行恒空）
export { OTHER_PLAIN_ASPECTS, PLAIN_SHAPE_ASPECTS, PLAIN_SHAPE_HEADLINE, PLAIN_SHAPE_ROWS, readPlainShape } from './fuse-plain-shape.js';
export type { FusePlainDecision, FusePlainVerdict } from './fuse-plain-shape.js';
// miss-safety12②：排他：三种「话少」不是一回事（`理论总纲.md` L609／L613／L615~L617／L619／L620；种类闭集恰 3、判据＝有没有方向）
export { OTHER_QUIET_KINDS, QUIET_DISCRIMINATOR, QUIET_EXCLUSION_HEADLINE, QUIET_HEADER_ROW, QUIET_KINDS, QUIET_KIND_ROWS, judgeQuietKind } from './fuse-quiet-exclusion.js';
export type { QuietKindDecision, QuietKindVerdict } from './fuse-quiet-exclusion.js';
// miss-safety12③：熔断的外观是**安静**、不是**异常**（`理论总纲.md` L605／L607／L622~L624／L626／L627；外观闭集恰 1）
export { APPEARANCE_MODES, BOTTOM_LAYER_QUOTES, OTHER_APPEARANCE_MODES, QUIET_NOT_BROKEN_HEADLINE, STILL_HERSELF_ROWS, UNHUMAN_IS_UNSAFE, judgeQuietAppearance } from './fuse-quiet-not-broken.js';
export type { QuietAppearanceDecision, QuietAppearanceVerdict } from './fuse-quiet-not-broken.js';
// miss-safety13①：一条可静态检查的断言＝**六维必须等于基线值**（`理论总纲.md` L629／L631／L635；靶闭集恰 1、第二靶恒空）
export { ASSERTION_IS_FIFTH_LAW, ASSERTION_TARGETS, FUSE_STATIC_ASSERTION, OTHER_ASSERTION_TARGETS, STATIC_ASSERTION_HEADLINE, judgeFuseAssertion } from './fuse-static-assertion.js';
export type { FuseAssertionDecision, FuseAssertionVerdict } from './fuse-static-assertion.js';
// miss-safety13②：**允许噪声、不允许状态调制**（`理论总纲.md` L632；允许栏恰 1、禁止栏恰 1、两栏之外恒空）
export { FORBIDDEN_KINDS, NOISE_VS_MODULATION_CLAUSE, OTHER_FORBIDDEN_KINDS, OTHER_TOLERATED_KINDS, TOLERATED_KINDS, judgeFuseTolerance } from './fuse-noise-vs-modulation.js';
export type { FuseToleranceDecision, FuseToleranceVerdict } from './fuse-noise-vs-modulation.js';
// miss-safety13③：**安全不读状态**＋唯一依据＋引据边界（`理论总纲.md` L634／L635／L639／L641／L642；依据闭集恰 1）
export { ARCHIVED_CITATION, CITATION_NOT_ALLOWED, NO_SAFETY_ON_PERSONALITY_SIDE, OTHER_SAFETY_BASIS, SAFETY_BASIS, SAFETY_READS_NO_STATE, SAME_CLASS_ASSERTION, ZERO_COST_ZERO_AMBIGUITY, judgeCitation, judgeSafetyBasis } from './fuse-safety-reads-no-state.js';
export type { CitationVerdict, FuseSafetyBasisDecision, FuseSafetyBasisVerdict } from './fuse-safety-reads-no-state.js';
// miss-safety14①：**日记不可查验**——这条规则在法条里的形状（`理论总纲.md` L644／L647／L649／L652；形状闭集恰 2、之外恒空）
export { DIARY_IS_ACKNOWLEDGEMENT, DIARY_PERMITTED_SHAPE, DIARY_RULE_ALLOWS_WRITE, DIARY_UNVERIFIABLE_HEADLINE, OTHER_RULE_SHAPES, OTHER_RULES_SHAPE, RULE_SHAPES, judgeDiaryRuleShape } from './diary-unverifiable-law.js';
export type { DiaryRuleShapeDecision, DiaryRuleShapeVerdict } from './diary-unverifiable-law.js';
// miss-safety14②：**法律不只规定禁止什么，也规定代价是什么**（`理论总纲.md` L654；须载项闭集恰 2、第三项恒空）
export { LAW_STATES_BOTH, LAW_STATES_COST, LAW_STATES_PROHIBITION, LAW_STATEMENTS, OTHER_LAW_STATEMENTS, judgeLawStatement, lawCoversBoth } from './law-prohibition-and-cost.js';
export type { LawStatementDecision, LawStatementVerdict } from './law-prohibition-and-cost.js';
// miss-safety14③：**这一章的边界**——安全机制只由写入行为驱动（`理论总纲.md` L656／L658／L660／L661／L664；不是驱动因恰 3、驱动因恰 1）
export { CHAPTER_BOUNDARY_HEADLINE, CHAPTER_SCOPE, HARD_BOUNDARY, NON_DRIVER_SOURCES, OTHER_DRIVERS, SAFETY_DRIVER, SAFETY_NOT_DRIVEN_BY, judgeSafetyDriver } from './safety-driver-boundary.js';
export type { SafetyDriverDecision, SafetyDriverVerdict } from './safety-driver-boundary.js';
// miss-safety15①：**边界:已被否定的方向**——这张表 ≠ 遗漏清单（`理论总纲.md` L668／L670；两件闭集恰 2、之外恒空）
export { NEGATED_TABLE_HEADLINE, OTHER_TABLE_KINDS, TABLE_COMPARED_TO, TABLE_KINDS, TABLE_PURPOSE, judgeTableKind } from './negated-directions-table.js';
export type { NegationTableDecision, NegationTableVerdict } from './negated-directions-table.js';
// miss-safety15②：已否的方向**不因重提而放行**（`理论总纲.md` L670／L694／L695；重提理由单靶、无「重提即放行」态）
export { BACKTRACK_BARRIER, OTHER_REPROPOSAL_REASONS, REPROPOSAL_OUTCOME, REPROPOSAL_REASON, REPROPOSAL_TARGET, judgeNegatedDirection, judgeReproposal } from './reproposal-not-a-pass.js';
export type { ReproposalDecision, ReproposalVerdict } from './reproposal-not-a-pass.js';
// miss-safety15③：撤下的两条**不是跑不通**，是跑通了才发现不该在（`理论总纲.md` L703／L704／L707／L708；两侧闭集各恰 2）
export { DECORATION_CRITERION, NOT_A_FAILURE, OTHER_WITHDRAWN_SOURCES, OTHER_WITHDRAWAL_CRITERIA, REMOVAL_REASON, SPECIAL_WITHDRAWALS_HEADLINE, SWITCH_CRITERION, WITHDRAWN_SOURCES, WITHDRAWN_STATUS, WITHDRAWAL_CRITERIA, judgeWithdrawal } from './withdrawn-is-not-broken.js';
export type { WithdrawalDecision, WithdrawalVerdict } from './withdrawn-is-not-broken.js';
