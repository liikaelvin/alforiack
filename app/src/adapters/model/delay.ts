/**
 * adapters/model/delay.ts —— 〔T1〕**在途超时的等待口**（主机侧实现，注入给模型适配器）
 *
 * 只做一件事：给一个毫秒数，返回一个到点 settle 的 Promise。
 * - 定时器 `unref()`：即使这次调用先返回了，挂着的定时器也不会把进程拖住；
 * - 不读钟、不读环境变量：毫秒数由适配器按 `deadline − now` 现算。
 */
export const createHostDelay = (): ((milliseconds: number) => Promise<void>) => (milliseconds: number) =>
  new Promise<void>((resolve) => {
    const timer = setTimeout(() => { resolve(); }, Math.max(0, milliseconds));
    (timer as unknown as { unref?: () => void }).unref?.();
  });
