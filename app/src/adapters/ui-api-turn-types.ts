/**
 * `ui-api-turn-types.ts` —— **回合的数据形状**（`/turn` 的请求体、产物、整理排期载荷）。
 *
 * 只有类型与编译期契约断言，不含运行时逻辑。
 */

// 〔契约〕前后端唯一契约（`t-mx1p6yga-7rcpbx` 第 2 步）：`/turn` 的请求形状从这里取。
import type { TurnRequestBody } from '../core/ui-contract.js';
import { type MessageIdSource, type UserWho } from './user-said.js';
import { type Snapshot } from '../core/snapshot.js';
import { startBackgroundPostTurn } from './ui-api-wired.js';
import { baseBlocksOf } from '../core/numeric/base-layer.js';
import type { SnapshotBaseBlocks } from '../types/base-layer.js';
import { writeBaseBack } from './base-writeback.js';
import { writeAxesBack } from './axis-writeback.js';
import type { AxisWriteBack } from './creed-induction-wire.js';
// 〔R60〕**两条缺口链的接线点**（都在本入口，次序写在这里，别的层不各接一份）：
//   ① 信念链：整理链（R58 已接的 `closeDaypartOnBoundary`）成功之后，对**本时段整理出来的条目**跑
//      征兆 → 推荐 → 选举 → 立住 → 升核心 → 成长（`creed-induction-wire.ts`，判据与算式一行未改）；
//   ② 期待链：回合**开始**判兑现并算渴望（驱动值送进 s7 的 `driverValues`）、回合**结束**把她的话与
//      本轮整理出来的摘要识别成期待（`expectation-wire.ts`）。
import { runCreedInduction, type AffectionWriteBack } from './creed-induction-wire.js';
import { daypartKeyOf } from '../core/subconscious/daypart.js';
import { MULTI_MESSAGE_MAX } from '../core/multi-message.js';

import { postTurnWork } from './ui-api-post-turn.js';

/** `/turn` 那一轮**模块交回的数据**（＝落 `app/runtime/cache/turn.json` 的条目 `data`；全部 JSON 可存）。 */
export interface TurnBundleData {
  /** `T3`：这条用户消息的**唯一 id**（同一 id 的第二条请求不再跑一轮）。 */
  readonly messageId: string;
  /** `T3`：这句话**谁说的**（小抄：用户＝`{speaker:'user', kind:'user'}`）。 */
  readonly who: UserWho;
  /** `T3`：id 是调用方带的（`body`）还是入口造的（`minted`）。 */
  readonly messageIdSource: MessageIdSource;
  readonly reply: { readonly text: string; readonly refusal: boolean; readonly used: readonly string[]; readonly gaps: readonly string[] };
  /**
   * 〔用户体验改进计划〕这一轮**当时**的判行读数（七行为／力度／确定性／表达情绪 ＋ 谁判的）。
   * 由 `runTurnRound` 从 `pipeline.result.readings.s5.value` 搬出来——**记录当时的判断**，
   * 不是训练时重判（重判是同一个模型再猜一遍，标签会被污染）。
   */
  readonly judged?: {
    readonly act?: unknown;
    readonly force?: unknown;
    readonly certainty?: unknown;
    readonly emotion?: unknown;
    readonly actJudgedBy?: unknown;
  };
  /** 〔⑤〕供应商拦截归入次元壁：她的台词为空，这一格是给页面画的系统提示（不是她的话）。 */
  readonly refusalNotice?: string;
  /**
   * 〔R99〕**连发拆出来的几条**（逐条呈现用）：条数由模型定（模型写了几段 `[[msg]]` 就是几条），
   * 代码不按长度切；≤ `MULTI_MESSAGE_MAX`（超出把末尾并进最后一条）；空回复 ⇒ `[]`。
   * `reply.text` 是这几条用换行相接的同一段话（记号已不在正文里）⇒ 一轮只算一次 turn。
   */
  readonly messages: readonly string[];
  readonly replySource: string;
  /**
   * 〔memory-v2·R6〕本轮收到的**思维链全文**（`delta.reasoning_content`）。
   * - 只用于落 `角色[分析]` 行（§9.1），**不进台词、不给页面、不进提示词**（§10.6）；
   * - 空串 ⇒ 这一轮没收到（调用方落 `角色[分析]（缺）` 并记 gap，§9.3）；
   * - 旧缓存里没有这一格 ⇒ 读作空串（不编）。
   */
  readonly reasoningText?: string;
  readonly pendingEvents: readonly { readonly at: number; readonly text: string; readonly memoryId: string | null }[];
  readonly pendingEventsNote: string;
  /** 本轮**之后**的断面（已盖交付／结算状态）。**写盘归入口的持久层**，模块自己不碰盘。 */
  readonly snapshot: Snapshot;
  /**
   * 〔R68〕**底色回写**（`null` ＝这一轮核心集没变／基座没给 ⇒ 一格不写）。
   * 非空 ⇒ 持久层在断面落盘之后调 `base-writeback.ts:writeBaseBack`，写进顶层 `initParams.affectionBase`。
   */
  readonly initParamsBase: AffectionWriteBack | null;
  /**
   * 〔R109〕**13 轴回写**（`null` ＝这一轮核心集没变／初始值没给 ⇒ 一格不写）。
   * 非空 ⇒ 持久层在断面落盘之后调 `axis-writeback.ts:writeAxesBack`，写进顶层 `initParams.axisValues`
   * （**初始值 `axes` 一个字不动**）。
   */
  readonly initParamsAxes: AxisWriteBack | null;
  /** 响应里的 `readings` 块（旧链对照时的 `sections/world/window` 也在里面）。 */
  readonly readings: Readonly<Record<string, unknown>>;
  /**
   * 〔turn.post〕**这一轮排给「下一拍」的整理**（`null` ＝这一轮不在时段边界上，没东西可排）。
   * 整理（时段收尾＋整理后信念链）不在本轮等待路径上：入口把它交 `startBackgroundPostTurn`（后台队列＋setImmediate），
   * 由**下一次 `/turn`** 开跑前那一拍（`enqueue('turn.post')` ＋ 单独一次 `pump()`）处理。
   * 载荷必须**可 JSON 序列化**（它要进信号 `payload` 与片区）。
   */
  readonly postTurn: TurnPostPlan | null;
}

/**
 * 〔turn.post〕**一次整理的排期载荷**（纯数据；`runTurnRound` 排、`postTurnWork` 用）。
 *
 * 为什么要序列化整份：整理那一拍是**另一条信号**、另一个请求里的 pump —— `runTurnRound` 的闭包活不到那时，
 * 所以「上一段是哪一段、上一轮几时、模型预算多长、成长要的那几格参数」必须随载荷带走（不重读、不猜）。
 */
export interface TurnPostPlan {
  /** 载荷类型（`matches` 只认自己那一条；将来加别的「回合之后」活计也不会串）。 */
  readonly kind: 'daypart-tidy';
  /** 排期时刻（epoch 秒＝本轮的 `roundAt`；只作读数，不参与判据）。 */
  readonly scheduledAt: number;
  /**
   * 宿主给这一轮的长度预算（秒）＝`deadlineEpochSeconds − roundAt`。
   * 整理那一拍的模型调用用它换算成**那一拍的绝对截止时刻**（`now + budgetSeconds`）——
   * **不新造数值**，只是把宿主给的同一条预算接到新的「现在」上（原样的绝对时刻到下一拍已经过期）。
   */
  readonly budgetSeconds: number;
  /** 本轮的时刻（epoch 秒；与整理触发点同一个钟口径）。 */
  readonly atEpochSeconds: number;
  /** 要收尾的那一段的时段键（`daypartKeyOf`）。 */
  readonly closingDaypartKey: string;
  /** 本轮落在的时段键（读数：两键不同才叫跨段）。 */
  readonly nowDaypartKey: string;
  /** 上一段最后一次对话的时刻（epoch 毫秒；整理链的空闲判据用）。 */
  readonly lastTurnAtMilliseconds: number;
  /** 上一段的轮数（整理链的 minTurns 判据用）。 */
  readonly daypartTurns: number;
  /** 本轮 s5 的推动量（信念链的输入；缺 ⇒ 只判表态／对方强情绪）。 */
  readonly pushes: CreedPushes;
  /** 信念链要的初始化那几格（断面 `initParams`；读不到 ⇒ `null`，信念链按缺项走）。 */
  readonly initParams: {
    readonly affectionBase: CreedAffectionBase;
    readonly axes: CreedInitAxes;
    readonly axisValues?: CreedAxisValues;
  } | null;
  /** 回合开始时断面里的基座块（`baseBlocksOf`）：整理那一拍写盘前要拿它再对一次账（R68 的同一道闸）。 */
  readonly baseBefore: SnapshotBaseBlocks | null;
}

type CreedInput = Parameters<typeof runCreedInduction>[0];
export type CreedPushes = CreedInput['pushes'];
export type CreedAffectionBase = NonNullable<CreedInput['affectionBase']>;
export type CreedInitAxes = NonNullable<CreedInput['initAxes']>;
export type CreedAxisValues = NonNullable<CreedInput['axisValues']>;

/** `/turn` 那一轮**该算的东西**（不含 `messageId`／`who`：那三样是「哪一条消息」的身份，归入口）。 */
export type TurnRound = Omit<TurnBundleData, 'messageId' | 'who' | 'messageIdSource'>;

/** 请求体里 `/turn` 认的键（其余键不参与本轮）。 */
export type TurnBodyInput = {
  readonly sentence?: unknown;
  readonly deadlineEpochSeconds?: unknown;
  readonly world?: unknown;
  readonly window?: unknown;
  readonly pipeline?: unknown;
  readonly legacyTurn?: unknown;
  /** 〔契约〕这句是谁说的（`user` 缺省／`teacher`＝门铃推回的成品；见 `core/ui-contract.ts:TurnRequestBody`）。 */
  readonly from?: unknown;
  /** 〔④ 编辑／重生成／继续〕三个可选项；给一个就按那个动作重跑（见 `core/conversation-edit.ts`）。 */
  readonly editOf?: unknown;
  readonly regenerateOf?: unknown;
  readonly continueOf?: unknown;
} | null;

// 〔契约〕`core/ui-contract.ts:TurnRequestBody` 里每一格，这里都认（编译期查：漏一格就报型）。
// 只在类型层断言，不产生运行时代码、不改行为。
type TurnBodyObject = NonNullable<TurnBodyInput>;
type _TurnBodyAcceptsContract = TurnBodyObject extends Partial<Record<keyof TurnRequestBody, unknown>> ? true : never;
const _turnBodyContractOk: _TurnBodyAcceptsContract = true;

/** `runTurnRound` 的入参（原来写在函数签名里的匿名类型；拆段后提成模块级，形状一字未改）。 */
export interface TurnRoundInput {
  /** 用户（或世界／老师）这一轮说的那句话。 */
  readonly sentence: string;
  /** 宿主给的绝对截止时刻（epoch 秒；本层不发明预算）。 */
  readonly deadlineEpochSeconds: number;
  /** `/turn` 的请求体（世界消息那条路是 `null`）。 */
  readonly body: TurnBodyInput;
  /** 这一轮的时刻（epoch 秒；只从触发器来，#67）。 */
  readonly roundAt: number;
  /** 这句是门铃推回来的成品（她去请教的那位说的），不是用户说的。 */
  readonly fromTeacher?: boolean;
}

/** 〔提示词分层·可观测〕分层读数（阶段 4 产、阶段 5 回填、读数块照抄；提成模块级类型只为跨文件）。 */
export type PromptLayersReading = {
    readonly flag: string;
    readonly applied: boolean;
    readonly blocks: number;
    readonly stableHash: string;
    readonly gaps: readonly string[];
    readonly systemChars: number;
    readonly systemSha256: string;
    /** 进程实例指纹（同一进程内不变；多开/旧进程占端口时用来对账）。 */
    readonly instance: string;
    /** 这个进程的 cwd 与入口文件（判断「跑的是哪份 dist、哪个运行目录」）。 */
    readonly cwd: string;
    readonly entry: string | null;
    /** `PRODUCT_LAYERS_V1` 的**原始值**（带空白/CR 时这里看得见）。 */
    readonly flagRaw: string;
    /** 分层上下文（状态/动作/涌现）的字数：system 与 context 已拆开，这里给可核对的量。 */
    readonly contextChars?: number;
    /** 分段标记：entry → layer-built／layer-failed → reply-sent → reply-done（定位「卡在哪一步」）。 */
    readonly marks: readonly string[];
    /** 分层构建失败时的原文（不静默）。 */
    readonly error?: string;
    readonly inputTokens?: number;
    readonly outputTokens?: number;
    readonly cacheReadInputTokens?: number;
  };
