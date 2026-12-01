/**
 * core/compile/attachment.ts —— **依恋类型（`Q-010＝A`）的形状层**（`task-35`）
 *
 * ## 本文件**只给形状，不给任何出厂数值**
 * 所有者已批：**依恋类型四类 ＋「焦虑—回避」两坐标**（`Q-010＝A`）。
 * 但**出厂默认值的粒度未定**（`Q-011`，**暂缓**）⇒ 每类每项的**出厂值一律为 `null`**，
 * **不得自造任何数**（`R-006`／L-34）。
 * ⚠️ **值域（`0 – 1`）是文档值，不是出厂值**——它按下列出处登记，**不是我们拟的**。
 *
 * ## 出处（**逐条给文件＋行号**；资产正文我未读，值域一条来自 archivist 回执）
 * - **四类名**（照抄）：`team/values-proposal-q005-attach.md` **§六 第 39 行**
 *   （该处注明取自专家报告 **L61**）⇒ **安全／迷恋／回避-轻视／恐惧-回避**
 *   （Bartholomew & Horowitz 1991；由「自我模型 × 他人模型」交叉得出）。**不得自拟、不得改名**。
 * - **两坐标**：`aff_attach_anx`（依恋焦虑）／`aff_attach_avo`（依恋回避）
 *   —— 出处 `变量列表` **L101–106**，经 `core/id-authority.ts` **L40–41** 登记为**权威 id**。
 * - **两坐标的值域**（archivist 回执，2026-10-12）：`变量列表.md` **L105／L106**，
 *   **值域栏＝`0 – 1`（两者相同）**；同一行的**性质栏不同**：anx＝**驱动**、avo＝**倾向**。
 *   表头在 **L99**（列顺序＝标识符｜中文｜类｜性质｜值域｜注入）。
 *   **表内未另有"含不含端点"的说明** ⇒ 本文件**照原样引**，**不替它解释端点**。
 *
 * ## 缺口（本文件**只登记、不解决**；不在这里拟任何数）
 * - **`Q-011`**：出厂默认值粒度（四类各一套 vs 坐标插值）＝**暂缓**（`team/asks/Q-011.md`）；
 * - **`G-028`**：坐标「**怎么算**」的算法未载 ＋ **每类的坐标区间数值未载**；
 * - **`G-008`**：原型预设值与距离函数未载 ⇒ **S3「她属于哪一类」的判定（T1/T2）未实现**（`./prototypes.js`）；
 * - **类↔坐标的映射**：**未载**（archivist 回执：四类名有、映射表未见）⇒ 本文件**不拟映射**。
 *   ⚠️ **必避的坑**：`派生量与动力学.md` **L195–200** 那张「安全型 0.1/0.1…」是**为对比两种
 *   `aff_security` 公式举的实例**，**不是类↔坐标的规格**（T-237／T-238 已辨析为「实例≠枚举」）。
 *
 * ## 边界
 * 本文件**不 import 适配层**、**不读文件**、**不产生出厂数值**；纯形状 ＋ 文档值 ＋ 缺口标记。
 */
/** **四类类名（照抄转述件，逐字；顺序＝转述件顺序）**。 */
export declare const ATTACHMENT_TYPE_NAMES: readonly ["安全", "迷恋", "回避-轻视", "恐惧-回避"];
/** 四类名的出处（可机检的 provenance 串）。 */
export declare const ATTACHMENT_TYPE_SOURCE = "team/values-proposal-q005-attach.md \u00A7\u516D \u7B2C 39 \u884C(\u7167\u6284;\u8BE5\u5904\u6CE8\u660E\u4E13\u5BB6\u62A5\u544A L61)";
/** 四类名的类型（由常量推出，**不另写一份字面量**）。 */
export type AttachmentTypeName = (typeof ATTACHMENT_TYPE_NAMES)[number];
/** **两坐标的 id（照抄权威登记）**。 */
export declare const ATTACHMENT_COORDINATE_IDS: readonly ["aff_attach_anx", "aff_attach_avo"];
/** 两坐标的 id 出处。 */
export declare const ATTACHMENT_COORDINATE_SOURCE = "\u53D8\u91CF\u5217\u8868 L101\u2013106(\u7ECF core/id-authority.ts L40\u201341 \u767B\u8BB0)";
/** 坐标 id 的类型。 */
export type AttachmentCoordinateId = (typeof ATTACHMENT_COORDINATE_IDS)[number];
/** **两坐标的值域（文档值，照抄；两者相同）**。 */
export declare const ATTACHMENT_COORDINATE_RANGE_TEXT = "0 \u2013 1";
/** 值域的出处（逐坐标给行号）。 */
export declare const ATTACHMENT_COORDINATE_RANGE_SOURCE = "\u53D8\u91CF\u5217\u8868.md L105(anx)/L106(avo) \u503C\u57DF\u680F;\u8868\u5934 L99;\u4E24\u8005\u76F8\u540C;\u7AEF\u70B9\u5728\u8868\u5185\u672A\u53E6\u6709\u8BF4\u660E(\u7167\u539F\u6837\u5F15)";
/** 各坐标在文档里登记的**性质**（照抄；与值域无关，别混读）。 */
export declare const ATTACHMENT_COORDINATE_PROPERTY: Readonly<Record<AttachmentCoordinateId, string>>;
/** **出厂值一律未填**：本层只允许 `null`（不许出现任何文档未给的数）。 */
export type AttachmentUnfilledValue = null;
/** 一条「类 → 默认值表」的形状：**表在、数不在**。 */
export interface AttachmentDefaultRow {
    readonly type: AttachmentTypeName;
    /** 该类的 29 项出厂值：**恒为 `null`**（`Q-011` 未定 ⇒ 无表可填）。 */
    readonly defaultValues: AttachmentUnfilledValue;
    /** 为什么是空表（逐字用于产出与报告）。 */
    readonly valueReason: string;
}
/** 一条坐标的形状：**id 与值域在、出厂值不在**。 */
export interface AttachmentCoordinateRow {
    readonly id: AttachmentCoordinateId;
    /** 文档值域（照抄）；**不是我们拟的**。 */
    readonly rangeText: string;
    readonly rangeSource: string;
    /** 文档登记的「性质」栏（照抄）。 */
    readonly property: string;
    /** 该坐标的**出厂值**：未定 ⇒ `null`。 */
    readonly defaultValue: AttachmentUnfilledValue;
}
/** 缺口登记（指向 team 侧的卡片／缺口编号）。 */
export interface AttachmentGap {
    readonly id: string;
    readonly what: string;
    readonly where: string;
    readonly status: string;
}
/** 「不填数」的统一理由（逐字用于产出）。 */
export declare const ATTACHMENT_VALUE_REASON = "\u6570\u503C\u5408\u6210\u89C4\u5219\u6587\u6863\u672A\u8F7D(G-012/Q-011);\u4E14\u539F\u578B\u9884\u8BBE\u4E0E\u8DDD\u79BB\u51FD\u6570\u672A\u8F7D(G-008)\u21D2 \u4E0D\u81EA\u9020\u6570\u503C";
/** **缺口清单**（本层不解决，只登记；`task-35` 第 3 条）。 */
export declare const ATTACHMENT_GAPS: readonly AttachmentGap[];
/** **类 → 默认值表**的形状：四行，每行 `defaultValues === null`。 */
export declare function attachmentDefaultTable(): readonly AttachmentDefaultRow[];
/** **坐标行**的形状：两个坐标（含文档值域与性质），`defaultValue === null`。 */
export declare function attachmentCoordinateRows(): readonly AttachmentCoordinateRow[];
/** 本层**明确不做**的事（防止后人把空表当"已实现"）。 */
export declare const ATTACHMENT_NOT_DONE: readonly string[];
