# 设计↔代码 覆盖审查 · 角色初始化.md（片 w4-role-init · 全篇）

- 源件：`角色初始化.md`｜21858 B／456 行｜sha256_16=`b40e5bd78148ad11`（= `team/asset-manifest.md` L409 同指，字节数一致）
- 切片＝**全篇**（§一～§七）；只摘「公式／阈值／计数口径／状态迁移／枚举定义」类条款
- 检索范围：`app/src/**`、`harness/src/**`、`app/selfcheck/**`、`app/data/parameters.json`
- 三态口径：**已实现**＝有可执行落点；**部分**＝有声明/形状/登记但无行为，或只落一半；**未见**＝检索无命中（附检索词）
- 本单**只挂账**，未改任何代码、资产、文案、规格。

## 一、产出与计数口径（§一 / §二 / §七）

| 条款（出处行号） | 代码落点（文件行号） | 三态 |
|---|---|---|
| 产出＝29 项数值 ＋ 2 条文本 L21、L53、L106–113 | `app/data/parameters.json` 实测 31 项；`app/src/core/compile/scope.ts:24`（`TEXT_BLOCK_COUNT=3`）、`:61`（`TEXT_BLOCK_TO_STATE=2`）；`app/src/core/compile/chain.ts:53`（`TEXT_BLOCK_ORDER`） | 部分（都算得出来；但代码总项数 31＝29＋2 世界枚举，正文只说 29，**两个口径在代码里靠注释区分**） |
| 29 ＋ 3 框架常数（`r`/`β_emo`/`β_aff`）＝32 L59、L69、L73–85 | `scope.ts:15`（32）／`:18`（29）／`:21`（3）／`:64`（三常数名）／`:73–75`（`countsAreConsistent()` 自洽判定）；`chain.ts:409` | 已实现（三数同处一文件且有自洽判据，正是正文担心的"散落被改错"） |
| 「合计 32」那句是**位置口径**、编译只产出 29 L83–85 | `scope.ts:29–40` 注释（`INITIAL_PARAM_COUNT` 改前 29→改后 31，**不改** 29+3=32） | 已实现（`DERIVED_FROM_ARCHIVE_COUNT` 仍 29；世界两维 `hasNumberedCell=false` 不计入） |
| 六组枚举（6／3／10／3／4／5）L66–72 | `app/data/parameters.json` 实测分组＝`{感情基础值:6, 称呼阈值:3, 情绪静息值:10, 依恋机制:4, 调制:5, 动力学:1, 世界:2}`；`app/src/adapters/ui-api.ts:122`（`GROUPS` 六组）、`:330–336`（`groupOf` 逐段映射） | 已实现（逐组数与正文表**逐格相符**；「世界 2」是正文没有的第 7 组） |
| 「非对称性 #44 由感情基础值推出、不再是自由参数」L87–90 | `scope.ts:58`（`RULE_PARAM_IDS=['aff_drift_band']`）；`app/src/core/compile/param-ranges-derived.ts:181`（派生侧区间，含 basisRef） | 部分（位置口径在；「由感情基础值推出」的派生式落在 `param-ranges-derived.ts`，未与 29 项表做同源校验） |
| 表述六维基线**不在** 29 项内（是派生物）L103–104 | `scope.ts:24,61`（文本块 3／进状态 2）＋ `app/src/core/expression.ts:48`（六维含「称呼」selector） | 部分（六维另有出口；"不在 29 项内"靠两处清单对比得出，无断言） |

## 二、六个子任务（§三）与"冻结即不可逆"（§一规矩三 / §5.1）

| 条款（出处行号） | 代码落点（文件行号） | 三态 |
|---|---|---|
| 任务二 证据 schema L125 | `app/src/types/evidence.ts:67/88/97/112`（A support／B no_evidence／C conflict／D pair 四类 `kind`）；`:189`（`'number-cell' \| 'rule'`） | 已实现 |
| 任务六 冻结与留档 L129、L24、L33 | `app/src/core/compile/chain.ts:604–646`（`freeze.status='已过校验'\|'未过校验的冻结'`＋`reasons`）；`app/src/core/compile/compare.ts:16`（产出级指纹覆盖 29 项＋三块文本） | 已实现 |
| 「产出不可被直接编辑」L32 | `app/src/core/shell/presentation.ts:21`（`ARCHIVE_WRITE_PATHS: [] = []`，核心零写入路径）＋ 文件头 P2 机检口径 | 已实现（**唯一**把该规矩落成可机检常量的地方） |
| 只在冻结前纠正／确认后不可逆 L338–341、L362–370 | `app/src/adapters/ui-api.ts:94`（`POST /init/restart`）、`:266`（确认后回 `code:'frozen-cannot-restart'`）、`:305–313`（先落盘再置确认时间）；`app/src/adapters/ui-api-mobile.ts:140–141`；`app/src/core/compile/world.ts:127`（四步＝写档案/编译/看雷达图/同意·重来） | 已实现（**拒绝**路径有码值，可机检。⚠️ 正文 L367「确认按钮必须不可逆地显眼」**无判据**：机检只核按钮文案与步序，不核"显眼"） |
| 任务三 抽取器（AI 段）L126 | `app/src/core/compile/stability.ts:1–25`（不稳定项只能 `conflict`/`abstain`，明写**无计票代码**）；`scope.ts:110–111`（S-4 缺口 G-010 不判） | 部分（规约与红线在；N 与一致率阈值未载 ⇒ 抽取器本身与模型留档本轮喂"已记录结果"，`scope.ts:113–116`） |
| 任务四 映射表（证据→29 项数值）L127 | `scope.ts:102–103`（"29 项参数的**数值**"登记为未实现，`value` 恒 `null`）；`chain.ts:56`（`VALUE_UNDETERMINED_REASON`）、`:795`；`attachment.ts:98–99`（`ATTACHMENT_VALUE_REASON`） | 未见（**无任何数值合成规则**；三处缺口理由逐字一致，属"如实申报"而非遗漏） |

## 三、两层机制与三条护栏（§四 / §4.1 / §4.2 / §4.3）

| 条款（出处行号） | 代码落点（文件行号） | 三态 |
|---|---|---|
| 「取型＝确定性查表：类型 → 29 项预设」L136–141 | `app/src/core/compile/prototypes.ts:29–33`（`PROTOTYPE_LIBRARY_GAP`，`implemented:false`，**文件内无函数无数值**）；`attachment.ts:68–75`（`AttachmentDefaultRow.defaultValues` 恒 `null`，"**表在、数不在**"） | 部分（形状＋缺口标记在；**29 项预设值一格未填**） |
| 整体稳定性＝1 − 偏移的影响占比 L171 | **未见**：`grep -rn '稳定性' app/src harness/src`＝17 命中，**全部**属 `stability.ts`（抽取器稳定性）与注释，**无一处**是"1 − 偏移占比"的可算式 | 未见（公式只在正文，代码里同名不同义） |
| 护栏① 偏移有界／偏移后离原型距离**小于**离其他原型 L177、L181 | `chain.ts:540`（`t2 = notExecuted('T2','偏移有界(d(v,p*) ≤ D_max 且不越定义边界)')`）；`scope.ts:97–100`；`app/src/core/numeric/distance.ts:61–62`（`sandboxDistance`，z-score 同变换欧氏） | 部分（距离**入口**已有且守「原型与样本同变换」；`D_max` **无数值**、T1/T2 登记为 `undetermined`，机检负控制见 `app/selfcheck/check-compile-chain.mjs:107–113`） |
| 护栏② 可校验优先于准确 L178 | `chain.ts:339`（档案机械校验：必需区块／§2.7① 参数取值写法／称呼三路） | 部分（"可校验优先"是一句排序原则，无对应常量或判据） |
| 护栏③ AI 必须能输出「这一项我没有依据」L179 | `app/src/types/evidence.ts:88`（`kind:'no_evidence'`，"**不是空** —— 它指名哪一项必须走别的路"） | 已实现 |
| 柔性归属＝**归属分布（重心＋权重）**、查表按权重混合 L196–206 | **未见**：`grep -rn '柔性归属|归属分布|按权重' app/src harness/src app/selfcheck`＝0 命中；`grep -rn '混合' app/src/core app/src/adapters`＝0 命中；`prototypes.ts` 自陈"连假形状都不给" | 未见（**正文自标"建议、待裁"，代码如实未做** —— 这一条属设计侧未决，不是实现漏项） |

## 四、类型源与原型库（§4.4 / §六）与「部分自定义」机制保证（§四·五）

| 条款（出处行号） | 代码落点（文件行号） | 三态 |
|---|---|---|
| 不用 MBTI、自建原型库：依恋 2×2 × 表达风格 → 8–12 原型 → 每原型 PAD 三维先验 L219–230、L414–418、L454 | `attachment.ts:34`（`ATTACHMENT_TYPE_NAMES = ['安全','迷恋','回避-轻视','恐惧-回避']`，四类照抄）＋ `:60–63`（两坐标 `aff_attach_anx`/`aff_attach_avo`）；**第二个切面与 PAD 先验：未见** | 部分（**只有第一个切面的 2×2 类名**；"8–12 原型""表达风格切面""PAD 三维先验"在 `app/src` 中 0 命中；`prototypes.ts:10–11` 明写不提供占位） |
| 原型库每进新切面须过两条硬判据（跨理论不重复计数／写不出时间常数或零点含义就不许进）L389–398 | **未见**：`grep -rnE '时间常数|零点|重复计数' app/src harness/src app/selfcheck`＝3 命中，**全部无关**（`app/src/cli/stage5.ts:95` 注释"本地零点"、`app/src/core/numeric/undetermined.ts:202` 引 spec"公式与零点"、`app/selfcheck/fixtures/stage5-scenario.json:24` 夹具注释）；「重复计数」一词 0 命中；正样本（同法）：`稳定性`＝16、`偏移`＝14 | 未见（两条硬判据无编译期／校验期落点） |
| 判据：删掉这句话，29 项会变吗 L285–296 | `chain.ts:183–199`（T5 反事实检验口径）、`:217–218`（`changes29: boolean`）、`:275–285`（`verdict = changes29 ? '越界' : '不越界'`＋逐条理由串） | 已实现（**本片最完整的一条落点**） |
| 三条通路：参数路／内容路／条文路 L279–283 | `chain.ts:49`（`FREE_TEXT_BLOCKS=['trait','identity','user','drive']` 给抽取器）＋ `:51`（`STRUCTURED_BLOCKS` 含 `safe_rules`）＋ `:692–704`（`renderTextBlock`）；`app/src/core/compile/chain.ts:305–313`（区块名权威映射） | 已实现（三路有源区块分流；`safe_rules` 归结构化一侧，与"条文路"对应） |
| ★ 裁决：`drive` 的「推演约束」**只能走参数路**、不进注入 L302–310 | `chain.ts:693–695`（`推演约束文本 = identity ＋ user`，**逐字不含 `drive`**） | 已实现（正文里的唯一"真麻烦"，代码用一个渲染函数把它钉死了） |
| 例外：`safe_rules` 不受该约束（工作方式＝直接拦行为）L312–314 | `chain.ts:51`；`app/src/core/protection/`（`dimension-wall.ts`／`registry.ts` 等） | 部分（区块分流在；"没有运行时接口能关掉一条规则"的断言本片未找到同源落点，见 `三部分架构.md` 侧） |

## 五、待处置清单（只挂账，未改）

1. `role-init-01` — §4.3 柔性归属（L196–206）：**代码 0 命中**。正文自标"工程推断／建议／待裁"，故非实现漏项，但**它是"高方差步骤不再一次性污染全部 29 项"的唯一手段**；一旦裁定采纳，映射表须支持读权重（`attachment.ts:71` 现为 `null` 单值形状）。**最值得注意的一项。**
2. `role-init-02` — §4.4／§六（L219–230、L454）：原型库只有**依恋 2×2 四类名**（`attachment.ts:34`），第二个切面「表达风格」、原型数 8–12、PAD 三维先验**全部未见**；`prototypes.ts:29` 显式登记缺口 G-008，与"类型库未建"（L450）一致。
3. `role-init-03` — §4.1（L171）：「整体稳定性 ＝ 1 − 偏移的影响占比」**无任何可算式**；`stability.ts` 讲的是抽取器稳定性，**同名不同义**，检索时极易误认为已落地。
4. `role-init-04` — §4.2 护栏①（L181）与 §二（L177）：`D_max` 无值、T1/T2 为 `undetermined`（`chain.ts:540`、`scope.ts:97–100`）；`chain.ts:536–537` 已自陈"不得用自编原型数值或距离函数绕过"。
5. `role-init-05` — §5.1（L367）：「确认按钮必须**不可逆地显眼**」**无判据**：现行机检只核四步文案与顺序（`world.ts:127`、`ui-api-mobile.ts:140–141`），"显眼"不可机检。
6. `role-init-06` — §三 任务四（L127）：映射表（证据→29 项数值）**整体未见**，`value` 恒 `null`（`scope.ts:102–103`、`chain.ts:56/795`、`attachment.ts:98`）；与 L451「映射表 ❌ 未建」一致。
7. `role-init-07` — §二 计数：代码参数表 **31**（29 ＋ 2 世界枚举）与正文 **29** 并存，仅靠 `scope.ts:29–40`／`chain.ts:567` 注释区分；`ui-api.ts:330–336` 的 `groupOf` 按 index 逐段硬编码（1–6／7–9／10–19／22–24／25–28／其余），而 `app/data/parameters.json` 已带 `group` 字段（实测 7 组，含 `世界`）——**分组信息有第二份手写副本**，index 与 `group` 一旦错位不会报错。
8. `role-init-08` — §一规矩一（L31）「档案是编译输入、**不是运行时依赖**」：`grep -rnE '运行时依赖|死档案|编译输入' app/src harness/src app/selfcheck`＝3 命中（`harness/src/types/wiring.ts:219` 注释「一 · 死档案」＋ `app/selfcheck/convert-standard-sample.mjs:3,6` 讲"编译输入格式"），**均非该边界的守卫**；正样本（同法）：`档案` 在 `app/src/core/compile/chain.ts` 内 16 命中 ⇒ 该词表可命中，确认此条为未见。为免越界，**只挂账、不推定**，是否需要另派一单由所有者裁。
