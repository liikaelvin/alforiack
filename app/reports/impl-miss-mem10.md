# impl-miss-mem10 —— 记忆侧「未见」第十组三条结构实现（`miss-mem10`）

- 单号：`miss-mem10`（swarm run「继续：补核剩余处置＋主表降级＋未见三组＋六件单跑＋入账」）；执行：dev-core。
- 写域（派单指定）：`app/src/core/memory/**`、`app/selfcheck/check-miss-mem10.mjs`、本文件、`_tmp/miss-mem10/**`。
  本单**自己写**的件＝§0-2 表内 5 件（`index.ts` 为**纯追加导出**，未删改既有行）。
- 依据件（**只读**）：资产 `记忆系统.md` L372–L380（§6.3）／L549–L560、L620–L629（§九·五）；
  `app/reports/{impl-miss-mem{,2,3,4,5,7,8,9}.md,coverage-progress.md,design-code-pending-master.md}`。这些依据件**一行未改**。
- 选条口径（**本单自定，非所有者口径**）：态＝**未见**（`app/src/**` 0 命中，先查后写见 §0-1）
  ∧ 落点在 `core/memory/**` ∧ 与历批 9 组**不重复** ∧ **不需取值**（值未载处留钩子、缺则抛错）。
- 数值纪律（R9）：三个新源件里**新增数值常量＝0 个**（只有资产行号标注与「≤5」等既有落点的旁引，未重抄）。
- 绑定的 Node：`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`（下称 `$n`）。
  本工作区**不是 git 仓库**（无 diff／commit 可采）。

## 0-1 · 重复性核对（先查后写）

| 历批件 | 已落 | 本单是否碰 |
|---|---|---|
| `impl-miss-mem{,2,3,4,5}.md` | 九字段／mem_weight·mem_mood／重要性／竞争抑制／三级门槛／睡眠巩固／注入／核心表上限·成长值求和封顶 | 否（本单三条是「判据／不衰减／禁公式」，与上述落点不同导出名） |
| `impl-miss-mem7.md` | L216／L227–229／L231–245（激活值 vs 遗忘度） | 否（不同节、不同导出名） |
| `impl-miss-mem8.md` | §〇·五 L15–59（三线／时机分档／冲击形状） | 否 |
| `impl-miss-mem9.md` | §8.1 三条边／§11.2 噪声 s／§十 七条原则 | 否 |
| `core/memory/{growth-value,core-memory-table,consolidation-level,…}.ts` | 求和不取平均／整体封顶／≤5 上限／替换由模型决定／档位值 | **一行未改**（只读） |

改动前实查（本单实跑，读数原文，日志 `_tmp/miss-mem10/grep-after.log` 的「改前」侧见下）：
`grep -rn "定义她是谁|最重要的记忆" app/src --include=*.ts` ⇒ **0 命中**；
`grep -rn "脆性" app/src --include=*.ts` ⇒ **0 命中**；
`grep -rn "越成形|阈值随成长" app/src --include=*.ts` ⇒ **0 命中**。
改后同一检索只命中本单三件（＋`index.ts` 的导出行）：`core-memory-criterion.ts`／`growth-reversal.ts`／`growth-no-formula.ts`。

## 0-2 · 交付物与指纹（`sha256_16`）

| 文件 | 行数 | 字节 | sha256_16 |
|---|---|---|---|
| `app/src/core/memory/core-memory-criterion.ts`（**新增**·A） | 49 | 3061 | `aec6df32e4e4b29b` |
| `app/src/core/memory/growth-reversal.ts`（**新增**·B） | 40 | 3320 | `a5f7779e10626bfd` |
| `app/src/core/memory/growth-no-formula.ts`（**新增**·C） | 50 | 3988 | `ba565604e4fbd8f2` |
| `app/src/core/memory/index.ts`（**改：＋26 行纯追加导出**，无删改） | 227 | 8102 | `960ac087569703d1` |
| `app/selfcheck/check-miss-mem10.mjs`（**新增**） | 52 | 5771 | `25e5cafcb3f43ebc` |

- 三件源件＋机检件**均在派单「≤60 行」之内**（49／40／50／52）。
- 指纹计法原样：`$n -e "const{readFileSync}=require('fs'),{createHash}=require('crypto');const b=readFileSync(process.argv[1]);console.log(b.length+'B '+createHash('sha256').update(b).digest('hex').slice(0,16))" <文件>`。
- ⚠️ 本文件上表**自指不可闭合**（回填本行即改本件）⇒ 本件终值以核对方自算为准。

## 1 · 三条（每条：资产行号＋原样句 ⇒ 改前 ⇒ 改后 ⇒ 判据）

### A · **核心记忆＝定义她是谁的时刻，不是「最重要的记忆」**（资产 L372–L380，§6.3 末行＋注解）

- 出处原样句：L376「| **核心** | 20 | 高 | **几乎不可遗忘,定义"她是谁"的时刻** |」；L378「> **"核心记忆 = 定义她是谁的时刻"** 这一句很重要。」；
  L380「> **核心记忆不是"最重要的记忆",是"她之所以是她的那些记忆"。**」
- 改前：「定义她是谁」「最重要的记忆」在 `app/src` **0 命中** ⇒ 核心记忆的**入选判据**无处可查：
  调用方可以把「重要性最高／分数排序」当作选核心记忆的依据，**代码不报错**。（既有落点只覆盖「上限 ≤5」与「替换由模型决定」。）
- 改后（`core-memory-criterion.ts`）：`CORE_MEMORY_DEFINITION`（L378）／`CORE_MEMORY_NOT_MOST_IMPORTANT`（L380）／`CORE_MEMORY_NEAR_UNFORGETTABLE`（L376）
  ＋ `requireCoreMemoryCriterion({basis, selectedByRanking})`：按排序入选 ⇒ **抛错**；空依据 ⇒ **抛错**。**不是写入口**：只判不写、不建表。
- 判据（机检 A1／A2）：定义句／拒收句字面**等于** L378／L380 且禁「按重要性排序」；桩 A1n（`sort((x,y)=>y.importance-x.importance)`）在同一条判据下**不过**。

### B · **成长值不衰减；它的「回退」＝核心记忆的回退（脆性）**（资产 L620–L629，§九·五）

- 出处原样句：L620「### 它**不衰减**,也不需要衰减」；L622「**因为"遗忘"由核心记忆表的替换来实现:**」；
  L625「一条核心记忆被替换  →  它的偏移同时消失」；L628–L629「**所以成长值不需要自己的遗忘机制。它的"回退"就是记忆的回退——／**而那正是我们说的「脆性」。**」
- 改前：「脆性」在 `app/src` **0 命中** ⇒ 「成长值有没有自己的衰减／回退从哪来」无处可查：
  调用方可以给成长值挂一条衰减率，**代码不报错**（`growth-value.ts` 只落求和／封顶／不单独存储）。
- 改后（`growth-reversal.ts`）：`GROWTH_NO_DECAY_RULE`（L620）／`GROWTH_FORGETTING_BY_REPLACEMENT`（L622）／`GROWTH_REVERSAL_NOTE`（L628–629）
  ＋ `requireNoGrowthDecay(spec)`：`decayRate`／`halfLifeEpochSeconds` **在场 ⇒ 抛错**（不静默忽略、不取 0 顶替）；
  `requireReversalFromReplacement(spec)`：触发不是「核心记忆替换」⇒ **抛错**；被替换清单为空 ⇒ **抛错**。**不是写入口**：不改 `GrowthValueOutcome`。
- 判据（机检 B1／B2）：三句原样在场 ＋ **无衰减参数默认值**；桩 B1n（`decayRate: 0.1`）在同一条判据下**不过**。

### C · **「越成形越难被改」是模型的判断，不许写成「阈值随成长上升」的公式**（资产 L549–L560，§九·五）

- 出处原样句：L551「**相悖的事冲击变大、回退程度也变大——这两件都是模型的判断,不是代码的公式。**」；
  L555「| **冲击有多大** | 模型读**核心记忆**——它知道那些事定义了她 |」；L556「| **该不该回退** | 模型决定核心记忆的替换 |」；
  L558「> ⚠️ **不要给这件事写一个"阈值随成长上升"的公式。**」；L559「> **那是把一个语义判断硬写成数值——而"给参数正当,给结论越界"。**」
- 改前：「越成形」「阈值随成长」在 `app/src` **0 命中** ⇒ 没有一处拦住把语义判断硬写成数值的写法，**代码不报错**。
- 改后（`growth-no-formula.ts`）：`GROWTH_JUDGEMENTS`（L555／L556 两行，附 `line`）／`GROWTH_NO_NEW_MECHANISM`（L549）／
  `GROWTH_NO_THRESHOLD_FORMULA`（L558）／`SEMANTIC_JUDGEMENT_AS_NUMBER`（L559）
  ＋ `requireNoGrowthThresholdFormula({name, drivenBy})`：`drivenBy === '成长值'` ⇒ **抛错**；无名 ⇒ **抛错**（本函数**不产出任何系数**）；
  `requireModelJudgement({what, by})`：判方不是「模型」⇒ **抛错**；判断项不在两行内 ⇒ **抛错**。**不是写入口**：不建表、不写状态。
- 判据（机检 C1／C2）：两句判断归模型 ＋ 两条禁令原样在场，且源件内**无数值公式**；桩 C1n（`(growth) => 0.5 + 0.1 * growth`）在同一条判据下**不过**。

**未新增写入口（只读读数）**：`check-code-health` 末行 `写入口=5`（清单仍为 `POST /init/archive|compile|confirm|restart|/turn`），**本单未改 `app/src/adapters/ui-api.ts`**。

## 2 · 断言与负控制（3 条）

`app/selfcheck/check-miss-mem10.mjs`：**7 条断言** · **负控制 3 条**（A1n／B1n／C1n，与 3 条断言**共用同一条判据**）。
负控制口径：脚本内另写同形状桩（源码文本变体），用**同一条判据**对桩求值 ⇒ 桩必须**不被判过**。本单实跑读数：

| 负控制桩 | 注入的坏东西 | 读数 |
|---|---|---|
| A1n | 按重要性排序选核心记忆（`sort((x,y)=>y.importance-x.importance)`） | 桩含排序 ⇒ 同判据**不过** |
| B1n | 给成长值配衰减率（`{ decayRate: 0.1 }`） | 桩有衰减率 ⇒ 同判据**不过** |
| C1n | 阈值随成长上升写成数值公式（`0.5 + 0.1 * growth`） | 桩含数值公式 ⇒ 同判据**不过** |

⚠️ 本件检什么、不检什么（如实申报，**不含**「等价／无损失」一类断言）：本件读三个新源件的**源码文本**
（原样句、拒收分支在场、无默认值／无排序／无公式、引用行号与资产原文双向对齐），**不 import 任何模块** ⇒
**运行期行为不由本件证明**；运行期读数见 §3 第 5 行（`_tmp/miss-mem10/exec-test.mjs`，**非**总闸件、**不属** `app/selfcheck/**`）。

## 3 · 回归读数（本单实跑；命令与退出码，cwd＝工作区根）

| # | 命令 | 退出码 | 尾部（原文） |
|---|---|---|---|
| 1 | `$n app/selfcheck/check-miss-mem10.mjs` | **0** | `[check-miss-mem10] 断言 7 条 · 负控制 3 条 · FAIL 0 · 全过` |
| 2 | `$n app/selfcheck/check-all.mjs --filter miss-mem10` | **0** | `{"total":134,"passed":1,"failed":0,"skipped":133,"exit":0,...}` ⇒ 本件**真被总闸执行** |
| 3 | `$n app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json` | **0** | （无输出；产物落 `app/dist/**`，含本单三件） |
| 4 | `$n app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js -p _tmp/miss-mem10/tsconfig.mem10.json`（**范围**：`core/memory`＋`types`＋`core/numeric`） | **0** | （无输出）⇒ 记忆侧子树单独编译通过 |
| 5 | `$n _tmp/miss-mem10/exec-test.mjs`（**运行期**，从 `app/dist` 导入三件） | **0** | `[exec-test miss-mem10] 断言 15 条 · FAIL 0 · 全过`（合规输入判过／坏输入**真抛错**两头都试） |
| 6 | `$n app/selfcheck/check-source-newer-than-dist.mjs` | **0** | `[src-newer] 源 .ts=293；stale=0；missing=0` |
| 7 | `$n app/selfcheck/check-dist-sync.mjs` | **0** | `[dist-sync] 源 .ts=293;dist .js=293;.d.ts=293;.js.map=293` ⇒ `PASS —— 一一对应=true` |
| 8 | `$n app/selfcheck/check-code-health.mjs` | **0** | `[check-code-health] …写入口=5` |
| 9 | `$n app/selfcheck/check-all.mjs` | **0** | `{"total":135,"passed":112,"failed":0,"skipped":23,"exit":0,"failures":[]…}` |
| 10 | `$n app/selfcheck/check-citations.mjs` | **0** | `CITATIONS total=1671 exact=1130 lineoff=202 textmismatch=0 undecided=339` |

- 命令 1–9 都是在**最后一次改动之后**跑的；本单**没有**为跳过去改任何断言，**没有**放宽任何既有判据。
- 关于命令 3：派单「凡改 `app/src/**` 的单，末尾自己跑构建」⇒ 本单在最后跑**全树构建**（`outDir=dist`）；
  另跑一次**记忆侧子树** `--noEmit`（命令 4）把本单三件从并行单的噪声里单独隔出。
  首次全树构建曾因 `app/src/core/world/modulation-paths.ts(49,3) TS2322`（**不在本单写域**）退出 2；
  该读数是并行单的**中间态**，重跑时已消失（`_tmp/miss-mem10/build.log` 为末次读数）。**本单不认领该期的归属与结论**。
- 关于命令 10：`check-citations` 会**覆盖写出** `app/reports/citation-audit.md`（该工具的既有行为，**不是**本单手写）；本单未改该件内容。
- 读数原始输出另存：`_tmp/miss-mem10/{check,build,build-scoped,exec-test,check-all,grep-after,check-source-newer-than-dist,check-dist-sync,check-code-health}.log`。

## 4 · 未决项（**本单不替所有者裁**）

- **O-A**（全单）：三条的「未见」资格与「十条一组」的编组＝**我方推演**——它们出自 `记忆系统.md` 的 §6.3 末两行与 §九·五 的 L549–560／L620–629，
  而 `design-code-pending-master.md` 的 MEM 片（L64–66）**未登记这三处**，故**无主表条目／编号可锚**；是否计入「未见 211」分母**由所有者裁**。
- **O-B**（A 条）：`requireCoreMemoryCriterion` 的「空依据即拒收」＝**我方推演**的护栏（非所有者原话）；「按排序入选」只按 `selectedByRanking` 这一**申报位**判，
  若调用方漏报，本件拦不住——该申报位的强制力**由核验方判**。
- **O-C**（B 条）：衰减率／半衰期的**量值文档未载** ⇒ 一律只做「在场即拒收」，本单**不代拟**；
  `reversedBy === '核心记忆替换'` 这个字面口径＝**本单定名**（资产只给「由核心记忆表的替换来实现」的机制句），是否等于所有者口径**由核验方判**。
- **O-D**（C 条）：`drivenBy === '成长值'` 的拒收只针对**申报位**；「判断项只登记两件」是照 L553–L556 表的**实读行数**，不是本单扩写。
- **O-E**（全单）：机检件的**分辨力**（沙盒注入即红）由核验方另建仪器判；本件只做只读静态判据。
- **未自证项**：本单**不写**「无损失／无影响／等价／不影响别处」一类断言；账本（`coverage-progress.md`）按派单**不由本单写**；
  `index.ts` 的**纯追加导出**是否影响别处、以及并行单的 `check-all` 归属，**不由本单判**。
