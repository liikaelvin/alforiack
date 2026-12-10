/**
 * types/base-layer.ts —— **基线层的形状**（纯类型；R62）
 *
 * 只描述「一份断面里属于**基线**的那两块」：`character.affectionBase`（内存视图里的基线六维）
 * 与顶层 `initParams.affectionBase`（初始化那一刻落盘的那一份）。
 * 判据在 `core/numeric/base-layer.ts`：抖动的每一步都不许让这两块变。
 */

/** 一份断面里的两块基线（缺块 ⇒ 空表；不拿当前值顶）。 */
export interface SnapshotBaseBlocks {
  /** `character.affectionBase`（感情基线六维；B2 起由视图现算、盘上不落）。 */
  readonly affectionBase: Readonly<Record<string, number>>;
  /** 顶层 `initParams.affectionBase`（`POST /init/profile` 那一次算出的那一份）。 */
  readonly initParamsAffectionBase: Readonly<Record<string, number>>;
}
