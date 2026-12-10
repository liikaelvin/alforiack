/**
 * core/subconscious/erode-by-m.ts —— **按模糊度 `m` 的意群侵蚀**（按比例、整体作用；不删原文）
 *
 * ## 出处（逐条照 `team/spec-forgetting.md`）
 * - `:8`「细节存全文，按细节自身的性质算一个模糊度，按比例把它最不重要的意群替换成乱码」；
 * - `:53`「单位＝意群……**意群可以切细一点**」；`:54`「**按比例、整体作用**：意群按重要程度排序，
 *   **从最不重要的开始**，丢 `m` 那一份」；`:55`「替换为 `▓`，替换后原文仍在（只是读出来是乱码）」；
 * - `:57` 例：「我想吃冰激凌」→ 十分钟后剩下「冰激凌」，而不是「我」。
 *
 * ## 与既有件的关系（**复用，一行不改**）
 * - `▓` 字符：`./erode.ts:94` 的 `ERODE_CHAR`（＝`garble.ts` 的 `GARBLE_CHAR`，全仓只有一处定义）；
 * - 组内替换：`erode(groupText, 1)`（`./erode.ts:261`）——档序沿用既有的「先虚词后实词、人称与专名最后」；
 * - 可替换字数（分母）：`replaceableCountOf`（`./erode.ts:179`，＝非空白字数）；**预算与分母同一口径**。
 *
 * ## 重要度：**本件不自造评分**
 * 全仓没有「意群重要度」字段（`./model.ts:130-144` 的 `SenseGroup` 只有
 * `text/start/end/sentenceId/t/f/scopes`；`grep importance` 只命中评价六维 `appr_importance`）
 * ⇒ 丢序由**调用方注入**：`groups[].order` 升序＝最不重要在前，且必须构成 `0..N−1` 的**全序**
 * （重复／跳号／篡改顺序 ⇒ 抛）。本件只负责「按给的序丢」。
 *
 * ## 预算口径（**双口径都报，避免整数化差值被当成不符**）
 * - `budget = ceil(m × replaceableCountOf(text))`（整份文本的非空白字数）；
 * - 按 `order` 升序把**整组**换掉，累计替换字数 **≥ budget** 即停（整组丢，不切半组）；
 * - `charRatio = 已替换字数 ÷ replaceableCountOf(text)`；`groupRatio = 选中组数 ÷ 组数`；
 * - 因整组丢，`charRatio` 可以略超 `m`，超出量不超过「最后一组占全文可替换字数的比例」
 *   （仪器 `_tmp/h84/fg/selftest.mjs` 逐点打这两条界）。
 * - 未落在任何 `groups` 里的可替换字数一并报成 `uncoveredReplaceableCount`——
 *   若意群没盖满全文，`m=1` 也不会把全文换完；这条**如实暴露**，不靠断言掩盖。
 *
 * ## 纪律
 * - **纯函数**：不读时钟／环境／随机；入参不动；返回冻结新对象；同输入逐字同输出。
 * - **不删原文**：`original` 原样带回；产物与原文**等长**，未替换位置**逐字相同**（本件自己断言）。
 * - **不静默**：非串／`m` 越界／组表不合法／组内无可替换字 ⇒ 抛，不兜底、不夹取。
 * - **未接线**：不碰 `erode-settle.ts`／`turn-write.ts`／`due-settlement.ts`；产品链仍是 `1 − 可读度`
 *   （`./erode.ts:131`），`spec-forgetting.md:4` 的取代**尚未接线**（PLAN `E7`）。
 */

import { ERODE_CHAR, erode, replaceableCountOf } from './erode.js';

/** 统一抛法（同仓 subconscious 风格）。 */
function fail(message: string): never {
  throw new Error(`[subconscious] ${message}`);
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isInteger = (value: unknown): value is number => typeof value === 'number' && Number.isInteger(value);

/**
 * 一个意群在**丢序**里的位置（本件不收「重要度评分」，只收全序）。
 * - `order`：`0..N−1` 的全序，**升序＝最不重要在前**（最先被换成 `▓`）；
 * - `start`／`end`：它在 `text` 里的偏移，左闭右开（与 `SenseGroup` 同口径）。
 */
export interface OpacityGroup {
  readonly order: number;
  readonly start: number;
  readonly end: number;
}

/** 严格键集（多一键／缺一键即抛）。 */
const GROUP_KEYS: readonly string[] = ['order', 'start', 'end'];

/** 一次按 `m` 的侵蚀结果（冻结；只报事实）。 */
export interface OpacityErosion {
  /** 侵蚀后的文本（被选中组的位置是 `▓`；其余位置与原文逐字相同）。 */
  readonly text: string;
  /** 原文（**原样保留**，不删）。 */
  readonly original: string;
  /** 本次用的模糊度（0–1）。 */
  readonly m: number;
  /** 被整组替换的组（按 `order` 升序）。 */
  readonly replacedGroupOrders: readonly number[];
  /** 被换成 `▓` 的字数。 */
  readonly replacedChars: number;
  /** 全文可替换字数（分母＝`replaceableCountOf(text)`）。 */
  readonly replaceableCount: number;
  /** 预算（`ceil(m × replaceableCount)`）——被替换字数的目标。 */
  readonly budget: number;
  /** `replacedChars ÷ replaceableCount`（整数化后的实测字数比）。 */
  readonly charRatio: number;
  /** 选中组数 ÷ 组数。 */
  readonly groupRatio: number;
  /** 没有任何意群覆盖的可替换字数（见头注：不盖满时 `m=1` 也不换完）。 */
  readonly uncoveredReplaceableCount: number;
}

/** 校验并规范化丢序表：全序 `0..N−1`、组非空、互不重叠、偏移合法且不超界。 */
function normalizeGroups(text: string, groups: unknown): readonly OpacityGroup[] {
  if (!Array.isArray(groups)) fail(`groups 须为数组：${JSON.stringify(groups)}`);
  const length = text.length;
  const parsed: OpacityGroup[] = [];
  for (const group of groups as readonly unknown[]) {
    if (!isRecord(group)) fail(`groups[] 须为对象：${JSON.stringify(group)}`);
    const actual = Object.keys(group).sort().join(',');
    const want = [...GROUP_KEYS].sort().join(',');
    if (actual !== want) fail(`groups[] 键不符（应为 ${want}）：${actual}`);
    const order = group['order'];
    const start = group['start'];
    const end = group['end'];
    if (!isInteger(order) || order < 0) fail(`groups[].order 须为非负整数：${JSON.stringify(order)}`);
    if (!isInteger(start) || start < 0) fail(`groups[].start 须为非负整数：${JSON.stringify(start)}`);
    if (!isInteger(end) || end < 0) fail(`groups[].end 须为非负整数：${JSON.stringify(end)}`);
    if (end > length) fail(`groups[].end 越界（text.length=${length}）：${end}`);
    if (!(end > start)) fail(`groups[] 须非空意群（end > start）：start=${start} end=${end}`);
    parsed.push(Object.freeze({ order, start, end }));
  }
  if (parsed.length === 0) fail('groups 不能为空：没有意群就没有「按重要度丢」的单位');
  // 全序：order 恰是 0..N−1 的一个排列
  const orders = [...parsed.map((g) => g.order)].sort((a, b) => a - b);
  for (let index = 0; index < orders.length; index += 1) {
    if (orders[index] !== index) {
      fail(`groups[].order 必须构成 0..${String(parsed.length - 1)} 的全序（重复或跳号）：${JSON.stringify(orders)}`);
    }
  }
  // 互不重叠（按偏移排序后检查）
  const byOffset = [...parsed].sort((a, b) => a.start - b.start || a.end - b.end);
  for (let index = 1; index < byOffset.length; index += 1) {
    const previous = byOffset[index - 1];
    const current = byOffset[index];
    if (previous === undefined || current === undefined) continue;
    if (current.start < previous.end) fail(`groups[] 相互重叠：${JSON.stringify(previous)} 与 ${JSON.stringify(current)}`);
  }
  for (const group of parsed) {
    if (replaceableCountOf(text.slice(group.start, group.end)) === 0) {
      fail(`groups[] 含无可替换字的组（全空白）：order=${group.order} start=${group.start} end=${group.end}`);
    }
  }
  return Object.freeze(parsed);
}

/**
 * **按 `m` 侵蚀一份细节**（spec `:53-55`）：整份文本为一个细节，`groups` 是它的意群切分 ＋ 丢序。
 *
 * - `m=0` ⇒ `text` 与 `original` 逐字相同、无组被替换；
 * - `m=1` ⇒ 所有组被替换（未覆盖部分仍原样，见 `uncoveredReplaceableCount`）；
 * - `m` 增大 ⇒ 选中组数不减、替换字数不减（正是「从最不重要的开始，按比例」）。
 */
export function erodeByOpacity(input: unknown): OpacityErosion {
  if (!isRecord(input)) fail(`erodeByOpacity 入参须为对象：${JSON.stringify(input)}`);
  const actual = Object.keys(input).sort().join(',');
  const want = ['text', 'groups', 'm'].sort().join(',');
  if (actual !== want) fail(`erodeByOpacity 入参键不符（应为 ${want}）：${actual}`);

  const text = input['text'];
  if (typeof text !== 'string' || text.length === 0) fail(`erodeByOpacity.text 须为非空串：${JSON.stringify(text)}`);
  const m = input['m'];
  if (typeof m !== 'number' || !Number.isFinite(m)) fail(`erodeByOpacity.m 须为有限数：${JSON.stringify(m)}`);
  if (m < 0 || m > 1) fail(`erodeByOpacity.m 须在 0–1（模糊度）：${m}`);

  const groups = normalizeGroups(text, input['groups']);
  const replaceableCount = replaceableCountOf(text);
  const budget = Math.ceil(m * replaceableCount);

  const ordered = [...groups].sort((a, b) => a.order - b.order);
  const replacedGroupOrders: number[] = [];
  let replacedChars = 0;
  for (const group of ordered) {
    if (replacedChars >= budget) break;
    replacedGroupOrders.push(group.order);
    replacedChars += replaceableCountOf(text.slice(group.start, group.end));
  }

  // 拼回：被选中的组整体换成 ▓（组内档序/空白沿用 erode(groupText, 1)）
  const byOffset = [...groups].sort((a, b) => a.start - b.start || a.end - b.end);
  const selected = new Set(replacedGroupOrders);
  let produced = '';
  let cursor = 0;
  for (const group of byOffset) {
    produced += text.slice(cursor, group.start);
    const groupText = text.slice(group.start, group.end);
    if (selected.has(group.order)) {
      const bleached = erode(groupText, 1).text;
      if (bleached.length !== groupText.length) {
        fail(`组内替换改变了长度（含非 BMP 字符时 ${String(ERODE_CHAR)} 会改长度）：order=${group.order} ${JSON.stringify(groupText)}`);
      }
      produced += bleached;
    } else {
      produced += groupText;
    }
    cursor = group.end;
  }
  produced += text.slice(cursor);

  // 自证：等长 ＋ 未替换位置逐字相同（不删原文）
  if (produced.length !== text.length) fail(`侵蚀产物与原文不等长：${produced.length} ≠ ${text.length}`);
  for (let at = 0; at < text.length; at += 1) {
    // 豁免区＝落在「被选中的组」内部的位置；其余位置必须逐字不变
    const untouched = byOffset.every((group) => at < group.start || at >= group.end || !selected.has(group.order));
    if (untouched && produced[at] !== text[at]) {
      fail(`未替换位置被改动（位置 ${at}）：${JSON.stringify(text[at])} → ${JSON.stringify(produced[at])}`);
    }
  }

  // 未覆盖的可替换字数（如实暴露，不做断言）
  let covered = 0;
  for (const group of groups) covered += replaceableCountOf(text.slice(group.start, group.end));
  const uncoveredReplaceableCount = replaceableCount - covered;
  if (uncoveredReplaceableCount < 0) fail(`意群覆盖的可替换字数超过全文（${covered} > ${replaceableCount}）：组表与文本不吻合`);

  return Object.freeze({
    text: produced,
    original: text,
    m,
    replacedGroupOrders: Object.freeze(replacedGroupOrders),
    replacedChars,
    replaceableCount,
    budget,
    charRatio: replaceableCount === 0 ? 0 : replacedChars / replaceableCount,
    groupRatio: replacedGroupOrders.length / groups.length,
    uncoveredReplaceableCount,
  });
}
