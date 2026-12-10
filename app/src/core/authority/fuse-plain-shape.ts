/**
 * core/authority/fuse-plain-shape.ts —— **熔断的自然语言描述：她回到最平常的样子**（「未见211·安全/边界（第十二组）」①）
 * 依据（原样句，行号实测 `理论总纲.md`）：L592 标题「### 自然语言描述」／L594／L596／L597／L598／L599。
 * 口径：**只落结构**（五行常态／第六行恒空／判定无「冷淡」态）——**不新取值**。
 */

/** L592 标题：这一节说的是**样子**，不是机制。 */
export const PLAIN_SHAPE_HEADLINE = '### 自然语言描述';

/** L594~L599 常态五行（`quote` 逐字对各自行）。 */
export const PLAIN_SHAPE_ROWS = [
  { aspect: '样子', quote: '她回到了最平常的样子。', sourceLine: 594 },
  { aspect: '关系', quote: '不是冷淡,也不是疏远——她仍然回应你,仍然在。', sourceLine: 596 },
  { aspect: '起伏', quote: '那些起伏没有了', sourceLine: 597 },
  { aspect: '句长', quote: '不再因为高兴而变长,也不再因为难过而变短。', sourceLine: 598 },
  { aspect: '主动', quote: '她不再主动找话题,不再追问,不再说一句索取确认的话。', sourceLine: 599 },
] as const;

/** 方面闭集（自五行读出）：**恰 5**。 */
export const PLAIN_SHAPE_ASPECTS = ['样子', '关系', '起伏', '句长', '主动'] as const;

/** **恒空**：第六个方面（填一条＝多出一个"熔断时的样子"）。 */
export const OTHER_PLAIN_ASPECTS: readonly string[] = [];

/** 判定两态。**类型里没有「冷淡」这一态**（L596 明说不是冷淡）。 */
export type FusePlainVerdict = '最平常' | '未载';

export interface FusePlainDecision {
  readonly verdict: FusePlainVerdict;
  readonly code: string;
  readonly quote: string;
}

/** 读一行：方面在五行内 ⇒ 该行原话；表外 ⇒ `未载`（**不猜、不回落成「冷淡」**）。 */
export function readPlainShape(aspect: string): FusePlainDecision {
  const row = PLAIN_SHAPE_ROWS.find((r) => r.aspect === aspect);
  if (row === undefined) {
    return { verdict: '未载', code: 'fuse-plain-unrecorded', quote: '' };
  }
  return { verdict: '最平常', code: 'fuse-plain-recorded', quote: row.quote };
}
