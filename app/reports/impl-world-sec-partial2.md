# C 类第六批 · 世界/安全侧「部分实现」修正三条（**不动数值 · 不新增写入口**）

- 写域：`app/src/core/world/**`（**本批未改**，见 §4）、`app/src/core/protection/**`、`app/selfcheck/check-world-sec-partial2.mjs`、本件、`_tmp/c-batch6/**`。
- 条目来源：`app/reports/design-code-pending-master.md`（WS 行 L74–L80 · SB/SA 行 L68／L77）、`app/reports/design-code-world-system.md`（§9 各行）、`app/reports/design-code-stimulus-a.md` L30／L45。
- 硬约束：**不动数值**（本批新落的全是**字符串类别／原句／枚举**，逐字取自资产，无一个新数字）；**不新增写入口**（`WRITE_ACTIONS` 仍恰 5，§2 S4 实测）。
  本批**未新增任何写路径**：`grep -rn "node:fs\|writeFileSync\|appendFileSync\|mkdirSync" app/src/core/protection/` ⇒ **0 命中**。
- 本件只写「改了什么 ＋ 依据 ＋ 读数」；**不做**「无损失／等价／不影响别处」之类断言（那属核验方）。

## §0 三条选取（**全是「修代码」且不需新取值**）

| # | 条目（来源原样句） | 判定 |
|---|---|---|
| 条1 | `design-code-pending-master.md` L77：`L762~L774︱N｜§9.5 上帝行为一条判据＋五类（改法则／改她／给她不属于她的／拿…｜src/`（**落点 `src/`，即无落点**） | **缺失 → 本次落枚举** |
| 条2 | 同件 L77：`L689~L713·L73︱P｜§9.2／9.4／9.6 次元壁：两过滤器＋三种结果（通过／由她回…｜core/protection/dimension-wall.ts…`（**§9.6「不生效亦算拒绝」这一半无落点**） | **部分 → 本次补读数面** |
| 条3 | 同件 L77：`L835~L851︱N｜§9.7 乙 给她的那封＝percept_denied，只一句、不…｜harness/src/types/wiring.ts:80`（**仅类型声明，`app/src` 0 命中**） | **缺失 → 本次落登记＋实测边界** |

> 三条**都不需要新数值**：条1／条3 是**逐字原文**，条2 是**布尔读数**（`countsAsRefusal` 由调用方给，本件不自造类别表）。

## §1 逐条（改前 → 改后 ＋ 依据）

### 条 1 · 上帝行为「一条判据 ＋ 五类」——**新件** `app/src/core/protection/god-behavior.ts`（52 行）
- **改前**：全仓检索 `改法则｜给她不属于她的｜拿走她的选择`（`app/src`）⇒ **0 命中**；`design-code-world-system.md` §9.5 行原样句：
  「**未见五类**……代码只有 `WallCategory = '世界法则级' | '其它'`（`dimension-wall.ts:24`），且注释 `:23`／`host.ts:93–94` 明写「**由调用方声明**（团队构造）」⇒ 五类判据**未进代码**」。
  台账原样句（`design-code-pending-master.md` L77）：`L762~L774︱N｜§9.5 上帝行为一条判据＋五类…｜src/`。
- **改后**：`god-behavior.ts` **L18** `export const GOD_BEHAVIOR_CLASSES = ['改法则', '改她', '给她不属于她的', '拿走她的选择', '进去'] as const;`
  **L30** `export const GOD_BEHAVIOR_CRITERION = '任何「绕过她的世界法则、直接决定结果」的写入。';`
  **L46** `export function matchGodBehaviorClasses(declared: readonly string[]): readonly GodBehaviorClass[]`（按**表序**取回、表外丢弃）；
  `dimension-wall.ts` **L158** `const matchedClasses = matchGodBehaviorClasses(request.behaviorClasses ?? []);`，
  **L107** `WallDecision.matchedClasses`、**L89** `WallRequest.behaviorClasses?`、四条返回路径 **L166／L181／L192／L201** 均写 `criterion: GOD_BEHAVIOR_CRITERION`（**判据恒在场**）。
- **依据**（逐字）：`世界系统.md` **L768**「> ### 任何「绕过她的世界法则、直接决定结果」的写入。」；**L772–L776** 五行表（`| 一 | **改法则** | 修改物理、跳过时间、改变空间 |` …`| 五 | **进去** | 进入她的世界、查看她的私密 |`）。
- **防过度设计**：`team/spec-god-behavior.md` §1「**五类＝举例，非判据**」「**不在五类之内但按核心理论越界 ⇒ 仍是上帝行为，同样拦**」
  ⇒ **命中某一类 ≠ 拦**：本次把五类降为**读数**（`matchedClasses`），**判定权仍在**语义参数（`wall.semantic`）＋ 类别（`request.category`）两支（仪器 S1f／S1g 各测一面）。
  本件**不写**「五类＝全部外延」——登记表 `god_block` 的 `coverage` **一字未改**（仍 `未测…不推定`），只在其 `note` 里追加这次落点（**未把"未载"写成已解决**）。

### 条 2 · 「拒绝 vs 不生效」的**处置面**——`app/src/core/protection/refusal-visibility.ts`（**补**）
- **改前**：`createRefusalNotice` 只有一句分支 `if (decision.result !== '拒绝') { … refused:false … }`
  （原 L54 原样句：`  if (decision.result !== '拒绝') {`）⇒ **`不生效` 恒不挂**；
  §9.6 表第一行锚注「**不生效亦算拒绝 ⇒ 她知晓**」在代码里**无落点**（`design-code-world-system.md` 记该条为「部分」）。
- **改后**：**L59** `export function knowsAboutRefusal(decision: WallDecision, countsAsRefusal: boolean = false): boolean` ——
  `拒绝` ⇒ 恒 `true`；`不生效` ⇒ **看登记**（缺省 `false`，**既有行为一字不改**）；`通过` ⇒ `false`。导出于 `index.ts`。
- **依据**（逐字）：`世界系统.md` **L798**「| **需要一次"操作"** | **拒绝**(系统提示) | 改法则 / 删她 / 给超能力 / 进她的世界 | **不经历** |（2026-10-15 裁定：不生效亦算拒绝 ⇒ 她知晓；细节不回显）」；
  同表 **L799** 第二行「| **只是一句话** | **不生效** | 一句**否认她身份 / 改写她过去**的话 | **听到了,会反应,但不会变** |」。
- **口径（不发明类别表）**：`countsAsRefusal` **由调用方按本条登记表给**（R9：本件**不自造**第二套类别表）；
  因此 `不生效` 的**默认**仍是「不挂」——与 `check-refusal-visible.mjs` ③（`不生效` ⇒ 两条都空）**不冲突**，本次**未改** `createRefusalNotice` 的判定。

### 条 3 · §9.7 乙「**只一句、不含被拒内容**」——`refusal-visibility.ts`（**补**）
- **改前**：`REFUSAL_SIGNAL_TEXT = '刚才有件事被拒绝了'`（既有文案）；资产那句、载体名、以及「不含」的**实测边界**在代码里**0 命中**
  （`design-code-world-system.md`：`percept_denied` 仅存在于 `harness/src/types/wiring.ts:80` 的**类型成员**，`app/src` 0 命中）。
- **改后**：**L32** `export const REFUSAL_CARRIER = 'percept_denied';`；**L40** `export const REFUSAL_ONE_SENTENCE = '用户的消息被世界拒绝了。';`；
  **L48** `export const REFUSAL_LEAK_SAMPLES = ['越界', '世界法则级', 'world-law-blocked', '给依赖性药物'] as const;`；
  **L68** `export function refusalSignalFrom(signal: string = REFUSAL_SIGNAL_TEXT): string` —— 命中任一泄露样本 ⇒ **抛错**；传入**非固定**的串 ⇒ 抛错；
  `RefusalNotice` 增两字段（**L95** `carrier`、**L97** `oneSentence`），`createRefusalNotice` 的**拒绝**分支填（**L118–L119**），非拒绝分支为 `null`／`''`（**L112**）。
- **依据**（逐字）：`世界系统.md` **L841**「| **内容** | **"用户的消息被世界拒绝了。"** ——**就这一句** |」；**L842**「| **含被拒内容吗** | **不含** |」；**L843**「| **含触犯条目吗** | **不含** |」；**L845**「| **载体** | **`percept_denied`**——感知层的一项产出,走**注入**(见 2.3) |」。
- **未落（如实登记）**：`percept_denied` 的**产出**不在本写域（属感知层 `core/perception/**`）⇒ 本件**只登记载体名**；
  且**既有角色提示文案未改**（`REFUSAL_SIGNAL_TEXT` 仍是 `'刚才有件事被拒绝了'`，与资产 L841 那句**不是同一串**）——见 §4「未决」。

**数值申报**：本批**新落 0 个数字**；新落的全部是**逐字字符串／原句／枚举**（五类名、判据原句、资产那句、载体名、四个泄露样本）。
**未改任何既有数值**；**未改** `WEATHER_*`／`DAYPART_*`／`TICK` 等任何世界侧常量。

## §2 断言（`app/selfcheck/check-world-sec-partial2.mjs`，22 条；只读；被测＝`app/dist/core/protection/`；基准抄资产，不取被测模块字面量）

| 判据 | 断言 |
|---|---|
| S1a | 资产 §9.5 五类表**逐行逐字**对账（定位 `## 9.5`→`## 9.6` 之间；读到 5 行、名字与例文全符） |
| S1b | `GOD_BEHAVIOR_CLASSES` 名与序＝资产；条数不变量＝5 |
| S1c | 判据原句**逐字**＝资产 L768 |
| S1d | 资产原样句在场 ＋ 源码载出处行号（`GOD_BEHAVIOR_SOURCES.criterion` 含 `L768`） |
| S1e | 类目匹配＝**按表序**、去重、表外丢弃（`['进去','表外的东西','改法则','改法则']` ⇒ `改法则\|进去`） |
| S1f | **命中某一类 ≠ 拦**：声明 `改法则` ＋ 语义＝不越界 ⇒ 仍 `不生效`，只记录类目 |
| S1g | **不在五类之内**但语义＝越界 ⇒ 仍 `拒绝`，且 `criterion` 恒在场（`matchedClasses=[]`） |
| S2a | 未接线 ⇒ `semantic-filter-not-wired`；模型 reject ⇒ `semantic-unclassified-by-model`（fail-closed **未被放宽**） |
| S2b | 未登记的 `不生效` **默认不挂**（既有行为不变） |
| S2e | 「不生效亦算拒绝 ⇒ 她知晓」只对**已登记**形态生效；`拒绝` 恒知晓 |
| S2c | `拒绝` ⇒ 同一处置读数（`refused=true`、信号非空） |
| S2d | 资产原样句在场（L798 锚注「不生效亦算拒绝 ⇒ 她知晓；细节不回显」） |
| S3a | 资产原样句在场：**就这一句**（L841）／载体＝`percept_denied`（L845） |
| S3b | `REFUSAL_ONE_SENTENCE` 逐字＝资产 ＋ **只有一句**（按 `。` 切分＝1 段） |
| S3c | 载体名逐字＝`percept_denied` |
| S3d | 资产那句**不含**被拒内容／触犯条目样本 |
| S3e | 给她的那串**不含** `code`／`reason`／四个样本 |
| S3f | 把被拒内容当输入 ⇒ **抛错** |
| S3h | 含触犯条目的信号 ⇒ **抛错**（样本比对**真活着**） |
| S3i | 非固定信号串 ⇒ **抛错**（不许把任意串当角色信号） |
| S3g | 无入参时＝既有信号常数（**未改文案**） |
| S4 | **写入口仍恰 5 条**（`WRITE_ACTIONS` 字面量计数＝5） |

## §3 负控制（**7 条** · 在沙盒副本上跑**同一个**检验脚本 · 必须真报错）

驱动器：`_tmp/c-batch6/run-nc.mjs`（拷 `app/dist/core/protection/{god-behavior,dimension-wall,refusal-visibility}.js` 进 `_tmp/c-batch6/sandbox/app`，注入一处错，用 `--root 沙盒/app --assets <工作区根>` 重跑同一仪器；判据＝**退出码 1 且指定判据号出现在 FAIL 行**）。

| 注入 | 期望 | 实测（`node _tmp/c-batch6/run-nc.mjs` ⇒ `[run-nc] 负控制 7 条,未如预期=0`，退出码 0） |
|---|---|---|
| NC-1 五类第 5 项 `进去`→`走进去` | FAIL S1 | NC-OK；退出码 1；`FAIL S1b, FAIL S1e` |
| NC-2 类目匹配不按表序（回传入序） | FAIL S1 | NC-OK；退出码 1；`FAIL S1e` |
| NC-3 判据原句被改写 | FAIL S1 | NC-OK；退出码 1；`FAIL S1c, FAIL S1g` |
| NC-4 类目恒空（读数丢失） | FAIL S1 | NC-OK；退出码 1；`FAIL S1e, FAIL S1f` |
| NC-5 泄露样本比对被摘（`if (false)`） | FAIL S3 | NC-OK；退出码 1；`FAIL S3f, FAIL S3h` |
| NC-6 `不生效` 默认亦算拒绝 | FAIL S2 | NC-OK；退出码 1；`FAIL S2b, FAIL S2e` |
| NC-7 「只许固定那一串」的守卫被摘 | FAIL S3 | NC-OK；退出码 1；`FAIL S3i` |

## §4 回归读数与未决

**回归（本单实测）**
1. `"$n" app/selfcheck/check-world-sec-partial2.mjs` ⇒ 退出码 **0**；末行 `[check-world-sec-partial2] failed=0`（22/22 PASS）。
2. `"$n" _tmp/c-batch6/run-nc.mjs` ⇒ 退出码 **0**；`[run-nc] 负控制 7 条,未如预期=0`。
3. **总闸**：`"$n" app/selfcheck/check-all.mjs` ⇒ 退出码 **0**；`[check-all] {"total":61,"passed":47,"failed":0,"skipped":14,"exit":0,"failures":[]}`
   （**failed 数＝0**；本批新增 1 个只读脚本 ⇒ total 61、passed 47）。
4. 相关既有仪器单跑（均退出码 0）：`check-dimwall-semantic`／`check-refusal-visible`／`check-wall-emission`／`check-invariants-safety`／`check-invariants-probe`／`check-stage8`／`check-layer-capabilities`／`check-service-composition`／`check-world-partial`。
5. 构建：`"$n" app/node_modules/typescript/bin/tsc -p app/tsconfig.build.json --declaration false --sourceMap false` ⇒ 退出码 **0**（`app/dist/core/protection/god-behavior.js` 等已生成）。
6. **写入口复核**：`WRITE_ACTIONS` 字面量＝5（`app/src/adapters/ui-api.ts:100`）；`app/src/core/protection/` 内 `node:fs`／写盘 API **0 命中**。

**未决（如实登记，不写成已解决）**
1. **资产那句 vs 既有文案**：资产 L841 那串是 `用户的消息被世界拒绝了。`，而代码里**给她的**一线信号仍是 `刚才有件事被拒绝了`
   （出处 `team/spec-refusal-visibility.md` §7）。**本次只登记资产那句（`REFUSAL_ONE_SENTENCE`），未替换既有文案** ——
   换不换属**用户可见文案口径**，需所有者裁；`REFUSAL_SIGNAL_TEXT` 一字未改（S3g 实测）。
2. **`percept_denied` 的产出**不在本写域（感知层 `core/perception/**`）⇒ 本件只登记载体名，**未建产出路径**。
3. **条 2 的登记表**：`countsAsRefusal` 现在没有调用方（`core/plugin/host.ts` 的 `EmitOutcome` 未用）——
   谁把「需要一次操作」的形态登记进来，属**接线**，本件**不做**（避免新增判据分支）。
4. **登记表 `god_block.coverage` 仍为「未测…不推定」**（§9.5 的判定落点与归属仍属未载）——本次只加 `note` 里的**枚举落点**，
   **未改 `coverage`**（不把「未载」写成已解决）。
5. 世界侧（`app/src/core/world/**`）**本批未改**：本批三条全落在安全侧；`world_seq`／`cache_world_cursor` 属感知层写域，**未碰**。
