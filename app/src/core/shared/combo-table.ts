/**
 * core/world/combo-table.ts —— **十六种组合表**（成批推进 · world）
 *
 * 本批条目（`app/reports/design-code-pending-master.md` L81，WT 行）：
 * - `WT L264·L269~L286︱P｜§三 4×4＝16 全写（16 格，每格含「像哪＋日子性质」两列）｜/`
 * - `WT L271~L274︱P｜组合次序：文档每自然维下按 孤居→城市→乡镇→府邸｜/`
 *
 * 依据（逐字）：`世界标签库.md` L264「**四 × 四,全部写出来。**」；L266「**为什么值得写全:它的真正价值是校验。**」；
 * L267「**任何一格写不出人话,就说明那一对标签有问题 —— 而不是说明"这一格不重要"。**」；
 * L269 表头「| # | 自然 × 人文 | 它像哪 | 她的日子是什么性质 |」；L271–L286 十六行（下面逐行照抄，含原文半角逗号）。
 *
 * ⚠️ **名字的权威登记位＝`core/compile/world.ts`**（`WORLD_NATURE_TYPES`／`WORLD_CIV_TYPES`）；
 *    本文件只用这些名字作**组合键**，不另立名字枚举；四格／十六格的一致性由守卫的 `natures`／`civs` 入参把住。
 */

/** 一格＝组合表一行（`no`＝资产 `#` 列；`like`＝「它像哪」；`dayNature`＝「她的日子是什么性质」）。 */
export interface ComboCell {
  readonly no: number;
  readonly nature: string;
  readonly civ: string;
  readonly like: string;
  readonly dayNature: string;
}

/**
 * 每个自然维内部的**人文次序**（WT L271–L274 逐行序：孤居→城市→乡镇→府邸；
 * **注意**：与 `compile/world.ts` 的中文名枚举序不同 —— 本文件只落「组合表次序」，不改那边）。
 */
export const CIV_ORDER_PER_NATURE = ['孤居', '城市', '乡镇', '府邸'] as const;

/** 十六格（WT L271–L286 **逐行照抄**；序＝资产行序）。 */
export const COMBO_TABLE: readonly ComboCell[] = [
  { no: 1, nature: '海洋性', civ: '孤居', like: '**灯塔**', dayNature: '每天看同一片海;门内几乎无事' },
  { no: 2, nature: '海洋性', civ: '城市', like: '海边的公寓', dayNature: '外面辽阔,而窗对着别人的窗' },
  { no: 3, nature: '海洋性', civ: '乡镇', like: '渔村', dayNature: '海是背景,而人是近的' },
  { no: 4, nature: '海洋性', civ: '府邸', like: '临海的庄院', dayNature: '海在很远的地方,是景' },
  { no: 5, nature: '内陆平原', civ: '孤居', like: '荒原上的驿站', dayNature: '天地很大,而她只是一个点' },
  { no: 6, nature: '内陆平原', civ: '城市', like: '平原城市的公寓', dayNature: '什么都平,连远也一样' },
  { no: 7, nature: '内陆平原', civ: '乡镇', like: '平原上的独栋', dayNature: '最常见的日子' },
  { no: 8, nature: '内陆平原', civ: '府邸', like: '平原上的庄院', dayNature: '大而平,里面发生的事比外面多' },
  { no: 9, nature: '高纬', civ: '孤居', like: '**雪原上的观测站**', dayNature: '长夜;门外的变化比门内多' },
  { no: 10, nature: '高纬', civ: '城市', like: '寒带城市的小公寓', dayNature: '冷把人往屋里赶,而屋外有别人' },
  { no: 11, nature: '高纬', civ: '乡镇', like: '北地的村子', dayNature: '雪把路封住,而邻居就在隔壁' },
  { no: 12, nature: '高纬', civ: '府邸', like: '北地的旧宅', dayNature: '屋子替她挡住季节' },
  { no: 13, nature: '山地', civ: '孤居', like: '**山上的哨所**', dayNature: '视野最远,而路最少' },
  { no: 14, nature: '山地', civ: '城市', like: '山城的高层', dayNature: '山在窗外,人也在窗外' },
  { no: 15, nature: '山地', civ: '乡镇', like: '山坳里的房子', dayNature: '山把一切都挡掉一半' },
  { no: 16, nature: '山地', civ: '府邸', like: '山里的庄院', dayNature: '山是它的围墙' },
];

const CJK = /[\u3400-\u9fff]/u;

/**
 * **组合表全写守卫**（WT L264／L266／L267／L271–L274）：
 * ① 格数＝两维乘积（`natures.length × civs.length`，资产＝4×4）；② 每对标签**恰好一格**（全覆盖、不重复）；
 * ③ 每格两列**都写得出人话**（含中文、非空）；④ 每个自然维内的次序＝{@link CIV_ORDER_PER_NATURE}。
 * ⇒ 任何一格缺内容、任何一对漏格、次序被打乱，都**真抛**（「它的真正价值是校验」）。
 */
export function assertComboTableFull(
  table: readonly ComboCell[],
  dims: { readonly natures: readonly string[]; readonly civs: readonly string[] },
): void {
  const expected = dims.natures.length * dims.civs.length;
  if (table.length !== expected) {
    throw new Error(`组合表须写全：应 ${String(expected)} 格，收到 ${String(table.length)}（WT L264「四 × 四,全部写出来」）`);
  }
  const seen = new Set<string>();
  for (const cell of table) {
    const key = `${cell.nature}×${cell.civ}`;
    if (!dims.natures.includes(cell.nature) || !dims.civs.includes(cell.civ)) {
      throw new Error(`格 ${String(cell.no)} 用了库外标签：${key}（只能从库里选）`);
    }
    if (seen.has(key)) throw new Error(`组合重复：${key}`);
    seen.add(key);
    if (!cell.like.trim() || !CJK.test(cell.like) || !cell.dayNature.trim() || !CJK.test(cell.dayNature)) {
      throw new Error(`格 ${String(cell.no)}「${key}」写不出人话（WT L267：就说明那一对标签有问题）`);
    }
  }
  if (seen.size !== expected) throw new Error(`组合未全覆盖：应有 ${String(expected)} 对，实得 ${String(seen.size)} 对`);
  const order = CIV_ORDER_PER_NATURE.join('|');
  for (const nature of dims.natures) {
    const block = table.filter((cell) => cell.nature === nature).map((cell) => cell.civ).join('|');
    if (block !== order) {
      throw new Error(`「${nature}」维内的次序应为 ${order}（WT L271–L274），收到 ${block}`);
    }
  }
}

/** 按组合键取格（没有就**真抛**，不返回 undefined 兜底）。 */
export function comboOf(nature: string, civ: string): ComboCell {
  const hit = COMBO_TABLE.find((cell) => cell.nature === nature && cell.civ === civ);
  if (hit === undefined) throw new Error(`组合表无此格：${nature}×${civ}`);
  return hit;
}
