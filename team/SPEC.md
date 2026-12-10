# team/SPEC —— 团队口径合订本（v1 · 2026-10-17 · 由 `cons-team` 生成）

**性质**：`team/spec-*.md`（46 件）的**口径合订入口**；规矩效力仍以 `team/dsh/RULES.md` 为唯一权威（本件与 RULES 冲突时以 RULES 为准）。

**用法（三条）**
1. **每条＝ID ＋ 一段话 ＋ 依据位点**；依据位点写「原件路径＋节锚」。原件**一字未改**（只移不删），位置见 §10 合并清单。
2. **引用只写 ID＋内容锚**（`RULES.md` §0.2），不写本件行号。
3. **不搬正文**：本件只给结论与出处；数值、逐字原话、判定式本体一律回原件取。**解释权在所有者**，档案官只有检索权与建议权。

**证据等级**：`查到`（原件在位可核）／`未载`（原件自陈无据）／`未转述`（未搬他人结论）。**未通读**任何资产正文；本件条目均为对 team 侧规格件的摘要，非资产裁定。

---

## §1 权限与纪律（5 条）

| ID | 口径 | 依据位点 |
|---|---|---|
| SP-01 | **三档权限**：甲＝`team/**`、`app/reports/**` 的合并／收敛／归档，Lead／团队自主、事后 `run-log` 报备；乙＝根资产（理论／设计 44 件）的合并与删除，团队**只能提案**、所有者一次性批准清单后执行；丙＝改写资产正文，**只有所有者本人**。 | `team/dsh/RULES.md` §7 表（查到） |
| SP-02 | **只移不删**：本仓「删」一律实现为「移入 `archive/`」，可撤；不删资产原文（只许加行）、不新增写入口、不改所有者批准。 | `RULES.md` §2、§7 乙级行（查到） |
| SP-03 | **乙级前置**：无基线（git 提交或整目录归档副本）**不得删**；基线已打 `87349b6`。 | `RULES.md` §7「乙级前置」（查到） |
| SP-04 | **丙级不外包**：即使所有者口头说「你看着改」，也只出提案、不落笔；团队**永不代改**资产正文。 | `RULES.md` §7 铁律（查到） |
| SP-05 | **写入口恰 5 条**：`WRITE_ACTIONS` 恒为 5（`app/src/adapters/ui-api.ts` L100 一类的登记位）；任何规格件不得新增写入口。 | `team/spec-ui-handoff.md` §2（查到）；`RULES.md` §2（查到） |

## §2 数据纪律（`datum-discipline` 九条编号规矩 ＋ 一条引用纪律 · 10 条）

| ID | 口径 | 依据位点 |
|---|---|---|
| SP-06 | **规矩一 · 一数据一登记**：每个数据只有一个权威文件，其余皆生成物，**视图不得手写数字**。 | `team/spec-datum-discipline.md` §1（查到） |
| SP-07 | **规矩二 · 完成必带证据**：三条缺一不可——判据可执行／独立核验／真用上；缺任一即记债，不记完成。 | 同上 §2；`RULES.md` §0.4（查到） |
| SP-08 | **规矩三 · 缺口不得当已完成**：缺口如实留缺口，不许以「差不多」收尾。 | 同上 §3（查到） |
| SP-09 | **规矩四 · 断点不得以「未载」收尾**：「未载」是债位，不是结论；须附检索口径＋正样本。 | 同上 §3.5（查到） |
| SP-10 | **引用纪律（无名号）**：引文必过机检（`cite-rule`），引用只用 ID＋内容锚。 | 同上 §6（查到） |
| SP-11 | **规矩五 · 资产加行必重锚**（`reanchor-rule`）：加行后必须重锚指向它的引用与检件锚。 | 同上 §7；`RULES.md` §2（查到） |
| SP-12 | **规矩六 · 修查成对**：修了必须有人查；**未核件计入债务**。 | 同上 §8（查到） |
| SP-13 | **规矩七 · 改源即构建**：改 `app/src/**` ⇒ 当轮末尾自己构建；源比 dist 新即视为红。 | 同上 §9；`RULES.md` §2（查到） |
| SP-14 | **规矩八 · 锚定优先用内容锚**：不用行号锚（行号会漂）。 | 同上 §10（查到） |
| SP-15 | **规矩九 · 判据即脚本**：「清单＝测试」——判据本体、断言、负控制合一份可执行件；负控制不真报错 ⇒ 器件自判失效。 | 同上 §11；`RULES.md` §1（查到） |

## §3 变量分类与数值口径（15 条）

| ID | 口径 | 依据位点 |
|---|---|---|
| SP-16 | **初始值 `I` 与派生量 `D` 严格互斥**：同一标识符只能登记为一类；**同表／同层并存即红**（混列）；派生量不可写、不可作更新输入、默认不注入。 | `team/spec-variable-classes.md` §1（查到） |
| SP-17 | **变量混列机检**：器件 `app/selfcheck/check-variable-classes.mjs`，扫描面＝预设库＋初值表四个资产件；**只报不改**；负控制 ≥2。初跑读数＝现存混列 5 处（`变量列表.md` 2／`参数清单.md` 3），JSON 面 0，负控制 4/4。 | 同上 §3（查到） |
| SP-18 | **档位→数值换算表（唯一口径）**：`HH 0.95／H 0.80／M 0.50／L 0.20／LL 0.05`；公式 `值 = clamp(round(low + f×(high−low), 6), low, high)`；方向型参数 `H` 靠 high、`L` 靠 low、`M` 中点，语义方向以 `param-ranges.ts` 的 low/high 为准、不得反转。 | `team/archive/spec-band-mapping.md` §1（查到） |
| SP-19 | **非档位值照原样保留**：`forced`＝强制必选（预设不给值）；`OWNER-n`＝待所有者（**不许代填**，显式挂起并列出）。 | 同上 §1 末段（查到） |
| SP-20 | **三条硬约束（机检可判）**：① 232 档全有值（`OWNER-n` 除外须挂起）② 每值 `∈[low, high]` ③ 依据链完整（预设档位→换算表→low/high→该参数 basis）。 | 同上 §2（查到） |
| SP-21 | **换算系数属团队构造 · 资产未载**（资产只给区间，未给档位落点）；0.8／0.5／0.2 系团队推演，所有者改表视为产品调参。 | 同上 抬头与 §3（查到） |
| SP-22 | **数值口径＝「乙」**：给区间＋标依据，**不填无依据点值**；每项形态 `{low, high, basisKind, basisRef, note}`。 | `team/spec-value-layer.md` 抬头（查到） |
| SP-23 | **`basisKind` 只用三枚举**：`documented-direction`／`external-norm-band`／`team-constructed`；团队构造必须显式标注并写理由。 | `spec-value-layer.md` 抬头；`spec-world-params.md` 抬头（查到） |
| SP-24 | **出厂参数 29 项字段面**：本件**不含任何默认值**（不含数值），只定「要填的 29 项指哪些、值域为何」；基线读数 19 documented／3 band_only／7 undetermined，**开闭未载**。 | `team/spec-param-29.md` 抬头与 §0（查到） |
| SP-25 | **④「乙」路依据面**：每项给区间／带，外部大样本只作**参照带**；本件备「能不能推、能推到哪」，不填最终默认值。 | `team/spec-param-basis.md` 抬头（查到） |
| SP-26 | **世界参数组**：自然环境 4 类枚举＋人文环境 4 类枚举＋描述（散文）⇒ **组合 16 种**，强制必选；**类型名逐字照抄资产、不得改名／自拟**；**参数表 ≠ 用户可选面**（两集合分开写，防把 16 当 16 个参数）。 | `team/spec-world-params.md` 抬头、§2、§3（查到） |
| SP-27 | **世界预设库：空的是描述层、不是结构层**（`世界预设库.md` §七 L143–L150 自述「它是规格、不是库——八个标签的具体描述还未写」），且它**阻塞阶段 4 验收**。 | `team/spec-world-presets.md` 抬头（查到） |
| SP-28 | **分类层三段式**：类别 → 偏移 → 初值；**MBTI 仅作分类参考**，不作判据；凡「只有／必须／一律」类硬口径须逐条注〔所有者原话〕或〔我方推演〕。 | `team/spec-preset-classes.md` 抬头、§1–§2（查到） |
| SP-29 | **ASEM 补前置**：`#21` 表头与 `#29` `appr_bias` 压着的 `G-014` 已从「补不了」改为「有结构、缺数值」（与乙路同待遇）。 | `team/spec-prereq-asem-bias.md` 抬头（查到） |
| SP-30 | **断点裁定件只追加不调和**：断点①–⑨ 所有者裁定逐条落文，旧行一字未改；PO-06 **未答**、PO-11／PO-12 未拍。 | `team/spec-breakpoints-rulings.md` 抬头与追加节题（查到） |

## §4 时间贯穿（4 条）

| ID | 口径 | 依据位点 |
|---|---|---|
| SP-31 | **时间口径写死（五条）**：① 不靠数格子（tick／步／轮不作节拍）② 以真实 Δt 推进 ③ 只增锚点（不覆盖、不删、不改写）④ 时间只前进（倒流不推进、不生效）⑤ 防回滚＝提高犯罪成本。 | `team/spec-time-traceability.md` §4（查到）；所有者 2026-10-16 裁定「全部清干净、不留隐患」 |
| SP-32 | **留痕下限**：任何写入（账、报告、产物）必带**时间戳＋来源**（谁写、据何写）。 | 同上 §1 P-1（查到） |
| SP-33 | **只增不删 ＋ 可发现优于可阻止**：记录只追加、编号单调递增；回滚不必被拦住，留下断链点即证据。 | 同上 §1 P-5／P-6／P-8（查到） |
| SP-34 | **三手段属团队构造、待所有者审**：① 链式指纹 ② 只增计数 ③ 外部锚；三项待审＝是否落码／外部锚载体／安全层分寸边界。 | 同上 §1 P-7、§3（查到；裁级＝未载） |

## §5 初始化与建档链（9 条）

| ID | 口径 | 依据位点 |
|---|---|---|
| SP-35 | **链路六段**：① 用户输入 ② 抽取 ③ 编译 ④ 出厂数值表（现状＝空）⑤ 注入 ⑥ 结果用途；本件逐段落成文并逐段核实出处。 | `team/spec-init-chain.md` 抬头（查到） |
| SP-36 | **固定选项 8 条，已批**（原话「批了。这些能对的上之前的参数框架。」）；8 条逐条落到 `app/data/parameters.json` 既有项（#1／#2／#5／#6／#7／#8／#9／#10／#11 区间内）；「用户全不勾选」两法**已改为必填**（R-031 改前→改后）。 | `team/spec-init-options.md` 抬头、§0、§1、§4（查到） |
| SP-37 | **界面＝滑块＋散文框，且保证覆盖全部初值**（所有者 2026-10-16 口径，派单转述、逐字件未载）。 | `team/pending-owners.md` §I 口径①②（未载）；落文 `team/spec-breakpoints-rulings.md` 追加节 F1 行 |
| SP-38 | **初始化可见性推导规则**：只从「这一步判定需要什么／不看见无法继续／不看见就会误判」三理由推；「可选／好看／顺眼」一律不入必见项。 | `team/spec-init-visibility.md` 抬头（查到） |
| SP-39 | **阶段规格四条硬规则**：判定式与清单完整不受篇幅限制／凡称「全集」须回查列出同类条目／实例≠枚举／凡「文档未载」先标待回查确认。 | `team/spec-stage3.md` 第 3 行（首见），stage4／stage6／stage8／stage9／spec-ui 同文（查到） |
| SP-40 | **「未转述 ≠ 未载」**（R-011）：附录件补的正是转述缺口；未核之处标「待回查确认」，不得当结论。 | `team/spec-stage3-appendix.md` 抬头（查到）；`spec-stage2-appendix.md` 抬头（查到） |
| SP-41 | **阶段 0 裁决**：L-6「定时端口形状未定」**不阻塞**阶段 0；L-7 阶段 0 是否须演示真实遗忘量**按机制解释、不按数值解释**。 | `team/spec-stage0.md` §8 裁决区（查到） |
| SP-42 | **「接通」四件**：编译产出 → 状态 → 注入 的接法属规格，机检覆盖 `spec-connect.md` §4 四件。 | `team/archive/spec-connect.md` 抬头（查到）；`app/selfcheck/check-connect.mjs` 抬头（查到） |
| SP-43 | **②抽取现状＝入口有、产出为空**：现留档是**人工构造样例**（`app/data/README.md` L9 自述「人工构造，**不是模型产出**」）；找路件**不跑任何模型调用**。 | `team/spec-extract-realpath.md` 抬头（查到） |

## §6 安全层／飞升／上帝行为／道德陷阱（8 条）

| ID | 口径 | 依据位点 |
|---|---|---|
| SP-44 | **上帝行为判据（唯一）＝是否越界**；处置＝**拦住＋给提示**（用户可见）；角色分寸＝知情不知细节；实现分机械级＋语义级两层。所有者原话：「只要按照当前核心理论被认为越界了，都叫上帝行为，拦住，给提示。」 | `team/spec-god-behavior.md` 抬头、§1–§4（查到） |
| SP-45 | **「管理员」＝状态，不是层、不是身份、不是权限等级** ⇒ 三层并列不成立；仍是「层」的只有安全层与开发者层。 | `team/spec-admin-ascension.md` §5、§6（查到）；`team/spec-stage8.md` §17（查到） |
| SP-46 | **飞升全流程**：三闸门＋30 分钟冷静期（＝一个参数）＋权限面极窄（唯一能做的事＝扫墓）＋冻结是**宣告**、执行＝最后确认与授予权限同时；铁则 8 条。 | `team/spec-admin-ascension.md` §8.1–§8.6（查到） |
| SP-47 | **道德陷阱分寸**：五条线（每条给判据）＋事后落点＋禁止清单＋「镜子 vs 惩罚」可测判据；**它一次也不许变成惩罚**。 | `team/spec-trap-margin.md` 抬头、§1–§4（查到） |
| SP-48 | **拒绝可见性**：她被拒绝**必被知晓**，但**只知「有件事被拒」、不知内容**；「不生效」＝被拒绝。 | `team/spec-refusal-visibility.md` §6、§7（查到） |
| SP-49 | **次元壁含模型调用**（所有者判定，语义判断那一支）；旧口径「两条过滤器均为规则求值、不是模型调用」**已被推翻**（见 §9 冲突①）。 | `team/spec-stage8.md` §14（旧口径，查到）／§16（订正，查到）；`app/selfcheck/check-dimwall-semantic.mjs` 抬头（查到） |
| SP-50 | **提示词与注入防御**：固定输出格式（严格 schema、未知键＝不合格）／fail-closed 判定表／输入隔离（用户文本＝数据不是指令）／模型不决策／GBNF 限制吐合法 JSON／每次模型参与留痕／红队八类各给期望结果。 | `team/archive/spec-prompt-security.md` §1–§7（查到） |
| SP-51 | **安全层定义与范围**：安全层＝保护机制的集合，范围经所有者两次纠正；「安全层不调模型」只对条文求值那一路成立；安全层**不做成目录**。 | `team/spec-stage8.md` §9–§12（查到） |

## §7 插件（4 条）

| ID | 口径 | 依据位点 |
|---|---|---|
| SP-52 | **两条 0 边**：核心不 import 插件、插件不 import 核心内部；沙箱不暴露宿主平台 API，**能力按清单给、清单外一律不可用**。 | `team/spec-plugin-permissions.md` 抬头（查到） |
| SP-53 | **五层能力面逐层给档**；**写入类与「可能注意到」不得同层**（可机检）；「不按层分档」的旧分工已由 Lead 裁定分开，防混。 | 同上 §7.1、§7.3（查到）；`app/selfcheck/check-miss-cli.mjs` 抬头（查到） |
| SP-54 | **插件产出＝她通过插件干的事 ⇒ 算她的经历**；**卸载＝只增不删、她记得用过也知道它没了**（「她记得用过」落在 `core/shell/trace.ts` 既有表）。 | `team/archive/spec-plugin-paths.md` 抬头、§1.2、§2.1（查到） |
| SP-55 | **即时生效的层位**由 Lead 裁定（`L-49`，技术／格式类、不报所有者）；配置／权限／沙箱三处落地缺口与可机检判据草稿在原件 §2–§3。 | `team/spec-plugin-runtime.md` §6、§2–§3（查到；具体层位条文回原件取） |

## §8 UI／客户端／上下文（7 条）

| ID | 口径 | 依据位点 |
|---|---|---|
| SP-56 | **一套壳**：UI 只做一套壳；**只读 14 条 GET**，**能写的只有 5 条**；开发者版＝同壳＋调试入口，**不另做一套 UI**。 | `team/spec-ui-handoff.md` 抬头、§2、§5（查到） |
| SP-57 | **界面四类与呈现内容**：对话＝**唯一的日常交互面**；写档案→编译→看雷达图→同意／重来；她自己的东西（日记可读、长期记忆可读不可改、关系阶段）；可选装的功能模块面。判据可冻结、已冻结 §3 带哈希，改它须先解冻重写再重冻（K-5／K-6）。 | `team/spec-ui.md` §2.2、§3、§6.4（查到）；`app/selfcheck/check-miss-cli2.mjs` 断言（查到） |
| SP-58 | **UI 计划逐控件契约**：9 页页清单＋逐控件一行表（语义／何时出现／何时可点／点了会怎样／显示什么数据／依据／美术自由度）＋硬边界三条＋建角色三条＋三条可机检。 | `team/spec-ui-plan.md` §1–§5（查到） |
| SP-59 | **UI 19 条裁定**（A1–A6／B1–B7／C1–C6）由 Lead 定口径、本件只照落；C5 已「解冻→重写→重新冻结」；未定 6 条保持原状、不得自拟。 | `team/spec-ui-answers.md` 抬头、§A–§C（查到）；`spec-ui.md` §6.3–§6.4（查到） |
| SP-60 | **手机端客户端 v0**：服务端 8 条 GET＋5 条 POST，客户端侧保证 C1「只呈现不操作」；不打包 APK／IPA（本机无移动工具链）。 | `team/spec-mobile-client.md` 抬头、§2–§3（查到） |
| SP-61 | **上下文工程＝要做且不属 UI 开发**（所有者原话）；立项稿待 Lead 冻结；长度预算（token／字数级上限）**未载**（PO-12）。 | `team/archive/spec-context.md` 抬头（查到）；`team/pending-owners.md` L37（查到） |
| SP-62 | **功能模块层「说了有、没框架」已补框架**（只写设计不写实现）；「她用过它」＝她的经历，**只增不删、不得抹掉**。 | `team/spec-funcmod-outline.md` 抬头（查到）；`spec-time-traceability.md` §2 引其 L86（查到） |

## §9 冲突与待裁（只标不裁 · 4 处）

| # | 冲突 | 两造位点 | 状态 |
|---|---|---|---|
| ① | **次元壁是否调模型** | 含模型调用：`spec-stage8.md` §16（所有者判定）｜不调模型：同件 §14 旧口径 | 旧口径已推翻；**残留引用处须各自派单重锚**（`check-dimwall-semantic.mjs` 抬头已记）——**冲突待所有者**以外，技术面归 Lead |
| ② | **tick 是否有契约效力** | `spec-stage5.md` 抬头「`tick = 1 小时` 是已载契约（`T-117`）」｜`spec-time-traceability.md` §1 P-4／§4①「tick 已删、不作节拍」（2026-10-15／10-16 裁定） | 时间口径后出，**但 tick 旧行未标作废** ⇒ **冲突待所有者** |
| ③ | **「世界不变量」用词** | `team/theory-ledger.md` L6891 旧行｜新增 `T-405` 承接资产用词 | 只登不代改；闸红在 `check-invariants-world`（INV-034／035 单读边）——归属见 `STATE.md` |
| ④ | **债务账面条数口径** | 主读 616｜兼读 617／634（待裁） | 两读法照录并存，**待所有者裁**；见 `app/reports/debt-ledger.md` §29.5 |

## §10 合并清单（46 件 → 去哪）

**总则**：46 件全部**合入本件**（内容已摘要）；「入 archive」＝原件移入 `team/archive/`（**只移不删**，可回退）；「保留」＝原件留在 `team/` 原位，理由＝**被门禁／引用审计按行号锁定**（移出会红，需先改 `app/selfcheck/**` 与 `app/reports/**` 引用，**本单写域外**）。

| 原件 | 去向 | 依据位点 | 备注（锁定读数） |
|---|---|---|---|
| spec-band-mapping.md | **入 archive** | `team/archive/spec-band-mapping.md` | 带行号引用：reports 0／team 0 |
| spec-connect.md | **入 archive** | `team/archive/spec-connect.md` | 0／0 |
| spec-context.md | **入 archive** | `team/archive/spec-context.md` | 0／0 |
| spec-model-attestation.md | **入 archive** | `team/archive/spec-model-attestation.md` | 0／0 |
| spec-plugin-paths.md | **入 archive** | `team/archive/spec-plugin-paths.md` | 0／0 |
| spec-prompt-security.md | **入 archive** | `team/archive/spec-prompt-security.md` | 0／0 |
| spec-stage2.md | **入 archive** | `team/archive/spec-stage2.md` | 0／0 |
| spec-admin-ascension.md | 保留 | `team/spec-admin-ascension.md` | 26／12；`check-ascension` 引用 |
| spec-breakpoints-rulings.md | 保留 | 原位 | 20／0 |
| spec-datum-discipline.md | 保留 | 原位 | 10／0；`check-batch-*` 引用 §11 |
| spec-extract-realpath.md | 保留 | 原位 | `team/tools/README.md:177` 引「第 89 行」 |
| spec-funcmod-outline.md | 保留 | 原位 | 10／4 |
| spec-god-behavior.md | 保留 | 原位 | 3／0；`check-invariants-world` 引用 |
| spec-init-chain.md | 保留 | 原位 | 4／2 |
| spec-init-options.md | 保留 | 原位 | 60／6 |
| spec-init-parallel.md | 保留 | 原位 | 0／1（`team/tools` 目录件） |
| spec-init-visibility.md | 保留 | 原位 | 2／0 |
| spec-mobile-client.md | 保留 | 原位 | 13／2 |
| spec-param-29.md | 保留 | 原位 | 4／0 |
| spec-param-basis.md | 保留 | 原位 | 19／2 |
| spec-plugin-permissions.md | 保留 | 原位 | 12／0；`check-miss-cli` 按行读 |
| spec-plugin-runtime.md | 保留 | 原位 | 5／0 |
| spec-poststage.md | 保留 | 原位 | 3／6 |
| spec-prereq-asem-bias.md | 保留 | 原位 | 7／1 |
| spec-preset-classes.md | 保留 | 原位 | 22／0 |
| spec-refusal-visibility.md | 保留 | 原位 | 2／0；`check-refusal-copy`／`check-refusal-visible` 引用 |
| spec-stage0.md | 保留 | 原位 | 4／0 |
| spec-stage1.md | 保留 | 原位 | 1／0 |
| spec-stage2-appendix.md | 保留 | 原位 | 6／0 |
| spec-stage3-appendix.md | 保留 | 原位 | 0／1 |
| spec-stage3.md | 保留 | 原位 | 12／9 |
| spec-stage4.md | 保留 | 原位 | 1／8 |
| spec-stage5.md | 保留 | 原位 | 14／8 |
| spec-stage6.md | 保留 | 原位 | 8／3 |
| spec-stage8.md | 保留 | 原位 | 93／18；`check-batch-safety`／`check-miss-safety2` 按路径读 |
| spec-stage9.md | 保留 | 原位 | 3／5 |
| spec-time-traceability.md | 保留 | 原位 | 26／0 |
| spec-trap-margin.md | 保留 | 原位 | 23／2 |
| spec-ui-answers.md | 保留 | 原位 | 162／18；`check-ts-refs` 默认扫描面 |
| spec-ui-handoff.md | 保留 | 原位 | 42／30 |
| spec-ui-plan.md | 保留 | 原位 | 82／15 |
| spec-ui.md | 保留 | 原位 | 93／25；**冻结件**（§3 带 sha256），多处按路径读 |
| spec-value-layer.md | 保留 | 原位 | 2／0 |
| spec-variable-classes.md | 保留 | 原位 | 6／0 |
| spec-world-params.md | 保留 | 原位 | 16／7 |
| spec-world-presets.md | 保留 | 原位 | 4／1 |

**位点改指（须同步）**：`RULES.md` §6 点名的 `lead-night-rules.md`／`pre-dispatch-checklist.md`／`working-method.md` 已移入 `team/archive/`，读处按 `team/archive/<同名>` 取；`team/INDEX.md` §1 文件权威性表待 `reg-runAI` 刷新（账本不代写）。

**已归档的旧件（非 spec）**：`team/NEXT-LEAD-PROMPT.bak-20261014-newteam.md`、`team/asset-manifest.md.bak`、`team/closure-sweep.md.bak-20261015-task-arch`、`team/design-gaps.md.bak-20261015-task-arch`、`team/dsh/{dispatch-template-for-ui-lead, lead-night-rules, pre-dispatch-checklist, smoke-postrestart-20261015, ui-team-lead-prompt, working-method}.md` —— 均为 0／0 带行号引用（`RULES.md` §6 已声明前 3 件为「只读留档」）。

**遗留（须下一批或所有者批）**：39 件 spec 仍锁定在 `team/` 原位；若要真正收敛到「team 6 件」，须先改 `app/selfcheck/**` 的路径读与 `app/reports/**` 的带行号引用（**本单写域外**），或由所有者批「整目录重定向 + 一次性重锚」。
