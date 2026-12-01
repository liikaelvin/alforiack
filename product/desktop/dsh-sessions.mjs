/**
 * dsh-sessions.mjs —— 「她要找的那位」从哪挑：DSH 里最近的几条会话（读，不写）
 *
 * ## 为什么读这个目录
 * DSH 每条会话都有一份元数据：`<DSH_HOME>/storages/session_projcache/sessions/<sessionId>.json`，
 * 里面 `record.rows.title.val` 就是界面上显示的那个名字，`record.rows.sessionListMetadata.val.lastPromptAt`
 * 是最后一次说话的时刻。⇒ **用户面按名字挑**（像微信里挑一条对话），不让他抄会话 id。
 *
 * ## 只读 + 有界
 * 这个目录在本机实测 4000+ 份（每份几 KB 到几十 KB）⇒ **不整目录解析**：
 * 先按文件 mtime 取最近的一批（{@link SCAN_FACTOR} 倍），解析到够数就停。
 *
 * ## 空会话不算
 * `sessionListMetadata.blank === true` 的是「刚点新对话、还没说话」的空壳 ⇒ 不进候选。
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import os from 'node:os';
import { join } from 'node:path';

/** DSH 的家（`DSH_HOME` 环境变量优先；缺省 `~/.dsh`）。 */
export const DSH_HOME = typeof process.env.DSH_HOME === 'string' && process.env.DSH_HOME.trim() !== ''
  ? process.env.DSH_HOME.trim()
  : join(os.homedir(), '.dsh');

/** 会话元数据目录。 */
export const SESSIONS_CACHE_DIR = join(DSH_HOME, 'storages', 'session_projcache', 'sessions');

/** 先按 mtime 扫多少倍（够数就停，不整目录解析）。 */
export const SCAN_FACTOR = 3;

const textOf = (value) => (typeof value === 'string' ? value.trim() : '');

/**
 * 解一份会话元数据（纯函数，给自检用）。
 *
 * 返回 `{ title, lastPromptAt, createdAt, blank }`；形状不认识 ⇒ **`null`**（跳过它，不猜）。
 */
export function parseSessionRecord(raw) {
  let parsed;
  try {
    parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
  } catch {
    return null;
  }
  const record = parsed !== null && typeof parsed === 'object' ? parsed.record : undefined;
  if (record === null || typeof record !== 'object') return null;
  const rows = typeof record.rows === 'object' && record.rows !== null ? record.rows : {};
  const identity = typeof record.identity === 'object' && record.identity !== null ? record.identity : {};
  const title = textOf(rows.title?.val);
  const listMeta = typeof rows.sessionListMetadata?.val === 'object' && rows.sessionListMetadata.val !== null ? rows.sessionListMetadata.val : {};
  const lastPromptAt = typeof listMeta.lastPromptAt === 'number' && Number.isFinite(listMeta.lastPromptAt) ? listMeta.lastPromptAt : null;
  const createdAt = typeof identity.createdAt === 'number' && Number.isFinite(identity.createdAt) ? identity.createdAt : null;
  return { title, lastPromptAt, createdAt, blank: listMeta.blank === true };
}

/** 这个会话 id 在盘上存在吗（绑定前的存在性校验；`''` ⇒ false）。 */
export function sessionKnownOf(sessionId, dir = SESSIONS_CACHE_DIR) {
  if (typeof sessionId !== 'string' || sessionId.trim() === '') return false;
  return existsSync(join(dir, `${sessionId.trim()}.json`));
}

/** 这个会话的标题（读不到／没起名字 ⇒ `''`；界面自己写「未命名」）。 */
export function sessionTitleOf(sessionId, dir = SESSIONS_CACHE_DIR) {
  if (typeof sessionId !== 'string' || sessionId.trim() === '') return '';
  try {
    const parsed = parseSessionRecord(readFileSync(join(dir, `${sessionId.trim()}.json`), 'utf8'));
    return parsed === null ? '' : parsed.title;
  } catch {
    return '';
  }
}

/**
 * 最近的一批会话（有新有旧都收，按最后一次说话倒序）。
 *
 * - `limit`：最多返回几条（缺省 40）；
 * - `scanLimit`：最多解析几份元数据（缺省 `limit * SCAN_FACTOR`）；
 * - 解析不了／空壳 ⇒ 跳过；标题空 ⇒ `title: ''`（界面自己写「未命名」）。
 */
export function readRecentSessions(options = {}) {
  const dir = options.dir ?? SESSIONS_CACHE_DIR;
  const limit = Number.isInteger(options.limit) && options.limit > 0 ? options.limit : 40;
  const scanLimit = Number.isInteger(options.scanLimit) && options.scanLimit > 0 ? options.scanLimit : limit * SCAN_FACTOR;
  let names;
  try {
    names = readdirSync(dir).filter((name) => name.endsWith('.json'));
  } catch {
    return [];
  }
  const stamped = [];
  for (const name of names) {
    try {
      stamped.push({ name, mtime: statSync(join(dir, name)).mtimeMs });
    } catch { /* 读不到就跳过这一份 */ }
  }
  stamped.sort((a, b) => b.mtime - a.mtime);
  const picked = [];
  for (const item of stamped.slice(0, scanLimit)) {
    if (picked.length >= limit) break;
    let raw;
    try {
      raw = readFileSync(join(dir, item.name), 'utf8');
    } catch { continue; }
    const parsed = parseSessionRecord(raw);
    if (parsed === null || parsed.blank) continue;
    picked.push({
      id: item.name.replace(/\.json$/u, ''),
      title: parsed.title,
      lastPromptAt: parsed.lastPromptAt,
      createdAt: parsed.createdAt,
    });
  }
  picked.sort((a, b) => (b.lastPromptAt ?? b.createdAt ?? 0) - (a.lastPromptAt ?? a.createdAt ?? 0));
  return picked;
}
