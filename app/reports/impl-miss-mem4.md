# impl-miss-mem4 —— 记忆侧「未见」第四组三条结构实现（`miss-mem4`）

- 单号：`miss-mem4`（swarm run「未见211 第八批：世界/记忆/安全/参数各落三条＋重建核验入账」）；执行：dev-core。
- 写域（派单指定）：`app/src/core/memory/**`、`app/selfcheck/check-miss-mem4.mjs`、本文件、`_tmp/miss-mem4/**`。**未越界**
  （`app/src/types/memory.ts`、`app/src/core/numeric/**`、`app/src/core/protection/**`、`app/src/cli/**` 均**未改**）。
- 依据件（**只读**）：`app/reports/design-diff-memory.md`（判定表 20 条）＋
  `app/reports/design-code-pending-master.md` MEM 片（第 64／65／67 行）＋ `app/reports/design-code-memory.md` ＋
  资产**直读** `记忆系统.md` L343–348／L382–388／L430·L436–437。
- 选条口径（**本单自定，非所有者口径**）：态＝**未见**（MEM 片／判定表落点栏 `/`）∧ **不需要新取值**（取值属 B 类）
  ∧ 落点在本单写域（`core/memory/**`）∧ **与历批不重复**。
- **与历批不重复的核对**（先查后写，见下 §0-1）；**账本**（`coverage-progress.md`）本单**不写**（派单：由最后一单写）。
- 数值纪律（R9）：**不动任何既有取值**；三条里**新增的数值常量＝0 个**。
  「高情感强度」的门槛（L387 只写「高情感强度」，**无点值**）**不由本单代拟** ⇒ 分支判定**由调用方传入**
  （缺 ⇒ `undetermined`）；强化／衰减倍率（L387–388 只写**方向**）同样由调用方传入。
- 绑定的 Node：`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`（下称 `$n`）。
  本工作区**不是 git 仓库**（无 diff／commit 可采）。

## 0-1 · 重复性核对（先查后写）

| 历批件 | 已落 | 本单是否碰 |
|---|---|---|
| `impl-miss-mem.md` | #3 四种触发条件／#10 再巩固窗口／#15 记忆注入（**渲染件** `injection.ts`） | 否 |
| `impl-miss-mem2.md` | #9 mem_weight／mem_mood／mem_mood_now；#12 竞争抑制；#13 遗忘度·模糊 | 否 |
| `impl-miss-mem3.md` | 碎片字段表／写入流水线 Step 1–6／遗忘度随时间上升 | 否 |
| `impl-memory-partial.md`／`impl-mem-emo-partial2.md`／`impl-mem-three-checks.md` | #5／#6／#7／#11／#13-Cap | 否 |
| 与 `impl-miss-world*.md`／`impl-miss-safety*.md`／`impl-miss-params*.md` | 世界／安全／参数片 | 否（片不同） |

**本单三条**（MEM 片落点 `/`，历批报告均无该落点）：
**A** §6.4 睡眠巩固模拟（L382–388）｜**B** §5.5 主动遗忘＝模型的决定（L343–348）｜**C** §8.1 第二行「记忆 → 评价注入」（L430·L436–437）。

## 0-2 · 交付物与指纹（`sha256_16`）

| 文件 | 字节 | 行数 | sha256_16 |
|---|---|---|---|
| `app/src/core/memory/sleep-consolidation.ts`（新） | 7366 | 143 | `4aa6889191510283` |
| `app/src/core/memory/proactive-forgetting.ts`（新） | 6632 | 123 | `60eae308f672a662` |
| `app/src/core/memory/injection-bridge.ts`（新） | 5847 | 111 | `70a2351046858684` |
| `app/src/core/memory/index.ts`（改：＋21 行纯追加导出；105 行） | 3703 | 106 | `7ff1c40ee6ce6225` |
| `app/selfcheck/check-miss-mem4.mjs`（新） | 19485 | 319 | `5a364d53f90af2cd` |

指纹计法原样：`$n -e "const{readFileSync}=require('fs'),{createHash}=require('crypto');const b=readFileSync(process.argv[1]);console.log(b.length+'B  '+createHash('sha256').update(b).digest('hex').slice(0,16))" <文件>`。
⚠️ 本文件的指纹**自指不可闭合**：上表是**填表那一刻**的读数；回填本行本身又改了文件 ⇒ 核对方**自算**为准。

`app/dist/**` 由 **统一重建**（`tsc -p app/tsconfig.build.json`，**非手改**）；机检件读的是 `dist/` 产物。
**本单在验证时跑过一次构建**（命令与退出码见 §3）——本单**没有**自建 `dist` 目录、没有手改任何 `dist` 文件。

## 1 · 三条（每条：资产行号＋原样句 ⇒ 落点 ⇒ 判据）

### A · **睡眠巩固模拟**（`记忆系统.md` L382–388，节标题 §6.4）

- 出处原样句：L384「**触发**:**长时间未互动后再次唤醒**时,执行一次「睡眠巩固」。」；
  L386「**动作**:」；L387「- 对**高情感强度**的记忆进行**强化**」；L388「- 对**低强度**的进行**衰减**」。
- 改前：`core/memory` 下「睡眠」**0 命中**（`consolidation.ts` 走的是「巩固 → 上限 `Cap`」三级门槛那条路）
  ⇒ 两支动作无落点。
- 改后（`sleep-consolidation.ts`）：`simulateSleepConsolidation(input, safeToTouch?)` ——
  对每条按调用方给的 `isHighIntensity(entry)` 落**强化**或**衰减**一支，返回 `{library, outcome}`：
  `changes`（逐条 改前／改后／变动量）、`strengthenedIds`／`attenuatedIds`（两栏各自列名）、
  `untouchedIds`（不可动者原值保留、如实列名）、`triggerNote`（L384 原样口径）。
- 判据（机检）：**A1** 两支各有其位（a／c 高强度 ⇒ ×2；b 低强度 ⇒ ×0.5）；**A2** 桩「合并成一支」不过；
  **A3** 无「两条都不落」的条；**A4** `delta＝|改后−改前|`（桩混入 `delta=0` 的条 ⇒ 不过）；
  **A5** 两栏列名 ＋ `safeToTouch` 者原值不动；**A6** 顺序不反转（桩反转 ⇒ 不过）；
  **A7** 缺「高/低」判定 ⇒ `undetermined` 且库不动；倍率 `0`／负 ⇒ **真抛错**；**A8** L384／L387／L388 逐字对齐。

### B · **主动遗忘＝模型的决定**（`记忆系统.md` L343–348，节标题 §5.5）

- 出处原样句：L345「模型可以在推演时**决定遗忘**某段记忆。」；
  L347「它不是情绪或强度的自动结果,是**她自己的一个决定**——」；
  L348「有些事她记得住,但她选择不留。具体说法是实例数据。」
  （L140 上下游表「**需要模型** | **部分** —— 提取候选、**主动遗忘**、核心记忆替换…」）
- 改前（**本单新文件落盘之前**）：`grep -rn "决定遗忘\|主动遗忘\|forgetDecision" app/src` ⇒ **0 命中**（检索式取自资产原样句 L345 与实现名两个方向）；
  当时 `core/memory` 下提「遗忘」的只有 `oblivion.ts`／`natural-forgetting.ts`，两者都是**候选／强度驱动**的自动通路
  ⇒ 「由模型决定」这条通路无落点。（该检索式**现在**会命中，唯一原因是本单新建的 `proactive-forgetting.ts` 自身，
  故此处把口径写成「落盘之前」——**不自证**「全库永远 0 命中」。）
- 改后（`proactive-forgetting.ts`）：`applyProactiveForgetting({library, detectedIds, verdicts, rationale?})` ——
  **检出**（`detectedIds`）与**决定**（`verdicts`）分开进；只执行「被检出 ∧ 判『忘』」的条目；
  漏判者进 `undecidedIds`（**不补「留」**）、第三值进 `invalidVerdictIds`（**不执行**）；说明属实例数据（缺 ⇒ `undetermined`）。
- 判据（机检）：**B1** 只忘「被检出 ∧ 判忘」的那条；**B1n** 对不在库中的 id 下决定 ⇒ **真抛错**；
  **B2** 决定二分（忘＋留＝检出数，库减少数＝忘掉数）；**B3** 对**没检出**的条目下决定 ⇒ **真抛错**；
  **B4** 漏判进 `undecidedIds`；**B5** 第三值 ⇒ `invalidVerdictIds`、库不动；**B6** 说明缺 ⇒ `undetermined`；
  **B7** L345／L347 逐字对齐。

### C · **记忆 → 评价注入**（`记忆系统.md` L430·L436–437，§8.1 第 2 行）

- 出处原样句：L430「| 二 | **记忆 → 评价注入** | 记忆 → 评价 | **记忆注入**是情绪来源之一 |」；
  L436–437「**第二条**:记忆是**情绪来源里的「记忆注入」那一项**,／它进入**评价**,从而影响情绪。**这是记忆影响现在的最短路径。**」
- 改前：`core/numeric/eight-steps.ts` L55 把 `memoryInjection` 列为**第 2 步的输入名**，
  而**没有任何东西生产那个值**（判定 `design-diff-memory.md` **#4**「全库仅此 1 处（枚举项）；**无生产者**」）；
  历批 `injection.ts` 产出的只是**文本块**，未与评价侧输入名接上。
- 改后（`injection-bridge.ts`）：`evaluationInjection(rendered, recalledIds)` ——
  产出评价侧那一步的**输入名（`memoryInjection`）与其值（注入块原文）**＋方向／「最短路径」声明／纪律；
  并**逐条校验**「注入 id ＝ 召回列表前缀」（口径不合 ⇒ **抛错**）；渲染态 `undetermined` ⇒ **原样透传同一条 `reason`**。
- 判据（机检）：**C1** 输入名／方向／最短路径声明随产出；**C2** 注入 id 与渲染件逐字一致、截掉者列名；
  **C3** 桩「跳过 a 注入 c」⇒ **真抛错**；**C4** 正常路径 `resolved`；**C5** 桩「注入召回里没有的 z」⇒ **真抛错**；
  **C6** 桩「注入 4 条 > 召回 3 条」⇒ **真抛错**，且 `undetermined` 原样透传；**C7** L430／L437 逐字对齐；
  **C8** 空召回（0 条）⇒ **真抛错**（不伪造注入）；渲染件 id 重复 ⇒ **真抛错**。

**未新增写入口**：本单三条都**不新增**记忆库的写入/检索入口 —— A 只改 `activation`（`activation` 的既有唯一写点仍是
检索-使用路径；本函数只在**睡眠巩固**这一条既有设计通路上产出新值）、B 只做**删除**（不做写入）、C 只做**读取转接**。
「仍恰 5 条写入入口」的机检在总闸里（`check-mememo.mjs` C10 等）；本单**不改**任何入口定义。

## 2 · 断言与负控制（≥2）

`app/selfcheck/check-miss-mem4.mjs`：**24 条断言**（A 8 ／ B 7 ／ C 8 ＋ 1 条汇总）·
**负控制 9 条**（A2n／A4n／A6n／B1n／B3n／B5n／C3n／C5n／C6n，另有 C8n 桩并入 C8 一条）。
负控制口径：**另写同形状桩**，用**同一条判据**对桩求值 ⇒ 桩必须**不被判过**（桩也过＝判据无分辨力 ⇒ FAIL）。

| 负控制桩 | 注入的坏东西 | 读数 |
|---|---|---|
| A2n | 两支合并成一支（对谁都 ×2） | 桩分支数＝1（真实现＝2）⇒ 不过 |
| A4n | 把未变动条也算进 `changes`（`delta=0`） | 桩读数＝false（真读数＝true） |
| A6n | 两支反转（高强度的被衰减） | 桩 `orderOk`＝false（真＝true） |
| B1n | 对**不在库中**的 id 下决定 | **真抛错**（同形状合法调用不抛） |
| B3n | 对**没检出**的条目下决定 | **真抛错**（同形状合法调用不抛） |
| B5n | 决定值写成第三值「也许」 | 进 `invalidVerdictIds`、库不动（不比照「留」） |
| C3n | 注入 id 不是召回列表前缀（跳过 a 注入 c） | **真抛错** |
| C5n | 注入召回里没有的 z | **真抛错**（合法前缀不抛） |
| C6n | 注入 4 条 ＞ 召回 3 条 | **真抛错** |
| C8n | 空召回（0 条）也照样产出一块注入 | **真抛错**（不伪造记忆） |

## 3 · 回归读数（本单实跑）

- **构建**：`$n app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json`
  ⇒ **退出码 0**（无输出）。
- **本件自检**：`$n app/selfcheck/check-miss-mem4.mjs` ⇒ **退出码 0**，末行：
  `[check-miss-mem4] 负控制 9/9 过 · 断言 24 条 · FAIL 0 · 全过`（原始输出 `_tmp/miss-mem4/check.log`）。
- **总闸**：`$n app/selfcheck/check-all.mjs` ⇒ **退出码 1**，末行：
  ```
  [check-all] {"total":93,"passed":75,"failed":1,"skipped":17,"exit":1,
  "failures":[{"file":"check-miss-safety4.mjs","code":1,"error":""}]}
  ```
  **该失败在本单写域之外，本单不改、也不替其定性**（如实报）：`check-miss-safety4.mjs` 的文件时间戳＝**本单运行当日 17:05**
  （本单开始工作前几分钟），其被检件是 `app/src/core/protection/**`（**本单一行未改**），且该件**不导入** `core/memory/**`
  （只 `readFileSync`）；单跑它得到的 FAIL 项是 `S4-2 「唯一通道」`（读数栏止于 `范围两行`）。
  本单**不断言**「与本单无关」——只报：**本单改动文件清单里没有它读的任何文件**，结论留给核验方。
- 派单所载基准（本单开始时）＝**89 项／73 过／0 失败／16 跳过**；本次读数＝**93 项／75 过／1 失败／17 跳过**
  ⇒ **+4 项／+2 过／+1 失败／+1 跳过**。这 4 项里**只有 1 项**是本单的（`check-miss-mem4.mjs`）；其余 3 项
  （含那个失败件）来自**并行单**（本单不认领其读数）。

## 4 · 未决项（**本单不替所有者裁**）

- **O-A**（A 条）：「高情感强度」的**门槛点值**文档未载（L387 只写「高情感强度」）⇒ 本件把分支判定**交给调用方**；
  要按门槛判就必须先取值（取值属 B 类）。**本单不代拟**。
- **O-B**（A 条）：**强化／衰减的倍率**文档只写**方向**（L387–388）⇒ 由调用方传入；本单不发明数值。
- **O-C**（B 条）：`主动遗忘` 的**消费者**（模型写回路径、UI 面）在本单写域之外 ⇒ 只落**结构**，接线是未决项。
- **O-D**（C 条）：`evaluationInjection` 的返回值**尚未被 `core/numeric/eight-steps.ts` 消费**（该文件在写域之外）⇒
  本单只补**生产者**；「断边」是否算接通，**由核验方判**（本单不做此断言）。
- **O-E**（A/B 条）：`activation` 与「删除条目」两侧都已被既有通路写过 ⇒ 本单**不声明**它们「没有别处受影响」，
  影响面由核验方判。
- **未自证项**：本单不写「无损失／无影响／等价」一类断言；账本（`coverage-progress.md`）按派单**不由本单写**。
