/**
 * core/memory/expectation-chain.ts —— 〔memory-v2 覆盖版·R6／R7／R8〕**期待链：段点＝事件（纯函数，零 I/O）**
 *
 * ## 它是什么
 * 设计唯一权威 `docs/memory-v2.md`：
 * ```text
 * §1  ExpectationChain：id, points[{at, event, judgedBy}], status(open/closed), lastAt, expiresAt
 * §3-R6 期待段点：整理者判「事件」→ 新段点；同一主题串成链。
 * §3-R7 期待闭合：判定闭合 → 该链成为信念请求条件之一；链涉及的所有条目完整意义上按挂桩（影响信念与遗忘）。
 * §3-R8 期待过期：链 30 天无活动 → 整条链废弃。
 * §4    期待段点：整理者（模型）判；链 30 天无活动废弃；闭合后随信念产出一并结账。
 * ```
 *
 * ⇒ 本件只做四件事：
 * 1. **段点＝事件**（不是「承诺」也不是「时限」）：`points[]` 每条 `{at, event, judgedBy, entryRefs}`，
 *    判的人记在 `judgedBy` 上（`'整理者'`＝模型判的，`'代码'`＝纯代码落的一条，留痕用，不改判据）；
 * 2. **同一主题串成链**：链 id 由主题派生（`exp:` ＋ 主题哈希），同一主题再落段点＝往同一条链上接；
 * 3. **闭合**：`closeChainOf` ⇒ `status:'closed'`；`beliefConditionsOf` 交出**信念请求条件**，
 *    `fullPegRefsOf` 交出「完整意义上按挂桩」的条目 ref 集（供 T2 遗忘档与 T4 涌现用）；
 * 4. **过期**：`expireChainsOf` 把「open 且已到 `expiresAt`」的链**整条废弃**（`status:'abandoned'`）。
 *
 * ## 与旧 `expectation-window.ts` 的关系
 * 那本账是「承诺 → 兑现 → 渴望」（`app/runtime/expectations.json`，`core/memory/expectation-window.ts`），
 * 本件是「事件 → 段点 → 闭合／过期」。**两件事，互不改写**：详见交付报告的接口说明。
 *
 * ## 三处实现选择（文档未规定，写明出处，可改数据件不改代码）
 * 1. **废弃用第三个状态 `abandoned`**：§1 只列 `open/closed`，R8 要求「整条链废弃」。废弃不是删除
 *    （留痕、可核对），所以链上记 `status:'abandoned'` ＋ `abandonedAt`；`open/closed` 仍是活链的两个状态。
 * 2. **`expiresAt` 只对 `open` 链生效**：`lastAt`＝最近一个段点的时刻（＝「有活动」），`expiresAt ＝ lastAt ＋ expiryDays × daySeconds`；
 *    已闭合的链不再过期（闭合是定论，`settledAt` 记结账时刻）。
 * 3. **链 id 由主题派生**（`exp:` ＋ sha256(主题) 前 16 位）：同一主题天然串成一条链；换主题＝另一条链。
 *
 * ## 纪律
 * - **纯函数**：不读文件／环境／时钟／随机；`now`、`at`、阈值（`ChainParams`）一律由调用方给；
 * - **不兜底**：不合形状／对已闭合链再加段点／对没闭合的链结账 ⇒ 抛并点名（`[memory-expectation-chain]` 前缀），不静默修；
 * - **不改别的件**：本件不写索引、不改块；「完整挂桩」以 ref 集的形式交出（写进索引是 T2／T5 的接线）。
 */

import { createHash } from 'node:crypto';

/** 统一抛法（同仓风格：前缀标模块；本件只在不合形状时抛，不兜底）。 */
function fail(message: string): never {
  throw new Error(`[memory-expectation-chain] ${message}`);
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** 落盘件的 kind／version（双重指纹；改形状必须改版本，不静默兼容旧形状）。 */
export const EXPECTATION_CHAIN_KIND = 'expectation-chain-store';
export const EXPECTATION_CHAIN_VERSION = 'expectation-chain/v1';

/**
 * 链的状态（§1 列的活链两态 ＋§3-R8「整条链废弃」）。
 * - `open`　　　有段点、还没闭合（可能继续接段点）；
 * - `closed`　　已闭合：成为**信念请求条件**，链涉及条目「完整意义上按挂桩」；
 * - `abandoned` R8：30 天无活动 ⇒ 整条链废弃（留痕，不再参与信念／挂桩判定）。
 */
export const EXPECTATION_CHAIN_STATUSES = Object.freeze(['open', 'closed', 'abandoned'] as const);
export type ExpectationChainStatus = (typeof EXPECTATION_CHAIN_STATUSES)[number];

/** 段点是谁判的（§4「整理者（模型）判」；`代码`＝纯代码落的一条，只留痕，不放宽判据）。 */
export const EXPECTATION_POINT_JUDGES = Object.freeze(['整理者', '代码'] as const);
export type ExpectationPointJudge = (typeof EXPECTATION_POINT_JUDGES)[number];

/** 一个段点（§1 `points[{at, event, judgedBy}]` ＋ 该事件涉及的条目 ref（闭合时要按它们「完整挂桩」））。 */
export interface ExpectationPoint {
  /** 事件发生时刻（epoch 秒）。 */
  readonly at: number;
  /** 事件本身（一句人话；非空）。 */
  readonly event: string;
  /** 谁判的段点。 */
  readonly judgedBy: ExpectationPointJudge;
  /** 这个事件涉及的条目 ref（可空：事件可能还没对上具体条目；闭合并列时为空就不锁任何条目）。 */
  readonly entryRefs: readonly string[];
}

/** 一条期待链。 */
export interface ExpectationChain {
  /** 链 id（`exp:` ＋ 主题哈希前 16 位；同一主题同一 id）。 */
  readonly id: string;
  /** 主题（同一主题串成链；非空）。 */
  readonly topic: string;
  /** 段点序列（按 `at` 升序；至少一条）。 */
  readonly points: readonly ExpectationPoint[];
  /** 状态（见 {@link EXPECTATION_CHAIN_STATUSES}）。 */
  readonly status: ExpectationChainStatus;
  /** 最近一次活动的时刻（＝最后一个段点的 `at`）。 */
  readonly lastAt: number;
  /** 过期时刻（`lastAt ＋ expiryDays × daySeconds`；只对 `open` 链生效）。 */
  readonly expiresAt: number;
  /** 闭合时刻（`null` ＝没闭合）。 */
  readonly closedAt: number | null;
  /** 闭合后随信念产出结账的时刻（`null` ＝还没结账）。 */
  readonly settledAt: number | null;
  /** 废弃时刻（`null` ＝没废弃；R8 整条链废弃时记，留痕不删）。 */
  readonly abandonedAt: number | null;
}

/** 两个数值闸（从 `app/data/belief-params.json` 读，纯函数模块只认入参）。 */
export interface ChainParams {
  readonly daySeconds: number;
  readonly expiryDays: number;
}

/** 参数校验（缺项／越界 ⇒ 抛；不在代码里留默认值）。 */
export function chainParamsOf(raw: ChainParams): ChainParams {
  if (!isRecord(raw)) fail(`期待链参数须为对象：${JSON.stringify(raw)}`);
  const { daySeconds, expiryDays } = raw;
  if (typeof daySeconds !== 'number' || !Number.isFinite(daySeconds) || daySeconds <= 0) {
    fail(`参数 daySeconds 须为正有限数（1 天＝86400 秒）：${JSON.stringify(daySeconds)}`);
  }
  if (typeof expiryDays !== 'number' || !Number.isFinite(expiryDays) || expiryDays <= 0) {
    fail(`参数 expiryDays 须为正有限数（§0-1：「1 月」＝30 天）：${JSON.stringify(expiryDays)}`);
  }
  return Object.freeze({ daySeconds, expiryDays });
}

/** 过期窗口（秒）＝`expiryDays × daySeconds`（§8「30 天＝30×24h」）。 */
export function expirySecondsOf(params: ChainParams): number {
  const shaped = chainParamsOf(params);
  return shaped.expiryDays * shaped.daySeconds;
}

/** 主题 → 链 id（`exp:` ＋ sha256(主题) 前 16 位；同一主题同一 id）。 */
export function chainIdOfTopic(topic: string): string {
  if (typeof topic !== 'string' || topic.trim() === '') fail(`链主题须为非空串：${JSON.stringify(topic)}`);
  return `exp:${createHash('sha256').update(topic.trim(), 'utf8').digest('hex').slice(0, 16)}`;
}

/**
 * 主题 → 链 id 的**时间盐版**（`exp:` ＋ 主题哈希 ＋ `~<at>`）。
 * 同一主题的链闭合／废弃后，新的「同主题新事件」要再开一条链时用：id 不同、主题不变
 * （`expectationChainOf` 的 `id` 覆盖口）。`at` 是这条新链第一段点的时刻，重跑逐字相同 ⇒ 幂等。
 */
export function chainIdOfTopicAt(topic: string, at: number): string {
  if (!Number.isFinite(at)) fail(`链 id 时间盐须为有限数（epoch 秒）：${JSON.stringify(at)}`);
  return `${chainIdOfTopic(topic)}~${String(at)}`;
}

/** 一个段点的形状校验（返回冻结副本；`event` 空／`at` 非有限数 ⇒ 抛）。 */
export function expectationPointOf(raw: ExpectationPoint): ExpectationPoint {
  if (!isRecord(raw)) fail(`段点须为对象：${JSON.stringify(raw)}`);
  if (typeof raw.at !== 'number' || !Number.isFinite(raw.at)) {
    fail(`段点 at 须为有限数（epoch 秒）：${JSON.stringify(raw)}`);
  }
  if (typeof raw.event !== 'string' || raw.event.trim() === '') {
    fail(`段点 event 须为非空串（段点＝事件）：${JSON.stringify(raw)}`);
  }
  if (!(EXPECTATION_POINT_JUDGES as readonly string[]).includes(raw.judgedBy)) {
    fail(`段点 judgedBy 须是 ${EXPECTATION_POINT_JUDGES.join('｜')} 之一：${JSON.stringify(raw.judgedBy)}`);
  }
  if (!Array.isArray(raw.entryRefs)) fail(`段点 entryRefs 须为数组：${JSON.stringify(raw.entryRefs)}`);
  const refs: string[] = [];
  for (const ref of raw.entryRefs) {
    if (typeof ref !== 'string' || ref.trim() === '') fail(`段点 entryRefs 里有空串或非字符串：${JSON.stringify(raw.entryRefs)}`);
    if (refs.includes(ref)) fail(`段点 entryRefs 里同一 ref 出现两次：${JSON.stringify(ref)}`);
    refs.push(ref);
  }
  return Object.freeze({
    at: raw.at,
    event: raw.event.trim(),
    judgedBy: raw.judgedBy,
    entryRefs: Object.freeze(refs) as readonly string[],
  });
}

/** 段点按 `at` 升序（同刻保持原序；纯函数，不改入参）。 */
function orderedPointsOf(points: readonly ExpectationPoint[]): readonly ExpectationPoint[] {
  const shaped = points.map((point) => expectationPointOf(point));
  return Object.freeze(shaped
    .map((point, position) => ({ point, position }))
    .sort((left, right) => (left.point.at - right.point.at) || (left.position - right.position))
    .map((row) => row.point)) as readonly ExpectationPoint[];
}

/** 段点集合的地基：`lastAt`／`expiresAt`／`entryRefs` 都由它算。 */
function chainTimingOf(points: readonly ExpectationPoint[], params: ChainParams): { lastAt: number; expiresAt: number } {
  const window = expirySecondsOf(params);
  const lastAt = points.length === 0 ? 0 : points[points.length - 1].at;
  return { lastAt, expiresAt: lastAt + window };
}

/** `expectationChainOf` 的入参（形状；`status/closedAt/settledAt/abandonedAt` 可省略）。 */
export interface ExpectationChainDraft {
  readonly topic: string;
  readonly points: readonly ExpectationPoint[];
  /** 省略 ⇒ 由主题派生（`chainIdOfTopic`）；给 ⇒ 用给的（同主题闭合后重开新链的时间盐 id，`chainIdOfTopicAt`）。 */
  readonly id?: string;
  /** 省略 ⇒ `open`。 */
  readonly status?: ExpectationChainStatus;
  readonly closedAt?: number | null;
  readonly settledAt?: number | null;
  readonly abandonedAt?: number | null;
}

/**
 * **建／校验一条链**（纯函数）：
 * - `id` 由主题派生（同一主题同一 id）；
 * - `points` 至少一条（没有段点就没有链：不编空链）；
 * - 段点按 `at` 升序；`lastAt`／`expiresAt` 由最后一条段点算；
 * - 状态一致性：`closed` ⇒ `closedAt` 必填；`abandoned` ⇒ `abandonedAt` 必填；`open` ⇒ 两者都必须为 `null`。
 */
export function expectationChainOf(draft: ExpectationChainDraft, params: ChainParams): ExpectationChain {
  if (!isRecord(draft)) fail(`链须为对象：${JSON.stringify(draft)}`);
  if (typeof draft.topic !== 'string' || draft.topic.trim() === '') fail(`链缺主题：${JSON.stringify(draft.topic)}`);
  if (!Array.isArray(draft.points)) fail(`链缺 points 数组：${JSON.stringify(draft.points)}`);
  if (draft.points.length === 0) fail(`链的 points 至少一条（没有段点就没有链）：${JSON.stringify(draft)}`);
  const id = draft.id === undefined ? chainIdOfTopic(draft.topic) : draft.id;
  if (typeof id !== 'string' || id.trim() === '') fail(`链 id 须为非空串：${JSON.stringify(id)}`);
  const points = orderedPointsOf(draft.points);
  const status = draft.status ?? 'open';
  if (!(EXPECTATION_CHAIN_STATUSES as readonly string[]).includes(status)) {
    fail(`链状态须是 ${EXPECTATION_CHAIN_STATUSES.join('｜')} 之一：${JSON.stringify(status)}`);
  }
  const timed = chainTimingOf(points, params);
  const closedAt = draft.closedAt ?? null;
  const settledAt = draft.settledAt ?? null;
  const abandonedAt = draft.abandonedAt ?? null;
  for (const key of ['closedAt', 'settledAt', 'abandonedAt'] as const) {
    const value = draft[key] ?? null;
    if (value !== null && (typeof value !== 'number' || !Number.isFinite(value))) {
      fail(`链 ${key} 须为有限数或 null：${JSON.stringify(value)}`);
    }
  }
  if (status === 'open' && (closedAt !== null || abandonedAt !== null)) {
    fail(`open 链不许带 closedAt／abandonedAt：${JSON.stringify({ closedAt, abandonedAt })}`);
  }
  if (status === 'closed' && closedAt === null) fail(`closed 链必须带 closedAt：${JSON.stringify({ status, closedAt })}`);
  if (status === 'abandoned' && abandonedAt === null) fail(`abandoned 链必须带 abandonedAt（R8 留痕）：${JSON.stringify({ status, abandonedAt })}`);
  if (settledAt !== null && status !== 'closed') fail(`只有 closed 链可以结账（settledAt）：${JSON.stringify({ status, settledAt })}`);
  return Object.freeze({
    id: id.trim(),
    topic: draft.topic.trim(),
    points,
    status,
    lastAt: timed.lastAt,
    expiresAt: timed.expiresAt,
    closedAt,
    settledAt,
    abandonedAt,
  });
}

/**
 * **加一个段点**（R6）：往同一条链上接一段；`lastAt`／`expiresAt` 跟着推到新段点。
 * 只有 `open` 链能接段点（闭合是定论、废弃是整条链作废 ⇒ 都不许再动），不满足 ⇒ 抛。
 */
export function withPointOf(chain: ExpectationChain, point: ExpectationPoint, params: ChainParams): ExpectationChain {
  const shaped = expectationChainOf(chain, params);
  if (shaped.status === 'closed') fail(`这条链已闭合（closedAt=${String(shaped.closedAt)}）⇒ 不许再加段点：${JSON.stringify(shaped.id)}`);
  if (shaped.status === 'abandoned') fail(`这条链已废弃（R8）⇒ 不许再加段点：${JSON.stringify(shaped.id)}`);
  const next = expectationPointOf(point);
  return expectationChainOf({
    id: shaped.id,
    topic: shaped.topic,
    points: Object.freeze([...shaped.points, next]) as readonly ExpectationPoint[],
    status: 'open',
  }, params);
}

/**
 * **闭合**（R7）：`open → closed`，记 `closedAt`。
 * 闭合后：该链成为信念请求条件（`beliefConditionsOf`），链涉及条目「完整意义上按挂桩」（`fullPegRefsOf`）。
 */
export function closeChainOf(chain: ExpectationChain, at: number, params: ChainParams): ExpectationChain {
  const shaped = expectationChainOf(chain, params);
  if (!Number.isFinite(at)) fail(`闭合时刻须为有限数（epoch 秒）：${JSON.stringify(at)}`);
  if (shaped.status === 'closed') fail(`这条链已经闭合过（closedAt=${String(shaped.closedAt)}）：${JSON.stringify(shaped.id)}`);
  if (shaped.status === 'abandoned') fail(`这条链已废弃（R8），不许闭合：${JSON.stringify(shaped.id)}`);
  return expectationChainOf({
    id: shaped.id,
    topic: shaped.topic,
    points: shaped.points,
    status: 'closed',
    closedAt: at,
  }, params);
}

/**
 * **结账**（§4「闭合后随信念产出一并结账」）：`closed` 链记下这次信念产出的时刻。
 * 只有 `closed` 链能结账；重复结账 ⇒ 抛（一次闭合只结一次账）。
 */
export function settleChainOf(chain: ExpectationChain, at: number, params: ChainParams): ExpectationChain {
  const shaped = expectationChainOf(chain, params);
  if (!Number.isFinite(at)) fail(`结账时刻须为有限数（epoch 秒）：${JSON.stringify(at)}`);
  if (shaped.status !== 'closed') fail(`只有闭合的链能结账（现在是 ${shaped.status}）：${JSON.stringify(shaped.id)}`);
  if (shaped.settledAt !== null) fail(`这条链已经结过账（settledAt=${String(shaped.settledAt)}）：${JSON.stringify(shaped.id)}`);
  return expectationChainOf({
    id: shaped.id,
    topic: shaped.topic,
    points: shaped.points,
    status: 'closed',
    closedAt: shaped.closedAt,
    settledAt: at,
  }, params);
}

/** 这条链的过期时刻（只对 `open` 有意义；读 `expiresAt`）。 */
export function isChainExpiredOf(chain: ExpectationChain, now: number, params: ChainParams): boolean {
  const shaped = expectationChainOf(chain, params);
  if (!Number.isFinite(now)) fail(`now 须为有限数（epoch 秒）：${JSON.stringify(now)}`);
  return shaped.status === 'open' && now >= shaped.expiresAt;
}

/** `expireChainsOf` 的读数：新链表 ＋ 这一拍废弃掉的链 id（逐条留，便于核对）。 */
export interface ChainExpiryReading {
  readonly chains: readonly ExpectationChain[];
  readonly expired: readonly string[];
}

/**
 * **R8 过期：30 天无活动 ⇒ 整条链废弃**。
 * - 只看 `open` 链（`closed` 是定论、已 `abandoned` 的不重复废弃）；
 * - 判据 `now >= expiresAt`（`expiresAt ＝ lastAt ＋ 30×24h`；到点即废，不等到下一天）；
 * - 废弃＝`status:'abandoned'` ＋ `abandonedAt:now`，**链和段点都留着**（留痕，不删）。
 */
export function expireChainsOf(chains: readonly ExpectationChain[], now: number, params: ChainParams): ChainExpiryReading {
  if (!Array.isArray(chains)) fail(`chains 须为数组：${JSON.stringify(chains)}`);
  if (!Number.isFinite(now)) fail(`now 须为有限数（epoch 秒）：${JSON.stringify(now)}`);
  const expired: string[] = [];
  const next = chains.map((chain) => {
    const shaped = expectationChainOf(chain, params);
    if (!isChainExpiredOf(shaped, now, params)) return shaped;
    expired.push(shaped.id);
    return expectationChainOf({
      id: shaped.id,
      topic: shaped.topic,
      points: shaped.points,
      status: 'abandoned',
      abandonedAt: now,
    }, params);
  });
  return Object.freeze({
    chains: Object.freeze(next) as readonly ExpectationChain[],
    expired: Object.freeze(expired) as readonly string[],
  });
}

/**
 * **R7 完整挂桩的条目 ref 集**（供 T2 遗忘档／T4 涌现）：
 * 已闭合（且未废弃）链上所有段点的 `entryRefs`，去重、按码点排序。
 * 为什么按「闭合」而不是「链存在」：§3-R7 逐字「闭合 → 链涉及的所有条目**完整意义上按挂桩**」。
 */
export function fullPegRefsOf(chains: readonly ExpectationChain[]): readonly string[] {
  if (!Array.isArray(chains)) fail(`chains 须为数组：${JSON.stringify(chains)}`);
  const refs = new Set<string>();
  for (const chain of chains) {
    if (chain.status !== 'closed') continue;
    for (const point of chain.points) for (const ref of point.entryRefs) refs.add(ref);
  }
  return Object.freeze([...refs].sort());
}

/** 这条 ref 有没有被「完整挂桩」（`fullPegRefsOf` 的成员判定；T2／T4 的接入口）。 */
export function isFullPegOf(fullPegRefs: readonly string[], ref: string): boolean {
  if (!Array.isArray(fullPegRefs)) fail(`fullPegRefs 须为数组：${JSON.stringify(fullPegRefs)}`);
  if (typeof ref !== 'string' || ref.trim() === '') fail(`ref 须为非空串：${JSON.stringify(ref)}`);
  return fullPegRefs.includes(ref);
}

/** 信念请求条件（§3-R7：「该链成为信念请求条件之一」）。 */
export interface BeliefRequestCondition {
  readonly chainId: string;
  readonly topic: string;
  /** 闭合时刻。 */
  readonly closedAt: number;
  /** 段点（事件）序列（按 `at` 升序）。 */
  readonly points: readonly ExpectationPoint[];
  /** 这条链涉及的全部条目 ref（去重、排序）。 */
  readonly entryRefs: readonly string[];
}

/** `beliefConditionsOf` 的读数：闭合且**尚未随信念结账**的链（置信念门）＋ 还开着的链数（读数用）。 */
export interface BeliefConditionReading {
  readonly conditions: readonly BeliefRequestCondition[];
  /** 已闭合但已经结过账的链 id（不再请求）。 */
  readonly settled: readonly string[];
  readonly openChains: number;
}

/**
 * **闭合 ⇒ 信念请求条件**（R7 ＋ §4「闭合后随信念产出一并结账」）：
 * 交出 `closed && settledAt === null` 的链；结过账的进 `settled` 读数，不重复请求。
 */
export function beliefConditionsOf(chains: readonly ExpectationChain[]): BeliefConditionReading {
  if (!Array.isArray(chains)) fail(`chains 须为数组：${JSON.stringify(chains)}`);
  const conditions: BeliefRequestCondition[] = [];
  const settled: string[] = [];
  let openChains = 0;
  for (const chain of chains) {
    if (chain.status === 'open') { openChains += 1; continue; }
    if (chain.status !== 'closed') continue;
    if (chain.settledAt !== null) { settled.push(chain.id); continue; }
    if (chain.closedAt === null) fail(`closed 链缺 closedAt（链表坏了）：${JSON.stringify(chain.id)}`);
    const refs = new Set<string>();
    for (const point of chain.points) for (const ref of point.entryRefs) refs.add(ref);
    conditions.push(Object.freeze({
      chainId: chain.id,
      topic: chain.topic,
      closedAt: chain.closedAt,
      points: chain.points,
      entryRefs: Object.freeze([...refs].sort()) as readonly string[],
    }));
  }
  return Object.freeze({
    conditions: Object.freeze(conditions) as readonly BeliefRequestCondition[],
    settled: Object.freeze(settled) as readonly string[],
    openChains,
  });
}

/** 链的轻量事实（`core/memory/belief.ts` 的汇总材料吃这一格；不把整条链塞进材料）。 */
export interface ExpectationChainFact {
  readonly id: string;
  readonly topic: string;
  readonly status: ExpectationChainStatus;
  /** 段点数。 */
  readonly points: number;
  /** 是否闭合（＝§3-R7 的「完成期待链」）。 */
  readonly completed: boolean;
  readonly closedAt: number | null;
  /** 这条链涉及的全部条目 ref（去重、排序）。 */
  readonly entryRefs: readonly string[];
}

/** 链 → 轻量事实（纯函数；供信念材料）。 */
export function expectationChainFactOf(chain: ExpectationChain): ExpectationChainFact {
  const refs = new Set<string>();
  for (const point of chain.points) for (const ref of point.entryRefs) refs.add(ref);
  return Object.freeze({
    id: chain.id,
    topic: chain.topic,
    status: chain.status,
    points: chain.points.length,
    completed: chain.status === 'closed',
    closedAt: chain.closedAt,
    entryRefs: Object.freeze([...refs].sort()) as readonly string[],
  });
}

/** 整份链表（落盘形状；读写＝`adapters/expectation-chain-wire.ts`）。 */
export interface ExpectationChainStore {
  readonly kind: typeof EXPECTATION_CHAIN_KIND;
  readonly version: string;
  readonly chains: readonly ExpectationChain[];
}

/** 空链表（旧文件缺失时的落点：没有链＝空表，不是编造）。 */
export function emptyExpectationChainStore(): ExpectationChainStore {
  return Object.freeze({
    kind: EXPECTATION_CHAIN_KIND,
    version: EXPECTATION_CHAIN_VERSION,
    chains: Object.freeze([] as ExpectationChain[]),
  });
}

/** **链表 → 磁盘形状**（纯函数：逐条校验，不排序、不去重、不补默认值）。 */
export function expectationChainStoreToDiskShape(store: ExpectationChainStore, params: ChainParams): ExpectationChainStore {
  if (!isRecord(store)) fail(`链表须为对象：${JSON.stringify(store)}`);
  if (!Array.isArray(store.chains)) fail(`链表缺 chains 数组：${JSON.stringify(store.chains)}`);
  const chains = store.chains.map((chain) => expectationChainOf(chain, params));
  return Object.freeze({
    kind: EXPECTATION_CHAIN_KIND,
    version: EXPECTATION_CHAIN_VERSION,
    chains: Object.freeze(chains) as readonly ExpectationChain[],
  });
}

/** **磁盘形状 → 链表**（纯函数；`kind`／`version` 不符或同一主题两条链 ⇒ 抛，不清空不覆盖）。 */
export function fromExpectationChainDiskShape(
  raw: unknown,
  params: ChainParams,
  source: string = 'app/runtime/expectation-chains.json',
): ExpectationChainStore {
  if (!isRecord(raw)) fail(`磁盘内容须为对象（${source}）：${JSON.stringify(raw)}`);
  if (raw.kind !== EXPECTATION_CHAIN_KIND) {
    fail(`kind 不符（${source} 的 kind＝${JSON.stringify(raw.kind)}，本代码只认 '${EXPECTATION_CHAIN_KIND}'）⇒ 这不是期待链文件；未清空、未覆盖。`);
  }
  if (raw.version !== EXPECTATION_CHAIN_VERSION) {
    fail(`版本不符（${source} 的 version＝${JSON.stringify(raw.version)}，本代码只认 '${EXPECTATION_CHAIN_VERSION}'）`
      + '——旧链表不迁移、不兼容读取（docs/plan-memory-v2-override.md §二）；原文件未清空、未覆盖。'
      + '恢复建议：备份后删除该文件，让程序从空链表重建。');
  }
  if (!Array.isArray(raw.chains)) fail(`字段缺或非数组：chains（${source}）`);
  const chains: ExpectationChain[] = [];
  const seen = new Set<string>();
  raw.chains.forEach((chain, position) => {
    const shaped = expectationChainOf(chain as ExpectationChainDraft, params);
    if (seen.has(shaped.id)) {
      fail(`同一 id 出现两条链：chains[${String(position)}].id＝${JSON.stringify(shaped.id)}（两份真相，${source}）`);
    }
    seen.add(shaped.id);
    chains.push(shaped);
  });
  return Object.freeze({
    kind: EXPECTATION_CHAIN_KIND,
    version: EXPECTATION_CHAIN_VERSION,
    chains: Object.freeze(chains) as readonly ExpectationChain[],
  });
}

/** 链表里找同一主题的那条链（没有 ⇒ `null`；「同一主题串成链」的入口）。 */
export function chainOfTopic(chains: readonly ExpectationChain[], topic: string): ExpectationChain | null {
  if (!Array.isArray(chains)) fail(`chains 须为数组：${JSON.stringify(chains)}`);
  const id = chainIdOfTopic(topic);
  for (const chain of chains) if (chain.id === id) return chain;
  return null;
}

/** 链的读数字面（自检／读数用；不含段点原文，简短）。 */
export function chainSummaryOf(chain: ExpectationChain): string {
  const closed = chain.closedAt === null ? '' : `，闭合于 ${String(chain.closedAt)}`;
  return `${chain.topic}（${chain.status}，${String(chain.points.length)} 段${closed}）`;
}
