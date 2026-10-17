# impl-miss-mem7 —— 记忆侧「未见」第七组三条结构实现（`miss-mem7`）

- 单号：`miss-mem7`（swarm run「修覆盖相冲＋重验＋8 条待拍一页＋未见四组＋重建＋入账（9 单）」）；执行：dev-core。
- 写域（派单指定）：`app/src/core/memory/**`、`app/selfcheck/check-miss-mem7.mjs`、本文件、`_tmp/miss-mem7/**`。
  本单**自己写**的文件＝§0-2 表内 4 件（`index.ts` 为纯追加导出）；`app/dist/**` 的说明见 §0-3。
- 依据件（**只读**）：资产 `记忆系统.md` L216／L227–229／L231–245；`app/reports/design-code-memory.md`（表行）；
  `app/reports/design-code-pending-master.md` MEM 片 L64–66；`app/reports/coverage-progress.md`（已落 36 条的锚）；
  `app/src/core/memory/{schema.ts,memory-kind.ts,oblivion.ts,library.ts}`（**只读**，一行未改）。
- 选条口径（**本单自定，非所有者口径**）：态＝**未见**（MEM 片落点栏 `/`）∧ 落点在 `core/memory/**` ∧
  **与历批不重复**（§0-1 先查后写）∧ **不改判据松紧**（只**加**拒收，不放宽）。
- **口径来源逐条标注**（派单全批约束第 3 条）：三条都标了「**我方推演**」——即「该落点由本单选定」这一判断
  **不是所有者原话**；各条所引的**资产原样句**属所有者原话（§1 逐行给出）。
- 数值纪律（R9）：**三个新件里新增的数值常量＝0 个**（`grep -nE "[0-9]"` 只命中形参名与资产行号 L216 这类行号标注）；
  三值 `普通／重要／核心` 与两轴刻线**一律照抄资产或由调用方传入**，未载者**不代拟**（§4）。
- 绑定的 Node：`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`（下称 `$n`，实测 v24.21.0）。
  本工作区**不是 git 仓库**（无 diff／commit 可采）。

## 0-1 · 重复性核对（先查后写）

| 历批／同批件 | 已落 | 本单是否碰 |
|---|---|---|
| `impl-miss-mem.md` | 四触发／再巩固／注入 ≤3 条 | 否 |
| `impl-miss-mem2.md` | `mem_weight`／`mem_mood`／竞争抑制／遗忘度模糊态 | 否（A 条只做**巩固级别字段本身**，不碰 60／20 点值） |
| `impl-miss-mem3.md` | 九字段表 `schema.ts`／写入流水线／遗忘度上升 | **C 条消费 `schema.ts`（只读）**；`schema.ts` **一行未改** |
| `impl-miss-mem4.md` | 睡眠巩固／主动遗忘／记忆→评价注入 | 否 |
| `impl-miss-mem5.md` | 巩固三触发／核心记忆表／成长值 | 否（A 条与「三级门槛点值」无交集） |
| `impl-mem-emo-partial2.md` | 扩散激活／检索概率 sigmoid | 否（B 条不碰概率式，只判「两轴独立」） |
| `check-miss-mem{,2,3,4,5}.mjs` | 五件机检 | 本单新增第六件（**只读**，见 §2 声明） |

机检：新增三件名与全部新导出名（`requireConsolidationLevel`／`separateActivationAndClarity`／
`judgeIndependentAxiom`／`requireFragmentFields` 等 12 名）在 `app/src/**`（本单 4 件外）与 `app/reports/**`（本件外）
`grep -rl` **各 0 命中**。

## 0-2 · 交付物与指纹（`sha256_16`）

| 文件 | 行数（`wc -l`） | 字节 | sha256_16 |
|---|---|---|---|
| `app/src/core/memory/consolidation-level.ts`（新·A） | 37 | 2294 | `7230d5e2150f773c` |
| `app/src/core/memory/activation-clarity.ts`（新·B） | 90 | 4690 | `dde7cb9e45df9775` |
| `app/src/core/memory/field-contract.ts`（新·C） | 53 | 3051 | `d19db6fb7b5f89b4` |
| `app/src/core/memory/index.ts`（改：＋13 行纯追加导出） | 164 | 5878 | `2511a5a21575abe3` |
| `app/selfcheck/check-miss-mem7.mjs`（新） | 111 | 9605 | `bb4357be421673a8` |

指纹计法原样：`$n -e "const{readFileSync}=require('fs'),{createHash}=require('crypto');const b=readFileSync(process.argv[1]);console.log(b.length+'B '+createHash('sha256').update(b).digest('hex').slice(0,16))" <文件>`。
行数口径＝**`wc -l`**（沿用 `verify-miss-batch8.md` §3 偏差 2 的口径）。
⚠️ 本文件上表**自指不可闭合**（回填本行即改本件）⇒ 终值以交付时**核对方自算**为准。
⚠️ **B 件 90 行，超出派单「≤60 行」**（如实申报，不解释成合规）：A 37 行、C 53 行、机检 111 行在限内；
B 件为「两轴判定 ＋ 独立 axiom 判定 ＋ 4 条声明常量」合一件所必需，**是否必须拆件由核验方判**（§4 O-F）。

## 0-3 · `app/dist/**`（如实申报，不判性质）

派单证据合同要求本单**自己实跑**统一构建命令（§3 第 1 行）⇒ `tsc` 已把三个新源件产物写进
`app/dist/core/memory/{consolidation-level,activation-clarity,field-contract}.{js,d.ts,js.map}`
（**非手改、未新建任何目录、未复制任何产物**）。派单另有「新增源文件**不得自建 dist**（由 `rebuild-gate8` 统一重建）」一条；
本单**不声明**上面这次构建「不违反」该条——**是否算越界由核验方判**（§4 O-E）。
读数（只读，不判性质）：`check-dist-sync` 由**红转绿**（**本单与并行单的构建都可能贡献**，本单**不认领**该读数）。

## 1 · 三条（每条：资产行号＋原样句 ⇒ 改前 ⇒ 改后 ⇒ 判据）

### A · **巩固级别只有三值：普通／重要／核心**（资产 L216，属 L204–216 字段表）

- 出处原样句：L216「| **巩固级别** | 普通 / 重要 / 核心 |」；L203「每条记忆以**记忆碎片**(Memory Fragment)形式存储:」。
- 改前：字段名**只有** `schema.ts:50` 的**表行登记**（字段名＋说明列原文）；
  `grep -rn "巩固级别|consolidationLevel" app/src` ⇒ 仅 `schema.ts` 3 处登记/注释 ⇒ **无运行期值域校验**
  ⇒ 第四值可静默塞进去（与 `memory-kind.ts` 已堵的「类型只有三值」**不对称**）。
- 改后（`consolidation-level.ts`）：`requireConsolidationLevel(v)` —— `undefined` **原样返回**（缺字段不许顶成「普通」）、
  三值之一原样返回、其余（含 `重要的`／`core`／空串／`普通 `）⇒ **抛错**并**把收到的值写进理由**。
  **不是写入口**：不写库、不建映射（60／20 点值属 `参数清单.md:282`，消费者在 `core/numeric/forgetting.ts`，**不在本单写域**）。
- 判据（机检 A1／A2）：三值名单**字面等于**资产三项且顺序一致（**实读比对**）；桩 A1n（少一值的名单）在同一条判据下**不过**。

### B · **激活值与遗忘度不是冗余（必须独立）**（资产 L231–245，节标题 §3.1）

- 出处原样句：L237「| **激活值** | **可及性** | **能不能被检索到** |」；L238「| **遗忘度** | **清晰度** | 检索到的时候**有多清楚** |」；
  L240「一个高激活、高遗忘度的记忆是**真实存在的体验**:」；L242「**"我记得有这件事,但细节想不起来了。"**」；
  L244「所以两者必须独立——」；L245「**激活值决定进不进上下文,遗忘度决定进去之后是完整的还是模糊的。**」
- 改前：两个量**各自**有落点（`activation.ts`／`oblivion.ts`），但 L244「必须独立」这条**约束**无落点 ——
  调用方可以把两个量**折叠成一个标量**，或让「清晰度」去 gate「可及性」，**代码不报错**。
- 改后（`activation-clarity.ts`）：`separateActivationAndClarity(sample, high)` —— 两轴**各判各的**，
  高激活＋高遗忘度 ⇒ `rememberButBlurry`（**L242 那一格是真实体验，不是矛盾**）；`high` 缺席 ⇒ `undetermined`（**不按 0 顶**）；
  读数非有限数 ⇒ **抛错**；`judgeIndependentAxiom(folded)` —— `undefined` ⇒ 判过（**缺 ＝ 没有折叠**）、
  有限单标量 ⇒ **不判过**、非有限 ⇒ **抛错**。
  **不是写入口**：本函数**不引入**「模糊／不进常规检索」判据（清晰度**不** gate 可及性，机检 B2 逐字验明）。
- 判据（机检 B1／B2／B3）：四象限分开报；桩 B1n（只吐单轴／恒 false）在同一条判据下**不过**。

### C · **字段在场（存储侧／输入侧分列 ＋ 重要性必须进入记忆）**（资产 L227–229）

- 出处原样句：L227「**一个在存储侧,一个在输入侧。**」；L228「原设计只写了情感强度,**重要性从未进入记忆**——」；
  L229「而它恰恰是"值不值得记"的判据。**现在补上。**」；L211「**重要性** ｜ `appr_importance`——**对关系有多重**(见下)」。
- 改前：`schema.ts` 落了**字段名表**（实读 10 行）＋ `FIELD_PROVENANCES`（两字段侧别），
  但「一条**实际**碎片在写入时必须携带哪些字段」这个**在场判据**无落点 —— 现有 `writeMemory`（`library.ts` L31–59）
  把 `memoryType／importance／associationTags` 一律设为**可选**（其 L28–29 自注「『写入必须给类型/重要性』**尚未强制**（未决项）」）。
- 改后（`field-contract.ts`）：`requireFragmentFields(fields)` —— 字段名走 `fieldRowOf`（**表外 ⇒ 抛错**）、
  重复名 ⇒ **抛错**、缺者进 `missing`（**如实列名，不补默认值**），并随产出报依据声明
  （含「一个在存储侧,一个在输入侧」与「重要性必须进入记忆」）。
  **不是写入口**：只判、不写库、不改 `writeMemory` 签名（其「尚未强制」状态**本单不动**，见 §4 O-B）。
- 判据（机检 C1／C2）：名单**同源** `schema.ts`（机检实读其表 10 行，**不另抄一份**）；桩 C1n（只写一个字段名）在同一条判据下**不过**。

**未新增写入口**：三条都**不写记忆库**——A 只判值域、B 只判两轴关系、C 只判字段在场。
读数（只读解析，**不判性质**）：`app/src/adapters/ui-api.ts:100` 的 `WRITE_ACTIONS` 恰 **5** 条
（`POST /init/archive`／`/init/compile`／`/init/confirm`／`/init/restart`／`/turn`）；本单**未改**该文件。

## 2 · 断言与负控制（≥2）

`app/selfcheck/check-miss-mem7.mjs`：**8 条断言**（A 2／B 3／C 3）· **负控制 6 条**（A1n／B1n／B2n／C1n／C2n／C3n）。
负控制口径：**另写同形状桩**，用**同一条判据**对桩求值 ⇒ 桩必须**不被判过**。

⚠️ **本件检什么、不检什么**（如实申报，不含「等价／无损失」一类断言）：本件读三个新源件的**源码文本**
（常量取值、拒收分支的比较式、引用行号与资产原文逐字对齐、C 条名单与 `schema.ts` 的同源性），**不 import 任何模块**
⇒ **运行期行为不由本件证明**（理由见 §4 O-A）。运行期读数见 §3 第 2 行（`_tmp` 自查件，**非**总闸件）。

| 负控制桩 | 注入的坏东西 | 读数（本单实跑） |
|---|---|---|
| A1n | 三值名单少一项（`['普通','重要']`） | 桩三值＝2 项 ≠ 真 3 项 ⇒ 同判据**不过** |
| B1n | 两轴折成一格（`rememberButBlurry` 恒 false） | 桩与真判据不符 ⇒ **不过**（真实现里该判据在源码在场） |
| B2n | 函数体里塞「模糊／不进常规检索」式 gate | 真函数体**含此类判据＝false** ⇒ 桩式会被判不过 |
| C1n | 只写一个字段名（不当成九字段名单） | 桩 1 项 ≠ `schema.ts` 实读 10 行 ⇒ **不过** |
| C2n | 字段名重复／表外字段名（`情绪标签`） | 两条分支各自走 `throw`（机检按分支文本＋运行期另验，见 §3 第 2 行） |
| C3n | 少登记一批行号（文件头引用不全） | 文件头行号登记不全 ⇒ **不过** |

## 3 · 回归读数（本单实跑；原始输出 `_tmp/miss-mem7/{check,exec-test,check-all}.log`）

| # | 命令（cwd＝工作区根） | 退出码 | 尾部（原文） |
|---|---|---|---|
| 1 | `$n app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json` | **0** | （无输出） |
| 2 | `$n app/selfcheck/check-miss-mem7.mjs` | **0** | `[check-miss-mem7] 断言 8 条 · 负控制 6 条 · FAIL 0 · 全过` |
| 3 | `$n _tmp/miss-mem7/exec-test.mjs`（**运行期**，从 `app/dist` 导入三条实现） | **0** | `[exec-test miss-mem7] 断言 7 条 · FAIL 0 · 全过` |
| 4 | `$n app/selfcheck/check-all.mjs` | **0** | `[check-all] {"total":111,"passed":93,"failed":0,"skipped":18,"exit":0,"failures":[]…}` |
| 5 | `$n app/selfcheck/check-all.mjs --filter miss-mem7` | **0** | `{"total":111,"passed":1,"failed":0,"skipped":110,…}` ⇒ 本件**真被总闸执行**、不在 `skipList` |
| 6 | `$n app/selfcheck/check-dist-sync.mjs` | **0** | `[dist-sync] 源 .ts=257;dist .js=257;.d.ts=257;.js.map=257` / `PASS —— 一一对应=true` |
| 7 | `$n app/selfcheck/check-citations.mjs` | **0** | `CITATIONS total=1302 exact=524 lineoff=483 textmismatch=0 undecided=295` |

- 派单所载总闸基准（本单开始时实跑）＝**108 项／88 过／2 失败**（`check-dist-sync`／`check-miss-safety6`）；
  本次读数＝**111 项／93 过／0 失败／18 跳过**。**＋3 项／＋3 过／0 失败**。
  这 3 项里**只有 1 项**是本单的（`check-miss-mem7.mjs`，命令 5 已单独证明其被执行）；`check-dist-sync` 的转绿与
  `check-miss-safety6` 的红转绿都**可能**来自**并行单**（`rebuild-gate8` 之外的兄弟单／本单构建），
  **本单不认领这两条读数、也不替其定性**。
- 命令 2／3 都是在**最后一次改动之后**跑的；本单**没有**为了跳过去改任何断言，**没有**放宽任何既有判据。

## 4 · 未决项（**本单不替所有者裁**）

- **O-A**（全单）：机检件的**分辨力**「沙盒注入即红」由核验方另建仪器判；本件**只**做只读静态判据，
  运行期读数来自 `_tmp/miss-mem7/exec-test.mjs`（**非**总闸件、**不属** `app/selfcheck/**`）⇒ 该读数的**证据等级由核验方判**。
- **O-B**（C 条）：`writeMemory` 的「类型／重要性**尚未强制**」状态**本单不动**（`library.ts` 属阶段 5 既有口径，
  强制＝改既有写路径签名 ⇒ 会动既有调用方 `cli/stage5.ts`／`core/plugin/host.ts`，**不在本单写域**）。
- **O-C**（A 条）：「巩固级别 → 上限点数」的映射与**三级门槛的运行时写点**不在本单；
  本单只补**字段值域**，不碰 `core/numeric/forgetting.ts` 的 `cap`。
- **O-D**（B 条）：两轴**刻线的数值**文档未载（L235–238 只给两列文字）⇒ 由调用方传入，缺则 `undetermined`；
  **本单不给刻线值**。另：「折叠」的**判据形式**（谁是合法消费者）由核验方／所有者裁。
- **O-E**（§0-3）：本单跑过一次统一构建命令（证据合同要求）⇒ `app/dist/**` 出现本单三件的产物；
  与派单「由 `rebuild-gate8` 统一重建」是否冲突，**由核验方判**。
- **O-F**（§0-2）：`activation-clarity.ts` **90 行 > 派单「≤60 行」**；是否必须拆成两件**由核验方判**。
- **O-G**（C 条）：「九字段 vs 实读 10 行」的计数口径（`schema.ts` 文件头已自注）**沿用**，本单**不重裁**。
- **O-H**（C 条）：`MemoryEntry` 的**实际字段与九字段名单的对应**（如「类型」↔ `memoryType`）**本单不落映射**。
- **未自证项**：本单**不写**「无损失／无影响／等价／不影响别处」一类断言；账本（`coverage-progress.md`）
  按派单**不由本单写**；`app/src/core/memory/index.ts` 的**纯追加导出**是否影响别处**不由本单判**。
