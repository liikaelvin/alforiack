/**
 * core/authority/fuse-entry-exit-speed.ts —— **进入快、退出慢**（「未见211·安全/边界（第十一组）」①）
 * 依据（原样句，行号实测 `理论总纲.md`）：L561「### 进入快、退出慢」／L563 表头「| 方向 | 速度 | 理由 |」／
 * L565「| **甲 · 进入** | **快**(某维 ≥ `θ` 即进) | 她一旦过阈就要卡住,**不等下一轮** |」／
 * L566「| **乙 · 进入** | **快**(单次失败即进) | 状态不明时,**保守优先于准确** |」／
 * L567「| **退出** | **慢**(连续三轮**温和输入**) | 避免在抖动边缘反复横跳 |」／
 * L569「"状态不明时行为必须更保守"在时间维度上的含义就是:」／L570「**宁可多降级一会儿,不可少降级一次。**」
 * 口径：**只落结构**（方向闭集恰 3／速度闭集恰 2／第三速度恒空／判定无第三态）——**不新取值**：
 * `θ` 不给数值；「连续三轮」只作 L567 的**引文片段**保留（资产原文，非本单设定的数）。
 */

/** L561 抬头。 */
export const ENTRY_EXIT_SPEED_HEADLINE = '进入快、退出慢';

/** L563 表头（三栏）。 */
export const ENTRY_EXIT_HEADER_ROW = { dir: '方向', speed: '速度', reason: '理由', sourceLine: 563 } as const;

/** L565~L567 三方向（逐字片段；速度与理由各自对行）。 */
export const ENTRY_EXIT_SPEED_ROWS = [
  { direction: '甲 · 进入', speed: '快', reason: '她一旦过阈就要卡住,**不等下一轮**', sourceLine: 565 },
  { direction: '乙 · 进入', speed: '快', reason: '状态不明时,**保守优先于准确**', sourceLine: 566 },
  { direction: '退出', speed: '慢', reason: '避免在抖动边缘反复横跳', sourceLine: 567 },
] as const;

/** 方向闭集（自三行读出）：甲进入／乙进入／退出 —— **恰 3**。 */
export const ENTRY_EXIT_DIRECTIONS = ['甲 · 进入', '乙 · 进入', '退出'] as const;

/** **恒空**：第四方向。填一条＝自造一个进出档。 */
export const OTHER_SPEED_DIRECTIONS: readonly string[] = [];

/** 速度闭集：快／慢 —— **恰 2**（没有"中速"）。 */
export const ENTRY_EXIT_SPEEDS = ['快', '慢'] as const;

/** **恒空**：第三速度。 */
export const OTHER_ENTRY_EXIT_SPEEDS: readonly string[] = [];

/** L567 退出判据的**引文片段**（含"连续三轮"）：只记资产原话，**不落数值常量**。 */
export const EXIT_CLAUSE_QUOTE = '连续三轮**温和输入**';

/** L569／L570：时间维度上的含义＝宁可多降级。 */
export const TIME_DIMENSION_CLAUSE = '在时间维度上的含义就是';
export const PREFER_MORE_DEGRADE = '宁可多降级一会儿,不可少降级一次。';

/** 判定三态。**类型里没有"中速"这一态**。 */
export type EntryExitSpeedVerdict = '快' | '慢' | '未载';

export interface EntryExitSpeedDecision {
  readonly verdict: EntryExitSpeedVerdict;
  readonly code: string;
  readonly note: string;
}

/** 判一个方向的速度：三行内 ⇒ 该行速度（进入快／退出慢）；表外 ⇒ `未载`（**不猜**）。 */
export function judgeEntryExitSpeed(direction: string): EntryExitSpeedDecision {
  const row = ENTRY_EXIT_SPEED_ROWS.find((r) => r.direction === direction);
  if (row === undefined) {
    return { verdict: '未载', code: 'entry-exit-unrecorded', note: 'L565~L567 只有甲进入／乙进入／退出三个方向；未载 ≠ 第三档速度' };
  }
  return { verdict: row.speed, code: 'entry-exit-recorded', note: `L${row.sourceLine}：${row.reason}` };
}
