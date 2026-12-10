/**
 * core/memory/flow-section-authority.ts —— **§九「完整流程」的所有者裁决：对初始化机制不权威**
 * （资产 `记忆系统.md` L515）
 *
 * ## 出处（原样句，逐字）
 * L515「> **（所有者裁决 2026-10-15：初始化机制全部属理论建立之后的团队扩展，本节对该部分不权威；以下游规格与实现为准。）**」
 *
 * ## 本条补的是什么
 * 改前：`grep -rn -E "不权威|以下游规格|初始化机制全部属" app/src` ⇒ **0 命中**
 *   （`time-ruling-block.ts` 登记的是**末尾** L741–L748 的时间口径裁定块，不是本节这条）
 *   ⇒ 「§九 的 Step 1–6 对初始化机制不作依据」无处可查：代码可以把 §九 当成初始化机制的权威来源，**不报错**。
 *
 * ## 边界（不越权）
 * 只登记 L515 这一条裁决；**不重述** §九 的 Step 1–6（已由 `write-pipeline.ts` 落 L498–L513），
 * **不裁**「下游规格」具体指哪几件（资产未载），也不引入任何时标。
 *
 * ## 数值纪律（R9）
 * **不新增数值常量**：`515` 只是**资产行号**；裁决日期 `2026-10-15` 是资产原样字面，不参与计算。
 */

/** L515 原样：整条裁决。 */
export const FLOW_SECTION_RULING = '初始化机制全部属理论建立之后的团队扩展，本节对该部分不权威；以下游规格与实现为准';
/** L515 原样：本节的边界（对初始化机制不权威）。 */
export const FLOW_SECTION_NOT_AUTHORITY = '本节对该部分不权威';
/** L515 原样：冲突时的取舍。 */
export const DOWNSTREAM_SPEC_WINS = '以下游规格与实现为准';

/** 一次「§九 能不能作依据」的申报：说的是哪一节、是否涉及初始化机制、是否被当作权威。 */
export interface FlowSectionClaim {
  readonly section: string;
  readonly aboutInitialization: boolean;
  readonly initSettledHere: boolean;
  readonly usedAsAuthority: boolean;
}

/**
 * §九 权威范围的核对（L515，**只判不写**）。
 * - 涉及初始化机制却声明「在本节内已定」（`initSettledHere`）⇒ **抛错**（L515 前半：初始化属理论建立之后的团队扩展）；
 * - 涉及初始化机制却把本节**当作权威**⇒ **抛错**（L515 后半：不权威，以下游规格与实现为准）；
 * - 答案必须落在 §九（不是别节）⇒ 申报的 `section` 不是「九」却按本条裁决 ⇒ **抛错**。
 */
export function requireFlowSectionAuthority(claim: FlowSectionClaim): FlowSectionClaim {
  if (!claim.aboutInitialization) return claim;
  if (claim.initSettledHere) {
    throw new Error(`L515「${FLOW_SECTION_RULING}」:初始化机制不在 §九 内定`);
  }
  if (claim.usedAsAuthority) {
    throw new Error(`L515「${FLOW_SECTION_NOT_AUTHORITY}」／「${DOWNSTREAM_SPEC_WINS}」:涉及初始化机制时 §九 不能当权威`);
  }
  if (claim.section !== '九') {
    throw new Error(`L515「${FLOW_SECTION_NOT_AUTHORITY}」:这条裁决只针对 §九（收到 section=${JSON.stringify(claim.section)}）`);
  }
  return claim;
}
