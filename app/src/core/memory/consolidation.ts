/**
 * core/memory/consolidation.ts —— **巩固 → 上限（`Cap`）路径**（补 `impl-mem-three-checks.md` §2 未实现第 1 条）
 *
 * ## 出处（原样句）
 * - 三级表：`记忆系统.md` **L370–373**「普通 100 ／ 重要 60 ／ 核心 20」；参数 `参数清单.md:282`（`#58` ✅ 有值）。
 * - 算式：`app/reports/spec-memory-three-quantities.md:61`「`Cap_i ← Cap_level(level_i)`…`F_i ← min( F_i , Cap_i )`
 *   （**巩固当场封顶，不是渐近**）」。**只降不升＝ PO-17 追认（2026-10-16 所有者批）**。
 * - 触发三条件（已载，不在本函数里判定）：`记忆系统.md:366–368`（情感强度 ≥8 ／ 连续 ≥3 轮检索 ／ 显式 `//记住`）。
 *
 * ## 本文件补的是什么
 * 改前：`app/src/core/memory/**` 内「巩固-上限」**无任何写点**（未实现，见 `impl-mem-three-checks.md:35`）
 *      ⇒ 上开算式**无处落地**，只由 spec 描述。
 * 现在：`applyConsolidation` 是 `Cap` 的**唯一产品写点**；它**只写 `retentionCeiling`**，一并不碰 `activation`
 *      （`A` 已有条的唯一写点仍是检索-使用 `library.ts:112`，本文件不新增 `A` 的写点）。
 *
 * ## 数值纪律
 * - 三级点值 `100/60/20`＝**已载**（`参数清单.md:282`）；单点表搬到 `core/numeric/consolidation-curve.ts`，本文件**只引用、不重写**。
 * - 巩固-检索的下压系数 `η`：**PO-18 已取值**（所有者 2026-10-16 批；团队区间 [0.1,0.3]，点值见
 *   `app/data/approved-values-memory.json` 的 `mem.consolidation_retrieval_eta`）⇒ 仍**由调用方传入**；
 *   缺 ⇒ `undetermined`（**不代取批准文件、不填硬编码默认值**）。
 * - 遗忘形状三参（`F_max`／`t*`／`α`）：**PO-18 已取值**（同上批准文件 `mem.forgetting_curve`）⇒ 曲线读数在
 *   `core/numeric/consolidation-curve.ts`，本文件**不发明形状**。
 * - 「只降不升」＝ **PO-17：所有者 2026-10-16 追认**（原 spec §6-O4 暂定项 ⇒ 转正）；判据在
 *   `core/numeric/consolidation-curve.ts` 的 `violatesCapMonotonicity`，本文件按该判据拒收升格。
 */

import { requireNumber, undeterminedBecause } from '../numeric/undetermined.js';
import { CAP_BY_LEVEL, violatesCapMonotonicity } from '../numeric/consolidation-curve.js';
import type { Resolved } from '../../types/numeric.js';
import type { MemoryEntry } from '../../types/memory.js';

/** 一次巩固事件（三个触发条件在**调用方**判定后传入，本函数不代判）。 */
export interface ConsolidationEvent {
  readonly entryId: string;
  /** 巩固等级（内存键与资产 L370–373 的表同字面）。 */
  readonly level: '普通' | '重要' | '核心';
  /** 巩固发生时刻（epoch 秒；本函数只透传，不参与 `Cap` 取值）。 */
  readonly atEpochSeconds: number;
  /** 巩固-检索的下压系数 `η`（**PO-18 已取值**：团队区间 [0.1,0.3]，点值见批准文件）；不传 ⇒ 下压部分 `undetermined`。 */
  readonly afterRetrievalEta?: number;
  /** 是否允许升格（**PO-17 追认「只降不升」**）；不传 ⇒ 按该口径**不允许**。 */
  readonly capIncreaseAllowed?: boolean;
}

/** 一次巩固的结果留档：改前／改后上限＋下压量（下压量未定 ⇒ `afterRetrieval` 为 `undetermined`）。 */
export interface ConsolidationOutcome {
  readonly entryId: string;
  readonly level: ConsolidationEvent['level'];
  readonly atEpochSeconds: number;
  /** 改前上限（从未巩固过 ⇒ `null`，不拿 100 顶）。 */
  readonly ceilingBefore: number | null;
  readonly ceilingAfter: number;
  readonly ceilingChanged: boolean;
  /** 下压量留档：`η` 或 `F` 缺 ⇒ `undetermined`（不代拟、不填 0）。字段名同避 `cap:`（见 `types/memory.ts:80`）。 */
  readonly afterRetrieval: Resolved<{ readonly amount: number | null; readonly eta: number | null }>;
}

/**
 * **巩固 → 上限**：把该条的 `retentionCeiling` 置为该等级的点值；`afterRetrievalEta` 在场时**同时给出**下压量
 * `F·η`（`F`＝该条当前遗忘度，由调用方按形状算出后传入；本函数不发明形状）。
 *
 * 拒收：`η` 不是正有限数 ⇒ **抛错**（`η` 的符号由 `记忆系统.md:338`「遗忘度下降」定：必须 > 0）；
 * 「只降不升」且事件等级**更宽**（`capAfter > capBefore`）⇒ **抛错**，除非显式传 `capIncreaseAllowed: true`。
 */
export function applyConsolidation(
  library: readonly MemoryEntry[],
  event: ConsolidationEvent,
  forgettingNow?: number,
): { readonly library: readonly MemoryEntry[]; readonly outcome: ConsolidationOutcome } {
  const ceilingAfter = CAP_BY_LEVEL[event.level];
  const entry = library.find((item) => item.id === event.entryId);
  if (entry === undefined) throw new Error(`记忆库中没有 ${event.entryId}`);
  const ceilingBefore = entry.retentionCeiling ?? null;
  const increaseAllowed = event.capIncreaseAllowed === true;
  if (violatesCapMonotonicity(ceilingBefore, ceilingAfter) && !increaseAllowed) {
    throw new Error(
      `巩固-上限只降不升（**PO-17：所有者 2026-10-16 追认**，原 spec §6-O4 暂定项）：` +
        `${event.entryId} 由 ${String(ceilingBefore)} 升向 ${String(ceilingAfter)} 被拒；` +
        '确需升格请显式传 capIncreaseAllowed=true（该裁定归所有者）',
    );
  }
  const eta = typeof event.afterRetrievalEta === 'number' && Number.isFinite(event.afterRetrievalEta) ? event.afterRetrievalEta : null;
  let afterRetrieval: ConsolidationOutcome['afterRetrieval'];
  if (eta === null) {
    // `η` 已在批准表取到值（`app/data/approved-values-memory.json` 的 `mem.consolidation_retrieval_eta`，团队区间 [0.1,0.3]）
    // ⇒ 这里不再借「未定输入」来说明；**缺省点值为工程动作** ⇒ 仍由调用方显式传入，本函数不代取文件。
    afterRetrieval = undeterminedBecause(
      'η（巩固-检索下压系数）未由调用方传入：团队区间 [0.1,0.3]、点值见 app/data/approved-values-memory.json' +
        '（mem.consolidation_retrieval_eta）；本函数不代取批准文件、不填硬编码缺省',
    );
  } else {
    if (!(eta > 0)) {
      throw new Error(`巩固-检索的 η 必须为正（记忆系统 L338「遗忘度下降」），收到 ${String(eta)}`);
    }
    const f = requireNumber(forgettingNow, 'mem.forgetting_now');
    afterRetrieval = f.status === 'undetermined'
      ? undeterminedBecause('遗忘度 F 未由调用方给出（曲线读数见 core/numeric/consolidation-curve.js）⇒ 下压量 F·η 未定')
      : { status: 'resolved', value: { amount: f.value * eta, eta } };
  }
  const next = library.map((item) =>
    item.id === event.entryId ? { ...item, retentionCeiling: ceilingAfter } : item,
  );
  return {
    library: next,
    outcome: {
      entryId: event.entryId,
      level: event.level,
      atEpochSeconds: event.atEpochSeconds,
      ceilingBefore,
      ceilingAfter,
      ceilingChanged: ceilingBefore !== ceilingAfter,
      afterRetrieval,
    },
  };
}
