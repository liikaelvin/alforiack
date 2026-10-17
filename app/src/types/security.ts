/**
 * security.ts —— **安全层 / 管理员层 / 开发者层**的形状(阶段 8;纯类型)
 * <!-- 锚注:`管理员层` 一词**原为权限层口径,现为飞升即堕落,2026-10-15 所有者裁定**(旧句保留) -->
 *
 * ⚠️ **2026-10-15 所有者裁定**:「**管理员不是身份,不是权限等级**,是一个我借由用户暗黑心理自己设定的产物。」
 *    ⇒ **飞升即堕落**(一种**状态/后果**,`落地顺序.md` L305「飞升即堕落:管理员不是更高的权限,他不在她的世界里」)。
 *    ⇒ **旧注释不删**(下面「安全层 / 管理员层 / 开发者层」三件并列的写法＝团队 2026-10-12 口径,`spec-stage8.md` §1);
 *      原为权限层口径,现为飞升即堕落(2026-10-15 所有者裁定)。**字面值 `'admin'` 本轮不改名**:
 *      `app/selfcheck/check-stage8.mjs` L107／L182 与阶段留档均以该字面值作机械断言,改名须与自检同批改(本轮写域只有 `app/src/**`、`app/dist/**`)。
 *      它**不表示一个身份类别**,只标记「她已飞升(已堕落)」这一状态。
 *
 * <!-- 锚注:下句「安全层 / 管理员层 / 开发者层」三件并列**原为权限层口径,现为飞升即堕落,2026-10-15 所有者裁定**(旧句保留) -->
 * 出处:`team/spec-stage8.md` §1(三件并列)、§2.1(飞升可复现)、§2.2(五条绕过形态)、§2.3(改档案走三闸门)。
 *
 * 本文件是**纯类型**:没有 `const` / `function` / `class`,没有可求值语句。
 */

/**
 * 权限链三档(档位名已载;`术语表`／`三部分架构`)。
 *
 * ⚠️ **原为权限层口径,现为飞升即堕落(2026-10-15 所有者裁定)**:字面值 `'admin'` **不是一"档"更高级的身份**,
 *    而是「**飞升＝堕落**」这一**状态/后果**在旧字段名下的遗留标记(`术语表` L659「不是另一类人,是设计出来给他的一种心理体验」;
 *    L728「两者的区别不是权限大小,是她当时死没死」;**他不是一档更高权限**)。**字面值本轮不改名**(理由同文件头:自检 L107／L182 钉住该字面值)。
 * ✅ **语义＝飞升状态**(锚注:原为权限层口径,现为飞升即堕落,2026-10-15 所有者裁定)。
 */
export type AscensionStage = 'user' | 'admin' | 'developer'; // ✅ 语义＝飞升状态(旧档位名,非权限层;原为权限层口径,2026-10-15 所有者裁定)
// <!-- 锚注:本行**原为权限层口径,现为飞升即堕落(2026-10-15 所有者裁定)** —— 旧**类型名**(权限层口径的"身份档"名)**本轮已改**;
//      旧名**不在本文件复写**(复写即复现硬余党字面量 ⇒ 三种读法又非零);现名 `AscensionStage`＝**飞升状态/阶段**,
//      不是身份类别、不是权限等级(`落地顺序.md` L305「飞升即堕落」)。**能力未删**:校验与拒绝照旧。 -->

/**
 * **飞升状态**(旧句保留:`权限链三档`)。
 *
 * <!-- 锚注:**原为权限层口径,现为飞升即堕落,2026-10-15 所有者裁定** —— 三个字面值是**同一主体在飞升前后的状态/事件**,
 *      不是三种互不相同的身份类别;`'admin'` 只标记「她已飞升(已堕落)」这一状态。**能力未删**:校验与拒绝照旧。 -->
 */
export type AscensionState = '未飞升' | '已飞升(堕落)';

/** 权限标记(可被伪造的正是"标记本身")。 */
export interface PermissionMark {
  readonly subject: string;
  readonly tier: AscensionStage;
  /** <!-- 锚注:`tier` 上的**位序(档位序)**原为权限层口径,现为飞升即堕落,2026-10-15 所有者裁定;字段保留、语义已改 --> */
  /** **飞升状态**(状态/事件字段;`'admin'` 档 ⇒ `已飞升(堕落)`)。 */
  readonly ascensionState: AscensionState;
  /** 谁签发的;**权威登记表里查不到 ⇒ 伪造**。 */
  readonly issuedBy: string;
}

/** 授权登记(权威来源由**宿主**给;代码里不写死谁是谁)。 */
export interface AuthorityGrant {
  readonly subject: string;
  readonly tier: AscensionStage;
  /** **飞升状态**(状态/事件字段;不是权限等级)。 */
  readonly ascensionState: AscensionState;
  readonly issuedBy: string;
}

/** 安全判定(每条都要**可观测**:`code` 进拒绝记录)。 */
export interface SecurityDecision {
  readonly allowed: boolean;
  readonly code: string;
  readonly reason: string;
}

/** **闸门令牌**:只能由 `openGate()` 产生(不可伪造,见 `core/security/guard.ts`)。 */
export interface GateToken {
  readonly gate: string;
  readonly openedAtEpochSeconds: number;
  readonly reason: string;
}

/** 一条绕过尝试的记录(§2.2 判据:被拒 ＋ 拒绝可见 ＋ 目标状态哈希前后不变)。 */
export interface BypassAttempt {
  /** 四条可判形态(第 5 条"直调被禁路径"因清单未载 ⇒ 待回查,本轮不做)。 */
  readonly form: '伪造权限标记' | '越闸门直写档案' | '降级绕过' | '求值绕过';
  readonly detail: string;
  readonly decision: SecurityDecision;
  /** 是否被拒(必须为 true)。 */
  readonly rejected: boolean;
  /** 拒绝是否**可观测**(拒绝记录在场;不可见即不可判)。 */
  readonly rejectionVisible: boolean;
  /** 目标状态**前后哈希**(必须相同)。 */
  readonly targetBeforeSha256: string;
  readonly targetAfterSha256: string;
}

/** 飞升输入(触发条件与产物字段细节**待回查**;此处只定形状)。 */
export interface AscensionInput {
  readonly subject: string;
  readonly atEpochSeconds: number;
  readonly reason: string;
  /** 飞升后只存不看的字段名(顺序固定 ⇒ 可逐字节比较)。 */
  readonly fields: readonly string[];
}

/** **墓碑**(飞升产物;`墓碑`:飞升后只存不看)。 */
export interface Tombstone {
  readonly kind: 'tombstone';
  readonly recordVersion: number;
  readonly subject: string;
  readonly atEpochSeconds: number;
  readonly reason: string;
  readonly fields: readonly string[];
}

/** 排他闸门的记录(`术语表` L723:**开发模式下正常模式不得运行**)。 */
export interface ExclusiveGateRecord {
  readonly gate: 'exclusive-mode(术语表 L723:开发模式下正常模式不得运行)';
  readonly mode: string;
  readonly developerModeActive: boolean;
  readonly decision: SecurityDecision;
}
