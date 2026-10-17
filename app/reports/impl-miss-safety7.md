# 未见211·安全/边界（第七组）：三条结构实现（报告）

<!-- SEAL: 6afb1c0cd27ac4a533248490802831535fe683348f7af9b93ba46191fa9d43ea -->

- 指纹口径：本行 **SEAL** ＝ 把 **SEAL 那一行连同其换行**删掉、其余字节原样的 `sha256` 全值（离线复核＝同一删法后重算比对）。
- 写域：`app/src/core/protection/**`、`app/selfcheck/check-miss-safety7.mjs`、`app/reports/impl-miss-safety7.md`、`_tmp/miss-safety7/**`。**域外未手改一字**（含 `app/dist/**` —— 见 §五 未决 1）；本单**未跑构建命令**（批约束 4：新增源文件不得自建 dist）。
- 依据：`理论总纲.md` **L442~L453**（「二、法律的六条性质」；第四组已落 L449／L450／L451）、**L455／L456**（第五条最硬）、**L465**（规则形状）、**L467**（谓词四入参）、**L470**（声明式）、**L475~L479**（规则表五行）、**L481**（L480 那行已过期）；`app/reports/design-code-pending-master.md`（`SB` 片 `L901~L960︱P｜§5.11 安全＝每条写入路径上的约束`，`P`＝部分 ⇒ 余三条即本组）。
- 口径来源标注：**资产逐字句**＝引文出处见下；**我方推演**＝①「L480 过期行不入闭集」的处理②与第六组 `safety_vars_no_consumer` 的分栏理由——均**如实标注，不写成既成事实**。
- 口径：**只落结构**（闭集／逐字对齐／负存在性）——**不新取值**（无一个阈值／系数／样本量写死）；**不新增写入口**（`ui-api.ts` 的 `WRITE_ACTIONS` 自检机读仍恰 **5**）；与历批（`miss-safety`／`2`／`3`／`4`／`6`）**不重复**——三条的文件、判据 id、登记 id、依据行全部另立。

## 一、三条（逐条：改前 → 改后 ＋ 依据原样句 ＋ 实测读数）

### ① 明文：规则是**显式的条目**（`理论总纲.md` L448；未见）
- **改前**：六条性质里第四组只落了 L449／L450／L451（普遍／先于／不可绕过）；**L448「明文」这一条在代码侧没有任何可判面**——「规则是显式条目」与「规则表那张形状」无处可读、也无可判。
- **改后**：新件 `app/src/core/protection/explicit-rule-entry.ts`（**56 行**）——① 性质行**逐字**落常量（`name`／`ordinal`／`text`／`counterexample`／`sourceLine`）；② 规则形状 `RULE_ENTRY_SHAPE`（逐字＝L465 整行）＋ `RULE_ENTRY_DECLARATIVE`（逐字＝L470 那句）；③ 规则表五行**逐字**落 `RECORDED_RULE_ENTRIES`（`path` 对 L475~L479 第一列）；④ **L480「管理员 → 日记备份」已被 L481 标过期** ⇒ 另记 `EXPIRED_RULE_ROW`、**不入闭集**；⑤ `judgeRuleEntry()`：在闭集 ⇒ `明文条目`，表外 ⇒ `未载`（**不猜**）；判定类型里**没有"隐含逻辑也算明文"这一态**。
- **依据（原样句，行号实测）**：L442「## 二、法律的六条性质」；L444「看它满足几条」；L446 表头；L448 行一；L462「**安全规则是一张表。** 每一条写成同一个形状:」；L465 `规则 = ( 适用路径, 前置条件, 后果 )`；L470「**它是声明式的,不是过程式的。**」；L481「本行已过期」。
- **实测读数**（跑编译产物）：`judgeRuleEntry('角色层 → 档案')`／`('任何层 → 她的人格')` ⇒ `明文条目／rule-entry-explicit`；`('管理员 → 日记备份')`（**已过期行**）／`('别处')` ⇒ **`未载／rule-entry-unrecorded`**；闭集条数＝**5**。
- ⚠️ **本件不裁定**规则表已完整／已生效；「表外＝未载」**不等于**「系统里不存在这条规则」。

### ② 不读状态：安全判定**不是角色状态的函数**（`理论总纲.md` L452；未见）
- **改前**：L452「判据只看写入行为本身」与 L456「安全判定不是角色状态的函数」**无任何可判面**；判据吃不吃角色状态**无处可读**。
- **改后**：新件 `app/src/core/protection/state-blind-judgment.ts`（**50 行**）——① 性质行逐字落常量；② `HARDEST_PROPERTY_HEADLINE`（逐字＝L455）／`JUDGMENT_NOT_STATE_FUNCTION`（逐字＝L456）；③ 判据**入参闭集** `PREDICATE_INPUTS`（逐字＝L467 的四个入参）；④ `judgeJudgmentInput()`：在闭集 ⇒ `只看写入行为`，表外（**含任何角色状态名**）⇒ `未载`（**不猜、不静默放行**）；⑤ 判定类型里**没有"状态可作输入"这一态**。
- **依据（原样句，行号实测）**：L452 行五「判据**只看写入行为本身**,不看角色此刻是什么状态」，反例「"她现在很激动,所以放行"」；L455「> **第五条是最硬的一条**:」；L456「> **安全判定不是角色状态的函数。**」；L467 `前置条件 = predicate( 写入者, 目标, 值, 上下文 )`。
- **实测读数**：`judgeJudgmentInput('写入者')`／`('上下文')` ⇒ `只看写入行为／judgment-input-behavior-only`；`('情绪值')`／`('她此刻的状态')` ⇒ **`未载／judgment-input-unrecorded`**；入参闭集＝`写入者/目标/值/上下文`。
- ⚠️ **与第六组 `safety_vars_no_consumer` 不是同一件事**（**我方推演**，供核验方判）：那条查「**谁读了安全变量**」（读侧负存在性），本条查「**判据的入参里有没有角色状态**」（入参闭集）。

### ③ 后果确定：违反**只有三种结局、无第四种**（`理论总纲.md` L453；未见）
- **改前**：L453「拒绝 / 降级 / 终止」**无一处落成闭集**；`core/safety/rules.ts` 的 `SafetyDecision` 只有 `allowed: boolean`（两态），**第三种结局无处可读**，资产点名的反例（"视情况而定"）**没有一处被判否**。
- **改后**：新件 `app/src/core/protection/consequence-closure.ts`（**43 行**）——① 性质行逐字落常量；② 结局**三值闭集** `VIOLATION_CONSEQUENCES`；③ `CONSEQUENCE_CLOSED_SET_NOTE`（逐字＝L453 前半句）；④ `judgeViolationConsequence()`：在册 ⇒ `在册`，表外 ⇒ `未载`（**不猜**）；⑤ 判定类型里**没有"视情况而定"这一态**（＝反例本身）。
- **依据（原样句，行号实测）**：L453「| 六 | **后果确定** | 违反只有三种结局,无第四种:**拒绝 / 降级 / 终止** | "视情况而定" |」。
- **实测读数**：`('拒绝')`／`('降级')`／`('终止')` ⇒ `在册／violation-consequence-recorded`；`('视情况而定')` ⇒ **`未载／violation-consequence-unrecorded`**；闭集＝`拒绝/降级/终止`。
- ⚠️ **三种结局各自的执行落点未载** ⇒ **不实现、不推定**（例：「降级＝退到基线」的动作落在别处，不在本单写域）。

## 二、登记表与导出同步（**只追加**）

`core/protection/registry.ts` **追加**新常量 `PROTECTION_MECHANISMS_SAFETY7` 三条（`explicit_rule_entry`／`state_blind_judgment`／`consequence_closure`，三条 `side` 皆 `安全层`、`callsModel: 'no'`）；既有 `PROTECTION_MECHANISMS`／`_SAFETY3`／`_SAFETY4`／`_SAFETY6` 四个数组**一字未改**。`core/protection/index.ts` **追加**三组导出（含 `PROTECTION_MECHANISMS_SAFETY7`），**既有导出行一字未改**。

## 三、断言与负控制（`app/selfcheck/check-miss-safety7.mjs`，只读）

- 判据 3 条：**S7-1**（L442／L444／L446 在位；性质行**自源码读出**且逐字（含反例）对 L448；规则形状**取值逐字等于 L465 整行**；声明式逐字对 L470；规则表**自源码读出**且 **5/5** 逐字对 L475~L479；**L480 不入闭集**且 L481 在位；**无第三态**；登记在册）｜**S7-2**（性质行自源码读出且逐字对 L452；L455／L456 **取值逐字等于整行**；入参闭集**自源码读出**恰四名且 4/4 逐字对 L467；**无「状态可作输入」态**；登记在册）｜**S7-3**（性质行自源码读出且逐字对 L453；三值闭集**自源码读出**且 3/3 逐字对 L453；**无「视情况而定」态**；登记在册）。
- **负控制 9 条**（每条**弄坏实现或资产引用**，要求该条判 FAIL；与正式断言**同一份判据**，不为变绿放宽）：**A** 规则表删成四条｜**B** 清空 L448｜**C** 判定里冒出第三态｜**D** 入参闭集塞进角色状态名 `情绪值`｜**E** 清空 L452｜**F** 判定里冒出「状态可作输入」态｜**G** 结局闭集删成两值（少「降级」）｜**H** 清空 L453｜**I** 判定里塞进「视情况而定」。**报出 9／未报出 0**。
- **检测器自证 3 处**（金丝雀，防「检测器永不命中」）：性质行读取器／规则表读取器／闭集读取器各喂合成文本 ⇒ **3/3 命中**。
- ⚠️ **实现期实测到的一处坑（如实记；供核验方按同一手法复核其它判据）**：**多行对象不能用"单行对象"正则读**——初版 `readProperty` 写成 `\{ name: '…'` ⇒ 三件的性质行**全部读不出**（`sourceLine=undefined`），三条正式判据齐 FAIL、9 条负控制**全部"报出"（假有效：它们只是跟着一起失败）**。若只看「负控制都报出」就收工，会把**检测器失效**当成判据有效。已改为 `\{\s*name: …` 并**复跑**：正式 3/3 通过、负控制 9/9 报出（此时才逐条核对报出理由，见 §四 原始输出）。
- 自检**只读**（不写盘／不起子进程／不新增写入口）；**真实取值与判定行为**由 `_tmp/miss-safety7/smoke.mjs` 跑**编译产物**实测（见 §四）。

## 四、回归读数（命令／退出码／尾部）

| 命令 | 退出码 | 尾部读数 |
|---|---|---|
| `"$n" app/selfcheck/check-miss-safety7.mjs` | **0** | `判据:3/3 通过`；负控制**报出 9／未报出 0**；自证 **3/3 命中**；`写入口=5 条(本单新增 0);被检件=5 个;资产指纹 理论总纲.md=f191643c`（原始输出 `_tmp/miss-safety7/safety7.out.txt`） |
| `"$n" _tmp/miss-safety7/smoke.mjs`（跑编译产物） | **0** | ① 在册两条 ⇒ `明文条目`；**过期行**与表外 ⇒ `未载`；闭集＝5 ② 四入参 ⇒ `只看写入行为`；`情绪值`／`她此刻的状态` ⇒ `未载` ③ 三值 ⇒ `在册`；`视情况而定` ⇒ `未载`（原始输出 `_tmp/miss-safety7/smoke.out.txt`） |
| `"$n" …/typescript/lib/tsc.js -p app/tsconfig.json`（`noEmit: true`） | **0** | 无输出（无类型错误） |
| `"$n" …/typescript/lib/tsc.js -p _tmp/miss-safety7/tsconfig.smoke.json` | **0** | 无输出（产物在 `_tmp/miss-safety7/js`，**不在 `app/dist`**） |
| `"$n" app/selfcheck/check-all.mjs` | **1** | `{"total":116,"passed":94,"failed":3,"skipped":19,"exit":1,"failures":[{"file":"check-dist-sync.mjs","code":1,"error":""},{"file":"check-owner-attribution.mjs","code":1,"error":""},{"file":"check-time-sweep.mjs","code":1,"error":""}]}`（原始输出 `_tmp/miss-safety7/check-all.out.txt`） |
| 写入口只读复算（自检机读 `ui-api.ts` 的 `WRITE_ACTIONS` 原文） | **0** | **5** 条 ⇒ 仍恰 5 条（本单未改该文件） |

- `$n`＝`C:/Users/lenovo/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/node/bin/node.exe`（绝对路径，与所在目录无关）。
- **本单新增的自检件在总闸内**（`check-all.mjs` 按目录扫描收取，`total` 由上一批 110 升至 116）；**本单不推定**其余差值的来源。
- **总闸 failed=3 的归属（只报不改）**：`check-owner-attribution.mjs`／`check-time-sweep.mjs`＝任务简报点名的两处红（**属他单**）；`check-dist-sync.mjs`＝`[dist-sync] **缺失 .js**(6)`（其中**本单三件** ＋ 并行单三件 `core/memory/*`）⇒ 见 §五 未决 1。

## 五、未决项（不隐去；**不自行下「无影响／无损失」结论**）

1. **`app/dist/**` 未动**：本单**只增源**、**未自建 dist**（批约束 4）。新增三件（＋ `index.ts`／`registry.ts` 改动）的编译产物**尚缺** ⇒ `check-dist-sync.mjs` 红，**本单不判归谁**；请重建单统一重建后由核验方复核。
2. **三条「未见」归属**：取 `SB` 片 `L901~L960︱P｜§5.11 安全＝每条写入路径上的约束`；该格记 `P`（部分） ⇒ 本组落**第四组未取的余下三条**（L448／L452／L453）。**行号取实测值**，与总待处置清单若有差异**只报不改**。
3. **「L480 过期行不入闭集」属我方推演**：资产 L481 自己写了「本行已过期…不得作依据」，本单据此把它**另记、不入闭集**并**报出读数**；若所有者要求「规则表须连过期行一起入闭集」，那需另行裁定（**不在本单权限内**）。
4. **②与第六组的分栏属我方推演**：判据只按「入参闭集」这一条读，**不裁定**它与 `safety_vars_no_consumer` 是否应合并计一条。
5. **扫描面声明**：本单三条判据只读 `app/src/core/protection/{explicit-rule-entry,state-blind-judgment,consequence-closure,registry}.ts` ＋ `app/src/adapters/ui-api.ts` ＋ `理论总纲.md` ⇒ **只声明该面**，**不做**「全系统不存在隐含逻辑／不存在状态输入」的断言。
6. **写入口口径**：「恰 5 条」由自检**机读** `ui-api.ts` 原文（本单未改该文件）；新旧计数是否真未变**由核验方独立复核**，本单只报「本单未新增」。
7. **本件 `app/reports/impl-miss-safety7.md` 的 SEAL**：写自身会改自身 ⇒ 终值以交付时该行内所载全值为准（离线复算＝删 SEAL 行后重算）。

## 六、本单写入物指纹（当场复算；他方可独立重算比对）

| 件 | 行 | `sha256`（全值） |
|---|---|---|
| `app/src/core/protection/explicit-rule-entry.ts`（新） | 56 | `6de79c46d3bde8f38494405e25febd4858ac69076099eed3ea57fe3bdf62a7d3` |
| `app/src/core/protection/state-blind-judgment.ts`（新） | 50 | `b9cddea3880e711b8a643db1455e7e446537aab9dc8a64ca91c9fa76e92a7fa7` |
| `app/src/core/protection/consequence-closure.ts`（新） | 43 | `34a1cd78262ba6a576ff0ea88cde369abffa185eb2d854b0a78bb156dc2e344f` |
| `app/src/core/protection/registry.ts`（**追加**常量） | 407 | `40c38e477efd9952097f5e9bd0a1383201ba8e02990d51b111a8419cb2a7637e` |
| `app/src/core/protection/index.ts`（**追加**导出） | 220 | `6e4ff5d06f44f7b9c9f5ecc3d5ac93e7062d48513f2544f1fe8213744e57c797` |
| `app/selfcheck/check-miss-safety7.mjs`（新） | 131 | `2e52e9d8af6e887d5829809cafcfd354847cbe1cb5f940409ab5db53d60ce314` |

- 资产指纹（只读复算、**未改一字**）：`理论总纲.md` `sha256 = 7f25b07e41785dd3c7cd65a63d0f3823575ce6f3ca3730e020563d1c86850a72`（1234 行）。
