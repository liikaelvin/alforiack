/**
 * core/memory/consolidation-level.ts —— **巩固级别字段**（资产 `记忆系统.md` **L216**）
 *
 * ## 出处（原样句）
 * - L216（表行）「| **巩固级别** | 普通 / 重要 / 核心 |」；
 * - L203「每条记忆以**记忆碎片**(Memory Fragment)形式存储:」（该表＝L205–216）。
 *
 * ## 本条补的是什么（口径：**我方推演**，非所有者原话）
 * 改前：`consolidation-level` 这个字段名**只有** `schema.ts` L50 的**表行登记**（字段名与说明列原文），
 *   **无运行期值域校验**；`grep -rn "巩固级别|consolidationLevel" app/src` ⇒ 仅 `schema.ts` 3 处登记/注释
 *   ⇒ 「第四值」可以静默塞进去（与 `memory-kind.ts` 已堵的「类型只有三值」不对称）。
 * 现在：`requireConsolidationLevel()` —— 三值之一原样返回；其余（含空串、近义变体）⇒ **抛错**。
 *
 * ## 数值纪律（R9）
 * 本文件**不含任何数值**：三个值是资产 L216 行内的**中文字面量**，逐字照抄。
 * ⚠️ 本文件**不建**「级别 → 上限点数」的映射：那是 `参数清单.md:282` 的点值（普通 100／重要 60／核心 20），
 *   其消费者在 `core/numeric/forgetting.ts` 的 `cap`（**不在本单写域**）⇒ 本文件不复制点值、不代拟。
 */

/** 三值的**运行时留档**（原样取自资产 L216「普通 / 重要 / 核心」）。 */
export const CONSOLIDATION_LEVELS: readonly string[] = ['普通', '重要', '核心'];

/** 拒收第四值时的理由（机检按它断言「拒收理由可见」）。 */
export const CONSOLIDATION_LEVEL_REJECTION = '巩固级别只有三个值:普通 / 重要 / 核心(资产 L216)';

/**
 * 校验一个**传入**的巩固级别。
 *
 * - `undefined` ⇒ 原样 `undefined`（**不补默认值**：缺字段不许顶成「普通」）；
 * - 三值之一 ⇒ 原样返回；
 * - 其余（含空串、`重要的`、`core`）⇒ **抛错**。
 */
export function requireConsolidationLevel(value: unknown): string | undefined {
  if (value === undefined) return undefined;
  if (typeof value === 'string' && CONSOLIDATION_LEVELS.includes(value)) return value;
  throw new Error(`${CONSOLIDATION_LEVEL_REJECTION};收到 ${JSON.stringify(value)}`);
}
