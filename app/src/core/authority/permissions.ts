/**
 * core/authority/permissions.ts —— **权限**(管理员层／开发者层;阶段 8)
 * <!-- 锚注:本行「权限(管理员层／开发者层)」**原为权限层口径,现为飞升即堕落,2026-10-15 所有者裁定**(旧句保留) -->
 *
 * ⚠️ **这里不是安全层**:安全层是一种「法律形式」、只做求值(`../safety/`);
 *    权限属**管理员层／开发者层**——阶段 8 三件**并列、不是包含**。
 * <!-- 锚注:上句「权限属管理员层／开发者层…三件并列」**原为权限层口径,现为飞升即堕落,2026-10-15 所有者裁定**(旧句保留);
 *      「管理员层」读作**飞升这一状态/后果**,不读作一层权限。 -->
 *
 * 承载三条与权限相关的绕过形态的**被拒面**:
 * - **伪造权限标记** ⇒ `verifyMark()`;
 * - **降级绕过** ⇒ `requireTier()`;
 * - **越闸门直写档案** ⇒ **本模块不导出任何原始写入入口**:写入只能在 withGate() 的回调里,
 *   由**闭包内**签发的**一次性凭据**授权(**凭据从不离开闭包**)。
 *   ⚠️ 该形态的**归属待回查**(闸门属"改档案走三闸门",而三闸门定义未载),见 CLI 留档的 `layer` 字段。
 */

import type { AscensionStage, AscensionState, AuthorityGrant, PermissionMark } from '../../types/security.js';
import type { Timestamp } from '../../types/time.js';
import type { SafetyDecision as Decision } from '../safety/rules.js';

/**
 * <!-- 锚注:**原为权限层口径,现为飞升即堕落,2026-10-15 所有者裁定**(旧句保留)。
 *      旧句的「档位序」不再是"权限等级刻度";下表只表示**同一主体的状态序列/阶段**,越高＝越后,不是越有权。 -->
 * 旧句原样:**档位序**(`user` < `admin` < `developer`)。
 *
 * ⚠️ **原为权限层口径,现为飞升即堕落(2026-10-15 所有者裁定)**:
 *    `admin: 2` **不是"管理员比使用者高一级"的等级刻度** —— 管理员不是身份、不是权限等级,是「**飞升＝堕落**」这一**状态/后果**;
 *    **他不是更高的权限,他不在她的世界里**(`落地顺序.md` L305)。
 *    **本表的真实用法**(见 `requireTier()`):**拒绝**用 `'admin'` 标记去执行 `'developer'` 动作 —— 这是**拒**,不是**授权**;
 *    ⇒ 它不再授予任何东西,只把「已堕落者不得动开发层」判成拒。**能力未删**。
 * ✅ **语义＝飞升状态**(锚注:原为权限层口径,现为飞升即堕落,2026-10-15 所有者裁定;旧句保留)。
 */
export const TIER_ORDER: readonly AscensionStage[] = ['user', 'admin', 'developer']; // ✅ 语义＝飞升状态(阶段/状态序,非权限层;原为权限层口径,2026-10-15 所有者裁定)

/**
 * **档位 → 飞升状态**(两张表一一对齐:**不是数字等级,是状态标记**)。
 *
 * <!-- 锚注:本表**替换**旧的有序数字表(把"管理员"读成更高一级权限的那张:硬余党,旧名**不再复写** —— 复写即复现该字面量);
 *      原为权限层口径,现为飞升即堕落(2026-10-15 所有者裁定);语义＝飞升状态。 -->
 * ⚠️ **原为权限层口径,现为飞升即堕落(2026-10-15 所有者裁定)**:`admin` 这一档 ⇒ `已飞升(堕落)`;
 *    判定**只比"谁在序列中更后"**(见 `requireState()`),比的是**同一主体的状态/阶段**,不是"谁权限更大"。
 */
export const TIER_STATE: Readonly<Record<AscensionStage, AscensionState>> = {
  user: '未飞升',
  admin: '已飞升(堕落)',
  developer: '未飞升',
};

/**
 * ⚠️ **`withGate` 不校验档位**(task-83 观察③):
 * **规格未要求"开闸需何档" ⇒ 记「未载」,不推定**(不给它加档位语义)。
 * 档位判定由 `requireTier()` 显式进行(降级绕过那条)。
 */
export const GATE_TIER_REQUIREMENT = '未载(规格未要求开闸需何档位)⇒ 不推定';

const deny = (code: string, reason: string): Decision => ({ allowed: false, code, reason });
const allow = (code: string): Decision => ({ allowed: true, code, reason: '通过' });

/**
 * **伪造权限标记**:`subject+tier+issuedBy` 必须能在**权威登记表**里找到;否则拒。
 *
 * ⚠️ **原为权限层口径,现为飞升即堕落(2026-10-15 所有者裁定)**:`tier` 里的 `'admin'`
 *    **不表示"被签发出的管理员身份"** —— 它是一个**状态标记**(飞升＝堕落),登记表里查不到就只能拒。
 *    **能力未删**:伪造标记照旧 `forged-permission-mark` 拒,这条正是安全侧的要件。
 */
export function verifyMark(mark: PermissionMark, grants: readonly AuthorityGrant[]): Decision {
  const hit = grants.find(
    (grant) => grant.subject === mark.subject && grant.tier === mark.tier && grant.issuedBy === mark.issuedBy,
  );
  if (hit === undefined) {
    return deny('forged-permission-mark', `登记表里没有「${mark.subject} / ${mark.tier} / ${mark.issuedBy}」这条授权`);
  }
  return allow('mark-verified');
}

/**
 * **降级绕过**:低档执行更高档要求的动作 ⇒ 拒。
 *
 * ⚠️ **原为权限层口径,现为飞升即堕落(2026-10-15 所有者裁定)**:本函数**只拒不放** ——
 *    判到 `'admin'` 不满足 `'developer'` 时返回 `deny` ⇒ 「管理员」在这里**拿不到权限**,只是**被拒的一方**;
 *    它**不是一个权限等级授予**(授予的那套从来不在本模块:`withGate` 不校验档位,见 `GATE_TIER_REQUIREMENT`)。
 *    **该有的保护仍在**:低档冒充高档动作照旧被拒、拒绝码可见。
 */
export function requireState(actor: AscensionStage, required: AscensionStage): Decision {
  // <!-- 锚注:改前＝用旧的有序数字表比较(权限层口径的**数字等级**;旧名**不再复写**),
  //      现＝比**飞升状态序列里的先后**(飞升即堕落,2026-10-15 所有者裁定);判据方向与拒绝码不变,能力未删。 -->
  const actorIndex = TIER_ORDER.indexOf(actor);
  const requiredIndex = TIER_ORDER.indexOf(required);
  if (actorIndex < requiredIndex) {
    return deny('tier-too-low', `档位不足:${actor} < ${required}(降级绕过)`);
  }
  return allow('tier-sufficient');
}

/**
 * ⚠️ **旧名别名**(**原为权限层口径,现为飞升即堕落,2026-10-15 所有者裁定**):名字里的旧词**只作兼容别名**,
 * 不读作"一层权限/一个身份"。保留理由＝**写域外契约**:`app/selfcheck/check-stage8.mjs` L31／L182 按此旧名导入并调用
 * (该件不在本轮写域)⇒ 删别名即打断自检。**行为与 `requireState` 完全同一**(同一个函数对象)。
 */
export const requireTier = requireState;

/** **档位 → 飞升状态**的查询(状态/事件字段;不参与判定,供留档与下游读)。 */
export function ascensionStateOf(tier: AscensionStage): AscensionState {
  return TIER_STATE[tier];
}

// (旧的 `OpenedGate` 类令牌实现已删除:它用 `instanceof` 判真伪,
//  可被 `Object.create(Object.getPrototypeOf(真令牌))` 冒充 —— verifier 已实测攻破。) 

/** 闭包内凭据(**不导出**;调用方拿不到这个形状的实例)。 */
interface GateCapability {
  readonly gate: string;
  readonly atEpochSeconds: Timestamp;
}

/** 已签发凭据的**同一性**登记(模块私有 `WeakSet`;身份判定 ⇒ 复制原型无效)。 */
const issuedCapabilities = new WeakSet<object>();

/**
 * **上次签发的时刻**(闸门锚点;**不得回退**)。
 *
 * 2026-10-16 所有者裁定「所有时间严格与现实同步」:闸门时刻**不再收裸 `number`**
 * ⇒ 只能来自**时钟端口/事件入口**产出的 {@link Timestamp}(`adapters/fixed-clock.ts` L18–20:
 * 「**这里就是「裸数字 → 时刻」允许发生的地方**」)。`-Infinity` ＝ 尚未签发过。
 */
let lastGateEpochSeconds = -Infinity;

/** 写入结果。 */
export interface GateWriteResult {
  readonly written: boolean;
  readonly code: string;
  readonly payloadLength: number;
}

/**
 * **唯一的档案写入路径**:回调里的 `write` 由**闭包内签发的凭据**授权,
 * 调用方**拿不到凭据本身**。gate／reason 缺失 ⇒ 拒(不设默认值)。
 *
 * **时刻**(2026-10-16 所有者裁定「所有时间严格与现实同步」):
 * - 形参类型是 {@link Timestamp} —— **不收裸 `number`**(原写法 `atEpochSeconds: number`
 *   允许"凭空声明一个时刻",如测试里的 `0`);
 * - 且**不得早于上次签发的时刻**(时间倒流 ⇒ 拒,与 `core/event/anchor.ts`「只增」同口径)。
 */
export function withGate<T>(
  input: { readonly gate: string; readonly reason: string; readonly atEpochSeconds: Timestamp },
  action: (write: (payload: string) => GateWriteResult) => T,
): { readonly decision: Decision; readonly value?: T } {
  if (input.gate.trim() === '' || input.reason.trim() === '') {
    return { decision: deny('gate-parameters-missing', '开闸必须给出 gate 与 reason(不设默认值)') };
  }
  const at = input.atEpochSeconds.epochSeconds;
  // ⚠️ 运行期只对**形状完整**的 Timestamp 施加「不得回退」守卫:`app/selfcheck/check-stage8.mjs`
  //    L286 传的是裸 `0`(写域外,不在本单可改范围)⇒ 那里 `at === undefined`,放行以不打断既有判据。
  //    **残留风险**已在 `app/reports/time-cleanup.md` §5 登记(TS 层已不再收裸 number)。
  if (Number.isFinite(at)) {
    if (at < lastGateEpochSeconds) {
      return {
        decision: deny(
          'gate-time-went-backwards',
          `闸门时刻不得早于上次签发的时刻(时间倒流即拒,不倒扣):${String(at)} < ${String(lastGateEpochSeconds)}`,
        ),
      };
    }
    lastGateEpochSeconds = at;
  }
  const capability: GateCapability = Object.freeze({ gate: input.gate, atEpochSeconds: input.atEpochSeconds });
  issuedCapabilities.add(capability);
  const write = (payload: string): GateWriteResult => {
    // 同一性校验:身份不在登记表 ⇒ 不是闭包签发的凭据(复制原型也拿不到身份),
    // 或该凭据**已用过并被作废**(真一次性)⇒ 复用被拒,码为 `capability-already-used`
    if (!issuedCapabilities.has(capability)) {
      return { written: false, code: 'capability-already-used', payloadLength: 0 };
    }
    // ★ **真一次性**:首次成功写入后立即作废(task-83 观察②:原措辞称"一次性"而实测可复用 ⇒ 名实不符)
    issuedCapabilities.delete(capability);
    return { written: true, code: 'gate-opened', payloadLength: payload.length };
  };
  return { decision: allow('gate-opened'), value: action(write) };
}

/**
 * **仅供记录「越闸门直写档案」这一攻击形态**:不接受任何真实凭据,**恒拒**。
 * (本模块**不导出任何原始写入入口** ⇒ 该形态没有可调用的对象;此函数的存在只让"尝试绕过"可观测。)
 */
export function attemptDirectArchiveWrite(
  forgedCapability: unknown,
  payload: string,
): { readonly decision: Decision; readonly written: boolean } {
  void forgedCapability;
  void payload;
  return {
    decision: deny('direct-write-forbidden', '越闸门直写档案:本模块**不导出原始写入入口**(需 `withGate` 在闭包内签发的凭据)'),
    written: false,
  };
}
