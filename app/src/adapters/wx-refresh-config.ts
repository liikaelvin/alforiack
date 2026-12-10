/**
 * adapters/wx-refresh-config.ts —— **两个 TTL 的唯一读取口**（`app/data/wx-refresh.json`）
 *
 * ## 为什么单独一个文件（R80）
 * 所有者裁定逐字：「天气15分钟，城市1小时。」⇒ 天气 TTL＝900 秒、定位 TTL＝3600 秒，**两个数分开**。
 * 简报纪律：「两个 TTL 都必须来自数据件，**不许写死在代码里**」。
 * - 放 `adapters/`：读盘是适配层的事（`core/**` 只收数，不读文件——`check-layers.mjs` 的分层口径）；
 * - **单独成件**（不塞进 `./wx-refresh.ts`）：`./ui-api-wx.ts` 也要同一个数，而 `wx-refresh.ts` 反过来 import 它
 *   ⇒ 塞在一起会成环。本件只 import 既有原子读口 `core/cache/atomic.ts:readJsonFile`，无任何反向依赖。
 *
 * ## 口径（与 `core/refresh-config.ts` 同一套「缺就报缺」）
 * - 文件不在／不是对象／某键缺／不是正整数 ⇒ **抛并点名**（不补默认值、不拿 900／3600 顶）；
 * - `_meta.ownerRuling` 必须非空：两个数都得能在数据件里追到所有者原话（本件核它）。
 */

import { readJsonFile } from '../core/cache/atomic.js';

/** 数据件的相对路径（产品默认；沙盒／判据可经 `loadWxRefreshTtl(file)` 换路径）。 */
export const WX_REFRESH_TTL_FILE = 'app/data/wx-refresh.json';

/** 两个 TTL（秒）＋它们从哪个文件读出来的（读数里要能看见来路）。 */
export interface WxRefreshTtl {
  readonly weatherSeconds: number;
  readonly locationSeconds: number;
  /** 所有者裁定原文（逐字；读数引用它，不转述）。 */
  readonly ownerRuling: string;
  readonly path: string;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** 取一个**必须是正整数**的字段（缺／类型不对 ⇒ 抛，消息带字段名与文件）。 */
function positiveIntOf(raw: Record<string, unknown>, key: string, file: string): number {
  if (!(key in raw)) throw new Error(`wx-refresh 数据件缺字段：${key}（${file}；不补默认值——两个 TTL 只许来自数据件）`);
  const value = raw[key];
  if (typeof value !== 'number' || !Number.isInteger(value) || value <= 0) {
    throw new Error(`wx-refresh 数据件的 ${key} 不是正整数：${JSON.stringify(value)}（${file}）`);
  }
  return value;
}

/**
 * 读并校验两个 TTL。**缺件／缺键／坏值 ⇒ 抛**（调用方决定：`/turn` 那一步降级成「本拍不抓」并点名）。
 */
export function loadWxRefreshTtl(file: string = WX_REFRESH_TTL_FILE): WxRefreshTtl {
  const raw = readJsonFile(file);
  if (raw === null) throw new Error(`wx-refresh 数据件不存在：${file}（两个 TTL 的唯一来路；不设代码默认值）`);
  if (!isRecord(raw)) throw new Error(`wx-refresh 数据件不是 JSON 对象：${file}`);
  const meta = raw['_meta'];
  const ownerRuling = isRecord(meta) && typeof meta['ownerRuling'] === 'string' ? meta['ownerRuling'] : '';
  if (ownerRuling === '') throw new Error(`wx-refresh 数据件缺 _meta.ownerRuling（所有者原话必在，${file}）`);
  return {
    weatherSeconds: positiveIntOf(raw, 'weatherTtlSeconds', file),
    locationSeconds: positiveIntOf(raw, 'locationTtlSeconds', file),
    ownerRuling,
    path: file,
  };
}
