/**
 * core/memory/topic-agent-shared.ts —— 拆分后的公共小件：本域报错前缀与对象判定（唯一一份实现）。
 */

/** 本域统一报错前缀（原文逐字）。 */
export function fail(message: string): never {
  throw new Error(`[memory] ${message}`);
}

/** 普通对象判定（数组与 null 都不算）。 */
export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** 去空白后取串；非字符串／空串 ⇒ `null`。 */
export function trimmedOrNull(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
}
