/**
 * core/memory/memory-classification.ts —— **§2.2 记忆分类四类；情感记忆不是第四类**（资产 `记忆系统.md` L171–L197）
 *
 * ## 出处（原样句）
 * L171「## 2.2 四类」；L175「| **情景记忆** | 情景记忆 | 与 用户 的**具体互动事件** | 记下"某一晚具体发生了什么" |」；
 * L176「| **语义记忆** | 语义记忆 | 关于对方的**事实、偏好、习惯** | 记下"对方喜欢什么、在玩什么" |」；
 * L177「| **程序记忆** | 程序性记忆 | **如何与对方互动的模式** | 记下"遇到某个情境该怎么做" |」；
 * L178「| **情感记忆** | 情景记忆的**情感维度** | 事件伴随的**情感色调** | 记下"某个话题让她恐惧" |」；
 * L191「> ### 注意:情感记忆不是第四类」；L193「它**不是独立类别**,而是**情景记忆的情感标签**。」；
 * L196「> **所以存储里的「类型」字段只有三个值**:情景 / 语义 / 程序。」
 *
 * ## 本条补的是什么
 * 改前：`grep -rn "四类|情感维度|情感色调" app/src/core/memory` ⇒ **0 命中**（`memory-kind.ts` 只登记「三值」，
 * 不登记四类表自身）⇒ 「情感记忆是一类、但不进存储的类型」这层区分无处可查：
 * 实现可以把「情感记忆」当成第四个存储类型，或把情感记忆当成第四类并列，**代码不报错**。
 *
 * ## 数值纪律（R9）：本文件**不含数值常量**；`171/175–178/191/193/196` 只是资产行号标注。
 */

/** L175–L178：四类（`line` 只作出处标注；第四行是**分类**上的情感记忆，不是存储类型）。 */
export const MEMORY_CLASSES = [
  { name: '情景记忆', cognitive: '情景记忆', content: '与 用户 的具体互动事件', example: '记下"某一晚具体发生了什么"', line: 175 },
  { name: '语义记忆', cognitive: '语义记忆', content: '关于对方的事实、偏好、习惯', example: '记下"对方喜欢什么、在玩什么"', line: 176 },
  { name: '程序记忆', cognitive: '程序性记忆', content: '如何与对方互动的模式', example: '记下"遇到某个情境该怎么做"', line: 177 },
  { name: '情感记忆', cognitive: '情景记忆的情感维度', content: '事件伴随的情感色调', example: '记下"某个话题让她恐惧"', line: 178 },
] as const;

/** L191／L193／L196 原样句。 */
export const EMOTION_MEMORY_NOT_FOURTH = '情感记忆不是第四类';
export const EMOTION_MEMORY_IS_TAG = '它不是独立类别,而是情景记忆的情感标签';
export const STORED_TYPES_ONLY_THREE = '所以存储里的「类型」字段只有三个值:情景 / 语义 / 程序';

/** 一次分类申报：`name`＝申报的类别，`storedAsType`＝是否把它当作存储的「类型」值。 */
export interface MemoryClassSpec { readonly name: string; readonly storedAsType: boolean }

/**
 * 四类表的逐条核对（L171–L178／L191–L196，**只判**）。
 * - 不在四类内（第五类／近义变体）⇒ **抛错**（不代拟第五类）；
 * - 「情感记忆」被申报成存储的「类型」值 ⇒ **抛错**（L193／L196：它由「情感标签」字段承担）；
 * - 存储的类型只认三值（L196），四类里的前三类之外一律**抛错**。
 */
export function requireMemoryClass(spec: MemoryClassSpec): string {
  const row = MEMORY_CLASSES.find((item) => item.name === spec.name);
  if (row === undefined) {
    throw new Error(`记忆分类只有四类(L171–L178:${MEMORY_CLASSES.map((item) => item.name).join('／')});收到 ${JSON.stringify(spec.name)}`);
  }
  if (spec.storedAsType && spec.name === '情感记忆') {
    throw new Error(`${EMOTION_MEMORY_NOT_FOURTH}(L191):${EMOTION_MEMORY_IS_TAG}(L193);${STORED_TYPES_ONLY_THREE}(L196)`);
  }
  if (spec.storedAsType && row.line === 178) {
    throw new Error(`${STORED_TYPES_ONLY_THREE}(L196):情感记忆不得作为类型值`);
  }
  return row.name;
}
