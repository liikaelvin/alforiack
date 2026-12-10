/**
 * core/init/initial-param-count.ts —— §5.5.2「那 29 项是什么（32 − 3 框架常数）」：数的来源与六组计数
 *
 * 出处（原样句）：`初始化清单.md` L297「## 5.5.2 那 29 项是什么(`32 − 3 框架常数`)」／L299「「**初始化产出** = **32 − 3 框架**」·「`INITIAL_PARAM_COUNT` = **29**」」／
 * L301「**被排除的是「动力学」那一组**:`r` / `β_emo` / `β_aff`」／L303「**分组计数**(六组 = 29):感情基础值 **6** + 称呼阈值 **3** + 情绪静息值 **10** + 依恋机制 **4** + 调制 **5** + 漂移分维 **1** = **29** ✓」。
 * 状态：对账格 `design-code-pending-master.md` L89 标 **P**（`L303︱P｜§5.5.2 六组分组计数 6+3+10+4+5+1＝29｜/`）；波4 切片
 * `design-code-init-list.md` L40 记另一半无落点——组名**文档「漂移分维」vs 代码「动力学」**（`parameters.json` #20 `group`／
 * `ui-api.ts:337` `groupOf` 兜底）⇒ 本件只落**资产侧组名与计数**，**不裁**哪套对、**不改** `data/parameters.json`（写域外）。
 * 另：代码 `core/compile/scope.ts:40` 的同名常量 `INITIAL_PARAM_COUNT` 现为 **31**（同名单不同义），本件**不并、不校**。
 * 口径：数字**逐字取自上述资产行**（L299 的 32／3／29、L303 的六组计数），不新增、不派生。**不是写入口**：无 I/O、不落盘。
 */
/** L299 逐字：初始化产出 = 32 − 3 框架；资产侧 29（不带代码 `scope.ts` 的 31 口径）。 */
export const ARCHIVE_PRODUCT_COUNT = 32;
export const FRAMEWORK_CONSTANT_COUNT = 3;
export const ASSET_INITIAL_PARAM_COUNT = 29;
/** L301 逐字：被排除的三个框架常数。 */
export const FRAMEWORK_CONSTANTS = ['r', 'β_emo', 'β_aff'] as const;
export interface InitialParamGroup {
  readonly name: string;
  readonly count: number;
}

/** 六组（L303 逐字，顺序即资产行序）。 */
export const INITIAL_PARAM_GROUPS: readonly InitialParamGroup[] = [
  { name: '感情基础值', count: 6 },
  { name: '称呼阈值', count: 3 },
  { name: '情绪静息值', count: 10 },
  { name: '依恋机制', count: 4 },
  { name: '调制', count: 5 },
  { name: '漂移分维', count: 1 },
] as const;

/** 校验被排除的框架常数。**各自真抛**：非数组／不是三个／逐个与 L301 三名不符。 */
export function assertFrameworkConstants(ids: readonly string[]): readonly string[] {
  if (!Array.isArray(ids) || ids.length !== FRAMEWORK_CONSTANT_COUNT) {
    throw new Error(`§5.5.2 被排除的恰 ${FRAMEWORK_CONSTANT_COUNT} 个（32 − 3）：初始化清单.md L299／L301`);
  }
  FRAMEWORK_CONSTANTS.forEach((want, i) => {
    if (ids[i] !== want) throw new Error(`§5.5.2 第 ${i + 1} 个框架常数须是「${want}」（r / β_emo / β_aff）：初始化清单.md L301`);
  });
  return ids;
}

/**
 * 校验六组分组计数。**各自真抛**：非数组／不是六组／组名与 L303 不符／某组条数与 L303 不符。
 * 「六组之和＝29」不另设守卫：逐组条数与资产逐一相等即蕴含该和（`ASSET_INITIAL_PARAM_COUNT` 由机检件复算）。
 */
export function assertInitialParamGroups(groups: readonly InitialParamGroup[]): readonly InitialParamGroup[] {
  if (!Array.isArray(groups) || groups.length !== INITIAL_PARAM_GROUPS.length) {
    throw new Error(`§5.5.2 分组计数须是${INITIAL_PARAM_GROUPS.length}组的数组：初始化清单.md L303`);
  }
  INITIAL_PARAM_GROUPS.forEach((want, i) => {
    const got = groups[i];
    if (got === null || typeof got !== 'object') throw new Error(`第 ${i + 1} 组须是 {name,count}：初始化清单.md L303`);
    if (got.name !== want.name) throw new Error(`第 ${i + 1} 组组名须是「${want.name}」：初始化清单.md L303，收到 ${String(got.name)}`);
    if (got.count !== want.count) throw new Error(`「${want.name}」的条数须是 ${want.count}：初始化清单.md L303，收到 ${String(got.count)}`);
  });
  return groups;
}
