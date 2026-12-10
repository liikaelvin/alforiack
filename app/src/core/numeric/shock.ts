/**
 * core/numeric/shock.ts —— **冲击判定的唯一出口：以评价层为准**（R4）
 *
 * ## 口径（所有者裁定，2026-10 本批）
 * - 「**评价层算出来是冲击就是冲击**」：结论只由评价层交出的推动量 `push_d`（评价六维经
 *   `numeric/emotion-mapping.ts` 的 `emotionPushFromAppraisal`／`numeric/appraisal-emotion.ts` 得出）
 *   与情绪侧余量 `headroom_d` 决定；**不再经任何独立的 `shockJudge`／`driftStep` 注入缝**。
 * - **任何情况都不给 `undetermined`**：本函数返回值恒为布尔 `shock`，没有三态、不抛「判不了」。
 *   改前 `core/turn-context.ts:judgeShock` 在「推动量为空」或「无可用 headroom」时给 `fired:null`，
 *   `core/memory/atom.ts` 随之抛错 ⇒ 整轮缓存不落盘。本件把这两条改成有结论。
 *
 * ## 判据（本批给定的两条线，唯一事实源＝本件 `SHOCK_THRESHOLDS`，不改值）
 * `r_d = push_d ÷ headroom_d`；`shock = (max r_d ≥ ratio) ∧ (max push_d ≥ push)`。
 * 值来源：`app/src/core/memory/atom.ts` 旧常量（其注释记「本批给定的冲击判据线：`max r_d ≥ 0.5 ∧ max push_d ≥ 0.05`」），
 * 本件只是把它搬到判据模块当**唯一事实源**，**没有新造数**。
 *
 * ## 两条退化支路（改前 `undetermined`，现给结论）
 * 1. **推动量为空**（评价层这一轮一个维都没推动）⇒ `shock=false`：没有推动就没有冲击。
 *    不是新数值，是「空集无法满足 max ≥ 线」的直读。
 * 2. **有推动量、但无可用 `headroom_d`**（`undefined` 或 `≤0` ⇒ `r_d` 无定义）⇒ 只按
 *    **推动量腿**判：`shock = (max push_d ≥ push)`，并在 `basis` 记 `push-only`。
 *    **团队构造**（非所有者原话）：这是「不许 undetermined」与「不自定新数值」之间唯一不改数的出路；
 *    口径待所有者裁定，已登记在 `app/reports/r4-shock.md` 的未决项。
 *
 * ## 与旧实现的关系（不改语义的地方）
 * 旧实现里「有可用 headroom」的常见情形一律**逐字保留**：`max r_d` 只在有 headroom 的维上取，
 * `max push_d` 仍取**全部**有推动量的维。故凡是改前能判的，改后结论不变；改后新增结论的
 * 只有上面两条退化支路。
 */

/** 两条判据线（`ratio`＝`r_d` 的线，`push`＝`max push_d` 的线）。本件是唯一事实源，调用方不必给。 */
export interface ShockThresholds {
  readonly ratio: number;
  readonly push: number;
}

/** 本批给定的两条线（值原样搬自 `core/memory/atom.ts` 旧常量，**未改数**）。 */
export const SHOCK_THRESHOLDS: ShockThresholds = Object.freeze({ ratio: 0.5, push: 0.05 });

/** 结论用了哪条腿：`ratio+push`＝两条线齐；`push-only`＝无可用 headroom，只按推动量判。 */
export type ShockBasis = 'ratio+push' | 'push-only';

/** 一处被排除的维（有推动量但没可用 headroom）。 */
export interface ShockExclusion {
  readonly dim: string;
  readonly reason: string;
}

/** 判定结论：**`shock` 恒为布尔**（没有 `null`／`undefined` ＝ 没有 undetermined）。 */
export interface ShockDecision {
  readonly shock: boolean;
  readonly basis: ShockBasis;
  readonly maxRatio: number | null;
  readonly maxPush: number | null;
  /** 参与 `r_d` 计算的维（有有限推动量且 headroom 为正）。 */
  readonly participating: readonly string[];
  /** 被排除的维（不按 0 顶、不假装算过）。 */
  readonly excluded: readonly ShockExclusion[];
  /** 一句话说法（写报告／写缓存备注，不改判定）。 */
  readonly note: string;
}

export interface ShockInput {
  /** 评价层交出的推动量（逐维；`TurnContext.pushes` 的同一份，不另算）。 */
  readonly pushes: Readonly<Record<string, number>>;
  /** 情绪侧余量（逐维；缺/非有限/≤0 ⇒ 该维 `r_d` 无定义，排除并记 `excluded`）。缺省＝空（全走推动量腿）。 */
  readonly headrooms?: Readonly<Record<string, number | null | undefined>>;
  /** 缺省＝`SHOCK_THRESHOLDS`（本件唯一事实源；**不另造线**）。 */
  readonly thresholds?: ShockThresholds;
}

const finite = (value: number | null | undefined): number | null =>
  typeof value === 'number' && Number.isFinite(value) ? value : null;

/**
 * 判一次冲击：**结论恒为布尔**。纯函数——只读入参，不读盘、不改 `ctx`（写回由 `atom.ts` 负责）。
 */
/**
 * 〔所有者 2026-12-05〕**冲击判据的通用出口**（判据全场统一，量的来源各自代入）。
 *
 * 评价层给的是「推动量 ÷ 余量」；信念门给的是「桩的均值变化 ÷ 上升余量」——**同一个比值、同一条线**。
 * 本函数只负责「比值 → 结论」，不关心量从哪来；`push` 腿不给 ⇒ 只按比值线判（信念门没有「推动量」这个量）。
 */
export function judgeShockByRatios(input: {
  readonly ratios: readonly number[];
  readonly push?: number | null;
  readonly thresholds?: ShockThresholds;
}): { readonly shock: boolean; readonly maxRatio: number | null; readonly note: string } {
  const thresholds = input.thresholds ?? SHOCK_THRESHOLDS;
  const values = input.ratios.filter((ratio) => Number.isFinite(ratio));
  const maxRatio = values.length === 0 ? null : Math.max(...values);
  const pushGiven = typeof input.push === 'number' && Number.isFinite(input.push) ? input.push : null;
  if (maxRatio === null) {
    return Object.freeze({ shock: false, maxRatio: null, note: '没有可用的比值（变化量或余量缺）⇒ 无冲击' });
  }
  const ratioOk = maxRatio >= thresholds.ratio;
  const pushOk = pushGiven === null ? true : pushGiven >= thresholds.push;
  return Object.freeze({
    shock: ratioOk && pushOk,
    maxRatio,
    note: `max r=${String(maxRatio)} ${ratioOk ? '≥' : '<'} ratio 线 ${String(thresholds.ratio)}`
      + (pushGiven === null ? '（无推动量腿）' : `；push=${String(pushGiven)} ${pushOk ? '≥' : '<'} push 线 ${String(thresholds.push)}`)
      + ` ⇒ ${String(ratioOk && pushOk)}`,
  });
}

export function judgeAppraisalShock(input: ShockInput): ShockDecision {
  const thresholds = input.thresholds ?? SHOCK_THRESHOLDS;
  const rows = Object.entries(input.pushes)
    .map(([dim, push]) => ({ dim, push: finite(push) }))
    .filter((row): row is { readonly dim: string; readonly push: number } => row.push !== null);
  const excluded: ShockExclusion[] = [];
  const ratios: number[] = [];
  const participating: string[] = [];
  for (const row of rows) {
    const headroom = finite(input.headrooms?.[row.dim]);
    if (headroom === null || headroom <= 0) {
      excluded.push({ dim: row.dim, reason: headroom === null ? 'headroom_d 缺（或非有限数）⇒ r_d 无定义' : `headroom_d=${String(headroom)} ≤0 ⇒ r_d 无定义` });
      continue;
    }
    participating.push(row.dim);
    ratios.push(row.push / headroom);
  }
  const maxPush = rows.length === 0 ? null : Math.max(...rows.map((row) => row.push));
  const maxRatio = ratios.length === 0 ? null : Math.max(...ratios);

  // 支路 1：评价层这一轮没有任何推动量 ⇒ 无冲击（不是「判不了」）。
  if (maxPush === null) {
    return Object.freeze({
      shock: false, basis: 'ratio+push', maxRatio: null, maxPush: null, participating: Object.freeze([]), excluded: Object.freeze([]),
      note: '评价层未给出任何推动量（pushes 为空）⇒ 无冲击',
    });
  }

  // 支路 2：有推动量但无可用 headroom ⇒ 只按推动量腿判（团队构造；见文件头）。
  if (maxRatio === null) {
    const shock = maxPush >= thresholds.push;
    return Object.freeze({
      shock, basis: 'push-only', maxRatio: null, maxPush, participating: Object.freeze([]), excluded: Object.freeze(excluded),
      note: `无可用 headroom_d（${String(excluded.length)} 维被排除）⇒ 只按评价层推动量判：max push=${String(maxPush)} ${shock ? '≥' : '<'} push 线 ${String(thresholds.push)} ⇒ ${String(shock)}`,
    });
  }

  // 常见情形：与改前同一条式子、同一个取数口（结论不变）。
  const shock = maxRatio >= thresholds.ratio && maxPush >= thresholds.push;
  return Object.freeze({
    shock, basis: 'ratio+push', maxRatio, maxPush, participating: Object.freeze(participating), excluded: Object.freeze(excluded),
    note: `max r_d=${String(maxRatio)} ${maxRatio >= thresholds.ratio ? '≥' : '<'} ratio 线 ${String(thresholds.ratio)}；max push=${String(maxPush)} ${maxPush >= thresholds.push ? '≥' : '<'} push 线 ${String(thresholds.push)} ⇒ ${String(shock)}`,
  });
}
