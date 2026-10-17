/**
 * adapters/world-store.ts —— **世界两维的落盘承载（只读侧）**（`task-177`）
 *
 * ## 定位（照 `task-177` 已定口径）
 * 世界两维（`env_nature`／`env_civ`）由**既有**写入口 `POST /init/confirm` 落进**既有** `statePath`
 * 之后，本文件负责**把它读回来**（重启后 `GET /init/world` 也走这里）。
 * **不新增状态文件**（沿用调用方给的 `statePath`）、**不新增写入口**（`WRITE_ACTIONS` 仍恰 5 条）。
 *
 * ## 键位与口径（三条，别读成别的）
 * 1. **键名＝`world`**（状态文件里一个**新增的顶层键**）；块内固定三字段
 *    `nature`／`civ`／`description`（与承载 `InitSession.world` **同形状** ⇒ 读回可逐字比对）。
 * 2. **只读**：本文件**绝不写**（写者＝`world-persist.ts`，只被 `/init/confirm` 调）。
 * 3. **不参与任何计算**：状态文件**根本不进** `compileChain` 的输入（`chain.ts` 只吃
 *    `archive`／`extraction`／`registry`／`independentSetCount`）⇒ 多这个键**不改产物指纹**。
 *
 * ⚠️ **不兜底、不发明值**：块缺、两维缺一、取值不在枚举内 ⇒ 一律**如实当作"没有"**（`present:false`），
 *    并把**可读原因**放在 `reason` 里（读侧**不抛**；写侧才抛）。
 */

import { readFileSync } from 'node:fs';
import { validateWorld, type WorldSelection } from '../core/compile/world.js';

/** 状态文件里承载世界两维的那个顶层键。 */
export const WORLD_STATE_KEY = 'world';

/** 从状态文件读回世界两维的结论（**事实**：读没读到 ／ 为什么没读到）。 */
export interface PersistedWorldRead {
  /** **状态文件里真的有一份合法两维**（缺一维、取值非法、文件读不到 ⇒ `false`）。 */
  readonly present: boolean;
  /** 读回的两维（`present:false` 时恒为 `null`）。 */
  readonly world: WorldSelection | null;
  /** 被读的 `statePath`（原样回显，便于读数带指纹）。 */
  readonly path: string;
  /** `present:false` 时的可读原因（`present:true` 时为 `null`）。 */
  readonly reason: string | null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function describe(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * 读状态文件里的世界两维。
 * **永不抛**（读侧是只读呈现：读不到就如实说"没有"＋原因）——
 * 调用方（`GET /init/world`）据此回 `{stored:false, world:null}`，**不发明值**。
 */
export function readPersistedWorld(statePath: string): PersistedWorldRead {
  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(statePath, 'utf8').replace(/^\uFEFF/u, '')) as unknown;
  } catch (error) {
    return { present: false, world: null, path: statePath, reason: `读不到／不是合法 JSON：${describe(error)}` };
  }
  if (!isRecord(raw)) return { present: false, world: null, path: statePath, reason: '状态文件不是 JSON 对象' };
  const block = raw[WORLD_STATE_KEY];
  if (!isRecord(block)) {
    return { present: false, world: null, path: statePath, reason: `状态文件里没有 \`${WORLD_STATE_KEY}\` 块（即：本机还没确认过初始化）` };
  }
  const candidate: WorldSelection = {
    nature: typeof block['nature'] === 'string' && block['nature'] !== '' ? block['nature'] : null,
    civ: typeof block['civ'] === 'string' && block['civ'] !== '' ? block['civ'] : null,
    description: typeof block['description'] === 'string' ? block['description'] : '',
  };
  const verdict = validateWorld(candidate);
  if (!verdict.ok) {
    return { present: false, world: null, path: statePath, reason: `状态文件里的世界两维不合法（${String(verdict.code)}）：${String(verdict.message)}` };
  }
  return { present: true, world: candidate, path: statePath, reason: null };
}
