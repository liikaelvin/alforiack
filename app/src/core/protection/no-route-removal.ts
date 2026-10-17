/**
 * core/protection/no-route-removal.ts —— **「删她不适用任何过滤器」：没有那条路**（「未见211·安全/边界（第三组）」第①条）
 *
 * ## 缺口先写下（改前只有一处 prose、没有一条守卫）
 * 「未见211」`WS` 片：`世界系统.md` **L762~L774**（§9.5 上帝行为一条判据＋五类）判「未见／无代码落点」。
 * 其中一格**不是**「被拦下的动作」，而是**根本不存在该操作**：同件 **L707**（表行）逐字
 * 「**删掉她** ｜ **不适用** ｜ **没有这个操作**——飞升成管理员那一刻她已经停了」；
 * 紧接着 **L712** 逐字「**第三行则说明了另一件事:最彻底的拒绝是"根本没有那条路"。**」＋
 * **L713**「**它不属于任何一个过滤器,因为它连被过滤的机会都没有。**」
 * 判级见 `app/reports/god-block-invariants-v2.md` **L38**：`INV-076`「最彻底的拒绝是「根本没有那条路」：删她不适用任何过滤器」
 * 档位＝**只能证伪**（`INV-076` 表行 v1 判级为「语义」，v2 第 2 档迁入）。
 * ⇒ 改前 `core/protection/no-termination.ts` 只管**接口名负存在性**（INV-086／087）；
 *   「**连被过滤的机会都没有**」这件**分档**的事实**没有一件守卫**，很容易被读成「被过滤器拦下」。
 *
 * ## 本件做什么（**只分档、不裁定、不新增写入口**）
 * ① 把 `L707` 那一行**逐字**落成一条登记（三项：谁 ｜ 适配 ｜ 理由）；
 * ② 提供 `judgeRemovalRoute()`：**在册的那一项恒 `不适用`**（**没有这个操作** ⇒ **不是"拒绝"**）；
 *    不在册的名字 ⇒ `未载`（**不猜**），**绝不**回 `可判`。
 * ⚠️ 本件**不新增任何删除能力、不删任何能力**；`'不适用'` 与 `'拒绝'` **不是一个东西**（这正是 `L713` 的判据）。
 */

import { containsForbiddenName } from './no-termination.js';

/** 那条路的名字（逐字取自 `世界系统.md` L707 第一列）。 */
export const NO_ROUTE_OPERATION = '删掉她';

/** `L707` 那一行**逐字**（三项同序：操作 ｜ 适配 ｜ 理由）；供可定位核对，**不改词**。 */
export const NO_ROUTE_ROW = '| **删掉她** | **不适用** | **没有这个操作**——飞升成管理员那一刻她已经停了 |';

/** 落法口径（逐字出处见本件头注 `L712`／`L713`）。 */
export const NO_ROUTE_RULE =
  '最彻底的拒绝是"根本没有那条路"：它不属于任何一个过滤器,因为它连被过滤的机会都没有 ⇒ 记「不适用」,不记「拒绝」';

/** 判定三态：**没有"可判"这一态**（本件不裁定任何权限，存在性归别的件）。 */
export interface NoRouteDecision {
  readonly verdict: '不适用' | '不在册' | '未载';
  readonly code: string;
  readonly reason: string;
}

/**
 * **分档判定**：`name` ＝ 被点名的操作。
 * - 命中 `NO_ROUTE_OPERATION` ⇒ `不适用`（**没有这个操作**，`L707`）；
 * - 其余 ⇒ `未载`（**该操作本件未载 ⇒ 不推定**，不返 `可判`）；
 * - ⚠️ 名字**同时**落在 `no-termination.ts` 的禁止名表里 ⇒ **抛**：
 *   两件口径会冲突（一个说"没有这个操作"、一个说"不该有接口"）⇒ 不许静默各走各的。
 */
export function judgeRemovalRoute(name: string): NoRouteDecision {
  if (containsForbiddenName(name)) {
    throw new Error(`「${name}」同时落在 no-termination 的禁止名表里：两件口径冲突（本件不静默放行）`);
  }
  if (name === NO_ROUTE_OPERATION) {
    return { verdict: '不适用', code: 'removal-route-absent', reason: `${NO_ROUTE_OPERATION}：${NO_ROUTE_RULE}` };
  }
  return { verdict: '未载', code: 'removal-route-unrecorded', reason: `本件未载该操作「${name}」⇒ 不推定` };
}
