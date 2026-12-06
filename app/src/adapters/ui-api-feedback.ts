/**
 * `ui-api-feedback.ts` —— **用户体验改进计划的采集口**（`POST /feedback`，不并进写入口）。
 */

import { appendFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

import { UiWriteApiConfig, } from './ui-api-config.js';

/** 反馈写路由（**不并进 `WRITE_ACTIONS`**：那五条是业务写口，这条是采集口）。 */
export const FEEDBACK_WRITE_ACTIONS: readonly string[] = ['POST /feedback'];

/**
 * **`POST /feedback` —— 用户体验改进计划**（所有者 2026-12-05）
 *
 * 一句话：「这句不对」⇒ 把**原句 ＋ 她的回复 ＋ 时刻**追加进 `app/runtime/feedback.jsonl`。
 * - **只留在本机**：不联网、不上传、不写进记忆与提示词；
 * - 不判断对错、不改任何状态（纯采集，供以后训练判行／表达）；
 * - 空内容 ⇒ 抛（不记空条目）。
 */
export function feedbackHandler(config: UiWriteApiConfig, request: { readonly body?: unknown }): unknown {
  const body = request.body as { userText?: unknown; herText?: unknown; note?: unknown } | null;
  const userText = typeof body?.userText === 'string' ? body.userText.trim() : '';
  const herText = typeof body?.herText === 'string' ? body.herText.trim() : '';
  const note = typeof body?.note === 'string' ? body.note.trim() : '';
  if (userText === '' && herText === '' && note === '') throw new Error('[feedback] 内容为空：至少要有原句、她的回复或备注之一');
  const record = { at: config.clock.now().epochSeconds, userText, herText, note };
  mkdirSync('app/runtime', { recursive: true });
  appendFileSync(join('app/runtime', 'feedback.jsonl'), `${JSON.stringify(record)}\n`, 'utf8');
  return { note: '记下了（只留在本机）', written: true, at: record.at };
}
