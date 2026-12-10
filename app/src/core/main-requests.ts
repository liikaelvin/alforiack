/**
 * core/main-requests.ts —— 〔B-31〕**请求队列**：一条请求＝「把它的信号入队」＋「一次 pump」；
 * 按 `roundAt` 升序（同刻按到达序）串行跑，一次只跑一个；迟到照跑、队列满真拒（不静默丢）。
 */
import { signalSpecOf } from './events.js';
import { enqueueSignal } from './main-enqueue.js';
import { runPump } from './main-pump.js';
import { MissingRoundAtError, MISSING_ROUND_AT_MARK } from './main-errors.js';
import type { MainRuntime } from './main-runtime.js';
import type { PumpReport } from './main-types.js';
import type {
  MainRequest,
  MainRequestReceipt,
  MainRequestSignal,
  MainRequestSignalReceipt,
  RequestPumpReport,
} from './main-request-types.js';
import type { QueuedRequest, RequestQueueTicket } from './request-queue.js';

/** 〔B-31〕一条请求的**内部执行回报**：失败不抛给队列（队列要继续跑下一条），失败原文留在 `error`。 */
async function executeRequest(rt: MainRuntime, request: QueuedRequest<MainRequestSignal>): Promise<{
  readonly signals: readonly MainRequestSignalReceipt[];
  readonly report: PumpReport | null;
  readonly ok: boolean;
  readonly error: string | null;
}> {
  const signals: MainRequestSignalReceipt[] = [];
  let report: PumpReport | null = null;
  try {
    // 一条请求＝一轮：先把这一轮的若干条信号**按给的顺序**入队（`roundAt` 取整条请求的发起时刻），
    // 再一次 `pump({roundAt})` 抽干。信号自己的 `at` 原样过手（可早于 `roundAt`），**不参与排队**。
    for (const signal of request.signals) {
      const queued = enqueueSignal(rt, {
        id: signal.id,
        trigger: signal.trigger,
        roundAt: request.roundAt,
        ...(signal.at === undefined ? {} : { at: signal.at }),
        ...(signal.payload === undefined ? {} : { payload: signal.payload }),
        ...(signal.seq === undefined ? {} : { seq: signal.seq }),
      }, rt.queue);
      signals.push({ id: queued.id as string, seq: queued.trace.seq, at: queued.trace.at });
    }
    report = await runPump(rt, 'main', { roundAt: request.roundAt });
  } catch (caught) {
    return { signals, report, ok: false, error: errorText(caught) };
  }
  return { signals, report, ok: report.stopped !== 'error', error: report.stopped === 'error' ? report.error : null };
}

const errorText = (error: unknown): string => (error instanceof Error ? error.message : String(error));

/**
 * 〔B-31〕**入队一个请求**（`{roundAt, signals}`）：只排队、不执行，回交一张票。
 * 进门先验两样（都在入队之前，**不占号、不占位**）：`roundAt` 是有限数、每条信号的 `id` 在清单里。
 * 队列满 ⇒ `RequestQueueFullError`（red，点名容量／队里条数／被拒的是哪一条），**不静默丢**。
 */
export function submitRequest(rt: MainRuntime, request: MainRequest): RequestQueueTicket {
  const value = request.roundAt;
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new MissingRoundAtError(
      MISSING_ROUND_AT_MARK + 'submitRequest.roundAt：这一轮的发起时刻由触发器给（`TriggerTick.at`）⇒ '
        + `缺／非有限数不入队半步（收到 ${String(value)}）；本件不读钟、不拿 0 或上一次的时刻顶`,
      'submitRequest.roundAt',
    );
  }
  if (!Array.isArray(request.signals)) {
    throw new Error('[main] 请求的 signals 必须是数组（可以是空数组＝这一轮没有信号）：' + JSON.stringify(request.signals));
  }
  for (const signal of request.signals) signalSpecOf(signal.id);
  return rt.requestQueue.enqueue({ roundAt: value, signals: request.signals });
}

/**
 * 〔B-31〕**抽干请求队列**：按 `roundAt` 升序（同刻按到达序，稳定）**串行**跑，一次只跑一个请求；
 * 已有一次抽干在跑 ⇒ 本调用**加入**它（不并发跑第二轮）。读数：`receipts`／`late`／`full`／水位。
 */
export async function pumpRequests(rt: MainRuntime): Promise<RequestPumpReport> {
  /** 本次抽干前已跑了多少条（抽干后只回交这一轮跑过的收据）。 */
  const mark = rt.requestQueue.receipts().length;
  await rt.requestQueue.run((request) => executeRequest(rt, request));
  const fresh = rt.requestQueue.receipts().slice(mark);
  const receipts: MainRequestReceipt[] = fresh.map((receipt) => {
    const detail = receipt.result as {
      readonly signals: readonly MainRequestSignalReceipt[];
      readonly report: PumpReport | null;
      readonly ok: boolean;
      readonly error: string | null;
    } | null;
    return {
      index: receipt.index,
      arrival: receipt.arrival,
      roundAt: receipt.roundAt,
      startedAt: receipt.startedAt,
      finishedAt: receipt.finishedAt,
      late: receipt.late,
      watermarkAtSubmit: receipt.watermarkAtSubmit,
      signals: detail === null ? [] : detail.signals,
      report: detail === null ? null : detail.report,
      ok: detail === null ? false : detail.ok,
      error: detail === null ? '[main] 请求队列回交的收据里没有本次执行回报（不猜结果）' : detail.error,
    };
  });
  const freshIndexes = new Set(fresh.map((receipt) => receipt.index));
  const readout = rt.requestQueue.readout();
  return {
    receipts,
    late: readout.late.filter((row) => freshIndexes.has(row.index)),
    full: readout.full,
    capacity: readout.capacity,
    capacitySource: readout.capacitySource,
    pending: readout.pending,
    watermark: readout.watermark,
    processedWatermark: readout.processedWatermark,
    dropped: readout.dropped,
    failed: receipts.filter((receipt) => !receipt.ok).length,
  };
}
