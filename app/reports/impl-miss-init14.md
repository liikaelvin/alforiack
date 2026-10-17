# impl-miss-init14 —— 未见211 · 初始化/人格（第十四组）：落三条结构实现

> 单号 `miss-init14`｜写域：`app/src/core/init/**`、`app/selfcheck/check-miss-init14.mjs`、本件、`_tmp/miss-init14/**`｜**只改初始化侧**。
> 口径：只落**名／形状／必填／禁止面**，**不动数值**（出现的 `29`／`六组`／`#NN` 全是资产字面，只作文字登记，**不做数值断言**）；
> 凡文字逐字取自资产行；资产未裁处一律**真抛**。本件自陈：只报「改了什么／跑了什么／未决项」，**不下**「无损失／无影响／等价」一类断言。
> 绑定 Node＝`C:/Users/lenovo/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/node/bin/node.exe`（记 `$n`）。本工作区**不是 git 仓库**。

## 0 · 交付物与指纹（sha256 前 16 位；行数＝按换行切）

| 文件 | 字节 | 行 | sha256_16 |
|---|---|---|---|
| `app/src/core/init/drift-dimension-unnumbered.ts`（新） | 3438 | 58 | `d250872bb56b447b` |
| `app/src/core/init/param-id-column-pending.ts`（新） | 4062 | 59 | `c6203e1287f80317` |
| `app/src/core/init/origin-attitude-not-seeded.ts`（新） | 2686 | 51 | `6ecc4d88e1334325` |
| `app/selfcheck/check-miss-init14.mjs`（新） | 12321 | 193 | `4cd0753d1d8df714` |

- **只新增、未改既有件**：三件源件皆无 `import`、无 I/O、不落盘；未触 `core/persona/**`、`core/memory/**`、`core/world/**`、
  `core/numeric/**`、`core/diary/**`、`adapters/**`、`app/data/**`、根 `*.md`。既有 `core/init/` 28 件 `.ts`（＋`s3.mjs`／`s3-checks.mjs`）一字未动；改后该目录 31 件 `.ts`＝28＋本单 3 件。
- **未新增写入口**：机检件自打 W1「写入口= 5 条」（读 `adapters/ui-api.ts` 的 `WRITE_ACTIONS`）。
- **构建产物**：按全批约束 3 自跑 `tsc -p app/tsconfig.build.json`，`app/dist/core/init/` 新出三件的 `.js`／`.d.ts`／`.js.map`（各 3 件，共 9 件）。

## 1 · 落了哪三条（依据原样句 ＋ 判据）

### 条目 1｜§5.5.4 第 29 行「漂移分维」：**保留节号,不给它编号**（新 `drift-dimension-unnumbered.ts`）

- **依据**：`初始化清单.md` L356（节标题）／L358「**判决**:**它不进 `参数清单` 的编号体系**,在块里引 **`参数清单` §6.2**。」／
  L361「一个 `#NN` 意味着一格**待填空的数**」／L364「**⇒ 它的"值"不是数,是"各维落在哪个档"** —— **没有一格可以填**。」／
  L366「**让"待标定的旋钮"与"一条规则"看起来是同一类东西。**」／L369–L370（判据先例 ＋ 附带义务「此时它仍必须有节号出处」）。
- **改前**：IL 行（`design-code-pending-master.md`）只列 L299／L303／L338·L346／L340~L341；L356–L370 **无独立行**；
  `app/src` 内 `漂移分维` 仅 3 处**计数**落点（`param-id-registry-state.ts` L346 的「待补登 13 行」明细、`initial-param-count.ts` L303 的
  分组计数 6+3+10+4+5+1），**没有一处承接「不给编号／改引节号」这个判决**。
- **改后**：`DRIFT_DIMENSION_NAME`／`DRIFT_NOT_NUMBERED`／`DRIFT_SECTION_REF`（L358 逐字）＋ 三条形状理由常量（L361／L364／L366 逐字）
  ＋`EXEMPT_CRITERION`（L369 逐字）／`EXEMPT_OWES_SECTION_REF`（L370 逐字）
  ＋`assertDriftDimensionNotNumbered()`（给了 `#NN` ⇒ 真抛）＋`assertExemptStillCited()`（豁免但无节号出处／引错节号／空串 ⇒ 各自真抛）。
- **未落**：`参数清单` §6.2 那条映射规则本身（归 `core/numeric/**`／`core/compile/**`，他单写域，只读、不导入）。

### 条目 2｜§5.5.4 第 2 列「机器用的标识符」：**待填 ＋ 不许自拼第二口径 ＋ 收口归 Lead**（新 `param-id-column-pending.ts`）

- **依据**：L372（集合唯一：六组 · 29 行）／L373「**而"机器用的标识符"这一列,库里分散在三处且互不一致**(`变量关系表` §三 · `参数清单` · `人格原型库` §5.4)。」／
  L374「**我把它拼出来 = 造第二个口径** —— 那正是本单要防的。」／L375「**⇒ 所以需要一次收口**:**由 Lead 裁一个规则**……」／
  L378（实现人**现在就能用的四项**，第 2 列不在其中）／L379「**`parameter` 的取值域可先按"第 1 列序号 / 第 3 列中文名"建,第 2 列待填。**」。
- **改前**：L372–L379 **无独立行**；`app/src` 内 `造第二个口径` 0 命中；`param-id-registry-state.ts` 承接的是 L299–L307 的**计数与状态**，
  未涉及第 2 列的待填与收口归属。
- **改后**：`COLLECTION_SHAPE`／`ID_COLUMN_SOURCES`／`SECOND_REGISTRY`／`SECOND_REGISTRY_IS_DEFECT`／`ID_COLUMN_OWNER`／
  `ID_COLUMN_CLOSURE`／`USABLE_NOW`（4 项，逐字）／`PARAM_DOMAIN_SOURCE`／`ID_COLUMN_PENDING`／`PARAM_DOMAIN_COLUMNS`
  ＋`assertNoSecondIdRegistry()`（自己拼 ⇒ 真抛）＋`assertIdColumnOwner()`（不是 Lead ⇒ 真抛）＋`assertParamDomainColumn()`（用第 2 列／其他列 ⇒ 真抛，只放 1／3）。
- **未落**：第 2 列的实际填写（L375 明写**等 Lead 裁规则**，未裁前不许补）；本件**不建**标识符表、不动 `data/parameters.json`。

### 条目 3｜§5.2 末 定盘星：她怎么看待自己的来历＝**形象的一部分**，且**不是初始化时灌进去的**（新 `origin-attitude-not-seeded.ts`）

- **依据**：L239「> ⚠️ **而它直接碰到定盘星**([项目现状](项目现状.md) 命题一):」／
  L240「> **她是文学形象,不是 AI** —— 所以"她怎么看待自己的来历"是**这个形象的一部分**。」／
  L241「> **走同一套,意味着那份态度是**她活出来以后**才有的,不是初始化时灌进去的。**」。
- **改前**：IL 行只覆盖 §5.2 的 L218／L222~L223／L225~L229；L239–L241 **无独立行**；`app/src` 内 `定盘星` **0 命中**（本件外的既有件无承接）。
- **改后**：`CORE_ANCHOR`／`CORE_THESIS`／`ORIGIN_ATTITUDE_QUESTION`／`ORIGIN_ATTITUDE_BELONGS_TO`／`ATTITUDE_FORMED_AT`／
  `ATTITUDE_NOT_SEEDED_AT`（皆逐字）＋`assertOriginAttitudeNotSeeded()`（初始化期灌入 ⇒ 真抛）＋`assertAttitudeFormedAt()`（说成「初始化」／空串 ⇒ 各自真抛）。
- **未落**：那份态度的**具体文本**（资产只说「她活出来以后才有」，未给字句）；也不定义"活出来以后"的时基（`core/time.ts` 他单写域）。

## 2 · 跑了什么（命令 ＋ 退出码 ＋ 尾部读数）

1. 自验（正样本＋负控制真报错＋引用逐字面＋写入口）：

```
$n app/selfcheck/check-miss-init14.mjs
→ A1 名=漂移分维；判决=它不进 `参数清单` 的编号体系；出处=`参数清单` §6.2
  B1 形态=六组 · 29 行；三处=`变量关系表` §三 · `参数清单` · `人格原型库` §5.4；收口人=Lead
  C1 锚=定盘星；本体=她是文学形象,不是 AI；态度形成于=她活出来以后
  Q1 引用逐字面命中 16/16
  PASS Q-nc 改字引文（L370 更坏→更好）⇒ 不命中（比对器会红）
  W1 写入口= 5 条
  [check-miss-init14] failed=0（断言 11 条负控制真报错）
退出码 0
```

2. 负控制模式（挖空判据 ⇒ 应静默通过，证明判据承重）：

```
$n app/selfcheck/check-miss-init14.mjs --nc
→ 7 条挖空点全部「静默通过」
  [check-miss-init14 --nc] 挖空后静默数=7（期望 7）
退出码 0
```

3. 构建（改了 `app/src/**`，末尾自跑）：

```
$n app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json
BUILD_EXIT=0（无输出）
```

4. 总闸（过滤 ＋ 全量）：

```
$n app/selfcheck/check-all.mjs --filter miss-init14
→ {"total":157,"passed":1,"failed":0,"skipped":156,"exit":0}   退出码 0

$n app/selfcheck/check-all.mjs
→ {"total":157,"passed":134,"failed":0,"skipped":23,"exit":0,"failures":[]}   退出码 0
```

5. 侧栏读数（本单关心的三处）：

```
$n app/selfcheck/check-dist-sync.mjs            → 源 .ts=342;dist .js=342;.d.ts=342;.js.map=342；PASS 一一对应=true   退出码 0
$n app/selfcheck/check-source-newer-than-dist.mjs → 源 .ts=342；stale=0；missing=0；PASS   退出码 0
$n app/selfcheck/check-ts-refs.mjs              → 读数：引用 6 条｜HIT 6｜DRIFT 0｜FAIL 0｜BARE 0｜AMBIG 0   退出码 0
```

## 3 · 未决项（不自裁，只挂账）

1. **三条都在 IL 表外**：`design-code-pending-master.md` 的 IL 行仍只列 L37·L70／L78／L81／L82~L84／L80／L95／L98／L190~L202／L218／
   L222~L223／L131·L266~L271／L151／L163~L171／L284~L295／L294~L295／L299／L303／L338·L346／L340~L341／L386~L392
   ⇒ 本单三条如实标为**补格**，需有写域的单补对账（本单不写该表）。
2. **`29`／`六组`／`#NN` 只作文字**：L372／L378／L361 的这几个字面未被当判据（无 `=== 29`、无区间断言）；29 的算法归 `initial-param-count.ts` 既有口径。
3. **与既有计数落点的分界**：`漂移分维` 在 `param-id-registry-state.ts`／`initial-param-count.ts` 中是**计数/待补登**，本件只接**「不给编号、改引节号」这个判决**，
   两处口径未合并，也未回改（他单写域）。
4. **第 2 列空着是刻意的**：L375 明写由 Lead 裁规则后才填；本单只落「不许自拼」与「收口人」两面，未产出任何标识符列数据。
5. **「她活出来以后」无时基定义**：本件只断言归属与禁止面，未落它读的是哪个 tick／哪一层缓存（`core/time.ts`／`core/numeric/**` 他单写域）。
6. **行数口径**：本批约束「≤80 行」／任务约束「≤60 行」——按**更严的 60 行**执行（三件 58／59／51 行，含末尾换行）。
