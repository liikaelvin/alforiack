/**
 * adapters/ui-api-wired-bridge-run.ts —— 建桥之后的一次「入队→泵→读数」（`SignalBridge.run`）：
 * 敲触发器 → 入队外部事件 → `pump()` → 检查单打勾 → 回合末再敲一拍 → 读回片区与结算读数。
 *
 * 从 `ui-api-wired.ts` 的 `createSignalBridge` 内联 `run` 按职责拆出；顺序与日志文案逐字未改。
 */

import { isTriggerSignalId, type CachePort, type WiredMain } from '../core/main.js';
import type { DueSettlement, SettlementRunReport } from '../core/modules/due-settlement.js';
import type { ProductTrigger } from './trigger-wire.js';
import type { createChecklistDesk } from './checklist-wire.js';
import { signalForEvent } from './ui-api-wired-events.js';
import type { BridgeRun, BridgeStep, SignalBridge, SignalBridgeConfig, SignalModuleSpec } from './ui-api-wired-bridge-types.js';

/** `S2`：结算读数降到回交形状（只搬，不改）。 */
export function settlementReadoutOf(report: SettlementRunReport | null): BridgeRun['settlement'] {
  return report === null ? null : ({
    crossedDays: [...report.crossedDays],
    steps: report.steps.map((step) => ({ runner: step.runner, status: step.status, ms: step.ms, reason: step.reason, gaps: [...step.gaps] })),
    drivers: report.drivers.map((driver) => ({ driver: driver.driver, status: driver.status, calls: [...driver.calls], receipts: [...driver.receipts], reason: driver.reason })),
    error: report.error,
  });
}

/** 到期结算的一行日志（跨日／五 runner 链／两个驱动）。 */
function settlementLogOf(config: SignalBridgeConfig, settlement: NonNullable<BridgeRun['settlement']>): void {
  const chain = settlement.steps.map((step) => `${step.runner}=${step.status}`).join('→');
  const drivers = settlement.drivers.map((driver) => {
    const head = `jobs.${driver.driver}=${driver.status}(${String(driver.calls.length)} 调用/${String(driver.receipts.length)} 收据)`;
    /* 出红时把原因一起打出来：改前只报 `error`，没人知道为什么（2026-12-07 沙盒排查时踩到）。 */
    return driver.status === 'error' ? `${head}｜${driver.reason}` : head;
  }).join(' ');
  config.log(`[main] 到期结算：跨日=${settlement.crossedDays.length === 0 ? '无' : settlement.crossedDays.join(',')} 链=${chain === '' ? '（无步）' : chain} 驱动=${drivers === '' ? '（无）' : drivers}`);
}

/** `pump()` 的逐条处理读数（报文里那一段）。 */
function stepsOf(report: Awaited<ReturnType<WiredMain['pump']>>): BridgeStep[] {
  return report.processed.map((item) => ({
    seq: item.seq, id: item.id, modules: [...item.modules], wrote: item.wrote, emits: [...item.emits],
  }));
}

/** 建桥后 `run` 的依赖（全部来自 `createSignalBridge` 已建好的那一套，不另建）。 */
export interface BridgeRunDeps {
  readonly config: SignalBridgeConfig;
  readonly cache: CachePort;
  readonly main: WiredMain;
  readonly spec: SignalModuleSpec | undefined;
  readonly trigger: ProductTrigger;
  readonly checklist: ReturnType<typeof createChecklistDesk>;
  readonly settlement: DueSettlement;
  readonly readoutOwners: readonly string[];
}

/** 造桥的 `run`：任何一步失败都折进 `BridgeRun.error`，由调用方当场报错（**没有回退旧路**）。 */
export function bridgeRunOf(deps: BridgeRunDeps): SignalBridge['run'] {
  const { config, cache, main, spec, trigger, checklist, settlement, readoutOwners } = deps;
  return async (request) => {
    const payload = request.payload ?? {};
    try {
      // 〔B-29 ②〕**先敲一拍触发器**：唯一时间源读一次钟，到期请求（带 `at`）先入队；
      // 本次读到的 `at` 也就是这一拍所有「现在几点」的唯一来源（不再第二次读钟）。
      const fire = trigger.fire();
      // ── 〔turn.post · v2〕**这里不再抽干整理** ─────────────────────────────────────────
      // v1（已推翻）：进桥时先把「上一轮排下的整理」`await main.pump()` 跑掉 ⇒ 用户替上一轮买单
      // （实测第 2 轮 `total=184331ms`，其中 tidy=157719ms，见 `docs/plan-call-chain.md` §〇）。
      // v2：整理由入口在 `/turn` **返回之后**交给后台泵（`startBackgroundPostTurn`：后台队列＋`setImmediate`，不 await）。
      // ⇒ 本拍只剩「本轮的用户对话」，报文里不再有 `turn.post` 那一拍。
      const postSteps: BridgeStep[] = [];
      const postError: string | null = null;
      // 本拍没有「预跑整理」，触发器排的行全部由本拍处理（清单口径不变）。
      const triggerRowsHandledInPost = false;
      // 触发器名（`user.said`／`app.open`／`app.close`）走 `trigger()`：承载信号＋`payload.event` 由装配给；
      // 其余（现只有外部事件 `tick`＝心跳档一拍）走 `enqueue()`：折到既有信号，事件名原样进 `trigger` 留档。
      // 〔B-30〕`roundAt: fire.at` ＝「这一轮跑在什么时候」（`pump` 的处理时刻就是它）；`at` 也取同一个数。
      const signal = isTriggerSignalId(request.event)
        ? main.trigger(request.event, { payload, at: fire.at, roundAt: fire.at })
        : main.enqueue({ id: signalForEvent(request.event), trigger: request.event, payload, at: fire.at, roundAt: fire.at });
      config.log(`[main] 入队 外部事件 ${request.event} ⇒ 信号 ${signal.id} seq=${String(signal.trace.seq)} lane=${signal.lane}（装配=createWiredMain；at=${String(fire.at)}／roundAt=${String(fire.at)} 由触发器给）`);
      // 〔turn.post〕本次触发器排的那几行若已在上面那一拍泵过 ⇒ 这里不再列进本拍清单
      //   （否则检查单会把它们判成「本拍没处理」而报假红；这不是放宽判据，是清单跟着拍次走）。
      const b29Known = [...(triggerRowsHandledInPost ? [] : fire.rows.map((row) => ({ id: row.carrier as string, trace: { seq: row.seq, at: row.at } }))), { id: signal.id as string, trace: { seq: signal.trace.seq, at: signal.trace.at } }];
      const report0 = await main.pump({ roundAt: fire.at });
      // 〔B-29 检查单〕起飞前清单 ＋ 落地打勾 ＋ 漏项报警 ＋ 轨迹（每一条处理过的信号一行）。
      checklist.close({ report: report0, signals: b29Known });
      // ── 〔B-29 ③〕**回合末一拍**：这一轮的事做完之后再敲一次触发器（同一个唯一时间源）——
      // 判到「距上次活动已满阈值」就发一条**带时间戳的空闲请求**（`self-act`，承载 `turn.open`），
      // 分派表把它交给 `core/modules/idle-cycle.ts`（闸＋循环）。**没有定时器**：这一拍由「有人用过软件」带出来。
      const tailFire = trigger.fire();
      let report = report0;
      if (tailFire.rows.length > 0) {
        const tailKnown = tailFire.rows.map((row) => ({ id: row.carrier as string, trace: { seq: row.seq, at: row.at } }));
        // 〔B-30〕回合末这一拍的时刻＝`tailFire.at`（第二次读钟的结果）；main 不自己读。
        report = await main.pump({ roundAt: tailFire.at });
        checklist.close({ report, signals: tailKnown });
      }
      const settlementReadout = settlementReadoutOf(settlement.lastRun());
      if (settlementReadout !== null) settlementLogOf(config, settlementReadout);
      const steps = stepsOf(report);
      for (const step of steps) {
        config.log(`[main] 处理 seq=${String(step.seq)} 信号=${step.id} 模块=${step.modules.length === 0 ? '（无监听）' : step.modules.join('→')} 写片区=${String(step.wrote)} 再排=${step.emits.length === 0 ? '无' : step.emits.join(',')}`);
      }
      const readouts: Record<string, Record<string, unknown> | null> = {};
      for (const owner of readoutOwners) readouts[owner] = cache.read(owner);
      if (report.stopped === 'error') {
        config.log(`[main] 泵停：error=${String(report.error)}（游标未前移：seq=${String(report.cursor.seq)}）`);
        return { event: request.event, signal: signal.id, seq: signal.trace.seq, steps, data: null, readouts, error: String(report.error), settlement: settlementReadout };
      }
      const data = spec === undefined ? null : cache.read(spec.id);
      config.log(`[main] 泵完 处理=${String(steps.length)} 游标 seq=${String(report.cursor.seq)} 信号=${String(report.cursor.signal)} 片区=${spec === undefined ? '（无入口模块）' : `${spec.id}:${data === null ? '无条目' : '有产物'}`}`);
      return { event: request.event, signal: signal.id, seq: signal.trace.seq, steps, data, readouts, error: null, settlement: settlementReadout, postSteps, postError };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      config.log(`[main] 入队/泵失败：${message}`);
      return { event: request.event, signal: null, seq: null, steps: [], data: null, readouts: {}, error: message, settlement: settlementReadoutOf(settlement.lastRun()) };
    }
  };
}
