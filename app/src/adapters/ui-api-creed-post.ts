/**
 * `ui-api-creed-post.ts` —— **creed.post 信念链那一拍**（每拍最多 1 个桩；整理只置标记）。
 */

import { withSnapshotView } from './snapshot-entry.js';
import { SNAPSHOT_FILE, readSnapshot } from '../core/snapshot.js';
import { CREED_PENDING_FILE, CREED_PENDING_SCHEMA, CREED_POST_PARTITION, defaultSignalLog, gatedLlm, readCreedPending, roundTripData, type CreedPendingRecord, type CreedPendingItem, type SignalModulePorts, type SignalModuleSpec } from './ui-api-wired.js';
import { writeInitParams } from '../core/init/init-params.js';
import { assertBaseUnchanged, assertSnapshotBaseUnchanged, baseBlocksOf } from '../core/numeric/base-layer.js';
import type { SnapshotBaseBlocks } from '../types/base-layer.js';
import { applyBaseWriteback, writeBaseBack } from './base-writeback.js';
import { writeAxesBack } from './axis-writeback.js';
import { readSnapshotRaw } from '../core/snapshot.js';
import { runCreedInduction, type CreedInductionReading } from './creed-induction-wire.js';
import type { TurnPostPlan } from './ui-api-turn-types.js';

import type { UiWriteApiConfig } from './ui-api-config.js';
import { withTidySlot } from './ui-api-post-turn.js';
import type { CreedAffectionBase, CreedAxisValues, CreedInitAxes, CreedPushes } from './ui-api-turn-types.js';

/**
 * 〔creed.post〕**一个桩最多几次模型调用**（成本闸）。
 *
 * 数字来自信念链自己的形状（`team/spec-creed-induction.md` §二）：②推荐 1 次、③选举 1 次、
 * ⑥成长 1 次 = **3 次**。超了就不再发（推荐／选举自带重试，重试次数由 `app/data/creed.json` 的
 * `maxAttempts` 管；本闸只保证「一个桩不会在后台无限打模型」）。
 */
export const CREED_POST_MODEL_CALLS_PER_PEG = 3;

/**
 * 〔creed.post〕**进程级「同一时刻只跑一个桩」闸**（跨请求生效）。
 *
 * 与 `withTidySlot` 同一个理由与同一个手法：产品侧每个 HTTP 请求各建一套 main
 * （`pumpBackground` 的串行只在 per-main 内成立），两个请求的 creed 拍会并行；本闸把它们收成
 * **全进程一个桩**（排队期间不调模型、不写标记）。这也是成本闸的「后台同一时刻只跑一个桩」那一条。
 */
let creedSlotTail: Promise<void> = Promise.resolve();
let creedSlotPending = 0;

async function withCreedSlot<T>(log: (line: string) => void, body: () => Promise<T>): Promise<T> {
  const ahead = creedSlotPending;
  creedSlotPending += 1;
  const previous = creedSlotTail;
  let release!: () => void;
  creedSlotTail = new Promise<void>((resolve) => { release = resolve; });
  if (ahead > 0) log(`[creed.post] 信念链桩排队：前面还有 ${String(ahead)} 个桩没跑完（后台同一时刻只跑一个桩；前台不受影响）`);
  try {
    await previous.catch(() => undefined);
    return await body();
  } finally {
    creedSlotPending -= 1;
    release();
  }
}

/**
 * 〔creed.post〕**一拍信念链**：读标记 ⇒ 取**最多 1 个桩** ⇒ 跑完整链（①②③④⑤⑥）⇒ 更新标记与读数。
 *
 * ## 判据与算式一行未改
 * 链本体仍只有 `runCreedInduction` 一个实现（`adapters/creed-induction-wire.ts`）：`detectOmen`／
 * `recommendClaim`／`electClaim`／`applyElection`／`promoteCore`／`growCreedOnAscension` 的调用顺序与
 * 参数、阈值、计票、升核心门槛全部照旧；本函数只负责**从哪一拍出发、跑哪个桩、跑完记账**。
 *
 * ## 输入从哪来（不重读、不猜）
 * 整理那一拍登记标记时把那一拍才有的读数**随标记带走**：`pushes`（s5 推动量）／`initParams`
 * （`affectionBase`／`axes`／`axisValues`）／`baseBefore`（R68 写前对账用的基座块）／`budgetSeconds`。
 * 本函数只用标记里的这几格——不重算 s5、也不发明默认值（缺项按缺项走，链自己会点名）。
 *
 * ## 成本与写盘
 * - 每桩最多 {@link CREED_POST_MODEL_CALLS_PER_PEG} 次模型调用（超了抛给链的调用点，链记 error 读数继续）；
 * - 模型口仍是 `gatedLlm(config.llm, 'post')`：全局并发 2、前台优先、后台自上限 1（既有机制，未改）；
 * - 底色／13 轴回写（`writeBaseBack`／`writeAxesBack`＋R68／R109 的两道闸）随这一拍走——
 *   原来它们就跟着信念链在后台跑，拆链后跟着走才不丢成长结果；
 * - 无论成／败，该桩都从 `pending` 挪进 `done`（失败原文进 `gap`）：**不自动重跑**同一个桩
 *   （否则一个坏桩会把后台拍永远占住）。
 */
export async function creedTick(
  config: UiWriteApiConfig,
  context: { readonly now: number; readonly ports: SignalModulePorts },
): Promise<Record<string, unknown>> {
  const startedAt = Date.now();
  const log = config.log ?? defaultSignalLog;
  const snapshotFile = config.snapshotPath ?? SNAPSHOT_FILE;
  const record = readCreedPending();
  // 待处理为空 ⇒ 这一拍**什么都不做**（不发模型请求、不写标记，只留一行读数）。
  if (record === null || record.pending.length === 0) {
    log(`[creed.post] 这一拍：待处理为空 ⇒ 什么都不做（不发模型请求）${record === null ? '；标记件不在（一次都没登记过）' : `；done=${String(record.done.length)}`}`);
    return roundTripData({
      kind: 'creed-tick',
      ran: false,
      peg: null,
      at: Math.floor(context.now * 1000),
      modelCalls: 0,
      done: record === null ? 0 : record.done.length,
      pending: record === null ? 0 : record.pending.length,
      why: record === null ? '标记件不在（一次都没登记过 ⇒ 没有待处理）' : '标记里的待处理为空 ⇒ 没有待跑的桩',
    }) as Record<string, unknown>;
  }
  const item = record.pending[0];   // ← **最多 1 个桩**
  const at = Math.floor(context.now * 1000);
  const pushes = item.pushes as unknown as CreedPushes | null;
  const initParams = item.initParams as unknown as {
    readonly affectionBase: CreedAffectionBase;
    readonly axes: CreedInitAxes;
    readonly axisValues?: CreedAxisValues;
  } | null;
  const baseBefore = item.baseBefore as unknown as SnapshotBaseBlocks | null;
  // 截止时刻＝这一拍的现在 ＋ 宿主给那一轮的长度（登记时随标记带走；不新造数值）。
  // 用墙钟与模型口自己的截止检查同源（`cli/product-model.ts` 的 `nowMilliseconds` 也是墙钟）。
  const deadlineEpochSeconds = Math.floor(Date.now() / 1000) + item.budgetSeconds;
  const postLlm = gatedLlm(config.llm, 'post', log);
  let calls = 0;
  let creedInduction: CreedInductionReading | null = null;
  let creedGap: string | null = null;
  log(`[creed.post] 这一拍：跑桩 ${item.peg}（登记 at=${String(item.at)}ms；待处理 ${String(record.pending.length)} 个；预算 ${String(item.budgetSeconds)}s）`);
  try {
    creedInduction = await runCreedInduction({
      now: at,
      askModel: async (request) => {
        calls += 1;
        if (calls > CREED_POST_MODEL_CALLS_PER_PEG) {
          throw new Error(`[creed.post] 本桩模型调用已到上限 ${String(CREED_POST_MODEL_CALLS_PER_PEG)} 次 ⇒ 不再发（成本闸）`);
        }
        return postLlm.complete({
          system: request.prompt,
          messages: [{ role: 'user', content: request.prompt }],
          deadline: { __kind: 'timestamp' as const, epochSeconds: deadlineEpochSeconds },
        });
      },
      ...(pushes === null ? {} : { pushes }),
      // 这一拍只跑**登记进来的那个桩**（整理动过的桩）；别的桩留给各自的登记。
      pegIds: [item.peg],
      ...(initParams === null ? {} : { affectionBase: initParams.affectionBase }),
      // 〔R109〕13 轴：初始值（`axes`）＋ 当前值（`axisValues`；旧断面没有这一格 ⇒ 不给）。
      ...(initParams === null ? {} : { initAxes: initParams.axes }),
      ...(initParams === null || initParams.axisValues === undefined ? {} : { axisValues: initParams.axisValues }),
    });
  } catch (error) {
    creedGap = `信念链失败：${error instanceof Error ? error.message : String(error)}`;
    log(`[creed.post] ${creedGap}`);
  }
  // ── 底色／13 轴回写（与 `/turn` 同一套闸、同一个写口；原样随信念链走） ──────────────
  let baseWriteback: ReturnType<typeof writeBaseBack> | null = null;
  let axesWriteback: ReturnType<typeof writeAxesBack> | null = null;
  let basePatchDelta: Readonly<Record<string, number>> | null = null;
  if (creedInduction !== null) {
    const affectionWrite = creedInduction.affectionWrite;
    if (affectionWrite !== null) {
      try {
        const before = readSnapshot(snapshotFile, config.clock);
        // ① 改写**之前**那一份必须与回合开始逐位相同（第二道闸照旧跑，只是比的是改写前）；
        assertSnapshotBaseUnchanged(
          baseBefore,
          baseBlocksOf(withSnapshotView(before, readSnapshotRaw(snapshotFile) ?? {}) as unknown as Record<string, unknown>),
          '整理后写盘前（成长轮：改写前的基线必须与回合开始一致）',
        );
        const applied = applyBaseWriteback(before, affectionWrite);
        // ② 改写**之后**那一份必须逐维等于成长算出的那一份（成长以外一个字都不许改基座）。
        assertBaseUnchanged(
          affectionWrite.after,
          baseBlocksOf(applied.snapshot as unknown as Record<string, unknown>)?.affectionBase ?? {},
          '整理后写盘前（成长轮：只许成长改基座）',
        );
        // 〔双泵·单写者〕**这里不写断面**：新基座落**既有**顶层 `initParams.affectionBase`（下一行），
        // 读侧派生视图（`core/derive/snapshot-view.ts`）拿它当 `character.affectionBase`。
        basePatchDelta = applied.delta;
        // `initParams` 块走它自己的写口（`writeInitParams`，与前台 `/turn` 同一套，R68 的闸不变）。
        baseWriteback = writeBaseBack(snapshotFile, affectionWrite);
      } catch (error) {
        creedGap = `${creedGap === null ? '' : `${creedGap}；`}底色回写失败：${error instanceof Error ? error.message : String(error)}`;
        log(`[creed.post] ${creedGap}`);
      }
    }
    if (creedInduction.axesWrite !== null) {
      try {
        axesWriteback = writeAxesBack(snapshotFile, creedInduction.axesWrite);
      } catch (error) {
        creedGap = `${creedGap === null ? '' : `${creedGap}；`}13 轴回写失败：${error instanceof Error ? error.message : String(error)}`;
        log(`[creed.post] ${creedGap}`);
      }
    }
  }
  // ── 记账：该桩从 `pending` 挪进 `done`（成／败都挪：失败原文进 gap，不把后台拍永远占住） ──
  const next: CreedPendingRecord = Object.freeze({
    schema: CREED_PENDING_SCHEMA,
    at: record.at,
    pegs: record.pegs,
    done: [...record.done, item.peg],
    pending: record.pending.slice(1),
    gap: creedGap,
  });
  const written = context.ports.writeCreedPending(`${JSON.stringify(next, null, 2)}\n`);
  log(`[creed.post] 标记已更新 ${CREED_PENDING_FILE}：桩 ${item.peg} ⇒ done（待处理剩 ${String(next.pending.length)} 个；chars=${String(written.chars)}）`);
  log(`[turn-timing] creed=${String(Date.now() - startedAt)}ms（creed.post：桩 ${item.peg}；模型调用 ${String(calls)} 次`
    + `（上限 ${String(CREED_POST_MODEL_CALLS_PER_PEG)}）；待处理剩 ${String(next.pending.length)}）`);
  return roundTripData({
    kind: 'creed-tick',
    ran: true,
    peg: item.peg,
    at,
    modelCalls: calls,
    gap: creedGap,
    pending: next.pending.length,
    done: next.done.length,
    creed: creedInduction === null ? null : {
      wrote: creedInduction.wrote,
      steps: creedInduction.steps,
      standing: creedInduction.standing,
      guesses: creedInduction.guesses,
      promotedNew: creedInduction.promotedNew,
      growth: creedInduction.growth,
      affectionRecompute: creedInduction.affectionRecompute,
      affectionDelta: creedInduction.affectionDelta,
      affectionWrite: creedInduction.affectionWrite,
      basePatchDelta,
      readingsFile: creedInduction.readingsFile,
    },
    baseWriteback,
    axesWriteback,
  }) as Record<string, unknown>;
}

/**
 * 〔creed.post〕**入口登记的信念链模块**（`on:['creed.post']`）。
 *
 * `matches` 只认自己那一条（载荷 `kind === 'creed-tick'`）；没拿到标记写口（自跑直连 `createWiredMain`）
 * ⇒ 当场抛，不静默跳过（跑完一个桩却没记账＝下一拍会重跑它）。
 * 整段套在 {@link withCreedSlot} 里：**全进程同一时刻只跑一个桩**（成本闸那一条）。
 */
export function creedPostModuleSpec(config: UiWriteApiConfig): SignalModuleSpec {
  return {
    id: CREED_POST_PARTITION,
    on: ['creed.post'],
    matches: (signal) => signal.payload['kind'] === 'creed-tick',
    run: async ({ signal, now, ports }) => {
      if (signal.payload['kind'] !== 'creed-tick') throw new Error(`[creed.post] 载荷 kind 不是 creed-tick：${String(signal.payload['kind'])}（不猜、不顺手跑）`);
      if (ports === undefined) throw new Error('[creed.post] 没有标记写口（`SignalModulePorts.writeCreedPending` 未注入）⇒ 跑完的桩无处记账，整拍不跑');
      return withCreedSlot(config.log ?? defaultSignalLog, () => creedTick(config, { now, ports }));
    },
  };
}

/**
 * 〔creed.post〕**整理这一拍只置标记**：把「本次整理动到过的桩」登记进 `state/creed-pending.json`。
 *
 * ## 为什么是标记而不是直接跑
 * 信念链（①②③④⑤⑥）一轮要几次模型调用；跟整理挤在同一拍里 ⇒ 一拍有多长全看信念链。
 * 现在整理只写这份标记（纯数据、不调模型），信念链交给独立后台任务 `creed.post`（{@link creedTick}）。
 *
 * ## 标记怎么写（幂等）
 * - 上一拍**还没跑完**的桩原样保留（它们的输入在标记里，不能凭空重造）；
 * - 本次登记到的桩**覆盖**同名旧项（用这一拍最新的 `pushes`／`initParams`／`baseBefore`）；
 * - `pegs` 是累计登记过的桩（去重、保序），`done` 是已跑完的，`pending` 是还没跑的。
 *
 * @throws 标记件坏形状（`readCreedPending` 抛）⇒ 抛给调用方（不静默覆盖一份读不动的标记）
 */
export function registerCreedPending(input: {
  readonly plan: TurnPostPlan;
  /** 这一拍的时刻（epoch 毫秒）。 */
  readonly at: number;
  /** 本次整理动到的桩（可为空：空 ⇒ 不写标记，只记一行读数）。 */
  readonly pegs: readonly string[];
  readonly write: (text: string) => { readonly chars: number };
  readonly log: (line: string) => void;
}): { readonly registered: readonly string[]; readonly pending: number; readonly chars: number } {
  const fresh = [...new Set(input.pegs)];
  const previous = readCreedPending();
  if (fresh.length === 0) {
    input.log('[creed.post] 本次整理没有动到桩 ⇒ 不置标记（信念链这一轮没有待处理的桩）');
    return { registered: [], pending: previous === null ? 0 : previous.pending.length, chars: 0 };
  }
  const kept = (previous === null ? [] : previous.pending).filter((item) => !fresh.includes(item.peg));
  const added: CreedPendingItem[] = fresh.map((peg) => Object.freeze({
    peg,
    at: input.at,
    // 宿主给那一轮的预算随标记带走：creed 拍把它接到**自己那一拍**的现在上（原样绝对时刻早过期）。
    budgetSeconds: input.plan.budgetSeconds,
    pushes: input.plan.pushes as unknown as Record<string, unknown>,
    initParams: input.plan.initParams as unknown as Record<string, unknown> | null,
    baseBefore: input.plan.baseBefore as unknown as Record<string, unknown> | null,
  }));
  const pending = [...kept, ...added];
  const record: CreedPendingRecord = Object.freeze({
    schema: CREED_PENDING_SCHEMA,
    at: input.at,
    pegs: [...new Set([...(previous === null ? [] : previous.pegs), ...fresh])],
    done: previous === null ? [] : previous.done,
    pending,
    gap: previous === null ? null : previous.gap,
  });
  const written = input.write(`${JSON.stringify(record, null, 2)}\n`);
  input.log(`[creed.post] 已置标记 ${CREED_PENDING_FILE}：登记 ${String(fresh.length)} 个桩（${fresh.join('／')}）；`
    + `待处理共 ${String(pending.length)} 个；chars=${String(written.chars)}`
    + '（信念链不在这拍跑：交给独立后台任务 creed.post，每拍最多 1 个桩）');
  return { registered: fresh, pending: pending.length, chars: written.chars };
}
