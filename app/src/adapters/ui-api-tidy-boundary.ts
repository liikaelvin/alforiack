/**
 * `ui-api-tidy-boundary.ts` —— **后台整理边界件**（读／深合并／并进前台那一次断面写）。
 */

import { writeSnapshot, type Snapshot } from '../core/snapshot.js';
import { TIDY_BOUNDARY_SCHEMA, type TidyBoundaryRecord } from './ui-api-wired.js';
import { existsSync, readFileSync } from 'node:fs';

import { postTurnWork } from './ui-api-post-turn.js';
import { turnHandler } from './ui-api-turn-handler.js';

/**
 * 〔双泵·单写者〕**读后台边界件**（`state/tidy-boundary.json`）。
 *
 * - 文件不在 ⇒ `null`（一次都没整理过，**不是错误**）；
 * - 有文件但形状坏（`schema` 不符／字段类型不对）⇒ **抛**（坏块不静默当「没有边界」）。
 *
 * 谁写谁读：后台泵写（`postTurnWork` 末尾，经 `main.io.writeText('state', …)`）；
 * 前台 `/turn` 每轮开头读一次，并进那一轮**唯一一次** snapshot 写。
 */
export function readTidyBoundaryFile(file: string): TidyBoundaryRecord | null {
  if (!existsSync(file)) return null;
  const text = readFileSync(file, 'utf8').replace(/^\uFEFF/u, '');
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch (error) {
    throw new Error(`[turn.post] 边界件坏 JSON（${file}）：${(error as Error).message}`);
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new Error(`[turn.post] 边界件不是 JSON 对象（${file}）：${JSON.stringify(parsed)}`);
  }
  const record = parsed as Record<string, unknown>;
  if (record['schema'] !== TIDY_BOUNDARY_SCHEMA) {
    throw new Error(`[turn.post] 边界件 schema 不对（${file}）：${JSON.stringify(record['schema'])}（应为 ${TIDY_BOUNDARY_SCHEMA}）`);
  }
  const at = record['at'];
  const atEpochSeconds = record['atEpochSeconds'];
  const daypartKey = record['daypartKey'];
  const gap = record['gap'];
  const patch = record['patch'];
  if (typeof at !== 'number' || !Number.isFinite(at)) throw new Error(`[turn.post] 边界件 at 不是有限数（${file}）：${JSON.stringify(at)}`);
  if (typeof atEpochSeconds !== 'number' || !Number.isFinite(atEpochSeconds)) throw new Error(`[turn.post] 边界件 atEpochSeconds 不是有限数（${file}）：${JSON.stringify(atEpochSeconds)}`);
  if (typeof daypartKey !== 'string') throw new Error(`[turn.post] 边界件 daypartKey 不是字符串（${file}）：${JSON.stringify(daypartKey)}`);
  if (gap !== null && typeof gap !== 'string') throw new Error(`[turn.post] 边界件 gap 不是字符串也不是 null（${file}）：${JSON.stringify(gap)}`);
  if (typeof patch !== 'object' || patch === null || Array.isArray(patch)) throw new Error(`[turn.post] 边界件 patch 不是对象（${file}）：${JSON.stringify(patch)}`);
  return Object.freeze({
    schema: TIDY_BOUNDARY_SCHEMA,
    at,
    atEpochSeconds,
    daypartKey,
    gap: gap === null ? null : gap,
    patch: patch as Record<string, unknown>,
  });
}

/** 深合并（对象递归、其余整段替换；`undefined` 跳过）——只用于边界件的补丁累积。 */
export function deepPatchMerge(base: Record<string, unknown>, patch: Record<string, unknown>): Record<string, unknown> {
  const merged: Record<string, unknown> = { ...base };
  for (const [key, value] of Object.entries(patch)) {
    if (value === undefined) continue;
    const old = merged[key];
    const bothObjects = typeof value === 'object' && value !== null && !Array.isArray(value)
      && typeof old === 'object' && old !== null && !Array.isArray(old);
    merged[key] = bothObjects
      ? deepPatchMerge(old as Record<string, unknown>, value as Record<string, unknown>)
      : value;
  }
  return merged;
}

/**
 * 〔双泵·单写者〕**前台把后台的补丁并进本轮断面对象**（在**那唯一一次** `writeSnapshot` 之前）。
 *
 * 只并 `character` 那几格（`lastTidyAt`／`lastTidyGap`／`affectionBase`）——它们都是 `writeSnapshot` 的
 * `ordered()` 会搬的键；`initParams` 补丁走它自己的写口（见 `turnHandler` 里那一行）。
 */
export function withTidyBoundary(snapshot: Snapshot, boundary: TidyBoundaryRecord | null): { readonly snapshot: Snapshot; readonly applied: readonly string[] } {
  if (boundary === null) return { snapshot, applied: [] };
  const characterPatch = boundary.patch['character'];
  if (typeof characterPatch !== 'object' || characterPatch === null || Array.isArray(characterPatch)) {
    return { snapshot, applied: [] };
  }
  const patch = characterPatch as Record<string, unknown>;
  const character = snapshot.character as unknown as Record<string, unknown>;
  const applied: string[] = [];
  // **只进不退**：后台的边界／缺口**不比断面现有的更新**就不并（`writeSnapshot` 是合并写 ⇒
  // 不并这一格 = 盘上旧值原样保留）。这样「前台这一轮已经带着更新的边界」时不会被后台的旧值盖回去。
  const newer = (key: string, atOf: (raw: unknown) => number | null): boolean => {
    if (patch[key] === undefined) return false;
    const incomingAt = atOf(patch[key]);
    const currentAt = atOf(character[key]);
    if (incomingAt === null) return false;
    return currentAt === null || incomingAt >= currentAt;
  };
  const atOfStamp = (raw: unknown): number | null => {
    if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null;
    const at = (raw as Record<string, unknown>)['at'];
    return typeof at === 'number' && Number.isFinite(at) ? at : null;
  };
  const next: Record<string, unknown> = { ...character };
  // `lastTidyAt`（边界）与 `lastTidyGap`（缺口）都按 `at` 比：只在「进来的一份不旧」时并。
  if (newer('lastTidyAt', atOfStamp)) { next['lastTidyAt'] = patch['lastTidyAt']; applied.push('lastTidyAt'); }
  // `lastTidyGap` 可能是显式 `null`（整理成功 ⇒ 缺口消掉）：`null` 恒并（它没有 `at` 可比）。
  if (patch['lastTidyGap'] === null) { next['lastTidyGap'] = null; applied.push('lastTidyGap'); }
  else if (newer('lastTidyGap', atOfStamp)) { next['lastTidyGap'] = patch['lastTidyGap']; applied.push('lastTidyGap'); }
  if (applied.length === 0) return { snapshot, applied: [] };
  return {
    snapshot: { ...snapshot, character: next as Snapshot['character'] },
    applied,
  };
}
