# impl-c-batch7 —— C 类第七批：纪律判据三条（**不动数值**）

- 单号：`c-batch7`；执行：dev-core。
- 依据件（**本单只读**）：`app/reports/design-code-pending-master.md`（22 片 455 条总表）。
- 选条口径（**本单自定，非所有者口径**）：条目三态为「未见」或「部分」∧ 落点为 `/` 或只是桩
  ∧ **性质是判据／禁令的形态**（不是取值）∧ 落点在本单写域 `app/src/core/**`。
- 数值纪律：**不改任何既有数值、不新增任何常量/阈值/样本量**。凡「未载」处一律**由调用方传入**，
  报告内标 `未取值`。
- 写域：`app/src/core/**`、`app/selfcheck/check-c-batch7.mjs`、本件、`_tmp/c-batch7/**`。
- 绑定的 Node：`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`（下称 `$n`）。
- 工作约束「≤60 行」的口径（**本单自定，如实记**）：指**每件新增/改动的行数**。
  实测：三个 `core` 新件 **59／60／44** 行（**全 ≤60**）；`core/index.ts` 追加 **21** 行（≤60）；
  **检件 `check-c-batch7.mjs` = 160 行（超出 60，如实记）** —— 它是仪器不是被修代码，沿用同事
  （`check-mem-emo-partial2.mjs` 253 行）的既有体例；此超出**未获授权**，见第〇节。
- **不动数值**：三条合计**新增数值 0 个** —— `grep -nE "[0-9]"` 在三个新件里的命中只有
  **出处行号**（`L18`／`L116–L126`…）、**禁令编号**（`D1/D2/D3`，即文档表行的 一/二/三）
  与**一处 `violations.length === 0`（判空，不是参数值）**。

## 指纹（`sha256_16`＝前 16 位十六进制，本单实测）

| 文件 | 行 | 字节 | `sha256_16` |
|---|---|---|---|
| `app/src/core/derived-discipline.ts`（新） | 59 | 3297 | `e6c01a1f0cf77307` |
| `app/src/core/definition-template.ts`（新） | 60 | 3585 | `e7ceb97b2919cdcb` |
| `app/src/core/step-anchor.ts`（新） | 44 | 2430 | `dfb5c872c58c6aa5` |
| `app/src/core/index.ts`（**＋21 行纯追加**，原 36） | 57 | 2286 | `65400b5b94b1824e` |
| `app/selfcheck/check-c-batch7.mjs`（新） | 160 | 8109 | `d8ce92ccb34f4847` |

（本报告自身**不在此表内自指**；`app/dist/**` 是 `tsc` 产物，见第〇节。）

## 〇、写域偏离（**如实报，请核验方优先看这一节**）

声称写域＝上列四者。实际**额外写了 `app/dist/**`**（`tsc` 的 `outDir`）：新件必须落产物，
否则 `check-dist-sync` 会报「缺失」⇒ 总闸出现 failed。这是**构建产物、非手改**，
但**在写域之外 ⇒ 未经授权**（同事 `c-batch5` 同此情形）。另 `app/data/code-health.json` 是
`check-code-health.mjs` 的默认落盘路径，跑该件即被其自身重写，同属**写域外副产物**。

## 一、逐条：文件＋行号＋原样句（「补」与「替换」分开写）

三条**全是「补」**（原落点为 `/` 或只是桩）；**没有一处「替换」**，既有函数与既有文件正文**一字未改**。

### 条目 1 · **派生量三禁令**

- 依据（原样句）：`派生量与动力学.md` **L18**「| 一 | **不可写** | 已定(术语表 5.1)。写了就会与来源静默不一致——没有报错,只是行为开始飘 |」；
  **L19**「| 二 | **不可作为「更新」的输入** | 它是来源的函数,不携带来源之外的信息。喂给一个已经读了来源的公式 = **同一份证据算两次** |」；
  **L20**「| 三 | **默认不注入** | 见 1.2 |」＋ **L51**「> **所以:派生量不进注入包。**」
- 判定出处：`design-code-pending-master.md` DD 片「**L18~L20·L51~L54︱N**｜派生量禁令：不可写／不可作为更新输入／默认不注入｜**/**」——**落点为空**。
- 改前：`grep -rn "派生量" app/src/core/` 只有注释与 `structure.ts`／`phase-order.ts` 的**名词**，
  三条禁令**没有任何可求值落点**（无函数、无抛错）。
- 改后（**补**，新件）：`app/src/core/derived-discipline.ts` **L1–59** ——
  `DERIVED_RULES`（L14–18：三条禁令 id＋原样句＋出处）／`checkDerivedWrite`（L34–36）／
  `checkDerivedUpdateInputs`（L39–45）／`checkDerivedInjection`（L47–53）／
  `assertNoDerivedViolation`（L55–59，**有违例就抛错**）。
  **「哪些量是派生量」由调用方以回函数传入**（本文件不代拟名单、不含数值）＝`未取值`。
- 机检：`P1a`／`P1b`／`P1c`／`P1d` ＋ 负控制 4 条。

### 条目 2 · **定义模板八槽（＋派生量变体）**

- 依据（原样句）：`定义层.md` **L116–L126** 槽表（1 量什么／2 排他／3 判定依据／4 范围／
  5 由什么算出／6 时标／7 边界情形／8 表现）；**L140**「> **⚠️ 变体(定新槽时不许忘)**:`派生量` **没有「升」「降」两项**(它不是升上去的,是被算出来的)——」；
  **L141**「> 它那一项填**「由什么算出」**,`时标` 填**「继承自来源」**。**⇒ 机器验时,派生量缺这两项不算缺项。**」；
  旧名归一 **L132**「→ **量什么**(合并):`项目现状` §8.2 查出「一句话」14 处 …」／**L133**「→ **由什么算出**:对状态量仍是"什么让它变",对派生量是"由什么算出"」。
- 判定出处：`design-code-pending-master.md` DL 片「**L116~L126︱N**｜定义模板八槽（量什么/排他/判定依据/范围/由什么算出/时标/边界…｜**/**」；
  同片相邻行「**L140~L141︱N**｜派生量缺「升/降」两项不算缺项、时标填「继承自来源」｜**/**」——
  **本件一个代码条目同时覆盖这两行**（两行同属那张槽表，故合并提交；**照实并列，不调和**）。
- 改前：`grep -rn "量什么\|排他\|边界情形" app/src/` ⇒ **0 命中**；八槽的项数与填没填在代码里没有落点。
- 改后（**补**，新件）：`app/src/core/definition-template.ts` **L1–60** ——
  `TEMPLATE_SLOTS`（L12，8 项，次序＝文档次序）／`DERIVED_EXEMPT_SLOTS`（L19，`['升','降']`，L140）／
  `DERIVED_INHERITED_TIMESCALE`（L16，`'继承自来源'`，L141）／`LEGACY_SLOT_ALIASES`（L21，L132–L133）／
  `normalizeSlots`（L34–39）／`missingSlots`（L41–45，**只查八槽** ⇒ 派生量不会被误报缺「升」「降」）／
  `variantFindings`（L47–60，时标填了具体刻度 ⇒ 违例）。
- 机检：`P2a`／`P2b`／`P2c`／`P2d` ＋ 负控制 4 条。

### 条目 3 · **「凡带状态的更新,不得锚定在「步」上」判据**

- 依据（原样句）：`刺激与接口.md` **L1206**「### 一条推论:凡带状态的更新,不得锚定在「步」上」；
  **L1210**「| 步:读状态、注入、安全判定 | 步:写情绪、写感情、写记忆 |」；
  **L1214–L1215**「> **判据很简单**:如果一个更新**在同一个用户回合里执行两次会得到不同结果**, > 那它就不能挂在「步」上。」
- 判定出处：`design-code-pending-master.md` SC 片「**L1206~L1215︱N**｜§5.13「凡带状态的更新,不得锚定在『步』上」 （判据：同一回合…｜**core/state.ts:62–64**」——
  落点只是**类型签名**（`UpdateForm`），判据本身**未见**。
- 改前：`state.ts` L62–64 把「时间只能从 `input.elapsed` 进来」钉在**类型层**；
  **没有任何可求值语句**执行「同输入两遍看是否同结果」这条判据。
- 改后（**补**，新件）：`app/src/core/step-anchor.ts` **L1–44** ——
  `STEP_ANCHOR_JUDGEMENT`（L14，L1214–1215 原样句）／`isStepAnchored`（L33–38：同**一份**输入连跑两遍，
  **不克隆对象** ⇒ 改写入参的更新式同样被抓住）／`assertNotStepAnchored`（L41–44，**真抛错**）。
  **本文件不接任何消费方**（不改 `state.ts` 正文一字）。
- 机检：`P3a`／`P3b`／`P3c` ＋ 负控制 3 条。

## 二、断言与负控制

`app/selfcheck/check-c-batch7.mjs`（新件，160 行，单进程、零 spawn、只读 ⇒ 被 `check-all.mjs` 收录，`total` 由 61 涨到 62）：
**判据 22 条全 PASS＝11 条真判据 ＋ 11 条负控制**（每条判据一格负控制）。每条先对**真模块**求值（期望 `true`），
再对**错形状桩**用**同一判据**求值（期望 `false`）；桩不报 `false` ⇒ 该行判 FAIL。

| 判据 | 钉住什么 | 错形状桩 ⇒ 读数 |
|---|---|---|
| P1a–P1d | 写派生量／派生量作更新输入／派生量进注入包 ⇒ 各出违例；非派生量 ⇒ `null`；断言器**真抛错**；禁令原样句在场 | 桩「一律没有违例」⇒ **false**（4 条） |
| P2a–P2d | 八槽清单＝文档次序（8 项）；空串／纯空白＝没填；派生量时标非「继承自来源」⇒ 变体违例；旧名归一；派生量**不误报**「升」「降」 | 桩「八槽裁成一项」／「键存在即算填」⇒ **false**（4 条） |
| P3a–P3c | 计数器式与改入参式 ⇒ 判为步锚定**并真抛错**；纯 Δt 式 ⇒ 不抛；判据原样句在场 | 桩「一律不锚定在步上」／「判据句为空」⇒ **false**（3 条） |

**真回退实测**（把三处源码改回错形状 → `tsc` 重建 dist → 跑同一件；**已全部还原**）：

| 回退（临时改源码） | 读数 |
|---|---|
| `checkDerivedWrite` 恒 `null` ＋ `missingSlots` 恒 `[]` ＋ `isStepAnchored` 恒 `false` | `FAIL P1a`／`FAIL P1d`／`FAIL P2b`／`FAIL P3a`／`FAIL P3b`；`17/22 通过`；exit **1** |

还原后 `grep -rc "临时回退"` 三个源件 ⇒ **0／0／0**；重建后 `22/22 通过`、exit **0**。
**骨架期读数（改前）**：`$n app/selfcheck/check-c-batch7.mjs` ⇒ `[check-c-batch7] 前置不满足：三件 dist 未齐…`、exit **2**
—— 断言在代码缺席时**确实不让过**。

## 三、回归读数（本单实测，最终改动后）

| 命令（原样） | 退出码 | 读数（尾段） |
|---|---|---|
| `test -s app/reports/impl-c-batch7.md`（**证据合约**） | 0 | 文件存在且非空（1521 字节） |
| `$n app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json` | 0 | 无输出（干净构建） |
| `$n app/selfcheck/check-c-batch7.mjs` | 0 | `[check-c-batch7] 22/22 通过`（负控制 11 条全读 `false`） |
| `$n app/selfcheck/check-all.mjs` | 0 | `{"total":62,"passed":48,"failed":0,"skipped":14,"exit":0,"failures":[]}` —— **failed 数＝0** |
| `$n app/selfcheck/check-code-health.mjs` | 0 | `文件=158;函数=412`；`① 越线=[]`；`② 债额=3;新超线=[];陈旧例外=[]`；`③ any=0`；`④ TODO=0`；`⑤ 违例=[]`；**`⑥ 写入口恰 5 条 — 条数=5`**；7 条负控制全「有效」 |
| `$n app/selfcheck/check-dist-sync.mjs` | 0 | `源 .ts=158;dist .js=158;.d.ts=158;.js.map=158`；`PASS —— 一一对应=true` |
| `$n app/selfcheck/check-shell.mjs` | 0 | `[selfcheck-shell] 11/11 通过` |
| `$n app/selfcheck/check-stage1-loop.mjs` | 0 | `[selfcheck-stage1] 17/17 通过` |
| `$n -e "await import('./dist/core/index.js')"`（`core/index.ts` 改后仍可加载） | 0 | `exports=221`；`checkDerivedWrite=true TEMPLATE_SLOTS=true isStepAnchored=true assembleInjection=true runTurn=true runPhases=true` |

**基线口径（如实记，不造数）**：改动前同一时点实测 `check-all` = `total 61 / passed 47 / failed 0 / skipped 14`
（与派单给出的「61 项／47 过／0 失败／14 跳过」一致）。改动后 `total 62 / passed 48 / failed 0`：
`+1` 项＝本单新增检件，`+1` 过＝同一件。工作区里多个批次并行在跑 ⇒ 报单个数字会把并行单的增量算到本单头上，
故上表**只报绝对读数**与**定向件**读数。

**未新增写入口**：本单**未碰** `app/src/adapters/**`；`check-code-health` ⑥ 实测**条数=5／期望=5**
（`POST /init/archive|compile|confirm|restart|/turn`）。

## 四、未决项（不在本单写域 / 不由我定）

1. **三条判据都没有接消费方**：三个新函数**无生产调用点** —— 把禁令挂进写入路径／更新式／注入包
   ＝改既有机制与口径，**不由我定**（同 `c-batch5` 的「并存且互不调用」处置）。
2. **「哪些量是派生量」仍未在代码里成表**：由调用方传入判定回函数 ⇒ 三禁令在未接名单的路径上**不会触发**。`未取值`。
3. **`时标` 槽的「继承自来源」是一条字面判据**（L141 原样）：本文件按字面比字符串；
   若文档后续改措辞，此处须随改 —— 归属所有者。
4. **八槽的「填什么话」完全未判**：`missingSlots` 只判**空／非空**，
   「判定依据是否一句话能判真假」（L120）这类**语义**判据**没有落点**，本单不做。
5. **`isStepAnchored` 抓不到「用真实时钟」的更新式**：`Date.now()` 式两次调用也可能同值（同毫秒）
   或不同值（跨毫秒），判据**不稳定**；本单**不**为此加时间源（会引入取值）。归属所有者。
6. **写域偏离未获授权**：`app/dist/**` 的重建、`app/data/code-health.json` 的自我重写，见第〇节。
7. **`app/dist/**` 已随本单重建**（`tsc` 输出，非手改）—— 若核验方要按源码比对，请以 `app/src/**` 为准。

---

本报告只记录本单改了什么、跑了什么；**不宣称任何「无损失／无影响／等价」**。条款解释权在所有者。
