# impl-miss-mem3 —— 记忆侧「未见」第三组三条结构实现（`miss-mem3`）

- 单号：`miss-mem3`（swarm run「未见211 第六批：引用订正／世界·记忆·安全各落三条／重建 dist／核验入账」）；执行：dev-core。
- 写域（派单指定）：`app/src/core/memory/**`、`app/selfcheck/check-miss-mem3.mjs`、本文件、`_tmp/miss-mem3/**`。**未越界**
  （`app/src/types/memory.ts`、`app/src/core/numeric/**`、`app/src/cli/**` 均**未改**）。
- 依据件（**只读**）：`app/reports/design-code-memory.md`（三列表 21 条 ＋ §三 待处置清单 11 条）＋
  `app/reports/design-diff-memory.md`（判定表 20 条）＋ `app/reports/design-code-pending-master.md` MEM 片（第 64／65 行）
  ＋ 资产**直读** `记忆系统.md` L204–216／L222–229／L498–513／L215·L319·L510·L705。
- 选条口径（**本单自定，非所有者口径**）：态＝**未见**（MEM 片落点栏 `/`）∧ 判定表**建议＝修代码**
  ∧ **不需要新取值**（取值属 B 类）∧ 落点在本单写域（`core/memory/**`）∧ **与历批不重复**。
- 先落盘骨架：本文件与检查件壳＋三件源件壳先建，再逐条补（顺序 A→B→C，最后回填读数）。
- 数值纪律（R9）：**不动任何既有取值**；本组三件**没有新增任何点值／阈值／样本量**
  —— 遗忘曲线的三参、模糊阈值、候选条数一律**由调用方传入**，缺 ⇒ `undetermined`。
  文件内出现的数字只有两类：① **资产原样句里的字面**（`0–100` 值域）；② **行号／步骤序号**（定位用，非取值）。
  机检 `D1–D3` 用「代码体内不得出现**等号赋值数字**」做守卫（是守卫，不是证明；报告只报读数）。
- 绑定的 Node：`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`（下称 `$n`）。
  本工作区**不是 git 仓库**（无 diff／commit 可采）。

## 0 · 交付物与指纹（`sha256_16`，写完即算）

| 文件 | 字节 | 行数 | sha256_16 |
|---|---|---|---|
| `app/src/core/memory/schema.ts`（新） | 5807 | 91 | `95cc748e79bf8c67` |
| `app/src/core/memory/write-pipeline.ts`（新） | 4657 | 67 | `d1820175b6666c1c` |
| `app/src/core/memory/natural-forgetting.ts`（新） | 4540 | 87 | `15317cfa0b8125d5` |
| `app/src/core/memory/index.ts`（改：＋19 行纯追加导出） | 2975 | 87（原 70） | `3b08cd4d6a51077b` |
| `app/selfcheck/check-miss-mem3.mjs`（新） | 12175 | 187 | `fe30184e5d2f72c7` |
| 本文件 `app/reports/impl-miss-mem3.md` | 11224 | 119 | `1ca082edcf295590`（本行写入前的一版） |

指纹计法原样：`$n -e "…createHash('sha256').update(readFileSync('<file>')).digest('hex').slice(0,16)"`。
⚠️ 本文件的指纹**自指不可闭合**：上表本文件的 `11224B／119L／1ca082edcf295590` 是**填表那一刻**的读数；
回填这一行本身又改了文件（实测 11234B／119L／`677950fce2ac1333`）。核对方**自算**为准。

## 1 · 三条（每条：资产行号＋原样句 ⇒ 落点 ⇒ 判据）

### A · 记忆碎片字段表 ＋ 存储侧/输入侧分列（`记忆系统.md` L204–216／L222–229）

- 出处原样句：L203「每条记忆以**记忆碎片**(Memory Fragment)形式存储:」；L205–206 表头「| 字段 | 说明 |」／`|---|---|`；
  L207–216 十行表行；L227「**一个在存储侧,一个在输入侧。**」；L228–229「原设计只写了情感强度,**重要性从未进入记忆**——／而它恰恰是"值不值得记"的判据。**现在补上。**」。
- 落点：`schema.ts` —— `MEMORY_FRAGMENT_FIELDS`（10 行：字段名／资产行号／说明列文本）、`MEMORY_FRAGMENT_FIELD_NAMES`、
  `FIELD_PROVENANCES`（情感强度＝存储侧／重要性＝输入侧）、`requireFieldRow`／`fieldRowOf`。
- 判据（机检 A1–A3）：A1 用**归一化（去 `*`／`|`／空白）后的逐字匹配**把每一行的「说明列」回读资产该行（行号必须指向**该行自身**）；
  A2 分列表逐字相等；A3 四条**真报错**（空字段名／行号 ≤ 0／空说明／未登记字段名）。

### B · 写入流水线 Step 1–6（`记忆系统.md` L498–513）

- 出处原样句：L498「每轮对话结束后:」；L499／L504／L508／L509／L512／L513 六个 `Step N` 行；
  L503「⚠️ 候选来源有两个:对话,以及 percept_notice(她注意到的世界事件)」；L505–507 三个箭头行。
- 落点：`write-pipeline.ts` —— `WRITE_PIPELINE_STEPS`（六步＋行号＋该行原样文本）、`CANDIDATE_SOURCES`（恰两个来源）、
  `SCORING_INPUTS`（三个入项＋来源＋行号）、`collectCandidates`。
- 判据（机检 B1–B5）：B1 六步行号回读；B2 两个来源＝`["对话","percept_notice"]`；B3 自造来源**真报错**；
  B4 候选未给／空数组 ⇒ `undetermined`；B5 三个入项／来源逐字。
- **引用订正（本单实读发现）**：L508 与 L513 用的是**全角括号与全角逗号**（`（…）`／`，`），
  初稿照 `design-diff-memory.md` 的转写抄成了半角 ⇒ 机检 B1 判红后**按资产原文订正为全角**（不是「差不多」）。
  L499 的「Step 1  收集…」是两个空格，机检按归一化比对（空白折叠）。

### C · 遗忘度随时间上升（`记忆系统.md` L215·L319·L510·L705）

- 出处原样句：L215（表行）「**遗忘度** ｜ **0–100**,随时间上升」；L319「每条记忆的**遗忘度**按艾宾浩斯曲线随时间上升。」；
  L510「├─ 自然衰减:所有记忆的遗忘度按时间上升」；L705「7. **真实时间参与。** 遗忘度基于真实时间戳计算,**不依赖对话轮次**。」。
- 落点：`natural-forgetting.ts` —— `forgettingMonotonicity`（**只报方向**）、`requireForgettingRange`（值域守卫）、
  `NATURAL_FORGETTING_DIRECTION`／`FORGETTING_TIME_BASIS`。
- 判据（机检 C1–C5）：C1 上升报真／下降报假（桩 C1n 不被判过）；C2 时间基与方向陈述在场；
  C3 时刻倒流／时间基非有限数**真报错**；C4 值域越界与 `NaN`**真报错**、边界 0 放行；C5 下一读数缺席 ⇒ `undetermined`。

## 2 · 检查件（`app/selfcheck/check-miss-mem3.mjs`）

- **17 条断言 ＋ 9 条负控制**（`mustFail` 四条一组计一条）：`A1–A3`／`B1–B5`／`C1–C5`／`D1–D4`。
- 判据口径：**另写同形状桩**，用**同一条判据**对桩求值 ⇒ 桩必须**不被判过**（桩也过＝判据无分辨力）。
  ⚠️ 本单**不调被测函数去「自证」曲线**：C 组的读数一律由调用方传入，本件不代拟艾宾浩斯形状。
- 负控制**不是**注释：A3／B3／C3／C4 四条 `mustFail` 组全部**靠实现真抛错**通过（读数见表）。
- `D1–D3` 是本单自定的**数值守卫**（正则抓「等号赋值数字」）：它是**守卫**，不是「无损失」的证明 —— 见 §4。

## 3 · 跑过的命令与读数（全部在本单最后一次改动**之后**跑）

| 命令（在 workspace 根） | 退出码 | 尾部读数 |
|---|---|---|
| `& $n 'app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js' -p app/tsconfig.build.json` | **0** | 无输出（无诊断）；`app/dist/core/memory/{schema,write-pipeline,natural-forgetting}.{js,d.ts,js.map}` 在位 |
| `& $n app/selfcheck/check-miss-mem3.mjs` | **0** | `PASS`×17；末行「`[check-miss-mem3] 断言 全过；负控制 9 条；自指纹 fe30184e5d2f`」 |
| `& $n app/selfcheck/check-dist-sync.mjs` | **0** | `源 .ts=205;dist .js=205;.d.ts=205;.js.map=205`／`PASS —— 一一对应=true` |
| `& $n app/selfcheck/check-all.mjs` | **0** | 总闸 `{"total":87,"passed":71,"failed":0,"skipped":16,"exit":0,"failures":[]}` |
| `& $n app/selfcheck/check-miss-mem.mjs`（历批回归） | **0** | `断言 全过；负控制 8 条` |
| `& $n app/selfcheck/check-miss-mem2.mjs`（历批回归） | **0** | `failed=0` |

- 开工前基线读数（同一命令、本单改动之前）：总闸 `{"total":84,"passed":68,"failed":0,"skipped":16}` ⇒ 本单把 84 抬到 87。
  **其余 +2 项属同批并行单**（本单只新增 `check-miss-mem3.mjs` 一件）—— 并行单的归属**不归本单申报**。
- **dist 重建的归属**：本单是「新增源文件的单」，按批次约束**不自建 dist**；
  上表那次 `tsc` 是**本单为自验**跑的一次（退出码 0），`check-dist-sync` 的 `205/205/205/205` 是重建后的读数，
  由 `rebuild-gate2` 统一重建；若重建发生在本单之后，以 gate 的读数为准（本单不据此声张）。

## 4 · 未决项／如实申报（**不是**「无损失」声明）

1. **资产表实读是 10 行，档案件写「九个字段」**：L207–216 逐行实读为
   内容／类型／情感标签／情感强度／重要性／关联标签／时间戳／激活值／遗忘度／巩固级别 ＝ **10 行**。
   本单**照实读登记 10 行**、**不删行凑「九」**；「九 vs 十」的计数口径**由所有者裁**。
2. **`types/memory.ts` 的字段落点不在本单写域**：本单只落**表与来源分列**（结构），
   `MemoryEntry` 的六缺字段是否强制为必填（现为暂态可选）仍是**待接线未决项**（历批已记，本单未动）。
3. **`D1–D3` 数值守卫的解释力有限**：它只抓「`= <数字>`」这一种写法，
   抓不到经函数参数、数组下标或字符串拼出的取值；因此它**不能**被读成「本组无自定数值」的证明。
   可核的是：三件内**没有**新的点值常量，曲线三参／阈值一律由调用方传入。
4. **`index.ts` 是追加式改动**：`＋19 行`（原 70 → 87）**纯追加**，未删改既有一行导出；
   但 `index.ts` 与并行单同在 `core/memory/**` 写域内 —— 若并行单也追加同一文件，**需以重建后的文件为准**。
5. **`tsc` 曾出现一条本单写域之外的诊断**（`app/src/core/protection/no-route-removal.ts(22,10) TS2305: … has no exported member 'isForbiddenName'`）：
   该文件 **mtime 2026-10-16 16:31:19**、**不在本单写域**，本单未触碰；本单最后一次 `tsc` 时该诊断**已消失**（退出码 0）。
   归属与处置**归该文件的写方**，本单不代裁、不改。
6. **本单只报方向，不判幅度**：C 组回答「有没有按资产 L215／L319／L510 上升」，
   「上升多少算合法」（艾宾浩斯三参）**不在本单**，仍是无值项。

## 5 · 与历批不重复的核对（先查后写）

`impl-miss-mem.md`（第一批）落 **#3 四种触发条件／#10 再巩固窗口／#15 记忆注入**；
`impl-miss-mem2.md`（第三批）落 **#9 三情绪字段／#12 竞争抑制 top 2k／#13 遗忘度阈值·模糊状态**；
更早的 `impl-memory-partial`／`impl-mem-emo-partial2`／`impl-mem-three-checks` 落 **#5–#7／#11／#13(Cap)**。
⇒ 本单取 **判定表 #6（九字段表 ＋ L222–227 分列）／L498–513 写入流水线／#13 的 A 路径「随时间上升」** 三处，
**与上述落点无一重合**（#13 的**阈值判定**在 `oblivion.ts`，本单**不碰**；本单只落**单调方向**）。

---

本件只落结构、只报读数；**条款解释权在所有者**。以上「不重复」「无新取值」均为**本单的检索口径申报**，
不是对结果的裁断 —— 复核权在核验方。
