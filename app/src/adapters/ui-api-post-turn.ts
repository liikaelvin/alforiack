/**
 * `ui-api-post-turn.ts` —— **turn.post 整理那一拍**（时段收尾＋整理后的记忆 v2 段）。
 *
 * 后台不写断面：结果收进边界件，由前台下一轮并进唯一一次 snapshot 写。
 */

import { SNAPSHOT_FILE, writeSnapshot } from '../core/snapshot.js';
import { CREED_PENDING_FILE, CREED_PENDING_SCHEMA, TIDY_BOUNDARY_FILE, TIDY_BOUNDARY_SCHEMA, TURN_POST_PARTITION, createSignalBridge, defaultSignalLog, gatedLlm, readCreedPending, roundTripData, type CreedPendingItem, type CreedPendingRecord, type SignalModulePorts, type SignalModuleSpec, type TidyBoundaryRecord } from './ui-api-wired.js';
import { writeInitParams } from '../core/init/init-params.js';
import { assertBaseUnchanged, assertSnapshotBaseUnchanged } from '../core/numeric/base-layer.js';
import { applyBaseWriteback, writeBaseBack } from './base-writeback.js';
import { writeAxesBack } from './axis-writeback.js';
import { readSnapshotRaw } from '../core/snapshot.js';
import { boundaryOfSnapshot, closeDaypartOnBoundary, eventsFromTurnRecords, type DaypartTidyWireReading } from './daypart-tidy-wire.js';
import { runCreedInduction } from './creed-induction-wire.js';
import { expectationAxesOfSnapshot, recordExpectations, type ExpectationRecordReading } from './expectation-wire.js';
import { loadTidyPegTable, loadTidyPromptBody, type TidyAskModelRequest } from '../core/memory/topic-agent.js';
import { loadTokenDictionary, posByForm } from '../core/subconscious/token-dictionary.js';
import type { Llm } from '../ports/llm.js';
import { currentTurnPhase, markTurnPhase } from './turn-progress.js';
import { mergePreviousPeriods, type MergePreviousPeriodsReading } from './merge-wire.js';
import { residentCharterRuntime, uniqueCharterRunIdOf } from './charter-runtime.js';
import { CHARTER_RUNS_DIR } from './charter-wire.js';
import { join } from 'node:path';
import { memoryWriteCharterEnabled } from './charter-memory-write-wire.js';
// 〔B2／B5b〕章程式整理／维护（三条独立链：`charter.daypart-tidy` 整理挂桩、`charter.memory-expectation`
//   期待（不读桩）、`charter.memory-belief` 信念汇总＋结账；`charter.memory-maintain` 合并/过期）。
//   同一个 flag（`MEMORY_RUNTIME=v2|charter`）开新路径；不设／`legacy` ⇒ 下面 `memoryV2TidyWireOf` 与
//   `mergePreviousPeriods` 原路照跑，一个字不变。
import { memoryMaintainMergeReadingOf, memoryTidyEnqueuedReadingOf, memoryTidyReadingOf, runMemoryMaintainCharter, runMemoryTidyThreeChains } from './charter-memory-tidy-wire.js';

import type { UiWriteApiConfig } from './ui-api-config.js';
import { creedTick } from './ui-api-creed-post.js';
import { MemoryV2TidyWireReading, memoryV2TidyWireOf } from './ui-api-memory-v2-tidy.js';
import { deepPatchMerge, readTidyBoundaryFile } from './ui-api-tidy-boundary.js';
import { registerCreedPending } from './ui-api-creed-post.js';
import { postTurnMemoryV2Stage } from './ui-api-post-turn-memory.js';
import { emitToolBlockAndRecord } from './ui-api-turn-shared.js';
import type { TurnPostPlan } from './ui-api-turn-types.js';


/**
 * 〔turn.post〕**「回合之后」那一拍：原来排在 `/turn` `return` 之前的 ③④ 两段，原样搬到这里跑。**
 *
 * ## 搬了什么（一行算式都没改）
 * - ③ 时段收尾整理：仍调 `closeDaypartOnBoundary`（它内部是 `closeDaypartAndPersist` → `tidyDaypartSegments`，
 *   两条链的逻辑行一个字没动）；区别只有两处：
 *   ① `now` 用**这一拍**的时刻（`context.now`＝main 的 `roundAt`），不再是上一轮的入口钟；
 *   ② 〔双泵·v2〕`persist:false` ⇒ **边界标记／缺口不再写断面**：本函数把它们收进
 *   `state/tidy-boundary.json`（`ports.writeTidyBoundary`，仍走 `main.io`）。
 * - ④ 信念链：**已拆成独立后台任务 `creed.post`**（〔拆链〕）。本函数只把「本次整理动到的桩」登记进
 *   `state/creed-pending.json`（纯数据，不调信念模型）；完整链（①②③④⑤⑥）由 `creedTick` 每拍跑 1 个桩。
 * - 底色／13 轴回写：仍用 `applyBaseWriteback`／`writeBaseBack`／`writeAxesBack`，写前仍过
 *   `assertSnapshotBaseUnchanged` ＋ `assertBaseUnchanged` 那两道闸（R68／R109 的同一套，不是第二套）。
 * - 期待链的**摘要那一腿**：跟着摘要一起搬过来（摘要这一拍才存在）；原话那一腿仍在 `/turn` 里。
 *
 * ## 〔双泵·单写者〕为什么后台一个字都不写断面
 * 断面只有前台一个写者（`docs/plan-call-chain.md` v2 §2.2 第 3 条）。原来后台经 `writeSnapshot` 改断面，
 * 现在改成「记进边界件、由前台并进下一轮那一次 snapshot 写」：
 * - `character.lastTidyAt`／`lastTidyGap`（边界与缺口）⇒ 边界件 `patch.character`；
 * - `initParams`（成长那轮的新基座／13 轴当前值）⇒ 边界件 `patch.initParams`，前台用
 *   `writeInitParams` 并在同一轮（**紧接断面写之后、前台自己那两条回写之前**）落盘。
 * ⚠️ **仍留在后台的一处如实登记**：`writeBaseBack`／`writeAxesBack` 写的是断面文件的
 * `initParams` 块（`core/init/init-params.ts:writeInitParams` 的原子写），**不是** `writeSnapshot` 这条写口；
 * 它们与前台 `/turn` 用的是同一套（R68／R109 的闸不变），本单不改这条口径。
 *
 * ## 幂等与失败（照旧）
 * - 同一时段重复跑 ⇒ 先读边界件：`daypartKey` 相等即跳过（`skipped`，一次模型调用都不发）；
 *   `closeDaypartOnBoundary` 自己那道（断面 `character.lastTidyAt.daypartKey`）照旧跑，两闸独立；
 * - 整理抛错 ⇒ 边界件落 `gap`（`时段收尾失败：<原因>`）＋ 补丁 `character.lastTidyGap`，
 *   **标记不动**，未整理段原样留着；
 * - 本函数的错误**不吞**：抛出去由 main 折成 `stopped='error'`，后台泵把 `postError` 记进日志。
 *
 * ## 阶段反馈
 * `markTurnPhase('tidying', …, 'post')` ⇒ 页面上她「在整理记忆」（页面显示逻辑不变）；
 * 跑完**只在阶段仍属于后台时**回到 `idle`（前台若已经开跑，不抢它的阶段）。
 */
export async function postTurnWork(
  config: UiWriteApiConfig,
  plan: TurnPostPlan,
  context: { readonly now: number; readonly ports: SignalModulePorts },
): Promise<Record<string, unknown>> {
  const startedAt = Date.now();
  const log = config.log ?? defaultSignalLog;
  const snapshotFile = config.snapshotPath ?? SNAPSHOT_FILE;
  const nowSeconds = context.now;
  const at = Math.floor(nowSeconds * 1000);
  // 〔双泵·并发闸〕后台整理这一段是 `source:'post'`：前台一有调用就让位（闸见 `ui-api-wired.ts`）。
  const postLlm = gatedLlm(config.llm, 'post', log);
  // 〔双泵·单写者〕后台的断面补丁（收完整件后一次写进边界件；不写断面）。
  const patch: { character: Record<string, unknown>; initParams: Record<string, unknown> } = { character: {}, initParams: {} };
  const previousBoundary = readTidyBoundaryFile(TIDY_BOUNDARY_FILE);
  // 这一拍的模型预算＝宿主给那一轮的长度（`TurnPostPlan.budgetSeconds`）。
  // 〔2026-11-29〕**不再整段共用一个绝对截止时刻**：整理要连打十来枪，共用一个时钟 ⇒ 打到一半就
  //   `deadline-exceeded(发起前即已过期)`（实测 #8…#17 连报 10 次，摘要没写成还把库写空）。
  //   现在每一次模型调用各自从“发起的那一刻”起算（`perCallSeconds`），单枪超时只废那一枪。
  const perCallSeconds = Math.max(60, Math.min(120, plan.budgetSeconds));
  // 〔双泵·阶段〕**来源标 `post`**：页面据此显示「她在整理记忆」，且不会把前台那一轮标成整理。
  markTurnPhase('tidying', nowSeconds, 'post');
  emitToolBlockAndRecord({ tool: 'memory.tidy', status: 'started', atEpochSeconds: nowSeconds, log });
  log(`[turn.post] 起：收尾时段=${plan.closingDaypartKey}（上一轮 at=${String(plan.lastTurnAtMilliseconds)}ms／${String(plan.daypartTurns)} 轮；`
    + `本轮已在 ${plan.nowDaypartKey}；预算=${String(plan.budgetSeconds)}s）`);
  // 幂等（第一道闸，读的是**后台自己的**边界件，不读断面）：同一时段已经整理过 ⇒ 一次模型调用都不发。
  const alreadyTidied = previousBoundary !== null && previousBoundary.daypartKey === plan.closingDaypartKey;
  // ── ③ 时段收尾整理（这一步会调模型） ────────────────────────────────────────────────
  let daypartTidy: DaypartTidyWireReading;
  try {
    if (alreadyTidied) {
      const skipped = `同一时段已整理（后台边界件 daypartKey=${String(previousBoundary?.daypartKey)}）⇒ 跳过，不重复整理`;
      log(`[turn.post] 不整理：${skipped}`);
      daypartTidy = Object.freeze({
        called: false, skipped, nowKey: plan.nowDaypartKey, boundaryBefore: boundaryOfSnapshot(snapshotFile),
        chain: null, tidied: false, markerAt: null, gap: null, patch: null,
      });
    } else {
      const event = eventsFromTurnRecords('app/runtime/turns', plan.closingDaypartKey);
      if (event === null) {
        // 上一段在回合档里一句都没有 ⇒ 没有可整理的东西（记缺口，不假装整理过）。
        const gap = `时段收尾失败：上一段（${plan.closingDaypartKey}）在回合档 app/runtime/turns 里没有回合（无可整理的事件）`;
        log(`[turn.post] ${gap}`);
        daypartTidy = Object.freeze({
          called: false, skipped: gap, nowKey: plan.nowDaypartKey, boundaryBefore: boundaryOfSnapshot(snapshotFile),
          chain: null, tidied: false, markerAt: null, gap,
          patch: { character: { lastTidyGap: { at, gap } } },
        });
      } else {
        const { body } = loadTidyPromptBody();
        const pegs = loadTidyPegTable();
        const posOf = posByForm(loadTokenDictionary('app/data/token-dictionary.json'));
        // 模型口＝本入口同一个 `Llm` 端口（闸包在外面，`source:'post'`；截止时刻＝这一拍的现在 ＋ 宿主给的同一段预算）。
        const askModel = async (request: TidyAskModelRequest): Promise<string> => postLlm.complete({
          system: request.prompt,
          messages: [{ role: 'user', content: request.prompt }],
          // 〔2026-11-29〕**每次调用各自起算**（见上面 `perCallSeconds` 的注释）。
          deadline: { __kind: 'timestamp' as const, epochSeconds: Math.floor(Date.now() / 1000) + perCallSeconds },
        });
        daypartTidy = await closeDaypartOnBoundary({
          snapshotPath: snapshotFile,
          now: at,
          lastTurnAt: plan.lastTurnAtMilliseconds,
          daypartTurns: plan.daypartTurns,
          closingDaypartKey: plan.closingDaypartKey,
          events: [event],
          askModel,
          posOf,
          promptBody: body,
          pegs,
          // 〔双泵·单写者〕`persist:false` ⇒ 标记／缺口**不写断面**，只回 `patch`；本函数把它们收进边界件，
          // 由前台下一轮并进那一轮唯一一次 snapshot 写（断面只有前台一个写者）。
          persist: false,
        });
      }
    }
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    const gap = `时段收尾失败：${reason}`;
    log(`[turn.post] ${gap}`);
    daypartTidy = Object.freeze({
      called: false, skipped: gap, nowKey: plan.nowDaypartKey, boundaryBefore: boundaryOfSnapshot(snapshotFile),
      chain: null, tidied: false, markerAt: null, gap,
      patch: { character: { lastTidyGap: { at, gap } } },
    });
  }
  // 〔双泵·单写者〕整理这一段要落进断面的东西，**只收进补丁**（不写断面）：
  // - 成功 ⇒ 标记 ＋ 缺口清空（`lastTidyAt` 前进、`lastTidyGap: null`）；
  // - 失败／无内容 ⇒ 缺口（标记不动：未整理段原样留到下一时段）。
  const tidyPatch = daypartTidy.patch;
  if (tidyPatch !== null) {
    const tidyCharacter = tidyPatch['character'];
    if (typeof tidyCharacter === 'object' && tidyCharacter !== null) Object.assign(patch.character, tidyCharacter as Record<string, unknown>);
    const tidyInitParams = tidyPatch['initParams'];
    if (typeof tidyInitParams === 'object' && tidyInitParams !== null) Object.assign(patch.initParams, tidyInitParams as Record<string, unknown>);
  }
  log(`[turn-timing] tidy=${String(Date.now() - startedAt)}ms（turn.post：整理 closing=${plan.closingDaypartKey}`
    + ` called=${String(daypartTidy.called)} tidied=${String(daypartTidy.tidied)} markerAt=${String(daypartTidy.markerAt)}${daypartTidy.gap === null ? '' : ` gap=${daypartTidy.gap}`}）`);
  // 整理这一段结束（成或败）⇒ **只在阶段仍属后台时**回到空闲（前台若已开跑，不抢它的阶段）。
  if (currentTurnPhase().source === 'post') markTurnPhase('idle', nowSeconds, 'post');
  // ── ④ 信念链：**不在这拍跑**（〔拆链〕整理只做整理） ─────────────────────────────────
  //   改前：整理成之后紧接着 `runCreedInduction`（①②③④⑤⑥ 一口气跑完）⇒ 这一拍有多长全看信念链。
  //   现在：凡「本次整理动到过、且新条目落在本段」的桩，**登记进 `state/creed-pending.json`**（只置标记，
  //   不调模型）；信念链是独立后台任务 `creed.post`（`creedTick`）：每拍读标记、取**最多 1 个桩**跑完整链，
  //   跑完把该桩从 `pending` 挪进 `done`。待处理为空 ⇒ creed 拍什么都不做（不发模型请求）。
  let creedPending: { readonly registered: readonly string[]; readonly pending: number; readonly chars: number } | null = null;
  let creedGap: string | null = null;
  const tidyChain = daypartTidy.chain;
  // 〔cutover〕charter 模式下旧 creed 链停写：信念由 `charter.memory-belief` 负责，不再置 creed 标记。
  const memoryCharter = memoryWriteCharterEnabled();
  if (!memoryCharter && daypartTidy.tidied && tidyChain !== null) {
    try {
      creedPending = registerCreedPending({
        plan,
        at,
        pegs: (tidyChain.persisted?.readBack.pegs ?? [])
          .filter((node) => node.entries.some((entry) => entry.segmentId === plan.closingDaypartKey))
          .map((node) => node.peg),
        write: (text) => context.ports.writeCreedPending(text),
        log,
      });
    } catch (error) {
      creedGap = `信念链标记没置上：${error instanceof Error ? error.message : String(error)}`;
      log(`[creed.post] ${creedGap}`);
    }
  }
  // ── 〔memory-v2 覆盖版·R3／R5b／R16〕整理之后的第二段（挂桩写索引／期待段点／信念／周期合并）：
  //   **搬去 `./ui-api-post-turn-memory.ts`**（只为单文件 ≤400 行）；调用点、顺序与入参一字未改。 ──
  const memoryStage = await postTurnMemoryV2Stage({ plan, daypartTidy, memoryCharter, nowSeconds, at, perCallSeconds, postLlm, log });
  const memoryV2Tidy = memoryStage.memoryV2Tidy;
  const memoryV2Gap = memoryStage.memoryV2Gap;
  const memoryV2Merge = memoryStage.memoryV2Merge;
  const memoryV2MergeGap = memoryStage.memoryV2MergeGap;
  // ── 期待链：**摘要那一腿**（与 `/turn` 里原话那一腿同一个出口；摘要这一拍才存在） ────────────
  let expectationRecord: ExpectationRecordReading | null = null;
  let expectationGap: string | null = null;
  try {
    const tidySummaries = (tidyChain?.persisted?.readBack.pegs ?? [])
      .flatMap((node) => node.entries)
      .filter((entry) => entry.segmentId === plan.closingDaypartKey)
      .map((entry) => ({ text: entry.summary, source: '摘要' as const }));
    if (tidySummaries.length > 0 && !memoryCharter) {
      expectationRecord = recordExpectations({
        texts: tidySummaries,
        at,
        // 人格轴取**这一拍**的断面（整理已经落完；与 `/turn` 用同一个读口，不另算一份）。
        axes: expectationAxesOfSnapshot(readSnapshotRaw(snapshotFile) ?? {}),
      });
    }
  } catch (error) {
    expectationGap = `期待链（摘要）失败：${error instanceof Error ? error.message : String(error)}`;
    log(`[turn.post] ${expectationGap}`);
  }
  log(`[turn-timing] total=${String(Date.now() - startedAt)}ms（turn.post：整理＋信念链＋回写；不含本轮用户对话）`);
  // ── 〔双泵·单写者〕**收口：把这一拍要交代给断面的东西写进边界件**（不写断面） ──────────────
  // 标记只有「整理成功」才前进（失败／跳过 ⇒ 原样保留，未整理段留到下一时段继续尝试）。
  const tidiedNow = daypartTidy.tidied;
  const mergedPatch = deepPatchMerge(previousBoundary?.patch ?? {}, {
    ...(Object.keys(patch.character).length === 0 ? {} : { character: patch.character }),
    ...(Object.keys(patch.initParams).length === 0 ? {} : { initParams: patch.initParams }),
  });
  const boundaryRecord: TidyBoundaryRecord = {
    schema: TIDY_BOUNDARY_SCHEMA,
    at: tidiedNow ? at : (previousBoundary?.at ?? 0),
    atEpochSeconds: tidiedNow ? Math.floor(at / 1000) : (previousBoundary?.atEpochSeconds ?? 0),
    daypartKey: tidiedNow ? plan.closingDaypartKey : (previousBoundary?.daypartKey ?? ''),
    gap: tidiedNow ? null : (daypartTidy.gap ?? null),
    patch: mergedPatch,
  };
  emitToolBlockAndRecord({ tool: 'memory.tidy', status: daypartTidy.gap === null || daypartTidy.tidied ? 'done' : 'failed', ...(daypartTidy.gap === null ? {} : { result: daypartTidy.gap }), atEpochSeconds: nowSeconds, log });
  const boundaryWrite = context.ports.writeTidyBoundary(`${JSON.stringify(boundaryRecord, null, 2)}\n`);
  log(`[turn.post] 边界件已写 ${TIDY_BOUNDARY_FILE}：at=${String(boundaryRecord.at)} daypartKey=${boundaryRecord.daypartKey === '' ? '（还没整理过）' : boundaryRecord.daypartKey}`
    + ` gap=${boundaryRecord.gap === null ? '无' : boundaryRecord.gap} 补丁键=${Object.keys(mergedPatch).join(',') || '（无）'} chars=${String(boundaryWrite.chars)}`
    + '（后台不写断面：前台下一轮读它并进那一轮唯一一次 snapshot 写）');
  return roundTripData({
    kind: plan.kind,
    scheduledAt: plan.scheduledAt,
    ranAt: nowSeconds,
    closingDaypartKey: plan.closingDaypartKey,
    nowDaypartKey: plan.nowDaypartKey,
    daypartTidy: {
      called: daypartTidy.called,
      skipped: daypartTidy.skipped,
      nowKey: daypartTidy.nowKey,
      boundaryBefore: daypartTidy.boundaryBefore,
      tidied: daypartTidy.tidied,
      markerAt: daypartTidy.markerAt,
      gap: daypartTidy.gap,
      chain: daypartTidy.chain === null ? null : {
        tidy: daypartTidy.chain.reading.tidy,
        why: daypartTidy.chain.reading.why,
        tidied: daypartTidy.chain.tidied,
        pegs: daypartTidy.chain.write === null ? null : daypartTidy.chain.write.pegs,
        entries: daypartTidy.chain.write === null ? null : daypartTidy.chain.write.entries,
      },
    },
    // 〔拆链〕信念链**不在这拍跑**：这里只报「登记了什么」（`null`＝这一拍没登记：整理没成／没动到桩／标记没置上）。
    // 真结果（走到哪一步／立住／落选／升核心／成长＋底色回写）在独立后台任务 `creed.post` 的片区
    // （`app/runtime/cache/creed.post.json`）与读数 `app/runtime/readings/creed-induction.jsonl` 里。
    creed: {
      ran: false,
      scheduled: creedPending !== null && creedPending.pending > 0,
      gap: creedGap,
      registered: creedPending === null ? [] : creedPending.registered,
      pending: creedPending === null ? null : creedPending.pending,
      pendingFile: CREED_PENDING_FILE,
      why: '信念链已拆成独立后台任务 creed.post：整理这一拍只把待处理的桩登记进 state/creed-pending.json（不调信念模型）；'
        + '后台每拍取最多 1 个桩跑完整链（①②③④⑤⑥），读数见 creed.post 片区与 creed-induction.jsonl。',
    },
    expectation: {
      record: expectationRecord === null ? null : {
        created: expectationRecord.created.map((record) => ({ id: record.id, what: record.what, dueAt: record.dueAt, source: record.source, kind: record.kind, weight: record.weight, hits: record.hits })),
        skipped: expectationRecord.skipped,
        promoted: expectationRecord.promoted,
        records: expectationRecord.records,
        readingsFile: expectationRecord.readingsFile,
      },
      gap: expectationGap,
    },
    // 〔memory-v2 覆盖版·T5〕整理之后那一段的读数（挂桩写了几条 ref／段点／信念调用与落地／结账）。
    memoryV2: memoryV2Tidy === null
      ? { ran: false, gap: memoryV2Gap }
      : {
        ran: true,
        gap: memoryV2Gap,
        seg: memoryV2Tidy.seg,
        blockId: memoryV2Tidy.blockId,
        pegWrites: memoryV2Tidy.pegWrites,
        indexWritten: memoryV2Tidy.indexWritten,
        chains: { ...memoryV2Tidy.chains },
        belief: memoryV2Tidy.belief === null ? null : { ...memoryV2Tidy.belief },
        settled: memoryV2Tidy.settled,
        gaps: memoryV2Tidy.gaps,
      },
    // 〔memory-v2 覆盖版·R16〕周期合并读数（没合 ⇒ merged=0；gap 如实）。
    memoryV2Merge: memoryV2Merge === null
      ? { ran: false, gap: memoryV2MergeGap }
      : {
        ran: true,
        gap: memoryV2MergeGap,
        merged: memoryV2Merge.merged,
        levels: memoryV2Merge.levels.map((level) => ({
          level: level.level,
          mergedBlocks: level.mergedBlocks,
          entries: level.entries,
          reasons: level.reasons,
        })),
      },
  }) as Record<string, unknown>;
}

/**
 * 〔双泵·后台单段〕**进程级「同一时刻只有一个整理段」闸**（跨请求生效，不只同一套 main）。
 *
 * ## 为什么光靠 main 里那条串行不够
 * 「后台泵一次一个」是 **per-main** 的（`core/main.ts:pumpBackground` 的 `backgroundChain`），而产品侧
 * **每个 HTTP 请求各建一套 main**（`createSignalBridge` 随请求结束而消失）⇒ 两个请求同时进来时，
 * 两条后台泵在两个 main 上**并行**跑，于是可能出现两个整理段同时跑：
 * - 整理已是**单跑直采**（`runs=1`；投票机退役，见 R4）⇒ 每段只调一次模型；
 * - 两段都读改写话题库／未成条池／太泛池（`topic-store.json` 是「读盘 → 合并 → 原子写」）⇒ **后写覆盖前写**（丢更新）。
 *
 * 本闸把「整理段」收成**全进程一个**：后来者排队等前一个跑完再进场。排队期间**不调模型、不写盘**。
 * 排到之后**重新读一次边界件**（幂等闸在 `postTurnWork` 开头）⇒ 同一个时段被排两次时，第二个直接
 * `skipped`（一次模型调用都不发），这也是本闸最省的收场。
 *
 * ## 它不管什么
 * 不管前台：`/turn` 照常并发（前台优先已在模型闸里）；也不管「同 main 上的前台泵」——
 * 那是 `core/main.ts` 的 `mainPumpActive`。本闸只串**整理段**。
 */
let tidySlotTail: Promise<void> = Promise.resolve();
/** 还没收场的整理段数（正在跑＋正在排；读数用：日志据此写「前面还有几个整理段」）。 */
let tidySlotPending = 0;

/** 进程级整理段闸：拿不到就排队；`body` 抛错也一定归还（不会把后面的整理段永远卡住）。 */
export async function withTidySlot<T>(log: (line: string) => void, body: () => Promise<T>): Promise<T> {
  // 先同步记账（`ahead` 是本段进场**之前**还没收场的段数；`0`＝不用等）
  const ahead = tidySlotPending;
  tidySlotPending += 1;
  const previous = tidySlotTail;
  let release!: () => void;
  tidySlotTail = new Promise<void>((resolve) => { release = resolve; });
  if (ahead > 0) log(`[turn.post] 整理段排队：前面还有 ${String(ahead)} 个整理段没跑完（后台同一时刻只跑一个段；前台不受影响）`);
  try {
    await previous.catch(() => undefined);
    return await body();
  } finally {
    tidySlotPending -= 1;
    release();
  }
}

/**
 * 〔turn.post〕**入口登记的整理模块**（`on:['turn.post']`）。
 *
 * `matches` 沿用既有手法只认自己那一条：载荷 `kind === 'daypart-tidy'` 才跑（别的「回合之后」活计
 * 将来挂在同一个信号上也不会被这里顺手跑掉）。没拿到写口（自跑直连 `createWiredMain`）⇒ 当场抛，
 * 不静默跳过（断面标记该落却没落，比抛错更难查）。
 *
 * 〔双泵·后台单段〕整段套在 {@link withTidySlot} 里：**全进程同一时刻只有一个整理段**（理由见该件注释）。
 */
export function turnPostModuleSpec(config: UiWriteApiConfig): SignalModuleSpec {
  return {
    id: TURN_POST_PARTITION,
    on: ['turn.post'],
    matches: (signal) => signal.payload['kind'] === 'daypart-tidy',
    run: async ({ signal, now, ports }) => {
      const plan = signal.payload as unknown as TurnPostPlan;
      if (plan.kind !== 'daypart-tidy') throw new Error(`[turn.post] 载荷 kind 不是 daypart-tidy：${String(plan.kind)}（不猜、不顺手跑）`);
      if (ports === undefined) throw new Error('[turn.post] 没有边界写口（`SignalModulePorts.writeTidyBoundary` 未注入）⇒ 整理结果无处落盘（后台不写断面），整拍不跑');
      return withTidySlot(config.log ?? defaultSignalLog, () => postTurnWork(config, plan, { now, ports }));
    },
  };
}
