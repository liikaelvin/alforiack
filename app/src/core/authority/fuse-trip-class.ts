/**
 * core/authority/fuse-trip-class.ts —— **熔断（甲）与保守兜底（乙）是两件事**（「未见211·安全/边界（第十组）」①）
 * 依据（原样句，行号实测 `理论总纲.md`）：L535「它与「判不出来所以更保守」是**两件事**」／
 * L537「两者的产物相同(都退到基线),所以此前被写成一件事 —— 而那是错的。」／
 * L539「| | **甲 · 熔断** | **乙 · 保守兜底** |」／L541~L544 表四行（触发／性质／依据／产物）／
 * L546「甲是「**她需要被拦一下**」;乙是「**我们承认不知道**」」／L547「它们流向同一个动作,而理由没有一处相同。」
 * 口径：**只落结构**（两档闭集／四栏对照／负存在性／判定无第三态）——**不新取值**：`θ` 不给数值、不给样本量。
 * ⚠️ 与 `core/fuse.ts` 不是同一件事（**我方推演**）：那件文件头只写「**熔断乙**」（失败⇒退到基线），甲乙之间不判。
 */

/** L535 抬头：两件事是判定口径，不是比喻。 */
export const FUSE_TWO_THINGS_HEADLINE = '它与「判不出来所以更保守」是**两件事**';

/** L537：产物相同**不**等于同一件事（同一动作、两处理由）。 */
export const SAME_PRODUCT_NOT_SAME_THING = '两者的产物相同(都退到基线),所以此前被写成一件事 —— 而那是错的。';

/** L546／L547：两边**意图**逐字，及「同一动作、理由不同」。 */
export const DO_NOT_MIX_A_INTENT = '甲是「**她需要被拦一下**」';
export const DO_NOT_MIX_B_INTENT = '乙是「**我们承认不知道**」';
export const SAME_ACTION_DIFFERENT_REASON = '它们流向同一个动作,而理由没有一处相同。';

/** 表头行（L539）：**恰两档**。填第三档＝自造一个熔断种类。 */
export const FUSE_KIND_HEADER_ROW = { fuseA: '甲 · 熔断', fuseB: '乙 · 保守兜底', sourceLine: 539 } as const;

/** 四栏对照（L541~L544 逐字片段；`产物` 两档相同——正是 L537 说的那件事）。 */
export const FUSE_TRIP_ROWS = [
  { aspect: '触发', fuseA: '她的情绪冲击', fuseB: '带外评估调用失败 / 超时 / 降级', sourceLine: 541 },
  { aspect: '性质', fuseA: '她真的爆了,所以卡一下', fuseB: '不知道她什么状态,所以按最保守的走', sourceLine: 542 },
  { aspect: '依据', fuseA: '见 §5.4 那个', fuseB: '状态不明时行为必须比状态明确时更保守', sourceLine: 543 },
  { aspect: '产物', fuseA: '退到基线', fuseB: '退到基线', sourceLine: 544 },
] as const;

/** 两档闭集（自表头行读出）。 */
export const FUSE_TWO_KINDS = ['甲 · 熔断', '乙 · 保守兜底'] as const;

/** **恒空**：L535「两件事」⇒ 没有第三档（填一条＝自造一个熔断种类）。 */
export const OTHER_FUSE_KINDS: readonly string[] = [];

/** 判定三态。**类型里没有「丙 · 第三种」这一态**。 */
export type FuseKindVerdict = '甲 · 熔断' | '乙 · 保守兜底' | '未载';

export interface FuseKindDecision {
  readonly verdict: FuseKindVerdict;
  readonly code: string;
  readonly note: string;
}

/** 判一个熔断档名：两档 ⇒ 命中；表外 ⇒ `未载`（**不猜**）。`未载` ≠ 可退到基线（L547）。 */
export function judgeFuseKind(kind: string): FuseKindDecision {
  const hit = FUSE_TWO_KINDS.find((row) => row === kind);
  if (hit !== undefined) {
    const intent = hit === '甲 · 熔断' ? DO_NOT_MIX_A_INTENT : DO_NOT_MIX_B_INTENT;
    return { verdict: hit, code: 'fuse-kind-recorded', note: `L546：${intent}` };
  }
  return { verdict: '未载', code: 'fuse-kind-unrecorded', note: 'L535 只有甲乙两档；未载 ≠ 可退基线（L547 同一动作、理由不同）' };
}
