/**
 * core/numeric/dominance-load.ts —— **支配 `emo_dominance` 的负载「序数」表**（只读面 ＋ 结构校验）
 *
 * 出处（逐字，行号指向原句所在行）：
 * - `派生量与动力学.md` **L161**「**支配 `emo_dominance`** —— 有符号:」
 * - `派生量与动力学.md` **L163**「| 维度 | 对支配的负载 |」
 * - `派生量与动力学.md` **L165**「| 愤怒 | **正,最高** |」／**L166**「| 喜悦 / 厌恶 | 正 |」
 *   ／**L167**「| 接纳 | 正,弱 |」／**L168**「| 悲伤 | 负 |」／**L169**「| 恐惧 | **负,最高** |」
 *   ／**L170**「| 惊讶 | 近 0 |」
 * - `派生量与动力学.md` **L172**「## 2.5 `emo_dominance` 应删」（下一节的处置；本表不替它做决定）
 *
 * ⚠️ 资产只给**方向语汇**（`+`／`−`／最高／弱／近 0），**没有给负载值** ⇒
 * 本文件只落「哪几维有负载、方向是哪个、排在第几档」，**一个数都不写**。
 */

/** 方向语汇（资产 L165–L170 的原样词；`signed` 只是**正负号**，不是量值）。 */
export type DominanceSign = 'positive' | 'negative' | 'near-zero';

/** 一档：资产一格可能有多个维度（L166「喜悦 / 厌恶」在同一格）。 */
export interface DominanceLoadEntry {
  readonly dimensionIds: readonly string[];
  readonly sign: DominanceSign;
  readonly loadWord: string;
  readonly sourceLine: string;
}

/** 支配负载表（行序＝L165–L170；**不拆 L166 那一格**，按资产原样记）。 */
export const DOMINANCE_LOAD_ENTRIES: readonly DominanceLoadEntry[] = [
  { dimensionIds: ['emo_anger'], sign: 'positive', loadWord: '正,最高', sourceLine: 'L165' },
  { dimensionIds: ['emo_joy', 'emo_disgust'], sign: 'positive', loadWord: '正', sourceLine: 'L166' },
  { dimensionIds: ['emo_acceptance'], sign: 'positive', loadWord: '正,弱', sourceLine: 'L167' },
  { dimensionIds: ['emo_sadness'], sign: 'negative', loadWord: '负', sourceLine: 'L168' },
  { dimensionIds: ['emo_fear'], sign: 'negative', loadWord: '负,最高', sourceLine: 'L169' },
  { dimensionIds: ['emo_surprise'], sign: 'near-zero', loadWord: '近 0', sourceLine: 'L170' },
];

/** 两处「最高」（L165 正侧／L169 负侧）——**两个不同维度**，不是同一维的最大值。 */
export const DOMINANCE_LOAD_EXTREMES = { positiveTopId: 'emo_anger', negativeTopId: 'emo_fear' } as const;

/** 表破了（形状层面）。 */
export class DominanceLoadError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DominanceLoadError';
  }
}

/** 表自检：恰六行、每行至少一维、维度 id 不重复、方向语汇在册、行号非空。 */
export function assertDominanceLoadTable(entries: readonly DominanceLoadEntry[] = DOMINANCE_LOAD_ENTRIES): number {
  if (entries.length !== 6) {
    throw new DominanceLoadError(`支配负载表行数≠6（L165–L170）：实得 ${String(entries.length)}`);
  }
  const flat = entries.flatMap((entry) => [...entry.dimensionIds]);
  const signs: readonly string[] = ['positive', 'negative', 'near-zero'];
  const bad = entries.filter(
    (entry) => entry.dimensionIds.length === 0 || entry.sourceLine === ''
      || !signs.includes(entry.sign) || entry.loadWord === '',
  );
  if (bad.length > 0 || new Set(flat).size !== flat.length) {
    throw new DominanceLoadError(`支配负载表破了：坏行=${String(bad.length)}／维度数=${String(flat.length)}／去重后=${String(new Set(flat).size)}`);
  }
  return flat.length;
}

/** 引用层面：表里每一维都必须在调用方给的权威名单内（本文件不裁名单）。 */
export function assertDominanceLoadDimensions(
  entries: readonly DominanceLoadEntry[],
  authoritativeIds: readonly string[],
): number {
  const known = new Set(authoritativeIds);
  const flat = entries.flatMap((entry) => [...entry.dimensionIds]);
  const foreign = flat.filter((id) => !known.has(id));
  if (foreign.length > 0) {
    throw new DominanceLoadError(`维度不在权威名单内：${foreign.join('／')}`);
  }
  return flat.length;
}

/** 按维度取它那一档；维度不在表内 ⇒ 抛（不兜底成 0）。 */
export function dominanceLoadOf(dimensionId: string, entries: readonly DominanceLoadEntry[] = DOMINANCE_LOAD_ENTRIES): DominanceLoadEntry {
  const hit = entries.find((entry) => entry.dimensionIds.includes(dimensionId));
  if (hit === undefined) {
    throw new DominanceLoadError(`维度不在支配负载表内（L165–L170）：${dimensionId}`);
  }
  return hit;
}
