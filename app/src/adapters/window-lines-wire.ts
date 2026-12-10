/**
 * adapters/window-lines-wire.ts —— **四根线的接线口**：断面 → 四个函数 → `WindowConfig`／`windowStat`（R62）
 *
 * 本件**只搬数、只报缺**（四根线的算式全在 `core/numeric/window-lines.ts`；五量全在 `core/numeric/window-stats.ts`）：
 *
 * | 自变量 | 来源（既有字段，没有一个是本件新造的） | 缺了怎么办 |
 * |---|---|---|
 * | 承诺 | 断面 `character.affection.aff_commitment`（她**此刻**的承诺感） | 报缺，`set:null`（不按 0 顶） |
 * | 易感度 | 断面顶层 `initParams.personaAxes.P1`（＝`per_volatility`，`/init/profile` 那一次落盘） | 报缺（〔R74〕**死区报缺、不退回池化值**） |
 * | 恢复速度 | 断面顶层 `initParams.personaAxes.P2`（＝`per_recovery`） | 报缺 |
 * | 静息（逐维） | `initParams.resting`（十维）否则 `character.emotionResting`（视图现算的那一份） | 报缺 |
 *
 * 常量（base／k／w0／R0／α 与三个补丁数）只从 `app/data/window-lines.json` 读（`loadWindowLineConstants`）。
 * 缺任何一项 ⇒ 四根线**一根都不给**（`set:null` ＋ `reason` 点名），调用方照旧走 `undetermined` 那条路
 * ——「缺参数报缺不顶」：不拿 0／默认值／上一轮的线顶上去。
 */
import { readInitParams } from '../core/init/init-params.js';
import { PARAM_RANGE_BANDS } from '../core/compile/param-ranges.js';
import { AFFECTION_DIMENSIONS } from '../core/numeric/affection-impact.js';
import { affectionWindowStatOf, loadWindowLineConstants, windowLineSetOf } from '../core/numeric/window-lines.js';
import type { WindowDimVerdict, WindowLineSet } from '../core/numeric/window-lines.js';

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

/** 四根线的接线读数（给了什么、缺什么、从哪个字段读的）。 */
export interface WindowLineWireReading {
  readonly set: WindowLineSet | null;
  readonly reason: string | null;
  readonly sources: {
    readonly commitment: number | null;
    readonly volatility: number | null;
    readonly recoverySpeed: number | null;
    readonly restingDims: number;
    readonly restingSource: 'initParams.resting' | 'character.emotionResting' | null;
    readonly commitmentPath: string;
  };
}

/**
 * **从断面算四根线**（`/turn` 的两处调用点共用这一份：`turn-feed` 的窗口步、`ui-api` 的窗口读数）。
 * @param snapshotRaw 原始断面（`readSnapshotRaw` 的产出；`null` ＝没有断面）
 */
export function windowLinesOfSnapshot(snapshotRaw: Record<string, unknown> | null): WindowLineWireReading {
  const empty = {
    commitment: null, volatility: null, recoverySpeed: null, restingDims: 0, restingSource: null,
    commitmentPath: 'character.affection.aff_commitment',
  } as const;
  if (snapshotRaw === null) return { set: null, reason: '没有断面文件 ⇒ 读不到承诺／易感度／恢复速度／静息（四个函数的自变量），四根线一根都不给', sources: empty };
  const params = readInitParams(snapshotRaw).params;
  const character = isRecord(snapshotRaw['character']) ? snapshotRaw['character'] as Record<string, unknown> : null;
  const affection = character !== null && isRecord(character['affection']) ? character['affection'] as Record<string, unknown> : null;
  const commitment = affection !== null && typeof affection['aff_commitment'] === 'number' && Number.isFinite(affection['aff_commitment'])
    ? affection['aff_commitment'] as number
    : null;
  const volatility = params !== null && typeof params.personaAxes['P1'] === 'number' ? params.personaAxes['P1'] as number : null;
  const recoverySpeed = params !== null && typeof params.personaAxes['P2'] === 'number' ? params.personaAxes['P2'] as number : null;
  const restingFromInit = params === null ? null : params.resting;
  const restingFromView = character !== null && isRecord(character['emotionResting']) ? numberTable(character['emotionResting']) : null;
  const useInit = restingFromInit !== null && Object.keys(restingFromInit).length > 0;
  const resting = useInit ? restingFromInit : restingFromView;
  const sources = {
    commitment,
    volatility,
    recoverySpeed,
    restingDims: resting === null ? 0 : Object.keys(resting).length,
    restingSource: useInit ? 'initParams.resting' as const : restingFromView !== null ? 'character.emotionResting' as const : null,
    commitmentPath: 'character.affection.aff_commitment',
  };
  const missing: string[] = [];
  if (commitment === null) missing.push('承诺（断面 character.affection.aff_commitment 缺／非数）');
  if (volatility === null) missing.push('易感度（断面 initParams.personaAxes.P1 缺——旧断面没走 POST /init/profile 的落盘）⇒ 逐人逐维死区报缺、**不退回池化值**');
  if (recoverySpeed === null) missing.push('恢复速度（断面 initParams.personaAxes.P2 缺——同上）');
  if (resting === null || Object.keys(resting).length === 0) missing.push('静息值（initParams.resting 与 character.emotionResting 都没有）');
  if (missing.length > 0) {
    return { set: null, reason: `四根线的自变量缺 ${String(missing.length)} 项：${missing.join('；')} ⇒ 四根线一根都不给（缺参数报缺、不按 0 顶）`, sources };
  }
  const constants = loadWindowLineConstants();
  const set = windowLineSetOf(
    constants.constants,
    { commitment, volatility, recoverySpeed, resting: resting as Readonly<Record<string, number>> },
    { status: constants.status, file: constants.file, calibrateBy: constants.calibrateBy },
  );
  return { set, reason: null, sources };
}

function numberTable(raw: unknown): Readonly<Record<string, number>> | null {
  if (!isRecord(raw)) return null;
  const out: Record<string, number> = {};
  for (const [key, value] of Object.entries(raw)) if (typeof value === 'number' && Number.isFinite(value)) out[key] = value;
  return out;
}

/** 感情维区间（`compile/param-ranges.ts:PARAM_RANGE_BANDS`，逐维；缺行 ⇒ 该维不出现，不代拟）。 */
export function affectionBoundsOf(): Readonly<Record<string, readonly [number, number]>> {
  const out: Record<string, readonly [number, number]> = {};
  for (const id of AFFECTION_DIMENSIONS) {
    const band = PARAM_RANGE_BANDS.find((row) => row.id === id);
    if (band === undefined) continue;
    out[id] = [band.low, band.high];
  }
  return out;
}

/**
 * **窗口判定 ⇒ 逐感情维的「窗口统计值」**（§9.3 偏移量腿的输入；映射口径见
 * `core/numeric/window-lines.ts:affectionWindowStatOf` 的「团队构造映射（待裁定）」）。
 * @param verdicts 既有四量判出来的逐维两条件（`windowReadings.verdicts`）
 * @param affectionCurrent 断面 `character.affection`（她此刻的感情六维）
 */
export function affectionWindowStatOfSnapshot(
  verdicts: readonly WindowDimVerdict[] | null,
  affectionCurrent: Readonly<Record<string, number>> | null,
): { readonly stat: Readonly<Record<string, number>> | null; readonly reading: ReturnType<typeof affectionWindowStatOf> | null; readonly reason: string | null } {
  if (verdicts === null || verdicts.length === 0) return { stat: null, reading: null, reason: '窗口还没给出逐维判定（四根线或缺参数）⇒ 窗口统计值不给（不拿当前值／基线顶）' };
  if (affectionCurrent === null || Object.keys(affectionCurrent).length === 0) return { stat: null, reading: null, reason: '断面 character.affection 缺 ⇒ 算不出偏移量（不拿基线顶）' };
  const reading = affectionWindowStatOf({ verdicts, current: affectionCurrent, bounds: affectionBoundsOf() });
  return { stat: reading.stat, reading, reason: null };
}
