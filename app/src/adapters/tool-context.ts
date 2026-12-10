/**
 * adapters/tool-context.ts —— **工具上下文的产品接线**（一次装配，三处共用）
 *
 * 她这一轮的工具执行要两样东西：
 * - `ToolDeps`：便签／认知／日记的**写口**（`core/tools/model-tools.ts` 既有 port）；
 * - `RetrievalToolContext`：`memory.recall`／`cognition.read`／`diary.read` 的**只读取料口**。
 *
 * 本件只做接线：记忆切片由调用方给（或给读盘闭包），认知／日记走既有两个读口。
 * **惰性**：只有真的调了检索工具才会读盘（没人调工具的那一轮不多读一次）。
 */
import type { BlockRecallReading, ReceiptBudget, ToolContext } from '../core/tools/registry.js';
import { TOOL_RECEIPT_BUDGET_CHARS } from '../core/tools/recall-tools.js';
import type { MemoryEntry, MemorySearchOptions } from '../core/retrieval-tools.js';
import { createNoteToolPort } from './note-tool-port.js';
import { createCognitionSlotPort } from './cognition-slot-port.js';
import { createDiaryPort } from './diary-port.js';
import { cognitionSourceOf } from './cognition-read.js';
import { readDiarySource } from './diary-read.js';
import { COGNITION_STORE_FILE } from './cognition-read.js';

export interface ProductToolContextInput {
  /** 这一拍的时刻（来自请求/触发器；本件不读钟）。 */
  readonly at: number;
  /** 记忆切片（惰性：工具真被调了才取）。 */
  readonly memories: () => readonly MemoryEntry[];
  /** 检索选项（`now` 等；缺省由既有检索实现自己处理）。 */
  readonly memoryOptions?: () => MemorySearchOptions;
  /** 〔memory-v2·R9-part2〕按块开窗（块键 ⇒ 那一段原句）；不给 ⇒ 块键按关键词查。 */
  readonly blockRecall?: (seg: string) => BlockRecallReading | null;
  /**
   * 〔单轮累计闸〕本轮回执累计预算（缺省＝`TOOL_RECEIPT_BUDGET_CHARS`）。
   * **每建一次上下文就是新的一轮**（本件由装配层每轮调一次）⇒ 预算天然按轮重置、不跨轮泄漏。
   */
  readonly receiptBudgetChars?: number;
  /** 认知层槽位文件（缺省＝产品既有落点）。 */
  readonly cognitionPath?: string;
  /** 认知层副状态文件（缺省＝`app/runtime/cognition-side.json`）。 */
  readonly sidePath?: string;
  /** 日记目录（缺省＝`app/runtime/diary`）。 */
  readonly diaryDir?: string;
}

/** 造一份本轮的回执预算（跨 `memory.recall` 调用共享；`spend` 记的是**实际发出去**的字数）。 */
function createReceiptBudget(chars: number): ReceiptBudget {
  let left = Math.max(0, chars);
  return {
    remaining: () => left,
    spend: (used) => { left = Math.max(0, left - Math.max(0, used)); },
    exhausted: () => left <= 0,
  };
}

/** 造一次工具调用上下文（写口＋只读检索口）。 */
export function createProductToolContext(input: ProductToolContextInput): ToolContext {
  const cognitionPath = input.cognitionPath ?? COGNITION_STORE_FILE;
  return {
    deps: {
      at: input.at,
      note: createNoteToolPort(input.at, input.sidePath),
      cognition: createCognitionSlotPort(input.at, cognitionPath),
      diary: createDiaryPort(input.at, input.diaryDir),
    },
    retrieval: {
      memories: input.memories,
      ...(input.memoryOptions === undefined ? {} : { memoryOptions: input.memoryOptions }),
      ...(input.blockRecall === undefined ? {} : { blockRecall: input.blockRecall }),
      receiptBudget: createReceiptBudget(input.receiptBudgetChars ?? TOOL_RECEIPT_BUDGET_CHARS),
      cognition: () => cognitionSourceOf({
        cognitionPath,
        ...(input.sidePath === undefined ? {} : { sidePath: input.sidePath }),
      }),
      diary: () => readDiarySource(input.diaryDir),
    },
  };
}
