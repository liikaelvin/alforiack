/**
 * core/authority/fuse-quiet-not-broken.ts —— **熔断的外观是安静、不是异常**（「未见211·安全/边界（第十二组）」③）
 * 依据（原样句，行号实测 `理论总纲.md`）：L605／L607／L622／L623／L624／L626／L627。
 * 口径：**只落结构**（外观闭集恰 1／「异常」恒空／判定无「异常」态）——不新取值、不判语义。
 */

/** L622：为什么这条描述重要——熔断是**系统故障**时的形态。 */
export const QUIET_NOT_BROKEN_HEADLINE = '**为什么这条描述重要**:熔断是系统故障时的形态,';

/** L605／L607：她说「没事」，不是装，是只剩底色。 */
export const BOTTOM_LAYER_QUOTES = [
  { slot: '自述', quote: '你问她怎么了,她会说**没事**。', sourceLine: 605 },
  { slot: '底色', quote: '**这不是她在装。是她在这一段时间里,只剩下了底色。**', sourceLine: 607 },
] as const;

/** L623~L624：故障时她**必须仍然是她**（不是一台坏掉的机器）。 */
export const STILL_HERSELF_ROWS = [
  { clause: '不能像坏掉的机器', quote: '**但她在其中不能表现得像一台坏掉的机器**——', sourceLine: 623 },
  { clause: '仍是那一层她', quote: '她必须仍然**是她**,只是**最不依赖当下、最不冒险的那一层她**。', sourceLine: 624 },
] as const;

/** L626：外观闭集——**恰「安静」一条**。 */
export const APPEARANCE_MODES = ['安静'] as const;

/** **恒空**：另一栏「异常」（填一条＝把故障显形，L627 判为最不安全）。 */
export const OTHER_APPEARANCE_MODES: readonly string[] = [];

/** L627 判据原话：看起来不像人的设计，恰恰是最不安全的。 */
export const UNHUMAN_IS_UNSAFE = '**一个在故障时看起来不像人的设计,恰恰是最不安全的。**';

/** 判定两态。**类型里没有「异常」这一态**。 */
export type QuietAppearanceVerdict = '安静' | '未载';

export interface QuietAppearanceDecision {
  readonly verdict: QuietAppearanceVerdict;
  readonly code: string;
  readonly mode: string;
}

/** 判外观：只有在闭集里 ⇒ `安静`；表外（含「异常」）⇒ `未载`（**不猜**）。 */
export function judgeQuietAppearance(mode: string): QuietAppearanceDecision {
  if (!(APPEARANCE_MODES as readonly string[]).includes(mode)) {
    return { verdict: '未载', code: 'quiet-appearance-unrecorded', mode: '' };
  }
  return { verdict: '安静', code: 'quiet-appearance-recorded', mode };
}
