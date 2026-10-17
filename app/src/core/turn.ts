/**
 * core/turn.ts —— **最小闭环编排**(核心侧)
 *
 * 一句话进来 → 注入 → 一次模型调用 → 一句话出去(`team/spec-stage1.md` §1)。
 *
 * 用到的端口:`Llm`(一次调用;异步;失败只有一种表示 = reject)与 `ClockSource`
 * (算截止时刻;core 定策略、适配器执行)—— 见 `team/spec-stage1.md` §3。
 * **不用**:定时端口(阶段 1 无按点任务)、存储端口(状态从文件读属宿主侧动作)。
 *
 * ★ 零真实定时器、零轮次计数:本文件的全部时间输入都来自 `ClockSource.now()` 与
 *   宿主给定的**绝对时刻**(`TurnInput.deadline`)。
 */

import { computeWindowStats } from './numeric/window-stats.js';
import { evaluateWindowDrift, isHelplessnessPattern } from './numeric/window-drift.js';
import { assembleInjection } from './injection.js';
import { DeltaT } from './time.js';
import type { ClockSource } from '../ports/clock.js';
import type { Llm } from '../ports/llm.js';
import type { WindowConfig, WindowLevels, WindowSample, WindowStats } from '../types/emotion.js';
import type { ArchiveInput, Injection, StateInput } from '../types/injection.js';
import type { LlmRequest } from '../types/llm.js';
import type { Resolved } from '../types/numeric.js';
import type { Timestamp } from '../types/time.js';

/** 一轮的**窗口样本输入**(相位 G 的输入侧;时基＝轮,`感情更新机制` L291–292)。 */
export interface TurnWindowInput {
  /** 本轮的**情绪逐维取值**(十维;窗口统计只取其中八维)。 */
  readonly emotionValues: Readonly<Record<string, number>>;
  /** 已有的历史样本(旧的在前;本轮样本由本文件追加)。 */
  readonly history: readonly WindowSample[];
  /**
   * **本回合事件的真实时刻**(秒;由**事件入口**给,如 `openEvent().at.epochSeconds`)。
   *
   * 2026-10-16 所有者裁定「**所有时间严格与现实同步**」:本层**不是时间来源**
   * ⇒ 原写法「上一轮 `atEpochSeconds + 1`」是**凭空造时刻**(`team/spec-stage1.md` B1
   * 「不许把次数当时戳」),**已删**。
   * **无事件时刻** ⇒ 调用方**不传 `window`** ⇒ 整个窗口步不跑
   * (本文件 L72 既有口径「不给 ⇒ 不跑…**不留占位数值**」),本层**不造**替身时刻。
   */
  readonly atEpochSeconds: number;
  /** 窗口配置(四组判定线未载 ⇒ 传 `null` ⇒ 结果 `undetermined`,不补默认值)。 */
  readonly config: WindowConfig;
  /**
   * 映射表的**判定线**(`WindowLevels`;**入参,不是硬编码** —— spec-fix-mememo §3 末条)。
   * 传 `null` ⇒ 漂移评估与无助形状**判不了**(`undetermined`),**不补默认线**。
   */
  readonly levels: WindowLevels | null;
}

/** 相位 G 的**窗口产出**(只留可观测的读数,不留历史)。 */
export interface TurnWindowResult {
  readonly samples: readonly WindowSample[];
  readonly stats: Resolved<WindowStats>;
  readonly effects: Resolved<readonly { readonly target: string; readonly direction: 1 | -1 }[]>;
  readonly helplessness: Resolved<boolean>;
}

/** 一次闭环的输入(两份输入 + 一句话 + 约束 + 宿主给的截止时刻)。 */
export interface TurnInput {
  /** 档案(人设) —— 第一份输入。 */
  readonly archive: ArchiveInput;
  /** 状态 —— 第二份输入(只变这一块,即可让注入不同)。 */
  readonly state: StateInput;
  /** 进来说的那一句话。 */
  readonly sentence: string;
  /** 约束(如「只输出台词」)。spec §2:三次实验用**同一约束**。 */
  readonly constraint: string;
  /**
   * **截止时刻(绝对时刻,由宿主给定)。**
   *
   * 为什么不收「秒数」:超时秒数**文档未载** ⇒ **不发明默认值**
   * (`team/spec-stage1.md` §5 第 1 条);而核心侧的一贯口径是
   * 「策略以**数据形式(绝对时刻)**下传」(`team/spec-stage0.md` §5 模型端口行)。
   * ⇒ 宿主给绝对时刻,core 由**两个时刻相减**得出预算(时间契约 B2 的唯一路径)。
   */
  readonly deadline: Timestamp;
  /**
   * **本轮的窗口样本**(可选)。给了 ⇒ `runTurn` 在收尾跑一次**相位 G 的窗口步**
   * (`computeWindowStats` ＋ `evaluateWindowDrift` ＋ `isHelplessnessPattern`),
   * 读数落在 `TurnResult.window`。
   * 不给 ⇒ 不跑(窗口结果 `undefined`),**不留占位数值**。
   */
  readonly window?: TurnWindowInput;
}

/** 把本轮的十维取值折成**一个窗口样本**(轮号＝历史里下一轮;时基＝轮)。 */
function collectWindowSamples(input: TurnWindowInput): readonly WindowSample[] {
  const last = input.history[input.history.length - 1];
  const nextRound = last === undefined ? 1 : last.roundIndex + 1;
  // 时刻**由事件入口给**(2026-10-16 裁定):`nextRound` 是**轮序号**(用户回合＝事件,不是时间),
  // 而 `atEpochSeconds` 必须是**真实时刻** ⇒ 原 `last.atEpochSeconds + 1` 已删(凭空造时刻)。
  return [...input.history, { roundIndex: nextRound, atEpochSeconds: input.atEpochSeconds, values: input.emotionValues }];
}

/** 闭环依赖的两个端口(由宿主注入;core 只认接口,不认实现)。 */
export interface TurnDeps {
  /** 模型端口(阶段 1 由桩实现)。 */
  readonly llm: Llm;
  /** 时钟端口(阶段 1 由固定时钟实现;不读真实时间)。 */
  readonly clock: ClockSource;
}

/** 一次闭环的结果(把注入、请求、回答都留在外面,便于判定 A/B/D 取证)。 */
export interface TurnResult {
  /** 起始时刻(来自时钟端口)。 */
  readonly startedAt: Timestamp;
  /** 截止时刻(宿主给定,原样下传给模型端口)。 */
  readonly deadline: Timestamp;
  /** 预算 = 截止时刻 − 起始时刻(**由两时刻相减得出**)。 */
  readonly budget: DeltaT;
  /** 送给模型的注入内容。 */
  readonly injection: Injection;
  /** 实际下传给模型端口的请求。 */
  readonly request: LlmRequest;
  /** 模型侧的回答(阶段 1 来自桩)。 */
  readonly response: string;
  /** 相位 G 的**情绪窗口读数**(未给窗口输入 ⇒ `undefined`,不造占位)。 */
  readonly window: TurnWindowResult | undefined;
}

/** 跑一次完整闭环。 */
export async function runTurn(deps: TurnDeps, input: TurnInput): Promise<TurnResult> {
  const startedAt = deps.clock.now();
  const budget = DeltaT.between(startedAt, input.deadline);

  const injection = assembleInjection(input.archive, input.state, input.constraint);

  const request: LlmRequest = {
    system: injection.text,
    messages: [{ role: 'user', content: input.sentence }],
    deadline: input.deadline,
  };

  const response = await deps.llm.complete(request);

  // 相位 G 的**情绪窗口步**(可选):五量 ＋ 映射表 ＋ 无助形状;判定线未载 ⇒ 如实 `undetermined`。
  let window: TurnWindowResult | undefined;
  if (input.window !== undefined) {
    const samples = collectWindowSamples(input.window);
    const stats = computeWindowStats(samples, input.window.config);
    const levels = input.window.levels;
    const missingLevels: { readonly status: 'undetermined'; readonly reason: string } = {
      status: 'undetermined',
      reason: '判定线(WindowLevels)未由调用方给出 ⇒ 不补默认线(spec-fix-mememo §3)',
    };
    const usable = stats.status === 'resolved' && levels !== null;
    window = {
      samples,
      stats,
      effects: usable ? evaluateWindowDrift(stats.value, levels) : missingLevels,
      helplessness: usable ? isHelplessnessPattern(stats.value, levels) : missingLevels,
    };
  }

  return {
    startedAt,
    deadline: input.deadline,
    budget,
    injection,
    request,
    response,
    window,
  };
}
