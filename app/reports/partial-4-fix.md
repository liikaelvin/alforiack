# partial-4-fix —— 修 C 类第 4 条（`partial-4`）的 3 处缺陷

状态：已填（最终）｜执行：实现者 `dev-core`（run `轮次台账落盘＋修 C 类第4条3处缺陷＋未见记忆2条（配核验）＋重建＋按结果入账`）｜
写域：`app/src/core/**`／`app/selfcheck/check-partial-4.mjs`／`app/reports/partial-4-fix.md`／`_tmp/partial-4-fix/**`｜**只修这 3 处，不放宽判据、不新增写入口**

依据：`app/reports/task-reg-runU.md` §二「落回债明细（照登验方缺陷 3 处）：未接线（0 引用、第 6 步仍单出口 `stage`）／无持久化落点／改前改后未成对」；
缺陷原文＝`app/reports/verify-partial-4.md` §缺陷 1–3。

## 一、三处缺陷各怎么改（补 ≠ 替换，逐处标明）

### ① 未接线（0 引用、第 6 步仍单出口 `stage`）

**补**（不是替换）：`app/src/core/numeric/eight-steps.ts` 第 6 步**真调用**新模块，产出由单值改为两份量并存。

- 新增 `import { advanceStagePair, fromStageReachedRecord } from './stage-reached.js';`（改前该文件无任何 `stage-reached` 引用）。
- 第 6 步 `stage` 值：改前 `stage: ratchetStage(previousStage, …)`（**单出口**）⇒ 改后 `stage: advanceStagePair(previousPair, 本轮重算值)`，
  实跑形态 `stage: {"current":1,"reached":4}`。
- 第 6 步 `inputs` **补** `'stageReachedRecord'`（持久化落点的入口）；`outputs` **一字未改**（仍 `['attachSecurity','stage','asymmetry']`，
  故 `check-partial-1` 的「第 6 步每个产出都有用途登记」判据不需要新登记、也未新增登记）。
- `app/src/core/numeric/index.ts` **补** barrel 导出（`STAGE_RANGE`／`STAGE_REACHED_SLOT`／`advanceStagePair`／`assertInjectionPair`／
  `assertStagePair`／`fromStageReachedRecord`／`reachedFromHistory`／`stagePairViolations`／`toStageReachedRecord` ＋ 两个类型），
  改前 `stage-reached` 不在 barrel 里。
- **未改**：`app/src/core/adapters/ui-api.ts` 的 `WRITE_ACTIONS`（实读仍 5 条）；未改任何既有判据。

### ② 无持久化落点

**补**落点（不改 `core/state.ts` 一字，复用它既有的持久化骨架 `StateRecord<TState>`）：

- `STAGE_REACHED_SLOT = 'stageReached'`：状态里「到达过」占的**单独**一格（不与当前分区同格）。
- `type StageReachedRecord = StateRecord<StagePair>`：记录＝`{at, state:{current, reached}}`，`at` 必填
  （对齐 `core/state.ts` 的 B7：跨停机要能还原 `Δt`，不得只记轮数/次数）。
- `toStageReachedRecord(pair, at)`：写出前先 `assertStagePair`（非法对 ⇒ 抛，不写出坏记录）。
- `fromStageReachedRecord(record)`：无记录 ⇒ 抛「必须单独持久化」（**不默认填 1**）；缺 `at` ⇒ 抛「必须带时刻」；两份量非法 ⇒ 抛。
- 第 6 步读取时优先用该记录做上轮阶段对；记录坏了 ⇒ 该步 `undetermined`（**不静默拿默认值算**，见 NC9）。
- 本件**不碰文件／不碰 store、零写 API**（沿用验方 D2 口径：新件内 `writeFileSync|appendFileSync|createWriteStream|mkdirSync|openSync` 命中 0）。

### ③ 改前／改后未成对

**补**成对读数（同一场景、同一脚本、两次读数并列）：`app/selfcheck/check-partial-4.mjs` 新增

- 场景逐字取自改前实测 `_tmp/partial-4/pre-measure.txt` D 行：`previousStage=4` ＋ 三轴全 0／边界全 0.5（`stageFromAxes` 应得 1）。
- **改前**（R7 上半）：旧表达式 `ratchetStage(4, 1)` ＝ **4**，产出里既无 `current` 也无 `reached` ⇒ 「1 被棘轮吃掉、两值不可并存」。
- **改后**（R7 下半／R5）：同一场景喂 `runEightSteps` ⇒ `stage = {"current":1,"reached":4}`，`current=1` 可见、`reached=4` 保留。
- 另补 R5 接线读数：`app/src` 内 import 本模块的文件数由 **0 → 2**（`core/numeric/eight-steps.ts`／`core/numeric/index.ts`）。

## 二、本单自跑读数（均在最终改动之后；`$n`＝`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`）

| # | 命令 | 退出码 | 末尾读数 |
|---|---|---|---|
| 1 | `"$n" app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json` | **0** | 无输出（无错） |
| 2 | `"$n" app/selfcheck/check-partial-4.mjs` | **0** | `[check-partial-4] 27/27 通过`（R1–R7＋NC1–NC9） |
| 3 | `"$n" app/selfcheck/check-partial-1.mjs` | **0** | `[check-partial-1] 11/11 通过` |
| 4 | `"$n" app/selfcheck/check-stage3b.mjs` | **0** | `[selfcheck-stage3b] 43/43 通过` |
| 5 | `"$n" app/selfcheck/check-emotion-partial.mjs` | **0** | `[check-emotion-partial] 16/16 通过` |
| 6 | `"$n" app/selfcheck/check-miss-debug.mjs` | **0** | `[check-miss-debug] 4/4 passed；负控制有效 3/3` |
| 7 | `"$n" app/selfcheck/check-code-health.mjs` | **0** | `写入口=5`／`文件=366；函数=837`／负控制 7 条全有效 |
| 8 | `"$n" app/selfcheck/check-ts-refs.mjs` | **0** | `引用 6 条｜HIT 6｜DRIFT 0｜FAIL 0｜BARE 0｜AMBIG 0` |
| 9 | `"$n" app/selfcheck/check-source-newer-than-dist.mjs` | **0** | `源 .ts=368；stale=0；missing=0`／`PASS` |

关键阴性对照（本单实跑，非转抄）：

- NC7 `fromStageReachedRecord(null)` ⇒ 抛「到达过必须单独持久化：没有这条记录 ⇒ 不填数（L282–L283）」
- NC8 `fromStageReachedRecord({state:{…}})`（缺 `at`）⇒ 抛「持久化记录必须带时刻（B7…）」
- NC9 把坏记录塞进第 6 步入参 ⇒ 该步 `undetermined`，**不**静默拿默认值算出 `{current:…}`

## 三、与验方仪器的不一致（照登、不代裁）

- 验方 `_tmp/verify-partial-4/audit.mjs` 是**改前**写的：`A1/A3` 断言的正是「新模块 0 引用」「仍单值棘轮」这两条**缺陷现状**，
  改后必然翻成 FAIL（实跑 `7/9`：A1/A3 FAIL）。它同时断言的 `B1/B2/B3`（改后场景两值并存）**改前 3 条全 FAIL、改后 3 条全 PASS**（本单实跑）。
  ⇒ 三态与计分归核验方，本单不代判。
- 验方 `probe.mjs` 会写 `_tmp/verify-partial-4/mut/`（非本单写域）⇒ **未跑**；其 12 条断言的对象（`stage-reached` 既有导出）
  本单**未删未改判据**（`stagePairViolations`／`assertStagePair`／`advanceStagePair`／`reachedFromHistory`／`assertInjectionPair`／`STAGE_RANGE` 逐字保留）。

## 四、件与指纹（sha256 前 16 位，本单末尾实算）

| 件 | 字节 | 行 | sha256_16 | 改／补 |
|---|---|---|---|---|
| `app/src/core/numeric/stage-reached.ts` | 6472 | 90 | `2e9bc38f491ca46b` | 补持久化落点（已有判据一字未删） |
| `app/src/core/numeric/eight-steps.ts` | 17024 | 354 | `3e228a13e6287676` | 补接线（第 6 步两份量） |
| `app/src/core/numeric/index.ts` | 11059 | 299 | `9ceae561d34a77a0` | 补 barrel 导出 |
| `app/selfcheck/check-partial-4.mjs` | 11211 | 151 | `38cfaa8be27329b8` | 补 R5／R6／R7＋NC7–NC9 |
| `app/reports/partial-4-fix.md` | 本件 | — | 见交接 | 新件 |

**行号旁证**：`eight-steps.ts` 第 167 行仍逐字＝`  5: (state) => {`（改前引用的那行未被位移；为此把新增 import 与一处空行对抵，
`check-miss-debug` 的 ① 判据 4/4 通过即是旁证）。

## 五、边界与未决

- 改 `app/src/**` ⇒ 已按约束**末尾构建**（`tsc -p app/tsconfig.build.json` ⇒ `exit 0`）；未跑总闸（会重写 `citation-audit.md`，非本单写域）。
- **未新增写入口**（`WRITE_ACTIONS` 实读 5）；新件内**零写 API**；未改 `app/data/**`、未改他人件。
- 未决（不代裁）：`stage` 这一产出的**值类型**由 `number` 变为 `{current, reached}`（形状变更已在本单登记；仓内非本单件是否有下游按 number 消费，
  未逐个复核 ⇒ 交核验方与所有者裁）。`previousReached` 入参名是本单为实现「有记录用记录、无记录退回两数」而**新起的名字**，资产未点名 ⇒ 如需改名请所有者裁。
