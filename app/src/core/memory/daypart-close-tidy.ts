/**
 * core/memory/daypart-close-tidy.ts —— 〔H277·dc〕**时段收尾整理**（判一次 → 整理一次）
 *
 * ## 口径（所有者裁定，H277 简报逐字）
 * 「就看时段：一天之内切开的那几个情景段。每个时段结束的时候判断一次要不要整理碎片。
 *  条件：上一次对话发生在 15 分钟前（保证空闲），已经发生了连续多轮对话，就整理。
 *  对话零星或者空闲，就等到和下一次对话一起。」
 *
 * 触发条件（**三条同时满足**才整理）：
 * ```
 * ① 时段已结束    now 落在下一个时段（H274 `daypartKeyOf`：dayKey 相同且时段不同，或已跨逻辑日）
 * ② 已空闲        now − lastTurnAt ≥ idleMs（默认 15 分钟）
 * ③ 连续多轮      该时段内的对话轮数 ≥ minTurns（默认 3；团队构造·可调，见 `app/data/daypart-close.json`）
 * ```
 * 不满足时：零星 ⇒ **不整理**，标记 pending 等下一次对话结束后连它一起整理；无新对话／空闲 ⇒ 不整理。
 *
 * ## 判与做分开
 * - `shouldTidyAtDaypartEnd`：**纯判定**，只回布尔与可读理由（理由里带真实分钟数／轮数），不碰事件、不调模型；
 * - `tidyDaypartNow`：**执行**，`askModel` 由调用方注入（本件不自己发请求），**一次调用只处理 1 个事件**；
 *   某个事件失败 ⇒ 该片段标 `themePending`、带进 `pending` 等下次，**不用规则版顶**。
 *
 * ## 主线（不是睡眠结算）
 * H276 的「睡眠结算时批量整理」在**本树里不存在**（`grep -n "tidy\|整理碎片" app/src/core/subconscious/sleep-*.ts`
 * 0 命中；`settleSleep` 只做清理／事件点／话题合并，不碰主旨）。本件因此不新增批量入口，只给时段收尾这一个口；
 * `app/scripts/h277-daypart-close-check.mjs` 的 **T9 反向断言**盯着这一点：睡眠结算链里一旦出现主旨／碎片整理调用即红。
 *
 * ## 提示词要点（照 H276）
 * 主旨只写「发生了什么」，不许评价关系／讲道理／补上下文；话题从给定列表选或写 `new`；只回一行 JSON。
 * 请求必带 `thinking:{type:'disabled'}` 与 `max_tokens ≥ 300`（`TIDY_MAX_TOKENS`）。
 *
 * ## 事实校验（〔H284〕换判据）
 * 调用 `fact-check.ts:checkFactFaithfulness`（**只查事实**：数字与时间／专名与实体／动作对象；
 * 同义替换、概括、抽象、换说法一律放行）。旧判据 `theme-of-event.ts:checkThemeFaithfulness`
 * （逐内容词二元组重叠 ≥0.5）已 `deprecated`，本件不再调用。
 * 不过 ⇒ 该事件标 `rejected`、**保留原文**（`rejectedFragments`），不静默丢、也不重试到天荒地老。
 *
 * ## 纪律
 * 纯函数：不读时钟／环境／文件／随机，不发请求；入参不动，返回冻结新对象。注入缺失／形状不对一律抛（不兜底）。
 *
 * ## 〔H303·tidy〕时段收尾整理改接 v19 整理链（本件末尾 `tidyDaypartSegments`）
 * 上面这一套（`tidyDaypartNow`／`buildTidyPrompt`／`parseTidyReply`／主旨＋`dc:` 话题）是 H277 的**旧形状**，
 * **已被 v19 取代**：现在一个时段收尾时逐段调用 `topic-agent.ts:tidySegment`，一个段出若干条摘要，
 * 每条各自落桩（`F01-P1…`）或落进未成条池；主旨与 `dc:` 话题不再产出。
 * 旧的 `tidyDaypartNow` 保留并在 JSDoc 上标 `deprecated`，只为回退（既有自检 h277 的 59 条仍按老形状验它）。
 *
 * 接线取用方式：`topic-agent.ts` 在本件里用 `import()`（类型用 `typeof import()`）取用，**不新增静态 import**——
 * 本件 T9 判据钉住「静态 import 恰好三件纯函数（daypart／theme-of-event／fact-check）」，而
 * 「既有自检结果与改前一致」是同一条纪律（先例：H278 把话题线接线放进 `daypart-close-topic-line.ts`）。
 *
 * ## 〔H308·vote〕逐段整理改为「多跑取多数」（本件末尾 `tidyDaypartSegments` 内部）
 * H307 实测同一段三跑落桩一致率只有 60.0%（4 个不一致群 3 个换面）⇒ 所有者裁定选多数投票。
 * 现在逐段 **跑 N 次**（缺省 3，`app/data/tidy-vote.json` 可调）→ `tidy-vote.ts:voteTidy` 按句群区间取多数：
 * 定下来的群按「多数那一跑」的摘要落桩／未成条池；打平（含 1-1-1）或有效跑 <2 的群**不落桩**，
 * 进**待定池**（`topic-agent.ts:appendTidyPending`）等人看。〔该口径已被 H312 取代：见下〕
 * `tidy-vote.ts` 同样用 `import()` 取用，不新增静态 import。
 *
 * ## 〔H310·wire〕三件事（本件末尾 `tidyDaypartSegments`）
 * 1. **投票确实在产品路径上**（H308 已接，本单只是确认并补两处口径）：调用链＝本件 `tidyDaypartSegments`
 *    → `topic-agent.ts:tidySegment` × `runs` → `tidy-vote.ts:voteTidy` → `topic-agent.ts:applyTidySegment`
 *    （桩／未成条池）＋ `appendTidyPending`（待定池；H312 起改 `appendTooGeneric`＝太泛池）。证据：`_tmp/h310/vote-wired.md`。
 * 2. **参数一律从数据件读**：`voteMod.loadTidyVoteParams()` 读 `app/data/tidy-vote.json`（runs／retriesPerRun／
 *    summaryMaxChars／maxTokens／reasoningEffort／temperature／unpeggedTtlMs），再分发给 `tidySegment` 与 DDL；
 *    代码里不再写死这些数（常量只作缺省快照，由 `h308-tidy-vote-check.mjs` T1 逐项比对）。
 * 3. **未成条池 1 小时 DDL 真删**：整理开始时先跑 `unpegged-expiry.ts:expireUnpegged`（`at + unpeggedTtlMs <= now`
 *    ⇒ 从池里移除，不是打标记），删掉的 id 记进读数 `unpeggedExpiry.droppedIds`。
 *    **未接的一处如实登记**：`settleSleep`（`core/subconscious/sleep-settle.ts`）持有的是潜意识库 `Store`，
 *    里面没有 tidy 库（tidy 库全树只在 `tidyDaypartSegments` 内部存活、无持久化）⇒「睡眠结算时也跑一次」目前
 *    **没有可落的调用点**；本单未编造调用，见 `_tmp/h310/ddl.md` §未接线与原因。
 *
 * ## 〔H312·generic〕待定池 → 太泛池＋ties 参与定档（本件末尾 `tidyDaypartSegments`）
 * 所有者裁定逐字「哪里都接不上，不就说明这个记忆太泛化了吗」「接不上就是太泛」「泛化程度决定 DDL」。
 * 1. **三跑打平／接不上任何桩 ⇒ 判「太泛」**：不再进「待定池」等人看，进**太泛池**（`tooGenericPool`），
 *    按遗忘最短档 1 小时 DDL 到期真删。**不兜底落桩、不标 low confidence、不设复投**；池内保留三跑原始票供核查，
 *    票不参与检索、不影响桩。落库口由 `appendTidyPending` 改名/改语义为 `appendTooGeneric`（`topic-agent.ts`）。
 * 2. **DDL 一次跑两个池**：`unpegged-expiry.ts:expireGenericPools(store, now, unpeggedTtlMs, tooGenericTtlMs)`
 *    —— 未成条池按 `at + unpeggedTtlMs`、太泛池按各自 `expireAt`，两边都**真删**。
 * 3. **参数进数据件**：`tooGenericTtlMs`（缺省 3600000）在 `app/data/tidy-vote.json:params`，
 *    定档表在 `app/data/forget-ddl.json`（`forget-ddl.ts:forgetDdlOf` 用 ties 算 DDL）。
 */

import { daypartKeyOf, type DaypartName } from '../subconscious/daypart.js';
import {
  checkFactFaithfulness,
  type FactFaithfulness,
  type FactFinding,
  type PosTable,
} from './fact-check.js';
import {
  themeContextOf,
  type EventSentence,
  type ThemeContext,
} from './theme-of-event.js';
// 〔memory-v2·R4 前置〕遗忘 TTL 的取料口（`app/data/forget-ttl.json`；值从 tidy-vote 搬来，一个没改）。
import { loadForgetTtlParams } from './forget-ttl.js';
// 〔memory-v2·R4〕整理链的模型调用参数（原来是 tidy-vote 的参数，投票机退役后搬到这里，值没变）。
import { loadTidyParams, type TidyParams } from './tidy-params.js';

function fail(message: string): never {
  throw new Error(`[memory] ${message}`);
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const MINUTE_MS = 60 * 1000;

// ─────────────────────────────────────────────────────────────────────────────
// 参数（与 `app/data/daypart-close.json` 同值；`h277-daypart-close-check` T1 逐项比对）
// ─────────────────────────────────────────────────────────────────────────────

/** 数据件路径（只作指针；本件不读文件）。 */
export const DAYPART_CLOSE_PARAMS_PATH = 'app/data/daypart-close.json';
/**
 * ③ 连续多轮的下限——**已废止，不再被读**（〔双泵·口径 2026-11〕）。
 *
 * 所有者口径逐字：「整理与对话异步 ⇒『等空闲』没有意义」；整理的触发前提只剩两条：
 * ① 跨时段 ② 该段有内容。所以下面两个常量与 `app/data/daypart-close.json` 里的
 * `minTurns`／`idleMs` **都不再参与判定**（数据件与其键保留，只为不破坏既有读数脚本与数据件形状；
 * 代码这一侧已无读取点——`shouldTidyAtDaypartEnd` 不再看它们）。
 */
export const DAYPART_CLOSE_MIN_TURNS = 3;
/** ② 空闲下限：15 分钟（毫秒）——**已废止，不再被读**（理由同上一条）。 */
export const DAYPART_CLOSE_IDLE_MS = 15 * MINUTE_MS;
/** 提示词版本（读数挂载点）。 */
export const TIDY_PROMPT_VERSION = 'h277-v2';
/** 模型调用上限（简报硬要求 ≥300）。 */
export const TIDY_MAX_TOKENS = 400;
/** 采样温度。 */
export const TIDY_TEMPERATURE = 0;
/** 思考链开关（简报硬要求必带）。 */
export const TIDY_THINKING = Object.freeze({ type: 'disabled' as const });
/** 主旨字数上限（只作读数，不丢内容）。 */
export const TIDY_THEME_MAX_CHARS = 25;

// ─────────────────────────────────────────────────────────────────────────────
// ① 判定：要不要整理（纯函数）
// ─────────────────────────────────────────────────────────────────────────────

/**
 * 判定入参。`now`／`lastTurnAt` 是 **epoch 毫秒**。
 *
 * 〔双泵·口径 2026-11〕改后只剩两条前提：**① 跨时段 ② 该段有内容**。
 * `minTurns`／`idleMs` **仍在入参里**（既有调用方照旧传，编译不改），但**不再被读**——
 * 「等空闲」在「整理与对话异步」之后没有意义（所有者口径）。
 */
export interface ShouldTidyRequest {
  readonly now: number;
  readonly lastTurnAt: number;
  /** 该时段内的对话轮数（调用方数；本件不猜）。**这就是「有没有内容」的判据**（≥1 即算有内容）。 */
  readonly daypartTurns: number;
  /** **已废止，不再被读**：连续的轮数下限（旧第三条门控）。留着只为既有调用方不必改。 */
  readonly minTurns?: number;
  /** **已废止，不再被读**：空闲下限（毫秒，旧第二条门控）。留着只为既有调用方不必改。 */
  readonly idleMs?: number;
  /** 时区偏移（UTC+8；与 H274 同一份）。 */
  readonly utcOffsetHours?: number;
}

/**
 * 判定读数：布尔 ＋ 可读理由 ＋ **两条**判据各自的过／不过。
 *
 * ⚠️ `idleMs`／`minTurns`／`idleLimitMs`／`idleOk`／`turnsOk` 几格是**旧读数的形状保留**，
 * 现在不再参与判定：`idleOk` 恒 `true`（没有这条门控）、`turnsOk` ≡ `contentOk`、`minTurns` 恒 `1`。
 * 新读新写的代码请读 `crossed`／`contentOk`／`tidy`／`why`。
 */
export interface ShouldTidyReading {
  readonly tidy: boolean;
  /** 一句话理由（带真实时段键与轮数，可直接进报告／读数）。 */
  readonly why: string;
  readonly nowKey: string;
  readonly turnKey: string;
  readonly crossed: boolean;
  /** 〔双泵〕**② 该段有内容**：`daypartTurns >= 1`（没有可配置的下限——下限就是「有」与「没有」）。 */
  readonly contentOk: boolean;
  /** 该段观察到的空闲时长（毫秒；**只是读数**，不再是门控）。 */
  readonly idleMs: number;
  readonly daypartTurns: number;
  /** 恒 `1`（旧字段的形状保留；判定不再看它）。 */
  readonly minTurns: number;
  /** 恒 `0`（旧字段的形状保留；判定不再看它）。 */
  readonly idleLimitMs: number;
  readonly idleOk: boolean;
  readonly turnsOk: boolean;
  readonly checks: readonly string[];
}

/** 毫秒 → 读数里的「X 分钟／Y 分 Z 秒」。 */
function humanSpan(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  if (seconds === 0) return `${String(minutes)} 分钟`;
  return `${String(minutes)} 分 ${String(seconds)} 秒`;
}

function requireTime(value: unknown, where: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    fail(`${where} 须为有限数（epoch 毫秒）：${JSON.stringify(value)}`);
  }
  return value;
}

function requirePositiveInt(value: unknown, where: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
    fail(`${where} 须为非负整数：${JSON.stringify(value)}`);
  }
  return value;
}

/**
 * **判定**：跨时段 ＋ 该段有内容 ⇒ `tidy:true`（〔双泵·口径 2026-11〕两条）。
 *
 * 改前是三条（跨时段 ＋ 空闲 ≥ `idleMs` ＋ 轮数 ≥ `minTurns`）。所有者口径：
 * **整理与对话异步 ⇒「等空闲」没有意义**，那两条门控删掉；「有内容」由 `daypartTurns >= 1` 判
 * （没有可配置的下限，也不再看数据件的 `minTurns`／`idleMs`）。
 *
 * 只读时间戳与轮数；不看事件内容、不调模型、不写任何状态。
 */
export function shouldTidyAtDaypartEnd(request: ShouldTidyRequest): ShouldTidyReading {
  if (!isRecord(request)) fail(`shouldTidyAtDaypartEnd 入参须为对象：${JSON.stringify(request)}`);
  const now = requireTime(request.now, 'shouldTidyAtDaypartEnd.now');
  const lastTurnAt = requireTime(request.lastTurnAt, 'shouldTidyAtDaypartEnd.lastTurnAt');
  const daypartTurns = requirePositiveInt(request.daypartTurns, 'shouldTidyAtDaypartEnd.daypartTurns');
  if (lastTurnAt > now) fail(`shouldTidyAtDaypartEnd.lastTurnAt 晚于 now（时间倒流，不许猜）：${JSON.stringify({ now, lastTurnAt })}`);

  const seconds = (ms: number): number => Math.floor(ms / 1000);
  const nowKey = request.utcOffsetHours === undefined
    ? daypartKeyOf(seconds(now)).key
    : daypartKeyOf(seconds(now), request.utcOffsetHours).key;
  const turnKey = request.utcOffsetHours === undefined
    ? daypartKeyOf(seconds(lastTurnAt)).key
    : daypartKeyOf(seconds(lastTurnAt), request.utcOffsetHours).key;

  const idle = now - lastTurnAt;
  const crossed = nowKey !== turnKey;
  // ② 有内容：该时段至少有 1 轮对话。没有「≥N 轮」这种可配下限（旧 `minTurns` 已废止）。
  const contentOk = daypartTurns >= 1;
  const tidy = crossed && contentOk;

  const checks = Object.freeze([
    `① 跨时段：${crossed ? '是' : '否'}（${turnKey} → ${nowKey}）`,
    `② 该段有内容：${contentOk ? '是' : '否'}（${String(daypartTurns)} 轮${contentOk ? ' ≥ 1' : ' ＜ 1'}）`,
    `（读数，不参与判定）距上一轮 ${humanSpan(idle)}`,
  ]);

  const fails: string[] = [];
  if (!crossed) fails.push(`未跨时段（同段 ${nowKey}）`);
  if (!contentOk) fails.push(`该段无内容（${String(daypartTurns)} 轮：没有可整理的事件）`);

  const why = tidy
    ? `整理：已跨时段（${turnKey} → ${nowKey}）＋该段有内容（${String(daypartTurns)} 轮）`
    : `不整理：${fails.join('；')}`;

  return Object.freeze({
    tidy,
    why,
    nowKey,
    turnKey,
    crossed,
    contentOk,
    idleMs: idle,
    daypartTurns,
    minTurns: 1,
    idleLimitMs: 0,
    idleOk: true,
    turnsOk: contentOk,
    checks,
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// ② 执行：整理一个时段（注入 askModel，一次只处理 1 个事件）
// ─────────────────────────────────────────────────────────────────────────────

/** 待整理的一个事件（原文不截断：截断只影响喂给模型的上下文）。 */
export interface TidyEvent {
  readonly eventId: string;
  /** 归属时段键（H274 `dayKey#daypart`）。 */
  readonly daypartKey: string;
  readonly sentences: readonly EventSentence[];
}

/** 推迟累积的片段（跨时段带着走；`tidiedAt` 非空＝已整理，不再重复处理）。 */
export interface PendingFragment {
  readonly eventId: string;
  readonly daypartKey: string;
  readonly sentences: readonly EventSentence[];
  /** 进入 pending 的时刻（epoch 毫秒）。 */
  readonly since: number;
  /** 整理完成的时刻；`null`＝未整理。 */
  readonly tidiedAt: number | null;
  /** 上次失败的原因（`null`＝还没试过）。 */
  readonly lastError: string | null;
}

/** 一个话题（新话题以首条主旨命名；`dc:` 前缀与 `ts:`／`tp:`／`gt:` 分表共存）。 */
export interface TidyTopic {
  readonly id: string;
  readonly name: string;
  readonly themes: readonly string[];
  readonly hits: number;
  readonly firstAt: number;
  readonly lastAt: number;
}

/** 模型调用请求（**本件造请求、调用方执行**：网络与密钥都在调用方，本件不碰）。 */
export interface AskModelRequest {
  readonly eventId: string;
  readonly prompt: string;
  readonly promptVersion: string;
  readonly thinking: { readonly type: 'disabled' };
  readonly maxTokens: number;
  readonly temperature: number;
}

/** 模型调用注入（一次一个事件；返回模型原文，本件负责解析与校验）。 */
export type AskModel = (request: AskModelRequest) => Promise<string> | string;

/** 执行入参。 */
export interface TidyDaypartRequest {
  readonly dayKey: string;
  readonly daypart: DaypartName;
  /** 本次收尾的时刻（epoch 毫秒；`tidiedAt` 与话题时间都用它，本件不读时钟）。 */
  readonly now: number;
  /** 上次没整理成的片段（跨时段累积；本件只吃 `tidiedAt === null` 的）。 */
  readonly pendingFragments?: readonly PendingFragment[];
  /** 本时段的事件（与 pending 同 id 的去重，保留本条）。 */
  readonly events: readonly TidyEvent[];
  readonly topics?: readonly TidyTopic[];
  readonly askModel: AskModel;
  /** 词性表（`topicPosOf`；事实校验按它判专名与宾语，本件不新造词表）。 */
  readonly posOf: PosTable;
}

/** 单个事件的整理读数。 */
export interface TidyEventReading {
  readonly eventId: string;
  readonly fromPending: boolean;
  readonly status: 'tidied' | 'rejected' | 'themePending';
  readonly theme: string | null;
  readonly topic: string | null;
  readonly topicCreated: boolean;
  readonly faithfulness: FactFaithfulness | null;
  /** 不成功时的原因（`rejected`／`themePending`）。 */
  readonly reason: string | null;
  readonly error: string | null;
  readonly truncated: boolean;
  readonly sentenceCount: number;
  readonly textChars: number;
  readonly prompt: string;
  readonly rawReply: string | null;
}

/** 被编造校验拦下、保留原文的片段（不静默丢）。 */
export interface RejectedFragment {
  readonly eventId: string;
  readonly daypartKey: string;
  readonly theme: string;
  readonly offenders: readonly FactFinding[];
  readonly texts: readonly string[];
}

/** 一次时段收尾的执行读数。 */
export interface TidyDaypartResult {
  readonly dayKey: string;
  readonly daypart: DaypartName;
  readonly closedAt: number;
  readonly readings: readonly TidyEventReading[];
  readonly tidied: number;
  readonly rejected: number;
  readonly themePending: number;
  readonly alreadyTidied: number;
  /** 上次 pending 里**这次被一起整理**的 eventId（合并的读数额）。 */
  readonly pendingMerged: readonly string[];
  /** 仍未整理的片段（带进下一个时段；`tidiedAt` 全为 `null`）。 */
  readonly pending: readonly PendingFragment[];
  readonly rejectedFragments: readonly RejectedFragment[];
  readonly topics: readonly TidyTopic[];
}

function requireText(value: unknown, where: string): string {
  if (typeof value !== 'string' || value.length === 0) fail(`${where} 须为非空串：${JSON.stringify(value)}`);
  return value;
}

function requireSentences(value: unknown, where: string): readonly EventSentence[] {
  if (!Array.isArray(value)) fail(`${where} 须为数组：${JSON.stringify(value)}`);
  return value as readonly EventSentence[];
}

/**
 * 〔H323〕事件句子 → 切群／整理用的句子：**原样透传 `t`**（epoch 秒），缺省时不写这个键。
 *
 * 只挑 `text`／`speaker`／`t` 三格（与 `theme-of-event.ts:EventSentence`、`topic-agent.ts:TidySentence`
 * 同形；`id` 等事件抽取侧的字段不进这一层）。改前这里只拼 `speaker`／`text`，把上游带下来的 `t`
 * 丢在事件→整理的这一步，`splitClauses` 规则②（同人时间差 > 阈值才断）因此在产品链永不触发。
 */
export function tidySentenceOf(sentence: EventSentence): EventSentence {
  return Object.freeze({
    ...(sentence.speaker === undefined ? {} : { speaker: sentence.speaker }),
    ...(sentence.t === undefined ? {} : { t: sentence.t }),
    text: sentence.text,
  });
}

function requireAskModel(value: AskModel | undefined): AskModel {
  if (typeof value !== 'function') {
    fail(`缺注入 askModel（模型调用由调用方注入；本件不自造规则版顶替）：${JSON.stringify(value)}`);
  }
  return value;
}

function requirePosTable(value: PosTable | undefined): PosTable {
  if (value === null || typeof value !== 'object' || typeof value.get !== 'function' || typeof value.keys !== 'function') {
    fail(`缺注入 posOf（事实校验的词性表，由调用方注入）：${JSON.stringify(value)}`);
  }
  return value;
}

// ─────────────────────────────────────────────────────────────────────────────
// 〔v19 段链仍在用〕排队（`buildTidyQueue`）：pending 在前、同 id 去重、跨池合并。
//   —— 这段**没有**随 H277 旧链归档：`tidyDaypartSegments` 与 `daypart-close-topic-line` 都还在用它。
// ─────────────────────────────────────────────────────────────────────────────

export interface TidyQueueItem {
  readonly eventId: string;
  readonly daypartKey: string;
  readonly sentences: readonly EventSentence[];
  readonly fromPending: boolean;
  readonly since: number;
}

/** 排队读数：待整理顺序 ＋ 已整理（tidiedAt 非空）的 eventId。 */
export interface TidyQueue {
  readonly queue: readonly TidyQueueItem[];
  readonly alreadyTidied: readonly string[];
}

/**
 * **排队**（时段收尾整理的两个入口共用）：pending 里未整理的在前、本时段事件在后，同 id 只留一份。
 * 纯函数：只读入参、不调模型、不读时钟。
 */
export function buildTidyQueue(request: Pick<TidyDaypartRequest, 'now' | 'events' | 'pendingFragments'>): TidyQueue {
  if (!isRecord(request)) fail(`buildTidyQueue 入参须为对象：${JSON.stringify(request)}`);
  const now = requireTime(request.now, 'buildTidyQueue.now');
  if (!Array.isArray(request.events)) fail(`buildTidyQueue.events 须为数组：${JSON.stringify(request.events)}`);

  // pending：只吃未整理的；已整理（tidiedAt 非空）直接落走，不重复处理。
  const pendingIn: readonly unknown[] = request.pendingFragments === undefined ? [] : request.pendingFragments;
  if (!Array.isArray(pendingIn)) fail(`buildTidyQueue.pendingFragments 须为数组：${JSON.stringify(pendingIn)}`);
  const alreadyTidied: string[] = [];
  const pendingOpen: PendingFragment[] = [];
  for (const fragment of pendingIn) {
    if (!isRecord(fragment)) fail(`pendingFragments[] 须为对象：${JSON.stringify(fragment)}`);
    const eventId = requireText(fragment.eventId, 'pendingFragments[].eventId');
    const daypartKey = requireText(fragment.daypartKey, 'pendingFragments[].daypartKey');
    const sentences = requireSentences(fragment.sentences, 'pendingFragments[].sentences');
    const tidiedAt = fragment.tidiedAt === undefined ? null : fragment.tidiedAt;
    if (tidiedAt !== null && (typeof tidiedAt !== 'number' || !Number.isFinite(tidiedAt))) {
      fail(`pendingFragments[].tidiedAt 须为有限数或 null：${JSON.stringify(tidiedAt)}`);
    }
    const since = typeof fragment.since === 'number' && Number.isFinite(fragment.since) ? fragment.since : null;
    const lastError = typeof fragment.lastError === 'string' ? fragment.lastError : null;
    const normalized: PendingFragment = Object.freeze({
      eventId,
      daypartKey,
      sentences,
      since: since === null ? now : since,
      tidiedAt: tidiedAt as number | null,
      lastError,
    });
    if (normalized.tidiedAt === null) pendingOpen.push(normalized);
    else alreadyTidied.push(normalized.eventId);
  }

  const eventsById = new Map<string, TidyEvent>();
  for (const event of request.events as readonly unknown[]) {
    if (!isRecord(event)) fail(`events[] 须为对象：${JSON.stringify(event)}`);
    const eventId = requireText(event.eventId, 'events[].eventId');
    const daypartKey = requireText(event.daypartKey, 'events[].daypartKey');
    const sentences = requireSentences(event.sentences, 'events[].sentences');
    if (eventsById.has(eventId)) fail(`events[] 里 eventId 重复：${JSON.stringify(eventId)}`);
    eventsById.set(eventId, Object.freeze({ eventId, daypartKey, sentences }));
  }
  const pendingIds = new Set(pendingOpen.map((fragment) => fragment.eventId));

  const queue: TidyQueueItem[] = [];
  for (const fragment of pendingOpen) {
    const fresh = eventsById.get(fragment.eventId);
    queue.push(Object.freeze({
      eventId: fragment.eventId,
      daypartKey: fresh === undefined ? fragment.daypartKey : fresh.daypartKey,
      sentences: fresh === undefined ? fragment.sentences : fresh.sentences,
      fromPending: true,
      since: typeof fragment.since === 'number' && Number.isFinite(fragment.since) ? fragment.since : now,
    }));
  }
  for (const event of eventsById.values()) {
    if (pendingIds.has(event.eventId)) continue; // 已在 queue 里（去重；不重复整理）
    queue.push(Object.freeze({ eventId: event.eventId, daypartKey: event.daypartKey, sentences: event.sentences, fromPending: false, since: now }));
  }
  return Object.freeze({ queue: Object.freeze(queue), alreadyTidied: Object.freeze(alreadyTidied) });
}

/**

// ═════════════════════════════════════════════════════════════════════════════
// 〔memory-v2·R3／G6 收尾 2026-12-01〕**H277 旧整理链已移入归档**，本文件不再包含它。
//
// 移走的是（逐字留档，便于将来要回）：`buildTidyPrompt`／`parseTidyReply`／`ParsedTidyReply`／`tidyDaypartNow`，
// 归档件：`docs\archive\memory-v2\h277-legacy-tidy-chain.ts.txt`；它那支自检也一并退休：`docs\archive\memory-v2\h277-daypart-close-check.mjs.txt`。
//
// 为什么可以移走：这条链**零产品调用点**（只有 h277 在验它），而现行整理链是「单跑直采 → 落桩 → 落块」。
// 留在这里的唯一理由曾是"h277 要验它"，现在 h277 也一并退休 ⇒ 主树不再背这段死代码。
// ═════════════════════════════════════════════════════════════════════════════

// ─────────────────────────────────────────────────────────────────────────────
// 〔H303〕v19 段链：时段收尾整理 → 逐段 `tidySegment` → 桩／未成条池
// 〔H308〕同一段跑 N 次 → `voteTidy` 按句群取多数 → 桩／未成条池／待定池
//
// 与上面 H277 旧形状的区别在落点：
// ```
// H277  一个段 → 一句主旨 ＋ 一个 dc: 话题
// v19   一个段 → 若干条摘要，每条各自落桩（F01-P1…）或落进未成条池（1 小时 DDL）
// H308  一个段 → N 跑 → 每群多数定的落桩／未成条池；没定（打平／有效跑 <2）进待定池
// ```
// 排队仍复用 `buildTidyQueue`（pending 在前、同 id 去重）；模型口、正文、桩表、词性表都由调用方注入。
// ─────────────────────────────────────────────────────────────────────────────

// 类型取用走 `import('…')` 类型语法（不产生 import 语句；见文件头「接线取用方式」）。

/** v19 一个段的**单跑**整理读数（＝`tidySegment` 的结果；H308 起 N 跑各自留一份）。 */
export type TidySegmentReadingV19 = import('./topic-agent.js').TidySegmentResult;

/** v19 落库形状（桩结点 ＋ 未成条池 ＋ 太泛池〔H312 起；H308–H311 是待定池〕）。 */
export type TidyStoreV19 = import('./topic-agent.js').TidyStore;

/** v19 桩表（12 面 × 36 桩）。 */
export type TidyPegTableV19 = import('./topic-agent.js').TidyPegTable;

/** v19 模型口（调用方注入；本件不自造规则版顶替）。 */
export type TidyAskModelV19 = import('./topic-agent.js').TidyAskModel;

/** 〔H308〕投票读数（`tidy-vote.ts:voteTidy` 的结果；逐群含票数分布与来源跑）。 */
export type TidySegmentVoteV19 = import('./tidy-run.js').SingleRunResult;

/**
 * @deprecated〔H312〕待定池条目 → 太泛池条目：改用 `import('./tidy-vote.js').TidyVoteGenericItem`
 * （见 `TidyGenericItemV19`）。本别名只为旧读数脚本不断链。
 */
export type TidyPendingItemV19 = import('./tidy-run.js').SingleRunGenericItem;

/** 〔H312〕太泛池条目（现由 `tidy-run.ts:tooGenericItemsOfSingle` 产出；单跑直采下恒空）。 */
export type TidyGenericItemV19 = import('./tidy-run.js').SingleRunGenericItem;

/** 〔H330〕引用覆盖读数（本段几句被引用／几句没人引用；不判对错）。 */
export type TidyCoverageV19 = import('./topic-agent.js').TidyCoverage;

/** 〔H330〕原始记录 DDL 的读数（未被引用的句子到期真删；被引用的句子一律留）。 */
export type RawRecordsExpiryReadingV19 = import('./unpegged-expiry.js').RawRecordsExpiryReadingLight;

/** 〔H325〕一次落库的去重读数（追加即定稿：只会追加或跳过；漂移只计数）。 */
export type TidyDedupeReadingV19 = import('./topic-agent.js').TidyDedupeReading;

/** 〔H325〕空读数（本段没落桩／没进池时用它，形状与落库读数一致）。 */
function emptyDedupeReading(): TidyDedupeReadingV19 {
  return Object.freeze({
    appended: 0,
    skippedExisting: 0,
    skippedIdentical: 0,
    drift: Object.freeze({ summaryDrift: 0, pegDrift: 0, tiesDrift: 0 }),
    events: Object.freeze([]),
  });
}

/** 〔H325〕两次落库读数相加（整段／整批的合计；`events` 按发生顺序拼）。 */
function addDedupe(
  left: TidyDedupeReadingV19,
  right: TidyDedupeReadingV19,
): TidyDedupeReadingV19 {
  return Object.freeze({
    appended: left.appended + right.appended,
    skippedExisting: left.skippedExisting + right.skippedExisting,
    skippedIdentical: left.skippedIdentical + right.skippedIdentical,
    drift: Object.freeze({
      summaryDrift: left.drift.summaryDrift + right.drift.summaryDrift,
      pegDrift: left.drift.pegDrift + right.drift.pegDrift,
      tiesDrift: left.drift.tiesDrift + right.drift.tiesDrift,
    }),
    events: Object.freeze([...left.events, ...right.events]),
  });
}

/**
 * 〔H308〕**一个段的投票读数**：同一段跑 N 次 → 〔H330〕按「引用句子有交集」对齐成处 → 取多数。
 * 同一处没有被全部跑出现／面打平／桩打平 ⇒ 该处 `needsReview`，不落桩、进**太泛池**（H312）。
 */
export interface TidySegmentVoteReading {
  readonly segmentId: string;
  readonly daypartKey: string;
  /** 这一跑几次（N）。 */
  readonly runs: number;
  /** 〔H330〕每跑的**摘要条数**（不再要求等于任何「群数」：模型自己决定写几条）。 */
  readonly runCounts: readonly number[];
  /** 〔H330〕每跑被 ②⑤⑦⑧ 拦下后重下了几次（attempts−1；没被拦＝0）。 */
  readonly countRetries: readonly number[];
  /** 〔H330〕每跑的引用覆盖读数（本段几句被引用／几句没人引用）。 */
  readonly runCoverage: readonly TidyCoverageV19[];
  /** 有票的跑数（解析失败／全被拦的那跑没有票）。 */
  readonly validRuns: number;
  /** 〔H330〕对齐后的「处」数（不是机械句群数）。 */
  readonly groups: number;
  readonly resolved: number;
  readonly needsReview: number;
  readonly faceTies: number;
  readonly pegTies: number;
  readonly insufficient: number;
  /** 定下来且落在桩上的处数。 */
  readonly pegged: number;
  /** 定下来且按「不成条」落进未成条池的处数。 */
  readonly unpeggedLanded: number;
  /** 投票总读数（逐处见 `vote.perGroup`）。 */
  readonly vote: TidySegmentVoteV19;
  /** 〔H324〕这一段**落桩**的去重读数（同段重跑：跳过／替换／追加各几条）。 */
  /** 〔H325〕这一段**落桩**的去重读数（同段重跑：追加几条／跳过几条／漂移各几次）。 */
  readonly dedupe: TidyDedupeReadingV19;
  /** 〔H325〕这一段**太泛池**的去重读数。 */
  readonly tooGenericDedupe: TidyDedupeReadingV19;
  /** 每跑原始读数（失败的那跑也在，`tidyPending:true`；审计用）。 */
  readonly runReadings: readonly TidySegmentReadingV19[];
}

/** v19 段链入参。 */
export interface TidyDaypartSegmentsRequest {
  readonly dayKey: string;
  readonly daypart: DaypartName;
  /** 本次收尾的时刻（epoch 毫秒；落库 `at` 用它，本件不读时钟）。 */
  readonly now: number;
  /** 上次没整理成的片段（跨时段累积；本件只吃 `tidiedAt === null` 的）。 */
  readonly pendingFragments?: readonly PendingFragment[];
  readonly events: readonly TidyEvent[];
  readonly askModel: TidyAskModelV19;
  /** 词性表（事实校验用，调用方注入）。 */
  readonly posOf: PosTable;
  /** v19 规则正文（`prompts/topic-merge.v19.md` 逐字；调用方取料，本件不读文件）。 */
  readonly promptBody: string;
  /** 桩表（`app/data/motifs.json`，调用方取料）。 */
  readonly pegs: TidyPegTableV19;
  /** 现有库（缺省空库）。 */
  readonly store?: TidyStoreV19;
  /**
   * 〔H308〕每段跑几次（N；缺省从 `app/data/tidy-vote.json:params.runs` 读＝3；须 ≥2——1 跑取不了多数）。
   * 每跑自己的重试次数由 `retriesPerRun` 给（缺省同数据件＝3；H309 硬上限 3）。
   * 两个缺省值都不在代码里写死〔H310〕：不传就 `loadTidyVoteParams()` 读数据件。
   */
  readonly runs?: number;
  /** 〔H309／H310〕每一跑被 ②⑤⑦⑧⑨ 拦下后的重试次数（缺省＝数据件的 `retriesPerRun`；硬上限 3，逐跑累计）。 */
  readonly retriesPerRun?: number;
  /**
   * 〔H310〕整份整理链参数（现读 `app/data/tidy-params.json`）。缺 ⇒ 本件自己 `loadTidyParams()` 读数据件。
   * 调用方已读过可传入，免得重复读盘（读后按进程缓存）。
   */
  readonly params?: TidyParams;
  /**
   * @deprecated〔H330〕机械句群不再是闸门：本件**不再读**它（也不再调用 `splitClauses`）。
   * 字段只为旧调用点编译不断链。
   */
  readonly clauseParams?: import('./segment-clauses.js').ClauseSplitParams;
}

/** v19 段链读数。 */
export interface TidyDaypartSegmentsResult {
  readonly dayKey: string;
  readonly daypart: DaypartName;
  readonly closedAt: number;
  /** 逐段的投票读数（与 `buildTidyQueue` 的顺序一致；每段 N 跑见 `runReadings`）。 */
  readonly readings: readonly TidySegmentVoteReading[];
  /** 一整段都没拿到任何可用结果的段（带进下一个时段；`tidiedAt` 全为 `null`，原文保留）。 */
  readonly pending: readonly PendingFragment[];
  /** 落库结果（桩结点 ＋ 未成条池 ＋ 待定池）。 */
  readonly store: TidyStoreV19;
  /** 落到 ≥1 个群的段数。 */
  readonly tidied: number;
  /** 一整段都没拿到可用结果的段数。 */
  readonly tidyPending: number;
  /** 落在桩上的群数（全部段的 resolved 且 peg 非空）。 */
  readonly pegged: number;
  /** 按「不成条」落进未成条池的群数。 */
  readonly unpegged: number;
  /** 被九条拦下的条目数（N 跑合计，只作读数）。 */
  readonly blocked: number;
  /** 投票未定、进待定池的群数。 */
  readonly needsReview: number;
  readonly alreadyTidied: number;
  readonly pendingMerged: readonly string[];
  readonly promptVersion: string;
  /** 本次实际模型调用次数（＝各跑 attempts 之和）。 */
  readonly calls: number;
  /**
   * 〔H310·ddl〕整理开始前跑的那一次未成条池 DDL 的读数（真删：删掉的条目已不在 `store.unpegged` 里）。
   * `droppedIds` 形如 `A#1@1783864740000`（`segmentId@at`）。
   */
  readonly unpeggedExpiry: {
    readonly ttlMs: number;
    readonly kept: number;
    readonly dropped: number;
    readonly droppedIds: readonly string[];
    readonly keptIds: readonly string[];
    readonly expireAt: number;
  };
  /**
   * 〔H312·ddl〕同一次 DDL 里**太泛池**的读数（真删：删掉的条目已不在 `store.tooGenericPool` 里）。
   * `droppedIds` 形如 `A#1@1783864740000`（`segmentId@at`）；`expireAt` 是剩余各条 `expireAt` 的最大值。
   */
  readonly tooGenericExpiry: {
    readonly ttlMs: number;
    readonly kept: number;
    readonly dropped: number;
    readonly droppedIds: readonly string[];
    readonly keptIds: readonly string[];
    readonly expireAt: number;
  };
  /**
   * 〔H330·ddl〕同一次 DDL 里**原始记录**的读数（真删：删掉的句子已不在 `store.rawRecords` 里）。
   * 判据＝`referencedBy` 为空 **且** `at + rawTtlMs <= now`；被引用的句子一律不删（`keptReferenced`）。
   * `droppedIds` 形如 `A#1#7`（`segmentId#句号`）。
   */
  readonly rawExpiry: RawRecordsExpiryReadingV19 & { readonly ttlMs: number };
  /**
   * 〔H330〕本次整理之后的**原始记录读数**（真实库状态）：几段、几句入库、几句被摘要引用、几句没人引用。
   * 「没人引用」的句子按 `at + 1h` 到期真删（下一次整理的 DDL 里见 `rawExpiry.dropped`）。
   */
  readonly rawRecords: {
    readonly segments: number;
    readonly sentences: number;
    readonly referenced: number;
    readonly unreferenced: number;
  };
  /**
   * 〔H325〕**整批落库的去重合计**（追加即定稿）：`appended`＝新落条数、
   * `skippedExisting`＝同身份已存在而跳过的条数、`skippedIdentical`＝其中逐字相同的条数、
   * `drift`＝跳过时观察到的漂移分项计数（摘要／桩／ties，**只观察，不落库**）；
   * `events` 逐条带身份键与漂移原因（**没有静默去重**）。`appended + skippedExisting` ＝本次判定的群数。
   */
  readonly dedupe: TidyDedupeReadingV19;
  /**
   * 〔H325·段级定稿〕**整段跳过**的段数：`alreadyTidied` 有记录（`tidiedAt` 非空），
   * 或该段每个机械句群的身份都已在库里 ⇒ 整段不跑模型、不读旧结果做替换、不落盘。
   */
  readonly skippedTidiedSegment: number;
  /** 〔H325／H330〕逐段的跳过理由（只剩 `alreadyTidied`＝pending 里记着已整理）。 */
  readonly skippedTidiedSegments: readonly {
    readonly segmentId: string;
    readonly reason: 'alreadyTidied';
    readonly identities: number;
  }[];
}

/**
 * **v19 时段收尾整理（H308 起＝多跑取多数；H312 起判不了＝太泛）**：排队（`buildTidyQueue`）→
 * 逐段跑 N 次 `tidySegment` → 按句群区间 `voteTidy` → 落桩／未成条池／**太泛池**。
 *
 * - 〔H310／H312〕**开头先跑一次两池 DDL**（`unpegged-expiry.ts:expireGenericPools`：未成条池
 *   `at + unpeggedTtlMs <= now`、太泛池 `expireAt <= now`，两边都真删）；
 * - 每段跑 N 次（缺省读 `app/data/tidy-vote.json:params.runs`＝3）；每跑自己的重试读 `params.retriesPerRun`（H309 硬上限 3）；
 * - 群定下来 ⇒ 该群按（多数那一跑的）摘要落库：`peg` 非空进桩、空则进未成条池；
 * - 群没定（面打平／桩打平／有效跑 <2）⇒ **不落桩、不兜底、不设复投**，判「太泛」进太泛池（1 小时 DDL 真删）；
 * - 〔H325·追加即定稿〕**已定稿的段整段跳过**（`alreadyTidied` 有记录，或段内每个机械句群的身份都已在库里）：
 *   不跑模型、不读旧结果做替换、不落盘，只记 `skippedTidiedSegment`；落库侧同身份**一律 skip**
 *   （`applied` 的 `skippedExisting`／`drift` 只作观察，见 `topic-agent.ts:applyTidySegmentDetailed`）；
 * - 一整段都没拿到任何可用结果（N 跑全失败）⇒ 该段标 `tidyPending`，原文进 `pending` 等下次；
 * - `topic-agent.ts`／`tidy-vote.ts`／`unpegged-expiry.ts` 都用 `import()` 取用（见文件头的口径与先例：不新增静态 import）。
 */
export async function tidyDaypartSegments(request: TidyDaypartSegmentsRequest): Promise<TidyDaypartSegmentsResult> {
  if (!isRecord(request)) fail(`tidyDaypartSegments 入参须为对象：${JSON.stringify(request)}`);
  const dayKey = requireText(request.dayKey, 'tidyDaypartSegments.dayKey');
  const daypart = requireText(request.daypart, 'tidyDaypartSegments.daypart') as DaypartName;
  const now = requireTime(request.now, 'tidyDaypartSegments.now');
  if (typeof request.askModel !== 'function') {
    fail(`缺注入 askModel（模型调用由调用方注入；本件不自造规则版顶替）：${JSON.stringify(request.askModel)}`);
  }
  const askModel = request.askModel;
  const posOf = requirePosTable(request.posOf);
  if (typeof request.promptBody !== 'string' || request.promptBody.trim() === '') {
    fail(`缺注入 promptBody（v19 规则正文，由调用方从 prompts/topic-merge.v19.md 取）：${JSON.stringify(request.promptBody)}`);
  }
  const promptBody = request.promptBody;
  const pegs = request.pegs;
  if (pegs === null || typeof pegs !== 'object' || !Array.isArray(pegs.faces) || pegs.faces.length !== 12) {
    fail(`缺注入 pegs（桩表，由调用方从 app/data/motifs.json 取）：${JSON.stringify(pegs)}`);
  }
  if (!Array.isArray(request.events)) fail(`tidyDaypartSegments.events 须为数组：${JSON.stringify(request.events)}`);

  const mod = await import('./topic-agent.js');
  /** 〔memory-v2·R4〕单跑直采：不经过投票机（`tidy-vote` 已删；它拒绝空摘要，与提示词 v22 冲突）。 */
  const singleRun = await import('./tidy-run.js');
  const expiryMod = await import('./unpegged-expiry.js');
  // 〔memory-v2·R4〕模型调用参数从 `app/data/tidy-params.json` 读（原来在 tidy-vote 里，值没变）。
  const params = request.params === undefined ? loadTidyParams() : request.params;
  if (!isRecord(params)) fail(`tidyDaypartSegments.params 须为参数对象：${JSON.stringify(params)}`);
  /**
   * 〔memory-v2·R4〕**单跑直采**：所有者 2026-11-29 裁定，且投票机已删 ⇒ 这里恒为 1 跑。
   * `runs` 参数保留只作**明确拒绝**：想跑多跑就得同时恢复投票机，那是一次设计变更，不能靠传一个数偷偷启动。
   */
  const runsPerSegment = request.runs === undefined ? 1 : request.runs;
  if (runsPerSegment !== 1) {
    fail(`tidyDaypartSegments.runs 只允许 1（单跑直采；投票机已退役，多跑＝设计变更）：${JSON.stringify(runsPerSegment)}`);
  }
  const paramsTyped = params as unknown as TidyParams;
  const retriesPerRun = request.retriesPerRun === undefined ? paramsTyped.retriesPerRun : request.retriesPerRun;
  if (!Number.isInteger(retriesPerRun) || retriesPerRun < 0 || retriesPerRun > 3) {
    fail(`tidyDaypartSegments.retriesPerRun 须为 0..3 的整数（H309 硬上限 3）：${JSON.stringify(retriesPerRun)}`);
  }
  const attemptsPerRun = retriesPerRun + 1;
  const segmentParams = Object.freeze({
    summaryMaxChars: paramsTyped.summaryMaxChars,
    maxTokens: paramsTyped.maxTokens,
    reasoningEffort: paramsTyped.reasoningEffort,
    temperature: paramsTyped.temperature,
  });

  const { queue, alreadyTidied } = buildTidyQueue({ now, events: request.events, pendingFragments: request.pendingFragments });
  let store = request.store === undefined ? mod.emptyTidyStore() : request.store;
  if (!isRecord(store) || !Array.isArray(store.pegs)) fail(`tidyDaypartSegments.store 须为库：${JSON.stringify(store)}`);
  // 〔H310／H312／H330·ddl〕时段收尾整理**开始时先跑一次**DDL：
  //   未成条池 `at + unpeggedTtlMs <= now` ⇒ 真删；太泛池 `expireAt <= now` ⇒ 真删（H312）；
  //   原始记录里**没被任何摘要引用**的句子 `at + rawTtlMs <= now` ⇒ 真删（H330，被引用的一律留）。
  //   〔memory-v2·R4 前置〕三档 TTL 的取料口从 `tidy-vote.json:params` 搬到 `app/data/forget-ttl.json`
  //   （`forget-ttl.ts:loadForgetTtlParams`，值一个没改）——这样将来删 tidy-vote 不会把遗忘 DDL 一起弄断。
  const ttl = loadForgetTtlParams();
  const expired = expiryMod.expireGenericPools(
    store, now, ttl.unpeggedTtlMs, ttl.tooGenericTtlMs, ttl.rawTtlMs,
  );
  store = expired.store as TidyStoreV19;

  const readings: TidySegmentVoteReading[] = [];
  const pendingOut: PendingFragment[] = [];
  const pendingMerged: string[] = [];
  let calls = 0;
  // 〔H325·段级定稿〕整段跳过计数与逐段理由（段已整理过 ⇒ 不重算、不替换、不落盘）。
  // 〔H330〕只剩 `alreadyTidied` 一条（「段内身份全在库里」随机械句群退役）。
  const skippedTidiedSegments: { segmentId: string; reason: 'alreadyTidied'; identities: number }[] = [];
  // 〔H325〕整批的去重合计（同一段重跑：追加／跳过各几条、漂移各几次，全在读数里）。
  let dedupeTotals: TidyDedupeReadingV19 = emptyDedupeReading();
  const alreadyTidiedIds = new Set(alreadyTidied);

  for (const item of queue) {
    // 〔H323〕`t`（epoch 秒）**原样透传**（`tidySentenceOf`）：只进原始记录，不再驱动切群。
    const sentences = item.sentences.map(tidySentenceOf);
    // 〔H325·段级定稿〕**整段跳过**：只剩一条判据——`alreadyTidied` 里记着这段已整理（`tidiedAt` 非空）。
    // 〔H330〕原来的第二条判据（「段内每个机械句群的身份都已在库里」）随机械句群一起退役：
    // 「群」不再是闸门，摘要边界由模型自定，无处算「这个群的身份」。落库侧的同身份 skip 不受影响。
    const alreadyTidiedSegment = alreadyTidiedIds.has(item.eventId);
    if (alreadyTidiedSegment) {
      skippedTidiedSegments.push({ segmentId: item.eventId, reason: 'alreadyTidied', identities: 0 });
      continue;
    }
    // 〔H330〕**原始记录入库**：这一段全部原句一条不丢地进库（同段重跑按句号 upsert，已在库的原样保留）。
    const ingested = mod.ingestRawRecords(store, { segmentId: item.eventId, sentences, at: now });
    store = ingested.store;
    const runReadings: TidySegmentReadingV19[] = [];
    /** 〔memory-v2·R4〕单跑直采的观测（投票机已删；这里直接按 `tidy-run.ts` 的口径折结果）。 */
    const singleObservations: import('./tidy-run.js').SingleRunObservation[] = [];
    for (let run = 1; run <= runsPerSegment; run += 1) {
      // 〔H330〕不再注入 clauseGroups：模型自己决定写几条摘要、各引哪几句（可漏、可重叠）。
      const result = await mod.tidySegment(
        { segmentId: item.eventId, daypartKey: item.daypartKey, at: now, sentences },
        { askModel, promptBody, pegs, posOf, at: now, maxAttempts: attemptsPerRun, params: segmentParams },
      );
      calls += result.attempts.length;
      runReadings.push(result);
      if (runsPerSegment === 1) {
        /**
         * 〔memory-v2·R4×R3 的冲突修法〕**单跑不再经过投票机**。
         *
         * `tidy-vote.ts:tidyRunOf` 的 `requireSummaryLike` 要求 `summary 须为非空串`；
         * 而提示词 v22 起摘要**一律空串** ⇒ 走投票机那条路会**直接抛**（整段整理失败，真机必踩）。
         * 单跑（`runs=1`，所有者 2026-11-29「单跑直采」）本来也不需要投票：
         * 直接按 `tidy-run.ts:singleRunOf` 的口径折成结果（与 `voteTidy([run])` 逐字段等价，已对拍）。
         */
        for (const summary of result.summaries as readonly {
          readonly summary?: unknown; readonly sentences?: readonly number[];
          readonly face?: unknown; readonly peg?: unknown; readonly ties?: unknown;
        }[]) {
          const sentencesOfRow = Array.isArray(summary.sentences) ? summary.sentences : [];
          singleObservations.push(Object.freeze({
            runId: 'run-1',
            groupKey: sentencesOfRow.join(','),
            face: typeof summary.face === 'string' ? summary.face : '',
            peg: typeof summary.peg === 'string' ? summary.peg : '',
            ties: typeof summary.ties === 'number' && Number.isFinite(summary.ties) ? summary.ties : 0,
            summary: typeof summary.summary === 'string' ? summary.summary : '',
            sentences: Object.freeze([...sentencesOfRow]) as readonly number[],
          }));
        }
        if (result.tidyPending) singleObservations.length = 0;
      }
    }
    const voted = singleRun.singleRunOf({
      runId: 'run-1',
      observations: Object.freeze([...singleObservations]) as readonly import('./tidy-run.js').SingleRunObservation[],
      failure: null,
    });
    const resolved = voted.perGroup.filter((group) => group.resolved);
    const landedSummaries = resolved.map((group) => Object.freeze({
      summary: group.summary,
      sentences: group.sentences,
      face: group.face,
      peg: group.peg,
      ties: group.ties,
      also: '',
      why: '',
    }));
    // 〔H330〕摘要写入时**打引用标记**：落定的每条摘要把它引用的句号记进原始记录的 `referencedBy`
    // （身份键与落库同一支 `tidyEntryIdentityOf`，所以「哪条摘要引了这句」在库里对得上）。
    if (landedSummaries.length > 0) {
      const marked = mod.markRawReferenced(store, {
        segmentId: item.eventId,
        references: landedSummaries.map((summary) => Object.freeze({
          summaryId: mod.tidyEntryIdentityOf({ segmentId: item.eventId, sentences: summary.sentences }),
          sentences: summary.sentences,
        })),
      });
      store = marked.store;
    }
    // 〔H324〕落桩走带读数的版本：同段重跑按身份键（`tidyEntryIdentityOf`）三态处置，计数进读数。
    let dedupe = emptyDedupeReading();
    if (landedSummaries.length > 0) {
      const applied = mod.applyTidySegmentDetailed(store, {
        segmentId: item.eventId,
        daypartKey: item.daypartKey,
        at: now,
        status: 'tidied',
        tidyPending: false,
        summaries: Object.freeze(landedSummaries),
        items: Object.freeze([]),
        checks: Object.freeze([]),
        parseMode: 'raw',
        repairs: Object.freeze([]),
        attempts: Object.freeze([]),
        errors: Object.freeze([]),
        lastError: null,
        rawReply: null,
        pegged: 0,
        unpegged: 0,
        blocked: 0,
        // 〔H330〕这里是「投票已定」的合成读数（不是某一跑的原始回复）：摘要条数就是落定的处数，
        // 覆盖只如实记「这些摘要引到了几句」——不判够不够（可漏是合法的）。
        coverage: Object.freeze({
          sentences: sentences.length,
          summaries: landedSummaries.length,
          referenced: new Set(landedSummaries.flatMap((summary) => [...summary.sentences])).size,
          unreferenced: sentences.length - new Set(landedSummaries.flatMap((summary) => [...summary.sentences])).size,
        }),
      }, pegs);
      store = applied.store;
      dedupe = applied.reading;
    }
    // 〔H312〕判不了的处 ⇒ 太泛（不兜底落桩、不等人看、不设复投）：进太泛池，1 小时后真删。
    // 〔H324〕同样按身份键去重：同段同身份只留一条（摘要相同 ⇒ 顺延 expireAt；漂移 ⇒ 替换）。
    // 〔memory-v2·R4〕太泛池条目：单跑直采口径（与旧 `tooGenericItemsOf` 同形；单跑下恒空）。
    const genericItems = singleRun.tooGenericItemsOfSingle(voted, item.eventId, now, ttl.tooGenericTtlMs);
    const genericApplied = mod.appendTooGenericDetailed(store, genericItems);
    store = genericApplied.store;
    dedupeTotals = addDedupe(dedupeTotals, dedupe);
    dedupeTotals = addDedupe(dedupeTotals, genericApplied.reading);

    readings.push(Object.freeze({
      segmentId: item.eventId,
      daypartKey: item.daypartKey,
      runs: runsPerSegment,
      runCounts: Object.freeze(runReadings.map((reading) => reading.coverage.summaries)),
      countRetries: Object.freeze(runReadings.map((reading) => Math.max(0, reading.attempts.length - 1))),
      runCoverage: Object.freeze(runReadings.map((reading) => reading.coverage)),
      validRuns: voted.stats.validRuns,
      groups: voted.stats.groups,
      resolved: voted.stats.resolved,
      needsReview: voted.stats.needsReview,
      faceTies: voted.stats.faceTies,
      pegTies: voted.stats.pegTies,
      insufficient: voted.stats.insufficient,
      pegged: resolved.filter((group) => group.peg !== '').length,
      unpeggedLanded: resolved.filter((group) => group.peg === '').length,
      vote: voted,
      dedupe,
      tooGenericDedupe: genericApplied.reading,
      runReadings: Object.freeze(runReadings),
    }));

    if (voted.stats.groups === 0) {
      // 一整段都没拿到任何可用结果（N 跑全失败）：原文保留，进 pending 等下次。
      const lastError = runReadings.map((reading) => reading.lastError).filter((error) => error !== null).join('；');
      pendingOut.push(Object.freeze({
        eventId: item.eventId,
        daypartKey: item.daypartKey,
        sentences: Object.freeze([...item.sentences]),
        since: item.since,
        tidiedAt: null,
        lastError: lastError === '' ? '未拿到可用回复（N 跑全失败）' : lastError,
      }));
    } else if (item.fromPending && landedSummaries.length > 0) {
      pendingMerged.push(item.eventId);
    }
  }

  const blocked = readings.reduce(
    (sum, reading) => sum + reading.runReadings.reduce((inner, run) => inner + run.blocked, 0),
    0,
  );
  // 〔H330〕原始记录读数（整理之后的真实库状态）：几段／几句／几句被引用／几句没人引用。
  const rawSentences = mod.rawRecordsOf(store).flatMap((record) => record.sentences);
  const rawReferenced = rawSentences.filter((sentence) => sentence.referencedBy.length > 0).length;
  const rawRecordsReading = Object.freeze({
    segments: mod.rawRecordsOf(store).length,
    sentences: rawSentences.length,
    referenced: rawReferenced,
    unreferenced: rawSentences.length - rawReferenced,
  });

  return Object.freeze({
    dayKey,
    daypart,
    closedAt: now,
    readings: Object.freeze(readings),
    pending: Object.freeze(pendingOut),
    store,
    tidied: readings.filter((reading) => reading.resolved > 0).length,
    tidyPending: readings.filter((reading) => reading.groups === 0).length,
    pegged: readings.reduce((sum, reading) => sum + reading.pegged, 0),
    unpegged: readings.reduce((sum, reading) => sum + reading.unpeggedLanded, 0),
    blocked,
    needsReview: readings.reduce((sum, reading) => sum + reading.needsReview, 0),
    alreadyTidied: alreadyTidied.length,
    pendingMerged: Object.freeze(pendingMerged),
    promptVersion: mod.TIDY_V19_PROMPT_VERSION,
    calls,
    /** 〔H325〕整批落库的去重合计（追加即定稿：追加／跳过＋漂移计数）。 */
    dedupe: dedupeTotals,
    /** 〔H325·段级定稿〕整段跳过的段数（已定稿的段不重算、不替换、不落盘）。 */
    skippedTidiedSegment: skippedTidiedSegments.length,
    skippedTidiedSegments: Object.freeze(skippedTidiedSegments.map((item) => Object.freeze({ ...item }))),
    unpeggedExpiry: Object.freeze({
      ttlMs: expired.unpeggedTtlMs,
      kept: expired.unpegged.kept,
      dropped: expired.unpegged.dropped,
      droppedIds: expired.unpegged.droppedIds,
      keptIds: expired.unpegged.keptIds,
      expireAt: expired.unpegged.expireAt,
    }),
    tooGenericExpiry: Object.freeze({
      ttlMs: expired.tooGenericTtlMs,
      kept: expired.tooGeneric.kept,
      dropped: expired.tooGeneric.dropped,
      droppedIds: expired.tooGeneric.droppedIds,
      keptIds: expired.tooGeneric.keptIds,
      expireAt: expired.tooGeneric.expireAt,
    }),
    /** 〔H330·ddl〕原始记录：未被引用的句子到期真删；被引用的句子一律留（`keptReferenced`）。 */
    rawExpiry: Object.freeze({
      ttlMs: expired.rawTtlMs,
      kept: expired.raw.kept,
      dropped: expired.raw.dropped,
      keptReferenced: expired.raw.keptReferenced,
      droppedIds: expired.raw.droppedIds,
      keptIds: expired.raw.keptIds,
      droppedSegments: expired.raw.droppedSegments,
    }),
    rawRecords: rawRecordsReading,
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// 〔memory-v2·T5 接线〕整理之后那两步的**纯函数**（I/O 全在 `adapters/ui-api.ts`）
// ─────────────────────────────────────────────────────────────────────────────

/**
 * 桩上一条 entry 的**最小形状**（`topic-store.ts:TidyPegEntry` 的只读投影；本件不 import 那个模块）。
 */
export interface PegEntryProjection {
  readonly segmentId: string;
  readonly sentences: readonly number[];
}

/** 一个桩的**最小形状**（`topic-store.ts:TidyPegNode` 的只读投影）。 */
export interface PegNodeProjection {
  readonly peg: string;
  readonly entries: readonly PegEntryProjection[];
}

/** 块条目的**最小形状**（`blockchain.ts:MemoryBlockEntry` 的只读投影）。 */
export interface BlockEntryProjection {
  readonly ref: string;
  readonly at: number;
  readonly text: string;
}

/** 一条「把 ref 挂到桩上」的写单（喂 `index-store.ts:withPegOf`）。 */
export interface PegIndexWrite {
  readonly ref: string;
  readonly peg: string;
}

/** `pegIndexWritesOf` 的读数（**对不上的照实报**，不猜）。 */
export interface PegIndexWriteReading {
  readonly writes: readonly PegIndexWrite[];
  /** 桩上的句序号在块里找不到对应 ref 的（逐条点名；不静默丢）。 */
  readonly gaps: readonly string[];
}

/**
 * **R3 挂桩 ⇒ 只写索引**：把整理落下的桩，按 `ref` 折成索引写单。
 *
 * 口径（`docs/memory-v2.md` §1／R3）：
 * - 整理给的是「桩 ＋ 段键 ＋ 句序号」（`topic-store.ts` 的 entry 形状）；
 * - 块里一条条目的 ref 是 `raw#<seg>#<序号>`（`pack.ts` 的取料，序号＝该段内按时刻升序的位置，1 起）；
 * - 于是「句序号 n」对应 ref `raw#<seg>#n`——**只在这个 ref 真在块里时**才算数：
 *   块里没有这个 ref（句序号越界／段对不上）⇒ 进 `gaps`，**不猜、不补**。
 * - 本函数**不碰块**（块只追加不可改）：出的是索引写单，块哈希因此一字不变。
 */
export function pegIndexWritesOf(input: {
  readonly seg: string;
  readonly pegs: readonly PegNodeProjection[];
  readonly blockEntries: readonly BlockEntryProjection[];
}): PegIndexWriteReading {
  const seg = requireText(input.seg, 'pegIndexWritesOf.seg');
  if (!Array.isArray(input.pegs)) fail(`pegIndexWritesOf.pegs 须为数组：${JSON.stringify(input.pegs)}`);
  if (!Array.isArray(input.blockEntries)) fail(`pegIndexWritesOf.blockEntries 须为数组：${JSON.stringify(input.blockEntries)}`);
  const known = new Set(input.blockEntries.map((entry) => entry.ref));
  const writes: PegIndexWrite[] = [];
  const gaps: string[] = [];
  for (const node of input.pegs) {
    const peg = requireText(node.peg, 'pegIndexWritesOf.pegs[].peg');
    if (!Array.isArray(node.entries)) fail(`桩 ${peg} 的 entries 须为数组：${JSON.stringify(node.entries)}`);
    for (const entry of node.entries) {
      if (typeof entry.segmentId !== 'string') fail(`桩 ${peg} 的 entry.segmentId 须为字符串：${JSON.stringify(entry.segmentId)}`);
      if (entry.segmentId !== seg) continue;
      if (!Array.isArray(entry.sentences)) fail(`桩 ${peg} 的 entry.sentences 须为数组：${JSON.stringify(entry.sentences)}`);
      for (const sentence of entry.sentences) {
        if (!Number.isInteger(sentence) || sentence < 1) {
          fail(`桩 ${peg} 的句序号须为 ≥1 的整数：${JSON.stringify(sentence)}`);
        }
        const ref = `raw#${seg}#${String(sentence)}`;
        if (!known.has(ref)) {
          gaps.push(`桩 ${peg} 的句序号 ${String(sentence)} 在块 ${seg} 里没有对应 ref（${ref} 不在块里）`);
          continue;
        }
        writes.push(Object.freeze({ ref, peg }));
      }
    }
  }
  return Object.freeze({
    writes: Object.freeze(writes) as readonly PegIndexWrite[],
    gaps: Object.freeze(gaps) as readonly string[],
  });
}

/**
 * **R6 期待段点材料**：本段的块条目 ⇒ 判段点要的 `{ref, at, text}` 列表（按 `at` 升序）。
 *
 * 只搬数据，不判「是不是事件」（那是整理者的事，见 `adapters/expectation-chain-wire.ts`）。
 * 空块 ⇒ 空数组（不编一行去凑）。
 */
export function segmentLineFactsOf(
  blockEntries: readonly BlockEntryProjection[],
): readonly { readonly ref: string; readonly at: number; readonly text: string }[] {
  if (!Array.isArray(blockEntries)) fail(`segmentLineFactsOf.blockEntries 须为数组：${JSON.stringify(blockEntries)}`);
  return Object.freeze(
    blockEntries
      .map((entry) => Object.freeze({
        ref: requireText(entry.ref, 'segmentLineFactsOf[].ref'),
        at: requireAtOf(entry.at),
        text: requireText(entry.text, 'segmentLineFactsOf[].text'),
      }))
      .sort((left, right) => left.at - right.at),
  ) as readonly { readonly ref: string; readonly at: number; readonly text: string }[];
}

/** 时刻校验（epoch 秒；不合 ⇒ 抛并点名，不兜底）。 */
function requireAtOf(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    fail(`segmentLineFactsOf[].at 须为有限数（epoch 秒）：${JSON.stringify(value)}`);
  }
  return value;
}
