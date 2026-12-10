/**
 * core/perception/tide.ts —— **潮汐 ＋ 月相**（由真实时刻推导；纯函数；零 `Math.random`）
 *
 * 依据（逐字）：`世界系统.md` L320／L321「潮汐状态｜由时刻推导(**纯函数**)」「月亮状态｜由时刻推导(**纯函数**)」；
 * L637「时刻 / 昼夜 / 潮汐 / 月亮 → 由 t 直接推导」；L565「天体与潮汐的周期性变化｜按各自周期｜**推导**(纯函数,不产生事件)」；
 * L578–L584 §7.1.1「潮汐与月相的落点:内容,不是调制」⇒ **本件不调制任何状态**，只产「环境描述可用的中性读数」。
 *
 * ⚠️ 周期出处只到【示例】块（L567「以下属于某个具体角色的实例,不是理论的一部分。」）：
 * - L573「涨潮 / 退潮｜每约 6 小时」——**团队构造**：取 6 小时整（资产写「约」）。
 * - L574「月相变化｜每天｜**推导**(实际周期 29.5 天)」——取 29.5 天。
 * 两者**都只在该示例块内**，故一律标「团队构造·可调」，导出为常量，不冒充理论数值。
 * 水位／照度的**幅度与相位零点**资产未载 ⇒ **团队构造**：`epoch(0)` 为相位零点、
 * 正弦满幅归一到 `[0,1]`、八相均分。本件不自称这些是资产口径。
 */

/** 潮汐周期（秒）——**团队构造·可调**，锚：`世界系统.md` §7.1 L573「每约 6 小时」（示例块）。 */
export const TIDE_PERIOD_SECONDS = 6 * 3600;

/** 月相周期（天）——锚：`世界系统.md` §7.1 L574「实际周期 29.5 天」（示例块）。 */
export const MOON_PERIOD_DAYS = 29.5;

/** 一天秒数（单位换算，非世界数值） */
const SECONDS_PER_DAY = 86400;
/** 月相周期（秒） */
export const MOON_PERIOD_SECONDS = MOON_PERIOD_DAYS * SECONDS_PER_DAY;

/** 潮的走向；恰在峰／谷（导数为 0）时为「平」——不替资产裁「等于算涨还是退」。 */
export type TideStage = '涨' | '退' | '平';

/** 八相名（**团队构造·可调**：资产只载「月相变化」，未载相名——取通行的八相等分命名）。 */
export type MoonPhaseName = '新月' | '娥眉月' | '上弦月' | '盈凸月' | '满月' | '亏凸月' | '下弦月' | '残月';

const MOON_PHASE_NAMES: readonly MoonPhaseName[] = ['新月', '娥眉月', '上弦月', '盈凸月', '满月', '亏凸月', '下弦月', '残月'];

/** 潮汐读数（中性：只有读数，无「好／坏」、无角色字段）。 */
export interface TideState {
  /** 周期内相位 `[0,1)`。 */
  readonly phase: number;
  /** 归一化水位 `[0,1]`（**团队构造**：0.5 ± 0.5·sin）。 */
  readonly level: number;
  /** 走向（涨／退／平）。 */
  readonly stage: TideStage;
}

/** 月相读数（中性）。 */
export interface MoonState {
  /** 周期内相位 `[0,1)`；0＝新月、0.5＝满月（**团队构造**的相位零点）。 */
  readonly phase: number;
  /** 归一化照度 `[0,1]`（**团队构造**：(1−cos)/2）。 */
  readonly illumination: number;
  /** 八相名之一。 */
  readonly name: MoonPhaseName;
}

/** 时刻 → 周期内相位 `[0,1)`；非有穷实数 ⇒ 真抛（不取整、不兜底）。 */
function phaseAt(now: number, period: number): number {
  if (typeof now !== 'number' || !Number.isFinite(now)) {
    throw new Error(`时刻必须是 epoch 秒（有穷实数），收到 ${String(now)}`);
  }
  const wrapped = now % period;
  return (wrapped < 0 ? wrapped + period : wrapped) / period;
}

/** **某时刻的潮汐**：同 `now` ⇒ 同读数（L637「由 t 直接推导」）。 */
export function tideAt(now: number): TideState {
  const phase = phaseAt(now, TIDE_PERIOD_SECONDS);
  const angle = 2 * Math.PI * phase;
  const level = 0.5 + 0.5 * Math.sin(angle);
  const slope = Math.cos(angle);
  const stage: TideStage = slope > 0 ? '涨' : slope < 0 ? '退' : '平';
  return { phase, level, stage };
}

/** **某时刻的月相**：同 `now` ⇒ 同读数（L637）。 */
export function moonAt(now: number): MoonState {
  const phase = phaseAt(now, MOON_PERIOD_SECONDS);
  const illumination = (1 - Math.cos(2 * Math.PI * phase)) / 2;
  const name = MOON_PHASE_NAMES[Math.floor(phase * MOON_PHASE_NAMES.length) % MOON_PHASE_NAMES.length];
  return { phase, illumination, name };
}
