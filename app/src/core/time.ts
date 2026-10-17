/**
 * core/time.ts —— **时间契约的机制部分**(时刻 / `Δt` / 三种时基的换算)
 *
 * 形状(时刻)在 `../types/time.ts`;本文件只放**不能纯靠类型声明表达**的那部分。
 * 依据:`刺激与接口.md` §5.13.0b（`Δt = t_now − t_last`）;判定见 `team/spec-stage0.md` §1。
 *
 * 本文件**不含任何角色逻辑**:没有情绪、没有记忆、没有相位实现、没有轮次计数,
 * 也**没有任何真实定时器**(`setTimeout`/`Date.now` 在这里一次都不出现)。
 */

import type { TimeBaseMark, Timestamp } from '../types/time.js';

/**
 * **编译期断言(B1):时刻与裸数字双向不可互换。**
 * 条件类型在此**立即求值**:若二者哪天变得可互换,这两行会直接编译不过。
 */
type TimestampIsNotANumber = Timestamp extends number ? never : true;
type NumberIsNotATimestamp = number extends Timestamp ? never : true;
const timestampIsNotANumber: TimestampIsNotANumber = true;
const numberIsNotATimestamp: NumberIsNotATimestamp = true;

/**
 * **时间差(`Δt`)** —— 两个时刻之间的距离,量纲**秒**。
 *
 * ## ★ 为什么是 `class`,不是 `interface`(这条是判定 1.2 / B2 的成立条件)
 * `interface` 是**结构类型**:一旦 `Δt` 写成 `{ seconds: number }`,
 * 任何人都能写 `{ seconds: 5 }` **凭空造出一个 `Δt`** —— 契约就空了。
 * `class` 带一个 **TS 私有成员** ⇒ 它是**名义类型**:外部
 * ① 不能用对象字面量伪造(缺那枚私有成员,且私有成员连名字都点不到);
 * ② 不能 `new`(构造器私有)。
 * ⇒ **唯一的产生入口只有一个:`DeltaT.between(from, to)`(两个时刻相减)。**
 *
 * ## ★ 同时它**可构造** —— 这一点是被旧 `time.ts` 的教训逼出来的
 * 反例:判别字段若做成 `unique symbol`,类型就**根本构造不出来**,
 * 调用方只能写 `as Timestamp`,而**那一下铸币恰好把整条约束作废**。
 * 所以这里保留 `private readonly brand` 作为**真值**,
 * `DeltaT.between` 内部用 `new` **真的构造一次**,全程**不出现 `as`**。
 */
export class DeltaT {
  /**
   * **秒数** —— 判定 1.7 / B7:`Δt` **不许取不回来**。
   * 它是 `readonly` 公开字段,因此记录一旦带上时刻对,`Δt` 永远能还原出来(含跨停机)。
   */
  readonly seconds: number;

  /** 名义化标记(TS 私有):让对象字面量**无法**冒充 `Δt`。 */
  private readonly brand: 'delta-seconds' = 'delta-seconds';

  /** 构造器**私有** —— 外部连 `new` 都不行。 */
  private constructor(seconds: number) {
    this.seconds = seconds;
  }

  /**
   * **唯一的产生方式**:两个时刻相减(判定 1.2 / B2)。
   *
   * `from` 与 `to` 必须都是 `Timestamp` —— 因此「用轮数/次数当时间戳」
   * 「凭空造 `Δt`」在类型上都不成立。方向为 `to − from`,可为负。
   */
  static between(from: Timestamp, to: Timestamp): DeltaT {
    return new DeltaT(to.epochSeconds - from.epochSeconds);
  }
}

/**
 * **“多久一次”的统一形状**:任何时间规则都必须写成 `Δt` 的函数(判定 1.5 / B5)。
 *
 * ⇒ 这条类型本身就是 B5 的判定口:凡不能写成 `IntervalRule` 的时间规则,
 *   在类型层就**无处安放**。
 */
export type IntervalRule = (elapsed: DeltaT) => boolean;

/** 形状演示:**至少隔了 `interval` 才算一次**。 */
export function everyAtLeast(interval: DeltaT): IntervalRule {
  return (elapsed) => elapsed.seconds >= interval.seconds;
}

/** 形状演示:**等距真实时间**(日记每 24 小时就是这么写的,spec §1.8)。 */
export function everyExactly(interval: DeltaT): IntervalRule {
  return (elapsed) => elapsed.seconds === interval.seconds;
}

/**
 * **时基刻度之间的唯一换算入口**(判定 1.5 / B5)。
 *
 * 步 / 轮是**同一条轴上的刻度** —— 所以它们的换算只能是
 * “取两个刻度上的**时刻**相减”。这里**没有**第二个入口:
 * 不存在「步数 × 常数」「轮数 × 常数」这类写法。
 *
 * **原为三刻度(含 tick 的真实时间刻度)、现为事件驱动（2026-10-15 所有者裁定）**:
 * `tick` 一档已删;真实时间只在**事件到达**时进厂（`./event/entry.ts` 的 `openEvent` 读一次钟），
 * 本函数与 `DeltaT.between` **原样保留**（换算入口本身不随刻度名一起删）。
 */
export function elapsedBetweenMarks(from: TimeBaseMark, to: TimeBaseMark): DeltaT {
  return DeltaT.between(from.at, to.at);
}
