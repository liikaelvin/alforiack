# batch-memory —— **memory 模块「部分实现」成批推进**（MEM 片 5 条 · 判据即脚本）

- 单号：`batch-memory`（run「推进轮：memory/world/init/safety 四模块成批补齐」）；执行：dev-core。
- 模块：**memory**（`app/src/core/memory/**`）。写域＝`app/src/core/memory/**`、`app/selfcheck/check-batch-memory.mjs`、本件、`_tmp/batch-memory/**`。
- 顺序照本批硬要求：① **先枚举**（本节 §〇，条数与「现缺什么」逐条列；冻结件 `_tmp/batch-memory/` 未另立文字清单，见 §三）→ ② **先落骨架**（三个新件＝头注释＋类型＋空表＋抛 `not implemented`；`tsc` exit **0**）→ ③ 再补行为与负控制 → ④ 末尾构建＋自跑。
- 捆绑 Node：`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`（下称 `$n`）。
- **判据即脚本**（`team/spec-datum-discipline.md` §11）：判据清单**就是** `app/selfcheck/check-batch-memory.mjs`（判据项 `E1…E5`＋`E0` 自证）；本件不另写「应满足…」式条目。

## 指纹（`sha256_16` ＝ 前 16 位十六进制）

| 文件 | 行 | 字节 | 性质 | sha256_16 |
|---|---|---|---|---|
| `app/src/core/memory/field-hosts.ts` | 138 | 7886 | 新 | `243e05fa5fc4e8f0` |
| `app/src/core/memory/retrieval-probability.ts` | 88 | 4778 | 新 | `774d65644daca98e` |
| `app/src/core/memory/consolidation-wiring.ts` | 93 | 5579 | 新 | `133412ae133c1bf0` |
| `app/src/core/memory/batch-memory-exports.ts` | 22 | 1708 | 新 | `374fcee31798cc30` |
| `app/src/core/memory/ebbinghaus-retention.ts` | 167 | 9691 | **改**（49 → 167；既有 49 行一字未改，只追加） | `2b06207264509228` |
| `app/src/core/memory/index.ts` | 398 | 14596 | **改**（395 → 398；只追加 3 行） | `c58f5fe7027737cc` |
| `app/selfcheck/check-batch-memory.mjs` | 218 | 19571 | 新 | `4f78d279283d512c` |

（本件自身指纹随本行之后内容变化，**不在此表内自指**。`app/dist/**` 只由 `tsc` 生成。）

## 〇、枚举：MEM 片「部分实现」＝**5 条**（主表 `︱P` 行，逐行可回主表）

主表出处：`app/reports/design-code-pending-master.md` **L64**／**L65**（MEM 片 `P 5／N 16`）与 `app/reports/design-code-memory.md` **L14／L20／L22／L24／L27**（三态列＝**部分**）。原样条目：

| # | 主表原样条目 | 改前「现缺什么」 | 本单落点 | 现状 |
|---|---|---|---|---|
| **P1** | `L204~L215︱P｜存储九个字段：内容/类型/情感标签/情感强度/重要性/关联标签/时…` | 九字段表在 `schema.ts` 有登记、在 `field-contract.ts` 只判「调用方**申报**的名字集合」；**没有一处**把「表里要求的字段」对到「**这一条实际记录**上的键」⇒ 缺哪几个字段只能靠人读注释 | `field-hosts.ts`：`FIELD_HOSTS` 逐行投影 ＋ `assertFieldHostTable()` 对齐判据 ＋ `judgeFragmentHosts()` 三态 | **判据侧补齐；宿主侧仍缺口（4 项）**，见 §二.1 |
| **P2** | `L252~L254︱P｜基础激活 B_i = ln(Σ t_j^(-d))｜core/memory/activation.ts` | 前批（`spec-fix-mememo`）已把指数半衰换成幂律并接进 `retrieve` | **本单 0 改动**；只由脚本 `E2` 复核（独立复算＋排序走幂律＋`d` 缺＝未定） | 已完备（本单复核） |
| **P3** | `L266~L272︱P｜检索概率 sigmoid 公式` | 式子（`library.ts` 的 `retrievalProbability`）在，但**没有任何检索通路调用它** ⇒ 库里只有 0/1 硬门，取不到「被检索到的概率」 | `retrieval-probability.ts`：`retrievalProbabilities()` 对整库逐条给 `A_i` 与 `P(A_i)`，降序留档；**不改** `retrieve()` | 补齐（新增通路，旧门不动） |
| **P4** | `L307~L312︱P｜艾宾浩斯四个实测点 58%／44.2%／33.7%／25%` | 前批只有**登记**（`RETENTION_POINTS`＋`requireRetentionPoint`），**没有可求值的曲线**；形状句 `L306` 只是一条字符串 | `ebbinghaus-retention.ts` 追加：`RETENTION_DOMAIN`（由登记表派生）、`retentionAt()`、`RETENTION_TAIL_RULE`、`retentionShapeViolations()` | 补齐（四点查值＋平尾＋形状可执行；插值仍缺口，见 §二.2） |
| **P5** | `L361~L367︱P｜巩固三触发：情感强度 ≥8 ／ 连续 ≥3 轮 ／ //记住` | 判定函数（`consolidation-triggers.ts`）与写点（`consolidation.ts`）**之间无人接线**：`applyConsolidation` 的入参注释写「由调用方判定后传入」，那个调用方不存在 ⇒ 判定成立而库原地不动也不报错 | `consolidation-wiring.ts`：`consolidateOnTrigger()`（触发⇒写、不触发⇒库原样＋原因） | 补齐（接线；级别仍由调用方给，见 §二.3） |

**合计**：枚举 **5 条**；本单**实际补 4 条**（P1 判据侧、P3、P4、P5），**1 条前批已完备**（P2，本单 0 改动、只建判据）。**未完成项 1 条**＝P1 的 4 个字段宿主（缺口，阻塞位置见 §二.1）。

## 一、逐条：改前 → 改后（引用逐字；行号按当前件）

### P1 · 九字段 ⇄ 存储记录宿主

- 资产原样句：`记忆系统.md` **L203**「每条记忆以**记忆碎片**(Memory Fragment)形式存储:」；**L215**「| **遗忘度** | 0–100,随时间上升 |」；**L216**「| **巩固级别** | 普通 / 重要 / 核心 |」；**L227**「**一个在存储侧,一个在输入侧。**」
- 改前：`schema.ts` 有 10 行字段登记；`field-contract.ts` 的 `requireFragmentFields(fields)` 判的是**调用方声明的名字串**，与记录本身无关；`grep -rn "hostKey\|judgeFragmentHosts" app/src` ⇒ **0 命中**。
- 改后：`field-hosts.ts` **L47** `export const FIELD_HOSTS: readonly FieldHost[] = [` —— 10 行逐行给 `hostKey` 或 `missingHostReason`；**L82** `assertFieldHostTable()` 判「字段名同序同集合＋宿主键/原因互斥且非空」；**L122** `judgeFragmentHosts()` 出三态（有宿主且有值／有宿主但本条未带／**无宿主**）。
- **如实读数**（脚本 `E1 P3`）：无宿主项恰 4 条 —— `情感标签/情感强度/遗忘度/巩固级别`。这不是实现选择，是**存储记录没有这四个键**（记录形状在 `app/src/types/memory.ts`，**不在本单写域**）。

### P2 · 基础激活（幂律）

- 资产原样句：`记忆系统.md` **L254**「B_i = ln( Σ t_j^(-d) )」；**L257**「`t_j` = 第 j 次使用该记忆以来经过的时间;`d` = 衰减参数。」
- 改前（本单开工时已非缺）：`activation.ts` 已是幂律、`retrieve()` 组内调用 `activationAt`。
- 本单：**未改一行**。判据 `E2` 用独立算式复算（`2^-0.5 + 1^-0.5` ⇒ `0.5347999967395703`，函数读数同值）＋「检索降序逐条复算」＋「`d` 缺 ⇒ `undetermined`」＋负控制「旧式指数半衰 ≠ 幂律」。

### P3 · 检索概率（sigmoid）进通路

- 资产原样句：`记忆系统.md` **L270**「P(A) = 1 / (1 + e^((τ − A_i) / s))」；**L273**「`τ` = 检索阈值;`s` = 噪声参数。」；**L277–279**「`s` 小 → 精确…`s` 大 → 模糊」。
- 改前：`library.ts` 的 `retrievalProbability()` 只对**单条**给定激活值求值，无调用方；库级读数不存在。
- 改后：`retrieval-probability.ts` **L60** `export function retrievalProbabilities(` —— 逐条 `A_i`（`activationAt`）→ `P(A_i)`，概率降序（同概率按 id 升序），`d`/`τ`/`s` 任一未传即 `undetermined`（逐条或整体，**不补 0**），`thresholdKind` 随产出报出。
- **不替换** `retrieve()`：硬阈值门是阶段 5 已成的机制，替换它＝改口径（不在本单）；本条只把 sigmoid 补成**可调用的库级通路**。

### P4 · 艾宾浩斯四点 → 运行时曲线

- 资产原样句：`记忆系统.md` **L306**「遗忘率**起初最快,后逐渐减慢**,到最后保持水平不再降低:」；**L310**「| 20 分钟 | ~58%(遗忘 41.8%) |」；**L311**「| 1 小时 | 44.2% |」；**L312**「| 1 天 | 33.7% |」；**L313**「| 1 周 | 25% |」。
- 改前：`ebbinghaus-retention.ts`（49 行）只有 `RETENTION_SHAPE`（形状句字符串）＋`RETENTION_POINTS`（四点登记）＋`requireRetentionPoint`（拒收表外点）；**没有可求值的曲线**，形状句也**不可机检**。
- 改后（同一件追加，既有 49 行一字未改）：**L72** `RETENTION_TAIL_RULE`（L306 原样）；**L96** `RETENTION_DOMAIN`（**由 `RETENTION_POINTS` 派生**：保留率只登记在一处，本表不重复写数；分钟数由单位换算 `UNIT_MINUTES` 得 20/60/1440/10080）；**L114** `retentionAt()`；**L141** `retentionShapeViolations()`。
- 口径（只做资产说过的事）：恰在四点 ⇒ 查值；晚于 `1 周` ⇒ **平尾**取最后一点（L306「到最后保持水平不再降低」）；**两点之间／首点之前 ⇒ `undetermined`**（插值形式文档未载，不线性化代拟）。

### P5 · 三触发接到巩固写点

- 资产原样句：`记忆系统.md` **L366**「| **情感强度** | ≥ 8 自动触发 |」；**L367**「| **检索频率** | 被**连续 3 轮以上**检索 |」；**L368**「| **显式标记** | 用户 明确要求记住(`//记住`) |」。
- 改前：`consolidation-triggers.ts` 只判定；`consolidation.ts` 只写 `retentionCeiling`；无任何函数把两者相连（`grep -rn "judgeConsolidationTriggers(" app/src --include=*.ts` 除定义外 **0 命中**）。
- 改后：`consolidation-wiring.ts` **L68** `export function consolidateOnTrigger(` —— 先判条目在场（不在库 ⇒ **抛错**，无论触发与否）→ `judgeConsolidationTriggers` → 未触发：`consolidation === null`、`library` **原样返回**、`skippedReason` 写明「不按『普通』顶替」→ 触发：调 `applyConsolidation`（`η`/`F` 不传则下压部分 `undetermined`；「只降不升」照 PO-17 拒收）。
- **级别不代判**：`level` 由调用方给 —— 三级门槛（主表 `L369~L375︱N`）属**另一条**，不在本单。

## 二、缺口与未决项（如实登记，不当已完成）

1. **`缺口`：P1 的 4 个字段宿主**（`情感标签`／`情感强度`／`遗忘度`／`巩固级别`）。**阻塞何物**：`MemoryEntry` 的属性表在 `app/src/types/memory.ts`，**不在本单写域** ⇒ 加宿主＝越界。本单只把缺口变成机检读数（`E1 P3` 恰 4 条），**未另立影子表**（影子表＝两处真相，违反`一数据一登记`）。补法（交下一单）：在 `types/memory.ts` 里按 L209／L210／L215／L216 加四个键，并把 `FIELD_HOSTS` 对应行的 `hostKey` 填上、`missingHostReason` 改 `null` —— 届时 `assertFieldHostTable` 的互斥判据会强制两者一致；`E1 P9`（多出的键恰 5 个）会同时变红，提醒同步更新本表。
2. **`缺口`：四点之间的插值形式**。**阻塞何物**：`retentionAt()` 在两点之间只能 `undetermined`（资产只给四点、未说怎么连）。补法：需所有者裁定线性／幂律拟合（两说各引一处：L306 只给「逐渐减慢」，L310–313 只给四点），本单**不替其选**。
3. **`缺口`：巩固级别不推**。`consolidateOnTrigger` 的 `level` 必须由调用方给；三级门槛（普通 100／重要 60／核心 20）是主表 `L369~L375︱N` 那条，本单未接。
4. **`缺口`：`retrieve()` 仍是硬阈值门**。sigmoid 已可调用，但**未替换**检索门（替换＝改已成的机制）。要替换须所有者裁「门是概率抽样还是硬阈值」。
5. **`缺口`：`η`／`F` 仍由调用方传**（`consolidation.ts` 的既有口径：不代取批准文件）。本单未改。

## 三、判据与负控制（脚本＝清单）

- 判据件：`app/selfcheck/check-batch-memory.mjs`（**只读、零写盘** ⇒ 被总闸自动收集；218 行）。
- 判据项＝`E1…E5`（对应上表 5 条）＋`E0`（清单自证：条数、id 唯一、每项非空）。**本件不另写「应满足…」式文字清单。**
- **负控制 14 条，全部真报错**（脚本读数 `负控制全部真报错（14/14）`）：投影表少一行／宿主键空串／无宿主不写原因／旧式指数半衰≠幂律／未来使用时刻／`s=0`／`s` 未传／负时长／非数时间点／形状反了（起初最慢）／保留率回升／条目不在库／只降不升／显式标记非原样字面。
- 退出码三态：**0** 全通过 · **1** 有 FAIL · **2** 前置不满足（dist 未建）或**负控制未响 ⇒ 判据作废**。

## 四、读数（本单实测；命令原样）

| 命令 | 退出码 | 读数（尾段） |
|---|---|---|
| `"$n" app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json` | **0** | 无输出（干净构建）。⚠️ 期间曾 **exit 2**，报错件＝`app/src/core/init/param-rows-reconcile.ts(15,65): error TS2835` —— **他人 scope 的在途文件**（`init` 模块并行单）；该件修好后复跑 exit 0，**本单源件未因此改动** |
| `"$n" app/selfcheck/check-batch-memory.mjs` | **0** | `[check-batch-memory] PASS 50/50 ｜ 判据项 E1=12 E2=6 E3=8 E4=11 E5=9 E0=4 ｜ 负控制全部真报错（14/14）` |
| `"$n" app/selfcheck/check-code-health.mjs` | **0** | 六条红线全 PASS；`文件=387`；`债额=3`（未增）；7 条负控制全部「有效」。**过程事实**：本单首版把 9 行导出直接追进 `index.ts`（395 → 405 行）⇒ ① 红线 `core/memory/index.ts:405` **真报错（exit 1）**；改为聚合件 `batch-memory-exports.ts` ＋ `index.ts` 一行 `export *`（398 行）后转绿 |
| `"$n" app/selfcheck/check-all.mjs` | **1** | 复跑读数 `{"total":183,"passed":156,"failed":2,...}`；失败两件＝`check-invariants-world.mjs`／`check-miss-world18.mjs` —— **并行单（world 模块）的在途件**，本单**未触碰**；本单新增件 `check-batch-memory.mjs` 被自动收集且通过（153 → 156 中含并行单陆续转绿，本单只占 +1） |
| `"$n" app/selfcheck/check-citations.mjs .` | **0** | `CITATIONS total=1783 exact=1152 lineoff=224 textmismatch=0 undecided=407`（全局读数，含他人在途件；按 §6 只作**交付前置条件**，不作「无错」证明） |
| `"$n" app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js -p _tmp/batch-memory/tsconfig.memory.json` | **0** | 记忆模块＋`types`＋`numeric` 的**范围内**类型检查（构建被他人在途件卡住时用的替代读数；`include` 只到 `core/memory/**`、`types/**`、`core/numeric/**`） |

## 五、写域与影响面（只报事实，不作「无影响」断言）

- **新件 4**：`field-hosts.ts`、`retrieval-probability.ts`、`consolidation-wiring.ts`、`batch-memory-exports.ts`（均 ≤138 行）。
- **改件 2**：`ebbinghaus-retention.ts`（**只追加**，既有 49 行一字未改）、`index.ts`（**只追加 3 行**：2 行注释＋1 行 `export *`；既有 395 行一字未改）。
- **写入口未增**：本单不写库、不写盘（`check-code-health ⑥` 读数 `条数=5 ＝ 期望=5`）。
- **未改既有函数签名**：`applyConsolidation`／`judgeConsolidationTriggers`／`writeMemory`／`retrieve`／`retrievalProbability` 一律原样调用，未改其行为。
- **写域外一字未改**（`app/dist/**` 只由 `tsc` 生成）。

---

本件只记录**改了什么、跑了什么、还缺什么**；**不宣称任何「无损失／无影响／等价」**。条款解释权在所有者。
