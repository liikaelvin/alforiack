/**
 * core/pipeline-readings.ts —— **段读数与推动量的小工具**：`Reading` 三态、段写回、推动量比较／合入／截断、缺项登记。
 *
 * 拆前这些工具与 `runPipeline` 同处一件；实现一字未改，只是搬到单独文件（仍由 `core/pipeline.ts` 汇总出口）。
 */

import { EMOTION_PUSH_DIMS } from './cognition-store.js';
import type { RelationPush } from './expectation-relapse.js';
import type { TurnContext } from './turn-context.js';
import type { PipelineResult } from './pipeline-types-result.js';

/** 16 段的名字（逐字照 `team/PIPE-CHECK.md` §二；`readings` 键＝`s1`…`s16`）。 */
export const PIPE_SEGMENTS = ['滑档', '建档', '编译', '感知', '评价', '情绪', '感情', '记忆写', '记忆读', '遗忘', '表达', '世界', '日记', '时间', '安全', '飞升'] as const;

export type Reading = { readonly status: 'produced'; readonly value: unknown } | { readonly status: 'missing'; readonly missing: readonly string[] };

export const produced = (value: unknown): Reading => ({ status: 'produced', value });
export const missing = (...items: readonly string[]): Reading => ({ status: 'missing', missing: items });
/**
 * 把一段读数**原样**写进回合对象（G1 的唯一写点）：形状用 G2 的 `SegmentDelivery`（`produced`／`gaps`／`value`），
 * 缺依据的段把 `Reading.missing` 逐条搬进 `gaps`（**不许空着**：空了由 `TurnContext` 自己抛，本件不代写原因）。
 * 同名段重复写由 `TurnContext` 抛错，本件不吞。
 */
export function recordSegment(ctx: TurnContext | undefined, id: string, reading: Reading): void {
  if (ctx === undefined) return;
  ctx.setSegment(id, reading.status === 'produced'
    ? { produced: true, gaps: [], value: reading.value }
    : { produced: false, gaps: [...reading.missing] });
}
/** 跑完之后再交出（给「轮末才拿到回合对象」的调用方）：与本件的逐段写**同一条写入口**；同一回合只能用其一，否则重复写。 */
export function writeSegmentsInto(result: PipelineResult, ctx: TurnContext): TurnContext {
  for (const [id, reading] of Object.entries(result.readings)) recordSegment(ctx, id, reading);
  return ctx;
}

/**
 * 〔H244〕把**落空**的关系向度推动量以**加性**并入 act 推动量（与 act 推动同一量纲）。
 *
 * - `d_fear`／`d_acceptance`：act 推动量里**已有**的两维 ⇒ 逐维相加后按矩阵口径界 `[-1, 1]` 截断；
 *   基线缺这一维 ⇒ **抛错点名**（不按 0 顶：缺一维说明 act 档产出坏了，不是「这一维没推」）；
 * - `d_distance`（＝`emo_distance` 方向，见 `expectation-relapse.ts` 头注）：act 矩阵**不治理**这一维（行里没有），
 *   故合入值就是落空那一段（`[0, 1]` 是距离维的取值域）；它是**新增键**，本单只把它记进读数
 *   （s6 的 `emo_distance` 由 H193 `relationImpulse` 每轮按上一轮感情覆盖 ⇒ 这一维没有下游消费者，如实登记在报告）。
 *
 * 纯函数：不改入参、键顺序＝`base` 的字面顺序（新键 `d_distance` 追加在末尾）。
 */
/**
 * 〔H262〕两份推动量是否**逐维相同**（键集合 ∪ 逐位 `===`）：覆盖轨迹靠它判「这一段到底改没改值」。
 * 只用于读数（真改了才记一条 trail），不参与任何数值算式。
 */
export function samePush(a: Readonly<Record<string, number>>, b: Readonly<Record<string, number>>): boolean {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const key of keys) if (a[key] !== b[key]) return false;
  return true;
}

export function addPushOf(base: Readonly<Record<string, number>>, add: RelationPush): Readonly<Record<string, number>> {
  const out: Record<string, number> = { ...base };
  for (const dim of ['d_fear', 'd_acceptance'] as const) {
    const prev = out[dim];
    if (typeof prev !== 'number' || !Number.isFinite(prev)) {
      throw new Error(`[pipeline] 期待落空并入推动量：act 推动量缺维 ${dim}（不按 0 顶；act 档产出坏了）`);
    }
    out[dim] = clamp(prev + add[dim], -1, 1);
  }
  out['d_distance'] = clamp(add.d_distance, 0, 1);
  return Object.freeze(out);
}
/**
 * 〔H251〕**认知层命中给出的推动量**：`effect.emotion` 逐维原样落进「矩阵行同键集合」的推动量
 * （缺的维按 **0** 补：条目只声明它真推的那几维，不是「其它维没写＝缺依据」——这一条本身就是完整依据）。
 * 越界值按矩阵口径界截断（`surprise` 0…1，其余 −1…1，与 `act-modulate` 同一口径）；未知维 ⇒ **抛并点名**
 * （条目写错了维名不是「推 0」）。
 */
export function cognitionPushOf(emotion: Readonly<Record<string, number>>, id: string): Readonly<Record<string, number>> {
  const out: Record<string, number> = { ...ZERO_PUSH };
  for (const [dim, value] of Object.entries(emotion)) {
    if (!(EMOTION_PUSH_DIMS as readonly string[]).includes(dim)) {
      throw new Error(`[pipeline] 认知层条目「${id}」的 effect.emotion 有未知维「${dim}」（只认 ${EMOTION_PUSH_DIMS.join('／')}；不按 0 顶）`);
    }
    out[dim] = dim === 'surprise' ? clamp(value, 0, 1) : clamp(value, -1, 1);
  }
  return Object.freeze(out);
}
/** 〔H251〕**全 0 推动量**（键集合＝矩阵行的键）：认知层「只有 style」命中时推动量形态仍与 act 推动量一致。 */
export const ZERO_PUSH: Readonly<Record<string, number>> = Object.freeze(
  Object.fromEntries(EMOTION_PUSH_DIMS.map((dim) => [dim, 0])),
);

/** 缺项登记：`[是否在场, 缺项名]` → 缺项名表（在场的跳过）。 */
export const lack = (pairs: readonly (readonly [boolean, string])[]): readonly string[] => pairs.filter(([ok]) => !ok).map(([, name]) => name);
export const clamp = (value: number, low: number, high: number): number => Math.min(high, Math.max(low, value));
/** 评价材料里的数值块（`id=值｜…`）；空／缺 ⇒ `undefined`（由材料组装写明「材料缺失」，不替她补）。 */
export const numberText = (values: Readonly<Record<string, number>> | undefined): string | undefined => {
  if (values === undefined) return undefined;
  const rows = Object.entries(values).map(([id, value]) => `${id}=${String(value)}`);
  return rows.length === 0 ? undefined : rows.join('｜');
};

export type SegmentTimingSink = (id: string, elapsedMs: number) => void;
