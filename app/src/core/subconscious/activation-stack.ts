/**
 * core/subconscious/activation-stack.ts —— **激活＝叠加一条新细节（永不回拨）**
 *
 * ## 出处（逐条照 `team/spec-forgetting.md` §4）
 * - `:45`「**`m` 永不回拨**——一条细节写下后只会越来越模糊」；
 * - `:46`「激活 ⇒ **新增一条细节 ＋ 绑到同一个点**，**不修改旧细节的 `m`**」；
 * - `:47`「点的『覆盖』＝ 它绑着的**可读细节的并集**——旧的烂了新的补上」；
 * - `:51`「反复提一件事，原句照样烂，只是这件事有了别的说法」。
 *
 * ## 本件做的恰是什么
 * 1. 新细节走既有 `makeDetail`（`./model.ts:221`）校验，再 `storeAddDetail`（`:456`）入 `Store`；
 * 2. 把 `{ detailId }` 追加进目标点的 `bindings`——点用既有 `makeMemoryPoint`（`:334`）重建，
 *    再 `assertStore`（`:425`）整体复验（仓里**没有**「替换点」的导出，故此处构造新 `Store` 后立即断言形状，
 *    不改 `model.ts` 一行）；
 * 3. `m` **不落盘**（`Detail` 没有 `m` 字段）⇒「不回拨」只能以「旧细节的 `m` 重算前后相等」证：
 *    旧载荷表按引用原样带回，`retentionOf` 逐条复算，`before === after` 逐条断言。
 *
 * ## 诚实边界（不写成「无损失」）
 * - 「`m` 重算相等」是**必要条件**，不是充分证明：它只证明本函数没把新输入喂进旧细节的算式；
 *   「旧细节逐字段不变」由 `unchangedDetailIds`（新旧 `Store` 逐条比对）另行断言。
 * - 覆盖读数里的「可读」**复用既有定义** `readStateOfText`（`./read-state.ts`，以字为准：
 *   一个可读字都没有＝读不出）；本件**不设新阈值**。
 * - 本件**不接产品链**：不碰 `erode-settle.ts`／`turn-write.ts`／`due-settlement.ts`／`pipeline.ts`。
 */

import type { RetentionParams } from '../numeric/retention-curve.js';
import { retentionOf } from '../numeric/retention-curve.js';
import type { DetailForgettingPayload } from './detail-forgetting-payload.js';
import {
  assertStore,
  makeMemoryPoint,
  storeAddDetail,
  type Detail,
  type MemoryBinding,
  type MemoryPoint,
  type Store,
} from './model.js';
import { readStateOfText } from './read-state.js';

/** 统一抛法（同仓 subconscious 风格）。 */
function fail(message: string): never {
  throw new Error(`[subconscious] ${message}`);
}

const isDetailBinding = (binding: MemoryBinding): binding is { readonly detailId: string } => 'detailId' in binding;

/** 一个点绑着的细节的可读数（spec `:47`「覆盖＝可读细节的并集」）。 */
export interface Coverage {
  /** 绑着的细节条数。 */
  readonly total: number;
  /** 其中「不是读不出」的条数（`readStateOfText(原文) !== 'unreadable'`）。 */
  readonly readable: number;
  /** 其中「读不出」的条数。 */
  readonly unreadable: number;
  /** 绑着的细节 id（按 `bindings` 顺序）。 */
  readonly detailIds: readonly string[];
}

function findPoint(store: Store, pointId: string): MemoryPoint {
  const point = store.points.find((item) => item.id === pointId);
  if (point === undefined) fail(`记忆点 id 不存在：${JSON.stringify(pointId)}`);
  return point;
}

/**
 * 一个点当前的覆盖读数。
 * - 绑到**细节**（`{ detailId }`）的算作覆盖；绑到**下层点**（`{ pointId }`）的不在此计数（那是下层的事）；
 * - 「可读」按**原文**判（`readStateOfText`）——细节的原文不因侵蚀而改写（侵蚀只产出 `▓` 文本，不改 `Detail.text`）；
 * - 细节 id 在 `Store.details` 里找不到 ⇒ 抛（不静默当成不可读）。
 */
export function coverageOf(store: Store, pointId: string): Coverage {
  assertStore(store);
  const point = findPoint(store, pointId);
  const detailIds: string[] = [];
  let readable = 0;
  for (const binding of point.bindings) {
    if (!isDetailBinding(binding)) continue;
    const detail = store.details.find((item) => item.id === binding.detailId);
    if (detail === undefined) fail(`点 ${pointId} 绑着的细节不在 Store 里：${JSON.stringify(binding.detailId)}`);
    detailIds.push(detail.id);
    if (readStateOfText(detail.text) !== 'unreadable') readable += 1;
  }
  return Object.freeze({
    total: detailIds.length,
    readable,
    unreadable: detailIds.length - readable,
    detailIds: Object.freeze(detailIds),
  });
}

/**
 * 〔H170〕**被覆盖细节的名册**：被 **≥1 个记忆点**以 `{ detailId }` 直接绑定的细节 id 集合。
 *
 * 这是所有者裁定②的「被覆盖」定义在本仓的**唯一落地读法**（`core/numeric/retention-curve.ts:COVER_FLOOR_RULING`）：
 * `L = 被覆盖 ? coveredFloor : uncoveredFloor`。点被撤除／消散 ⇒ 该细节不在名册里 ⇒ 下界回到 `uncoveredFloor`
 * （每次现算、**不缓存**，这正是「点撤除即回落」的前提）。
 * 绑到下层点（`{ pointId }`）的**不计**：覆盖只认直接把这条细节绑住的点。
 */
export function coveredDetailIdsOf(store: Store): ReadonlySet<string> {
  assertStore(store);
  const covered = new Set<string>();
  for (const point of store.points) {
    for (const binding of point.bindings) {
      if (isDetailBinding(binding)) covered.add(binding.detailId);
    }
  }
  return covered;
}

/** 一次激活叠加的入参。 */
export interface ActivationStackInput {
  /** 激活前的 `Store`（**不被修改**）。 */
  readonly store: Store;
  /** 要绑到的记忆点（同一个点）。 */
  readonly pointId: string;
  /** 新增的那条细节（原文；`m` 不落盘）。 */
  readonly detail: Detail;
  /** 新细节自己的遗忘载荷（`payload.detailId` 必须等于 `detail.id`）。 */
  readonly payload: DetailForgettingPayload;
  /** **旧细节的载荷表**（只读传入；本件按引用原样带回，绝不改）。 */
  readonly previousPayloads: readonly DetailForgettingPayload[];
  /** 曲线参数（调用方注入；见 `core/numeric/retention-curve.ts` 的登记表）。 */
  readonly params: RetentionParams;
  /** 取某条细节的龄期（秒；由调用方给时钟，本件不读时钟）。 */
  readonly elapsedSecondsOf: (detailId: string) => number;
}

/** 一次激活叠加的结果（冻结；`mBefore`／`mAfter` 是**旧细节**的重算读数）。 */
export interface ActivationStack {
  /** 叠加后的新 `Store`（入参 `store` 不动）。 */
  readonly store: Store;
  /** 新追加的绑定。 */
  readonly binding: MemoryBinding;
  /** 旧载荷表（**原引用**带回——引用相同即证明本件没重建/改写它）。 */
  readonly previousPayloads: readonly DetailForgettingPayload[];
  /** 激活前后的覆盖读数。 */
  readonly coverageBefore: Coverage;
  readonly coverageAfter: Coverage;
  /** 除新细节外、逐字段与旧 `Store` 相同的细节 id（旧细节不变的名册）。 */
  readonly unchangedDetailIds: readonly string[];
  /** 旧细节的 `m`（激活前重算）。 */
  readonly mBefore: Readonly<Record<string, number>>;
  /** 旧细节的 `m`（激活后、用同一份旧载荷表再算一次）。 */
  readonly mAfter: Readonly<Record<string, number>>;
}

/** 逐字段比对两条细节（键齐、值逐项相同；`emotionTags` 按数组逐项）。 */
function sameDetail(left: Detail, right: Detail): boolean {
  if (left.id !== right.id || left.text !== right.text || left.t !== right.t || left.speaker !== right.speaker) return false;
  const leftGroups = left.senseGroupIds.join('\u0000');
  const rightGroups = right.senseGroupIds.join('\u0000');
  if (leftGroups !== rightGroups) return false;
  const leftTags = (left.emotionTags ?? []).join('\u0000');
  const rightTags = (right.emotionTags ?? []).join('\u0000');
  return leftTags === rightTags;
}

/**
 * **激活＝新增一条细节 ＋ 绑到同一个点**（spec §4）。
 *
 * 前置（任一不满足 ⇒ 抛，不兜底）：
 * - 目标点存在；
 * - `detail.id` 不在 `Store.details` 里（**撞库即抛**，不覆盖）；
 * - `payload.detailId === detail.id`；`previousPayloads` 里不得有新细节（新细节不是「旧载荷」）；
 * - 该点还没绑过这条细节（重复绑定即抛）。
 *
 * 结果里断言（不满足 ⇒ 抛）：
 * - 除新细节外，所有旧细节**逐字段不变**（`unchangedDetailIds` 列名册）；
 * - 旧细节的 `m` 重算前后**相等**（`mBefore[id] === mAfter[id]`）——spec `:45`「永不回拨」；
 * - 点的**覆盖数**按可读细节条数恰好 +1（新细节原文有可读字时）。
 */
export function appendActivationDetail(input: ActivationStackInput): ActivationStack {
  const { store, pointId, detail, payload, previousPayloads, params, elapsedSecondsOf } = input;
  assertStore(store);

  if (payload.detailId !== detail.id) {
    fail(`载荷与细节不是同一条（payload.detailId=${JSON.stringify(payload.detailId)} detail.id=${JSON.stringify(detail.id)}）`);
  }
  if (store.details.some((item) => item.id === detail.id)) fail(`细节 id 撞库（不覆盖）：${JSON.stringify(detail.id)}`);
  if (previousPayloads.some((item) => item.detailId === detail.id)) {
    fail(`新细节不得出现在旧载荷表里（那是旧细节的 m 来源）：${JSON.stringify(detail.id)}`);
  }
  const target = findPoint(store, pointId);
  if (target.bindings.some((binding) => isDetailBinding(binding) && binding.detailId === detail.id)) {
    fail(`点 ${pointId} 已绑过这条细节（不重复绑）：${JSON.stringify(detail.id)}`);
  }

  const coverageBefore = coverageOf(store, pointId);
  const detailsBefore = store.details;
  /** 旧载荷的**引用快照**（进入时的每一项；末尾用它证明「原样带回」，引用相等才算没重建）。 */
  const payloadRefs = previousPayloads.map((item) => item);
  const payloadsFrozen = payloadRefs.every((item) => Object.isFrozen(item));
  if (!payloadsFrozen) fail('旧载荷表含未冻结项：本件要求载荷由 makeDetailForgettingPayload 构造（冻结副本）');

  // 旧细节的 m（激活前）：逐条用「旧载荷表 + 调用方给的龄期」重算
  // 〔H170〕覆盖事实按入参 `store` 现算（旧细节的绑定在本函数里不变 ⇒ 前/后同值，见下方相等断言）。
  const coveredIds = coveredDetailIdsOf(store);
  const mBefore: Record<string, number> = {};
  const oldDetailIds: string[] = [];
  for (const binding of target.bindings) {
    if (!isDetailBinding(binding)) continue;
    oldDetailIds.push(binding.detailId);
  }
  for (const detailId of oldDetailIds) {
    const oldPayload = previousPayloads.find((item) => item.detailId === detailId);
    if (oldPayload === undefined) {
      fail(`点 ${pointId} 绑着的旧细节 ${JSON.stringify(detailId)} 没有旧载荷 ⇒ 不能重算 m（不默认补、不跳过）`);
    }
    mBefore[detailId] = retentionOf({
      params, payload: oldPayload, elapsedSeconds: elapsedSecondsOf(detailId), covered: coveredIds.has(detailId),
    }).m;
  }

  // 1) 新细节入库
  const withDetail = storeAddDetail(store, detail);

  // 2) 目标点追加绑定（仓里没有「替换点」的导出 ⇒ 重建点 + 整 Store 复验形状）
  const binding: MemoryBinding = Object.freeze({ detailId: detail.id });
  const points = withDetail.points.map((point) =>
    point.id === pointId ? makeMemoryPoint({ ...point, bindings: [...point.bindings, binding] }) : point,
  );
  const nextStore: Store = Object.freeze({
    details: withDetail.details,
    senseGroups: withDetail.senseGroups,
    points: Object.freeze(points),
    scenes: withDetail.scenes,
    // 〔H172·tp〕话题是 Store 的第五个集合：非规范构造点必须原样带回（否则静默抹掉话题）。
    topics: withDetail.topics,
  });
  assertStore(nextStore);

  // 3) 旧细节逐字段不变（名册）
  const unchangedDetailIds: string[] = [];
  for (const before of detailsBefore) {
    const after = nextStore.details.find((item) => item.id === before.id);
    if (after === undefined) fail(`旧细节在叠加后消失：${JSON.stringify(before.id)}`);
    if (!sameDetail(before, after)) fail(`旧细节被改动（叠加不许改旧细节）：${JSON.stringify(before.id)}`);
    unchangedDetailIds.push(before.id);
  }

  // 4) 旧细节的 m 重算（用同一份旧载荷表 —— 若本函数动过载荷，这里就会不等）
  const mAfter: Record<string, number> = {};
  for (const detailId of oldDetailIds) {
    const oldPayload = previousPayloads.find((item) => item.detailId === detailId);
    if (oldPayload === undefined) fail(`旧载荷在叠加后消失：${JSON.stringify(detailId)}`);
    const recomputed = retentionOf({
      params, payload: oldPayload, elapsedSeconds: elapsedSecondsOf(detailId), covered: coveredIds.has(detailId),
    }).m;
    if (recomputed !== mBefore[detailId]) {
      fail(`旧细节的 m 变了（永不回拨）：${detailId} ${String(mBefore[detailId])} → ${String(recomputed)}`);
    }
    mAfter[detailId] = recomputed;
  }
  const sameTable = previousPayloads.every((item, index) => payloadRefs[index] === item);
  if (!sameTable) fail('旧载荷表被重建（引用变了）：本件只许原样带回');

  // 5) 覆盖数：新细节原文有可读字 ⇒ 可读覆盖 +1
  const coverageAfter = coverageOf(nextStore, pointId);
  const expectedGain = readStateOfText(detail.text) === 'unreadable' ? 0 : 1;
  if (coverageAfter.readable !== coverageBefore.readable + expectedGain) {
    fail(`覆盖数不符（应 +${expectedGain}）：${coverageBefore.readable} → ${coverageAfter.readable}`);
  }

  return Object.freeze({
    store: nextStore,
    binding,
    previousPayloads,
    coverageBefore,
    coverageAfter,
    unchangedDetailIds: Object.freeze(unchangedDetailIds),
    mBefore: Object.freeze(mBefore),
    mAfter: Object.freeze(mAfter),
  });
}
