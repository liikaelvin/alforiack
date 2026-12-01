/**
 * core/trigger/support/order.ts —— **显式发出顺序**（不靠注册顺序、不靠 import 顺序）
 *
 * 简报：「顺序：多任务同时到期 ⇒ 按声明顺序发出（显式，不靠注册顺序）」。
 * 做法：顺序读自数据件的 `order`（`support/config.ts:orderOf` 已校验它是五类任务的排列），
 * 本件只做两件事——**按名字取 spec**、**核对顺序表覆盖了登记器的每一条**（缺／多 ⇒ 抛）。
 *
 * 好处：`registry.ts` 里 spec 的书写先后、`tasks/*.ts` 的 import 先后，都**不影响**发出顺序；
 * 想改顺序只改 `app/data/trigger-config.json` 的 `order` 一格。
 */
import type { TriggerTaskId } from '../types.js';

/** 一个能查 spec 的登记器（结构最小面，免得本件依赖 `registry.ts` 的具体形状）。 */
export interface OrderedRegistry<T> {
  readonly ids: readonly TriggerTaskId[];
  readonly of: (id: TriggerTaskId) => T;
}

/**
 * 按显式顺序取出一串 spec：
 * - `order` 里每个名字必须能在登记器里查到（查无 ⇒ 抛，点名）；
 * - 登记器里每一条都必须在 `order` 里出现（漏 ⇒ 抛，点名）——两向都核，顺序表才不是「随便一张表」。
 */
export function inDeclaredOrder<T>(registry: OrderedRegistry<T>, order: readonly TriggerTaskId[]): readonly T[] {
  const missing = registry.ids.filter((id) => !order.includes(id));
  if (missing.length > 0) throw new Error(`发出顺序表缺任务：${missing.join('、')}（登记器里的每一条都要在顺序表里显式出现）`);
  const extra = order.filter((id) => !registry.ids.includes(id));
  if (extra.length > 0) throw new Error(`发出顺序表里有登记器不认识的任务：${extra.join('、')}（不新造任务）`);
  return order.map((id) => registry.of(id));
}
