/**
 * `ui-api-turn-finish.ts` —— **回合收尾与产物组装**（阶段 6–8：拆条／回合末写入／断面／产物）。
 *
 * 从 `runTurnRound` 按阶段搬出（判据与调用顺序一字未改）。
 */

import { clearDelivered } from './deliver-entry.js';
import { writeSnapshot, type Snapshot } from '../core/snapshot.js';
// **H12·W（回合末真接线）**：把**新系统**的回合末写入真的接上——写入口唯一份在
// `core/subconscious/turn-write.ts`（判据不在此复制），产品默认值（落盘路径／情境标记／缺口申报）
// 唯一份在 `core/subconscious/product-wire.ts`。改前这一格在 `EntryPipelineDeps` 里被**类型上排除**，
// 产品链上 `wireTurnEnd` 一次都没执行（`h11` 诊断：20 轮 `/turn` 全 200、库文件一个字没写）。
import { wireTurnEndWithReply } from '../core/subconscious/turn-write.js';
// 〔R2／h34〕出话之后那一笔同样要注入成长参数／情绪十维表（模块不自己读数据件）。
import { loadGrowthParams } from '../core/memory/growth.js';
import { loadEmotionDimensions } from '../core/prompt/render.js';
import { PRODUCT_SUBCONSCIOUS_LOG_FILE, PRODUCT_SUBCONSCIOUS_STATE_FILE, PRODUCT_WIRE_INTERRUPTED, PRODUCT_WIRE_SLEEP, productScopesOf } from '../core/subconscious/product-wire.js';
import { startBackgroundPostTurn } from './ui-api-wired.js';
import { writeInitParams } from '../core/init/init-params.js';
import { appendWindowSample, windowReadingsOf } from './window-readings.js';
// 〔R62〕**抖动／基线两层分离的第二道闸**（断面级：基线块这一轮不许变）。
import { assertBaseUnchanged, assertSnapshotBaseUnchanged, baseBlocksOf } from '../core/numeric/base-layer.js';
// 〔R68〕**底色回写**：升核／换核算出的新基座真的落盘（只放行 `ascension`／`core-swap`；抖动那一轮 `null`）。
//   写的是**既有**顶层 `initParams.affectionBase`（R50 的块），不建第二份存储；读侧派生视图认这一格。
import { applyBaseWriteback, writeBaseBack } from './base-writeback.js';
import { writeAxesBack } from './axis-writeback.js';
import { type AffectionWriteBack } from './creed-induction-wire.js';
import { recordExpectations, type ExpectationRecordReading } from './expectation-wire.js';
import { daypartKeyOf } from '../core/subconscious/daypart.js';
import { composeReplyFromReadings } from '../core/reply.js';
import { runTurn } from '../core/turn.js';
// 〔R99〕连发：按记号拆条（纯函数；条数由模型定）＋节奏参数装载口（数据件）。
import { MULTI_MESSAGE_MAX, joinMessages, splitMessages } from '../core/multi-message.js';
import { HANDOFF_REPLY_PREFIX } from '../core/handoff.js';
import { turnRoundReply } from './ui-api-turn-reply.js';
import type { TurnRoundState5 } from './ui-api-turn-reply.js';
import type { TurnRound } from './ui-api-turn-types.js';
import { turnRoundReadings } from './ui-api-turn-readings.js';
import type { TurnPostPlan } from './ui-api-turn-types.js';

/** 阶段 6／8：回合收尾：连发拆条／教师前缀剥离／回合末写入 ＋ 窗口样本与整理排期。 */
export async function turnRoundFinishTurn(args: { readonly state: TurnRoundState5 }) {
  let { config, sentence, deadlineEpochSeconds, roundAt, fromTeacher, state, windowFeed, feed, initParamsRead, windowHistoryBefore, tidyBoundaryBefore, lineWire, baseBeforeView, wireWorld, expectationAt, expectationCharterMode, expectationAxesOf, expectationGap, pipeline, replyWithSelfView } = args.state;
  // 〔R99〕**连发拆条**（这一处是唯一拆点）：
  // - 条数**由模型定**（模型写了几段 `[[msg]]` 就是几条；不写 ⇒ 整段一条），代码不按长度切；
  // - `messages` 是逐条呈现用的数组（≤ `MULTI_MESSAGE_MAX`，超出把末尾并进最后一条）；
  // - `reply.text` 换成「拆出来的几条用换行相接」的同一段话 ⇒ 落盘／心云／期待识别都只吃这一份，
  //   **一轮只算一次 turn**（条数不增加任何计数）；记号不留在正文里。
  const messages = splitMessages(replyWithSelfView.text);
  // 〔⑤〕服务商拒绝：她的台词为空、提示单列一格（页面据此画系统提示，不冒充她说话）。
  const refusalNotice = replyWithSelfView.refusalNotice ?? null;
  // 〔DECISIONS #81〕她有时会把我们给她的那枚前缀当成台词抄出来（实测：「（我找的人回话了）2026-11-24…」）。
  // 那枚前缀是**我们**的标记、不是她的话 ⇒ 只在这一轮（教师回推）把句首那一段剥掉。
  const echoStripped = (() => {
    if (!fromTeacher) return { text: replyWithSelfView.text, messages };
    const strip = (one: string): string => {
      const trimmed = one.replace(/^\s+/u, '');
      if (!trimmed.startsWith(HANDOFF_REPLY_PREFIX)) return one;
      return trimmed.slice(HANDOFF_REPLY_PREFIX.length).replace(/^[：:，,\s]+/u, '');
    };
    const strippedMessages = messages.map(strip);
    return { text: strip(replyWithSelfView.text), messages: strippedMessages };
  })();
  const reply = messages.length === 0 ? replyWithSelfView : { ...replyWithSelfView, text: joinMessages(echoStripped.messages) };
  // ★ **H12·W 回合末真接线（第二笔：她的话）** ─────────────────────────────────────────────────
  // 她的话**只有在出话之后**才存在（回复在 `runPipeline` 之后由 `composeReplyFromReadings` 出）⇒ 同一个回合末再写一笔。
  // 判据唯一份仍在 `core/subconscious/turn-write.ts`（本件不重实现：去重、入库、结算、原子写、失败抛都在那儿）。
  // - `now` 用**第一笔的 `now`**（`pipeline.result.subconscious.now`）：`(text, t, speaker)` 去重键因此逐字相同，
  //   用户句在第二笔里按 `duplicate` 跳过，**不会重复入库**；第一笔没接上（`undefined`）时退回本入口的钟。
  // - 情境标记／中断布尔与第一笔取**同一份**（`productScopesOf(wireWorld)` 与 `product-wire.ts` 的 `PRODUCT_WIRE_INTERRUPTED`）；
  //   〔H96·sd〕**日界数不再传**：产品侧不声明日界（结算轴＝长睡眠事件，不是这里）。
  // - **写失败 ⇒ 抛**（本件不 catch）⇒ `/turn` 当轮 500；静默吞掉就是这次事故的成因（H12 简报第 4 条）。
  const turnEndWrite = wireTurnEndWithReply({
    stateFile: PRODUCT_SUBCONSCIOUS_STATE_FILE,
    now: pipeline.result.subconscious?.now ?? config.clock.now().epochSeconds,
    userSentence: sentence,
    herWords: reply.text,
    scopes: productScopesOf(wireWorld),
    interrupted: PRODUCT_WIRE_INTERRUPTED,
    // 〔H96·sd〕**不再传 `dayBoundariesCrossed`**：日界已退出产品链（该格已改可选；产品侧不声明日界数）。
    // 结算触发＝长睡眠事件（`core/modules/due-settlement.ts` 的 `sleep-settle` runner，事件源＝结算账本 `state.sleep`）。
    // 本轮「被打进材料的意群」已由第一笔随 `shadowReading` 记过（本入口没接影子读取 ⇒ 第一笔的空数组就是事实），
    // 第二笔再记一次等于把同一批计数翻倍 ⇒ 这里显式给空数组（不是「不知道」）。
    activatedThisRound: [],
    // 审计日志与第一笔**同一个落点**：一行一轮变成「一行一笔」（同 `at` 两行＝同一轮的两句话）。
    logFile: PRODUCT_SUBCONSCIOUS_LOG_FILE,
    // 〔R2／h34〕成长参数／情绪十维表：装配侧读好注入（缺 ⇒ 模块抛并点名）。
    growthParams: loadGrowthParams(),
    emotionDimensions: loadEmotionDimensions(),
    // 〔H92·sl 订正〕**睡眠事实**（唯一注入口＝`product-wire.ts:PRODUCT_WIRE_SLEEP`）：
    // 产品侧没有「入睡时刻／本次睡眠已过秒数」的来源、也没有段表与长睡眠判据（文档未载）⇒ 该常量为 `null`
    // ⇒ 这里**什么都不传** ⇒ 结算走原路、清理整段不发生（＝与改前逐字相同）。
    // 谁日后接上睡眠来源，只改 `product-wire.ts` 那一处，不动本行（本行不填任何自造的数）。
    ...(PRODUCT_WIRE_SLEEP === null ? {} : { sleep: PRODUCT_WIRE_SLEEP }),
  });
  // ⚠️ **这里不写盘**：交回的是「本轮之后该写成什么样」（`snapshot`），落盘由入口在同一处做
  //    （`writeSnapshot`，写入口仍恰 5 条）——模块只算、持久层才写。
  //
  // 〔R50·②〕**窗口样本＋四量实读**：
  //   样本＝本轮断面里的 `character.emotion` 十维当前值（状态，不造）；追加进 `character.windowHistory`（写盘由入口做），
  //   四量逐维调 core 既有函数（`winMean／winFreq／winPeak／winRecovery`）——四条判定线仍是 `null`（未载），
  //   出得来的量（`win_mean`／`win_peak`）先算出来，出不来的一维一句原因（「卡在哪根线」）。
  const windowSampleValues: Record<string, number> = {};
  for (const [dim, value] of Object.entries(pipeline.after.character.emotion ?? {})) {
    if (typeof value === 'number' && Number.isFinite(value)) windowSampleValues[dim] = value;
  }
  const roundIndexOf = typeof pipeline.after.turn === 'number' ? pipeline.after.turn : (windowHistoryBefore.at(-1)?.roundIndex ?? 0) + 1;
  const windowHistoryAfter = Object.keys(windowSampleValues).length === 0
    ? windowHistoryBefore
    : appendWindowSample(windowHistoryBefore, { roundIndex: roundIndexOf, atEpochSeconds: feed.readings.atEpochSeconds, values: windowSampleValues });
  const windowReadings = windowReadingsOf(windowHistoryAfter, {
    windowRounds: windowFeed?.windowRounds ?? null,
    windowHours: windowFeed?.windowHours ?? null,
    levels: windowFeed?.levels ?? null,
    // 〔R58〕边界＝上次整理完成时刻 ⇒ 进统计的样本只取未整理段（N 与 24h 不再截断）。
    boundary: tidyBoundaryBefore,
    // 〔R62〕四根线（四函数的实读）⇒ 四量与两条读法第一次有值；缺自变量 ⇒ 不传（与改前逐字相同）。
    ...(lineWire.set === null ? {} : { windowLines: lineWire.set }),
  });
  // 〔调用链·turn.post〕**时段收尾整理 ＋ 整理后信念链 ⇒ 挪出本轮的等待路径**
  //   病根（`docs/plan-call-chain.md`）：改前这两段排在 `return` 之前 ⇒ 跨时段那轮实测 `roundTrip=119971ms`，
  //   用户在等它跑完；而 ① pipeline ＋ ② 出话通常只有 10–20 秒。
  //   改法：这里**只判「该不该整理」并排期**（纯数据，不调模型、不读盘），出话／断面落盘／聊天记录做完就 return；
  //   真干活在**下一次 `/turn` 开跑前那一拍**（`enqueue('turn.post')` ⇒ 单独一次 `main.pump()`，
  //   由入口登记的 `turn.post` 模块跑 `postTurnWork`）。不引入第二套调度、不改队列语义（同时刻仍只有一个泵）。
  //   触发点不变：本轮时刻落在的时段键 与 **上一回合**（断面里最后一条窗口样本）不同 ⇒ 上一段已结束。
  const previousSample = windowHistoryBefore.at(-1);
  const closingDaypartKey = previousSample === undefined ? null : daypartKeyOf(previousSample.atEpochSeconds).key;
  const lastTurnAtMilliseconds = previousSample === undefined ? null : previousSample.atEpochSeconds * 1000;
  const nowDaypartKey = daypartKeyOf(feed.readings.atEpochSeconds).key;
  const postTurn: TurnPostPlan | null = closingDaypartKey === null || lastTurnAtMilliseconds === null || closingDaypartKey === nowDaypartKey
    ? null
    : ((): TurnPostPlan => {
      // 推动量＝本轮 s5 的推动量读数（`pushMerged ?? delta`；缺 ⇒ 只判表态／对方强情绪）。
      // **在本轮取**（只有本轮有 s5 读数），随载荷带走 ⇒ 整理那一拍不重算 s5。
      const s5Read = pipeline.result.readings['s5'];
      const s5Value = s5Read?.status === 'produced' ? s5Read.value as Record<string, unknown> : undefined;
      const pushOf = s5Value?.pushMerged ?? s5Value?.delta;
      const pushes = typeof pushOf === 'object' && pushOf !== null
        ? { self: pushOf as Readonly<Record<string, number>> }
        : { self: {} as Readonly<Record<string, number>> };
      return {
        kind: 'daypart-tidy' as const,
        scheduledAt: roundAt,
        // 宿主给的这一轮长度预算（秒），接到「下一拍」的现在上：原样的绝对截止时刻到下一拍已经过期。
        // **不新造数值**——长度就是宿主给的那一条（`deadlineEpochSeconds − roundAt`）。
        budgetSeconds: Math.max(1, deadlineEpochSeconds - roundAt),
        atEpochSeconds: feed.readings.atEpochSeconds,
        closingDaypartKey,
        nowDaypartKey,
        lastTurnAtMilliseconds,
        daypartTurns: windowHistoryBefore.filter((sample) => daypartKeyOf(sample.atEpochSeconds).key === closingDaypartKey).length,
        pushes,
        initParams: initParamsRead.params === null
          ? null
          : {
            affectionBase: initParamsRead.params.affectionBase,
            axes: initParamsRead.params.axes,
            ...(initParamsRead.params.axisValues === undefined ? {} : { axisValues: initParamsRead.params.axisValues }),
          },
        baseBefore: baseBeforeView,
      };
    })();
  // 〔R60·②〕**期待链：回合结束（原话这一腿）**——把她这一轮的话识别成期待（幂等：id 已存在就跳）。
  //   「刚说完就兑现」不会被同一轮记成满足（兑现只在**下一轮开始**判）⇒ 两阶段的形状不被压平。
  //   ⚠️ **摘要那一腿随整理一起挪到了下一拍**（`postTurnWork`）：本轮整理还没发生，摘要不存在；
  //   这里不假装「没有摘要」，也不留一条空记录。
  let expectationRecord: ExpectationRecordReading | null = null;
  try {
    if (!expectationCharterMode) {
      expectationRecord = recordExpectations({
        texts: reply.text.trim() === '' ? [] : [{ text: reply.text, source: '原话' as const }],
        at: expectationAt,
        // 〔B-38〕同一轮里「这个人」只有一份：人格轴取**本轮开始时**的断面（与回合开始那次判兑现同一份）。
        axes: expectationAxesOf(),
      });
    }
  } catch (error) {
    expectationGap = `${expectationGap === null ? '' : `${expectationGap}；`}期待链（回合结束）失败：${error instanceof Error ? error.message : String(error)}`;
  }
  return { ...args.state, expectationGap, messages, refusalNotice, reply, turnEndWrite, windowHistoryAfter, windowReadings, closingDaypartKey, nowDaypartKey, postTurn, expectationRecord };
}

export type TurnRoundState6 = Awaited<ReturnType<typeof turnRoundFinishTurn>>;

/** 阶段 7／8：回合末断面：清交付 ＋ 追加窗口样本 ＋ 两层基线的第二道闸。 */
export async function turnRoundSnapshotAfter(args: { readonly state: TurnRoundState6 }) {
  let { baseBeforeView, delivery, pipeline, windowHistoryAfter } = args.state;
  const afterWithHistory: Snapshot = {
    ...clearDelivered(pipeline.after, delivery),
    character: { ...clearDelivered(pipeline.after, delivery).character, windowHistory: windowHistoryAfter.map((sample) => ({ roundIndex: sample.roundIndex, atEpochSeconds: sample.atEpochSeconds, values: { ...sample.values } })) },
  };
  // 〔R68／turn.post〕**成长与底色回写已随信念链挪到下一拍** ⇒ 这一轮不会成长：
  //   `affectionWrite` 恒 `null`（这一轮一个字都不写基座），成长轮那半条闸与回写搬进 `postTurnWork`
  //   （同一个 `applyBaseWriteback`／`writeBaseBack`／`assertBaseUnchanged`，不是第二套）。
  const affectionWrite: AffectionWriteBack | null = null;
  // 〔R62〕**两层分离的第二道闸（断面级）**：这一轮没成长 ⇒ 基线块一格都不许变
  //   （`character.affectionBase` 与 `initParams.affectionBase` 都比；当前值 `character.affection` 可以变）。
  assertSnapshotBaseUnchanged(baseBeforeView, baseBlocksOf(afterWithHistory as unknown as Record<string, unknown>), '回合末写盘前（抖动轮：基线一格不许变）');
  return { ...args.state, afterWithHistory, affectionWrite };
}

export type TurnRoundState7 = Awaited<ReturnType<typeof turnRoundSnapshotAfter>>;

/** 阶段 8／8：回合产物（`TurnRound`）的组装：读数块在 `ui-api-turn-readings.ts`。 */
export async function turnRoundRoundOut(args: { readonly state: TurnRoundState7 }) {
  let { body, delivery, pipeline, legacy, reasoningText, messages, refusalNotice, reply, postTurn, afterWithHistory, affectionWrite } = args.state;
  const readings = turnRoundReadings(args.state);
  return {
    /* 〔用户体验改进计划〕**当时**的判行读数（不是事后重判）：从 pipeline 内存结果搬出来，
     * 供 `/turn` 出口的采集口原样记录。缺 ⇒ 不出现这一格。 */
    ...(() => {
      const s5 = (pipeline.result.readings as unknown as { s5?: { value?: Record<string, unknown> } }).s5?.value;
      if (s5 === undefined) return {};
      return { judged: { act: s5['judgedAct'], force: s5['judgedForce'], certainty: s5['judgedCertainty'], emotion: s5['actEmotion'], actJudgedBy: s5['actJudgedBy'] } };
    })(),
    // `w-deliver`：本轮到此时应送达的那批——**与 CLI 打印同形**（`{at, text, memoryId}` 数组，按 `at` 升序）。
    pendingEvents: delivery.pendingEvents,
    pendingEventsNote: delivery.note,
    snapshot: afterWithHistory,
    // 〔R68〕**基座写回交给持久层**：这一格非空 ⇒ `postTurn` 在断面落盘之后把它写进顶层 `initParams.affectionBase`
    //   （既有块＋既有原子写 `writeInitParams`；写后逐位回读）。抖动轮／没升核 ⇒ `null`（一个字不写）。
    initParamsBase: affectionWrite,
    // 〔R109〕13 轴回写交给持久层（与底色同一轮、同一个 `initParams` 块；抖动轮 ⇒ 这一格是 `null`）。
    // 〔turn.post〕成长挪到下一拍 ⇒ 这一轮恒 `null`；真回写在 `postTurnWork` 里（同一个 `writeAxesBack`）。
    initParamsAxes: null,
    /** 〔turn.post〕本轮排给**后台泵**的整理（`null`＝不在时段边界上）；入口据此 `startBackgroundPostTurn`。 */
    postTurn,
    reply: { text: reply.text, refusal: reply.refusal, used: reply.used, gaps: reply.gaps },
    ...(refusalNotice === null ? {} : { refusalNotice }),
    // 〔R99〕连发：逐条呈现用的那一份（长度＝模型分的条数，≤`MULTI_MESSAGE_MAX`；空回复 ⇒ `[]`）。
    messages,

    // 这句话**谁出的**：默认＝新链（`runPipeline` 的读数 → 一次模型调用）；旧链只在 `body.legacyTurn` 下出。
    replySource: legacy === undefined ? 'pipeline:composeReplyFromReadings' : 'legacy:runTurn',
    // 〔memory-v2·R6〕思维链（只给落 `角色[分析]` 行用；空串＝没收到）。
    reasoningText,
    readings,
  };
}
