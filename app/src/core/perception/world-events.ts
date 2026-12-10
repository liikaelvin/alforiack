/**
 * core/perception/world-events.ts —— **随机事件源**（种子哈希确定性抽取；零 `Math.random`）
 *
 * 依据（逐字）：
 * - `世界系统.md` L446「事件(h) = 抽( PRNG(全局种子, h, "evt"), 预设池 )   # 约 5%/小时」
 * - L604「**基数:每小时**(不是每轮)。」／L608「**频率:约 5%/小时**(平均 20 小时一次)。」
 * - L623「**生成方式**:从**预设池**里抽(纯代码)。池子可以逐步扩充。」
 * - L323「随机事件｜**每小时**由种子独立抽取(**纯函数**)」／L639「随机事件 → 由种子按小时抽取」
 * - L641 起（第八章代码块）同口径。
 * - `世界预设库.md` L112「**事件池 = `events_nature` ∪ `events_civ`**」／L113「`天空` 不来自任何一组」
 *
 * ## 本件口径
 * 1. **小时是格的宽度**（L446 的 `h`）：`h = floor(now / 3600)`；同 `(shape, seed, h)` ⇒ 逐字同输出。
 *    〔H39·FD·D-5〕**「小时」是抽取的粒度（分辨率），不是时间节拍**：本件不按小时累加任何推进量，
 *    抽取只看 `now` 落进哪一格（判据①「不靠数格子」针对的是**推进量**，这里没有推进量）。
 *    **「哪些事件是新的」不由本件判**：判新在 `perceive.ts`，按**真实时刻**比 `atEpochSeconds`（见 {@link WorldEvent}）。
 * 2. **5%** 取自 L446／L608 的「约 5%/小时」（资产写「约」；本件按 0.05 落地，导出为常量）。
 * 3. 池内条目**一条不内置**：`events_nature`／`events_civ` 由调用方（世界形状）给，
 *    并集与「`天空` 不进两侧」的守卫复用 `../world/event-pool.js`。
 * 4. 每小时**至多一条**（L446 一次抽 ⇒ 一次取）。无事件／池为空 ⇒ **空数组**。
 * 5. `world_seq`（L243「单调递增序号」）**不在本件**：序号只由感知层的 cursor 口径定
 *    （`../world/world-seq.js`）；本件回 `hour`（生成格）与 `atEpochSeconds`（真实抽取时刻）两格，判新用后者。
 */

import { createPrngForStep } from '../shared/prng.js';
import { assertNoSkyInSides, mergeEventPool } from '../world/event-pool.js';

/** 事件侧的域（`世界系统.md` L446 逐字 `"evt"`，不含引号）。 */
const EVT_DOMAIN = 'evt';

/** 一小时的秒数（单位换算，非世界数值）。 */
const SECONDS_PER_HOUR = 3600;

/** 每小时的事件概率——锚：`世界系统.md` L446／L608「约 5%/小时」（资产写「约」）。 */
export const EVENT_PROBABILITY_PER_HOUR = 0.05;

/**
 * **事件池的形状**（调用方的世界形状须满足的最小结构；`世界预设库.md` L112 的两面清单）。
 * 只做**结构**依赖：世界形状可以更宽（多字段不影响），但这两面清单必填。
 */
export interface WorldEventShape {
  readonly events_nature: readonly string[];
  readonly events_civ: readonly string[];
}

/** 一条随机事件（中性事实：只有文字、所属格与真实抽取时刻，无角色字段）。 */
export interface WorldEvent {
  /** 池内条目的原文（逐字取自世界形状，本件不改写）。 */
  readonly text: string;
  /** 所属**生成格**（`floor(now / 3600)`）——**分辨率**，不是时间节拍；同格同 `(seed, shape)` 必得同输出。 */
  readonly hour: number;
  /**
   * 〔H39·FD·D-5〕**真实抽取时刻**（epoch 秒，就是调用方给的 `now`）。
   * 判「这条事件是不是新的」只许比这一格（`perceive.ts` 的 `lastSeenEventAt`）；
   * 比 `hour` 会在「同一格里先后抽两次」时漏掉后一条（审计 `h39-D.md` D-5 那条张力）。
   */
  readonly atEpochSeconds: number;
}

/**
 * **某小时的事件**：`抽( PRNG(seed, h, "evt"), 池 )`，约 5% 概率出 1 条，否则空数组。
 * 首次抽取作准入（5%），第二次抽取选条；两次都取自同一条 `"evt"` 子流 ⇒ 确定性。
 */
export function eventsAt(shape: WorldEventShape, seed: string, now: number): readonly WorldEvent[] {
  if (typeof now !== 'number' || !Number.isFinite(now)) {
    throw new Error(`时刻必须是 epoch 秒（有穷实数），收到 ${String(now)}`);
  }
  if (typeof seed !== 'string') throw new Error(`种子必须是字符串（世界系统.md L420「每世界种子 ⊕ 段序号」），收到 ${String(seed)}`);
  assertNoSkyInSides(shape.events_nature, shape.events_civ);
  const pool = mergeEventPool(shape.events_nature, shape.events_civ);
  if (pool.length === 0) return [];

  const hour = Math.floor(now / SECONDS_PER_HOUR);
  const prng = createPrngForStep(seed, hour, EVT_DOMAIN);
  if (prng.nextFloat() >= EVENT_PROBABILITY_PER_HOUR) return [];
  const picked = pool[Math.floor(prng.nextFloat() * pool.length) % pool.length];
  // 〔H39·FD·D-5〕`hour` 只作生成格（分辨率），`atEpochSeconds` 才是这条事件的时间（判新用这一格）
  return [{ text: picked, hour, atEpochSeconds: now }];
}
