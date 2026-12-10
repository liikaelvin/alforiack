/**
 * core/main-enqueue.ts —— **入队**：领号（号发生器先落盘再发号）与把一条信号放进指定队列。
 * 前台／后台共用同一套校验与同一本号；差别只在「放进哪条队列」。
 */
import { signalOf, signalSpecOf, type EnqueueRequest, type Signal, type SignalQueue } from './events.js';
import { roundAtOfEnqueue } from './main-errors.js';
import { SEQ_SCHEMA, readSeqState, writeSeqState, type SeqState } from './main-seq.js';
import { withFileLock } from './cache/lock.js';
import type { MainRuntime } from './main-runtime.js';

/**
 * 〔H39·FB·B1〕**领一个号**：显式给号（重放）就按给的用；否则取发生器当前值。
 * - **先落盘再发号**：崩在发号之后，重启也不会把这个号再用一次（失败轮的号不复用）；
 * - 锁内**重读**发生器（别的进程可能已推进），`std::max` 口径＝两边取大者，谁也不把号发回去；
 * - 显式给的旧号（`< 盘上 next`）只发不推进：它与游标的关系仍由 `pump` 的 `seq <= cursor.seq` 那一条管。
 */
export function takeSeq(rt: MainRuntime, explicit: number | undefined): number {
  return withFileLock(rt.seqFile, () => {
    const onDisk = readSeqState(rt.seqFile, rt.cursor.seq + 1);
    const wanted = explicit ?? onDisk.next;
    if (wanted < onDisk.next) { rt.seqState = onDisk; return wanted; }
    const advanced: SeqState = { schema: SEQ_SCHEMA, next: wanted + 1 };
    writeSeqState(advanced, rt.seqFile);
    rt.seqState = advanced;
    return wanted;
  });
}

/**
 * 一条信号入队（`queue` 决定进前台还是后台；其余逐字相同）。
 *
 * 〔H39·FA·A③〕**读钟交代 ①（入队这一处）**：`signal.trace.at`＝这条信号的业务时刻，来源**只两样**：
 * 调用方显式给的 `request.at`，否则本轮的 `request.roundAt`。**本层不读钟**（〔B-30〕）。
 * 〔双泵〕后台信号进 `backgroundQueue`，只由 `pumpBackground` 抽干（`pump`／游标／重放判定都碰不到它）。
 */
export function enqueueSignal(rt: MainRuntime, request: EnqueueRequest, queue: SignalQueue): Signal {
  signalSpecOf(request.id); // 未知信号 ⇒ 抛（带原串）；清单外的 id 不自动登记
  const requestRoundAt = roundAtOfEnqueue(request);
  const at = request.at ?? requestRoundAt;
  const seq = takeSeq(rt, request.seq);
  const signal = signalOf({ id: request.id, trigger: request.trigger, seq, at, ...(request.payload === undefined ? {} : { payload: request.payload }) });
  queue.push(signal);
  return signal;
}
