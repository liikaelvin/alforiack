# impl-miss-mem17 —— 记忆侧「未见」第十七组三条结构实现（`miss-mem17`）

- 单号：`miss-mem17`（swarm run「未见四组＋C 类第 3 条＋八件单跑＋入账（7 单）」）；执行：dev-core。
- 写域（派单指定）：`app/src/core/memory/**`、`app/selfcheck/check-miss-mem17.mjs`、本文件、`_tmp/miss-mem17/**`。写域外**一行未改**。
- 依据件（**只读**）：资产 `记忆系统.md` L61–L64／L444–L452／L515（资产实跑 748 行／sha16 `dffd493bc5bf0247`）；历批 `impl-miss-mem{,2,3,4,5,7,8,9,10,11,12,13,14,15,16}.md`（重复性核对）。
- 选条口径（**本单自定，非所有者口径**）：态＝**未见** ∧ 落点在 `core/memory/**` ∧ 与历批 16 组不重复 ∧ **不需取值**（资产未载处只拒收／抛错，不代拟）。
- 数值纪律（R9）：三个新源件里**新增数值常量＝0 个**（`61/62/63/64/444/445/446/451/452/515` 都是**资产行号**；`十维`／`二维`／`2026-10-15` 是资产**原样字面**，不参与计算）。
- 绑定的 Node：`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`（下称 `$n`）。本工作区**不是 git 仓库**（无 diff／commit 可采）。

## 0-1 · 重复性核对（先查后写；改前实测）

改前实查（`grep -rn <词> app/src`）：`共线` ⇒ 0（只 `app/reports/impl-miss-mem8.md` 有一处**反证式**检索记录，未登记）；
`取舍要写在明处` ⇒ 0；`模拟状态`（作取舍口径）⇒ 0；`永远不记得世界` ⇒ 0；`没看见的事` ⇒ 0；`不进记忆` ⇒ 0（`core/memory` 内）；
`不权威` ⇒ 0；`以下游规格` ⇒ 0。改后同一检索只命中本单三件（＋`index.ts` 的导出行）。

| 既有件 | 它已登记的部分 | 本单是否与之重复 |
|---|---|---|
| `interface-edges.ts`（mem9） | L427–L431 三条跨模块边的边名与方向（含 L431「被注意到的世界事件 → 记忆候选」**边名**） | 不重复：本单 A 登记的是 L444–L446·L451–L452 的**限定**（没被注意到 ⇒ 不进记忆）与「没看见的事,她不该记得」，不碰边表 |
| `write-pipeline.ts` | L498–L513 的 Step 1–6（含 L503 `percept_notice` 作为候选来源之一） | 不重复：本单 A 讲**准入前提**，不是流水线步骤 |
| `time-ruling-block.ts` | L741–L748 末尾**时间口径**裁定块（不得作依据） | 不重复：本单 B 是 L515 的**另一条**所有者裁决（§九 对初始化机制不权威），本单**不登记任何时标** |
| `shock-gain-shape.ts`（mem8） | L50–L59「冲击＝增益函数」 | 不重复：本单 C 是 L61–L64 的**共线取舍**（十维不是心理学主张、取舍要写在明处），mem8 只对 `共线` 做过 0 命中的反证检索 |
| `emotion-memory-lines.ts` | L15–L35 情绪与记忆三条线（一·增益／二·标记／三·？） | 不重复：本单 C 在其**之后**的取舍段，不含三条线的任何一条 |
| `growth-value.ts`／`growth-properties.ts`（mem16） | L521–L547／L564–L607 | 不重复：不同节、不同导出名、不涉及成长值 |

## 0-2 · 交付物与指纹（`sha256_16`）

| 文件 | 行数 | 字节 | sha256_16 |
|---|---|---|---|
| `app/src/core/memory/world-event-memory-candidate.ts`（**新增**·A） | 60 | 3597 | `55837e8304647c45` |
| `app/src/core/memory/flow-section-authority.ts`（**新增**·B） | 54 | 3115 | `dbbd6eea0ba6bf02` |
| `app/src/core/memory/ten-dim-tradeoff.ts`（**新增**·C） | 60 | 3563 | `735c474d77684f96` |
| `app/src/core/memory/index.ts`（**改：＋24 行纯追加导出**，无删改；367→391 行） | 391 | 13775 | `c6e277518ec8e35b` |
| `app/selfcheck/check-miss-mem17.mjs`（**新增**） | 57 | 6112 | `2a4a10f578bb8bc5` |
| `_tmp/miss-mem17/exec-test.mjs`（**新增**·运行期抽检，非交付件） | 33 | 4020 | `4881a629451712d4` |

- 三件源件＋机检件**均在派单「≤60 行」之内**（60／54／60／57）。
- 指纹计法原样：`$n -e "const{readFileSync}=require('fs'),{createHash}=require('crypto');const b=readFileSync(process.argv[1]);console.log(b.toString('utf8').split(/\r?\n/u).length-1+'L '+b.length+'B '+createHash('sha256').update(b).digest('hex').slice(0,16))" <文件>`。
- 本文件上表**自指不可闭合**（回填本行即改本件）⇒ 本件终值以核对方自算为准。

## 1 · 三条（每条：资产行号＋原样句 ⇒ 改前 ⇒ 改后 ⇒ 判据）

**A · §8.1 第三条的限定：被注意到的世界事件 → 记忆候选；没被注意到的**不进记忆**（资产 L444–L452）**

- 出处原样句：L444「> **第三条**:注意到的世界事件也是候选记忆。」；L445「> 否则她就**永远不记得世界发生过什么**——」；
  L446「> 日常环境里的小变化(某件家具坏了、某处出现过一只贝壳),这些都不会留在她身上。」；
  L451「> **注意"被注意到"这个限定**:没被注意到的世界事件**不进记忆**。」；L452「> 这也对——**她没看见的事,她不该记得。**」
- 改前：`永远不记得世界`／`没看见的事`／`不进记忆`（`core/memory` 内）**0 命中** ⇒ 世界事件可以不经「被注意到」直接写成记忆，**代码不报错**。
- 改后（`world-event-memory-candidate.ts`）：`WORLD_EVENT_IS_MEMORY_CANDIDATE`／`WITHOUT_WORLD_EVENT_MEMORY`／`ATTENTION_GATE`／`UNSEEN_NOT_REMEMBERED`
  ＋ `requireWorldEventMemoryCandidate`（未注意到却申报候选 ⇒ **抛错**；候选却给空依据 ⇒ **抛错**；申报「不需要被注意到」⇒ **抛错**）。**不是写入口**：只判不写。
- 边界：L448–L450 的【示例】（吊椅／贝壳）是**实例数据**，本件不登记；世界侧如何判「被注意到」不在本件。
- 判据（机检 A1／A2）：五处原样＋三道拒收分支；桩 A1n（限定句改成「也可进记忆」）在同一判据下**不过**。

**B · §九 完整流程的所有者裁决：对初始化机制不权威（资产 L515）**

- 出处原样句：L515「> **（所有者裁决 2026-10-15：初始化机制全部属理论建立之后的团队扩展，本节对该部分不权威；以下游规格与实现为准。）**」
- 改前：`不权威`／`以下游规格` 在 `app/src` **0 命中**（`time-ruling-block.ts` 落的是 L741–L748，不是本节）⇒ §九 可以被当成初始化机制的权威来源，**代码不报错**。
- 改后（`flow-section-authority.ts`）：`FLOW_SECTION_RULING`／`FLOW_SECTION_NOT_AUTHORITY`／`DOWNSTREAM_SPEC_WINS` ＋ `requireFlowSectionAuthority`
  （涉及初始化机制却声明「在本节内已定」⇒ **抛错**；涉及初始化机制却把本节当权威 ⇒ **抛错**；把这条裁决安到 §九 以外 ⇒ **抛错**）。**不是写入口**：只判不写。
- 边界：**不重述** Step 1–6（`write-pipeline.ts` 已落 L498–L513）；**不裁**「下游规格」具体指哪几件（资产未载）；不引入时标。
- 判据（机检 B1／B2）：两处原样＋三道拒收分支；桩 B1n（「不权威」→「有权威」）在同一判据下**不过**。

**C · §〇·五 一处必须记下的取舍：十维里 `emo_arousal` 与负性各维共线（资产 L61–L64）**

- 出处原样句：L61「> ⚠️ **而它带出一个必须记下的取舍**:我们的十维里,**`emo_arousal` 与负性各维是共线的**」；L62「> (唤起 ≈ 负性各维强度的最大值)。**这不是错,是选择** ——」；
  L63「> **按现行理论,十维是**模拟状态**,不是"人类情绪结构的心理学主张"**」；L64「> **但"用十维代替二维"这个取舍要写在明处,否则以后会有人把它当结论引。**」
- 改前：`共线`（`core/memory` 内）／`取舍要写在明处`／`模拟状态`（作取舍口径）**0 命中** ⇒ 十维与二维的关系是取舍、十维不是心理学主张、取舍必须写在明处，**无处可查**。
- 改后（`ten-dim-tradeoff.ts`）：`AROUSAL_NEGATIVE_COLLINEAR`／`COLLINEARITY_IS_CHOICE`／`TEN_DIM_IS_SIMULATED_STATE`／`TRADEOFF_MUST_BE_STATED`／`TRADEOFF_WHY_STATED`
  ＋ `requireTenDimTradeoff`（称十维是心理学主张 ⇒ **抛错**；把共线定性成「错」⇒ **抛错**；共线却不把取舍写在明处 ⇒ **抛错**）。**不是写入口**：只判不写。
- 边界：不登记十维取值／权重；不复制 `变量定义.md` 的引用关系。
- 判据（机检 C1／C2）：五处原样＋三道拒收分支；桩 C1n（「这不是错,是选择」→「这就是错」）在同一判据下**不过**。

**未新增写入口（只读读数）**：`check-code-health` ⑥ `写入口恰 5 条 — 条数=5`（清单仍为 `POST /init/archive|compile|confirm|restart|/turn`）；
本单未改 `app/src/adapters/ui-api.ts`，也未放宽任何既有判据。

## 2 · 断言与负控制（3 条）

`app/selfcheck/check-miss-mem17.mjs`：**7 条断言** · **负控制 3 条**（A2／B2／C2，与 A1／B1／C1 **共用同一条判据**）。
负控制口径：脚本内另取**同形状桩**（源码文本变体，`replaceAll` 改写），用**同一条判据**对桩求值 ⇒ 桩必须**不被判过**。
本件只读三个新源件的**源码文本**（原样句、拒收分支在场、引用行号与资产原文双向对齐），**不 import 任何模块**
⇒ 运行期行为不由本件证明（运行期另由 `_tmp/miss-mem17/exec-test.mjs` 抽检，直接 import `app/dist`，见 §3 第 3 行）。
自验中修掉一处判据漏洞：A2 原用 `replace` 只改文件头引文一处，而常量行仍带同一短语 ⇒ 桩**被判过**；
已改为 `replaceAll('不进记忆','也可进记忆')`（文件头引文与常量行同时改），桩遂**不被判过**。

## 3 · 回归读数（本单实跑；命令与退出码，cwd＝工作区根）

| # | 命令 | 退出码 | 尾部（原文） |
|---|---|---|---|
| 1 | `$n app/selfcheck/check-miss-mem17.mjs` | **0** | `[check-miss-mem17] 断言 7 条 · 负控制 3 条 · FAIL 0 · 全过` |
| 2 | `$n app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json` | **0** | （无输出；产物落 `app/dist/**`，含本单三件） |
| 3 | `$n _tmp/miss-mem17/exec-test.mjs`（运行期抽检） | **0** | `[exec-test] 15 条 · FAIL 0`（A/B/C 正例不抛＋负例真抛） |
| 4 | `$n app/selfcheck/check-source-newer-than-dist.mjs` | **0** | `[src-newer] 源 .ts=364；stale=0；missing=0` ⇒ `PASS` |
| 5 | `$n app/selfcheck/check-dist-sync.mjs` | **0** | `[dist-sync] 源 .ts=364;dist .js=364;.d.ts=364;.js.map=364` ⇒ `PASS —— 一一对应=true` |
| 6 | `$n app/selfcheck/check-code-health.mjs` | **0** | `…文件=364；函数=828；写入口=5`；⑥ `写入口恰 5 条 — 条数=5` |
| 7 | `$n app/selfcheck/check-all.mjs --filter miss-mem17` | **0** | `{"total":167,"passed":1,"failed":0,"skipped":166,"exit":0,…}` ⇒ 本件真被总闸执行 |
| 8 | `$n app/selfcheck/check-ts-refs.mjs` | **0** | `读数：引用 6 条｜HIT 6｜DRIFT 0｜FAIL 0｜BARE 0｜AMBIG 0` |
| 9 | `$n app/selfcheck/check-miss-mem16.mjs`（邻批件未受牵连的自查） | **0** | `[check-miss-mem16] 断言 7 条 · 负控制 3 条 · FAIL 0 · 全过` |

- 命令 1–9 都是在**最后一次改动之后**跑的；本单没有为跳过去改任何断言，没有放宽任何既有判据。
- 总闸 `total=167`（本轮多条并行单各自加了新件，与派单背景的 162 不同）⇒ **全量红绿读数本单不认领**，只认领 `--filter miss-mem17` 这一条。
- 本单**未跑**全量 `check-all`（其内含 `check-citations`，该件会覆盖写 `app/reports/citation-audit.md`，**不在本单写域**）。

## 4 · 未决项（本单不替所有者裁）

- **O-A**（选条资格）：「第十七组」的编组与三条的「未见」资格＝**本单推演**；主表 MEM 片 16 条 N **已由 mem1–mem15 逐条认领**，
  故本单三条取自主表 MEM 片之外、但同在资产 `记忆系统.md` 内且无落点的三处（同 mem15／mem16 的口径）⇒ 是否计「未见 210」分母、编号如何挂，**由所有者裁**。
- **O-B**（A 条口径）：「注意到的世界事件**也是**候选记忆」是否表示「注意到」只是必要条件（本单按必要条件实现，非充分条件）＝本单推演；
  非世界事件是否也能成为候选，资产未载，本件不判。
- **O-C**（B 条口径）：裁决里的「本节」本单按 §九 实现，且要求申报的 `section` 必须是「九」⇒ 是否允许别节**引用**这条裁决，**由核验方／所有者判**。
- **O-D**（C 条口径）：「共线」是否必须整段适用（提到就必须写出取舍）＝本单推演；资产未载「未提到共线时」的义务，本件不施加。
- **未自证项**：本单不写「无损失／无影响／等价／不影响别处」一类断言；账本（`coverage-progress.md`）按派单**不由本单写**；
  `index.ts` 纯追加导出是否影响别处、并行单状态，**不由本单判**。
