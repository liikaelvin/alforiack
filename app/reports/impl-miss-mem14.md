# impl-miss-mem14 —— 记忆侧「未见」第十四组三条结构实现（`miss-mem14`）

- 单号：`miss-mem14`（swarm run「未见五组＋八件单跑＋入账」）；执行：dev-core。
- 写域（派单指定）：`app/src/core/memory/**`、`app/selfcheck/check-miss-mem14.mjs`、本文件、`_tmp/miss-mem14/**`。
  本单自己写的件＝ §0-2 表内 5 件（`index.ts` 为**纯追加导出**，未删改既有行）。写域外**一行未改**。
- 依据件（**只读**）：资产 `记忆系统.md` L161–L169／L304–L313／L454–L468；历批 `impl-miss-mem{,2,3,4,5,7,8,9,10,11,12,13}.md`（重复性核对）。这些依据件**一行未改**。
- 选条口径（**本单自定，非所有者口径**）：态＝**未见**（改前 0 命中，见 §0-1）∧ 落点在 `core/memory/**`
  ∧ 与历批 13 组不重复 ∧ **不需取值**（资产未载处只拒收／抛错，不代拟）。
- 数值纪律（R9）：三个新源件里**新增数值常量＝0 个**（`161/165–167/169/304/306/310–313/454/456/460–462/468` 都是**资产行号**；
  `1972/1980` 是文献年份、`58%/41.8%/44.2%/33.7%/25%` 是 L310–L313 原样字符，均未换算、未参与计算）。
- 绑定的 Node：`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`（下称 `$n`）。
  本工作区**不是 git 仓库**（无 diff／commit 可采）。

## 0-1 · 重复性核对（先查后写）

| 历批件 | 已落 | 本单是否碰 |
|---|---|---|
| `impl-miss-mem{,2,3,4,5,7,8,9,10,11,12,13}.md` | 九字段／mem_weight·mem_mood／竞争抑制／三级门槛／睡眠巩固／注入／核心表上限／激活值 vs 遗忘度／§〇·五／§8.1·§11.2·§十／§6.3／L651–693／L115–126·L356–360·L741–748／四类·对接四行·遗忘两手段 | 否 |
| `retrieval-triggers.ts`（既有） | §4.4 四种触发条件（L281–L291） | 一行未改；本单 A 是 **§5.2 的曲线形状与四点保留率**，与触发条件无关 |
| `natural-forgetting.ts`（既有） | 遗忘度随时间上升（L215·L319·L510·L705） | 一行未改；本单 A **只登记形状句与四点**，**不声明**与本文件的方向判据的关系（见 §4 O-D） |
| `memory-classification.ts`（既有·mem13） | §2.2 四类表（L171–L196） | 一行未改；本单 B 是 **§2.1 的理论来源三行**（分类「从哪来」），不是四类表自身 |
| `initial-activation.ts`／`write-pipeline.ts`（既有） | `cache_attention` 作为**编码权重算式的一项**（L507–L510） | 一行未改；本单 C 登记的是 **§8.2 三输入各自决定什么＋「不是同义词」**（L456·L460–L462·L468） |
| `time-ruling-block.ts`（既有） | L139 已入「不得作依据」六行 | 一行未改；本单**未选**§一·五（其 L139 已被该件登记），故无重复 |

改动前实查（本单实跑，`grep -rn <词> app/src/core/memory`）：`遗忘率` ⇒ 无／`44.2` ⇒ 无／`33.7` ⇒ 无／`20 分钟` ⇒ 无／
`Tulving` ⇒ 无／`Squire` ⇒ 无／`陈述性` ⇒ 无／`注意力焦点` ⇒ 无／`不是同义词` ⇒ 无／`录音机` ⇒ 无。
改后同一检索只命中本单三件（＋`index.ts` 的导出行）。

## 0-2 · 交付物与指纹（`sha256_16`）

| 文件 | 行数 | 字节 | sha256_16 |
|---|---|---|---|
| `app/src/core/memory/ebbinghaus-retention.ts`（**新增**·A） | 50 | 2896 | `c739602f6d19f281` |
| `app/src/core/memory/memory-theory-sources.ts`（**新增**·B） | 50 | 2971 | `c3319b311b1bcd0d` |
| `app/src/core/memory/encoding-three-inputs.ts`（**新增**·C） | 53 | 3328 | `8c7ebf6f13fd0080` |
| `app/src/core/memory/index.ts`（**改：＋21 行纯追加导出**，无删改；298→319 行） | 319 | 11449 | `2b80c29c9b7d8603` |
| `app/selfcheck/check-miss-mem14.mjs`（**新增**） | 55 | 5745 | `fc02fcd459a5b941` |

- 三件源件＋机检件**均在派单「≤60 行」之内**（50／50／53／55）。
- 指纹计法原样：`$n -e "const{readFileSync}=require('fs'),{createHash}=require('crypto');const b=readFileSync(process.argv[1]);console.log(b.length+'B '+createHash('sha256').update(b).digest('hex').slice(0,16))" <文件>`。
- 本文件上表**自指不可闭合**（回填本行即改本件）⇒ 本件终值以核对方自算为准。

## 1 · 三条（每条：资产行号＋原样句 ⇒ 改前 ⇒ 改后 ⇒ 判据）

**A · §5.2 艾宾浩斯遗忘曲线：形状句＋四点保留率（资产 L304–L313）**

- 出处原样句：L304「## 5.2 艾宾浩斯遗忘曲线」；L306「遗忘率**起初最快,后逐渐减慢**,到最后保持水平不再降低:」；
  L310「| 20 分钟 | ~58%(遗忘 41.8%) |」；L311「| 1 小时 | 44.2% |」；L312「| 1 天 | 33.7% |」；L313「| 1 周 | 25% |」。
- 改前：`遗忘率`／`44.2`／`33.7`／`20 分钟` 在 `core/memory` **0 命中**（`natural-forgetting.ts` 只有「随时间上升」这一条**方向**，
  `oblivion.ts` 只有模糊门槛）⇒ 曲线的**形状句**与**四点保留率**无处可查：实现可以自造一条形状相反（起初最慢）
  或表外时间点的曲线，**代码不报错**。
- 改后（`ebbinghaus-retention.ts`）：`RETENTION_SHAPE`（L306 原样）／`RETENTION_POINTS`（L310–L313 四行，含 `line` 标注）＋
  `requireRetentionPoint`：时间点不在表内四点（自造点／插值点）⇒ **抛错**；形状句与 L306 原样不一致 ⇒ **抛错**。
  **不是写入口**：不算曲线值、不写库、不改任何遗忘度。
- 判据（机检 A1／A2）：六处原样＋点数恰 4＋两道拒收分支；桩 A1n（把「起初最快」反写成「起初最慢」）在同一判据下**不过**。

**B · §2.1 记忆分类的理论来源三行；第三行是补充（资产 L161–L169）**

- 出处原样句：L161「## 2.1 理论来源」；L165「| **Tulving (1972)** | 情景记忆 / 语义记忆 |」；
  L166「| **Anderson (1980)** | 陈述性记忆 / 程序性记忆(ACT-R 架构内) |」；
  L167「| **Squire** | 陈述性 / **非陈述性**的神经心理学分类(经典归属) |」；L169「> 第三行是**补充**。两者都可引,建议并列。」
- 改前：`Tulving`／`Squire`／`陈述性` 在 `core/memory` **0 命中**（`memory-classification.ts` 只登记四类表自身，
  不登记这套分类从哪来）⇒ 分类的**来源与权重**（前两行主、第三行补充）无处可查：
  实现可以自造第四个来源、或把「第三行是补充」当成「三行都是主来源」，**代码不报错**。
- 改后（`memory-theory-sources.ts`）：`THEORY_SOURCES`（L165–L167 三行）／`THEORY_SOURCE_SUPPLEMENT`（L169）＋
  `requireTheorySources`：条数不是三行 ⇒ **抛错**；某一位的名字与表行不同字面 ⇒ **抛错**。**不是写入口**：只判不写。
- 判据（机检 B1／B2）：五处原样＋行数恰 3＋两道拒收分支；桩 B1n（把「第三行是补充」反写成「三行都是主来源」）在同一判据下**不过**。

**C · §8.2 编码时的三个输入；三个数不是同义词（资产 L454–L468）**

- 出处原样句：L456「写入一条记忆时,系统手上有三个不同的数,**它们不是同义词**:」；
  L460「| **情感强度** | 情绪指纹 | 这条痕迹**带多少电荷** |」；L461「| **重要性** `appr_importance` | 评价 | 这件事**对关系有多重** |」；
  L462「| **注意力焦点** `cache_attention` | 缓存 | 她**此刻在意什么** |」；L468「> 三个合起来,记忆才像**一个人的**记忆,而不是一台录音机。」
- 改前：`注意力焦点`／`不是同义词`／`录音机` 在 `core/memory` **0 命中**（`initial-activation.ts`／`write-pipeline.ts` 里
  `cache_attention` 只作为**算式的一项**出现）⇒ 「三个输入各自决定什么」与「不是同义词」这层**没有任何登记**：
  实现可以把「注意力焦点」当成「重要性」的别名，三个数就并成两个，**代码不报错**。
- 改后（`encoding-three-inputs.ts`）：`ENCODING_INPUTS`（L460–L462 三行）／`ENCODING_INPUTS_NOT_SYNONYMS`（L456）／
  `ENCODING_INPUTS_TOGETHER`（L468）＋ `requireEncodingInput`：输入不在三行内（第四个输入／自造名）⇒ **抛错**；
  把某项申报成另一项的**别名** ⇒ **抛错**。**不是写入口**：不取区间、不拟权重、不写库。
- 判据（机检 C1／C2）：五处原样＋行数恰 3＋两道拒收分支；桩 C1n（把「它们不是同义词」反写成「它们是同义词」）在同一判据下**不过**。

**未新增写入口（只读读数）**：`check-code-health` ⑥ `写入口恰 5 条 — 条数=5`（清单仍为 `POST /init/archive|compile|confirm|restart|/turn`），
本单**未改** `app/src/adapters/ui-api.ts`，也**未放宽**任何既有判据。

## 2 · 断言与负控制（3 条）

`app/selfcheck/check-miss-mem14.mjs`：**7 条断言** · **负控制 3 条**（A2／B2／C2，与 A1／B1／C1 **共用同一条判据**）。
负控制口径：脚本内另取**同形状桩**（源码文本变体，`replaceAll` 改写），用**同一条判据**对桩求值 ⇒ 桩必须**不被判过**。
本件读三个新源件的**源码文本**（原样句、拒收分支在场、**常量绑定字面**、引用行号与资产原文双向对齐），**不 import 任何模块**
⇒ **运行期行为不由本件证明**（运行期另由 `_tmp/miss-mem14/exec-test.mjs` 抽检，直接 import `app/dist`，见 §3 第 7 行）。
自验中发现并修掉一处**判据漏洞**：B 条原判据可由**文件头注释里的引文**满足，桩改常量值仍被判过 ⇒ 已给 A／B／C 三条都加上
**常量绑定字面**锚（`RETENTION_SHAPE = '…'`／`THEORY_SOURCE_SUPPLEMENT = '…'`／`ENCODING_INPUTS_NOT_SYNONYMS = '…'`），桩随即被判不过。

## 3 · 回归读数（本单实跑；命令与退出码，cwd＝工作区根）

| # | 命令 | 退出码 | 尾部（原文） |
|---|---|---|---|
| 1 | `$n app/selfcheck/check-miss-mem14.mjs` | **0** | `[check-miss-mem14] 断言 7 条 · 负控制 3 条 · FAIL 0 · 全过` |
| 2 | `$n app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json` | **0** | （无输出；产物落 `app/dist/**`，含本单三件） |
| 3 | `$n _tmp/miss-mem14/exec-test.mjs`（运行期抽检） | **0** | `[exec-test] 12 条 · FAIL 0`（A/B/C 三组正例不抛＋负例真抛） |
| 4 | `$n app/selfcheck/check-source-newer-than-dist.mjs` | **0** | `[src-newer] 源 .ts=332；stale=0；missing=0` ⇒ `PASS` |
| 5 | `$n app/selfcheck/check-dist-sync.mjs` | **0** | `[dist-sync] 源 .ts=332;dist .js=332;.d.ts=332;.js.map=332` ⇒ `PASS —— 一一对应=true` |
| 6 | `$n app/selfcheck/check-code-health.mjs` | **0** | `[check-code-health] …文件=332；函数=770；写入口=5`；⑥ `写入口恰 5 条 — 条数=5` |
| 7 | `$n app/selfcheck/check-all.mjs --filter miss-mem14` | **0** | `{"total":152,"passed":1,"failed":0,"skipped":151,"exit":0,...}` ⇒ 本件真被总闸执行 |
| 8 | `$n app/selfcheck/check-ts-refs.mjs` | **0** | `读数：引用 6 条｜HIT 6｜DRIFT 0｜FAIL 0｜BARE 0｜AMBIG 0` |
| 9 | `$n app/selfcheck/check-miss-mem13.mjs`（邻批件未受牵连的自查） | **0** | `[check-miss-mem13] 断言 7 条 · 负控制 3 条 · FAIL 0 · 全过` |

- 命令 1–9 都是在**最后一次改动之后**跑的；本单没有为跳过去改任何断言，没有放宽任何既有判据。
- 本单**未跑**全量 `check-all`（其内含 `check-citations`，该件会覆盖写 `app/reports/citation-audit.md`，**不在本单写域**）⇒ 全量红绿读数**本单不认领**。
- 读数原始输出另存：`_tmp/miss-mem14/`（`exec-test.mjs` 与其终端读数）。

## 4 · 未决项（本单不替所有者裁）

- **O-A**（选条资格）：「第十四组」的编组与三条的「未见」资格＝**本单推演**；主表 MEM 片未逐句单列 §2.1／§5.2／§8.2 三处
  ⇒ 是否计入「未见 211」分母、编号如何挂，**由所有者裁**（同 mem11／mem12／mem13 的 O-A 口径）。
- **O-B**（A 条与 `natural-forgetting.ts`／`oblivion.ts`）：本单只登记形状句与四点保留率，**不声明**这两个既有文件与 §5.2 一致、
  也不声明替代关系；「保留率是否应参与遗忘度计算」资产未载于本节 ⇒ **由核验方／所有者判**。
- **O-C**（B 条口径）：「第三行是补充」是资产原样；「补充」是否表示可省略、是否允许换引用版本，资产未载 ⇒ 本单按**逐位字面**判，属本单推演。
- **O-D**（C 条与 `initial-activation.ts`）：本单只登记「三个输入各自决定什么」与「不是同义词」，**不声明**与既有编码权重算式等价或冲突
  —— 两者是否算同一层判据，**由核验方判**。
- **未自证项**：本单不写「无损失／无影响／等价／不影响别处」一类断言；账本（`coverage-progress.md`）按派单**不由本单写**；
  `index.ts` 的纯追加导出是否影响别处、并行单状态，**不由本单判**。
