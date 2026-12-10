/**
 * core/world/periodic.ts —— **周期量是推导（纯函数·不产生事件）＋「跨过阈值才算注意到的变化」**
 * （`世界系统.md` §7.1 L565／L576／L584）
 *
 * 依据（逐字）：
 * - L565「| 天体与潮汐的周期性变化 | 按各自周期 | **推导**(纯函数,不产生事件) |」
 * - L576「只有**跨过某个阈值**(如潮位越过某条线)时,才算一次**可被注意到的变化**。」
 * - L584「| **潮位 / 月相** | **环境描述(content)+ 跨阈值时的「注意到的变化」** |」
 * ⚠️ L567「【示例】以下属于某个具体角色的实例,不是理论的一部分。」⇒ L569–L574 的具体周期
 *   （日出／日落每天、涨潮退潮「每约 6 小时」、月相「29.5 天」）**一律不落**：
 *   周期由调用方按自己的世界以原样文本给（`PeriodicTrace.trigger`），本件不发明任何周期数。
 * 零 import（自足）；阈值／数值一律是入参，件内零数值。
 */

/** L565 单元格逐字（去掉 markdown 粗体记号后的那句）。 */
export const DERIVED_NOT_EVENT = '推导(纯函数,不产生事件)';

/** L576 逐字。 */
export const THRESHOLD_RULE = '只有**跨过某个阈值**(如潮位越过某条线)时,才算一次**可被注意到的变化**。';

/** L584 表行逐字（落点：内容，不是调制）。 */
export const PERIODIC_LANDING = '**潮位 / 月相** | **环境描述(content)+ 跨阈值时的「注意到的变化」**';

export interface PeriodicTrace {
  readonly name: string;
  /** 触发条件原样文本（示例里的「每天清晨」等属角色实例 ⇒ 由调用方给，本件不内置）。 */
  readonly trigger: string;
  /** 性质列：只认 {@link DERIVED_NOT_EVENT}（L565）。 */
  readonly kind: string;
}

/** **推导不是事件**（L565）：空表、性质不对、名字／触发条件为空 ⇒ 真抛。 */
export function assertDerivedNotEvent(rows: readonly PeriodicTrace[]): void {
  if (rows.length === 0) throw new Error('周期量表不得为空（L565 那张表至少一行）');
  for (const [index, row] of rows.entries()) {
    if (row.kind !== DERIVED_NOT_EVENT) {
      throw new Error(`第 ${String(index)} 行性质＝${row.kind}：周期性变化只有「${DERIVED_NOT_EVENT}」一种（L565），不是事件`);
    }
    if (row.name.length === 0 || row.trigger.length === 0) {
      throw new Error(`第 ${String(index)} 行名字或触发条件为空（L565 表有两列）`);
    }
  }
}

/** **跨过某条线**（L576）：只认两点分居线两侧。**恰落在线上 ⇒ 真抛**（L576 未载「等于」属哪一侧，本件不裁）。 */
export function crossedThreshold(previous: number, current: number, line: number): boolean {
  for (const [label, value] of [
    ['previous', previous],
    ['current', current],
    ['line', line],
  ] as const) {
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      throw new Error(`${label} 必须是有穷实数（L576 谈的是「跨过」某条线）`);
    }
  }
  if (previous === line || current === line) {
    throw new Error('恰落在线上：L576 未载「等于」属哪一侧 ⇒ 本件不裁读数（真抛）');
  }
  return (previous < line && current > line) || (previous > line && current < line);
}
