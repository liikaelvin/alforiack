/**
 * adapters/base-writeback.ts —— 〔R68〕**把成长算出的新底色真的写回基座**（唯一写回口）
 *
 * ## 病根（R66 静态审查，图 2）
 * `creed-induction-wire.ts:⑦` 把「升核／换核 ⇒ 底色重算」算出来了，但**只进读数**
 * （`ui-api.ts` 的 `readings.creed.affectionRecompute`），断面里的基座一格没变：
 * 升核等于白算。挡住回写的是回合末那道**断面级**断言（`ui-api.ts:assertSnapshotBaseUnchanged`）——
 * 它是 R62 为「抖动不许写基线」立的，却对**每一轮**生效，连成长那一轮也一起挡了。
 *
 * ## 本件做什么（三件，都不新造算式）
 * ```
 * ① applyBaseWriteback(snapshot, write)  纯函数：把新基座并进这一轮的内存断面
 *                                        （`character.affectionBase`）；并给出要落盘的那一格
 *                                        （`initParams.affectionBase` —— 既有块，不建第二份存储）。
 * ② writeBaseBack(path, write)           落盘：读回既有 `initParams` → 换 `affectionBase` →
 *                                        `core/init/init-params.ts:writeInitParams`（既有原子写＋写后逐位回读）。
 * ③ assertWritebackSource(write)         来路闸：**只对 `ascension`／`core-swap` 放行**，抖动一律拒
 *                                        （`core/numeric/base-layer.ts:assertBaseWriteSource` 原样调）。
 * ```
 *
 * ## 口径（逐条对齐 R62／R68）
 * - **只有成长这条来路能写基座**：`write.source` 只可能是 `ascension`／`core-swap`（类型即闸），
 *   写入前再过一次 `assertBaseWriteSource`（放行前先认来路，不靠调用方自觉）。
 * - **抖动那一轮 `write === null`** ⇒ 本件一个数都不动，断面级断言照旧全量执行（见 `ui-api.ts`）。
 * - **不建第二份存储**：基座落**既有**顶层 `initParams.affectionBase`（R50 的块，`/init/profile` 写的那一份）。
 *   读侧派生视图（`core/derive/snapshot-view.ts`）确认这一格后就拿它当 `character.affectionBase`。
 * - **缺就报缺**：断面没有 `initParams` 块（旧断面／没走 `/init/profile`）⇒ 回写**不落盘**并写明原因，
 *   不另造一个块顶替，也不拿 `classId` 现算一份。
 */
import { initParamsOfSnapshot, writeInitParams, type InitParams } from '../core/init/init-params.js';
import { assertBaseWriteSource } from '../core/numeric/base-layer.js';
import type { Snapshot } from '../core/snapshot.js';
import type { AffectionWriteBack } from './creed-induction-wire.js';

/** 纯函数的产出：并好的内存断面 ＋ 要落盘的那一格。 */
export interface BaseWritebackPatch {
  /** 合并后的断面（`character.affectionBase` ＝新基座；其余字段原样）。 */
  readonly snapshot: Snapshot;
  /** 要落盘的既有块（`initParams.affectionBase`）。 */
  readonly initParams: { readonly affectionBase: Readonly<Record<string, number>> };
  /** 逐维差值（只有动的维；对账用）。 */
  readonly delta: Readonly<Record<string, number>>;
}

/** 落盘结果：没写就带原因（`written:false` 时 `reason` 非空）。 */
export interface BaseWritebackWrite {
  readonly written: boolean;
  readonly path: string | null;
  readonly key: string | null;
  readonly chars: number | null;
  readonly verified: boolean;
  readonly source: string;
  readonly reason: string | null;
}

/**
 * **来路闸**：写回前先认来路（`ascension`／`core-swap` 在册；其余抛）。
 * @throws 来路不在 `BASE_WRITE_SOURCES` ⇒ 抛（原文点明来路）
 */
export function assertWritebackSource(write: AffectionWriteBack): void {
  assertBaseWriteSource(write.source, 'adapters/base-writeback.ts:底色回写（只放行 ascension／core-swap）');
}

/**
 * **纯函数**：把新基座并进这一轮的内存断面。
 * - `character.affectionBase` 换成新基座（逐维全换，不并旧值——旧的几维已经「移除旧核 push」过了）；
 * - 断面其余字段**一格不动**（当前值 `character.affection` 属于抖动层，本件不碰）。
 */
export function applyBaseWriteback(snapshot: Snapshot, write: AffectionWriteBack): BaseWritebackPatch {
  assertWritebackSource(write);
  const delta: Record<string, number> = {};
  for (const [dim, value] of Object.entries(write.after)) {
    const before = write.before[dim];
    if (typeof before === 'number' && value !== before) delta[dim] = value - before;
  }
  const character = snapshot.character as unknown as Record<string, unknown>;
  return Object.freeze({
    snapshot: { ...snapshot, character: { ...character, affectionBase: { ...write.after } } as Snapshot['character'] },
    initParams: Object.freeze({ affectionBase: Object.freeze({ ...write.after }) }),
    delta: Object.freeze(delta),
  });
}

/**
 * **落盘**：把新基座写进断面顶层**既有**的 `initParams.affectionBase`（`writeInitParams`：原子写＋写后逐位回读）。
 *
 * - 缺 `initParams` 块 ⇒ `{written:false, reason}`（不建第二份存储、不拿现算值顶）；
 * - 写失败 ⇒ **抛**（让入口如实报错，不静默跳过）；
 * - 其余字段（`personaAxes`／`resting`／`axes`／`classId`／`at`）原样抄回去，不重算。
 */
export function writeBaseBack(snapshotPath: string, write: AffectionWriteBack): BaseWritebackWrite {
  assertWritebackSource(write);
  if (snapshotPath.trim() === '') throw new Error('[base-writeback] 落盘缺断面路径（不猜默认文件）');
  const read = initParamsOfSnapshot(snapshotPath);
  if (read.params === null) {
    return Object.freeze({
      written: false,
      path: snapshotPath,
      key: null,
      chars: null,
      verified: false,
      source: write.source,
      reason: `断面没有顶层 \`initParams\` 块（${read.reason ?? '原因未知'}）⇒ 新基座无处落盘（不建第二份存储、不拿现算值顶）`,
    });
  }
  const params: InitParams = { ...read.params, affectionBase: write.after };
  const result = writeInitParams(snapshotPath, params);
  return Object.freeze({
    written: true,
    path: result.path,
    key: result.key,
    chars: result.chars,
    verified: result.verified,
    source: write.source,
    reason: null,
  });
}
