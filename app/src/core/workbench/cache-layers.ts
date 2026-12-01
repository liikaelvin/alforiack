/**
 * core/workbench/cache-layers.ts —— **字段 → 层级的唯一映射表**（纯函数＋注入；数据在 `app/data/prompt-layers.json`）
 *
 * 口径出处：`team/spec-workbench-v2.md` §三。三层：
 * - **L1 不变**（系统指令／工具清单／人设不变事实）——缓存前缀的锚，**会话内逐字相同**；
 * - **L2 慢变**（当前身份＋来路／感情／核心信念／关系位置）——换会话或升核心才动；
 * - **L3 每轮**（情绪／整体感受／说话方式／世界／记忆命中／用户这一句）——**只许出现在末尾**。
 *
 * ## 本件负责什么
 * 只负责一件事：**「这个字段属于哪一层」只有一个答案**。表是本件的唯一事实源（不在这里写死任何字段名，
 * 名字只出现在 `app/data/prompt-layers.json`），本件只做校验、查找、反向枚举。
 *
 * ## 纪律
 * - **不猜**：未登记的字段 ⇒ `layerOf` 抛错并点名（不按 L3 兜底、不按 L1 兜底）。
 * - **不兜底**：表缺 `kind`／`version`／`order`／`fields` 任一项、层级名非法、字段重复 ⇒ `parseLayerTable` 抛错。
 * - **纯**：没有 IO、没有环境变量、没有时钟；读盘在调用侧（脚本／适配层），表以参数注入。
 *
 * ## 与简报签名的关系
 * 简报写 `layerOf(field) ⇒ 'L1'|'L2'|'L3'`。本件落实为 `layerOf(field, table)`（表注入；纯函数不能自己读盘），
 * 另给 `layerLookup(table)` 拿到绑好表的 `(field) => PromptLayer`，让调用点写成 `const layerOf = layerLookup(table)`。
 */

/** 三层名（顺序即**前缀排序**：L1 全部在 L2 前，L2 全部在 L3 前）。 */
export const LAYER_ORDER = ['L1', 'L2', 'L3'] as const;
export type PromptLayer = (typeof LAYER_ORDER)[number];

/** 表里的一条：字段名、层级、**逐条依据**（依据是给人看的，机器判据不看它）。 */
export interface LayerEntry {
  readonly field: string;
  readonly layer: PromptLayer;
  readonly why: string;
}

/** 编译后的表：字段→条目（插入序＝表内声明序，渲染据此定字段次序）。 */
export interface LayerTable {
  readonly kind: 'prompt-layers';
  readonly version: number;
  readonly order: readonly PromptLayer[];
  readonly layers: Readonly<Record<PromptLayer, string>>;
  readonly byField: ReadonlyMap<string, LayerEntry>;
}

const isLayer = (value: unknown): value is PromptLayer =>
  value === 'L1' || value === 'L2' || value === 'L3';

const asRecord = (value: unknown, what: string): Record<string, unknown> => {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error(`${what} 必须是对象，实得 ${Array.isArray(value) ? 'array' : typeof value}`);
  }
  return value as Record<string, unknown>;
};

/**
 * 把 `app/data/prompt-layers.json` 解析出的 JSON 编译成表。
 * 结构不合（缺项／层级名非法／字段重复／依据为空）⇒ **抛**，不做修补。
 */
export function parseLayerTable(json: unknown): LayerTable {
  const root = asRecord(json, 'prompt-layers 根');
  if (root.kind !== 'prompt-layers') {
    throw new Error(`kind 必须是 'prompt-layers'，实得 ${JSON.stringify(root.kind)}`);
  }
  if (typeof root.version !== 'number' || !Number.isInteger(root.version) || root.version < 1) {
    throw new Error(`version 必须是正整数，实得 ${JSON.stringify(root.version)}`);
  }
  const orderRaw = root.order;
  if (!Array.isArray(orderRaw) || orderRaw.length !== 3 || !orderRaw.every(isLayer)) {
    throw new Error(`order 必须逐字是 ['L1','L2','L3']，实得 ${JSON.stringify(orderRaw)}`);
  }
  const order = orderRaw as PromptLayer[];
  for (const [index, layer] of LAYER_ORDER.entries()) {
    if (order[index] !== layer) throw new Error(`order 必须逐字是 ['L1','L2','L3']，实得 ${JSON.stringify(order)}`);
  }
  const layersRaw = asRecord(root.layers, 'layers');
  const layers = {} as Record<PromptLayer, string>;
  for (const layer of LAYER_ORDER) {
    const text = layersRaw[layer];
    if (typeof text !== 'string' || text.trim() === '') throw new Error(`layers.${layer} 必须是非空字符串`);
    layers[layer] = text;
  }
  if (!Array.isArray(root.fields) || root.fields.length === 0) {
    throw new Error('fields 必须是非空数组');
  }
  const byField = new Map<string, LayerEntry>();
  for (const [index, raw] of root.fields.entries()) {
    const entry = asRecord(raw, `fields[${String(index)}]`);
    const field = entry.field;
    if (typeof field !== 'string' || field.trim() === '') {
      throw new Error(`fields[${String(index)}].field 必须是非空字符串`);
    }
    if (!isLayer(entry.layer)) {
      throw new Error(`fields[${String(index)}]（${field}）的 layer 非法：${JSON.stringify(entry.layer)}`);
    }
    if (typeof entry.why !== 'string' || entry.why.trim() === '') {
      throw new Error(`fields[${String(index)}]（${field}）缺 why（逐条依据必填）`);
    }
    if (byField.has(field)) throw new Error(`字段重复登记：${field}（一个字段只能属于一层）`);
    byField.set(field, { field, layer: entry.layer, why: entry.why });
  }
  return { kind: 'prompt-layers', version: root.version, order, layers, byField };
}

/** 字段登记项；未登记 ⇒ 抛（点名缺哪个字段，不兜底）。 */
export function entryOf(field: string, table: LayerTable): LayerEntry {
  const entry = table.byField.get(field);
  if (entry === undefined) {
    throw new Error(
      `字段未登记：${JSON.stringify(field)}（表内共 ${String(table.byField.size)} 条；未登记字段不猜层级）`,
    );
  }
  return entry;
}

/** 字段 → 层级。未登记 ⇒ 抛。 */
export function layerOf(field: string, table: LayerTable): PromptLayer {
  return entryOf(field, table).layer;
}

/** 绑好表的查找器：`const layerOf = layerLookup(table); layerOf('emotion.dims')`。 */
export function layerLookup(table: LayerTable): (field: string) => PromptLayer {
  return (field: string) => layerOf(field, table);
}

/** 某层的全部字段（按表内声明序）；用于渲染与「这层该有什么」的对照读数。 */
export function fieldsOf(table: LayerTable, layer: PromptLayer): readonly string[] {
  const out: string[] = [];
  for (const entry of table.byField.values()) if (entry.layer === layer) out.push(entry.field);
  return out;
}

/** 逐层字段清单（L1／L2／L3 各一组）。 */
export function fieldsByLayer(table: LayerTable): Readonly<Record<PromptLayer, readonly string[]>> {
  return {
    L1: fieldsOf(table, 'L1'),
    L2: fieldsOf(table, 'L2'),
    L3: fieldsOf(table, 'L3'),
  };
}

/** 层序比较：`a` 在 `b` 之前 ⇒ 负数（0＝同层）。用于判「前缀排序」是否被破坏。 */
export function compareLayer(a: PromptLayer, b: PromptLayer): number {
  return LAYER_ORDER.indexOf(a) - LAYER_ORDER.indexOf(b);
}
