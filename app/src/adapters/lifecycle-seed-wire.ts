/**
 * adapters/lifecycle-seed-wire.ts —— **建档那一刻 ⇒ 时间轴起点**〔B-29 ①〕
 *
 * ## 所有者确认的方案（逐字）
 * ```
 * ① /init/confirm 落完断面 ⇒ 写 lifecycle.lastSeenAt（与断面 `at` 连通）
 * ```
 * ## 改前 → 改后（一句话）
 * 改前：断面顶层 `at`（建档那一刻）只喂派生视图（`world.daypart`／`section`）；离线判定的时间轴起点
 * （`cache/lifecycle.json:lastSeenAt`）初值恒 `null`，只由第一次 `app.open` 写 ⇒ **两个数谁也不喂谁**
 * （`docs/CHAIN-CODE.md` §二-①）。
 * 改后：`/init/confirm` 落完断面之后，把**同一个** `at` 写进 `cache/lifecycle.json` 的台账 `lastSeenAt`。
 * 于是「从建档到第一次打开」这段也有一段可算的空白（`world.blank.begin/end` 的 t1 有了值）。
 *
 * ## 写什么（与 `core/lifecycle.ts` 的台账逐格对齐，不另立形状）
 * 一条缓存条目，`data` 就是 `toPartitionData(state)`：`open:false`、`openId:0`、`lastSeenAt=at`，
 * 三个时刻里只有 `lastSeenAt` 有值（`lastOpenAt`／`lastCloseAt` 仍 `null`——还没开过、也没关过）。
 * 这不是「打开」，是一次**起点播种**：`openId` 不加、`handledKeys` 不动（幂等键与打开无关）。
 *
 * ## 为什么落 `seq:0`
 * 建档时进程里**还没有 main**（没有任何信号），`trace.seq=0` 是仓内既有的「无信号期」写法
 * （`core/prompt/call.ts` 同样用 `0`）。此后 `lifecycle` 模块随真实信号写回的条目 `seq>0`，
 * 读侧取「`trace.seq` 最大的一条」（`core/cache/disk-port.ts`）⇒ 建档这条只作**起点**，不抢后来的值。
 *
 * ## 不做什么
 * 不读钟（`at` 由调用方给：`/init/confirm` 的 `resolvedAt`，与断面同一个数）、不写断面、不发信号、
 * 不新增写入口（`openPartition` 是缓存层的既有写口；`WRITE_ACTIONS` 仍恰 5 条）。
 */
import { openPartition } from '../core/cache/partition.js';
import { entryOf } from '../core/cache/types.js';
import { LIFECYCLE_MODULE_ID, LIFECYCLE_STATE_SCHEMA, type LifecycleState } from '../core/lifecycle.js';

/** 建档播种的回执（`written:false` ⇔ 已有更晚的 `lastSeenAt`，一个字没写）。 */
export interface LifecycleSeedReceipt {
  readonly written: boolean;
  readonly path: string;
  readonly at: number;
  readonly reason: string;
  /** 写完之后台账里读到的 `lastSeenAt`（回读，不假装写成了）。 */
  readonly lastSeenAt: number | null;
}

/**
 * **把建档时刻写进 `lifecycle.lastSeenAt`**（与断面 `at` 同一个数）。
 *
 * @param input.at 建档那一刻（epoch 秒；`/init/confirm` 的 `resolvedAt`）
 * @param input.cacheRoot 缓存片区根（缺省＝产品根，由调用方传 `config.cacheRoot ?? MAIN_CACHE_ROOT`）
 * @throws `at` 不是有限数（不猜一个时刻）
 */
export function seedLifecycleLastSeenAt(input: {
  readonly at: number;
  readonly cacheRoot: string;
  readonly trigger?: string;
}): LifecycleSeedReceipt {
  if (typeof input.at !== 'number' || !Number.isFinite(input.at)) {
    throw new Error(`[lifecycle-seed-wire] at 必须是有限数（epoch 秒）：${JSON.stringify(input.at)}`);
  }
  const partition = openPartition(input.cacheRoot, LIFECYCLE_MODULE_ID, undefined, 'evidence');
  const before = partition.latest();
  const previous = before === null ? null : readLastSeenAtOf(before.data as Readonly<Record<string, unknown>>);
  if (previous !== null && previous >= input.at) {
    return {
      written: false,
      path: partition.file,
      at: input.at,
      reason: `台账里已有不早于建档时刻的 lastSeenAt=${String(previous)}（≥ ${String(input.at)}）⇒ 不覆盖（起点只播种一次）`,
      lastSeenAt: previous,
    };
  }
  const state: LifecycleState = {
    schema: LIFECYCLE_STATE_SCHEMA,
    open: false,
    openId: 0,
    sessionId: null,
    lastOpenAt: null,
    lastCloseAt: null,
    lastSeenAt: input.at,
    handledKeys: [],
  };
  const entry = entryOf({
    trigger: input.trigger ?? 'init.confirm',
    at: input.at,
    seq: 0,
    owner: LIFECYCLE_MODULE_ID,
    created: input.at,
    data: {
      schema: state.schema,
      open: state.open,
      openId: state.openId,
      sessionId: state.sessionId,
      lastOpenAt: state.lastOpenAt,
      lastCloseAt: state.lastCloseAt,
      lastSeenAt: state.lastSeenAt,
      handledKeys: [...state.handledKeys],
    } as unknown as Readonly<Record<string, unknown>>,
  });
  partition.put(entry);
  const landed = partition.latest();
  const readBack = landed === null ? null : readLastSeenAtOf(landed.data as Readonly<Record<string, unknown>>);
  if (readBack !== input.at) {
    throw new Error(`[lifecycle-seed-wire] 写后回读不到 lastSeenAt=${String(input.at)}（读到 ${String(readBack)}）：不静默当写成了`);
  }
  return { written: true, path: partition.file, at: input.at, reason: `建档时刻已写进台账 lastSeenAt=${String(input.at)}（与断面 at 同一个数）`, lastSeenAt: readBack };
}

/** 从台账数据里读 `lastSeenAt`（形状不对 ⇒ `null`，不猜）。 */
function readLastSeenAtOf(data: Readonly<Record<string, unknown>>): number | null {
  const value = data['lastSeenAt'];
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}
