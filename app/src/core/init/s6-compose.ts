/**
 * core/init/s6-compose.ts —— S6「合成」：初值 = clamp(基准 ＋ 偏移, 区间)（`team/design-init-flow.md` §二 S6；
 * 钳制口径同 `team/spec-band-mapping.md` §1，区间＝该项 `low/high`）。只在 S4 基准上叠加 S5 已给出的偏移，
 * 不新造数值（无基准／无区间 ⇒ 挂起不代填）；同一项在 S4 表／S5 换算／S6 初值三处不同值即冲突。
 */
import type { S5OffsetRow } from './s5-offset.js';
/** 一格的输入面（取 `app/data/s4-defaults.json` 的 `rows[]`；挂起格 `low/high/value` 为 `null`）。 */
export interface S6Slot { readonly index: number; readonly paramId: string; readonly band: string; readonly status: string;
  readonly low: number | null; readonly high: number | null; readonly value: number | null }
/** 合成出的初值（`value = clamp(base + offset, [low, high])`；`clamped` 标是否被界截住）。 */
export interface S6ValueRow { readonly index: number; readonly id: string; readonly kind: 'value';
  readonly base: number; readonly offset: number; readonly value: number; readonly clamped: boolean }
/** 挂起格：不合成、不给值，只透传原因。 */
export interface S6HeldRow { readonly index: number; readonly id: string; readonly kind: 'held';
  readonly status: string; readonly reason: string }
export type S6Row = S6ValueRow | S6HeldRow;

const round6 = (x: number): number => Math.round(x * 1e6) / 1e6;

/** 单项合成。偏移行挂起 ⇒ 本项挂起；有值但缺基准／区间 ⇒ 真抛不兜底。 */
export function composeSlot(slot: S6Slot, offset: S5OffsetRow): S6Row {
  if (offset.kind !== 'value') return { index: slot.index, id: slot.paramId, kind: 'held', status: offset.status, reason: offset.reason };
  const { low, high, value: base } = slot;
  if (base === null || low === null || high === null || !Number.isFinite(low) || !Number.isFinite(high) || low > high) throw new Error(`[s6-compose] #${slot.index} 无基准或区间非法：base=${String(base)}，[${String(low)}, ${String(high)}]`);
  const raw = base + offset.offset;
  const value = round6(Math.min(high, Math.max(low, raw)));
  return { index: slot.index, id: slot.paramId, kind: 'value', base, offset: offset.offset, value, clamped: Math.abs(raw - value) > 1e-9 };
}

/** 全类合成：按槽序出 29 行（有值＋挂起都占位，不留「未取值」空槽）。 */
export function composeClass(slots: readonly S6Slot[], offsets: readonly S5OffsetRow[]): readonly S6Row[] {
  const byIndex = new Map<number, S5OffsetRow>(offsets.map((offset) => [offset.index, offset]));
  return slots.map((slot) => {
    const offset = byIndex.get(slot.index);
    if (offset === undefined) throw new Error(`[s6-compose] #${slot.index} 缺 S5 偏移行（合成无输入）`);
    if (offset.paramId !== slot.paramId) throw new Error(`[s6-compose] #${slot.index} paramId 不一致：「${offset.paramId}」≠「${slot.paramId}」`);
    return composeSlot(slot, offset);
  });
}

/** 对账：返回冲突清单（空＝对得上）；冲突行写明三处各自的读数。 */
export function reconcileWithS4(rows: readonly S6Row[], slots: readonly S6Slot[], offsets: readonly S5OffsetRow[]): readonly string[] {
  const conflicts: string[] = [];
  const slotByIndex = new Map(slots.map((slot) => [slot.index, slot]));
  const offsetByIndex = new Map(offsets.map((offset) => [offset.index, offset]));
  if (rows.length !== slots.length) conflicts.push(`项数 ${rows.length} ≠ S4 槽数 ${slots.length}`);
  for (const row of rows) {
    const slot = slotByIndex.get(row.index), offset = offsetByIndex.get(row.index);
    if (slot === undefined || slot.paramId !== row.id) { conflicts.push(`#${row.index} S4 无对应槽或 paramId 不符`); continue; }
    if (offset === undefined) { conflicts.push(`#${row.index} 缺 S5 偏移行`); continue; }
    if (row.kind === 'held') { if (slot.value !== null || offset.kind === 'value') conflicts.push(`#${row.index} 挂起不一致：S6 held／S4 ${String(slot.value)}／S5 ${offset.kind}`); continue; }
    if (slot.value === null || slot.low === null || slot.high === null) { conflicts.push(`#${row.index} S6 有值但 S4 缺基准／区间`); continue; }
    const expected = round6(Math.min(slot.high, Math.max(slot.low, row.base + row.offset)));
    if (row.base !== slot.value || offset.kind !== 'value' || offset.value !== row.value || row.value !== expected || row.value < slot.low || row.value > slot.high) {
      conflicts.push(`#${row.index} 三处不一致：S4=${slot.value}／S5=${offset.kind === 'value' ? offset.value : 'held'}／S6=${row.value}（base ${row.base}＋偏移 ${row.offset} 应得 ${expected}，区间 [${slot.low}, ${slot.high}]）`);
    }
  }
  return conflicts;
}
