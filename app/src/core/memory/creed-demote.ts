/**
 * core/memory/creed-demote.ts —— 〔H318〕**下降：核心也会掉**（纯函数，零 I/O）
 *
 * ## 口径
 * ```
 * 触发   core.creedIds 里某条 creed 的 lastUsedAt + 30 天 ≤ now
 * 动作   从 core.creedIds 移除；creed 本身仍 standing（不删、不 retiring），记 demotedAt 与 why
 * 校验   core.creedIds 里的 id 必须存在（信念池里查无此条 ⇒ 抛，并点名那个 id）
 * ```
 * 「被用到」的三种口径（与遗忘续命同一把尺）：
 * ```
 * ① 被检索命中并带进对话   （kind='检索命中'）
 * ② 被其他信念／事实引用   （kind='被引用'）
 * ③ 被模型主动问起         （kind='主动问起'）
 * ```
 * 三者都落在同一个字段 `creed.lastUsedAt` 上：`touchCreed` 是唯一写它的口子（本单只给口子与判据，
 * 三个调用点是否接线见报告「未接线」）。
 *
 * ## 为什么核心也会掉
 * 核心集是「被事实顶住够久的那句断言」的**当前**名单，不是终身制：一条信念 30 天没被用到，
 * 说明它此刻不再参与对话与其他信念的联结 ⇒ 让位，但**信念本身仍立着**（status 仍是 standing），
 * 下次被用到、再攒够三条门槛，仍可重新升上来。
 *
 * ## 纪律
 * - 纯函数：不读文件／环境／时钟／随机；`now` 由调用方给，入参不动，返回冻结新对象。
 * - 不删信念：`demoteCore` 只把 id 从 `core.creedIds` 摘掉，并在信念上记 `demotedAt`／`demotedWhy`；
 *   `status` 一个字都不改。
 * - 不静默补 id：核心集引用了信念池里没有的 id ⇒ 抛（不当作「已经掉了」跳过）。
 */

import type { CreedPool, CreedRecord } from './creed-store.js';

function fail(message: string): never {
  throw new Error(`[memory] ${message}`);
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** 「被用到」的三种（逐字取自派单 ②）。 */
export const CREED_USED_KINDS = Object.freeze(['检索命中', '被引用', '主动问起'] as const);
export type CreedUsedKind = (typeof CREED_USED_KINDS)[number];

/** 降级的可调判据（`app/data/creed.json:params.demote`；`idleMs` 由「天数 × daySeconds × 1000」算好）。 */
export interface DemoteParams {
  readonly idleMs: number;
}

/** 核心集的最小形状（`topic-store.ts:TopicStoreCore` 结构上满足）。 */
export interface DemoteCoreInput {
  readonly creedIds: readonly string[];
  readonly entryIds: readonly string[];
  readonly pegIds: readonly string[];
  readonly updatedAt: number;
}

/** 掉下来的一条的读数。 */
export interface DemotedItem {
  readonly creedId: string;
  readonly peg: string;
  /** 判据用的「最后用到」时刻（`lastUsedAt`，缺省回落到 `since`）。 */
  readonly lastUsedAt: number;
  /** 距 now 多久没用（毫秒）——与 `idleMs` 同一把尺，便于核对边界。 */
  readonly idleMs: number;
  readonly why: string;
}

/** `demoteCore` 的请求。 */
export interface DemoteCoreRequest {
  readonly core: DemoteCoreInput;
  readonly creeds: CreedPool;
  readonly now: number;
  /** 「多久没用到就掉核心」的毫秒数（30 天＝30×86400×1000；由调用方从参数件算好传入）。 */
  readonly idleMs: number;
}

/** `demoteCore` 的读数（`core`／`creeds` 都是新对象，入参不动）。 */
export interface DemoteCoreReading {
  readonly core: DemoteCoreInput;
  /** 记上 `demotedAt`／`demotedWhy` 之后的信念池（status 不变，仍是 standing）。 */
  readonly creeds: CreedPool;
  readonly demoted: readonly DemotedItem[];
}

/** 一条信念「最后被用到」的时刻：`lastUsedAt`，从没记过就回落到 `since`（立住那一刻用过一次）。 */
export function lastUsedAtOf(creed: Pick<CreedRecord, 'lastUsedAt' | 'since'>): number {
  if (typeof creed !== 'object' || creed === null) fail(`lastUsedAtOf 入参须为信念：${JSON.stringify(creed)}`);
  if (creed.lastUsedAt !== undefined) {
    if (typeof creed.lastUsedAt !== 'number' || !Number.isFinite(creed.lastUsedAt)) {
      fail(`creed.lastUsedAt 须为有限数：${JSON.stringify(creed.lastUsedAt)}`);
    }
    return creed.lastUsedAt;
  }
  if (typeof creed.since !== 'number' || !Number.isFinite(creed.since)) {
    fail(`creed.since 须为有限数：${JSON.stringify(creed.since)}`);
  }
  return creed.since;
}

/**
 * **核心降级**（纯函数）：`lastUsedAt + idleMs ≤ now` 的核心信念掉出核心集。
 *
 * - 只摘 `core.creedIds`；`core.entryIds` 里**只撑这条信念**的条目同时摘掉（撑住别的核心信念的留下；
 *   挂不进任何核心信念的旧条目也留下——它们是 H314 起就有的兼容读数）；
 * - 信念上记 `demotedAt=now`、`demotedWhy`（含最后用到时刻与阈值），`status` 不改；
 * - `core.updatedAt` 只有真掉了才更新；
 * - 核心集引用的 id 在信念池里查无此条 ⇒ **抛**（不静默当作「已经掉了」）。
 *
 * @throws `core`／`creeds` 形状不对、`now`／`idleMs` 非有限数或 `idleMs ≤ 0`、核心集引用了不存在的 id
 */
export function demoteCore(request: DemoteCoreRequest): DemoteCoreReading {
  if (!isRecord(request)) fail(`demoteCore 入参须为对象：${JSON.stringify(request)}`);
  const { core, creeds } = request;
  if (!isRecord(core) || !Array.isArray(core.creedIds)) fail(`demoteCore.core 须为 {creedIds, entryIds, pegIds, updatedAt}：${JSON.stringify(core)}`);
  if (!Array.isArray(core.entryIds)) fail(`demoteCore.core.entryIds 须为数组：${JSON.stringify(core.entryIds)}`);
  if (!isRecord(creeds) || !Array.isArray(creeds.items)) fail(`demoteCore.creeds 须为信念池：${JSON.stringify(creeds)}`);
  const now = request.now;
  if (typeof now !== 'number' || !Number.isFinite(now)) fail(`demoteCore.now 须为有限数：${JSON.stringify(now)}`);
  const idleMs = request.idleMs;
  if (typeof idleMs !== 'number' || !Number.isFinite(idleMs) || idleMs <= 0) {
    fail(`demoteCore.idleMs 须为 >0 的有限数（30 天＝30×86400×1000）：${JSON.stringify(idleMs)}`);
  }

  const byId = new Map<string, CreedRecord>();
  for (const item of creeds.items) byId.set(item.id, item);

  const demoted: DemotedItem[] = [];
  const kept: string[] = [];
  for (const creedId of core.creedIds) {
    if (typeof creedId !== 'string' || creedId === '') fail(`core.creedIds 须为非空串：${JSON.stringify(creedId)}`);
    const creed = byId.get(creedId);
    if (creed === undefined) {
      fail(`核心集引用的信念不存在：core.creedIds＝${JSON.stringify(creedId)}`
        + '（信念池里查无此条；不补、不当作已经掉了——要么改核心集，要么先确认那条信念还在）');
    }
    const lastUsedAt = lastUsedAtOf(creed);
    if (lastUsedAt + idleMs <= now) {
      const days = (now - lastUsedAt) / (idleMs / 30);
      demoted.push(Object.freeze({
        creedId,
        peg: creed.peg,
        lastUsedAt,
        idleMs: now - lastUsedAt,
        why: `lastUsedAt（${new Date(lastUsedAt).toISOString()}）＋30 天 ≤ now（${new Date(now).toISOString()}）：`
          + `已 ${days.toFixed(2)} 天没用（三种用到方式：检索命中／被引用／主动问起）⇒ 掉出核心集；信念仍 standing`,
      }));
    } else {
      kept.push(creedId);
    }
  }

  if (demoted.length === 0) {
    return Object.freeze({ core, creeds, demoted: Object.freeze([] as DemotedItem[]) });
  }

  const demotedIds = new Set(demoted.map((item) => item.creedId));
  // 撑住「剩下的核心信念」的那些条目留下（条目可能同时撑两条信念，所以按并集判）。
  const stillBacked = new Set<string>();
  for (const creedId of kept) {
    const creed = byId.get(creedId);
    if (creed !== undefined) for (const entryId of creed.supports) stillBacked.add(entryId);
  }
  const droppedEntries = new Set<string>();
  for (const item of demoted) {
    const creed = byId.get(item.creedId);
    if (creed === undefined) continue;
    for (const entryId of creed.supports) if (!stillBacked.has(entryId)) droppedEntries.add(entryId);
  }

  const whyOf = new Map(demoted.map((item) => [item.creedId, item.why]));
  const items = creeds.items.map((item) => (demotedIds.has(item.id)
    ? Object.freeze({
      ...item,
      demotedAt: now,
      demotedWhy: whyOf.get(item.id) ?? `${new Date(now).toISOString()} 掉出核心集（lastUsedAt＋30 天 ≤ now）`,
    })
    : item));

  return Object.freeze({
    core: Object.freeze({
      creedIds: Object.freeze(kept),
      entryIds: Object.freeze(core.entryIds.filter((entryId) => !droppedEntries.has(entryId))),
      pegIds: Object.freeze(core.pegIds),
      updatedAt: now,
    }),
    creeds: Object.freeze({ items: Object.freeze(items), guesses: creeds.guesses, updatedAt: now }),
    demoted: Object.freeze(demoted),
  });
}

/** `touchCreed` 的读数：`creed` 是记上 `lastUsedAt` 的新信念。 */
export interface TouchCreedReading {
  readonly pool: CreedPool;
  readonly creed: CreedRecord;
}

/**
 * **记一次「被用到」**（纯函数）：把 `creed.lastUsedAt` 写成 `now`（三种口径都走这里）。
 *
 * 时间只往后走：给的 `now` 早于现值 ⇒ 抛（不许把「用到」记成过去的时刻，否则降级判据会被倒填）。
 *
 * @throws 信念池里查无此 `creedId`、`kind` 不在三种里、`now` 早于现值
 */
export function touchCreed(
  pool: CreedPool,
  request: { readonly creedId: string; readonly now: number; readonly kind: CreedUsedKind },
): TouchCreedReading {
  if (!isRecord(pool) || !Array.isArray(pool.items)) fail(`touchCreed.pool 须为信念池：${JSON.stringify(pool)}`);
  if (!isRecord(request)) fail(`touchCreed 入参须为对象：${JSON.stringify(request)}`);
  if (typeof request.creedId !== 'string' || request.creedId === '') {
    fail(`touchCreed.creedId 须为非空串：${JSON.stringify(request.creedId)}`);
  }
  if (!(CREED_USED_KINDS as readonly string[]).includes(String(request.kind))) {
    fail(`touchCreed.kind 取自 ${CREED_USED_KINDS.join('／')}：${JSON.stringify(request.kind)}`);
  }
  if (typeof request.now !== 'number' || !Number.isFinite(request.now)) {
    fail(`touchCreed.now 须为有限数：${JSON.stringify(request.now)}`);
  }
  const found = pool.items.find((item) => item.id === request.creedId);
  if (found === undefined) {
    fail(`信念池里查无此条：${JSON.stringify(request.creedId)}（没有信念就谈不上「被用到」）`);
  }
  const previous = lastUsedAtOf(found);
  if (request.now < previous) {
    fail(`touchCreed.now（${String(request.now)}）早于该信念的最后用到时刻（${String(previous)}）——用到只往后记，不倒填`);
  }
  const touched: CreedRecord = Object.freeze({ ...found, lastUsedAt: request.now });
  return Object.freeze({
    pool: Object.freeze({
      items: Object.freeze(pool.items.map((item) => (item.id === found.id ? touched : item))),
      guesses: pool.guesses,
      updatedAt: request.now,
    }),
    creed: touched,
  });
}
