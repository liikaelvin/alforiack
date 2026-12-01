/**
 * adapters/handoff-pending.ts —— **「她正在等人回话」那一格**（只给界面看的一枚状态）
 *
 * ## 为什么要有它
 * 三方交接里，她说完「你等一下，我找人看看」之后，**中间那段是空的**：DSH 那边可能要几十秒，
 * 期间产品界面什么也不显示 ⇒ 用户以为卡住了。所有者 2026-11-29：
 * > 「她如果找人问了，产品在合适的地方挂上一个等待教师回应，回应的信息直接发在界面里面，
 * >   多一个角色罢了。就像是个群聊。」
 *
 * ⇒ 送出去那一刻写一枚 pending；对面回推（`/turn` 带 `from:'teacher'`）时清掉；
 *   `GET /chat/log` 顺手把它读出去，页面据此挂「等待老师回应…」。
 *
 * ## 形状
 * ```
 * app/runtime/handoff/pending.json = { sessionId, atEpochSeconds }
 * ```
 * - 写：原子写（`.tmp` ＋ `rename`）；
 * - 读：文件不在／坏 ⇒ `null`（**不是错**：没在等人）；
 * - 清：删文件（不抛）。
 */
import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

/** 落点（与 `handoffDir` 同一个目录；一档案一份＝靠运行时目录隔离）。 */
export const HANDOFF_PENDING_FILE = join('app', 'runtime', 'handoff', 'pending.json');

/** 等多久算“没回话”（所有者 2026-11-29：只保留这一条超时保底；到期界面给一行提示、状态清掉）。 */
export const HANDOFF_PENDING_TIMEOUT_SECONDS = 180;

/** 这枚 pending 过期了吗（纯函数：给“界面提示一次、然后清掉”用）。 */
export function handoffPendingExpiredOf(pending: HandoffPending | null, nowSeconds: number, timeoutSeconds = HANDOFF_PENDING_TIMEOUT_SECONDS): boolean {
  if (pending === null || !Number.isFinite(nowSeconds)) return false;
  return nowSeconds - pending.atEpochSeconds >= timeoutSeconds;
}

/** 一枚 pending：谁在等、什么时候开始的。 */
export interface HandoffPending {
  readonly sessionId: string;
  readonly atEpochSeconds: number;
}

/** 写一枚（覆盖旧的：她同一时刻只可能在等一个人）。 */
export function writeHandoffPending(input: HandoffPending, file = HANDOFF_PENDING_FILE): string {
  mkdirSync(dirname(file), { recursive: true });
  const tmp = `${file}.tmp`;
  writeFileSync(tmp, `${JSON.stringify({ schema: 'xinyun-handoff-pending/v1', sessionId: input.sessionId, atEpochSeconds: input.atEpochSeconds }, null, 2)}\n`, 'utf8');
  renameSync(tmp, file);
  return file;
}

/** 读一枚（不在／坏 ⇒ `null`；**不抛**，因为“没在等人”是常态）。 */
export function readHandoffPending(file = HANDOFF_PENDING_FILE): HandoffPending | null {
  let raw: string;
  try {
    raw = readFileSync(file, 'utf8');
  } catch {
    return null;
  }
  try {
    const parsed = JSON.parse(raw.replace(/^\uFEFF/u, '')) as { sessionId?: unknown; atEpochSeconds?: unknown };
    const sessionId = typeof parsed.sessionId === 'string' ? parsed.sessionId.trim() : '';
    const at = typeof parsed.atEpochSeconds === 'number' && Number.isFinite(parsed.atEpochSeconds) ? parsed.atEpochSeconds : NaN;
    if (sessionId === '' || !Number.isFinite(at)) return null;
    return { sessionId, atEpochSeconds: at };
  } catch {
    return null;
  }
}

/** 清掉（没有也不抛）。 */
export function clearHandoffPending(file = HANDOFF_PENDING_FILE): void {
  try { rmSync(file, { force: true }); } catch { /* 清不掉不影响这一轮 */ }
}
