/**
 * adapters/creed-induction-wire-writeback.ts —— ⑦／⑦b 回写：底色与 13 轴重算（只交读数）＋ 落库（一次写盘）。
 */

import { rebaseAffection, rebaseAxes, recomputeAxes, type AxisRecomputeReading, type RecomputeReading } from '../core/memory/creed-growth.js';
import { setCore, setCreeds, type TopicStoreCore } from '../core/memory/topic-store.js';
import { assertAxisWriteSource, assertBaseWriteSource } from '../core/numeric/base-layer.js';
import { affectionRanges } from './creed-induction-wire-store.js';
import { writeTopicStore } from './topic-store-file.js';
import type { PromoteOutcome } from './creed-induction-wire-promote.js';
import type { CreedRunState } from './creed-induction-wire-state.js';
import type { AffectionWriteBack, AxisWriteBack } from './creed-induction-wire-types.js';

/** 底色重算的产出（新基座只交读数，写盘归入口）。 */
export interface AffectionStageOutcome {
  readonly affectionRecompute: RecomputeReading | null;
  readonly affectionWrite: AffectionWriteBack | null;
  readonly affectionDelta: Readonly<Record<string, number>>;
}

/** ⑦ 底色重算：感情＝基座 ＋ Σ（核心集里有效信念的 push）；换核先移除旧核再加入新核。 */
export function affectionStageOf(
  state: CreedRunState,
  coreBefore: TopicStoreCore,
  promotion: PromoteOutcome['promotion'],
): AffectionStageOutcome {
  const input = state.input;
  const push = state.push;
  const config = state.config;
  let affectionRecompute: RecomputeReading | null = null;
  let affectionWrite: AffectionWriteBack | null = null;
  const affectionDelta: Record<string, number> = {};
  if (input.affectionBase === undefined) {
    push('底色重算', null, '感情基座未给（断面 character.affectionBase）⇒ 本轮不重算底色（缺输入报缺，不按 0 顶）', {});
  } else if (promotion.core.creedIds.length === 0 && coreBefore.creedIds.length === 0) {
    push('底色重算', null, '核心集为空 ⇒ 没有可推的信念（底色＝基座本身）', { core: 0 });
  } else {
    try {
      // 〔R62〕**这是唯一被允许改基线的来路**（升核／换核 ⇒ 底色重算）：过第一道闸（来路在册）再算。
      // 抖动那几条路（情绪窗口 ⇒ 感情一步的回归／偏移量／冲击）在这一格里**没有**入口——
      // 闸的实现在 `core/numeric/base-layer.ts`，读数见 `_tmp/r62/layers.md`。
      // 〔R68〕来路按「这次是不是换核」分两档；**两档都在允许表里**，且都在这里先过闸（放行前先认来路）。
      const isSwap = promotion.successions.length > 0;
      if (isSwap) {
        assertBaseWriteSource('core-swap', 'adapters/creed-induction-wire.ts:⑦ 底色重算（换核：移除旧核＋加入新核）');
      } else {
        assertBaseWriteSource('ascension', 'adapters/creed-induction-wire.ts:⑦ 底色重算（升核／换核）');
      }
      const rebase = rebaseAffection(
        input.affectionBase,
        { before: coreBefore.creedIds, after: promotion.core.creedIds },
        state.pool.items,
        { maxPushAbs: config.growth.pushMaxAbs, ranges: affectionRanges() },
      );
      // 〔R68〕**核心集没变 ⇒ 一格都不写**（`affectionWrite` 留 `null`）：入口据此走「抖动轮」那条全量断言，
      //   基座禁写原样保留。只有真的换了核（移除／加入非空）才交出回写面。
      if (!rebase.noop) {
        affectionWrite = Object.freeze({
          source: isSwap ? 'core-swap' as const : 'ascension' as const,
          before: Object.freeze({ ...input.affectionBase }),
          after: rebase.affection,
          coreBefore: Object.freeze([...coreBefore.creedIds]),
          coreAfter: Object.freeze([...promotion.core.creedIds]),
          rebase,
          successions: Object.freeze(promotion.successions.map((row) => Object.freeze({ face: row.face, oldId: row.oldId, newId: row.newId, why: row.why }))),
        });
      }
      affectionRecompute = Object.freeze({
        affection: rebase.affection,
        contributions: Object.freeze([...rebase.removed.map((item) => Object.freeze({ creedId: item.creedId, push: Object.freeze({ ...item.push }) })), ...rebase.added]),
        skipped: rebase.skipped,
      });
      for (const [dim, value] of Object.entries(rebase.affection)) {
        const before = input.affectionBase[dim];
        if (typeof before === 'number' && value !== before) affectionDelta[dim] = value - before;
      }
      push('底色重算', null, rebase.noop
        ? '核心集没变（移除 0 条／加入 0 条）⇒ 底色一格不动（不写基座）'
        : `底色回写：移除旧核 ${String(rebase.removedIds.length)} 条、加入新核 ${String(rebase.addedIds.length)} 条 ⇒ 动了 ${String(Object.keys(affectionDelta).length)} 维（来路＝${isSwap ? 'core-swap' : 'ascension'}）`, {
        source: isSwap ? 'core-swap' : 'ascension',
        before: input.affectionBase,
        affection: rebase.affection,
        removedIds: rebase.removedIds,
        addedIds: rebase.addedIds,
        removed: rebase.removed,
        added: rebase.added,
        skipped: rebase.skipped,
        delta: affectionDelta,
        successions: promotion.successions.map((row) => `${row.face}:${row.oldId}=>${row.newId}`),
      });
    } catch (error) {
      push('底色重算', null, `底色重算抛错：${error instanceof Error ? error.message : String(error)}`, { error: true });
    }
  }
  return { affectionRecompute, affectionWrite, affectionDelta: Object.freeze(affectionDelta) };
}

/** 13 轴重算的产出（新轴值只交读数，写盘归入口）。 */
export interface AxesStageOutcome {
  readonly axesRecompute: AxisRecomputeReading | null;
  readonly axesWrite: AxisWriteBack | null;
  readonly axesDelta: Readonly<Record<string, number>>;
}

/** ⑦b 13 轴重算：`轴值 = 初始值 ＋ Σ（核心集里有效信念在该轴的增量）`（来路闸与底色共用一张表）。 */
export function axesStageOf(
  state: CreedRunState,
  coreBefore: TopicStoreCore,
  promotion: PromoteOutcome['promotion'],
): AxesStageOutcome {
  const input = state.input;
  const push = state.push;
  const config = state.config;
  let axesRecompute: AxisRecomputeReading | null = null;
  let axesWrite: AxisWriteBack | null = null;
  const axesDelta: Record<string, number> = {};
  if (input.initAxes === undefined) {
    push('轴重算', null, '13 轴初始值未给（断面顶层 initParams.axes）⇒ 本轮不重算轴值（缺输入报缺，不按 0 顶）', {});
  } else {
    try {
      const isSwap = promotion.successions.length > 0;
      const source = isSwap ? 'core-swap' as const : 'ascension' as const;
      assertAxisWriteSource(source, 'adapters/creed-induction-wire.ts:⑦b 轴值重算（升核／换核）');
      const axisOptions = { axisIds: config.growth.axisIds ?? [], maxPushAbs: config.growth.pushMaxAbs };
      // 「改写前」的那一份：给了当前值就用它；没给（R109 之前的断面）⇒ 从初始值按**换核前的核心集**现算，
      //   否则 rebase 的「移除旧核」会减掉一份从没加进去的量（顺序错 ⇒ 轴值被压到初始值以下）。
      const previous = input.axisValues ?? recomputeAxes(input.initAxes, { creedIds: coreBefore.creedIds }, state.pool.items, axisOptions).axes;
      const rebaseAxesReading = rebaseAxes(
        previous,
        { before: coreBefore.creedIds, after: promotion.core.creedIds },
        state.pool.items,
        axisOptions,
      );
      axesRecompute = Object.freeze({
        axes: rebaseAxesReading.axes,
        contributions: Object.freeze([...rebaseAxesReading.removed.map((item) => Object.freeze({ creedId: item.creedId, push: Object.freeze({ ...item.push }) })), ...rebaseAxesReading.added]),
        skipped: rebaseAxesReading.skipped,
      });
      for (const [axis, value] of Object.entries(rebaseAxesReading.axes)) {
        const before = previous[axis];
        if (typeof before === 'number' && value !== before) axesDelta[axis] = value - before;
      }
      if (!rebaseAxesReading.noop) {
        axesWrite = Object.freeze({
          source,
          before: Object.freeze({ ...previous }),
          after: rebaseAxesReading.axes,
          coreBefore: Object.freeze([...coreBefore.creedIds]),
          coreAfter: Object.freeze([...promotion.core.creedIds]),
          rebase: rebaseAxesReading,
          successions: Object.freeze(promotion.successions.map((row) => Object.freeze({ face: row.face, oldId: row.oldId, newId: row.newId, why: row.why }))),
        });
      }
      push('轴重算', null, rebaseAxesReading.noop
        ? '核心集没变（移除 0 条／加入 0 条）⇒ 13 轴一格不动（不写轴值）'
        : `轴值回写：移除旧核 ${String(rebaseAxesReading.removedIds.length)} 条、加入新核 ${String(rebaseAxesReading.addedIds.length)} 条 ⇒ 动了 ${String(Object.keys(axesDelta).length)} 根轴（来路＝${source}）`, {
        source,
        axisIds: Object.keys(rebaseAxesReading.axes),
        before: previous,
        axes: rebaseAxesReading.axes,
        removedIds: rebaseAxesReading.removedIds,
        addedIds: rebaseAxesReading.addedIds,
        removed: rebaseAxesReading.removed,
        added: rebaseAxesReading.added,
        skipped: rebaseAxesReading.skipped,
        delta: axesDelta,
      });
    } catch (error) {
      push('轴重算', null, `轴值重算抛错：${error instanceof Error ? error.message : String(error)}`, { error: true });
    }
  }
  return { axesRecompute, axesWrite, axesDelta: Object.freeze(axesDelta) };
}

/** 落库（一次写盘：信念池 ＋ 核心集；两个段互不覆盖）；返回这个库文件是否被写过。 */
export function persistStageOf(
  state: CreedRunState,
  promotion: PromoteOutcome['promotion'],
  promotedNew: readonly string[],
): boolean {
  const input = state.input;
  const push = state.push;
  let wrote = false;
  const pegIds = new Set(state.pegTable.pegs.map((row) => row.id));
  try {
    let next = state.store;
    // 〔R68〕**次序：先核后池**。换核那一轮池里的旧核已经是 `superseded`，而 `setCreeds` 会按**新池**
    //   校验「库里现存的核心集」⇒ 先写池就必然撞 `核心集引用的信念状态是 superseded`（这次实测原文见
    //   `_tmp/r68/base.md` 的 ③ 段），于是**换核永远落不了盘**（R61b 只在纯函数层验过这次序没被踩）。
    //   反过来：`setCore` 按**旧池**校验新核心集（新核在旧池里也立着）⇒ 通过；再写池时核心集已是新核。
    if (promotion.core.creedIds.length > 0 || promotedNew.length > 0) {
      next = setCore(next, promotion.core.entryIds, input.now, { creedIds: promotion.core.creedIds, source: 'creed-induction' });
    }
    if (state.poolChanged) next = setCreeds(next, state.pool, input.now, { source: 'creed-induction', pegIds });
    if (next !== state.store) {
      writeTopicStore(state.storeFile, next);
      state.store = next;
      wrote = true;
    }
  } catch (error) {
    push('计票', null, `落库抛错：${error instanceof Error ? error.message : String(error)}`, { error: true });
  }
  return wrote;
}
