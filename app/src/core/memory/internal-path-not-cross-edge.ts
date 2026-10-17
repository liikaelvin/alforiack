/**
 * core/memory/internal-path-not-cross-edge.ts —— **§一·五 内部通路：核心记忆表是本模块自己的表，不是一条跨模块输入边**
 * （资产 `记忆系统.md` L143–L148）
 *
 * 出处（原样句）：L143「> ### 内部通路:核心记忆表是本模块**自己的**一张表」／
 * L145「> §九·五 那条新机制**两端都在本模块内**:」／
 * L147「> 它**不是一条跨模块的输入边**,所以 §5.0 的总览矩阵里不需要新格子——」／
 * L148「> 但**"读核心记忆"这一步必须登记**(见 §8.3)。」
 *
 * 本条补的是什么：改前 `grep -rn -E "跨模块的输入边|总览矩阵|内部通路" app/src` ⇒ **0 命中**
 * （`interface-position.ts` 只落 L137–L141 三行表；`core-memory-table.ts` 只落 L145·L476–L478·L725–L740 的表与两次读）
 * ⇒ 「核心记忆表 → 成长值 → 实际底色」这条**内部**通路可被申报成新的跨模块输入边（总览矩阵加格子），
 * 也可以不登记「读核心记忆」，**代码不报错**。
 *
 * 边界与数值纪律（R9）：只登记 L143／L145／L147／L148；L142 时基行不登记，L150–L156 的「六条 vs 第七条」
 * 属 `model-writeback-paths.ts`。**不新增数值常量**：`143/145/147/148` 只是资产行号；`≤ 5 条`／`29 维` 不参与计算。
 */

/** L143 原样：这条通路的所属范围。 */
export const MEMORY_TABLE_IS_OWN = '内部通路:核心记忆表是本模块自己的一张表';
/** L145 原样：§九·五 新机制的两端都在本模块内。 */
export const GROWTH_BOTH_ENDS_INSIDE = '§九·五 那条新机制两端都在本模块内';
/** L147 原样：它不是跨模块的输入边，总览矩阵不需要新格子。 */
export const NOT_CROSS_MODULE_INPUT_EDGE = '它不是一条跨模块的输入边,所以 §5.0 的总览矩阵里不需要新格子';
/** L148 原样：「读核心记忆」这一步必须登记。 */
export const READ_CORE_MEMORY_MUST_BE_REGISTERED = '读核心记忆这一步必须登记';

export interface InternalPathClaim {
  /** 核心记忆表被申报成哪一侧：本模块内部（L143）或跨模块。 */
  readonly tableScope: '本模块内部' | '跨模块';
  /** 是否把这条通路申报成一条新的跨模块输入边（L147 明写不是）。 */
  readonly addsCrossModuleEdge: boolean;
  /** 是否要求在 §5.0 总览矩阵里为它加格子（L147 明写不需要）。 */
  readonly addsMatrixCell: boolean;
  /** 是否登记了「读核心记忆」这一步（L148 要求登记）。 */
  readonly readCoreMemoryRegistered: boolean;
}

/**
 * 内部通路的核对（L143–L148，**只判不写**）。
 * - 把核心记忆表申报成**跨模块**的表 ⇒ **抛错**（L143／L145）；
 * - 申报新增一条跨模块输入边 ⇒ **抛错**（L147）；
 * - 申报需要在总览矩阵里加格子 ⇒ **抛错**（L147）；
 * - 不登记「读核心记忆」这一步 ⇒ **抛错**（L148）。
 */
export function requireInternalPath(claim: InternalPathClaim): InternalPathClaim {
  if (claim.tableScope !== '本模块内部') {
    throw new Error(`L143「${MEMORY_TABLE_IS_OWN}」／L145「${GROWTH_BOTH_ENDS_INSIDE}」:核心记忆表不是跨模块的表`);
  }
  if (claim.addsCrossModuleEdge) {
    throw new Error(`L147「${NOT_CROSS_MODULE_INPUT_EDGE}」:内部通路不得申报成跨模块输入边`);
  }
  if (claim.addsMatrixCell) {
    throw new Error(`L147「${NOT_CROSS_MODULE_INPUT_EDGE}」:§5.0 总览矩阵不为内部通路加格子`);
  }
  if (!claim.readCoreMemoryRegistered) {
    throw new Error(`L148「${READ_CORE_MEMORY_MUST_BE_REGISTERED}」:内部通路必须登记「读核心记忆」这一步`);
  }
  return claim;
}
