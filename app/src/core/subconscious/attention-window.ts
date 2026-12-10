/**
 * core/subconscious/attention-window.ts —— **注意力窗口快照 ＋ 焦点**（H89·aw）
 *
 * ## 只做一件事：把**已有窗口**的份额读出来，并给一个 `focus`
 * 份额算式、排序、窗口容量**都已经有实现**，且在 `recall.ts` 里是唯一份：
 * - 份额＝该点强度 ÷ 窗口内强度之和（`recall.ts:666`，Σ份额＝1；强度全 0 ⇒ 1/点数）；
 * - 窗口＝`lit`，**已按份额降序**（`recall.ts:271` 类型注释、`:432` 比较器 `compareByShare`、`:692` 排序）；
 * - 容量＝`⌈候选数·(1−唤醒)⌉`（`recall.ts` 的 `slotsOf`）。
 * ⇒ **本件不算份额、不重排、不重算容量**：再造一份＝第三套窗口（禁）。
 * 本件只按 `lit` 的原序摊成 `items:[{pointId,share}]`，`focus = items[0]?.pointId ?? null`。
 *
 * ## 与 `layers.ts:1141 layerWindows` 的关系（报告须写清）
 * 层窗口 `LayerWindow`／`layerWindows()` 是**另一套**窗口（按层摊份额、未被触发的层不分配）。
 * 本件**不合并两套窗口**：只读 `recall` 的窗口（`RecallResult.lit`），一个 `LayerWindow` 也不吃、不产。
 * 合并须另开单（`layers.ts:76` 已自述属另一处改动）。
 *
 * ## `items[0]` 的歧义陷阱（别读错对象）
 * `RecallResult.items`（`recall.ts:277`）是 **§8.5 文本条目**，交集的句子**排最前**（判据⑥）——它**不是**份额序。
 * 所以 `focus` 只能取 `lit[0].pointId`；本件的 `items` 是**新数组**（`lit` 的投影），**不是** `RecallResult.items`。
 *
 * ## 空窗口**不编**
 * `lit` 为空 ⇒ `{ items: [], focus: null }`（逐字）；**不**用 `''`／`'-'`／任取一个点冒充焦点。
 * 「没调 `recall`」（空线索）与「调了但没想起来」（空窗口）**是两件事**：前者在调用方记 `null`（见 `shadow-read.ts`），
 * 后者是本件的空窗口对象 —— 两者**不许互换**。
 *
 * ## 收据字段（供核验方复算 Σshare，本件不判）
 * `strengthSum`／`windowSlots`／`candidateCount` 从 `RecallResult` **原样透传**，本件不重算。
 *
 * ## 纪律
 * 零模型／零时钟／零随机／零魔数：本件不读时钟、不用 `Math.random`、没有阈值与默认值
 * （唯一的数 `1e-9` 是**份额和的浮点容差**，与 `recall.ts:841 assertRecallResult` 同一个容差，不是新判据）。
 * 只读：不写状态、不落盘、不进提示词；同输入逐字同输出。
 *
 * ## 未接（如实申报，不在本卡做）
 * - **不算重要性**：`L = f(当次注意力焦点, 点亮次数)` 的映射**未载**，登记在
 *   `core/numeric/overlay-v2.ts:FLOOR_OF_IMPORTANCE_PENDING` —— 本件只交出 `share` 这个读数，
 *   「按 share 加权」的**加权算式本身**不在本件（也不许在这里自定一个数）；
 * - **不进提示词**：表达层要用的「全部 items」由调用方从**同一个快照对象**取（下一个卡才接线）。
 */

import type { RecallResult } from './recall.js';

/** 统一抛法（同仓风格：前缀标模块，不兜底、不静默）。 */
function fail(message: string): never {
  throw new Error(`[subconscious] ${message}`);
}

/** 窗口里的一条：**只有** `pointId` 与 `share`（别的一律不抄进来）。 */
export interface AttentionWindowItem {
  readonly pointId: string;
  /** 份额，＝`RecallEntry.share` **原值**（本件不重算、不四舍五入）。 */
  readonly share: number;
}

/** 一次注意力窗口快照（**焦点＝首项，派生不新值**）。 */
export interface AttentionWindow {
  /** 按份额降序（序＝`RecallResult.lit` 的原序，本件不重排）。空窗口 ⇒ 空数组。 */
  readonly items: readonly AttentionWindowItem[];
  /** **焦点＝`items[0]?.pointId ?? null`**（派生，不新造一个值）。空窗口 ⇒ `null`。 */
  readonly focus: string | null;
  /** 窗口内强度之和（份额的分母，原样来自 `RecallResult.strengthSum`）。 */
  readonly strengthSum: number;
  /** 窗口容量（原样来自 `RecallResult.windowSlots`）。 */
  readonly windowSlots: number;
  /** 候选点数（窗口前，原样来自 `RecallResult.candidateCount`）。 */
  readonly candidateCount: number;
}

/** 份额和的浮点容差：与 `recall.ts:841` 同一个数（口径一致，不是新阈值）。 */
const SHARE_SUM_EPSILON = 1e-9;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isFiniteNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);

/**
 * **注意力窗口快照**（纯函数）：`items` ＝ `recall.lit` 的 `{pointId, share}` 投影（**原序**），
 * `focus` ＝ `items[0]?.pointId ?? null`。
 *
 * 断言（坏输入即抛，**不兜底、不返回半个快照**）：
 * - `recall` 须为对象且 `lit` 为数组（空数组合法＝空窗口）；
 * - 每条 `lit[]` 的 `pointId` 须为非空串、`share` 须为**有限非负数**；
 * - `lit` 须**按份额非升**（与 `recall.ts:432 compareByShare` 的份额那一维同序；逆序／乱序即抛，
 *   本件**不会替调用方排序**）；
 * - 非空窗口的份额之和须为 `1 ± 1e-9`（与 `assertRecallResult` 同一容差）；空窗口之和按 `0`（不校验）；
 * - `strengthSum`／`windowSlots`／`candidateCount` 须为有限非负数。
 */
export function attentionWindowOf(recall: unknown): AttentionWindow {
  if (!isRecord(recall)) fail(`注意力窗口输入须为 RecallResult 对象：${JSON.stringify(recall)}`);
  const rawLit = recall['lit'];
  if (!Array.isArray(rawLit)) fail(`注意力窗口输入.lit 须为数组：${JSON.stringify(rawLit)}`);
  const strengthSum = recall['strengthSum'];
  if (!isFiniteNumber(strengthSum) || strengthSum < 0) {
    fail(`注意力窗口输入.strengthSum 须为有限非负数：${JSON.stringify(strengthSum)}`);
  }
  const windowSlots = recall['windowSlots'];
  if (!isFiniteNumber(windowSlots) || windowSlots < 0) {
    fail(`注意力窗口输入.windowSlots 须为有限非负数：${JSON.stringify(windowSlots)}`);
  }
  const candidateCount = recall['candidateCount'];
  if (!isFiniteNumber(candidateCount) || candidateCount < 0) {
    fail(`注意力窗口输入.candidateCount 须为有限非负数：${JSON.stringify(candidateCount)}`);
  }

  const items: AttentionWindowItem[] = [];
  let shareSum = 0;
  let previousShare = Number.NaN;
  for (let index = 0; index < rawLit.length; index += 1) {
    const entry = rawLit[index];
    if (!isRecord(entry)) fail(`注意力窗口输入.lit[${index}] 不是对象：${JSON.stringify(entry)}`);
    const pointId = entry['pointId'];
    if (typeof pointId !== 'string' || pointId.length === 0) {
      fail(`注意力窗口输入.lit[${index}].pointId 须为非空串：${JSON.stringify(pointId)}`);
    }
    const share = entry['share'];
    if (!isFiniteNumber(share) || share < 0) {
      fail(`注意力窗口输入.lit[${index}].share 须为有限非负数：${JSON.stringify(share)}`);
    }
    if (index > 0 && share > previousShare) {
      fail(
        `注意力窗口输入.lit 须按份额非升（本件不替调用方排序）：lit[${index - 1}] share=${previousShare} < lit[${index}] share=${share}`,
      );
    }
    previousShare = share;
    shareSum += share;
    items.push(Object.freeze({ pointId, share }));
  }

  if (items.length > 0 && Math.abs(shareSum - 1) > SHARE_SUM_EPSILON) {
    fail(`注意力窗口非空 ⇒ 份额之和须为 1：${shareSum}`);
  }

  return Object.freeze({
    items: Object.freeze(items),
    focus: items.length === 0 ? null : (items[0] as AttentionWindowItem).pointId,
    strengthSum,
    windowSlots,
    candidateCount,
  });
}

/**
 * **查表**：某点在本轮窗口里分到的份额；**不在窗口里 ⇒ `null`**（＝本轮没分到注意力，不知道 ≠ 0）。
 *
 * 这只是把 `items` 读成一份查找（供「编码重要性按 share 加权」的使用方取读数）；
 * **加权算式本身未载**（`FLOOR_OF_IMPORTANCE_PENDING`），本件不写、不猜。
 */
export function shareOfPoint(window: AttentionWindow, pointId: string): number | null {
  if (typeof pointId !== 'string' || pointId.length === 0) {
    fail(`shareOfPoint.pointId 须为非空串：${JSON.stringify(pointId)}`);
  }
  if (!isRecord(window) || !Array.isArray(window.items)) {
    fail(`shareOfPoint.window 须为 AttentionWindow：${JSON.stringify(window)}`);
  }
  for (const item of window.items) {
    if (item.pointId === pointId) return item.share;
  }
  return null;
}
