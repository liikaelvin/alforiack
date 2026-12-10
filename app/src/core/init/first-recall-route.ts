/**
 * core/init/first-recall-route.ts —— 情绪指纹的**产生时机与路径**：第一次想起 ＝ 日记的**重读**
 *
 * 出处（原样句，`初始化清单.md` L213／L219／L222／L223）：
 * L219「| **情绪指纹何时产生** | **她第一次真正想起它的那一刻** |」／
 * L222「**它和库里已有的一个机制是同一个动作**」／
 * L223「刷新激活值 + 产生新情绪 → 走评价通路」＋同行的「第一次想起」与「重读」同路那句。
 *
 * 状态如实登记（**不当"未见"用**）：对账格 `design-code-pending-master.md`（IL 行）
 * 「`L222~L223`︱P｜§5.2 「第一次想起」＝日记的重读｜/」——该格标 **P（部分）**；
 * 波4 切片 `design-code-init-list.md` 该行记「部分：`cli/stage5.ts`:9、195『一次重读＝刷新激活值、条目数不变』
 * 有实跑，但那是**CLI 演示**，不与初始化条目挂钩」⇒ 本件落的是**初始化条目 → 哪条路**这个挂钩。
 *
 * 口径：只落**路径与步序**。**不落取值**（不写激活值怎么刷、不写新情绪怎么算、不给评价通路的式子）。
 * **不改** `core/diary/**`／`core/memory/**`（他单写域：本件只登记这条路的**名字与两步**，不导入它们）。
 * **不是写入口**：本件无 I/O、不落盘；写入仍只走既有那五条（`adapters/ui-api.ts` 的 `WRITE_ACTIONS`）。
 */

/** 那条路的名字（L222「同一个动作」／L223 同路 ⇒ 逐字「重读」）。 */
export const FIRST_RECALL_ROUTE = '重读';

/** 那条路的触发点（L219 **逐字**）——**不是**初始化。 */
export const FIRST_RECALL_TRIGGER = '她第一次真正想起它的那一刻';

/** L223 的两步（**逐字**两段：刷新激活值 ／ 产生新情绪）＋ 出口（走评价通路）。 */
export const REREAD_STEPS = ['刷新激活值', '产生新情绪'] as const;
export const REREAD_EXIT = '走评价通路';

/**
 * 校验「产生情绪指纹」被挂在哪条路上：只认 {@link FIRST_RECALL_ROUTE}。
 * 挂到初始化上（例如 `'初始化'`／`'init'`）／给别路／步序缺段 ⇒ **真抛**（不静默改判、不补步）。
 */
export function assertFirstRecallRoute(route: unknown): typeof FIRST_RECALL_ROUTE {
  if (route !== FIRST_RECALL_ROUTE) {
    throw new Error(`情绪指纹只在「${FIRST_RECALL_TRIGGER}」产生，那条路是「${FIRST_RECALL_ROUTE}」，收到 ${String(route)}`);
  }
  return FIRST_RECALL_ROUTE;
}

/** 校验那条路的两步与出口（L223）：少一步、多一步、出口不对 ⇒ **真抛**。 */
export function assertRereadSteps(steps: readonly unknown[], exit: unknown): true {
  if (!Array.isArray(steps) || steps.length !== REREAD_STEPS.length) throw new Error(`「${FIRST_RECALL_ROUTE}」恰两步，收到 ${String(Array.isArray(steps) ? steps.length : typeof steps)}`);
  for (let i = 0; i < REREAD_STEPS.length; i += 1) {
    if (steps[i] !== REREAD_STEPS[i]) throw new Error(`「${FIRST_RECALL_ROUTE}」第 ${i + 1} 步应为「${REREAD_STEPS[i]}」，收到 ${String(steps[i])}`);
  }
  if (exit !== REREAD_EXIT) throw new Error(`「${FIRST_RECALL_ROUTE}」的出口应为「${REREAD_EXIT}」，收到 ${String(exit)}`);
  return true;
}
