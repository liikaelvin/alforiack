/**
 * core/memory/competition.ts —— **竞争抑制**（资产 `记忆系统.md` **L322–331** ＋ L512）
 *
 * ## 出处（原样句）
 * - L323「**抑制发生在检索时,不是写入时。**」
 * - L326–330 代码块「检索时取 top 2k: ／ ├─ 前 k 条 → 记为相关记忆,强化 ／ └─ 紧随其后 k 条 → 竞争者,分数减半
 *   ／ └─ 未被激活的 → 不变」
 * - L332「**写入记忆本身不抑制任何东西。**」
 * - L512「Step 6  执行竞争抑制：取 top 2k，紧随其后的 k 条竞争者分数减半」
 * - 判定出处：`design-diff-memory.md` **#12**（缺失／修代码／中，原话「只有参数区间登记，**无抑制实现**」）；
 *   `design-code-pending-master.md` MEM 片「L322~L331·L512︱N｜竞争抑制：取 top 2k…｜/」。
 *
 * ## 本条补的是什么（C 类 · 不必新取值）
 * 改前：`grep -rn -E "抑制|inhibit|top2k|分数减半" app/src` ⇒ 仅 `param-ranges-derived.ts` 的参数登记
 * （`mem_top2k_candidates`，**区间**且自标 `team-constructed`）＋两处无关文案 ⇒ 抑制**无运行时**。
 *
 * ## 数值纪律（R9）
 * - 「top 2k」的系数 `2` 与「分数减半」的 `0.5`＝**资产原样句所载**，本文件**照抄**（`COMPETITION_TOP_FACTOR`
 *   ／ `COMPETITOR_SCORE_FACTOR`），**不自定**；
 * - `k` **没有点值**：参数件只给**区间** 2–4（`mem_top2k_candidates`，自标 `team-constructed`，注「**不取中点**」）
 *   ⇒ **由调用方传入**；缺 ⇒ `undetermined`（**不取中点、不填 2**）。
 */

import { undeterminedBecause } from '../numeric/undetermined.js';
import type { Resolved } from '../../types/numeric.js';

/** 「取 top **2**k」的系数（资产 L326／L512 原样句里的 `2`）。 */
export const COMPETITION_TOP_FACTOR = 2;
/** 「分数**减半**」的系数（资产 L328 原样句）＝ `0.5`。 */
export const COMPETITOR_SCORE_FACTOR = 0.5;
/** 时机声明（资产 L323 原样句）。 */
export const COMPETITION_TIMING = '抑制发生在检索时,不是写入时';

/** 一条参与竞争的检索打分行（分数由调用方给）。 */
export interface ScoredMemory {
  readonly id: string;
  readonly score: number;
}

/** 一次竞争抑制的结果（三组**分列留档**，不合并）。 */
export interface CompetitionOutcome {
  readonly k: number;
  readonly topFactor: number;
  readonly scoreFactor: number;
  readonly timing: string;
  /** 前 k 条：**强化**（分数原样保留，本函数不改分数）。 */
  readonly reinforced: readonly ScoredMemory[];
  /** 紧随其后 k 条：**竞争者**，分数减半（同时留下减半前的分数）。 */
  readonly competitors: readonly { readonly id: string; readonly score: number; readonly scoreBefore: number }[];
  /** `2k` 之外的条目：**不变**（L330「未被激活的 → 不变」）。 */
  readonly untouched: readonly ScoredMemory[];
  /** 竞争者不足 k 条时缺几条（**如实报缺，不补位、不拉后面的条目顶上**）。 */
  readonly competitorShortfall: number;
}

/**
 * **检索时的竞争抑制**：取 top `2k`，前 `k` 条强化、紧随其后 `k` 条分数减半。
 *
 * 拒收（**必须能真报错**）：
 * - `k` 不是正整数 ⇒ **抛错**；
 * - 条目 id 空串／重复 ⇒ **抛错**；
 * - 分数不是有限数 ⇒ **抛错**（不许用 `NaN` 参与排序）。
 *
 * `k` 缺席 ⇒ `undetermined`（**不取区间中点**）。
 */
export function applyCompetition(scored: readonly ScoredMemory[], k: number | undefined): Resolved<CompetitionOutcome> {
  if (k === undefined) {
    return undeterminedBecause(
      '竞争抑制的 k 未由调用方给出：参数件只有区间 2–4(`mem_top2k_candidates`,自标 team-constructed,注「不取中点」)⇒ 本函数不自定、不取中点',
    );
  }
  if (!Number.isInteger(k) || k <= 0) {
    throw new Error(`竞争抑制的 k 必须是正整数(资产 L326「取 top 2k」),收到 ${String(k)}`);
  }
  const seen = new Set<string>();
  for (const item of scored) {
    if (typeof item.id !== 'string' || item.id === '') throw new Error(`参与竞争的条目 id 不得为空(收到 ${JSON.stringify(item.id)})`);
    if (seen.has(item.id)) throw new Error(`参与竞争的条目 id 重复:${item.id}`);
    seen.add(item.id);
    if (typeof item.score !== 'number' || !Number.isFinite(item.score)) {
      throw new Error(`检索分数必须是有限数(条目 ${item.id},收到 ${String(item.score)})`);
    }
  }
  const sorted = [...scored].sort((left, right) => right.score - left.score || left.id.localeCompare(right.id));
  const window = sorted.slice(0, COMPETITION_TOP_FACTOR * k);
  const reinforced = window.slice(0, k);
  const contender = window.slice(k);
  return {
    status: 'resolved',
    value: {
      k,
      topFactor: COMPETITION_TOP_FACTOR,
      scoreFactor: COMPETITOR_SCORE_FACTOR,
      timing: COMPETITION_TIMING,
      reinforced,
      competitors: contender.map((item) => ({ id: item.id, score: item.score * COMPETITOR_SCORE_FACTOR, scoreBefore: item.score })),
      untouched: sorted.slice(COMPETITION_TOP_FACTOR * k),
      competitorShortfall: k - contender.length,
    },
  };
}
