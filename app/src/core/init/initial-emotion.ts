/**
 * core/init/initial-emotion.ts —— **确认时生成初始情绪十维**（`f1`）
 * 依据：`team/spec-snapshot.md` §二（`character.emotion`＝当前值；缺项进 `gaps`，不许用 0 填）／
 *       `team/spec-preset-gen.md` §2（26 值＋3 待定；待定项**不给值**，不以 0／0.5 冒充）、§3（不偏＝区间中点，钳制口径）。
 * 式子：**初值 = clamp(preset 值, 参数区间)**——与 `core/init/s6-compose.ts` 同一口径 `clamp(base + offset, [low, high])`；
 *       初始化这一步没有偏移（`s5-offset` 未给）⇒ 初值就是 `base` 本身，不新造数。
 * 来源：静息值＝断面 `preset.values` 的 `emo_*` 原值（`adapters/preset-feed.ts` 同一取数口径）；
 *       区间＝`core/compile/param-ranges.ts:PARAM_RANGE_BANDS`（与 `preset-gen` 取端点的**同一份**区间数据源，不另抄数字）。
 * 维数：十维清单取 `core/emotion10.ts:EMOTION10`（〔R44·G2〕改前取区间表 `emo_` 前缀 ⇒ 只九维；见 `initialEmotionIds` 注释）；
 *       待定维（`emo_surprise` 等）**不填数**，进 `pending`／`gaps`。
 */
import { PARAM_RANGE_BANDS } from '../compile/param-ranges.js';
import { EMOTION10 } from '../emotion10.js';

/** 情绪十维的 id 前缀（`core/id-authority.ts`：情绪层 10 项 id 一律 `emo_` ＋ 英文维名）。 */
export const INITIAL_EMOTION_PREFIX = 'emo_';
/** 初始情绪的产出：有值维（区间表顺序）／待定维（不填数）／缺项说明（逐条进断面 `gaps`）。 */
export interface InitialEmotion {
  readonly emotion: Readonly<Record<string, number>>;
  readonly pending: readonly string[];
  readonly gaps: readonly string[];
}
const clamp = (x: number, low: number, high: number): number => Math.min(high, Math.max(low, x));

/** 情绪十维 id：**十维清单以 `core/emotion10.ts:EMOTION10` 为唯一事实源**（〔R44·G2〕根因修正）。
 *  改前从 `PARAM_RANGE_BANDS` 按 `emo_` 前缀取 ⇒ 该表只有九行（`emo_relief` 无区间桶，index 17 缺）⇒ 初始情绪少一维；
 *  而跨模块的十维口径本来就有两处声明（`core/proactive-rate.ts`〔H320〕按 `EMOTION10` 收面、
 *  `adapters/init-profile.ts:restingDimList()` ＝九维＋`emo_relief`）⇒ 本件与它们对齐，不另立第三份清单。 */
export function initialEmotionIds(): readonly string[] {
  return [...EMOTION10];
}

/**
 * 确认时算初始情绪：逐维 `clamp(preset 值, [low, high])`。
 * - 待定项（`pending` 里点名）⇒ **不填数**，只记名（不以 0／0.5 冒充）；
 * - `preset` 缺该项或不是有限数值 ⇒ 同样**不代拟**，只记 `gaps`；
 * - 区间缺失的维（区间表无该行）⇒ 不填数（十维 id 本就取自区间表，正常不会走到）。
 *
 * 〔R44·G2〕**本函数只产「预设值派生」的那几维**：它的入参 `values`＝`presetOf(bits).values`，里面**没有** `emo_relief`
 * （该维不是轴直取项、也不是式子项）⇒ 第十维的值不从这里出，而出 `core/init/snapshot-emotion.ts:restingTenOf`
 * （端点表 baseFallback）。所以「确认」回执里的 `emotionDims` 比断面 `character.emotion` 少一维（断面＝本函数几维＋`emo_relief`），
 * 这是口径不是漏算；断面那一份以 `emotionInitOfBits(bits)` 为准。
 */
export function initialEmotion(
  values: Readonly<Record<string, number | string>>,
  pending: readonly string[],
): InitialEmotion {
  const emotion: Record<string, number> = {}; const held: string[] = []; const gaps: string[] = [];
  for (const band of PARAM_RANGE_BANDS) {
    if (!band.id.startsWith(INITIAL_EMOTION_PREFIX)) continue;
    if (pending.includes(band.id)) {
      held.push(band.id);
      gaps.push(`情绪「${band.id}」：预设待定项（断面 preset.pending 之一）⇒ 初值不给值、不以 0／0.5 冒充`);
      continue;
    }
    const raw = values[band.id];
    if (typeof raw !== 'number' || !Number.isFinite(raw)) {
      held.push(band.id);
      gaps.push(`情绪「${band.id}」：断面 preset 无该维有限数值（${String(raw)}）⇒ 初值不代拟`);
      continue;
    }
    if (!(band.low <= band.high)) {
      held.push(band.id);
      gaps.push(`情绪「${band.id}」：区间非法 [${String(band.low)}, ${String(band.high)}] ⇒ 不钳制、不给值`);
      continue;
    }
    emotion[band.id] = clamp(raw, band.low, band.high);
  }
  return { emotion, pending: held, gaps };
}
