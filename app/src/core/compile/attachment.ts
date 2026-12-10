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
export const ATTACHMENT_TYPE_NAMES = ['安全', '迷恋', '回避-轻视', '恐惧-回避'] as const;

/** 四类名的出处（可机检的 provenance 串）。 */
export const ATTACHMENT_TYPE_SOURCE =
  'team/values-proposal-q005-attach.md §六 第 39 行(照抄;该处注明专家报告 L61)';

/** 四类名的类型（由常量推出，**不另写一份字面量**）。 */
export type AttachmentTypeName = (typeof ATTACHMENT_TYPE_NAMES)[number];

/** **两坐标的 id（照抄权威登记）**。 */
export const ATTACHMENT_COORDINATE_IDS = ['aff_attach_anx', 'aff_attach_avo'] as const;

/** 两坐标的 id 出处。 */
export const ATTACHMENT_COORDINATE_SOURCE = '变量列表 L101–106(经 core/id-authority.ts L40–41 登记)';

/** 坐标 id 的类型。 */
export type AttachmentCoordinateId = (typeof ATTACHMENT_COORDINATE_IDS)[number];

/** **两坐标的值域（文档值，照抄；两者相同）**。 */
export const ATTACHMENT_COORDINATE_RANGE_TEXT = '0 – 1';

/** 值域的出处（逐坐标给行号）。 */
export const ATTACHMENT_COORDINATE_RANGE_SOURCE =
  '变量列表.md L105(anx)/L106(avo) 值域栏;表头 L99;两者相同;端点在表内未另有说明(照原样引)';

/** 各坐标在文档里登记的**性质**（照抄；与值域无关，别混读）。 */
export const ATTACHMENT_COORDINATE_PROPERTY: Readonly<Record<AttachmentCoordinateId, string>> = {
  aff_attach_anx: '驱动',
  aff_attach_avo: '倾向',
};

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
export const ATTACHMENT_VALUE_REASON =
  '数值合成规则文档未载(G-012/Q-011);且原型预设与距离函数未载(G-008)⇒ 不自造数值';

/** **缺口清单**（本层不解决，只登记；`task-35` 第 3 条）。 */
export const ATTACHMENT_GAPS: readonly AttachmentGap[] = [
  {
    id: 'Q-011',
    what: '出厂默认值的粒度:四类各一套 vs 一套＋按两坐标插值',
    where: 'team/asks/Q-011.md',
    status: '暂缓(所有者定:属设计未完善事项,先解决尾巴)',
  },
  {
    id: 'G-028',
    what: '坐标「怎么算」的算法未载;每类的坐标区间数值未载',
    where: 'team/design-gaps.md(G-028)',
    status: '挂起(触发＝Q-011 定完且要出逐类数值或坐标插值时)',
  },
  {
    id: 'G-008',
    what: '原型预设值(每类 29 项)与距离函数未载 ⇒ S3 类判定(T1/T2)未实现',
    where: 'team/design-gaps.md(A-10)',
    status: '挂起(L-31;触发＝某机制必须知道「她属于哪一类」时)',
  },
  {
    id: '未载·类↔坐标映射',
    what: '四类名有了,但「每类对应 anx/avo 什么」的映射表未见 ⇒ 不拟',
    where: 'archivist 回执(2026-10-12)引 参数清单 L696–708／术语表 L220;⚠️ 派生量与动力学 L195–200 是实例不是规格(T-237/T-238)',
    status: '未载(要用须先回查/由所有者定;不得自拟映射)',
  },
];

/** **类 → 默认值表**的形状：四行，每行 `defaultValues === null`。 */
export function attachmentDefaultTable(): readonly AttachmentDefaultRow[] {
  return ATTACHMENT_TYPE_NAMES.map((type) => ({
    type,
    defaultValues: null,
    valueReason: ATTACHMENT_VALUE_REASON,
  }));
}

/** **坐标行**的形状：两个坐标（含文档值域与性质），`defaultValue === null`。 */
export function attachmentCoordinateRows(): readonly AttachmentCoordinateRow[] {
  return ATTACHMENT_COORDINATE_IDS.map((id) => ({
    id,
    rangeText: ATTACHMENT_COORDINATE_RANGE_TEXT,
    rangeSource: ATTACHMENT_COORDINATE_RANGE_SOURCE,
    property: ATTACHMENT_COORDINATE_PROPERTY[id],
    defaultValue: null,
  }));
}

/** 本层**明确不做**的事（防止后人把空表当"已实现"）。 */
export const ATTACHMENT_NOT_DONE: readonly string[] = [
  '不做类判定(S3/T1/T2):依赖 G-008 ⇒ 见 core/compile/prototypes.js 的缺口标记',
  '不给任何出厂数值:依赖 Q-011(暂缓)⇒ defaultValues 恒为 null',
  '不拟坐标区间:区间数值未载(G-028)⇒ 只照抄值域,不写区间',
  '不拟类↔坐标映射:映射未载 ⇒ 只登记缺口,不猜对应关系',
];
