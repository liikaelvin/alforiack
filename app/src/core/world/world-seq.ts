/**
 * core/world/world-seq.ts —— **`world_seq` 单调递增序号 ＋ 「序号更大者＝新的」**（`世界系统.md` §2.6 L241–L252）
 *
 * 依据（逐字）：
 * - L243「世界事件带「单调递增序号」world_seq」
 * - L246「├─ 取出序号更大的事件 → 新的」
 * - L248「└─ 写回 cache_world_cursor = 当前最大序号」
 * - L254 表行「| **`cache_world_cursor`** | **缓存数据(她这一侧)** | **感知层**读取时更新 |」
 *   ⇒ **写者＝感知层，存放处＝缓存**（不是世界内部状态）
 *   ⇒ 本件只落**世界侧的纯判定**（序号守卫 ＋ 「哪些是新的」），**不落任何写回、不落任何缓存字段**。
 * - L274「`cache_attention` 决定她注意到什么」⇒ 「注意到的」过滤**不在本件**（属感知层＋缓存）。
 *
 * 零数值：序号原点常数**未载** ⇒ 本件只要求「整数、≥0」，「未读过」由调用方用 `null` 表示。
 * 落点边界：`world_seq` 作为**字段**挂在 `WorldObservation`（`app/src/types/world.ts`）**不属本单写域** ⇒ 本件只落判定。
 */

/** 这条处置的一句出处（L243 逐字）。 */
export const WORLD_SEQ_RULE = '世界事件带「单调递增序号」world_seq';

const isUint = (value: number): boolean => Number.isInteger(value) && value >= 0;

/** **「单调递增序号」守卫**（L243）：非空（R9）、逐个整数 ≥0、**严格递增**（并列即真抛）。 */
export function assertMonotonicWorldSeq(seqs: readonly number[]): void {
  if (seqs.length === 0) throw new Error('序号序列不得为空（R9：没有事件就没有可读的序号）');
  let previous: number | null = null;
  for (const [index, seq] of seqs.entries()) {
    if (!isUint(seq)) throw new Error(`world_seq 必须是 ≥0 的整数（L243「序号」），第 ${String(index)} 个收到 ${String(seq)}`);
    if (previous !== null && seq <= previous) {
      throw new Error(`world_seq 必须单调递增（L243）：第 ${String(index)} 个 ${String(seq)} 未大于上一个 ${String(previous)}`);
    }
    previous = seq;
  }
}

/** **「取出序号更大的事件 → 新的」**（L246）；`cursor === null` ＝ 调用方声明「未读过」。 */
export function newerThanCursor(cursor: number | null, seqs: readonly number[]): readonly number[] {
  if (cursor !== null && !isUint(cursor)) {
    throw new Error(`cache_world_cursor 必须是 ≥0 的整数或 null（L254），收到 ${String(cursor)}`);
  }
  assertMonotonicWorldSeq(seqs);
  return cursor === null ? [...seqs] : seqs.filter((seq) => seq > cursor);
}

/** **「写回 cache_world_cursor = 当前最大序号」**（L248）——只算值，**写回本身不在本件**。 */
export function maxWorldSeq(seqs: readonly number[]): number {
  assertMonotonicWorldSeq(seqs);
  return seqs[seqs.length - 1];
}
