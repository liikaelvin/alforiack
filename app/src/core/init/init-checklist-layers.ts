/**
 * core/init/init-checklist-layers.ts —— §二「清单总表」：**五层**各写什么（行集登记面）
 *
 * 出处（原样句）：`初始化清单.md` L33「| 层 | 要写入的 | 从哪来 | 现状 |」／L35「| **一 · 她** | 29 项基础值 | 档案经编译 | ✅ [角色初始化](角色初始化.md) |」／
 * L37「| **二 · 她的世界** | **世界锚点 `(k₀, h₀, w₀)`** | **种子 + 预设库** | ❌ **无人管** |」／L42「| **三 · 她的记忆** | **四类记忆库的初值** | 用户选 + 档案展开 | ❌ **无人管** |」／
 * L48「| **四 · 缓存落基线** | 感情 / 情绪 / 表达十数维的**当前值** | **= 基线值** | ❌ **"落基线"这个动作从没被写过** |」／L51「| **五 · 第 0 秒** | **她开口说的第一句话** | 产品级交互 | ❌ |」。
 * 状态：对账格 `design-code-pending-master.md` L87 有 `L35︱P｜§二 29 项基础值｜data/parameters.json` 一行；本件落的是该表**行集**
 * （层→行），**不重复实现**各行的行为（锚点／记忆库／落基线／第 0 秒各有既有件或他单承接）。
 * 口径：只登记**层名与行名**（逐字去强调符），**不给值、不排优先级、不判"现状"列**（该列会漂，本件只读行名）。
 * **不是写入口**：无 I/O、不落盘。
 */

export interface ChecklistLayer {
  /** 层名（L35／L37／L42／L48／L51 第 1 列逐字）。 */
  readonly layer: string;
  /** 该层「要写入的」行名（逐字）。 */
  readonly rows: readonly string[];
}

/** 五层（L35–L52，顺序即资产表序）。 */
export const INIT_CHECKLIST_LAYERS: readonly ChecklistLayer[] = [
  { layer: '一 · 她', rows: ['29 项基础值', '三条文本产出'] },
  { layer: '二 · 她的世界', rows: ['世界锚点 (k₀, h₀, w₀)', '区域配置', '景观配置', '天气集合', 'world_seq 初值'] },
  { layer: '三 · 她的记忆', rows: ['四类记忆库的初值', '自传体记忆', '核心记忆表', '关于用户的记忆', '日记库', 'self_concept 初值'] },
  { layer: '四 · 缓存落基线', rows: ['感情 / 情绪 / 表达十数维的当前值', 'cache_attention 初值', 'cache_world_cursor 初值'] },
  { layer: '五 · 第 0 秒', rows: ['她开口说的第一句话', '她的"第一天"算哪一天'] },
] as const;

/**
 * 校验五层行集。**各自真抛**：非数组／层数不是五／层名与资产不符／层序被换／某层行集与资产不符（多行、少行、改名、换序）。
 */
export function assertChecklistLayers(layers: readonly ChecklistLayer[]): readonly ChecklistLayer[] {
  if (!Array.isArray(layers)) throw new Error('§二 清单总表须是层数组：初始化清单.md L33–L52');
  if (layers.length !== INIT_CHECKLIST_LAYERS.length) {
    throw new Error(`§二 恰 ${INIT_CHECKLIST_LAYERS.length} 层：初始化清单.md L35／L37／L42／L48／L51，收到 ${layers.length} 层`);
  }
  layers.forEach((got, i) => {
    const want = INIT_CHECKLIST_LAYERS[i];
    if (got === null || typeof got !== 'object') throw new Error(`第 ${i + 1} 层须是 {layer,rows}：初始化清单.md L33–L52`);
    if (got.layer !== want.layer) throw new Error(`第 ${i + 1} 层层名须是「${want.layer}」：初始化清单.md L35–L51，收到 ${String(got.layer)}`);
    if (!Array.isArray(got.rows) || got.rows.length !== want.rows.length) {
      throw new Error(`「${want.layer}」应有 ${want.rows.length} 行：初始化清单.md L35–L52，收到 ${Array.isArray(got.rows) ? got.rows.length : typeof got.rows}`);
    }
    want.rows.forEach((row, j) => {
      if (got.rows[j] !== row) throw new Error(`「${want.layer}」第 ${j + 1} 行须是「${row}」：初始化清单.md L35–L52，收到 ${String(got.rows[j])}`);
    });
  });
  return layers;
}
