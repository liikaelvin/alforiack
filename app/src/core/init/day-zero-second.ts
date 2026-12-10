/**
 * core/init/day-zero-second.ts —— §3.5「第 0 秒」：**落基线＝第一天＝第 0 秒**这个同一时刻，与两个未定项
 *
 * 出处（原样句）：`初始化清单.md` L143「## 3.5 第 0 秒 ⚠️ 完全没有」／L145「**而它和 §3.4 是同一件事的两面:**」／
 * L147「> **「落基线」这个动作 + 「第一天」这个时刻 —— 其实是同一个时刻:她的第 0 秒。**」／L149「| 要定的 | 说明 |」／
 * L152「| **她知道这是第一天吗** | 取决于 §3.3 的自传体记忆 |」／L153「| **日记的第一次触发** | 24 小时后 —— **那"第一天"从哪一刻起算** |」。
 * 状态（如实登记）：L151「她开口说的第一句话」已由 `core/init/first-utterance.ts` 承接，本件**不重复**；
 * 三态对账 `design-code-init-list.md` 的 27 行表只对过 L151，**L152／L153 两行未被对账**。
 * 口径：只落**同一时刻这一条判据**＋**两个待定项的名字与逐字说明**；**「第一天」从哪一刻起算资产未裁** ⇒ 任何取值一律**真抛**
 * （不发明默认起算点）；L153 的「24 小时后」只作**文字**登记，不在此处计算时刻。**不是写入口**：无 I/O、不落盘。
 */

/** L147 逐字：落基线与第一天是同一个时刻 —— 第 0 秒。 */
export const ZERO_SECOND_IDENTITY = '「落基线」这个动作 + 「第一天」这个时刻 —— 其实是同一个时刻:她的第 0 秒';

export interface DayZeroOpenItem {
  /** 「要定的」列（L152／L153 第 1 列逐字）。 */
  readonly item: string;
  /** 「说明」列（L152／L153 第 2 列逐字，去强调符）。 */
  readonly note: string;
}

/** 两个待定项（L152／L153，顺序即资产表序；L151 见 first-utterance.ts）。 */
export const DAY_ZERO_OPEN_ITEMS: readonly DayZeroOpenItem[] = [
  { item: '她知道这是第一天吗', note: '取决于 §3.3 的自传体记忆' },
  { item: '日记的第一次触发', note: '24 小时后 —— 那"第一天"从哪一刻起算' },
] as const;

/**
 * 校验「落基线」与「第一天」被归到**同一个时刻**：给两个时刻／给空 ⇒ **真抛**（L147 说的是同一时刻）。
 */
export function assertSameSecond(baselineAt: unknown, firstDayAt: unknown): true {
  if (typeof baselineAt !== 'string' || baselineAt.trim() === '') throw new Error('L147：落基线须有一个时刻（第 0 秒），收到空');
  if (baselineAt !== firstDayAt) throw new Error(`L147：落基线与第一天须是同一个时刻（第 0 秒），收到「${String(baselineAt)}」与「${String(firstDayAt)}」`);
  return true;
}

/**
 * 「第一天从哪一刻起算」（L153 末句）资产**未裁** ⇒ 本判据对任何入参**真抛**，把待裁显式化。
 * 等资产裁了再改这里（本件不自定起算点、不发明默认值）。
 */
export function assertDayOneStart(start: unknown): never {
  throw new Error(`L153「那"第一天"从哪一刻起算」资产未裁（§3.5 标「⚠️ 完全没有」）——收到 ${String(start)}，本件不下默认起算点`);
}

/**
 * 校验两个待定项的名字与说明逐字对上：条数／项名／说明被改写 ⇒ **真抛**。
 */
export function assertDayZeroOpenItems(items: readonly DayZeroOpenItem[]): readonly DayZeroOpenItem[] {
  if (!Array.isArray(items) || items.length !== DAY_ZERO_OPEN_ITEMS.length) {
    throw new Error(`§3.5「要定的」在本件登记${DAY_ZERO_OPEN_ITEMS.length}项（L152／L153）：初始化清单.md，收到 ${String(Array.isArray(items) ? items.length : typeof items)}`);
  }
  DAY_ZERO_OPEN_ITEMS.forEach((want, i) => {
    const got = items[i];
    if (got === null || typeof got !== 'object') throw new Error(`第 ${i + 1} 项须是 {item,note}：初始化清单.md L${152 + i}`);
    if (got.item !== want.item) throw new Error(`第 ${i + 1} 项须是「${want.item}」：初始化清单.md L${152 + i}，收到 ${String(got.item)}`);
    if (got.note !== want.note) throw new Error(`「${want.item}」的说明须逐字：「${want.note}」（L${152 + i}），收到 ${String(got.note)}`);
  });
  return items;
}
