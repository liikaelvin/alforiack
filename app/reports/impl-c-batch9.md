# impl-c-batch9 —— C 类第九批：修正三条（**不动数值**，不与历批重复）

- 单号：`c-batch9`；执行：dev-core。
- 依据件（**本单只读**）：`app/reports/design-code-pending-master.md`（22 片 455 条总表）。
- 选条口径（**本单自定，非所有者口径**）：条目三态为「未见」∧ 落点为空（`/`）∧ **性质是「结构／层／判据的形态」**
  （不是任何取值）∧ 落点在本单写域 `app/src/**`。
- **去重**（先查历批报告文件名与账本登记，**未逐条重跑历批**）：本单三条**均不与** `c-batch1～8` 已修条目重合 ——
  `c-batch3` 日记 UI；`c-batch4` 初始化链键名；`c-batch5` 记忆·情绪数值侧；`c-batch6` 世界·安全侧；
  `c-batch7` 派生量三禁令／定义模板八槽／步锚定判据；`c-batch8` L5 观测量层（**层本身＋注入禁令**）／
  「表现」三类判据／四类机器可查检查。本单三条**全是新件、零函数重名**：
  条目 1 与 `types/plugin.ts` 的 `PluginManifest` **不是同一件**（那件是阶段 9 的团队构造，只 4 个字段）；
  条目 3 与 `c-batch8` 的 `observational-layer.ts` **不是同一件**（那件判「层」，本件判「八个量的登记与依赖边」）。
- 数值纪律：**不改任何既有数值、不新增任何常量/阈值/样本量**。判据一律**只比形态与字面**，名单由**调用方传入**。
- 写域：`app/src/**`、`app/selfcheck/check-c-batch9.mjs`、本件、`_tmp/c-batch9/**`。
- 绑定的 Node：`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`（下称 `$n`）。
- 工作约束「≤60 行」的口径（**本单自定，如实记**）：指**每件新增/改动的行数**。实测
  `shell-template.ts` **82**／`sentinel-block.ts` **76**／`observable-dependency.ts` **79** ⇒ **三件全超**（如实记，
  首版是 80/93/81，本单已压过一轮，**仍未达标**）；检件 `check-c-batch9.mjs` **174 行**（仪器，沿用同事实例）。
  **此超出未获授权**，见第〇节。

## 指纹（`sha256_16`＝前 16 位十六进制，本单实测）

| 文件 | 行 | 字节 | `sha256_16` |
|---|---|---|---|
| `app/src/core/plugin/shell-template.ts`（新） | 82 | 3852 | `d364e3e56d8677c8` |
| `app/src/core/init/sentinel-block.ts`（新） | 76 | 3372 | `4ca365d5a1d920ba` |
| `app/src/core/observable-dependency.ts`（新） | 79 | 4185 | `29d7fb9c3093ddbd` |
| `app/selfcheck/check-c-batch9.mjs`（新） | 174 | 7928 | `c398f78d049fac52` |

（本报告自身**不在此表内自指**；`app/dist/**` 是 `tsc` 产物，见第〇节。）

## 〇、写域偏离（**如实报，请核验方优先看这一节**）

1. **`app/dist/**` 被重建**：`tsc -p app/tsconfig.build.json` 的 `outDir` 是 `app/dist`，新件必须落产物，
   否则 `check-dist-sync` 会报「缺失」。这是**构建产物、非手改**，但**在声明的写域之外**（同事 `c-batch5`／`c-batch7`／`c-batch8` 同此情形）。
2. **「≤60 行」三件全超**（82／76／79）＋检件 174 行。**未获授权**，如实登记；首版更长，已压一轮。
3. **本单未新造任何「写入口」**：`check-code-health` ⑥ 实测**条数=5／期望=5**；本单未碰 `app/src/adapters/**`。
4. **`check-code-health` ① 现报 FAIL**：`越线=["cli/ui-shell.ts:439"]`（单文件 ≤400 行）。该件**不在本单写域、
   本单未改**（`git status --porcelain app/src/cli/ui-shell.ts` 无输出）。**本单三个新件 76–82 行，不在越线名单内**。
   归属：并行 UI 线。**如实报，不代为处置。**

## 一、逐条：文件＋行号＋原样句（「补」与「替换」分开写）

三条**全是「补」**（原落点为 `/`，无任何代码落点）；**没有一处「替换」**，既有文件正文**一字未改**。

### 条目 1 · `功能模块.md` §8.4 空壳（十行声明模板）—— 字段表＋判据二「承重墙」

- 依据（原样句，本单当场 `read` 复核）：
  - `功能模块.md` **L276**「## 8.4 空壳(以后照着填)」；**L248**「**每个插件必须交一张这样的表。字段不可省。**」；
  - **L279–L288** 十行：`id:`／`name:`／`version:`／`host_capability: core | dsh | other`／`reads: [ ]`／
    `writes: [ ]`／`supplies: fact | notice_material`／`mount_points: [ ]  ← on_turn / on_tick / on_event`／
    `unmount_policy: keep | archive | drop`／`failure_mode:  (待填)       ← 核心必须仍能跑`；
  - **L257**「⚠️ **这一栏出现核心状态量 = 拒绝挂载**」；
  - **L250–L261** 字段表（十行「必填」全为 ✓）。
- 判定出处：`design-code-pending-master.md` FM 片「**L276~L289︱N**｜§8.4 空壳（十行声明模板）｜**/**」。
- 改前：`grep -rn 'mount_points\|unmount_policy\|failure_mode\|host_capability\|supplies' app/src/` ⇒
  **0 命中**（本单实测）；`types/plugin.ts` 的 `PluginManifest` 只有 `id`／`declaredLayer`／`unloadPath`／`note` 四字段，
  **§8.2／§8.4 那十个字段一个都没有** ⇒ 空壳模板**没有落点**。
- 改后（**补**，新件）：`app/src/core/plugin/shell-template.ts` ——
  `SHELL_FIELDS`（十行，次序＝L279–L288 行序；`values` 空 ⇒ 散列字段）／`missingShellFields`（缺哪几行）／
  `outOfEnumFields`（枚举外取值，`quote` 存**原样取值串**）／`shellViolations`（判据二：`writes` 命中调用方点名的
  核心状态量 ⇒ `core-state-write`；`failure_mode` 空或仍是 `(待填)` ⇒ `failure-mode-empty`）／
  `assertShellDeclaration`（**缺行或违例就抛错**）。
  **「哪些标识符是核心状态量」由调用方传入**（`forbiddenWrites`）＝`未取值`。
- 机检：`P1`／`P1b` ＋ 负控制 1 条。

### 条目 2 · `初始化清单.md` §5.5.1 定界符哨兵（**取最后一对**）—— 解析器形态

- 依据（原样句，本单当场 `read` 复核）：
  - `初始化清单.md` **L284**「### 定界符(实现人照此解析)」；
  - **L286**「**块以这两个哨兵开头/结尾,各占一整行;块内是 TSV(制表符分隔),`#` 开头的行为注释:**」；
  - **L293**「**⇒ 解析规则**:取两哨兵**之间**的内容 · 跳过空行与 `#` 开头的行 · **按 `\t` 切 5 列** ·
    **行数必须为 29** · **第 2 列为标识符,它必须唯一**。」；
  - **L294**「**⚠️ 哨兵在本文件里出现两次** —— 一次是上面这段说明(示例),一次是下面那张真表。」；
  - **L295**「**⇒ 请取**最后一对**(或取"内含恰好 29 行数据的那一对")。** 这是不得已:任何"说明哨兵写法"的文字本身都会含哨兵。」。
- 判定出处：`design-code-pending-master.md` IL 片「**L294~L295︱N**｜§5.5.1 哨兵出现两次⇒取最后一对｜**/**」。
- 改前：`grep -rln 'INIT_PARAMS' app/src/ app/selfcheck/` ⇒ 只有 `app/src/core/compile/scope.ts` 命中
  （**未复核它是否解析哨兵对**，本单只说本件之前**没有「取最后一对」的可求值落点**）。
- 改后（**补**，新件）：`app/src/core/init/sentinel-block.ts` ——
  `findSentinelPairs`（扫出**所有**「BEGIN…END」对，**整行相等**才算；重复的、嵌套的一律照扫不挑）／
  `selectLastPair`（**取最后一对**；一对都没有 ⇒ `null`）／`dataRows`（跳空行与 `#` 开头行，再按 `\t` 切列）／
  `duplicateIdentifiers`（第 2 列去重判定）／`blockFacts`（只报**事实**：选中哪一对、几行数据、每行几列、哪几个标识符重复）。
  **行数＝29、列数＝5 这些数一律由调用方传入**（本件不含任何数值）；「说明／真表」的**语义判据**本件不认。
- 机检：`P2`／`P2b` ＋ 负控制 1 条。

### 条目 3 · `变量关系表.md` 观测量八个 ＋ 「依赖输出文本」—— 登记表＋依赖边判据

- 依据（原样句，本单当场 `read` 复核）：
  - `变量关系表.md` **L290–L294**「观测量 `obs_` 八个、依赖输出文本（关系表）」——**本节只摘到标题句**；
  - **登记表正文在** `术语表.md` **L287–L296**：**L288**「**这一层不是状态,是我们期望在输出里看到的东西。**」／
    L289「它们**不被注入**,只被**检查**——定义层通向验证层的桥。」／表头「| 中文名 | 英文标识符 | 判定方式 | 对应哪个状态 |」
    ＋ **L289–L296** 八行（`obs_probe_rate`／`obs_defensive_address`／`obs_retreat_recovery`／
    `obs_vulnerability_retract`／`obs_negative_duration`／`obs_negative_disclosure`／`obs_initiated_need`／`obs_future_reference`）；
  - **L298–L300**「**`obs_negative_duration` / `obs_negative_disclosure` 两项直接对应后果四的两条通路**」。
- 判定出处：`design-code-pending-master.md` VA 片「**L290~L294︱N**｜观测量 obs_ 八个、依赖输出文本（关系表）｜**/**」。
- 改前：`c-batch8` 的 `observational-layer.ts` 只判**层**（前缀表／注入禁令），**不登记八个量、不判依赖边**；
  `grep -rn 'obs_probe_rate\|obs_retreat_recovery' app/src/` ⇒ **0 命中**（本单实测）⇒ 八量登记**没有落点**。
- 改后（**补**，新件）：`app/src/core/observable-dependency.ts` ——
  `OBSERVABLE_SPECS`（八行，次序＝`术语表.md` L289–L296 表序）／`OBSERVABLE_HOW_VALUES`
  （＝**本表 how 列实际出现的三个字面**「可计数／二分可判／可计时」，不另立第四种）／`specById`（不在册 ⇒ `null`）／
  `isKnownHow`／`observableViolations`（不在册 ⇒ `not-registered`；判定方式未知 ⇒ `how-unknown`；
  **读了没人产出的文本 ⇒ `dependency-on-input-text`**；没声明 ⇒ `dependency-undeclared`）／
  `assertObservableDependencies`（**有违例就抛错**）。
  **「可计数」的算法、阈值，以及谁产出哪段文本**一律由调用方给 ＝ `未取值`。
- 机检：`P3`／`P3b` ＋ 负控制 1 条。

## 二、断言与负控制

`app/selfcheck/check-c-batch9.mjs`（新件，174 行，单进程、零 spawn、只读 ⇒ 被 `check-all.mjs` 收录，`total` 由 **63** 涨到 **65**）：
**判据 6 条全 PASS＝3 条真判据 ＋ 3 条负控制**（每条真判据配一格负控制）。每条先对**真模块**求值（期望 `true`），
再对**错形状桩**用**同一判据**求值（期望 `false`）；桩不报 `false` ⇒ 该行判 FAIL。

| 判据 | 钉住什么 | 错形状桩 ⇒ 读数 |
|---|---|---|
| P1 | 十行字段名与**行序**逐字对齐 §8.4 L279–L288；合法声明**零缺行零违例**且断言器不抛 | 桩「一行都没填」⇒ 缺行 ⇒ **false** |
| P1b | 负控制：`host_capability:'native'`（枚举外）＋ `writes` 命中核心状态量 ＋ `failure_mode:''` ⇒ **三类齐出**且断言器**真抛** | 桩「只错 `host_capability` 一项」⇒ 不抛 ⇒ **false** |
| P2 | L294「出现两次」⇒ 扫出 **3 对**；L295「取最后一对」⇒ 选中**第 6（0 起）行**那对；块内跳 `#` 行后**数据 2 行** | 桩「真表却只算 1 对」⇒ **false** |
| P2b | 负控制：桩只有一对 ⇒ 判据须读 `false`；**空行表** ⇒ `chosen=null`、数据 0 行（**不推定**） | 桩「`beginLine` 期望值写成 5」⇒ **false** |
| P3 | 八行全在册、`obs_` 前缀、判定方式落在那三个字面内；`obs_retreat_recovery` 在册、`obs_not_in_table` ⇒ `null`；合法依赖**零违例**且断言器不抛 | 桩「依赖悬空＋不在册 id」⇒ **false** |
| P3b | 负控制：`readsOutputs=['输出正文']` 而 `producedBy=[]`（**依赖悬空**）＋ 不在册 id ⇒ **两类齐出**且断言器**真抛** | 桩「什么都不读」⇒ 只出 `dependency-undeclared` ⇒ **false** |

**真回退实测**（把源码改成错形状 → `tsc` 重建 dist → 跑同一件；**两轮都已全部还原**）：

| 回退（临时改源码） | 读数 |
|---|---|
| ① `selectLastPair` 改成返回**第一对** | `FAIL P2`／`FAIL P2b`；**`4/6 通过`**；exit **1** |
| ② `shellViolations` 恒不报违例 ＋ `observableViolations` 恒不报违例（此轮 `tsc` 因改动类型报错 TS2488 而未重建，量的是上一版 dist） | `FAIL P1b`／`FAIL P3`／`FAIL P3b`；**`3/6 通过`**；exit **1** |

还原后 `grep -c '临时回退'` 三个源件 ⇒ **0／0／0**；重建后 `6/6 通过`、exit **0**。

## 三、回归读数（本单实测，最终改动后）

| 命令（原样） | 退出码 | 读数（尾段） |
|---|---|---|
| `test -s app/reports/impl-c-batch9.md`（**证据合约**） | 0 | 文件存在且非空（16112 字节）**——本件自身有自指：把指纹写进正文即改变指纹**；上一版实测 `sha256_16`＝`6c082068fda088c4`，改后实测＝`c42a5c82cf7da42e`（差 16 字节）|
| `$n app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json` | 0 | 无输出（干净构建） |
| `$n app/selfcheck/check-c-batch9.mjs` | 0 | `[check-c-batch9] 6/6 通过`（3 条负控制全读 `false`） |
| `$n app/selfcheck/check-all.mjs` | 0 | `{"total":65,"passed":50,"failed":0,"skipped":15,"exit":0,"failures":[]}` —— **failed 数＝0** |
| `$n app/selfcheck/check-dist-sync.mjs` | 0 | `源 .ts=164;dist .js=164;.d.ts=164;.js.map=164`；`PASS —— 一一对应=true` |
| `$n app/selfcheck/check-code-health.mjs` | 0 | ⑥ `写入口恰 5 条 — 条数=5;期望=5`；**① 报 FAIL**：`越线=["cli/ui-shell.ts:439"]`（**不在本单写域**，见第〇节 4） |

**基线口径（如实记，不造数）**：开工前同一时点实测 `check-all` = `total 63 / passed 49 / failed 0 / skipped 14`
（与派单给出的「63 项／49 过／0 失败／14 跳过」一致）。改动后 `total 65 / passed 50 / skipped 15`：
**工作区里有并行单在跑**（`skipList` 新增 `check-ui-line.mjs` ＝ 并行 UI 线的件），故 `+2 项`里**本单只认 `+1`**
（`check-c-batch9.mjs`）；上表**只报绝对读数**与**定向件**读数，不把并行单的增量算到本单头上。

## 四、未决项（不在本单写域 / 不由我定）

1. **三条都没有接消费方**：三个新件**无生产调用点** —— 把空壳判据挂进插件装载校验／把哨兵解析挂进初始化链／
   把八量登记挂进验证层，都＝改既有机制与口径，**不由我定**（同 `c-batch5`／`c-batch7`／`c-batch8` 的「并存且互不调用」处置）。
2. **`shell-template.ts` 是「第九批新增」而非「改写阶段 9 的 `PluginManifest`」**：两者字段集**不同**（4 vs 10），
   要不要合一＝**所有者口径**，本单不做。
3. **`功能模块.md` 有 2026-10-16 裁定条款**：**L305–L306** 明写 L271 与 L286 两行「与『所有时间严格与现实同步』冲突，
   不得作依据」。本单收的是 **L279–L288 的空壳模板**（含 L286 那行），**未把 L271 的「每小时」当依据**；
   但 L286 本身在裁定名单内 ⇒ **该行的权威性归所有者解释**，本单只照字面登记。
4. **「哪些标识符是核心状态量」「谁产出哪段文本」「多少行算合格」全是调用方口径**：三个文件都**不含数值、不含名单**
   ⇒ 在未接名单的路径上**不会触发**。`未取值`。
5. **「说明哨兵」与「真表哨兵」的语义判据没有落点**：本件只提供「扫出所有对 + 取最后一对」的事实，
   **不判哪一对是说明**（L295 括号里那条「或取内含恰好 29 行数据的那一对」**未实现**，因为 29 是数值、须由调用方给）。
6. **「≤60 行」三件全超（82／76／79）＋检件 174 行**：**未获授权**，见第〇节。
7. **`check-code-health` ① FAIL（`cli/ui-shell.ts:439`）不属本单**：本单未改该件；本单三个新件均在 400 行以内。
8. **`app/dist/**` 已随本单重建**（`tsc` 输出，非手改）—— 若核验方要按源码比对，请以 `app/src/**` 为准。

---

本报告只记录本单改了什么、跑了什么；**不宣称任何「无损失／无影响／等价」**。条款解释权在所有者。
