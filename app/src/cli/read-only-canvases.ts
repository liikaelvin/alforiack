/**
 * cli/read-only-canvases.ts 骨**:CLI 侧**只读呈现面**（三条「未见／部分」，只呈现、零动作）。
 * 依据（逐字）：U-06 `/刺激与接口.md` L264「退出是 UI 动作,不是角色机制」（同句 `/量化层设计.md` L255）；
 * B5 `/team/spec-ui.md` L66「只能扩充她「注意到」什么，不能扩充她「被怎样改变」」＋
 * `/team/spec-plugin-permissions.md` L78（感知层只可「让她可能注意到」，**不得直接写记忆**）；
 * C3 第三类 `/team/spec-ui.md` L31（表行 B2「日记（可读）·记忆（可读不可改）·关系阶段」）。
 * 本模块**只读**：`available` 三条全＝空表（本面可做的动作＝0），不发请求、不写盘、不参与计算。
 */
import { LAYER_CAPABILITIES, LAYER_REQUEST_KINDS } from '../core/plugin/layer-capabilities.js';

/** 一行读数。 */
export interface RuleFact {
  readonly rule: string;
  readonly source: string;
  readonly evidence: string;
}
/** **只读**呈现面：`readOnly` 恒真；`available`＝本面可做的动作。 */
export interface ReadOnlyCanvas {
  readonly index: number;
  readonly name: string;
  readonly readOnly: true;
  readonly available: readonly string[];
  readonly facts: readonly RuleFact[];
}
/** 面表（三条，名字＝查表键，**不是**新动作名）。 */
export const CANVAS_NAMES = ['退出退潮归界面动作层', '装上只扩充她注意到', '她自己的三件只读面'] as const;

const FACTS: readonly RuleFact[][] = [
  [{
    rule: '退出／退潮属界面动作层，不是角色机制',
    source: '/刺激与接口.md L264；/量化层设计.md L255',
    evidence: '逐字「退出是 UI 动作,不是角色机制」；本面只呈现该归属，不注册任何角色机制',
  }],
  [{
    rule: '「可能注意到」与「被怎样改变」（写入类）不得同层同格',
    source: '/team/spec-ui.md L66；/team/spec-plugin-permissions.md L78',
    evidence: '档位表读数：可能注意到只在感知层、写入类只在别层；本面可做动作＝0',
  }],
  [{
    rule: '日记可读／记忆可读不可改／关系阶段，三件都只读',
    source: '/team/spec-ui.md L31（表行 B2）',
    evidence: '三条端点在既有 ui-api-self 里全部 GET；本面不发请求、不新造入口',
  }],
];

/** 冻结（**逐层**：对象与其子项都冻结 ⇒ 改副本真报错）。 */
function deepFreeze(value: unknown): unknown {
  if (value !== null && typeof value === 'object') {
    for (const child of Object.values(value as Record<string, unknown>)) deepFreeze(child);
    Object.freeze(value);
  }
  return value;
}

/** 能力表读数（**纯查询**：逐层拷贝，不改表本身）。 */
export function capabilityRows(): Record<string, readonly string[]> {
  const rows: Record<string, readonly string[]> = {};
  const table = LAYER_CAPABILITIES as Readonly<Record<string, readonly string[]>>;
  for (const layer of Object.keys(table)) rows[layer] = [...(table[layer] as readonly string[])];
  return rows;
}

/** 请求种类词表（**只读**转发；机检用）。 */
export function requestKinds(): readonly string[] {
  return [...LAYER_REQUEST_KINDS];
}

/** 取第 i 条只读面（**返回深度冻结的副本**；越界或非整数 ⇒ 抛）。 */
export function poseCanvas(index: number): ReadOnlyCanvas {
  if (!Number.isInteger(index) || index < 0 || index >= CANVAS_NAMES.length) {
    throw new Error(`没有第 ${String(index)} 条只读面（共 ${String(CANVAS_NAMES.length)} 条）`);
  }
  return deepFreeze(JSON.parse(JSON.stringify({
    index, name: CANVAS_NAMES[index], readOnly: true, available: [], facts: FACTS[index],
  }))) as ReadOnlyCanvas;
}
