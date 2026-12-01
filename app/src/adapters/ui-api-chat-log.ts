/**
 * adapters/ui-api-chat-log.ts —— **`GET /chat/log`**（聊天记录回放；只读）
 *
 * ## 端点契约
 * ```
 * GET /chat/log?limit=<行数，可选>
 *   ⇒ { code:'ok', result:{ lines:[{at, who:'user'|'her', text}], gaps:[…], source } }
 * ```
 *
 * ## 三条口径
 * 1. **只读**：本路由不写盘、不改状态（写侧在 `adapters/chat-log-wire.ts:appendChatLines`，
 *    调用点是既有的 `POST /turn` 内部 ⇒ `WRITE_ACTIONS` 一字未动，仍恰 5 条）。
 * 2. **一档案一份**：落点默认 `app/runtime/chat-log.json`；档案隔离靠运行时目录（一档案一个 runtime 目录），
 *    本路由不认得"档案"这个概念，也不该认得。
 * 3. **文件不在不是错**：新档案没有聊天记录 ⇒ `lines:[]`、200（不 500、不造文件）。
 *
 * ## 与「你不在的时候」的分工
 * 本路由只回**这一轮一轮说过的话**。她独自待着时的动作留痕与主动消息走既有的
 * `GET /absence/traces`（`adapters/ui-api-absence.ts`）——页面把两支按时刻并成一条对话流。
 */

import type { ServiceResponse, ServiceRoute } from './local-service.js';
import { CHAT_LOG_FILE, readChatLines } from './chat-log-wire.js';
import { HANDOFF_PENDING_FILE, HANDOFF_PENDING_TIMEOUT_SECONDS, clearHandoffPending, handoffPendingExpiredOf, readHandoffPending } from './handoff-pending.js';
import type { ChatLogResultShape } from '../core/ui-contract.js';

/** 路由名（页面脚本用它，不由调用方另写字符串）。 */
export const CHAT_LOG_PATH = '/chat/log';

/** 路由配置（全部可选；缺省＝产品落点）。 */
export interface ChatLogRouteConfig {
  /** 聊天记录文件（缺省 `app/runtime/chat-log.json`）。 */
  readonly file?: string;
  /** 最多回多少行（缺省不限；页面自己带 `?limit=`）。 */
  readonly limit?: number;
  /** 「她在等人回话」那枚状态（缺省 `app/runtime/handoff/pending.json`）。 */
  readonly pendingFile?: string;
}

/** 成功信封（与既有路由同形：`{code:'ok', result}`）。 */
const ok = (result: unknown): ServiceResponse => ({ httpStatus: 200, body: JSON.stringify({ code: 'ok', result }) });
/** 参数错：400 ＋ 点名（不是 500）。 */
const bad = (code: string, reason: string): ServiceResponse => ({ httpStatus: 400, body: JSON.stringify({ code, reason }) });

/** query 里的一格解析成正整数（缺／空串 ⇒ `null`；非正整数 ⇒ 抛）。 */
function limitOf(query: Readonly<Record<string, string>>): number | null {
  const raw = query['limit'];
  if (raw === undefined || raw === '') return null;
  if (!/^\d+$/u.test(raw) || Number(raw) <= 0) throw new Error(`limit 必须是正整数（收到 ${JSON.stringify(raw)}）：不猜默认条数`);
  return Number(raw);
}

/** **`GET /chat/log`**（只读）。 */
export function buildChatLogRoutes(config: ChatLogRouteConfig = {}): readonly ServiceRoute[] {
  return [
    {
      method: 'GET',
      path: CHAT_LOG_PATH,
      raw: true,
      contentType: 'application/json; charset=utf-8',
      responseOf: (result) => result as ServiceResponse,
      handler: (request) => {
        let limit: number | null;
        try {
          limit = limitOf(request.query);
        } catch (error) {
          return bad('chat-log-bad-query', error instanceof Error ? error.message : String(error));
        }
        const read = readChatLines({
          file: config.file ?? CHAT_LOG_FILE,
          ...(limit === null ? {} : { limit }),
        });
        // 〔DECISIONS #81〕她找谁去了没？——页面据此挂「等着回话…」（不在 ⇒ `null`，不是错）。
        // 超时保底（所有者 2026-11-29 定：只留这一条）：等满 180 秒 ⇒ **报一次 `handoffExpired` 并把状态清掉**，
        // 免得「气泡没了、状态还留在盘上」这种最难解释的半截态。
        const pendingFile = config.pendingFile ?? HANDOFF_PENDING_FILE;
        const now = Math.round(Date.now() / 1000);
        const pending = readHandoffPending(pendingFile);
        const expired = handoffPendingExpiredOf(pending, now);
        if (expired) clearHandoffPending(pendingFile);
        // 〔契约〕这个形状的唯一出处是 `core/ui-contract.ts:ChatLogResultShape`（页面按它写）。
        const result: ChatLogResultShape = {
          lines: read.lines.map((line) => ({ at: line.at, who: line.who, text: line.text })),
          gaps: read.gaps,
          source: read.source,
          handoffPending: pending === null || expired
            ? null
            : { sessionId: pending.sessionId, atEpochSeconds: pending.atEpochSeconds, ageSeconds: Math.max(0, now - pending.atEpochSeconds) },
          ...(expired && pending !== null
            ? { handoffExpired: { sessionId: pending.sessionId, waitedSeconds: Math.max(0, now - pending.atEpochSeconds), timeoutSeconds: HANDOFF_PENDING_TIMEOUT_SECONDS } }
            : {}),
        };
        return ok(result);
      },
    },
  ];
}
