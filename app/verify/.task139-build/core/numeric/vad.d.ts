/**
 * core/numeric/vad.ts —— **VAD 合成**(附录 §2,逐维公式已补全)
 *
 * 出处:`team/spec-stage3-appendix.md` §2(源 `派生量与动力学` §2.2–2.5 L82–177)。
 *
 * - **不写** `V = Σ wᵢ·dimᵢ`(会把「又高兴又难过」与「两样都没有」算成同一个数);
 * - `P = Σ(正向维 × 权重)`,`N = Σ(负向维 × 权重)`;**正向维＝喜悦/接纳/期待**,
 *   **负向维＝悲伤/厌恶/恐惧/愤怒**,**惊讶中性(不进 P 也不进 N)**;
 * - `emo_valence = P − N`(净值);`emo_ambivalence = min(P,N)`(矛盾度);
 * - **第五对(趋近/疏离)不参与 P/N,也不进 A/D** ⇒ VAD 由 **8 维**合成,不是 10 维;
 * - `emo_arousal = min(1, Σ 负载 × 维度)`,负载次序:恐惧 ＞ 愤怒/惊讶 ＞ 期待 ＞ 喜悦/厌恶 ＞ 悲伤 ＞ 接纳;
 * - **支配(`emo_dominance`)已删**(§2.5:没有任何消费者)。
 *
 * ⚠️ **权重与负载的具体值文档未载**(只给结构/次序)⇒ 由调用方传入(见 `undetermined` 登记)。
 *
 * ## ★ 与**衰减分档**的关系:两个分组,用途不同 —— **不是冲突**
 * | 分组 | 用途 | 惊讶 | 接纳 | 厌恶 | 出处 |
 * |---|---|---|---|---|---|
 * | **VAD 价性分组**(本文件) | P/N、净值、矛盾度 | **中性**(不进 P/N) | 正向(进 P) | 负向(进 N) | 附录 §2 |
 * | **衰减分档**(已批准速率挂在它上面) | 情绪**衰减速率**取值 | 正性档 | 其余档 | 其余档 | 值提案 §一 / §四 |
 *
 * ⇒ 同一维度在两个分组里位置不同**是允许的**:它们回答的问题不同(价性 vs 衰减快慢)。
 *   本文件只实现**价性分组**;另一个分组写在 `app/data/approved-values-stage3.json` 的 `_meta.groupings`。
 */
import type { Resolved } from '../../types/numeric.js';
/** 正向维(进 P)。 */
export declare const POSITIVE_DIMENSIONS: readonly string[];
/** 负向维(进 N)。 */
export declare const NEGATIVE_DIMENSIONS: readonly string[];
/** 中性维(**不进 P 也不进 N**);唤醒里仍有负载。 */
export declare const NEUTRAL_DIMENSIONS: readonly string[];
/** 第五对:**不参与 VAD**,也不进唤醒/支配。 */
export declare const FIFTH_PAIR: readonly string[];
/** 唤醒负载**次序**(高→低;具体负载值未载)。 */
export declare const AROUSAL_LOAD_ORDER: readonly string[];
/** 一个非负质量:`Σ(维 × 权重)`;权重未给、或该维缺值 ⇒ 未定。 */
export declare function mass(dimensions: readonly string[], values: Readonly<Record<string, number>>, weights: Readonly<Record<string, number | null | undefined>> | null | undefined): Resolved<number>;
/** VAD 结果(支配已删)。 */
export interface VadResult {
    readonly p: number;
    readonly n: number;
    readonly valence: number;
    readonly ambivalence: number;
    readonly arousal: number;
}
/** 唤醒:`min(1, Σ 负载 × 维度)`(非负、加性)。 */
export declare function arousal(values: Readonly<Record<string, number>>, loads: Readonly<Record<string, number | null | undefined>> | null | undefined): Resolved<number>;
/** 由 8 维(不含第五对)合成 VAD。 */
export declare function composeVad(values: Readonly<Record<string, number>>, weights: Readonly<Record<string, number | null | undefined>> | null | undefined, loads: Readonly<Record<string, number | null | undefined>> | null | undefined): Resolved<VadResult>;
