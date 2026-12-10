/**
 * adapters/charter-runtime-shared.ts —— 常驻 runtime 各件共用的小判据（抛法／对象与数的形状）
 *
 * 只放三件：统一抛法（前缀标模块）＋ `isPlainObject`／`isFiniteNumber`。不读盘、不持状态。
 */

/** 统一抛法（同仓风格：前缀标模块；不合形状即抛，不兜底）。 */
export function fail(message: string): never {
  throw new Error(`[charter-runtime] ${message}`);
}

export const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

export const isFiniteNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);
