/**
 * core/trigger/support/clock.ts —— **墙钟的唯一实现处**（触发器之外一律只拿 `ClockSource` 端口）
 *
 * ## 口径（所有者定稿）
 * 「只有触发器能写入时间戳。」⇒ 本件是**新代码里**唯一读 `Date.now()` 的地方；
 * 其余各件只收 `ports/clock.ts:ClockSource`（既有端口），测试塞固定钟。
 *
 * ## 为什么放在 `support/` 而不是 `ports/`
 * `ports/clock.ts` 只**声明**「现在几点」（不实现，依据 `系统架构.md` §4.3／`施工决策.md` L147）。
 * 产品装配处的真实钟（`cli/serve.ts:realClock`）仍在入口层——本件给**触发器**一份同形的系统钟，
 * 供「没有宿主钟可注入」的自跑／判据使用；产品入口应注入它自己的那一只（同一个 `ClockSource` 口径）。
 *
 * ## 不做什么
 * - 不设缓存、不做节流：一次 `now()` 就是一次真读（同拍同源由调用方保证——`tick()` 只调一次）；
 * - 不返回毫秒：`ClockSource` 的量纲是 **epoch 秒**（`types/time.ts`）。
 */
import type { ClockSource } from '../../../ports/clock.js';

/**
 * **系统钟**：唯一读墙钟处。
 * `Math.floor` 把毫秒折成整秒——同一秒内的多次调用给出同一个数（去重口径按秒算，不至于因毫秒抖动换键）。
 */
export function systemClock(): ClockSource {
  return { now: () => ({ __kind: 'timestamp', epochSeconds: Math.floor(Date.now() / 1000) }) };
}

/**
 * **固定钟**（测试／判据用）：给一个数就永远是那个数，读钟次数可数。
 * 它不是「第二条时间源」——它一个墙钟字节都不读。
 */
export function fixedClock(epochSeconds: number): ClockSource & { readonly reads: () => number } {
  if (!Number.isFinite(epochSeconds)) throw new Error(`固定钟必须给有限数（epoch 秒）：${String(epochSeconds)}`);
  let reads = 0;
  return {
    now: () => {
      reads += 1;
      return { __kind: 'timestamp', epochSeconds };
    },
    reads: () => reads,
  };
}
