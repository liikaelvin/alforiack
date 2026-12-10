/**
 * core/subconscious/sleep-third-layer.ts —— H92·sl「整理·第三层」：多个**关联性强的老资历**浓缩成一个
 *
 * ## 口径出处（不新造）
 * - `team/spec-memory-revision-01.md` §6.2 第三行：「**三层**：**不能想说长就长**：必须是
 *   **多个关联性强的老资历**，才能**浓缩成一个**。」§7 所有者原话：「第三层的记忆点不能说长就长了，
 *   得是多个关联性强的老资历可以浓缩成一个。」
 * - 「合并文本＝原文按出现顺序拼接、不重写、不生成」：`team/memory-v2-structure.md` §十二.2
 *   ⇒ 直接复用 `layers.ts:mergeTextInAppearanceOrder`（唯一实现，本件不复制）。
 * - 「关联性强」的字面判据：复用 `layers.ts:touchpointLinked`（触点说法互为子串）；
 *   新点触点集＝成员触点并集（`layers.ts:unionTouchpoints`）。**不新写相似度／词干化／同义词表**。
 *
 * ## 「老资历」与「多个」的数值线**文档未载**（必注入，缺即抛）
 * - 设计件只给定性（「老」「多个关联性强」「浓缩成一个」），**没有任何数字**；
 *   `spec-memory-revision-01.md` §6 也没给「看见多少次算老」「几个算多个」。
 *   ⇒ 本件只认注入：`minSeenCount`（老资历：点被看见次数下界）与 `minMembers`（一组至少几个）。
 *   缺项／非法（含 `minMembers < 2`）⇒ 抛并点名（体例同 `sleep-rhythm.ts` 的待定登记）。
 *
 * ## 做法（纯函数；只新建「承载点」，**不删任何点**）
 * 1. 候选＝`level === 'concept'` 且 `seenCount ≥ minSeenCount` 的点（「老资历」）；
 * 2. 候选之间按 `touchpointLinked` 连边 ⇒ **连通分量**（顺序＝`Store.points` 出现序，不排序）；
 * 3. 分量成员数 ≥ `minMembers` ⇒ **浓缩成一个承载点**：
 *    - 绑定＝成员（概念点）各自绑的**整句层点**之并（出现序去重）——层约束仍是「概念只绑整句」（`assertLayerBindings`）；
 *    - 文本＝这些整句层点原文按出现序**机械拼接**（`mergeTextInAppearanceOrder`，不生成）；
 *    - 触点＝成员触点并集（`unionTouchpoints`）；
 *    - id＝`layerPointIdOf('concept', 整句层成员)`（由成员决定 ⇒ 幂等）；
 *    - 该 id 已在库 ⇒ 结局 `exists`（**不新建**，幂等）。
 *
 * ## 未做（如实申报；见报告「本条未做的」）
 * - **成员点不删**：「浓缩成一个」在本仓落成**一个承载点**，不删成员。理由两条，都不属本件可自裁：
 *   ① 仓内只有三层（`layers.ts:LAYER_LEVELS`），`assertLayerBindings` 只许「概念绑整句」⇒ 造不出第四层；
 *   ② 判据①要求「一次长睡眠后概念数**不变或上升**」，删成员会把概念数拉低。
 *   **删除语义属所有者裁定**（本件不自证「无损失」）。
 * - **不搬计数**：承载点 `hitCount/seenCount` 从 `0` 起、`lastLitAt = null`（没有「搬多少」的依据）；
 *   副作用：它是「老资历」的反面，下次睡眠**不会**被再浓缩一次（本件不当成缺陷，如实登记）。
 * - **组大小恰 2 时多半是空操作**：二轮的「对点」id 也是 `layerPointIdOf('concept', 那两位整句点)`，
 *   两者同 id ⇒ `exists` ⇒ 不新建。第三层真正起作用的场景是 **≥ 3 个成员**。
 */

import {
  DEFAULT_LAYER_ID_PREFIX,
  layerPointIdOf,
  mergeTextInAppearanceOrder,
  touchpointLinked,
  unionTouchpoints,
} from './layers.js';
import { assertStore, makeMemoryPoint, type MemoryPoint, type Store } from './model.js';

/** 统一抛法（同仓风格：前缀标模块，不兜底）。 */
function fail(message: string): never {
  throw new Error(`[subconscious] ${message}`);
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** 第三层的两条待定线（**只有 id／原因／出处／注入形式，一个数值都不落**）。 */
export interface ThirdLayerPendingSpec {
  readonly id: string;
  readonly name: string;
  readonly reason: string;
  readonly source: string;
  readonly injectedAs: string;
}

export const THIRD_LAYER_PENDING: readonly ThirdLayerPendingSpec[] = Object.freeze([
  {
    id: 'sleep.third_layer_seniority',
    name: '「老资历」的判据',
    reason: '设计件只给定性（「老资历」），**没有任何次数／时长线**；本件不发明「看见几次算老」',
    source: 'team/spec-memory-revision-01.md §6.2（三层）／§7 所有者原话',
    injectedAs: 'ThirdLayerParams.minSeenCount（非负整数）',
  },
  {
    id: 'sleep.third_layer_min_members',
    name: '「多个」的下界（一组至少几个）',
    reason: '「多个」未落数；且少于 2 个不成「多个」⇒ 注入值必须 ≥ 2',
    source: 'team/spec-memory-revision-01.md §6.2（三层）',
    injectedAs: 'ThirdLayerParams.minMembers（≥ 2 的整数）',
  },
]);

export const THIRD_LAYER_PENDING_IDS: readonly string[] = THIRD_LAYER_PENDING.map((spec) => spec.id);

/** 第三层浓缩的注入参数（两格都必填，缺 ⇒ 抛）。 */
export interface ThirdLayerParams {
  /** 「老资历」：点的 `seenCount` 下界（含）。 */
  readonly minSeenCount: number;
  /** 「多个」：一组至少几个老资历才允许浓缩成一个（≥ 2）。 */
  readonly minMembers: number;
}

/** 断言注入参数；缺／非法 ⇒ 抛并**点名是哪一格**（先点名，再查多键）。 */
export function assertThirdLayerParams(value: unknown): asserts value is ThirdLayerParams {
  if (!isRecord(value)) {
    fail(`缺注入：第三层浓缩参数（${THIRD_LAYER_PENDING_IDS.join(' / ')}）须为对象：${JSON.stringify(value)}`);
  }
  if (value.minSeenCount === undefined) {
    fail(`缺注入：老资历判据（${THIRD_LAYER_PENDING[0]?.id}）——minSeenCount 缺 ⇒ 判不了哪些点算老资历（不补默认值）`);
  }
  if (value.minMembers === undefined) {
    fail(`缺注入：多个的下界（${THIRD_LAYER_PENDING[1]?.id}）——minMembers 缺 ⇒ 判不了几个才算「多个」`);
  }
  const keys = Object.keys(value).sort().join(',');
  if (keys !== 'minMembers,minSeenCount') fail(`第三层浓缩参数键须恰为 minSeenCount,minMembers：${keys}`);
  const minSeenCount = value.minSeenCount;
  if (typeof minSeenCount !== 'number' || !Number.isInteger(minSeenCount)) {
    fail(`缺注入：老资历判据 ${THIRD_LAYER_PENDING[0]?.id}：minSeenCount 须为整数：${JSON.stringify(minSeenCount)}`);
  }
  if (minSeenCount < 0) fail(`老资历判据 minSeenCount 须为非负整数：${minSeenCount}`);
  const minMembers = value.minMembers;
  if (typeof minMembers !== 'number' || !Number.isInteger(minMembers)) {
    fail(`缺注入：多个的下界 ${THIRD_LAYER_PENDING[1]?.id}：minMembers 须为整数：${JSON.stringify(minMembers)}`);
  }
  if (minMembers < 2) {
    fail(`多个的下界 minMembers 须 ≥ 2（少于 2 个不成「多个」；不夹取、不放行）：${minMembers}`);
  }
}

/** 一个被浓缩出来的承载点的读数（外部仪器可用成员与原文独立复算）。 */
export interface ThirdLayerCondenseRead {
  /** 参与这一组的老资历概念点（顺序＝`Store.points` 出现序）。 */
  readonly memberPointIds: readonly string[];
  /** 承载点 id（`layerPointIdOf('concept', 整句层成员)` 派生；`exists` 时是库里真有的那个）。 */
  readonly carrierPointId: string;
  readonly created: boolean;
  readonly reason: 'created' | 'exists';
  /** 承载点文本（＝整句层成员原文按出现序拼接；逐字可复算）。 */
  readonly text: string;
  /** 承载点触点集（＝成员触点并集）。 */
  readonly touchpoints: readonly string[];
  /** 承载点绑的整句层点（出现序、去重）。 */
  readonly sentenceMemberIds: readonly string[];
}

/** 过关前被挡掉多少（只计数，不逐条留痕：量级是概念点数的平方）。 */
export interface ThirdLayerSkipped {
  readonly conceptPointCount: number;
  readonly nonSeniorCount: number;
  readonly withoutTouchpointsCount: number;
  readonly candidateCount: number;
  readonly componentCount: number;
  readonly belowMinMembersComponents: number;
  readonly belowMinMembersPoints: number;
  readonly alreadyCarriedGroups: number;
}

/** 一次浓缩的结果（**新 `Store`**；入参一个字段都不改）。 */
export interface ThirdLayerResult {
  readonly store: Store;
  readonly condensed: readonly ThirdLayerCondenseRead[];
  readonly skipped: ThirdLayerSkipped;
}

/** 一个点绑的**点** id（只取 `{pointId}` 那支；顺序＝绑定序）。 */
function memberIdsOf(point: MemoryPoint): readonly string[] {
  const ids: string[] = [];
  for (const binding of point.bindings) {
    if ('pointId' in binding && !ids.includes(binding.pointId)) ids.push(binding.pointId);
  }
  return ids;
}

/** 按 `Store.points` 出现序去重合并若干 id 列表。 */
function unionInAppearanceOrder(store: Store, idLists: readonly (readonly string[])[]): readonly string[] {
  const order = new Map<string, number>();
  store.points.forEach((point, index) => order.set(point.id, index));
  const seen = new Set<string>();
  const out: string[] = [];
  for (const list of idLists) {
    for (const id of list) {
      if (seen.has(id)) continue;
      const index = order.get(id);
      if (index === undefined) fail(`第三层浓缩遇到库外点 id（悬空绑定，不猜）：${JSON.stringify(id)}`);
      seen.add(id);
      out.push(id);
    }
  }
  // 出现序：`Store.points` 的顺序是唯一依据（不按分数、不按文本）
  return Object.freeze([...out].sort((left, right) => (order.get(left) as number) - (order.get(right) as number)));
}

/**
 * **第三层：多个关联性强的老资历 ⇒ 浓缩成一个承载点**（纯函数；只新建承载点，不删任何点）。
 *
 * 判据与做法逐条见文件头；`minSeenCount`／`minMembers` 只认注入（缺 ⇒ 抛）。
 */
export function condenseThirdLayer(store: Store, params: ThirdLayerParams): ThirdLayerResult {
  assertStore(store);
  assertThirdLayerParams(params);
  const prefix = DEFAULT_LAYER_ID_PREFIX;

  // ① 候选：概念层的「老资历」
  const concepts = store.points.filter((point) => point.level === 'concept');
  const senior = concepts.filter((point) => point.seenCount >= params.minSeenCount);
  const withoutTouchpoints = senior.filter((point) => point.touchpoints.length === 0);
  const candidates = senior.filter((point) => point.touchpoints.length > 0);

  // ② 连通分量（出现序；`touchpointLinked` 是唯一关联判据）
  const seen = new Set<string>();
  const components: MemoryPoint[][] = [];
  for (const point of candidates) {
    if (seen.has(point.id)) continue;
    const stack: MemoryPoint[] = [point];
    const component: MemoryPoint[] = [];
    seen.add(point.id);
    while (stack.length > 0) {
      const current = stack.pop() as MemoryPoint;
      component.push(current);
      for (const other of candidates) {
        if (seen.has(other.id)) continue;
        if (!touchpointLinked(current, other)) continue;
        seen.add(other.id);
        stack.push(other);
      }
    }
    components.push(component);
  }

  // ③ 分量大小过关 ⇒ 浓缩成一个承载点（id 由整句层成员决定 ⇒ 幂等）
  const byId = new Map<string, MemoryPoint>();
  for (const point of store.points) byId.set(point.id, point);
  const added: MemoryPoint[] = [];
  const condensed: ThirdLayerCondenseRead[] = [];
  let belowMinMembersComponents = 0;
  let belowMinMembersPoints = 0;
  let alreadyCarriedGroups = 0;
  for (const component of components) {
    if (component.length < params.minMembers) {
      belowMinMembersComponents += 1;
      belowMinMembersPoints += component.length;
      continue;
    }
    const sentenceMemberIds = unionInAppearanceOrder(
      store,
      component.map((member) => memberIdsOf(member)),
    );
    if (sentenceMemberIds.length === 0) fail(`第三层浓缩的成员点没有任何整句层绑定：${JSON.stringify(component.map((m) => m.id))}`);
    for (const id of sentenceMemberIds) {
      const target = byId.get(id);
      if (target === undefined) fail(`第三层浓缩的绑定悬空：${JSON.stringify(id)}`);
      if (target.level !== 'sentence') {
        fail(`第三层承载点只许绑整句层（${id} 是 ${target.level} 层）——层约束不由本件放宽`);
      }
    }
    const contactPoints = unionTouchpoints(component);
    const text = mergeTextInAppearanceOrder(store, sentenceMemberIds);
    const carrierPointId = layerPointIdOf('concept', sentenceMemberIds, prefix);
    const read = {
      memberPointIds: Object.freeze(component.map((member) => member.id)),
      carrierPointId,
      text,
      touchpoints: contactPoints,
      sentenceMemberIds,
    };
    if (byId.has(carrierPointId)) {
      alreadyCarriedGroups += 1;
      condensed.push(Object.freeze({ ...read, created: false, reason: 'exists' as const }));
      continue;
    }
    const carrier = makeMemoryPoint({
      id: carrierPointId,
      text,
      level: 'concept',
      touchpoints: contactPoints,
      bindings: Object.freeze(sentenceMemberIds.map((id) => Object.freeze({ pointId: id }))),
      // 不搬计数（无依据）：新点从 0／0 起、未点亮
      hitCount: 0,
      seenCount: 0,
      lastLitAt: null,
    });
    byId.set(carrier.id, carrier);
    added.push(carrier);
    condensed.push(Object.freeze({ ...read, created: true, reason: 'created' as const }));
  }

  const next: Store = Object.freeze({
    details: store.details,
    senseGroups: store.senseGroups,
    points: Object.freeze([...store.points, ...added]),
    scenes: store.scenes,
    // 〔H172·tp〕话题是 Store 的第五个集合：非规范构造点必须原样带回（否则静默抹掉话题）。
    topics: store.topics,
  });
  assertStore(next);
  return Object.freeze({
    store: next,
    condensed: Object.freeze(condensed),
    skipped: Object.freeze({
      conceptPointCount: concepts.length,
      nonSeniorCount: concepts.length - senior.length,
      withoutTouchpointsCount: withoutTouchpoints.length,
      candidateCount: candidates.length,
      componentCount: components.length,
      belowMinMembersComponents,
      belowMinMembersPoints,
      alreadyCarriedGroups,
    }),
  });
}

/** 第三层结果的紧凑读数（写进 `sleep-settle` 与回合末读数；不含整份 `Store`）。 */
export interface ThirdLayerReading {
  readonly condensed: readonly ThirdLayerCondenseRead[];
  readonly createdCount: number;
  readonly skipped: ThirdLayerSkipped;
}

/** 由结果取紧凑读数（唯一一处换算，避免调用方各写一套）。 */
export function thirdLayerReadingOf(result: ThirdLayerResult): ThirdLayerReading {
  return Object.freeze({
    condensed: result.condensed,
    createdCount: result.condensed.filter((read) => read.created).length,
    skipped: result.skipped,
  });
}
