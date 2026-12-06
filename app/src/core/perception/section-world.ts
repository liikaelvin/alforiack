/**
 * core/perception/section-world.ts —— **s4 的两个入参从断面世界取**（纯函数；不读盘、不读时钟）
 *
 * 入参来源（断面＝`app/runtime/snapshot.json`，`world` 块＝初始化确认写下的那块形状）：
 * - `percept.section`（进 s4 的那一行世界断面）← **`world.section`**；断面没带这一格 ⇒ 由 `worldShape`
 *   （两维＋种子＋权重）经 `../world/context-brief.ts:worldBriefOf` **逐字重算**（同一算式，本件不另写文本）。
 * - `worldAnchor`（她的创生日，epoch 秒）← **`world.anchor`**（或调用方 `worldAnchor`）。两处都没有 ⇒ **不拿 `now` 顶段号、
 *   不猜日期**：只产 **`k₀` 那一段**的世界（天气＝断面已持久化那一格，或 `k₀` 段那一格：
 *   `世界预设库.md` L132「| **`k₀`** | 常数 0 |」／L134「`w₀`＝`PRNG(种子, 0, "wx")`」），不外推段序号；
 *   缺依据逐条写进 {@link S4Args.notes}（不静默）。
 * 口径：① 世界与角色完全分开（`世界系统.md` §1.1）⇒ 本件零角色字段；② 缺世界形状 ⇒ 返回缺项（由调用方记 missing／抛），
 * **不用 0／0.5 冒充**；③ 时段／潮汐／月相／事件本就不吃段序号（`world-state.ts` 同一分工）⇒ 仍由 `now`＋种子推。
 */
import { worldBriefOf } from '../shared/context-brief.js';
import { daypartAt } from './world-time.js'; import { moonAt, tideAt } from './tide.js'; import { eventsAt } from './world-events.js';
import type { WorldShape } from './world-shape.js'; import type { WorldState } from './world-state.js';

/** 断面 `world` 块里 s4 用得上的几格（其余格不属本件；缺即按缺项处理，不补值）。 */
export interface SectionWorld {
  readonly section?: string; readonly seed?: string; readonly weather?: string; readonly daypart?: string;
  /** 世界起点（她的创生日，epoch 秒）。断面里没有 ⇒ `undefined`（不补 0、不拿 now 顶）。 */
  readonly anchor?: number;
}
/** 断面给的世界形状（`worldShapeOfSnapshot` 的产出）。 */
export interface ShapeIn { readonly shape: WorldShape; readonly seed: string }
/** s4 的两样入参＋这一轮的实际出处与缺项。 */
export interface S4Args {
  readonly section: string; readonly weather: string; readonly seed: string;
  /** `null`＝断面没有锚点（这一轮只产 k₀ 段，见本件头注）。 */
  readonly anchor: number | null;
  readonly source: { readonly section: 'world.section' | 'worldShape'; readonly anchor: 'world.anchor' | 'k0' };
  readonly notes: readonly string[];
}

/** 从断面世界取 s4 的两样入参：缺世界形状 ⇒ 返回缺项表（由调用方记 missing／抛）；其余缺项进 `notes`。 */
export function s4ArgsOf(shapeIn: ShapeIn | undefined, world: SectionWorld | undefined, at: number): S4Args | { readonly missing: readonly string[] } {
  if (shapeIn === undefined) return { missing: ['世界形状：worldShape（两维＋种子；初始化确认写进断面 world 块）'] };
  const brief = worldBriefOf({ nature: shapeIn.shape.nature, civ: shapeIn.shape.civ, seed: shapeIn.seed, atEpochSeconds: at, weatherWeights: shapeIn.shape.weatherWeights });
  const given = typeof world?.section === 'string' && world.section.trim() !== '' ? world.section : undefined;
  const anchor = typeof world?.anchor === 'number' && Number.isInteger(world.anchor) ? world.anchor : undefined;
  const notes = anchor === undefined
    ? ['世界锚点未载（断面 world 块无 anchor、调用方也未给 worldAnchor）⇒ 天气只取 k₀ 那一段（世界预设库.md L132「k₀ 常数 0」），不外推段序号']
    : [];
  return {
    section: given ?? brief.section,
    weather: typeof world?.weather === 'string' && world.weather !== '' ? world.weather : brief.weather,
    seed: shapeIn.seed, anchor: anchor ?? null,
    source: { section: given === undefined ? 'worldShape' : 'world.section', anchor: anchor === undefined ? 'k0' : 'world.anchor' },
    notes,
  };
}

/** 无 epoch 锚点时的世界读数：**天气＝断面那一格（或 k₀ 段）**，其余四类仍由 `now`＋种子推（不吃段序号）。 */
export function worldAtFromSection(shape: WorldShape, seed: string, now: number, weather: string): WorldState {
  return {
    weather, daypart: daypartAt(now),
    tide: shape.tideRules.water === '有' ? tideAt(now) : null,
    moon: moonAt(now), events: eventsAt(shape, seed, now), spaceChanges: [],
  };
}
