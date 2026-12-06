/**
 * `ui-api-post-turn-memory.ts` —— **turn.post 整理之后的记忆 v2 那一段**（R3 挂桩／R6 期待段点／R4–R5 信念／
 * R16 周期合并）。从 `postTurnWork` 里整段搬出（判据、落盘顺序、读数形状一字未改），只为单文件 ≤400 行。
 *
 * 失败只记读数（不吞整拍、不改边界标记）：这一段是**加**上去的，整理本身已经落完了。
 */

import { memoryV2TidyWireOf, type MemoryV2PegNode, type MemoryV2TidyWireReading } from './ui-api-memory-v2-tidy.js';
import { mergePreviousPeriods, type MergePreviousPeriodsReading } from './merge-wire.js';
import { memoryMaintainMergeReadingOf, runMemoryMaintainCharter } from './charter-memory-tidy-wire.js';
import { memoryTidyEnqueuedReadingOf, memoryTidyReadingOf, runMemoryTidyThreeChains } from './charter-memory-tidy-wire.js';
import { charterRuntimeEnabledNow, residentCharterRuntime, uniqueCharterRunIdOf } from './charter-runtime.js';
import { CHARTER_RUNS_DIR } from './charter-wire.js';
import { gatedLlm } from './ui-api-wired.js';
import type { DaypartTidyWireReading } from './daypart-tidy-wire.js';
import type { TurnPostPlan } from './ui-api-turn-types.js';

/** 这一段要的入参（都是 `postTurnWork` 里已有的值，不另读盘、不另读钟）。 */
interface PostTurnMemoryStageInput {
  readonly plan: TurnPostPlan;
  readonly daypartTidy: DaypartTidyWireReading;
  readonly memoryCharter: boolean;
  readonly nowSeconds: number;
  readonly at: number;
  readonly perCallSeconds: number;
  readonly postLlm: ReturnType<typeof gatedLlm>;
  readonly log: (line: string) => void;
}

/** 这一段交出的四格读数（原样搬回 `postTurnWork` 的返回）。 */
interface PostTurnMemoryStageReading {
  readonly memoryV2Tidy: MemoryV2TidyWireReading | null;
  readonly memoryV2Gap: string | null;
  readonly memoryV2Merge: MergePreviousPeriodsReading | null;
  readonly memoryV2MergeGap: string | null;
}

export async function postTurnMemoryV2Stage(input: PostTurnMemoryStageInput): Promise<PostTurnMemoryStageReading> {
  const { plan, daypartTidy, memoryCharter, nowSeconds, at, perCallSeconds, postLlm, log } = input;
  const tidyChain = daypartTidy.chain;
  // ── 〔memory-v2 覆盖版·R3／R4／R5／R6／R7〕**整理之后的第二段**（本件是唯一接线点） ────────────
  //   挂桩写索引（R3；块一字不动）→ 期待段点（R6，整理者判「事件」）→ 信念门（R4，代码判）→
  //   汇总该桩全部条目（R5，模型）→ 闭合链随信念产出一并结账（R7）。
  //   失败只记读数（不吞整拍、不改边界标记）：这一段是**加**上去的，整理本身已经落完了。
  const chains = await postTurnTidyChainsOf(input);
  const merge = await postTurnMergeOf(input);
  return { memoryV2Tidy: chains.memoryV2Tidy, memoryV2Gap: chains.memoryV2Gap, memoryV2Merge: merge.memoryV2Merge, memoryV2MergeGap: merge.memoryV2MergeGap };
}

/** 整理之后那一段（R3 挂桩／R6 期待段点／R4–R5 信念）；失败只记读数。 */
async function postTurnTidyChainsOf(input: PostTurnMemoryStageInput) {
  const { plan, daypartTidy, memoryCharter, nowSeconds, perCallSeconds, postLlm, log } = input;
  const tidyChain = daypartTidy.chain;
  let memoryV2Tidy: MemoryV2TidyWireReading | null = null;
  let memoryV2Gap: string | null = null;
  if (daypartTidy.tidied && tidyChain !== null) {
    try {
      const readBackPegs = tidyChain.persisted?.readBack.pegs ?? [];
      const tidyPegs = readBackPegs
        .filter((node) => node.entries.some((entry) => entry.segmentId === plan.closingDaypartKey))
        .map((node) => ({
          peg: node.peg,
          topic: node.topic,
          entries: node.entries.map((entry) => ({ segmentId: entry.segmentId, sentences: entry.sentences })),
        }));
      const chains = await runTidyChainsOf({ plan, memoryCharter, nowSeconds, perCallSeconds, postLlm, log, tidyPegs });
      memoryV2Tidy = chains.memoryV2Tidy;
      memoryV2Gap = chains.memoryV2Gap;
    } catch (error) {
      memoryV2Gap = `记忆 V2（挂桩／期待／信念）失败：${error instanceof Error ? error.message : String(error)}`;
      log(`[memory-v2] ${memoryV2Gap}`);
    }
  }
  return { memoryV2Tidy, memoryV2Gap };
}

/** 周期收尾合并（R16；章程路线走维护章程，legacy 走 `mergePreviousPeriods`）。 */
async function postTurnMergeOf(input: PostTurnMemoryStageInput) {
  const { memoryCharter, nowSeconds, log } = input;
  // ── 〔memory-v2 覆盖版·R16〕**周期收尾合并**（上一日／周／月／年 → 新区块；原块保留） ──────────
  //   只在时段收尾这拍跑；没有源块／已经合过 ⇒ 该层不写盘（读数如实）。
  let memoryV2Merge: MergePreviousPeriodsReading | null = null;
  let memoryV2MergeGap: string | null = null;
  try {
    if (memoryCharter) {
      // 〔B2〕章程路线：合并 ＋ 期待链过期两步（`core/charter/memory-maintain.ts` 写死）。
      const runId = uniqueCharterRunIdOf({ prefix: 'mt', atEpochSeconds: nowSeconds, runsDir: CHARTER_RUNS_DIR });
      const runtime = residentCharterRuntime();
      if (runtime !== null) {
        // 〔cutover〕维护章程也进常驻队列：与三条链同一套台账/续跑，不再在 turn.post 里直接 await。
        const queued = runtime.enqueue({ kind: 'memory-maintain', runId, nowEpochSeconds: nowSeconds });
        log(`[memory-v2] 维护章程已入队（${runId}；队列 ${String(queued.queueLength)} 件）`);
      } else {
        const run = await runMemoryMaintainCharter({ nowEpochSeconds: nowSeconds, runId, log });
        memoryV2Merge = memoryMaintainMergeReadingOf(run);
        if (memoryV2Merge === null) {
          memoryV2MergeGap = `维护章程（${run.runId}）没跑成合并那一步（状态 ${run.outcome.status}；`
            + `错误码 ${run.outcome.errorCode ?? '无'}）⇒ 本拍合并读数不可用`;
          log(`[memory-v2] ${memoryV2MergeGap}`);
        }
      }
    } else {
      memoryV2Merge = mergePreviousPeriods({ now: nowSeconds });
    }
    if (memoryV2Merge !== null) {
      log(`[memory-v2] 周期合并：${String(memoryV2Merge.merged)} 块落了新块；`
        + memoryV2Merge.levels.map((level) => `${level.level}×${String(level.mergedBlocks)}/${String(level.entries)} 条${level.reasons.length === 0 ? '' : `（${level.reasons.join(',')}）`}`).join('｜'));
    }
  } catch (error) {
    memoryV2MergeGap = `记忆 V2（周期合并）失败：${error instanceof Error ? error.message : String(error)}`;
    log(`[memory-v2] ${memoryV2MergeGap}`);
  }
  return { memoryV2Merge, memoryV2MergeGap };
}

/** 三条独立链（挂桩／期待／信念）那一支：章程路线或 legacy，读数形状不变。 */
async function runTidyChainsOf(args: {
  readonly plan: TurnPostPlan;
  readonly memoryCharter: boolean;
  readonly nowSeconds: number;
  readonly perCallSeconds: number;
  readonly postLlm: ReturnType<typeof gatedLlm>;
  readonly log: (line: string) => void;
  readonly tidyPegs: readonly MemoryV2PegNode[];
}): Promise<{ readonly memoryV2Tidy: MemoryV2TidyWireReading | null; readonly memoryV2Gap: string | null }> {
  const { plan, memoryCharter, nowSeconds, perCallSeconds, postLlm, log, tidyPegs } = args;
  let memoryV2Tidy: MemoryV2TidyWireReading | null = null;
  let memoryV2Gap: string | null = null;
      if (memoryCharter) {
        // 〔B5b〕**三条独立链**：整理挂桩（`charter.daypart-tidy`）与期待（`charter.memory-expectation`）
        // 各自一本章程、各自一份台账，**互不读对方的产物**（期待连索引都不读）；两条都到终态后才跑
        // 信念（`charter.memory-belief`：继承 peg／ref／索引＋链 id／状态／段点 refs，细节回源块原文）。
        // - 装了常驻 runtime（`serve.ts` 的 charter 模式）⇒ 只入队、不 await（读数按各自台账落盘）；
        // - 没装（脚本／自检直调）⇒ 直跑一轮三条链，读数仍是原来那个形状（页面不受影响）。
        const deadlineEpochSeconds = Math.floor(Date.now() / 1000) + perCallSeconds;
        const runtime = residentCharterRuntime();
        if (runtime !== null) {
          // 〔B5c．N-4〕runId 不用进程内计数器（一重启就从 1 重来 ⇒ 同一秒重启会撞上盘上已经跑过的那一轮）：
          // 时刻 ＋ 台账最大号 ＋ 随机兜底，见 `charter-runtime.ts:uniqueCharterRunIdOf`。
          const roundId = uniqueCharterRunIdOf({
            prefix: 'tr',
            atEpochSeconds: nowSeconds,
            runsDir: runtime.statusOf().runsDir,
          });
          const round = runtime.enqueueTidyRound({
            roundId,
            seg: plan.closingDaypartKey,
            atEpochSeconds: nowSeconds,
            deadlineEpochSeconds,
            pegs: tidyPegs,
          });
          memoryV2Tidy = memoryTidyEnqueuedReadingOf({ seg: plan.closingDaypartKey, runIds: round.runIds });
          log(`[memory-v2] 三条链已入队（${roundId}）：挂桩 ${round.runIds.peg}／期待 ${round.runIds.expectation}；`
            + '信念等两条都到终态后入队');
        } else {
          const run = await runMemoryTidyThreeChains({
            // 〔B5c．N-4〕直跑这条路也自己给 roundId（同上：时间 ＋ 台账最大号 ＋ 随机，不碰进程内计数器）。
            roundId: uniqueCharterRunIdOf({ prefix: 'tr', atEpochSeconds: nowSeconds, runsDir: CHARTER_RUNS_DIR }),
            seg: plan.closingDaypartKey,
            atEpochSeconds: nowSeconds,
            deadlineEpochSeconds,
            pegs: tidyPegs,
            llm: postLlm,
            log,
          });
          memoryV2Tidy = memoryTidyReadingOf(run);
          const stopped = [
            ['挂桩', run.peg.outcome],
            ['期待', run.expectation.outcome],
            ['信念', run.belief.outcome],
          ].filter(([, outcome]) => (outcome as { readonly status: string }).status !== 'completed');
          if (stopped.length > 0) {
            memoryV2Gap = `三条链（${run.roundId}）有链没跑完：`
              + stopped.map(([name, outcome]) => {
                const stoppedOutcome = outcome as { readonly status: string; readonly stoppedAtStepId: string | null; readonly errorCode: string | null };
                return `${name as string} 停在 '${stoppedOutcome.stoppedAtStepId ?? '（未知）'}'（状态 ${stoppedOutcome.status}；`
                  + `错误码 ${stoppedOutcome.errorCode ?? '无'}）`;
              }).join('；')
              + ' ⇒ 读数来自已落盘的步骤';
            log(`[memory-v2] ${memoryV2Gap}`);
          }
        }
      } else {
        memoryV2Tidy = await memoryV2TidyWireOf({
          seg: plan.closingDaypartKey,
          at: nowSeconds,
          llm: postLlm,
          deadline: { __kind: 'timestamp' as const, epochSeconds: Math.floor(Date.now() / 1000) + perCallSeconds },
          pegs: tidyPegs,
          log,
        });
      }
  return { memoryV2Tidy, memoryV2Gap };
}
