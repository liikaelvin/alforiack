# impl-c-batch8 —— C 类第八批：修正三条（**不动数值**，不与历批重复）

- 单号：`c-batch8`；执行：dev-core。
- 依据件（**本单只读**）：`app/reports/design-code-pending-master.md`（22 片 455 条总表）。
- 选条口径（**本单自定，非所有者口径**）：条目三态为「未见」∧ 落点为空（`/`）∧ **性质是「结构／层／判据的形态」**
  （不是任何取值）∧ 落点在本单写域 `app/src/**`。
- **去重**（先查历批报告文件名与账本登记，**未逐条重跑历批**）：本单三条**均不与** `c-batch1～7` 已修条目重合 ——
  `c-batch3` 改日记 UI（`diary/library.ts`、`adapters/ui-api.ts`）；`c-batch4` 改初始化链键名（`init/s3*.mjs`）；
  `c-batch5` 改记忆·情绪数值侧（`memory/library.ts`、`numeric/decay.ts`、`types/memory.ts`）；
  `c-batch6` 改世界·安全侧（`protection/god-behavior.ts` 等）；`c-batch7` 补派生量三禁令／定义模板八槽／步锚定判据
  （`derived-discipline.ts`、`definition-template.ts`、`step-anchor.ts`）。本单三条**全是新件、零函数重名**。
- 数值纪律：**不改任何既有数值、不新增任何常量/阈值/样本量**。判据一律**只比形态与字面**，名单由**调用方传入**。
- 写域：`app/src/**`、`app/selfcheck/check-c-batch8.mjs`、本件、`_tmp/c-batch8/**`。
- 绑定的 Node：`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`（下称 `$n`）。
- 工作约束「≤60 行」的口径（**本单自定，如实记**）：指**每件新增/改动的行数**。实测：
  `observational-layer.ts` **59**／`representation-meaning.ts` **60**（**≤60**）／`table-invariants.ts` **61**（**超出 1 行**，如实记）；
  `core/index.ts` 追加 **21** 行（≤60）；**检件 `check-c-batch8.mjs` = 224 行（超出 60，如实记）** —— 它是仪器不是被修代码，
  沿用同事实例（`check-c-batch7.mjs` 160 行／`check-mem-emo-partial2.mjs` 254 行）；**此超出未获授权**，见第〇节。

## 指纹（`sha256_16`＝前 16 位十六进制，本单实测）

| 文件 | 行 | 字节 | `sha256_16` |
|---|---|---|---|
| `app/src/core/observational-layer.ts`（新） | 59 | 3121 | `5a8d630d117a10c9` |
| `app/src/core/representation-meaning.ts`（新） | 60 | 3929 | `0a5b960318aa05f5` |
| `app/src/core/table-invariants.ts`（新） | 61 | 3911 | `c5c4bcf28c9a34fe` |
| `app/src/core/index.ts`（**＋21 行纯追加**，原 57） | 78 | 3175 | `d6d057e2a44e7b8d` |
| `app/selfcheck/check-c-batch8.mjs`（新） | 224 | 10743 | `39c7202adac93011` |

（本报告自身**不在此表内自指**；`app/dist/**` 是 `tsc` 产物，见第〇节。）

## 〇、写域偏离（**如实报，请核验方优先看这一节**）

1. **`app/dist/**` 被重建**：`tsc -p app/tsconfig.build.json` 的 `outDir` 是 `app/dist`，新件必须落产物，
   否则 `check-dist-sync` 会报「缺失」。这是**构建产物、非手改**，但**在声明的写域之外**（同事 `c-batch5`／`c-batch7` 同此情形）。
2. **`app/data/code-health.json` 被自我重写**：跑 `check-code-health.mjs` 即由该件自身重写（其默认落盘路径），同属写域外副产物。
3. **「≤60 行」两处超出**：`table-invariants.ts` 61 行（超 1）＋检件 224 行（仪器）。**未获授权**，如实登记。
4. **本单未新造任何「写入口」**：`check-code-health` ⑥ 实测**条数=5／期望=5**；本单未碰 `app/src/adapters/**`。

## 一、逐条：文件＋行号＋原样句（「补」与「替换」分开写）

三条**全是「补」**（原落点为 `/`，无任何代码落点）；**没有一处「替换」**，既有文件正文**一字未改**
（`core/index.ts` 只在末尾**纯追加** export 行）。

### 条目 1 · **L5 观测量层（`obs_`）** —— 前缀表＋「不得被注入」判据

- 依据（原样句，本单当场 `read` 复核）：
  - `定义层.md` **L690–L696**：「| 层 | 前缀 | 是否注入 | 用途 |／| L1 评价 | `appr_` | 否(是模型输入) | —— |／| L2 情绪 | `emo_` | 是 | —— |／
    | L3 感情 | `aff_` | 是 | —— |／| L4 表达 | `exp_` | 是 | 决定怎么呈现 |／| **观测量** | **`obs_`** | **否** | **只用于验证** |」；
  - `定义层.md` **L686**：「**它们不该带 `exp_` 前缀**——因为它们不被注入,只被**检查**。」；
  - `定义层.md` **L698**：「**这一层是定义层通向验证层的桥。**」；
  - `术语表.md` **L40**：「| **L5 观测量** | `obs_` | 期望在输出里**看到**的 | **否(只用于验证)** |」。
- 判定出处：`design-code-pending-master.md` DL 片「**L677~L701︱N**｜§4.6二 新增 obs_ 观测量层｜**src/**」＋
  「**L743~L757︱N**｜§六 验收条件：每一个状态变量都必须有可观察表现｜**selfcheck/**」。
- 改前：`grep -rn 'obs_\|appr_' app/src/core/*.ts` 只有 `phase-order.ts:12` 把 `appr_importance` 当**相位写出量**用，
  **五层前缀表这一层没有任何可求值落点**。
- 改后（**补**，新件）：`app/src/core/observational-layer.ts` **L1–59** ——
  `PREFIX_LAYERS`（L20–26，5 行，次序＝文档表序）／`OBSERVATIONAL_LAYER`（L29）／`isObservational`（L32–34）／
  `isInjectedLayer`（L37–39，找不到层 ⇒ `false`，**不推定**）／`checkObservationalInjection`（L49–52，非观测量 ⇒ `null`）／
  `assertNoObservationalInjection`（L55–59，**有违例就抛错**）。
  **「哪八个量是 `obs_`」由调用方传入**（术语表 L289–296 另立名单）＝`未取值`。
- 机检：`P1`／`P1b` ＋ 负控制 2 条。

### 条目 2 · **「表现」逐类含义与合格判据（注入／派生／观测三态）**

- 依据（原样句，本单当场 `read` 复核）：
  - `定义层.md` **L221–L225**：「| **注入的**(情绪 / 感情 / 表达 / 注意力) | **给模型的指导** —— 高了低了该往哪走 | **AI** |／
    | **派生的**(VAD / 依恋安全 / 关系阶段) | **它被谁读** —— 没有消费者就是装饰 | **代码** |／
    | **观测的**(`obs_`) | **可检查的行为** —— 怎么判定 | **人** |」；
  - `定义层.md` **L231–L233**：「| 注入 | **推不出来**(见本节) |／| 派生 | **有人读**(派生量与动力学 1.4) |／
    | 观测 | **可计数 / 可二分**(术语表 L5) |」；
  - `定义层.md` **L217**：「### 「表现」这个槽位名**被重载了三次**」；
  - `定义层.md` **L175–L179**（处置表）：「| **需要** | 它携带了量**推不出来**的东西 | **留** |／| **不需要** | 它只是把某个注入量**换个说法** | **删** |／
    | 它是"该被检查的行为" | 可计数、可判定 | **移到 `obs_`** |」。
- 判定出处：`design-code-pending-master.md` DL 片「**L217~L233︱N**｜三类量「表现」的含义与合格判据（注入=推不出来／派生=有人读／观测…｜**/**」＋
  「**L175~L179︱N**｜「表现」三态处置：留／删／移到 obs_｜**/**」。
- 改前：`grep -rn '有人读\|推不出来\|可二分' app/src/`（**排除本单新件**）⇒ **0 命中**（本单实测）；
  `definition-template.ts`（c-batch7）只判**八槽的项数与填没填**，**不判「这一槽该写什么」** ⇒ 三类判据**没有落点**。
- 改后（**补**，新件）：`app/src/core/representation-meaning.ts` **L1–60** ——
  `MEANING_SPECS`（L13–17，三行，次序＝文档表序：含义／判据／读者）／`DISPOSITIONS`（L23–27，留／删／移到 `obs_`）／
  `specFor`（L35–37，类别未知 ⇒ `null`）／`judgeRepresentation`（L42–55，按**类别的判据**分别判定）／
  `assertRepresentation`（L57–60，**不合格或类别未知都抛错**）。
  **本文件只比字面**（「可计数 / 可二分」照原样），**不替文档定义什么叫可计数**；「某个量属于哪一类」由调用方传入。
- 机检：`P2`／`P2b` ＋ 负控制 2 条。

### 条目 3 · **四类机器可查的检查（D 不在等号左／D 无环／每量有消费者／I 只被初始化写）**

- 依据（原样句，本单当场 `read` 复核）：`变量关系表.md` **L405**「# 四、四类**机器可查**的检查」；
  **L407**「**这张表建好之后,下面四件事不需要人肉看了:**」；**L411–L414**：
  「| 一 | **D 不能出现在等号左边** | 我们犯过三次的那类错 |／| 二 | **D 不能依赖自己**(无环) | 正反馈失控 |／
  | 三 | **每个量至少有一个消费者** | 装饰量 |／| 四 | **I 只能被初始化写** | 运行时偷改出厂设定 |」；
  动机 **L416**「> **第三条尤其值钱**:`emo_dominance` 和双形态,**都是靠人肉发现"没人读它"的**。」
- 判定出处：`design-code-pending-master.md` VA 片「**L400~L408︱N**｜四条机器可查检查（D 不在等号左／D 无环／每量有消费者／I 只被…｜**/**」。
- 改前：`grep -rn '等号左\|无环\|消费者' app/src/ --include=*.ts --include=*.mjs`（**排除本单新件**）⇒
  只有 `vad.ts:12`／`window-stats.ts:13` 两处**注释**提到「消费者」，四类检查**没有任何可求值落点**（本单实测）。
- 改后（**补**，新件）：`app/src/core/table-invariants.ts` **L1–61** ——
  `QuantityShape`（L7–14，结构由调用方给：`isDerived`／`isInitialized`／`writtenBy`／`dependsOn`／`consumers`）／
  `checkDerivedNotWritten`（L25–27，检查一）／`checkNoDependencyCycle`（L29–38，检查二：自环＋多跳环，
  **多跳要调用方给 `edges`，只给直接依赖时只判自环——不推定「无环」**）／`checkHasConsumer`（L40–42，检查三，比值是**条数 > 0**）／
  `checkInitializedOnly`（L44–46，检查四）／`tableViolations`（L48–55）／`assertTableInvariants`（L57–61，**抛错**）。
  每条违例的 `why` 里带**「它挡住什么」那半句原样**（我们犯过三次的那类错／正反馈失控／装饰量／运行时偷改出厂设定）。
  **「哪些量是 D／I 类、谁读谁」由调用方传入**＝`未取值`。
- 机检：`P3`／`P3b` ＋ 负控制 2 条。

## 二、断言与负控制

`app/selfcheck/check-c-batch8.mjs`（新件，224 行，单进程、零 spawn、只读 ⇒ 被 `check-all.mjs` 收录，
`total` 由 **62** 涨到 **63**）：**判据 12 条全 PASS＝6 条真判据 ＋ 6 条负控制**（每条判据一格负控制）。
每条先对**真模块**求值（期望 `true`），再对**错形状桩**用**同一判据**求值（期望 `false`）；桩不报 `false` ⇒ 该行判 FAIL。

| 判据 | 钉住什么 | 错形状桩 ⇒ 读数 |
|---|---|---|
| P1 | 五层前缀表＝文档次序（`appr_/emo_/aff_/exp_/obs_`）；注入位＝`F/T/T/T/F`；L5 是 `obs_` 且**不注入**；`obs_` 不是注入层、`emo_` 是 | 桩「L5 也标 `injected:true`」⇒ **false** |
| P1b | 观测量进注入包 ⇒ 出违例；非观测量 ⇒ `null`；`assertNoObservationalInjection` **空不抛、有违例真抛** | 桩「一律没有违例＋断言器不抛」⇒ **false** |
| P2 | 三类含义／判据／读者逐字对齐 L221–L233（3 行 12 字段）；处置表＝`留/删/移到 obs_`；未知类别 ⇒ `null` | 桩「三类裁成一类、读者全空」⇒ **false** |
| P2b | 注入按「推不出来」、派生按「有人读」、观测按「可计数」分别判定（真／假两侧各一）；断言器**真抛错**（含 `null` 类别） | 桩「一律判合格」⇒ **false** |
| P3 | 四类各出各的违例（`check`＝一／二／三／四，含「挡住什么」原样半句）；干净的形状一条都不出 | 桩「四类一律没有违例」⇒ **false** |
| P3b | 四条违例齐出（含多跳环 `a→b→a`）、出处 `变量关系表` 在场、干净形状空表、断言器**真抛错** | 桩「表恒为空＋断言器不抛」⇒ **false** |

**真回退实测**（把三处源码改回错形状 → `tsc` 重建 dist → 跑同一件；**已全部还原**）：

| 回退（临时改源码） | 读数 |
|---|---|
| `checkObservationalInjection` 恒 `null` ＋ `judgeRepresentation` 恒合格 ＋ `checkHasConsumer` 恒 `null` | `FAIL P1b`／`FAIL P2b`／`FAIL P3`／`FAIL P3b`；**`8/12 通过`**；exit **1** |

还原后 `grep -c '临时回退'` 三个源件 ⇒ **0／0／0**；重建后 `12/12 通过`、exit **0**。

## 三、回归读数（本单实测，最终改动后）

| 命令（原样） | 退出码 | 读数（尾段） |
|---|---|---|
| `test -s app/reports/impl-c-batch8.md`（**证据合约**） | 0 | 文件存在且非空 |
| `$n app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json` | 0 | 无输出（干净构建） |
| `$n app/selfcheck/check-c-batch8.mjs` | 0 | `[check-c-batch8] 12/12 通过`（负控制 6 条全读 `false`） |
| `$n app/selfcheck/check-all.mjs` | 0 | `{"total":63,"passed":49,"failed":0,"skipped":14,"exit":0,"failures":[]}` —— **failed 数＝0** |
| `$n app/selfcheck/check-code-health.mjs` | 0 | `文件=161;函数=425`；`① 越线=[]`；`② 债额=3;新超线=[];陈旧例外=[]`；`③ any=0`；`④ TODO=0`；`⑤ 违例=[]`；**`⑥ 写入口恰 5 条 — 条数=5`**；7 条负控制全「有效」 |
| `$n app/selfcheck/check-dist-sync.mjs` | 0 | `源 .ts=161;dist .js=161;.d.ts=161;.js.map=161`；`PASS —— 一一对应=true` |
| `$n -e "await import('./app/dist/core/index.js')"` | 0 | `exports 238`；`PREFIX_LAYERS 5 MEANING_SPECS 3 specFor('观测的').reader=人 judge=true table=0` |

**基线口径（如实记，不造数）**：改动前同一时点实测 `check-all` = `total 62 / passed 48 / failed 0 / skipped 14`
（与派单给出的「62 项／48 过／0 失败／14 跳过」一致）。改动后 `total 63 / passed 49 / failed 0`：
`+1` 项＝本单新增检件，`+1` 过＝同一件。工作区里多个批次并行在跑 ⇒ 报单个数字会把并行单的增量算到本单头上，
故上表**只报绝对读数**与**定向件**读数。

## 四、未决项（不在本单写域 / 不由我定）

1. **三条都没有接消费方**：三个新件**无生产调用点** —— 把 `obs_` 层挂进注入包白名单／把三类判据挂进定义层校验／
   把四类检查挂进编译链，都＝改既有机制与口径，**不由我定**（同 `c-batch5`／`c-batch7` 的「并存且互不调用」处置）。
2. **「八个观测量是哪些」仍未在代码里成表**（术语表 L289–296 只存在于文档）：由调用方传入 id ⇒
   在未接名单的路径上**不会触发**。`未取值`。
3. **「可计数 / 可二分」是字面判据**：本文件按字面比字符串/布尔，**不判**「这个观测法本身算不算可计数」——语义判据**没有落点**，本单不做。
4. **检查二的「无环」只在调用方给全 `edges` 时才完整**：只给直接依赖时**只能判自环**，**不推定无环**（已在源码注释与本报告写明）。
5. **检查三的「至少有一个消费者」比的是条数 > 0**：谁是消费者＝调用方口径；本文件**不代拟名单**。
6. **`时标`／槽位文字的语义判据仍无落点**（同 `c-batch7` 第 4 条），归属所有者。
7. **写域偏离未获授权**：`app/dist/**` 重建、`app/data/code-health.json` 自我重写、`table-invariants.ts` 61 行与检件 224 行，见第〇节。
8. **`app/dist/**` 已随本单重建**（`tsc` 输出，非手改）—— 若核验方要按源码比对，请以 `app/src/**` 为准。

---

本报告只记录本单改了什么、跑了什么；**不宣称任何「无损失／无影响／等价」**。条款解释权在所有者。
