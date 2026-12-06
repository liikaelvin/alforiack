/**
 * core/tools/receipts.ts —— **工具回执的字数口径**（单次 3000 ＋ 单轮累计 3000）
 *
 * 从 `core/tools/recall-tools.ts` 抽出（该件超 400 行线）：本件只决定「装得下多少、超了怎么明说」，
 * 不碰检索算法、不读盘。常量在这里定义，`recall-tools.ts` 原样转出（调用方 import 路径不变）。
 */
import { missReceipt } from '../retrieval-round.js';
import type { RetrievalResult } from '../retrieval-tools.js';
import type { BlockRecallReading } from './registry.js';

/**
 * 单次工具回执的字数上限（所有者 2026-11-25：「单轮回执总量 3000 字」）。
 * 〔T2 收口〕检索旁路退役后**这里是唯一一份**（旧 `retrieval-loop.ts:MAX_RECEIPT_CHARS` 已删）；
 * 回执超了明说「还有几条没展开」，不静默截断。
 */
export const TOOL_RECEIPT_BUDGET_CHARS = 3000;

/**
 * 〔单轮累计闸〕**本轮预算用完时的那一句**（所有者口径：「用尽明说，这一段没查」）。
 * 短句是刻意的：它本身也是回执，不能长到又占预算。
 */
export const RECEIPT_TURN_BUDGET_EXHAUSTED = '（本轮回执字数已到上限：这一段这次没查。）';

/**
 * 〔单轮累计闸〕**低于这个剩余字数就不查了**：连「表头＋还有几条没展开」都装不下，
 * 查了也只能给她一句挤不下的残句 ⇒ 走「用尽」那条路（明说没查，不硬塞）。
 */
export const MIN_USEFUL_RECEIPT_CHARS = 32;

/** 预算口的窄化类型（与 `registry.ts:ReceiptBudget` 同形；本件只读剩下的那一格）。 */
interface ReceiptBudgetLike {
  readonly remaining: () => number;
  readonly spend: (chars: number) => void;
}
export const charCount = (text: string): number => [...text].length;

/** 这一跳实际能用的字数＝min(单次 3000, 本轮剩余)。 */
export function receiptLimitOf(budget: ReceiptBudgetLike | undefined): number {
  return budget === undefined ? TOOL_RECEIPT_BUDGET_CHARS : Math.min(TOOL_RECEIPT_BUDGET_CHARS, Math.max(0, budget.remaining()));
}

/** 第几条（1 起）：`bodies` 里已有几条。 */
export const shownOf = (bodies: readonly unknown[]): number => bodies.length + 1;

/** 截断提示（「还有 N 条没展开」那句本身也占回执；装不下就从尾部退行，直到它也能装下）。 */
export function truncationNoteOf(limit: number, hidden: number, limitedByTurnBudget: boolean): string {
  const why = limitedByTurnBudget
    ? `回执到本轮的 ${String(limit)} 字上限（本轮累计 3000 字）`
    : `回执到 ${String(TOOL_RECEIPT_BUDGET_CHARS)} 字上限`;
  return `（${why}：还有 ${String(hidden)} 条这次没展开；换关键词再查一次）`;
}

/** 收尾：记一笔实际字数并把这一段交出去。 */
export function finishReceipt(budget: ReceiptBudgetLike | undefined, content: string): string {
  spendOf(budget, content);
  return content;
}

/** 记一笔**实际**发出去的字数（超发不可能：逐行都是按 limit 判的）。 */
export function spendOf(budget: ReceiptBudgetLike | undefined, content: string): void {
  budget?.spend(charCount(content));
}

/** 命中回执：逐条原文，到「这一跳的可用字数」就停并写清「还有几条没展开」。 */
export function receiptOf(label: string, result: RetrievalResult, budget?: ReceiptBudgetLike): string {
  if (result.empty) {
    const content = missReceipt([result.query], result.emptyReason ?? '检索执行了但没有命中');
    spendOf(budget, content);
    return content;
  }
  const limit = receiptLimitOf(budget);
  const head = `[${label}] 关键词「${result.query}」命中 ${String(result.hits.length)} 条：`;
  const lines: string[] = [head];
  const bodies: string[] = [];
  let used = charCount(head);
  for (const hit of result.hits) {
    const line = `${String(shownOf(bodies))}. [${hit.id}] ${hit.text}`;
    if (used + charCount(line) + 1 > limit) break;
    bodies.push(line);
    used += charCount(line) + 1;
  }
  if (bodies.length < result.hits.length) {
    const limitedByTurnBudget = limit < TOOL_RECEIPT_BUDGET_CHARS;
    /* 提示本身也占字数 ⇒ 从尾部退行，直到「正文＋提示」装得下；退到只剩表头也要给一句最短的。 */
    let note = truncationNoteOf(limit, result.hits.length - bodies.length, limitedByTurnBudget);
    while (bodies.length > 0 && used + charCount(note) + 1 > limit) {
      const last = bodies.pop() as string;
      used -= charCount(last) + 1;
      note = truncationNoteOf(limit, result.hits.length - bodies.length, limitedByTurnBudget);
    }
    if (used + charCount(note) + 1 > limit) {
      /* 连「表头＋提示」都装不下 ⇒ 只发最短那句（正常到不了这里：剩余 < 32 走「用尽」路）。 */
      const short = '（本轮回执字数不够展开这一段）';
      return finishReceipt(budget, charCount(short) <= limit ? short : '（预算用完）');
    } else {
      lines.push(...bodies, note);
    }
  } else {
    lines.push(...bodies);
  }
  const content = lines.join('\n');
  spendOf(budget, content);
  return content;
}

/**
 * 〔memory-v2·R9-part2〕**整段翻**的回执：关键词长得像时段键（`2026-11-29#睡前`）时，
 * 直接给那一段的原句（不是摘要）。同一份 3000 字预算，超了同样明说。
 */
export function blockReceiptOf(seg: string, reading: BlockRecallReading, budget?: ReceiptBudgetLike): string {
  const head = `[心云·整段] 时段键「${seg}」翻出 ${String(reading.entries.length)} 条原句（按${reading.orderedBy === 'score' ? '分数' : '时间'}排）：`;
  if (reading.entries.length === 0) {
    const why = reading.gaps.join('；');
    const content = missReceipt([seg], why === '' ? '这一段没有可读的原句' : `这一段没有可读的原句：${why}`);
    spendOf(budget, content);
    return content;
  }
  const limit = receiptLimitOf(budget);
  const lines: string[] = [head];
  const bodies: string[] = [];
  let used = charCount(head);
  for (const entry of reading.entries) {
    const line = `${String(shownOf(bodies))}. [${entry.ref}] ${entry.text}`;
    if (used + charCount(line) + 1 > limit) break;
    bodies.push(line);
    used += charCount(line) + 1;
  }
  if (bodies.length < reading.entries.length) {
    let note = `（回执到本轮的 ${String(limit)} 字上限：还有 ${String(reading.entries.length - bodies.length)} 条这次没展开）`;
    while (bodies.length > 0 && used + charCount(note) + 1 > limit) {
      const last = bodies.pop() as string;
      used -= charCount(last) + 1;
      note = `（回执到本轮的 ${String(limit)} 字上限：还有 ${String(reading.entries.length - bodies.length)} 条这次没展开）`;
    }
    if (used + charCount(note) + 1 > limit) return finishReceipt(budget, charCount('（本轮回执字数不够展开这一段）') <= limit ? '（本轮回执字数不够展开这一段）' : '（预算用完）');
    lines.push(...bodies, note);
  } else {
    lines.push(...bodies);
  }
  const content = lines.join('\n');
  spendOf(budget, content);
  return content;
}
