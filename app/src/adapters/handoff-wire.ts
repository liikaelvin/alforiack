/**
 * adapters/handoff-wire.ts —— 装配侧：把**门铃**接成出话层能用的「找人」端口
 *
 * ## 它在链上的哪一格
 *
 * ```
 * core/handoff.ts            形状（会话 id 怎么取、字/位置怎么校验）
 * adapters/handoff-doorbell  门铃 → HandoffSend（只送不等）
 * **本件**                    装配：读档案索引 ⇒ 取会话 id ⇒ 造 HandoffSend
 * core/reply.ts              转交（`ReplyRetrievalLoopInput.handoff`）
 * core/retrieval-loop.ts     执行：认她台词里 `〔找人〕…` 那几行，送出去并从台词里剔掉
 * ```
 *
 * ## 三次「不给」都如实说（不猜、不编会话）
 * - 档案索引文件不在 ⇒ 不给端口（她那行按普通台词留在对话里，可见、不静默丢）；
 * - 当前档案没配 `handoffSessionId` ⇒ 不给端口（同上）；
 * - 索引坏（不是 JSON／形状坏）⇒ 不给端口并给原因（**不让一轮对话因此 500**）。
 *
 * ## 每轮现读
 * 档案索引是**共享数据文件**（所有者：「宪法不能同时有两个版本」）⇒ 每次现读，不留内存副本。
 * 落点 `archives/index.json` 与 `app/runtime/**` 同一相对口径：产品后端由 `launch.mjs` 以 `cwd=product` 起；
 * 手工起 `serve.js` 时 cwd 不同，可经 `HandoffWireOptions.archivesIndexFile` 显式给绝对路径。
 *
 * ## 网络口可注入
 * `post`／`get` 缺省用 `fetch`（本机回环、5 秒超时）；自检注入假口，判据不依赖真网络。
 */
import { readFileSync } from 'node:fs';
import { handoffRelayTextOf, handoffSessionIdOf } from '../core/handoff.js';
import { createDoorbellSend, type DoorbellGet, type DoorbellPost } from './handoff-doorbell.js';
import type { HandoffSend } from './handoff-session.js';
// 〔memory-v2·R7〕「她找人」真送出去之后，在当轮剧本里留一行 `角色[工作：handoff]`
// （§9.3 硬需求 2：「不能只当页面动画」）。只记行、不发页面块——页面行为一个字不变。
import { tryRecordToolLine } from './memory-record-file.js';

/** 门铃基址（DSH 侧薄桥的缺省口；`product/desktop/handoff-plugin` 的 `cordis.patch.yml` 里同值）。 */
export const DOORBELL_BASE_URL = 'http://127.0.0.1:19390';
/** 档案索引（相对产品根；后端 cwd＝`product/`）。 */
export const ARCHIVES_INDEX_FILE = 'archives/index.json';
/** 单次 HTTP 的超时（毫秒）：本机回环，够用；超了如实抛给循环记缺口。 */
export const DOORBELL_TIMEOUT_MS = 5000;

/** 装配入参（全部可空；缺省即产品现役口径）。 */
export interface HandoffWireOptions {
  readonly baseUrl?: string;
  readonly archivesIndexFile?: string;
  /** 门铃共享 token（门铃侧 `token: ''` 时不校验 ⇒ 缺省不传）。 */
  readonly token?: string;
  readonly timeoutMs?: number;
  /** 读文件口（自检注入；缺省真读盘）。 */
  readonly readFile?: (file: string) => string;
  readonly post?: DoorbellPost;
  readonly get?: DoorbellGet;
}

/** 出话层要的那一格：送到哪个会话、怎么送。 */
export interface HandoffPort {
  readonly sessionId: string;
  readonly send: HandoffSend;
}

/** 一次装配的结果：端口或缺口（二选一；两者都空＝没尝试／被显式关掉）。 */
export interface HandoffWire {
  readonly port: HandoffPort | null;
  readonly gap: string | null;
}

const messageOf = (error: unknown): string => (error instanceof Error ? error.message : String(error));

/** `fetch` 版的 POST（门铃只回 JSON 小体；这里只要状态码与前 2KB 体）。 */
function fetchPostOf(timeoutMs: number): DoorbellPost {
  return async ({ url, headers, body }) => {
    const response = await fetch(url, {
      method: 'POST',
      headers,
      body,
      signal: AbortSignal.timeout(timeoutMs),
    });
    return { status: response.status, body: (await response.text()).slice(0, 2048) };
  };
}

/** `fetch` 版的 GET（门铃诊断口／日后取回话用；本件当前只造端口，不主动拉）。 */
function fetchGetOf(timeoutMs: number): DoorbellGet {
  return async (url, headers) => {
    const response = await fetch(url, {
      method: 'GET',
      ...(headers === undefined ? {} : { headers }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    return { status: response.status, body: (await response.text()).slice(0, 2048) };
  };
}

/**
 * 装配一次「找人」端口。
 *
 * 返回 `{ port: null, gap: <原因> }` 的三条路都在文件头写明了；**不抛**（一轮对话不该因为索引坏而 500）。
 */
export function handoffWireOf(options: HandoffWireOptions = {}): HandoffWire {
  const file = options.archivesIndexFile ?? ARCHIVES_INDEX_FILE;
  let raw: string;
  try {
    raw = (options.readFile ?? ((path: string) => readFileSync(path, 'utf8')))(file);
  } catch (error) {
    return { port: null, gap: `handoff:档案索引读不到（${file}）：${messageOf(error)} ⇒ 她写「〔找人〕」不会被送出去` };
  }
  let index: unknown;
  try {
    index = JSON.parse(raw.replace(/^\uFEFF/u, ''));
  } catch (error) {
    return { port: null, gap: `handoff:档案索引不是合法 JSON（${file}）：${messageOf(error)} ⇒ 她写「〔找人〕」不会被送出去` };
  }
  const current = typeof index === 'object' && index !== null && typeof (index as { current?: unknown }).current === 'string'
    ? ((index as { current: string }).current).trim()
    : '';
  if (current === '') {
    return { port: null, gap: `handoff:档案索引没有 current（${file}）⇒ 不知道当前是哪个档案，不猜` };
  }
  let sessionId: string | null;
  try {
    sessionId = handoffSessionIdOf(index, current);
  } catch (error) {
    return { port: null, gap: `handoff:${messageOf(error)} ⇒ 她写「〔找人〕」不会被送出去` };
  }
  if (sessionId === null) {
    return { port: null, gap: `handoff:当前档案 ${current} 没有指定会话（${file} 的 list[*].handoffSessionId 为空）⇒ 她写「〔找人〕」不会被送出去` };
  }
  const timeoutMs = options.timeoutMs ?? DOORBELL_TIMEOUT_MS;
  const doorbellSend = createDoorbellSend({
    baseUrl: options.baseUrl ?? DOORBELL_BASE_URL,
    ...(options.token === undefined || options.token === '' ? {} : { token: options.token }),
    post: options.post ?? fetchPostOf(timeoutMs),
    get: options.get ?? fetchGetOf(timeoutMs),
  });
  // 〔转述口径（`core/handoff.ts:HANDOFF_RELAY_PREFIX/TAIL`）〕**给「字」加一圈人话**：
  // 对面那个人不知道她是 AI、不知道这件事从哪来 ⇒ 一句「我这边想请你帮个忙：…／办完之后，用一两句话告诉我结果就行」
  // 让他知道该干什么、该回多长。**给「位置」的原样送**（那本来就是一句话：「你自己去读」）。
  const send: HandoffSend = async (sessionId, content) => {
    await doorbellSend(sessionId, content.text === undefined ? content : { text: handoffRelayTextOf({ what: content.text }) });
    // 〔memory-v2·R7〕门铃**真的收下了**才留行（发失败照旧抛给上面的循环记缺口，不留假行）。
    // 适配层直接读钟：与 `ui-api.ts` 的 `Date.now()` 计时同一惯例（core 才不许读钟）。
    tryRecordToolLine({ tool: 'handoff', atEpochSeconds: Math.floor(Date.now() / 1000) });
  };
  return { port: { sessionId, send }, gap: null };
}

/**
 * 装配层用的一格：**有缺口就写一行读数**（`log` 由调用方给，本件不碰 stdout／stderr）。
 * - `options === false`（配置里显式关掉）⇒ 什么都不做、返回 `null`；
 * - 其余同 {@link handoffWireOf}。
 */
export function handoffPortOf(
  options: (HandoffWireOptions & { readonly disabled?: boolean }) | undefined,
  log?: (line: string) => void,
): HandoffPort | null {
  if (options !== undefined && options.disabled === true) return null;
  const { disabled: _disabled, ...rest } = options ?? {};
  const wire = handoffWireOf(rest);
  if (wire.gap !== null) log?.(wire.gap);
  return wire.port;
}
