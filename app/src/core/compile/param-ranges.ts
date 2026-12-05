/**
 * core/compile/param-ranges.ts —— **29 项「区间／带」数据**（`task-67`；④＝「乙」落地）
 *
 * ## 与既有形状层的关系（**语义不改**）
 * `./attachment.ts` 的 `defaultValues` **恒为 `null`**（那是"**点值**未定"的语义，由 `Q-011` 决定）。
 * 本文件**并列新增**：给的是**区间／带**（`{low, high, …}`），**不是点值** ⇒
 * **既不改 `defaultValues` 的语义、也不填任何点值**；**不取中点**。
 *
 * ## 依据面（本文件的每一行都可追）
 * `team/spec-param-basis.md`（`task-66`，`36674226…`／115 行）：
 * - **§2 逐项四栏**（第 35–65 行）—— 范围／方向／能否用外部参照带／归类；
 * - **§3 区间形态统一**（第 71–79 行）—— `{low, high, basisKind, basisRef, note}` 与**三种 `basisKind` 枚举**；
 * - **§4② 处置**（第 91–99 行）—— 3 项"不给数"的**触发条件**；
 * - **§1 外部参照带硬边界**（第 13–26 行）—— **只许 #5／#6**、**换算假设**、**不得笛卡尔插值**。
 * **开闭未载**（第 79 行）⇒ 照资产原样写 `0 – 1`／`−1 – +1`，**不替它解释开闭**。
 *
 * ## 本文件**不做**什么
 * 不落点值（那是"默认值"的事）；不声称"默认值已定"；不发明第四种 `basisKind`。
 */

/** **`basisKind` 枚举**（**只有三种**；依据 `team/spec-param-basis.md` 第 74–77 行）。 */
export const PARAM_RANGE_BASIS_KINDS = ['documented-direction', 'external-norm-band', 'team-constructed'] as const;

export type ParamRangeBasisKind = (typeof PARAM_RANGE_BASIS_KINDS)[number];

/** 一项「区间／带」。 */
export interface ParamRangeBand {
  /** 清单序号（`app/data/parameters.json` 的 `index`；**区间／带桶只用 1–29**，见 `PARAM_RANGE_ENUMS`）。 */
  readonly index: number;
  readonly id: string;
  readonly low: number;
  readonly high: number;
  readonly basisKind: ParamRangeBasisKind;
  /** **必须能追到** `team/spec-param-basis.md` 的行或编号（G9 判据）。 */
  readonly basisRef: string;
  readonly note: string;
}

/** 一项「不给数」的登记（**只写触发条件，不得填数**）。 */
export interface ParamRangeGap {
  readonly index: number;
  readonly id: string;
  readonly what: string;
  readonly trigger: string;
}

/** 文档范围的口径句（开闭未载 ⇒ 照原样）。 */
const RANGE_NOTE_NEG1_POS1 = '文档范围 `−1 – +1`（`变量列表` L101–L103）；开闭未载 ⇒ 照原样写、不解释';
const RANGE_NOTE_0_1 = '文档范围 `0 – 1`；开闭未载 ⇒ 照原样写、不解释';

/** **26 项区间／带**（#20／#21／#29 不在本表，见 `PARAM_RANGE_GAPS`）。 */
export const PARAM_RANGE_BANDS: readonly ParamRangeBand[] = [
  { index: 1, id: 'aff_intimacy', low: -1, high: 1, basisKind: 'documented-direction', basisRef: 'team/spec-param-basis.md §2 #1（第 37 行）', note: `${RANGE_NOTE_NEG1_POS1}；方向：越高＝越亲密（\`人格分类\` L204）` },
  { index: 2, id: 'aff_commitment', low: -1, high: 1, basisKind: 'documented-direction', basisRef: 'team/spec-param-basis.md §2 #2（第 38 行）', note: `${RANGE_NOTE_NEG1_POS1}；方向同 L204` },
  { index: 3, id: 'aff_trust', low: -1, high: 1, basisKind: 'documented-direction', basisRef: 'team/spec-param-basis.md §2 #3（第 39 行）', note: `${RANGE_NOTE_NEG1_POS1}；方向同 L204` },
  { index: 4, id: 'aff_longing', low: 0, high: 1, basisKind: 'documented-direction', basisRef: 'team/spec-param-basis.md §2 #4（第 40 行）', note: `${RANGE_NOTE_0_1}；方向同 L204` },
  {
    index: 5,
    id: 'aff_attach_anx',
    low: 0.24,
    high: 0.614,
    basisKind: 'external-norm-band',
    basisRef: 'team/spec-param-basis.md §2 #5（第 41 行）＋ team/research/ecr-norm-anchor-01.md 第 108 行',
    note:
      '**外部参照带（我方换算）**：ECR-R 总体 Anxiety 0.427 ± 0.187 ⇒ 0.240–0.614；' +
      '**换算假设＝`x₀₁ = (x₁₇ − 1) / 6`**（源未给线性重标；`ecr-norm-anchor-01.md` §2 第 104 行）；' +
      '文档范围 `0 – 1`（`变量列表` L105）；方向：越高＝越焦虑（`人格分类` L204＋E-7）；' +
      '**只作区间、不取中点**；**两维相关≈.40 ⇒ 不得做笛卡尔插值**；开闭未载 ⇒ 照原样',
  },
  {
    index: 6,
    id: 'aff_attach_avo',
    low: 0.122,
    high: 0.518,
    basisKind: 'external-norm-band',
    basisRef: 'team/spec-param-basis.md §2 #6（第 42 行）＋ team/research/ecr-norm-anchor-01.md 第 108 行',
    note:
      '**外部参照带（我方换算）**：ECR-R 总体 Avoidance 0.320 ± 0.198 ⇒ 0.122–0.518；' +
      '**换算假设＝`x₀₁ = (x₁₇ − 1) / 6`**（同上第 104 行）；文档范围 `0 – 1`（`变量列表` L106）；' +
      '方向：越高＝越回避（同 #5）；**只作区间、不取中点**；**不得笛卡尔插值**；开闭未载 ⇒ 照原样',
  },
  { index: 7, id: 'addr_threshold_anx', low: 0, high: 1, basisKind: 'documented-direction', basisRef: 'team/spec-param-basis.md §2 #7（第 43 行）', note: `${RANGE_NOTE_0_1}（\`参数清单\` L755–765）；方向：阈值越高＝越难命中（\`人格分类\` L203）` },
  { index: 8, id: 'addr_threshold_avo', low: 0, high: 1, basisKind: 'documented-direction', basisRef: 'team/spec-param-basis.md §2 #8（第 44 行）', note: `${RANGE_NOTE_0_1}；方向同 L203` },
  { index: 9, id: 'exp_address_thr_emo', low: 0, high: 1, basisKind: 'documented-direction', basisRef: 'team/spec-param-basis.md §2 #9（第 45 行）', note: `${RANGE_NOTE_0_1}（取情绪十维强度刻度）；方向同 L203` },
  { index: 10, id: 'emo_joy', low: 0, high: 1, basisKind: 'documented-direction', basisRef: 'team/spec-param-basis.md §2 #10（第 46 行）', note: `${RANGE_NOTE_0_1}；方向：静息值越高＝安静时也不落零位（\`人格分类\` L202）` },
  { index: 11, id: 'emo_sadness', low: 0, high: 1, basisKind: 'documented-direction', basisRef: 'team/spec-param-basis.md §2 #11（第 47 行）', note: `${RANGE_NOTE_0_1}；方向同 L202` },
  { index: 12, id: 'emo_acceptance', low: 0, high: 1, basisKind: 'documented-direction', basisRef: 'team/spec-param-basis.md §2 #12（第 48 行）', note: `${RANGE_NOTE_0_1}；方向同 L202` },
  { index: 13, id: 'emo_disgust', low: 0, high: 1, basisKind: 'documented-direction', basisRef: 'team/spec-param-basis.md §2 #13（第 49 行）', note: `${RANGE_NOTE_0_1}；方向同 L202` },
  { index: 14, id: 'emo_fear', low: 0, high: 1, basisKind: 'documented-direction', basisRef: 'team/spec-param-basis.md §2 #14（第 50 行）', note: `${RANGE_NOTE_0_1}；方向同 L202` },
  { index: 15, id: 'emo_anger', low: 0, high: 1, basisKind: 'documented-direction', basisRef: 'team/spec-param-basis.md §2 #15（第 51 行）', note: `${RANGE_NOTE_0_1}；方向同 L202` },
  { index: 16, id: 'emo_surprise', low: 0, high: 1, basisKind: 'documented-direction', basisRef: 'team/spec-param-basis.md §2 #16（第 52 行）', note: `${RANGE_NOTE_0_1}；方向同 L202` },
  { index: 17, id: 'emo_relief', low: 0, high: 1, basisKind: 'documented-direction', basisRef: 'team/spec-emotion-v5.md §2（第十维舒缓；parameters.json #17 同登记）', note: `${RANGE_NOTE_0_1}；方向同 L202` },
  { index: 18, id: 'emo_approach', low: 0, high: 1, basisKind: 'documented-direction', basisRef: 'team/spec-param-basis.md §2 #18（第 54 行）', note: `${RANGE_NOTE_0_1}；方向同 L202` },
  { index: 19, id: 'emo_distance', low: 0, high: 1, basisKind: 'documented-direction', basisRef: 'team/spec-param-basis.md §2 #19（第 55 行）', note: `${RANGE_NOTE_0_1}；方向同 L202` },
  {
    index: 22,
    id: 'rate_attach_anx',
    low: 0.02,
    high: 0.05,
    basisKind: 'documented-direction',
    basisRef: 'team/spec-param-basis.md §2 #22（第 58 行）',
    note: '**带已载**：`0.02 – 0.05`（`参数清单` L164／L180）；方向：越高＝越快起落（`人格分类` L208）；开闭未载 ⇒ 照原样',
  },
  {
    index: 23,
    id: 'rate_attach_avo_internal',
    low: 0.02,
    high: 0.05,
    basisKind: 'documented-direction',
    basisRef: 'team/spec-param-basis.md §2 #23（第 59 行）',
    note: '**带已载**：`0.02 – 0.05`（`参数清单` L166）；方向：越高＝越快松动（`人格分类` L209）；⚠️「与回避差一个量级」在 L208 自带标注「工程假设，不是文献结论」⇒ **不得写成文档结论**',
  },
  {
    index: 24,
    id: 'rate_attach_avo_expression',
    low: 0.02,
    high: 0.05,
    basisKind: 'documented-direction',
    basisRef: 'team/spec-param-basis.md §2 #24（第 60 行）',
    note: '**带已载**：`0.02 – 0.05`（`变量关系表` §三 注）；方向同 #23（L209）',
  },
  {
    index: 25,
    id: 'time_percept_anx',
    low: 0.5,
    high: 1.5,
    basisKind: 'team-constructed',
    basisRef: 'team/spec-param-basis.md §2 #25（第 61 行）＋§4② 第 95 行',
    note: '**团队构造 · 文档未载**：方向已载（`人格分类` L206：放大侧＝一小时像很久／压缩侧＝"没多久"），**带未载** ⇒ 取**倍率的对称包络 0.5–1.5**；理由＝**中性＝1.0**，无文档带宽时取对称以免偏向任一侧；**只作区间、不取中点**',
  },
  {
    index: 26,
    id: 'time_percept_longing',
    low: 0.5,
    high: 1.5,
    basisKind: 'team-constructed',
    basisRef: 'team/spec-param-basis.md §2 #26（第 62 行）＋§4② 第 96 行',
    note: '**团队构造 · 文档未载**：方向同 L206；带未载 ⇒ 对称包络 0.5–1.5，理由同 #25（中性＝1.0）',
  },
  {
    index: 27,
    id: 'time_percept_commitment',
    low: 0.5,
    high: 1.5,
    basisKind: 'team-constructed',
    basisRef: 'team/spec-param-basis.md §2 #27（第 63 行）＋§4② 第 97 行',
    note: '**团队构造 · 文档未载**：方向同 L206；带未载 ⇒ 对称包络 0.5–1.5，理由同 #25（中性＝1.0）',
  },
  {
    index: 28,
    id: 'time_percept_avoid',
    low: 0.5,
    high: 1.5,
    basisKind: 'team-constructed',
    basisRef: 'team/spec-param-basis.md §2 #28（第 64 行）＋§4② 第 98 行',
    note: '**团队构造 · 文档未载**：方向同 L206；带未载 ⇒ 对称包络 0.5–1.5，理由同 #25（中性＝1.0）',
  },
];

/** **3 项"不给数"**（**只登记触发条件**；依据 §4② 第 93–94／99 行）。 */
export const PARAM_RANGE_GAPS: readonly ParamRangeGap[] = [
  {
    index: 20,
    id: 'aff_drift_band',
    what: '**档位／位置量，不是区间量**（量纲＝"相对基准带宽的位置"）',
    trigger: '需要「漂移分维」的**档位定义**时（`team/spec-param-basis.md` §4② 第 93 行）',
  },
  {
    index: 21,
    id: 'appr_asem_weight',
    what: '**权重矩阵**（事件类别 × 情绪维度）的单元格；**表头亦未见载**',
    trigger: '**ASEM 校准机制投入使用时**，且须先定表头（同 §4② 第 94 行）',
  },
  {
    index: 29,
    id: 'appr_bias',
    what: '感情偏离量 × 权重矩阵 `w`(6×6) 的强度',
    trigger: '**起草步**；且 `w` 各元对应＝**G-014**（`design-gaps` A-16）——**该前置未解时不得给数**（同 §4② 第 99 行）',
  },
];

// ⚠️ **导入位置说明**（`task-164`）：本文件的 `PARAM_RANGE_BANDS` 是 `adapters/ui-api.ts` 的
// `LANDS_ON` 用**行号**钉住的证据（`param-ranges.ts:52 PARAM_RANGE_BANDS`，机检 `check-local-service` ④ 逐行核）。
// ⇒ 本单**刻意不在第 52 行之前插入任何行**（含 `import`）:此处的 `import` 放在**桶定义之后**——
// ESM 的 `import` 声明**提升**到模块顶部,位置不影响语义。
import { WORLD_CIV_TYPES, WORLD_NATURE_TYPES, WORLD_PARAM_ID_CIV, WORLD_PARAM_ID_NATURE } from './world.js';

/** 一项「**枚举**」（**既不是区间、也不是缺口**；`task-164`：世界两维）。 */
export interface ParamRangeEnum {
  /** 清单序号（`app/data/parameters.json` 的 `index`；本桶＝**30／31**）。 */
  readonly index: number;
  readonly id: string;
  /** 该维的**取值逐字**（4 类；`世界标签库.md` §一／§二，经 `team/spec-world-params.md` §1 转引）。 */
  readonly values: readonly string[];
  /** 依据（可追的团队规格行号）。 */
  readonly basisRef: string;
  readonly note: string;
}

/**
 * **2 项枚举**（`task-164`）：世界两维 `env_nature`／`env_civ`。
 *
 * - **为什么单列一桶**：它们是**枚举**（4 选 1），**没有数值区间**（`team/spec-world-params.md` §4：
 *   `basisKind` 属 `documented-direction`，但**本桶不是区间桶**）——**不得把它们塞进 `BANDS`／`GAPS`**
 *   （塞进去会让"26 项区间"和"3 项不给数"两个口径同时失真）。
 * - **取值不在这里重写**：单一真相源＝`./world.js`（**逐字**照抄资产类型名）。
 */
export const PARAM_RANGE_ENUMS: readonly ParamRangeEnum[] = [
  {
    index: 30,
    id: WORLD_PARAM_ID_NATURE,
    values: WORLD_NATURE_TYPES,
    basisRef: 'team/spec-world-params.md §1 W1–W4（引 `世界标签库.md` §一 L16／L46／L75／L103）＋ §2·附（id）',
    note: '**枚举（4 选 1）**：自然环境类型；**强制必选、无默认值**（§4 所有者裁）；**无数值区间** ⇒ 不进区间桶、不进缺口桶',
  },
  {
    index: 31,
    id: WORLD_PARAM_ID_CIV,
    values: WORLD_CIV_TYPES,
    basisRef: 'team/spec-world-params.md §1 W5–W8（引 `世界标签库.md` §二 L151／L187／L211／L236）＋ §2·附（id）',
    note: '**枚举（4 选 1）**：人文环境类型；**强制必选、无默认值**（§4 所有者裁）；**无数值区间** ⇒ 不进区间桶、不进缺口桶',
  },
];

/**
 * **三桶合计**（口径：`区间 26 ＋ 缺口 3 ＋ 枚举 2 ＝ 31 ＝ 参数表项数`）。
 * ⚠️ **16 是组合数，不是参数数**（`spec-world-params.md` §3）。
 */
export const PARAM_RANGE_TOTAL = {
  bands: PARAM_RANGE_BANDS.length,
  gaps: PARAM_RANGE_GAPS.length,
  enums: PARAM_RANGE_ENUMS.length,
  total: PARAM_RANGE_BANDS.length + PARAM_RANGE_GAPS.length + PARAM_RANGE_ENUMS.length,
} as const;

/** 本文件**明确不做**的事（防误读）。 */
export const PARAM_RANGE_NOT_DONE: readonly string[] = [
  '不落**点值**（本单只落**区间／带**；`defaultValues` 仍为 `null`，语义未变）',
  '**不取中点**（参照带只作区间）',
  '不发明**第四种** `basisKind`',
  '**#20／#21／#29 不给数**（只登记触发条件）',
  '**#5／#6 之外不得贴外部参照带**；**不得把参照带当普遍标尺**',
  '**不得声称"默认值已定"**（点值属 `Q-011`）',
  '**枚举项（#30／#31）不得混进区间桶或缺口桶**（`task-164`：单列第三桶；**枚举不是区间、也不是"不给数"**）',
];

/**
 * ## `task-164` 追加登记（R-031：**改前 → 改后**）
 *
 * - **改前**：本文件只有两桶 —— `PARAM_RANGE_BANDS`（**26 项**区间／带）＋ `PARAM_RANGE_GAPS`（**3 项**不给数）；
 *   合计 29 ＝ 参数表项数。
 * - **改后**：追加 **`PARAM_RANGE_ENUMS`（2 项枚举）**＝世界两维 `env_nature`／`env_civ`
 *   （依据 `team/spec-world-params.md` **§2**「参数表 **29 → 31**」／**§4**「**强制必选、无默认值**」；
 *   类型名逐字来自该件 §1，引 `世界标签库.md` §一／§二）；**新增 `PARAM_RANGE_TOTAL`** 记录三桶合计。
 * - **口径不变（不是放宽）**：**枚举项不进 `BANDS`、不进 `GAPS`**；
 *   **`BANDS` 仍恰 26、`GAPS` 仍恰 3**；判据条数、每条断言强度、三种 `basisKind` 枚举**都未动**。
 * - **为什么单列第三桶**：枚举（4 选 1）**既没有数值区间、也不是"文档没给数"**——塞进任一只会让那个口径失真。
 */


// ============================================================================
// ④【本次新增 · task-numerics】「有据可推」与「文档已给区间」的**落地登记**（2026-10-15）
//
// 依据（两份 2026-10-15 件）：
// - `team/dsh/numeric-derivability-20261015.md`（可推性四态）；
// - `team/dsh/numeric-intervals-20261015.md`（区间提案：三框架常数／情绪十维衰减／记忆遗忘与成长）。
//
// ## 口径（**不是放宽判据**）
// 1. 本节**只落"有据可推"与"文档已给区间"的量**；**新增条目一律不进 `PARAM_RANGE_BANDS`**
//    ——那 26 项的口径（＝`parameters.json` 的 31 行去掉 #20／#21／#29／#30／#31）
//    **一字未动**，①⑥⑦⑧ 四条判据的期望值也**未动**。
// 2. **需人定的仍留未定**：见 `PARAM_RANGE_PENDING_CHOICES`——**状态＝待所有者一句话**；
//    **本文件不给它们任何区间**（`β` 本身、`k` 本身都不进任何桶）。
// 3. `basisKind` **仍只用三种**（`team/spec-param-basis.md` 第 74–77 行）；**不发明第四种**。
// 4. 本节每一条**在代码里写明推导来源（文件名＋行号）**；机器可读的同份登记在
//    `app/data/numeric-landing-20261015.json`。
// 5. **`low`／`high` 只作跨度登记**：凡原文是"已载的点值／门槛"者（如巩固三级 20／60／100），
//    本条**不声称它是区间估计**（`pointLike: true`）。
// 6. **不取中点、不填点值**；**不拿同一件内互相冲突的两个拟合系数合成区间**（见 `mem_oblivion_span`）。
// ============================================================================

// ============================================================================
// ④「有据可推」与「文档已给区间」的**落地登记**（2026-10-15）——**已整块搬到同目录另一份文件**
//
// 为什么搬：本节追加后本文件越 400 行结构红线（判据＝ `app/selfcheck/check-code-health.mjs` ①）。
// 搬到 `./param-ranges-derived.ts`（原文逐字未改）并在此**再导出** ⇒ **对外导出面一字不变**：
// `PARAM_RANGE_DERIVED` / `PARAM_RANGE_PENDING_CHOICES` / `PARAM_RANGE_DERIVED_TOTAL`
// 以及两个接口 `ParamRangeDerived` / `ParamRangePendingChoice`，仍可从本文件导入。
// **判据强度不变**：三桶（BANDS 26 ／ GAPS 3 ／ ENUMS 2）与 ①–⑨ 条期望值一字未动。
// ============================================================================
export {
  PARAM_RANGE_DERIVED,
  PARAM_RANGE_DERIVED_TOTAL,
  PARAM_RANGE_PENDING_CHOICES,
} from './param-ranges-derived.js';
export type { ParamRangeDerived, ParamRangePendingChoice } from './param-ranges-derived.js';
