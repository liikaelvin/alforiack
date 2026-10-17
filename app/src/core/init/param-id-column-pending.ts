/**
 * core/init/param-id-column-pending.ts —— §5.5.4 第 2 列「机器用的标识符」：**现在不许拼第二口径**
 *
 * 出处（`初始化清单.md` 原样句）：L372「**集合本身现在是唯一的**:六组 · 29 行 · 每行都有**中文名 + 组 + `参数清单` 编号**,**来源可追**。」／
 * L373「**而"机器用的标识符"这一列,库里分散在三处且互不一致**(`变量关系表` §三 · `参数清单` · `人格原型库` §5.4)。」／
 * L374「**我把它拼出来 = 造第二个口径** —— 那正是本单要防的。」／
 * L375「**⇒ 所以需要一次收口**:**由 Lead 裁一个规则**(例如"标识符 = `参数清单` 的项名,原样")**,或指定由谁给出这一列**。」／
 * L378「**★ 而实现人可以现在就用的**:① **定界符与解析规则**(5.5.1)· ② **29 这个数**· ③ **六组分组**· ④ **每组的 `参数清单` 编号**。」／
 * L379「**`parameter` 的取值域可先按"第 1 列序号 / 第 3 列中文名"建,第 2 列待填。**」
 * 状态：IL 行只列 L299／L303／L338·L346，L372–L379 **无独立行** ⇒ 如实标为**补格**；`param-id-registry-state.ts`
 * 承接 L299–L307 的计数与状态，本件只接**第 2 列的待填与收口归属**。`29`／`六组` 只作字面登记，**不做数值断言**。
 * **不是写入口**：无 I/O、不落盘、无 import。
 */

/** L372 逐字：集合本身的唯一形态（只作文字登记）。 */
export const COLLECTION_SHAPE = '六组 · 29 行';
/** L373 逐字：标识符那一列在库里分散的三处（互不一致）。 */
export const ID_COLUMN_SOURCES = '`变量关系表` §三 · `参数清单` · `人格原型库` §5.4';
/** L374 逐字：自己拼出这一列＝造第二个口径；那是本单要防的。 */
export const SECOND_REGISTRY = '造第二个口径';
export const SECOND_REGISTRY_IS_DEFECT = '那正是本单要防的';
/** L375 逐字：收口只能由 Lead 裁（或由 Lead 指定给出者）。 */
export const ID_COLUMN_OWNER = 'Lead';
export const ID_COLUMN_CLOSURE = '需要一次收口';
/** L378 逐字：现在就能用的四项（**第 2 列不在其中**）。 */
export const USABLE_NOW = ['定界符与解析规则', '29 这个数', '六组分组', '每组的 `参数清单` 编号'] as const;
/** L379 逐字：取值域先按这两列建；第 2 列待填。 */
export const PARAM_DOMAIN_SOURCE = '第 1 列序号 / 第 3 列中文名';
export const ID_COLUMN_PENDING = '第 2 列待填';
/** L379 的字面：取值域允许的两列（序号／中文名）。 */
export const PARAM_DOMAIN_COLUMNS = [1, 3] as const;

/** 断言：不许把三处拼成第二个口径（L374）。拼了 ⇒ **真抛**。 */
export function assertNoSecondIdRegistry(mergedBySelf: boolean): typeof SECOND_REGISTRY_IS_DEFECT {
  if (mergedBySelf) {
    throw new Error(`标识符列不得自行合并：初始化清单.md L374「${SECOND_REGISTRY}」——${SECOND_REGISTRY_IS_DEFECT}`);
  }
  return SECOND_REGISTRY_IS_DEFECT;
}

/** 断言：收口规则只认 Lead 给的那一条（L375）。别的人给的规则 ⇒ **真抛**。 */
export function assertIdColumnOwner(owner: string): typeof ID_COLUMN_OWNER {
  if (owner !== ID_COLUMN_OWNER) {
    throw new Error(`标识符列须由 ${ID_COLUMN_OWNER} 收口：初始化清单.md L375「${ID_COLUMN_CLOSURE}」，收到「${owner}」`);
  }
  return ID_COLUMN_OWNER;
}

/**
 * 断言：`parameter` 取值域只用第 1 列序号／第 3 列中文名（L379）。
 * 用第 2 列 ⇒ **真抛**（它还没有定义）；其他列 ⇒ **真抛**。
 */
export function assertParamDomainColumn(column: number): number {
  if (column === 2) throw new Error(`取值域不得用第 2 列：初始化清单.md L379「${ID_COLUMN_PENDING}」`);
  if (column !== PARAM_DOMAIN_COLUMNS[0] && column !== PARAM_DOMAIN_COLUMNS[1]) {
    throw new Error(`取值域只能按「${PARAM_DOMAIN_SOURCE}」建，收到第 ${String(column)} 列：初始化清单.md L379`);
  }
  return column;
}
