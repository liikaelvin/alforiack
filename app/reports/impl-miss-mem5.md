# impl-miss-mem5 —— 记忆侧「未见」第五组三条结构实现（`miss-mem5`）

- 单号：`miss-mem5`（swarm run「未见211 第十批：订正引用／世界·记忆·初始化各落三条＋重建核验入账」）；执行：dev-core。
- 写域（派单指定）：`app/src/core/memory/**`、`app/selfcheck/check-miss-mem5.mjs`、本文件、`_tmp/miss-mem5/**`。
  本单**自己写**的文件＝下节 §0-2 表内 5 件（其中 `index.ts` 为纯追加导出）；`app/dist/**` 的说明见 §0-3。
- 依据件（**只读**）：资产直读 `记忆系统.md` L143–148／L362–368／L470–478／L564–607／L731–740；
  `app/reports/design-code-pending-master.md` MEM 片（第 64–66 行）；`app/reports/impl-consolidation-cap.md`；
  `app/reports/impl-miss-init2.md`；`app/reports/spec-growth-filter.md`；`app/reports/verify-miss-batch8.md`（引用偏差口径）。
- 选条口径（**本单自定，非所有者口径**）：态＝**未见**（MEM 片落点栏 `/`）∧ 落点在 `core/memory/**` ∧
  **不需要新取值**（要取值的属 B 类）∧ **与历批不重复**（§0-1 先查后写）。
- 数值纪律（R9）：**不动任何既有取值**；三条里新增的数值常量＝**3 个**，全部**照抄已载行**——
  `8`／`3 轮`（L366／L367，`参数清单.md` L279–280 同值）、`5`（L146／L477／L478／L731 四处同值）。
  未载的两处（「高情感强度」门槛属 mem4 单、本单的**整体封顶形式**）**一律不代拟**（§4 未决项）。
- 绑定的 Node：`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`（下称 `$n`）。
  本工作区**不是 git 仓库**（无 diff／commit 可采）。

## 0-1 · 重复性核对（先查后写）

| 历批／同批件 | 已落 | 本单是否碰 |
|---|---|---|
| `impl-miss-mem.md` | #3 四触发／#10 再巩固／#15 注入渲染 | 否 |
| `impl-miss-mem2.md` | mem_weight／mem_mood／竞争抑制／遗忘度 | 否 |
| `impl-miss-mem3.md` | 碎片字段表／写入流水线／遗忘度随时间上升 | 否 |
| `impl-miss-mem4.md` | 睡眠巩固／主动遗忘／记忆→评价注入 | 否 |
| `impl-consolidation-cap.md` | **三级巩固门槛 → 上限（`Cap`）**；其 `:55` 自注「**触发三条件未接线**……接线＝后续单」 | **A 条正是它点名的后续单**（行号 366–368 该件只作引文，无判定落点）；该件本体 `consolidation.ts` 本单**一行未改** |
| `impl-miss-init2.md` | 初始化第 0 秒**空表**断言；其 `:120` 自注「『≤ 5 条』本件**未落为上限常量**……上限与成长值机制的落点不在本单写域」 | **B 条补其明示未做的上限**；`core/init/**` 本单**一行未改** |
| `spec-growth-filter.md` | `#90 实际底色` 的**滤镜函数**（含待所有者审 A/B/C） | **C 条只做「各条偏移之和」这一段**，**不碰**滤镜函数（§4 O-C） |

机检：三个新件名 `consolidation-triggers`／`core-memory-table`／`growth-value` 与**全部 25 个新导出名**
（`judgeConsolidationTriggers`／`readCoreMemoryTable`／`computeGrowthValue` 等）在 `app/src/**`（除本单 3 件与桶）
与 `app/reports/**`（除本件）里**逐个 0 命中**（写前查 12 名、写后按 25 名复核；命令见 §3 第 5 行）。

## 0-2 · 交付物与指纹（`sha256_16`）

| 文件 | 行数（`wc -l`） | 字节 | sha256_16 |
|---|---|---|---|
| `app/src/core/memory/consolidation-triggers.ts`（新·A） | 59 | 4116 | `e444afda68e83416` |
| `app/src/core/memory/core-memory-table.ts`（新·B） | 50 | 4615 | `0389968e4773f09d` |
| `app/src/core/memory/growth-value.ts`（新·C） | 51 | 4637 | `b38037552ff473c7` |
| `app/src/core/memory/index.ts`（改：＋30 行纯追加导出） | 135 | 4661 | `a4deafc122fd2089` |
| `app/selfcheck/check-miss-mem5.mjs`（新） | 55 | 13182 | `66794fb11d8f2415` |

指纹计法原样：`$n -e "const{readFileSync}=require('fs'),{createHash}=require('crypto');const b=readFileSync(process.argv[1]);console.log(b.length+'B '+createHash('sha256').update(b).digest('hex').slice(0,16))" <文件>`。
行数口径＝**`wc -l`**（沿用 `verify-miss-batch8.md` §3 偏差 2 的口径，不用 `split('\n').length`）。
⚠️ 本文件的指纹／上表**自指不可闭合**（回填本行即改本件）⇒ 终值以交付时**核对方自算**为准。
三件源件 59／50／51 行，**均在派单「≤60 行」之内**；机检件 55 行同。

## 0-3 · `app/dist/**`（如实申报，不判性质）

本单为让机检件能读到被检模块，**跑过一次派单给出的统一构建命令**（命令与退出码见 §3）⇒
`app/dist/core/memory/{consolidation-triggers,core-memory-table,growth-value}.{js,d.ts,js.map}` 由 `tsc` 产出
（**非手改、未新建任何 `dist` 目录、未复制任何产物**）。派单另有「新增源文件**不得自建 dist**（由 `rebuild-gate6` 统一重建）」
一条；本单**不声明**上面这次构建「不违反」该条——是否算越界**由核验方判**。

## 1 · 三条（每条：资产行号＋原样句 ⇒ 改前 ⇒ 改后 ⇒ 判据）

### A · **巩固的三个触发条件**（`记忆系统.md` L362–368，节标题 §6.2；MEM 片「`L361~L367`︱N｜巩固三触发」）

- 出处原样句：L366「| **情感强度** | ≥ 8 自动触发 |」；L367「| **检索频率** | 被**连续 3 轮以上**检索 |」；
  L368「| **显式标记** | 用户 明确要求记住(`//记住`) |」。
- 改前：`consolidation.ts:8` 自注「触发三条件（已载，**不在本函数里判定**）」，
  `app/reports/impl-consolidation-cap.md:55` 把「**触发三条件未接线**」列为该单未决项 ⇒ 判定**无落点**。
- 改后（`consolidation-triggers.ts`）：`judgeConsolidationTriggers(signals)` —— 三条件**任一成立** ⇒ `triggered`；
  逐条给 `matchedConditions`；**未给的条件进 `unjudgedConditions`**（不顶成「不成立」）；`triggerNote` 随产出。
- 判据（机检）：**A1** 门槛有分辨力（≥8 触发／7 不触发**且不列名**；桩「不看阈值」不过）；**A2** 三条任一成立即触发、
  未给者如实列名；**A3** 标记非原样字面／强度 NaN／轮数非整数各**真抛错**；**A4** L366／L367／L368 逐字 ＋ 点值与行内读数一致。

### B · **核心记忆表（≤ 5 条）＋ §8.3 两次内部读**（L143–148／L470–478／L731–740；MEM 片「`L145·L476~L477·L725~L727`︱N｜核心记忆表 ≤ 5 条」）

- 出处原样句：L143「> ### 内部通路:核心记忆表是本模块**自己的**一张表」；
  L146「> **核心记忆表(≤ 5 条)→ 成长值(⚙派生)→ 实际底色**。」；
  L477「| 一 | **核心记忆表(≤ 5 条)** | **冲击生成 / 替换核心记忆时** | 判断"这件事够不够格成为核心"、以及该换掉哪一条 |」；
  L478「| 二 | **核心记忆表(≤ 5 条)** | **成长值重算时** | 成长值 = 各条携带的 29 维偏移之和(§九·五) |」；
  L731「## 11.3 核心记忆上限 ≤ 5 条」；L735「**超出时需要降级或替换**,而那一刻本身就是一个戏点:」；
  L739「> **实现提示**:核心记忆的替换**应当是模型决定,不是自动按分数淘汰**——」。
- 改前：`app/src` 内核心记忆表只有**初始化侧**的空表断言（`core/init/core-memory-empty.ts`），
  §8.3 的**两次内部读**登记与上限校验**无落点**（`impl-miss-init2.md:120` 自注上限不在其写域）。
- 改后（`core-memory-table.ts`）：`readCoreMemoryTable(table, readReason)` 只**读**——读因必须是 §8.3 登记的两条之一
  （越界／未登记 ⇒ **抛错**）、条数 > 5 ⇒ **抛错**、id 空／重复 ⇒ **抛错**、返回 `registryNote` 写明「本模块自己的表，不是跨模块输入边」；
  `requireModelDecidedReplacement({by, rationale})` 只**判**（`by ≠ 模型` 或理由空 ⇒ **抛错**）。
  **不是写入口**：不写状态、不建表、不动 `MemoryEntry`。
- 判据（机检）：**B1** 上限＝5 ＋ 两次读可读；**B2** 未登记读因 ⇒ 真抛错（桩「未登记照读」不过）；**B3** 6 条＞5／重复 id／空 id ⇒ 真抛错；
  **B4** 「按分数淘汰」⇒ 真抛错、空理由 ⇒ 真抛错（桩不过）；**B5** L146／L477／L478／L731／L739 逐字 ＋ 两个读因逐字取自行内。

### C · **成长值＝各条偏移之和（不取平均）／整体封顶／不单独存储**（L564–607；MEM 片「`L562~L604`︱N｜成长值」）

- 出处原样句：L569「     成长值              ← ⚙ 派生量」；
  L574「> **它是核心记忆表的函数,所以是 `⚙ 派生量`——只能重算,不能单独写。**」；
  L605「| 一 | **每条核心记忆携带一个 29 维偏移向量**——由**模型**在生成那条记忆时一并给出 |」；
  L606「| 二 | **成长值 = 各条偏移之和**——不取平均,**因为每条都是独立的一次成长** |」；
  L607「| 三 | **整体封顶**——否则 5 条叠加会顶穿 |」。
- 改前：`app/src` 内「成长值」只出现在引文／注释（`core/compile/param-ranges-derived.ts` 的 `basisRef`、
  `core/expression.ts:350` 的消费者声明、`core/init/core-memory-empty.ts` 的引文）⇒ **求和落点为空**。
- 改后（`growth-value.ts`）：`computeGrowthValue(rows, cap?)` —— 逐分量**相加**（明写「不取平均」），
  返回 `{value, summedIds, derived:true, notStored:true, capped, capNote, ruleNote}`；
  缺偏移向量（**不顶成 0**）／空向量／分量非有限数／维数不一致／封顶返回形状不合 ⇒ **真抛错**；
  `cap` **未传 ⇒ 不施加**并把「形式未载」写进 `capNote`（**不代拟**）。
- 判据（机检）：**C1** `[1,2]＋[3,4]＝[4,6]`（桩「取平均」不过）＋ 派生／不存储声明在场；
  **C2** 缺向量／维数不一致／分量 NaN／id 重复各**真抛错**；**C3** 封顶未传＝不施加＋note 含「未载」，传了才施加，形状不合**真抛错**；
  **C4** L574／L605／L606／L607／L571 逐字（「29 维」只作**引文**，求和规则字符串里不含 `29`）。

**未新增写入口**：三条都**不写记忆库**——A 只判定、B 只读＋只判、C 只算（派生量）。
本单**未改** `library.ts`（`A` 的既有写点）、`consolidation.ts`（`Cap` 的既有写点）、`write-pipeline.ts`、`rejection.ts` 任一处。
读数（只读解析，**不判性质**）：`app/src/adapters/ui-api.ts:100` 的 `WRITE_ACTIONS` 恰 **5** 条
（`POST /init/archive`／`/init/compile`／`/init/confirm`／`/init/restart`／`/turn`）；本单**未改**该文件。

## 2 · 断言与负控制（≥2）

`app/selfcheck/check-miss-mem5.mjs`：**13 条断言**（A 4／B 5／C 4）· **负控制 8 条**
（A1n／A3n／B2n／B3n／B4n／C1n／C2n／C3n）。负控制口径：**另写同形状桩**，用**同一条判据**对桩求值 ⇒ 桩必须**不被判过**；
「真报错」类用 `mustFail(call)`（不抛即判 FAIL）。

| 负控制桩 | 注入的坏东西 | 读数（本单实跑） |
|---|---|---|
| A1n | 不看阈值：给了强度就判触发 | 桩 `judge` ＝ false（真＝true）；真 8 触发＝true、真 7 触发＝false |
| A3n | 显式标记写成 `记住`／`//记 住`／强度 NaN／轮数 2.5 | 四条各自**真抛错**；合法 `//记住` 不抛 |
| B2n | 读因未登记也照读 | 桩 `registered` ＝ false（真＝true）；未登记读因**真抛错** |
| B3n | 6 条（＞ 5）／重复 id／空 id | 各自**真抛错**；5 条不抛 |
| B4n | 替换决定 `by='按分数淘汰'`／理由空白 | 桩判过＝false；两条**真抛错**；合法决定不抛 |
| C1n | 取平均（`[2,3]`） | 桩 `sumJudge` ＝ false（真＝true，`[4,6]`） |
| C2n | 缺向量／维数不一致／分量 NaN／id 重复 | 各自**真抛错**；单条合法不抛 |
| C3n | 封顶返回 `[1]`／含 NaN | 各自**真抛错**；未传 cap ⇒ `capped=false` ＋ note 含「未载」 |

## 3 · 回归读数（本单实跑；原始输出 `_tmp/miss-mem5/check.log`、`check-all.log`）

| # | 命令（cwd＝工作区根） | 退出码 | 尾部（原文） |
|---|---|---|---|
| 1 | `$n app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json` | **0** | （无输出） |
| 2 | `$n app/selfcheck/check-miss-mem5.mjs` | **0** | `[check-miss-mem5] 负控制 8/8 过 · 断言 13 条 · FAIL 0 · 全过 · 自指纹 66794fb11d8f` |
| 3 | `$n app/selfcheck/check-all.mjs` | **0** | `[check-all] {"total":100,"passed":84,"failed":0,"skipped":16,"exit":0,"failures":[]…}` |
| 4 | `$n app/selfcheck/check-all.mjs --filter miss-mem5` | **0** | `{"total":100,"passed":1,"failed":0,"skipped":99,…}` ⇒ 本件**真被总闸执行**、不在 `skipList` |
| 5 | 25 个新导出名逐个 `grep -rl -- "<名>" app/src app/reports`（剔除本单 4 件＋本文件） | **0** | `names=25  src/reports 其它命中=0`（原始逐名文本见 `_tmp/miss-mem5/names.log`） |

- 派单所载基准（本单开始时）＝**93 项／77 过／0 失败**；本次读数＝**100 项／84 过／0 失败／16 跳过**。
  ⇒ **＋7 项／＋7 过／0 失败**。这 7 项里**只有 1 项**是本单的（`check-miss-mem5.mjs`，命令 4 已单独证明其被执行）；
  其余 6 项来自**并行单**（世界／初始化／订正引用等），**本单不认领其读数、也不替其定性**。
- 本单**没有**为了跳过去改任何断言；命令 2／3／4 都是在**最后一次改动之后**跑的。

## 4 · 未决项（**本单不替所有者裁**）

- **O-A**（A 条）：三条触发**谁调用**未接线——`applyConsolidation`（`consolidation.ts`）目前仍只收
  「已判定」的巩固事件；把 `judgeConsolidationTriggers` 接进入口＝**动既有写路径**，不在本单口径内。
- **O-B**（B 条）：核心记忆的**替换写回路径**（模型侧）不在本单写域 ⇒ 本单只补**判据**（L739），不建写入。
- **O-C**（B/C 条）：`成长值` 的**消费者**（`成长滤镜` → `实际底色`）＝`#90`，其**滤镜函数形式**属
  `app/reports/spec-growth-filter.md`（该件 §6 自列 A/B/C 三项**待所有者审**）⇒ 本单**不碰**，只落「各条之和」这一段。
- **O-D**（C 条）：「**整体封顶**」的**形式**（逐维截断 or 整体范数）文档未载 ⇒ 本单**不代拟**，由调用方以 `cap` 传入；
  未传时如实记「未施加 ＋ 形式未载」。**封顶点值**同样未载（`参数清单.md` `#92` 数值未定）⇒ 本单**不给值**。
- **O-E**：`app/dist/**`（§0-3）：本单跑过一次统一构建命令；是否与派单「由 `rebuild-gate6` 统一重建」冲突，**由核验方判**。
- **未自证项**：本单不写「无损失／无影响／等价／不影响别处」一类断言；账本（`coverage-progress.md`）按派单**不由本单写**；
  机检件的**分辨力**（沙盒注入即红）由核验方另建仪器判。
