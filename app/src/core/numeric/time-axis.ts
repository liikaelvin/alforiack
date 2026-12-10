/**
 * core/numeric/time-axis.ts —— **时间轴（规格 A1-④1）**
 *
 * ## 口径（`app/reports/spec-a1-rest.md` §1.1）
 * **不存在定长 tick**：唯一时间轴＝真实时间。`Δt_sec = (t_now − t_last)/1000`
 * （两个 `Timestamp` 的毫秒差）。衰减／遗忘／巩固／日记一律以 `Δt_sec` 为自变量。
 * 该「每小时 tick」刻度已被所有者 2026-10-16 裁定**不得作依据**（`刺激与接口.md:1338`）
 * ⇒ 边界内**无值可给，也不记作已取值**（不是「取到了 tick 长度」）。
 *
 * ## 本文件不做换算
 * 「步」→「按 Δt 连续退」的**速率↔真实时间换算依据未取得**（见 `./decay.js` 顶部注释）
 * ⇒ 本文件只给**时间差**这一件原语，**不填任何速率、不自行换算**。
 */

/** 毫秒时间戳对（`Timestamp` 的数值形态）。 */
export interface TimestampPair {
  readonly nowMs: number;
  readonly lastMs: number;
}

/**
 * 真实时间差（**秒**）＝毫秒差 ÷ 1000，唯一时间轴。
 * 非有限值、或 `nowMs <= lastMs`（时间未前进／倒流）⇒ **抛错**，不静默取 0：
 * 取 0 会让衰减／遗忘「看起来没发生」，把倒流藏起来。
 */
export function deltaSeconds(pair: TimestampPair): number {
  const { nowMs, lastMs } = pair;
  if (!Number.isFinite(nowMs) || !Number.isFinite(lastMs)) {
    throw new Error(`时间戳必须是有限数，收到 now=${String(nowMs)} last=${String(lastMs)}`);
  }
  const seconds = (nowMs - lastMs) / 1000;
  if (!(seconds > 0)) {
    throw new Error(`Δt_sec 必须 > 0（真实时间只能前进），收到 ${String(seconds)}s（now=${String(nowMs)}ms last=${String(lastMs)}ms）`);
  }
  return seconds;
}

/** 毫秒差（**不除以 1000**）—— 只作审计／对账用，判据里不做自变量。 */
export function deltaMilliseconds(pair: TimestampPair): number {
  if (!Number.isFinite(pair.nowMs) || !Number.isFinite(pair.lastMs)) {
    throw new Error(`时间戳必须是有限数，收到 now=${String(pair.nowMs)} last=${String(pair.lastMs)}`);
  }
  return pair.nowMs - pair.lastMs;
}
