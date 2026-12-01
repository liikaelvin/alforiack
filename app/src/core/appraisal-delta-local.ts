/**
 * core/appraisal-delta-local.ts —— **六数编码器的 Node 侧客户端**（H190 本地优先；H192 降为六数）
 *
 * 一句话 ⇒ 六个数，走本机常驻服务（`app/scripts/emotion-delta-serve.py`，默认 `http://127.0.0.1:8093/infer`）。
 * 本件**只是客户端**：不加载模型、不读盘、不联网到本机以外的任何地址。
 *
 * ## 硬口径
 * - **失败必报**：连接失败／超时／非 2xx／坏 JSON／坏形状 ⇒ 抛 `AppraisalDeltaLocalError`，消息里点名
 *   `s5`、**完整 infer URL**、阶段与原始 cause／status／字段。**绝不静默回退、绝不补 0**。
 * - 形状对齐 `AppraisalDelta`（`core/appraisal-delta.ts` 的六键）：严格校验恰好六键、有限数、值域
 *   （推动量 −1…1、惊讶 0…1）。
 * - 〔H192〕**旧七键服务返回 `d_acceptance` ⇒ 抛错点名**（接纳已改关系向度，不由本层判）：
 *   旧服务（含 `d_acceptance` 与 `undetermined`）在这里被挡住，**不静默通过**。
 */

import type { AppraisalDelta } from './appraisal-delta.js';
import { APPRAISAL_DELTA_DIMS, PUSH_RANGE, RELIEF_DELTA_KEY, RETIRED_DELTA_KEY, SURPRISE_KEY, SURPRISE_RANGE } from './appraisal-delta.js';

/** 默认 infer 地址（只绑本机回环）。 */
export const LOCAL_DELTA_DEFAULT_BASE_URL = 'http://127.0.0.1:8093';
/** 默认超时（单句预算 30ms；100ms 已是宽限，不是容量）。 */
export const LOCAL_DELTA_DEFAULT_TIMEOUT_MS = 100;

/** 客户端失败（点名：阶段／URL／原文；**不吞、不降级、不补数**）。 */
export class AppraisalDeltaLocalError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AppraisalDeltaLocalError';
  }
}

/** 客户端入参（`baseUrl`／`timeoutMs` 由调用方给；缺省＝本机 8093／100ms）。 */
export interface AppraisalDeltaLocalOptions {
  readonly baseUrl?: string;
  readonly timeoutMs?: number;
}

/** 客户端产出：六数（`AppraisalDelta`）。〔H192〕不再有「未判维登记」（`d_acceptance` 不属本层）。 */
export interface AppraisalDeltaLocalResult {
  readonly delta: AppraisalDelta;
}

/** 错误原因摘要（含 Node fetch 的 `cause.code`，如 `ECONNREFUSED`）。 */
function causeText(error: unknown): string {
  if (!(error instanceof Error)) return String(error);
  const cause = (error as { cause?: { code?: unknown; message?: unknown } }).cause;
  const code = typeof cause?.code === 'string' ? cause.code : undefined;
  const message = typeof cause?.message === 'string' ? cause.message : undefined;
  if (code !== undefined && message !== undefined) return `${error.message}（cause ${code}: ${message}）`;
  if (code !== undefined) return `${error.message}（cause ${code}）`;
  if (message !== undefined) return `${error.message}（cause ${message}）`;
  return error.message;
}

/** 严格校验服务响应（六键／有限数／值域；旧键出现即抛）。 */
function checkedOf(raw: unknown, url: string): AppraisalDeltaLocalResult {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    throw new AppraisalDeltaLocalError(`[s5] 本地评价六数：响应不是 JSON 对象（${url}；stage=shape；got=${JSON.stringify(raw)}）`);
  }
  const got = raw as Record<string, unknown>;
  // 〔H192〕判据⑤：旧服务的七键（含 `d_acceptance`／`undetermined`）**报错而非静默通过**。
  if (RETIRED_DELTA_KEY in got) {
    throw new AppraisalDeltaLocalError(
      `[s5] 本地评价六数：响应出现已退役字段（${url}；stage=retired；got=${RETIRED_DELTA_KEY}=${JSON.stringify(got[RETIRED_DELTA_KEY]) ?? 'undefined'}；〔H192〕接纳已改为关系向度，旧七键服务不被接受）`,
    );
  }
  const allowed: readonly string[] = [...APPRAISAL_DELTA_DIMS, RELIEF_DELTA_KEY, SURPRISE_KEY];
  const extra = Object.keys(got).filter((key) => !allowed.includes(key));
  if (extra.length > 0) {
    throw new AppraisalDeltaLocalError(`[s5] 本地评价六数：响应多出字段（${url}；stage=shape；extra=${extra.join('／')}）`);
  }
  const delta: Record<string, number | null> = {};
  for (const dim of APPRAISAL_DELTA_DIMS) {
    if (!(dim in got)) throw new AppraisalDeltaLocalError(`[s5] 本地评价六数：响应缺字段（${url}；stage=shape；missing=${dim}）`);
    const value = got[dim];
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      throw new AppraisalDeltaLocalError(`[s5] 本地评价六数：字段 ${dim} 不是有限数（${url}；stage=shape；got=${JSON.stringify(value) ?? 'undefined'}）`);
    }
    const [low, high] = PUSH_RANGE;
    if (value < low || value > high) {
      throw new AppraisalDeltaLocalError(`[s5] 本地评价六数：字段 ${dim} 越界（${url}；stage=shape；got=${value}；允许 ${low}–${high}）`);
    }
    delta[dim] = value;
  }
  if (!(SURPRISE_KEY in got)) throw new AppraisalDeltaLocalError(`[s5] 本地评价六数：响应缺字段（${url}；stage=shape；missing=${SURPRISE_KEY}）`);
  const surprise = got[SURPRISE_KEY];
  if (typeof surprise !== 'number' || !Number.isFinite(surprise)) {
    throw new AppraisalDeltaLocalError(`[s5] 本地评价六数：字段 ${SURPRISE_KEY} 不是有限数（${url}；stage=shape；got=${JSON.stringify(surprise) ?? 'undefined'}）`);
  }
  const [sLow, sHigh] = SURPRISE_RANGE;
  if (surprise < sLow || surprise > sHigh) {
    throw new AppraisalDeltaLocalError(`[s5] 本地评价六数：字段 ${SURPRISE_KEY} 越界（${url}；stage=shape；got=${surprise}；允许 ${sLow}–${sHigh}）`);
  }
  delta[SURPRISE_KEY] = surprise;
  // 〔H207〕`d_relief` **可选**：服务给了就校验（−1…1 有限数）；没给 ⇒ 该维「未判」，不补 0、不记 0。
  if (RELIEF_DELTA_KEY in got) {
    const relief = got[RELIEF_DELTA_KEY];
    if (typeof relief !== 'number' || !Number.isFinite(relief)) {
      throw new AppraisalDeltaLocalError(`[s5] 本地评价：字段 ${RELIEF_DELTA_KEY} 不是有限数（${url}；stage=shape；got=${JSON.stringify(relief) ?? 'undefined'}）`);
    }
    const [low, high] = PUSH_RANGE;
    if (relief < low || relief > high) {
      throw new AppraisalDeltaLocalError(`[s5] 本地评价：字段 ${RELIEF_DELTA_KEY} 越界（${url}；stage=shape；got=${relief}；允许 ${low}–${high}）`);
    }
    delta[RELIEF_DELTA_KEY] = relief;
  }
  return Object.freeze({ delta: Object.freeze(delta) as unknown as AppraisalDelta });
}

/**
 * 本地推理一句 ⇒ 六数。**任何失败都抛 `AppraisalDeltaLocalError`**（点名 s5／URL／阶段／原文），
 * 不返回补 0 的假数，也不替调用方决定回退。
 */
export async function inferAppraisalDeltaLocal(
  text: string,
  options: AppraisalDeltaLocalOptions = {},
): Promise<AppraisalDeltaLocalResult> {
  const baseUrl = (options.baseUrl ?? LOCAL_DELTA_DEFAULT_BASE_URL).replace(/\/+$/, '');
  const timeoutMs = options.timeoutMs ?? LOCAL_DELTA_DEFAULT_TIMEOUT_MS;
  const url = `${baseUrl}/infer`;
  if (typeof text !== 'string' || text.trim() === '') {
    throw new AppraisalDeltaLocalError(`[s5] 本地评价六数：入参文本为空（${url}；stage=input）`);
  }
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
    throw new AppraisalDeltaLocalError(`[s5] 本地评价六数：timeoutMs 非法（${url}；stage=input；got=${String(timeoutMs)}）`);
  }
  let response: { readonly status: number; readonly text: () => Promise<string> };
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ text }),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    const stage = error instanceof Error && error.name === 'TimeoutError' ? 'timeout' : 'connect';
    throw new AppraisalDeltaLocalError(`[s5] 本地评价六数 HTTP 失败（${url}；stage=${stage}；timeoutMs=${timeoutMs}）：${causeText(error)}`);
  }
  let body: string;
  try {
    body = await response.text();
  } catch (error) {
    throw new AppraisalDeltaLocalError(`[s5] 本地评价六数读响应失败（${url}；stage=read；status=${response.status}）：${causeText(error)}`);
  }
  if (response.status !== 200) {
    throw new AppraisalDeltaLocalError(`[s5] 本地评价六数：服务非 2xx（${url}；stage=status；status=${response.status}；body=${body.slice(0, 200)}）`);
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(body);
  } catch (error) {
    throw new AppraisalDeltaLocalError(`[s5] 本地评价六数：响应不是 JSON（${url}；stage=json；body=${body.slice(0, 200)}）：${causeText(error)}`);
  }
  return checkedOf(parsed, url);
}
