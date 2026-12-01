/**
 * adapters/weather-reality-store.ts —— **现实同步记录的落盘与回读**（`<cacheRoot>/wx-reality.json`）
 *
 * ## 为什么是 `<cacheRoot>` 下的一个兄弟文件
 * - `MAIN_CACHE_ROOT = 'app/runtime/cache'`（`./ui-api-wired.ts:117`）已是既有缓存根 ⇒ **零新增配置面**；
 * - **不新建状态文件、不写 `statePath`**：状态文件是初始化断面，现实同步不是初始化的一部分；
 * - **不写进锚点三元组**：`core/init/world-anchor-triple.ts:36` 的 `assertAnchorShape` 会因第四个键真抛
 *   ⇒ 现实记录走**兄弟件**（形状见 `./weather-reality.ts` 的 `WxRecord`）。
 *
 * ## 读写口径（与 `./world-store.ts` 的读侧、`core/cache/atomic.ts` 的写侧同一条）
 * - **读侧不抛**：缺件／坏 JSON／形状不合法 ⇒ `{present:false, record:null, reason}`（如实说"没有"，不补默认结构）；
 * - **写侧原子**：`writeJsonAtomic`（`.tmp` → `rename` → 回读逐字校验），失败原样抛（写侧不吞）。
 */

import { readJsonFile, writeJsonAtomic } from '../core/cache/atomic.js';
import { assertWxRecord, type WxRecord } from './weather-reality.js';

/** 记录文件名（落在调用方给的 `cacheRoot` 下）。 */
export const WX_RECORD_FILE = 'wx-reality.json';

/** 记录路径（`cacheRoot` 原样拼接；不在这里定默认根）。 */
export function wxRecordPath(cacheRoot: string): string {
  return `${cacheRoot}/${WX_RECORD_FILE}`;
}

/** 读侧结论：**有没有读到一条合法记录**（`present:false` 时 `reason` 必须可读）。 */
export interface WxRecordRead {
  readonly present: boolean;
  readonly record: WxRecord | null;
  readonly path: string;
  readonly reason: string | null;
}

function describe(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** 读回一条记录。**永不抛**：缺件 ⇒「还没有」；坏件 ⇒「有文件但不是一条合法记录」＋原因。 */
export function readWxRecord(cacheRoot: string): WxRecordRead {
  const path = wxRecordPath(cacheRoot);
  let raw: unknown;
  try {
    raw = readJsonFile(path);
  } catch (error) {
    return { present: false, record: null, path, reason: `不是合法 JSON：${describe(error)}` };
  }
  if (raw === null) return { present: false, record: null, path, reason: '记录文件还不存在（还没抓过）' };
  try {
    return { present: true, record: assertWxRecord(raw), path, reason: null };
  } catch (error) {
    return { present: false, record: null, path, reason: `形状不合法：${describe(error)}` };
  }
}

/** 写一条记录（原子写；回读逐字校验由 `writeJsonAtomic` 做）。写侧失败**真抛**。 */
export function writeWxRecord(cacheRoot: string, record: WxRecord): { readonly path: string; readonly chars: number; readonly verified: boolean } {
  return writeJsonAtomic(wxRecordPath(cacheRoot), record);
}
