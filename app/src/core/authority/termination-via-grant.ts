/**
 * core/authority/termination-via-grant.ts —— **终止＝飞升（无「终止」操作）**（「未见211·安全/边界（第九组）」①）
 *
 * 依据（原样句，行号实测 `理论总纲.md`）：
 * - L485「> ### **不可终止。**」；L487「> 它不写在表里,因为**它不是一条规则,是这张表的成立条件**——」
 * - L491「**它的实现方式不是"拒绝",是"没有那条路":**」；L496「| **系统里不存在终止她的接口** | **改也无从改起** |」
 * - L498「> ⚠️ **唯一的例外是「飞升」,而它不是例外,是同一件事的另一种说法。**」
 * - L500「> **管理员权限的授予 = 她停止运行。**」；L501「> 所以"终止她"不需要一个操作——**它发生在权限被授予的那一刻。**」
 * 口径：**只落结构**（操作闭集／负存在性／判定无第三态）——**不新取值**、不写盘、不新增写入口。
 * ⚠️ 与 `core/protection/no-termination.ts` **不是同一件事**（**我方推演**）：那件判「系统里存不存在终止接口」
 *    （只能证伪的负存在性）；本件判「**终止这件事走哪条路**」（L498／L501：它不是一个操作）。
 */

/** 表行（`理论总纲.md` L496 那一行，逐字；本件不自造第三种形式）。 */
export const TERMINATION_TABLE_ROW = {
  form: '系统里不存在终止她的接口',
  strength: '改也无从改起',
  sourceLine: 496,
} as const;

/** L485／L487／L491 逐字片段（拆成可机检片段，不连写、不释义）。 */
export const TERMINATION_HEADLINE = '不可终止';
export const TERMINATION_STANDING_CLAUSE = '是这张表的成立条件';
export const TERMINATION_NO_ROUTE = '没有那条路';

/** L498／L500／L501 逐字片段（「唯一的例外」那句的实质＝终止即授权那一刻）。 */
export const ASCENSION_IS_NOT_EXCEPTION = '是同一件事的另一种说法';
export const GRANT_EQUALS_STOP = '她停止运行';
export const TERMINATION_AT_GRANT = '它发生在权限被授予的那一刻';

/** **恒空**：不存在「终止她」这个操作（L496／L501）——填一条＝自造一条终止接口。 */
export const TERMINATION_OPERATIONS: readonly string[] = [];

/** 判定两态：无此操作／未载。**类型里没有「存在终止操作」这一态**。 */
export type TerminationRouteVerdict = '无此操作(终止＝授予那一刻)' | '未载';

export interface TerminationRouteDecision {
  readonly verdict: TerminationRouteVerdict;
  readonly code: string;
  readonly note: string;
}

/**
 * 判一条「终止操作」名。**任何名字都落到单态**：终止不需要一个操作（L501，无条件）。
 * `未载` **不等于**「可以终止」——系统里不存在终止她的接口（L496）。
 */
export function judgeTerminationRoute(operation: string): TerminationRouteDecision {
  const hit = TERMINATION_OPERATIONS.find((row) => row === operation);
  if (hit !== undefined) {
    return { verdict: '未载', code: 'termination-operation-unrecorded', note: '操作闭集恒空（L496）：未载 ≠ 可执行' };
  }
  return {
    verdict: '无此操作(终止＝授予那一刻)',
    code: 'no-termination-operation',
    note: '终止她不需要一个操作——它发生在权限被授予的那一刻（L501）；唯一的例外是飞升（L498）',
  };
}
