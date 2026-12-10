/**
 * core/tools/registry.ts —— **工具注册表**（固定成员；没有 `enabled`／没有卸载）
 *
 * ## 所有者口径（`TASK-AGENT-TOOLS-20261206`）
 * 「现有工具是最小闭环的**固定成员，不设计卸载/启停**」；加工具＝加一条注册表条目＋它的执行器，
 * **不改循环、不改提示词的手写清单**。
 *
 * ## 这一件只做三件事
 * 1. `ToolDefinition`：一条工具＝`id`／`schema`／`permission`／`failure`／`promptLine`／`execute`；
 * 2. `createToolRegistry(defs)`：`specs()`／`promptLines()`／`has()`／`ids()`／`executeOne()`／`executeMany()`；
 * 3. `toolStepExecutorOf(registry, context)`：把注册表接成 `core/tool-steps.ts` 要的执行器
 *    （`specs` 从注册表取、`execute` 按 id 分派；**循环本身不认识任何工具名／参数**）。
 *
 * ## 纪律
 * - 注册即固定：没有 `enabled`、没有 unload、没有「运行时停掉某一件」；
 * - `promptLine` 是提示词里那一件的**唯一来源**（L0 的「你能用的东西」、稳定层工具块都从它生成）；
 * - 未知 id ⇒ 拒绝并点名已注册的工具（不猜、不降级）；
 * - 执行器抛异常 ⇒ 收成一条失败结果回给模型（不关本轮、不 500）。
 */
import type { LlmToolSpec } from '../../types/llm.js';
import type { ToolCall, ToolDeps, ToolResult } from './model-tools.js';
import type { ToolStepExecutor, ToolStepResult } from '../tool-steps.js';
import type { CognitionSideState } from '../cognition/work-notes.js';
import type { DiaryEntry } from '../../types/memory.js';
import type { MemoryEntry, MemorySearchOptions } from '../retrieval-tools.js';

/** 权限面（读／写；具体到「改哪一栏」的权限表在 `edit_cognition` 自己的执行器里）。 */
export type ToolPermission = 'read' | 'write';

/** 检索侧的数据源（由适配层注入；本件不读盘、不取钟）。 */
export interface CognitionReadSource {
  readonly side?: CognitionSideState | null;
  readonly self?: string | null;
  readonly aboutHim?: string | null;
}

/** 日记侧的数据源（适配层读盘；本件只做入口与结果形状）。 */
export interface DiaryReadSource {
  readonly entries: readonly DiaryEntry[];
  readonly sealedDates?: readonly string[];
}

/**
 * 〔memory-v2·R9-part2〕块开窗的口径（块键 ⇒ 那一段的原句；由适配层注入）。
 * 与 `core/memory/recall-window.ts:RecallWindowReading` 同形，只依赖这几格。
 */
export interface BlockRecallReading {
  /** 交出来的原句（`ref`＝引用键，`text`＝原文）。 */
  readonly entries: readonly { readonly ref: string; readonly text: string }[];
  /** 这一段交出去的字数。 */
  readonly chars: number;
  /** 排序依据（`score`＝库里有分；`time`＝没有分、按时间新→旧）。 */
  readonly orderedBy: 'score' | 'time';
  /** 缺口（读不到的原因，只作读数）。 */
  readonly gaps: readonly string[];
}

/**
 * 〔单轮累计闸〕**本轮回执预算**（跨 `memory.recall` 调用共享；由装配层**每轮新建** ⇒ 天然按轮重置）。
 *
 * 单次上限仍是 `TOOL_RECEIPT_BUDGET_CHARS = 3000`；这里管的是「一轮内所有检索回执加起来 ≤ 3000」。
 * 不给 ⇒ 只有单次上限（老口径，仪器／夹具可以不给）。
 */
export interface ReceiptBudget {
  /** 这一轮还能给多少字（0 ＝ 已用完）。 */
  readonly remaining: () => number;
  /** 记一笔**实际**回执字数（调用方传的就是发出去的那段原文长度）。 */
  readonly spend: (chars: number) => void;
  /** 这一轮是否已用尽（读数用）。 */
  readonly exhausted: () => boolean;
}

/**
 * 检索类工具的数据口（**惰性**：只有真的调了检索工具才取数）。
 * 不给 ⇒ 工具如实返「未注入」，不编内容。
 */
export interface RetrievalToolContext {
  readonly memories: () => readonly MemoryEntry[];
  readonly memoryOptions?: () => MemorySearchOptions;
  /** 〔单轮累计闸〕本轮回执预算（不给 ⇒ 只有单次上限）。 */
  readonly receiptBudget?: ReceiptBudget;
  /** 〔memory-v2·R9-part2〕按块开窗：关键词长得像块键（`2026-11-29#睡前`）⇒ 交出那一段原句。
   *  不给 ⇒ 块键也按关键词查（不静默、不换算法）。 */
  readonly blockRecall?: (seg: string) => BlockRecallReading | null;
  readonly cognition: () => CognitionReadSource;
  readonly diary: () => DiaryReadSource;
}

/** 一次工具调用的上下文：写口（`ToolDeps`）＋可选检索数据口。 */
export interface ToolContext {
  readonly deps: ToolDeps;
  readonly retrieval?: RetrievalToolContext;
}

/** 一条工具的定义（注册即固定）。 */
export interface ToolDefinition {
  /** 机读 id（模型调用时用的名字）。 */
  readonly id: string;
  /** function calling 的声明。 */
  readonly schema: LlmToolSpec;
  readonly permission: ToolPermission;
  /** 失败时给她的一句口径（提示词与回执共用；不编「也许」）。 */
  readonly failure: string;
  /** 提示词里那一件（读／写／意思三行；各提示词只许从这里取）。 */
  readonly promptLine: string;
  /** 提示词里的排列序（缺省 0；数字小的在前）。 */
  readonly promptOrder?: number;
  readonly execute: (call: ToolCall, context: ToolContext) => ToolResult;
}

/** 注册表（固定成员；没有启停）。 */
export interface ToolRegistry {
  readonly specs: () => readonly LlmToolSpec[];
  readonly promptLines: () => readonly string[];
  readonly has: (id: string) => boolean;
  readonly ids: () => readonly string[];
  readonly executeOne: (call: ToolCall, context: ToolContext) => ToolResult;
  readonly executeMany: (calls: readonly ToolCall[], context: ToolContext) => readonly ToolResult[];
}

/** 未注册工具的统一拒绝文案（点名已注册的 id，不猜它想干什么）。 */
function unknownToolReason(id: string, ids: readonly string[]): string {
  const known = ids.length === 0 ? '（注册表是空的）' : ids.join('／');
  return `不认识这个工具「${id}」（已注册：${known}）；未注册的工具不执行，也不拿别的工具顶替`;
}

/** 造注册表：条目按传入顺序进 `specs()`；`promptLines()` 按 `promptOrder` 稳定排序。 */
/**
 * **线名**（发给模型的那个名字）：只许 `^[a-zA-Z0-9_-]+$`。
 *
 * 〔2026-12-09 事故〕改前直接把内部 id（`memory.recall`／`cognition.read`／`diary.read`）发给模型，
 * DeepSeek 回 400：`Invalid 'tools[1].function.name': string does not match pattern '^[a-zA-Z0-9_-]+$'`
 * ⇒ 每一轮的工具决策整条失败（`[tool-action] 调用 0 条`），**四件工具从来没被真正调用过**。
 * 现在线名＝点换下划线；解析时两种写法都认，内部 id 与提示词文案不动。
 */
export const wireNameOf = (id: string): string => id.replace(/\./gu, '_');

/** 注册表（缺省实现）里的名字归一：线名也能落到同一个条目。 */
const canonicalNameOf = (name: string, ids: readonly string[]): string => {
  if (ids.includes(name)) return name;
  const dotted = name.replace(/_/gu, '.');
  return ids.includes(dotted) ? dotted : name;
};

export function createToolRegistry(defs: readonly ToolDefinition[]): ToolRegistry {
  const byId = new Map(defs.map((def) => [def.id, def]));
  const ids = Object.freeze(defs.map((def) => def.id));
  /* 发给模型的 spec 一律用**线名**（见 `wireNameOf`）：内部 id 带点号，OpenAI 兼容端点拒收。 */
  const specs = Object.freeze(defs.map((def) => ({
    ...def.schema,
    function: { ...def.schema.function, name: wireNameOf(def.id) },
  })));
  const promptLines = Object.freeze(
    [...defs]
      .sort((left, right) => (left.promptOrder ?? 0) - (right.promptOrder ?? 0))
      .map((def) => def.promptLine),
  );
  const executeOne = (call: ToolCall, context: ToolContext): ToolResult => {
    const def = byId.get(canonicalNameOf(call.tool, ids));
    if (def === undefined) return { ok: false, tool: call.tool, reason: unknownToolReason(call.tool, ids), result: null };
    try {
      return def.execute(call, context);
    } catch (error) {
      const message = error instanceof Error ? `${error.name}：${error.message}` : String(error);
      return { ok: false, tool: call.tool, reason: `执行「${call.tool}」时抛异常：${message}`, result: null };
    }
  };
  return {
    specs: () => specs,
    promptLines: () => promptLines,
    has: (id) => byId.has(id),
    ids: () => ids,
    executeOne,
    executeMany: (calls, context) => calls.map((call) => executeOne(call, context)),
  };
}

/**
 * 把注册表接成 `core/tool-steps.ts` 的执行器。
 *
 * `specs` 逐字来自注册表；`execute` 只做「解析参数 → 按 id 分派」。这段是**唯一**把
 * `tool_calls` 翻成工具执行的地方——循环（`withToolSteps`）不认识任何工具名。
 */
export function toolStepExecutorOf(registry: ToolRegistry, context: ToolContext): ToolStepExecutor {
  const receiptBudget = context.retrieval?.receiptBudget;
  return {
    specs: registry.specs(),
    ...(receiptBudget === undefined ? {} : { budget: () => ({ remainingChars: receiptBudget.remaining(), exhausted: receiptBudget.exhausted() }) }),
    execute: (calls): readonly ToolStepResult[] => calls.map((call) => {
      let args: Readonly<Record<string, unknown>> = {};
      try {
        const parsed: unknown = call.arguments === '' ? {} : JSON.parse(call.arguments);
        if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) args = parsed as Record<string, unknown>;
      } catch {
        return { id: call.id, name: call.name, ok: false, content: '参数不是合法 JSON，没有执行。' };
      }
      const result = registry.executeOne({ tool: call.name, args }, context);
      const exhausted = result.result?.['budgetExhausted'] === true;
      if (result.content !== undefined) return { id: call.id, name: call.name, ok: result.ok, content: result.content, ...(exhausted ? { budgetExhausted: true } : {}) };
      return {
        id: call.id,
        name: call.name,
        ok: result.ok,
        content: result.ok ? `已执行 ${call.name}：${JSON.stringify(result.result)}` : `没做成：${result.reason ?? '未知原因'}`,
        ...(exhausted ? { budgetExhausted: true } : {}),
      };
    }),
  };
}
