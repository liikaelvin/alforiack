/**
 * core/tools/tool-trigger.ts —— **要不要跑工具回合**（触发词判定）
 *
 * ## 为什么要有这一件
 * 工具回合＝「说完话之后，再带 tools 跑一次模型调用，让她真去改便签」。
 * 每轮都跑会多一次调用（钱与延迟）⇒ 先用一张**可改的词表**限定触发面：
 *
 * - 词表住 `app/data/tool-trigger.json`（团队构造·待所有者裁定，改文件即改触发面）；
 * - 命中任一关键词 ⇒ 跑；没命中 ⇒ **一次都不多调**；
 * - 判定只看**用户那句话**（不看她的回复）：她的回复可能带幻觉，不能拿来当触发依据。
 *
 * ## 纪律
 * - 纯函数：不读钟、不写盘；词表在模块加载时读一次（与 `prompt-files.ts` 同一种做法）；
 * - 词表坏了（schema 不对／keywords 不是字符串数组）⇒ **加载即抛**（不静默降级成"永不触发"）。
 */

import { readFileSync } from 'node:fs';

export const TOOL_TRIGGER_FILE = 'app/data/tool-trigger.json';
export const TOOL_TRIGGER_SCHEMA = 'tool-trigger/v1';

interface TriggerFile { readonly schema?: unknown; readonly keywords?: unknown }

const loaded = ((): readonly string[] => {
  const parsed = JSON.parse(readFileSync(TOOL_TRIGGER_FILE, 'utf8').replace(/^\uFEFF/u, '')) as TriggerFile;
  if (parsed.schema !== TOOL_TRIGGER_SCHEMA) throw new Error(`[tool-trigger] schema 不是 ${TOOL_TRIGGER_SCHEMA}：${String(parsed.schema)}`);
  if (!Array.isArray(parsed.keywords)) throw new Error('[tool-trigger] keywords 必须是数组');
  const list = parsed.keywords.map((item) => (typeof item === 'string' ? item.trim() : '')).filter((item) => item !== '');
  if (list.length === 0) throw new Error('[tool-trigger] keywords 不能为空（空表＝永不触发，不静默）');
  return Object.freeze(list);
})();

/** 触发词表（只读；给页面／读数看）。 */
export const TOOL_TRIGGER_KEYWORDS = loaded;

/** 这句话要不要跑工具回合（命中任一触发词）。 */
export function shouldRunToolTurn(sentence: string): boolean {
  const text = sentence.trim();
  if (text === '') return false;
  return TOOL_TRIGGER_KEYWORDS.some((keyword) => text.includes(keyword));
}
