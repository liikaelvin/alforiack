/**
 * core/init/resting-drift-table.ts —— **静息成长染色表的唯一装载口**（`app/data/resting-drift.json`）
 *
 * ## 为什么单独一件（而不是塞进 `resting-drift.ts`）
 * 简报逐字要求纯函数模块「**纯函数、零 I/O、零依赖**」⇒ 算式与结构校验在 `core/resting-drift.ts`
 * （`assertDriftTable`／`driftOf`，不 import 任何东西）；**读盘只在本件**（一次性装载，体例照
 * `core/numeric/retention-params.ts:loadRetentionParams`：`readFileSync` ＋ 缺键即抛 ＋ 不补默认值）。
 *
 * ## 分工
 * - 本件：读 `app/data/resting-drift.json`、判 JSON 形状、把整包交 `assertDriftTable`（**校验只有一份**，
 *   本件不写第二套）；返回 `DriftTable`。
 * - 装配侧（`adapters/snapshot-entry.ts:runSnapshotTurn`）每轮调一次 `driftOf(...)`，把结果作为
 *   `snapshot.emotion.resting` 交给 `runPipeline`，并把漂移结果写回断面 `character.restingDrift`。
 * - `main` 侧**不读文件**：本件只在 adapters／cli 里被调用（与 `loadGrowthParams`／`readVadLoads` 同一先例）。
 *
 * ## 不做什么
 * - 不定义任何 `w`／`bounds` 数值（那是数据件的事，代码不复制）；
 * - 不决定「缺项怎么办」（那是 `core/resting-drift.ts:driftOf` 的口径：进 `gaps`、不按 0 顶）。
 */
import { readFileSync } from 'node:fs';
import { assertDriftTable, type DriftTable } from '../resting-drift.js';

/** 数据件缺省路径（**相对工作区根**；同 `growth.ts:GROWTH_PARAMS_FILE` 的体例，cwd 由调用方保证）。 */
export const RESTING_DRIFT_FILE = 'app/data/resting-drift.json';

/** 读静息成长染色表（缺文件／坏 JSON／形状不符 ⇒ 抛并点名；**不补默认值、不返回空表**）。 */
export function loadRestingDriftTable(file: string = RESTING_DRIFT_FILE): DriftTable {
  let text: string;
  try {
    text = readFileSync(file, 'utf8');
  } catch (error) {
    throw new Error(`[resting-drift] 读不到染色表 ${file}（不补默认值）：${error instanceof Error ? error.message : String(error)}`);
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text.replace(/^\uFEFF/u, '')) as unknown;
  } catch (error) {
    throw new Error(`[resting-drift] 染色表 ${file} 不是合法 JSON：${error instanceof Error ? error.message : String(error)}`);
  }
  return assertDriftTable(parsed);
}
