# impl-miss-mem13 —— 记忆侧「未见」第十三组三条结构实现（`miss-mem13`）

- 单号：`miss-mem13`（swarm run「BARE/AMBIG 归零＋未见四组＋七件单跑＋入账」）；执行：dev-core。
- 写域（派单指定）：`app/src/core/memory/**`、`app/selfcheck/check-miss-mem13.mjs`、本文件、`_tmp/miss-mem13/**`。
  本单自己写的件＝ §0-2 表内 5 件（`index.ts` 为**纯追加导出**，未删改既有行）。写域外**一行未改**。
- 依据件（**只读**）：资产 `记忆系统.md` L171–L197／L295–L302／L414–L421；`app/reports/design-code-memory.md`；
  `app/reports/design-code-pending-master.md` MEM 片（L64 行）；历批 `impl-miss-mem{,2,3,4,5,7,8,9,10,11,12}.md`（重复性核对）。这些依据件**一行未改**。
- 选条口径（**本单自定，非所有者口径**）：态＝**未见**（`app/src/core/memory` 改前 0 命中，见 §0-1）∧ 落点在 `core/memory/**`
  ∧ 与历批 12 组不重复 ∧ **不需取值**（资产未载处只拒收／抛错，不代拟）。
- 数值纪律（R9）：三个新源件里**新增数值常量＝0 个**（`171/175/178/191/193/196/297/299/301/302/414/418–421` 都是**资产行号**）。
- 绑定的 Node：`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`（下称 `$n`）。
  本工作区**不是 git 仓库**（无 diff／commit 可采）。

## 0-1 · 重复性核对（先查后写）

| 历批件 | 已落 | 本单是否碰 |
|---|---|---|
| `impl-miss-mem{,2,3,4,5}.md` | 九字段／mem_weight·mem_mood／重要性／竞争抑制／三级门槛／睡眠巩固／注入／核心表上限·成长值求和封顶 | 否 |
| `impl-miss-mem7.md` | L216／L227–229／L231–245（激活值 vs 遗忘度） | 否（本单 C 只落 §5.1 定性句与 MOOM 两手段，不碰 L231–245 的「可及性 vs 清晰度」） |
| `impl-miss-mem8.md` | §〇·五 L15–59（三线／时机分档／冲击形状） | 否 |
| `impl-miss-mem9.md` | §8.1 三条边／§11.2 噪声 s／§十 七条原则 | 否 |
| `impl-miss-mem10.md` | §6.3 判据／成长值不衰减／禁「阈值随成长上升」公式 | 否 |
| `impl-miss-mem11.md` | L651–L693（实际底色／消费者／作用域划分） | 否 |
| `impl-miss-mem12.md` | L115–126／L356–360／L741–748 | 否 |
| `memory-kind.ts`（既有） | L195–L196「类型只有三值」＋第四值拒收 | **一行未改**；本单 A 落的是**四类表自身**与「情感记忆不是第四类」的区分，`requireMemoryClass` 与 `requireMemoryKind` 是不同函数、不同判据对象 |
| `competition.ts`／`natural-forgetting.ts`（既有） | 竞争抑制算法／遗忘度随时间上升 | **一行未改**；本单 C 落的是 §5.1 的**定性**与 MOOM 的**两个手段**（不是这两个文件的算法） |

改动前实查（本单实跑，`grep -rn <词> app/src/core/memory`）：`四类` ⇒ 无／`情感维度` ⇒ 无／`情感色调` ⇒ 无／
`初始分类框架` ⇒ 无／`检索敏感度` ⇒ 无／`长期记忆模块` ⇒ 无／`遗忘不是被动` ⇒ 无／`主动的竞争抑制` ⇒ 无／`检索强化` ⇒ 无。
改后同一检索只命中本单三件（＋`index.ts` 的导出行）。

## 0-2 · 交付物与指纹（`sha256_16`）

| 文件 | 行数 | 字节 | sha256_16 |
|---|---|---|---|
| `app/src/core/memory/memory-classification.ts`（**新增**·A） | 54 | 3978 | `1f02aa124611e800` |
| `app/src/core/memory/architecture-docking.ts`（**新增**·B） | 45 | 2832 | `56d5d4007715cb35` |
| `app/src/core/memory/forgetting-not-passive.ts`（**新增**·C） | 48 | 2933 | `346ceefe15cec515` |
| `app/src/core/memory/index.ts`（**改：＋20 行纯追加导出**，无删改） | 298 | 10697 | `d58ff38553d8f8c2` |
| `app/selfcheck/check-miss-mem13.mjs`（**新增**） | 49 | 5620 | `4eece7a5100fd4ca` |

- 三件源件＋机检件**均在派单「≤60 行」之内**（54／45／48／49）。
- 指纹计法原样：`$n -e "const{readFileSync}=require('fs'),{createHash}=require('crypto');const b=readFileSync(process.argv[1]);console.log(b.length+'B '+createHash('sha256').update(b).digest('hex').slice(0,16))" <文件>`。
- 本文件上表**自指不可闭合**（回填本行即改本件）⇒ 本件终值以核对方自算为准。

## 1 · 三条（每条：资产行号＋原样句 ⇒ 改前 ⇒ 改后 ⇒ 判据）

**A · §2.2 记忆分类四类；情感记忆不是第四类（资产 L171–L197）**

- 出处原样句：L171「## 2.2 四类」；L175「| **情景记忆** | 情景记忆 | 与 用户 的**具体互动事件** | 记下"某一晚具体发生了什么" |」；
  L176「| **语义记忆** | 语义记忆 | 关于对方的**事实、偏好、习惯** | 记下"对方喜欢什么、在玩什么" |」；
  L177「| **程序记忆** | 程序性记忆 | **如何与对方互动的模式** | 记下"遇到某个情境该怎么做" |」；
  L178「| **情感记忆** | 情景记忆的**情感维度** | 事件伴随的**情感色调** | 记下"某个话题让她恐惧" |」；
  L191「> ### 注意:情感记忆不是第四类」；L193「它**不是独立类别**,而是**情景记忆的情感标签**。」；
  L196「> **所以存储里的「类型」字段只有三个值**:情景 / 语义 / 程序。」
- 改前：`四类`／`情感维度`／`情感色调` 在 `core/memory` **0 命中**（`memory-kind.ts` 只登记三值与第四值拒收，
  不登记四类表自身）⇒ 「情感记忆是一类、但不进存储的类型」这层区分无处可查：实现可以把情感记忆当成第四个存储类型，**代码不报错**。
- 改后（`memory-classification.ts`）：`MEMORY_CLASSES`（L175–L178 四行，含 `line` 标注）／`EMOTION_MEMORY_NOT_FOURTH`（L191）／
  `EMOTION_MEMORY_IS_TAG`（L193）／`STORED_TYPES_ONLY_THREE`（L196）＋ `requireMemoryClass`：不在四类内（第五类／近义变体）⇒ **抛错**；
  「情感记忆」被申报成存储的「类型」值 ⇒ **抛错**。**不是写入口**：不建库、不写状态、不接表达层。
- 判据（机检 A1／A2）：六处原样在场＋两道拒收分支；桩 A1n（把「不是第四类」反写成「是第四类」）在同一判据下**不过**。

**B · §八 与三部分架构的对接表四行（资产 L414–L421）**

- 出处原样句：L414「# 八、与三部分架构的对接」；L418「| **档案** | 提供记忆的**初始分类框架**和**检索敏感度参数** |」；
  L419「| **长期记忆** | **记忆系统本身即长期记忆模块**(与日记并列的另一张表) |」；
  L420「| **缓存数据** | 接收**当前检索到的**记忆片段供推演;**检索后的激活值更新写回记忆库** |」；
  L421「| **模型** | 读取注入的记忆片段,推演角色的表达 |」。
- 改前：`初始分类框架`／`检索敏感度`／`长期记忆模块` 在 `core/memory` **0 命中** ⇒ 本模块与另外三部分的四行对接方式无处可查：
  可以把记忆系统实现成长期记忆的旁支、或让档案不提供分类框架而由记忆库自造分类，**代码不报错**。
- 改后（`architecture-docking.ts`）：`ARCHITECTURE_DOCKING`（四行照抄，含 `line` 标注）＋ `requireDocking`：
  `part` 不在四行内（第五部分／自造部分）⇒ **抛错**；`claim` 与表行不一致（改写／省略后半句）⇒ **抛错**。**不是写入口**：只判不写。
- 判据（机检 B1／B2）：四行原样＋行数恰 4＋两道拒收分支；桩 B1n（把「长期记忆模块」改写成「旁支」）在同一判据下**不过**。

**C · §5.1 遗忘不是被动的；MOOM 两手段缺一不可（资产 L295–L302）**

- 出处原样句：L297「## 5.1 遗忘不是被动的」；L299「> **遗忘不是被动的信息丢失,而是主动的竞争抑制过程。**」；
  L301「MOOM 论文提出的基于"竞争–抑制"的遗忘算法,」；L302「通过**时间衰减**和**检索强化**来优先保留相关信息,抑制过时或噪声数据。」
- 改前：`遗忘不是被动`／`主动的竞争抑制`／`检索强化` 在 `core/memory` **0 命中**（`natural-forgetting.ts` 只有「遗忘度随时间上升」，
  `competition.ts` 只有「抑制发生在检索时」）⇒ 遗忘的**定性**与 MOOM 的**两个手段**无处可查：
  实现可以把遗忘做成「被动过期丢弃」、或只留时间衰减而丢掉检索强化，**代码不报错**。
- 改后（`forgetting-not-passive.ts`）：`FORGETTING_NOT_PASSIVE`（L299）／`FORGETTING_MOOM_SOURCE`（L301）／
  `FORGETTING_MEANS`＋`FORGETTING_PURPOSE`（L302）＋ `requireForgettingNotPassive`（申报「被动」⇒ **抛错**）＋
  `requireForgettingMeans`（只留其一／申报无落点 ⇒ **抛错**）。**不是写入口**：不算曲线值、不写库、不改遗忘度。
- 判据（机检 C1／C2）：四处原样＋两道拒收分支；桩 C1n（把「主动的竞争抑制过程」反写成「被动的信息丢失」）在同一判据下**不过**。

**未新增写入口（只读读数）**：`check-code-health` ⑥ `写入口恰 5 条 — 条数=5`（清单仍为 `POST /init/archive|compile|confirm|restart|/turn`），
本单**未改** `app/src/adapters/ui-api.ts`，也**未放宽**任何既有判据。

## 2 · 断言与负控制（3 条）

`app/selfcheck/check-miss-mem13.mjs`：**7 条断言** · **负控制 3 条**（A2／B2／C2，与 A1／B1／C1 **共用同一条判据**）。
负控制口径：脚本内另取**同形状桩**（源码文本变体，`replaceAll` 改写），用**同一条判据**对桩求值 ⇒ 桩必须**不被判过**。
本件读三个新源件的**源码文本**（原样句、拒收分支在场、引用行号与资产原文双向对齐），**不 import 任何模块** ⇒ **运行期行为不由本件证明**
（运行期另由 `_tmp/miss-mem13/exec-test.mjs` 抽检 11 条，直接 import `app/dist`，见 §3 第 7 行）。

## 3 · 回归读数（本单实跑；命令与退出码，cwd＝工作区根）

| # | 命令 | 退出码 | 尾部（原文） |
|---|---|---|---|
| 1 | `$n app/selfcheck/check-miss-mem13.mjs` | **0** | `[check-miss-mem13] 断言 7 条 · 负控制 3 条 · FAIL 0 · 全过` |
| 2 | `$n app/selfcheck/check-all.mjs --filter miss-mem13` | **0** | `{"total":147,"passed":1,"failed":0,"skipped":146,"exit":0,...}` ⇒ 本件真被总闸执行 |
| 3 | `$n app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json` | **0** | （无输出；产物落 `app/dist/**`，含本单三件） |
| 4 | `$n app/selfcheck/check-source-newer-than-dist.mjs` | **0** | `[src-newer] 源 .ts=321；stale=0；missing=0` |
| 5 | `$n app/selfcheck/check-dist-sync.mjs` | **0** | `[dist-sync] 源 .ts=321;dist .js=321;.d.ts=321;.js.map=321` ⇒ `PASS —— 一一对应=true` |
| 6 | `$n app/selfcheck/check-code-health.mjs` | **0** | `[check-code-health] …文件=321；函数=753；写入口=5` |
| 7 | `$n _tmp/miss-mem13/exec-test.mjs`（运行期抽检） | **0** | `[exec-test] 11 条 · FAIL 0`（A/B/C 三组正例＋负例全按预期抛/不抛） |

- 命令 1–7 都是在**最后一次改动之后**跑的；本单没有为跳过去改任何断言，没有放宽任何既有判据。
- 本单**未跑**全量 `check-all`（其内含 `check-citations`，该件会覆盖写 `app/reports/citation-audit.md`，**不在本单写域**）⇒ 全量红绿读数**本单不认领**。
- 读数原始输出另存：`_tmp/miss-mem13/`（exec-test.mjs 与其终端读数）。

## 4 · 未决项（本单不替所有者裁）

- **O-A**（选条资格）：「第十三组」的编组与三条的「未见」资格＝**本单推演**；主表 MEM 片（`design-code-pending-master.md` L64）
  未逐句单列 §2.2／§八对接表／§5.1 三处 ⇒ 是否计入「未见 211」分母、编号如何挂，**由所有者裁**（同 mem11／mem12 的 O-A 口径）。
- **O-B**（A 条与 `memory-kind.ts`）：「四类」表与「存储三值」是两份登记；两处是否合并为一个判据、`requireMemoryClass` 与
  `requireMemoryKind` 的边界，**由核验方／所有者判**；本单只做各司其职的静态登记。
- **O-C**（B 条口径）：对接表四行是资产原样抄录；「对接方式是否允许被实现层改写措辞」资产未载，本单按**逐字（空白归一）**判，属本单推演。
- **O-D**（C 条与 `competition.ts`／`natural-forgetting.ts`）：本单只登记定性句与两手段，**不声明**既有两文件与 §5.1 一致，
  也不声明替代关系——那由核验方判。
- **未自证项**：本单不写「无损失／无影响／等价／不影响别处」一类断言；账本（`coverage-progress.md`）按派单**不由本单写**；
  `index.ts` 的纯追加导出是否影响别处、并行单状态，**不由本单判**。
