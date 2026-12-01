/**
 * core/numeric/consolidation-curve.ts —— **遗忘度曲线三参（PO-18）＋巩固上限（PO-17）**
 *
 * ## 所有者口径（2026-10-16，逐字照抄派单）
 * PO-18「巩固默认＝**最低保留 20%**／**约 3 天后明显下降**／**曲线缓**（写明参数映射）」；
 * PO-17「Cap **只降不升**（追认）」。
 *
 * ## 参数映射（三句 → 三参，逐句给约束式；缺依据处标「**团队构造**」）
 * 1. 「最低保留 20%」⇒ 遗忘度上限 `F_max ≤ 100 − 20 = 80`，**取等号 ⇒ `fMax = 80`**；收敛性：`F(∞) = F_max` ⇒ 保留率 ≥ 20% 恒成立。
 * 2. 「约 3 天后明显下降」⇒ 半衰期 `t* = 259200 s`（3 天）：`F(t*) = F_max/2 = 40`；判据**用等式机检**，不用「明显」二字的释义（释义因人而异 ⇒ 不进判据）。
 *    ⚠️ **「半衰期」这个读法是团队动作**（`记忆系统.md:306` 只写曲线性质；`:321` 的「遗忘度超 70 → 模糊」是另一刻度）⇒ 登记在批准文件 `mapping` 里，不称有据。
 * 3. 「曲线缓」⇒ `α` **由 t* 决定**（不是独立拍数）：`F(t*) = F_max/2 ⇒ (1+1)^(−α) = 1/2 ⇒ α = ln2/ln2 = 1`；该 α 下 `F′` 严格递减、`F` 严格凹（`记忆系统.md:306`「遗忘率**起初最快,后逐渐减慢**,到最后保持水平不再降低」）。
 *
 * ## ⚠️ 照实并列（不调和）
 * 本项三参**不是** `记忆系统.md:310–313` 四锚点（20min 58%／1h 44.2%／1d 33.7%／1w 25%）的拟合结果：
 * 实跑读数 = 遗忘度 `[0.4, 1.1, 20.0, 56.0]`（对实测 `[41.8, 55.8, 66.3, 75.0]`，RMS 42.47 点）；
 * 同形在三参另取值下最佳拟合 RMS 仍 29.40 点 ⇒ **「四锚点拟合」与所有者三句口径在本形下不可兼得**。
 * 读数与冲突登记在 `app/data/approved-values-memory.json` 的 `anchorReadings`／`conflictNote`，**由所有者/核验方裁**。
 *
 * ## PO-17（Cap 只降不升）
 * 「追认」＝原 `app/src/core/memory/consolidation.ts` 的暂定口径**转正**：`capIncreaseAllowed` 默认 false、
 * 更宽等级 ⇒ 抛错。本文件只提供**判据与点值表**，写入点仍是 `consolidation.ts`（本单不新增写入口）。
 */

import { inTeamRange } from './mem-approved.js';
import type { ForgettingCurve, TeamRange } from './mem-approved.js';
import type { Resolved } from '../../types/numeric.js';

/** 巩固级别的三个合法值（资产 `记忆系统.md` L216「普通 / 重要 / 核心」）。〔B-39〕只导出类型，点值仍在下面那张表里。 */
export type ConsolidationLevel = '普通' | '重要' | '核心';

/** 巩固上限三级点值（**已载**，本单照抄不自定：`记忆系统.md:370–373`；`参数清单.md:282` #58）。 */
export const CAP_BY_LEVEL: Readonly<Record<ConsolidationLevel, number>> = { 普通: 100, 重要: 60, 核心: 20 };

/** 遗忘度刻度上界（`记忆系统.md:215`「**遗忘度** ｜ **0–100**,随时间上升」）。 */
export const FORGETTING_SCALE_MAX = 100;

/** 本项的接收入参区间（越界 ⇒ **抛错**；区间出处见批准文件 `acceptedRanges`）。 */
export const CURVE_ACCEPTED_RANGES: Readonly<Record<'fMax' | 'tStarSeconds', TeamRange>> = {
  fMax: { low: 0, high: 80 },
  tStarSeconds: { low: 60, high: 2592000 },
};

/** 一条曲线读数（带**出处字符串**，便于把「哪个通道来的」写进留档）。 */
export interface ForgettingReading {
  readonly atEpochSeconds: number;
  /** 自上次巩固/写入以来的**真实秒数**（`spec-memory-three-quantities.md` §2.2 的 `t`）。 */
  readonly elapsedSeconds: number;
  readonly forgetting: number;
  readonly retention: number;
  readonly source: string;
}

/** 曲线三参的出处（`app/data/approved-values-memory.json` 的 `mem.forgetting_curve`）。 */
export const CURVE_SOURCE = 'mem.forgetting_curve（PO-18，所有者 2026-10-16）';

/**
 * 曲线三参的**取值范围检查**（越界 ⇒ 抛错，**不静默夹住**）。
 * `fMax < 0` ⇒ 抛错（遗忘度不能为负）；`fMax > 100` ⇒ 抛错（越出 0–100 刻度）；`t* <= 0` ⇒ 抛错；`α <= 0` ⇒ 抛错。
 */
export function requireCurveInRange(curve: ForgettingCurve): ForgettingCurve {
  if (!inTeamRange(curve.fMax, CURVE_ACCEPTED_RANGES.fMax)) {
    throw new Error(
      `曲线 fMax 越界：${String(curve.fMax)} ∉ [${String(CURVE_ACCEPTED_RANGES.fMax.low)}, ${String(CURVE_ACCEPTED_RANGES.fMax.high)}]；` +
        '上界 80 ＝ 所有者口径「最低保留 20%」的约束式（100 − 20），下界 0 ＝ 遗忘度不能为负（记忆系统.md:215 的 0–100 刻度）',
    );
  }
  if (!inTeamRange(curve.tStarSeconds, CURVE_ACCEPTED_RANGES.tStarSeconds)) {
    throw new Error(
      `曲线半衰期 t* 越界：${String(curve.tStarSeconds)} s ∉ [${String(CURVE_ACCEPTED_RANGES.tStarSeconds.low)}, ${String(CURVE_ACCEPTED_RANGES.tStarSeconds.high)}] s；` +
        '下界 60 s ＝ 资产刻度最小档（分钟量级），上界 2592000 s ＝ 30 天',
    );
  }
  if (!(curve.alpha > 0)) throw new Error(`曲线 α 必须 > 0（α ≤ 0 ⇒ F′ 不收敛且含义相反），收到 ${String(curve.alpha)}`);
  return curve;
}

/**
 * `F(t) = fMax·(1 − (1 + t/t*)^(−α))`，`t` ＝自上次巩固/写入以来的**真实秒数**。
 * `t < 0` ⇒ **抛错**（`spec-time-traceability.md:41`「时间**单调前进**；**倒流不推进、不生效**」）。
 */
export function forgettingByCurve(curve: ForgettingCurve, elapsedSeconds: number): number {
  requireCurveInRange(curve);
  if (!Number.isFinite(elapsedSeconds)) throw new Error(`t 必须是有限秒数，收到 ${String(elapsedSeconds)}`);
  if (elapsedSeconds < 0) {
    throw new Error(`t 不得为负（时间单调前进；spec-time-traceability §「倒流不推进」），收到 ${String(elapsedSeconds)}`);
  }
  return curve.fMax * (1 - Math.pow(1 + elapsedSeconds / curve.tStarSeconds, -curve.alpha));
}

/** 一条曲线的读数（`elapsedSeconds = at − since`；`at < since` ⇒ **抛错**，不按 0 顶）。 */
export function forgettingReading(
  curve: ForgettingCurve,
  atEpochSeconds: number,
  sinceEpochSeconds: number,
): ForgettingReading {
  if (!Number.isFinite(atEpochSeconds) || !Number.isFinite(sinceEpochSeconds)) {
    throw new Error('时刻必须是有限秒数（记忆系统.md:705「基于真实时间戳计算」）');
  }
  if (atEpochSeconds < sinceEpochSeconds) {
    throw new Error(`时刻倒流：${String(atEpochSeconds)} < ${String(sinceEpochSeconds)}（时间单调前进）`);
  }
  const elapsedSeconds = atEpochSeconds - sinceEpochSeconds;
  const forgetting = forgettingByCurve(curve, elapsedSeconds);
  return { atEpochSeconds, elapsedSeconds, forgetting, retention: FORGETTING_SCALE_MAX - forgetting, source: CURVE_SOURCE };
}

/**
 * **巩固-检索的遗忘度**（PO-18 通道②，与曲线分列，避免两个通道在曲线上打架）：
 * `F ← min( F_曲线 , F·(1−η) )`，`η` ＝巩固-检索下压系数（团队区间 [0.1,0.3]；**点值由调用方传**，
 * 不传 ⇒ `undetermined`，**本函数不填缺省**）。
 *
 * 拒收：`F` 非有限 / 小于 0 ⇒ **抛错**；`η` 未传 ⇒ `undetermined`；`η ≤ 0` ⇒ **抛错**、`η ≥ 1` ⇒ **抛错**
 * （`η ≥ 1` 把遗忘度压到 ≤ 0 ⇒ 越过「遗忘度 0–100」的下沿，语义未载 ⇒ 不收）。
 */
export function forgettingAfterConsolidationRetrieval(
  curveForgetting: number,
  eta: number | null | undefined,
): Resolved<number> {
  if (!Number.isFinite(curveForgetting) || curveForgetting < 0) {
    throw new Error(`遗忘度必须是 ≥ 0 的有限数（记忆系统.md:215 的 0–100 刻度），收到 ${String(curveForgetting)}`);
  }
  if (typeof eta !== 'number' || !Number.isFinite(eta)) {
    return {
      status: 'undetermined',
      reason:
        'η（巩固-检索下压系数，团队区间 [0.1,0.3]，见 app/data/approved-values-memory.json 的 mem.consolidation_retrieval_eta）' +
        '必须由调用方显式传入；本函数不代取批准文件、不填缺省',
    };
  }
  if (!(eta > 0)) throw new Error(`η 必须 > 0（记忆系统.md:338「遗忘度下降」），收到 ${String(eta)}`);
  if (eta >= 1) {
    throw new Error(`η 必须 < 1（η ≥ 1 会把遗忘度压到 ≤ 0，越过 0–100 的下沿且语义未载），收到 ${String(eta)}`);
  }
  return { status: 'resolved', value: Math.min(curveForgetting, curveForgetting * (1 - eta)) };
}

/**
 * **PO-17 判据**：给定改写前/后的上限，是否**违反「只降不升」**。
 * 违反＝`after > before`；**相等不算违反**（只降不升允许不动）。
 * `before` 未知（从未巩固过）⇒ 返回 `false`（**不发明基线**：没有旧上限就无所谓「升」）。
 */
export function violatesCapMonotonicity(before: number | null, after: number): boolean {
  if (!Number.isFinite(after)) throw new Error(`上限必须是有限数，收到 ${String(after)}`);
  if (before === null) return false;
  if (!Number.isFinite(before)) throw new Error(`旧上限必须是有限数，收到 ${String(before)}`);
  return after > before;
}

/** 巩固等级 → 上限点值（`参数清单.md:282` #58 已载；**本函数不发明第四个等级**）。 */
export function capForLevel(level: '普通' | '重要' | '核心'): number {
  return CAP_BY_LEVEL[level];
}
