/**
 * `ui-api-history-write.ts` —— **历史导出／导入／会话标题**三条写动作（`/history/*`）＋它们的装配。
 *
 * 导入强制先备份再覆盖；标题那一条模型不给就退回规则兜底（不编内容）。三条都不新增写入口。
 */

import { readChatLines } from './chat-log-wire.js';
import { buildTitlePrompt, readTitle } from '../core/conversation-title.js';
import { buildArchive, planImport, readArchive } from '../core/history-archive.js';
import { CHAT_LOG_FILE, CHAT_LOG_MAX_LINES, CHAT_LOG_SCHEMA } from './chat-log-wire.js';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { stderr } from 'node:process';
import type { ServiceRoute } from './local-service.js';
import { jsonOf } from './ui-api-route-json.js';
import type { UiWriteApiConfig } from './ui-api-config.js';


// 〔⑥ 历史导出〕把聊天记录成对折成「轮」，按 chat-demo 的 archive schema 交出（不写盘）。
function historyExportHandler(config: UiWriteApiConfig): unknown {
  const read = readChatLines({});
  const turns: { n: number; sentence: string; replies: string[]; at: number }[] = [];
  let pendingUser: { n: number; sentence: string; replies: string[]; at: number } | null = null;
  for (const line of read.lines) {
    if (line.who === 'user') {
      if (pendingUser !== null) turns.push(pendingUser); // 上一句没人回：也成一轮（回复为空）
      pendingUser = { n: turns.length + 1, sentence: line.text, replies: [], at: line.at * 1000 };
    } else if (pendingUser !== null) {
      pendingUser.replies.push(line.text);
    }
  }
  if (pendingUser !== null) turns.push(pendingUser);
  const archive = buildArchive({ turns, exportedAt: config.clock.now().epochSeconds * 1000 });
  return jsonOf({ ...archive, gaps: read.gaps });
}

// 〔⑥ 历史导入〕先校验、再出计划（强制备份）、最后覆盖聊天记录；导入前把现有记录复制到 history-backups。
function historyImportHandler(config: UiWriteApiConfig, request: { readonly body?: unknown }): unknown {
  const body = (request.body ?? {}) as { archive?: unknown };
  const read = readArchive(body.archive);
  if (read.archive === null) throw new Error('导入被拒：' + String(read.reason));
  const existing = readChatLines({}).lines.length;
  const plan = planImport({ existingTurns: existing, incomingTurns: read.turnCount });
  /* 备份目录按「秒」命名，同一秒连点两次导入会覆盖上一次的备份 ⇒ 撞名就加序号（-2／-3…），不静默覆盖。 */
  const stamp = String(config.clock.now().epochSeconds);
  const base = join('product/state/history-backups', 'import-before-' + stamp);
  let backupDir = base;
  for (let n = 2; existsSync(backupDir); n += 1) backupDir = `${base}-${String(n)}`;
  mkdirSync(backupDir, { recursive: true });
  if (existsSync(CHAT_LOG_FILE)) writeFileSync(join(backupDir, 'chat-log.json'), readFileSync(CHAT_LOG_FILE, 'utf8'), 'utf8');
  const lines: { at: number; who: 'user' | 'her'; text: string }[] = [];
  for (const turn of read.archive.turns) {
    lines.push({ at: Math.floor(turn.at / 1000), who: 'user', text: turn.sentence });
    for (const reply of turn.replies) lines.push({ at: Math.floor(turn.at / 1000), who: 'her', text: reply });
  }
  /* 原子写：先写 `.tmp` 再 rename。改前是裸 `writeFileSync`（先截断再写），导入途中断电/被杀
   * 会留下半份 JSON ⇒ `readChatLines` 解析失败按空库处理，整套聊天历史在界面和导出里变空。 */
  const committed = lines.slice(-CHAT_LOG_MAX_LINES);
  const text = JSON.stringify({ schema: CHAT_LOG_SCHEMA, lines: committed }, null, 2);
  const tmp = `${CHAT_LOG_FILE}.tmp`;
  writeFileSync(tmp, text, 'utf8');
  renameSync(tmp, CHAT_LOG_FILE);
  // 报的是**真正落盘**的条数（被 `CHAT_LOG_MAX_LINES` 截断后可能比 `lines.length` 少）。
  return jsonOf({ plan, backupDir, written: committed.length });
}

// 〔③ 会话标题〕给一次小模型调用起个标题；模型不给就退回规则兜底（不编内容）。
async function historyTitleHandler(config: UiWriteApiConfig, request: { readonly body?: unknown }): Promise<unknown> {
  const body = (request.body ?? {}) as { firstUser?: unknown; firstReply?: unknown };
  const firstUser = typeof body.firstUser === 'string' ? body.firstUser : '';
  const firstReply = typeof body.firstReply === 'string' ? body.firstReply : '';
  if (firstUser.trim() === '') throw new Error('body.firstUser 必填');
  let modelTitle: string | null = null;
  try {
    const deadline = { __kind: 'timestamp' as const, epochSeconds: config.clock.now().epochSeconds + 30 };
    const text = await config.llm.complete({
      system: buildTitlePrompt({ firstUser, firstReply }),
      messages: [{ role: 'user', content: '现在给标题。' }],
      deadline,
    });
    modelTitle = typeof text === 'string' ? text : null;
  } catch (error) {
    stderr.write(`[title] 模型没给标题：${error instanceof Error ? error.message : String(error)}
`);
  }
  return jsonOf(readTitle(modelTitle, firstUser));
}

/** `/history/*` 三条写动作的装配（条数／顺序＝原 `buildWriteRoutes` 的前三条）。 */
export function historyWriteRoutesOf(config: UiWriteApiConfig): readonly ServiceRoute[] {
  return [
    { method: 'GET', path: '/history/export', handler: () => historyExportHandler(config) },
    { method: 'POST', path: '/history/import', handler: (request) => historyImportHandler(config, request) },
    { method: 'POST', path: '/history/title', handler: (request) => historyTitleHandler(config, request) },
  ];
}
