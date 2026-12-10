/**
 * adapters/turn-slot.ts —— **前台一轮的进程级串行闸**（一次只跑一轮 `/turn`）
 *
 * ## 为什么需要
 * 每来一次 `/turn` 就新建一套 main（`createSignalBridge`），`core/main-pump.ts` 的
 * `mainPumpActive` 只让**后台泵**给前台让路，**两条前台泵之间没有互斥**；`core/request-queue.ts`
 * 那套串行队列没有入口调用。于是两条 `/turn` 同时在飞时：各自读一份断面 →
 * 各自 `mergeSnapshot`（读盘→深合并→原子写）⇒ 后写的那一份把另一轮的 `character`
 * （`windowHistory`／情绪／计数）整块覆盖；`writeTurnContext` 还可能算出同一个轮号，
 * 第二个直接撞「拒绝覆写历史」。
 *
 * ## 口径
 * - 进程级 FIFO：拿不到就排；`body` 抛错也一定归还（不会把后面的一轮永远卡住）；
 * - 只串**前台一轮对话**；后台整理／信念链各有自己的闸（`withTidySlot` 等），互不占位；
 * - 单进程独占（本项目的运行口径），不做跨进程文件锁。
 */
let turnSlotTail: Promise<void> = Promise.resolve();
/** 还没收场的前台轮数（正在跑＋正在排；日志据此写「前面还有几轮」）。 */
let turnSlotPending = 0;

/** 前台一轮的闸：拿不到就排队；`body` 抛错也一定归还。 */
export async function withTurnSlot<T>(log: (line: string) => void, body: () => Promise<T>): Promise<T> {
  const ahead = turnSlotPending;
  turnSlotPending += 1;
  const previous = turnSlotTail;
  let release!: () => void;
  turnSlotTail = new Promise<void>((resolve) => { release = resolve; });
  if (ahead > 0) log(`[turn] 排队：前面还有 ${String(ahead)} 轮没跑完（前台一次只跑一轮：并发读改写断面会丢更新）`);
  try {
    await previous.catch(() => undefined);
    return await body();
  } finally {
    turnSlotPending -= 1;
    release();
  }
}
