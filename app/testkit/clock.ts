/**
 * app/testkit/clock.ts —— 测试专用时钟：`Clock` 端口 ＋ `TestClock`（只前推）＋ `RealClock`
 *
 * 🔴 时钟边界（所有者原话，逐字）：
 * 「这个时钟是用来代替系统时间用来测试的！！！一定明确。」
 * 1. 它是测试用的时钟：只在测试里代替系统时间，用于把时间推过去做验证。
 * 2. 产品路径永远用系统钟：正式运行没有任何路径能改时间；RealClock ＝系统时间本身。
 * 3. 它进不了正式版：app/src/** 不得 import testkit——该断言挂进已有的 import 方向机检
 *    （check-code-health.mjs 同族，不新建检查件）。
 *
 * 位置＝`app/testkit/`（不在 `app/src/` ⇒ 不进 `tsc -p app/tsconfig.build.json` 的编译面）。
 * 端口本体仍是产品件 `app/src/ports/clock.ts` 的 `ClockSource`（同步 · epoch 秒 · `Timestamp`）；
 * 本件只**实现**它给测试用：不改产品路径、不新增写入口、不新造时间口径。
 */

import type { ClockSource } from '../src/ports/clock.js';
import type { Timestamp } from '../src/types/time.js';

/** 毫秒 → 时刻：与产品侧既有写法同一口径（`Math.floor(Date.now() / 1000)`）。 */
const asTimestamp = (epochMilliseconds: number): Timestamp =>
  ({ __kind: 'timestamp', epochSeconds: Math.floor(epochMilliseconds / 1000) });

/** 测试里可替换的时钟：产品端口形状（`ClockSource`）＋ 毫秒读数。 */
export interface Clock extends ClockSource {
  /** 现在（Unix epoch 毫秒）。 */
  nowMilliseconds(): number;
}

/** 一条推进的审计记录（值全部来自推进动作本身，不读系统钟）。 */
export interface AdvanceRecord {
  readonly fromMilliseconds: number;
  readonly toMilliseconds: number;
  readonly advancedMilliseconds: number;
}

/** 系统钟本体：`Date.now()`。测试默认注入的就是它 ⇒ 正式运行没有被改时间的路径。 */
export class RealClock implements Clock {
  nowMilliseconds(): number {
    return Date.now();
  }
  now(): Timestamp {
    return asTimestamp(Date.now());
  }
}

/** 测试钟：**只能向前**。`advance(ms)` 推进；回拨（`ms < 0`）**真抛**；每次推进记一条审计。 */
export class TestClock implements Clock {
  private epochMilliseconds: number;
  private readonly records: AdvanceRecord[] = [];

  constructor(startEpochMilliseconds: number) {
    if (!Number.isFinite(startEpochMilliseconds)) throw new Error('TestClock: 起点必须是有限毫秒数');
    this.epochMilliseconds = startEpochMilliseconds;
  }

  nowMilliseconds(): number {
    return this.epochMilliseconds;
  }

  now(): Timestamp {
    return asTimestamp(this.epochMilliseconds);
  }

  /** 只前推：`ms < 0` ＝ 回拨 ⇒ 抛错且时间不变；`ms = 0` ＝ 原地（仍留一条审计）。 */
  advance(milliseconds: number): void {
    if (!Number.isFinite(milliseconds)) throw new Error('TestClock.advance: 必须是有限毫秒数');
    if (milliseconds < 0) throw new Error(`TestClock.advance: 只能向前推进，收到回拨 ${milliseconds} ms`);
    const fromMilliseconds = this.epochMilliseconds;
    this.epochMilliseconds = fromMilliseconds + milliseconds;
    this.records.push({ fromMilliseconds, toMilliseconds: this.epochMilliseconds, advancedMilliseconds: milliseconds });
  }

  /** 审计日志（只读副本；不是产品日志）。 */
  auditLog(): readonly AdvanceRecord[] {
    return this.records.map((record) => ({ ...record }));
  }
}

/** 默认注入：没有显式给测试钟时就是系统钟。 */
export const defaultClock: Clock = new RealClock();
