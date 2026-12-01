/**
 * adapters/turn-time-stamp.ts —— **轮档的时间源留痕**（产品侧中性件；不认识"开发者模式"这个词）
 *
 * ## 它为什么单独一个文件（R48 · 契约 §二「面：代码」）
 * 契约要求「观察窗是独立文件……**产品不 import 它**」。而"这一轮的 now 是真实墙钟还是被偏移过的钟"
 * 这件事，落盘时必须留痕（契约 §七 ②：`timeSource`／`offsetSeconds`／`atReal` 写进既有轮档）。
 * 于是把**判据**放在本件（只认 `ports/clock.ts` 的端口 ＋ 一个可选能力探针），
 * 让产品侧（`adapters/ui-api-wired.ts`）只依赖本件，而**不认识** `adapters/dev-window.ts`：
 * 删掉观察窗那三个文件，产品照样编译、照样跑。
 *
 * ## 它做什么（只有一件事）
 * 钟**带** `timeSource()` 能力 ⇒ 往轮档对象**末尾追加**三格并返回新对象；
 * 钟**不带**这个能力（＝产品默认的真实墙钟）⇒ **原对象原样返回**（同一个引用）。
 * 于是「不设 `PRODUCT_DEV` 时产品输出逐字相同」不是靠 if 判断，而是靠"没有这个能力"这一事实。
 *
 * ## 它不做什么
 * 不改轮档里既有的任何键、不改它们的顺序、不改产品算出的任何值；不读文件、不写文件、不看 env。
 */

import type { ClockSource } from '../ports/clock.js';

/** 时间源口径读数：`real`＝真实墙钟（偏移 0）；`test`＝被偏移过的钟。 */
export interface TimeSourceReading {
  readonly source: 'real' | 'test';
  /** 偏移（秒）；`0` ＝真实墙钟。 */
  readonly offsetSeconds: number;
  /** 本轮的"现在"（＝真实 ＋ 偏移）。 */
  readonly atEpochSeconds: number;
  /** 真实墙钟此刻（留痕用：`test` 时它才是真时间）。 */
  readonly atRealEpochSeconds: number;
}

/** 带 `timeSource()` 能力的钟（谁愿意自报口径谁实现它；产品默认钟不实现）。 */
export interface TimeSourceCapable extends ClockSource {
  timeSource(): TimeSourceReading;
}

/**
 * **一只可设偏移的钟**（＝测试时钟的类型；实现在观察窗件 `adapters/dev-window.ts` 里）。
 * 类型放这里的理由：`cli/serve.ts` 要声明"要么是真实墙钟、要么是这只钟"，
 * 而它**不该**为了一个类型去 import 观察窗（关掉开发者模式时那个文件根本不存在也要能编译）。
 */
export interface TestClock {
  readonly clock: TimeSourceCapable;
  read(): TimeSourceReading;
  set(offsetSeconds: number): TimeSourceReading;
  reset(): TimeSourceReading;
}

/** 探一次钟的口径：不带能力 ⇒ `null`（**不猜**成 `real`）。 */
export function readTimeSource(clock: ClockSource): TimeSourceReading | null {
  const probe = (clock as Partial<TimeSourceCapable>).timeSource;
  if (typeof probe !== 'function') return null;
  const reading = probe.call(clock);
  return {
    source: reading.source,
    offsetSeconds: reading.offsetSeconds,
    atEpochSeconds: reading.atEpochSeconds,
    atRealEpochSeconds: reading.atRealEpochSeconds,
  };
}

/**
 * 轮档留痕：钟带 `timeSource()` 能力时往 `payload` **末尾**追加 `timeSource`／`offsetSeconds`／`atReal`；
 * 否则返回**同一个对象**（落盘字节与加这层之前逐字相同）。
 */
export function stampTimeSource(payload: unknown, clock: ClockSource): unknown {
  const reading = readTimeSource(clock);
  if (reading === null) return payload;
  if (typeof payload !== 'object' || payload === null || Array.isArray(payload)) return payload;
  return {
    ...(payload as Record<string, unknown>),
    timeSource: reading.source,
    offsetSeconds: reading.offsetSeconds,
    atReal: reading.atRealEpochSeconds,
  };
}
