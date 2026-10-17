# impl-partial-11 —— C 类「部分实现」第 11 条：§6.3 三级巩固表的**「检索优先级」列**（memory 模块·内容锚）

- 单号：`partial-11`；执行：dev-core。模块：**memory**（`app/src/core/memory/**`）；与同批 `partial-12`（world）**不同模块**。
- 顺序照本批硬要求：① 先落**判据清单**（写码之前冻结）→ `_tmp/partial-11/criteria-frozen.md`（18 行／sha16 `8de16d4529cddc3b`）→ ② 再落**骨架**（头注释＋空表 `[]`＋抛 `not implemented` 的函数；构建 exit 0）→ ③ 再补行为与负控制 → ④ 末尾构建＋自跑。
- **锚定用内容锚（唯一子串）**，判据不依赖行号；行号只出现在注释里。
- 捆绑 Node：`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`（下称 `$n`）。
- 写域：`app/src/core/memory/**`、`app/selfcheck/check-partial-11.mjs`、本件、`_tmp/partial-11/**`。
  **实动 4 件**：新件 `app/src/core/memory/consolidation-priority.ts`（**60 行**）、新件 `app/selfcheck/check-partial-11.mjs`（108 行）、新件 `_tmp/partial-11/criteria-frozen.md`（18 行）、新件 `_tmp/partial-11/pre-measure.txt`（12 行），另本件。
  **未改任何既有文件**（`app/src/core/memory/index.ts` 桶面**未动**，见 §六-3）；`app/dist/**` 只由 `tsc` 生成。

## 〇、选条（先查锚再声称；口径本单自定，非所有者口径）

- **资产内容锚**（逐字，`记忆系统.md`）：`检索优先级` —— 实测全文**恰 1 行命中**，故可作唯一子串。该行只作内容锚，行号 L372 仅注释。
- **主表内容锚**（逐字，`design-code-pending-master.md` MEM 片）：`三级巩固门槛` —— 实测**恰 1 行命中**；该行原文
  `L369~L375︱N｜三级巩固门槛：普通 100／重要 60／核心 20｜/`（态 `N`、落点 `/`）。检件**不绑行号**。
- **改前实测（写码之前跑的）**：`grep -rn "检索优先级" app/src --include=*.ts` ⇒ **0 命中**；写码后同口径排除本件仍 **0**
  （留痕 `_tmp/partial-11/pre-measure.txt`）。既有 `core/memory/consolidation-level.ts` 只判「巩固级别三值」并**自注**
  「本文件**不建**『级别 → 上限点数』的映射」；`consolidation.ts`／`core-memory-criterion.ts` 引用的是 `100/60/20` 那一列
  ⇒ **「检索优先级」这一列（低/中/高）此前无任何落点**。
- **不与前 10 条重复**：`partial-1` 用途三选／`partial-2` 后果四／`partial-3` 六基础值／`partial-4` 到达过并存／`partial-5` `g(d)`／
  `partial-6` 更新顺序五步／`partial-7` 时间感知三层／`partial-8` 挂载点四值／`partial-9` 刺激两条结构检查／
  `partial-10` `emo_arousal` 三个消费者（`core/numeric/`）。本条落在 **`core/memory/`**（前 10 条无一落此目录下此主题），
  主题是**巩固级别→检索优先级的次序**，与上述任一件无交；也未复用 `partial-10` 的任何名字或锚。
- **与同模块既有件的边界**：`consolidation-level.ts` 判「级别值域」、`consolidation.ts` 判「级别→遗忘度上限」、
  `core-memory-criterion.ts` 判「核心记忆的资格」——**都不判检索优先级**。本件只判该列，**不登记 `100/60/20`**（那是既有落点）。
- **选条口径（本单自定）**：态＝`N` ∧ 判据＝**名称/次序/字面** ∧ **不需要新取值**（三个优先级字面＋三行说明列全部逐字取资产）
  ∧ 落点在写域内 ∧ 与前十条不重复。

## 一、判据清单（写码前冻结；每条给验证命令）

原样见 `_tmp/partial-11/criteria-frozen.md`。汇总：

| # | 判据 | 验证命令 |
|---|---|---|
| J1 | 表恰 **3 行**、级别名逐字同序 `普通/重要/核心`，与 `consolidation-level.ts` 三值同集 | `$n app/selfcheck/check-partial-11.mjs`（`P1`） |
| J2 | 每行 `priority` ∈ `低/中/高` 且**与级别次序同向**；`note` 非空且逐字出现在资产同级别行里 | 同上（`P2`／`P2b`） |
| J3 | **内容锚**：资产唯一子串 `检索优先级` 恰 1 行命中、模块表头原句整行全等；主表按 `三级巩固门槛` 可检索 | 同上（`P3`） |
| J4 | `priorityOfLevel` 三级别各命中；表外级别／空串**抛错** | 同上（`P4`／`NC1`／`NC2`） |
| J5 | 真表 0 违例、`assert` 不抛；5 类坏形状各自具名抛错（缺行／重级别／第 4 优先级／次序错／说明列空） | 同上（`P5`／`NC3`–`NC7`） |
| J6 | 反空跑：合法克隆 0 违例；空表报「恰 3 行」 | 同上（`NC8`／`NC9`） |
| J7 | 写入口仍**恰 5 条**；新件写盘符号 0 | `$n app/selfcheck/check-code-health.mjs` |
| J8 | 构建 exit 0；dist 与源一一对应 | `$n 'app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js' -p app/tsconfig.build.json`；`$n app/selfcheck/check-dist-sync.mjs` |

## 二、改了什么（**补**，非替换；唯一一件代码）

1. **新件** `app/src/core/memory/consolidation-priority.ts`（**60 行**、零数值、零写盘）：
   `CONSOLIDATION_PRIORITIES`（三值 `低/中/高`，资产该列字面）／`PRIORITY_TABLE_HEADER`（资产 L372 表头**原样整行**，供内容锚全等比较）／
   `LevelPriorityRow`／`LEVEL_PRIORITY_ROWS`（**恰 3 行**，次序＝资产行序，`note` 取该行说明列）／
   `priorityOfLevel`（表外与空串**抛错**，不补默认值）／`priorityViolations`（**不抛**，逐条具名）／
   `assertConsolidationPriorities`（有违例即抛；**不是写入口**：不写库、不改条目）。
2. **未取任何数值**：优先级是中文标签；`100/60/20` **未出现**在本件（属既有落点，本单不复制、不代拟）。
   「同向」判据＝**我方推演**（依原表三行次序字面），已在文件头与判据清单里如实标注，**不声称是所有者原话**。
3. **未加桶面导出**：`core/memory/index.ts` 未改（并行单可能同改桶面）⇒ 本件目前只能按深路径取用，如实记（§六-3）。

## 三、断言与负控制（`app/selfcheck/check-partial-11.mjs`；单进程、零 spawn、只读；被测＝`app/dist/core/memory/consolidation-priority.js`）

自跑 **25/25 通过，exit 0**；负控制报错文本 **7/7 互不相同**。

| 判据 | 正样本断言 | 负控制（必须真抛错且点中该条） |
|---|---|---|
| J1 | 恰 3 行；级别逐字同序 | NC3 砍成 2 行 ⇒ 抛「必须恰 3 行」；NC4 级别重复 ⇒ 抛「巩固级别重复登记」 |
| J2 | 优先级常量与三行次序＝`低/中/高`；每行逐字命中资产同级别行 | NC6 把「普通」改成 `高` ⇒ 抛「必须与级别次序同向」；NC7 说明列清空 ⇒ 抛「说明列为空」 |
| J3 | 资产内容锚 1 行命中；模块表头＝该整行；主表 `三级巩固门槛` 命中（`master-hit`） | —（内容锚本身即证伪面：改资产行 ⇒ 全等失败） |
| J4 | 三级别各命中 | NC1 `非常重要` ⇒ 抛「不是三级巩固的级别」；NC2 空串 ⇒ 同上 |
| J5 | 真表 0 违例、`assert` 不抛 | NC5 第 4 优先级 `极高` ⇒ 抛「检索优先级只有三个值」 |
| J7 | 写入口＝5；新件写盘符号 0 | — |
| 反空跑 | NC8 合法克隆违例 0 | NC9 空表 ⇒ 报「恰 3 行」 |

断言里**不出现任何行号**：`P3` 用的是唯一子串 `检索优先级` 与主表 `三级巩固门槛`；模块里的 `L372…L376` 只在注释与文件头。

## 四、命令与退出码（末尾自跑；全部在最终改动**之后**）

| # | 命令 | exit | 末尾读数 |
|---|---|---|---|
| 1 | `$n 'app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js' -p app/tsconfig.build.json` | **0** | 无输出；产物 `app/dist/core/memory/consolidation-priority.js` 59 行／sha16 `37e710fea26230da` |
| 2 | `$n app/selfcheck/check-partial-11.mjs` | **0** | `[check-partial-11] 负控制报错文本种类=7/7`；`[check-partial-11] 断言 25/25 通过` |
| 3 | `$n app/selfcheck/check-code-health.mjs` | **0** | ①–⑥ 全 PASS；`文件=377；函数=867；写入口=5`；⑥ `条数=5;期望=5`；① `越线=[]` |
| 4 | `$n app/selfcheck/check-dist-sync.mjs` | **0** | `源 .ts=377;dist .js=377;.d.ts=377;.js.map=377`；`一一对应=true` |

## 五、指纹（`sha256_16`＝前 16 位十六进制，本单实测）

| 文件 | 行 | 字节 | `sha256_16` |
|---|---|---|---|
| `app/src/core/memory/consolidation-priority.ts`（新） | 60 | 3852 | `c38d0334a34ca874` |
| `app/dist/core/memory/consolidation-priority.js`（tsc 后） | 59 | 3566 | `37e710fea26230da` |
| `app/selfcheck/check-partial-11.mjs`（新） | 108 | 6998 | `8d65c3cb0dc2d292` |
| `_tmp/partial-11/criteria-frozen.md`（代码前冻结） | 18 | 2217 | `8de16d4529cddc3b` |
| `_tmp/partial-11/pre-measure.txt`（定向实测留痕） | 12 | — | 见文件 |

（本报告自身不在此表内自指。）

## 六、未决／如实记（不写成已通过）

1. **选条口径由执行单自定**（与前九单同一待遇）⇒ 解释权在所有者；本单**不自认**「本条即 C 类第 11 条之正确选条」。
2. **主表标记仍写 `N`、落点仍写 `/`**：主表不在本单写域，本单只核「内容锚可检索」，**不改标记**；改标记属主表所有者／记账单。
3. **未加桶面导出**（`core/memory/index.ts` 未改）：如需按桶取用须另单加桶（会动并行单可能同改的件）。
4. **「同向」这条判据是推演**：资产表里三行次序字面成立，但资产没有一句话把「优先级必须随级别升高」写成规矩 ⇒
   本单按原表行序落地，并在文件头标注**非所有者原话**；若所有者裁定只要「三值存在、次序随行」，本条判据偏严。
5. **未做「破坏 dist 再自跑」的可证伪实验**：`app/dist/**` 不在本单写域；可证伪性只由 7 条负控制＋反空跑承担，
   **不声称**「检查器不会空跑」已被真实产物层证明。
6. **总闸（176 项）未跑**：属全量、会重写他人产物；本单只跑上述 4 条定向命令，**不声称总闸读数**。
7. **文件计数随并行变化**：`check-code-health`／`check-dist-sync` 末尾读 `377` 件（`partial-10` 时为 375）⇒ 同期有并行单增件；
   本单**不对该差值表态**，只报读数。本单净增 1 件 `.ts`。
8. **本仓库无 `.git`**：`git status` 报 `not a git repository` ⇒ 本单**不用 git 拓扑作证据**，「未改既有文件」的依据是写域内实际只新增上述 4 件。
