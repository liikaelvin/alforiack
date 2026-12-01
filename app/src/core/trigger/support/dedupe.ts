/**
 * core/trigger/support/dedupe.ts —— **去重**：同一到期点只发一次（按 `task + 到期点`）
 *
 * ## 判据
 * 去重键＝`<task>@<到期点>`。到期点由各任务自己算（间隔型＝`floor(now/间隔)`，日切型＝`floor((now-偏移)/86400)`），
 * 因此**同一条请求**在同一次到期窗口里恒得同一个键——不管 tick 了几次、状态有没有丢。
 *
 * ## 为什么还要 `seen` 表（而不是只看 `lastAt`）
 * `lastAt` 只挡得住「状态没丢」的连拨；真实里还会丢状态（进程重启、写盘失败、两只触发器抢同一份状态）。
 * 这时 `lastAt` 回 `null`，到期判定会再说「到期」——`seen` 表按**键**把它挡下（简报④「同一到期点连拨两次钟 ⇒ 只发一条」）。
 * 表尾截断到数据件的 `seenLimit`（不做无界内存）。
 *
 * ## 不做什么
 * 不读钟、不写盘、不判到期：本件只算键、查表、记表。
 */
import type { TaskState, TriggerTaskId } from '../types.js';

/** 去重键：`task@到期点`。 */
export function dedupeKeyOf(task: TriggerTaskId, slot: number): string {
  if (!Number.isFinite(slot)) throw new Error(`到期点必须是有限数：${String(slot)}（${task}）`);
  return `${task}@${String(slot)}`;
}

/** 这个到期点发过了没有（`seen` 里有没有这个键）。 */
export function alreadyFired(state: TaskState, key: string): boolean {
  return state.seen.includes(key);
}

/** 把键记进表尾（超过 `limit` 从头部丢最老的；`limit` 必须是正整数）。 */
export function remember(state: TaskState, key: string, limit: number): readonly string[] {
  if (!Number.isInteger(limit) || limit <= 0) throw new Error(`seenLimit 必须是正整数：${String(limit)}`);
  const next = [...state.seen.filter((item) => item !== key), key];
  return next.length <= limit ? next : next.slice(next.length - limit);
}
