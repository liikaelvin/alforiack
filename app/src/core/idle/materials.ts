/**
 * core/idle/materials.ts —— **「已有材料」块**（接在逐字段提示词之后的那一段）
 *
 * 口径：B-27 简报「③ 提示词＝`spec-idle-loop.md` 的 v2 原文（**逐字**）＋ 已有材料」；
 * spec §三 逐字：「已存在：查认知层（self／aboutHim／work／notes）／查心云（记忆）／查日记／查说法；
 * 目前没有：查期待（期待账本）—— 要不要为这条循环开一个只读口，等你定」。
 *
 * ⇒ 本批（B-27）按所有者定稿开了这个只读口（`core/idle/expectation-tool.ts`），于是材料块要做两件事：
 * 1. **把回顾结果摆出来**（第一迭代她就是「先回顾」：看到了什么就摆什么，没看到就如实说没看到）；
 * 2. **把「查期待」这个工具摆出来**（她可以随时单独一行查）。
 *
 * 本件**纯拼接**：不读盘、不造料、不排序（顺序＝调用方给的顺序：认知／心云／日记／说法）。
 * 空块不塞占位（没回顾到东西就不出现那一段，只留工具声明与一句「什么都没有」）。
 */
import { expectationToolDeclaration, EXPECTATION_EMPTY_TEXT } from './expectation-tool.js';

/** 回顾到的一块：标题 ＋ 原文（空原文 ⇒ 这一段不出现）。 */
export interface IdleReviewBlock {
  readonly title: string;
  readonly text: string;
}

/** 回顾结果为空时的那一句（不给占位符「（无）」，直接说清楚：什么都没想起来）。 */
export const IDLE_NOTHING_RECALLED = '（这次回顾什么都没想起来：也可以什么都不做。）';

/** 材料块的标题（她看到的那一段的开头；不参与判定）。 */
export const IDLE_MATERIALS_TITLE = '=== 你刚才回顾到的东西 ===';

/**
 * 拼「已有材料」：回顾块 ＋ 查期待工具声明（＋空态那一句）。
 * @param input.blocks 回顾到的块（顺序＝展示顺序；空文本的块跳过）
 * @param input.expectationDigest 账本摘要一行（可选：例如「悬着 2 条」）；不给就只给工具声明
 */
export function idleMaterialsOf(input: {
  readonly blocks?: readonly IdleReviewBlock[];
  readonly expectationDigest?: string | null;
}): string {
  const blocks = (input.blocks ?? []).filter((block) => block.text.trim() !== '');
  const lines: string[] = [IDLE_MATERIALS_TITLE];
  if (blocks.length === 0) lines.push(IDLE_NOTHING_RECALLED);
  for (const block of blocks) lines.push(`【${block.title}】`, block.text.trim());
  const digest = (input.expectationDigest ?? '').trim();
  if (digest !== '') lines.push(`【期待】${digest}`);
  lines.push('', '=== 你还能查的一个只读口 ===', expectationToolDeclaration());
  return lines.join('\n');
}

/** 账本一条都没悬着／账本缺件时，材料里给她的那一句（与工具回执同一句，不另写一份）。 */
export const IDLE_EXPECTATION_NOTHING = EXPECTATION_EMPTY_TEXT;
