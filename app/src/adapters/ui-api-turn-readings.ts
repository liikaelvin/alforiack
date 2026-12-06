/**
 * `ui-api-turn-readings.ts` —— **回合产物的 `readings` 块**（从 `runTurnRound` 的 return 里整段搬出）。
 *
 * 键名、取值与 IIFE 的次序一字未改；只为单文件 ≤400 行。
 */

import { pipelineReading } from './entry-pipeline.js';
import { readPartition } from '../core/cache/partition.js';
import { MAIN_CACHE_ROOT, TURN_POST_PARTITION, creedPendingProgress, readCreedPending } from './ui-api-wired.js';
import type { TurnRoundState7 } from './ui-api-turn-finish.js';

/** 回合产物里的 `readings` 块（按段拆在下面几个 `readings*Of`；键名与次序一字未改）。 */
export function turnRoundReadings(roundState: TurnRoundState7): Readonly<Record<string, unknown>> {
  return {
    ...readingsWindowLogOf(roundState),
    ...readingsImpulseOf(roundState),
    ...readingsWindowStatsOf(roundState),
    ...readingsCreedOf(roundState),
    ...readingsExpectationOf(roundState),
    ...readingsMemoryOf(roundState),
    ...readingsTailOf(roundState),
  };
}

/** `readings` 的提示词分层／喂料／窗口四量／整理排期／四根线。 */
function readingsWindowLogOf(roundState: TurnRoundState7) {
  let { config, body, feed, lineWire, promptLayersReading, windowReadings, closingDaypartKey, postTurn } = roundState;
  return {
  // 〔提示词分层·实验〕`PRODUCT_LAYERS_V1=1` 时的机读读数（flag 关 ⇒ 这一格不出现，响应形状与改前相同）。
  ...(promptLayersReading === null ? {} : { promptLayers: promptLayersReading }),
  feed: feed.readings,
  // 〔R50·②〕**窗口四量实读**（样本＝断面 `character.windowHistory`；四量逐维调 core 既有函数，
  //   判定线仍 `null` ⇒ 出得来的先给、出不来的点名「卡在哪根线」；没有任何样本时四量全 `undetermined`）。
  //   键名用 `windowStats`：旧链（`body.legacyTurn`）那块读数的键叫 `window`（形状不同），两者不抢同一格。
  windowStats: windowReadings,
  // 〔调用链·turn.post〕**时段收尾整理**：这一轮**只报「已排期」**（`null` ＝不在时段边界上，没东西可排）：
  //   真结果不在本轮（整理已挪到下一拍）——它在**下一次 `/turn`** 的 `readings.turnPost` 里，
  //   或直接从 `turn.post` 片区读（`app/runtime/cache/turn.post.json`）。读数不丢，只晚一拍。
  daypartTidy: postTurn === null ? null : {
    /** 机读口径：这一格现在是「排期」而不是「结果」。 */
    status: 'scheduled' as const,
    scheduled: true,
    closingDaypartKey: postTurn.closingDaypartKey,
    nowKey: postTurn.nowDaypartKey,
    daypartTurns: postTurn.daypartTurns,
    scheduledAt: postTurn.scheduledAt,
    why: '整理（时段收尾＋整理后信念链）不在本轮的等待路径上：已排给下一拍的 turn.post（同一条泵），'
      + '真结果在下一次 /turn 的 readings.turnPost 里（也落 turn.post 片区）。',
  },
  /**
   * 〔turn.post〕**上一拍排下的整理、这一拍跑完后到底是什么结果**（`null` ＝还没跑过／没排过）。
   * 直接从 `turn.post` 片区的最后一条搬回来（不重算）：`daypartTidy`（成／跳／败＋gap）＋
   * `creed`（信念链走到哪一步）＋ 三个写盘回执（断面标记／底色／13 轴）。
   */
  turnPost: (() => {
    const entries = readPartition(config.cacheRoot ?? MAIN_CACHE_ROOT, TURN_POST_PARTITION);
    const last = entries.at(-1);
    if (last === undefined) return null;
    return { seq: last.trace.seq, at: last.trace.at, trigger: last.trace.trigger, owner: last.owner, data: last.data };
  })(),
  // 〔R62〕**四根线（四个函数）与「窗口统计值」的读数**（都只报实读，不另算）：
  // - `windowLines`：四根线的自变量与值（承诺n／频率线／死区／落点逐维函数／轮数）＋常量件的状态
  //   （`团队构造·待分布校准`）；缺自变量 ⇒ `set:null` ＋ 点名缺哪一项；
  // - `windowStat`：窗口判定 ⇒ 逐感情维的「窗口统计值」（§9.3 偏移量腿的输入）＋ 每维方向与驱动维；
  //   没有一维同时成立两条件 ⇒ `stat:null` ＋ 原话（s7 只走回归腿）。
  windowLines: { set: lineWire.set === null ? null : lineWire.set.readings, reason: lineWire.reason, sources: lineWire.sources },
  };
}

/** `readings` 的行为推动幅度腿／矩阵位移（s7／s5 读数原样搬）。 */
function readingsImpulseOf(roundState: TurnRoundState7) {
  let { impulseAxesLoad, pipeline } = roundState;
  return {
  // 〔R71·#39／R83〕**感情推动幅度表（行为推动腿）的读数**：从 s7 的段值里原样搬出来（不重算）——
  // 行为（七行为之一，直接是表的行键）／代表力度／力度换算／逐维幅度／档数／被 3 档上限钳住的维／表里无依据而不落值的维；
  // 没装表或本轮没走 act 档 ⇒ `applied:false` ＋ 原话（不拿 0 顶）。
  affectionImpulse: (() => {
    const s7Reading = pipeline.result.readings?.['s7'];
    const value = s7Reading === undefined || s7Reading.status !== 'produced' ? undefined : s7Reading.value as {
      readonly impulseLeg?: unknown;
      readonly step?: { readonly impulse?: unknown; readonly expectation?: unknown };
    } | undefined;
    const leg = value?.impulseLeg;
    const step = value?.step?.impulse;
    // 〔R87〕期待结账腿的读数（同一处搬，不重算）：`applied`／逐维位移／没发生的原话。
    const expectation = value?.step?.expectation;
    return {
      leg: leg ?? null,
      step: step ?? null,
      expectation: expectation ?? null,
      // 〔B-40〕档宽的两根轴（易感度／承诺）：`null` ⇒ 她的档宽算不出来（`axesWhy` 给原话；s7 的
      //   `impulse.stepWidthWhy` 会写「按中位人那一档」——**不是**把中位人冒充成她）。
      axes: impulseAxesLoad.axes,
      axesWhy: impulseAxesLoad.why,
      why: s7Reading === undefined || s7Reading.status !== 'produced'
        ? 's7 本轮没有产出 ⇒ 行为推动腿没有读数（点见 s7 的 missing）'
        : value?.impulseLeg === undefined
          ? 's7 的段值里没有 impulseLeg（本件以外的调用路径）'
          : null,
    };
  })(),
  // 〔R90〕**矩阵位移（情感 → 情绪推动）的读数**：从 s5 的段值里**原样搬出来**（不重算、不改写）——
  // 作用了 ⇒ `applied:true` ＋ 逐格读数（dim／S／端点 e／p／位移 d）；
  // 未作用 ⇒ `applied:false` ＋ `why`（原话点名未载／缺格／缺端点／读法维缺值，走的是客观位移）；
  // 本段没跑（没给 `actFeel`／认知层接管／状态缺项）⇒ `applied:false` ＋ `why` 说清是哪一种。
  feelMatrix: (() => {
    const s5Reading = pipeline.result.readings?.['s5'];
    const value = s5Reading === undefined || s5Reading.status !== 'produced' ? undefined : s5Reading.value as { readonly feelMatrix?: unknown; readonly feelMatrixNotRun?: unknown; readonly feelNotRun?: unknown } | undefined;
    if (value?.feelMatrix !== undefined && typeof value.feelMatrix === 'object' && value.feelMatrix !== null) {
      return { applied: true, ...(value.feelMatrix as Record<string, unknown>), why: null };
    }
    return {
      applied: false,
      why: typeof value?.feelMatrixNotRun === 'string'
        ? value.feelMatrixNotRun
        : s5Reading === undefined || s5Reading.status !== 'produced'
          ? 's5 本轮没有产出 ⇒ 感受层（含矩阵位移）没有读数（点见 s5 的 missing）'
          : typeof value?.feelNotRun === 'string'
            ? `感受这一段本轮没跑：${value.feelNotRun}`
            : 's5 的段值里没有 feelMatrix／feelMatrixNotRun（本件以外的调用路径）',
    };
  })(),
  };
}

/** `readings` 的窗口统计值判定／沉淀腿（六维落点）。 */
function readingsWindowStatsOf(roundState: TurnRoundState7) {
  let { roundAt, windowBeforeReadings, windowStatWire, sedimentWire } = roundState;
  return {
  windowStat: {
    stat: windowStatWire.stat,        perDim: windowStatWire.reading === null ? null : windowStatWire.reading.perDim,
    note: windowStatWire.reading === null ? null : windowStatWire.reading.note,
    reason: windowStatWire.reason,
    /** 判定所依据的那一段窗口（回合开始时，不含本轮）。 */
    basedOn: { samples: windowBeforeReadings.storedSamples, verdicts: windowBeforeReadings.verdicts === null ? null : windowBeforeReadings.verdicts.map((row) => ({ dim: row.dim, sustainedHigh: row.sustainedHigh, unsoothed: row.unsoothed, pushed: row.pushed })) },
  },
  // 〔R110·B-37／E-1〕**沉淀腿的读数**（原样交 `sediment-wire` 的实读，不重算）：
  // - `settle`：六维落点偏移（`null`＝这一轮没有输入 ⇒ s7 目标仍是 `base`）；`skipped` 逐条点名缺什么；
  // - `nowMs`：本轮 `roundAt`（毫秒）：核对「窗口末端用的是哪个现在」；
  // - `windowDays`／`included`／`excluded`：窗口天数（数据件）与进出窗口的逐轮读数（排除理由原文）；
  // - `occupancy`／`shares`／`dev`／`weightedDev`／`endpoints`：②③④⑥ 的中间量（便于逐格对上）；
  // - `empty`：窗口里一格占用都没有 ⇒ settle 全 0 是**算出来的**（不是补 0）。
  sediment: {
    settle: sedimentWire.settle,
    skipped: [...sedimentWire.skipped],
    nowMs: sedimentWire.nowMs,
    windowDays: sedimentWire.windowDays,
    windowSamples: sedimentWire.windowSamples,
    included: sedimentWire.included,
    excluded: sedimentWire.excluded.map((row) => ({ ...row })),
    empty: sedimentWire.empty,
    occupancy: sedimentWire.occupancy,
    shares: sedimentWire.shares,
    dev: sedimentWire.dev,
    weightedDev: sedimentWire.weightedDev,
    endpoints: sedimentWire.endpoints === null ? null : Object.fromEntries(Object.entries(sedimentWire.endpoints).map(([dim, row]) => [dim, { value: row.value, act: row.act, cell: row.cell, why: row.why }])),
    sources: { ...sedimentWire.sources },
  },
  };
}

/** `readings` 的信念链（本轮不跑，只报排期）与进度。 */
function readingsCreedOf(roundState: TurnRoundState7) {
  let { state, postTurn } = roundState;
  return {
  // 〔R60〕**两条缺口链的读数**（都只报事实，不另算）：
  // - `creed`：信念链**这一轮不跑**（它同属整理链，一起挪到下一拍）；本轮只报「已排期」，
  //   真结果（走到哪一步／立住／落选／升核心／成长的原文＋底色回写）在**下一次 `/turn`** 的
  //   `readings.turnPost.data.creed` 里；
  // - `expectation`：回合开始的兑现判定 ＋ 渴望读数（三态；`missing`＝无可算输入，不是 0）＋ 回合结束新记的期待。
  // 〔creed.post·拆链〕**信念链是独立后台任务**：整理那一拍只把待处理的桩登记进
  //   `state/creed-pending.json`，信念链由 `creed.post` 的后台拍跑（每拍最多 1 个桩）。
  //   这里如实报「本轮不跑信念链」；走到哪一步看下一列 `creedProgress` 与 creed.post 片区。
  creed: postTurn === null
    ? { ran: false, scheduled: false, gap: null, why: '本轮不在时段边界上 ⇒ 没有整理、也没有信念链待处理登记' }
    : {
      ran: false,
      scheduled: true,
      gap: null,
      why: '信念链已拆成独立后台任务 creed.post：整理那一拍只登记待处理的桩（不调信念模型），'
        + '后台每拍取最多 1 个桩跑完整链；真结果在 creed.post 片区与 app/runtime/readings/creed-induction.jsonl。',
    },
  /**
   * 〔creed.post〕**信念链的进度一格**：`{pegs, done, pending}` —— 登记过的桩数／已跑完的／还没跑的。
   * 数据只从 `state/creed-pending.json` 读（那一格是唯一的进度事实源），**不写进提示词**、不新增路由。
   */
  creedProgress: (() => {
    try {
      return { ...creedPendingProgress(readCreedPending()) };
    } catch (error) {
      return {
        pegs: 0,
        done: 0,
        pending: 0,
        gap: `信念链标记读不动（不当作没有待处理）：${error instanceof Error ? error.message : String(error)}`,
      };
    }
  })(),
  };
}

/** `readings` 的期待链三腿读数。 */
function readingsExpectationOf(roundState: TurnRoundState7) {
  let { state, expectationAdvance, expectationPromise, expectationGap, expectationRecord } = roundState;
  return {
  expectation: {
    advance: expectationAdvance === null ? null : {
      fulfilled: expectationAdvance.fulfilled,
      missed: expectationAdvance.missed,
      pending: expectationAdvance.pending,
      records: expectationAdvance.records,
      longing: {
        status: expectationAdvance.longing.status,
        value: expectationAdvance.longing.value,
        phase: expectationAdvance.longing.phase,
        samples: expectationAdvance.longing.samples,
        satisfiedRatio: expectationAdvance.longing.satisfiedRatio,
        satisfiedStreak: expectationAdvance.longing.satisfiedStreak,
        missedStreak: expectationAdvance.longing.missedStreak,
        why: expectationAdvance.longing.why,
      },
      driverValues: expectationAdvance.driverValues,
      // 〔R87〕**结账 ⇒ 信任**的读数：逐条贡献＋位移＋账本自留统计＋原话理由＋写进心云的那一笔。
      trust: {
        applied: expectationAdvance.trust.applied,
        delta: expectationAdvance.trust.delta,
        reason: expectationAdvance.trust.why,
        items: expectationAdvance.trust.items.map((item) => ({ id: item.id, what: item.what, kind: item.kind, weight: item.weight, state: item.state, contribution: item.contribution })),
        stats: expectationAdvance.trust.stats,
      },
      trustDelta: expectationAdvance.trustDelta,
      memory: expectationAdvance.memory,
      readingsFile: expectationAdvance.readingsFile,
    },
    promise: expectationPromise === null ? null : {
      created: expectationPromise.created.map((record) => ({ id: record.id, what: record.what, dueAt: record.dueAt, kind: record.kind, weight: record.weight, hits: record.hits })),
      skipped: expectationPromise.skipped,
      records: expectationPromise.records,
      readingsFile: expectationPromise.readingsFile,
    },
    record: expectationRecord === null ? null : {
      created: expectationRecord.created.map((record) => ({ id: record.id, what: record.what, dueAt: record.dueAt, source: record.source, kind: record.kind, weight: record.weight, hits: record.hits })),
      skipped: expectationRecord.skipped,
      promoted: expectationRecord.promoted,
      records: expectationRecord.records,
      readingsFile: expectationRecord.readingsFile,
    },
    gap: expectationGap,
  },
  };
}

/** `readings` 的记忆 v2 涌现／初始化参数／人格半边／出话层。 */
function readingsMemoryOf(roundState: TurnRoundState7) {
  let { initParamsRead, personaSupply, memoryV2Emergence, memoryV2EmergenceGap, reply } = roundState;
  return {
  /**
   * 〔memory-v2 覆盖版·R14／R15／R13〕**出话前那一段的记忆装配读数**（涌现 → 再记忆 → 记次数）。
   * 展示层（提示词里怎么摆）不归本单 ⇒ 这里只报读数：三定位各几条／再记忆有没有追加／记了几条被回忆。
   */
  memoryV2Emergence: memoryV2Emergence === null
    ? { ran: false, gap: memoryV2EmergenceGap }
    : {
      ran: true,
      gap: memoryV2EmergenceGap,
      threshold: memoryV2Emergence.emergence.threshold,
      counts: { ...memoryV2Emergence.emergence.counts },
      hits: memoryV2Emergence.emergence.hits.map((hit) => ({
        kind: hit.kind,
        entryRef: hit.entryRef,
        similarity: hit.similarity,
        peg: hit.peg,
        recallCount: hit.recallCount,
        chainRefs: hit.chainRefs,
      })),
      droppedByBudget: memoryV2Emergence.emergence.droppedByBudget,
      rememberAgain: memoryV2Emergence.rememberAgain === null ? null : { ...memoryV2Emergence.rememberAgain },
      recallHits: memoryV2Emergence.recallHits,
      linkFile: memoryV2Emergence.linkFile,
      gaps: memoryV2Emergence.gaps,
    },
  // 〔R50·①〕**初始化参数接线读数**（读得到才给）：告诉读数方这一轮用了哪一份、缺什么。
  initParams: {
    path: 'initParams（断面顶层；R50）',
    present: initParamsRead.params !== null,
    reason: initParamsRead.reason,
    wired: initParamsRead.params === null ? [] : ['deps.dynamicsParams（P1/P2 轴位＋静息十维）', 'deps.initProducts（静息十维＋感情基线六维）', 'deps.personaParams（增益的人格半边；R68）'],
    source: initParamsRead.params === null ? null : initParamsRead.params.source,
  },
  // 〔R68〕**人格半边供给读数**：供上了哪几项 `per_*`、哪几项缺（缺项**不进** `params`，不拿中性值顶）。
  //   增益链那边的对照读数在 s5 的 `actPush.modulation`（`applied`／`skipped`）——两边合起来能验「同句不同人 ⇒ 不同推动量」。
  personaParams: {
    source: personaSupply.source,
    supplied: Object.keys(personaSupply.params),
    values: personaSupply.params,
    missing: personaSupply.missing,
  },
  // 新链出话用了哪几段读数／缺哪几段（缺即不出话，见 `core/reply.ts`）。
  // 〔R24〕**多两格只读读数**（不改判据、不改提示词）：表达层两段的原文与缺口。`core/reply.ts` 的
  // `expressionPrompt`／`expressionGap` 注释本来就写明「自验与 `/turn` 读数用」——这里是它落地的唯一一处；
  // OpenAI 兼容端点（`adapters/openai-api.ts`）靠它回交「这次用的是哪两段提示词」。
  reply: { refusal: reply.refusal, used: reply.used, gaps: reply.gaps, expressionPrompt: reply.expressionPrompt ?? '', expressionGap: reply.expressionGap ?? [] },
  };
}

/** `readings` 的检索循环／称呼／1→16 段／回合末写入／断面。 */
function readingsTailOf(roundState: TurnRoundState7) {
  let { config, body, addressFrameNotes, pipeline, legacy, retrievalMemo, retrievalLibrary, retrievalArchive, reply, turnEndWrite } = roundState;
  return {
  // 〔R94〕**检索循环的读数**（两段编排的实况：她查了什么、命中／未命中、模型调用 1 或 2、降级原因、
  // 每段提示词的 sha／字数）。不接循环（没给 `config.retrievalLoop`）⇒ `null`（不摆空对象）。
  retrievalLoop: config.retrievalLoop === undefined || reply.retrieval === undefined
    ? null
    : {
      ...reply.retrieval,
      library: {
        file: retrievalMemo?.file ?? null,
        entries: retrievalLibrary === null ? 0 : retrievalLibrary.entries.length,
        note: retrievalLibrary === null ? '未接检索循环' : retrievalLibrary.sourceNote,
        gaps: retrievalLibrary === null ? [] : retrievalLibrary.gaps,
      },
      /** 轮档（R93 的唯一出处；本轮那一笔）。 */
      record: retrievalArchive === null ? null : retrievalArchive.latest(),
    },
  // 〔R57〕称呼的取数读数（四样各从哪来、候选怎么标、「／」外的缺口）：只读，不改提示词。
  addressFrame: { notes: addressFrameNotes },
  // `U5` 段读数：有产几段／缺哪几段／每段缺什么（下游读得到＝同一份 `readings` 逐段回交）。
  pipeline: pipelineReading(pipeline.result),
  // 〔DECISIONS #81〕`readings.selfAct` 已随自我行为那一路删除（工作块摘出）。
  // **H12·W**：回合末写入（新系统）的读数——只报**事实**（加了哪几句／库里现在多少条）；
  // 判据仍是**文件系统**读数（mtime／`store.details` 计数），本块不是判据（核验方自读文件，不看这块）。
  subconscious: {
    stateFile: turnEndWrite.stateFile,
    now: turnEndWrite.now,
    added: turnEndWrite.added.map((item) => ({ speaker: item.speaker, sentenceId: item.sentenceId })),
    skipped: turnEndWrite.skipped.length,
    detailCount: turnEndWrite.detailCount,
    senseGroupCount: turnEndWrite.senseGroupCount,
    pointCount: turnEndWrite.pointCount,
    firstWrite: pipeline.result.subconscious === undefined ? null : {
      now: pipeline.result.subconscious.now,
      added: pipeline.result.subconscious.added.length,
      detailCount: pipeline.result.subconscious.detailCount,
    },
  },
  // `snap-wire`：这一轮读的断面与写回的断面（`app/runtime/snapshot.json`；四消费者读同一份）。
  snapshot: {
    file: pipeline.write.path,
    turn: { before: pipeline.before.turn, after: pipeline.after.turn },
    at: pipeline.after.at === null ? null : pipeline.after.at.epochSeconds,
    gaps: pipeline.after.gaps,
  },
  // 旧链的注入断面读数只在 `body.legacyTurn` 下才有（默认路径不跑旧链）。
  ...(legacy === undefined ? {} : {
    sections: Object.keys((legacy.injection as unknown as { sections: Record<string, unknown> }).sections),
    world: legacy.world === undefined ? null : { nature: legacy.world.nature, civ: legacy.world.civ, weather: legacy.world.weather, daypart: legacy.world.daypart, section: legacy.world.section },
    window: legacy.window === undefined ? null : { samples: legacy.window.samples.length, stats: legacy.window.stats.status, effects: legacy.window.effects.status, helplessness: legacy.window.helplessness.status },
  }),
  };
}
