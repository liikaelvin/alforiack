/**
 * adapters/world-refusal-code.ts —— **世界门拒绝的细分码 → HTTP 响应体**（`task-182`／A3）
 *
 * ## 这个模块解决什么
 * 世界门（缺 `env_nature`／`env_civ` 某一维或两维）拒绝时，**HTTP 响应体里要能读到细分码**：
 * `world-required-nature`（缺自然维）／`world-required-civ`（缺人文维）／`world-required-both`（两维都缺）。
 * 细分码的**唯一产生地**仍是纯函数 `core/compile/world.ts` 的 `validateWorld().code`——
 * 本模块**只在服务边界把它原样带出去**，不重算、不改词、不新增取值。
 *
 * ## 落在既有信封结构里
 * 既有错误信封＝`{ code, reason }`（`local-service.ts` 的 `catch` 里那一处 `send(response, 500, …)`）。
 * 服务层**只认"`Error.code` 是个非空字符串"就照抄进 `code`**，认不出（没有该字段／空串）
 * ⇒ **原样回退** `handler-failed`（＝改前行为逐字不变）。
 * ⇒ **不新造信封**：细分码走的是既有 `code` 字段；`reason` 仍是 `error.message`（文案未改）。
 */

/** 世界门细分拒绝码（**逐字**；与 `core/compile/world.ts` 的 `validateWorld().code` 同一组取值）。 */
export const WORLD_REFUSAL_CODES: readonly string[] = ['world-required-nature', 'world-required-civ', 'world-required-both'];

/** 兜底码：`validateWorld` 说 `ok=false` 却给不出非空 `code` 时用它（**不发明新的码**）。 */
const FALLBACK: string = 'world-required-both';

/**
 * 取一个**非空**的细分码：非字符串／空串 ⇒ 回退 {@link FALLBACK}（**只有这一处回退**）。
 * 注意：本函数**不校验**码在不在这三者之内——`validateWorld` 是唯一产生地，此处不重算它的结论。
 */
export function worldRefusalCode(code: string | null | undefined): string {
  return typeof code === 'string' && code !== '' ? code : FALLBACK;
}

/** 带细分码的 `Error`：`code` 字段＝细分码；`message`＝调用方给的**原有文案**（一字不改）。 */
export function worldRefusalError(code: string | null | undefined, message: string): Error {
  const error = new Error(message);
  (error as Error & { code?: string }).code = worldRefusalCode(code);
  return error;
}

/**
 * 服务层**发送**侧的取值口径：一个东西带不带细分码、带的是哪个。
 * - 带非空字符串 `code` ⇒ 用它（**原样**，不认得的字面量也照抄）；
 * - 否则 ⇒ `fallback`（服务层传 `'handler-failed'` ⇒ 改前行为逐字不变）。
 */
export function refusalCodeOf(error: unknown, fallback: string): string {
  const raw = (error as { code?: unknown } | null | undefined)?.code;
  return typeof raw === 'string' && raw !== '' ? raw : fallback;
}
