/**
 * core/init/s5-offset.ts —— S5「滑块位置 → 每项偏移量」（`design-init-flow.md` §二 S5）
 *
 * **口径来源（不新造）**：`team/archive/spec-band-mapping.md` §1「区间内位置 f ∈ [0,1]」＋
 * `值 = clamp(round(low + f × (high − low), 6), low, high)`、§2-2「不越区间」；档位→f 只用
 * `core/compile/band-map.ts` 的 `BAND_FRACTION`（不复制数字）。S5 只**换算**，不合成（S6 的事）。
 * **滑块→f（团队构造，算术恒等，非新数值）**：刻度 0–10 是尺，f = (p − 0)/(10 − 0) = p/10；
 * 中线 5 ⇒ f ＝ `BAND_FRACTION.M` ＝「不偏」的位置，故 5 不可选（所有者原话：「滑块必须偏、中线不可选」）。
 * **不做**：不给 `w_j`（`team/spec-preset-classes.md` §2③ 未拍板）、不合成初值、不为 `forced`／
 * `OWNER-n` 造数（照 `band-map` 挂起语义透传 `status`）。
 */
import { BAND_FRACTION } from '../compile/band-map.js';

/** 滑块刻度（源＝任务口径「0–10 刻度」）；中线 5 ⇒ f＝`BAND_FRACTION.M`，故不可选。 */
export const SLIDER_MIN = 0;
export const SLIDER_MAX = 10;
export const SLIDER_MID = 5;

/** 一项的输入面（取 `s4-defaults.json` 的 `rows[]`；挂起格的 `low/high/value` 为 `null`）。 */
export interface S5Item {
  readonly index: number; readonly paramId: string; readonly band: string;
  readonly status: string; readonly low: number | null; readonly high: number | null; readonly value: number | null;
}
/** 有值项：**方向＋幅度**（幅度＝相对该类基准值之差，带符号）。 */
export interface S5OffsetValue {
  readonly index: number; readonly paramId: string; readonly kind: 'value'; readonly fraction: number;
  readonly base: number; readonly value: number; readonly direction: 'high' | 'low' | 'none';
  readonly offset: number; readonly clamped: boolean;
}
/** 挂起项（`forced`／`OWNER-n`／无区间）：**不给偏移**，只透传原因。 */
export interface S5OffsetHeld {
  readonly index: number; readonly paramId: string; readonly kind: 'held'; readonly status: string; readonly reason: string;
}
export type S5OffsetRow = S5OffsetValue | S5OffsetHeld;

const round6 = (x: number): number => Math.round(x * 1e6) / 1e6;
const SLIDER_SPAN = SLIDER_MAX - SLIDER_MIN;

/** 刻度 → 区间内位置 f。越界／非整数刻度／中线 ⇒ 抛错（不静默兜底）。 */
export function sliderFraction(position: number): number {
  if (!Number.isInteger(position) || position < SLIDER_MIN || position > SLIDER_MAX) {
    throw new Error(`[s5-offset] 滑块刻度非法「${String(position)}」：须为 ${SLIDER_MIN}–${SLIDER_MAX} 的整数`);
  }
  const fraction = (position - SLIDER_MIN) / SLIDER_SPAN;
  if (fraction === BAND_FRACTION.M) {
    throw new Error(`[s5-offset] 刻度 ${position} 不可选：它落在档位 M 的位置（f=BAND_FRACTION.M=${String(BAND_FRACTION.M)}），即「不偏」`);
  }
  return fraction;
}

/** 单项：刻度 ⇒ 偏移量。基准值＝该项 `value`（S4 查表结果）；区间＝`low/high`。 */
export function offsetForItem(item: S5Item, position: number): S5OffsetRow {
  const fraction = sliderFraction(position);
  if (item.status !== 'value' || item.value === null || item.low === null || item.high === null) {
    return { index: item.index, paramId: item.paramId, kind: 'held', status: item.status, reason: `status=「${item.status}」：该格未给数（不得代填）` };
  }
  const { low, high, value: base } = item;
  if (!Number.isFinite(low) || !Number.isFinite(high) || low > high) {
    throw new Error(`[s5-offset] #${item.index} 区间非法：[${String(low)}, ${String(high)}]`);
  }
  const raw = low + fraction * (high - low);
  const clampedValue = round6(Math.min(high, Math.max(low, raw)));
  const offset = round6(clampedValue - base);
  const direction = offset > 0 ? 'high' : offset < 0 ? 'low' : 'none';
  return { index: item.index, paramId: item.paramId, kind: 'value', fraction, base, value: clampedValue, direction, offset, clamped: Math.abs(raw - clampedValue) > 1e-9 };
}

/** 全类：同一刻度 ⇒ 每项一行（顺序同输入；纯函数，同输入必得同结果）。 */
export function offsetsForClass(items: readonly S5Item[], position: number): readonly S5OffsetRow[] {
  return items.map((item) => offsetForItem(item, position));
}
