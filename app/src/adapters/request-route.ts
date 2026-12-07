/**
 * adapters/request-route.ts —— **外部请求面**（`POST /request`）：本机执行＋审计，外部只发标准请求
 *
 * 口径（所有者 2026-12-07）：「外部不直接动文件，只发标准请求；本机收到后按权限执行」。
 * - 路由只挂在这一条：`POST /request`；它走既有服务层的 **127.0.0.1 ＋ Bearer 会话令牌**（见 `local-service.ts`），
 *   本件不自建监听、不带鉴权开关；
 * - 请求体＝`core/request-protocol.ts:ExternalRequest`；响应体＝同件的 `ExternalResponse`；
 * - 执行仍走**既有工具注册表**（写权限表、先读后写在工具执行器里），本件不新增写路、不碰文件路径；
 * - 依赖版本：`requires` 里的 `seq`／`cursor`／`cache:<owner>`／`file:<相对路径>` 由调度器等对齐
 *   （版本源＝`adapters/request-versions.ts`），超 deadline ⇒ `dependency-timeout`。
 */
import { dirname, join } from 'node:path';
import type { ServiceRoute } from './local-service.js';
import { createRequestDispatcher, type RequestDispatcher } from '../core/request-dispatch.js';
import { createRequestExecutor } from './request-executor.js';
import { createRequestVersionSource } from './request-versions.js';
import { createProductToolContext } from './tool-context.js';
import { readMemoryEntriesForRetrieval } from './memory-store.js';
import { PRODUCT_MEMORY_FILE, MAIN_CACHE_ROOT } from './ui-api-wired.js';
import { readSnapshotRaw, SNAPSHOT_FILE } from '../core/snapshot.js';
import { readPreferences } from './product-preferences.js';
import type { ClockSource } from '../ports/clock.js';
import { stderr } from 'node:process';

export interface RequestRouteInput {
  readonly clock: ClockSource;
  /** 断面落点（`state` 命名空间的读取器用它）。 */
  readonly snapshotPath?: string;
  /** 片区根（缺省＝`MAIN_CACHE_ROOT`）。 */
  readonly cacheRoot?: string;
  /** 审计 sink（缺省写 stderr 一行；**不落盘、不带 payload**）。 */
  readonly audit?: (line: string) => void;
}

/** 造一个请求调度器（同一实例内串行；产品里每次 `buildAllRoutes` 建一个）。 */
export function createProductRequestDispatcher(input: RequestRouteInput): RequestDispatcher {
  const snapshotFile = input.snapshotPath ?? SNAPSHOT_FILE;
  const runtimeRoot = dirname(snapshotFile);
  const cacheRoot = input.cacheRoot ?? MAIN_CACHE_ROOT;
  return createRequestDispatcher({
    now: () => input.clock.now().epochSeconds,
    sleep: (milliseconds: number) => new Promise<void>((resolve) => {
      const timer = setTimeout(() => { resolve(); }, Math.max(0, milliseconds));
      (timer as unknown as { unref?: () => void }).unref?.();
    }),
    versions: () => createRequestVersionSource({ runtimeRoot, cacheRoot }),
    // 依赖等待默认 10 秒；请求自己给的 deadline 优先。
    defaultDeadlineSeconds: 10,
    audit: (entry) => {
      const line = `[request] id=${entry.id} actor=${entry.actor} op=${entry.op} target=${entry.target} ok=${String(entry.ok)}`
        + `${entry.code === null ? '' : ` code=${entry.code}`}${entry.idempotent ? ' idempotent' : ''}`
        + ` waited=${String(entry.waitedMs)}ms${entry.unmet.length === 0 ? '' : ` unmet=${entry.unmet.join('、')}`}`;
      (input.audit ?? ((text: string) => { stderr.write(`${text}\n`); }))(line);
    },
    executor: createRequestExecutor({
      context: () => createProductToolContext({
        at: input.clock.now().epochSeconds,
        memories: () => readMemoryEntriesForRetrieval(PRODUCT_MEMORY_FILE).entries,
        memoryOptions: () => ({ now: input.clock.now().epochSeconds }),
      }),
      readers: {
        state: () => readSnapshotRaw(snapshotFile) ?? {},
        settings: () => readPreferences(),
        world: () => (readSnapshotRaw(snapshotFile) ?? {})['world'] ?? {},
      },
    }),
  });
}

/** `POST /request`：请求面唯一入口（语义见 `core/request-protocol.ts`）。 */
export function buildRequestRoutes(input: RequestRouteInput): readonly ServiceRoute[] {
  const dispatcher = createProductRequestDispatcher(input);
  return [
    {
      method: 'POST',
      path: '/request',
      handler: async (request) => dispatcher.dispatch(request.body),
    },
  ];
}

/**
 * 〔R4／P1〕**提示词渲染实际读取的版本**：记忆库、断面（情绪/情感）、信念库。
 * 只列渲染真读的三份（别的库不在这里等）。
 */
export const PROMPT_RENDER_WAIT_KEYS = ['file:memory.json', 'file:snapshot.json', 'file:beliefs.json'] as const;

/**
 * 这一轮真正要等的键：信念库**不存在**时渲染不读它（懒建）⇒ 不列进去等（否则永远等不到）。
 * 其余两份是渲染必读，恒列。
 */
export function promptRenderWaitKeysOf(options: { readonly hasBeliefs: boolean }): readonly string[] {
  return PROMPT_RENDER_WAIT_KEYS.filter((key) => key !== 'file:beliefs.json' || options.hasBeliefs);
}

/** 守卫：等待集合必须覆盖 P1 的三份（只等 memory 的历史写法 ⇒ 当场抛；给自检当负控尺）。 */
export function assertPromptWaitKeys(keys: readonly string[]): void {
  const missing = PROMPT_RENDER_WAIT_KEYS.filter((key) => !keys.includes(key));
  if (missing.length > 0) {
    throw new Error(`提示词渲染的等待集合不完整：缺 ${missing.join('、')}（至少记忆/断面/信念三份；不许退回只等 memory）`);
  }
}

/** 〔P1/P2〕提示词渲染前的等待：等这三份对齐到 deadline；到点没对齐 ⇒ `ok:false`（调用方必须可见失败）。 */
export async function waitForPromptRender(
  dispatcher: RequestDispatcher,
  deadlineEpochSeconds: number,
  options: { readonly hasBeliefs: boolean },
): Promise<{ readonly ok: boolean; readonly unmet: readonly string[]; readonly keys: readonly string[] }> {
  const keys = promptRenderWaitKeysOf(options);
  const result = await dispatcher.waitFor(keys.map((key) => ({ key, minVersion: 1 })), deadlineEpochSeconds);
  return { ok: result.ok, unmet: result.unmet, keys };
}

/** 依赖版本对齐的等待口（给「提示词渲染等情绪/情感/记忆/信念落盘」这类内部步骤用）。 */
export async function waitForRequestVersions(
  dispatcher: RequestDispatcher,
  keys: readonly string[],
  deadlineEpochSeconds: number,
): Promise<{ readonly ok: boolean; readonly unmet: readonly string[] }> {
  const result = await dispatcher.waitFor(keys.map((key) => ({ key, minVersion: 1 })), deadlineEpochSeconds);
  return { ok: result.ok, unmet: result.unmet };
}

/** 版本源里的一个常用键：片区文件（`app/runtime/cache/<owner>.json`）。 */
export const cacheVersionKeyOf = (owner: string): string => `cache:${owner}`;

/** 运行期文件键（相对运行期根）。 */
export const fileVersionKeyOf = (relativePath: string): string => `file:${join(relativePath)}`;
