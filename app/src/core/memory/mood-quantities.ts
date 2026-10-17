/**
 * core/memory/mood-quantities.ts —— **三个情绪字段**：`mem_weight` ／ `mem_mood` ／ `mem_mood_now`
 * （资产 `记忆系统.md` **L66–92**）
 *
 * ## 出处（原样句）
 * - L70「**`mem_weight`(分量)** ｜ **编码时她有多激动 → 这条记忆有多重** ｜ 遗忘曲线 · 核心记忆筛选」
 * - L71「**`mem_mood`(当时的心情)** ｜ **编码时她是什么情绪** —— **快照,不再改** ｜ 她自己说「当时」的那一面」
 * - L72「**`mem_mood_now`(此刻的感受)** ｜ **每一次提取时,按她**当下**的状态重算** ｜ **检索打分** · 注入」
 * - L89「**检索打分读的是 `mem_mood_now`,不是 `mem_mood`。**」
 * - L91「**`mem_mood` 只是**当时那一下的快照**,它会随着她现在的状态被重写。**」（「重写」的是 `mem_mood_now`，见 L72）
 * - 判定出处：`design-diff-memory.md` **#9**（缺失／修代码／中，原话「三字段及其写入／重算通路全缺」）；
 *   `design-code-pending-master.md` MEM 片「L66~L74︱N｜mem_weight…｜/」「L73~L74·L89~L92︱N｜mem_mood…｜/」。
 *
 * ## 本条补的是什么（C 类 · 不必新取值）
 * 改前：`grep -rn -E "mem_weight|memWeight|mem_mood|mood_now" app/src app/selfcheck` ⇒ **0 命中**
 * （`design-diff-memory.md` #9 的检索记录）—— 三个字段的写入／重算通路整节无落点。
 *
 * ## 数值纪律（R9）
 * 本文件**不含任何数值**：`mem_weight`／`mem_mood` 由**编码方**（评价侧）传入；
 * `mem_mood_now` 的「重算」**形式文档未载**（L72 只说「按她当下的状态重算」）⇒ **由调用方传 `recompute` 回函数**；
 * 缺任一 ⇒ `undetermined`（**不补 0／不补默认情绪／不退回 `mem_mood`**）。
 */

import { undeterminedBecause } from '../numeric/undetermined.js';
import type { Resolved } from '../../types/numeric.js';

/** 三个字段名（与资产 L70–72 表同字面）。 */
export const MOOD_FIELDS = ['mem_weight', 'mem_mood', 'mem_mood_now'] as const;
export type MoodField = (typeof MOOD_FIELDS)[number];

/** 各字段的**读者**（资产 L70–72「谁读它」栏原样）。 */
export const MOOD_READERS: Readonly<Record<MoodField, string>> = {
  mem_weight: '遗忘曲线 · 核心记忆筛选',
  mem_mood: '她自己说「当时」的那一面',
  mem_mood_now: '检索打分 · 注入',
};

/** 检索打分的**唯一**输入字段（L89）。 */
export const MOOD_SCORE_FIELD: MoodField = 'mem_mood_now';
/** 打分字段规矩（随产出报出的原样声明）。 */
export const MOOD_SCORE_RULE = '检索打分读的是 mem_mood_now,不是 mem_mood(资产 L89)';
/** 快照规矩（`mem_mood` 是快照，被重算的是 `mem_mood_now`）。 */
export const MOOD_SNAPSHOT_RULE = 'mem_mood 是编码时那一下的快照(不再改,L71/L91);每次提取重算的是 mem_mood_now(L72)';

/** 一条记忆上的三个情绪字段；**缺即缺席**（不是 `undefined` 顶上去的假值）。 */
export interface MoodQuantities<TMood = unknown> {
  readonly memWeight?: number;
  readonly memMood?: TMood;
  readonly memMoodNow?: TMood;
}

/**
 * **编码时**给出分量与心情快照（L70–71）。
 * 缺 `mem_weight` ／ 缺 `mem_mood` ⇒ `undetermined`（**不补 0、不补默认情绪**）。
 */
export function encodeMood<TMood>(input: {
  readonly memWeight?: number;
  readonly memMood?: TMood;
}): Resolved<{ readonly memWeight: number; readonly memMood: TMood }> {
  if (typeof input.memWeight !== 'number' || !Number.isFinite(input.memWeight)) {
    return undeterminedBecause(
      'mem_weight(「编码时她有多激动 ⇒ 这条记忆有多重」,L70)未由调用方给出;缺 ⇒ 不补 0(补 0＝伪造「这条记忆没有分量」)',
    );
  }
  if (input.memMood === undefined) {
    return undeterminedBecause('mem_mood(「编码时她是什么情绪」,L71)未由调用方给出;缺 ⇒ 不补默认情绪');
  }
  return { status: 'resolved', value: { memWeight: input.memWeight, memMood: input.memMood } };
}

/**
 * **检索打分的输入**：只认 `mem_mood_now`（L89）。
 *
 * - `field` 不是 `mem_mood_now`（典型：传了 `mem_mood`）⇒ **抛错**；
 * - `value` 缺席 ⇒ `undetermined`（**不退回 `mem_mood`**：那正是 L89 禁掉的做法）。
 */
export function scoreInputFrom<TMood>(input: { readonly field: string; readonly value?: TMood }): Resolved<TMood> {
  if (input.field !== MOOD_SCORE_FIELD) {
    throw new Error(`${MOOD_SCORE_RULE};收到打分字段 ${JSON.stringify(input.field)}`);
  }
  if (input.value === undefined) {
    return undeterminedBecause(
      'mem_mood_now 未重算(「每一次提取时,按她当下的状态重算」,L72)⇒ 本次无打分输入;不许退回 mem_mood(L89 明禁)',
    );
  }
  return { status: 'resolved', value: input.value };
}

/**
 * **每一次提取**：按她当下的状态重算 `mem_mood_now`（L72）；`mem_mood` **一字不动**（L71/L91）。
 *
 * - `recompute` 缺席 ⇒ `undetermined`（「重算」的形式文档未载 ⇒ 不代拟）；
 * - 回函数返回 `undefined` ⇒ **抛错**（缺值走 `undetermined` 分支，不许把字段顶成空）。
 */
export function recomputeMoodNow<TMood>(
  quantities: MoodQuantities<TMood>,
  recompute?: (snapshot: MoodQuantities<TMood>) => TMood,
): Resolved<MoodQuantities<TMood>> {
  if (typeof recompute !== 'function') {
    return undeterminedBecause(
      'mem_mood_now「按她当下的状态重算」的形式文档未载(L72 只给这一句)⇒ 必须由调用方传 recompute 回函数;本函数不代拟,也不退回 mem_mood',
    );
  }
  const value = recompute(quantities);
  if (value === undefined) {
    throw new Error('重算后的 mem_mood_now 不得为 undefined(缺值请走 undetermined 分支,不许把字段顶成空)');
  }
  // 只替换 mem_mood_now:mem_mood(快照)原样带过 —— 结构上保证「快照不再改」。
  return { status: 'resolved', value: { ...quantities, memMoodNow: value } };
}
