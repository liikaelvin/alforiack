/**
 * core/appraisal-delta.ts —— **评价六数**（五个推动量 ＋ 一个瞬时惊讶）
 *
 * 出处（所有者定稿）：
 * - H177：「去掉期待，惊讶改成瞬间状态：存在一轮，不拉动，瞬时变化。」
 * - **H192（本单）**：「`接纳` 不是句子拉动维，是**关系向度**」——依据设计 `变量定义.md:463`：
 *   「前四对：评价→情绪；第五对：感情状态＋当前情绪→关系冲动」；接纳属后者（"此刻愿不愿不设防"
 *   取决于感情，不取决于他刚说哪句）⇒ 编码器输出**从 7 个数降为 6 个**：
 *   `d_joy, d_sadness, d_disgust, d_fear, d_anger`（5 个 Δ）＋ `surprise`（瞬时）。
 *   接纳改由 `core/emotion9.ts:acceptanceOf`（感情状态＋当前情绪）算。
 * - **H207（本单）**：第十维 `d_relief`（舒缓）进评价层——提示词 `prompts/emotion.v3.md` 已按八个数出
 *   `{d_joy, d_sadness, d_acceptance, d_disgust, d_fear, d_anger, d_relief, surprise}`（其中 `d_acceptance`
 *   已由 H192 退役，仍抛错）。本件因此把 `d_relief` 列为**可选键**：
 *   **键在 ⇒ 必须是 −1…1 的有限数；键不在 ⇒ 该维「未判」，解析结果里就没有这个键（`undefined`）。
 *   绝不补 0**（补 0 ＝ 把「没判」说成「没有舒缓」，这一维就永远为 0，等于假上线）。
 *
 * ## 与旧六维**并存**
 * `core/appraisal.ts`（六维 `appr_*`）**一行未改**：本件不 import 它、不改它、不转发它。
 *
 * ## 硬口径
 * - **6 个必需键**：五个 `d_*`（每维**推入量**，−1…1）＋ `surprise`（0…1，**瞬时**）；
 *   加 **1 个可选键** `d_relief`（H207；缺＝未判）。
 * - `surprise: null` ＝ **判不了**（键必须在、值可以为 null）⇒ **不补 0**（`null` ≠ 0）。
 * - **出现 `d_acceptance` ⇒ 抛错点名**（防止旧服务／旧回复混入：它已不属于本层）。
 * - 非 JSON／非对象／多键／缺键／非有限数／越界 ⇒ 抛 `AppraisalDeltaError` 并**点名**。
 * - 提示词**只有那一句话**：无档案、无记忆、无世界（材料面由调用方决定，本件不组材料）。
 */

/** 五个推动维的键名（恰好五个；顺序＝报数顺序）。 */
export const APPRAISAL_DELTA_DIMS = ['d_joy', 'd_sadness', 'd_disgust', 'd_fear', 'd_anger'] as const;
export type AppraisalDeltaDim = (typeof APPRAISAL_DELTA_DIMS)[number];

/** 瞬时惊讶的键名（**不是**推动维）。 */
export const SURPRISE_KEY = 'surprise' as const;

/**
 * 〔H207〕第十维（舒缓）的键名：**可选**推动维。
 * 与 `core/emotion10.ts:RELIEF_KEY` 同一个字符串（本件不 import 情绪件，避免评价层依赖情绪层）。
 */
export const RELIEF_DELTA_KEY = 'd_relief' as const;

/** 〔H192〕**已退役**的旧键：出现即抛错点名（不再属于评价层，改由关系向度算）。 */
export const RETIRED_DELTA_KEY = 'd_acceptance' as const;

/** 六个数（五推动维 ＋ 一个瞬时惊讶）＋ 可选第六个推动量 `d_relief`。 */
export interface AppraisalDelta {
  readonly d_joy: number;
  readonly d_sadness: number;
  readonly d_disgust: number;
  readonly d_fear: number;
  readonly d_anger: number;
  /**
   * 〔H207〕舒缓的推入量 −1…1。
   * **可选**：键不在 ⇒ **未判**（不推进该维、读数记 `source:'missing'`）；**不补 0**。
   */
  readonly d_relief?: number;
  /** 瞬时惊讶 0…1；`null` ＝ 判不了（**不补 0**，不参与累积）。 */
  readonly surprise: number | null;
}

/** 推动量的闭区间：**每维推入量** −1…1（负＝往回推）。 */
export const PUSH_RANGE: readonly [number, number] = [-1, 1];
/** 惊讶的闭区间 0…1（**不带好坏**：只有量，没有方向）。 */
export const SURPRISE_RANGE: readonly [number, number] = [0, 1];

/** 解析失败（形状／类型／越界）；消息里点名是哪一维、值是多少。 */
export class AppraisalDeltaError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AppraisalDeltaError';
  }
}

/** 提示词·系统句（**一句话**；不给人格档案、不给记忆）。 */
export const APPRAISAL_DELTA_SYSTEM =
  '你是推理器，不是角色：只读她刚收到的那一句话，判断它在五个情绪维上各被推了多少、惊讶有多少，只出数、不出话；除那一句话外不给任何材料（无档案、无记忆）。';

/** 提示词·输出要求（逐字进提示词：6 键恰好、一行、惊讶瞬时且不带好坏）。 */
export const APPRAISAL_DELTA_OUTPUT_RULE = [
  '=== 输出 ===',
  `只输出**一行** JSON 对象，恰好这六个键：${APPRAISAL_DELTA_DIMS.join('、')}、${SURPRISE_KEY}。`,
  `${APPRAISAL_DELTA_DIMS.join('／')} 是**每维推入量**：−1 到 1（0＝这一维没被推，负＝往回推）。`,
  `不要输出 ${RETIRED_DELTA_KEY}（〔H192〕接纳不是句子拉动维，已改为关系向度，不由本层判）。`,
  'surprise 是**瞬时**惊讶：0 到 1，只在这一轮存在、不累加；**不带好坏**（不给正负，不表示喜欢或讨厌）；判不了就写 null，不要写 0 顶替。',
  '不要代码块、不要解释、不要多余字段。同一句话应给同一答案（温度 0）。',
].join('\n');

/** 严格解析：非 JSON／非对象／多键／缺键／非有限数／越界／旧键 ⇒ 抛 `AppraisalDeltaError` 点名。 */
export function parseAppraisalDelta(reply: string): AppraisalDelta {
  const text = reply.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new AppraisalDeltaError(`评价六数回复不是 JSON（前 120 字：${reply.slice(0, 120)}）`);
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new AppraisalDeltaError(`评价六数回复不是对象（前 120 字：${reply.slice(0, 120)}）`);
  }
  const got = parsed as Record<string, unknown>;
  // 〔H192〕旧键出现 ⇒ 点名抛（不静默忽略：那是旧服务／旧回复混入的信号）。
  if (RETIRED_DELTA_KEY in got) {
    throw new AppraisalDeltaError(
      `评价六数回复出现已退役字段：${RETIRED_DELTA_KEY}=${JSON.stringify(got[RETIRED_DELTA_KEY]) ?? 'undefined'}（〔H192〕接纳已改为关系向度，不由评价层判；该键必须不出现）`,
    );
  }
  const allowed: readonly string[] = [...APPRAISAL_DELTA_DIMS, RELIEF_DELTA_KEY, SURPRISE_KEY];
  const extra = Object.keys(got).filter((key) => !allowed.includes(key));
  if (extra.length > 0) throw new AppraisalDeltaError(`评价层回复多出字段：${extra.join('／')}（只许 ${allowed.join('／')}）`);
  const out: Record<string, number | null> = {};
  for (const dim of APPRAISAL_DELTA_DIMS) {
    if (!(dim in got)) throw new AppraisalDeltaError(`评价六数回复缺字段：${dim}`);
    const value = got[dim];
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      throw new AppraisalDeltaError(`评价六数字段 ${dim} 不是有限数：${JSON.stringify(value) ?? 'undefined'}`);
    }
    const [low, high] = PUSH_RANGE;
    if (value < low || value > high) throw new AppraisalDeltaError(`评价六数字段 ${dim} 越界：${value}（允许 ${low}–${high}）`);
    out[dim] = value;
  }
  if (!(SURPRISE_KEY in got)) throw new AppraisalDeltaError(`评价六数回复缺字段：${SURPRISE_KEY}`);
  // 〔H207〕`d_relief` 是**可选**键：在 ⇒ 校验（−1…1 有限数）；不在 ⇒ **未判**，结果里不放这个键（不补 0）。
  if (RELIEF_DELTA_KEY in got) {
    const relief = got[RELIEF_DELTA_KEY];
    if (typeof relief !== 'number' || !Number.isFinite(relief)) {
      throw new AppraisalDeltaError(`评价层字段 ${RELIEF_DELTA_KEY} 不是有限数：${JSON.stringify(relief) ?? 'undefined'}（未判就不要给这个键，不要写 0 顶替）`);
    }
    const [low, high] = PUSH_RANGE;
    if (relief < low || relief > high) throw new AppraisalDeltaError(`评价层字段 ${RELIEF_DELTA_KEY} 越界：${relief}（允许 ${low}–${high}）`);
    out[RELIEF_DELTA_KEY] = relief;
  }
  const surprise = got[SURPRISE_KEY];
  if (surprise === null) {
    out[SURPRISE_KEY] = null; // 判不了：键在、值为 null（**不补 0**）
  } else if (typeof surprise !== 'number' || !Number.isFinite(surprise)) {
    throw new AppraisalDeltaError(`评价六数字段 ${SURPRISE_KEY} 不是有限数也不是 null：${JSON.stringify(surprise) ?? 'undefined'}`);
  } else {
    const [low, high] = SURPRISE_RANGE;
    if (surprise < low || surprise > high) throw new AppraisalDeltaError(`评价六数字段 ${SURPRISE_KEY} 越界：${surprise}（允许 ${low}–${high}）`);
    out[SURPRISE_KEY] = surprise;
  }
  return Object.freeze(out) as unknown as AppraisalDelta;
}
