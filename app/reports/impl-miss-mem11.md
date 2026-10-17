# impl-miss-mem11 —— 记忆侧「未见」第十一组三条结构实现（`miss-mem11`）

- 单号：`miss-mem11`（swarm run「清补核 6 份（Lead 侧 2＋报告侧 4）＋未见三组＋六件单跑＋入账」）；执行：dev-core。
- 写域（派单指定）：`app/src/core/memory/**`、`app/selfcheck/check-miss-mem11.mjs`、本文件、`_tmp/miss-mem11/**`。
  本单**自己写**的件＝§0-2 表内 5 件（`index.ts` 为**纯追加导出**，未删改既有行）。写域外**一行未改**。
- 依据件（**只读**）：资产 `记忆系统.md` L651–L693（§九·五 后半）；`app/reports/design-code-pending-master.md` MEM 片
  「L645~L687︱N｜实际底色＝基础值经成长值着色，消费者＝表达·评价｜/」；`app/reports/impl-miss-mem{,2,3,4,5,7,8,9,10}.md`（历批重复性核对）。
  这些依据件**一行未改**。
- 选条口径（**本单自定，非所有者口径**）：态＝**未见**（`app/src/core/memory` 0 命中，先查后写见 §0-1）
  ∧ 落点在 `core/memory/**` ∧ 与历批 10 组**不重复** ∧ **不需取值**（值未载处只拒收／抛错，不代拟）。
- 数值纪律（R9）：三个新源件里**新增数值常量＝0 个**（文件内的 `669/670/…` 是资产行号，`小时／年` 是 L690–L691 原样时标）。
- 绑定的 Node：`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`（下称 `$n`）。
  本工作区**不是 git 仓库**（无 diff／commit 可采）。

## 0-1 · 重复性核对（先查后写）

| 历批件 | 已落 | 本单是否碰 |
|---|---|---|
| `impl-miss-mem{,2,3,4,5}.md` | 九字段／mem_weight·mem_mood／重要性／竞争抑制／三级门槛／睡眠巩固／注入／核心表上限·成长值求和封顶 | 否（本单三条是「实际底色／消费者／作用域划分」，与上述落点不同导出名） |
| `impl-miss-mem7.md` | L216／L227–229／L231–245（激活值 vs 遗忘度） | 否 |
| `impl-miss-mem8.md` | §〇·五 L15–59（三线／时机分档／冲击形状） | 否 |
| `impl-miss-mem9.md` | §8.1 三条边／§11.2 噪声 s／§十 七条原则 | 否 |
| `impl-miss-mem10.md` | §6.3 判据／成长值不衰减（脆性）／禁「阈值随成长上升」公式 | 否（相邻同节，但导出名与判据对象不同：本单作 L651–L693） |
| `core/expression.ts`（SB 侧既有落点 L870–L884「表达读实际底色」） | 表达层自己的读法登记 | **一行未改**（只读；本单只在 memory 侧登记定义与判据，**不改表达层**） |

改动前实查（本单实跑，读数原文）：`grep -rn "实际底色" app/src --include=*.ts` ⇒ 仅 `core/expression*.ts` 3 处、`core/numeric/affection-read-face.ts` 1 处，
`core/memory` **0 命中**；`grep -rn "成长滤镜" app/src --include=*.ts` ⇒ **0 命中**；`grep -rn "作用域" app/src/core/memory --include=*.ts` ⇒ **0 命中**。
改后同一检索只命中本单三件（＋`index.ts` 的导出行）。

## 0-2 · 交付物与指纹（`sha256_16`）

| 文件 | 行数 | 字节 | sha256_16 |
|---|---|---|---|
| `app/src/core/memory/actual-base-color.ts`（**新增**·A） | 48 | 3593 | `5c2a45d215eb2b86` |
| `app/src/core/memory/actual-base-consumers.ts`（**新增**·B） | 44 | 2931 | `de37acf53e9b91ce` |
| `app/src/core/memory/bias-scope-division.ts`（**新增**·C） | 44 | 3240 | `7caa0d6713ae9dbc` |
| `app/src/core/memory/index.ts`（**改：＋26 行纯追加导出**，无删改） | 253 | 8968 | `d5bba1c6b60b0fbf` |
| `app/selfcheck/check-miss-mem11.mjs`（**新增**） | 50 | 5621 | `5a1cb690cd18943c` |

- 三件源件＋机检件**均在派单「≤60 行」之内**（48／44／44／50）。
- 指纹计法原样：`$n -e "const{readFileSync}=require('fs'),{createHash}=require('crypto');const b=readFileSync(process.argv[1]);console.log(b.length+'B '+createHash('sha256').update(b).digest('hex').slice(0,16))" <文件>`。
- ⚠️ 本文件上表**自指不可闭合**（回填本行即改本件）⇒ 本件终值以核对方自算为准。

## 1 · 三条（每条：资产行号＋原样句 ⇒ 改前 ⇒ 改后 ⇒ 判据）

### A · **「实际底色」＝基础值经成长值变换（滤镜，不是加法）＋它是派生量（不可写、不单独存储）**（资产 L651–L683）

- 出处原样句：L653「这是审计查出来的一处真缺口:成长值的下游写着"实际底色",」；L654「而全库没有一处定义它、也没有一处说谁读它。」；
  L655「一个没有消费者的量,按项目自己的规矩就是装饰。」；L660「实际底色 = 基础值 经 成长值 变换   (滤镜,不是加法)」；
  L663「它是"她此刻实际上的底色"——不是出厂设定,而是经过成长之后的样子。」；
  L681「成长值 → 成长滤镜 → 实际底色,后两段都是算出来的。」；L682「所以它同样不可写、不单独存储。」
- 改前：`实际底色` 在 `core/memory` **0 命中** ⇒ 记忆侧没有定义、也没有「不可写」声明：
  调用方可以把实际底色当成**加法**结果、或当成可单独写／单独存的量，**代码不报错**。
- 改后（`actual-base-color.ts`）：`ACTUAL_BASE_FORMULA`（L660）／`ACTUAL_BASE_NOT_BASELINE`（L663）／`ACTUAL_BASE_DERIVED`（L681）／
  `ACTUAL_BASE_NOT_WRITABLE`（L682）／`ACTUAL_BASE_NO_CONSUMER_GAP`（L654）＋ `requireActualBaseTransform({base,growth,mode})`：
  `mode !== '滤镜'`（含加法）⇒ **抛错**；`base`／`growth` 空 ⇒ **抛错**；`requireActualBaseNotWritable({writable,stored})`：任一声称 ⇒ **抛错**。
  **不是写入口**：只判不写、不建表、不参与数值计算（本文件**无系数**）。
- 判据（机检 A1／A2）：五句原样在场＋两道判据＋**无 `base + growth` 数值加法**；桩 A1n（`(base, growth) => base + growth`）在同一条判据下**不过**。

### B · **两个消费者：表达读实际底色（不读原始基础值）／评价＝成长滤镜**（资产 L665–L677）

- 出处原样句：L669「| **表达** | 五个标量的驱动式**读实际底色,不读原始基础值** |」；L670「| **评价** | **成长滤镜**——长期层的那一半偏见 |」；
  L672「这条定义顺带让两个派生量各就各位:」。
- 改前：`成长滤镜` 在 `app/src` **0 命中** ⇒ 消费者怎么读「实际底色」无处可查：
  表达侧可以照旧读**原始基础值**、评价侧可以绕开成长滤镜，**代码不报错**。
- 改后（`actual-base-consumers.ts`）：`ACTUAL_BASE_CONSUMERS`（L669／L670 两行，含 `line` 标注）／`NO_RAW_BASELINE`（L669 拒收面）／
  `TWO_DERIVED_QUANTITIES`（L672）＋ `requireConsumerReadsActualBase({reader,reads})`：读者不在两行内 ⇒ **抛错**；
  表达读的不是「实际底色」⇒ **抛错**；评价读的不是「成长滤镜」⇒ **抛错**；`reads` 空 ⇒ **抛错**。**不是写入口**：不改表达层、不写状态。
- 判据（机检 B1／B2）：两行读法＋`不读原始基础值` 原样在场、无 `??` 静默补默认；桩 B1n（把「不读原始基础值」改成「照旧读」）在同一条判据下**不过**。

### C · **与「评价偏见」的作用域划分：同一份证据不许算两次**（资产 L684–L693）

- 出处原样句：L686「两者都影响她读新经历的方式,所以必须划清,否则是同一份证据算两次:」；
  L690「| **评价偏见** | **感情状态**(当前值) | 小时 | **她此刻的心情** |」；L691「| **成长滤镜** | **核心记忆**(成长值) | 年 | **她成为谁** |」；
  L693「判据:前者的输入是"这几个月我们怎么样",后者的输入是"我经历过什么定义了我"。」
- 改前：`作用域`／`成长滤镜` 在 `core/memory` **0 命中** ⇒ 两个派生量的参照系与作用域无处可查：
  同一份证据可以被两侧同时消费（L686 点名的「算两次」）而**代码不报错**。
- 改后（`bias-scope-division.ts`）：`SCOPE_SAME_EVIDENCE_TWICE`（L686）／`SCOPE_ROWS`（L690／L691 两行，参照系·时标·作用域三栏照抄，含 `line` 标注）／
  `SCOPE_CRITERION`（L693）＋ `requireScopeDivision({name,reference,scope})`：不在两行内 ⇒ **抛错**；参照系／作用域与该行不符 ⇒ **抛错**；空 ⇒ **抛错**。
  **不是写入口**：不改评价口径、不动表达。
- 判据（机检 C1／C2）：禁令句＋两行三栏＋判据句原样在场、行数恰 2；桩 C1n（禁令反转成「允许算两次」）在同一条判据下**不过**。

**未新增写入口（只读读数）**：`check-code-health` 末行 `写入口=5`（清单仍为 `POST /init/archive|compile|confirm|restart|/turn`），**本单未改 `app/src/adapters/ui-api.ts`**。

## 2 · 断言与负控制（3 条）

`app/selfcheck/check-miss-mem11.mjs`：**7 条断言** · **负控制 3 条**（A1n／B1n／C1n，与 3 条断言**共用同一条判据**）。
负控制口径：脚本内另取**同形状桩**（源码文本变体：A 追加 `base + growth` 行；B／C 用 `replaceAll` 把拒收字面改反），用**同一条判据**对桩求值 ⇒ 桩必须**不被判过**。

| 负控制桩 | 注入的坏东西 | 读数（本单实跑） |
|---|---|---|
| A1n | 实际底色写成数值加法（`(base, growth) => base + growth`） | 桩含加法 ⇒ 同判据**不过** |
| B1n | 把「不读原始基础值」改成「照旧读原始基础值」 | 桩丢了拒收字面 ⇒ 同判据**不过** |
| C1n | 把「否则是同一份证据算两次」反写成「允许…」 | 桩禁令反转 ⇒ 同判据**不过** |

⚠️ 本件检什么、不检什么（如实申报，**不含**「等价／无损失」一类断言）：本件读三个新源件的**源码文本**
（原样句、拒收分支在场、无加法、无 `??` 默认、引用行号与资产原文双向对齐），**不 import 任何模块** ⇒ **运行期行为不由本件证明**。

## 3 · 回归读数（本单实跑；命令与退出码，cwd＝工作区根）

| # | 命令 | 退出码 | 尾部（原文） |
|---|---|---|---|
| 1 | `$n app/selfcheck/check-miss-mem11.mjs` | **0** | `[check-miss-mem11] 断言 7 条 · 负控制 3 条 · FAIL 0 · 全过` |
| 2 | `$n app/selfcheck/check-all.mjs --filter miss-mem11` | **0** | `{"total":139,"passed":1,"failed":0,"skipped":138,"exit":0,...}` ⇒ 本件**真被总闸执行** |
| 3 | `$n app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json` | **0** | （无输出；产物落 `app/dist/**`，含本单三件） |
| 4 | `$n app/selfcheck/check-source-newer-than-dist.mjs` | **0** | `[src-newer] 源 .ts=301；stale=0；missing=0` |
| 5 | `$n app/selfcheck/check-dist-sync.mjs` | **0** | `[dist-sync] 源 .ts=301;dist .js=301;.d.ts=301;.js.map=301` ⇒ `PASS —— 一一对应=true` |
| 6 | `$n app/selfcheck/check-code-health.mjs` | **0** | `[check-code-health] 口径＝app/src/**/*.ts…文件=301；函数=722；写入口=5` |

- 命令 1–6 都是在**最后一次改动之后**跑的；本单**没有**为跳过去改任何断言，**没有**放宽任何既有判据。
- 本单**未跑**全量 `check-all`（它内含 `check-citations`，该件会覆盖写 `app/reports/citation-audit.md`，**不在本单写域**）⇒ 全量红绿读数**本单不认领**，只报「过滤执行本件通过」这一条。
- 读数原始输出另存：`_tmp/miss-mem11/{check,build}.log`（其余为终端读数）。

## 4 · 未决项（**本单不替所有者裁**）

- **O-A**（全单）：「第十一条一组」的编组＝**本单推演**——依据是主表 MEM 片「L645~L687︱N｜实际底色…｜/」这一条（本单三条正落在 L651–L693），
  但主表**没有**把三条拆成三个编号；是否算「未见 211」的三条、编号如何挂，**由所有者裁**。
- **O-B**（A／B 条与表达层的交界）：`core/expression.ts`（SB 片 L870–L884）已有「表达读实际底色」的既有落点；
  本单只在 memory 侧登记定义与判据，**不改**表达层，**不声明**两者一致／无冲突——那是核验方的事。
- **O-C**（C 条时标）：L690／L691 的「小时／年」是资产原样时标，而 `记忆系统.md` 末尾 2026-10-16 裁定块点名若干「tick／时标=年」行「不得作依据」（未点名 L690–L691）。
  本单只**照抄登记**、不把它当时钟依据；该两行是否受裁定波及，**由所有者裁**。
- **O-D**（A 条）：`mode` 只认「滤镜」这一步，是本单按 L660 原样句做的**拒收面**；「加法」以外的其他变换方式（若有）文档未载，本单**不代拟**。
- **O-E**（全单）：机检件的**分辨力**（沙盒注入即红）由核验方另建仪器判；本件只做只读静态判据。
- **未自证项**：本单**不写**「无损失／无影响／等价／不影响别处」一类断言；账本（`coverage-progress.md`）按派单**不由本单写**；
  `index.ts` 的**纯追加导出**是否影响别处、以及并行单的状态，**不由本单判**。
