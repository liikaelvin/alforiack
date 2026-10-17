/**
 * core/init/evidence-to-values.ts —— 初始化**子任务四「映射表（证据→29 项）」**的形状
 * 出处（原样句）：`角色初始化.md` L120「# 三、六个子任务」／L127「| **四** | **映射表** | 证据 | 29 项 | ⚠️ **依赖理论库** |」／
 * L451「| **映射表** | ❌ 未建(部分卡在理论库) |」／L456「> **任务二是纯结构,不依赖理论库,而且它一确定,任务一和任务四的形状就都清楚了。**」；
 * 单一份口径引 `初始化清单.md` L281「**⇒ 所以形式是:本节的定界代码块就是唯一一份。实现人 `parse` 它,不要"转写"成第二份。**」。
 * 未见记号：波4 切片 `design-code-role-init.md` §二 三态＝**未见**（「任务四 映射表（证据→29 项数值）L127 …
 * **无任何数值合成规则**；三处缺口理由逐字一致，属"如实申报"而非遗漏」）；对账格 `design-code-pending-master.md`
 * L90（RI 行）`L127︱N｜任务四 映射表（证据→29 项数值）｜/`（落点栏空白）。口径：只落**形状**、不落**取值**；
 * 「⚠️ **依赖理论库**」（L127）是资产自标的**前置未满足** ⇒ 本件落成**真抛**分支，不当已满足。
 * **不是写入口**：无 I/O、不落盘、不触发模型；本单不新增写入口。
 */

/** 子任务四的五个字段（L127 表行逐字；**不含任何数值**）。 */
export const INIT_SUBTASK_FOUR = { id: '四', name: '映射表', input: '证据', output: '29 项', prerequisite: '依赖理论库' } as const;

/** 资产侧现状（L451 逐字）。 */
export const MAPPING_TABLE_STATUS = '未建(部分卡在理论库)';

/** 形状的依赖关系（L456 逐字）。 */
export const SHAPE_FOLLOWS_SUBTASK_TWO =
  '任务二是纯结构,不依赖理论库,而且它一确定,任务一和任务四的形状就都清楚了。';

/** 理论库就绪度：只有 `ready` 才允许把映射表当可用（L127 的 `⚠️`）。 */
export type TheoryLibraryState = 'ready' | 'undecided';

/** 一条证据的**引用**（只认"有这一条"；内容 schema 在 `types/evidence.ts`，本件不判）。 */
export interface EvidenceRef {
  readonly evidenceId: string;
}

/**
 * 校验「映射表可否用于这一批证据」。四条各自**真抛**：
 * - 理论库非 `ready` ⇒ 抛（L127「⚠️ **依赖理论库**」＋ L451 的现状）；
 * - 入参不是证据数组 ⇒ 抛（L281：只认这一份，不许"转写"成第二份）；
 * - 证据条数为 0 ⇒ 抛（L127 的输入格就是「证据」）；
 * - 产出项数与 L127 的「29 项」不符 ⇒ 抛（**「29」是资产原样字面**，非本件自定）。
 */
export function assertMappingTableUsable(
  state: TheoryLibraryState,
  evidence: readonly EvidenceRef[],
  producedCount: number,
): true {
  if (state !== 'ready') {
    throw new Error(
      `理论库未就绪 ⇒ 映射表不得当可用：角色初始化.md L127「⚠️ **依赖理论库**」／L451「${MAPPING_TABLE_STATUS}」`,
    );
  }
  if (!Array.isArray(evidence)) {
    throw new Error('入参须是证据数组（对象会被当成第二份表）：角色初始化.md L127 的「证据」那一格');
  }
  if (evidence.length === 0) {
    throw new Error('没有证据就没有映射的输入：角色初始化.md L127 的「证据」那一格');
  }
  if (producedCount !== 29) {
    throw new Error(`产出项数须与 L127 的「29 项」一致，收到 ${String(producedCount)}：角色初始化.md L127`);
  }
  return true;
}
