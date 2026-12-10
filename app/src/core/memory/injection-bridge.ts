/**
 * core/memory/injection-bridge.ts —— **记忆 → 评价注入**（资产 `记忆系统.md` **L430·L436–437**）
 *
 * ## 出处（原样句）
 * - L430（§8.1 三条接口表第二行）「| 二 | **记忆 → 评价注入** | 记忆 → 评价 | **记忆注入**是情绪来源之一 |」
 * - L436–437「**第二条**：记忆是**情绪来源里的「记忆注入」那一项**，／它进入**评价**，从而影响情绪。
 *   **这是记忆影响现在的最短路径。**」
 * - 判定出处：`design-diff-memory.md` **#4**（缺失／修代码／高，原话「全库仅此 1 处（枚举项）；**无生产者**…⇒ 断边」）；
 *   `design-code-memory.md` §三 待处置 **#7**。
 *
 * ## 本条补的是什么（C 类 · 不必新取值）
 * 改前：`core/numeric/eight-steps.ts` L55 把 `memoryInjection` 列为**第 2 步的输入名**
 *   （`inputs: ['appr6', 'memoryInjection', 'perceptionModulation', 'previousDisplacement']`），
 *   而**没有任何东西生产那个值** —— 资产称之为「记忆影响现在的**最短路径**」的这条边在代码里是**断的**。
 *   `renderMemoryInjection`（`./injection.js`，第一批）产出的只是**文本块**，未与评价侧输入名接上。
 * 现在：`evaluationInjection()` 把**该输入名的值**与**出处**一起产出，并**逐条校验**
 *   「注入的 id 必须就是渲染出的那批、且是召回列表的前缀」——口径不合 ⇒ **抛错**，不静默透传。
 *
 * ## 数值纪律（R9）
 * 本文件**不含任何数值**：条数、内容、`limit` 全部来自 `./injection.js` 的产出与调用方传入的召回列表；
 * 渲染态未定（`undetermined`）⇒ 本函数**原样透传 `undetermined` 与同一条 `reason`**
 *  （**不补 0、不代拟注入文案、不退化成「没有记忆」**）。
 */

import { undeterminedBecause } from '../numeric/undetermined.js';
import type { Resolved } from '../../types/numeric.js';
import type { InjectionOutcome } from './injection.js';

/** 评价侧那一步的**输入名**（原样取自 `core/numeric/eight-steps.ts` L55 的枚举项）。 */
export const EVALUATION_INPUT_NAME = 'memoryInjection';

/** 该边的方向声明（资产 L430 原样）。 */
export const INJECTION_EDGE_DIRECTION = '记忆 → 评价';

/** 该边的地位声明（资产 L437 原样句）。 */
export const INJECTION_SHORTEST_PATH_NOTE = '记忆注入是情绪来源之一，进入评价，从而影响情绪；这是记忆影响现在的最短路径';

/** 桥接产出：评价侧那一步该拿到的值 ＋ 出处留档。 */
export interface EvaluationInjectionOutcome {
  /** 评价侧输入名（`memoryInjection`）。 */
  readonly inputName: string;
  readonly direction: string;
  /** 说明该边的原样声明（留档用）。 */
  readonly shortestPathNote: string;
  /** **注入块原文**（＝渲染件的 `block`，逐字不加工）。 */
  readonly injectionText: string;
  /** 实际注入的条目 id（与渲染件逐字一致）。 */
  readonly injectedIds: readonly string[];
  /** 被上限截掉的条目 id（不静默丢）。 */
  readonly droppedByLimit: readonly string[];
  readonly limit: number;
  /** 召回列表里**一条都没进**（资产 L396「每轮只有被检索到的记忆被注入」⇒ 空就是空，不编造）。 */
  readonly empty: boolean;
  /** 三条纪律随产出报出。 */
  readonly disciplines: readonly string[];
}

const pairwiseDiff = (
  left: readonly string[],
  right: readonly string[],
): { readonly onlyInLeft: readonly string[]; readonly onlyInRight: readonly string[] } => ({
  onlyInLeft: left.filter((id) => !right.includes(id)),
  onlyInRight: right.filter((id) => !left.includes(id)),
});

/**
 * **把「记忆注入」接到评价侧的输入名上**（资产 L430／L436–437）。
 *
 * 拒收（**必须能真报错**）：
 * - 渲染态为 `undetermined` ⇒ **透传**（`undetermined` ＋ 同一条 `reason`；**不退化、不补值**）;
 * - 渲染出的 `injectedIds` 与 `recalledIds` 的**前 `injectedIds.length` 项**不一致（口径不合）⇒ **抛错**;
 * - `injectedIds` 里出现空串或重复 ⇒ **抛错**。
 *
 * ⚠️ 本函数**不判定**「该注入哪几条」：那由检索（`./library.js`／`./retrieval-triggers.js`）与渲染件决定。
 */
export function evaluationInjection(
  rendered: Resolved<InjectionOutcome>,
  recalledIds: readonly string[],
): Resolved<EvaluationInjectionOutcome> {
  if (rendered.status === 'undetermined') return undeterminedBecause(rendered.reason);
  const { value } = rendered;
  const seen = new Set<string>();
  for (const id of value.injectedIds) {
    if (typeof id !== 'string' || id === '') throw new Error(`注入条目 id 不得为空(收到 ${JSON.stringify(id)})`);
    if (seen.has(id)) throw new Error(`注入条目 id 重复:${id}(同一条不重复注入)`);
    seen.add(id);
  }
  const expected = recalledIds.slice(0, value.injectedIds.length);
  const diff = pairwiseDiff(value.injectedIds, expected);
  if (diff.onlyInLeft.length > 0 || diff.onlyInRight.length > 0) {
    throw new Error(
      `注入条目与召回列表前缀不一致(资产 L396「每轮只有被检索到的记忆被注入」)：` +
        `注入有而召回前缀没有=[${diff.onlyInLeft.join(',')}]，召回前缀有而注入没有=[${diff.onlyInRight.join(',')}]`,
    );
  }
  return {
    status: 'resolved',
    value: {
      inputName: EVALUATION_INPUT_NAME,
      direction: INJECTION_EDGE_DIRECTION,
      shortestPathNote: INJECTION_SHORTEST_PATH_NOTE,
      injectionText: value.block,
      injectedIds: value.injectedIds,
      droppedByLimit: value.droppedByLimit,
      limit: value.limit,
      empty: value.empty,
      disciplines: value.disciplines,
    },
  };
}
