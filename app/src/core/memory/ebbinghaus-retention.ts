/**
 * core/memory/ebbinghaus-retention.ts —— **§5.2 艾宾浩斯遗忘曲线：形状句与四点保留率**（资产 `记忆系统.md` L304–L313）
 *
 * ## 出处（原样句）
 * L304「## 5.2 艾宾浩斯遗忘曲线」；L306「遗忘率**起初最快,后逐渐减慢**,到最后保持水平不再降低:」；
 * L310「| 20 分钟 | ~58%(遗忘 41.8%) |」；L311「| 1 小时 | 44.2% |」；L312「| 1 天 | 33.7% |」；L313「| 1 周 | 25% |」。
 *
 * ## 本条补的是什么
 * 改前：`grep -rn "遗忘率|44.2|33.7|20 分钟" app/src/core/memory` ⇒ **0 命中**
 *   （`natural-forgetting.ts` 只有「遗忘度随时间上升」这一条**方向**，`oblivion.ts` 只有模糊门槛）
 *   ⇒ 曲线的**形状句**与**四点保留率**无处可查：
 *   实现可以自造一条形状相反（起初最慢）或表外时间点的曲线，**代码不报错**。
 *
 * ## 数值纪律（R9）
 * 本文件**不新增任何数值**：`20 分钟／58%／41.8%／1 小时／44.2%／1 天／33.7%／1 周／25%` 全部照抄 L310–L313；
 *   `304/306/310–313` 只是资产行号。**表外时间点一律拒收**（不代拟、不插值、不补 0）。
 * 本单（`batch-memory`）追加的**运行时曲线**只做三件事：四点查值／`1 周`后的**平尾**（L306「到最后保持水平不再降低」）／
 *   两点之间与首点之前一律 `undetermined`（**插值形式未载**，不代拟）；时间单位换算表见 `UNIT_MINUTES`（换算不是新数值）。
 */

import { undeterminedBecause } from '../numeric/undetermined.js';
import type { Resolved } from '../../types/numeric.js';

/** L306 原样（形状句：起初最快 → 逐渐减慢 → 到最后不再降低）。 */
export const RETENTION_SHAPE = '遗忘率起初最快,后逐渐减慢,到最后保持水平不再降低';

/** L310–L313 原样：四点保留率（`line` 只作出处标注；`retained`/`forgotten` 照抄，未换算）。 */
export const RETENTION_POINTS = [
  { at: '20 分钟', retained: '~58%', forgotten: '41.8%', line: 310 },
  { at: '1 小时', retained: '44.2%', line: 311 },
  { at: '1 天', retained: '33.7%', line: 312 },
  { at: '1 周', retained: '25%', line: 313 },
] as const;

/** 一次曲线申报：`at`＝时间点（须为表内四点之一），`shape`＝申报的形状句。 */
export interface RetentionSpec { readonly at: string; readonly shape: string }

const squash = (text: string): string => text.replace(/[|*`>。「」]/gu, '').replace(/\s+/gu, '');

/**
 * 曲线申报的核对（L304–L313，**只判**）。
 * - 时间点不在 L310–L313 四点内（自造点／插值点）⇒ **抛错**（不代拟第四个点）；
 * - 形状句与 L306 原样不一致（改写成「起初最慢」一类）⇒ **抛错**。
 */
export function requireRetentionPoint(spec: RetentionSpec): string {
  const row = RETENTION_POINTS.find((item) => item.at === spec.at);
  if (row === undefined) {
    throw new Error(`遗忘曲线的保留率只有表内四行(L310–L313:${RETENTION_POINTS.map((item) => item.at).join('／')});收到 ${JSON.stringify(spec.at)}`);
  }
  if (squash(spec.shape) !== squash(RETENTION_SHAPE)) {
    throw new Error(`遗忘曲线的形状只有 L306 这一句:${RETENTION_SHAPE};收到 ${JSON.stringify(spec.shape)}`);
  }
  return row.retained;
}

// ───────────────────────── 运行时曲线（本单 batch-memory 补：原来只有「登记」，没有可求值的曲线） ─────────────────────────

/**
 * **单位换算表**（`1 分钟 = 1`／`1 小时 = 60`／`1 天 = 24 小时`／`1 周 = 7 天`）。
 *
 * ⚠️ 这四个数是**时间单位换算**（小学换算，非资产给的遗忘参数），**不属 R9 的「新数值」**；
 *   资产 L310–L313 的时间点字面（`20 分钟／1 小时／1 天／1 周`）原样保留在 `RETENTION_POINTS`。
 */
const UNIT_MINUTES: readonly { readonly unit: string; readonly minutes: number }[] = [
  { unit: '分钟', minutes: 1 },
  { unit: '小时', minutes: 60 },
  { unit: '天', minutes: 1440 },
  { unit: '周', minutes: 10080 },
];

/** L306 原样（「到最后保持水平不再降低」）＝曲线的**平尾**口径。 */
export const RETENTION_TAIL_RULE = '到最后保持水平不再降低';

/** 把 L310–L313 的时间点字面换算成分钟（表外单位 ⇒ 抛错，不猜）。 */
export function minutesOfLabel(label: string): number {
  const matched = /^(\d+)\s*(分钟|小时|天|周)$/u.exec(label);
  if (matched === null) {
    throw new Error(`时间点只认「数字+单位(分钟/小时/天/周)」形如 L310–L313 的字面;收到 ${JSON.stringify(label)}`);
  }
  const unit = UNIT_MINUTES.find((item) => item.unit === matched[2]);
  if (unit === undefined) throw new Error(`未知时间单位:${String(matched[2])}`);
  const amount = Number(matched[1]);
  if (!(amount > 0)) throw new Error(`时间点必须为正:${JSON.stringify(label)}`);
  return amount * unit.minutes;
}

/** 四点的**数值形态**（由 `RETENTION_POINTS` 派生：保留率只登记在那一处，本表不重复写数）。 */
export interface RetentionPointNumeric {
  readonly at: string;
  readonly minutes: number;
  /** 保留率百分数（`~58%` ⇒ `58`；`~` 是资产 L310 的约号）。 */
  readonly retained: number;
  readonly line: number;
}

export const RETENTION_DOMAIN: readonly RetentionPointNumeric[] = RETENTION_POINTS.map((point) => ({
  at: point.at,
  minutes: minutesOfLabel(point.at),
  retained: Number.parseFloat(point.retained.replace('~', '')),
  line: point.line,
}));

/**
 * **运行时曲线读数**：给定「距记忆形成经过的分钟数」，返回保留率（百分数）。
 *
 * 口径（**只做资产说过的三件事**）：
 * - 恰好落在 L310–L313 四点之一 ⇒ 返回该点保留率；
 * - 晚于最后一点（`1 周`）⇒ **平尾**：取最后一点的值（L306「到最后保持水平不再降低」）；
 * - 落在两点之间 ⇒ `undetermined`（**插值形式文档未载**：四个点之间怎么连，资产没说 ⇒ 不代拟、不线性化）；
 * - 早于首点（`20 分钟`）⇒ `undetermined`（首点之前未载）。
 *
 * 拒收：非有限数／负数 ⇒ **抛错**（时间是单向的实数，L313 之后仍是「经过的时间」）。
 */
export function retentionAt(elapsedMinutes: number): Resolved<number> {
  if (typeof elapsedMinutes !== 'number' || !Number.isFinite(elapsedMinutes)) {
    throw new Error(`经过时长必须是有限数(分钟),收到 ${String(elapsedMinutes)}`);
  }
  if (elapsedMinutes < 0) {
    throw new Error(`经过时长不得为负(L310–L313 的时间点从 20 分钟起算),收到 ${String(elapsedMinutes)}`);
  }
  const points = RETENTION_DOMAIN;
  const last = points[points.length - 1];
  const exact = points.find((point) => point.minutes === elapsedMinutes);
  if (exact !== undefined) return { status: 'resolved', value: exact.retained };
  if (last === undefined) return undeterminedBecause('保留率表为空(schema 未载)⇒ 曲线不可算');
  if (elapsedMinutes > last.minutes) return { status: 'resolved', value: last.retained };
  return undeterminedBecause(
    `经过 ${String(elapsedMinutes)} 分钟落在表内两点之间 ⇒ 插值形式文档未载(L310–L313 只给四点)⇒ 不代拟形状`,
  );
}

/**
 * **形状句的可执行判据**（L306「遗忘率**起初最快,后逐渐减慢**,到最后保持水平不再降低」）。
 *
 * 返回**违例清单**（空＝与形状句相符）：
 * - 行数 < 2 ⇒ 违例（「起初／后来」无从比较）；
 * - 时间点不递增 ⇒ 违例；
 * - 保留率**上升** ⇒ 违例（「遗忘率…不再降低」的反面：保留率不许回升）；
 * - 相邻段的**遗忘速率**（`Δ保留率/Δ分钟`，取绝对值）**增大** ⇒ 违例（「起初最快,后逐渐减慢」的反面）。
 */
export function retentionShapeViolations(rows: readonly { readonly minutes: number; readonly retained: number }[] = RETENTION_DOMAIN): readonly string[] {
  const violations: string[] = [];
  if (rows.length < 2) violations.push(`表内至少两点才能谈形状(L306),收到 ${String(rows.length)} 点`);
  for (let index = 1; index < rows.length; index += 1) {
    const previous = rows[index - 1];
    const current = rows[index];
    if (previous === undefined || current === undefined) continue;
    if (!(current.minutes > previous.minutes)) violations.push(`第 ${String(index + 1)} 点时间未递增(${String(previous.minutes)} → ${String(current.minutes)})`);
    if (current.retained > previous.retained) violations.push(`第 ${String(index + 1)} 点保留率回升(${String(previous.retained)} → ${String(current.retained)}):遗忘不是可逆的(L306)`);
  }
  const rates: number[] = [];
  for (let index = 1; index < rows.length; index += 1) {
    const previous = rows[index - 1];
    const current = rows[index];
    if (previous === undefined || current === undefined) continue;
    const span = current.minutes - previous.minutes;
    if (!(span > 0)) continue;
    rates.push(Math.abs((current.retained - previous.retained) / span));
  }
  for (let index = 1; index < rates.length; index += 1) {
    const previous = rates[index - 1];
    const current = rates[index];
    if (previous === undefined || current === undefined) continue;
    if (current > previous) violations.push(`第 ${String(index + 1)} 段遗忘速率变大(${String(previous)} → ${String(current)}):与 L306「起初最快,后逐渐减慢」相反`);
  }
  return violations;
}
