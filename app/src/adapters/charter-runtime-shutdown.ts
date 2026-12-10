/**
 * adapters/charter-runtime-shutdown.ts —— 〔B5c．N-5〕停服兜底：等 `stop()` 收尾，但有上限，绝不挂死进程
 *
 * 只等 `stop()`：超时回 `{timedOut:true, status}`；在飞／队里的活都已在台账里，下次起服务续跑。
 */

import type { CharterRuntime, CharterRuntimeStatus } from './charter-runtime-jobs.js';

/**
 * 停服时最多等 `stop()` 多久（毫秒）。这是一个**等待上限**，不是业务数值：
 * 在飞的模型调用可能长达 `ui-api.ts` 的单枪预算，本件不替它定业务超时，只给「进程别永远不退」一个界。
 */
export const DEFAULT_CHARTER_SHUTDOWN_TIMEOUT_MS = 15_000;

/** 停服兜底的读数：`timedOut:true` ⇒ 到点还没收尾（读数按此刻状态给，进程该走了）。 */
export interface CharterShutdownReading {
  readonly timedOut: boolean;
  readonly status: CharterRuntimeStatus;
}

/**
 * 〔B5c．N-5〕**停服兜底**：调 `stop()` 等它收尾，但最多等 `timeoutMs`。
 *
 * 为什么需要：`stop()` 要等在飞那一拍跑完；模型端口卡住（网络／端点不吭声）时它永远不 resolve，
 * `serve.ts` 的 SIGINT 就会挂死在那里——用户按了 Ctrl+C 也退不掉。
 * 到点 ⇒ 回 `{timedOut:true, status: <此刻读数>}`，由调用方报一行并退出；
 * 在飞的活与队里剩下的活都已在台账里，下次起服务按台账续跑，不丢。
 *
 * `stop()` 自己的异常不在这里吞：`stop()` 拒了 ⇒ 本函数也拒（由调用方报错退出）。
 */
export async function stopCharterRuntimeWithin(
  runtime: Pick<CharterRuntime, 'stop' | 'statusOf'>,
  timeoutMs: number = DEFAULT_CHARTER_SHUTDOWN_TIMEOUT_MS,
): Promise<CharterShutdownReading> {
  if (typeof timeoutMs !== 'number' || !Number.isFinite(timeoutMs) || timeoutMs <= 0) {
    throw new Error(`[charter-runtime] 停服等待上限须为正数（毫秒；拿到 ${JSON.stringify(timeoutMs)}）`);
  }
  let timer: unknown = null;
  const timeout = new Promise<'timeout'>((resolve) => {
    timer = setTimeout(() => { resolve('timeout'); }, timeoutMs);
  });
  const stopped = runtime.stop().then(
    (status) => ({ ok: true as const, status }),
    (error: unknown) => ({ ok: false as const, error }),
  );
  const raced = await Promise.race([stopped, timeout]);
  if (timer !== null) (globalThis as unknown as { clearTimeout: (id: unknown) => void }).clearTimeout(timer);
  if (raced === 'timeout') return Object.freeze({ timedOut: true, status: runtime.statusOf() });
  if (!raced.ok) throw raced.error;
  return Object.freeze({ timedOut: false, status: raced.status });
}
