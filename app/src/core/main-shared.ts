/**
 * core/main-shared.ts —— 游标／号发生器共用的**窄化小工具**（非数组对象判定）。
 */

/** 是不是「非数组的对象」（游标与号发生器读 JSON 后都用这一条判形状）。 */
export const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
