/**
 * adapters/axis-writeback.ts —— 〔R109〕**把成长算出的 13 轴当前值真的写回断面**（唯一写回口）
 *
 * ## 为什么存在这一件
 * `creed-induction-wire.ts:⑦b` 把「升核／换核 ⇒ 13 轴重算」算出来了（`rebaseAxes`），但那只是读数：
 * 轴当前值要落到**同一个件**里，下一轮才有「上一次的那一份」可当基线。所有者裁定
 * （`team/DECISIONS-xinyun.md` #52）：「轴值 ＝ 初始值 ＋ Σ（当前有效核心记忆在该轴上的增减）」。
 *
 * ## 三件事（都不新造算式、不建第二套存储）
 * ```
 * ① writeAxesBack(path, write)      落盘：读回既有 `initParams` → 换 `axisValues`（**当前值**）
 *                                   → `core/init/init-params.ts:writeInitParams`（既有原子写＋写后逐位回读）
 *                                   **`axes`（初始值）一个字不动**。
 * ② assertAxisWritebackSource(write) 来路闸：只对 `ascension`／`core-swap` 放行（共用 `BASE_WRITE_SOURCES`）
 *                                   ＋ 按值闸：前态 → 后态必须是 `rebaseAxes` 算出来的那一份（逐根相等）。
 * ③ axisValuesOfSnapshot(path)      只读：断面里 13 轴当前值（缺块／缺格 ⇒ `null`，不拿初始值冒充当前值）
 * ```
 *
 * ## 口径
 * - **不建第二份存储**：轴当前值落**既有**顶层 `initParams` 块的 `axisValues` 格（R50 的块），紧挨着初始值 `axes`。
 * - **初始值永不改**：本件只写 `axisValues`；`axes` 逐位抄回（写后 `writeInitParams` 也会逐位回读核对）。
 * - **缺就报缺**：断面没有 `initParams` 块 ⇒ 回写**不落盘**并写明原因（不另造一个块顶替）。
 * - **抖动轮一格不写**：`write === null` 时入口不调本件（读数见 `_tmp/r109/neg.md`）。
 */
import { initParamsOfSnapshot, writeInitParams, type InitParams } from '../core/init/init-params.js';
import { assertAxesUnchanged, assertAxisWriteSource } from '../core/numeric/base-layer.js';
import type { AxisWriteBack } from './creed-induction-wire.js';

/** 落盘结果：没写就带原因（`written:false` 时 `reason` 非空）。 */
export interface AxisWritebackWrite {
  readonly written: boolean;
  readonly path: string | null;
  readonly key: string | null;
  readonly chars: number | null;
  readonly verified: boolean;
  readonly source: string;
  readonly reason: string | null;
}

/**
 * **来路闸 ＋ 按值闸**：写回前先认来路（`ascension`／`core-swap` 在册；其余抛），
 * 再核「要写的这一份」确实是 `rebaseAxes` 的前态＋增量算出来的（不是别人顺手的改动）。
 * @throws 来路不在 `BASE_WRITE_SOURCES`／后态与前态差量与 `write.rebase` 不符 ⇒ 抛
 */
export function assertAxisWritebackSource(write: AxisWriteBack): void {
  assertAxisWriteSource(write.source, 'adapters/axis-writeback.ts:轴值回写（只放行 ascension／core-swap）');
  // 按值闸：这次要写的「后态」必须**逐根等于** `rebaseAxes` 算出来的那一份（不是别人顺手的改动）。
  assertAxesUnchanged(write.rebase.axes, write.after, 'adapters/axis-writeback.ts:轴值回写（后态必须等于 rebaseAxes 的读数）');
}

/**
 * **落盘**：把 13 轴当前值写进断面顶层**既有**的 `initParams.axisValues`（`writeInitParams`：原子写＋写后逐位回读）。
 *
 * - 缺 `initParams` 块 ⇒ `{written:false, reason}`（不建第二份存储、不拿初始值顶）；
 * - 写失败 ⇒ **抛**（让入口如实报错，不静默跳过）；
 * - 其余字段（`axes`／`personaAxes`／`resting`／`affectionBase`／`classId`／`at`）原样抄回去，不重算。
 */
export function writeAxesBack(snapshotPath: string, write: AxisWriteBack): AxisWritebackWrite {
  assertAxisWriteSource(write.source, 'adapters/axis-writeback.ts:轴值回写（只放行 ascension／core-swap）');
  if (snapshotPath.trim() === '') throw new Error('[axis-writeback] 落盘缺断面路径（不猜默认文件）');
  const read = initParamsOfSnapshot(snapshotPath);
  if (read.params === null) {
    return Object.freeze({
      written: false,
      path: snapshotPath,
      key: null,
      chars: null,
      verified: false,
      source: write.source,
      reason: `断面没有顶层 \`initParams\` 块（${read.reason ?? '原因未知'}）⇒ 13 轴当前值无处落盘（不建第二份存储、不拿初始值顶）`,
    });
  }
  // 盘上有当前值格 ⇒ 这次要替换的那一份必须就是它（别的路径动过轴值就停下）；
  // 旧断面没有这一格 ⇒ 基线由「初始值 ＋ 旧核心集」现算，盘上无从比对，**如实跳过并在读数里写明**。
  const previousAxisValues = read.params.axisValues;
  if (previousAxisValues !== undefined) {
    assertAxesUnchanged(
      previousAxisValues,
      write.before,
      'adapters/axis-writeback.ts:轴值回写（盘上的当前值必须等于这次要替换的那一份）',
    );
  }
  const params: InitParams = { ...read.params, axisValues: write.after };
  const result = writeInitParams(snapshotPath, params);
  return Object.freeze({
    written: true,
    path: result.path,
    key: result.key,
    chars: result.chars,
    verified: result.verified,
    source: write.source,
    reason: previousAxisValues === undefined
      ? '盘上没有 `initParams.axisValues` 格（R109 之前的断面）⇒ 基线由「初始值＋旧核心集」现算，未与盘上比对'
      : null,
  });
}

/** **只读**：断面里 13 轴的当前值（缺 `initParams` 块／缺 `axisValues` 格 ⇒ `null`，不拿初始值冒充当前值）。 */
export function axisValuesOfSnapshot(snapshotPath: string): Readonly<Record<string, number>> | null {
  const read = initParamsOfSnapshot(snapshotPath);
  return read.params?.axisValues ?? null;
}
