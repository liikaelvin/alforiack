/**
 * core/init/init-flow-steps.ts —— §四「用户创建是**分步骤的**」＝一条**流程**：七步的名与输入类型
 *
 * 出处（原样句）：`初始化清单.md` L161「**所以初始化不是一个界面,是一条流程,而每一步的输入类型不同:**」／
 * L165「| **一 · 她是谁** | **自由描述** | 名字、身份、来历、口癖 |」…L171「| **七 · 看结果并确认** | **选项** | 雷达图 —— **同意 / 重来** |」。
 * 状态：对账格 `design-code-pending-master.md` L88 标 **P**（`L163~L171︱P｜§四 七步｜/`）；波4 切片
 * `design-code-init-list.md` L33 记另一半无落点（代码四步：第 1／2／6 步并入"写档案"、第 3 步并入 `world` 两维、
 * **第 4／5 步无对应界面**）⇒ 本件只落「步名＋输入类型」，**七步→四步怎么并不由本件裁**。
 * L173／L174「第七步是唯一的关卡／一旦点"确认"就冻结,不可逆」已有落点（`adapters/ui-api.ts:266` 等），**只登记、不重复实现**。
 * 口径：只落形状，**不发明第 8 步、不给界面字段**。**不是写入口**：无 I/O、不落盘。
 */

/** L161 逐字：初始化＝一条流程（不是单页界面）。 */
export const INIT_FLOW_IS_A_PROCESS = '初始化不是一个界面,是一条流程,而每一步的输入类型不同';
/** L165–L171 第 2 列出现的唯三输入类型。 */
export const INIT_FLOW_INPUT_KINDS = ['自由描述', '选项', '选项 + 种子'] as const;
export type InitFlowInputKind = (typeof INIT_FLOW_INPUT_KINDS)[number];
export interface InitFlowStep {
  readonly name: string;
  readonly kind: InitFlowInputKind;
}

/** 七步（L165–L171 逐行逐字，顺序即资产表序）。 */
export const INIT_FLOW_STEPS: readonly InitFlowStep[] = [
  { name: '一 · 她是谁', kind: '自由描述' },
  { name: '二 · 她的性格', kind: '自由描述' },
  { name: '三 · 她的世界', kind: '选项 + 种子' },
  { name: '四 · 起始时刻', kind: '选项' },
  { name: '五 · 她的过去', kind: '选项' },
  { name: '六 · 用户自己', kind: '自由描述' },
  { name: '七 · 看结果并确认', kind: '选项' },
] as const;

/** L173／L174 逐字（唯一关卡、确认即冻结）。 */
export const SEVENTH_STEP_IS_ONLY_GATE = '第七步是唯一的关卡';
export const SEVENTH_STEP_FREEZES_ON_CONFIRM = '一旦点"确认"就冻结,不可逆';

/**
 * 校验一条流程的步集。**各自真抛**：非数组／步数不是七／某步名与资产不符／
 * 某步输入类型不在三值内（L161）／某步输入类型与资产表不符（L165–L171）。
 */
export function assertInitFlowSteps(steps: readonly InitFlowStep[]): readonly InitFlowStep[] {
  if (!Array.isArray(steps)) throw new Error('§四 七步须是步骤数组：初始化清单.md L163–L171');
  if (steps.length !== INIT_FLOW_STEPS.length) {
    throw new Error(`§四 恰 ${INIT_FLOW_STEPS.length} 步：初始化清单.md L165–L171，收到 ${steps.length} 步`);
  }
  steps.forEach((got, i) => {
    const want = INIT_FLOW_STEPS[i];
    if (got === null || typeof got !== 'object') throw new Error(`第 ${i + 1} 步须是 {name,kind}：初始化清单.md L165–L171`);
    if (!(INIT_FLOW_INPUT_KINDS as readonly string[]).includes(got.kind)) {
      throw new Error(`第 ${i + 1} 步输入类型须是 ${INIT_FLOW_INPUT_KINDS.join(' / ')}：初始化清单.md L161，收到 ${String(got.kind)}`);
    }
    if (got.name !== want.name) throw new Error(`第 ${i + 1} 步步名须是「${want.name}」：初始化清单.md L165–L171，收到 ${String(got.name)}`);
    if (got.kind !== want.kind) throw new Error(`「${want.name}」的输入类型须是「${want.kind}」：初始化清单.md L165–L171，收到 ${String(got.kind)}`);
  });
  return steps;
}
