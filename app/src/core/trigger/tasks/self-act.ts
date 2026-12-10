/**
 * core/trigger/tasks/self-act.ts —— **自主行动**（触发器；B-33 改造后：**不设固定间隔**）
 *
 * ## 口径（`team/DECISIONS-xinyun.md` #70 ②③④ 逐字）
 * > ② 自主开口　改名「自主行动」，是**触发器**，下辖两个行为：发消息／写日记……
 * >    时机＝按当天她的状态，**两条腿：情绪腿 ＋ 时间腿**
 * > ③ 空闲阈值　**不要固定间隔**（改由状态腿决定）
 * > ④ 消耗时间　**所有触发器同等地位**（不为她做的事单列规则）
 *
 * ## 本件只做一件事：把「现在判一次」这个请求发出去
 * - 到期判定恒真：**每一拍都发**。时机不在这里判——它由**状态腿**在下游判
 *   （`core/self-act.ts:selfActLegsOf`：`max(时间腿, 情绪腿)` 过闸才算到点）。
 *   ⇒ 旧口径的 `minGapSeconds`（＝心跳／用户信息那种「距上次满 N 秒」的固定间隔门）**已删**：
 *   本件里没有任何秒数参数，也没有 `alignedSlot(now, 间隔)` 那种按间隔对齐的到期点。
 * - 去重键＝`self-act@<这一秒>`：同一次读钟只发一条（连拨两次钟、状态丢了都不重发），
 *   但没有「一个间隔窗口只发一次」的意思（那正是被删掉的东西）。
 *
 * 「所有触发器同等地位」（④）：本件**不给自己开特例**——和心跳／整理／用户信息一样，
 * 只登记 { id, 到期判定, 请求体, 去重键 } 四样，数值仍从 `app/data/trigger-config.json` 那格来（本格无参数）。
 */
import { dedupeKeyOf } from '../support/dedupe.js';
import type { TaskState, TriggerTaskSpec } from '../types.js';

/** 本任务的 id（信号名／数据键／读数同名；旧名 `self-initiate` 已改名，见文件头）。 */
export const SELF_ACT_TASK_ID = 'self-act' as const;

export function createSelfActTask(params: Readonly<Record<string, number>>): TriggerTaskSpec {
  return {
    id: SELF_ACT_TASK_ID,
    params,
    /** 恒到期：**没有固定间隔门**（#70③）。到不到点由状态腿判，不在触发器里判。 */
    isDue(_state: TaskState, _now: number): boolean {
      return true;
    },
    request(state: TaskState, now: number): Readonly<Record<string, unknown>> {
      return { event: SELF_ACT_TASK_ID, lastAt: state.lastAt, dueAt: now, dueBy: '状态腿（时间腿／情绪腿），无固定间隔' };
    },
    /** 到期点＝这一秒（不是「第几个间隔」）：同一秒只发一条，下一秒是新的一拍。 */
    dedupeKey(_state: TaskState, now: number): string {
      return dedupeKeyOf(SELF_ACT_TASK_ID, Math.floor(now));
    },
  };
}
