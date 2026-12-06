/**
 * core/perception/world-state.ts —— **某时刻的世界运行状态**（纯函数；时钟注入；零 `Math.random`）
 *
 * 依据（逐字）：
 * - `世界系统.md` L332「世界(t) = 纯函数( 每世界种子, 全局种子 #65, 世界锚点, t )」／L335「任何时刻的世界状态都可以被重新算出」
 * - L637–L639「时刻 / 昼夜 / 潮汐 / 月亮 → 由 t 直接推导」「天气段序列 → 由种子推出」「随机事件 → 由种子按小时抽取」
 * - §2.3 L106 感知层只用的四类「天气、时段、潮汐 / 月相、事件(含序号)」⇒ 本件就产出这四类的世界侧读数
 * - §1.1「世界系统与角色应该完全分开」⇒ **零角色字段、零角色 import**；本件不产「好／坏」判定
 * - `世界预设库.md` L75 水面「无」⇒ 潮汐消失 ⇒ {@link WorldState.tide} 为 `null`（不是 0、不是兜底读数）
 * - §3.2 L342–L344 空间变更只由**次元壁交互**写入 ⇒ 不由时刻推出 ⇒ {@link WorldState.spaceChanges} 恒为空
 * 分工：天气／时段用 `./world-time.ts`，潮汐／月相用 `./tide.ts`（W2），事件用 `./world-events.ts`（W2）；
 * 形状用 `./world-shape.ts`。本件**不重复**它们的算式，也不给它们任何数值默认值。
 */
import { daypartAt, weatherAt } from './world-time.js';
import { segmentOf } from './world-segments.js';
import { moonAt, tideAt } from './tide.js';
import type { MoonState, TideState } from './tide.js';
import { eventsAt } from './world-events.js';
import type { WorldEvent } from './world-events.js';
import type { WorldShape } from './world-shape.js';
import type { DaypartName } from '../shared/daypart.js';

/** 某一时刻的世界状态（中性事实；无任何角色字段）。 */
export interface WorldState {
  /** 当前天气名（七名之一；序与集合见 `../world/weather.ts`）。 */
  readonly weather: string;
  /** 昼夜八段之一（`世界系统.md` L522–L533）。 */
  readonly daypart: DaypartName;
  /** 潮汐读数；水面为「无」的世界 ⇒ `null`（`世界预设库.md` L75）。 */
  readonly tide: TideState | null;
  /** 月相读数（§7.1.1：只进内容，不调制）。 */
  readonly moon: MoonState;
  /** 该小时由种子抽出的事件（至多一条；无 ⇒ 空数组）。 */
  readonly events: readonly WorldEvent[];
  /** 空间变更：只由次元壁交互写（§3.2），时刻纯函数推不出 ⇒ 恒空。 */
  readonly spaceChanges: readonly string[];
}

/**
 * **某时刻的世界**：同 `(shape, seed, now, anchor)` ⇒ 逐字同输出（L332／L335）。
 * 入参即注入：`now` 是调用方给的 epoch 秒（本件不读系统时钟），`seed` 是每世界种子。
 *
 * ## 订正（2026-10-18「天气按段」）：**`now` 不再当段序号**
 * 天气取「`now` 所在那一段」的段序号（`./world-segments.ts` 的 `segmentOf`，L420「种子 ⊕ 段序号」），
 * 而段序号要从**锚点**起推 ⇒ `anchor`（她的创生日，epoch 秒，所有者裁定）**必须由调用方给**；
 * 仓内无该值 ⇒ 缺则**真抛**，不猜日期、不拿 `now` 顶段号。
 */
export function worldAt(shape: WorldShape, seed: string, now: number, anchor?: number): WorldState {
  if (shape === null || typeof shape !== 'object') {
    throw new Error('缺世界形状（WorldShape）：世界状态必须由 shapeOf() 的两维形状推出，无默认形状');
  }
  if (anchor === undefined) {
    throw new Error('缺锚点（anchor＝她的创生日，epoch 秒）：段序号只能由「锚点＋前 k 段时长」推出（世界系统.md §5.1 L420），本层不拿 now 当段号、不猜日期');
  }
  return {
    weather: weatherAt(shape.weatherWeights, segmentOf(now, seed, anchor).k, seed),
    daypart: daypartAt(now),
    tide: shape.tideRules.water === '有' ? tideAt(now) : null,
    moon: moonAt(now),
    events: eventsAt(shape, seed, now),
    spaceChanges: [],
  };
}
