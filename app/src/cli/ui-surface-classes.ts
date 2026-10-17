/**
 * cli/ui-surface-classes.ts —— **CLI/UI 侧只读呈现面（第二组）**：界面上「四类」＋插件配置层的**只读读数**。
 * 依据（逐字，资产原文照抄，无一处自拟）：
 * - U-02 `/team/spec-ui.md` L19「**界面上的东西只有四类**」（原文 `/落地顺序.md` L412「**按功能拆,界面上的东西只有四类:**」）；
 * - C3 四类名与呈现内容 `/team/spec-ui.md` L54–57（原文 `落地顺序.md` L414–417）；
 * - U-07 `/team/spec-ui.md` L24「界面上**能装能卸、装了什么看得见**」，**装卸即时生效**；呈现粒度＝名称＋是否启用；
 * - L4／L5 `/team/spec-ui.md` L65／L66；B3 第四类「**可选装的**」`/team/spec-ui.md` L56；
 * - 挂载契约五项 `/功能模块.md` L114–120；接口规则 §8.1 `/功能模块.md` L229。
 * 本模块**只读**：`available` 恒空表（本面可做的动作＝0）、不注册路由、不发请求、不写盘、不新增写入口。
 */
import { LAYER_REQUEST_KINDS } from '../core/plugin/layer-capabilities.js';

/** 一行读数：规则＋出处（逐字资产行号）＋证据。 */
export interface ClassFact {
  readonly rule: string;
  readonly source: string;
  readonly evidence: string;
}
/** 界面**四类**之一（类别名＝资产照抄，**不是**新动作名）。 */
export interface SurfaceClass {
  readonly index: number;
  readonly name: string;
  readonly readOnly: true;
  readonly routeGroups: readonly string[];
  readonly available: readonly string[];
  readonly facts: readonly ClassFact[];
}
/** 界面四类（`/team/spec-ui.md` L54–57 表行名字，顺序照抄）。 */
export const SURFACE_CLASS_NAMES = ['对话', '创造角色', '她自己的东西', '可选装的'] as const;

/** 四类 → 既有路由组（**只做映射**；`ui-api-all.ts` `ROUTE_GROUPS` 未动）。 */
const ROUTE_GROUPS_BY_CLASS: readonly (readonly string[])[] = [['pair', 'mobile'], ['ui', 'write'], ['self'], ['ui']];
const FACTS: readonly ClassFact[][] = [
  [{ rule: '第一类＝对话，界面上唯一的日常交互面', source: '/team/spec-ui.md L54', evidence: '只呈现该类别与既有路由组；本面不发请求（`/turn` 未动）' }],
  [{ rule: '第二类＝创造角色，＝初始化界面：写档案→编译→看雷达图→同意／重来', source: '/team/spec-ui.md L55', evidence: '四步既有；本面只呈现归属，`WRITE_ACTIONS` 仍恰 5 条' }],
  [{ rule: '第三类＝她自己的东西：日记（可读）·长期记忆（可读，不可改）·关系阶段', source: '/team/spec-ui.md L56', evidence: '三件全 GET；本面不发请求、不新造入口' }],
  [{ rule: '第四类＝可选装的，＝功能模块挂上来的面', source: '/team/spec-ui.md L57', evidence: '只呈现「可选装」这一归属；装卸均不在本面动作里' }],
];
/** 挂载契约五项（字段名＝`/功能模块.md` L114–120 照抄）。 */
export const MOUNT_CONTRACT_ITEMS: readonly string[] = ['它读什么', '它写什么', '它需要哪个宿主能力', '卸载后它的数据怎么办', '它的失效形态'];

/** 冻结（**逐层**：对象与其子项都冻结 ⇒ 改副本真报错）。 */
function deepFreeze(value: unknown): unknown {
  if (value !== null && typeof value === 'object') {
    for (const child of Object.values(value as Record<string, unknown>)) deepFreeze(child);
    Object.freeze(value);
  }
  return value;
}
/** 某类的路由组（**只读**；越界／非整数 ⇒ 抛）。 */
export function routeGroupsOf(index: number): string[] {
  if (!Number.isInteger(index) || index < 0 || index >= SURFACE_CLASS_NAMES.length) {
    throw new Error(`没有第 ${String(index)} 类界面（共 ${String(SURFACE_CLASS_NAMES.length)} 类）`);
  }
  return [...ROUTE_GROUPS_BY_CLASS[index]];
}
/** 取第 i 类只读面（**返回深度冻结的副本**；越界或非整数 ⇒ 抛）。 */
export function poseSurfaceClass(index: number): SurfaceClass {
  return deepFreeze(JSON.parse(JSON.stringify({
    index, name: SURFACE_CLASS_NAMES[index], readOnly: true,
    routeGroups: routeGroupsOf(index).sort(), available: [], facts: FACTS[index],
  }))) as SurfaceClass;
}
/** 请求种类词表（**只读**转发；机检用）。 */
export function requestKinds(): readonly string[] {
  return [...LAYER_REQUEST_KINDS];
}
