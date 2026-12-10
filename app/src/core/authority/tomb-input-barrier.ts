/**
 * core/authority/tomb-input-barrier.ts —— **墓碑不是重编译的输入**（「未见211·安全/边界（第八组）」②）
 *
 * 依据（原样句，行号实测 `墓碑.md`）：
 * - L20「| **能不能被重新加载** | **不能** —— 它**不是**重编译的输入(见 §五) |」
 * - L129「# 五、墓碑**不是**重编译的输入」
 * - L138「| **墓碑能不能拿去重编译** | ✅ **不能**(本轮由「只存不看」推出) |」
 * - L140「> ### ★ 所以没有"复活"这条路」
 * - L143「> **墓碑是旧实例唯一剩下的东西,而它连输入都当不了。**」
 * 口径：**只落结构**（负存在性／判定无第二态）——**不新取值**、不写盘、不新增写入口。
 * ⚠️ 与 ①(`tomb-read-path.ts`) **不是同一件事**（**我方推演**）：① 管「谁能读」，本件管「它能不能当输入」。
 */

/** L20／L138 两行（逐字；问题／答案两格分开记，不合成新句）。 */
export const TOMB_RELOAD_ROW = {
  item: '能不能被重新加载',
  answer: '重编译的输入(见 §五)',
  sourceLine: 20,
} as const;

export const TOMB_COMPILE_INPUT_ROW = {
  question: '墓碑能不能拿去重编译',
  answer: '本轮由「只存不看」推出',
  sourceLine: 138,
} as const;

/** L129／L140／L143 逐字片段（片段皆原句子串，不连写）。 */
export const TOMB_NOT_COMPILE_INPUT_HEADLINE = '墓碑不是重编译的输入';
export const TOMB_NO_REVIVAL_ROUTE = '所以没有"复活"这条路';
export const TOMB_NOT_EVEN_INPUT = '墓碑是旧实例唯一剩下的东西,而它连输入都当不了';

/** **恒空**：墓碑可作为输入的消费者清单——填一条＝自造一条「拿遗体再造一个」的路。 */
export const TOMB_COMPILE_INPUT_CONSUMERS: readonly string[] = [];

/** 单态：**不是**重编译的输入。**类型里没有「可作输入」这一态**。 */
export type TombCompileInputVerdict = '不是重编译的输入';

export interface TombCompileInputDecision {
  readonly verdict: TombCompileInputVerdict;
  readonly code: string;
  readonly note: string;
}

/**
 * 判「墓碑能不能当某个消费者的输入」。资产 L138 的答案是**无条件**的「不能」，
 * 且 L143 明写「连输入都当不了」⇒ **任何消费者名都落到同一态**（不按名字分叉、不猜）。
 */
export function judgeTombAsCompileInput(consumer: string): TombCompileInputDecision {
  return {
    verdict: '不是重编译的输入',
    code: 'tomb-not-compile-input',
    note: `「${consumer}」不例外：不能(L138)；连输入都当不了(L143)；没有「复活」这条路(L140)`,
  };
}
