/**
 * core/subconscious/sleep-settle.ts —— H92·sl「长睡眠结算」：清理 → 整理（三轮）→ 可读度推进
 *
 * ## 口径出处（不新造；本件不写判据）
 * `team/spec-memory-revision-01.md` §6（所有者原话照录）：「确认长睡眠之后，当天的记忆干两件事：
 * 清理和整理浓缩。可读度是重要指标。确信不可读的记忆删除。剩下的先整理，按照情景为单位优化记忆点。
 * 然后二轮优化，跨情景关联记忆点，产生第二层。第三层的记忆点不能说长就长了，得是多个关联性强的老资历
 * 可以浓缩成一个。」——本件把它排成**固定五步**，每一步的判据都在既有件里，**本件一条都不重写**：
 *
 * | 步 | 做什么 | 判据唯一份 |
 * |---|---|---|
 * | ① 清理 | 删「确信不可读」的意群／整句、沉无贡献的点（**三张清单逐条回交**） | `prune.ts:planPrune` ＋ `applyPrunePlan` |
 * | ② 整理一轮 | 按**情景**为单位切事件点（H168：起承合＋模板成句） | `event-points.ts:growSceneEvents` |
 * | ③ 整理二轮 | **跨情景**关联 ⇒ 第二层（概念点） | `layers.ts:growCrossSceneConcepts` |
 * | ④ 整理三层 | 多个**老资历**浓缩成一个承载点 | 本卡新件 `sleep-third-layer.ts` |
 * | ⑤ 可读度推进 | 遗忘推进（一次长睡眠＝一个时间单位）＋ 重算 `f` | `erode-settle.ts:settleDayBoundary`（内部 `driveDayBoundary`） |
 *
 * ## 结算轴：**睡眠**，不是日切（本卡判据③）
 * - 本件**不接受**「跨了几个日界」这个入参：日界数只在 `ingest.ts` 断情景（`dayBoundariesCrossed`）那一路还有用
 *   （那是判据②，不是结算轴），结算轴在这里由睡眠驱动。
 * - **「一次长睡眠＝一个时间单位」**（本计划 T1 第 2 条⑤的定法，不是本件自拟的数值）：
 *   `SLEEP_TIME_UNITS_PER_LONG_SLEEP = 1`；推进照旧交给 `settleDayBoundary`（`idle += units` 与 `f = 1 − 可读度`
 *   两处算式**一处都不复制**）。`settleDayBoundary` 的形参名叫 `dayBoundariesCrossed`，本件传的是**睡眠时间单位**，
 *   **口径以本段为准**（旧名不动、旧判据不改）。
 * - 没到长睡眠 ⇒ 五步**整段不发生**（步名照记 `skipped-not-long-sleep`），但仍做一次 **0 单位**结算：
 *   `f` 必须与台账一致（`assertErosionConsistentWithLedger` 是落盘前的硬断言），否则本轮激活过的意群
 *   会留一个陈旧的 `f`。
 *
 * ## 纪律
 * - **纯函数**：`(SubconsciousState, now, asleepSeconds, 注入参数) → (新状态, 读数)`；不读盘／不写盘／不读时钟／不取随机；
 * - **零数值**：段表、长睡眠判据、老资历判据、`minMembers` **一律注入**（缺／非法 ⇒ `sleep-rhythm.ts`／
 *   `sleep-third-layer.ts` 抛并点名）；本件只多一个常量 `1`，出处写在上一节；
 * - **不静默**：链路上任何一件抛，本件不 catch（写盘/断言失败由调用方看见）；
 * - **空集写空集**：每一步的读数都回交，没删／没长就写 `[]` 与 `0`，不省略键。
 *
 * ## 未做（如实申报）
 * - **睡眠状态不持久化**：`STATE_KEYS` 恰 4（`state-file.ts:64`）⇒「本次睡眠已过秒数／当前段」由调用方内存持有，
 *   重启即丢（H89 先例：当轮内存字段）。本件**不新增 schema 键**。
 * - **不判「她睡没睡」**：这里只回答「这一次睡眠**够不够长**」（`sleep-rhythm.ts:isLongSleep`）；
 *   档位／静默／唤醒词属觉醒度与 `reply.ts`（另一张卡 `cw`）。
 * - **睡眠中的情绪只滑向基线**不在本件：情绪漂移的既有缝是 `core/hibernate.ts` 的 `driftStep`（注入缝），
 *   本件不碰情绪、不产情绪（判据④由仪器走那条缝给读数）。
 */

import { settleDayBoundary } from './erode-settle.js';
import { growSceneEvents } from './event-points.js';
import { growCrossSceneConcepts } from './layers.js';
import {
  applyPrunePlan,
  planPrune,
  type ApplyPruneResult,
  type PrunePlan,
} from './prune.js';
import { makeSubconsciousState, type SubconsciousState } from './state-file.js';
import {
  assertAsleepSeconds,
  sleepRhythmOf,
  type SleepRhythmParams,
  type SleepSegment,
} from './sleep-rhythm.js';
import {
  assertThirdLayerParams,
  condenseThirdLayer,
  thirdLayerReadingOf,
  type ThirdLayerParams,
  type ThirdLayerReading,
} from './sleep-third-layer.js';
import {
  consolidateTopics,
  noopTopicSleepReading,
  type TopicSleepReading,
} from './topic-sleep.js';
import type { EventResultKind } from './event-points.js';
import type { Store } from './model.js';

/** 统一抛法（同仓风格：前缀标模块，不兜底）。 */
function fail(message: string): never {
  throw new Error(`[subconscious] ${message}`);
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * **一次长睡眠＝一个时间单位**（本计划 T1 第 2 条⑤的定法：`PLAN-run-mw1hrljj-vpir.md` §3 T1「以『一次长睡眠＝
 * 一个时间单位』推进」）。**不是**本件自拟的阈值：它只是「推进一格」的计量单位，具体「多长算长睡眠」仍由
 * `SleepRhythmParams.longSleepSeconds` 注入。
 */
export const SLEEP_TIME_UNITS_PER_LONG_SLEEP = 1;

/** 五步的**名字**（读数按此序回交；外部仪器据此对账，改次序要改这里）。 */
export const SLEEP_SETTLE_STEPS = Object.freeze([
  '清理',
  '整理一轮（按情景）',
  '整理二轮（跨情景）',
  '整理三层（老资历浓缩）',
  '可读度推进（一次长睡眠＝一个时间单位）',
] as const);
export type SleepSettleStepName = (typeof SLEEP_SETTLE_STEPS)[number];

/** 一步的读数：`applied`＝真跑了；`skipped-not-long-sleep`＝没到长睡眠，这一步整段没发生。 */
export interface SleepSettleStepRead {
  readonly step: SleepSettleStepName;
  readonly status: 'applied' | 'skipped-not-long-sleep';
  /** 一句话事实（空集写空集，不写「符合预期」这类结论）。 */
  readonly note: string;
}

/** 一份库的计数（判据①②的读数就是它前后两份）。 */
export interface SleepCounts {
  readonly details: number;
  readonly senseGroups: number;
  readonly scenes: number;
  readonly points: number;
  readonly sensePoints: number;
  readonly sentencePoints: number;
  readonly conceptPoints: number;
}

/** 注入的三格（段表＋长睡眠判据／老资历判据／`minMembers`）——**一个默认值都没有**。 */
export interface SleepSettleInject {
  readonly rhythm: SleepRhythmParams;
  readonly thirdLayer: ThirdLayerParams;
  /** 层点 id 前缀（可省；缺省沿用 `layers.ts:DEFAULT_LAYER_ID_PREFIX`）。 */
  readonly idPrefix?: string;
}

/** 一次长睡眠结算的入参（`state` 与 `now` 之外全部由调用方给）。 */
export interface SleepSettleRequest {
  readonly state: SubconsciousState;
  readonly now: number;
  /** 本次睡眠已过秒数（调用方给；本件不读钟、不知睡眠起点）。 */
  readonly asleepSeconds: number;
  readonly inject: SleepSettleInject;
}

/**
 * 一次结算的**读数**（不含 `Store`／`SubconsciousState`：回交进回合末读数与审计日志）。
 * 每步都留名；空集写空集。
 */
export interface SleepSettleReading {
  readonly asleepSeconds: number;
  readonly isLongSleep: boolean;
  readonly segment: SleepSegment;
  readonly longSleepSeconds: number;
  readonly steps: readonly SleepSettleStepRead[];
  readonly countsBefore: SleepCounts;
  readonly countsAfter: SleepCounts;
  /** ① 清理：三张清单**逐名单**回交（键为 `sentenceId@start` 的字面串）。 */
  readonly prune: {
    readonly deletedSenseGroups: readonly string[];
    readonly deletedDetailIds: readonly string[];
    readonly retiredPointIds: readonly string[];
    readonly deletedSenseGroupCount: number;
    readonly deletedDetailCount: number;
    readonly retiredPointCount: number;
  };
  /** ② 整理一轮／③ 二轮 的计数（判据在 `layers.ts`，这里只报数目）。 */
  readonly sameScene: { readonly decisionCount: number; readonly createdCount: number };
  readonly crossScene: { readonly createdCount: number; readonly boundCount: number; readonly linkedPairs: number };
  /** ④ 整理三层：承载点与判据挡掉的量。 */
  readonly thirdLayer: ThirdLayerReading;
  /**
   * 〔H173〕**整理话题**（合并／闭合／概念候选／弱话题标记；判据唯一份在 `topic-sleep.ts`）。
   * 未到长睡眠 ⇒ `noopTopicSleepReading`（条数原样、四张清单皆空）。
   */
  readonly topics: TopicSleepReading;
  /** ⑤ 可读度推进（时间单位数＝`SLEEP_TIME_UNITS_PER_LONG_SLEEP` 或 `0`）。 */
  readonly settle: {
    readonly timeUnits: number;
    readonly advancedSenseGroupCount: number;
    readonly previousSettledAt: number;
    readonly settledAt: number;
    readonly erodedChars: number;
    readonly atFloorCount: number;
  };
}

/** 一次结算的产物：**新状态**（可原样落盘）＋ 读数。 */
export interface SleepSettleResult {
  readonly state: SubconsciousState;
  readonly reading: SleepSettleReading;
}

function countsOf(store: Store): SleepCounts {
  let sensePoints = 0;
  let sentencePoints = 0;
  let conceptPoints = 0;
  for (const point of store.points) {
    if (point.level === 'sense') sensePoints += 1;
    else if (point.level === 'sentence') sentencePoints += 1;
    else conceptPoints += 1;
  }
  return Object.freeze({
    details: store.details.length,
    senseGroups: store.senseGroups.length,
    scenes: store.scenes.length,
    points: store.points.length,
    sensePoints,
    sentencePoints,
    conceptPoints,
  });
}

function assertInject(value: unknown): asserts value is SleepSettleInject {
  if (!isRecord(value)) fail(`缺注入：长睡眠结算参数须为对象：${JSON.stringify(value)}`);
  const keys = Object.keys(value).sort().join(',');
  const allowed = ['idPrefix,rhythm,thirdLayer', 'rhythm,thirdLayer'];
  if (!allowed.includes(keys)) fail(`长睡眠结算参数键须为 rhythm,thirdLayer[,idPrefix]：${keys}`);
  if (value.idPrefix !== undefined && (typeof value.idPrefix !== 'string' || value.idPrefix.length === 0)) {
    fail(`长睡眠结算参数.idPrefix 须为非空串：${JSON.stringify(value.idPrefix)}`);
  }
}

function planOf(plan: PrunePlan): SleepSettleReading['prune'] {
  return Object.freeze({
    deletedSenseGroups: Object.freeze(
      plan.deletedSenseGroups.map((ref) => `${ref.sentenceId}@${ref.start}`),
    ),
    deletedDetailIds: plan.deletedDetailIds,
    retiredPointIds: plan.retiredPointIds,
    deletedSenseGroupCount: plan.deletedSenseGroups.length,
    deletedDetailCount: plan.deletedDetailIds.length,
    retiredPointCount: plan.retiredPointIds.length,
  });
}

const emptySteps = (status: 'skipped-not-long-sleep'): readonly SleepSettleStepRead[] =>
  Object.freeze(
    SLEEP_SETTLE_STEPS.map((step) =>
      Object.freeze({ step, status, note: '本次睡眠未达长睡眠判据 ⇒ 该步整段不发生（不假装跑过）' }),
    ),
  );

/**
 * **长睡眠结算**（五步，见文件头表；纯函数）。
 *
 * - 未达长睡眠判据 ⇒ 五步全 `skipped-not-long-sleep`，只做一次 **0 单位**结算（`f` 与台账对齐）；
 * - 达到 ⇒ ①清理 ②一轮 ③二轮 ④三层 ⑤推进 `SLEEP_TIME_UNITS_PER_LONG_SLEEP` 个单位；
 * - 返回值里的 `state` 可直接原子落盘（`f`／台账／`settledAt` 都已装好）。
 */
export function settleSleep(request: SleepSettleRequest): SleepSettleResult {
  if (!isRecord(request)) fail(`长睡眠结算入参须为对象：${JSON.stringify(request)}`);
  const state = request.state;
  if (!isRecord(state)) fail(`长睡眠结算入参.state 须为对象：${JSON.stringify(state)}`);
  const now = request.now;
  if (typeof now !== 'number' || !Number.isFinite(now)) {
    fail(`长睡眠结算入参.now 须为有限数：${JSON.stringify(now)}`);
  }
  const asleepSeconds = assertAsleepSeconds(request.asleepSeconds, '长睡眠结算入参.asleepSeconds');
  assertInject(request.inject);
  assertThirdLayerParams(request.inject.thirdLayer);

  const rhythm = sleepRhythmOf(asleepSeconds, request.inject.rhythm);
  const countsBefore = countsOf(state.store);
  const storeBefore = state.store;

  // ── 未到长睡眠：五步不发生（但仍做 0 单位结算，保持 `f ≡ 1 − 可读度`） ────────
  if (!rhythm.longSleep) {
    const settled = settleDayBoundary(
      makeSubconsciousState({ schema: state.schema, store: storeBefore, readability: state.readability, settledAt: state.settledAt }),
      { now, dayBoundariesCrossed: 0, activatedThisRound: [] },
    );
    const emptyPrune = planOf({ deletedSenseGroups: [], deletedDetailIds: [], retiredPointIds: [] });
    return Object.freeze({
      state: settled.state,
      reading: Object.freeze({
        asleepSeconds,
        isLongSleep: false,
        segment: rhythm.segment,
        longSleepSeconds: rhythm.longSleepSeconds,
        steps: emptySteps('skipped-not-long-sleep'),
        countsBefore,
        countsAfter: countsOf(settled.state.store),
        prune: emptyPrune,
        sameScene: Object.freeze({ decisionCount: 0, createdCount: 0 }),
        crossScene: Object.freeze({ createdCount: 0, boundCount: 0, linkedPairs: 0 }),
        thirdLayer: Object.freeze({ condensed: Object.freeze([]), createdCount: 0, skipped: Object.freeze({
          conceptPointCount: 0, nonSeniorCount: 0, withoutTouchpointsCount: 0, candidateCount: 0,
          componentCount: 0, belowMinMembersComponents: 0, belowMinMembersPoints: 0, alreadyCarriedGroups: 0,
        }) }),
        // 〔H173〕未到长睡眠 ⇒ 话题一条不动（只如实报当前条数，不做判）。
        topics: noopTopicSleepReading(settled.state.store),
        settle: Object.freeze({
          timeUnits: 0,
          advancedSenseGroupCount: settled.advancedKeys.length,
          previousSettledAt: settled.previousSettledAt,
          settledAt: settled.settledAt,
          erodedChars: settled.totals.erodedChars,
          atFloorCount: settled.totals.atFloorCount,
        }),
      }),
    });
  }

  // ── ① 清理（判据唯一份在 `prune.ts`；本件只执行并回交三张清单） ──────────────
  const prunePlan: PrunePlan = planPrune(storeBefore, state.readability);
  const pruned: ApplyPruneResult = applyPrunePlan(storeBefore, state.readability, prunePlan);
  let store: Store = pruned.store;
  const pruneRead = planOf(prunePlan);

  // ── ② 整理一轮：按情景为单位切事件点（`event-points.ts` 判据，不重写） ──────────
  const sameScene = growSceneEvents(store, {
    now,
    ...(request.inject.idPrefix === undefined ? {} : { idPrefix: request.inject.idPrefix }),
  });
  store = sameScene.store;

  // ── ③ 整理二轮：跨情景关联 ⇒ 第二层（概念点） ────────────────────────────────
  const crossScene = growCrossSceneConcepts(store, {
    now,
    ...(request.inject.idPrefix === undefined ? {} : { idPrefix: request.inject.idPrefix }),
  });
  store = crossScene.store;

  // ── ④ 整理三层：多个关联性强的老资历 ⇒ 浓缩成一个承载点 ──────────────────────
  const third = condenseThirdLayer(store, request.inject.thirdLayer);
  store = third.store;
  const thirdRead = thirdLayerReadingOf(third);

  // ── 〔H173〕整理话题：合并／闭合／概念候选／弱话题标记（判据唯一份在 `topic-sleep.ts`） ──
  // 结果类型不重算事件层：直接吃第②步「整理一轮」的现成读数 `decisions`（`pointId → result`）。
  const resultByEventPointId = new Map<string, EventResultKind>();
  for (const decision of sameScene.decisions) resultByEventPointId.set(decision.pointId, decision.result);
  const topicSleep = consolidateTopics(store, { resultByEventPointId });
  store = topicSleep.store;

  // ── ⑤ 可读度推进（一次长睡眠＝一个时间单位；算式全在 `settleDayBoundary`） ────
  const settled = settleDayBoundary(
    makeSubconsciousState({ schema: state.schema, store, readability: state.readability, settledAt: state.settledAt }),
    { now, dayBoundariesCrossed: SLEEP_TIME_UNITS_PER_LONG_SLEEP, activatedThisRound: [] },
  );

  const steps: readonly SleepSettleStepRead[] = Object.freeze([
    Object.freeze({
      step: SLEEP_SETTLE_STEPS[0],
      status: 'applied' as const,
      note: `删意群 ${pruneRead.deletedSenseGroupCount}／删整句 ${pruneRead.deletedDetailCount}／沉点 ${pruneRead.retiredPointCount}`,
    }),
    Object.freeze({
      step: SLEEP_SETTLE_STEPS[1],
      status: 'applied' as const,
      note: `事件读数 ${sameScene.decisions.length} 条；新长事件点 ${sameScene.created.length}（退役旧整句点 ${sameScene.retiredLegacyPointIds.length}）`,
    }),
    Object.freeze({
      step: SLEEP_SETTLE_STEPS[2],
      status: 'applied' as const,
      note: `关联对 ${crossScene.skipped.linkedPairs}；新长概念点 ${crossScene.created.length}；绑进既有 ${crossScene.decisions.filter((d) => d.reason === 'bound-to-existing').length}`,
    }),
    Object.freeze({
      step: SLEEP_SETTLE_STEPS[3],
      status: 'applied' as const,
      note: `承载组 ${thirdRead.condensed.length}（新建 ${thirdRead.createdCount}）；候选 ${thirdRead.skipped.candidateCount}；不足 minMembers 的组 ${thirdRead.skipped.belowMinMembersComponents}`,
    }),
    Object.freeze({
      step: SLEEP_SETTLE_STEPS[4],
      status: 'applied' as const,
      note: `时间单位 ${SLEEP_TIME_UNITS_PER_LONG_SLEEP}；推进 ${settled.advancedKeys.length} 条意群的 idle；结算 f（▓ ${settled.totals.erodedChars} 字，到底 ${settled.totals.atFloorCount} 条）`,
    }),
  ]);

  return Object.freeze({
    state: settled.state,
    reading: Object.freeze({
      asleepSeconds,
      isLongSleep: true,
      segment: rhythm.segment,
      longSleepSeconds: rhythm.longSleepSeconds,
      steps,
      countsBefore,
      countsAfter: countsOf(settled.state.store),
      prune: pruneRead,
      sameScene: Object.freeze({ decisionCount: sameScene.decisions.length, createdCount: sameScene.created.length }),
      crossScene: Object.freeze({
        createdCount: crossScene.created.length,
        boundCount: crossScene.decisions.filter((decision) => decision.reason === 'bound-to-existing').length,
        linkedPairs: crossScene.skipped.linkedPairs,
      }),
      thirdLayer: thirdRead,
      topics: topicSleep.reading,
      settle: Object.freeze({
        timeUnits: SLEEP_TIME_UNITS_PER_LONG_SLEEP,
        advancedSenseGroupCount: settled.advancedKeys.length,
        previousSettledAt: settled.previousSettledAt,
        settledAt: settled.settledAt,
        erodedChars: settled.totals.erodedChars,
        atFloorCount: settled.totals.atFloorCount,
      }),
    }),
  });
}
