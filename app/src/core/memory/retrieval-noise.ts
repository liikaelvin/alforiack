/**
 * core/memory/retrieval-noise.ts —— **§11.2 检索噪声 `s` 的取舍：反固化优先于稳定性**
 * （`记忆系统.md` L725–L730）
 *
 * ## 出处（原样句）
 * L725「## 11.2 检索噪声 `s`:偏大」；L727「**取舍是明确的:反固化优先于稳定性。**」；
 * L729「> `s` 太小 → 她**总是想起同样几件事** → **这是固化的另一种形式**。」
 *
 * ## 本文件补的是什么
 * 改前：`grep -rn "反固化|检索噪声" app/src` ⇒ **0 命中** ⇒ `s` 的**取舍方向**无处可查：
 * 调用方可以把 `s` 省掉（落到某个默认值）或取 0（`P(A)=1/(1+e^((τ−A)/0))` 在 `A≠τ` 处退化，
 * 检索恒取最强那条 —— 正是 L729 点名的「总是想起同样几件事」），**代码不报错**。
 * 现在：`requireNoiseParam` 只**判**参数是否在场且为正有限数，**不取任何数值**（不是写入口）。
 *
 * ## 数值纪律（R9）
 * 「**偏大**」的**量值／下限／默认值文档未载** ⇒ 本文件**不代拟**：`s` 一律由调用方传入，
 * 另须声明**取值来源**（`source`）；缺任一 ⇒ **抛错**，不补默认、不落 0。
 */

/** 取舍原样（L727）。 */
export const NOISE_TRADEOFF = '反固化优先于稳定性';
/** 「太小」的后果原样（L729）。 */
export const NOISE_TOO_SMALL_EFFECT = '她总是想起同样几件事 —— 这是固化的另一种形式';
/** 「偏大」的量值未载的口径声明（本文件不代拟）。 */
export const NOISE_MAGNITUDE_UNDETERMINED = '「s 偏大」的量值(L725)与下限未载 ⇒ 由调用方传入并声明来源,本文件不代拟';

/** 一次噪声参数登记的留档。 */
export interface NoiseParamOutcome {
  readonly s: number;
  readonly source: string;
  readonly tradeoff: string;
  readonly magnitudeUndetermined: string;
}

/**
 * 登记检索噪声 `s`（L725–L730）。
 *
 * - `s` 缺席／非数／非有限／`≤ 0` ⇒ **抛错**（`s = 0` 即 L729 的固化：检索恒取最强那条）；
 * - `source` 缺席或空 ⇒ **抛错**（「偏大」的量值未载，不许悄悄取一个默认值）；
 * - **不是写入口**：只判不写。
 */
export function requireNoiseParam(input: { readonly s?: number; readonly source?: string }): NoiseParamOutcome {
  const s = input.s;
  if (s === undefined) {
    throw new Error(`检索噪声 s 未给出(L725「偏大」):${NOISE_MAGNITUDE_UNDETERMINED} ⇒ 缺 ⇒ 不补默认值`);
  }
  if (!Number.isFinite(s) || s <= 0) {
    throw new Error(`检索噪声 s 必须是有限正数(L725／L729):收到 ${String(s)} ⇒ 否则 ${NOISE_TOO_SMALL_EFFECT}`);
  }
  const source = input.source;
  if (source === undefined || source.trim() === '') {
    throw new Error(`检索噪声 s 须声明取值来源(L725 只给方向、未给量值):空 ⇒ 不代拟`);
  }
  return { s, source, tradeoff: NOISE_TRADEOFF, magnitudeUndetermined: NOISE_MAGNITUDE_UNDETERMINED };
}
