/**
 * core/subconscious/emergent-material.ts —— **涌现文本 ⇒ 一段材料**（H90·rw）
 *
 * ## 只做一件事：把**已经存在的**涌现文本递成材料
 * 涌现文本的**唯一生产者**是 `./recall.ts:renderRecallText`（`RecallResult.text`，§8.5「记忆中涌现出：」＋条目＋说明行）；
 * 影子读取 `./shadow-read.ts` 已经把它读成 `ShadowReadReading.emerged`（空 ⇒ 标记字面 `SHADOW_NO_EMERGENCE`）。
 * 本件**不重写、不重排、不裁剪**这段字，只做两件事：
 * 1. 把「这一轮没调 recall」与「调了但没想起来」**分开**（前者 ⇒ `null`，后者 ⇒ 显式标记）；
 * 2. 把标记字面换成**材料里用的那一句**（`（本轮无涌现）`）——空就**明确写**，不静默（简报判据②）。
 *
 * ## 纪律
 * - **不给结论、不带数字**：本件不追加任何推断句、不加条目数／份额／计数（`itemCount` 只在读数里，不进文本）；
 * - **零模型／零时钟／零随机／零魔数**：没有阈值、没有默认值；
 * - **只读**：不写状态、不落盘、不改台账；同输入逐字同输出。
 * - **坏读数即抛**：`emerged` 非串／空串、`itemCount` 与标记字面自相矛盾 ⇒ `fail(...)` 点名（不兜底）。
 *
 * ## 与「没调」的区别（不许互换，判据同 `./attention-window.ts` 的空窗口）
 * - `reading === undefined`（本轮**没接**影子读取，例：`deps.subconscious.shadowRead` 未给）⇒ `null`；
 *   「没读取」不是「没涌现」，所以本件**不写**（本轮）无涌现）——那会冒充一次读过的结论；
 * - `reading.skipped === 'empty-clue'`（用户这轮没说话 ⇒ `recall` 没调）⇒ 同样 `null`（理由同上）；
 * - `itemCount === 0`（真调了、窗口里一条也没有）⇒ 返回标记文本（判据②要的显式标记）；
 * - `itemCount > 0` ⇒ 原样递出 `emerged`。
 */

import { SHADOW_NO_EMERGENCE, type ShadowReadReading } from './shadow-read.js';

/** 统一抛法（同仓风格：前缀标模块，不兜底、不静默）。 */
function fail(message: string): never {
  throw new Error(`[subconscious] ${message}`);
}

/** 「本轮没有涌现」在**材料里**的字面（判据②：空窗口必须有显式标记，不许静默）。 */
export const EMERGENT_EMPTY_MARK = '（本轮无涌现）';

/** 一段涌现材料（材料侧的形态；`text` 直接进提示词，**不再加工**）。 */
export interface EmergentMaterial {
  /** 材料文本：非空 ⇒ `ShadowReadReading.emerged` 逐字；空窗口 ⇒ `EMERGENT_EMPTY_MARK`。 */
  readonly text: string;
  /** `true`＝本轮真调了 `recall` 但一条涌现也没有（`text` 即标记）。 */
  readonly empty: boolean;
  /** 涌现条目数（**只作读数**，不进 `text`）。 */
  readonly itemCount: number;
}

/**
 * 涌现读数 ⇒ 材料（纯函数）。判据逐条见文件头。
 *
 * 返回 `null` 只有两种来源，且**都与「无涌现」不同**：
 * ① 本轮没接影子读取（`reading === undefined`）；② 影子读取没跑（`skipped === 'empty-clue'`）。
 */
export function emergentMaterialOf(reading: ShadowReadReading | null | undefined): EmergentMaterial | null {
  if (reading === null || reading === undefined) return null;
  if (typeof reading !== 'object') fail(`涌现读数须为 ShadowReadReading 对象：${JSON.stringify(reading)}`);
  if (reading.skipped === 'empty-clue') return null; // 没调 recall ⇒ 不冒充「无涌现」
  const emerged = reading.emerged;
  if (typeof emerged !== 'string' || emerged === '') {
    fail(`涌现读数的 emerged 须为非空串（空则用标记字面 ${SHADOW_NO_EMERGENCE}，不静默）：${JSON.stringify(emerged)}`);
  }
  const itemCount = reading.itemCount;
  if (typeof itemCount !== 'number' || !Number.isInteger(itemCount) || itemCount < 0) {
    fail(`涌现读数的 itemCount 须为 ≥0 的整数：${JSON.stringify(itemCount)}`);
  }
  if (itemCount === 0) {
    if (emerged !== SHADOW_NO_EMERGENCE) {
      fail(`涌现读数自相矛盾：itemCount=0 但 emerged 不是标记字面（${SHADOW_NO_EMERGENCE}）：${JSON.stringify(emerged)}`);
    }
    return Object.freeze({ text: EMERGENT_EMPTY_MARK, empty: true, itemCount: 0 });
  }
  if (emerged === SHADOW_NO_EMERGENCE) {
    fail(`涌现读数自相矛盾：itemCount=${String(itemCount)} 但 emerged 是标记字面（没有条目却有涌现文本）：${JSON.stringify(emerged)}`);
  }
  return Object.freeze({ text: emerged, empty: false, itemCount });
}
