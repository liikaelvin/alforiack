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
import { shapeOf } from '../core/perception/world-shape.js';
import type { WorldShape } from '../core/perception/world-shape.js';

/** 状态文件里承载世界两维的那个顶层键。 */
export const WORLD_STATE_KEY = 'world';

/** 读回**世界形状**的结论（`初始化确认` 写、每轮读；缺/非法 ⇒ `shape:null` ＋ 原因，读侧不抛）。 */
export interface PersistedWorldShape {
  readonly shape: WorldShape | null;
  /** 种子（`初始化清单.md` L78「用户填,或随机」⇒ 初始化那一刻定下；块里没有 ⇒ `null`，不拿空串顶）。 */
  readonly seed: string | null;
  readonly seedSource: string | null;
  readonly path: string;
  readonly reason: string | null;
}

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
    // 〔R77〕同步开关随块读回（旧盘没有这一格 ⇒ 不塞，`WorldSelection.sync` 是可选位）。
    ...(typeof block['sync'] === 'boolean' ? { sync: block['sync'] } : {}),
  };
  const verdict = validateWorld(candidate);
  if (!verdict.ok) {
    return { present: false, world: null, path: statePath, reason: `状态文件里的世界两维不合法（${String(verdict.code)}）：${String(verdict.message)}` };
  }
  return { present: true, world: candidate, path: statePath, reason: null };
}

/**
 * 读状态文件里的**世界形状**（`shapeOf(两维)` ⇒ 描述／权重／事件池／潮汐规则；种子原样读回）。
 * **永不抛**；两维缺／非法、块里没有该键 ⇒ `shape:null` ＋ 可读原因（调用方据此把该段记 missing，**不造形状**）。
 */
export function readWorldShape(statePath: string): PersistedWorldShape {
  const empty = { shape: null, seed: null, seedSource: null, path: statePath } as const;
  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(statePath, 'utf8').replace(/^\uFEFF/u, '')) as unknown;
  } catch (error) {
    return { ...empty, reason: `读不到／不是合法 JSON：${describe(error)}` };
  }
  if (!isRecord(raw)) return { ...empty, reason: '状态文件不是 JSON 对象' };
  const block = raw[WORLD_STATE_KEY];
  if (!isRecord(block)) return { ...empty, reason: `状态文件里没有 \`${WORLD_STATE_KEY}\` 块（＝还没确认过初始化）` };
  const seed = typeof block['seed'] === 'string' ? block['seed'] : null;
  const seedSource = typeof block['seedSource'] === 'string' ? block['seedSource'] : null;
  try {
    return { shape: shapeOf(String(block['nature'] ?? ''), String(block['civ'] ?? '')), seed, seedSource, path: statePath, reason: null };
  } catch (error) {
    return { shape: null, seed, seedSource, path: statePath, reason: `状态文件里的世界两维非法（shapeOf 拒绝）：${describe(error)}` };
  }
}

/** 〔R77〕`world.sync`（建档页「与现实同步 是／否」）的读回结论。 */
export interface PersistedWorldSync {
  /** 状态文件里写下的开关值；没写过／不是布尔 ⇒ `null`（**不猜**，由调用方按装配开关或缺省处理）。 */
  readonly value: boolean | null;
  readonly path: string;
  /** `value === null` 时的可读原因。 */
  readonly reason: string | null;
}

/**
 * 〔R77〕读状态文件 `world.sync`（**永不抛**）。
 * 这一格是建档页那一个开关的落点（`team/DECISIONS-xinyun.md` §41 的两种模式）；
 * 旧盘上没有这一格 ⇒ 如实 `value:null`（调用方退回装配开关／缺省，不当成「关」）。
 */
export function readWorldSync(statePath: string): PersistedWorldSync {
  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(statePath, 'utf8').replace(/^\uFEFF/u, '')) as unknown;
  } catch (error) {
    return { value: null, path: statePath, reason: `读不到／不是合法 JSON：${describe(error)}` };
  }
  if (!isRecord(raw)) return { value: null, path: statePath, reason: '状态文件不是 JSON 对象' };
  const block = raw[WORLD_STATE_KEY];
  if (!isRecord(block)) return { value: null, path: statePath, reason: `状态文件里没有 \`${WORLD_STATE_KEY}\` 块（＝还没确认过初始化）` };
  const value = block['sync'];
  if (typeof value === 'boolean') return { value, path: statePath, reason: null };
  return { value: null, path: statePath, reason: `world.sync ${value === undefined ? '没有写' : `不是布尔（${String(value)}）`} ⇒ 按装配开关／缺省处理` };
}
