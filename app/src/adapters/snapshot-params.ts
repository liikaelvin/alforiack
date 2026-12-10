/**
 * adapters/snapshot-params.ts —— 断面 → 段输入的**参数表读口共用件**
 *
 * **`X1` 单：按类查 `app/data/s4-defaults.json` 的静息值路线（旧按类递参函数）已删** —— 同一「情绪静息值」
 * 曾有两套产出（S4 档位固定值 `{0.2,0.5,0.8}` ↔ `preset-gen:restingOf` 的带内值 `[floor, r]`），只留后者一条；
 * 本件只留共用件：已批表读口（`approvedValues`）、维名／槽位常量、段 8 缺项明示（`memoryFeedGap`）。
 * 情绪静息值／衰减率／β／k 的装配在 `preset-feed.ts:presetParams`（静息值只调 `restingOf`，不复制式子）。
 */
import { existsSync, readFileSync } from 'node:fs';

export const APPROVED_STAGE3_FILE = 'app/data/approved-values-stage3.json';
/** 记忆数值层的已批表（`A_min`／`span` 等；缺的两项见 `memoryFeedGap`）。 */
export const APPROVED_MEMORY_FILE = 'app/data/approved-values-memory.json';
/** 情绪十维的权威 id 前缀（参数表 #10–#19）与其槽位数（每类 29 槽里占 10 槽）。 */
export const EMO_PREFIX = 'emo_';
export const EMO_SLOT_COUNT = 10;

interface ApprovedEntry { readonly id: string; readonly value?: number | null }

function readJson(file: string): Record<string, unknown> {
  if (!existsSync(file)) throw new Error(`递参缺文件（不补默认值）：${file}`);
  try { return JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/u, '')) as Record<string, unknown>; }
  catch (error) { throw new Error(`递参读到坏 JSON（${file}）：${(error as Error).message}`); }
}

/** 十维静息／区间 ＋ 十维衰减率 ＋ β／k（＝`PipelineSnapshot.emotion` 的全部字段）。 */
export interface FeedEmotion {
  readonly current: Readonly<Record<string, number>>;
  readonly resting: Readonly<Record<string, number>>;
  readonly bounds: Readonly<Record<string, readonly [number, number]>>;
  readonly decayRate: Readonly<Record<string, number>>;
  readonly beta: number; readonly gain: number;
}

/** 一次递参的全部结果：能给的就给，给不出的逐条进 `gaps`（供入口原样打印）。 */
export interface FeedParams {
  readonly emotion?: FeedEmotion;
  readonly gaps: readonly string[];
}

/** 已批标量表：`id → value`（非有限数的条目当作不存在）。`w3`：导出给断面预设路（`preset-feed.ts`）共用同一份读数。 */
export function approvedValues(file: string): Map<string, number> {
  const raw = readJson(file);
  const rows = Array.isArray(raw['values']) ? (raw['values'] as readonly ApprovedEntry[]) : [];
  const out = new Map<string, number>();
  for (const row of rows) if (typeof row?.id === 'string' && typeof row.value === 'number' && Number.isFinite(row.value)) out.set(row.id, row.value);
  return out;
}

/** 记忆写（段 8）：`A_min`／`span` 能从已批记忆表读到，但**编码三输入里的两项无来源**
 *  （情感强度 0–10 未载／`cache_attention` 所有者未定）⇒ 不建 `memory` 段，只把缺项名明示。 */
export function memoryFeedGap(file: string = APPROVED_MEMORY_FILE): string {
  const raw = readJson(file);
  const rows = Array.isArray(raw['values']) ? (raw['values'] as readonly { readonly id?: string; readonly point?: unknown }[]) : [];
  const point = (id: string): unknown => rows.find((row) => row.id === id)?.point;
  const aMin = point('mem.initial_activation.A_min'); const span = point('mem.initial_activation.span');
  return `记忆写（段 8）：编码三输入缺 **情感强度（0–10，未载）** 与 **cache_attention（所有者未定）** 的来源 ⇒ 不建 memory 段；A_min=${String(aMin ?? '无')}／span=${String(span ?? '无')} 可从已批记忆表读`;
}
