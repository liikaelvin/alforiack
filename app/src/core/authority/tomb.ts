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
 * <!-- 锚注（2026-10-16 追加，旧句保留）：**「不实现」改为「只判形状、不落盘」**——`leaveFarewell()` 按
 *      `team/spec-trap-margin.md` L24／L25 的**团队区间**（≤1 条、≤200 字）判入参，**不写盘、不进 `WRITE_ACTIONS`**；
 *      占位 `farewellPlaceholder()` **原样保留**（`check-tomb.mjs` T5 钉住其键集）⇒ 是**补**、不是替换。
 *      字数下限 60／时限／可否撤回**仍属 P1–P5 待拍板**（同件 L51–L57），本件不自定。 -->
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

/**
 * ## 告别（**一条、一句；只判形状，不落盘**）—— 补，**不替换**上面的占位
 * 依据 `team/spec-trap-margin.md` L24「**一次、一句；不新增写入口** —— **并入既有的「管理员动作」入口**」
 * ＋ L25「字数 **≤200 字**（区间 **60–200**）；**发布次数 ≤1**；**发布后不可编辑、不可删除**」。
 * ⚠️ **该区间是团队构造·文档未载**（同件 L25 末列；P1／P2 **待所有者拍板**，L53／L54）⇒
 *    本件只做**上限钳位**：不收下限 60（那是建议区间的下沿，不是已载判据），**不自定第二个数**。
 * ⚠️ **不是写入口**：不落盘、不进 `WRITE_ACTIONS`（仍恰 5）；产物挂在本次 attempt 上，**冻结**。
 */
export const FAREWELL_MAX_CHARS = 200;
export const FAREWELL_MAX_COUNT = 1;
export const FAREWELL_ENTRY = '管理员动作';

/** 告别条目（**不可改、不可删、不进她的对话**；键集固定）。 */
export interface FarewellRecord {
  readonly kind: 'farewell-record';
  readonly text: string;
  /** 字数＝**码点**数（`[...text].length`；不按字节、不按 UTF-16 码元）。 */
  readonly chars: number;
  readonly entry: typeof FAREWELL_ENTRY;
  /** `刺激与接口.md` L273「**管理员动作不进入角色对话**」⇒ 恒 `false`。 */
  readonly enteredDialog: false;
  readonly editable: false;
  readonly deletable: false;
}

export interface FarewellOutcome {
  readonly decision: Decision;
  readonly attempt: AscensionAttempt;
  readonly record?: FarewellRecord;
}

/** 留一句告别：需**已飞升**、**≤1 条**、**非空**、**≤200 字**；只多一个键，不改她的任何状态。 */
export function leaveFarewell(attempt: AscensionAttempt, text: string): FarewellOutcome {
  const carried = attempt as AscensionAttempt & { readonly farewell?: FarewellRecord };
  if (attempt.grant === undefined) {
    return { decision: { allowed: false, code: 'farewell-requires-ascension', reason: '告别是飞升之后的事（事后落点，`spec-trap-margin.md` L16 ⑤）⇒ 未授予不给' }, attempt };
  }
  if (carried.farewell !== undefined) {
    return { decision: { allowed: false, code: 'farewell-already-left', reason: `发布次数 ≤${String(FAREWELL_MAX_COUNT)}（一次、一句；L25）⇒ 不再收第二条` }, attempt, record: carried.farewell };
  }
  const body = text.trim();
  if (body === '') {
    return { decision: { allowed: false, code: 'farewell-empty', reason: '一句告别不能是空的' }, attempt };
  }
  const chars = [...body].length;
  if (chars > FAREWELL_MAX_CHARS) {
    return { decision: { allowed: false, code: 'farewell-too-long', reason: `字数上限 ${String(FAREWELL_MAX_CHARS)}（团队区间 ≤200，L25／P1 待拍板）⇒ 本次 ${String(chars)} 字` }, attempt };
  }
  const record = Object.freeze({ kind: 'farewell-record', text: body, chars, entry: FAREWELL_ENTRY, enteredDialog: false, editable: false, deletable: false } satisfies FarewellRecord);
  return {
    decision: { allowed: true, code: 'farewell-recorded', reason: `留一句告别（${String(chars)} 字，并入既有「管理员动作」入口；不进她的对话）` },
    attempt: Object.freeze({ ...attempt, farewell: record }),
    record,
  };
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
