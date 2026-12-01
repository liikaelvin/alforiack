/**
 * adapters/radar-groups.ts —— **雷达图的「组」层**（`fix-radar`；C2）
 *
 * ## 为什么单列一件
 * `adapters/ui-api.ts` 触 400 行红线（判据＝`app/selfcheck/check-code-health.mjs` ①）⇒ 按职责拆出
 * 「组的 index 范围 ＋ 分组 ＋ 图」这一层。**语义一字未改**：`/init/radar` 仍由 `ui-api.ts` 那条路由给，
 * 本件只把**纯函数**搬过来（无 IO、无状态）。
 *
 * ## C2：为什么「动力学」组恒为空（本件的依据面）
 * - 组的 index 范围**照抄** `app/data/parameters.json` 的 `group` 字段（逐组给行号，见 `GROUP_INDEX_RANGES`）。
 * - `PARAM_RANGE_BANDS`（区间面 26 项）里**恰恰没有 #20**（`#20 aff_drift_band` 是**缺口项**：
 *   `PARAM_RANGE_GAPS`；`team/spec-param-basis.md` §4② 第 93 行处置＝**待定**）
 *   ⇒ 「动力学」组（参数表里**只有 #20**）在**本接口的区间面**上**恒为 0 项**。
 * - **改前**：`groupOf` 末行 `return '动力学'` 是**兜底**（落空的 index 静默归入「动力学」），
 *   且范围写成 `22–24` ⇒ 参数表 `21`（`appr_asem_weight`）也落兜底；`动力学` 里塞的其实是 **#21**。
 * - **改后**：**取消兜底**（落不进任何范围**当场抛**）＋ 空组**如实画 0 项并标注**（`zeroNote`）。
 *   **不偷填**：#20／#21 仍是缺口项，一行数也没给。
 */

/** **六组**（A4 形状：界面按组呈现；**不给内部区间数值**）。 */
const GROUPS = ['感情基础值', '称呼阈值', '情绪静息值', '依恋机制', '调制', '动力学'] as const;

/**
 * 组 ＋ 该组在参数表里的**全部** index（区间项与缺口项**都在内**；依据＝参数表 `group` 字段行号）。
 * ⚠️ 口径：这里的 `indices` 是**成员面**（哪几号参数属这一组），**不是**数值范围。
 */
const GROUP_INDEX_RANGES: readonly { readonly group: string; readonly indices: readonly number[]; readonly basis: string }[] = [
  { group: '感情基础值', indices: [1, 2, 3, 4, 5, 6], basis: 'app/data/parameters.json L20–L90' },
  { group: '称呼阈值', indices: [7, 8, 9], basis: 'app/data/parameters.json L93–L135' },
  { group: '情绪静息值', indices: [10, 11, 12, 13, 14, 15, 16, 17, 18, 19], basis: 'app/data/parameters.json L138–L303' },
  { group: '依恋机制', indices: [21, 22, 23, 24], basis: 'app/data/parameters.json L326–L379（区间面 #22–#24；#21 是缺口项）' },
  { group: '调制', indices: [25, 26, 27, 28, 29], basis: 'app/data/parameters.json L382–L458（区间面 #25–#28；#29 `appr_bias` 是缺口项，其 `group` 在 L453）' },
  { group: '动力学', indices: [20], basis: 'app/data/parameters.json L310–L325（`aff_drift_band`，**唯一成员**；`range: null`／`rangeStatus: "undetermined"`）' },
];

/** 组的**区间面** index 范围（`PARAM_RANGE_BANDS` 只许落在这里面；**没有兜底组**）。 */
const GROUP_RANGE_BOUNDS: readonly { readonly group: string; readonly min: number; readonly max: number }[] = [
  { group: '感情基础值', min: 1, max: 6 },
  { group: '称呼阈值', min: 7, max: 9 },
  { group: '情绪静息值', min: 10, max: 19 },
  { group: '依恋机制', min: 22, max: 24 },
  { group: '调制', min: 25, max: 28 },
  { group: '动力学', min: 20, max: 20 },
];

/** 一组在 `/init/radar` 里的呈现（**空组带 `zeroNote`** = 如实标注为什么 0 项，不偷填）。 */
export interface RadarGroupView {
  readonly group: string;
  readonly items: readonly { readonly index: number; readonly id: string; readonly position: number | null; readonly label: string; readonly basisKind: string }[];
  readonly zeroNote?: string;
}

/** 某组在参数表里全部成员（**区间项＋缺口项**）的 index。 */
function memberIndicesOf(group: string): readonly number[] {
  return GROUP_INDEX_RANGES.find((r) => r.group === group)?.indices ?? [];
}

/**
 * 区间桶的 index 逐个核「恰落 1 组」：**落不进／落进多组 ⇒ 抛**（**没有兜底组可塞**）。
 * 另核**两张表同源**：区间面的每个 index 都得是参数表该组**全成员**里的一个。
 */
export function assertGroupRangesCover(bands: readonly { readonly index: number }[]): void {
  for (const band of bands) {
    const hit = GROUP_RANGE_BOUNDS.filter((r) => band.index >= r.min && band.index <= r.max);
    if (hit.length !== 1) throw new Error(`参数 #${String(band.index)} 的组归属不是恰 1 组（命中 ${String(hit.length)} 组）—— 本接口不设兜底组`);
  }
  for (const r of GROUP_RANGE_BOUNDS) {
    for (let i = r.min; i <= r.max; i++) {
      if (!memberIndicesOf(r.group).includes(i)) throw new Error(`组的区间范围越出参数表成员：#${String(i)} 在「${r.group}」的 range 里，却不在该组的全成员表里`);
    }
  }
}

/**
 * 组归属（**按 `app/data/parameters.json` 的 group 字段**）。
 *
 * R-031（改前 → 改后）：**改前**＝末行 `return '动力学'` 兜底 ＋ 范围写成 `22–24`
 * ⇒ 参数表 `21` 落兜底、而「动力学」组**恒空**（C2）；
 * **改后**＝范围逐字对齐参数表（`GROUP_RANGE_BOUNDS`），**取消兜底**：落不进任何范围 **当场抛**。
 */
export function groupOf(index: number): string {
  const hit = GROUP_RANGE_BOUNDS.find((range) => index >= range.min && index <= range.max);
  if (hit === undefined) throw new Error(`参数 #${String(index)} 落不进任何组（\`app/data/parameters.json\` 的 group 字段）—— 本接口不设兜底组`);
  return hit.group;
}

/** 缺口项（`PARAM_RANGE_GAPS`）的组归属：按参数表**成员面**判（#21 落「依恋机制」是表里原样）。 */
export function groupOfGap(index: number): string {
  const hit = GROUP_INDEX_RANGES.filter((r) => r.indices.includes(index));
  if (hit.length !== 1) throw new Error(`缺口项 #${String(index)} 的组归属不是恰 1 组（命中 ${String(hit.length)} 组）`);
  return hit[0]!.group;
}

export function labelOf(index: number): string {
  if (index >= 1 && index <= 6) return `感情第 ${String(index)} 维`;
  if (index >= 7 && index <= 9) return `称呼阈值 ${String(index - 6)}`;
  if (index >= 10 && index <= 19) return `情绪第 ${String(index - 9)} 维`;
  if (index >= 22 && index <= 24) return `依恋更新速率 ${String(index - 21)}`;
  if (index >= 25 && index <= 28) return `时间感知 ${String(index - 24)}`;
  return '动力学项';
}

/**
 * 六组 ＋ 逐项（**空组如实 0 项**；`zeroNote` 写清"本组在参数表里是什么"）。
 * ⚠️ 缺口项**不走 `groupOf`**（缺口项**不在区间面**，`groupOf` 只认区间面的 index）。
 *
 * `positions`（B 单）：**当前草稿**里该参数的**真实值**（键＝参数 id）；**没有就 `null`**——
 * 本函数**不补值、不取区间中点、不按 0 顶**：`null` 只表示"此刻没有依据"，不是数值 0。
 */
export function groupViews(
  bands: readonly { readonly index: number; readonly id: string; readonly basisKind: string }[],
  gaps: readonly { readonly index: number; readonly id: string; readonly trigger: string }[],
  positions: Readonly<Record<string, number>> = {},
): readonly RadarGroupView[] {
  return GROUPS.map((group) => {
    const items = bands.filter((band) => groupOf(band.index) === group).map((band) => {
      const value = positions[band.id];
      const position = typeof value === 'number' && Number.isFinite(value) ? value : null;
      return { index: band.index, id: band.id, position, label: labelOf(band.index), basisKind: band.basisKind };
    });
    if (items.length > 0) return { group, items };
    const groupGaps = gaps.filter((gap) => groupOfGap(gap.index) === group);
    const members = memberIndicesOf(group);
    return {
      group,
      items,
      zeroNote: groupGaps.length > 0
        ? `本组在 \`app/data/parameters.json\` 里恰有 #${members.join('／#')}，其中在区间桶里的 #${groupGaps.map((gap) => String(gap.index)).join('／#')}（${groupGaps.map((gap) => gap.id).join('／')}）**不给数**（${groupGaps.map((gap) => gap.trigger).join('；')}）⇒ 区间面**恰 0 项**，界面**如实画 0 项**、不偷填`
        : `本组在 \`app/data/parameters.json\` 里恰有 #${members.join('／#')}，而它们都不在区间桶里 ⇒ 区间面恰 0 项（**如实画 0 项**，不是遗漏）`,
    };
  });
}

/**
 * **图**（最小 SVG；**不做美化**：无配色/动效；**空组画"0 项·见零项注"**）。
 * B 单：右侧读数按**有没有真实位置**变——有值就写「已给 k/n」，一个都没有就写「位置：未定」；
 * **不画任何比例尺、不把 null 画成 0**。
 */
export function radarFigure(groups: readonly RadarGroupView[]): { readonly kind: 'svg'; readonly svg: string } {
  const rows = groups.map((view, index) => {
    const known = view.items.filter((item) => item.position !== null).length;
    const right = view.items.length === 0 ? '0 项（见「零项注」）' : `位置：${known}/${view.items.length} 已给`;
    return `<text x="8" y="${String(24 + index * 18)}" font-size="12">${view.group}</text><line x1="120" y1="${String(20 + index * 18)}" x2="380" y2="${String(20 + index * 18)}" stroke="black" stroke-width="0.5"/><text x="388" y="${String(24 + index * 18)}" font-size="12">${right}</text>`;
  }).join('');
  return { kind: 'svg', svg: `<svg xmlns="http://www.w3.org/2000/svg" width="520" height="${String(30 + groups.length * 18)}"><text x="8" y="14" font-size="12">她此刻的可见量（六组；有草稿给真值、无草稿未定；空组＝0 项）</text>${rows}</svg>` };
}
