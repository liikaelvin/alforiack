/**
 * core/proactive.ts —— **主动判断核心**（纯函数 · 时钟注入 · 不调模型 · 一批多条念头）
 *
 * 口径：`team/spec-proactive.md` §1（两条腿并列，频率随腿）§2（料必须从断面/记忆指得出来，指不出不许开口）
 *       ＋所有者裁定「连珠炮＝一批多条念头」（本批派单）；**率**一律取 `core/proactive-rate.ts`（`max(时间腿,情绪腿)`），
 *       本文件**不引入任何情绪释放系数**、不读系统时间（`now` 传入）、无默认数值（上限／间隔读配置 `batch` 段）。
 * 候选规则：跌破 `τ` 的记忆＝「她无端想起」（`faded`，按遗忘度降序）；
 *       情绪腿有信号（`emoLeg>0`）时再补「刚说过的」（`recent`，按 `lastMentionedAt` 降序）；
 *       总数 ≤ `N`，同批第 i 条排在 `now + i*g`（排队时刻，不改真实事件时刻）。
 *
 * ## 〔B-39〕上限与间隔**拆成两轴**（方案 §4／§5）
 * - `N = clamp(round(nMin + (nMax−nMin)·emoLeg·(0.4+0.6ex)·(0.7+0.6anx)), nMin, nMax)` ← **表达性 `ex` 阀门 ＋ 焦虑加码**；
 * - `g = clamp(gMax − (gMax−gMin)·(0.75·anx + 0.25·ex), gMin, gMax)` ← **焦虑为主**（急是焦虑的直接表现）。
 * 两者**各自独立求值** ⇒ 「表达性高 ⇒ 上限大」「焦虑高 ⇒ 间隔短」，2×2 四点可独立变化（`_tmp/b39/emoLeg-batch.md` ⑥）。
 * `emoLeg=0` ⇒ `N=nMin`（**硬闸**：衰减腿不连珠炮，规格 §14-15）。定点：`emoLeg=0.8, ex=anx=0.5 ⇒ N=4`、`g=3`（今天的值）。
 * 判据脚本：`_tmp/pr-core/selfrun.mjs`；报告：`app/reports/proactive-core.md`、`app/reports/REVIEW-B39-proactive-fn.md`。
 */
import {
  batchSizeOf,
  gapSecondsOf,
  proactiveRate,
  type ProactiveAxes,
  type ProactiveBatchConfig,
  type ProactiveRateConfig,
  type RateMemory,
} from './proactive-rate.js';
import type { Snapshot } from './snapshot.js';

/** 本件配置＝率的配置 ＋ 一批的规矩（同一个 `app/data/proactive-config.json`）。
 *  〔B-39〕`batch` 现为必填派生量段（缺段 ⇒ 抛，见 `shouldInitiate`）。 */
export type ProactiveInitiateConfig = ProactiveRateConfig & { readonly batch: ProactiveBatchConfig };
/** 料的来源：`faded`＝淡化到阈下（没说完／很久前模糊），`recent`＝刚说过（情绪腿带的联想）。 */
export type ThoughtKind = 'faded' | 'recent';
/** 一条候选＝一个念头（一条记忆）；`atEpochSeconds` 是**本批排队时刻**，不是事件真实时刻。 */
export interface ThoughtCandidate {
  readonly memoryId: string; readonly kind: ThoughtKind; readonly fadedness: number;
  readonly lastMentionedAt: number; readonly atEpochSeconds: number;
}
/** 记忆条目（`text` 有则带上，供开口时指认「这条料是什么」）。 */
export interface ThoughtMemory extends RateMemory { readonly text?: string }
/** 判断结果：两腿读数、这一批的规矩（现算的 N／g）、一批候选、是否开口及原因。 */
export interface ProactiveDecision {
  readonly initiate: boolean; readonly rate: number; readonly timeLeg: number; readonly emoLeg: number;
  /** 〔B-39〕这一批现算的上限（`N`）与同批间隔（`g` 秒）。 */
  readonly maxCandidates: number; readonly gapSeconds: number;
  readonly recallThreshold: number; readonly span: number;
  readonly candidates: readonly ThoughtCandidate[]; readonly candidate?: ThoughtCandidate; readonly reason: string;
}

/** **主动判断**：一批可多条念头；无候选 ⇒ `initiate:false` 且带原因（不编料）。 */
export function shouldInitiate(
  snapshot: Pick<Snapshot, 'character'>, memory: readonly ThoughtMemory[], now: number,
  config: ProactiveInitiateConfig, axes: ProactiveAxes,
): ProactiveDecision {
  if (!config.batch) throw new Error('proactive-config 缺 batch 段（一批的规矩只在配置里，代码不补默认值）');
  if (!config.batch.maxCandidates) throw new Error('proactive-config 缺 batch.maxCandidates 段（〔B-39〕上限是派生量，代码不补默认值）');
  if (!config.batch.gapSeconds) throw new Error('proactive-config 缺 batch.gapSeconds 段（〔B-39〕间隔是派生量，代码不补默认值）');
  const { rate, timeLeg, emoLeg, recallThreshold, span } = proactiveRate({ snapshot, memory, now, config, axes });
  // 〔B-39〕上限与间隔：两轴各自现算（同一批用**同一个** emoLeg，不重算）。
  const maxCandidates = batchSizeOf(config.batch.maxCandidates, emoLeg, axes);
  const gapSeconds = gapSecondsOf(config.batch.gapSeconds, axes);
  if (!Number.isInteger(maxCandidates) || maxCandidates < 1) throw new Error(`一批上限必须是 ≥1 的整数（现值 ${String(maxCandidates)}；不补默认值）`);
  if (!Number.isFinite(gapSeconds) || gapSeconds < 0) throw new Error(`同批间隔必须 ≥0（现值 ${String(gapSeconds)}；不补默认值）`);
  const faded: { entry: ThoughtMemory; fadedness: number }[] = [];
  const recent: ThoughtMemory[] = [];
  for (const entry of memory) {
    const one = proactiveRate({ snapshot, memory: [entry], now, config, axes }).timeLeg;
    if (one > 0) faded.push({ entry, fadedness: one }); else recent.push(entry);
  }
  faded.sort((a, b) => b.fadedness - a.fadedness || a.entry.id.localeCompare(b.entry.id));
  const picked: { entry: ThoughtMemory; kind: ThoughtKind; fadedness: number }[] = faded
    .map((row) => ({ entry: row.entry, kind: 'faded' as const, fadedness: row.fadedness }));
  if (picked.length < maxCandidates && emoLeg > 0) {
    const byRecency = [...recent].sort((a, b) => b.lastMentionedAt - a.lastMentionedAt || a.id.localeCompare(b.id));
    for (const entry of byRecency.slice(0, maxCandidates - picked.length)) picked.push({ entry, kind: 'recent', fadedness: 0 });
  }
  const candidates: ThoughtCandidate[] = picked.slice(0, maxCandidates).map((row, index) => ({
    memoryId: row.entry.id, kind: row.kind, fadedness: row.fadedness,
    lastMentionedAt: row.entry.lastMentionedAt, atEpochSeconds: now + index * gapSeconds,
  }));
  const legs = `率=${rate.toFixed(3)}=max(时间腿 ${timeLeg.toFixed(3)}, 情绪腿 ${emoLeg.toFixed(3)})`;
  const shape = `一批上限 ${String(maxCandidates)}、同批间隔 ${String(gapSeconds)}s、τ ${String(recallThreshold)}、span ${String(span)}`;
  if (candidates.length === 0) {
    return { initiate: false, rate, timeLeg, emoLeg, maxCandidates, gapSeconds, recallThreshold, span, candidates, reason: memory.length === 0
      ? `不开口：记忆库为空（无料可提，不编）；${legs}；${shape}`
      : `不开口：无候选（无记忆跌破 τ，情绪腿无信号）；${legs}；${shape}` };
  }
  const fadedCount = candidates.filter((row) => row.kind === 'faded').length;
  const rule = `一批 ${String(candidates.length)} 条（faded ${String(fadedCount)}／recent ${String(candidates.length - fadedCount)}）≤上限 ${String(maxCandidates)}，同批间隔 ${String(gapSeconds)}s；${legs}`;
  return { initiate: true, rate, timeLeg, emoLeg, maxCandidates, gapSeconds, recallThreshold, span, candidates, candidate: candidates[0], reason: rule };
}
