/**
 * core/memory/core-principles.ts —— **§十 关键原则 7 条（名单逐字 ＋「不是全量保存」的拒收）**
 * （`记忆系统.md` L697–L705）
 *
 * ## 出处（原样句）
 * L699「1. **记忆不是全量保存。** 100% 保存不利于类人化,她需要遗忘的可能性。」；
 * L700「2. **检索是被动的。** 记忆只在触发条件下被唤醒,不主动主导对话。」；
 * L701「3. **遗忘是主动的。** 竞争抑制和自然衰减共同作用,防止记忆无限增长。」；
 * L702「4. **巩固是有条件的。** 只有高情感强度或被频繁检索的记忆才会升格。」；
 * L703「5. **记忆注入是碎片化的。** 单次不超过 3 条,以极简提示形式出现。」；
 * L704「6. **记忆不绑定当下。** 当记忆与当前情境冲突时,以当前情境为准。」；
 * L705「7. **真实时间参与。** 遗忘度基于真实时间戳计算,**不依赖对话轮次**。」
 *
 * ## 本文件补的是什么
 * 改前：`grep -rn "关键原则|记忆不是全量保存|检索是被动的" app/src` ⇒ **0 命中** ⇒ 七条原则**一条都无处可查**：
 * 调用方可以声明「记忆全量保存」「按轮次算遗忘度」「记忆主导对话」而不被任何判据拦住。
 * 现在：`MEMORY_PRINCIPLES` 逐条留档（含行号）＋ `requireNoFullRetention`（只对**第 1 条**落拒收分支）
 * ＋ `requirePrincipleLanding`（每条原则须能指回一个落点）。**都不是写入口**。
 *
 * ## 数值纪律（R9）
 * 本文件**不新增数值常量**：`100%`／`3 条` 是资产 L699／L703 原样句里的字面量，只作引文出现。
 * 「每条原则须有落点」这一判据＝**我方推演**（依据 L653–L655「一个没有消费者的量……就是装饰」），非所有者原话。
 */

/** 七条关键原则（L699–705 逐条照抄；`line` 只作出处标注）。 */
export const MEMORY_PRINCIPLES = [
  { id: 1, text: '记忆不是全量保存 —— 100% 保存不利于类人化,她需要遗忘的可能性', line: 699 },
  { id: 2, text: '检索是被动的 —— 记忆只在触发条件下被唤醒,不主动主导对话', line: 700 },
  { id: 3, text: '遗忘是主动的 —— 竞争抑制和自然衰减共同作用,防止记忆无限增长', line: 701 },
  { id: 4, text: '巩固是有条件的 —— 只有高情感强度或被频繁检索的记忆才会升格', line: 702 },
  { id: 5, text: '记忆注入是碎片化的 —— 单次不超过 3 条,以极简提示形式出现', line: 703 },
  { id: 6, text: '记忆不绑定当下 —— 当记忆与当前情境冲突时,以当前情境为准', line: 704 },
  { id: 7, text: '真实时间参与 —— 遗忘度基于真实时间戳计算,不依赖对话轮次', line: 705 },
] as const;

/** 第 1 条的原样禁令（L699）。 */
export const NO_FULL_RETENTION = '记忆不是全量保存:100% 保存不利于类人化,她需要遗忘的可能性';

/**
 * 拒收「全量保存」声明（L699 第 1 条）。
 * `retainsAll === true` ⇒ **抛错**；其余原样返回该原则的字面。**不是写入口**。
 */
export function requireNoFullRetention(retainsAll: boolean): string {
  if (retainsAll) throw new Error(`${NO_FULL_RETENTION}(L699)⇒ 全量保存的声明不予接受`);
  return NO_FULL_RETENTION;
}

/**
 * 登记某条原则的**落点**（判据＝我方推演，见文件头）。
 * 原则编号不在七条之内／落点为空 ⇒ **抛错**（无落点的原则＝装饰，L653–L655）。
 */
export function requirePrincipleLanding(id: number, landing: string): string {
  const hit = MEMORY_PRINCIPLES.find((principle) => principle.id === id);
  if (hit === undefined) throw new Error(`原则编号未登记(记忆系统.md L699–705 只有七条):${String(id)}`);
  if (landing.trim() === '') throw new Error(`原则 ${String(id)} 未给落点(L653–L655「一个没有消费者的量……就是装饰」)⇒ 空 ⇒ 不代拟`);
  return hit.text;
}
