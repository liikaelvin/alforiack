/**
 * core/refresh-config.ts —— **结算配置的严格读法**（纯函数 · 不读文件 · 不读钟）
 *
 * 口径 `team/spec-refresh.md`＋`app/data/refresh-config.json`：结算用到的**每个阈值**只有一个数值源（该 JSON），
 * `core/refresh.ts` 里**没有默认值**；本件把「读进来的对象」验成 `RefreshConfig` 的数值面：
 * **缺字段／非数 ⇒ 抛**（不按 0 顶、不补默认值、不静默跳过 —— RULES §0.4）。
 * 两个可空项（`proactiveCrossThreshold`／`emotionSettleTolerance`）**必须显式写 null**；漏键也算缺字段。
 */
import type { RefreshConfig } from './refresh.js';

/** 配置文件名（`rateConfigFile`／`memoryFile` 指向 `app/data/proactive-config.json` 与 `app/runtime/memory.json`）。 */
export const REFRESH_CONFIG_FILE = 'app/data/refresh-config.json';
/** 本件只验数值面；`rate`／`memory` 由调用方按两个指针文件注入（此处不复制数值）。 */
export type RefreshNumbers = Pick<RefreshConfig, 'dayCut' | 'skip' | 'consolidation' | 'proactiveCrossThreshold'>;
/** 验过的配置：数值面 ＋ 两个指针文件 ＋ 本件不消费但**必在**的容差（`settle` 不产 `emotion_settle`，键仍须显式写 null）。 */
export interface RefreshConfigFile {
  readonly numbers: RefreshNumbers; readonly rateConfigFile: string; readonly memoryFile: string;
  readonly emotionSettleTolerance: number | null;
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
/** 取一个**必须存在**的有限数（缺键／非数／NaN／Infinity ⇒ 抛，抛出的消息带字段路径）。 */
function num(raw: Record<string, unknown>, path: string): number {
  const keys = path.split('.');
  let at: unknown = raw;
  for (const key of keys) {
    if (!isObj(at) || !(key in at)) throw new Error(`refresh-config 缺字段：${path}（不补默认值，见 app/data/refresh-config.json）`);
    at = at[key];
  }
  if (typeof at !== 'number' || !Number.isFinite(at)) throw new Error(`refresh-config 字段非数：${path}=${JSON.stringify(at) ?? 'undefined'}`);
  return at;
}
/** 取一个**可空**字段：键必须在，值必须是 `null` 或有限数（漏键 ⇒ 抛）。 */
function numOrNull(raw: Record<string, unknown>, key: string): number | null {
  if (!(key in raw)) throw new Error(`refresh-config 缺字段：${key}（未载就显式写 null，不删键）`);
  const at = raw[key];
  if (at === null) return null;
  if (typeof at !== 'number' || !Number.isFinite(at)) throw new Error(`refresh-config 字段非数且非 null：${key}=${JSON.stringify(at) ?? 'undefined'}`);
  return at;
}
/** 取一个**必须存在**的非空字符串（指针文件路径）。 */
function str(raw: Record<string, unknown>, key: string): string {
  const at = raw[key];
  if (typeof at !== 'string' || at.length === 0) throw new Error(`refresh-config 缺字段或非串：${key}`);
  return at;
}
/** 把 `app/data/refresh-config.json` 的解析结果验成结算数值面（**缺字段⇒抛**；周期必须 >0，否则回放死循环）。 */
export function parseRefreshConfig(raw: unknown): RefreshConfigFile {
  if (!isObj(raw)) throw new Error('refresh-config 顶层不是对象');
  const periodSeconds = num(raw, 'consolidation.periodSeconds');
  if (!(periodSeconds > 0)) throw new Error(`refresh-config consolidation.periodSeconds 必须 >0（现值 ${String(periodSeconds)}：≤0 会让巩固回放死循环）`);
  return {
    numbers: {
      skip: { minElapsedSeconds: num(raw, 'skip.minElapsedSeconds') },
      dayCut: { offsetHours: num(raw, 'dayCut.offsetHours'), splitHour: num(raw, 'dayCut.splitHour') },
      consolidation: { periodSeconds },
      proactiveCrossThreshold: numOrNull(raw, 'proactiveCrossThreshold'),
    },
    rateConfigFile: str(raw, 'rateConfigFile'),
    memoryFile: str(raw, 'memoryFile'),
    emotionSettleTolerance: numOrNull(raw, 'emotionSettleTolerance'),
  };
}
