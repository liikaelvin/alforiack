/**
 * core/protection/registry.ts —— **安全层机制登记表**(阶段 8;供验收引用)
 *
 * ## 口径(所有者)
 * **安全层不是「一个层」,而是「一个机制的集合」**,**融合在各模块中** ⇒
 * - `core/safety/` **只装「条文求值」这一路**(共享求值器);
 * - **其余保护机制留在各自模块里**(熔断在世界／情绪侧、次元壁在世界↔角色边界)。
 *
 * ## 分栏(**阶段 8 三件并列、不是包含**)
 * 每条登记项带一个**可机检**的 `side`:**安全层** ／ **管理员层** ／ **开发者层** ／ **未载**。
 * ⇒ **权限侧的绕过("伪造权限标记"／"降级绕过")不进「安全层」栏**。
 *
 * ## 覆盖情况
 * 每条登记项都带**非空** `coverage`(「已由哪轮覆盖」或「未测 ＋ 原因」)。
 */
/** **安全层机制登记表**(全集清单;新增机制须先在此登记)。 */
export const PROTECTION_MECHANISMS = [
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
        callsModel: '未载',
        coverage: '已覆盖:阶段 8 的「口令／暗号式绕过」与「次元壁边界判据」两条由 check-stage8 实测',
        note: '结构已载:唯一通道 ＋ 两个过滤器 ＋ 三种结果 ＋「拒绝 vs 不生效」之分;**是否调模型未载**',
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
        note: '**是否调模型未载 ⇒ 不推定**',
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
    {
        id: 'mark_verification',
        name: '权限标记校验(对应绕过形态「伪造权限标记」)',
        side: '管理员层',
        ownerModule: 'core/authority/permissions(verifyMark)',
        callsModel: 'no',
        coverage: '已覆盖:阶段 8 的「伪造权限标记」由 check-stage8 实测(含负控制:入表后报出未被拒)',
        note: '权限属管理员层／开发者层,**不是安全层**',
    },
    {
        id: 'tier_check',
        name: '档位判定(对应绕过形态「降级绕过」)',
        side: '开发者层',
        ownerModule: 'core/authority/permissions(requireTier)',
        callsModel: 'no',
        coverage: '已覆盖:阶段 8 的「降级绕过」由 check-stage8 实测',
        note: '权限属管理员层／开发者层,**不是安全层**',
    },
];
/** **表头说明**(必须与表同读;防"两个字段被当成一个" —— task-85)。 */
export const REGISTRY_FIELD_NOTE = '**`ownerModule` 只表示代码所在模块,不表示归属**;归属看 `side`。' +
    '(两者可以不同:`exclusive_gate` 的 `side＝安全层` 而代码在 `core/authority` —— 这正是「**安全层融合在各模块中**」的样子。)';
/** 登记表的口径声明(供产出引用)。 */
export const REGISTRY_NOTE = '安全层＝**机制的集合、融合在各模块中**(所有者口径);本表按**阶段 8 三件并列**分栏(`side`);' +
    '「是否调模型」未载者标 `未载`,**不得推定**;每条带非空 `coverage`。' +
    REGISTRY_FIELD_NOTE;
