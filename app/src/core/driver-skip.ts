/**
 * core/modules/driver-skip.ts —— 驱动「本拍不跑」的那一格（从 `due-settlement.ts` 拆出，避免它变长）
 *
 * 〔2026-12-09 所有者〕自主开口＝后续更新 ⇒ 心跳驱动整条关掉。装配方**不抛错**，回一句理由，
 * 读数记 `status:'missing'`（不是 `error`）：它不是这一拍出故障，是这条链还没放出来。
 */

/** 装配方的「这一拍不跑」+ 理由（理由原样进驱动读数）。 */
export interface DriverSkip {
  readonly skipReason: string;
}

/** 判别（不认 `skipReason` 以外的东西）。 */
export function isDriverSkip(value: unknown): value is DriverSkip {
  return typeof value === 'object' && value !== null && typeof (value as { skipReason?: unknown }).skipReason === 'string';
}
