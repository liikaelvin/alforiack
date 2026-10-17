# impl-miss-mem9 —— 记忆侧「未见」第九组三条结构实现（`miss-mem9`）

- 单号：`miss-mem9`（swarm run「夜跑轮：未见四组＋隐藏预设三机检＋残余处置＋重建＋入账」）；执行：dev-core。
- 写域（派单指定）：`app/src/core/memory/**`、`app/selfcheck/check-miss-mem9.mjs`、本文件、`_tmp/miss-mem9/**`。
  本单**自己写**的件＝§0-2 表内 5 件（`index.ts` 为**纯追加导出**，未改既有行）。
- 依据件（**只读**）：资产 `记忆系统.md` L427–L431／L488–L491／L697–L705／L725–L730（另有 L653–L655 作「装饰」规矩的旁证）；
  `app/reports/design-code-pending-master.md`（主表 22 片）、`app/reports/coverage-progress.md`（已落 36 条锚）、
  `app/reports/impl-miss-mem{,2,3,4,5,7,8}.md`（历批重复性核对）。这些依据件**一行未改**。
- 选条口径（**本单自定，非所有者口径**）：态＝**未见**（`app/src/**` 0 命中，先查后写见 §0-1）
  ∧ 落点在 `core/memory/**` ∧ 与历批 8 组**不重复** ∧ **不需取值**（值未载处留钩子、缺则抛错）。
  **口径来源**：三条的「未见」判定与「这条算第九组」＝**我方推演**；各条所引的**资产原样句**属所有者原话（§1 逐条给出）。
- 数值纪律（R9）：三个新源件里**新增数值常量＝0 个**（`100%`／`3 条` 只作 L699／L703 的原样引文出现，不是本单取值）；
  「s 偏大」的量值未载 ⇒ **不代拟**，由调用方传入并声明来源，缺 ⇒ 抛错（§1 B）。
- 绑定的 Node：`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`（下称 `$n`）。
  本工作区**不是 git 仓库**（无 diff／commit 可采）。

## 0-1 · 重复性核对（先查后写）

| 历批件 | 已落 | 本单是否碰 |
|---|---|---|
| `impl-miss-mem{,2,3,4,5,7}.md` | MEM 片 16 条 N ＋ L216／L227–229／L231–245 | 否（本单作于 §八·8.1／§十／§11.2） |
| `impl-miss-mem8.md` | §〇·五 L15–59（三线／时机分档／冲击形状） | 否（相邻但不同节，无重叠导出名） |
| `core/memory/{write-pipeline,core-memory-table,initial-activation,mood-quantities,injection,retrieval-triggers,…}.ts` | 六步流程／核心表／三输入／三情绪字段／注入三纪律／四触发 | **一行未改**（只读） |

改动前实查（本单实跑，读数原文，日志 `_tmp/miss-mem9/precheck.log`）：
`grep -rn "直接写情绪|记忆→评价|记忆候选" app/src` ⇒ **0 命中**；
`grep -rn "反固化|检索噪声" app/src` ⇒ 仅本单骨架件自身；
`grep -rn "关键原则|记忆不是全量保存|检索是被动的" app/src` ⇒ 仅本单骨架件自身。

## 0-2 · 交付物与指纹（`sha256_16`）

| 文件 | 行数 | 字节 | sha256_16 |
|---|---|---|---|
| `app/src/core/memory/interface-edges.ts`（**新增**·A） | 50 | 3005 | `7162059af0f0c563` |
| `app/src/core/memory/retrieval-noise.ts`（**新增**·B） | 55 | 2977 | `92776a1fcf169bf0` |
| `app/src/core/memory/core-principles.ts`（**新增**·C） | 57 | 4018 | `171c395956ea5770` |
| `app/src/core/memory/index.ts`（**改：＋15 行纯追加导出**，无删改） | 201 | 7117 | `161f329aa1aecc29` |
| `app/selfcheck/check-miss-mem9.mjs`（**新增**） | 56 | 5413 | `039b64478bed4542` |

- 三件源件 ＋ 机检件**均在派单「≤60 行」之内**（50／55／57／56）。
- 指纹计法原样：`$n -e "const{readFileSync}=require('fs'),{createHash}=require('crypto');const b=readFileSync(process.argv[1]);console.log(b.length+'B '+createHash('sha256').update(b).digest('hex').slice(0,16))" <文件>`。
- ⚠️ 本文件上表**自指不可闭合**（回填本行即改本件）⇒ 本件终值以核对方自算为准（`_tmp/miss-mem9/*.log` 另存当时读数）。

## 1 · 三条（每条：资产行号＋原样句 ⇒ 改前 ⇒ 改后 ⇒ 判据）

### A · **§8.1 三条跨模块接口的方向（且本模块没有一条直接写情绪的边）**（资产 L427–L431／L488–L491）

- 出处原样句：L429「| 一 | **冲击事件 → 生成长期记忆** | 感情 → 记忆 |」；L430「| 二 | **记忆 → 评价注入** | 记忆 → 评价 |」；
  L431「| 三 | **被注意到的世界事件 → 记忆候选** | 世界 → 记忆 |」；L490「> > **正确的是前者**:记忆进的是**评价**……**情绪再由评价产生**。」；
  L491「> > **本模块没有一条直接写情绪的边。**」
- 改前：检索词「直接写情绪」「记忆→评价」「记忆候选」在 `app/src` **0 命中** ⇒ 三条边的**方向**无处可查：
  调用方可以把「记忆 → 情绪」当直连边接上、也可以自造第四条边，**代码不报错**。
- 改后（`interface-edges.ts`）：`MEMORY_INTERFACE_EDGES`（三条**逐行照抄** L429–431 的边名与方向两栏，附 `line` 标注）＋
  `NO_DIRECT_EMOTION_EDGE`／`MEMORY_TO_APPRAISAL_NOTE`（L491／L490 原样）＋ `requireMemoryInterface(from, to)`：
  `记忆 → 情绪` ⇒ **抛错**（点明应写作 `记忆 → 评价`）；不在三条之内 ⇒ **抛错**（不代拟第四条边）。
  **不是写入口**：只判不收（无 `writeFileSync`、不改 `writeMemory` 签名、不新增写路径）。
- 判据（机检 A1／A2）：三条边名／方向**字面等于** L429–431 且禁直连边；桩 A1n（多一条 `记忆→情绪`）在同一条判据下**不过**。

### B · **§11.2 检索噪声 `s` 的取舍：反固化优先于稳定性**（资产 L725–L730）

- 出处原样句：L725「## 11.2 检索噪声 `s`:偏大」；L727「**取舍是明确的:反固化优先于稳定性。**」；
  L729「> `s` 太小 → 她**总是想起同样几件事** → **这是固化的另一种形式**。」
- 改前：检索词「反固化」「检索噪声」在 `app/src` **0 命中** ⇒ `s` 的**取舍方向**无处可查：
  调用方可以省掉 `s`（落到某个默认值）或取 0（`P(A)=1/(1+e^((τ−A)/s))` 在 `A≠τ` 处退化 ⇒ 检恒定取最强那条，
  正是 L729 点名的「总是想起同样几件事」），**代码不报错**。
- 改后（`retrieval-noise.ts`）：`NOISE_TRADEOFF`（L727 原样）／`NOISE_TOO_SMALL_EFFECT`（L729 原样）／
  `NOISE_MAGNITUDE_UNDETERMINED`（「偏大」量值未载的口径声明）＋ `requireNoiseParam({s, source})`：
  `s` 缺席／非有限／`≤ 0` ⇒ **抛错**；`source` 缺席或空 ⇒ **抛错**（不补默认值、不落 0）。
  **不是写入口**：只判不写。
- 判据（机检 B1／B2）：取舍句与后果句与原样逐字对齐、源件内**无 `s` 的默认值赋值**；桩 B1n（给 `s` 落默认值）在同一条判据下**不过**。

### C · **§十 关键原则七条（含「记忆不是全量保存」的拒收）**（资产 L697–L705）

- 出处原样句：L699「1. **记忆不是全量保存。** 100% 保存不利于类人化,她需要遗忘的可能性。」／L700「2. **检索是被动的。**……」／
  L701「3. **遗忘是主动的。**……」／L702「4. **巩固是有条件的。**……」／L703「5. **记忆注入是碎片化的。**……」／
  L704「6. **记忆不绑定当下。**……」／L705「7. **真实时间参与。**……**不依赖对话轮次**。」
- 改前：检索词「关键原则」「记忆不是全量保存」「检索是被动的」在 `app/src` **0 命中** ⇒ 七条原则**一条都无处可查**：
  调用方可以声明「记忆全量保存」「按轮次算遗忘度」「记忆主导对话」而不被任何判据拦住。
- 改后（`core-principles.ts`）：`MEMORY_PRINCIPLES`（七条**逐条照抄**，含 `line` 标注）＋
  `requireNoFullRetention(retainsAll)`（第 1 条：`true` ⇒ **抛错**）＋ `requirePrincipleLanding(id, landing)`
  （编号不在七条内／落点为空 ⇒ **抛错**）。**不是写入口**：不写库、不建表。
- 判据（机检 C1／C2）：七条字面在**源件与资产 L699–705 双向命中**、行数恰 7；桩 C1n（只六条）在同一条判据下**不过**。
- 口径来源：「每条原则须有落点」这一判据＝**我方推演**（旁证 L653–L655「一个没有消费者的量……就是装饰」），**非所有者原话**。

**未新增写入口（只读读数，不判性质）**：`app/src/adapters/ui-api.ts` L112 的 `WRITE_ACTIONS` 仍是 5 条
（`'POST /init/archive', 'POST /init/compile', 'POST /init/confirm', 'POST /init/restart', 'POST /turn'`），**本单未改该件**。

## 2 · 断言与负控制（3 条）

`app/selfcheck/check-miss-mem9.mjs`：**7 条断言** · **负控制 3 条**（A1n／B1n／C1n，与 3 条断言**共用同一条判据**）。
负控制口径：**另写同形状桩**（桩是脚本内的常量／文本变体），用**同一条判据**对桩求值 ⇒ 桩必须**不被判过**。

⚠️ 本件检什么、不检什么（如实申报，**不含**「等价／无损失」一类断言）：本件读三个新源件的**源码文本**
（边名与方向、取舍原样句、七条原则字面、拒收分支在场、无默认值、引用行号与资产原文双向对齐），
**不 import 任何模块** ⇒ **运行期行为不由本件证明**。运行期读数见 §3 第 5 行（`_tmp/miss-mem9/exec-test.mjs`，
**非**总闸件、**不属** `app/selfcheck/**`）。

| 负控制桩 | 注入的坏东西 | 读数（本单实跑） |
|---|---|---|
| A1n | 多一条 `记忆 → 情绪` 直连边 | 桩含直连边 ⇒ 同判据**不过** |
| B1n | 给 `s` 落一个默认值（`const s = 0.1`） | 桩有默认值 ⇒ 同判据**不过** |
| C1n | 七条原则只写六条 | 桩 6 条 ≠ 真 7 条 ⇒ 同判据**不过** |

## 3 · 回归读数（本单实跑；命令与退出码，cwd＝工作区根）

| # | 命令 | 退出码 | 尾部（原文） |
|---|---|---|---|
| 1 | `$n app/selfcheck/check-miss-mem9.mjs` | **0** | `[check-miss-mem9] 断言 7 条 · 负控制 3 条 · FAIL 0 · 全过` |
| 2 | `$n app/selfcheck/check-all.mjs --filter miss-mem9` | **0** | `"total":125,"passed":1,"failed":0,"skipped":124,"exit":0` ⇒ 本件**真被总闸执行** |
| 3 | `$n app/selfcheck/check-citations.mjs` | **0** | `CITATIONS total=1582 exact=1069 lineoff=195 textmismatch=0 undecided=318` |
| 4 | `$n app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json --outDir _tmp/miss-mem9/out` | **0** | （无输出；产物落 `_tmp/miss-mem9/out/**`） |
| 5 | `$n _tmp/miss-mem9/exec-test.mjs`（**运行期**，从 `_tmp/miss-mem9/out` 导入三件） | **0** | `[exec-test miss-mem9] 断言 12 条 · FAIL 0 · 全过`（合规输入判过／坏输入**真抛错**两头都试） |
| 6 | `$n app/selfcheck/check-all.mjs` | **1** | `{"total":125,"passed":104,"failed":1,"skipped":20,"exit":1,"failures":[{"file":"check-dist-sync.mjs",…}]}` |
| 7 | `$n app/selfcheck/check-dist-sync.mjs`（单跑，只读读数） | **1** | `[dist-sync] **缺失 .js**(9):… core/memory/core-principles.js, core/memory/interface-edges.js, core/memory/retrieval-noise.js, …` ⇒ `FAIL —— 一一对应=false` |

- 命令 1–5 都是在**最后一次改动之后**跑的；本单**没有**为跳过去改任何断言，**没有**放宽任何既有判据。
- 关于命令 4：派单要求「新增源文件**不得自建 dist**」⇒ 本单把 `tsc` 的 `--outDir` 指到 `_tmp/miss-mem9/out`；
  实查 `ls app/dist/core/memory/ | grep -E "interface-edges|retrieval-noise|core-principles"` ⇒ **无输出**。
- 关于命令 6／7 的红：读数原文点名的 9 件缺失里 **3 件是本单源件、另 6 件属并行单**
  （`core/init/*` 三件、`core/world/*` 三件）⇒ 这是「源件已落、`app/dist` 待由重建单统一重建」的**同一处状态**。
  **本单不认领该读数的归属与结论**（是否算本单所致、重建单何时消红，**由核验方／重建单判**）。
- 读数原始输出另存：`_tmp/miss-mem9/{precheck,check,exec-test,check-all,dist-sync}.log`。

## 4 · 未决项（**本单不替所有者裁**）

- **O-A**（全单）：三条的「未见」资格与「九条一组」的编组＝**我方推演**——它们出自 `记忆系统.md` 的 §八·8.1／§十／§11.2，
  而 `design-code-pending-master.md` 的 MEM 片（L64–66）**未登记这三节**，故**无主表条目／编号可锚**；
  该三节是否计入「未见 211」分母、以及片的归属**由所有者裁**。
- **O-B**（§3 第 6／7 行）：`check-dist-sync` 为红，与本单未建 dist 有关（另 6 件属并行单）；本单**不声明**「无影响」，只给读数与文件清单。
- **O-C**（B 条）：`s` 的「偏大」量值／下限**文档未载** ⇒ 一律留钩子、缺失即抛错，本单**不代拟**；
  「`s` 不得为 0」这一步的**依据**是 L729 的退化后果（本单按原样句推出的拒收），**是否等于所有者口径由核验方判**。
- **O-D**（C 条）：`requirePrincipleLanding` 的「每条原则须有落点」＝**我方推演**判据（非所有者原话）；
  七条原则里第 2／5／6／7 条的落点是否已在他处（`injection.ts`／`natural-forgetting.ts` 等）由**核验方判**，本单**不认领**。
- **O-E**（A 条）：三条边名里的「→」与空格形式取自 L429–431 原样；命名是否等于所有者口径**由核验方判**。
- **O-F**（全单）：机检件的**分辨力**（沙盒注入即红）由核验方另建仪器判；本件只做只读静态判据，
  运行期读数来自 `_tmp/miss-mem9/exec-test.mjs` ⇒ 该读数的**证据等级由核验方判**。
- **未自证项**：本单**不写**「无损失／无影响／等价／不影响别处」一类断言；账本（`coverage-progress.md`）
  按派单**不由本单写**；`index.ts` 的**纯追加导出**是否影响别处、以及 `app/dist/**` 的重建时机，**不由本单判**。
