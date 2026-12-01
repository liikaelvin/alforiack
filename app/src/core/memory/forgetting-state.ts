/**
 * core/memory/forgetting-state.ts —— 管道 10 的**产品读口**：真实 Δt → 遗忘度 →（可为空）模糊态
 *
 * 出处：`team/PIPE-CHECK.md` §二 第 10 行；`记忆系统.md` L215（遗忘度 0–100、随时间上升）／L319（艾宾浩斯曲线）／
 * L321（超阈值进模糊）／L705（基于真实时间戳）／L713–715（常规检索只收未模糊）。
 * 读文件的产品先例＝`core/numeric/affection-state.ts`（同为「产品读口」，本件照该形办）。
 *
 * 数值纪律：本件**不写任何数值**——
 * - 曲线三参取自批准文件 `app/data/approved-values-memory.json` 的 `mem.forgetting_curve`（PO-18）；
 * - **模糊阈值不在 `app/data` 登记**（唯一出处 `参数清单.md` #55「遗忘度超 70 → 模糊」）⇒ **由调用方传入**；
 *   缺 ⇒ `fuzzyState` 的 `undetermined` 原样上抛（`fuzzy: null` ＋ 原因），**本件不写 70**。
 * - 遗忘度读数只经 `forgettingSampleOf`／`forgettingFuzzyOf`（本件不另写曲线式，也不收调用方直传的遗忘度）。
 */

import { readFileSync } from 'node:fs';
import { buildApprovedMemoryConfig } from '../numeric/mem-approved.js';
import { forgettingFuzzyOf, forgettingSampleOf } from './cross-day.js';
import type { ForgettingCurve, MemoryApprovedFile } from '../numeric/mem-approved.js';
import type { MemoryEntry } from '../../types/memory.js';

/** 批准文件路径（**唯一**数据源；工作目录须为工作区根）。 */
export const APPROVED_MEMORY_FILE = 'app/data/approved-values-memory.json';

function readApproved(path: string): MemoryApprovedFile {
  try {
    return JSON.parse(readFileSync(path, 'utf8').replace(/^\uFEFF/u, '')) as MemoryApprovedFile;
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new Error(`${path}：读不到／解析失败（工作目录须为工作区根）：${detail}`);
  }
}

/** 曲线三参的读口（缺／坏 ⇒ **真抛**，不兜底、不填默认值）。 */
export function loadForgettingCurve(path: string = APPROVED_MEMORY_FILE): ForgettingCurve {
  const built = buildApprovedMemoryConfig(readApproved(path));
  if (built.status !== 'resolved') throw new Error(`遗忘曲线读不到：${built.reason}`);
  return built.value.curve;
}

/** 一条的遗忘读数：度数（必为实数）＋ 模糊判定（阈值缺席 ⇒ `null` 并带原因）。 */
export interface LibraryForgettingRow {
  readonly id: string;
  readonly forgetting: number;
  readonly retention: number;
  /** `null` ＝ 模糊阈值未给 ⇒ 不判（不按「未模糊」放行，也不按「已模糊」拦）。 */
  readonly fuzzy: boolean | null;
  readonly reason: string | null;
}

/** 一个库在某一时刻的遗忘读数（`library` 原样不动的只读视图）。 */
export interface LibraryForgetting {
  readonly atEpochSeconds: number;
  readonly curve: ForgettingCurve;
  readonly rows: readonly LibraryForgettingRow[];
  /** 判定为**已模糊**的条目 id（L713–715：不进常规检索）；阈值缺席时不填（见 `rows[].reason`）。 */
  readonly blurredIds: readonly string[];
}

/**
 * 逐条读遗忘度（`at < 条目写入时刻` ⇒ `forgettingReading` 真抛，时间单调）；阈值给了才判模糊。
 * 度数调用**无条件**（这就是「真实 Δt → 遗忘度」这一跳的产品落点）。
 */
export function forgettingOfLibrary(
  library: readonly MemoryEntry[],
  atEpochSeconds: number,
  curve: ForgettingCurve = loadForgettingCurve(),
  threshold?: number,
): LibraryForgetting {
  const rows: LibraryForgettingRow[] = [];
  const blurredIds: string[] = [];
  for (const entry of library) {
    const since = entry.createdAtEpochSeconds;
    const sample = forgettingSampleOf(entry.id, since, atEpochSeconds, curve);
    const fuzzy = forgettingFuzzyOf(entry.id, since, atEpochSeconds, curve, threshold);
    if (fuzzy.status === 'resolved' && fuzzy.value.fuzzy.fuzzy) blurredIds.push(entry.id);
    rows.push({
      id: entry.id,
      forgetting: sample.forgetting,
      retention: sample.retention,
      fuzzy: fuzzy.status === 'resolved' ? fuzzy.value.fuzzy.fuzzy : null,
      reason: fuzzy.status === 'resolved' ? null : fuzzy.reason,
    });
  }
  return { atEpochSeconds, curve, rows, blurredIds };
}
