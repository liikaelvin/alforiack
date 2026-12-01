/**
 * core/memory/daypart-close-topic-line.ts —— 〔H278·dctl〕**时段收尾整理的话题线入口**（接线件）
 *
 * ## 为什么单独一件
 * H277 的 `daypart-close-tidy.ts` 有自己的自检断言「本件只 import 两件纯函数」（`h277-daypart-close-check` T9），
 * 而 H278 要在同一个入口上把话题归并换成云端三选一。为避免改动既有判据（既有自检结果与改前一致），
 * 把 H278 的接线放在本件：**排队复用 `daypart-close-tidy.ts` 的 `buildTidyQueue`（pending 在前、同 id 去重），
 * 归并整段交给 `topic-agent.ts` 的 `mergeTopicLines`**。文件头只做组合，不做判定。
 *
 * ## 〔H303·tidy〕v9 入口已被取代
 * 本件的 `tidyDaypartTopicLines`（v9：一个段 → 一个动作 → 话题线 `ts:`）**不再是产品路径**：v19 整理链
 * 落在 `daypart-close-tidy.ts:tidyDaypartSegments`（一个段 → 若干摘要 → 桩 `F01-P1…` or 未成条池）。
 * 本件保留并标 `deprecated`，只为回退（既有自检 h278 的 T11 仍按 v9 形状验它）。
 *
 * ## 形状（H278 简报逐字）
 * ```
 * 天 → 时段（H274）→ 对话段（H272/H274 事件，提事开／兑现关）
 *                        ↓ 云端：先读话题库 → 三选一（merge／new／drop）＋ 写摘要
 *                   话题线（一条线 ＝ 一串摘要）
 * ```
 * 「主旨」这一层**取消**：摘要就是话题线上的 entry。**不做任何字面相似度计算**（θ 已 deprecated）。
 *
 * ## 触发与纪律
 * - 触发判定仍是 `shouldTidyAtDaypartEnd`（跨时段＋空闲 ≥15 分钟＋该时段 ≥3 轮），本件不改判据；
 * - **每轮零云端不变**：只有「时段收尾整理」这一步调模型，`askTopicModel` 由调用方注入（网络与密钥都在调用方）；
 * - 校验不过带具体错误重下（≤2 次）；仍不过 ⇒ 片段进 `pending`，下一个时段带进 queue 再来；
 * - 纯组合：不读时钟／环境／文件／随机；入参不动，返回冻结新对象；注入缺失即抛（不兜底）。
 */

import type { DaypartName } from '../subconscious/daypart.js';
import type { PosTable } from './fact-check.js';
import {
  buildTidyQueue,
  type PendingFragment,
  type TidyEvent,
} from './daypart-close-tidy.js';
import {
  mergeTopicLines,
  type AskTopicModel,
  type TopicLine,
  type TopicSegmentReading,
} from './topic-agent.js';

function fail(message: string): never {
  throw new Error(`[memory] ${message}`);
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

function requireText(value: unknown, where: string): string {
  if (typeof value !== 'string' || value.length === 0) fail(`${where} 须为非空串：${JSON.stringify(value)}`);
  return value;
}

function requireTime(value: unknown, where: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) fail(`${where} 须为有限数（epoch 毫秒）：${JSON.stringify(value)}`);
  return value;
}

function requirePosTable(value: PosTable | undefined): PosTable {
  if (value === null || typeof value !== 'object' || typeof value.get !== 'function' || typeof value.keys !== 'function') {
    fail(`缺注入 posOf（事实校验的词性表，由调用方注入）：${JSON.stringify(value)}`);
  }
  return value;
}

/** 时段收尾（话题线路径）入参。 */
export interface TidyTopicDaypartRequest {
  readonly dayKey: string;
  readonly daypart: DaypartName;
  /** 本次收尾的时刻（epoch 毫秒；`at` 与 pending 的 since 都用它，本件不读时钟）。 */
  readonly now: number;
  /** 上次没归并成的片段（跨时段累积；本件只吃 `tidiedAt === null` 的）。 */
  readonly pendingFragments?: readonly PendingFragment[];
  /** 本时段的对话段（事件）；与 pending 同 id 去重，保留本条。 */
  readonly events: readonly TidyEvent[];
  /** 现有话题线（本件只追加，不改历史 entry／nameHistory）。 */
  readonly lines?: readonly TopicLine[];
  /** 云端调用注入（一次一个对话段；网络与密钥都在调用方）。 */
  readonly askTopicModel: AskTopicModel;
  /** 词性表（`topicPosOf`；事实校验按它判专名与宾语）。 */
  readonly posOf: PosTable;
}

/** 时段收尾（话题线路径）的执行读数。 */
export interface TidyTopicDaypartResult {
  readonly dayKey: string;
  readonly daypart: DaypartName;
  readonly closedAt: number;
  /** 归并后的整条话题线（含改名留痕）。 */
  readonly lines: readonly TopicLine[];
  readonly readings: readonly TopicSegmentReading[];
  /** 仍未归并的片段（带进下一个时段；`tidiedAt` 全为 `null`）。 */
  readonly pending: readonly PendingFragment[];
  readonly dropped: readonly TopicSegmentReading[];
  readonly counts: {
    readonly merged: number;
    readonly created: number;
    readonly dropped: number;
    readonly pending: number;
    readonly alreadyMerged: number;
    readonly retried: number;
    readonly attempts: number;
  };
  /** 上次 pending 里**这次被一起归并**的 eventId。 */
  readonly pendingMerged: readonly string[];
  readonly alreadyTidied: number;
}

/**
 * **时段收尾整理（话题线路径）**：取料 → 逐段调云端 → 结构化校验 → 落库话题线／pending。
 *
 * 与 `tidyDaypartNow`（H277 逐事件主旨路径）的区别：
 * - 云端一次看**整条对话段**（≤6 句，超长首 2 末 2），自己决定 merge／new／drop，并**先读话题库**；
 * - 本地不生成主旨、不做字面相似度；摘要就是线上的 entry；
 * - 名字可迭代，改名留痕（`nameHistory` 只追加）。
 */
/**
 * @deprecated〔H303〕v9 入口（一个段 → 一个动作 → 话题线 `ts:`），已被 `daypart-close-tidy.ts:tidyDaypartSegments`
 * （v19：一个段 → 若干摘要 → 桩 or 未成条池）取代；产品不再调用，保留只为回退。
 */
export async function tidyDaypartTopicLines(request: TidyTopicDaypartRequest): Promise<TidyTopicDaypartResult> {
  if (!isRecord(request)) fail(`tidyDaypartTopicLines 入参须为对象：${JSON.stringify(request)}`);
  const dayKey = requireText(request.dayKey, 'tidyDaypartTopicLines.dayKey');
  const daypart = requireText(request.daypart, 'tidyDaypartTopicLines.daypart') as DaypartName;
  const now = requireTime(request.now, 'tidyDaypartTopicLines.now');
  if (typeof request.askTopicModel !== 'function') {
    fail(`缺注入 askTopicModel（云端调用由调用方注入；本地不兜底、不算相似度）：${JSON.stringify(request.askTopicModel)}`);
  }
  const posOf = requirePosTable(request.posOf);
  if (!Array.isArray(request.events)) fail(`tidyDaypartTopicLines.events 须为数组：${JSON.stringify(request.events)}`);

  const built = buildTidyQueue({ now, events: request.events, pendingFragments: request.pendingFragments });
  const byId = new Map(built.queue.map((item) => [item.eventId, item]));

  const merged = await mergeTopicLines({
    lines: request.lines,
    segments: built.queue.map((item) => Object.freeze({
      eventId: item.eventId,
      daypartKey: item.daypartKey,
      sentences: item.sentences,
      at: now,
    })),
    now,
    askModel: request.askTopicModel,
    posOf,
  });

  const pendingOut = merged.pending.map((segment) => Object.freeze({
    eventId: segment.eventId,
    daypartKey: segment.daypartKey,
    sentences: segment.sentences,
    since: byId.get(segment.eventId)?.since ?? now,
    tidiedAt: null,
    lastError: segment.lastError,
  }));

  const pendingMerged = merged.readings
    .filter((reading) => reading.status !== 'pending' && reading.status !== 'alreadyMerged'
      && (byId.get(reading.eventId)?.fromPending ?? false))
    .map((reading) => reading.eventId);

  return Object.freeze({
    dayKey,
    daypart,
    closedAt: now,
    lines: merged.lines,
    readings: merged.readings,
    pending: Object.freeze(pendingOut),
    dropped: merged.dropped,
    counts: merged.counts,
    pendingMerged: Object.freeze(pendingMerged),
    alreadyTidied: built.alreadyTidied.length,
  });
}
