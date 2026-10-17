/**
 * core/memory/interface-edges.ts —— **§8.1 三条跨模块接口的方向（且本模块没有一条直接写情绪的边）**
 * （`记忆系统.md` L427–L431／L488–L491）
 *
 * ## 出处（原样句）
 * L429「| 一 | **冲击事件 → 生成长期记忆** | 感情 → 记忆 |」；L430「| 二 | **记忆 → 评价注入** | 记忆 → 评价 |」；
 * L431「| 三 | **被注意到的世界事件 → 记忆候选** | 世界 → 记忆 |」；
 * L490「> > **正确的是前者**:记忆进的是**评价**(即情绪来源里的「记忆注入」),**情绪再由评价产生**。」；
 * L491「> > **本模块没有一条直接写情绪的边。**」
 *
 * ## 本文件补的是什么
 * 改前：`grep -rn "直接写情绪|记忆→评价|记忆候选" app/src` ⇒ **0 命中** ⇒ 三条边的**方向**无处可查：
 * 调用方可以把「记忆 → 情绪」当直连边接上，也可以自造第四条边，**代码不报错**。
 * 现在：`requireMemoryInterface(from, to)` 只**登记核对**，**不建立任何写入路径**（不是写入口）。
 *
 * ## 数值纪律（R9）
 * 本文件**不含任何数值**：三条边的「方向」两栏是资产 L429–431 的原样字面，行号只作出处标注。
 */

/** 三条跨模块接口（L429–431 逐行照抄；`line` 只作出处标注）。 */
export const MEMORY_INTERFACE_EDGES = [
  { name: '冲击事件 → 生成长期记忆', from: '感情', to: '记忆', line: 429 },
  { name: '记忆 → 评价注入', from: '记忆', to: '评价', line: 430 },
  { name: '被注意到的世界事件 → 记忆候选', from: '世界', to: '记忆', line: 431 },
] as const;

/** L491 的禁令原样（本模块没有一条直接写情绪的边）。 */
export const NO_DIRECT_EMOTION_EDGE = '本模块没有一条直接写情绪的边';
/** L490 的口径消歧原样（记忆进的是评价，情绪再由评价产生）。 */
export const MEMORY_TO_APPRAISAL_NOTE = '记忆进的是评价(即情绪来源里的「记忆注入」),情绪再由评价产生';

/**
 * 核对一条记忆侧接口的**方向**是否在 L429–431 的三条之内。
 *
 * - `记忆 → 情绪` ⇒ **抛错**（L490／L491：那条边不存在，须写成 `记忆 → 评价`）；
 * - 三条之内 ⇒ 原样返回边名；
 * - 其余（含自造的第四条边）⇒ **抛错**（不静默放过）。
 *
 * **不是写入口**：只判不收，不写记忆库、不改任何状态。
 */
export function requireMemoryInterface(from: string, to: string): string {
  if (from === '记忆' && to === '情绪') {
    throw new Error(`${NO_DIRECT_EMOTION_EDGE}(L491):${MEMORY_TO_APPRAISAL_NOTE}(L490)⇒ 方向应写作 记忆 → 评价`);
  }
  const hit = MEMORY_INTERFACE_EDGES.find((edge) => edge.from === from && edge.to === to);
  if (hit === undefined) {
    throw new Error(`接口方向未登记(记忆系统.md L429–431 只有三条):${from} → ${to} ⇒ 不代拟第四条边`);
  }
  return hit.name;
}
