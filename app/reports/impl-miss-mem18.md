# impl-miss-mem18 —— 记忆侧「未见」第十八组两条结构实现（`miss-mem18`）

- 单号：`miss-mem18`（swarm run「轮次台账落盘＋修 C 类第4条3处缺陷＋未见记忆2条（配核验）＋重建＋按结果入账」）；执行：dev-core。
- 写域（派单指定）：`app/src/core/memory/**`、`app/selfcheck/check-miss-mem18.mjs`、本文件、`_tmp/miss-mem18/**`。写域外**一行未改**。
- 依据件（**只读**）：资产 `记忆系统.md` L143–L148／L277–L279（资产实跑 748 行）；历批 `impl-miss-mem{,2,…,17}.md`（重复性核对）。
- 选条口径（**本单自定，非所有者口径**）：态＝未见 ∧ 落点在 `core/memory/**` ∧ 与历批 17 组不重复 ∧ **不需取值**（资产未载处只拒收／抛错，不代拟）。
- 数值纪律（R9）：两个新源件里**新增数值常量＝0 个**（`143/145/147/148/277/278/279` 都是**资产行号**；文本内无阈值、比例、样本量、默认值）。
- 绑定的 Node：`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`（下称 `$n`）。本工作区**不是 git 仓库**（无 diff／commit 可采）。

## 0-1 · 重复性核对（先查后写；改前实测）

改前实查（`grep -rn <词> app/src --include='*.ts'`，剔除本单三件后复算）：`随机性` ⇒ 0；`更像人` ⇒ 0；
`跨模块的输入边` ⇒ 0；`总览矩阵` ⇒ 0；`内部通路` ⇒ **1**（`core/memory/core-memory-table.ts:5` 的**引文行**，
只引 L143 的标题句与 L146 的表，不登记「不是跨模块的输入边／矩阵不加格子」）。

| 既有件 | 它已登记的部分 | 本单是否与之重复 |
|---|---|---|
| `retrieval-noise.ts`（mem9 B） | L725–L730「`s` 偏大」的**取舍方向**与固化反例（`s=0` 退化） | 不重复：本单 A 是 §4.3 L277–L279 的**两端语义**（小＝精确／大＝模糊更像人／只决定随机性），不碰取舍方向，也不取量值 |
| `library.ts`／`activation.ts` | L267–L275 的 `P(A)` 式、阈值 `τ`、「激活值超阈值才被检索」 | 不重复：本单 A 只登记 `s` 与 `τ` **是两个量**（拒收混同），不重写概率式 |
| `interface-position.ts`（mem15 A） | L137–L141 三行表（上游／下游／需要模型） | 不重复：本单 B 在**表之后**的「内部通路」注（L143–L148） |
| `core-memory-table.ts`（mem5 B） | L145·L476–L478·L725–L740 的核心记忆表与两次读（`CORE_MEMORY_READ_REASONS`） | 不重复：本单 B 判的是**归属**（内部通路／不是跨模块输入边／矩阵不加格子），不重述表内容与两次读 |
| `model-writeback-paths.ts`（mem16 A） | L150–L156「§5.12 六条 vs 第七条」写回路径对账 | 不重复：本单 B 边界外声明**不登记**该段 |

## 0-2 · 交付物与指纹（`sha256_16`）

| 文件 | 行数 | 字节 | sha256_16 |
|---|---|---|---|
| `app/src/core/memory/retrieval-noise-ends.ts`（**新增**·A） | 60 | 3465 | `687c239030b36d32` |
| `app/src/core/memory/internal-path-not-cross-edge.ts`（**新增**·B） | 60 | 3764 | `1ffd81be438b70cf` |
| `app/src/core/memory/index.ts`（**改：＋4 行纯追加导出**，无删改；391→395 行） | 395 | 14237 | `94842379c2e3437c` |
| `app/selfcheck/check-miss-mem18.mjs`（**新增**） | 51 | 5028 | `26e0e22fb85d3c7a` |
| `_tmp/miss-mem18/exec-test.mjs`（**新增**·运行期抽检，非交付件） | 27 | 3226 | — |

- 两件源件＋机检件**均在派单「≤60 行」之内**（60／60／51）。
- 指纹计法：`$n -e "…createHash('sha256').update(b).digest('hex').slice(0,16)"`（同 mem17）。
- **改前落坑并已修**：首版 `index.ts` 追加 15 行导出后 406 行 ⇒ `check-code-health` ①「单文件 ≤400 行」**FAIL**；
  已改为 4 行纯追加（395 行），**未改例外表、未放宽判据**（见 §3 第 6 行读数）。

## 1 · 两条（每条：资产行号＋原样句 ⇒ 改前 ⇒ 改后 ⇒ 判据）

**A · §4.3 检索概率里噪声参数 `s` 的两端语义（资产 L277–L279）**

- 出处原样句：L277「> **噪声参数 `s` 是有意义的设计位点**:它决定检索的**随机性**。」；
  L278「> `s` 小 → 精确,总是检索到最强的那条;」；L279「> `s` 大 → 模糊,弱一些的记忆也有机会浮现——**更像人**。」
- 改前：`随机性`／`更像人` 在 `app/src` **0 命中**（`retrieval-noise.ts` 只落 §11.2 的「偏大」取舍）⇒ 两端可以互换
  （把「`s` 小」说成模糊、「`s` 大」说成精确），或把 `s` 与阈值 `τ` 当成同一件事，**代码不报错**。
- 改后（`retrieval-noise-ends.ts`）：`NOISE_IS_DESIGN_POINT`／`NOISE_SMALL_END`／`NOISE_LARGE_END`
  ＋ `requireNoiseEndSemantics`（自造第三端 ⇒ **抛错**；串端[效果与端不对应] ⇒ **抛错**；与 `τ` 混同 ⇒ **抛错**；
  声称 `s` 量值已载 ⇒ **抛错**）。**不是写入口**：只判不写、不取 `s` 的量值。
- 边界：`s` 的**量值／下限文档未载**（L725 只写「偏大」）⇒ 不设默认、不判「多大算大」；概率式与 `τ` 不重写。
- 判据（机检 A1／A2）：三处原样＋四道拒收分支；桩 A1n（「`s` 小 → 精确」改成「`s` 小 → 模糊」）在同一判据下**不过**。

**B · §一·五 内部通路：核心记忆表是本模块自己的表，不是跨模块输入边（资产 L143–L148）**

- 出处原样句：L143「> ### 内部通路:核心记忆表是本模块**自己的**一张表」；L145「> §九·五 那条新机制**两端都在本模块内**:」；
  L147「> 它**不是一条跨模块的输入边**,所以 §5.0 的总览矩阵里不需要新格子——」；L148「> 但**"读核心记忆"这一步必须登记**(见 §8.3)。」
- 改前：`跨模块的输入边`／`总览矩阵` 在 `app/src` **0 命中**（`core-memory-table.ts` 只引 L143 的标题句与 L146 的表）
  ⇒ 「核心记忆表 → 成长值 → 实际底色」这条**内部**通路可被申报成新的跨模块输入边（总览矩阵加格子），
  也可以不登记「读核心记忆」，**代码不报错**。
- 改后（`internal-path-not-cross-edge.ts`）：`MEMORY_TABLE_IS_OWN`／`GROWTH_BOTH_ENDS_INSIDE`／`NOT_CROSS_MODULE_INPUT_EDGE`／
  `READ_CORE_MEMORY_MUST_BE_REGISTERED` ＋ `requireInternalPath`（申报跨模块的表 ⇒ **抛错**；申报新增跨模块输入边 ⇒ **抛错**；
  要求在总览矩阵加格子 ⇒ **抛错**；不登记「读核心记忆」⇒ **抛错**）。**不是写入口**：只判不写。
- 边界：L142 时基行**不登记**（裁定见 `time-ruling-block.ts`）；L150–L156「六条 vs 第七条」属 `model-writeback-paths.ts`，不重述。
- 判据（机检 B1／B2）：四处原样＋四道拒收分支；桩 B1n（「不是一条跨模块的输入边」→「是一条跨模块的输入边」）在同一判据下**不过**。

**未新增写入口（只读读数）**：`check-code-health` ⑥ `写入口恰 5 条 — 条数=5`（清单仍为 `POST /init/archive|compile|confirm|restart|/turn`）；
本单未改 `app/src/adapters/ui-api.ts`，也未放宽任何既有判据。

## 2 · 断言与负控制（2 条）

`app/selfcheck/check-miss-mem18.mjs`：**5 条断言** · **负控制 2 条**（A2／B2，与 A1／B1 **共用同一条判据**）。
负控制口径：脚本内另取**同形状桩**（源码文本变体，`replaceAll` 改写），用**同一条判据**对桩求值 ⇒ 桩必须**不被判过**。
本件只读两个新源件的**源码文本**（原样句、拒收分支在场、引用行号与资产原文双向对齐），**不 import 任何模块**
⇒ 运行期行为不由本件证明（运行期另由 `_tmp/miss-mem18/exec-test.mjs` 抽检，直接 import `app/dist`，见 §3 第 3 行）。

## 3 · 回归读数（本单实跑；命令与退出码，cwd＝工作区根）

| # | 命令 | 退出码 | 尾部（原文） |
|---|---|---|---|
| 1 | `$n app/selfcheck/check-miss-mem18.mjs` | **0** | `[check-miss-mem18] 断言 5 条 · 负控制 2 条 · FAIL 0 · 全过` |
| 2 | `$n app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json` | **0** | （无输出；产物落 `app/dist/**`，含本单两件） |
| 3 | `$n _tmp/miss-mem18/exec-test.mjs`（运行期抽检） | **0** | `[exec-test] 11 条 · FAIL 0`（A/B 正例不抛＋负例真抛） |
| 4 | `$n app/selfcheck/check-source-newer-than-dist.mjs` | **0** | `[src-newer] 源 .ts=368；stale=0；missing=0` ⇒ `PASS` |
| 5 | `$n app/selfcheck/check-dist-sync.mjs` | **0** | `[dist-sync] 源 .ts=368;dist .js=368;.d.ts=368;.js.map=368` ⇒ `PASS —— 一一对应=true` |
| 6 | `$n app/selfcheck/check-code-health.mjs` | **0** | `① 单文件 ≤ 400 行 … 越线=[]`／`⑥ 写入口恰 5 条 — 条数=5`；六项全 PASS |
| 7 | `$n app/selfcheck/check-all.mjs --filter miss-mem18` | **0** | `{"total":170,"passed":1,"failed":0,"skipped":169,"exit":0,…}` ⇒ 本件真被总闸执行 |

- 命令 1–7 都是在**最后一次改动之后**跑的；本单没有为跳过去改任何断言，没有放宽任何既有判据。
- 总闸 `total=170`（本轮多条并行单各自加了新件，与派单背景的 169 不同）⇒ **全量红绿读数本单不认领**，只认领 `--filter miss-mem18` 这一条。
- 本单**未跑**全量 `check-all`（其内含 `check-citations`／`check-ts-refs` 等会写 `app/reports/**` 的件，**不在本单写域**）。

## 4 · 未决项（本单不替所有者裁）

- **O-A**（选条资格与「锚回主表」）：主表 MEM 片 16 条 N 已由 mem1–mem15 逐条认领（mem16 已记），故本单两条取自主表 MEM 片
  **之外**、但同在资产 `记忆系统.md` 且无落点的两处（同 mem15／mem16／mem17 口径）。**本单能给的锚**＝同片（MEM）＋
  资产行号区间（L143–L148／L277–L279）＋原样句片段；**是否算作主表一条、是否计入「未见」分母、编号如何挂，由所有者裁**。
- **O-B**（A 条口径）：「`s` 小 → 精确」是否等于「排序取最大值」＝本单推演；资产只说「总是检索到最强的那条」，
  是否允许并列／平局如何处理，资产未载，本件不判。
- **O-C**（B 条口径）：`tableScope` 的二值（本模块内部／跨模块）＝本单推演；资产只否证「跨模块的输入边」，
  是否还允许别的归属表述（如「内部派生量」），由核验方／所有者判。
- **未自证项**：本单不写「无损失／无影响／等价／不影响别处」一类断言；账本（`coverage-progress.md`）按派单**不由本单写**；
  `index.ts` 纯追加导出是否影响别处、并行单状态，**不由本单判**。

## 5 · 锚定修订（依 `verify-mem18.md` §2；本单收口 O-A）

- **改前读数（本单自跑 `_tmp/mem18-anchor/instr.mjs`）**：A（L277–L279）与主表 MEM 片区间**交集 0**；B（L143–L148）仅与
  `L145·L476~L477·L725~L727︱N｜核心记忆表 ≤5 条` 交于 **L145 单行**，该条缺的是「≤5 条上限」，与 B 的「内部通路归属」**主题不同**。
- **判定＝降级（非改声称）**：MEM 片最近两条 `L266~L272︱P｜检索概率 sigmoid 公式`／`L280~L290︱N｜四种触发条件…` 均不含 L277–L279；
  `检索噪声 s` 在 455 条内只见于 PC 片（`参数清单` 资产 L275｜N），缺的是「参数本身」，不是 §4.3 的两端语义 ⇒ **不改挂该编号**；
  两条在主表**真没有对应条** ⇒ 按任务口径**降级为「未覆盖」**并登记新条。
- **登记新条**（主表，只加行）：A／B 各 1 条 ⇒ `design-code-pending-master.md` L132（MEM 片）：
  A `L277~L279︱未覆盖｜§4.3 噪声参数 s 的两端语义…｜app/src/core/memory/retrieval-noise-ends.ts`；
  B `L143~L148︱未覆盖｜§一·五 内部通路…｜app/src/core/memory/internal-path-not-cross-edge.ts`。
- **口径影响**：455 条（244／210／未覆盖 1）**不变**；另登记「未覆盖」+2、**不并入分母**；是否并入／是否立长期桶**由所有者裁**。
- **行锚**：`app/reports/design-code-pending-master.md` L132；片锚 MEM `L277~L279`／`L143~L148`。O-A 自此**由本件收口**（不再列未决）。

