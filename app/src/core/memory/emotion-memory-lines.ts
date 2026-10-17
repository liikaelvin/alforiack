/**
 * core/memory/emotion-memory-lines.ts —— **情绪与记忆之间的三条线**（资产 `记忆系统.md` **L15–35**，§〇·五）
 *
 * ## 出处（原样句）
 * - L19「| **一 · 增益** | **她有多激动,决定了这条记忆有多重** | **一个数**(权重),不是一条数据 |」
 * - L20「| **二 · 标记** | **她当时是什么心情,被打在这条记忆上** | **条目上的两个字段**(见下) |」
 * - L21「| **三 · 共同上游** | **「这事重要吗」这个判断,同时决定了她的情绪与这条记忆的分量** | —— **评价层是共同上游** |」
 * - L25「**文献里"情绪给记忆发一条消息"的说法不存在。**」
 * - L34「**即:评价层判定"这重要/显著",而那个判定既产生了情绪、又设定了记忆的分量、又提供了标记。**」
 * - L35「**不是情绪去找记忆,是它们两个都被同一件事点亮。**」
 * - 判定出处：本节（§〇·五）**未登记**在 `design-code-pending-master.md`／`design-code-memory.md`；
 *   本单先查后写：`grep -rn "三条线|共同上游|编码后|损害" app/src` ⇒ **0 命中**。
 *
 * ## 数值纪律（R9）
 * 本文件**不含任何数值**：「一个数」(权重) 的形状由**调用方**传入，本文件不代拟、不补默认值。
 */

/** 三条线的**名单**（L19–21 表首列原样字面，顺序＝表序）。 */
export const MEMORY_EMOTION_LINES = ['一 · 增益', '二 · 标记', '三 · 共同上游'] as const;
export type MemoryEmotionLine = (typeof MEMORY_EMOTION_LINES)[number];

/** 每条线的**产物形状**（L19–21 第三列原样文本，仅去表格竖线）。 */
export const LINE_PRODUCT_SHAPES: Readonly<Record<MemoryEmotionLine, string>> = {
  '一 · 增益': '一个数(权重),不是一条数据',
  '二 · 标记': '条目上的两个字段',
  '三 · 共同上游': '—— 评价层是共同上游',
};

/** 禁令原样句（L25／L35）：**情绪不得作为一条记忆写入边的来源**。 */
export const NO_EMOTION_TO_MEMORY_EDGE =
  '文献里"情绪给记忆发一条消息"的说法不存在(L25);不是情绪去找记忆,是它们两个都被同一件事点亮(L35)';

/** 边的**唯一**合法来源（L34：评价层判定「这重要/显著」）。 */
export const MEMORY_EDGE_SOURCE = '评价层的显著性判定';

/**
 * 判据：一条「影响记忆分量／标记」的边，其来源只许是**评价层**（L34）。
 * - 线名不在三条线之内（第四种说法）⇒ **抛错**；
 * - 来源写「情绪」（＝把情绪当成记忆的发送方）⇒ **抛错**（L25 明写这种说法不存在）。
 */
export function requireMemoryEdgeSource(
  line: string,
  source: string,
): { readonly line: MemoryEmotionLine; readonly source: string } {
  if (!(MEMORY_EMOTION_LINES as readonly string[]).includes(line)) {
    throw new Error(`情绪与记忆之间只有三条线(L19–21):${JSON.stringify(line)}`);
  }
  if (source !== MEMORY_EDGE_SOURCE) {
    throw new Error(`${NO_EMOTION_TO_MEMORY_EDGE};收到来源 ${JSON.stringify(source)}`);
  }
  return { line: line as MemoryEmotionLine, source: source };
}
