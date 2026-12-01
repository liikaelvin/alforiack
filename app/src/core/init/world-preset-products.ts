/**
 * core/init/world-preset-products.ts —— 初始化链的**预设产物**：一个预设给出的一套「区域／景观／天气集合」
 *
 * 出处（原样句，`初始化清单.md` L76–L87 那张表）：L79「| **预设库** | **几个预设**,每个预设给出一套区域 / 景观 / 天气集合 |」／
 * L82「| **区域配置** | 一个**住所** + 一个**过渡空间** —— 各自叫什么、有什么 |」／
 * L83「| **景观配置** | 住所之外有什么 |」／
 * L84「| **天气集合** | 她的世界有哪几种天气 |」／
 * L87「> 而它们的**归位处**就是这里:**它们是档案/预设的产物,不是理论的一部分。**」／
 * L72「        │                    └── 几个预设：海洋性 / 内陆 / 高纬 / …（我们来写）」／
 * L70「用户填种子（或随机） ──▶ 预设库 ──▶ 世界配置 ──▶ 锚点 (k₀, h₀, w₀)」。
 *
 * 状态如实登记（**不当"未见"用**）：对账格 `design-code-pending-master.md` L87（IL 行）
 * 「`L82~L84`︱P｜§3.2 区域配置／景观配置／天气集合｜src/」——该格标 **P（部分）**；
 * 波4 切片 `design-code-init-list.md` L21 记「部分：世界两维（`env_nature`／`env_civ`）落
 * `ui-api-mobile-form.ts:42–43`…**区域表／景观表／天气集合**在 `app/src` **0 命中**」；
 * L79 那一格（`L78︱N` 之外的「预设库」）**在 IL 表里无独立行** ⇒ 本件按 L79 原样句落点，如实标为**补格**。
 *
 * 口径：只落**形状与必填性** —— 一个预设有哪几件产物、L82 的两件是什么、未载处一律**真抛**。
 * **不落取值**：L72 的「海洋性 / 内陆 / 高纬」是**未定清单**（原文自标「我们来写」）⇒
 * 本件**不收任何预设名**、不建第二份预设表；天气**种类名**由 `core/world/weather.ts` 既有七名集合负责，
 * 本件不复制（L84 只登记「有哪几种」这个槽位）；区域／景观的**具体值**＝L86「去染色时被抽象化掉的那一批」
 * ⇒ 本件只登记字段形态，**不发明一个字的内容**。
 * **不是写入口**：本件无 I/O、不落盘、不接 HTTP；写入仍只走既有 5 条（`adapters/ui-api.ts:100`）。
 */

/** 一个预设给出的三件产物（L79「一套区域 / 景观 / 天气集合」**逐字三件，别无第四**）。 */
export const PRESET_PRODUCTS = ['区域配置', '景观配置', '天气集合'] as const;
export type PresetProduct = (typeof PRESET_PRODUCTS)[number];

/**
 * 〔H73〕两段**自由描述**：`室内环境`（**仅限室内**、一段话、**不是房间清单**）／
 * `室外固定景色`（一段话，住所之外的固定外景）。名字逐字照所有者裁定。
 *
 * 出处：所有者裁定（H73）；文档侧对应 `初始化清单.md:82`（区域配置）／`:83`（景观配置）与
 * `世界系统.md:352-370`（§4.1 生活空间是一个整体，**不细分位置**）／`:372-390`（§4.2 外景：可见但不可达）。
 * **不并入 {@link PRESET_PRODUCTS}**：L79「一套区域 / 景观 / 天气集合」逐字三件，建档回执的「预设产物：3 件」按它读。
 * 两键**可选**（缺 ⇒ 不抛）：产品默认路径根本不给预设产物（`cli/init-first.ts`「给了才塞」）⇒ 不改变既有行为。
 * **暂无消费者**（本件不落盘、不接 HTTP）；「待接心云」登记在 `app/data/` 下的 H73 待接台账（纯数据、无运行时读取方）。
 */
export const FREE_TEXT_FIELDS = ['室内环境', '室外固定景色'] as const;
export type FreeTextField = (typeof FREE_TEXT_FIELDS)[number];

/** `区域配置` 的两件（L82「一个**住所** + 一个**过渡空间**」**逐字两件**）。 */
export const REGION_CONFIG_PARTS = ['住所', '过渡空间'] as const;
export type RegionConfigPart = (typeof REGION_CONFIG_PARTS)[number];

/** 两件各自要写出什么（L82「各自叫什么、有什么」⇒ 名字＋内容两格）。 */
export interface RegionPart {
  /** 叫什么（L82「各自叫什么」）。 */
  readonly name: string;
  /** 有什么（L82「有什么」）—— **内容由预设给，本件不产生**。 */
  readonly has: string;
}

/** L83「住所之外有什么」＝一张开放描述；**清单内容不入本件**。 */
export type LandscapeOfPreset = readonly string[];

/**
 * 一个预设的全部产物。三件**都必填**（L79 的「给出**一套**」）——
 * 预设名/预设数不在这三格里（L72 自标「我们来写」⇒ **本件不落**）。
 * 字段名与 `assertPresetProducts` 实读的键**逐字一致**（2026-10-17 修：此前接口写 `region/landscape/weatherSet`、
 * 守卫却读 `区域配置/景观配置/天气集合` ⇒ 声明与实读两套，按接口建的对象必被「多出」判红）。
 */
export interface PresetProducts {
  /** 区域配置：**恰两件**（住所 ＋ 过渡空间），见 {@link assertRegionConfig}。 */
  readonly 区域配置: Readonly<Record<RegionConfigPart, RegionPart>>;
  /** 景观配置（L83）。 */
  readonly 景观配置: LandscapeOfPreset;
  /** 天气集合（L84）——**「哪几种」的名称级集合，内容由既有七名集合负责**。 */
  readonly 天气集合: readonly string[];
  /** 〔H73〕室内环境：**可选**一段话，仅限室内（见 {@link FREE_TEXT_FIELDS}）。 */
  readonly 室内环境?: string;
  /** 〔H73〕室外固定景色：**可选**一段话，住所之外的固定外景。 */
  readonly 室外固定景色?: string;
}

const text = (v: unknown): v is string => typeof v === 'string' && v.trim() !== '';

/**
 * 断言区域配置的形状：**恰两件**（住所／过渡空间），每件含非空的名字与内容。
 * 缺件、多件、或任一件的空格缺失 ⇒ **真抛**（L82 的「各自叫什么、有什么」不是建议）。
 */
export function assertRegionConfig(region: unknown): Readonly<Record<RegionConfigPart, RegionPart>> {
  if (region === null || typeof region !== 'object' || Array.isArray(region)) {
    throw new Error('区域配置必须是对象：初始化清单.md L82「一个住所 + 一个过渡空间」');
  }
  for (const part of REGION_CONFIG_PARTS) {
    const item = (region as Record<string, RegionPart | undefined>)[part];
    if (item === undefined) {
      throw new Error(`区域配置缺件 ${part}：初始化清单.md L82 恰两件（住所 + 过渡空间）`);
    }
  }
  const keys = Object.keys(region);
  const extra = keys.filter((key) => !(REGION_CONFIG_PARTS as readonly string[]).includes(key));
  if (extra.length > 0) {
    throw new Error(`区域配置多出 ${extra.join(' / ')}：初始化清单.md L82 恰两件（住所 + 过渡空间）`);
  }
  for (const part of REGION_CONFIG_PARTS) {
    const item = (region as Record<string, RegionPart | undefined>)[part] as RegionPart;
    if (item === null || typeof item !== 'object' || Array.isArray(item)) {
      throw new Error(`${part} 必须是「叫什么 + 有什么」两格对象：初始化清单.md L82`);
    }
    if (!text(item.name) || !text(item.has)) {
      throw new Error(`${part} 的「叫什么／有什么」不得为空：初始化清单.md L82「各自叫什么、有什么」`);
    }
  }
  return region as Readonly<Record<RegionConfigPart, RegionPart>>;
}

/**
 * 〔H73〕断言两段**自由描述**（`FREE_TEXT_FIELDS`）的形态：**给了就必须是单段、非空、无换行的字符串**。
 * 缺键 ⇒ 不算错（可选键，产品默认路径逐字不变）；空串／纯空白／含换行／非字符串 ⇒ **真抛**。
 * **不判内容**（是不是房间清单、写成什么，出处在数据件与文档，不在本守卫）。
 */
export function assertFreeDescriptions(products: unknown): void {
  if (products === null || typeof products !== 'object' || Array.isArray(products)) return;
  const bag = products as Record<string, unknown>;
  for (const field of FREE_TEXT_FIELDS) {
    const value = bag[field];
    if (value === undefined) continue;
    if (!text(value)) {
      throw new Error(`${field} 不得为空：H73 自由描述须是一段非空文本（所有者裁定）`);
    }
    if (/[\r\n]/u.test(value)) {
      throw new Error(`${field} 必须是**单段**文本：H73 自由描述不拆段（所有者裁定「一段话」）`);
    }
  }
}

/**
 * 断言一个预设给出的**一套**产物：三件齐（L79）、区域两件合形（L82）、景观非空（L83）、天气集合非空（L84）。
 * 任一件缺、任一件空、区域不合形 ⇒ **真抛**。
 * 〔H73〕白名单＝三件 ∪ {@link FREE_TEXT_FIELDS}：两段自由描述**可选**、只放宽这两格；
 * **第三个多余键仍真抛**（`assertPresetProducts` 的「多出」判定不因此松口）。
 * 不判「天气名是否合法」（那是既有七名集合的守卫，本件不复制其名单）。
 */
export function assertPresetProducts(products: unknown): PresetProducts {
  if (products === null || typeof products !== 'object' || Array.isArray(products)) {
    throw new Error('一个预设的产物必须是对象：初始化清单.md L79「每个预设给出一套区域 / 景观 / 天气集合」');
  }
  const bag = products as Record<string, unknown>;
  const keys = Object.keys(bag);
  const allowed: readonly string[] = [...PRESET_PRODUCTS, ...FREE_TEXT_FIELDS];
  const extra = keys.filter((key) => !allowed.includes(key));
  if (extra.length > 0) {
    throw new Error(`预设产物多出 ${extra.join(' / ')}：初始化清单.md L79 恰三件（区域 / 景观 / 天气集合）`);
  }
  for (const name of PRESET_PRODUCTS) {
    if (bag[name] === undefined) {
      throw new Error(`预设产物缺件 ${name}：初始化清单.md L79 恰三件（区域 / 景观 / 天气集合）`);
    }
  }
  assertRegionConfig(bag['区域配置']);
  for (const name of ['景观配置', '天气集合'] as const) {
    const list = bag[name];
    if (!Array.isArray(list) || list.length === 0) {
      throw new Error(`${name} 必须是非空集合：初始化清单.md L83／L84`);
    }
  }
  assertFreeDescriptions(bag);
  return products as unknown as PresetProducts;
}
