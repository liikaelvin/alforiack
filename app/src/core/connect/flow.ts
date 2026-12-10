/**
 * core/connect/flow.ts —— **接通**:编译产出 → 状态 → 注入(spec-connect §4 四件)
 *
 * ## 本轮范围(不依赖 `Q-004` 的部分)
 * 1. **数据流接线**:逐段落档(来源／去向／读数／哈希);
 * 2. **断面组装贯通**:初始值／更新值**如何进入注入断面**(用产品既有 `renderExpression`);
 * 3. **读数与留档**:状态 diff ＋ 注入 diff;
 * 4. **负控制**:同输入两次运行**逐字节相同**(由 CLI 跑两次比 SHA)。
 *
 * ## 硬边界(逐条守住)
 * - ❌ **不自定数值合成规则**:本文件**没有任何合成式与常数**;凡需数值处一律 `null` ＋ 未定原因;
 * - ❌ **不填任何数值**;**不改判定逻辑**;**越界项报「待前置」**。
 * - **拔掉产出后必须显式报错**(不得静默用默认值)⇒ `composeStateFromProduction()` 在产出缺失时抛错。
 */

import { renderExpression } from '../expression.js';
import type { ExpressionProfile } from '../../types/expression.js';
import type { ProduceToStatePlacement, SectionContinuity, StateDiff } from '../../types/connect.js';

/** **待前置**(应只有一条:数值合成规则)。 */
export const CONNECT_PENDING: readonly { readonly id: string; readonly reason: string }[] = [
  {
    id: '数值合成规则',
    reason: '**待前置**:`Q-004` 未批(合成式的具体式与常数文档未载)⇒ 本接通**不填任何数值**,产出项一律 `value: null`',
  },
];

/** 一条"产出项"的最小形状(来自编译链;**只带 id,不带数值**)。 */
export interface ProducedParameterRef {
  readonly id: string;
  /** 编译链给的值:**当前恒为 `null`**(数值层未落地)⇒ 本层原样透传,不合成。 */
  readonly value: number | null;
  readonly valueReason?: string;
}

/**
 * **产出 → 状态**:逐项落位。
 * ★ 产出缺失(空数组)⇒ **抛错**(不得静默用默认值);`value === null` ⇒ 原样记为未定。
 */
export function composeStateFromProduction(produced: readonly ProducedParameterRef[]): readonly ProduceToStatePlacement[] {
  if (produced.length === 0) {
    throw new Error('产出为空 ⇒ 拒绝接通(不得静默用默认值;spec-connect §4 第 4 条)');
  }
  return produced.map((item) => ({
    parameterId: item.id,
    value: null, // ★ 恒为 null:合成规则待批(Q-004)⇒ 不填任何数值
    reason: item.value === null ? (item.valueReason ?? '编译产出未给数值(数值层未落地)') : '产出给了数值,但**接通层不合成** ⇒ 仍留空待 Q-004',
  }));
}

/** 从状态断面里取"表达六维"的输入(状态里没给 ⇒ 抛错,不用默认值)。 */
export function stateProfile(state: { readonly expression?: ExpressionProfile }): ExpressionProfile {
  if (state.expression === undefined) {
    throw new Error('状态里没有 expression 断面 ⇒ 拒绝接通(不得静默用默认值)');
  }
  return state.expression;
}

/** 注入断面(用**产品既有**渲染器 ⇒ 形态与阶段 1/2 一致)。 */
export function injectionSection(state: { readonly expression?: ExpressionProfile }): string {
  return renderExpression(stateProfile(state));
}

/** **断面贯通**读数:初始值／更新值如何进入注入断面。 */
export function sectionContinuity(
  initial: { readonly expression?: ExpressionProfile },
  updated: { readonly expression?: ExpressionProfile },
): SectionContinuity {
  const before = injectionSection(initial);
  const after = injectionSection(updated);
  return {
    section: '表达六维',
    initial: before,
    updated: after,
    changed: before !== after,
    initialFnv1a64: fnv1a64Hex(before),
    updatedFnv1a64: fnv1a64Hex(after),
  };
}

/** 状态 diff(逐字段比较;值以字符串形态呈现,便于逐字节比较)。 */
export function diffProfiles(
  before: ExpressionProfile,
  after: ExpressionProfile,
): readonly StateDiff[] {
  const rows: StateDiff[] = [];
  for (const key of Object.keys(before) as (keyof ExpressionProfile)[]) {
    const left = JSON.stringify(before[key]);
    const right = JSON.stringify(after[key]);
    if (left !== right) {
      rows.push({ field: String(key), before: left, after: right, changed: true });
    }
  }
  return rows;
}

/** 注入 diff(逐行比较两个注入断面)。 */
export function diffSections(before: string, after: string): readonly StateDiff[] {
  const left = before.split('\n');
  const right = after.split('\n');
  const rows: StateDiff[] = [];
  const max = Math.max(left.length, right.length);
  for (let index = 0; index < max; index += 1) {
    const a = left[index] ?? '';
    const b = right[index] ?? '';
    if (a !== b) {
      rows.push({ field: `line${String(index + 1)}`, before: a, after: b, changed: true });
    }
  }
  return rows;
}

/** 内容哈希(确定性;用于读数与负控制比较)。 */
export function fnv1a64Hex(text: string): string {
  let hash = 0xcbf29ce484222325n;
  const prime = 0x100000001b3n;
  const mask = 0xffffffffffffffffn;
  for (const char of text) {
    hash ^= BigInt(char.codePointAt(0) ?? 0);
    hash = (hash * prime) & mask;
  }
  return `fnv1a64:${hash.toString(16).padStart(16, '0')}`;
}
