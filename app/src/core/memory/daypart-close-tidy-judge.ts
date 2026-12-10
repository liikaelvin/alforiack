/**
 * core/memory/daypart-close-tidy-judge.ts —— **判断**：时段收尾要不要整理（跨时段 ＋ 该段有内容，两条）。
 *
 * 纯判定：只读时间戳与轮数，不看事件内容、不调模型、不写状态；理由里带真实时段键与轮数。
 */

import { daypartKeyOf } from '../subconscious/daypart.js';
import { fail, isRecord, requireTime, requirePositiveInt } from './daypart-close-tidy-guards.js';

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
