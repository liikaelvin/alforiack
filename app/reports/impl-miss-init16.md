# impl-miss-init16 —— 未见211 · 初始化/人格（第十六组）：落三条结构实现

> 单号 `miss-init16`｜写域：`app/src/core/init/**`、`app/selfcheck/check-miss-init16.mjs`、本件、`_tmp/miss-init16/**`｜**只改初始化侧**。
> 口径：只落**名／形状／必填／禁止面**，**不动数值**（出现的 `L297`／`L302–303`／`§5.4` 全是资产字面，只作文字登记，**不做数值断言**）；
> 汉字逐字取自资产行（去强调符／表线／反引号，`[T](U)` 折成 `T`），资产未裁处一律**真抛**。本件自陈：只报「改了什么／跑了什么／未决项」，
> **不下**「无损失／无影响／等价」一类断言。绑定 Node＝`C:/Users/lenovo/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/node/bin/node.exe`（记 `$n`）。
> 本工作区**不是 git 仓库**。

## 0 · 改前实测（不是推定）：先测「原来缺什么」，再补

`_tmp/miss-init16/scan.mjs`（只读；遍历 `app/src/**` 的 `.ts`／`.mjs`／`.json`，对 `初始化清单.md` 每一行做
「原文前 14 字命中」或「`L<n>` 行号命中」两路比对）：

```
$n _tmp/miss-init16/scan.mjs   （**补之前**跑）
→ 无落点行=8
  157 / 184 / 185 / 324 / 333 / 350 / 351 / 391
```

- 本单只取其中三条（350／351 合为一条）：**L300（抗漂铁律）／L350–L351（唯一登记处定式）／L391（改动账只落一处）**。
- `L300` 说明：它的**原文**在改前 `app/src` 内 **0 命中**（`行号会漂`／`节号 + 原文`／`不再给行号` 三串各 0）；
  同名 `L300` 的行号出现在 `core/numeric/emotion-mapping.ts` 等件，但那几处指**别的文档**的行号，不构成本行落点。
- 补之后再跑：
  ```
  $n _tmp/miss-init16/scan.mjs
  → 无落点行=5（157 标题行／184·185 §五 表行三·行四／324·333 定界块数据行；本单不取）
  ```

## 1 · 交付物与指纹（sha256 前 16 位；行数＝按换行切）

| 文件 | 字节 | 行 | sha256_16 |
|---|---|---|---|
| `app/src/core/init/citation-anchor-rule.ts`（新） | 2785 | 53 | `1ebcf88cdd65e243` |
| `app/src/core/init/glossary-single-registry.ts`（新） | 3041 | 55 | `3752583bbfdddd89` |
| `app/src/core/init/doc-change-ledger.ts`（新） | 3394 | 59 | `b0eb7cd65f657b8c` |
| `app/selfcheck/check-miss-init16.mjs`（新） | 12168 | 186 | `a56a51d0d9f51a94` |

- **只新增、未改既有件**：三件源件皆无 `import`、无 I/O、不落盘；未触 `core/persona/**`、`core/memory/**`、`core/world/**`、
  `core/numeric/**`、`core/diary/**`、`adapters/**`、`app/data/**`、根 `*.md`。既有 `core/init/` 34 件 `.ts`（＋`s3.mjs`／`s3-checks.mjs`／
  `expression-baseline-names.mjs`）一字未动；改后该目录 37 件 `.ts`＝34＋本单 3 件。
- **未新增写入口**：机检件自打 W1「写入口= 5 条」（读 `adapters/ui-api.ts` 的 `WRITE_ACTIONS`）。
- **构建产物**：按全批约束 3 自跑 `tsc -p app/tsconfig.build.json`，`app/dist/core/init/` 新出三件的 `.js`／`.d.ts`／`.js.map`（各 3 件）。

## 2 · 落了哪三条（依据原样句 ＋ 判据）

### 条目 1｜§5.5.2 的抗漂铁律：引用锚「节号 + 原文」，**不再给行号**（新 `citation-anchor-rule.ts`）

- **依据**：L300「(**★ 本条原写 `L297` / `L302–303` —— 行号会漂,按 §十 的规矩改成"节号 + 原文",不再给行号。**)」。
- **改前**：`行号会漂`／`节号 + 原文`／`不再给行号` 在 `app/src` 内 **各 0 命中**；`param-block-parse.ts` 等件落的是
  定界／解析（L284–L295），**没有一处管"引文用什么做锚"**。
- **改后**：`LINE_NUMBERS_DRIFT`／`CITATION_ANCHOR_FORM`／`NO_MORE_LINE_NUMBERS`／`LEGACY_LINE_ONLY_CITATIONS`（L300 的两个反例字面）
  ＋`CitationAnchor` 形状 ＋`assertCitationAnchor()`（带行号／缺节号／缺原文／非对象 ⇒ **各自真抛**）。
- **未落**：L300 里"§十 的规矩"**他文档的正文**（不在本单写域，不转写）；也不重写既有件的注释引文。

### 条目 2｜§5.5.3「三处不一致」已有定式：`术语表` 是**唯一登记处**，别处一律指过去（新 `glossary-single-registry.ts`）

- **依据**：L350「**★ 为什么"登"能消掉那个问题**:实现人报的是"标识符分散在三处且互不一致"(`变量关系表` §三 · `参数清单` · `人格原型库` §5.4)。」／
  L351「**⇒ "三处不一致"的处置在本项目里已有定式:`术语表` 是唯一登记处,别处一律指过去。**」。
- **改前**：`唯一登记处`／`别处一律指过去` 各 **0 命中**；相邻件各占别的切面 —— `naming-gate.ts` 判「三条不许／根集／唯一性」（L340／L348），
  `param-id-column-pending.ts` 判「第 2 列待填／收口归 Lead」（L372–L379），**都不落"唯一登记处"这条处置方向**。
- **改后**：`THREE_SOURCES_DISAGREE`／`DISAGREEING_SOURCES`（三处逐字）／`DISPOSAL_IS_AN_EXISTING_PATTERN`／`SINGLE_REGISTRY`／`OTHERS_POINT_HERE`
  ＋`assertNoParallelDefinition()`（三处之一自己定标识符 ⇒ 真抛；来源不在三处 ⇒ 真抛）＋`assertSingleRegistry()`（换登记处 ⇒ 真抛）。
- **未落**：**不选哪一处作准**、不产出任何标识符、不改 `术语表.md`（L354「要裁一次」归所有者，本单只落"指过去"这条定式）。

### 条目 3｜§六「它改了什么现有文档」：**只落了一处**（新 `doc-change-ledger.ts`）

- **依据**：L391「| **它改了什么现有文档** | 只落了一处:**"落基线"写进 [三部分架构](三部分架构.md)**;其余只登记 |」。
- **改前**：`它改了什么现有文档` **0 命中**；`list-self-status.ts` 落 L386／L388／L389／L390／L392 **五行，恰不含 L391**；
  `baseline-snapshot.ts` 落"落基线"的**四行落点与两名册**（L127–L140／L262–L271），**不落"只此一处"这条账**。
- **改后**：`BASELINE_DOC_TARGET`／`ONLY_ONE_DOC_TOUCHED`／`REST_IS_REGISTRATION_ONLY`／`THE_ONE_CHANGE`／`DocChange`
  ＋`assertOnlyBaselineDocTouched()`（空账／多处／落在别的文档／说的不是落基线 ⇒ 各自真抛）
  ＋`assertRegistrationOnly()`（声称改了别处 ⇒ 真抛；把那一处改动混进"只登记" ⇒ 真抛）。
- **未落**：L391 只登记**账面**，不新增任何文档改动、不宣布别的文档已改；"产物分几份待定"（L390）归 `list-self-status.ts`。

## 3 · 跑了什么（命令 ＋ 退出码 ＋ 尾部读数）

1. 自验（正样本＋负控制真报错＋引用逐字面＋写入口）：

```
$n app/selfcheck/check-miss-init16.mjs
→ A1 为何不给行号=行号会漂；锚=节号 + 原文；结论=不再给行号
  B1 问题=标识符分散在三处且互不一致；三处=`变量关系表` §三 · `参数清单` · `人格原型库` §5.4；登记处=`术语表`
  C1 唯一改动="落基线"写进 三部分架构 → 三部分架构；其余=其余只登记
  Q1 引用逐字面命中 4/4
  PASS Q-nc 改字引文（L351 登记处 术语表→变量关系表）⇒ 不命中（比对器会红）
  W1 写入口= 5 条
  [check-miss-init16] failed=0（断言 14 条负控制真报错）
退出码 0
```

2. 负控制模式（挖空判据 ⇒ 应静默通过，证明判据承重）：

```
$n app/selfcheck/check-miss-init16.mjs --nc
→ 9 条挖空点全部「静默通过」
  [check-miss-init16 --nc] 挖空后静默数=9（期望 9）
退出码 0
```

3. 构建（改了 `app/src/**`，末尾自跑）：

```
$n app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json
BUILD_EXIT=0（无输出）
```

4. 总闸（过滤）：

```
$n app/selfcheck/check-all.mjs --filter miss-init16
→ {"total":167,"passed":1,"failed":0,"skipped":166,"exit":0,"failures":[]}   退出码 0
```

5. 侧栏读数：

```
$n app/selfcheck/check-dist-sync.mjs             → 源 .ts=364;dist .js=364;.d.ts=364;.js.map=364；PASS 一一对应=true   退出码 0
$n app/selfcheck/check-source-newer-than-dist.mjs → 源 .ts=364；stale=0；missing=0；PASS   退出码 0
$n app/selfcheck/check-ts-refs.mjs              → 引用 6 条｜HIT 6｜DRIFT 0｜FAIL 0｜BARE 0｜AMBIG 0   退出码 0
```

## 4 · 未决项（不自裁，只挂账）

1. **三条都在 IL 表外**：`design-code-pending-master.md` 的 IL 行不列 L300／L350–L351／L391；本单如实标为**补格**，
   需有写域的单补对账（本单不写该表）。
2. **实测剩余 5 行无落点**（157 标题行／184·185 §五 表行三·行四／324·333 定界块数据行）：本单**不取**——
   184 的语义面（"先写规格,不写库"）已由 `world-preset-spec-items.ts` 落、185 的落点语义面由 `baseline-snapshot.ts` 落，
   但**那两行的表行形态**确实没人落；是否补、归谁补，不由本单裁。
3. **L300 与"行号引用"的张力如实留账**：本件注释仍用 `L300` 这类行号定位（全库现状如此）；L300 的规矩是"引用锚用节号 + 原文"，
   本单只把这条规矩落成**可判的断言**，**没有**回改全库既有引文（非本单写域）。
4. **行数口径**：全批「≤80 行」／任务「≤60 行」——按**更严的 60 行**执行（三件 53／55／59 行）。
5. **本单只读未验的边界**：`check-ts-refs.mjs` 的读数含全仓引用，本单不改其判据；构建后 `dist` 变化由 4-5 两条侧栏报出，读数如上。
