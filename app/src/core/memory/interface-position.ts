/**
 * core/memory/interface-position.ts —— **§一·五 上下游与「需要模型」：本模块的接口位置(对账用)**（资产 `记忆系统.md` L130–L141）
 *
 * ## 出处（原样句，逐字）
 * L130「# 一·五、上下游与时基(**对账用**)」
 * L137「| **上游** | **对话内容**(输入层);**情绪指纹 / 情绪某维 ≥ `θ`**(情绪);**检索触发**(输入 · 模型 · 情绪);**日记关联**(日记);**注意力焦点** `cache_attention`(缓存);**重要性** `appr_importance`(评价);**被注意到的世界事件**(世界 → 感知层 §5.2);**档案**(初始分类框架 + 检索敏感度参数) |」
 * L138「| **下游** | **记忆碎片新增 · 分数更新**(记忆库);**检索结果** → 注入 · 评价;**核心记忆表** → **成长值**(`D`)→ 实际底色;**冲击 → 核心记忆的替换**由模型决定 |」
 * L141「| **需要模型** | **部分** —— 提取候选、主动联想、主动遗忘、核心记忆替换(以及 §九·五 里"给 29 维偏移")与日记正文生成 |」
 *
 * ## 本条补的是什么
 * 改前：`grep -rn -E "日记关联|记忆碎片新增|日记正文生成" app/src/core/memory` ⇒ **0 命中** ⇒
 *   「输入从哪几条边进来、结果写到哪里去、哪些环节必须模型参与」无处可查：
 *   实现可以自造**第四条输入边**、自造下游消费者、或把「需要模型」的环节自动化，**代码不报错**。
 *
 * ## 边界与数值纪律（R9）
 * 「时基」行 L139 **不登记**（该行已由 `time-ruling-block.ts` 按 L743 裁为「不得作依据」）；本件不声明与 §8.1 三条跨模块边的关系。
 * **不新增数值常量**：`130/137/138/141/743` 是**资产行号**；`θ`／`appr_importance`／`cache_attention` 是资产原样符号与字段名，本件不取 θ 点值、不算权重、不拟上限。
 */

export const INTERFACE_POSITION_HEADING = '# 一·五、上下游与时基(**对账用**)';

/** L137 原样：上游八项（顺序照表行）。 */
export const UPSTREAM_SOURCES = [
  { source: '对话内容', from: '输入层' },
  { source: '情绪指纹 / 情绪某维 ≥ θ', from: '情绪' },
  { source: '检索触发', from: '输入 · 模型 · 情绪' },
  { source: '日记关联', from: '日记' },
  { source: '注意力焦点 cache_attention', from: '缓存' },
  { source: '重要性 appr_importance', from: '评价' },
  { source: '被注意到的世界事件', from: '世界 → 感知层 §5.2' },
  { source: '档案', from: '初始分类框架 + 检索敏感度参数' },
] as const;

/** L138 原样：下游四项。 */
export const DOWNSTREAM_SINKS = [
  '记忆碎片新增 · 分数更新(记忆库)',
  '检索结果 → 注入 · 评价',
  '核心记忆表 → 成长值(D) → 实际底色',
  '冲击 → 核心记忆的替换由模型决定',
] as const;

/** L141 原样：五个需要模型的环节（「部分」＝不是全都要模型）。 */
export const NEEDS_MODEL_ITEMS = ['提取候选', '主动联想', '主动遗忘', '核心记忆替换', '日记正文生成'] as const;
export const NEEDS_MODEL_DEGREE = '部分'; // L141 原样程度词

/** 一次接口边申报：`direction` 只能是上游/下游；`name` 须为表行内原样项。 */
export interface InterfaceEdgeSpec { readonly direction: '上游' | '下游'; readonly name: string }

/** 接口边的核对（L137／L138，**只判**）：方向错、或名字不在该方向原样项内（自造第四条输入边／自造下游消费者／近义改写）⇒ **抛错**。 */
export function requireInterfaceEdge(spec: InterfaceEdgeSpec): string {
  const names: readonly string[] = spec.direction === '上游' ? UPSTREAM_SOURCES.map((row) => row.source) : DOWNSTREAM_SINKS;
  if (names.includes(spec.name)) return spec.name;
  throw new Error(`${spec.direction}只有 L${spec.direction === '上游' ? '137' : '138'} 表行内的 ${String(names.length)} 项:${names.join('／')};收到 ${JSON.stringify(spec.name)}`);
}

/** 需要模型与否的核对（L141「**部分**」）：申报为「需要模型」的环节必须在这五项内。 */
export function requireNeedsModel(item: string): string {
  if ((NEEDS_MODEL_ITEMS as readonly string[]).includes(item)) return item;
  throw new Error(`需要模型的环节只有 L141 的 ${String(NEEDS_MODEL_ITEMS.length)} 项(${NEEDS_MODEL_DEGREE}):${NEEDS_MODEL_ITEMS.join('／')};收到 ${JSON.stringify(item)}`);
}
