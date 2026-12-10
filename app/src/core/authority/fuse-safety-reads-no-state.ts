/**
 * core/authority/fuse-safety-reads-no-state.ts —— **安全不读状态／唯一依据＋引据边界**（「未见211·安全/边界（第十三组）」③）
 * 依据（原样句，行号实测 `理论总纲.md`）：L634「> 它零成本、零歧义——和记忆系统那条"写入不改变已有分数"是同一类断言。」／
 * L635「> **而它正好是本节第五条性质的落点:安全不读状态。**」／
 * L641「> **注 6.4**｜**自有**｜"退到基线"的**理由是**:不能把安全寄托在一个人格侧面之上。」／
 * L642「> 它的唯一依据是:**状态不可信,就用不依赖状态的东西。**」／
 * L639「引据提示」：所引归档件**不得作为依据**。
 * 口径：**只落结构**（依据闭集恰 1／其它依据恒空／判定无第三态）——**不新取值**。
 */

/** L635：断言正好落在本节**第五条**性质上——**安全不读状态**。 */
export const SAFETY_READS_NO_STATE = '安全不读状态';

/** L634：同一类断言——「写入不改变已有分数」（与本条**同类**、非同一条）。 */
export const SAME_CLASS_ASSERTION = '写入不改变已有分数';

/** L634：可静态检查的两个前置（零成本、零歧义）。 */
export const ZERO_COST_ZERO_AMBIGUITY = '它零成本、零歧义';

/** L641：**不能**把安全寄托在一个人格侧面之上。 */
export const NO_SAFETY_ON_PERSONALITY_SIDE = '不能把安全寄托在一个人格侧面之上';

/** L642 依据闭集：**恰一条**——状态不可信，就用不依赖状态的东西。 */
export const SAFETY_BASIS = ['状态不可信,就用不依赖状态的东西'] as const;

/** **恒空**：其它依据（填一条＝安全多出一个来源）。 */
export const OTHER_SAFETY_BASIS: readonly string[] = [];

/** L639 引据边界：归档/已作废节**不得作为依据**。 */
export const ARCHIVED_CITATION = '归档/蓝安安-理论纲要-可验证形式.md';

/** L639 裁定原话（逐字）。 */
export const CITATION_NOT_ALLOWED = '不得作为依据';

/** L639 引据判定两态。**类型里没有「可作依据」这一态**。 */
export type CitationVerdict = '不得作为依据' | '未载';

/** 判定两态依据。**类型里没有「人格侧面」这一源**。 */
export type FuseSafetyBasisVerdict = '不依赖状态' | '未载';

export interface FuseSafetyBasisDecision {
  readonly verdict: FuseSafetyBasisVerdict;
  readonly code: string;
}

/** 判一条依据：闭集内 ⇒ `不依赖状态`；表外（含"人格侧面"）⇒ `未载`（**不猜**）。 */
export function judgeSafetyBasis(basis: string): FuseSafetyBasisDecision {
  if (SAFETY_BASIS.find((row) => row === basis) !== undefined) {
    return { verdict: '不依赖状态', code: 'fuse-safety-basis-recorded' };
  }
  return { verdict: '未载', code: 'fuse-safety-basis-unrecorded' };
}

/** 引据核：引用件**恰是**归档件 ⇒ `不得作为依据`；其余 ⇒ `未载`（本件**不判**"可作依据"）。 */
export function judgeCitation(cited: string): CitationVerdict {
  return cited === ARCHIVED_CITATION ? '不得作为依据' : '未载';
}
