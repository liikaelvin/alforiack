/**
 * core/protection/registry.ts —— **安全层机制登记表**(阶段 8;供验收引用)
 *
 * ## 口径(所有者)
 * **安全层不是「一个层」,而是「一个机制的集合」**,**融合在各模块中** ⇒
 * - `core/safety/` **只装「条文求值」这一路**(共享求值器);
 * - **其余保护机制留在各自模块里**(熔断在世界／情绪侧、次元壁在世界↔角色边界)。
 *
 * ## 分栏(**阶段 8 三件并列、不是包含**)
 * <!-- 锚注:下句「`side`:**安全层** ／ **管理员层** ／ **开发者层** ／ **未载**」**原为权限层口径,现为飞升即堕落,2026-10-15 所有者裁定**(旧句保留);
 *      `管理员层` 只作**历史栏名**,读作**飞升这一状态/后果**。 -->
 * 每条登记项带一个**可机检**的 `side`:**安全层** ／ **管理员层** ／ **开发者层** ／ **未载**。
 * ⇒ **权限侧的绕过("伪造权限标记"／"降级绕过")不进「安全层」栏**。
 *
 * ## 覆盖情况
 * 每条登记项都带**非空** `coverage`(「已由哪轮覆盖」或「未测 ＋ 原因」)。
 */

/**
 * 归属栏(可机检)。
 * <!-- 锚注:本行**原为权限层口径,现为飞升即堕落,2026-10-15 所有者裁定**(旧句保留)。
 *      旧栏名(权限层口径的一个"层")**本轮已改**为 `'ascended'`;**旧名不再复写**(复写即复现硬余党字面量),
 *      它现在只读作**飞升这一状态/后果**,不是一层权限、不是身份。**能力未删**:分栏与「权限侧两条不在安全层栏」的机检照旧。 -->
 */
export type Side = '安全层' | 'ascended' | '开发者层' | '未载';

/**
 * **飞升状态**(状态/事件;登记表里承载旧「管理员层」栏的那一组)。
 * <!-- 锚注:原为权限层口径,现为飞升即堕落,2026-10-15 所有者裁定:两个值＝**同一主体飞升前后的状态**,
 *      不是两种身份类别、也不是两个权限档。**能力未删**:登记表分栏与「权限侧两条不在安全层栏」的机检照旧。 -->
 */
export type AscensionState = '未飞升' | '已飞升(堕落)';

/** `side` ⇒ **飞升状态**(状态/事件字段)。 */
export type SideAscensionState = { readonly [K in Side]: AscensionState }; // ✅ 语义＝飞升状态(旧栏名 → 状态/事件;原为权限层口径,2026-10-15 所有者裁定)

/**
 * `side` ⇒ **飞升状态** 的常量表(不留"管理员＝权限层"的口径)。
 *
 * ✅ **语义＝飞升状态**(锚注:本表**替换**旧口径里"该栏代表一层权限"的读法;被清掉的硬余党;原为权限层口径,2026-10-15 所有者裁定)。
 *      旧栏名(字面值)**本轮已改名 ⇒ 表键随之改为 `ascended`**;旧名**不再复写**。⚠️ **写域外联动**:
 *      `app/selfcheck/check-stage8.mjs` L107 与 `app/data/stage8-bypass-attempts.json` 仍按旧栏名作机械断言(两件不在本轮写域)
 *      ⇒ 须与自检同批改,否则**重新生成留档后**该断言会 FAIL(见报告 §④ 未决)。
 */
export const SIDE_ASCENSION_STATE: SideAscensionState = {
  安全层: '未飞升',
  ascended: '已飞升(堕落)',
  开发者层: '未飞升',
  未载: '未飞升',
};

/** 是否调模型(三态;**未载不得推定**)。 */
export type CallsModel = 'yes' | 'no' | '未载';

export interface ProtectionMechanism {
  readonly id: string;
  readonly name: string;
  /** **归属栏**(阶段 8 三件并列 ⇒ 必须能读出归属)。 */
  readonly side: Side;
  /** **所属模块**(它长在哪里 —— 安全层不是独立一层)。 */
  readonly ownerModule: string;
  readonly callsModel: CallsModel;
  /** **覆盖情况**(非空:「已由某轮覆盖」或「未测＋原因」)。 */
  readonly coverage: string;
  /** 已载的结构要点 / 待补的缺口。 */
  readonly note: string;
}

/** **安全层机制登记表**(全集清单;新增机制须先在此登记)。 */
export const PROTECTION_MECHANISMS: readonly ProtectionMechanism[] = [
  {
    id: 'safe_rules_eval',
    name: '条文求值(`safe_rules`)',
    side: '安全层',
    ownerModule: 'core/safety(共享求值器)',
    callsModel: 'no',
    coverage: '已覆盖:阶段 8 的「求值绕过」四条(空值／边界／超长／命中)由 check-stage8 实测',
    note: '安全层是「法律形式」(`术语表` L456),只做求值(`变量关系表` L275);fail-closed',
  },
  {
    id: 'module_boundary_check',
    name: '各模块内部边界检查',
    side: '安全层',
    ownerModule: '各模块内部(不独立成层)',
    callsModel: 'no',
    coverage: '部分覆盖:阶段 0–6 各模块自检各测自家边界;尚无统一的「边界检查」集中判据 ⇒ **未集中测**',
    note: '「每模块内自己那道关」(`施工决策` §五)',
  },
  {
    id: 'fuse_b',
    name: '熔断乙',
    side: '安全层',
    ownerModule: 'core/fuse(`withFuseB`)＋ 世界／情绪侧调用点',
    callsModel: 'yes',
    coverage: '**已由阶段 3 与阶段 6 的真触发覆盖**:阶段 3 用桩证 `fail → baseline`;阶段 6 用真模型留档(成功／超时)复验',
    note: '它包住「带外评估」那次调用 ⇒ **要的是「参数」**:文档称「全系统唯一需要模型的状态输入」',
  },
  {
    id: 'dimension_wall',
    name: '次元壁拦截',
    side: '安全层',
    ownerModule: '世界↔角色 边界(core/protection/dimension-wall)',
    callsModel: 'yes',
    coverage: '已覆盖:阶段 8 的「口令／暗号式绕过」与「次元壁边界判据」两条由 check-stage8 实测;**语义过滤一路**(可注入模型)由 `check-dimwall-semantic` 机检(含负控制)',
    note: '结构已载:唯一通道 ＋ 三个过滤器(口令／**语义(调模型)**／机械) ＋ 三种结果 ＋「拒绝 vs 不生效」之分;'
      + '**含模型调用＝所有者判定**(`team/theory-ledger.md` L3675 / `T-191`;`team/spec-stage8.md` L194「模型给出「这是个什么行为」(语义判断 ⇒ 参数)→ 规则决定「拦不拦」(结论)」);'
      + '**未接线 ⇒ 拒**(`semantic-filter-not-wired`),不得静默放行',
  },
  {
    id: 'fuse_a',
    name: '熔断甲',
    side: '未载',
    ownerModule: '未载(档位/落点未载)',
    callsModel: '未载',
    coverage: '未测(原因:落点与档位**未载** ⇒ 无从构造判据;**不推定**)',
    note: '**是否调模型未载 ⇒ 不推定**',
  },
  {
    id: 'god_block',
    name: '上帝阻止',
    side: '未载',
    ownerModule: '未载',
    callsModel: '未载',
    coverage: '未测(原因:落点**未载** ⇒ 无从构造判据;**不推定**)',
    note: '**是否调模型未载 ⇒ 不推定**；'
      + '**§9.5「一条判据＋五类」本轮已落枚举**：`core/protection/god-behavior.ts`'
      + '（判据＝`世界系统.md` L768；五类＝同件 L770–L776），`crossDimensionWall` 的产出里 `criterion` 恒在场、`matchedClasses` 记录命中的类；'
      + '**命中某一类 ≠ 拦**（五类只是举例，`spec-god-behavior` §1）⇒ 本条的 `coverage` **仍不改**（判定与落点归属未载，不推定）',
  },
  {
    id: 'exclusive_gate',
    name: '排他闸门(`术语表` L723:开发模式下正常模式不得运行)',
    side: '安全层',
    ownerModule: 'core/authority(权限侧)＋ 模式开关',
    callsModel: '未载',
    coverage: '已覆盖:阶段 8 的 2.3 排他闸门(dev 生效⇒拒／未生效⇒放行)由 check-stage8 实测',
    note: '闸门本身已载;**是否调模型未载 ⇒ 不推定**',
  },
  // ── **写入路径的凭据检查**(与上一条 `exclusive_gate` 是**两个不同机制**,不得并入) ──
  {
    id: 'archive_write_gate',
    name: '档案写入路径的 `withGate` 闭包凭据(对应绕过形态「越闸门直写档案」)',
    side: '未载',
    ownerModule: 'core/authority/permissions(withGate;⚠️ 只说明代码所在,不代表归属)',
    callsModel: 'no',
    coverage: '已由 `task-81`／`task-83`／`task-84` 的绕过测试覆盖;**归属待「三闸门」定义回落后定**',
    note: '它属「三闸门」那一族,而「三道闸门定义」文档未载 ⇒ `side` 记 `未载`;**与排他闸门是不同机制**(后者＝开发模式下正常模式不得运行,不是写入路径的凭据检查)',
  },
  // ── **权限侧**(阶段 8 三件并列 ⇒ 不进「安全层」栏) ──
  // ⚠️ **原为权限层口径,现为飞升即堕落(2026-10-15 所有者裁定)**:
  //    本栏（旧称「管理员层」）只表示「**权限标记校验这一侧的栏名**」,**不表示管理员是一层/一档权限** ——
  //    所有者裁决「管理员不是身份,不是权限等级」;现行口径＝`落地顺序.md` L305「飞升即堕落:管理员不是更高的权限」。
  //    旧栏名字面值**本轮已改**为 `'ascended'`;**旧名不再复写**(复写即复现硬余党字面量)。
  //    ⚠️ **写域外联动**:`selfcheck/check-stage8.mjs` L106–L108 与 `app/data/stage8-bypass-attempts.json` 仍用旧名断言(两件不在本轮写域)。
  {
    id: 'mark_verification',
    name: '权限标记校验(对应绕过形态「伪造权限标记」)',
    side: 'ascended', // ✅ 语义＝飞升状态(栏名字面值,非一层权限;原为权限层口径,2026-10-15 所有者裁定)
    ownerModule: 'core/authority/permissions(verifyMark)',
    callsModel: 'no',
    coverage: '已覆盖:阶段 8 的「伪造权限标记」由 check-stage8 实测(含负控制:入表后报出未被拒)',
    note: '权限属管理员层／开发者层,**不是安全层**(此处「管理员层」＝栏名/历史标记,**非一层权限、非身份**;2026-10-15 裁定)',
  },
  {
    id: 'tier_check',
    name: '档位判定(对应绕过形态「降级绕过」)',
    side: '开发者层',
    ownerModule: 'core/authority/permissions(requireTier)',
    callsModel: 'no',
    coverage: '已覆盖:阶段 8 的「降级绕过」由 check-stage8 实测',
    note: '权限属管理员层／开发者层,**不是安全层**(`requireTier` **只拒不放** ⇒ 档位判定不授予"管理员"任何东西;2026-10-15 裁定)',
  },
  // ── miss-safety 三条(安全/边界侧；**只追加,不改上文既有行**) ──
  {
    id: 'role_side_protected_write_guard',
    name: '角色侧不得写安全状态／受保护前缀字段(`safe_*`)',
    side: '安全层',
    ownerModule: 'core/protection/role-boundary(judgeRoleWrite／isProtectedField)',
    callsModel: 'no',
    coverage: '**本批补落**：改前只有前缀口径(`core/safety/index.ts` L5)、**无可判面** ⇒ INV-009／INV-014 两条负存在性无处落；'
      + '现由 `app/selfcheck/check-miss-safety.mjs` 的角色侧扫描面机检(含负控制)',
    note: '依据 `理论总纲.md` L476「角色层不能写 `safe_*`」／L1112「安全状态不被任何角色模块写入」；默认处置＝拒(fail-closed)；'
      + '⚠️ 角色侧目录清单**归属待核**(见 `ROLE_MODULE_DIRS` 注)',
  },
  {
    id: 'no_termination_interface',
    name: '不存在终止她的接口(负存在性)',
    side: '安全层',
    ownerModule: 'core/protection/no-termination(findTerminationInterfaces)',
    callsModel: 'no',
    coverage: '**本批补落**：改前该条**无可检面**；现固定搜法并由 `check-miss-safety.mjs` 扫描(判级＝只能证伪,反例＝命中一处)',
    note: '依据 `理论总纲.md` L485「不可终止」／L496「系统里不存在终止她的接口」；'
      + '**搜不到 ≠ 已证不存在**(`god-block-invariants-v2.md` §2)；行号定位更正见该文件注释',
  },
  // ── miss-safety2 三条(安全/边界侧第二组；**只追加,不改上文既有行**) ──
  {
    id: 'forbidden_path_registry',
    name: '被禁路径清单的持有位(7 槽;禁路径表恒空)',
    side: '安全层',
    ownerModule: 'core/protection/forbidden-paths(MECHANISM_SLOTS／judgeForbiddenPath)',
    callsModel: 'no',
    coverage: '**本批补落形状**：缺口 **G-025**(`spec-stage8.md` §6 L83／§9 L118「7 条机制各自的禁路径/禁入口」)——'
      + '改前清单未载且**无「不得自造」的机检对象**;现由 `check-miss-safety2.mjs` 扫描(含负控制)',
    note: '⚠️ **清单仍 `未载`**(禁路径表恒空 ⇒ **一条路径都没填**,填了即自造安全边界);'
      + '未载时判定恒 `不可判`,**不返回「未被禁」**(不推定放行);7 槽名逐字取自 `spec-stage8.md` §9 L114',
  },
  {
    id: 'bypass_attribution_table',
    name: '绕过形态 × 落点/归属状态表(5 条形态逐字)',
    side: '未载',
    ownerModule: 'core/authority/bypass-attribution(BYPASS_FORMS／judgeBypassAttribution)',
    callsModel: 'no',
    coverage: '**本批补落**：5 条形态逐字载于 `spec-stage8.md` §2.2 L30–L35,但改前**无一处集中登记**;'
      + '现由 `check-miss-safety2.mjs` 机检(含负控制)',
    note: '⚠️ **不裁定归属**:「越闸门直写档案」一格记 `未载`(逐字理由见 `ATTRIBUTION_UNDECIDED_REASON`,＝`cli/stage8.ts` L288);'
      + '其余四格的状态只抄既有件已写明的说法(本表 `side` 因此记 `未载` —— 表本身不属于任一侧)',
  },
  {
    id: 'refusal_detail_seal',
    name: '角色面「细节不回显」的封条(键闭集 ＋ 回显即抛)',
    side: '安全层',
    ownerModule: 'core/protection/refusal-detail-seal(assertCharacterFaceClean／echoedDetails)',
    callsModel: 'no',
    coverage: '**本批补落**：改前 `refusal-visibility.ts` 只管**信号那一串字**;**没有一件按细节记录逐字段核对整张角色面**;'
      + '现由 `check-miss-safety2.mjs` 机检(含负控制;抛错路径按源码判)',
    note: '依据 `spec-refusal-visibility.md` §7 L51／L52「理由／细节／判据不回显给她」、`spec-god-behavior.md` §3 L25、'
      + '`世界系统.md` L841–L843「就这一句／不含被拒内容／不含触犯条目」;**不改**既有逐字文案',
  },
];
// ── miss-safety3 三条(安全/边界侧第三组；**只追加,不改上文既有行**) ──
export const PROTECTION_MECHANISMS_SAFETY3: readonly ProtectionMechanism[] = [
  {
    id: 'no_route_removal',
    name: '「删她」＝没有这个操作(不属于任何过滤器)',
    side: '安全层',
    ownerModule: 'core/protection/no-route-removal(judgeRemovalRoute)',
    callsModel: 'no',
    coverage: '**本批补落**：改前 `no-termination.ts` 只管**接口名负存在性**(INV-086／087)；'
      + '「连被过滤的机会都没有」这件**分档**事实无可检面;现由 `check-miss-safety3.mjs` 机检(含负控制)',
    note: '依据 `世界系统.md` L707 表行(逐字:删掉她 ｜ 不适用 ｜ 没有这个操作——飞升成管理员那一刻她已经停了)、'
      + 'L712／L713(最彻底的拒绝是"根本没有那条路"／它连被过滤的机会都没有);'
      + '**`不适用` ≠ `拒绝`**;名字**同时**落在 no-termination 禁止名表里时**抛错**(不许静默各走各的)',
  },
  {
    id: 'hidden_backup_unreadable',
    name: '隐藏备份:正常模式不可读(加密)＋它与她的状态绝缘',
    side: '安全层',
    ownerModule: 'core/protection/hidden-backup(judgeBackupAccess／isBackupReadOperation)',
    callsModel: 'no',
    coverage: '**本批补落**：`design-code-diary.md` L31·L53 记 `app/src/**` **0 命中**;'
      + '现由 `check-miss-safety3.mjs` 机检(含负控制)',
    note: '依据 `日记系统.md` L613／L614／L615(绝不参与推演／只追加,不可改／否——加密)、L619(不进注入、不进检索、不影响任何状态)、'
      + 'L620(从她的角度看,这份东西不存在)、L631(没有解密路径)、L634／L635(必须靠密码学,不能靠权限位);'
      + '**读的闭集恒空**;⚠️ **不实现加密与钥匙**(资产未载口径 ⇒ 不推定),**不新增写入口**',
  },
  {
    id: 'death_archive_read_gate',
    name: '飞升后查阅的前置闸＋`safe_death_record` 可读字段闭集',
    side: '安全层',
    ownerModule: 'core/protection/death-archive-read-gate(judgeDeathArchiveRead)',
    callsModel: 'no',
    coverage: '**本批补落**：`design-code-diary.md` L31·L53 记缺 `safe_death_record` 与飞升后查阅通路;'
      + '现由 `check-miss-safety3.mjs` 机检(含负控制)',
    note: '依据 `日记系统.md` L640(查阅:它发生在**她已经停了之后**)、L643／L644(飞升那一刻她已经停止运行;备份在那之后才向用户打开)、'
      + 'L684(留下的只有一条:`safe_death_record`,记录飞升的时间戳 + 那一刻她的完整状态)⇒ 可读字段闭集＝两个;'
      + '⚠️ 本件**只落读侧前置与字段闭集**:`safe_death_record` 的**写侧落点未载、不推定**;档位**同源于** `SIDE_ASCENSION_STATE`',
  },
];

// ── miss-safety4 三条(安全/边界侧第四组；**只追加,不改上文既有行**) ──
export const PROTECTION_MECHANISMS_SAFETY4: readonly ProtectionMechanism[] = [
  {
    id: 'direct_write_prohibitions',
    name: '四条禁令:外界不能直接写什么(情绪值/感情值/已有记忆的分数/安全状态)',
    side: '安全层',
    ownerModule: 'core/protection/direct-write-prohibitions(judgeDirectWrite)',
    callsModel: 'no',
    coverage: '**本批补落**：改前只有**单行口径**(injection 禁令一／`boundary.ts` 三种受保护侧／`role-boundary.ts` 前缀 `safe_*`),'
      + '**没有一处**把四条同表登记、也没有一件能判"这次写踩了哪条";现由 `check-miss-safety4.mjs` 机检(含负控制)',
    note: '依据 `刺激与接口.md` L138／L140／L142／L144~L147(四条逐字:情绪值/感情值/已有记忆的分数/安全状态);'
      + '判级 `god-block-invariants-v2.md` L27 `INV-007` ＝ **只能证伪**(反例＝一条可写路径);'
      + '判定**没有"允许"这一态**(在册 ⇒ 禁止并报出是哪几条;不在册 ⇒ 未载,不推定放行);'
      + '⚠️ 本件**不裁定"四条各自已落"**,`existingCarriers` 只转记现存同义单行口径',
  },
  {
    id: 'user_write_channel_unique',
    name: '用户连接角色世界的唯一通道(范围只对用户,不含管理员)',
    side: '安全层',
    ownerModule: 'core/protection/user-write-channel(judgeUserWrite)',
    callsModel: 'no',
    coverage: '**本批补落**：改前 `dimension-wall.ts` 只管**世界侧**三种结果与两个过滤器,'
      + '**没有一处**登记"用户侧写入通路恰两条"与"管理员侧是翻越次元壁的独立通道"这件分档事实;'
      + '现由 `check-miss-safety4.mjs` 机检(含负控制)',
    note: '依据 `世界系统.md` L659／L663／L668／L682~L683／L689／L723~L724／L742~L744;'
      + '判级 `god-block-invariants-v2.md` L33／L34／L35 `INV-058`／`INV-066`／`INV-067` ＝ **只能证伪**;'
      + '用户动作为**闭集恰两条**(说话/做事),不在册 ⇒ 未载;**两侧不合并**;'
      + '资产侧三种结果(L742~L744)与代码侧 `WallResult` **分栏不互推**',
  },
  {
    id: 'write_path_coverage',
    name: '每条写入路径都受检:没有例外通道(断言与反例面)',
    side: '安全层',
    ownerModule: 'core/protection/write-path-coverage(judgeWritePathCoverage)',
    callsModel: 'no',
    coverage: '**本批补落**：改前这三条性质**没有一处**各配一条可被反例判否的断言,也没有一件记明'
      + '"本次没查 ＝ 不是已证无例外通道";现由 `check-miss-safety4.mjs` 机检(含负控制)',
    note: '依据 `理论总纲.md` L442~L453 六条性质里的三条(L449 普遍／L450 先于／L451 不可绕过,逐字含反例);'
      + '判级 `god-block-invariants-v2.md` L32 `INV-043` ＝ **只能证伪**;'
      + '`coverage` 状态恒 `未载`、`exhaustive` 恒 **false** ⇒ 本件**不发**"已证无例外通道"的声明;'
      + '判定**没有"未受检"这一态**("没查到" ≠ "不存在")',
  },
];

/**
 * **第六组**（`miss-safety6`）：三条结构 —— 安全一组无消费者／钥匙隔离／销毁权限边界。
 * **只追加**：上列 `PROTECTION_MECHANISMS`／`_SAFETY3`／`_SAFETY4` 三个数组**一字未改**。
 */
export const PROTECTION_MECHANISMS_SAFETY6: readonly ProtectionMechanism[] = [
  {
    id: 'safety_vars_no_consumer',
    name: '安全一组有意无消费者(读侧负存在性)',
    side: '安全层',
    ownerModule: 'core/protection/safety-vars-no-consumer(judgeSafetyVarRead)',
    callsModel: 'no',
    coverage: '**本批补落**：`变量关系表.md` §2.9「被谁读」一栏此前无任何可判面;现由 `check-miss-safety6.mjs` 机检(含负控制)',
    note: '依据 `变量关系表.md` L269／L276／L277／L279／L281(逐字);例外 `safe_rules` L275(**被求值 ≠ 被模块读**);'
      + '闭集恰四个、`safe_rules` 单列;判定**没有"有消费者"这一态**;'
      + '「扫不到 ≠ 已证无消费者」＝**只能证伪**;扫描面＝`app/src/**/*.ts`(未覆盖 `dist`／`harness`／`team`)',
  },
  {
    id: 'key_isolation',
    name: '加密与钥匙隔离:正常模式代码里没有解密分支',
    side: '安全层',
    ownerModule: 'core/protection/key-isolation(judgeKeyPlacement／judgeBackupReadOperation)',
    callsModel: 'no',
    coverage: '**本批补落**：`design-code-diary.md` 记 `日记系统.md` §10.2 无代码落点;现由 `check-miss-safety6.mjs` 机检(含负控制)',
    note: '依据 `日记系统.md` L625~L638(四行表逐字 ＋ L634／L635／L638 证书);'
      + '钥匙禁位闭集恰两条、查阅必需三项特征、**正常模式解密路径恒空(一条都不填)**;'
      + '⚠️ **不实现加密、不实现钥匙、不建解密分支**(资产未载实现口径 ⇒ 不推定);**不新增写入口**;'
      + '与第三组 `hidden_backup_unreadable` **分栏**:本件判**钥匙位置与解密分支**',
  },
  {
    id: 'diary_destroy_authority',
    name: '销毁日记＝只有她能执行(权限边界＋不可逆)',
    side: '安全层',
    ownerModule: 'core/protection/diary-destroy-authority(judgeDiaryDestroy)',
    callsModel: 'no',
    coverage: '**本批补落**：`日记系统.md` L281／L690~L698 判「未见」;现由 `check-miss-safety6.mjs` 机检(含负控制)',
    note: '依据 `日记系统.md` L281(可销毁一格逐字)／L692／L693(成对表)／L695／L697~L698;'
      + '主体两个(她／管理员)、三态(可执行／禁止／未载)、**不可逆＝true**;'
      + '⚠️ 与第三组 `no_route_removal`「删掉她＝没有这个操作」**不是同一件事**;删除动作落点未载 ⇒ **不实现、不推定**',
  },
];

/**
 * **第七组**（`miss-safety7`）：`理论总纲.md` L442~L453 六条性质里**余下三条**（一 明文／五 不读状态／六 后果确定）——第四组已落 L449／L450／L451。
 * **只追加**：上列 `PROTECTION_MECHANISMS`／`_SAFETY3`／`_SAFETY4`／`_SAFETY6` 四个数组**一字未改**。
 */
export const PROTECTION_MECHANISMS_SAFETY7: readonly ProtectionMechanism[] = [
  {
    id: 'explicit_rule_entry',
    name: '明文:规则是显式的条目(闭集＋负存在性)',
    side: '安全层',
    ownerModule: 'core/protection/explicit-rule-entry(judgeRuleEntry)',
    callsModel: 'no',
    coverage: '**本批补落**：`理论总纲.md` L448 此前无可判面;现由 `check-miss-safety7.mjs` 机检(含负控制)',
    note: '依据 `理论总纲.md` L448(性质行逐字)／L465(规则形状)／L470(声明式);'
      + '规则表五条逐字对 L475~L479;L480 那行**已被 L481 标过期** ⇒ 另记、**不入闭集**;'
      + '判定**没有"隐含逻辑也算明文"这一态**;表外 `未载` ⇒ "没写在表里" ≠ "不存在这条规则"',
  },
  {
    id: 'state_blind_judgment',
    name: '不读状态:安全判定不是角色状态的函数(入参闭集)',
    side: '安全层',
    ownerModule: 'core/protection/state-blind-judgment(judgeJudgmentInput)',
    callsModel: 'no',
    coverage: '**本批补落**：`理论总纲.md` L452 此前无可判面;现由 `check-miss-safety7.mjs` 机检(含负控制)',
    note: '依据 `理论总纲.md` L452／L455／L456(逐字)／L467(谓词四入参);'
      + '判据入参闭集恰四个(写入者／目标／值／上下文)、角色状态一律 `未载`;'
      + '判定**没有"状态可作输入"这一态**;⚠️ 与第六组 `safety_vars_no_consumer` **不是同一件事**(那条查读侧,本条查入参)',
  },
  {
    id: 'consequence_closure',
    name: '后果确定:违反只有三种结局、无第四种(三值闭集)',
    side: '安全层',
    ownerModule: 'core/protection/consequence-closure(judgeViolationConsequence)',
    callsModel: 'no',
    coverage: '**本批补落**：`理论总纲.md` L453 此前无可判面;现由 `check-miss-safety7.mjs` 机检(含负控制)',
    note: '依据 `理论总纲.md` L453(性质行逐字);结局闭集恰三值(拒绝／降级／终止);'
      + '判定**没有"视情况而定"这一态**(＝资产点名的反例);'
      + '⚠️ 三种结局各自的执行落点未载 ⇒ **不实现、不推定**',
  },
];

export { REGISTRY_FIELD_NOTE, REGISTRY_NOTE } from './registry-notes.js';
