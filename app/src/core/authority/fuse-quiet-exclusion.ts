/**
 * core/authority/fuse-quiet-exclusion.ts —— **排他：三种「话少」不是一回事**（「未见211·安全/边界（第十二组）」②）
 * 依据（原样句，行号实测 `理论总纲.md`）：L609 标题／L613 表头「| | 触发 | 样子 |」／L615／L616／L617／L619／L620。
 * 口径：**只落结构**（三行排他／种类闭集恰 3／第四种恒空／判据＝有没有方向）——不新取值、不判语义。
 */

/** L609 标题：这一格必须与另两种「话少」分开。 */
export const QUIET_EXCLUSION_HEADLINE = '#### 排他:三种"话少"不是一回事';

/** L613 表头：两栏（触发／样子）。 */
export const QUIET_HEADER_ROW = { colTrigger: '触发', colLook: '样子', sourceLine: 613 } as const;

/** L615~L617 三种「话少」（`trigger`／`look` 各自逐字对行）。 */
export const QUIET_KIND_ROWS = [
  { kind: '厌恶高', trigger: '对**行为**的排斥', look: '**过分**礼貌——语言收紧,但**有方向**', hasDirection: true, sourceLine: 615 },
  { kind: '悲伤高', trigger: '面对损失', look: '话短,但**有情绪重量**;自我暴露可能升高', hasDirection: true, sourceLine: 616 },
  { kind: '熔断', trigger: '**系统状态不可信**', look: '**平**——没有方向,也没有重量;**她就是平时的她**', hasDirection: false, sourceLine: 617 },
] as const;

/** 种类闭集（自三行读出）：**恰 3**。 */
export const QUIET_KINDS = ['厌恶高', '悲伤高', '熔断'] as const;

/** **恒空**：第四种「话少」（填一条＝多出一个可与熔断相混的形态）。 */
export const OTHER_QUIET_KINDS: readonly string[] = [];

/** L619 判据原话：判据是**有没有方向**。 */
export const QUIET_DISCRIMINATOR = '有没有方向';

/** 判定两态。**类型里没有「无差别话少」这一态**。 */
export type QuietKindVerdict = '有方向' | '没方向' | '未载';

export interface QuietKindDecision {
  readonly verdict: QuietKindVerdict;
  readonly code: string;
  readonly kind: string;
}

/** 判一种「话少」：闭集内 ⇒ 按该行的方向有无；表外 ⇒ `未载`（**不猜**）。 */
export function judgeQuietKind(kind: string): QuietKindDecision {
  const row = QUIET_KIND_ROWS.find((r) => r.kind === kind);
  if (row === undefined) {
    return { verdict: '未载', code: 'quiet-kind-unrecorded', kind: '' };
  }
  return { verdict: row.hasDirection ? '有方向' : '没方向', code: 'quiet-kind-recorded', kind: row.kind };
}
