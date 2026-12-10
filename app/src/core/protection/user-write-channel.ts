/**
 * core/protection/user-write-channel.ts —— **「用户连接角色世界的唯一通道」**（「未见211·安全/边界（第四组）」第②条）
 *
 * ## 缺口先写下（改前只有世界侧两条过滤器，没有"写入侧通路"这一面）
 * `世界系统.md` **L659**「# 九、次元壁:**用户连接角色世界的唯一通道**」／**L663**「**面向用户。唯一通道。单向。**」
 * ／**L668**「| **唯一通道** | **用户对角色世界的一切写入,都从这里过**——没有第二条路 |」。
 * ⚠️ 但**「唯一」的范围只对用户**：**L682**「| **用户** | 说话 / 做事 | ✅ **全部**从这里过——**没有第二条路** |」
 * 与 **L683**「| **管理员** | **显式操作** | ❌ **不在这一侧**(见 §9.7 丁) |」，
 * 且 **L689** 明写「写清这一格,是因为"唯一通道"这四个字很容易被读成"包括管理员"。」
 * ⇒ 判级 `god-block-invariants-v2.md` **L33／L34／L35**：`INV-058`／`INV-066`／`INV-067` 三条同为**只能证伪**。
 * 改前 `core/protection/dimension-wall.ts` 管的是**世界侧**的三种结果与两个过滤器，
 * **没有一件**登记「用户侧写入通路恰两条」与「管理员侧是翻越次元壁的独立通道」这件**分档**事实。
 *
 * ## 本件做什么（**只登记通路与范围、不裁定、不新增写入口**）
 * ① 用户侧写入动作表**逐字**落两行（`用户做的 → 想写什么 → 经过`，取自 `世界系统.md` L723／L724）；
 * ② **闭集**：不在册的用户动作 ⇒ `未载`（**不猜**）；在册者一律要求**过次元壁**（`以次元壁裁定为准`）；
 * ③ 管理员侧记**独立通道**（`翻越`）：它**不过次元壁**，两侧**不合并**（同一函数不给两条路同一结论）；
 * ④ 资产侧**三种结果**（L742~L744：`通过`／`由她回应`／`系统拒绝`）**逐字另记**，
 *    与代码侧 `WallResult`（`通过`／`拒绝`／`不生效`）**分栏**——**两套不合并、不互推**。
 * ⚠️ 本件**不判"管理员动作合不合法"**（那条通道上的约束在 `刺激与接口` §5.1 与 `理论总纲` 第六章，另属他件）。
 */

/**
 * 壁的三态（**历史口径**：〔TASK-JAILBREAK-S15〕壁已退役，本登记表只留证，不再有运行时判定）。
 * 本件是「用户侧写入通路」的**理论登记**，不是可执行闸门；三态字面与 `世界系统` 的表述一致。
 */
type WallResult = '通过' | '拒绝' | '不生效';

/** 通路的两个**方向**（来自 L659 的「面向用户」与 L682／L683 那一格）。 */
export type WriteSide = '用户' | '管理员';

/** 用户侧一行（`想写什么`／`经过` 逐字取自 `世界系统.md` L723／L724）。 */
export interface UserWritePath {
  /** 动作名（逐字：说话／做事）。 */
  readonly action: string;
  /** 想写什么（逐字取自那一行第三列）。 */
  readonly target: string;
  /** 经过（逐字取自那一行第三列的后半）。 */
  readonly via: string;
  /** 资产行号。 */
  readonly sourceLine: number;
}

/** 用户侧写入动作：**闭集，恰两行**（L723／L724）。 */
export const USER_WRITE_PATHS: readonly UserWritePath[] = [
  { action: '说话', target: '她的**状态与身份**', via: '次元壁 → 评价(**不能直接写**)', sourceLine: 723 },
  { action: '做事', target: '**世界**状态', via: '次元壁 → 世界', sourceLine: 724 },
];

/** 那一格逐字（L663）：**面向用户。唯一通道。单向。** */
export const WALL_HEADLINE = '**面向用户。唯一通道。单向。**';

/** 范围口径逐字（L668 与 L682／L683／L689；**表与范围行必须同读**，否则"唯一"会被读成含管理员）。 */
export const WALL_SCOPE = {
  unique: '**用户对角色世界的一切写入,都从这里过**——没有第二条路',
  scopeUser: '**用户** | 说话 / 做事 | ✅ **全部**从这里过——**没有第二条路**',
  scopeTable: '**管理员** | **显式操作** | ❌ **不在这一侧**(见 §9.7 丁)',
  whyWritten: '**写清这一格,是因为"唯一通道"这四个字很容易被读成"包括管理员"。**',
} as const;

/**
 * 资产侧**三种结果**（`世界系统.md` L742~L744，**逐字**）。
 * ⚠️ 与代码侧 `WallResult`（`通过`／`拒绝`／`不生效`）**分栏**：两套枚举**不合并、不互推**（本件不裁定谁对）。
 */
export const WALL_RESULTS_ASSET = [
  { ordinal: '一', result: '**通过**', when: '合法的写入', who: '——', sourceLine: 742 },
  { ordinal: '二', result: '**由她回应**', when: '普通的不合理请求', who: '**她自己**', sourceLine: 743 },
  { ordinal: '三', result: '**系统拒绝**', when: '安全 / 上帝行为', who: '**次元壁**', sourceLine: 744 },
] as const;

/** 管理员侧：**独立通道**（L681 逐字「❌ **不在这一侧**」⇒ 它翻越次元壁）。 */
export const ADMIN_CHANNEL = {
  side: '管理员' as WriteSide,
  crossesWall: false,
  through: '**显式操作**',
  note: '❌ **不在这一侧** ⇒ 翻越次元壁的独立通道;**两侧不合并**',
} as const;

/** 判定：用户侧写入**必须过次元壁**（`以次元壁裁定为准`）——本件**不代替墙出结论**。 */
export interface UserWriteVerdict {
  readonly verdict: '过次元壁' | '未载';
  readonly code: string;
  readonly reason: string;
}

/**
 * 判定用户的某个写入动作。
 * - 在册两动作 ⇒ `过次元壁`（`以次元壁裁定为准`；**结果三态复用** `WallResult`）；
 * - 不在册 ⇒ `未载`（**不猜**；**绝不**回"不过墙"／"放行"）。
 */
export function judgeUserWrite(action: string): UserWriteVerdict & { readonly wallResults: readonly WallResult[] } {
  const hit = USER_WRITE_PATHS.find((p) => p.action === action);
  if (hit === undefined) {
    return { verdict: '未载', code: 'user-write-action-unrecorded', reason: '该用户动作不在册(闭集恰两条)⇒ 未载(不猜)', wallResults: [] };
  }
  return {
    verdict: '过次元壁',
    code: 'user-write-through-wall',
    reason: `在册:${hit.action} → ${hit.target};经过=${hit.via}(以次元壁裁定为准)`,
    wallResults: ['通过', '拒绝', '不生效'],
  };
}

/** 断言登记（三条；档位同为 `只能证伪`，出处见本件头注）。 */
export const CHANNEL_ASSERTIONS = [
  { id: 'INV-058', claim: '次元壁是用户所有刺激的唯一通道，不是一类刺激源', tier: '只能证伪' as const,
    falsifiedBy: '找出**第二条**用户侧通路 ⇒ 判否' },
  { id: 'INV-066', claim: '用户对角色世界的一切写入必须全部经过次元壁', tier: '只能证伪' as const,
    falsifiedBy: '一条**未过墙**的用户写入 ⇒ 判否' },
  { id: 'INV-067', claim: '「唯一」只对用户成立，不含管理员', tier: '只能证伪' as const,
    falsifiedBy: '把管理员侧也并进同一侧（同一函数给两条路同一结论）⇒ 判否' },
] as const;
