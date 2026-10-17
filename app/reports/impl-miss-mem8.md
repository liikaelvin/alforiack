# impl-miss-mem8 —— 记忆侧「未见」第八组三条结构实现（`miss-mem8`）

- 单号：`miss-mem8`（swarm run「修两处红＋补《UI 计划》＋未见两组＋重建＋入账」）；执行：dev-core。
- 写域（派单指定）：`app/src/core/memory/**`、`app/selfcheck/check-miss-mem8.mjs`、本文件、`_tmp/miss-mem8/**`。
  本单**自己写**的件＝下表 5 件（`index.ts` 为**纯追加导出**，未改既有行）。
- 依据件（**只读**）：资产 `记忆系统.md` L15–35／L37–45／L50–59；`design-code-pending-master.md`（主表 22 片）；
  `design-code-memory.md` / `design-diff-memory.md`（MEM 侧 21／20 条判定表）；`coverage-progress.md`（已落 36 条锚）。
  这些依据件**一行未改**。
- 选条口径（**本单自定，非所有者口径**）：态＝**未见**（`app/src/**` 0 命中，先查后写见 §1 逐条）
  ∧ 落点在 `core/memory/**` ∧ 与历批 7 组**不重复** ∧ **不需取值**（值未载处留钩子、缺则抛错）。
  **口径来源**：三条的「未见」判定＝**我方推演**（本节 §〇·五 未登记在主表 22 片里，故无主表条目可锚）；
  各条所引的**资产原样句**属所有者原话（§1 逐条给出）。
- 数值纪律（R9）：三个新源件里新增数值常量＝**0 个**（只有资产行号 L19–21／L43–45／L54–55 的行号标注）；
  「增益上限」「间隔极短」的量值文档未载 ⇒ **不代拟**，由调用方传入，缺 ⇒ 抛错（§1 C／B）。
- 绑定的 Node：`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`（下称 `$n`）。
  本工作区**不是 git 仓库**（无 diff／commit 可采）。

## 0-1 · 重复性核对（先查后写）

| 历批件 | 已落 | 本单是否碰 |
|---|---|---|
| `impl-miss-mem{,2,3,4,5,7}.md` | MEM 片 16 条 N ＋ L216／L227–229／L231–245 | 否（本单作于 **§〇·五 L15–59**，历批 0 覆盖） |
| `check-miss-mem{,2,3,4,5,7}.mjs` | 六件机检 | 本单新增第七件（**只读**，见 §2） |
| `library.ts`／`oblivion.ts`／`mood-quantities.ts` 等既有件 | 检索概率／遗忘度／三情绪字段 | **一行未改** |

改动前实查（本单实跑，读数原文）：`grep -rn "三条线|共同上游|编码后|损害" app/src` ⇒ **0 命中**；
`grep -rn "非单调|倒 U|要旨|外围|共线" app/src` ⇒ 仅 1 条**无关**命中（`oblivion.ts` 的「情感共鸣唤起」，非本节）；
`emo_arousal` 在 `app/src` 仅 4 命中（`numeric/vad.ts` 等**情绪侧**），**未**接到记忆写入的增益上。

## 0-2 · 交付物与指纹（`sha256_16`）

| 文件 | 行数（`wc -l`） | 字节 | sha256_16 |
|---|---|---|---|
| `app/src/core/memory/emotion-memory-lines.ts`（**新增**·A） | 52 | 3176 | `7470c984bdcbe8f9` |
| `app/src/core/memory/arousal-timing-effects.ts`（**新增**·B） | 48 | 2728 | `83baa79bd40fed5b` |
| `app/src/core/memory/shock-gain-shape.ts`（**新增**·C） | 50 | 2882 | `5ec56bcd3f2f3f39` |
| `app/src/core/memory/index.ts`（**改：＋21 行纯追加导出**，无删改） | 186 | 6529 | `48acfe68f1aea823` |
| `app/selfcheck/check-miss-mem8.mjs`（新增） | 58 | 5927 | `04efc1049947497c` |

- 三件源件 ＋ 机检件**均在派单「≤60 行」之内**（52／48／50／58）。
- 指纹计法原样：`$n -e "const{readFileSync}=require('fs'),{createHash}=require('crypto');const b=readFileSync(process.argv[1]);console.log(b.length+'B '+createHash('sha256').update(b).digest('hex').slice(0,16))" <文件>`。
- ⚠️ 本文件上表**自指不可闭合**（回填本行即改本件）⇒ 本件终值以核对方自算为准（`_tmp/miss-mem8/*.log` 另存当时读数）。

## 1 · 三条（每条：资产行号＋原样句 ⇒ 改前 ⇒ 改后 ⇒ 判据）

### A · **情绪与记忆之间的三条线（禁「情绪→记忆」直连边）**（资产 L15–35，§〇·五）

- 出处原样句：L19「| **一 · 增益** | **她有多激动,决定了这条记忆有多重** | **一个数**(权重),不是一条数据 |」；
  L20「| **二 · 标记** | **她当时是什么心情,被打在这条记忆上** | **条目上的两个字段**(见下) |」；
  L21「| **三 · 共同上游** | **「这事重要吗」这个判断,同时决定了她的情绪与这条记忆的分量** | —— **评价层是共同上游** |」；
  L25「**文献里"情绪给记忆发一条消息"的说法不存在。**」；L34「**即:评价层判定"这重要/显著",而那个判定既产生了情绪、又设定了记忆的分量、又提供了标记。**」；
  L35「**不是情绪去找记忆,是它们两个都被同一件事点亮。**」
- 改前：本节**整节无落点**（§0-1 的 0 命中）⇒ 「几条线」「谁是发送方」在代码里**无处可查**：
  调用方可以把「情绪」当成记忆分量／标记的发送方，也可以凭空发明第四条线，**代码不报错**。
- 改后（`emotion-memory-lines.ts`）：`MEMORY_EMOTION_LINES`（三项名单，L19–21 表首列原样）＋
  `LINE_PRODUCT_SHAPES`（三栏产物形状原样）＋ `requireMemoryEdgeSource(line, source)`：
  线名不在三条之内 ⇒ **抛错**；来源不是 `MEMORY_EDGE_SOURCE`（＝评价层的显著性判定，L34）⇒ **抛错**（L25 明禁「情绪→记忆」）。
  **不是写入口**：本件**不写记忆库**、不新增写入路径（§0-3）。
- 判据（机检 A1／A2）：三线名单**字面等于**资产三项且顺序一致（**实读比对**）；桩 A1n（两条线）在同一条判据下**不过**。

### B · **唤起增益按发生时机分档（提取时一律损害）**（资产 L37–45，§〇·五）

- 出处原样句：L39「**原写「过阈就增强」。文献说不是:**」；L43「| 编码**前 / 中** | **损害** —— 除非间隔极短且材料与它直接相关 |」；
  L44「| 编码**后** | **增强** |」；L45「| **提取**时 | **一律损害** |」
- 改前：检索词「编码后」「损害」在 `app/src` **0 命中** ⇒ 「过阈就增强」这个被文献推翻的写法**没有任何代码侧约束**：
  调用方可以把三档全按「增强」处理，或把「提取时」也当增强，**代码不报错**。
- 改后（`arousal-timing-effects.ts`）：`AROUSAL_TIMING_ROWS`（三行**逐行照抄** L43–45）＋
  `EXTRACTION_ALWAYS_HARMFUL`（L45 的强调：**提取时一律损害**，哪怕编码后那档增强）＋
  `arousalEffectAt(timing)`（未载时机 ⇒ **抛错**，不兜底成「增强」）＋
  `requireEncodingHarmException({intervalExtremelyShort, materialDirectlyRelated})`（L43 的「除非」：两项必须同时 `true`；
  **「极短」的秒数文档未载 ⇒ 不代拟**）。
  **不是写入口**：只判档位与例外，不写记忆库。
- 判据（机检 B1／B2）：三档效应读数为 损害／增强／损害 且与 L43–45 逐字对齐；桩 B1n（三档一律「增强」）在同一条判据下**不过**。

### C · **「冲击」的形状＝一个增益函数（emo_arousal 主 ＋ 负性效价修正项）**（资产 L50–59，§〇·五）

- 出处原样句：L54「| 一个**事件触发器**(某维 ≥ θ 就记一条) | **一个增益函数**(非单调,有上限) |」；
  L55「| 由**负性维度**定义 | **`emo_arousal` 为主**;负性效价做**修正项** |」；
  L58「**唤起增强是**自动的**、分心任务下仍在;效价增强依赖受控编码、一分心就消失。**」；L59「**所以把"冲击"完全压在负性维度上,会丢掉最稳的那条机制。**」
- 改前：检索词「共同上游」「损害」「要旨」在 `app/src` 0 命中 ⇒ 「冲击＝增益函数」这条形状改**无落点**：
  调用方可以继续按「某维 ≥ θ 就记一条」写，也可以把负性维度当主项，**代码不报错**。
- 改后（`shock-gain-shape.ts`）：`SHOCK_SHAPE_NOTE`（与「事件触发器」的对照原样）＋
  `SHOCK_PRIMARY_TERM = 'emo_arousal'`／`SHOCK_CORRECTION_TERM = '负性效价'`＋
  `requireShockTerms({primary, correction})`（主项不是 `emo_arousal` 或修正项不是负性效价 ⇒ **抛错**，L55／L59）＋
  `requireGainCap(cap)`（L54「**有上限**」：**上限值文档未载** ⇒ 必须由调用方给有限数，缺 ⇒ **抛错**，不许当作「无上限」）。
  **不是写入口**：只判形状与主辅项，不写记忆库。
- 判据（机检 C1／C2）：主项／修正项**字面等于** L55 两项、形状声明含「非单调,有上限」；桩 C1n（主项写成负性效价）在同一条判据下**不过**。

**未新增写入口（只读读数，不判性质）**：`app/src/adapters/ui-api.ts` 的 `WRITE_ACTIONS` 恰 **5** 条（本单未改该件）；
本单三个新源件**皆不写库**（无 `writeFileSync` 一类调用，也不改 `writeMemory` 签名）。

## 2 · 断言与负控制（≥2）

`app/selfcheck/check-miss-mem8.mjs`：**7 条断言** · **负控制 3 条**（A1n／B1n／C1n，与 3 条断言**共用同一条判据**）。
负控制口径：**另写同形状桩**（桩不是读进来的文件，而是脚本内的常量名单），用**同一条判据**对桩求值 ⇒ 桩必须**不被判过**。

⚠️ **本件检什么、不检什么**（如实申报，**不含**「等价／无损失」一类断言）：本件读三个新源件的**源码文本**
（名单字面、分档表、拒收分支文本、引用行号与资产原文逐字对齐），**不 import 任何模块** ⇒ **运行期行为不由本件证明**
（理由：`check-all.mjs` 按「含写盘调用」跳过含写操作者、按「含 spawn」跳过多进程者；本件走只读静态判据）。
运行期读数见 §3 第 3 行（`_tmp/miss-mem8/exec-test.mjs`，**非**总闸件、**不属** `app/selfcheck/**`）。

| 负控制桩 | 注入的坏东西 | 读数（本单实跑） |
|---|---|---|
| A1n | 三条线名单只写两条 | 桩＝2 项 ≠ 真 3 项 ⇒ 同判据**不过** |
| B1n | 三档效应一律写成「增强」 | 桩增强档＝3 ≠ 真 1 ⇒ 同判据**不过** |
| C1n | 主项写成「负性效价」 | 与 L55 字面不符 ⇒ 同判据**不过**；运行期该输入**真抛错**（§3 第 3 行） |

## 3 · 回归读数（本单实跑；命令与退出码）

| # | 命令（cwd＝工作区根） | 退出码 | 尾部（原文） |
|---|---|---|---|
| 1 | `$n app/selfcheck/check-miss-mem8.mjs` | **0** | `[check-miss-mem8] 断言 7 条 · 负控制 3 条 · FAIL 0 · 全过` |
| 2 | `$n app/selfcheck/check-all.mjs --filter miss-mem8` | **0** | `"total":116,"passed":1,"failed":0,"skipped":115,"exit":0` ⇒ 本件**真被总闸执行**、不在 `skipList` |
| 3 | `$n _tmp/miss-mem8/exec-test.mjs`（**运行期**，从 `_tmp/miss-mem8/out` 导入三件） | **0** | `[exec-test miss-mem8] 断言 9 条 · FAIL 0 · 全过`（合规输入判过／坏输入**真抛错**两头都试） |
| 4 | `$n app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json --outDir _tmp/miss-mem8/out` | **0** | （无输出；产物落 `_tmp/miss-mem8/out/**`，**未写 `app/dist/**`**） |
| 5 | `$n app/selfcheck/check-all.mjs` | **1** | `"total":116,"passed":94,"failed":3,"skipped":19`；`failures`＝`check-dist-sync`／`check-owner-attribution`／`check-time-sweep` |
| 6 | `$n app/selfcheck/check-dist-sync.mjs`（单跑，只读读数） | **1** | `[dist-sync] **缺失 .js**(6):core/memory/arousal-timing-effects.js, …shock-gain-shape.js, core/protection/consequence-closure.js, …` |

- 命令 1／2／3 都是在**最后一次改动之后**跑的；本单**没有**为了跳过去改任何断言，**没有**放宽任何既有判据。
- 关于命令 4：派单要求「新增源文件**不得自建 dist**」⇒ 本单把 `tsc` 的 `--outDir` 指到 `_tmp/miss-mem8/out`，
  `app/dist/**` **未新增本单任何产物**（实查：`ls app/dist/core/memory/ | grep -E "emotion-memory|arousal-timing|shock-gain"` ⇒ 无输出）。
- 关于命令 5／6 的红：派单所载总闸基准（本单开始时）＝**failed=2**（`check-owner-attribution`／`check-time-sweep`）；
  本单读数＝**failed=3**，**多出的 1 项是 `check-dist-sync`**，其读数原文点名的 6 件缺失里 **3 件是本单源件、另 3 件
  属并行单**（`core/protection/*`）⇒ 这是「源件已落、`app/dist` 待由重建单统一重建」的**同一处状态**。
  **本单不认领该读数的归属与结论**（是否算本单所致、重建单何时消红，**由核验方／重建单判**）。
- 读数原始输出另存：`_tmp/miss-mem8/{check,exec-test,check-all,dist-sync}.log`（本单自跑时记录）。

## 4 · 未决项（**本单不替所有者裁**）

- **O-A**（全单）：三条的「未见」资格＝**我方推演**——它们出自资产 **§〇·五 L15–59**，而
  `design-code-pending-master.md` 的 MEM 片（L64–66）**未登记本节**，故**无主表条目／主表编号可锚**；
  该节是否计入「未见 211」分母、以及它的「片」归属**由所有者裁**。
- **O-B**（§3 第 5／6 行）：`check-dist-sync` 由**绿转红**，与本单未建 dist 有关（另 3 件属并行单）；
  本单**不声明**「无影响」，只给读数与文件清单。
- **O-C**（B／C 条）：**量值未载**的三处一律留钩子、缺失即抛错，本单**不代拟**——
  ① L43「间隔极短」的秒数；② L54「增益函数**有上限**」的上限值；③ L48「**倒 U**」的峰位。
- **O-D**（C 条）：L48「**另有倒 U 与"核心-外围"权衡** —— 唤起偏向**要旨**,牺牲**外围细节**」这一条
  **本单未落**（本单第三条只取 L52–55 的形状与主辅项）；它是否需另立一件**由核验方判**。
- **O-E**（A 条）：「评价层的显著性判定」是本单按 L34 原样句给 `MEMORY_EDGE_SOURCE` 起的**名字**，
  资产**未**给这个标识符；命名是否等于所有者口径**由核验方判**。
- **O-F**（全单）：机检件的**分辨力**（沙盒注入即红）由核验方另建仪器判；本件只做只读静态判据，
  运行期读数来自 `_tmp/miss-mem8/exec-test.mjs` ⇒ 该读数的**证据等级由核验方判**。
- **未自证项**：本单**不写**「无损失／无影响／等价／不影响别处」一类断言；账本（`coverage-progress.md`）
  按派单**不由本单写**；`index.ts` 的**纯追加导出**是否影响别处、以及 `app/dist/**` 的重建时机，
  **不由本单判**。
