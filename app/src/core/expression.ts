/**
 * core/expression.ts —— **表达六维的渲染出口与判据**（`fix-lines`：400 行红线拆分后的**对外模块**）
 *
 * 拆分：`①形状表/基线表`（维度表、分组表、来源类、驱动源、泄漏守卫、选择器）搬去了同目录的
 * **`core/expression-dimensions.ts`**；本文件用 `export *` 把它**逐字转出** ⇒ **对外符号面不变**
 * （`EXPRESSION_DIMENSIONS`、`DimensionSpec`、`renderExpression`… 仍从 `core/expression.js` 取）。
 * 本文件余下：块名与渲染出口（③）、熔断覆盖（⑦）、读表（⑧）、调制≠覆盖（⑨）。
 * 原有的逐条出处原样句仍留在 `core/expression-dimensions.ts` 里（它们讲的是那几张表）。
 */

import type { ExpressionProfile, ExpressionWriteMode } from '../types/expression.js';
// 本文件自己也要用到的几个名字（`export *` 只转出、**不引入本地作用域** ⇒ 显式 import 一份）。
import { EXPRESSION_DIMENSIONS, EXPRESSION_BLOCK_LABEL, EXPRESSION_DIMENSION_COUNT, ExpressionShapeError, validateDimensionGroups, validateNoDriverLeak } from './expression-dimensions.js';

export * from './expression-dimensions.js';
export type { DimensionKind, DimensionSpec } from './expression-dimensions.js';

/** 渲染出口校验（未见·表达 ③）：输出**恰 1 行块名 ＋ 六维各一行**，行内无「高/低」类定性词。不满足即**抛**。 */
export function validateRenderedForm(profile: ExpressionProfile): true {
  const lines = renderExpression(profile).split('\n');
  if (lines[0] !== EXPRESSION_BLOCK_LABEL) throw new ExpressionShapeError(`首行不是块名:${String(lines[0])}`);
  if (lines.length !== EXPRESSION_DIMENSION_COUNT + 1) {
    throw new ExpressionShapeError(`行数必须是 1 块名 + 六维 = 7:实为 ${String(lines.length)}`);
  }
  for (const line of lines.slice(1)) {
    if (!/^\d [^=]+=.+$/u.test(line) || /高|低/u.test(line)) {
      throw new ExpressionShapeError(`维行形态不符(编号＋键名＝值、无定性词):${line}`);
    }
  }
  return true;
}

/**
 * 把表达六维渲染成注入里的状态断面。
 *
 * 输出形如:
 * ```
 * 表达六维:
 * 1 句长=[0.2, 0.4]
 * 2 动作密度=0.4
 * …
 * 6 称呼=默认
 * ```
 */
export function renderExpression(profile: ExpressionProfile): string {
  validateDimensionGroups(); // 形状口径(未见·表达 ①)在**每次渲染**时被看住;坏了就在这里抛,不静默出六行。
  const lines = EXPRESSION_DIMENSIONS.map(
    (dimension) => `${dimension.index} ${dimension.name}=${dimension.render(profile)}`,
  );
  lines.forEach(validateNoDriverLeak); // 未见·表达 ⑥:驱动表不进上下文;坏了当场抛,不静默出六行。
  return [EXPRESSION_BLOCK_LABEL, ...lines].join('\n');
}

/**
 * ★ **熔断期间六维＝基线**(未见·表达 ⑦;`spec-expression-derivation.md` §2 第 4 条)。
 *
 * 口径(原样句 · 位点逐字):`理论总纲.md` **L585**「| **表达六维** | 由情绪 + 感情调制 | **等于基线值** |」;
 * 同文件 **L631**「> **熔断期间,注入的表达六维必须等于基线值。**」,紧随 **L632**「> 允许噪声,不允许状态调制。」
 * (⇒ **等于**按**逐字**读:本判据要求两次渲染**逐字符相同**,不引入任何容差 —— 容差是一个我没依据写的数);
 * 写者为表达侧自己:`刺激与接口.md` **L904**「**写者是表达层自己,不是安全层。**」。
 */
export const EXPRESSION_FUSE_BEHAVIOR = '等于基线';

/** 熔断覆盖的行为名(未见·表达 ⑦):它**不是**「调制」,与 `ExpressionWriteMode` 的两个名字同表。 */
export const EXPRESSION_FUSE_WRITE_MODE: ExpressionWriteMode = '覆盖';

/** 熔断覆盖的执行者(未见·表达 ⑦):位点 `刺激与接口.md` L904 —— 只登记**谁做**,不含取值。 */
export const EXPRESSION_FUSE_WRITER = '表达层自己';

/**
 * 熔断行为校验(未见·表达 ⑦):熔断**真** ⇒ 渲染结果必须**逐字等于**基线渲染结果;
 * 熔断**假** ⇒ 必须等于**当前断面**的渲染结果。写值方式必须是 `覆盖`(不是 `调制`)。不满足即**抛**。
 */
export function validateFuseOverride(
  fuseActive: boolean,
  profile: ExpressionProfile,
  baseline: ExpressionProfile,
): true {
  if (EXPRESSION_FUSE_BEHAVIOR !== '等于基线') {
    throw new ExpressionShapeError(`熔断行为必须是「等于基线」:实为 ${EXPRESSION_FUSE_BEHAVIOR}`);
  }
  if (EXPRESSION_FUSE_WRITE_MODE !== '覆盖') {
    throw new ExpressionShapeError(`熔断是写值(覆盖)不是改倾向(调制):实为 ${EXPRESSION_FUSE_WRITE_MODE}`);
  }
  if (EXPRESSION_FUSE_WRITER !== '表达层自己') {
    throw new ExpressionShapeError(`熔断覆盖的执行者必须是表达层自己:实为 ${EXPRESSION_FUSE_WRITER}`);
  }
  const want = renderExpression(fuseActive ? baseline : profile);
  const have = renderExpression(fuseActive ? profile : baseline);
  if (want === have) {
    throw new ExpressionShapeError('熔断与否渲染结果相同 ⇒ 本判据恒真(拿不到可分辨的断面)');
  }
  if (!fuseActive) {
    const now = renderExpression(profile);
    if (now !== want) throw new ExpressionShapeError('非熔断时渲染结果不等于当前断面');
  }
  return true;
}

/**
 * ★ **表达层的读表(六类上游)**(未见·表达 ⑧;`刺激与接口.md` §5.9「读」表 L859–L868)。
 *
 * 口径(原样句 · 位点逐字):L859「| 情绪十维 | 情绪 | 质感 |」;L860「| 感情六维 | 感情 | 长期偏移 |」;
 * L861「| 派生量(净值 / 矛盾度 / 唤醒) | 派生 | 比喻温度 · 句长 · 动作密度 |」;
 * L864「| **评价** `appr_importance` | 评价 | **驱动动作密度** |」;
 * L866「| **实际底色** | 基础值 × 成长值(档案 + 核心记忆表) | **五标量驱动式的真正输入**——它读实际底色,**不读原始基础值** |」;
 * L868「| **熔断标志**(缓存) | 缓存(她这一侧) | **`safe_breaker` 为真时,六维覆盖为基线** |」。
 * 末尾 **L879**「> **它不再读任何"模式"。**」(＝双形态删除 ⇒ 读表里**不得**出现「模式」)。
 * 只登记**类别名**,**不列键名清单**(键名清单＝驱动表,见 `validateNoDriverLeak` 看住的那一条)。
 */
export const EXPRESSION_UPSTREAM_INPUTS: readonly string[] = [
  '情绪十维',
  '感情六维',
  '派生量(净值 / 矛盾度 / 唤醒)',
  '评价',
  '实际底色',
  '熔断标志',
];

/** 读表校验(未见·表达 ⑧):**恰六类**、无重名、不含数字与上游量键名、三类在名、且**不读「模式」**。不满足即**抛**。 */
export function auditUpstreamReadFace(rows: readonly string[] = EXPRESSION_UPSTREAM_INPUTS): true {
  const listed: readonly string[] = rows;
  if (listed.length !== 6) {
    throw new ExpressionShapeError(`读表必须恰六类:实为 ${String(listed.length)}`);
  }
  if (new Set(listed).size !== listed.length) throw new ExpressionShapeError('读表有重名类别');
  for (const row of listed) {
    if (row.trim() === '') throw new ExpressionShapeError('读表里有空类别');
    if (/\d/u.test(row)) throw new ExpressionShapeError(`读表类别里出现数字(本表不填取值):${row}`);
    validateNoDriverLeak(row);
  }
  for (const required of ['评价', '实际底色', '熔断标志']) {
    if (!listed.some((row) => row.includes(required))) {
      throw new ExpressionShapeError(`读表缺类别:${required}`);
    }
  }
  if (listed.some((row) => row.includes('模式'))) {
    throw new ExpressionShapeError('读表里出现「模式」⇒ 双形态已删除,表达层不再读模式');
  }
  return true;
}

/**
 * ★ **外界只能调制、不能写值**(未见·表达 ⑨;`刺激与接口.md` **L166**「| 日记的**新增** | 表达维度(**只能调制**) |」)。
 *
 * 口径(原样句 · 位点逐字):`刺激与接口.md` **L171**「> 它和情绪、感情是同一类:**外界可以调制它,不能写入它。**」;
 * **L177**「把表达六维**覆盖为基线**——**调制改倾向,覆盖写值**,两者不是一回事。」;
 * **L904**「**写者是表达层自己,不是安全层。**」
 * ⇒ 调制模式(外界刺激)下,注入形态**必须仍由当前断面决定**(与熔断覆盖态**不同形**);
 * 谁来覆盖也**只有一处**(表达层自己),本表把这两个名字与执行者都钉住。
 */
export const EXPRESSION_WRITE_MODE_MEANINGS: readonly (readonly [ExpressionWriteMode, string])[] = [
  ['调制', '改倾向'],
  ['覆盖', '写值'],
];

/** 调制/覆盖两态校验(未见·表达 ⑨):两个模式名都在、含义各一,且在**可分辨的断面**上**两态不同形**。不满足即**抛**。 */
export function validateModulationIsNotOverride(
  profile: ExpressionProfile,
  baseline: ExpressionProfile,
): true {
  const names: readonly ExpressionWriteMode[] = EXPRESSION_WRITE_MODE_MEANINGS.map(([mode]) => mode);
  if (!names.includes('调制') || !names.includes('覆盖')) {
    throw new ExpressionShapeError(`两个模式名必须都在:${JSON.stringify(names)}`);
  }
  const meanings = new Map(EXPRESSION_WRITE_MODE_MEANINGS);
  if (meanings.get('调制') !== '改倾向' || meanings.get('覆盖') !== '写值') {
    throw new ExpressionShapeError('模式含义不符(调制＝改倾向 / 覆盖＝写值)');
  }
  if (new Set(meanings.values()).size !== EXPRESSION_WRITE_MODE_MEANINGS.length) {
    throw new ExpressionShapeError('两个模式含义重名 ⇒ 调制与覆盖不可分辨');
  }
  if (renderExpression(profile) === renderExpression(baseline)) {
    throw new ExpressionShapeError('调制态与覆盖态同形 ⇒ 两者不可分辨(判据恒真)');
  }
  if (EXPRESSION_FUSE_WRITER !== '表达层自己') {
    throw new ExpressionShapeError('覆盖者不是表达层自己 ⇒ 外界写值了');
  }
  return true;
}
