/**
 * core/expression-dimensions.ts —— **表达六维的形状与基线表**（自 `core/expression.ts` 按职责分出；`fix-lines`：400 行红线）
 *
 * 出处：`变量定义` §3.1–§3.6；键名与顺序经 Lead 任务单 task-22 / L-19 转达。
 *
 * ## ★ 注入形态（L-19）
 * 只输出「**编号＋名称＝数值**」六行（**顺序即下表顺序**）；
 * **不携带任何定性解释**，也**不出现「高/低」这类标签**。
 * ⇒ 渲染函数只做字符串拼接，没有任何判断数值含义的分支。
 *
 * ## ★ 形状对齐（task-22 要点 3）
 * 每维带一个 `kind`：`interval`（句长·两端）/ `scalar`（四个标量）/ `selector`（称呼·三选一）。
 * 渲染方式各不相同 —— 它们**不是同一种数**。
 *
 * ⚠️ 本文件只装**形状表与基线表**（①④⑤⑥ 那几张）；渲染出口与 ②③⑦⑧⑨ 的判据仍在 `core/expression.ts`，
 * 由它 `export *` 出去（**对外符号面不变**）。
 */

import type {
  AddressFormChoice,
  BaselineSourceKind,
  ExpressionDimensionGroup,
  ExpressionProfile,
} from '../types/expression.js';

/** 维度的形状种类。 */
export type DimensionKind = 'interval' | 'scalar' | 'selector';

/** 形状种类 → 形状分组的映射（两处口径的名字不同：实现里叫 kind，文档里叫分组）。 */
const GROUP_OF_KIND: Readonly<Record<DimensionKind, ExpressionDimensionGroup>> = {
  interval: '区间',
  scalar: '标量',
  selector: '选择器',
};

/** 形态校验失败（不是数值越界，是**形状**不对）。 */
export class ExpressionShapeError extends Error {
  public constructor(message: string) {
    super(message);
    this.name = 'ExpressionShapeError';
  }
}

/**
 * **称呼的三路选项名**（唯一来源） —— 取自类型层的 `AddressFormChoice` 联合。
 * 出处原样句：`术语表.md` L271–273「**`exp_address_form` 不是有序档位。**」；
 * `定义层.md` L646「**所以它不是一个从远到近的标量，而是一个三路选择器。**」（＝ ②／R8）。
 */
export const ADDRESS_FORM_CHOICES: readonly AddressFormChoice[] = ['默认', '直呼', '防御式'];

/** 与某维**不相干**的其余五维取值：只用来把该维的 `render` 跑起来（校验形状，**不做任何数值判断**）。 */
function profileOf(dimension: DimensionSpec): ExpressionProfile {
  const filler = 0; // 占位（结构必填），**不是取值**：其余五维的 render 不被调用。
  return {
    sentenceLength: { min: filler, max: filler },
    actionDensity: filler,
    metaphorTemperature: filler,
    selfDisclosure: filler,
    initiative: filler,
    addressForm: dimension.kind === 'selector' ? ADDRESS_FORM_CHOICES[0] : '默认',
  };
}

/** 一条维度的完整规格：编号、正式键名、形状、以及**它自己的渲染方式**。 */
export interface DimensionSpec {
  /** 注入里的编号（1–6）。 */
  readonly index: 1 | 2 | 3 | 4 | 5 | 6;
  /** **正式键名** —— 逐字进入注入。 */
  readonly name: string;
  /** 形状种类。 */
  readonly kind: DimensionKind;
  /** 按本维的形状渲染**数值部分**（不含编号与名称）。 */
  readonly render: (profile: ExpressionProfile) => string;
}

/**
 * **正式键名与顺序的唯一来源**（六个维度，顺序即数组顺序）。
 * 出处：`变量定义` §3.1–§3.6。改动这里即改动整个注入形态。
 */
export const EXPRESSION_DIMENSIONS: readonly DimensionSpec[] = [
  {
    index: 1,
    name: '句长',
    kind: 'interval',
    render: (p) => `[${String(p.sentenceLength.min)}, ${String(p.sentenceLength.max)}]`,
  },
  { index: 2, name: '动作密度', kind: 'scalar', render: (p) => String(p.actionDensity) },
  { index: 3, name: '比喻温度', kind: 'scalar', render: (p) => String(p.metaphorTemperature) },
  { index: 4, name: '自我暴露', kind: 'scalar', render: (p) => String(p.selfDisclosure) },
  { index: 5, name: '主动', kind: 'scalar', render: (p) => String(p.initiative) },
  { index: 6, name: '称呼', kind: 'selector', render: (p) => String(p.addressForm) },
];

/** 维度个数（校验用：必须是六维）。 */
export const EXPRESSION_DIMENSION_COUNT = EXPRESSION_DIMENSIONS.length;

/** 状态断面第一行：块名（不是对数值含义的解释）。 */
export const EXPRESSION_BLOCK_LABEL = '表达六维:';

/**
 * ★ **形状分组表**（未见·表达 ①）：**六行，每行一个 `[分组, 键名]`**。
 *
 * 口径（原样句）：`施工决策.md` **L701–706**「**`表达六维` 不是六个数**」——
 * 「**五个连续量 + 一个「句长」区间 + 一个「称呼」三路选择器**」（＝ F1；
 * `app/reports/qa-expr-framework-rounds.md` §2.1）。
 * 分组名与行的键名**都从 `EXPRESSION_DIMENSIONS` 现算**（同源，不另写字面量）；
 * 分组**不是新取值**：它就是「哪种数」，不含阈值/系数/样本量。
 *
 * ⚠️ **计数口径两种，别混**（只报不改）：
 * - **资产口径**：连续量 `5`（＝非选择器维）＋ 区间 `1` ＋ 选择器 `1`；
 * - **本表 `kind` 口径**：`标量 4`（动作密度/比喻温度/自我暴露/主动）＋ `区间 1` ＋ `选择器 1`。
 *   差异在**「区间维算不算标量」的措辞**：`变量定义.md` L556「### 二、五个标量 + 一个模式选择器」
 *   把句长区间也算进「五个标量」里（故不出现区间一词），而本表的 `kind` 把区间**另立一类**。
 */
export const DIMENSION_GROUPS: readonly (readonly [ExpressionDimensionGroup, string])[] = EXPRESSION_DIMENSIONS.map(
  (dimension): readonly [ExpressionDimensionGroup, string] => [GROUP_OF_KIND[dimension.kind], dimension.name],
);

/** 形状分组校验（未见·表达 ①）：分组表**必须恰六行**且逐行与维度表同序同名。不满足即**抛**。 */
export function validateDimensionGroups(dimensions: readonly DimensionSpec[] = EXPRESSION_DIMENSIONS): true {
  if (dimensions.length !== EXPRESSION_DIMENSION_COUNT) {
    throw new ExpressionShapeError(`表达维度必须是六维：实为 ${String(dimensions.length)}`);
  }
  const mismatch = dimensions
    .map((dimension, index) => {
      const declared = DIMENSION_GROUPS[index];
      if (declared === undefined) return `${String(index + 1)} 分组表缺行`;
      if (declared[1] !== dimension.name) return `${String(index + 1)} 键名不符：表=${declared[1]} 维=${dimension.name}`;
      const group = String(declared[0]);
      return GROUP_OF_KIND[dimension.kind] === group ? '' : `${String(index + 1)} ${dimension.name} 分组不符：表=${group} 维=${GROUP_OF_KIND[dimension.kind]}`;
    })
    .filter((row) => row !== '');
  if (mismatch.length > 0) throw new ExpressionShapeError(`分组表与维度表不同序同名：${mismatch.join(' / ')}`);
  const counted: Record<ExpressionDimensionGroup, number> = { 标量: 0, 区间: 0, 选择器: 0 };
  for (const entry of DIMENSION_GROUPS) counted[String(entry[0]) as ExpressionDimensionGroup] += 1;
  if (counted.标量 !== 4 || counted.区间 !== 1 || counted.选择器 !== 1) {
    throw new ExpressionShapeError(`形状分组计数不符（kind 口径 4/1/1）：${JSON.stringify(counted)}`);
  }
  return true;
}

/**
 * ★ **维度 → 基线来源类**（未见·表达 ④；`spec-expression-derivation.md` §2 第 6 条）。
 *
 * 口径（原样句 · 位点逐字）：`变量关系表.md` **L83**「| 句长基线 | **D** | 公式 |」…**L87**「| 主动行为基线 | **D** |」；
 * **L89**「| **称呼三阈值** | **I** | 无（阈值是**判定分界**，不是从别处算出的量） |」。
 * ⇒ 五个基线 = `D`（编译期算一次、冻结于基线块）；称呼 = `I`（人格参数；**无基线值**，`I` 落在三阈值上）。
 * 类名**从维度表现算**，**不含任何取值**。
 */
const SOURCE_KIND_OF_KIND: Readonly<Record<DimensionKind, BaselineSourceKind>> = {
  interval: 'D',
  scalar: 'D',
  selector: 'I',
};

/** 六行 `[来源类, 键名]`（顺序＝维度表顺序；称呼行说的是**三阈值**的来源类）。 */
export const BASELINE_SOURCE_KINDS: readonly (readonly [BaselineSourceKind, string])[] = EXPRESSION_DIMENSIONS.map(
  (dimension): readonly [BaselineSourceKind, string] => [SOURCE_KIND_OF_KIND[dimension.kind], dimension.name],
);

/** 基线来源分类校验（未见·表达 ④）：恰六行、与维度表**同序同名**、`D` 五 ＋ `I` 一、且 `I` 只落在**选择器**维。不满足即抛。 */
export function validateBaselineSourceKinds(
  rows: readonly (readonly [BaselineSourceKind, string])[] = BASELINE_SOURCE_KINDS,
): true {
  if (rows.length !== EXPRESSION_DIMENSION_COUNT) {
    throw new ExpressionShapeError(`来源分类表必须六行：实为 ${String(rows.length)}`);
  }
  const counted: Record<BaselineSourceKind, number> = { D: 0, I: 0 };
  for (const [index, dimension] of EXPRESSION_DIMENSIONS.entries()) {
    const declared = rows[index];
    if (declared === undefined) throw new ExpressionShapeError(`${String(index + 1)} 来源分类表缺行`);
    if (declared[1] !== dimension.name) {
      throw new ExpressionShapeError(`${String(index + 1)} 键名不符：表=${declared[1]} 维=${dimension.name}`);
    }
    const want: BaselineSourceKind = dimension.kind === 'selector' ? 'I' : 'D';
    if (declared[0] !== want) {
      throw new ExpressionShapeError(`${String(index + 1)} ${dimension.name} 来源类不符：表=${declared[0]} 应为=${want}`);
    }
    counted[declared[0]] += 1;
  }
  if (counted.D !== 5 || counted.I !== 1) {
    throw new ExpressionShapeError(`来源类计数不符（D 五 / I 一）：${JSON.stringify(counted)}`);
  }
  return true;
}

/**
 * ★ **五个标量基线的驱动源**（未见·表达 ⑤；`spec-expression-derivation.md` §2 第 7 条）。
 *
 * 口径（原样句 · 位点逐字）：`变量关系表.md` **L446**「| 自我暴露基线 | **D** —— 驱动源是 `aff_attach_avo`(I) |」；
 * **L447**「| 句长基线 | **D** —— 驱动源是唤醒静息值（本身是 D） |」；**L449**「| 比喻温度基线 | **D** —— 驱动源是效价基线（D） |」；
 * **L450**「| 主动行为基线 | **D** —— 驱动源是 `aff_attach_avo` + `aff_intimacy` |」；
 * `人格分类.md` **L202**「**表达基线**——句长基线与动作密度基线由**唤醒静息值**（由十维静息值算出）定」。
 * 只登记**驱动源的名字**（一个换算值/系数都不填：形状与刻度未载，见 `spec-expression-derivation.md` §4 第 1 行）。
 */
export const BASELINE_DRIVER_NAMES: readonly (readonly [string, readonly string[]])[] = [
  ['句长', ['唤醒静息值']],
  ['动作密度', ['唤醒静息值']],
  ['比喻温度', ['效价基线']],
  ['自我暴露', ['aff_attach_avo 的实际底色那一版']],
  ['主动', ['aff_attach_avo 的实际底色那一版', 'aff_intimacy 的实际底色那一版']],
];

/** 基线驱动源校验（未见·表达 ⑤）：恰五行（＝非选择器维）、与维度表**同序同名**、每行非空、**不含数字**、且**称呼缺席**。不满足即抛。 */
export function validateBaselineDrivers(
  rows: readonly (readonly [string, readonly string[]])[] = BASELINE_DRIVER_NAMES,
): true {
  const scalarNames = EXPRESSION_DIMENSIONS.filter((dimension) => dimension.kind !== 'selector').map(
    (dimension) => dimension.name,
  );
  if (rows.length !== scalarNames.length) {
    throw new ExpressionShapeError(`驱动源表必须五行（非选择器维）：实为 ${String(rows.length)}`);
  }
  rows.forEach(([name, drivers], index) => {
    if (name !== scalarNames[index]) {
      throw new ExpressionShapeError(`${String(index + 1)} 键名不符：表=${name} 维=${String(scalarNames[index])}`);
    }
    if (drivers.length === 0) throw new ExpressionShapeError(`${name} 没有驱动源`);
    for (const driver of drivers) {
      if (driver.trim() === '') throw new ExpressionShapeError(`${name} 的驱动源为空`);
      if (/\d/u.test(driver)) throw new ExpressionShapeError(`${name} 的驱动源里出现数字（本表不填取值）：${driver}`);
    }
  });
  if (rows.some(([name]) => name === '称呼')) throw new ExpressionShapeError('称呼是选择器，不得出现在基线驱动源表里');
  return true;
}

/**
 * **上游量键名的形态**（未见·表达 ⑥）：驱动表的键就长这样 —— `emo_arousal`／`aff_intimacy`／`appr_importance`。
 * 只给**形态**，**不列清单**（清单本身即「驱动表」的一部分）。
 */
const DRIVER_TOKEN_PATTERN = /(?:emo|aff|appr)_[a-z_]+/u;

/**
 * **驱动表不进指导**（未见·表达 ⑥；`spec-expression-derivation.md` §2 第 2 条）。
 *
 * 口径（原样句）：`变量定义.md` **L580**「**驱动表从来不该出现在给模型的上下文里。**」
 * ⇒ 给模型的上下文（= 本模块渲染出的文本）里**不得出现任何上游量键名**；出现即抛。
 */
export function validateNoDriverLeak(text: string): true {
  const hit = DRIVER_TOKEN_PATTERN.exec(text);
  if (hit !== null) throw new ExpressionShapeError(`给模型的上下文里出现了上游量键名（驱动表泄漏）：${hit[0]}`);
  return true;
}

/** 三路选择器校验（未见·表达 ②）：**恰三路选项名**，且**不接数值**（不是有序档位）。不满足即**抛**。 */
export function validateAddressSelector(): true {
  const spec = EXPRESSION_DIMENSIONS.find((dimension) => dimension.name === '称呼');
  if (spec?.kind !== 'selector') throw new ExpressionShapeError('第 6 维「称呼」的形状必须是 selector');
  const options = [...ADDRESS_FORM_CHOICES] as readonly string[];
  if (options.length !== 3 || new Set(options).size !== 3) {
    throw new ExpressionShapeError(`选择器必须是三路且互异：实为 ${JSON.stringify(options)}`);
  }
  const sample = spec.render(profileOf(spec));
  if (!options.includes(sample)) throw new ExpressionShapeError(`选择器渲染出了三选项名之外的值：${sample}`);
  // 「不是有序档位」的可检面：选项必须是**名字**；数值/序数形态（**如旧的 `1|2|3`**）在这里被拒。
  const asNumber = Number(sample);
  if (Number.isFinite(asNumber) && String(asNumber) === sample) {
    throw new ExpressionShapeError('选择器值出现数值 ⇒ 退化成有序档位（术语表 L273 反例）');
  }
  return true;
}
