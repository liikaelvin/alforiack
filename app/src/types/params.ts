/**
 * types/params.ts —— **参数与变量登记**的形状（纯类型；`miss-params`）
 *
 * ## 依据面（原样句，可回原文核对）
 * - **P1** `人格分类.md:62–78`（§1.3）：「**参数走的是同一条路:它也不能被"升",不能被"降"。**
 *   所以模板里"给代码"的那两项(`升 / 降`)在参数上**落空**; 参数要补的那一栏,只能是另一件事——
 *   **"它在哪个式子里被读、当什么用"**。」⇒ 登记行**两栏并存**＝语义侧（它是什么）＋函数侧（它干什么）。
 *   现况（`design-code-personality-class.md` L12）：`undetermined.ts:1–30` 只有"未载项不许默认值"这一半，
 *   **两栏的并排校验器不存在** ⇒ 本文件＋`check-miss-params` 补的是**形状与并排校验**。
 * - **P3** `人格分类.md:250–270`（§3.3）：「**按登记行数(14 行):**」「**✅ 完整** | **1 行** | #7」
 *   「**不完整** | **13 行** | #2 / #21 / #23–28 / #44 / #69 / #82 / #83 / #84」。现况（同报告 L31）：
 *   「**无对应机检**」「逐项打分器不存在」。
 *
 * ## 口径（**不改数值、不加写入口、不发明数字**）
 * 1. 本文件**只**声明形状：哪些格必须显式声明；**格里的值仍取自既有三个登记面**
 *    （`core/compile/param-ranges.ts`、`core/numeric/undetermined.ts`、`app/data/parameters.json`）。
 * 2. **未取值不许沉默**：`取值状态 !== '已取值'` 者**必须**写明 `未取值出处`／`取值依据`，
 *    **不得**用『0 / 1 / 空串』冒充（既有落点＝`core/numeric/undetermined.ts` 铁律 1–2）。
 */

/** 取值状态（三值）｜载体来源（三个既有登记面；**不新建第四个**）。 */
export type ParamValueStatus = '已取值' | '未取值' | '继承自来源';
export type ParamEntityKind = 'parameters.json' | 'param-ranges' | 'undetermined 表';

/**
 * 一条**参数／变量登记**的形状。⚠️ **字段名即口径**：`语义格`＝"它是什么"（`人格分类.md:16–33`
 * 的语义侧五槽）；`函数格`＝"它在哪个式子里被读、当什么用"。**函数格带「升／降」⇒ 与 §1.3 冲突**。
 */
export interface ParamRegistryEntry {
  /** 清单序号（`app/data/parameters.json` 的 `index`）。 */
  readonly 序号: number;
  /** 权威 id（与该行 `parameters.json.id` **逐字一致**）。 */
  readonly 标识符: string;
  /** 分组（与该行 `parameters.json.group` **逐字一致**）。 */
  readonly 分组: string;
  /** 载体来源。 */
  readonly 载体: ParamEntityKind;
  /** 语义侧：**它是什么**（非空）。 */
  readonly 语义格: readonly string[];
  /** 函数侧：**它干什么**（非空；**不得含「升／降」**）。 */
  readonly 函数格: readonly string[];
  /** **是否登记为"未取值"**（`rangeStatus === 'undetermined'` 或已在缺口／枚举登记里）。 */
  readonly 未取值: boolean;
  /** 取值状态（**未取值者一律不得是 `已取值`**）。 */
  readonly 取值状态: ParamValueStatus;
  /** 取值依据（**非空**；未载处**照原样写"文档未载"**，不自造）。 */
  readonly 取值依据: string;
  /** 未取值的显式出处（**未取值者必填**：缺口登记 id 或 `spec-stage3 §3` 的行）。 */
  readonly 未取值出处?: string;
  /** **派生量**（＝由别的东西算出，不是自由参数；`人格分类.md:205` 的 #44 类）。 */
  readonly 派生量: boolean;
  /** **由什么算出**（`派生量 === true` 时**必填**；`定义层` §二「→ 由什么算出」）。 */
  readonly 由什么算出: string;
}
