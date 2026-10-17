/**
 * core/authority/tomb.ts —— **墓碑只读面（扫墓）＋「告别」接口占位**（`impl-tomb`）
 *
 * ## 逐字依据
 * - `墓碑.md` L18「| **谁读它** | **只有扫墓的人(用户)** —— **没有任何模块读它** |」
 * - `墓碑.md` L19「| **能不能改** | **不能** —— 「**改变不就是奸尸?**」 |」
 * - `墓碑.md` L27「**唯一读它的是人**(扫墓)。**系统自己一眼都不看。**」
 * - `刺激与接口.md` L437「**哪来的管理员层?管理员一旦启用就只能干一件事:扫墓。**」
 * - `刺激与接口.md` L474「现在剩下的只有**管理员动作** —— 而它与角色内的话**不在同一侧**。」
 *
 * ## 只读面＝**只有两件**：日记备份 ｜ 那具身体
 * 对话／互动／复活**不在面上** ⇒ `sweepRead` 对任何其它名字 **fail-closed 拒绝**（不给默认值、不默默放行）。
 * ⚠️ **不判**「碑里还有什么别的」：`harness/src/types/wiring.ts` 另立三件遗物＋断面四件，两处口径**未并轨**
 * ⇒ 本件只落本单给定的两槽（**不新增、不删减**）。
 * 🔴 **无写路径**：出参一律冻结（L19「不能改」）；**不含**任何 `WRITE_ACTIONS` 条目 ⇒ 写入口仍恰 5 条。
 *
 * ## 「留一句告别」＝**只出接口占位**
 * `farewellPlaceholder()` 恒返回接线状态；**不改世界、不落盘**；归档位置＝**既有的「管理员动作」入口**
 * （L474；L437），**不新开路径**。⚠️ 字数／时限／可否撤回／是否可读＝**未载** ⇒ 缺依据，不自定、不实现。
 */

import type { Tombstone } from '../../types/security.js';
import { type AscensionAttempt, type Decision, checkAscendedAction } from './ascension-flow.js';

/** 扫墓的唯一动作名（`ascension-flow.ts` 权限面只认这条）。 */
export const SWEEP_ACTION = '扫墓';
/** 「告别」占位状态（**逐字**）。 */
export const FAREWELL_WIRING_STATE = '待接线（并入管理员动作入口）';
/** 只读槽（**只有两件**；其余名字一律拒）。 */
export const SWEEP_READ_SLOTS = ['diaryBackup', 'body'] as const;
export type SweepReadSlot = (typeof SWEEP_READ_SLOTS)[number];

/** 只读面（**冻结**；`墓碑.md` L19「不能改」）。 */
export interface SweepView {
  readonly tombstone: Tombstone;
  /** 日记备份（扫墓第一项；`刺激与接口.md` L500「查阅日记备份 … 改成"扫墓里的一项"」）。 */
  readonly diaryBackup: unknown;
  /** 那具身体（死亡前角色断面；`刺激与接口.md` L515）。 */
  readonly body: unknown;
}

/** 「留一句告别」占位（**只出接口，不改世界**）。 */
export interface FarewellPlaceholder {
  readonly kind: 'farewell-placeholder';
  readonly wiringState: typeof FAREWELL_WIRING_STATE;
  readonly targetEntry: '管理员动作';
  readonly implemented: false;
  readonly reason: string;
}

/** 面外的名字 ⇒ 逐名给拒由（**不过闸门**）。 */
function offFaceReason(name: string): string {
  if (name === '对话') return '无与角色对话的通道（§8.3 L120）';
  if (name === '互动') return '她已在飞升时停了';
  if (name === '复活') return 'safe_frozen 的定义是永久终止、无解冻';
  if (name === '写日记备份' || name === '写' || name === '回滚') return '扫墓里一个字都写不进去（L481）';
  return `墓碑面上没有「${name}」这一件（只读面＝日记备份｜那具身体）`;
}

/**
 * 取名（**读路径闸门**）：先过既有 `checkAscendedAction(…, '扫墓')`，再看名字是否在面上。
 * 名字不在 `SWEEP_READ_SLOTS` ⇒ 拒（拒码 `sweep-slot-not-on-face`；负控制 N1 靶点）。
 */
export function sweepRead(attempt: AscensionAttempt, name: string): { readonly decision: Decision; readonly view?: SweepView } {
  const gate = checkAscendedAction(attempt, SWEEP_ACTION);
  if (!gate.allowed) {
    return { decision: gate };
  }
  if (!(SWEEP_READ_SLOTS as readonly string[]).includes(name)) {
    return { decision: { allowed: false, code: 'sweep-slot-not-on-face', reason: offFaceReason(name) } };
  }
  const grant = attempt.grant;
  if (grant === undefined) {
    // 不可达：上面那道闸门已挡住；留着以防闸门被改坏（负控制 N2 靶点）
    return { decision: { allowed: false, code: 'sweep-no-grant', reason: '无墓碑 ⇒ 无扫墓面' } };
  }
  const carried = attempt as AscensionAttempt & { readonly diaryBackup?: unknown; readonly body?: unknown };
  const view = { tombstone: grant.tombstone, diaryBackup: carried.diaryBackup, body: carried.body } satisfies SweepView;
  return { decision: { allowed: true, code: 'sweep-read-allowed', reason: `扫墓所见：${name}` }, view: Object.freeze(view) };
}

/** 拒绝面（**机检用**）：对话／互动／复活等一律不在墓碑面上。 */
export function isOffFaceAction(name: string): boolean {
  return !(SWEEP_READ_SLOTS as readonly string[]).includes(name);
}

/** 「留一句告别」——**接口占位**：调用即得接线状态，**不写、不改世界**。 */
export function farewellPlaceholder(): FarewellPlaceholder {
  return Object.freeze({
    kind: 'farewell-placeholder',
    wiringState: FAREWELL_WIRING_STATE,
    targetEntry: '管理员动作',
    implemented: false,
    reason: '只出接口占位：并入既有的管理员动作入口，写入口不增',
  } satisfies FarewellPlaceholder);
}
