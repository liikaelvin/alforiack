/**
 * core/subconscious/deliver.ts —— U4「交表达层的接口：§8.5 纯文本两段（常态段＋日记段留空）」
 * （纯函数·零模型·零魔数·只读·不落盘·不改写）
 *
 * ## 口径出处（不新造）
 * - `team/memory-v2-structure.md` §8.5「交给表达层的格式（定稿）」：
 *   **纯文本，两段，分条，不结构化、不标层级。**
 *   ① 常态段：`记忆中涌现出：` ＋ 若干 `- ……` 条目；
 *   ② 日记段：`去翻了日记：` ＋ 条目——**只在「点亮了已写进日记的点」时追加**；
 *   ③ 末尾**唯一**的说明：`（▓＝记不清了；▩＝涂掉了，读不出）`。
 * - §8.5「规矩」四条：1 分条但不标层级；2 **顺序＝注意力份额顺序**、**不给数字**；
 *   3 空位不另写说明（烂的是 `▓`，涂黑是 `▩`，读不出就不列）；4 **除乱码图例外不给任何解释**。
 * - 本单（U4 简报）：`输入 recall 结果`；`输出纯文本两段（常态段；日记段本批留空并注明“未接”）`；
 *   `断言：同一结果两次渲染逐字相同`。
 *
 * ## 本件**只搬不改**（分工边界）
 * - 条目的产生、顺序（交集内容最前 → 其余按份额序）、去重，全在 U3 `recall.ts` 里定死
 *   （`RecallResult.items`／`RecallResult.text`）。本件**不重排、不重写、不补充、不裁剪**，
 *   只把那一份既成结果原样交出去，并**逐条校验**它确实是 §8.5 的形状。
 * - 因此本件与 U3 的 `renderRecallText` 是**同一个渲染口径**：`deliver().text` 与
 *   `recall().text` 逐字相同（本件不另写一套拼接，直接复用 `RECALL_HEADER`／`RECALL_LEGEND`）。
 *
 * ## 纪律（逐条对应本轮硬纪律）
 * - **零模型**：不 import model／adapter／网络。
 * - **零魔数**：本件**没有**任何数字常量（无阈值、无宽度、无条目上限、无截断长度）。
 *   条数由输入决定；行文只有三个字面量（两个标题＋一条图例），全部照抄 §8.5 定稿。
 * - **纯函数**：不读时钟／环境／随机；同输入**逐字**同输出（顺序全由输入数组序决定）。
 * - **只读**：不改输入结果对象一个字段；返回全新冻结对象。
 *
 * ## 本批**未接**（如实申报，不假装有依据）
 * - **日记段未接**：§8.5 只写了「若点亮了『已写进日记』的点，追加一段」，没有给
 *   「怎么判某个点已写进日记」（`MemoryPoint` 上没有该字段）。⇒ 本批日记段**恒空**，
 *   结构性字段记 `diaryWired=false`＋`diaryNote='未接'`；**这行标注不进交付文本**
 *   （§8.5 规矩 4「除乱码图例外不给任何解释」⇒ 交付文本里写「未接」二字就是多余解释）。
 * - **`▓`／`▩` 何时出现未接**：同 U3，本件只做**透传**；原文自带这两个字符才出现。
 *   烂度→乱码的换算口径仓内无依据（见 `app/reports/h3-recall.md` §七-1），本件不发明阈值。
 * - **稀释／语气／要不要提**归表达层（§八-4「记忆只递不判」），本件**不做**任何改写。
 */

import {
  assertRecallResult,
  RECALL_HEADER,
  RECALL_LEGEND,
  renderRecallText,
  type RecallResult,
} from './recall.js';

/** 统一抛法（同仓风格：前缀标模块，不兜底、不静默）。 */
function fail(message: string): never {
  throw new Error(`[subconscious] ${message}`);
}

// ─────────────────────────────────────────────────────────────────────────────
// §8.5 字面量（逐字照抄定稿，不重写、不改标点）
// ─────────────────────────────────────────────────────────────────────────────

/** 常态段标题（＝§8.5 定稿第一行；复用 U3 常量，两处同一个字面量来源）。 */
export const DELIVER_NORMAL_HEADING = RECALL_HEADER;

/** 日记段标题（§8.5 定稿第二段首行，逐字）。本批**不渲染**（日记段未接），只登记字面量。 */
export const DELIVER_DIARY_HEADING = '去翻了日记：';

/** 末尾**唯一**的说明行（§8.5 定稿；复用 U3 常量）。 */
export const DELIVER_LEGEND = RECALL_LEGEND;

/** 条目行前缀（§8.5 定稿的 `- `；唯一允许的行首形式）。 */
export const DELIVER_ITEM_PREFIX = '- ';

/** 日记段本批**未接**的标注（只作结构字段，**不进交付文本**）。 */
export const DELIVER_DIARY_NOT_WIRED = '未接';

/** 两段的段名（结构顺序即交付顺序；导出给核验方对账）。 */
export const DELIVER_SECTIONS = Object.freeze(['normal', 'diary'] as const);

// ─────────────────────────────────────────────────────────────────────────────
// 结果形状
// ─────────────────────────────────────────────────────────────────────────────

/** 交付件（不含 `text` 的那一半——`renderDelivery` 就是拿它算出 `text` 的）。 */
export interface DeliverySections {
  /** 常态段**整段文本**（逐字＝U3 `renderRecallText` 的输出，含标题与图例）。 */
  readonly normal: string;
  /** 日记段正文：本批**恒空串**（未接；见文件头「未接」第 1 条）。 */
  readonly diary: string;
  /** 日记段是否已接线：本批**恒 `false`**（不假装接了）。 */
  readonly diaryWired: false;
  /** 日记段未接的标注＝`未接`（**结构字段，不进 `text`**）。 */
  readonly diaryNote: string;
  /** 条目（**顺序＝输入顺序＝份额顺序**，交集内容在最前；原样搬、不重排、不去重）。 */
  readonly items: readonly string[];
}

/** 交付件（完整）：两段结构 ＋ 交表达层的纯文本 `text`。 */
export interface DeliveryText extends DeliverySections {
  /** 交表达层的**纯文本**：本批＝常态段（日记段空 ⇒ 不追加任何行；理由见 `renderDelivery`）。 */
  readonly text: string;
}

// ─────────────────────────────────────────────────────────────────────────────
// 校验（形状判据；导出给核验方独立跑）
// ─────────────────────────────────────────────────────────────────────────────

/**
 * 断言一段文本**确实是 §8.5 的常态段**（对着**既成条目**逐条对账）：
 * - 第一行＝标题 `记忆中涌现出：`；最后一行＝图例 `（▓＝记不清了；▩＝涂掉了，读不出）`；
 * - 中间**逐行**＝`- `＋`items[i]`（**行数相等、顺序逐条相等**）⇒ 覆盖「分条」「不标层级」「顺序＝份额顺序」
 *   「无多余解释行」「图例只有一处且在末尾」；
 * - 每行都没有前导空白／没有编号前缀（`不标层级`、`不给数字`）。
 *
 * 负控制思路：删图例行 ⇒ 抛；条目加 `1. ` 编号 ⇒ 抛；条目重排 ⇒ 抛；多插一行解释 ⇒ 抛。
 */
export function assertNormalSection(normal: unknown, items: readonly string[]): asserts normal is string {
  if (typeof normal !== 'string') fail(`常态段须为字符串：${JSON.stringify(normal)}`);
  if (!Array.isArray(items)) fail('常态段对账须给条目数组');
  for (let i = 0; i < items.length; i += 1) {
    const item = items[i];
    if (typeof item !== 'string' || item.length === 0) {
      fail(`条目须为非空串（第 ${i} 条）：${JSON.stringify(item)}`);
    }
    if (item.includes('\n')) fail(`条目不得跨行（第 ${i} 条）：${JSON.stringify(item)}`);
  }
  const lines = normal.split('\n');
  if (lines.length !== items.length + 2) {
    fail(`常态段行数须＝条目数＋2（标题＋图例）：${lines.length} ≠ ${items.length} + 2`);
  }
  const first = lines[0];
  if (first !== DELIVER_NORMAL_HEADING) fail(`首行须为「${DELIVER_NORMAL_HEADING}」：${JSON.stringify(first)}`);
  const last = lines[lines.length - 1];
  if (last !== DELIVER_LEGEND) fail(`末行须为图例「${DELIVER_LEGEND}」：${JSON.stringify(last)}`);
  for (let i = 0; i < items.length; i += 1) {
    const line = lines[i + 1] as string;
    const expected = `${DELIVER_ITEM_PREFIX}${items[i] as string}`;
    if (line !== expected) {
      fail(`第 ${i + 1} 条行文须逐字等于「${expected}」（不得标层级／编号／改序）：${JSON.stringify(line)}`);
    }
  }
  // 图例只许出现在末行一处（中间行已被上面逐行锁死，这里显式挡住"重复图例当条目"以外的意外）
  for (let i = 0; i < lines.length - 1; i += 1) {
    if (lines[i] === DELIVER_LEGEND) fail(`图例只许出现在末行（第 ${i + 1} 行也出现了）`);
  }
}

/** 断言一个值确实是本件产出的交付件（两段结构齐、日记段未接、`text` 逐字等于重渲染结果）。 */
export function assertDeliveryText(value: unknown): asserts value is DeliveryText {
  if (typeof value !== 'object' || value === null) fail(`交付件不是对象：${JSON.stringify(value)}`);
  const delivery = value as Partial<DeliveryText>;
  if (typeof delivery.normal !== 'string') fail('交付件.normal 须为字符串');
  if (typeof delivery.diary !== 'string') fail('交付件.diary 须为字符串');
  if (delivery.diaryWired !== false) fail(`交付件.diaryWired 本批须为 false：${JSON.stringify(delivery.diaryWired)}`);
  if (delivery.diaryNote !== DELIVER_DIARY_NOT_WIRED) {
    fail(`交付件.diaryNote 须为「${DELIVER_DIARY_NOT_WIRED}」：${JSON.stringify(delivery.diaryNote)}`);
  }
  if (!Array.isArray(delivery.items)) fail('交付件.items 须为数组');
  const items = delivery.items as readonly string[];
  assertNormalSection(delivery.normal, items);
  if (delivery.diary !== '') fail('日记段本批未接，正文须为空串（不得有内容）');
  const expected = renderDelivery({
    normal: delivery.normal,
    diary: delivery.diary,
    diaryWired: delivery.diaryWired,
    diaryNote: delivery.diaryNote,
    items,
  });
  if (delivery.text !== expected) fail('交付件.text 与重渲染结果不逐字相同');
}

// ─────────────────────────────────────────────────────────────────────────────
// 渲染
// ─────────────────────────────────────────────────────────────────────────────

/**
 * 把两段结构渲染成交给表达层的**纯文本**。
 *
 * 本批：**日记段为空** ⇒ 交付文本**逐字＝常态段**，不追加空行、不追加标题、不追加任何标注。
 * 依据：§8.5 的日记段是**条件段**（「若点亮了『已写进日记』的点，追加一段」）；空着渲染
 * 会多出一个光秃秃的 `去翻了日记：`；而写「未接」二字又违背 §8.5 规矩 4（除乱码图例外不给任何解释）。
 * ⇒ 未接状态由 `diaryWired=false`／`diaryNote` 两个**结构字段**承载，不污染文本。
 *
 * 纯函数：同一结构两次渲染逐字相同（不读时钟、不读环境、不依赖 locale，顺序即数组序、不重排）。
 */
export function renderDelivery(sections: DeliverySections): string {
  if (typeof sections !== 'object' || sections === null) fail('renderDelivery 须接收交付结构');
  if (sections.diaryWired !== false) {
    fail(`本批日记段未接，diaryWired 须为 false：${JSON.stringify(sections.diaryWired)}`);
  }
  if (sections.diary !== '') {
    fail('本批日记段未接：正文须为空串（日记段接线口径仓内无依据，见文件头「未接」第 1 条）');
  }
  assertNormalSection(sections.normal, sections.items);
  return sections.normal;
}

// ─────────────────────────────────────────────────────────────────────────────
// 主入口
// ─────────────────────────────────────────────────────────────────────────────

/**
 * **一次交付**：`RecallResult` → 两段结构 ＋ 纯文本。
 *
 * - 输入先用 `assertRecallResult` 校验（份额和＝1、份额序、text 与 §8.5 重渲染一致等，全由 U3 提供）；
 * - 条目**原样搬运** `result.items`（顺序＝份额顺序、交集最前，由 U3 定；本件不重排）；
 * - 常态段＝`result.text`（不重算、不另拼；`renderRecallText` 复用只为在 U3 之外再对一次账）；
 * - 日记段恒空 ＋ `diaryNote='未接'`（本批未接，不假装有）。
 *
 * 只读：不改 `result` 任何字段；返回全新冻结对象。
 */
export function deliver(result: RecallResult): DeliveryText {
  assertRecallResult(result);
  const items = Object.freeze(result.items.slice());
  const normal = renderRecallText(result);
  if (normal !== result.text) {
    fail('U3 的 RecallResult.text 与 renderRecallText 重渲染结果不逐字相同（上游口径不一致）');
  }
  const sections: DeliverySections = Object.freeze({
    normal,
    diary: '',
    diaryWired: false,
    diaryNote: DELIVER_DIARY_NOT_WIRED,
    items,
  });
  return Object.freeze({ ...sections, text: renderDelivery(sections) });
}
