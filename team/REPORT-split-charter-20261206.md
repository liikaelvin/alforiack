# 报告 · 拆 `charter-memory-tidy-wire.ts`（第 3 项）＋ `charter-runtime.ts`（第 4 项）

| 项 | 内容 |
|---|---|
| 任务号 | `TASK-STRUCTURE-SUPPORT-20261206` §2.2 第 3、4 项（批次二） |
| 执行方 | `split-charter` |
| 提交 · 第 3 项 | `db4b737`（`refactor(adapters): 拆 charter-memory-tidy-wire.ts 为职责模块（单文件 ≤400／单函数 ≤80，行为不变）`） |
| 提交 · 第 4 项 | `d8fa407`（`refactor(adapters): 拆 charter-runtime.ts 为职责模块（单文件 ≤400／单函数 ≤80，行为不变）`） |
| 日期 | 2026-12-06 |
| 写域 | 只动 `app/src/adapters/charter-memory-tidy-wire*` 与 `app/src/adapters/charter-runtime*`；未动 `app/data/**`／`app/scripts/**`／`team/**`／`product/**`／`core/main.ts`／`code-health-baseline.json` |

---

## 一 · before / after 行数

| 件 | 改前 | 改后 | 说明 |
|---|---:|---:|---|
| `app/src/adapters/charter-memory-tidy-wire.ts` | **1450** | **114** | 汇总出口：文件头 ＋ 只转发（无算法） |
| `app/src/adapters/charter-runtime.ts` | **1676** | **221** | 汇总出口：公共类型形状 ＋ `createCharterRuntime` ＋ `runJobOf`（见 §五-1）＋ 转发 |
| 第 3 项最大新件 | — | **339** | `charter-memory-tidy-wire-runs.ts` |
| 第 4 项最大新件 | — | **301** | `charter-runtime-ledger.ts` |

全部新件 ≤400（`wc -l`）；全部函数 ≤80（按 TypeScript AST 实测，见 §三-3）。

### 第 3 项新文件清单（前缀 `charter-memory-tidy-wire-*`）

| 文件 | 行数 | 职责（文件头一句话） |
|---|---:|---|
| `charter-memory-tidy-wire-shared.ts` | 191 | 三条链共用的落点常量、开关、参数解析与封套小件（只此一份） |
| `charter-memory-tidy-wire-tidy.ts` | 183 | 整理挂桩链（`memory.tidy.plan` → `memory.peg.index`）的能力实现与接线 |
| `charter-memory-tidy-wire-expectation.ts` | 325 | 期待独立链（`memory.expectation.continue`）的能力实现与接线（只读块原文） |
| `charter-memory-tidy-wire-belief.ts` | 248 | 信念汇总链（`memory.belief.round` → `memory.chain.settle`）的能力实现与接线 |
| `charter-memory-tidy-wire-maintain.ts` | 155 | 维护章程（`memory.merge.periods` → `memory.chain.expire`）的能力实现与接线 |
| `charter-memory-tidy-wire-runs.ts` | 339 | 四条直跑入口（整理／期待／信念／维护）＋ runId 生成 ＋ 各链读数类型 |
| `charter-memory-tidy-wire-readings.ts` | 142 | 给 `ui-api.ts:postTurnWork` 用的读数投影（只搬数、不重算） |

拆分依据＝派单原文的三条职责链（整理挂桩／期待／信念）＋ 原文件里本来就独立的 maintain、直跑入口、读数投影小件。

### 第 4 项新文件清单（前缀 `charter-runtime-*`）

| 文件 | 行数 | 职责（文件头一句话） |
|---|---:|---|
| `charter-runtime-shared.ts` | 16 | 统一抛法 ＋ 对象／有限数的形状判据 |
| `charter-runtime-gate.ts` | 88 | legacy／charter 二选一硬闸 ＋ 进程级常驻句柄 |
| `charter-runtime-jobs.ts` | 259 | 活／信号／读数／`CharterRuntime` 的公共形状（只类型与台账键名） |
| `charter-runtime-journal.ts` | 297 | 台账 `params.job` 的翻译：kind／版本表、入账副本、从台账把活造回来 |
| `charter-runtime-ids.ts` | 144 | runId 算法（写链内容哈希／一轮不撞号）＋ 信号 → 活 |
| `charter-runtime-context.ts` | 126 | 内部状态与常驻能力表的初始装配 |
| `charter-runtime-ledger.ts` | 301 | 入队即写台账／失败点名／状态读数／跑完记账（依赖账） |
| `charter-runtime-pump.ts` | 50 | 队列泵（一件一件跑、跑空即停、等跑空） |
| `charter-runtime-resume.ts` | 291 | 断电续跑：扫台账、补缺的前置台账、按依赖账排队 |
| `charter-runtime-lifecycle.ts` | 171 | 起停与入队（`start`／`stop`／`enqueue`／`enqueueTidyRound`／`registerCapability`） |
| `charter-runtime-shutdown.ts` | 51 | 停服兜底（有上限地等 `stop()`） |

拆分依据＝派单原文的四件事：启停（lifecycle／gate／shutdown）／台账（ledger／journal／jobs）／续跑（resume）／
入队＋开关（ids／context／pump）。原 `createCharterRuntime` 内 782 行的闭包状态全部收进 `RuntimeState`（context），
各件显式拿状态干活。

**对外导出面**：改前 56 个导出名（第 3 项）／39 个（第 4 项）逐名比对，**缺 0、多 0**（值＋类型；再导出均算）。

---

## 二 · 被拆的超线函数（名字＋before/after 行数）

> 行数按 **TypeScript AST 实测**（首 `{` 在解构参数里的情况也算得准）；`check-code-health` 的朴素口径只会更小，
> 所以这里给的是偏严的那一档。

### 第 3 项

| 原函数 | before | 拆成（after） |
|---|---:|---|
| `createMemoryTidyHandlers` | 111 | 工厂 8 ＋ `tidyPlanOf` 45 ＋ `pegIndexOf` 53 |
| `createMemoryExpectationHandlers`（内含 `expectationContinue` 131） | 142 | 工厂 71（`expectationContinue` 60）＋ `expectationChainSetupOf` 6 ＋ `writeNoBlockExpectationOf` 37 ＋ `writeExpectationOf` 63 |
| `createMemoryBeliefHandlers` | 153 | 工厂 10 ＋ `beliefRoundOf` 78 ＋ `chainSettleOf` 56 ＋ `beliefReadsOf` 12 |

### 第 4 项

| 原函数 | before | 拆成（after） |
|---|---:|---|
| `createCharterRuntime`（内含 40 个闭包） | **782** | `createCharterRuntime` 13 ＋ 状态装配 `createRuntimeState` 61 ＋ `runJobOf` 67 ＋ 其余按 §一 的 11 个件拆成具名函数（全部 ≤67） |
| `charterRuntimeJobFromJournal`（机检基线在册） | 98 | 入口 13 ＋ `writeJobFromJournal` 15／`tidyJobFromJournal` 16／`expectationJobFromJournal` 16／`beliefJobFromJournal` 17／`maintainJobFromJournal` 12／`customJobFromJournal` 13 |
| `resumeFromJournal` | 104 | `resumeFromJournalOf` 17 ＋ `backfillRoundLedgersOf` 21 ＋ `resumeOneRunOf` 41 ＋ `noteRoundAtResumeOf` 29（＋ `remainingOfRoundAtResumeOf` 27／`beliefJobOfRoundAtResumeOf` 45／`roundSpecFromState` 36） |

其它拆出来的具名子函数：`startOf` 31／`stopOf` 14／`assertEnqueueableOf` 14／`enqueueOf` 15／
`enqueueTidyRoundOf` 46／`journalPendingJob` 17／`markNotStartedFailed` 17／`recordOutcome` 32／
`statusOf` 17／`pumpOf` 15／`whenIdleOf` 8／`uniqueCharterRunIdOf` 31／`tidyRoundJobsOf` 44 等（全 ≤80）。

拆不动（必须改行为才能 ≤80）的函数：**0 个**。

---

## 三 · 验证

环境：`export PATH="/c/Users/lenovo/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/node/bin:$PATH"`。

### 1) `node app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json --noEmit`

**第 3、4 项提交后（当时工作树，两个提交都在）：**
```
（无输出）
EXIT=0
```

**当前 HEAD 的提交树复核**（`git archive HEAD` 到干净目录，含本项两个提交与其它代理后续的提交；
`node app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json --noEmit`）：
```
（无输出）
TSC_EXIT=0
```

收尾时再跑工作树：报错全部落在 `core/memory/topic-agent-*`（另一代理正在改的未提交文件），
**没有一条落在 `charter-runtime*`／`charter-memory-tidy-wire*`**；提交树本身 0。等那位代理收尾后全仓即回 0。

### 2) 行为自检（这些脚本从 `src` 自转译，不读 `app/dist`；按派单只跑这些，不跑 gate-fast／build-product）

第 3 项（改完第 3 项、第 4 项未动时，工作树）：
```
PASS check-charter-three-chains：63 通过 / 0 失败
PASS check-charter-tidy-maintain：96 通过 / 0 失败
PASS check-charter-yellows：36 通过 / 0 失败
```

第 4 项（干净 worktree ＝ 提交树；覆盖 runtime 的起停／台账／续跑／入队／换件／硬闸）：
```
PASS check-charter-integration：56 通过 / 0 失败
PASS check-charter-yellows：36 通过 / 0 失败
PASS check-charter-recall：50 通过 / 0 失败
PASS check-charter-three-chains：63 通过 / 0 失败
PASS check-charter-tidy-maintain：96 通过 / 0 失败
PASS check-charter-expectation-e2e：56 通过 / 0 失败
```
其中关键几条：`I5d`（runtime 源码仍走 `createCharterScheduler(`、无 `handlerOf(` 直调）、
`Y4b`（`belief:null` 的时点语义注释仍在 runtime 源码）、`Y6c`（旧 v1 五步台账不排、`stale-version` 点名）、
`I9c`（断电续跑现场）、`T11`（信念只在两条前置 completed 后入队）全过。

### 3) 行数／函数长度自查（AST 实测）

- 两个原文件：`charter-memory-tidy-wire.ts` 114 行、`charter-runtime.ts` 221 行。
- 18 个新件全部 ≤400（最大 339／301）。
- 逐文件用 TypeScript AST 列函数跨度，**无任何函数 >80**（最大 `beliefRoundOf` 78）。
- 导出面：`git show HEAD~1:...tidy | grep ^export` 的 56 名、`git show HEAD~1:...runtime` 的 39 名，与两个汇总出口逐名比对 ⇒ 缺 0 多 0。

### 4) 没跑／不算数的

- 未跑 `gate-fast.mjs`、`build-product.mjs`、`tsc -p app/tsconfig.build.json`（写 `app/dist`）——派单明确不跑，dist 归 Lead 统一重建。
- `check-code-health` 未跑：基线归 Lead 统一收口（本项会新增 18 个文件、删 3 条基线，见 §五-4）。
- 未改 `app/data/**`（`git status -- app/data product` 无改动）；写入口未动（仍 5 条）。

---

## 四 · 行为不变的证据

1. **实现只一份**：每个旧函数体只搬一次；两个汇总出口对实现件只做 `export … from`（第 3 项一个算法都没有；
   第 4 项只在出口留了 `runJobOf` 这一个「造调度器」的缝合点，理由见 §五-1）。
2. **调用顺序／错误处理**：拆分按「连续段抽具名子函数」做，异常捕获的边界原样保留——
   例：`belief.round` 没注入 llm 时仍在读盘之后、`runBeliefRound` 参数求值处抛 ⇒ 仍回 `belief-round-failed:`；
   `expectation` 的 `libraryOfBlocks` 仍不在 `try` 里（两份真相照旧冒泡）；`tidy` 的 `pegs-not-array`／`plan-build-failed` 仍不可重试。
3. **依赖账／续跑口径**：`recordOutcome` 只对 `completed` 划欠账、`resumeFromJournal` 仍先补缺的前置台账再主循环、
   旧版本台账仍不排且记 `stale-version`——对应自检 `T11`／`Y6c`／`I9c` 全过。
4. **错误文案／常量值**：所有 `[charter-memory-tidy-wire]`／`[charter-runtime]` 前缀、错误码（`topic-store-read-failed:`、
   `chain-read-failed:`、`runtime-error:`…）、落点字面量、`120`（`RESUME_LLM_BUDGET_SECONDS`）、`15_000` 一律照旧。
5. **导出面**：56／39 名逐名比对，缺 0 多 0（含 `MemoryRuntimeMode` 等类型）。

---

## 五 · 没做到／有疑问（照实登）

### 1) 第 4 项汇总出口不是「纯再导出」：留了 `runJobOf`（67 行）

原因：既有自检 `check-charter-integration.mjs` 的 **I5d** 直接读 `app/src/adapters/charter-runtime.ts` 的源码，
断言 `runtimeSource.includes('createCharterScheduler(')` 且不含 `handlerOf(`；`check-charter-yellows.mjs` 的 **Y4b**
断言同文件源码含「还没到信念入队时点」「不是「信念没入队」的自证」两段注释。派单不许改 `app/scripts/**`，
所以：`runJobOf`（唯一 `createCharterScheduler(` 调用点）和 `CharterRuntimeTidyRoundReading` 的 YEL-4 注释留在出口；
其余实现全部外移。若 Lead 认为出口必须纯再导出，需要同批改这两条自检的取源方式（例如跟随 import 图或改读新件），
那属于「改判据」，我没有擅自做。

### 2) 第 3 项出口是纯再导出（114 行），无同类问题

`check-charter-three-chains` 的 T2c 取的是 `createMemoryExpectationHandlers(...)['memory.expectation.continue'].toString()`，
所以期待 handler 仍是工厂里的闭包（60 行，实际调用 `readTopicStore`／`judgeContinuationSegment`，不是靠注释过关）。

### 3) 并发现场

开工期间另两个代理在改 `core/memory/topic-agent*`、`core/pipeline*`、`creed-induction-wire.ts`；全仓 tsc 一度红。
本项提交后跑过一次工作树（0）；收尾时另一代理又在改 `core/memory/topic-agent*`（未提交），工作树全仓复红，
**报错全部落在其文件**，没有一条落在本项文件；同一时刻的提交树（`git archive HEAD`）复核 0。

### 4) `code-health-baseline.json` 需 Lead 收口（我未改）

可删/该删的条目（只收紧，不新增）：
- 文件条目：`adapters/charter-memory-tidy-wire.ts`（1451 行）、`adapters/charter-runtime.ts`（1677 行）；
- 函数条目：`adapters/charter-runtime.ts::charterRuntimeJobFromJournal`（98 行）。

新增的 18 个文件均 ≤400、函数均 ≤80，不需要登记回表；棘轮应自然下降。
